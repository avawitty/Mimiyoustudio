import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  LoomAudienceSegment,
  LoomBrandDoctrine,
  LoomCalibrationMode,
  LoomCampaignRecord,
  LoomChamberDispatchTarget,
  LoomCompilerStage,
  PocketItem,
  TailorCalibrationInput,
  ZineMetadata,
} from '../types';
import {
  buildDefaultAudienceMatrix,
  buildDefaultMimiBrandDoctrine,
  buildDefaultSeedCampaign,
  buildLoomLiftCheckpointSpec,
  buildLoomPackage,
  compileLoomStageDirection,
  compileLoomStageDossiers,
  createLoomCampaignFromZine,
  createNewLoomCampaignDraft,
  detectAvailableCalibrationCapabilities,
  hydrateLoomCampaignStageState,
  markLoomDownstreamStale,
  regenerateSinglePlatformDossier,
  resolveLoomCalibrationMode,
} from '../utils/loomIntelligenceEngine';
import {
  fetchLoomWorkspaceSnapshot,
  removeLoomAudienceSegment,
  removeLoomCampaign,
  saveLoomAudienceSegment,
  saveLoomCampaign,
  saveLoomDoctrine,
} from '../services/loomPersistence';
import { synthesizeLoomCampaignWithGemini } from '../services/loomService';
import { EditorialCheckpointModal } from './EditorialCheckpointModal';
import {
  EditorialCheckpointSpec,
  reconcileOperationResult,
  recordAuthorizedOperation,
} from '../utils/editorialCheckpoint';
import { LoomWorkspaceOverview } from './loom/LoomWorkspaceOverview';
import { LoomFoundationsView } from './loom/LoomFoundationsView';
import { LoomCampaignCompiler } from './loom/LoomCampaignCompiler';
import { LoomShareKitStudio } from './loom/LoomShareKitStudio';

export type LoomSectionTab =
  | 'doctrine'
  | 'campaign'
  | 'audience'
  | 'platforms'
  | 'manifest'
  | 'continuum';

export type LoomWorkspaceView =
  | 'share_kit'
  | 'overview'
  | 'foundation_doctrine'
  | 'foundation_audience'
  | 'compiler';

export interface LoomChamberDispatchPayload {
  targetChamber: LoomChamberDispatchTarget;
  campaignId: string;
  campaignName: string;
  campaignRef: string;
  assetTitle: string;
  directivePrompt: string;
  sonicDirection?: string | null;
}

interface TheLoomChamberProps {
  uid?: string | null;
  zines?: ZineMetadata[];
  pocketItems?: PocketItem[];
  tailorCalibration?: TailorCalibrationInput | null;
  incomingZineHandoff?: ZineMetadata | null;
  onConsumeZineHandoff?: () => void;
  onDispatchToChamber?: (payload: LoomChamberDispatchPayload) => void;
}

export const TheLoomChamber: React.FC<TheLoomChamberProps> = ({
  uid,
  zines = [],
  pocketItems = [],
  tailorCalibration = null,
  incomingZineHandoff = null,
  onConsumeZineHandoff,
  onDispatchToChamber,
}) => {
  const ownerId = uid || 'ghost_user';

  const [view, setView] = useState<LoomWorkspaceView>('share_kit');
  const [shareKitZineId, setShareKitZineId] = useState<string | null>(
    incomingZineHandoff?.id || zines[0]?.id || null
  );
  const [doctrines, setDoctrines] = useState<LoomBrandDoctrine[]>([]);
  const [audiences, setAudiences] = useState<LoomAudienceSegment[]>([]);
  const [campaigns, setCampaigns] = useState<LoomCampaignRecord[]>([]);
  const [activeDoctrineId, setActiveDoctrineId] = useState<string>('');
  const [activeCampaignId, setActiveCampaignId] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSynthesizingGemini, setIsSynthesizingGemini] = useState(false);
  const [regeneratingChannelId, setRegeneratingChannelId] = useState<string | null>(null);
  const [liftSpec, setLiftSpec] = useState<EditorialCheckpointSpec | null>(null);

  // Conditioning & contextual seeding preference for newly originated campaigns
  const [defaultCalibrationMode, setDefaultCalibrationMode] =
    useState<LoomCalibrationMode>('unconditioned');
  const [contextualSeedingEnabled, setContextualSeedingEnabled] = useState<boolean>(false);

  // Scroll restoration & keyboard focus orientation across Workspace <-> Compiler / Foundations
  const workspaceScrollYRef = useRef<number>(0);
  const lastOpenedCampaignIdRef = useRef<string | null>(null);
  const shouldRestoreWorkspaceScrollRef = useRef<boolean>(false);

  const captureWorkspaceScroll = useCallback(() => {
    if (typeof window !== 'undefined') {
      workspaceScrollYRef.current = window.scrollY || window.pageYOffset || 0;
    }
  }, []);

  const resetScrollToTop = useCallback(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  useEffect(() => {
    if (view === 'overview' && shouldRestoreWorkspaceScrollRef.current) {
      shouldRestoreWorkspaceScrollRef.current = false;
      const targetY = workspaceScrollYRef.current;
      const focusCampaignId = lastOpenedCampaignIdRef.current;
      if (typeof window !== 'undefined') {
        requestAnimationFrame(() => {
          window.scrollTo({ top: targetY, behavior: 'auto' });
          if (focusCampaignId) {
            const btn = document.querySelector<HTMLElement>(
              `[data-loom-campaign-trigger="${focusCampaignId}"]`
            );
            btn?.focus({ preventScroll: true });
          }
        });
      }
    }
  }, [view]);

  // Load durable Loom workspace snapshot
  useEffect(() => {
    let active = true;
    setIsLoading(true);
    void (async () => {
      try {
        const snap = await fetchLoomWorkspaceSnapshot(ownerId);
        if (!active) return;

        let loadedDoctrines = snap.doctrines;
        let loadedAudiences = snap.audiences;
        let loadedCampaigns = snap.campaigns;

        if (loadedDoctrines.length === 0) {
          const defaultDoc = buildDefaultMimiBrandDoctrine(ownerId);
          loadedDoctrines = [defaultDoc];
          await saveLoomDoctrine(ownerId, defaultDoc).catch(() => {});
        }
        if (loadedAudiences.length === 0) {
          loadedAudiences = buildDefaultAudienceMatrix(ownerId);
          for (const aud of loadedAudiences.slice(0, 9)) {
            await saveLoomAudienceSegment(ownerId, aud).catch(() => {});
          }
        }
        if (loadedCampaigns.length === 0) {
          const seed = buildDefaultSeedCampaign({
            uid: ownerId,
            doctrine: loadedDoctrines[0],
            audiences: loadedAudiences,
            zines,
            pocketItems,
          });
          loadedCampaigns = [seed];
          await saveLoomCampaign(ownerId, seed).catch(() => {});
        }

        // Hydrate stageState non-destructively for pre-existing durable records
        const hydratedCampaigns = loadedCampaigns.map((c) => {
          const doc =
            loadedDoctrines.find((d) => d.id === c.brandDoctrineId) || loadedDoctrines[0];
          return {
            ...c,
            stageState: hydrateLoomCampaignStageState(c, doc),
          };
        });

        const caps = detectAvailableCalibrationCapabilities(
          tailorCalibration,
          loadedDoctrines[0]
        );
        const initialMode = resolveLoomCalibrationMode({
          personalTailorEnabled: caps.hasPersonalTailor,
          brandLikenessEnabled: caps.hasBrandLikeness,
        });

        setDoctrines(loadedDoctrines);
        setAudiences(loadedAudiences);
        setCampaigns(hydratedCampaigns);
        setActiveDoctrineId(loadedDoctrines[0]?.id || '');
        setActiveCampaignId(hydratedCampaigns[0]?.id || '');
        setDefaultCalibrationMode(initialMode);
        setContextualSeedingEnabled(initialMode !== 'unconditioned');
      } catch (err) {
        if (active) {
          setErrorMessage(
            err instanceof Error ? err.message : 'Unable to load The Loom workspace.'
          );
        }
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [ownerId]);

  const activeDoctrine = useMemo(() => {
    return (
      doctrines.find((d) => d.id === activeDoctrineId) ||
      doctrines[0] ||
      buildDefaultMimiBrandDoctrine(ownerId)
    );
  }, [doctrines, activeDoctrineId, ownerId]);

  const activeCampaign = useMemo(
    () => campaigns.find((c) => c.id === activeCampaignId) || null,
    [campaigns, activeCampaignId]
  );

  const activeCampaignDoctrine = useMemo(() => {
    if (!activeCampaign) return activeDoctrine;
    return (
      doctrines.find((d) => d.id === activeCampaign.brandDoctrineId) || activeDoctrine
    );
  }, [activeCampaign, doctrines, activeDoctrine]);

  const calibrationCapabilities = useMemo(
    () => detectAvailableCalibrationCapabilities(tailorCalibration, activeDoctrine),
    [tailorCalibration, activeDoctrine]
  );

  const persistCampaign = useCallback(
    (next: LoomCampaignRecord) => {
      setCampaigns((prev) => {
        const exists = prev.some((c) => c.id === next.id);
        return exists ? prev.map((c) => (c.id === next.id ? next : c)) : [next, ...prev];
      });
      void saveLoomCampaign(ownerId, next);
    },
    [ownerId]
  );

  // Explicit Studio / Archive Edition -> The Loom Share Kit handoff
  const consumedZineHandoffRef = useRef<string | null>(null);
  useEffect(() => {
    if (!incomingZineHandoff) return;
    const handoffKey = `${incomingZineHandoff.id}_${incomingZineHandoff.timestamp || incomingZineHandoff.revisionNumber || 0}`;
    if (consumedZineHandoffRef.current === handoffKey) return;
    consumedZineHandoffRef.current = handoffKey;

    setShareKitZineId(incomingZineHandoff.id);
    setView('share_kit');
    setErrorMessage(null);
    setStatusMessage(null);
    resetScrollToTop();
    onConsumeZineHandoff?.();
  }, [incomingZineHandoff, resetScrollToTop, onConsumeZineHandoff]);

  // --- Overview Actions ---
  const handleOpenCampaign = useCallback(
    (campaignId: string) => {
      captureWorkspaceScroll();
      lastOpenedCampaignIdRef.current = campaignId;
      setActiveCampaignId(campaignId);
      setView('compiler');
      setStatusMessage(null);
      setErrorMessage(null);
      resetScrollToTop();
    },
    [captureWorkspaceScroll, resetScrollToTop]
  );

  const handleOpenDoctrineFoundation = useCallback(() => {
    captureWorkspaceScroll();
    setView('foundation_doctrine');
    resetScrollToTop();
  }, [captureWorkspaceScroll, resetScrollToTop]);

  const handleOpenAudienceFoundation = useCallback(() => {
    captureWorkspaceScroll();
    setView('foundation_audience');
    resetScrollToTop();
  }, [captureWorkspaceScroll, resetScrollToTop]);

  const handleBackToOverview = useCallback(() => {
    shouldRestoreWorkspaceScrollRef.current = true;
    setView('overview');
  }, []);

  const handleCreateNewCampaign = useCallback(() => {
    captureWorkspaceScroll();
    const draft = createNewLoomCampaignDraft({
      uid: ownerId,
      doctrine: activeDoctrine,
      audiences,
      calibrationMode: defaultCalibrationMode,
      contextualSeedingEnabled:
        contextualSeedingEnabled && defaultCalibrationMode !== 'unconditioned',
      tailorCalibration,
    });
    persistCampaign(draft);
    lastOpenedCampaignIdRef.current = draft.id;
    setActiveCampaignId(draft.id);
    setView('compiler');
    setErrorMessage(null);
    setStatusMessage(
      contextualSeedingEnabled && defaultCalibrationMode !== 'unconditioned'
        ? 'Created new Stage 1 campaign with editable contextual proposals. Stages 2–4 remain queued until you compile.'
        : 'Created new Stage 1 campaign.'
    );
    resetScrollToTop();
  }, [
    captureWorkspaceScroll,
    resetScrollToTop,
    ownerId,
    activeDoctrine,
    audiences,
    defaultCalibrationMode,
    contextualSeedingEnabled,
    tailorCalibration,
    persistCampaign,
  ]);

  const handleDeleteCampaign = useCallback(
    (campaignId: string) => {
      setCampaigns((prev) => prev.filter((c) => c.id !== campaignId));
      if (activeCampaignId === campaignId) {
        setActiveCampaignId('');
      }
      void removeLoomCampaign(ownerId, campaignId);
      setStatusMessage('Removed campaign from workspace.');
    },
    [ownerId, activeCampaignId]
  );

  const handleRestoreReferenceCampaign = useCallback(() => {
    const seed = buildDefaultSeedCampaign({
      uid: ownerId,
      doctrine: activeDoctrine,
      audiences,
      zines,
      pocketItems,
    });
    persistCampaign(seed);
    setStatusMessage('Restored reference campaign "Taste is a language."');
  }, [ownerId, activeDoctrine, audiences, zines, pocketItems, persistCampaign]);

  // --- Foundations Actions (Brand Doctrine & Audience Intelligence) ---
  const handleSaveDoctrine = useCallback(
    async (nextDoc: LoomBrandDoctrine, isVersionBump: boolean) => {
      setDoctrines((prev) => prev.map((d) => (d.id === nextDoc.id ? nextDoc : d)));
      await saveLoomDoctrine(ownerId, nextDoc).catch(() => {});

      // Selective invalidation: mark campaigns bound to this doctrine as stale
      // without silently overwriting any approved outputs!
      if (isVersionBump) {
        setCampaigns((prev) =>
          prev.map((camp) => {
            if (camp.brandDoctrineId !== nextDoc.id) return camp;
            const invalidated = markLoomDownstreamStale(
              camp,
              'doctrine',
              `Brand Doctrine ${nextDoc.brandName} updated to ${nextDoc.versionLabel}.`,
              nextDoc
            );
            void saveLoomCampaign(ownerId, invalidated);
            return invalidated;
          })
        );
      }
    },
    [ownerId]
  );

  const handleCreateDoctrine = useCallback(
    async (newDoc: LoomBrandDoctrine) => {
      setDoctrines((prev) => [newDoc, ...prev]);
      setActiveDoctrineId(newDoc.id);
      await saveLoomDoctrine(ownerId, newDoc).catch(() => {});
    },
    [ownerId]
  );

  const handleSaveAudience = useCallback(
    async (segment: LoomAudienceSegment) => {
      setAudiences((prev) => {
        const exists = prev.some((a) => a.id === segment.id);
        return exists ? prev.map((a) => (a.id === segment.id ? segment : a)) : [...prev, segment];
      });
      await saveLoomAudienceSegment(ownerId, segment).catch(() => {});
    },
    [ownerId]
  );

  const handleDeleteAudience = useCallback(
    async (segmentId: string) => {
      const next = await removeLoomAudienceSegment(ownerId, segmentId);
      setAudiences(next);
    },
    [ownerId]
  );

  // --- 4-Stage Campaign Compiler Actions ---
  const handleSelectStage = useCallback(
    (stage: LoomCompilerStage) => {
      if (!activeCampaign) return;
      const hydrated = hydrateLoomCampaignStageState(activeCampaign, activeCampaignDoctrine);
      persistCampaign({
        ...activeCampaign,
        stageState: {
          ...hydrated,
          currentStage: stage,
        },
      });
    },
    [activeCampaign, activeCampaignDoctrine, persistCampaign]
  );

  const handleUpdateCampaign = useCallback(
    (
      next: LoomCampaignRecord,
      changedStage?: 'originate' | 'direction' | 'dossiers',
      staleReason?: string
    ) => {
      const doc =
        doctrines.find((d) => d.id === next.brandDoctrineId) || activeDoctrine;
      const finalRecord = changedStage
        ? markLoomDownstreamStale(
            next,
            changedStage,
            staleReason || 'Upstream campaign specification updated.',
            doc
          )
        : next;
      persistCampaign(finalRecord);
    },
    [doctrines, activeDoctrine, persistCampaign]
  );

  const handleCompileDirection = useCallback(() => {
    if (!activeCampaign) return;
    setErrorMessage(null);
    const compiled = compileLoomStageDirection({
      campaign: activeCampaign,
      doctrine: activeCampaignDoctrine,
      allAudiences: audiences,
      zines,
      pocketItems,
    });
    persistCampaign(compiled);
    setStatusMessage('Compiled Stage 2 Direction (Source Campaign Thesis & Creative Approaches).');
  }, [activeCampaign, activeCampaignDoctrine, audiences, zines, pocketItems, persistCampaign]);

  const handleSynthesizeDirectionWithGemini = useCallback(async () => {
    if (!activeCampaign) return;
    setIsSynthesizingGemini(true);
    setErrorMessage(null);
    try {
      const synthesized = await synthesizeLoomCampaignWithGemini({
        campaign: activeCampaign,
        doctrine: activeCampaignDoctrine,
        allAudiences: audiences,
        mode: 'full_campaign',
      });
      const prevStage = hydrateLoomCampaignStageState(activeCampaign, activeCampaignDoctrine);
      const next: LoomCampaignRecord = {
        ...activeCampaign,
        sourceCampaign: {
          ...activeCampaign.sourceCampaign,
          canonicalThesis: synthesized.sourceCampaign.canonicalThesis,
        },
        creativeApproaches: synthesized.creativeApproaches,
        stageState: {
          ...prevStage,
          currentStage: 'direction',
          directionCompiledAt: Date.now(),
          directionStale: false,
          dossiersStale: activeCampaign.platformDossiers.length > 0 ? true : false,
          packageStale: prevStage.packageMode !== 'none' ? true : false,
          staleReason:
            activeCampaign.platformDossiers.length > 0
              ? 'Direction deepened with Gemini. Recompile dossiers when ready.'
              : null,
        },
        updatedAt: Date.now(),
      };
      persistCampaign(next);
      setStatusMessage('Deepened Source Campaign Thesis and Creative Approaches with Gemini.');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Gemini synthesis failed; deterministic outputs remain intact.'
      );
    } finally {
      setIsSynthesizingGemini(false);
    }
  }, [activeCampaign, activeCampaignDoctrine, audiences, persistCampaign]);

  const handleCompileDossiers = useCallback(() => {
    if (!activeCampaign) return;
    setErrorMessage(null);
    const compiled = compileLoomStageDossiers({
      campaign: activeCampaign,
      doctrine: activeCampaignDoctrine,
      allAudiences: audiences,
      forceRecompileApproved: false,
    });
    persistCampaign(compiled);
    setStatusMessage(
      `Compiled ${compiled.platformDossiers.length} independent dossiers while preserving approved dossiers.`
    );
  }, [activeCampaign, activeCampaignDoctrine, audiences, persistCampaign]);

  const handleRegenerateSingleDossier = useCallback(
    async (channelId: string, useGemini: boolean) => {
      if (!activeCampaign) return;
      setRegeneratingChannelId(channelId);
      setErrorMessage(null);
      try {
        let updated: LoomCampaignRecord;
        if (useGemini) {
          updated = await synthesizeLoomCampaignWithGemini({
            campaign: activeCampaign,
            doctrine: activeCampaignDoctrine,
            allAudiences: audiences,
            mode: 'single_channel',
            targetChannelId: channelId,
          });
        } else {
          updated = regenerateSinglePlatformDossier({
            campaign: activeCampaign,
            targetChannelId: channelId,
            doctrine: activeCampaignDoctrine,
            allAudiences: audiences,
          });
        }
        const invalidated = markLoomDownstreamStale(
          updated,
          'dossiers',
          `Regenerated single dossier (${channelId}) while preserving all unrelated dossiers.`,
          activeCampaignDoctrine
        );
        persistCampaign(invalidated);
        setStatusMessage(
          `Recompiled ${channelId} dossier only. Unrelated approved dossiers remained untouched.`
        );
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to regenerate selected dossier.'
        );
      } finally {
        setRegeneratingChannelId(null);
      }
    },
    [activeCampaign, activeCampaignDoctrine, audiences, persistCampaign]
  );

  const handleOpenDraftPackage = useCallback(() => {
    if (!activeCampaign) return;
    setErrorMessage(null);
    const built = buildLoomPackage({
      campaign: activeCampaign,
      doctrine: activeCampaignDoctrine,
      mode: 'draft',
    });
    persistCampaign(built);
    setStatusMessage(
      'Built provisional Draft Build Package for exploration. Complete Lift verification to authorize production chamber dispatch.'
    );
  }, [activeCampaign, activeCampaignDoctrine, persistCampaign]);

  const handleOpenLiftVerification = useCallback(() => {
    if (!activeCampaign) return;
    // Ensure deduplicated manifest is computed for accurate Lift fact summary
    const withManifest =
      activeCampaign.assetManifest.length > 0
        ? activeCampaign
        : buildLoomPackage({
            campaign: activeCampaign,
            doctrine: activeCampaignDoctrine,
            mode: 'draft',
          });
    const spec = buildLoomLiftCheckpointSpec(withManifest, activeCampaignDoctrine);
    setLiftSpec(spec);
  }, [activeCampaign, activeCampaignDoctrine]);

  const handleConfirmLiftApproval = useCallback(() => {
    if (!activeCampaign || !liftSpec) return;
    const authorization = recordAuthorizedOperation({
      spec: liftSpec,
      subjectLabel: `${activeCampaign.name} (${activeCampaign.canonicalRef})`,
    });

    const approved = buildLoomPackage({
      campaign: activeCampaign,
      doctrine: activeCampaignDoctrine,
      mode: 'approved',
      liftScopeToken: liftSpec.scopeToken,
    });

    persistCampaign(approved);
    reconcileOperationResult(authorization.id, {
      status: 'completed',
      actualResultSummary: `Sealed Loom campaign ${approved.name} Revision v${approved.revision}.`,
    });
    setLiftSpec(null);
    setErrorMessage(null);
    setStatusMessage(
      `Approved Production Package v${approved.revision} via Lift. Chamber dispatch is now authorized.`
    );
  }, [activeCampaign, activeCampaignDoctrine, liftSpec, persistCampaign]);

  if (view === 'share_kit') {
    return (
      <LoomShareKitStudio
        uid={ownerId}
        zines={zines}
        pocketItems={pocketItems}
        initialZineId={shareKitZineId}
        onOpenLegacyCampaigns={() => {
          setView('overview');
          resetScrollToTop();
        }}
        onOpenStudio={
          onDispatchToChamber
            ? () =>
                onDispatchToChamber({
                  targetChamber: 'studio',
                  campaignId: 'share_kit',
                  campaignName: 'Share Kit Studio',
                  campaignRef: 'share_kit',
                  assetTitle: 'New Edition',
                  directivePrompt: '',
                })
            : undefined
        }
      />
    );
  }

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl p-8 space-y-5">
          <div className="h-7 w-40 bg-stone-200 dark:bg-zinc-800 rounded animate-pulse" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="h-32 bg-stone-100 dark:bg-zinc-800/60 rounded-xl animate-pulse" />
            <div className="h-32 bg-stone-100 dark:bg-zinc-800/60 rounded-xl animate-pulse" />
          </div>
          <div className="h-24 bg-stone-100 dark:bg-zinc-800/60 rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-50/70 dark:bg-zinc-950 text-stone-900 dark:text-zinc-100">
      {/* Return Strip back to Primary Share Kit Studio */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => {
            setView('share_kit');
            resetScrollToTop();
          }}
          className="text-xs font-medium text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100 underline underline-offset-4 cursor-pointer"
        >
          ← Back to Share Kit Studio
        </button>
        <span className="text-xs font-mono text-stone-400 dark:text-zinc-500">
          Campaign Dossiers Archive
        </span>
      </div>

      {/* Feedback Banner */}
      {(statusMessage || errorMessage) && (
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <div
            role="status"
            className={`px-4 py-2.5 rounded-xl border text-xs flex items-center justify-between gap-4 ${
              errorMessage
                ? 'bg-red-50/80 dark:bg-red-950/40 border-red-200 dark:border-red-900 text-red-800 dark:text-red-200'
                : 'bg-white dark:bg-zinc-900 border-stone-200 dark:border-zinc-800 text-stone-800 dark:text-zinc-200'
            }`}
          >
            <span>{errorMessage || statusMessage}</span>
            <button
              type="button"
              onClick={() => {
                setStatusMessage(null);
                setErrorMessage(null);
              }}
              className="underline whitespace-nowrap shrink-0"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* VIEW 1: COMPACT WORKSPACE OVERVIEW */}
      {view === 'overview' && (
        <LoomWorkspaceOverview
          doctrines={doctrines}
          activeDoctrine={activeDoctrine}
          audiences={audiences}
          campaigns={campaigns}
          calibrationCapabilities={calibrationCapabilities}
          defaultCalibrationMode={defaultCalibrationMode}
          contextualSeedingEnabled={contextualSeedingEnabled}
          onChangeDefaultCalibrationMode={(mode) => {
            setDefaultCalibrationMode(mode);
            if (mode === 'unconditioned') {
              setContextualSeedingEnabled(false);
            }
          }}
          onToggleContextualSeeding={(enabled) => setContextualSeedingEnabled(enabled)}
          onOpenDoctrineFoundation={handleOpenDoctrineFoundation}
          onOpenAudienceFoundation={handleOpenAudienceFoundation}
          onOpenCampaign={handleOpenCampaign}
          onCreateNewCampaign={handleCreateNewCampaign}
          onDeleteCampaign={handleDeleteCampaign}
          onRestoreReferenceCampaign={handleRestoreReferenceCampaign}
        />
      )}

      {/* VIEW 2: PERSISTENT FOUNDATIONS (BRAND DOCTRINE / AUDIENCE MATRIX) */}
      {(view === 'foundation_doctrine' || view === 'foundation_audience') && (
        <LoomFoundationsView
          mode={view === 'foundation_doctrine' ? 'doctrine' : 'audience'}
          ownerId={ownerId}
          doctrines={doctrines}
          activeDoctrine={activeDoctrine}
          audiences={audiences}
          tailorCalibration={tailorCalibration}
          onBackToOverview={handleBackToOverview}
          onSwitchMode={(m) => {
            setView(m === 'doctrine' ? 'foundation_doctrine' : 'foundation_audience');
            resetScrollToTop();
          }}
          onSelectDoctrine={(id) => setActiveDoctrineId(id)}
          onSaveDoctrine={handleSaveDoctrine}
          onCreateDoctrine={handleCreateDoctrine}
          onSaveAudience={handleSaveAudience}
          onDeleteAudience={handleDeleteAudience}
        />
      )}

      {/* VIEW 3: FOUR-STAGE CAMPAIGN COMPILER */}
      {view === 'compiler' && activeCampaign && (
        <LoomCampaignCompiler
          campaign={activeCampaign}
          doctrines={doctrines}
          activeDoctrine={activeCampaignDoctrine}
          audiences={audiences}
          zines={zines}
          pocketItems={pocketItems}
          tailorCalibration={tailorCalibration}
          calibrationCapabilities={calibrationCapabilities}
          isSynthesizingGemini={isSynthesizingGemini}
          regeneratingChannelId={regeneratingChannelId}
          onBackToOverview={handleBackToOverview}
          onSelectStage={handleSelectStage}
          onUpdateCampaign={handleUpdateCampaign}
          onCompileDirection={handleCompileDirection}
          onSynthesizeDirectionWithGemini={handleSynthesizeDirectionWithGemini}
          onCompileDossiers={handleCompileDossiers}
          onRegenerateSingleDossier={handleRegenerateSingleDossier}
          onOpenDraftPackage={handleOpenDraftPackage}
          onOpenLiftVerification={handleOpenLiftVerification}
          onDispatchToChamber={onDispatchToChamber}
        />
      )}

      {/* Lift Verification Modal */}
      <EditorialCheckpointModal
        spec={liftSpec}
        onCancel={() => setLiftSpec(null)}
        onConfirm={handleConfirmLiftApproval}
      />
    </div>
  );
};

export default TheLoomChamber;

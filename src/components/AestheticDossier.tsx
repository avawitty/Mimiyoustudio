import { ChamberInterior, ChamberInstruments } from './ChamberInterior';
import React, { useState, useMemo, useEffect } from 'react';
import {
  AestheticDossierRecord,
  DossierBoundaryCategory,
  DossierBoundaryItem,
  DossierDialecticItem,
  DossierDriftAlert,
  DossierJsonLdSource,
  DossierMotifItem,
  DossierCulturalLineageItem,
  DossierPortraitSource,
  DossierReusableDirectiveItem,
  LinguisticSignatureRecord,
  LinguisticCorpusSample,
  IdiolectObservation,
  LinguisticRefractionItem,
  LexicalRecord,
  LexiconAdoptionState,
  SavedSemioticSlip,
  ZineMetadata,
  DollRecord,
} from '../types';
import { useUser } from '../contexts/UserContext';
import {
  saveLocalDossier,
  getLocalDossierSnapshots,
  saveLocalDossierSnapshot,
  reconcileAccountAestheticDossier,
  getLocalLinguisticSignature,
  saveLocalLinguisticSignature,
  getLocalZines,
  getLocalWardrobeItems,
  getLocalSavedEdits,
  getLocalTreatmentRecipes,
  getLocalScryFindings,
  DOLL_CABINET_UPDATED_EVENT,
} from '../services/localArchive';
import {
  compileAestheticSignature,
  loadSignatureSignalOverrides,
  setSignatureSignalApproval,
} from '../utils/signatureCompiler';
import { createUniversalReference } from '../utils/universalReferenceCompiler';
import {
  DOSSIER_FOLIO_CHAPTERS,
  describeDossierEpistemicSummary,
} from '../utils/interiorContinuity';
import { createEditorialSvgDataUri } from '../utils/zineLogic';
import {
  synthesizeLinguisticSignature,
  computeDeterministicStylometry,
  extractStructuralAnnotations,
  extractWritingSamplesFromZines,
  mergeZineSamplesIntoLinguisticSignature,
  buildDeterministicObservationsFromSamples,
  distillIdiolectDirectionFromSamples,
  appendApprovedDirectiveToSignature,
} from '../services/idiolectService';
import {
  fetchCompleteDolls,
  fetchCompleteIdiolect,
  fetchCompleteIssues,
  fetchCompleteTreatmentRecipes,
  saveCompleteDoll,
  saveCompleteIdiolect,
} from '../services/workspaceRecords';
import {
  getActivePassportStamps,
  getApprovedManifestations,
  revokeDollManifestation,
  selectActiveManifestation,
} from '../utils/dollPassport';
import { isMimiExampleDoll } from '../utils/dollSafety';
import { DollPassportEditorModal } from './DollPassportEditorModal';
import {
  fetchCompleteSemioticSlips,
  getLocalSemioticSlips,
} from '../services/semioticSlips';
import {
  fetchCompleteFoundryMotifs,
  fetchCompleteFoundryPresets,
} from '../services/foundryStore';
import {
  hydrateCustomChromaticThemes,
  MIMI_CHROMATIC_THEMES_UPDATED_EVENT,
} from '../services/chromaticThemeLibrary';
import { buildAccountDossierJsonLd } from '../utils/dossierIntelligence';
import {
  getUnratifiedLexicon,
  partitionLexiconForDossier,
  proposeLexiconTerm,
  removeLexiconRecordInStore,
  updateLexiconRecordInStore,
} from '../utils/unratifiedLexicon';
import { getTierDisplayMeta } from '../utils/founderAndTierDiscernment';
import { DossierBentoDashboard } from './DossierBentoDashboard';
import { DossierJsonLdModal } from './DossierJsonLdModal';
import { DialecticEvolutionChart } from './DialecticEvolutionChart';
import { DestinationControls } from './DestinationControls';
import { UnratifiedLexiconPanel } from './UnratifiedLexiconPanel';
import { SemioticSlipsCabinet } from './SemioticSlipsCabinet';
import { DossierCelestialCard } from './DossierCelestialCard';
import { DossierThesisReadingCard } from './DossierThesisReadingCard';
import { MimiMintDossierPanel } from './MimiMintDossierPanel';
import { useMimiSuggestions } from '../hooks/useMimiSuggestions';
import { MimiObservationCard } from './intelligence/MimiObservationCard';
import { SuggestionEvidenceDrawer } from './intelligence/SuggestionEvidenceDrawer';
import type { ScryInquiryContext } from '../types/aestheticIntelligence';
import {
  Sliders,
  Sparkles,
  History,
  Check,
  Copy,
  Download,
  FileJson,
  Trash2,
  Compass,
  Edit3,
  Camera,
  CheckCircle2,
  RefreshCw,
  FolderOpen,
  ShieldCheck,
  AlertTriangle,
  BookOpen,
  MessageSquare,
  Mic,
  Layers,
  Activity,
  Plus,
  Upload,
  X,
  ChevronRight,
  ArrowRight,
  ArrowUpRight,
  Quote,
  Loader2,
  UserCheck,
} from 'lucide-react';

interface AestheticDossierProps {
  onApplyToStudio?: (directiveBlock: string) => void;
  onExploreInScry?: (seed: string, context?: ScryInquiryContext) => void;
  onOpenTailor?: () => void;
  onOpenPocket?: () => void;
  onOpenFoundry?: () => void;
  onOpenLoom?: () => void;
}

export const AestheticDossier: React.FC<AestheticDossierProps> = ({
  onApplyToStudio,
  onExploreInScry,
  onOpenTailor,
  onOpenPocket,
  onOpenFoundry,
  onOpenLoom,
}) => {
  const { user, profile, updateProfile, activeTier, isPrivilegedCurator } = useUser();
  const uid = user?.uid || profile?.uid || 'ghost_user';

  // Active working dossier reconciled with live account data
  const [dossier, setDossier] = useState<AestheticDossierRecord>(() =>
    reconcileAccountAestheticDossier(uid, profile, { userEmail: user?.email })
  );

  const homeSuggestions = useMimiSuggestions({
    surface: 'home',
    onExploreInScry,
  });

  // Snapshot ledger & live zines (local + cloud hydrated) for temporal synthesis & Idiolect corpus
  const [snapshots, setSnapshots] = useState<AestheticDossierRecord[]>(() =>
    getLocalDossierSnapshots(uid)
  );
  const [accountZines, setAccountZines] = useState<ZineMetadata[]>(() =>
    getLocalZines(uid)
  );
  const [savedSlips, setSavedSlips] = useState<SavedSemioticSlip[]>(() =>
    getLocalSemioticSlips(uid)
  );
  const [treatmentsVersion, setTreatmentsVersion] = useState(0);
  const [passportDolls, setPassportDolls] = useState<DollRecord[]>([]);

  const userPassportDolls = useMemo(
    () => passportDolls.filter((d) => !isMimiExampleDoll(d)),
    [passportDolls]
  );

  const collectedPassportItems = useMemo(() => {
    const items: Array<{
      doll: DollRecord;
      manifestation: ReturnType<typeof getApprovedManifestations>[number];
    }> = [];
    for (const doll of userPassportDolls) {
      for (const manifestation of getApprovedManifestations(doll)) {
        items.push({ doll, manifestation });
      }
    }
    return items.sort((a, b) =>
      String(b.manifestation.createdAt || '').localeCompare(String(a.manifestation.createdAt || ''))
    );
  }, [userPassportDolls]);

  const collectedPassportStamps = useMemo(() => {
    const stamps: Array<{
      doll: DollRecord;
      stamp: ReturnType<typeof getActivePassportStamps>[number];
    }> = [];
    for (const doll of userPassportDolls) {
      for (const stamp of getActivePassportStamps(doll)) {
        stamps.push({ doll, stamp });
      }
    }
    return stamps.sort((a, b) =>
      String(b.stamp.stampedAt || '').localeCompare(String(a.stamp.stampedAt || ''))
    );
  }, [userPassportDolls]);

  const handleDossierSelectManifestation = async (
    doll: DollRecord,
    manifestationId: string | null
  ) => {
    try {
      const updated = selectActiveManifestation(doll, manifestationId);
      const next = await saveCompleteDoll(uid, updated);
      setPassportDolls(next);
      triggerToast(
        manifestationId
          ? 'Set as active Doll Passport reference.'
          : 'Reverted active reference to canonical Doll portrait.'
      );
    } catch {
      triggerToast('Could not update active Doll Passport reference.');
    }
  };

  const handleDossierRevokeManifestation = async (
    doll: DollRecord,
    manifestationId: string
  ) => {
    try {
      const updated = revokeDollManifestation(doll, manifestationId);
      const next = await saveCompleteDoll(uid, updated);
      setPassportDolls(next);
      triggerToast('Removed collectible from Doll Passport.');
    } catch {
      triggerToast('Could not remove collectible right now.');
    }
  };

  const [isPassportEditorOpen, setIsPassportEditorOpen] = useState(false);

  const openProfileDollPassport = () => {
    try {
      sessionStorage.setItem(
        'mimi_pending_vault_focus',
        JSON.stringify({ tab: 'account', sectionId: 'vault-doll-passport' })
      );
      window.dispatchEvent(
        new CustomEvent('mimi:open-vault-focus', {
          detail: { tab: 'account', sectionId: 'vault-doll-passport' },
        })
      );
    } catch {
      // ignore storage errors
    }
  };

  const savedSlipsCounts = useMemo(() => {
    const active = savedSlips.filter((s) => s.status !== 'archived');
    return {
      total: active.length,
      yellow: active.filter((s) => s.slipColor === 'yellow').length,
      pink: active.filter((s) => s.slipColor === 'pink').length,
      white: active.filter((s) => s.slipColor === 'white').length,
    };
  }, [savedSlips]);

  // The Unratified Lexicon state (researched vs adopted personal terms)
  const [lexiconRecords, setLexiconRecords] = useState<LexicalRecord[]>(() =>
    getUnratifiedLexicon(uid)
  );
  const lexiconPartition = useMemo(
    () => partitionLexiconForDossier(lexiconRecords),
    [lexiconRecords]
  );

  // 6-Dimension Compiled Aesthetic Signature (Visual, Linguistic, Curatorial, Material, Research, Editorial)
  const [signatureOverrides, setSignatureOverrides] = useState(() =>
    loadSignatureSignalOverrides(uid)
  );
  const compiledSignature = useMemo(
    () =>
      compileAestheticSignature({
        wardrobeItems: getLocalWardrobeItems(uid),
        edits: getLocalSavedEdits(uid),
        treatments: getLocalTreatmentRecipes(uid),
        linguisticSignature: getLocalLinguisticSignature(uid),
        scryFindings: getLocalScryFindings(uid),
        zines: accountZines,
        dossier,
        overrides: signatureOverrides,
      }),
    [uid, accountZines, dossier, signatureOverrides, treatmentsVersion]
  );

  const handleToggleSignatureSignal = (signalId: string, nextState: 'approved' | 'excluded') => {
    const updated = setSignatureSignalApproval(uid, signalId, nextState);
    setSignatureOverrides(updated);
    triggerToast(
      nextState === 'approved'
        ? 'Approved signature signal for Studio referencing.'
        : 'Excluded signature signal from Studio compilation.'
    );
  };

  const handleStageSignatureDimension = (dimKey: keyof typeof compiledSignature.dimensions) => {
    const dim = compiledSignature.dimensions[dimKey];
    const ref = createUniversalReference({
      sourceType: 'signature_dimension',
      sourceId: dim.key,
      sourceVersion: compiledSignature.version,
      displayLabel: dim.title,
      aliasToken: dim.aliasToken,
      intent: dim.key === 'visual' ? 'composition' : 'narrative',
      fidelity: 'interpretive',
      authorizedFields: ['metadata', 'directives'],
      publicationPermission: false,
    });
    try {
      const existingRaw = sessionStorage.getItem('mimi_pending_studio_concordance_refs');
      const existing = existingRaw ? JSON.parse(existingRaw) : [];
      sessionStorage.setItem(
        'mimi_pending_studio_concordance_refs',
        JSON.stringify([...existing.filter((r: any) => r.sourceId !== ref.sourceId), ref])
      );
      window.dispatchEvent(
        new CustomEvent('mimi:bridge-to-studio', {
          detail: { concordanceReferences: [ref] },
        })
      );
    } catch {}
    if (onApplyToStudio) {
      onApplyToStudio(`Apply ${dim.aliasToken} (${dim.title}): ${dim.directiveSummary}`);
    } else {
      triggerToast(`Staged ${dim.aliasToken} for Studio.`);
    }
  };

  // UI state — defaults to the new Bento Dashboard (or deep-linked pending tab such as 'slips')
  const [activeTab, setActiveTab] = useState<
    | 'bento'
    | 'audit'
    | 'formal'
    | 'atmospheric'
    | 'cultural'
    | 'symbolic'
    | 'dialectics'
    | 'boundaries'
    | 'provenance'
    | 'idiolect'
    | 'jsonld'
    | 'lexicon'
    | 'slips'
  >(() => {
    try {
      const pending = sessionStorage.getItem('mimi_pending_dossier_tab');
      if (pending) {
        sessionStorage.removeItem('mimi_pending_dossier_tab');
        const allowed = new Set([
          'bento', 'audit', 'formal', 'atmospheric', 'cultural', 'symbolic',
          'dialectics', 'boundaries', 'provenance', 'idiolect', 'jsonld', 'lexicon', 'slips',
        ]);
        if (allowed.has(pending)) return pending as any;
      }
    } catch {}
    return 'bento';
  });
  const [showZinePickerForIdiolect, setShowZinePickerForIdiolect] = useState(false);
  const [selectedZineIdsForIdiolect, setSelectedZineIdsForIdiolect] = useState<string[]>([]);
  const [showJsonLdModal, setShowJsonLdModal] = useState(false);
  const [copiedDirectiveId, setCopiedDirectiveId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isEditingStatement, setIsEditingStatement] = useState(false);
  const [statementDraft, setStatementDraft] = useState(dossier.statement);

  // Idiolect & Linguistic Signature state
  const [linguisticSignature, setLinguisticSignature] = useState<LinguisticSignatureRecord>(() =>
    getLocalLinguisticSignature(uid)
  );
  const [isSynthesizingIdiolect, setIsSynthesizingIdiolect] = useState(false);
  const [activeEvidenceModal, setActiveEvidenceModal] = useState<IdiolectObservation | null>(null);
  const [showCalibrationModal, setShowCalibrationModal] = useState(false);
  const [calibrationDraft, setCalibrationDraft] = useState({
    imageDesc:
      'Classical sculpted marble limbs in raking light establishing chiaroscuro—not to idealize form, but to record how stone captures afternoon stillness.',
    conceptExplain:
      'Negative space is not empty void; it is the silent substrate that gives adjacent typography weight and allows the reader to breathe between paragraphs.',
    audienceCatalog:
      'The limestone facade embodies mid-century rationalist restraint, where unpolished travertine absorbs ambient illumination rather than deflecting it.',
    audienceInformal:
      'I love how raw this wall feels—it doesn’t feel shiny or staged like modern stuff, just quiet and worn in.',
  });
  const [showAddSampleDrawer, setShowAddSampleDrawer] = useState(false);
  const [newSampleTitle, setNewSampleTitle] = useState('');
  const [newSampleText, setNewSampleText] = useState('');
  const [newSampleModality, setNewSampleModality] = useState<'writing' | 'speech'>('writing');
  const [newSampleIsVerbatim, setNewSampleIsVerbatim] = useState(true);
  const [selectedRefractionId, setSelectedRefractionId] = useState<string | null>(null);

  // Boundary modal/input
  const [newBoundaryRule, setNewBoundaryRule] = useState('');
  const [newBoundaryRationale, setNewBoundaryRationale] = useState('');
  const [newBoundaryCategory, setNewBoundaryCategory] =
    useState<DossierBoundaryCategory>('not_me');

  // Dialectic input
  const [newPoleA, setNewPoleA] = useState('');
  const [newPoleB, setNewPoleB] = useState('');
  const [newPoleNotes, setNewPoleNotes] = useState('');

  // Motif input
  const [newMotifName, setNewMotifName] = useState('');
  const [newMotifSignificance, setNewMotifSignificance] = useState('');

  // Lineage input
  const [newLineageName, setNewLineageName] = useState('');
  const [newLineageAttr, setNewLineageAttr] = useState('');
  const [newLineageEra, setNewLineageEra] = useState('');
  const [newLineageWhy, setNewLineageWhy] = useState('');

  // Resolve accurate user tier discernment from server-verified commerce state
  const isSignedInCloudAccount = Boolean(user && !user.isAnonymous && !uid.startsWith('ghost_'));
  const activeTierMeta = getTierDisplayMeta(isSignedInCloudAccount ? activeTier : 'free_reader', {
    isGhost: !isSignedInCloudAccount,
    isPrivilegedCurator: isSignedInCloudAccount && isPrivilegedCurator,
  });

  // Reactive sync whenever uid, user email, or profile updates (+ cloud hydration for Zines, Slips, Idiolect & Treatments)
  useEffect(() => {
    let active = true;
    const reconciled = reconcileAccountAestheticDossier(uid, profile, {
      userEmail: user?.email,
    });
    setDossier(reconciled);
    setStatementDraft(reconciled.statement);
    setSnapshots(getLocalDossierSnapshots(uid));
    setLinguisticSignature(getLocalLinguisticSignature(uid));
    setLexiconRecords(getUnratifiedLexicon(uid));
    const localZines = getLocalZines(uid);
    setAccountZines(localZines);
    setSavedSlips(getLocalSemioticSlips(uid));

    fetchCompleteIssues(uid, localZines)
      .then((issues) => {
        if (active && Array.isArray(issues)) {
          setAccountZines(issues);
        }
      })
      .catch(() => {});

    fetchCompleteSemioticSlips(uid)
      .then((slips) => {
        if (active) setSavedSlips(slips);
      })
      .catch(() => {});

    fetchCompleteIdiolect(uid)
      .then((sig) => {
        if (active && sig) setLinguisticSignature(sig);
      })
      .catch(() => {});

    fetchCompleteTreatmentRecipes(uid)
      .then(() => {
        if (active) setTreatmentsVersion((v) => v + 1);
      })
      .catch(() => {});

    const loadPassportDolls = () => {
      fetchCompleteDolls(uid)
        .then((dolls) => {
          if (active && Array.isArray(dolls)) setPassportDolls(dolls);
        })
        .catch(() => {});
    };
    loadPassportDolls();

    // Hydrate current-build chambers (Foundry presets/motifs & Tailor Custom Chromatic Themes)
    Promise.allSettled([
      fetchCompleteFoundryPresets(uid),
      fetchCompleteFoundryMotifs(uid),
      hydrateCustomChromaticThemes(uid),
    ]).then(() => {
      if (!active) return;
      const refreshed = reconcileAccountAestheticDossier(uid, profile, {
        userEmail: user?.email,
      });
      setDossier(refreshed);
    });

    const onSlipsChanged = (ev: Event) => {
      const detail = (ev as CustomEvent<{ uid?: string; slips?: SavedSemioticSlip[] }>).detail;
      if (!detail || !detail.uid || detail.uid === uid) {
        setSavedSlips(detail?.slips || getLocalSemioticSlips(uid));
      }
    };
    const onTreatmentsChanged = () => setTreatmentsVersion((v) => v + 1);
    const onCurrentBuildChamberUpdated = () => {
      if (!active) return;
      const refreshed = reconcileAccountAestheticDossier(uid, profile, {
        userEmail: user?.email,
      });
      setDossier(refreshed);
    };
    const onOpenDossierTab = (ev: Event) => {
      const tab = (ev as CustomEvent<{ tab?: string }>).detail?.tab;
      if (tab) {
        setActiveTab(tab as typeof activeTab);
        try {
          sessionStorage.removeItem('mimi_pending_dossier_tab');
        } catch {}
      }
    };

    window.addEventListener('mimi:semiotic-slips-changed', onSlipsChanged);
    window.addEventListener('mimi:treatments-changed', onTreatmentsChanged);
    window.addEventListener('mimi:foundry-updated', onCurrentBuildChamberUpdated);
    window.addEventListener(MIMI_CHROMATIC_THEMES_UPDATED_EVENT, onCurrentBuildChamberUpdated);
    window.addEventListener('mimi:loom-updated', onCurrentBuildChamberUpdated);
    window.addEventListener('mimi:open-dossier-tab', onOpenDossierTab);
    window.addEventListener(DOLL_CABINET_UPDATED_EVENT, loadPassportDolls);
    window.addEventListener('mimi:doll-cabinet-updated', loadPassportDolls);
    return () => {
      active = false;
      window.removeEventListener('mimi:semiotic-slips-changed', onSlipsChanged);
      window.removeEventListener('mimi:treatments-changed', onTreatmentsChanged);
      window.removeEventListener('mimi:foundry-updated', onCurrentBuildChamberUpdated);
      window.removeEventListener(MIMI_CHROMATIC_THEMES_UPDATED_EVENT, onCurrentBuildChamberUpdated);
      window.removeEventListener('mimi:loom-updated', onCurrentBuildChamberUpdated);
      window.removeEventListener('mimi:open-dossier-tab', onOpenDossierTab);
      window.removeEventListener(DOLL_CABINET_UPDATED_EVENT, loadPassportDolls);
      window.removeEventListener('mimi:doll-cabinet-updated', loadPassportDolls);
    };
  }, [uid, profile, user?.email]);

  // Escape key dismissal for Dossier modal drawers
  useEffect(() => {
    if (!activeEvidenceModal && !showCalibrationModal && !showAddSampleDrawer) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      if (activeEvidenceModal) setActiveEvidenceModal(null);
      else if (showCalibrationModal) setShowCalibrationModal(false);
      else if (showAddSampleDrawer) setShowAddSampleDrawer(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeEvidenceModal, showCalibrationModal, showAddSampleDrawer]);

  const excludedSignalCount = useMemo(
    () =>
      Object.values(signatureOverrides).filter((state) => state === 'excluded').length,
    [signatureOverrides]
  );

  const epistemicSummary = useMemo(
    () =>
      describeDossierEpistemicSummary({
        approvedSignals: compiledSignature.totalApprovedSignals,
        proposedSignals: compiledSignature.totalProposedSignals,
        excludedSignals: excludedSignalCount,
        authoredBoundaries: dossier.boundaries.length,
        snapshotCount: snapshots.length,
        isSignedInCloudAccount,
      }),
    [
      compiledSignature.totalApprovedSignals,
      compiledSignature.totalProposedSignals,
      excludedSignalCount,
      dossier.boundaries.length,
      snapshots.length,
      isSignedInCloudAccount,
    ]
  );

  const triggerToast = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 3800);
  };

  const persistDossier = (updated: AestheticDossierRecord) => {
    saveLocalDossier(updated, uid);
    const refreshed = reconcileAccountAestheticDossier(uid, profile, {
      userEmail: user?.email,
      jsonLdSources: updated.jsonLdSources,
    });
    setDossier(refreshed);
  };

  const handleSyncAndSaveVersion = () => {
    const reconciled = reconcileAccountAestheticDossier(uid, profile, {
      userEmail: user?.email,
    });
    setDossier(reconciled);
    const updatedSnaps = saveLocalDossierSnapshot(reconciled, uid);
    setSnapshots(updatedSnaps);
    triggerToast(
      `Synced ${reconciled.accountAudit?.totalArtifactsAnalyzed || 0} artifacts and saved snapshot ${updatedSnaps[0].versionLabel}.`
    );
  };

  const handleImportJsonLdSources = (incoming: DossierJsonLdSource[]) => {
    if (!incoming.length) return;
    const existing = dossier.jsonLdSources || [];
    const mergedSources = [...incoming, ...existing];
    const reconciled = reconcileAccountAestheticDossier(uid, profile, {
      userEmail: user?.email,
      jsonLdSources: mergedSources,
    });
    setDossier(reconciled);
    setStatementDraft(reconciled.statement);
    triggerToast(
      `Merged ${incoming.length} JSON-LD ${incoming.length === 1 ? 'document' : 'documents'} into Account Dossier.`
    );
  };

  const handleRemoveJsonLdSource = (sourceId: string) => {
    const remaining = (dossier.jsonLdSources || []).filter((s) => s.id !== sourceId);
    const reconciled = reconcileAccountAestheticDossier(uid, profile, {
      userEmail: user?.email,
      jsonLdSources: remaining,
    });
    setDossier(reconciled);
    triggerToast('Removed JSON-LD source and reconciled Account Dossier.');
  };

  const exportedJsonLdText = useMemo(
    () =>
      JSON.stringify(
        buildAccountDossierJsonLd({
          dossier,
          profile,
          linguisticSignature,
        }),
        null,
        2
      ),
    [dossier, profile, linguisticSignature]
  );

  const handleExportDossierJsonLd = () => {
    const handle = (profile?.handle || uid.slice(0, 10)).toLowerCase().replace(/[^a-z0-9_-]+/g, '-');
    const blob = new Blob([exportedJsonLdText], {
      type: 'application/ld+json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mimi_account_dossier_${handle}.jsonld`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    triggerToast(`Exported mimi_account_dossier_${handle}.jsonld`);
  };

  const handleSelectPortraitSource = (source: DossierPortraitSource) => {
    const option = dossier.availablePortraits?.find((p) => p.source === source);
    if (!option) return;
    const updated: AestheticDossierRecord = {
      ...dossier,
      portraitSource: source,
      portraitUrl: option.url,
    };
    persistDossier(updated);
    triggerToast(`Bound Living Visual Portrait to ${option.label}.`);
  };

  const handleUpdateCoordinate = (
    coord: 'contrast' | 'tension' | 'theatricality' | 'warmth',
    value: number
  ) => {
    const nextContrast =
      coord === 'contrast' ? value : dossier.dimensions.formal.contrast;
    const nextWarmth =
      coord === 'warmth' ? value : dossier.dimensions.formal.warmth;
    const nextTension =
      coord === 'tension' ? value : dossier.dimensions.atmospheric.tension;
    const nextTheatricality =
      coord === 'theatricality'
        ? value
        : dossier.dimensions.atmospheric.theatricality;

    const updated: AestheticDossierRecord = {
      ...dossier,
      dimensions: {
        ...dossier.dimensions,
        formal: {
          ...dossier.dimensions.formal,
          contrast: nextContrast,
          warmth: nextWarmth,
        },
        atmospheric: {
          ...dossier.dimensions.atmospheric,
          tension: nextTension,
          theatricality: nextTheatricality,
        },
      },
    };
    persistDossier(updated);

    // Live-sync with UserProfile Tailor frequency
    if (profile) {
      updateProfile({
        ...profile,
        aestheticFrequency: {
          restraint: nextContrast,
          granularity: nextWarmth,
          chiaroscuro: nextTension,
          temporalDrift: nextTheatricality,
        },
        frequencyProfile: {
          ...(profile.frequencyProfile || {}),
          restraint: nextContrast,
          granularity: nextWarmth,
          chiaroscuro: nextTension,
          temporalDrift: nextTheatricality,
        } as any,
      });
    }
  };

  const handleResolveDriftAlert = (
    alert: DossierDriftAlert,
    action: 'promote_to_core' | 'mark_project_only' | 'mark_not_me'
  ) => {
    let nextMotifs = [...dossier.dimensions.symbolic.motifs];
    let nextBoundaries = [...dossier.boundaries];

    if (action === 'promote_to_core') {
      nextMotifs = [
        {
          motif: alert.title,
          significance: `Promoted from ${alert.sourceChamber}: ${alert.detail}`,
          count: 3,
          status: 'approved',
        },
        ...nextMotifs,
      ];
    } else {
      const category: DossierBoundaryCategory =
        action === 'mark_project_only' ? 'project_only' : 'not_me';
      nextBoundaries = [
        {
          id: `bnd_drift_${Date.now()}`,
          category,
          rule: `${alert.title} (${alert.sourceChamber})`,
          rationale: alert.detail,
          createdAt: Date.now(),
        },
        ...nextBoundaries,
      ];
    }

    const nextAlerts = (dossier.accountAudit?.driftAlerts || []).map((a) =>
      a.id === alert.id ? { ...a, resolved: true } : a
    );

    const updated: AestheticDossierRecord = {
      ...dossier,
      dimensions: {
        ...dossier.dimensions,
        symbolic: {
          ...dossier.dimensions.symbolic,
          motifs: nextMotifs,
        },
      },
      boundaries: nextBoundaries,
      accountAudit: dossier.accountAudit
        ? {
            ...dossier.accountAudit,
            driftAlerts: nextAlerts,
          }
        : undefined,
    };

    persistDossier(updated);
    triggerToast(
      action === 'promote_to_core'
        ? `Promoted "${alert.title}" to Approved Motifs.`
        : `Registered "${alert.title}" under ${action === 'mark_project_only' ? 'Project-Only Sandbox' : 'Not-Me Boundary'}.`
    );
  };

  const handleCreateSnapshot = () => {
    const updatedSnaps = saveLocalDossierSnapshot(dossier, uid);
    setSnapshots(updatedSnaps);
    triggerToast(`Archived snapshot ${updatedSnaps[0].versionLabel}. Provenance preserved.`);
  };

  const handleRollbackSnapshot = (snap: AestheticDossierRecord) => {
    persistDossier({
      ...snap,
      versionLabel: `${snap.versionLabel} (Restored)`,
      updatedAt: Date.now(),
    });
    setStatementDraft(snap.statement);
    triggerToast(`Restored living dossier state from ${snap.versionLabel}.`);
  };

  const handleSaveStatement = () => {
    const updated = { ...dossier, statement: statementDraft };
    persistDossier(updated);
    setIsEditingStatement(false);
    triggerToast('Updated aesthetic core thesis.');
  };

  const handleAddBoundary = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBoundaryRule.trim()) return;

    const newBound: DossierBoundaryItem = {
      id: `bnd_${Date.now()}`,
      category: newBoundaryCategory,
      rule: newBoundaryRule.trim(),
      rationale: newBoundaryRationale.trim() || undefined,
      createdAt: Date.now(),
    };

    const updated = {
      ...dossier,
      boundaries: [newBound, ...dossier.boundaries],
    };
    persistDossier(updated);
    setNewBoundaryRule('');
    setNewBoundaryRationale('');
    triggerToast('Boundary registered. Mimi will strictly filter future interpretations.');
  };

  const handleDeleteBoundary = (id: string) => {
    const updated = {
      ...dossier,
      boundaries: dossier.boundaries.filter((b) => b.id !== id),
    };
    persistDossier(updated);
    triggerToast('Boundary removed.');
  };

  const handleAddDialectic = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPoleA.trim() || !newPoleB.trim()) return;

    const newDia: DossierDialecticItem = {
      id: `dia_${Date.now()}`,
      poleA: newPoleA.trim(),
      poleB: newPoleB.trim(),
      balance: 50,
      notes: newPoleNotes.trim() || 'Emergent creative tension awaiting editorial synthesis.',
      status: 'active',
    };

    const updated = {
      ...dossier,
      dialectics: [newDia, ...dossier.dialectics],
    };
    persistDossier(updated);
    setNewPoleA('');
    setNewPoleB('');
    setNewPoleNotes('');
    triggerToast('Dialectic registered. Tension mapped into stylistic balance.');
  };

  const handleUpdateDialecticBalance = (id: string, balance: number) => {
    const updated = {
      ...dossier,
      dialectics: dossier.dialectics.map((d) => (d.id === id ? { ...d, balance } : d)),
    };
    persistDossier(updated);
  };

  const handleDeleteDialectic = (id: string) => {
    const updated = {
      ...dossier,
      dialectics: dossier.dialectics.filter((d) => d.id !== id),
    };
    persistDossier(updated);
    triggerToast('Dialectic removed.');
  };

  const handleAddMotif = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMotifName.trim()) return;

    const newM: DossierMotifItem = {
      motif: newMotifName.trim(),
      significance: newMotifSignificance.trim() || 'Approved recurring visual motif.',
      count: 1,
      status: 'approved',
    };

    const updated = {
      ...dossier,
      dimensions: {
        ...dossier.dimensions,
        symbolic: {
          ...dossier.dimensions.symbolic,
          motifs: [newM, ...dossier.dimensions.symbolic.motifs],
        },
      },
    };
    persistDossier(updated);
    setNewMotifName('');
    setNewMotifSignificance('');
    triggerToast('Symbolic motif added to permanent dictionary.');
  };

  const handleDeleteMotif = (motifName: string) => {
    const updated = {
      ...dossier,
      dimensions: {
        ...dossier.dimensions,
        symbolic: {
          ...dossier.dimensions.symbolic,
          motifs: dossier.dimensions.symbolic.motifs.filter((m) => m.motif !== motifName),
        },
      },
    };
    persistDossier(updated);
  };

  const handleAddLineage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLineageName.trim()) return;

    const newLin: DossierCulturalLineageItem = {
      name: newLineageName.trim(),
      attribution: newLineageAttr.trim() || 'Historical movement',
      era: newLineageEra.trim() || 'Modernist era',
      whyItMatters: newLineageWhy.trim() || 'Conceptual reference for compositional structure.',
    };

    const updated = {
      ...dossier,
      dimensions: {
        ...dossier.dimensions,
        cultural: {
          ...dossier.dimensions.cultural,
          lineages: [newLin, ...dossier.dimensions.cultural.lineages],
        },
      },
    };
    persistDossier(updated);
    setNewLineageName('');
    setNewLineageAttr('');
    setNewLineageEra('');
    setNewLineageWhy('');
    triggerToast('Cultural lineage attached with provenance.');
  };

  const handleDeleteLineage = (name: string) => {
    const updated = {
      ...dossier,
      dimensions: {
        ...dossier.dimensions,
        cultural: {
          ...dossier.dimensions.cultural,
          lineages: dossier.dimensions.cultural.lineages.filter((l) => l.name !== name),
        },
      },
    };
    persistDossier(updated);
  };

  const handleCopyDirective = (directive: DossierReusableDirectiveItem) => {
    navigator.clipboard.writeText(directive.promptBlock);
    setCopiedDirectiveId(directive.id);
    triggerToast(`Copied ${directive.title} to clipboard.`);
    setTimeout(() => setCopiedDirectiveId(null), 2500);
  };

  const handleApplyDirectiveToStudio = (directive: DossierReusableDirectiveItem) => {
    if (onApplyToStudio) {
      onApplyToStudio(directive.promptBlock);
      triggerToast(`Applied ${directive.title} to Studio prompt dock.`);
    }
  };

  const handlePrintDossier = () => {
    window.print();
  };

  const activePortraitOption = useMemo(() => {
    const list = dossier.availablePortraits || [];
    const safeUrl =
      dossier.portraitUrl && !dossier.portraitUrl.toLowerCase().includes('img_1857_42cc1508')
        ? dossier.portraitUrl
        : '';
    const handleLabel = (profile?.handle || uid.slice(0, 10)).toUpperCase();
    return (
      list.find((p) => p.source === dossier.portraitSource) ||
      list[0] || {
        id: 'default',
        source: 'monogram' as const,
        label: `Monogram: @${profile?.handle || uid.slice(0, 10)}`,
        url:
          safeUrl ||
          createEditorialSvgDataUri(
            handleLabel,
            'ARCHIVE MONOGRAM',
            '#1C1917',
            '#F9F7F2',
            '#109E6C'
          ),
        provenance: 'Indexical Typographic Seal',
      }
    );
  }, [dossier.availablePortraits, dossier.portraitSource, dossier.portraitUrl, profile?.handle, uid]);

  const unresolvedDriftAlerts = useMemo(
    () =>
      (dossier.accountAudit?.driftAlerts || []).filter((a) => !a.resolved),
    [dossier.accountAudit]
  );

  // Compile active system prompt injection summary
  const compiledSystemPromptBlock = useMemo(() => {
    const palettes = dossier.dimensions.formal.palette
      .map((p) => `${p.name} (${p.hex})`)
      .join(', ');
    const textures = dossier.dimensions.formal.textures.join(', ');
    const motifs = dossier.dimensions.symbolic.motifs.map((m) => m.motif).join(', ');
    const strictExclusions = dossier.boundaries
      .filter((b) => b.category === 'strict_exclusion')
      .map((b) => b.rule)
      .join('; ');
    const notMe = dossier.boundaries
      .filter((b) => b.category === 'not_me')
      .map((b) => b.rule)
      .join('; ');

    return `// MIMI AESTHETIC DOSSIER [${dossier.versionLabel}] · ACCOUNT @${profile?.handle || uid.slice(0, 8)}
STATEMENT: ${dossier.statement}
COORDINATES: Contrast ${dossier.dimensions.formal.contrast}% · Tension ${dossier.dimensions.atmospheric.tension}% · Theatricality ${dossier.dimensions.atmospheric.theatricality}% · Warmth ${dossier.dimensions.formal.warmth}%
FORMAL CHROMATICS: ${palettes}
MATERIALITIES: ${textures}
COMPOSITION: ${dossier.dimensions.formal.composition.rule}
ATMOSPHERE: ${dossier.dimensions.atmospheric.keywords.join(', ')} (Temperature: ${dossier.dimensions.atmospheric.temperature})
RECURRING MOTIFS: ${motifs}
NON-IDENTITY BOUNDARIES: ${notMe || 'None recorded'}
STRICT EXCLUSIONS: ${strictExclusions || 'No fluorescent saturation'}`;
  }, [dossier, profile?.handle, uid]);

  // Listen for cross-chamber Idiolect signature updates
  useEffect(() => {
    const handleSigChanged = (e: Event) => {
      const custom = e as CustomEvent<{ signature: LinguisticSignatureRecord | null; uid: string }>;
      if (custom.detail?.signature) {
        setLinguisticSignature(custom.detail.signature);
      }
    };
    window.addEventListener('mimi_idiolect_signature_changed', handleSigChanged);
    return () => window.removeEventListener('mimi_idiolect_signature_changed', handleSigChanged);
  }, []);

  const persistIdiolectSignature = (nextSig: LinguisticSignatureRecord) => {
    setLinguisticSignature(nextSig);
    saveLocalLinguisticSignature(nextSig, uid);
    void saveCompleteIdiolect(uid, nextSig).catch(() => {});
  };

  const extractableZineSamples = useMemo(
    () => extractWritingSamplesFromZines(accountZines),
    [accountZines]
  );

  const handleCollectFromZines = (onlySelectedIds?: string[]) => {
    if (extractableZineSamples.length === 0) {
      setStatusMessage('No Zines with enough writing found yet. Create or save a Zine first.');
      setTimeout(() => setStatusMessage(null), 3200);
      return;
    }
    const { signature, importedCount, updatedCount, extractedSamples } =
      mergeZineSamplesIntoLinguisticSignature(linguisticSignature, accountZines, {
        selectedZineIds:
          onlySelectedIds && onlySelectedIds.length > 0 ? onlySelectedIds : undefined,
        replaceDemoSamples: true,
      });
    if (extractedSamples.length === 0) {
      setStatusMessage('Selected Zines did not contain extractable writing samples.');
      setTimeout(() => setStatusMessage(null), 3000);
      return;
    }
    persistIdiolectSignature(signature);
    setShowZinePickerForIdiolect(false);
    setStatusMessage(
      `Collected ${extractedSamples.length} Zine writing sample${
        extractedSamples.length === 1 ? '' : 's'
      } (${importedCount} new, ${updatedCount} refreshed) · ${signature.metrics.totalTokens.toLocaleString()} words analyzed.`
    );
    setTimeout(() => setStatusMessage(null), 3600);
  };

  const handleToggleSampleConsent = (sampleId: string) => {
    const currentSamples = linguisticSignature.corpus.samples || [];
    const updatedSamples = currentSamples.map((s) =>
      s.id === sampleId ? { ...s, consented: !s.consented } : s
    );
    const consented = updatedSamples.filter((s) => s.consented);
    const newMetrics = computeDeterministicStylometry(consented.map((s) => s.text));
    const deterministic = buildDeterministicObservationsFromSamples(consented, newMetrics);
    const nextSig: LinguisticSignatureRecord = {
      ...linguisticSignature,
      updatedAt: Date.now(),
      corpus: {
        ...linguisticSignature.corpus,
        sampleCount: consented.length,
        totalTokens: newMetrics.totalTokens,
        modalities: Array.from(new Set(consented.map((s) => s.modality))),
        sampleIds: consented.map((s) => s.id),
        samples: updatedSamples,
      },
      metrics: newMetrics,
      observations:
        deterministic.observations.length > 0
          ? deterministic.observations
          : linguisticSignature.observations,
      semanticClusters:
        deterministic.semanticClusters.length > 0
          ? deterministic.semanticClusters
          : linguisticSignature.semanticClusters,
    };
    persistIdiolectSignature(nextSig);
    setStatusMessage('Sample consent updated and metrics recalculated.');
    setTimeout(() => setStatusMessage(null), 2500);
  };

  const handleRemoveSample = (sampleId: string) => {
    const currentSamples = linguisticSignature.corpus.samples || [];
    const updatedSamples = currentSamples.filter((s) => s.id !== sampleId);
    const consented = updatedSamples.filter((s) => s.consented);
    const newMetrics = computeDeterministicStylometry(consented.map((s) => s.text));
    const deterministic = buildDeterministicObservationsFromSamples(consented, newMetrics);
    const nextSig: LinguisticSignatureRecord = {
      ...linguisticSignature,
      updatedAt: Date.now(),
      corpus: {
        ...linguisticSignature.corpus,
        sampleCount: consented.length,
        totalTokens: newMetrics.totalTokens,
        modalities: Array.from(new Set(consented.map((s) => s.modality))),
        sampleIds: consented.map((s) => s.id),
        samples: updatedSamples,
      },
      metrics: newMetrics,
      observations: deterministic.observations,
      semanticClusters: deterministic.semanticClusters,
      refractions: deterministic.refractions,
    };
    persistIdiolectSignature(nextSig);
    setStatusMessage('Removed sample from Idiolect corpus.');
    setTimeout(() => setStatusMessage(null), 2500);
  };

  const handleAddNewSample = () => {
    if (!newSampleText.trim()) return;
    const title = newSampleTitle.trim() || `Language Excerpt ${Date.now().toString().slice(-4)}`;
    const wordCount = newSampleText.trim().split(/\s+/).length;
    const sample: LinguisticCorpusSample = {
      id: `sample-${Date.now()}`,
      title,
      text: newSampleText.trim(),
      modality: newSampleModality,
      source: 'pasted',
      createdAt: Date.now(),
      wordCount,
      consented: true,
      transcriptionType: newSampleModality === 'speech' ? (newSampleIsVerbatim ? 'verbatim' : 'editorial') : 'none',
    };
    const currentSamples = linguisticSignature.corpus.samples || [];
    const updatedSamples = [sample, ...currentSamples];
    const consented = updatedSamples.filter((s) => s.consented);
    const newMetrics = computeDeterministicStylometry(consented.map((s) => s.text));
    const deterministic = buildDeterministicObservationsFromSamples(consented, newMetrics);
    const nextSig: LinguisticSignatureRecord = {
      ...linguisticSignature,
      updatedAt: Date.now(),
      corpus: {
        ...linguisticSignature.corpus,
        sampleCount: consented.length,
        totalTokens: newMetrics.totalTokens,
        modalities: Array.from(new Set(consented.map((s) => s.modality))),
        sampleIds: consented.map((s) => s.id),
        samples: updatedSamples,
      },
      metrics: newMetrics,
      observations: deterministic.observations,
      semanticClusters: deterministic.semanticClusters,
      refractions: deterministic.refractions,
      approvedDirectives:
        deterministic.approvedDirectives.length > 0
          ? deterministic.approvedDirectives
          : linguisticSignature.approvedDirectives,
    };
    persistIdiolectSignature(nextSig);
    setNewSampleTitle('');
    setNewSampleText('');
    setShowAddSampleDrawer(false);
    setStatusMessage(`Added "${title}" to Idiolect corpus.`);
    setTimeout(() => setStatusMessage(null), 2500);
  };

  const handleSaveCalibration = async () => {
    const c1: LinguisticCorpusSample = {
      id: `calibration-img-${Date.now()}`,
      title: 'Calibration 01: Image & Specimen Description',
      text: calibrationDraft.imageDesc.trim(),
      modality: 'writing',
      source: 'calibration',
      createdAt: Date.now(),
      wordCount: calibrationDraft.imageDesc.trim().split(/\s+/).length,
      consented: true,
    };
    const c2: LinguisticCorpusSample = {
      id: `calibration-concept-${Date.now()}`,
      title: 'Calibration 02: Abstract Concept Synthesis',
      text: calibrationDraft.conceptExplain.trim(),
      modality: 'writing',
      source: 'calibration',
      createdAt: Date.now(),
      wordCount: calibrationDraft.conceptExplain.trim().split(/\s+/).length,
      consented: true,
    };
    const c3: LinguisticCorpusSample = {
      id: `calibration-audience-${Date.now()}`,
      title: 'Calibration 03: Dual-Audience Recast',
      text: `${calibrationDraft.audienceCatalog.trim()}\n\n[Informal register]: ${calibrationDraft.audienceInformal.trim()}`,
      modality: 'writing',
      source: 'calibration',
      createdAt: Date.now(),
      wordCount: (calibrationDraft.audienceCatalog + ' ' + calibrationDraft.audienceInformal).trim().split(/\s+/).length,
      consented: true,
    };

    const currentSamples = linguisticSignature.corpus.samples || [];
    const updatedSamples = [c1, c2, c3, ...currentSamples];
    setShowCalibrationModal(false);
    setIsSynthesizingIdiolect(true);
    setStatusMessage('Analyzing calibration corpus with Idiolect engine...');

    const nextSig = await synthesizeLinguisticSignature(updatedSamples, uid);
    persistIdiolectSignature(nextSig);
    setIsSynthesizingIdiolect(false);
    setStatusMessage('Calibration completed. Linguistic Signature saved to profile.');
    setTimeout(() => setStatusMessage(null), 3000);
  };

  const handleRunFullSynthesis = async () => {
    const currentSamples = (linguisticSignature.corpus.samples || []).filter((s) => s.consented);
    if (currentSamples.length === 0) {
      setStatusMessage('Please consent at least one language sample first.');
      setTimeout(() => setStatusMessage(null), 2500);
      return;
    }
    setIsSynthesizingIdiolect(true);
    setStatusMessage('Synthesizing evidence-backed linguistic signature...');
    try {
      const nextSig = await synthesizeLinguisticSignature(currentSamples, uid);
      persistIdiolectSignature(nextSig);
      setStatusMessage('Linguistic Signature synthesized and saved.');
    } catch (err) {
      console.error(err);
      setStatusMessage('Linguistic synthesis completed locally.');
    } finally {
      setIsSynthesizingIdiolect(false);
      setTimeout(() => setStatusMessage(null), 3000);
    }
  };

  const handleToggleObservationApproval = (obsId: string) => {
    const updated = linguisticSignature.observations.map((obs) =>
      obs.id === obsId ? { ...obs, userApproved: !obs.userApproved } : obs
    );
    const nextSig = { ...linguisticSignature, observations: updated, updatedAt: Date.now() };
    persistIdiolectSignature(nextSig);
  };

  const [isDistillingDirection, setIsDistillingDirection] = useState(false);

  const handleDistillDirectionFromSavedLines = async () => {
    if (isDistillingDirection) return;
    setIsDistillingDirection(true);
    try {
      const samples = linguisticSignature.corpus?.samples || [];
      const existingDirectives = linguisticSignature.approvedDirectives || [];
      const result = await distillIdiolectDirectionFromSamples(samples, existingDirectives);
      const { signature: updatedSig, added } = appendApprovedDirectiveToSignature(
        linguisticSignature,
        result.direction
      );
      if (added) {
        persistIdiolectSignature(updatedSig);
        setStatusMessage(`Synthesized direction: "${result.direction}"`);
      } else {
        setStatusMessage(`Direction already active: "${result.direction}"`);
      }
      setTimeout(() => setStatusMessage(null), 3200);
    } catch (err) {
      console.warn('[Dossier Idiolect] Direction distillation failed:', err);
      setStatusMessage('Could not synthesize a direction from saved lines right now.');
      setTimeout(() => setStatusMessage(null), 3000);
    } finally {
      setIsDistillingDirection(false);
    }
  };

  const handleApplyLinguisticDirective = (directive: string) => {
    if (onApplyToStudio) {
      onApplyToStudio(`[IDIOLECT CADENCE DIRECTIVE]: ${directive}`);
      setStatusMessage(`Applied directive to Studio: "${directive}"`);
      setTimeout(() => setStatusMessage(null), 2500);
    }
  };

  const dossierTabs: Array<{ id: typeof activeTab; label: string }> = [
    { id: 'bento', label: '00. Signature Overview' },
    {
      id: 'audit',
      label: `01. Evidence Audit (${dossier.accountAudit?.coverageScore ?? 100}%)`,
    },
    { id: 'formal', label: '02. Formal' },
    { id: 'atmospheric', label: '03. Atmosphere' },
    { id: 'cultural', label: '04. Lineages' },
    { id: 'symbolic', label: '05. Motifs' },
    { id: 'dialectics', label: '06. Dialectics' },
    { id: 'boundaries', label: '07. Boundaries' },
    { id: 'provenance', label: '08. Provenance' },
    { id: 'idiolect', label: '09. Idiolect' },
    {
      id: 'jsonld',
      label: `10. JSON-LD Graph${dossier.jsonLdSources?.length ? ` (${dossier.jsonLdSources.length})` : ''}`,
    },
    {
      id: 'lexicon',
      label: `11. Unratified Lexicon (${lexiconRecords.length})`,
    },
    {
      id: 'slips',
      label: `12. Saved Slips (${savedSlipsCounts.total})`,
    },
  ];

  return (
    <ChamberInterior chamber="dossier" className="max-w-7xl mx-auto px-4 sm:px-6 md:px-12 py-8 pb-32 space-y-8 animate-in fade-in duration-200">
      {/* Toast Notification Banner */}
      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 right-6 z-50 p-4 rounded-2xl bg-[#109E6C] text-white shadow-2xl font-mono text-xs uppercase tracking-wider flex items-center gap-3 animate-in slide-in-from-bottom-2"
        >
          <CheckCircle2 size={16} />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Truthful Persistence & Signal State Bar */}
      <div
        data-testid="dossier-folio-status"
        className="rounded-2xl bg-nous-surface/90 paper-card border border-nous-border px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 text-xs"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-block w-2 h-2 rounded-full bg-[#109E6C] shrink-0" aria-hidden="true" />
          <span className="font-mono text-[11px] text-nous-text font-medium">
            {epistemicSummary.storageLabel}
          </span>
          <span className="text-nous-subtle" aria-hidden="true">·</span>
          <span className="font-mono text-[11px] text-nous-subtle tabular-nums">
            {epistemicSummary.approvedSignals} approved · {epistemicSummary.proposedSignals} proposed · {epistemicSummary.excludedSignals} excluded · {epistemicSummary.authoredBoundaries} boundaries
          </span>
        </div>
        <span className="text-[11px] text-nous-subtle">
          {epistemicSummary.permissionNotice}
        </span>
      </div>

      {/* Institutional Dossier Masthead */}
      <header className="border-b border-nous-border pb-8 space-y-5">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-nous-subtle">
              <span className="text-[#0D7A53] dark:text-emerald-300 font-bold">
                CHAMBER 00 · FOLIO · TASTE INTELLIGENCE SPECIFICATION
              </span>
              <span aria-hidden="true">·</span>
              <span>ACCOUNT: @{profile?.handle || uid.slice(0, 8)}</span>
              <span aria-hidden="true">·</span>
              <span>
                COVERAGE: {dossier.accountAudit?.coverageScore ?? 100}% ({dossier.accountAudit?.totalArtifactsAnalyzed ?? 12} ARTIFACTS)
              </span>
            </div>
            <h1 className="font-serif italic text-4xl sm:text-6xl text-nous-text tracking-tight">
              The Aesthetic Dossier.
            </h1>
            <p className="font-sans text-xs sm:text-sm text-nous-subtle max-w-3xl leading-relaxed">
              A revisable editorial folio compiled from your local Identity Vault, Tailor calibration, Wardrobe, Zines, Specimens, Anchors, and Darkroom—keeping authored narrative, retrieved evidence, proposed inferences, approved preferences, and excluded signals distinct.
            </p>
          </div>

          {/* Quick Header Actions */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="dossier-header-jsonld-btn"
              onClick={() => setShowJsonLdModal(true)}
              className="min-h-[40px] px-3.5 py-2 rounded-2xl border border-[#109E6C]/35 bg-white dark:bg-[#161513] text-[#0D7A53] dark:text-emerald-300 hover:border-[#0D7A53] hover:bg-[#FAF8F5] dark:hover:bg-white/5 font-mono text-[10px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              title="View and export the structured Machine Reading dossier"
            >
              <FileJson size={13} />
              <span>
                Machine Reading{dossier.jsonLdSources?.length ? ` (${dossier.jsonLdSources.length})` : ''}
              </span>
            </button>

            <button
              type="button"
              data-testid="dossier-header-sync-snapshot-btn"
              onClick={handleSyncAndSaveVersion}
              className="min-h-[40px] px-3.5 py-2 rounded-2xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#161513] text-[#141413] dark:text-stone-100 hover:border-black/25 hover:bg-[#FAF8F5] dark:hover:bg-white/5 font-mono text-[10px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              title="Sync live account artifacts and save a versioned historical snapshot"
            >
              <RefreshCw size={13} className="text-[#0D7A53] dark:text-emerald-300" />
              <span>Sync &amp; Save Version</span>
            </button>

            {onOpenTailor && (
              <button
                type="button"
                data-testid="dossier-header-tailor-link"
                onClick={onOpenTailor}
                className="min-h-[40px] px-3 py-2 rounded-2xl text-[#141413] dark:text-stone-200 hover:text-[#0D7A53] dark:hover:text-emerald-300 font-mono text-[10px] font-medium underline underline-offset-4 decoration-black/20 dark:decoration-white/25 hover:decoration-[#0D7A53] inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Tailor Profile</span>
                <ArrowUpRight size={13} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* 01. Living Core Thesis & Orientation — Vertical Notes & Provenance Mimi Reading */}
        <DossierThesisReadingCard
          uid={uid}
          profile={profile}
          dossier={dossier}
          journals={accountZines}
          snapshots={snapshots}
          isEditingStatement={isEditingStatement}
          onToggleEditStatement={() => setIsEditingStatement(!isEditingStatement)}
          statementDraft={statementDraft}
          onStatementDraftChange={setStatementDraft}
          onSaveStatement={handleSaveStatement}
          onRollbackSnapshot={handleRollbackSnapshot}
        />

        {/* Big Three Orientation, Why This Reading Trace & Current Solar Season Transit */}
        <DossierCelestialCard
          celestialProfile={profile?.celestialProfile}
          dossierStatement={dossier.statement}
        />

        {/* Collapsible 7-Chapter Folio Reading Outline */}
        <ChamberInstruments label="Folio reading sequence · 7 chapters mapped to Dossier sections">
          <div
            data-testid="dossier-folio-outline"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1"
          >
            {DOSSIER_FOLIO_CHAPTERS.map((chapter) => {
              const isCurrent = chapter.relatedTabs.includes(activeTab);
              return (
                <button
                  key={chapter.index}
                  type="button"
                  onClick={() => setActiveTab(chapter.primaryTab)}
                  className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    isCurrent
                      ? 'border-[#109E6C] bg-[#109E6C]/10'
                      : 'border-nous-border bg-nous-surface hover:border-nous-subtle'
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-[10px]">
                    <span className="text-[#0D7A53] dark:text-emerald-300 font-semibold">
                      {chapter.index} · {chapter.role}
                    </span>
                    {isCurrent && (
                      <span className="text-[9px] uppercase text-[#0D7A53] dark:text-emerald-300">
                        Active
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-nous-subtle mt-1 leading-snug">
                    {chapter.summary}
                  </p>
                </button>
              );
            })}
          </div>
        </ChamberInstruments>
      </header>

      {/* Mobile Compact Section Selector (Document-First Reading on <640px) */}
      <div className="sm:hidden">
        <label
          htmlFor="dossier-mobile-section-select"
          className="block font-mono text-[10px] uppercase tracking-wider text-nous-subtle mb-1.5"
        >
          Dossier Section
        </label>
        <select
          id="dossier-mobile-section-select"
          data-testid="dossier-mobile-section-select"
          value={activeTab}
          onChange={(e) => setActiveTab(e.target.value as typeof activeTab)}
          className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-nous-surface border border-nous-border font-mono text-xs text-nous-text"
        >
          {dossierTabs.map((tab) => (
            <option key={tab.id} value={tab.id}>
              {tab.label}
            </option>
          ))}
        </select>
      </div>

      {/* Desktop & Tablet Dossier Section Navigator Tabs */}
      <nav
        aria-label="Aesthetic Dossier Sections"
        role="tablist"
        data-testid="dossier-section-tablist"
        className="hidden sm:flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-2 border-b border-nous-border/80"
      >
        {dossierTabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[44px] px-3.5 py-2 rounded-xl font-mono text-[11px] font-medium shrink-0 transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#0D7A53] text-white font-semibold'
                  : 'bg-nous-surface border border-nous-border text-nous-subtle hover:text-nous-text hover:border-nous-text'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* TAB 00: Editorial Bento Dashboard */}
      {activeTab === 'bento' && (
        <div className="space-y-8">
          <DossierBentoDashboard
            dossier={dossier}
            snapshots={snapshots}
            zines={accountZines}
            lexiconCounts={{
              researched: lexiconPartition.researched.length,
              adopted: lexiconPartition.adopted.length,
            }}
            savedSlipsCounts={savedSlipsCounts}
            profile={profile}
            tierMeta={activeTierMeta}
            linguisticSignature={linguisticSignature}
            activePortraitOption={activePortraitOption}
            onSelectPortraitSource={handleSelectPortraitSource}
            onUpdateCoordinate={handleUpdateCoordinate}
            onUpdateDialecticBalance={handleUpdateDialecticBalance}
            onNavigateTab={setActiveTab}
            onOpenJsonLdModal={() => setShowJsonLdModal(true)}
            onExportJsonLd={handleExportDossierJsonLd}
            onApplyToStudio={onApplyToStudio}
            onExploreInScry={onExploreInScry}
            onOpenTailor={onOpenTailor}
            onOpenFoundry={onOpenFoundry}
            onOpenLoom={onOpenLoom}
          />

          {/* Mimi Intuition — Quiet Home Observation (max 1 per session, respects silence & preferences) */}
          {homeSuggestions.suggestions[0] && (
            <MimiObservationCard
              suggestion={homeSuggestions.suggestions[0]}
              onExploreInScry={homeSuggestions.exploreSuggestionInScry}
              onInspectEvidence={homeSuggestions.openEvidenceDrawer}
              onFeedback={(action, details) => {
                void homeSuggestions.submitFeedback({
                  suggestion: homeSuggestions.suggestions[0],
                  action,
                  correctedText: details?.correctedText,
                  correctedScope: details?.correctedScope,
                  note: details?.note,
                });
              }}
            />
          )}

          <SuggestionEvidenceDrawer
            ownerId={homeSuggestions.ownerId}
            isOpen={Boolean(homeSuggestions.inspectingTarget)}
            observation={homeSuggestions.inspectingTarget?.observation}
            suggestion={homeSuggestions.inspectingTarget?.suggestion}
            mios={homeSuggestions.workspaceData.mios}
            pocketItems={homeSuggestions.workspaceData.pocketItems}
            zines={homeSuggestions.workspaceData.zines}
            tasteNodes={homeSuggestions.workspaceData.tasteNodes}
            onClose={homeSuggestions.closeEvidenceDrawer}
            onExploreInScry={
              homeSuggestions.inspectingTarget?.suggestion
                ? () =>
                    homeSuggestions.exploreSuggestionInScry(
                      homeSuggestions.inspectingTarget!.suggestion!
                    )
                : undefined
            }
            onFeedback={
              homeSuggestions.inspectingTarget?.suggestion
                ? (action, details) => {
                    void homeSuggestions.submitFeedback({
                      suggestion: homeSuggestions.inspectingTarget!.suggestion!,
                      action,
                      correctedText: details?.correctedText,
                      correctedScope: details?.correctedScope,
                      note: details?.note,
                    });
                  }
                : undefined
            }
          />

          {/* 03B · Doll Passport Collectibles & Provenance Stamps */}
          <section
            data-testid="dossier-doll-passport-collectibles"
            className="p-6 sm:p-8 rounded-3xl border border-nous-border bg-nous-surface space-y-5"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-nous-border pb-4">
              <div className="space-y-1">
                <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#0D7A53] font-semibold inline-flex items-center gap-1.5">
                  <UserCheck size={12} />
                  <span>Doll Passport · Omni Loop Collectibles</span>
                </span>
                <h3 className="font-serif italic text-2xl text-nous-text">
                  Collected Redepictions &amp; Provenance Stamps
                </h3>
                <p className="text-xs text-nous-subtle max-w-2xl">
                  Private collectibles created by redepicting Omni Loop zine concepts with your Doll Passport portrait as character reference.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-mono text-[10px] tabular-nums text-nous-subtle">
                  {collectedPassportItems.length} collectible{collectedPassportItems.length === 1 ? '' : 's'} · {collectedPassportStamps.length} stamp{collectedPassportStamps.length === 1 ? '' : 's'}
                </span>
                {userPassportDolls.length > 0 && (
                  <button
                    type="button"
                    data-testid="dossier-refine-likeness-btn"
                    onClick={() => setIsPassportEditorOpen(true)}
                    className="px-3 py-1.5 rounded-full border border-[#0D7A53]/40 bg-[#0D7A53]/8 hover:bg-[#0D7A53] hover:text-white text-[#0D7A53] font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <span>Refine Likeness</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={openProfileDollPassport}
                  className="px-3 py-1.5 rounded-full border border-nous-border hover:border-[#0D7A53] hover:text-[#0D7A53] font-mono text-[9.5px] uppercase tracking-[0.14em] inline-flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <span>Open in Profile</span>
                  <ArrowUpRight size={11} />
                </button>
              </div>
            </div>

            {collectedPassportItems.length > 0 ? (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {collectedPassportItems.map(({ doll, manifestation }) => {
                  const isActive = doll.activeManifestationId === manifestation.id;
                  return (
                    <div
                      key={`${doll.id}-${manifestation.id}`}
                      className={`rounded-2xl border overflow-hidden flex flex-col bg-nous-base/60 ${
                        isActive ? 'border-[#0D7A53]' : 'border-nous-border'
                      }`}
                    >
                      {manifestation.derivativeAssetUrl?.trim() && (
                        <div className="relative aspect-[3/4] w-full bg-neutral-950 overflow-hidden">
                          <img
                            src={manifestation.derivativeAssetUrl.trim()}
                            alt={manifestation.label}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover object-top block"
                          />
                          {isActive && (
                            <span className="absolute top-2.5 left-2.5 rounded-full bg-[#0D7A53] text-white px-2 py-0.5 font-mono text-[8.5px] uppercase tracking-[0.14em]">
                              Active Ref
                            </span>
                          )}
                        </div>
                      )}
                      <div className="p-3.5 space-y-2.5 flex-1 flex flex-col justify-between">
                        <div className="space-y-0.5">
                          <p className="font-serif italic text-sm text-nous-text leading-snug line-clamp-2">
                            {manifestation.label}
                          </p>
                          <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-nous-subtle">
                            {doll.name} · Private · {String(manifestation.createdAt || '').slice(0, 10)}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              void handleDossierSelectManifestation(
                                doll,
                                isActive ? null : manifestation.id
                              )
                            }
                            className="px-2.5 py-1 rounded border border-nous-border font-mono text-[9px] uppercase text-nous-text hover:border-[#0D7A53] cursor-pointer"
                          >
                            {isActive ? 'Use Canonical' : 'Set Active Ref'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void handleDossierRevokeManifestation(doll, manifestation.id)
                            }
                            className="px-2.5 py-1 rounded border border-nous-border font-mono text-[9px] uppercase text-nous-subtle hover:text-rose-500 hover:border-rose-500/40 cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-nous-border bg-nous-base/40 p-5 text-xs text-nous-subtle leading-relaxed">
                No Doll Passport collectibles yet. Open any Omni Loop zine and tap <strong className="font-mono uppercase text-[10.5px] text-[#0D7A53]">Use Doll Passport</strong> on a plate to redepict the concept with your Doll and collect its provenance stamp here.
              </div>
            )}

            {collectedPassportStamps.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-2 border-t border-nous-border/60">
                {collectedPassportStamps.map(({ doll, stamp }) => (
                  <span
                    key={`${doll.id}-${stamp.id}`}
                    title={stamp.provenanceNote}
                    className="px-2.5 py-1 rounded border border-nous-border bg-nous-base font-mono text-[9px] uppercase tracking-wider text-nous-subtle"
                  >
                    {stamp.label} · {String(stamp.stampedAt || '').slice(0, 10)}
                  </span>
                ))}
              </div>
            )}
          </section>

          {/* 04 · 6-Dimension Compiled Aesthetic Signature (The Concordance) */}
          <section
            data-testid="compiled-aesthetic-signature-panel"
            className="p-6 sm:p-8 rounded-3xl border border-nous-border bg-nous-surface space-y-6"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-nous-border pb-4">
              <div className="space-y-1">
                <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#0D7A53] font-semibold block">
                  Compiled Aesthetic Signature · 6 Addressable Dimensions
                </span>
                <h3 className="font-serif italic text-2xl text-nous-text">
                  Evidence-Backed Creative Intelligence
                </h3>
                <p className="text-xs text-nous-subtle max-w-3xl">
                  {compiledSignature.epistemicBoundaryNote}
                </p>
              </div>
              <span className="font-mono text-[10px] tabular-nums text-nous-subtle">
                {compiledSignature.totalApprovedSignals} approved · {compiledSignature.totalProposedSignals} proposed
              </span>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {Object.values(compiledSignature.dimensions).map((dim) => (
                <div
                  key={dim.key}
                  data-testid={`signature-dimension-${dim.key}`}
                  className="p-4 rounded-2xl border border-nous-border bg-nous-base/60 flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 font-mono text-[10px] tabular-nums">
                      <span className="text-[#0D7A53] font-semibold">{dim.aliasToken}</span>
                      <span className="text-nous-subtle">
                        {dim.approvedCount} approved · {dim.proposedCount} proposed
                      </span>
                    </div>
                    <h4 className="font-serif italic text-lg text-nous-text leading-snug">
                      {dim.title}
                    </h4>
                    <p className="text-xs text-nous-subtle leading-relaxed">
                      {dim.directiveSummary}
                    </p>

                    {dim.signals.length > 0 && (
                      <div className="divide-y divide-nous-border/70 border-t border-nous-border/70 pt-2 space-y-1">
                        {dim.signals.slice(0, 4).map((sig) => {
                          const sigStateLabel =
                            sig.approvalState === 'approved'
                              ? 'Approved'
                              : sig.approvalState === 'excluded'
                              ? 'Excluded'
                              : 'Proposed';
                          return (
                            <div
                              key={sig.id}
                              className="py-2 flex items-start justify-between gap-2"
                            >
                              <div className="min-w-0 space-y-0.5">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <p className="text-xs text-nous-text truncate">{sig.label}</p>
                                  <span
                                    className={`px-1.5 py-0.5 rounded font-mono text-[9px] uppercase ${
                                      sig.approvalState === 'approved'
                                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                        : sig.approvalState === 'excluded'
                                        ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                                        : 'bg-nous-surface border border-nous-border text-nous-subtle'
                                    }`}
                                  >
                                    {sigStateLabel}
                                  </span>
                                </div>
                                <span className="font-mono text-[9.5px] text-nous-subtle block">
                                  {sig.sourceChamber} · {sig.origin.replace(/_/g, ' ')}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  handleToggleSignatureSignal(
                                    sig.id,
                                    sig.approvalState === 'approved' ? 'excluded' : 'approved'
                                  )
                                }
                                className="min-h-[32px] px-2 rounded-lg border border-nous-border font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle hover:text-[#0D7A53] hover:border-[#0D7A53] cursor-pointer shrink-0"
                              >
                                {sig.approvalState === 'approved' ? 'Exclude' : 'Approve'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <DestinationControls
                        canonicalObjectId={`signature_dim_${dim.key}`}
                        sourceType="signature_dimension"
                        sourceChamber="signature"
                        title={dim.title}
                        subtitle={`${dim.aliasToken} · ${dim.approvedCount} approved signals`}
                        summary={dim.directiveSummary}
                        tags={[dim.key, dim.aliasToken, 'signature']}
                        visibility="private"
                        publicationAuthorized={false}
                        variant="inline"
                        showLabels
                        size="sm"
                        uid={uid}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleStageSignatureDimension(dim.key)}
                      className="w-full min-h-[40px] py-2 rounded-xl border border-nous-border hover:border-[#0D7A53] hover:text-[#0D7A53] font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer"
                    >
                      Stage {dim.aliasToken} in Studio
                    </button>
                    <p className="text-[10px] text-nous-subtle text-center">
                      Private composition directive · Not a publication grant
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 11: The Unratified Lexicon */}
      {activeTab === 'lexicon' && (
        <UnratifiedLexiconPanel
          records={lexiconRecords}
          onProposeTerm={(input) => {
            const { records } = proposeLexiconTerm(uid, {
              term: input.term,
              partOfSpeech: input.partOfSpeech,
              externalDefinition: input.externalDefinition,
              studioMeaning: input.studioMeaning,
              sourceRef: {
                label: input.sourceLabel,
                chamber: 'Aesthetic Dossier',
              },
            });
            setLexiconRecords(records);
            triggerToast(`Added "${input.term}" to The Unratified Lexicon.`);
          }}
          onTransitionState={(id: string, nextState: LexiconAdoptionState, updates) => {
            const next = updateLexiconRecordInStore(uid, id, nextState, updates);
            setLexiconRecords(next);
            triggerToast(`Updated lexical entry state to ${nextState}.`);
          }}
          onRemoveTerm={(id: string) => {
            const next = removeLexiconRecordInStore(uid, id);
            setLexiconRecords(next);
            triggerToast('Removed term from Unratified Lexicon.');
          }}
          onApplyToStudio={onApplyToStudio}
        />
      )}

      {/* TAB 12: Saved Semiotic Touchpoints Slips Cabinet (Yellow, Pink, White) */}
      {activeTab === 'slips' && (
        <SemioticSlipsCabinet
          uid={uid}
          onApplyToStudio={onApplyToStudio}
          onExploreInScry={onExploreInScry}
          onNotify={triggerToast}
        />
      )}

      {/* TAB 10: Semantic JSON-LD Graph Inspector & Source Ledger */}
      {activeTab === 'jsonld' && (
        <section
          data-testid="dossier-jsonld-tab"
          className="grid grid-cols-1 lg:grid-cols-12 gap-5"
        >
          <div className="lg:col-span-5 rounded-2xl border border-nous-border bg-nous-surface p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-nous-border/70 pb-3">
              <div>
                <h2 className="text-xs font-medium text-nous-subtle">Imported JSON-LD Sources</h2>
                <p className="text-[11.5px] text-nous-subtle mt-0.5">
                  Paste or upload personal JSON-LD files to enrich identity, inferences, and idiomatic syntheses.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowJsonLdModal(true)}
                className="px-3 py-1.5 rounded-lg bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[10px] font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Upload size={12} />
                <span>Add JSON-LD</span>
              </button>
            </div>

            {(dossier.jsonLdSources || []).length > 0 ? (
              <div className="divide-y divide-nous-border/60">
                {(dossier.jsonLdSources || []).map((src) => (
                  <div key={src.id} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="text-sm font-medium text-nous-text truncate">{src.label}</div>
                      <div className="font-mono text-[10px] text-nous-subtle">
                        {src.nodeCount} nodes · {src.extractedSummary}
                      </div>
                      {src.entityTypes.length > 0 && (
                        <div className="font-mono text-[9.5px] text-[#0D7A53] dark:text-emerald-300">
                          {src.entityTypes.slice(0, 5).join(' · ')}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveJsonLdSource(src.id)}
                      aria-label={`Remove ${src.label}`}
                      className="p-1.5 rounded-lg text-nous-subtle hover:text-red-500 transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center space-y-3">
                <p className="text-xs text-nous-subtle">
                  No external JSON-LD sources connected yet. You can upload <span className="font-mono">.jsonld</span> files or paste JSON-LD directly.
                </p>
                <button
                  type="button"
                  onClick={() => setShowJsonLdModal(true)}
                  className="px-4 py-2 rounded-xl bg-[#109E6C] text-white font-mono text-[10px] font-semibold cursor-pointer"
                >
                  Import First JSON-LD
                </button>
              </div>
            )}
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-nous-border bg-nous-surface p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-nous-border/70 pb-3">
              <div>
                <span className="font-mono text-[9.5px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-300 font-semibold block">
                  Technical Interoperability Instrument · Machine-Readable Metadata
                </span>
                <h2 className="text-xs font-medium text-nous-text mt-0.5">
                  Canonical Account Dossier JSON-LD
                </h2>
                <p className="text-[11.5px] text-nous-subtle mt-0.5">
                  Structured export graph reflecting your local dossier state. Raw metadata is kept separate from authored editorial narrative.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(exportedJsonLdText);
                    triggerToast('Copied Account Dossier JSON-LD to clipboard.');
                  }}
                  className="px-3 py-1.5 rounded-lg border border-nous-border bg-nous-panel text-nous-text hover:border-[#109E6C] font-mono text-[10px] flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy size={12} />
                  <span>Copy</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportDossierJsonLd}
                  className="px-3 py-1.5 rounded-lg bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[10px] font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Download size={12} />
                  <span>Download .jsonld</span>
                </button>
              </div>
            </div>
            <pre className="max-h-[540px] overflow-auto p-4 rounded-xl border border-nous-border bg-nous-base font-mono text-[10.5px] text-nous-text leading-relaxed">
              {exportedJsonLdText}
            </pre>
          </div>
        </section>
      )}

      {/* TAB 01: Evidence-Backed Dossier Audit & Stylistic Drift */}
      {activeTab === 'audit' && dossier.accountAudit && (
        <section className="space-y-6">
          <div className="p-6 rounded-3xl border border-nous-border bg-nous-surface space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-nous-border pb-4">
              <div>
                <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-nous-subtle font-bold">
                  01.1 · MULTI-CHAMBER ACCOUNT COVERAGE MATRIX
                </span>
                <h3 className="font-serif italic text-2xl text-nous-text">
                  Verified Account Signal Ingestion
                </h3>
              </div>
              <div className="font-mono text-xs text-[#0D7A53] dark:text-emerald-300 font-bold">
                {dossier.accountAudit.totalArtifactsAnalyzed} TOTAL ACCOUNT ARTIFACTS ·{' '}
                {dossier.accountAudit.coverageScore}% COVERAGE
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {Object.entries(dossier.accountAudit.chamberCounts).map(
                ([chamber, count]) => (
                  <div
                    key={chamber}
                    className="p-4 rounded-2xl border border-nous-border bg-nous-base space-y-2"
                  >
                    <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider">
                      <span className="text-nous-subtle">{chamber}</span>
                      <span className="text-[#109E6C] font-bold">
                        {count} {count === 1 ? 'Record' : 'Records'}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-nous-surface overflow-hidden">
                      <div
                        className="h-full bg-[#109E6C]"
                        style={{ width: `${Math.min(100, count * 25)}%` }}
                      />
                    </div>
                  </div>
                )
              )}
            </div>
          </div>

          {/* Stylistic Drift & Boundary Reconciliation Queue */}
          <div className="p-6 rounded-3xl border border-nous-border bg-nous-surface space-y-4">
            <div className="flex items-center justify-between border-b border-nous-border pb-3">
              <div>
                <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-nous-subtle font-bold">
                  01.2 · STYLISTIC DRIFT & EMERGENT TENSIONS
                </span>
                <h3 className="font-serif italic text-2xl text-nous-text">
                  Account Drift Reconciliation
                </h3>
              </div>
              <span className="font-mono text-[9.5px] uppercase text-amber-600 dark:text-amber-400 font-semibold">
                {unresolvedDriftAlerts.length} Active Signals
              </span>
            </div>

            <div className="space-y-3">
              {dossier.accountAudit.driftAlerts.map((alert) => (
                <div
                  key={alert.id}
                  className={`p-5 rounded-2xl border transition-all space-y-3 ${
                    alert.resolved
                      ? 'border-nous-border bg-nous-base/60 opacity-65'
                      : 'border-amber-500/40 bg-nous-base'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle">
                      <AlertTriangle
                        size={13}
                        className={
                          alert.resolved ? 'text-[#109E6C]' : 'text-amber-500'
                        }
                      />
                      <span>SOURCE: {alert.sourceChamber}</span>
                    </div>
                    <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                      {alert.resolved ? 'RESOLVED IN DOSSIER' : 'AWAITING DECISION'}
                    </span>
                  </div>

                  <h4 className="font-serif italic text-xl text-nous-text">
                    {alert.title}
                  </h4>
                  <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                    {alert.detail}
                  </p>

                  {!alert.resolved && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          handleResolveDriftAlert(alert, 'promote_to_core')
                        }
                        className="px-3.5 py-1.5 rounded-xl bg-[#109E6C] text-white font-mono text-[9.5px] font-bold uppercase tracking-wider"
                      >
                        Promote to Core Motif
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleResolveDriftAlert(alert, 'mark_project_only')
                        }
                        className="px-3.5 py-1.5 rounded-xl border border-amber-500/50 text-amber-700 dark:text-amber-300 font-mono text-[9.5px] uppercase tracking-wider"
                      >
                        Sandbox as Project-Only
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleResolveDriftAlert(alert, 'mark_not_me')
                        }
                        className="px-3.5 py-1.5 rounded-xl border border-red-400/50 text-red-600 dark:text-red-400 font-mono text-[9.5px] uppercase tracking-wider"
                      >
                        Quarantine as Not-Me
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* TAB 02: Formal Dimension (Palette, Textures, Grid & Materiality) */}
      {activeTab === 'formal' && (
        <section className="space-y-6">
          <div className="p-6 rounded-3xl border border-nous-border bg-nous-surface space-y-4">
            <div className="flex items-center justify-between border-b border-nous-border pb-3">
              <div>
                <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-nous-subtle font-bold">
                  02.1 · APPROVED CHROMATIC REPERTOIRE
                </span>
                <h3 className="font-serif italic text-2xl text-nous-text">
                  Color Archetypes
                </h3>
              </div>
              <span className="font-mono text-[9.5px] uppercase text-[#0D7A53] dark:text-emerald-300">
                {dossier.dimensions.formal.palette.length} Registered Swatches
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {dossier.dimensions.formal.palette.map((swatch) => (
                <div
                  key={swatch.hex}
                  className="p-3 rounded-2xl border border-nous-border bg-nous-base space-y-2.5 shadow-2xs group"
                >
                  <div
                    className="w-full h-16 rounded-xl border border-black/10 shadow-inner flex items-end p-2"
                    style={{ backgroundColor: swatch.hex }}
                  >
                    <span className="px-2 py-0.5 rounded bg-black/40 text-white font-mono text-[9px] tracking-wider">
                      {swatch.hex}
                    </span>
                  </div>
                  <div>
                    <span className="block font-serif italic text-sm text-nous-text font-medium truncate">
                      {swatch.name}
                    </span>
                    <span className="block font-sans text-[10px] text-nous-subtle line-clamp-2">
                      {swatch.role}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-6 rounded-3xl border border-nous-border bg-nous-surface space-y-4">
              <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-nous-subtle font-bold">
                02.2 · APPROVED TEXTURAL MATERIALITIES
              </span>
              <ul className="space-y-2">
                {dossier.dimensions.formal.textures.map((tex, idx) => (
                  <li
                    key={tex}
                    className="p-3 rounded-2xl border border-nous-border bg-nous-base flex items-center justify-between font-serif italic text-sm text-nous-text"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-[10px] text-nous-subtle">
                        0{idx + 1}
                      </span>
                      <span>{tex}</span>
                    </div>
                    <Check size={13} className="text-[#109E6C]" />
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-6 rounded-3xl border border-nous-border bg-nous-surface space-y-4">
              <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-nous-subtle font-bold">
                02.3 · COMPOSITIONAL STRUCTURE & RATIO
              </span>
              <div className="space-y-3 font-sans text-xs">
                <div className="p-3.5 rounded-2xl border border-nous-border bg-nous-base space-y-1">
                  <span className="block font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                    GOVERNING GRID RULE
                  </span>
                  <p className="font-serif italic text-sm text-nous-text">
                    {dossier.dimensions.formal.composition.rule}
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl border border-nous-border bg-nous-base space-y-1">
                  <span className="block font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                    IMAGE-TO-TEXT REGISTER
                  </span>
                  <p className="font-serif italic text-sm text-nous-text">
                    {dossier.dimensions.formal.composition.ratio}
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl border border-nous-border bg-nous-base space-y-1">
                  <span className="block font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                    TYPOGRAPHIC CADENCE
                  </span>
                  <p className="font-serif italic text-sm text-nous-text">
                    {dossier.dimensions.formal.composition.typography}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* TAB 03: Atmospheric Dimension */}
      {activeTab === 'atmospheric' && (
        <section className="p-6 rounded-3xl border border-nous-border bg-nous-surface space-y-6">
          <div className="flex items-center justify-between border-b border-nous-border pb-3">
            <div>
              <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-nous-subtle font-bold">
                03 · ATMOSPHERIC TEMPERATURE & AFFECT
              </span>
              <h3 className="font-serif italic text-2xl text-nous-text">
                Emotional Temperature
              </h3>
            </div>
            <span className="px-3 py-1 rounded-xl border border-nous-border bg-nous-base font-mono text-[10px] uppercase tracking-wider">
              REGISTER: {dossier.dimensions.atmospheric.temperature.toUpperCase()}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-5 rounded-2xl border border-nous-border bg-nous-base space-y-2">
              <span className="font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle">
                TENSION INDEX
              </span>
              <div className="font-serif italic text-3xl text-nous-text">
                {dossier.dimensions.atmospheric.tension}/100
              </div>
              <p className="font-sans text-[11px] text-nous-subtle leading-normal">
                Controlled architectural suspense without sensationalism or anxiety.
              </p>
            </div>

            <div className="p-5 rounded-2xl border border-nous-border bg-nous-base space-y-2">
              <span className="font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle">
                THEATRICAL PROSCENIUM
              </span>
              <div className="font-serif italic text-3xl text-amber-600 dark:text-amber-400">
                {dossier.dimensions.atmospheric.theatricality}/100
              </div>
              <p className="font-sans text-[11px] text-nous-subtle leading-normal">
                Shadowplay and dramatic chiaroscuro kept strictly within monastic restraint.
              </p>
            </div>

            <div className="p-5 rounded-2xl border border-nous-border bg-nous-base space-y-2">
              <span className="font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle">
                TACTILE SOFTNESS
              </span>
              <div className="font-serif italic text-3xl text-[#109E6C]">
                {dossier.dimensions.atmospheric.softness}/100
              </div>
              <p className="font-sans text-[11px] text-nous-subtle leading-normal">
                Frosted glass, raw silk, and uncoated cotton rag softening hard stone apertures.
              </p>
            </div>
          </div>

          <div className="space-y-2.5 pt-2">
            <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-nous-subtle font-bold">
              ATMOSPHERIC SIGNALS
            </span>
            <div className="flex flex-wrap gap-2">
              {dossier.dimensions.atmospheric.keywords.map((kw) => (
                <span
                  key={kw}
                  className="px-3.5 py-1.5 rounded-xl border border-nous-border bg-nous-base font-serif italic text-sm text-nous-text"
                >
                  {kw}
                </span>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* TAB 04: Cultural Lineages & References with Attribution */}
      {activeTab === 'cultural' && (
        <section className="space-y-6">
          <div className="p-6 rounded-3xl border border-nous-border bg-nous-surface space-y-4">
            <div className="flex items-center justify-between border-b border-nous-border pb-3">
              <div>
                <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-nous-subtle font-bold">
                  04.1 · CULTURAL LINEAGES & HISTORICAL ANCHORING
                </span>
                <h3 className="font-serif italic text-2xl text-nous-text">
                  Aesthetic Provenance
                </h3>
              </div>
              <span className="font-mono text-[9px] text-[#0D7A53] dark:text-emerald-300">
                {dossier.dimensions.cultural.lineages.length} Lineages Registered
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {dossier.dimensions.cultural.lineages.map((lin) => (
                <div
                  key={lin.name}
                  className="p-5 rounded-2xl border border-nous-border bg-nous-base space-y-2.5 relative group shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h4 className="font-serif italic text-xl text-nous-text">
                        {lin.name}
                      </h4>
                      <span className="font-mono text-[10px] text-nous-subtle uppercase tracking-wider">
                        {lin.attribution} · {lin.era}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteLineage(lin.name)}
                      className="opacity-0 group-hover:opacity-100 p-1.5 rounded-full hover:bg-black/5 text-nous-subtle transition-opacity"
                      title="Remove lineage"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>

                  {lin.whyItMatters && (
                    <p className="font-sans text-xs text-nous-subtle leading-relaxed pt-1 border-t border-nous-border/60">
                      <strong className="font-mono text-[9px] uppercase tracking-wider text-nous-text block">
                        WHY IT MATTERS:
                      </strong>
                      {lin.whyItMatters}
                    </p>
                  )}

                  {onExploreInScry && (
                    <button
                      type="button"
                      onClick={() => onExploreInScry(lin.name)}
                      className="inline-flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-wider text-[#109E6C] hover:underline pt-1"
                    >
                      <Compass size={11} />
                      <span>Scry Lineage References</span>
                    </button>
                  )}
                </div>
              ))}
            </div>

            <form
              onSubmit={handleAddLineage}
              className="p-4 rounded-2xl border border-dashed border-nous-border bg-nous-base space-y-3"
            >
              <span className="block font-mono text-[9px] uppercase tracking-[0.2em] text-nous-subtle font-bold">
                ATTACH NEW CULTURAL LINEAGE
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  placeholder="Movement / Tradition (e.g. Arte Povera)"
                  value={newLineageName}
                  onChange={(e) => setNewLineageName(e.target.value)}
                  className="p-2.5 rounded-xl border border-nous-border bg-nous-surface font-serif italic text-xs text-nous-text focus:outline-none"
                />
                <input
                  type="text"
                  placeholder="Attribution (e.g. Jannis Kounellis)"
                  value={newLineageAttr}
                  onChange={(e) => setNewLineageAttr(e.target.value)}
                  className="p-2.5 rounded-xl border border-nous-border bg-nous-surface font-mono text-xs text-nous-text focus:outline-none"
                />
                <input
                  type="text"
                  placeholder="Era (e.g. Late 1960s)"
                  value={newLineageEra}
                  onChange={(e) => setNewLineageEra(e.target.value)}
                  className="p-2.5 rounded-xl border border-nous-border bg-nous-surface font-mono text-xs text-nous-text focus:outline-none"
                />
              </div>
              <input
                type="text"
                placeholder="Why it matters to your work..."
                value={newLineageWhy}
                onChange={(e) => setNewLineageWhy(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-nous-border bg-nous-surface font-sans text-xs text-nous-text focus:outline-none"
              />
              <button
                type="submit"
                disabled={!newLineageName.trim()}
                className="px-4 py-2 rounded-xl bg-[#109E6C] text-white font-mono text-[10px] font-bold uppercase tracking-wider disabled:opacity-40"
              >
                Register Lineage
              </button>
            </form>
          </div>

          <div className="p-6 rounded-3xl border border-nous-border bg-nous-surface space-y-3">
            <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-nous-subtle font-bold">
              04.2 · CINEMA & SONIC GROUNDINGS
            </span>
            <div className="flex flex-wrap gap-2">
              {dossier.dimensions.cultural.cinemaMusicCitations.map((cite) => (
                <button
                  key={cite}
                  type="button"
                  onClick={() => onExploreInScry?.(cite)}
                  className="px-3.5 py-1.5 rounded-xl border border-nous-border bg-nous-base font-serif italic text-sm text-nous-text hover:border-[#109E6C] transition-colors flex items-center gap-1.5"
                >
                  <Compass size={11} className="text-[#109E6C]" />
                  <span>{cite}</span>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* TAB 05: Symbolic Motifs & Metaphors */}
      {activeTab === 'symbolic' && (
        <section className="space-y-6">
          <div className="p-6 rounded-3xl border border-nous-border bg-nous-surface space-y-4">
            <div className="flex items-center justify-between border-b border-nous-border pb-3">
              <div>
                <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-nous-subtle font-bold">
                  05.1 · RECURRING VISUAL MOTIFS
                </span>
                <h3 className="font-serif italic text-2xl text-nous-text">
                  Approved Motif Dictionary
                </h3>
              </div>
              <span className="font-mono text-[9px] text-[#0D7A53] dark:text-emerald-300">
                {dossier.dimensions.symbolic.motifs.length} Motifs
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {dossier.dimensions.symbolic.motifs.map((m) => (
                <div
                  key={m.motif}
                  className="p-5 rounded-2xl border border-nous-border bg-nous-base space-y-2 relative group"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-serif italic text-xl text-nous-text">
                          {m.motif}
                        </h4>
                        <span className="font-mono text-[8.5px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-300 font-bold">
                          · {m.status}
                        </span>
                      </div>
                      <span className="font-mono text-[9px] text-nous-subtle uppercase">
                        Accession Frequency: {m.count} Editions
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteMotif(m.motif)}
                      className="opacity-0 group-hover:opacity-100 p-1.5 rounded-full hover:bg-black/5 text-nous-subtle"
                      title="Remove motif"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>

                  <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                    {m.significance}
                  </p>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleAddMotif}
              className="p-4 rounded-2xl border border-dashed border-nous-border bg-nous-base space-y-3"
            >
              <span className="block font-mono text-[9px] uppercase tracking-[0.2em] text-nous-subtle font-bold">
                ENSHRINE RECURRING MOTIF
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Motif Name (e.g. Lead weight on ribbon)"
                  value={newMotifName}
                  onChange={(e) => setNewMotifName(e.target.value)}
                  className="p-2.5 rounded-xl border border-nous-border bg-nous-surface font-serif italic text-xs text-nous-text focus:outline-none"
                />
                <input
                  type="text"
                  placeholder="Significance / Symbolic Metaphor"
                  value={newMotifSignificance}
                  onChange={(e) => setNewMotifSignificance(e.target.value)}
                  className="p-2.5 rounded-xl border border-nous-border bg-nous-surface font-sans text-xs text-nous-text focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={!newMotifName.trim()}
                className="px-4 py-2 rounded-xl bg-[#109E6C] text-white font-mono text-[10px] font-bold uppercase tracking-wider disabled:opacity-40"
              >
                Save Motif
              </button>
            </form>
          </div>

          <div className="p-6 rounded-3xl border border-nous-border bg-nous-surface space-y-3">
            <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-nous-subtle font-bold">
              05.2 · GOVERNING METAPHORS
            </span>
            <div className="space-y-2">
              {dossier.dimensions.symbolic.metaphors.map((meta) => (
                <div
                  key={meta}
                  className="p-3.5 rounded-2xl border border-nous-border bg-nous-base font-serif italic text-sm text-nous-text"
                >
                  “{meta}”
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* TAB 06: Dialectics & Productive Contradictions */}
      {activeTab === 'dialectics' && (
        <section className="space-y-6">
          {/* D3.js Evolution of Idiomatic Dialectical Synthesis Over Time */}
          <DialecticEvolutionChart
            dossier={dossier}
            snapshots={snapshots}
            linguisticSignature={linguisticSignature}
            zines={accountZines}
            onExploreInScry={onExploreInScry}
            onApplyToStudio={onApplyToStudio}
          />

          <div className="p-6 rounded-3xl border border-nous-border bg-nous-surface space-y-4">
            <div className="flex items-center justify-between border-b border-nous-border pb-3">
              <div>
                <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-nous-subtle font-bold">
                  06 · DIALECTICS & PRODUCTIVE CONTRADICTIONS
                </span>
                <h3 className="font-serif italic text-2xl text-nous-text">
                  Taste Tensions
                </h3>
              </div>
              <p className="font-sans text-xs text-nous-subtle hidden sm:block max-w-md text-right">
                Taste lives in productive contradictions, not single labels. Mimi balances opposing poles
                to keep your work complex and alive.
              </p>
            </div>

            <div className="space-y-4">
              {dossier.dialectics.map((dia) => (
                <div
                  key={dia.id}
                  className="p-5 rounded-2xl border border-nous-border bg-nous-base space-y-3 relative group shadow-2xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[8.5px] uppercase tracking-wider text-nous-subtle font-bold">
                      STATUS: {dia.status.toUpperCase()}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteDialectic(dia.id)}
                      className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-black/5 text-nous-subtle"
                      title="Delete dialectic"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between font-serif italic text-base sm:text-lg text-nous-text">
                      <span className="font-medium">{dia.poleA}</span>
                      <span className="font-medium text-right">{dia.poleB}</span>
                    </div>

                    <div className="flex items-center gap-3">
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={dia.balance}
                        onChange={(e) =>
                          handleUpdateDialecticBalance(dia.id, Number(e.target.value))
                        }
                        className="w-full accent-[#109E6C] cursor-pointer"
                      />
                      <span className="font-mono text-[10px] text-nous-subtle w-12 text-right">
                        {dia.balance}%
                      </span>
                    </div>
                  </div>

                  <p className="font-sans text-xs text-nous-subtle leading-relaxed pt-1 border-t border-nous-border/60">
                    {dia.notes}
                  </p>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleAddDialectic}
              className="p-4 rounded-2xl border border-dashed border-nous-border bg-nous-base space-y-3"
            >
              <span className="block font-mono text-[9px] uppercase tracking-[0.2em] text-nous-subtle font-bold">
                REGISTER NEW DIALECTICAL TENSION
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Pole A (e.g. Raw Brutalism)"
                  value={newPoleA}
                  onChange={(e) => setNewPoleA(e.target.value)}
                  className="p-2.5 rounded-xl border border-nous-border bg-nous-surface font-serif italic text-xs text-nous-text focus:outline-none"
                />
                <input
                  type="text"
                  placeholder="Pole B (e.g. Intimate Domesticity)"
                  value={newPoleB}
                  onChange={(e) => setNewPoleB(e.target.value)}
                  className="p-2.5 rounded-xl border border-nous-border bg-nous-surface font-serif italic text-xs text-nous-text focus:outline-none"
                />
              </div>
              <input
                type="text"
                placeholder="Interpretive notes on how this tension produces meaningful work..."
                value={newPoleNotes}
                onChange={(e) => setNewPoleNotes(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-nous-border bg-nous-surface font-sans text-xs text-nous-text focus:outline-none"
              />
              <button
                type="submit"
                disabled={!newPoleA.trim() || !newPoleB.trim()}
                className="px-4 py-2 rounded-xl bg-[#109E6C] text-white font-mono text-[10px] font-bold uppercase tracking-wider disabled:opacity-40"
              >
                Add Dialectic Pair
              </button>
            </form>
          </div>
        </section>
      )}

      {/* TAB 07: User-Written Corrections & Boundaries */}
      {activeTab === 'boundaries' && (
        <section className="space-y-6">
          <div className="p-6 rounded-3xl border border-nous-border bg-nous-surface space-y-4">
            <div className="flex items-center justify-between border-b border-nous-border pb-3">
              <div>
                <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-nous-subtle font-bold">
                  07 · FIRST-CLASS CORRECTIONS & AESTHETIC BOUNDARIES
                </span>
                <h3 className="font-serif italic text-2xl text-nous-text">
                  Editorial Exclusions
                </h3>
              </div>
              <span className="font-mono text-[9px] text-amber-600 dark:text-amber-400 font-bold">
                {dossier.boundaries.length} Active Filters
              </span>
            </div>

            <p className="font-sans text-xs text-nous-subtle">
              The fundamental promise of Mimi: You decide your aesthetic identity. These first-class rules
              distinguish genuine selfhood from mere curiosity or project-specific sandboxes.
            </p>

            <div className="space-y-3">
              {dossier.boundaries.map((bnd) => {
                const categoryBadge = {
                  not_me: {
                    label: "THIS ISN'T ME (NON-IDENTITY)",
                    className: 'text-purple-700 dark:text-purple-300',
                  },
                  strict_exclusion: {
                    label: 'STRICT NEGATIVE CONSTRAINT',
                    className: 'text-red-700 dark:text-red-300',
                  },
                  project_only: {
                    label: 'PROJECT-SPECIFIC SANDBOX',
                    className: 'text-amber-700 dark:text-amber-300',
                  },
                  core_identity: {
                    label: 'CORE IDENTITY ANCHOR',
                    className: 'text-[#0D7A53] dark:text-emerald-300',
                  },
                }[bnd.category];

                return (
                  <div
                    key={bnd.id}
                    className="p-4 rounded-2xl border border-nous-border bg-nous-base space-y-2 relative group shadow-2xs"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span
                        className={`font-mono text-[9px] uppercase tracking-wider font-bold ${categoryBadge.className}`}
                      >
                        {categoryBadge.label}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteBoundary(bnd.id)}
                        className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-black/5 text-nous-subtle"
                        title="Delete rule"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>

                    <p className="font-serif italic text-base text-nous-text">
                      {bnd.rule}
                    </p>

                    {bnd.rationale && (
                      <p className="font-sans text-xs text-nous-subtle">
                        <strong className="font-mono text-[8.5px] uppercase tracking-wider text-nous-text mr-1">
                          RATIONALE:
                        </strong>
                        {bnd.rationale}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            <form
              onSubmit={handleAddBoundary}
              className="p-5 rounded-2xl border border-dashed border-nous-border bg-nous-base space-y-3"
            >
              <span className="block font-mono text-[9px] uppercase tracking-[0.2em] text-nous-subtle font-bold">
                ENACT NEW BOUNDARY OR CORRECTION
              </span>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: 'not_me', label: "This Isn't Me" },
                  { id: 'strict_exclusion', label: 'Strict Exclusion' },
                  { id: 'project_only', label: 'Project Only' },
                  { id: 'core_identity', label: 'Core Identity' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setNewBoundaryCategory(opt.id as any)}
                    className={`py-2 px-3 rounded-xl border font-mono text-[9px] uppercase tracking-wider transition-colors ${
                      newBoundaryCategory === opt.id
                        ? 'bg-[#109E6C] text-white border-[#109E6C]'
                        : 'border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <input
                type="text"
                placeholder="Boundary rule (e.g. 'Never generate neon anime graphics')"
                value={newBoundaryRule}
                onChange={(e) => setNewBoundaryRule(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-nous-border bg-nous-surface font-serif italic text-xs text-nous-text focus:outline-none"
              />

              <input
                type="text"
                placeholder="Why this boundary matters to your aesthetic coherence..."
                value={newBoundaryRationale}
                onChange={(e) => setNewBoundaryRationale(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-nous-border bg-nous-surface font-sans text-xs text-nous-text focus:outline-none"
              />

              <button
                type="submit"
                disabled={!newBoundaryRule.trim()}
                className="px-4 py-2 rounded-xl bg-[#109E6C] text-white font-mono text-[10px] font-bold uppercase tracking-wider disabled:opacity-40"
              >
                Enforce Boundary
              </button>
            </form>
          </div>
        </section>
      )}

      {/* TAB 08: Provenance Links & Reusable Creative Directives */}
      {activeTab === 'provenance' && (
        <section className="space-y-6">
          <div className="p-6 rounded-3xl border border-nous-border bg-nous-surface space-y-4">
            <div className="flex items-center justify-between border-b border-nous-border pb-3">
              <div>
                <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-nous-subtle font-bold">
                  08.1 · LIVE ACCOUNT PROVENANCE RECEIPTS
                </span>
                <h3 className="font-serif italic text-2xl text-nous-text">
                  Cross-Chamber Artifact Anchors ({dossier.provenanceLinks.length})
                </h3>
              </div>
              {onOpenPocket && (
                <button
                  type="button"
                  onClick={onOpenPocket}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-nous-border text-[9.5px] font-mono uppercase tracking-wider hover:border-nous-text"
                >
                  <FolderOpen size={11} className="text-[#109E6C]" />
                  <span>Inspect Pocket Cabinet</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {dossier.provenanceLinks.map((link) => (
                <div
                  key={link.sourceId}
                  className="p-4 rounded-2xl border border-nous-border bg-nous-base flex items-start gap-3.5 shadow-2xs"
                >
                  {link.thumbnailUrl && (
                    <img
                      src={link.thumbnailUrl}
                      alt={link.title}
                      className="w-16 h-20 rounded-xl object-cover border border-nous-border shrink-0"
                    />
                  )}
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-[8.5px] uppercase tracking-wider">
                      <span className="text-nous-subtle">
                        {link.sourceChamber || link.type.toUpperCase()}
                        {link.accessionCode ? ` · ${link.accessionCode}` : ''}
                      </span>
                      <span className="text-[#0D7A53] dark:text-emerald-300 font-semibold">
                        INTENT: {link.intent.toUpperCase()}
                      </span>
                    </div>

                    <h4 className="font-serif italic text-lg text-nous-text truncate">
                      {link.title}
                    </h4>
                    <p className="font-sans text-xs text-nous-subtle leading-relaxed line-clamp-2">
                      {link.note}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="p-6 rounded-3xl border border-nous-border bg-nous-surface space-y-4">
            <div className="flex items-center justify-between border-b border-nous-border pb-3">
              <div>
                <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-nous-subtle font-bold">
                  08.2 · REUSABLE CREATIVE DIRECTIONS
                </span>
                <h3 className="font-serif italic text-2xl text-nous-text">
                  Exportable System Prompts
                </h3>
              </div>
            </div>

            <div className="space-y-4">
              {dossier.reusableDirectives.map((dir) => (
                <div
                  key={dir.id}
                  className="p-5 rounded-2xl border border-nous-border bg-nous-base space-y-3 shadow-2xs"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-300 font-bold">
                        {dir.medium.toUpperCase()} ·
                      </span>
                      <h4 className="font-serif italic text-base text-nous-text font-medium">
                        {dir.title}
                      </h4>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopyDirective(dir)}
                        className="px-3 py-1.5 rounded-xl border border-nous-border bg-nous-surface hover:border-nous-text font-mono text-[9px] uppercase tracking-wider flex items-center gap-1.5 text-nous-text transition-colors"
                      >
                        {copiedDirectiveId === dir.id ? (
                          <>
                            <Check size={11} className="text-[#109E6C]" />
                            <span>COPIED</span>
                          </>
                        ) : (
                          <>
                            <Copy size={11} />
                            <span>COPY BLOCK</span>
                          </>
                        )}
                      </button>

                      {onApplyToStudio && (
                        <button
                          type="button"
                          onClick={() => handleApplyDirectiveToStudio(dir)}
                          className="px-3 py-1.5 rounded-xl bg-[#109E6C] text-white hover:bg-[#0D7A53] font-mono text-[9px] font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors"
                        >
                          <Sparkles size={11} />
                          <span>APPLY TO STUDIO</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="p-3 rounded-xl bg-nous-surface border border-nous-border font-mono text-[11px] text-nous-subtle leading-relaxed whitespace-pre-wrap">
                    {dir.promptBlock}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* TAB 09: Idiolect (Linguistic Signature & Refraction Engine) */}
      {activeTab === 'idiolect' && (
        <section className="space-y-8 animate-in fade-in duration-200">
          {/* Masthead Banner */}
          <div className="p-6 sm:p-8 rounded-3xl border border-nous-border bg-nous-surface space-y-4 shadow-sm">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-nous-border pb-4">
              <div className="space-y-1.5">
                <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-[#0D7A53] dark:text-emerald-300 font-bold">
                  INSTRUMENT 01 · COMPUTATIONAL LINGUISTICS & IDIOLECT
                </span>
                <h2 className="font-serif italic text-3xl sm:text-4xl text-nous-text">
                  The Linguistic Signature.
                </h2>
                <p className="font-sans text-xs sm:text-sm text-nous-subtle max-w-2xl leading-relaxed">
                  How you construct meaning through language. An empirical and interpretive synthesis of your syntax, cadence, and discursive habits—not an intelligence score or personality test.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  data-testid="idiolect-collect-zines-btn"
                  onClick={() => handleCollectFromZines()}
                  disabled={extractableZineSamples.length === 0}
                  className="px-3.5 py-2 rounded-2xl border border-[#0D7A53] bg-[#0D7A53]/10 text-[#0D7A53] dark:text-emerald-300 hover:bg-[#0D7A53] hover:text-white font-mono text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors disabled:opacity-45 cursor-pointer shadow-2xs"
                >
                  <Layers size={12} />
                  <span>COLLECT FROM MY ZINES ({extractableZineSamples.length})</span>
                </button>

                {extractableZineSamples.length > 0 && (
                  <button
                    type="button"
                    data-testid="idiolect-pick-zines-btn"
                    onClick={() => {
                      setShowZinePickerForIdiolect((prev) => !prev);
                      if (selectedZineIdsForIdiolect.length === 0) {
                        setSelectedZineIdsForIdiolect(
                          extractableZineSamples.map((s) => s.zineId || '').filter(Boolean)
                        );
                      }
                    }}
                    className="px-3 py-2 rounded-2xl border border-nous-border bg-nous-base hover:border-nous-text font-mono text-[10px] font-semibold uppercase tracking-wider text-nous-text transition-colors cursor-pointer"
                  >
                    {showZinePickerForIdiolect ? 'CLOSE ZINE PICKER' : 'SELECT ZINES'}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setShowCalibrationModal(true)}
                  className="px-3.5 py-2 rounded-2xl border border-nous-border bg-nous-base hover:border-[#109E6C] font-mono text-[10px] font-bold uppercase tracking-wider text-nous-text flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
                >
                  <BookOpen size={12} className="text-[#109E6C]" />
                  <span>CALIBRATION (ROUTE B)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowAddSampleDrawer(true)}
                  className="px-3.5 py-2 rounded-2xl border border-nous-border bg-nous-base hover:border-nous-text font-mono text-[10px] font-bold uppercase tracking-wider text-nous-text flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
                >
                  <Plus size={12} />
                  <span>ADD SAMPLE</span>
                </button>

                <button
                  type="button"
                  onClick={handleRunFullSynthesis}
                  disabled={isSynthesizingIdiolect}
                  className="px-4 py-2 rounded-2xl bg-[#109E6C] text-white hover:bg-[#0D7A53] font-mono text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors disabled:opacity-50 shadow-2xs cursor-pointer"
                >
                  <RefreshCw
                    size={12}
                    className={isSynthesizingIdiolect ? 'animate-spin' : ''}
                  />
                  <span>{isSynthesizingIdiolect ? 'SYNTHESIZING...' : 'RE-SYNTHESIZE'}</span>
                </button>
              </div>
            </div>

            {showZinePickerForIdiolect && extractableZineSamples.length > 0 && (
              <div
                data-testid="idiolect-zine-picker"
                className="p-4 rounded-2xl border border-nous-border bg-nous-base space-y-3 animate-in fade-in duration-150"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle font-semibold">
                    CHOOSE ZINES TO PULL WRITING SAMPLES FROM ({selectedZineIdsForIdiolect.length} SELECTED)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedZineIdsForIdiolect(
                          extractableZineSamples.map((s) => s.zineId || '').filter(Boolean)
                        )
                      }
                      className="font-mono text-[9.5px] uppercase text-[#0D7A53] dark:text-emerald-300 hover:underline cursor-pointer"
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedZineIdsForIdiolect([])}
                      className="font-mono text-[9.5px] uppercase text-nous-subtle hover:text-nous-text cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-1">
                  {extractableZineSamples.map((zs) => {
                    const zId = zs.zineId || '';
                    const checked = selectedZineIdsForIdiolect.includes(zId);
                    return (
                      <label
                        key={zs.id}
                        className={`p-3 rounded-xl border cursor-pointer flex items-start gap-2.5 transition-colors ${
                          checked
                            ? 'border-[#0D7A53] bg-[#0D7A53]/10'
                            : 'border-nous-border bg-nous-surface hover:border-nous-subtle'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedZineIdsForIdiolect((prev) =>
                              prev.includes(zId)
                                ? prev.filter((id) => id !== zId)
                                : [...prev, zId]
                            )
                          }
                          className="mt-0.5 accent-[#0D7A53]"
                        />
                        <div className="min-w-0 flex-1">
                          <span className="block font-serif italic text-sm text-nous-text truncate">
                            {zs.zineTitle || zs.title}
                          </span>
                          <span className="block font-mono text-[9.5px] text-nous-subtle tabular-nums">
                            {zs.wordCount} words · {new Date(zs.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                      </label>
                    );
                  })}
                </div>
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowZinePickerForIdiolect(false)}
                    className="px-3 py-1.5 rounded-xl border border-nous-border font-mono text-[10px] uppercase text-nous-subtle cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={selectedZineIdsForIdiolect.length === 0}
                    onClick={() => handleCollectFromZines(selectedZineIdsForIdiolect)}
                    className="px-4 py-1.5 rounded-xl bg-[#0D7A53] hover:bg-[#096041] text-white font-mono text-[10px] font-bold uppercase tracking-wider disabled:opacity-40 cursor-pointer"
                  >
                    Import Selected Zines ({selectedZineIdsForIdiolect.length})
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-2 text-nous-subtle font-mono text-[10px]">
              <span>CORPUS: {linguisticSignature.corpus.sampleCount} SAMPLES</span>
              <span aria-hidden="true">·</span>
              <span>TOKENS: {linguisticSignature.corpus.totalTokens.toLocaleString()} WORDS</span>
              <span aria-hidden="true">·</span>
              <span>
                ZINE SAMPLES: {(linguisticSignature.corpus.samples || []).filter((s) => s.source === 'zine' && s.consented).length}
              </span>
              <span aria-hidden="true">·</span>
              <span>MODALITIES: {(linguisticSignature.corpus.modalities || ['writing']).join(' & ').toUpperCase()}</span>
              <span aria-hidden="true">·</span>
              <span>STATUS: {linguisticSignature.status.toUpperCase()} (v{linguisticSignature.version})</span>
            </div>
          </div>

          {/* Section 09.1: Corpus Intake & Consent Matrix */}
          <div className="p-6 rounded-3xl border border-nous-border bg-nous-surface space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-nous-border pb-3">
              <div>
                <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-nous-subtle font-bold">
                  09.1 · CONSENTED LANGUAGE CORPUS
                </span>
                <h3 className="font-serif italic text-2xl text-nous-text">
                  Source Samples & Modal Registry
                </h3>
              </div>
              <span className="font-mono text-[10px] text-nous-subtle">
                Only consented user-authored text & selected Zines enter the stylometric engine.
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {(linguisticSignature.corpus.samples || []).map((sample) => (
                <div
                  key={sample.id}
                  data-testid={`idiolect-sample-${sample.source}`}
                  className={`p-4 rounded-2xl border transition-all ${
                    sample.consented
                      ? 'border-nous-border bg-nous-base shadow-2xs'
                      : 'border-dashed border-nous-border/60 bg-nous-surface/40 opacity-60'
                  } space-y-3 flex flex-col justify-between`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-300 font-bold">
                        {sample.modality === 'speech' ? 'SPOKEN' : 'WRITING'} · {sample.source.toUpperCase()}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggleSampleConsent(sample.id)}
                        className={`px-2 py-0.5 rounded-lg font-mono text-[9px] uppercase tracking-wider transition-colors cursor-pointer ${
                          sample.consented
                            ? 'bg-[#109E6C]/15 text-[#0D7A53] dark:text-emerald-300 border border-[#109E6C]/30 font-bold'
                            : 'bg-nous-surface text-nous-subtle border border-nous-border'
                        }`}
                      >
                        {sample.consented ? 'CONSENTED' : 'EXCLUDED'}
                      </button>
                    </div>

                    <h4 className="font-serif italic text-sm text-nous-text font-medium line-clamp-1">
                      {sample.title}
                    </h4>

                    <p className="font-sans text-xs text-nous-subtle leading-relaxed line-clamp-3 italic">
                      "{sample.text}"
                    </p>
                  </div>

                  <div className="pt-2 border-t border-nous-border/60 flex items-center justify-between gap-2 font-mono text-[9px] text-nous-subtle">
                    <span>
                      {sample.wordCount} words ·{' '}
                      {sample.source === 'zine'
                        ? 'Zine archive'
                        : sample.transcriptionType === 'verbatim'
                        ? 'Verbatim fidelity'
                        : 'Authored text'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveSample(sample.id)}
                      aria-label={`Remove sample ${sample.title}`}
                      className="text-nous-subtle hover:text-rose-700 dark:hover:text-rose-300 cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Section 09.2: Deterministic Stylometric Matrix */}
          <div className="space-y-4">
            <div>
              <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-nous-subtle font-bold">
                09.2 · DETERMINISTIC COMPUTATIONAL MEASUREMENTS
              </span>
              <h3 className="font-serif italic text-2xl text-nous-text">
                Stylometric Signature
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* Metric 1 */}
              <div className="p-5 rounded-2xl border border-nous-border bg-nous-surface space-y-2 shadow-2xs">
                <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                  LEXICAL DIVERSITY (TYPE-TOKEN RATIO)
                </span>
                <div className="flex items-baseline gap-2">
                  <span className="font-serif italic text-3xl sm:text-4xl text-nous-text font-medium tabular-nums">
                    {(linguisticSignature.metrics.typeTokenRatio * 100).toFixed(0)}%
                  </span>
                  <span className="font-mono text-[10px] text-nous-subtle">
                    {linguisticSignature.metrics.uniqueTokens} unique / {linguisticSignature.metrics.totalTokens} words
                  </span>
                </div>
                <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                  {linguisticSignature.metrics.typeTokenRatio >= 0.62
                    ? 'High lexical range. Distinct vocabulary appears frequently across your corpus.'
                    : linguisticSignature.metrics.typeTokenRatio >= 0.45
                    ? 'Balanced lexical range. Combines recurring thematic anchors with fresh phrasing.'
                    : 'Focused lexical repetition. Anchors consistently on core motifs and terms.'}
                </p>
              </div>

              {/* Metric 2 */}
              <div className="p-5 rounded-2xl border border-nous-border bg-nous-surface space-y-2 shadow-2xs">
                <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                  SENTENCE CADENCE & VOLATILITY
                </span>
                <div className="flex items-baseline gap-2">
                  <span className="font-serif italic text-3xl sm:text-4xl text-nous-text font-medium tabular-nums">
                    {linguisticSignature.metrics.averageSentenceLength}
                  </span>
                  <span className="font-mono text-[10px] text-nous-subtle">
                    words/sentence (±{linguisticSignature.metrics.sentenceLengthVariance})
                  </span>
                </div>
                <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                  {linguisticSignature.metrics.averageSentenceLength >= 20
                    ? 'Extended periodic rhythm favoring multi-clause, layered reflection.'
                    : linguisticSignature.metrics.averageSentenceLength <= 12
                    ? 'Crisp, aphoristic sentence cadence with direct line breaks.'
                    : 'Measured editorial rhythm alternating concise statements with developed clauses.'}
                </p>
              </div>

              {/* Metric 3 */}
              <div className="p-5 rounded-2xl border border-nous-border bg-nous-surface space-y-2 shadow-2xs">
                <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                  SUBORDINATION CLAUSE INDEX
                </span>
                <div className="flex items-baseline gap-2">
                  <span className="font-serif italic text-3xl sm:text-4xl text-nous-text font-medium tabular-nums">
                    {linguisticSignature.metrics.subordinationIndex}%
                  </span>
                  <span className="font-mono text-[10px] text-nous-subtle">
                    conditionals & clauses
                  </span>
                </div>
                <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                  {linguisticSignature.metrics.subordinationIndex >= 2
                    ? 'Frequent conditional and dialectical framing ("although", "while", "because").'
                    : 'Paratactic structure favoring standalone declarative clauses over nested conditionals.'}
                </p>
              </div>

              {/* Metric 4 */}
              <div className="p-5 rounded-2xl border border-nous-border bg-nous-surface space-y-2 shadow-2xs">
                <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                  PUNCTUATION CADENCE (PER 1K WORDS)
                </span>
                <div className="flex items-baseline gap-3">
                  <span className="font-mono text-sm text-nous-text font-bold tabular-nums">
                    — {linguisticSignature.metrics.punctuationCadence.dashesPer1k}
                  </span>
                  <span className="font-mono text-sm text-nous-text font-bold tabular-nums">
                    ; {linguisticSignature.metrics.punctuationCadence.semicolonsPer1k}
                  </span>
                  <span className="font-mono text-sm text-nous-text font-bold tabular-nums">
                    () {linguisticSignature.metrics.punctuationCadence.parenthesesPer1k}
                  </span>
                </div>
                <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                  {linguisticSignature.metrics.punctuationCadence.dashesPer1k >= 10
                    ? 'Frequent em-dashes and parenthetical pauses for mid-sentence qualification.'
                    : 'Restrained secondary punctuation, letting primary sentence stops carry pacing.'}
                </p>
              </div>

              {/* Metric 5 */}
              <div className="p-5 rounded-2xl border border-nous-border bg-nous-surface space-y-2 shadow-2xs">
                <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                  EPISTEMIC HEDGING DENSITY
                </span>
                <div className="flex items-baseline gap-2">
                  <span className="font-serif italic text-3xl sm:text-4xl text-nous-text font-medium tabular-nums">
                    {linguisticSignature.metrics.hedgingDensity}%
                  </span>
                  <span className="font-mono text-[10px] text-nous-subtle">
                    qualifiers ("perhaps", "somewhat")
                  </span>
                </div>
                <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                  {linguisticSignature.metrics.hedgingDensity >= 1.2
                    ? 'Exploratory stance that softens assertions with speculative qualifiers.'
                    : 'Direct epistemic posture with minimal hedging around core claims.'}
                </p>
              </div>

              {/* Metric 6 */}
              <div className="p-5 rounded-2xl border border-nous-border bg-nous-surface space-y-2 shadow-2xs">
                <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                  INFORMATIONAL STANCE (NOMINAL RATIO)
                </span>
                <div className="flex items-baseline gap-2">
                  <span className="font-serif italic text-3xl sm:text-4xl text-nous-text font-medium tabular-nums">
                    {linguisticSignature.metrics.nominalRatio}
                  </span>
                  <span className="font-mono text-[10px] text-nous-subtle">
                    content / function word ratio
                  </span>
                </div>
                <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                  {linguisticSignature.metrics.nominalRatio >= 1.6
                    ? 'High conceptual density leaning heavily on concrete nouns and modifiers.'
                    : 'Fluid, conversational balance between content words and relational connectives.'}
                </p>
              </div>
            </div>
          </div>

          {/* Section 09.3: Evidence-Linked Discursive Observations */}
          <div className="p-6 rounded-3xl border border-nous-border bg-nous-surface space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-nous-border pb-3">
              <div>
                <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-nous-subtle font-bold">
                  09.3 · GROUNDED QUALITATIVE CLAIMS
                </span>
                <h3 className="font-serif italic text-2xl text-nous-text">
                  Discursive Observations & Rhetorical Habits
                </h3>
              </div>
              <span className="font-mono text-[10px] text-nous-subtle">
                Every claim references inspectable source excerpts. No ungrounded psychometrics.
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {linguisticSignature.observations.map((obs) => (
                <div
                  key={obs.id}
                  className="p-5 rounded-2xl border border-nous-border bg-nous-base space-y-3 shadow-2xs flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-300 font-bold">
                        {obs.category.toUpperCase()} · {(obs.confidence * 100).toFixed(0)}% CONFIDENCE
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggleObservationApproval(obs.id)}
                        className={`px-2 py-0.5 rounded-lg font-mono text-[9px] uppercase tracking-wider transition-colors ${
                          obs.userApproved
                            ? 'bg-[#109E6C]/15 text-[#0D7A53] dark:text-emerald-300 border border-[#109E6C]/30 font-bold'
                            : 'bg-nous-surface text-nous-subtle border border-nous-border'
                        }`}
                      >
                        {obs.userApproved ? 'APPROVED CLAIM' : 'UNCONFIRMED'}
                      </button>
                    </div>

                    <h4 className="font-serif italic text-lg text-nous-text font-medium">
                      {obs.claim}
                    </h4>

                    <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                      {obs.explanation}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-nous-border/60 flex items-center justify-between">
                    <span className="font-mono text-[9px] text-nous-subtle">
                      {obs.evidenceQuotes.length} cited excerpt{obs.evidenceQuotes.length === 1 ? '' : 's'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveEvidenceModal(obs)}
                      className="font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-300 hover:underline flex items-center gap-1 font-bold"
                    >
                      <span>INSPECT EVIDENCE</span>
                      <ChevronRight size={10} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Section 09.4: Semantic Clusters & Metaphor Lineages */}
          <div className="p-6 rounded-3xl border border-nous-border bg-nous-surface space-y-4">
            <div className="border-b border-nous-border pb-3">
              <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-nous-subtle font-bold">
                09.4 · SEMANTIC EMBEDDING & CONCEPTUAL CLUSTERING
              </span>
              <h3 className="font-serif italic text-2xl text-nous-text">
                Recurring Metaphor Lineages
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {linguisticSignature.semanticClusters.map((cluster, idx) => (
                <div
                  key={idx}
                  className="p-5 rounded-2xl border border-nous-border bg-nous-base space-y-3 shadow-2xs"
                >
                  <span className="font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-300 font-bold">
                    CLUSTER 0{idx + 1}
                  </span>
                  <h4 className="font-serif italic text-lg text-nous-text font-medium">
                    {cluster.theme}
                  </h4>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {cluster.sampleExcerpts.map((excerpt, eIdx) => (
                      <span
                        key={eIdx}
                        className="px-2 py-0.5 rounded-lg border border-nous-border bg-nous-surface font-mono text-[10px] text-nous-subtle"
                      >
                        "{excerpt}"
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Section 09.5: Linguistic Refraction Matrix */}
          <div className="p-6 rounded-3xl border border-nous-border bg-nous-surface space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-nous-border pb-3">
              <div>
                <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-[#0D7A53] dark:text-emerald-300 font-bold">
                  09.5 · THE SIGNATURE EXPERIENCE
                </span>
                <h3 className="font-serif italic text-2xl text-nous-text">
                  Linguistic Refraction Matrix
                </h3>
              </div>
              <span className="font-mono text-[10px] text-nous-subtle">
                Original Expression · Stated Intent · Refracted Translation
              </span>
            </div>

            <div className="space-y-6">
              {linguisticSignature.refractions.map((refract) => (
                <div
                  key={refract.id}
                  className="p-6 rounded-2xl border border-nous-border bg-nous-base space-y-5 shadow-2xs"
                >
                  <div className="flex items-center justify-between border-b border-nous-border/60 pb-3">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle font-bold">
                      REFRACTION TARGET: {refract.intendedAudience}
                    </span>
                    <span className="font-mono text-[9px] text-[#0D7A53] dark:text-emerald-300">
                      IDENTIFIED DISCURSIVE PATTERN
                    </span>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* View 1: Original Expression with Annotations */}
                    <div className="space-y-2">
                      <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle font-bold">
                        01. ORIGINAL EXPRESSION (AS PRODUCED)
                      </span>
                      <div className="p-4 rounded-xl border border-nous-border bg-nous-surface font-sans text-xs text-nous-text leading-relaxed italic space-y-2">
                        <p>"{refract.originalText}"</p>
                      </div>

                      <div className="space-y-1.5 pt-1">
                        <span className="font-mono text-[8px] uppercase tracking-wider text-nous-subtle">
                          STRUCTURAL MARKERS:
                        </span>
                        {refract.structuralAnnotations.map((anno, aIdx) => (
                          <div
                            key={aIdx}
                            className="p-2 rounded-lg bg-nous-surface border border-nous-border font-mono text-[9px] text-nous-subtle space-y-0.5"
                          >
                            <span className="text-[#0D7A53] dark:text-emerald-300 font-bold">
                              [{anno.annotationType.toUpperCase()}] "{anno.term}"
                            </span>
                            <p className="font-sans text-[10px] text-nous-subtle">{anno.explanation}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* View 2: Stated Intent */}
                    <div className="space-y-2">
                      <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle font-bold">
                        02. STATED CONCEPTUAL INTENT
                      </span>
                      <div className="p-4 rounded-xl border border-nous-border bg-nous-surface font-sans text-xs text-nous-text leading-relaxed space-y-2">
                        <p>{refract.statedIntent}</p>
                      </div>
                      <p className="font-mono text-[9px] text-nous-subtle leading-relaxed">
                        Evaluates the communication delta between what the author intended to convey and the linguistic framing chosen.
                      </p>
                    </div>

                    {/* View 3: Refracted Translation */}
                    <div className="space-y-2">
                      <span className="font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-300 font-bold">
                        03. REFRACTED TRANSLATION (VOICE PRESERVED)
                      </span>
                      <div className="p-4 rounded-xl border border-[#109E6C]/30 bg-[#109E6C]/5 font-serif italic text-xs text-nous-text leading-relaxed space-y-2 shadow-2xs">
                        <p>"{refract.refractedTranslation}"</p>
                      </div>
                      <p className="font-mono text-[9px] text-nous-subtle leading-relaxed">
                        Does not replace the original. Demonstrates alternative formulation for {refract.intendedAudience} while retaining personal cadence.
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Section 09.6: Approved Directives & Studio Export */}
          <div className="p-6 rounded-3xl border border-nous-border bg-nous-surface space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-nous-border pb-3.5">
              <div>
                <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-nous-subtle font-bold">
                  09.6 · STUDIO VOICE GOVERNANCE
                </span>
                <h3 className="font-serif italic text-2xl text-nous-text">
                  Approved Linguistic Directives
                </h3>
              </div>
              <button
                type="button"
                data-testid="dossier-synthesize-idiolect-direction-btn"
                disabled={isDistillingDirection}
                onClick={() => void handleDistillDirectionFromSavedLines()}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#4B1D3F] hover:bg-[#5E244F] text-[#FAF5F8] font-mono text-[10px] font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 shrink-0"
              >
                {isDistillingDirection ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <Sparkles size={12} />
                )}
                <span>
                  {isDistillingDirection
                    ? 'Synthesizing direction…'
                    : 'Synthesize from saved lines'}
                </span>
              </button>
            </div>

            <div className="space-y-3">
              {linguisticSignature.approvedDirectives.map((directive, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-2xl border border-nous-border bg-nous-base flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs text-[#0D7A53] dark:text-emerald-300 font-bold">
                      0{idx + 1}
                    </span>
                    <p className="font-sans text-xs text-nous-text font-medium">
                      {directive}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleApplyLinguisticDirective(directive)}
                    className="px-3 py-1.5 rounded-xl bg-[#109E6C] text-white hover:bg-[#0D7A53] font-mono text-[9px] font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors shrink-0"
                  >
                    <Sparkles size={11} />
                    <span>APPLY TO STUDIO</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Modal: Evidence Inspection Drawer */}
      {activeEvidenceModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in"
          onClick={() => setActiveEvidenceModal(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Verifiable Citation Evidence"
            onClick={(e) => e.stopPropagation()}
            className="max-w-2xl w-full p-6 sm:p-8 rounded-3xl border border-nous-border bg-nous-base shadow-2xl space-y-6"
          >
            <div className="flex items-center justify-between border-b border-nous-border pb-3">
              <div>
                <span className="font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-300 font-bold">
                  VERIFIABLE CITATION EVIDENCE
                </span>
                <h3 className="font-serif italic text-xl text-nous-text">
                  {activeEvidenceModal.claim}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveEvidenceModal(null)}
                aria-label="Close evidence drawer"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-nous-subtle hover:text-nous-text cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-4 max-h-96 overflow-y-auto pr-1">
              {activeEvidenceModal.evidenceQuotes.map((q, qIdx) => (
                <div
                  key={qIdx}
                  className="p-4 rounded-2xl border border-nous-border bg-nous-surface space-y-2"
                >
                  <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                    EXCERPT {qIdx + 1} · {q.sourceTitle || q.sampleId} ({q.modality || 'writing'})
                  </span>
                  <p className="font-serif italic text-sm text-nous-text leading-relaxed">
                    "{q.excerpt}"
                  </p>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-nous-border flex justify-end">
              <button
                type="button"
                onClick={() => setActiveEvidenceModal(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-nous-surface border border-nous-border font-mono text-xs uppercase tracking-wider text-nous-text hover:border-nous-text cursor-pointer"
              >
                CLOSE
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Guided Calibration (Route B) */}
      {showCalibrationModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in overflow-y-auto"
          onClick={() => setShowCalibrationModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Three-Prompt Linguistic Diagnostic"
            onClick={(e) => e.stopPropagation()}
            className="max-w-3xl w-full my-8 p-6 sm:p-8 rounded-3xl border border-nous-border bg-nous-base shadow-2xl space-y-6"
          >
            <div className="flex items-center justify-between border-b border-nous-border pb-3">
              <div>
                <span className="font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-300 font-bold">
                  GUIDED CALIBRATION (ROUTE B)
                </span>
                <h3 className="font-serif italic text-2xl text-nous-text">
                  Three-Prompt Linguistic Diagnostic
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCalibrationModal(false)}
                aria-label="Close linguistic diagnostic modal"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-nous-subtle hover:text-nous-text cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-5">
              {/* Exercise 1 */}
              <div className="space-y-2">
                <label className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle font-bold block">
                  01. DESCRIBE AN IMAGE OR PHYSICAL SPECIMEN
                </label>
                <p className="font-sans text-xs text-nous-subtle">
                  Observe a sculpted fragment, texture, or photograph. Write 2–3 sentences describing its presence.
                </p>
                <textarea
                  rows={3}
                  value={calibrationDraft.imageDesc}
                  onChange={(e) => setCalibrationDraft({ ...calibrationDraft, imageDesc: e.target.value })}
                  className="w-full p-3 rounded-xl border border-nous-border bg-nous-surface text-nous-text font-serif italic text-xs leading-relaxed focus:outline-hidden focus:border-[#109E6C]"
                />
              </div>

              {/* Exercise 2 */}
              <div className="space-y-2">
                <label className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle font-bold block">
                  02. EXPLAIN AN ABSTRACT CONCEPT
                </label>
                <p className="font-sans text-xs text-nous-subtle">
                  Explain a theoretical or psychological idea (e.g., negative space, quiet authority, or solitude).
                </p>
                <textarea
                  rows={3}
                  value={calibrationDraft.conceptExplain}
                  onChange={(e) => setCalibrationDraft({ ...calibrationDraft, conceptExplain: e.target.value })}
                  className="w-full p-3 rounded-xl border border-nous-border bg-nous-surface text-nous-text font-serif italic text-xs leading-relaxed focus:outline-hidden focus:border-[#109E6C]"
                />
              </div>

              {/* Exercise 3 */}
              <div className="space-y-2">
                <label className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle font-bold block">
                  03. DUAL-AUDIENCE RECAST
                </label>
                <p className="font-sans text-xs text-nous-subtle">
                  Communicate the same aesthetic thought for a curatorial monograph vs. an informal conversation.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <span className="font-mono text-[9px] uppercase text-nous-subtle">CURATORIAL CATALOG:</span>
                    <textarea
                      rows={3}
                      value={calibrationDraft.audienceCatalog}
                      onChange={(e) => setCalibrationDraft({ ...calibrationDraft, audienceCatalog: e.target.value })}
                      className="w-full mt-1 p-3 rounded-xl border border-nous-border bg-nous-surface text-nous-text font-serif italic text-xs leading-relaxed focus:outline-hidden focus:border-[#109E6C]"
                    />
                  </div>
                  <div>
                    <span className="font-mono text-[9px] uppercase text-nous-subtle">INFORMAL STUDIO NOTE:</span>
                    <textarea
                      rows={3}
                      value={calibrationDraft.audienceInformal}
                      onChange={(e) => setCalibrationDraft({ ...calibrationDraft, audienceInformal: e.target.value })}
                      className="w-full mt-1 p-3 rounded-xl border border-nous-border bg-nous-surface text-nous-text font-sans text-xs leading-relaxed focus:outline-hidden focus:border-[#109E6C]"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-nous-border flex items-center justify-between">
              <button
                type="button"
                onClick={() => setShowCalibrationModal(false)}
                className="px-4 py-2 rounded-xl bg-nous-surface border border-nous-border font-mono text-xs uppercase tracking-wider text-nous-subtle hover:text-nous-text"
              >
                CANCEL
              </button>

              <button
                type="button"
                onClick={handleSaveCalibration}
                className="px-5 py-2.5 rounded-xl bg-[#109E6C] text-white hover:bg-[#0D7A53] font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2 shadow-2xs"
              >
                <CheckCircle2 size={13} />
                <span>SAVE & RUN CALIBRATION</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Drawer: Add Language Sample */}
      {showAddSampleDrawer && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in"
          onClick={() => setShowAddSampleDrawer(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Add Language Sample"
            onClick={(e) => e.stopPropagation()}
            className="max-w-xl w-full p-6 sm:p-8 rounded-3xl border border-nous-border bg-nous-base shadow-2xl space-y-5"
          >
            <div className="flex items-center justify-between border-b border-nous-border pb-3">
              <div>
                <span className="font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-300 font-bold">
                  CORPUS INGESTION
                </span>
                <h3 className="font-serif italic text-xl text-nous-text">
                  Add Language Sample
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddSampleDrawer(false)}
                aria-label="Close add language sample dialog"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-nous-subtle hover:text-nous-text cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle block mb-1">
                  SAMPLE TITLE
                </label>
                <input
                  type="text"
                  placeholder="e.g. Journal Reflection on Travertine"
                  value={newSampleTitle}
                  onChange={(e) => setNewSampleTitle(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-nous-border bg-nous-surface text-nous-text text-xs focus:outline-hidden focus:border-[#109E6C]"
                />
              </div>

              <div className="flex items-center gap-4">
                <label className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                  MODALITY:
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setNewSampleModality('writing')}
                    className={`px-3 py-1 rounded-lg font-mono text-[9px] uppercase tracking-wider ${
                      newSampleModality === 'writing'
                        ? 'bg-[#109E6C] text-white'
                        : 'bg-nous-surface text-nous-subtle border border-nous-border'
                    }`}
                  >
                    Writing
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewSampleModality('speech')}
                    className={`px-3 py-1 rounded-lg font-mono text-[9px] uppercase tracking-wider ${
                      newSampleModality === 'speech'
                        ? 'bg-[#109E6C] text-white'
                        : 'bg-nous-surface text-nous-subtle border border-nous-border'
                    }`}
                  >
                    Spoken Transcript
                  </button>
                </div>
              </div>

              {newSampleModality === 'speech' && (
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="verbatimToggle"
                    checked={newSampleIsVerbatim}
                    onChange={(e) => setNewSampleIsVerbatim(e.target.checked)}
                    className="accent-[#109E6C]"
                  />
                  <label htmlFor="verbatimToggle" className="font-mono text-[10px] text-nous-subtle">
                    Verbatim fidelity (preserves exact pauses, repairs, and fillers)
                  </label>
                </div>
              )}

              <div>
                <label className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle block mb-1">
                  TEXT CONTENT
                </label>
                <textarea
                  rows={5}
                  placeholder="Paste or write language sample here..."
                  value={newSampleText}
                  onChange={(e) => setNewSampleText(e.target.value)}
                  className="w-full p-3 rounded-xl border border-nous-border bg-nous-surface text-nous-text font-serif italic text-xs leading-relaxed focus:outline-hidden focus:border-[#109E6C]"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-nous-border flex items-center justify-between">
              <button
                type="button"
                onClick={() => setShowAddSampleDrawer(false)}
                className="px-4 py-2 rounded-xl bg-nous-surface border border-nous-border font-mono text-xs uppercase tracking-wider text-nous-subtle hover:text-nous-text"
              >
                CANCEL
              </button>

              <button
                type="button"
                onClick={handleAddNewSample}
                disabled={!newSampleText.trim()}
                className="px-5 py-2.5 rounded-xl bg-[#109E6C] text-white hover:bg-[#0D7A53] font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 disabled:opacity-50 shadow-2xs"
              >
                <Plus size={13} />
                <span>ADD SAMPLE</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Mimi Mint Creator Earnings & Rights Statement */}
      <div className="mt-10 pt-8 border-t border-nous-border">
        <MimiMintDossierPanel
          onOpenProposeMint={() => {
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('mimi:open-propose-mint'));
            }
          }}
          onUseEditionInStudio={(editionId, componentRevision) => {
            if (typeof window !== 'undefined') {
              window.history.pushState(
                {},
                '',
                `/?chamber=studio&mintEdition=${encodeURIComponent(editionId)}&componentRev=${encodeURIComponent(componentRevision)}`
              );
              window.dispatchEvent(new PopStateEvent('popstate'));
            }
          }}
        />
      </div>

      {/* JSON-LD Import / Export Modal */}
      <DossierJsonLdModal
        isOpen={showJsonLdModal}
        onClose={() => setShowJsonLdModal(false)}
        handleLabel={profile?.handle || uid.slice(0, 10)}
        existingSources={dossier.jsonLdSources || []}
        exportedJsonLdText={exportedJsonLdText}
        onImportSources={handleImportJsonLdSources}
        onRemoveSource={handleRemoveJsonLdSource}
      />

      <DollPassportEditorModal
        isOpen={isPassportEditorOpen}
        uid={uid}
        doll={userPassportDolls[0] || null}
        onClose={() => setIsPassportEditorOpen(false)}
        onSaved={(updatedDoll, nextList) => {
          setPassportDolls(nextList);
          triggerToast(`Saved refined likeness characteristics for "${updatedDoll.name}".`);
          setIsPassportEditorOpen(false);
        }}
      />
    </ChamberInterior>
  );
};

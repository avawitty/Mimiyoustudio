import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ExternalResearchSource,
  ObservationWindowKey,
  PocketItem,
  SeasonalScope,
  SeasonalScoringWeights,
  SeasonalStudioBridgePayload,
  SeasonalSynthesis,
  TreatmentRecipe,
  ZineMetadata,
} from '../types';
import type { CirculatedPublicationSnapshot } from '../services/publication';
import type { FriendDigest } from '../services/friendSystem';
import type { EditorialDispatchRecord } from '../types';
import {
  archiveEditorialDispatchInCloud,
  EDITORIAL_DISPATCHES_CHANGED_EVENT,
  fetchEditorialDispatchesFromCloud,
  getCachedEditorialDispatches,
  publishEditorialDispatchInCloud,
} from '../services/adminGovernance';
import {
  getLocalAnchors,
  getLocalPocket,
  getLocalSavedEdits,
  getLocalScryFindings,
  getLocalTreatmentRecipes,
  getLocalWardrobeItems,
  getLocalZines,
  saveLocalTreatmentRecipe,
  savePocketItemLocally,
} from '../services/localArchive';
import { saveCompleteTreatmentRecipe } from '../services/workspaceRecords';
import { getLocalConcordanceMotifs } from '../utils/continuumMotifLineage';
import {
  buildDeterministicSynthesisFromPackage,
  buildQuantitativeEvidencePackage,
  compareSeasonalEditions,
  DEFAULT_SEASONAL_SCORING_WEIGHTS,
  getStoredAlmanacEditions,
  getStoredExternalResearch,
  isSafeHttpUrl,
  QuantitativeEvidencePackage,
  saveAlmanacEdition,
  saveStoredExternalResearch,
  SeasonalIngestionInput,
  SIE_METHODOLOGY_VERSION,
  SIE_PROMPT_VERSION,
  validateSeasonalSynthesisEvidence,
  withdrawArtifactFromEditions,
} from '../utils/seasonalIntelligenceEngine';
import {
  ingestVerifiedSeasonalResearch,
  SeasonalSynthesisAgentPayload,
  synthesizeSeasonalEditionWithAgent,
} from '../services/geminiService';
import {
  Archive,
  ArrowUpRight,
  BookmarkPlus,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Compass,
  ExternalLink,
  FileSearch,
  GitCompare,
  Layers,
  Loader2,
  RefreshCw,
  Scale,
  Search,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';

export interface SeasonalIntelligencePanelProps {
  uid: string;
  userHandle: string;
  canCurateStage: boolean;
  communityZines: ZineMetadata[];
  circulatedPublications: CirculatedPublicationSnapshot[];
  friendDigests: FriendDigest[];
  onSelectZine?: (zine: ZineMetadata) => void;
  onBridgeToStudio?: (payload: SeasonalStudioBridgePayload, mode: 'studio' | 'zine') => void;
  onBridgeToDarkroom?: (recipe: TreatmentRecipe) => void;
  onBridgeToScry?: (seedQuery: string) => void;
  onOpenCirculationComposer?: () => void;
}

type PanelViewMode = 'current' | 'almanac' | 'curator';

const SCOPE_META: Record<
  SeasonalScope,
  { label: string; shortLabel: string; description: string }
> = {
  stage_public: {
    label: 'The Stage · Public',
    shortLabel: 'The Stage',
    description: 'Public Proscenium exhibitions, circulated objects, and verified cultural research only.',
  },
  clique_collective: {
    label: 'Clique · Shared',
    shortLabel: 'Clique',
    description: 'Shared peer digests, collective exhibitions, and verified external citations.',
  },
  my_current: {
    label: 'My Current · Private',
    shortLabel: 'My Current',
    description:
      'Personal synthesis across your archive, Wardrobe, The Edit, Darkroom, Pocket, and Cultural Atlas. Never mixed into public trends.',
  },
};

const WINDOW_OPTIONS: Array<{ key: ObservationWindowKey; label: string }> = [
  { key: '7d', label: '7D' },
  { key: '30d', label: '30D' },
  { key: '90d', label: '90D' },
  { key: '365d', label: '12M' },
  { key: 'custom', label: 'Custom' },
];

function formatShortDate(isoOrMs: string | number): string {
  const d = typeof isoOrMs === 'number' ? new Date(isoOrMs) : new Date(isoOrMs);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatColdStartLabel(state: SeasonalSynthesis['coldStartState']): string {
  if (state === 'editorial_study') return 'Editorial Study';
  if (state === 'preliminary_intelligence') return 'Preliminary Intelligence';
  return 'Evidence-Backed Synthesis';
}

function formatTemporalStatus(status: string): string {
  return status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export const SeasonalIntelligencePanel: React.FC<SeasonalIntelligencePanelProps> = ({
  uid,
  userHandle,
  canCurateStage,
  communityZines,
  circulatedPublications,
  friendDigests,
  onSelectZine,
  onBridgeToStudio,
  onBridgeToDarkroom,
  onBridgeToScry,
  onOpenCirculationComposer,
}) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const [panelMode, setPanelMode] = useState<PanelViewMode>('current');
  const [scope, setScope] = useState<SeasonalScope>('stage_public');
  const [windowKey, setWindowKey] = useState<ObservationWindowKey>('90d');
  const [customStartDate, setCustomStartDate] = useState<string>(() => {
    const d = new Date(Date.now() - 45 * 86400000);
    return d.toISOString().slice(0, 10);
  });
  const [customEndDate, setCustomEndDate] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );

  // Progressive disclosure accordions (04–07)
  const [openSections, setOpenSections] = useState<{
    countercurrent: boolean;
    semiotic: boolean;
    lineage: boolean;
    ledger: boolean;
  }>({
    countercurrent: false,
    semiotic: false,
    lineage: false,
    ledger: false,
  });
  const [selectedSemioticId, setSelectedSemioticId] = useState<string | null>(null);

  // Curator controls & methodology tuning
  const [weights, setWeights] = useState<SeasonalScoringWeights>(DEFAULT_SEASONAL_SCORING_WEIGHTS);
  const [excludedSourceIds, setExcludedSourceIds] = useState<string[]>([]);
  const [clusterMerges, setClusterMerges] = useState<
    Array<{ targetCanonical: string; sourceCanonicals: string[] }>
  >([]);
  const [clusterSplits, setClusterSplits] = useState<
    Array<{ canonicalLabel: string; splitTerm: string; newLabel: string }>
  >([]);
  const [mergeSourceLabel, setMergeSourceLabel] = useState('');
  const [mergeTargetLabel, setMergeTargetLabel] = useState('');
  const [splitClusterLabel, setSplitClusterLabel] = useState('');
  const [splitTermInput, setSplitTermInput] = useState('');
  const [splitNewLabel, setSplitNewLabel] = useState('');

  // Almanac persistence & active edition state
  const scopeId = scope === 'stage_public' ? 'global_stage' : scope === 'clique_collective' ? `clique_${uid}` : `user_${uid}`;
  const canCurateCurrentScope = scope === 'my_current' || canCurateStage;
  const [cloudDispatches, setCloudDispatches] = useState<EditorialDispatchRecord[]>(() =>
    getCachedEditorialDispatches()
  );
  const [isPublishingDispatch, setIsPublishingDispatch] = useState(false);

  useEffect(() => {
    const syncCached = () => setCloudDispatches(getCachedEditorialDispatches());
    window.addEventListener(EDITORIAL_DISPATCHES_CHANGED_EVENT, syncCached);
    fetchEditorialDispatchesFromCloud(false).then(setCloudDispatches).catch(() => {});
    return () => {
      window.removeEventListener(EDITORIAL_DISPATCHES_CHANGED_EVENT, syncCached);
    };
  }, []);

  const [almanacEditions, setAlmanacEditions] = useState<SeasonalSynthesis[]>(() =>
    getStoredAlmanacEditions(scope, scopeId)
  );
  const [externalSources, setExternalSources] = useState<ExternalResearchSource[]>(() =>
    getStoredExternalResearch(scope, scopeId)
  );
  const [activeEditionId, setActiveEditionId] = useState<string | null>(null);
  const [draftCandidate, setDraftCandidate] = useState<SeasonalSynthesis | null>(null);

  // Almanac comparison selectors
  const [compareOlderId, setCompareOlderId] = useState<string>('');
  const [compareNewerId, setCompareNewerId] = useState<string>('');

  // Async agent & verified research state
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [synthesisError, setSynthesisError] = useState<string | null>(null);
  const [isResearching, setIsResearching] = useState(false);
  const [researchQueryInput, setResearchQueryInput] = useState('');
  const [researchNotice, setResearchNotice] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  // Curator framing editor state
  const [isEditingFraming, setIsEditingFraming] = useState(false);
  const [framingForm, setFramingForm] = useState({
    title: '',
    thesis: '',
    critiqueHeadline: '',
    critiqueSummary: '',
    mandateProposition: '',
  });

  // Reload stored Almanac editions & verified external research when scope changes
  useEffect(() => {
    const storedEditions = getStoredAlmanacEditions(scope, scopeId);
    const storedResearch = getStoredExternalResearch(scope, scopeId);
    setAlmanacEditions(storedEditions);
    setExternalSources(storedResearch);
    setActiveEditionId(null);
    setDraftCandidate(null);
    setSynthesisError(null);
    setExcludedSourceIds([]);
    setClusterMerges([]);
    setClusterSplits([]);
    if (storedEditions.length >= 2) {
      setCompareNewerId(storedEditions[0].id);
      setCompareOlderId(storedEditions[1].id);
    } else if (storedEditions.length === 1) {
      setCompareNewerId(storedEditions[0].id);
      setCompareOlderId(storedEditions[0].id);
    } else {
      setCompareNewerId('');
      setCompareOlderId('');
    }
  }, [scope, scopeId]);

  const showNotice = useCallback((msg: string) => {
    setActionFeedback(msg);
    setTimeout(() => setActionFeedback((prev) => (prev === msg ? null : prev)), 3600);
  }, []);

  // Gather private local artifacts ONLY when viewing personal `my_current` scope
  const personalSources = useMemo(() => {
    if (scope !== 'my_current') return null;
    return {
      personalZines: getLocalZines(uid),
      wardrobeItems: getLocalWardrobeItems(uid),
      edits: getLocalSavedEdits(uid),
      treatments: getLocalTreatmentRecipes(uid),
      pocketItems: getLocalPocket(uid),
      scryFindings: getLocalScryFindings(uid),
      anchors: getLocalAnchors(uid),
      motifs: getLocalConcordanceMotifs(uid),
    };
  }, [scope, uid]);

  const customWindowRange = useMemo(() => {
    if (windowKey !== 'custom') return undefined;
    const startMs = Date.parse(`${customStartDate}T00:00:00Z`);
    const endMs = Date.parse(`${customEndDate}T23:59:59Z`);
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) return undefined;
    return { startMs, endMs };
  }, [windowKey, customStartDate, customEndDate]);

  // Quantitative deterministic evidence package (fast, zero LLM calls on page load)
  const quantitativePackage: QuantitativeEvidencePackage = useMemo(() => {
    const input: SeasonalIngestionInput = {
      scope,
      scopeId,
      viewerUid: uid,
      windowKey,
      customWindow: customWindowRange,
      scoringWeights: weights,
      excludedSourceIds,
      curatorClusterMerges: clusterMerges,
      curatorClusterSplits: clusterSplits,
      communityZines,
      circulatedPublications,
      friendDigests: scope === 'clique_collective' ? friendDigests : [],
      externalSources,
      previousEditions: almanacEditions,
      ...(personalSources || {}),
    };
    return buildQuantitativeEvidencePackage(input);
  }, [
    scope,
    scopeId,
    uid,
    windowKey,
    customWindowRange,
    weights,
    excludedSourceIds,
    clusterMerges,
    clusterSplits,
    communityZines,
    circulatedPublications,
    friendDigests,
    externalSources,
    almanacEditions,
    personalSources,
  ]);

  // Baseline deterministic synthesis (always honest, never fabricates when evidence is sparse)
  const deterministicBaseline = useMemo(() => {
    const nextNum = Math.max(1, ...almanacEditions.map((e) => e.editionNumber || 0));
    return buildDeterministicSynthesisFromPackage(quantitativePackage, {
      editionNumber: almanacEditions.length > 0 ? nextNum : 1,
      status: 'draft',
    });
  }, [quantitativePackage, almanacEditions]);

  const latestApprovedEdition = useMemo(
    () => almanacEditions.find((e) => e.status === 'approved') || null,
    [almanacEditions]
  );

  const displayedEdition: SeasonalSynthesis = useMemo(() => {
    if (activeEditionId) {
      const found = almanacEditions.find((e) => e.id === activeEditionId);
      if (found) return found;
    }
    if (
      latestApprovedEdition &&
      latestApprovedEdition.observationPeriod.key === windowKey &&
      excludedSourceIds.length === 0 &&
      clusterMerges.length === 0 &&
      clusterSplits.length === 0
    ) {
      return latestApprovedEdition;
    }
    if (draftCandidate && draftCandidate.observationPeriod.key === windowKey) {
      return draftCandidate;
    }
    return deterministicBaseline;
  }, [
    activeEditionId,
    almanacEditions,
    latestApprovedEdition,
    windowKey,
    excludedSourceIds.length,
    clusterMerges.length,
    clusterSplits.length,
    draftCandidate,
    deterministicBaseline,
  ]);

  const zineById = useMemo(() => {
    const map = new Map<string, ZineMetadata>();
    communityZines.forEach((z) => map.set(z.id, z));
    if (personalSources?.personalZines) {
      personalSources.personalZines.forEach((z) => map.set(z.id, z));
    }
    return map;
  }, [communityZines, personalSources]);

  const artifactLookup = useMemo(() => {
    const map = new Map<
      string,
      { title: string; type: string; contributorId: string; observedAt: number; sourceUrl?: string }
    >();
    displayedEdition.evidenceManifest.evidenceReferences.forEach((ref) => {
      map.set(ref.artifactId, {
        title: ref.title,
        type: ref.artifactType,
        contributorId: ref.contributorId,
        observedAt: ref.observedAt,
        sourceUrl: ref.sourceUrl,
      });
    });
    return map;
  }, [displayedEdition]);

  // Controlled Editorial Synthesis via Gemini 4 Hydrogen (NEVER runs automatically on page load)
  const handleRunLiveSynthesis = async () => {
    setIsSynthesizing(true);
    setSynthesisError(null);
    try {
      const nextEditionNumber =
        almanacEditions.length > 0
          ? Math.max(...almanacEditions.map((e) => e.editionNumber || 0)) + 1
          : 1;

      const payload: SeasonalSynthesisAgentPayload = {
        scope: quantitativePackage.scope,
        observationWindow: {
          key: quantitativePackage.observationWindow.key,
          label: quantitativePackage.observationWindow.label,
          startMs: quantitativePackage.observationWindow.startMs,
          endMs: quantitativePackage.observationWindow.endMs,
        },
        coldStartState: quantitativePackage.coldStartState,
        coldStartRationale: quantitativePackage.coldStartRationale,
        eligibleArtifactCount: quantitativePackage.manifest.eligibleArtifactCount,
        distinctContributorCount: quantitativePackage.manifest.distinctContributorCount,
        clusters: quantitativePackage.clusters.slice(0, 12).map((c) => ({
          id: c.id,
          canonicalLabel: c.canonicalLabel,
          dimension: c.dimension,
          relatedTerms: c.relatedTerms,
          artifactIds: c.artifactIds,
          contributorCount: c.contributorCount,
          salienceScore: c.salienceScore,
          saturationRisk: c.saturationRisk,
          temporalStatus: c.temporalStatus,
          mimiInfluencedCount: c.mimiInfluencedCount,
        })),
        representativeArtifacts: quantitativePackage.manifest.evidenceReferences.slice(0, 18).map((r) => ({
          artifactId: r.artifactId,
          artifactType: r.artifactType,
          title: r.title,
          provenanceType: r.provenanceType,
          visibilityScope: r.visibilityScope,
          mimiInfluenced: r.mimiInfluenced,
          excerpt: r.excerpt,
        })),
        externalSources: quantitativePackage.verifiedExternalSources.slice(0, 10).map((s) => ({
          id: s.id,
          title: s.title,
          publisher: s.publisher,
          canonicalUrl: s.canonicalUrl,
          publishedAt: s.publishedAt,
          retrievedAt: s.retrievedAt,
          evidenceExcerpt: s.evidenceExcerpt,
          evidenceSummary: s.evidenceSummary,
          verificationStatus: s.verificationStatus,
        })),
        contradictions: quantitativePackage.contradictionPairs.map((p) => ({
          primary: p.primary.canonicalLabel,
          counter: p.counter.canonicalLabel,
          axis: p.axis,
        })),
        previousEditionSummary: quantitativePackage.previousEditionSummary,
      };

      const agentResult = await synthesizeSeasonalEditionWithAgent(payload);
      const baseDraft = buildDeterministicSynthesisFromPackage(quantitativePackage, {
        editionNumber: nextEditionNumber,
        status: 'draft',
        supersedesId: latestApprovedEdition?.id,
      });

      const mergedDraft: SeasonalSynthesis = {
        ...baseDraft,
        id: `sie_${scope}_${Date.now()}`,
        activeCurrent: {
          ...baseDraft.activeCurrent,
          title: agentResult.synthesis.activeCurrent.title || baseDraft.activeCurrent.title,
          thesis: agentResult.synthesis.activeCurrent.thesis || baseDraft.activeCurrent.thesis,
          supportingMotifs:
            agentResult.synthesis.activeCurrent.supportingMotifs.length > 0
              ? agentResult.synthesis.activeCurrent.supportingMotifs
              : baseDraft.activeCurrent.supportingMotifs,
          evidenceReferences:
            agentResult.synthesis.activeCurrent.evidenceReferences.length > 0
              ? agentResult.synthesis.activeCurrent.evidenceReferences
              : baseDraft.activeCurrent.evidenceReferences,
        },
        editorialCritique: {
          ...baseDraft.editorialCritique,
          headline:
            agentResult.synthesis.editorialCritique.headline || baseDraft.editorialCritique.headline,
          summary:
            agentResult.synthesis.editorialCritique.summary || baseDraft.editorialCritique.summary,
          saturationPoint:
            agentResult.synthesis.editorialCritique.saturationPoint ||
            baseDraft.editorialCritique.saturationPoint,
          observedGroundings:
            agentResult.synthesis.editorialCritique.observedGroundings.length > 0
              ? agentResult.synthesis.editorialCritique.observedGroundings
              : baseDraft.editorialCritique.observedGroundings,
          evidenceReferences:
            agentResult.synthesis.editorialCritique.evidenceReferences.length > 0
              ? agentResult.synthesis.editorialCritique.evidenceReferences
              : baseDraft.editorialCritique.evidenceReferences,
        },
        curatorialMandate: {
          proposition:
            agentResult.synthesis.curatorialMandate.proposition ||
            baseDraft.curatorialMandate.proposition,
          rationale:
            agentResult.synthesis.curatorialMandate.rationale ||
            baseDraft.curatorialMandate.rationale,
          applications: {
            studio:
              agentResult.synthesis.curatorialMandate.applications.studio ||
              baseDraft.curatorialMandate.applications.studio,
            darkroom:
              agentResult.synthesis.curatorialMandate.applications.darkroom ||
              baseDraft.curatorialMandate.applications.darkroom,
            zineComposition:
              agentResult.synthesis.curatorialMandate.applications.zineComposition ||
              baseDraft.curatorialMandate.applications.zineComposition,
            circulation:
              agentResult.synthesis.curatorialMandate.applications.circulation ||
              baseDraft.curatorialMandate.applications.circulation,
            culturalAtlas:
              agentResult.synthesis.curatorialMandate.applications.culturalAtlas ||
              baseDraft.curatorialMandate.applications.culturalAtlas,
          },
        },
        countercurrents:
          agentResult.synthesis.countercurrents.length > 0
            ? agentResult.synthesis.countercurrents.map((c, idx) => ({
                id: `cc_live_${idx}`,
                title: c.title,
                thesis: c.thesis,
                contrastAxis: c.contrastAxis,
                temporalStatus:
                  quantitativePackage.contradictionPairs[idx]?.counter.temporalStatus || 'emerging',
                evidenceReferences: c.evidenceReferences,
                confidence:
                  quantitativePackage.contradictionPairs[idx]?.counter.evidenceConfidence ||
                  'moderate',
              }))
            : baseDraft.countercurrents,
        countercurrentDisclosure:
          agentResult.synthesis.countercurrents.length === 0
            ? agentResult.synthesis.countercurrentDisclosure || baseDraft.countercurrentDisclosure
            : undefined,
        semioticRegister: baseDraft.semioticRegister.map((term) => {
          const matchedNote = agentResult.synthesis.semioticNotes.find(
            (n) => n.term.toLowerCase() === term.term.toLowerCase()
          );
          if (!matchedNote) return term;
          return {
            ...term,
            editorialNote: matchedNote.editorialNote || term.editorialNote,
            supportingArtifactIds:
              matchedNote.supportingArtifactIds.length > 0
                ? matchedNote.supportingArtifactIds
                : term.supportingArtifactIds,
          };
        }),
        culturalLineage:
          agentResult.synthesis.culturalLineage.length > 0
            ? agentResult.synthesis.culturalLineage.map((l, idx) => ({
                id: `lin_live_${idx}`,
                referenceTitle: l.referenceTitle,
                movementOrContext: l.movementOrContext,
                relationshipType: l.relationshipType,
                explanation: l.explanation,
                externalSourceId: l.externalSourceId,
                sourceUrl: l.sourceUrl && isSafeHttpUrl(l.sourceUrl) ? l.sourceUrl : undefined,
                publishedAt: l.publishedAt,
                supportingArtifactIds: l.supportingArtifactIds,
              }))
            : baseDraft.culturalLineage,
        modelVersion: agentResult.modelVersion,
        promptVersion: SIE_PROMPT_VERSION,
        methodologyVersion: SIE_METHODOLOGY_VERSION,
        curatorInterventions: [
          {
            id: `int_regen_${Date.now()}`,
            curatorId: uid,
            curatorLabel: `@${userHandle}`,
            timestamp: new Date().toISOString(),
            action: 'regenerate',
            summary: `Generated live synthesis draft using ${agentResult.modelVersion}.`,
          },
        ],
        generationTelemetry: {
          origin: 'live_gemini',
          latencyMs: agentResult.telemetry.latencyMs,
          estimatedTokens: agentResult.telemetry.estimatedTokens,
          validationStrippedIds: agentResult.telemetry.validationStrippedIds,
        },
      };

      const allowedArtifactIds = new Set(
        quantitativePackage.manifest.evidenceReferences.map((r) => r.artifactId)
      );
      const allowedExternalIds = new Set(
        quantitativePackage.verifiedExternalSources.map((s) => s.id)
      );
      const validated = validateSeasonalSynthesisEvidence(
        mergedDraft,
        allowedArtifactIds,
        allowedExternalIds
      );
      const finalDraft: SeasonalSynthesis = {
        ...validated.validated,
        generationTelemetry: {
          ...validated.validated.generationTelemetry!,
          validationStrippedIds:
            (agentResult.telemetry.validationStrippedIds || 0) + validated.strippedCount,
        },
      };

      setDraftCandidate(finalDraft);
      const updatedAlmanac = saveAlmanacEdition(finalDraft);
      setAlmanacEditions(updatedAlmanac);
      setActiveEditionId(finalDraft.id);
      if (updatedAlmanac.length >= 2) {
        setCompareNewerId(updatedAlmanac[0].id);
        setCompareOlderId(updatedAlmanac[1].id);
      }
      showNotice('Fresh editorial synthesis drafted from verified evidence.');
    } catch (err: any) {
      const message = err?.message || 'Synthesis request could not complete.';
      setSynthesisError(`${message} Previous valid edition remains intact.`);
    } finally {
      setIsSynthesizing(false);
    }
  };

  // Ingest Verified External Research via Google Search Grounding
  const handleIngestExternalResearch = async () => {
    setIsResearching(true);
    setResearchNotice(null);
    try {
      const focusTerms =
        quantitativePackage.clusters.length > 0
          ? quantitativePackage.clusters.slice(0, 4).map((c) => c.canonicalLabel)
          : ['contemporary exhibition design', 'material craft architecture', 'print monograph typography'];

      const res = await ingestVerifiedSeasonalResearch({
        query: researchQueryInput.trim() || undefined,
        focusTerms,
        domainContext: SCOPE_META[scope].label,
      });

      if (res.sources.length === 0) {
        setResearchNotice(
          'No verified publication URLs returned for this query. Try naming a specific museum, material, or exhibition movement.'
        );
        return;
      }

      const merged = saveStoredExternalResearch(scope, scopeId, [
        ...res.sources,
        ...externalSources,
      ]);
      setExternalSources(merged);
      setResearchQueryInput('');
      setResearchNotice(
        `Ingested ${res.sources.length} URL-verified external research source(s). Synthesize a fresh draft to weave them into the edition.`
      );
    } catch (err: any) {
      setResearchNotice(err?.message || 'External research ingestion failed.');
    } finally {
      setIsResearching(false);
    }
  };

  // Curator Actions
  const handleApproveEdition = (edition: SeasonalSynthesis) => {
    if (!canCurateCurrentScope) return;
    const approved: SeasonalSynthesis = {
      ...edition,
      status: 'approved',
      approvedAt: new Date().toISOString(),
      approvedBy: `@${userHandle}`,
      supersedesId:
        latestApprovedEdition && latestApprovedEdition.id !== edition.id
          ? latestApprovedEdition.id
          : edition.supersedesId,
      curatorInterventions: [
        ...edition.curatorInterventions,
        {
          id: `int_app_${Date.now()}`,
          curatorId: uid,
          curatorLabel: `@${userHandle}`,
          timestamp: new Date().toISOString(),
          action: 'approve_edition',
          summary: `Approved ${edition.edition} for ${SCOPE_META[scope].shortLabel}.`,
        },
      ],
    };
    const nextList = saveAlmanacEdition(approved);
    setAlmanacEditions(nextList);
    setActiveEditionId(approved.id);
    setDraftCandidate(null);
    showNotice(`Approved ${approved.edition} and archived in The Almanac.`);
  };

  const handlePublishDispatchToStage = async (edition: SeasonalSynthesis) => {
    if (!canCurateStage || scope !== 'stage_public') return;
    setIsPublishingDispatch(true);
    try {
      const saved = await publishEditorialDispatchInCloud({
        dispatchId: `dispatch_${edition.id}`,
        kind: 'seasonal_reading',
        title: edition.activeCurrent.title,
        summary: edition.editorialCritique.summary || edition.activeCurrent.thesis,
        mandate: edition.curatorialMandate.proposition,
        editionLabel: edition.edition,
        authorHandle: userHandle,
      });
      setCloudDispatches((prev) => [
        saved,
        ...prev.filter((d) => d.dispatchId !== saved.dispatchId),
      ]);
      showNotice(`Published “${saved.title}” live to Proscenium Stage.`);
    } catch (err: any) {
      setSynthesisError(err?.message || 'Unable to publish dispatch to Stage.');
    } finally {
      setIsPublishingDispatch(false);
    }
  };

  const handleArchiveDispatch = async (dispatchId: string, title: string) => {
    if (!canCurateStage) return;
    try {
      await archiveEditorialDispatchInCloud(dispatchId);
      setCloudDispatches((prev) => prev.filter((d) => d.dispatchId !== dispatchId));
      showNotice(`Archived “${title}” from Proscenium Stage.`);
    } catch (err: any) {
      setSynthesisError(err?.message || 'Unable to archive dispatch.');
    }
  };

  const handleRejectEdition = (edition: SeasonalSynthesis) => {
    if (!canCurateCurrentScope) return;
    const rejected: SeasonalSynthesis = {
      ...edition,
      status: 'rejected',
      curatorInterventions: [
        ...edition.curatorInterventions,
        {
          id: `int_rej_${Date.now()}`,
          curatorId: uid,
          curatorLabel: `@${userHandle}`,
          timestamp: new Date().toISOString(),
          action: 'reject_edition',
          summary: `Rejected draft ${edition.edition}.`,
        },
      ],
    };
    const nextList = saveAlmanacEdition(rejected);
    setAlmanacEditions(nextList);
    if (latestApprovedEdition && latestApprovedEdition.id !== edition.id) {
      setActiveEditionId(latestApprovedEdition.id);
    }
    setDraftCandidate(null);
    showNotice(`Rejected ${edition.edition}.`);
  };

  const openFramingEditor = () => {
    setFramingForm({
      title: displayedEdition.activeCurrent.title,
      thesis: displayedEdition.activeCurrent.thesis,
      critiqueHeadline: displayedEdition.editorialCritique.headline,
      critiqueSummary: displayedEdition.editorialCritique.summary,
      mandateProposition: displayedEdition.curatorialMandate.proposition,
    });
    setIsEditingFraming(true);
  };

  const handleSaveFramingEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canCurateCurrentScope) return;
    const updated: SeasonalSynthesis = {
      ...displayedEdition,
      activeCurrent: {
        ...displayedEdition.activeCurrent,
        title: framingForm.title.trim() || displayedEdition.activeCurrent.title,
        thesis: framingForm.thesis.trim() || displayedEdition.activeCurrent.thesis,
      },
      editorialCritique: {
        ...displayedEdition.editorialCritique,
        headline:
          framingForm.critiqueHeadline.trim() || displayedEdition.editorialCritique.headline,
        summary: framingForm.critiqueSummary.trim() || displayedEdition.editorialCritique.summary,
      },
      curatorialMandate: {
        ...displayedEdition.curatorialMandate,
        proposition:
          framingForm.mandateProposition.trim() || displayedEdition.curatorialMandate.proposition,
      },
      curatorInterventions: [
        ...displayedEdition.curatorInterventions,
        {
          id: `int_edit_${Date.now()}`,
          curatorId: uid,
          curatorLabel: `@${userHandle}`,
          timestamp: new Date().toISOString(),
          action: 'edit_framing',
          summary: `Edited editorial framing of ${displayedEdition.edition}.`,
        },
      ],
    };
    const nextList = saveAlmanacEdition(updated);
    setAlmanacEditions(nextList);
    setActiveEditionId(updated.id);
    setDraftCandidate(updated.status === 'draft' ? updated : draftCandidate);
    setIsEditingFraming(false);
    showNotice('Editorial framing updated and logged in Curator Audit Trail.');
  };

  const handleWithdrawSource = (artifactId: string) => {
    if (!canCurateCurrentScope) return;
    setExcludedSourceIds((prev) => (prev.includes(artifactId) ? prev : [...prev, artifactId]));
    const updatedEditions = withdrawArtifactFromEditions(almanacEditions, artifactId, `@${userHandle}`);
    updatedEditions.forEach((ed) => saveAlmanacEdition(ed));
    setAlmanacEditions(updatedEditions);
    if (externalSources.some((s) => s.id === artifactId)) {
      const nextExt = externalSources.filter((s) => s.id !== artifactId);
      setExternalSources(saveStoredExternalResearch(scope, scopeId, nextExt));
    }
    showNotice(`Withdrew source ${artifactId} and marked affected editions for review.`);
  };

  const handleAddClusterMerge = () => {
    if (!mergeSourceLabel || !mergeTargetLabel || mergeSourceLabel === mergeTargetLabel) return;
    setClusterMerges((prev) => [
      ...prev,
      { targetCanonical: mergeTargetLabel, sourceCanonicals: [mergeSourceLabel] },
    ]);
    setMergeSourceLabel('');
    setMergeTargetLabel('');
    showNotice(`Merged “${mergeSourceLabel}” into “${mergeTargetLabel}” in live scoring.`);
  };

  const handleAddClusterSplit = () => {
    if (!splitClusterLabel || !splitTermInput.trim() || !splitNewLabel.trim()) return;
    setClusterSplits((prev) => [
      ...prev,
      {
        canonicalLabel: splitClusterLabel,
        splitTerm: splitTermInput.trim(),
        newLabel: splitNewLabel.trim(),
      },
    ]);
    setSplitTermInput('');
    setSplitNewLabel('');
    showNotice(`Split “${splitTermInput.trim()}” into “${splitNewLabel.trim()}”.`);
  };

  // Creative Interoperability Bridges
  const buildBridgePayload = (applicationNote: string): SeasonalStudioBridgePayload => ({
    editionId: displayedEdition.id,
    editionLabel: displayedEdition.edition,
    activeCurrentTitle: displayedEdition.activeCurrent.title,
    mandateProposition: displayedEdition.curatorialMandate.proposition,
    applicationNote,
    semioticTerms: displayedEdition.semioticRegister.slice(0, 6).map((s) => s.term),
    supportingArtifactIds: displayedEdition.activeCurrent.evidenceReferences.slice(0, 8),
    sourceScope: displayedEdition.scope,
  });

  const handleApplyToStudio = (mode: 'studio' | 'zine') => {
    const applicationNote =
      mode === 'zine'
        ? displayedEdition.curatorialMandate.applications.zineComposition
        : displayedEdition.curatorialMandate.applications.studio;
    const payload = buildBridgePayload(applicationNote);
    if (onBridgeToStudio) {
      onBridgeToStudio(payload, mode);
    } else {
      const promptText = `[Seasonal Intelligence · ${payload.editionLabel}]\nCurrent: ${payload.activeCurrentTitle}\nMandate: ${payload.mandateProposition}\nDirection: ${payload.applicationNote}\nSemiotic Register: ${payload.semioticTerms.join(', ')}`;
      try {
        localStorage.setItem('mimi_pending_studio_prompt', promptText);
      } catch {}
      window.dispatchEvent(new CustomEvent('mimi:bridge-to-studio', { detail: { promptText } }));
    }
    showNotice(
      mode === 'zine'
        ? 'Mandate transferred to Studio Zine Composer.'
        : 'Seasonal current applied to Studio prompt.'
    );
  };

  const handleCreateDarkroomTreatment = () => {
    const now = Date.now();
    const directive = displayedEdition.curatorialMandate.applications.darkroom;
    const recipe: TreatmentRecipe = {
      id: `treat_sie_${now}`,
      name: `${displayedEdition.activeCurrent.title.slice(0, 38)} · Study`,
      title: `${displayedEdition.activeCurrent.title} — Seasonal Treatment`,
      description: directive,
      parameters: {
        grain: 24,
        contrast: 12,
        warmth: 6,
        sourceEdition: displayedEdition.edition,
        semioticTerms: displayedEdition.semioticRegister.slice(0, 4).map((s) => s.term),
      },
      generativePrompt: `${directive} Anchored in ${displayedEdition.activeCurrent.title}. Avoid over-processed gloss.`,
      editorialCommentary: `Derived from Seasonal Intelligence ${displayedEdition.edition}: ${displayedEdition.curatorialMandate.proposition}`,
      status: 'draft',
      visibility: 'private',
      createdAt: now,
      updatedAt: now,
      ownerId: uid,
      source: 'seasonal_intelligence',
    };
    saveLocalTreatmentRecipe(uid, recipe);
    void saveCompleteTreatmentRecipe(uid, recipe).catch(() => {});
    if (onBridgeToDarkroom) {
      onBridgeToDarkroom(recipe);
    }
    showNotice('Saved Darkroom Treatment recipe to your profile from Curatorial Mandate.');
  };

  const handleSaveToPocket = () => {
    const now = Date.now();
    const item: PocketItem = {
      id: `pkt_sie_${now}`,
      userId: uid,
      source: 'seasonal_intelligence',
      type: 'echo',
      savedAt: now,
      content: {
        zineTitle: `${displayedEdition.edition} · ${displayedEdition.activeCurrent.title}`,
        prompt: `${displayedEdition.curatorialMandate.proposition}\n\n${displayedEdition.activeCurrent.thesis}`,
        plateHeadline: displayedEdition.editorialCritique.headline,
      },
    };
    savePocketItemLocally(item, uid);
    showNotice('Saved seasonal thesis & mandate to Pocket.');
  };

  const handleResearchInAtlas = (customSeed?: string) => {
    const seed =
      customSeed ||
      `${displayedEdition.activeCurrent.title}: ${displayedEdition.semioticRegister
        .slice(0, 3)
        .map((s) => s.term)
        .join(', ')}`;
    if (onBridgeToScry) {
      onBridgeToScry(seed);
    } else {
      showNotice(`Prepared Cultural Atlas inquiry: “${seed}”`);
    }
  };

  const editionComparison = useMemo(() => {
    if (!compareOlderId || !compareNewerId || compareOlderId === compareNewerId) return null;
    const older = almanacEditions.find((e) => e.id === compareOlderId);
    const newer = almanacEditions.find((e) => e.id === compareNewerId);
    if (!older || !newer) return null;
    return compareSeasonalEditions(older, newer);
  }, [almanacEditions, compareOlderId, compareNewerId]);

  const verifiedLineageItems = displayedEdition.culturalLineage.filter(
    (l) => l.relationshipType === 'verified_historical'
  );
  const speculativeLineageItems = displayedEdition.culturalLineage.filter(
    (l) => l.relationshipType === 'speculative_comparison'
  );

  const selectedSemioticTerm =
    displayedEdition.semioticRegister.find((s) => s.id === selectedSemioticId) || null;

  const weightEntries: Array<{ key: keyof SeasonalScoringWeights; label: string }> = [
    { key: 'motifRecurrence', label: 'Motif Recurrence' },
    { key: 'recentNormalizedGrowth', label: 'Recent Normalized Growth' },
    { key: 'contributorDiversity', label: 'Contributor Diversity' },
    { key: 'documentedCulturalRelevance', label: 'Documented Cultural Relevance' },
    { key: 'editorialNovelty', label: 'Editorial Novelty' },
  ];

  const totalWeightPercent = Math.round(
    (weights.motifRecurrence +
      weights.recentNormalizedGrowth +
      weights.contributorDiversity +
      weights.documentedCulturalRelevance +
      weights.editorialNovelty) *
      100
  );

  return (
    <section
      aria-label="AI Seasonal Trend Synthesis"
      className="rounded-3xl border border-nous-border/80 bg-nous-surface paper-card overflow-hidden transition-all shadow-xs text-nous-text"
    >
      {/* =====================================================================
          HEADER BAR — Serene, rounded, matching Proscenium Stage editorial card
          ===================================================================== */}
      <button
        type="button"
        onClick={() => setIsExpanded((v) => !v)}
        aria-expanded={isExpanded}
        className="w-full px-5 py-4 sm:px-6 sm:py-5 flex items-center justify-between gap-4 text-left hover:bg-nous-base/40 transition-colors cursor-pointer"
      >
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <Sparkles
            size={14}
            className="text-[#6E1E24] dark:text-[#C48B92] shrink-0 mt-0.5 sm:mt-0"
          />
          <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-nous-text leading-relaxed">
            AI SEASONAL TREND SYNTHESIS · {displayedEdition.activeCurrent.title.toUpperCase()}
          </span>
        </div>
        <div className="flex items-center gap-1.5 font-mono text-[10px] text-nous-subtle uppercase tracking-[0.16em] shrink-0 whitespace-nowrap">
          <span>{isExpanded ? 'COLLAPSE INTEL' : 'EXPAND INTEL'}</span>
          {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </div>
      </button>

      {/* =====================================================================
          EXPANDED EDITORIAL CARD — Clean 01–03 Summaries + Progressive Depth
          ===================================================================== */}
      {isExpanded && (
        <div className="border-t border-nous-border/60 animate-in fade-in duration-200">
          {/* Live Notices / Error Banner */}
          {actionFeedback && (
            <div
              role="status"
              className="px-6 py-2.5 bg-nous-base/60 border-b border-nous-border/60 flex items-center justify-between text-xs text-nous-text"
            >
              <span className="inline-flex items-center gap-2">
                <Check size={13} className="text-[#6E1E24] dark:text-[#C48B92]" />
                <span>{actionFeedback}</span>
              </span>
              <button
                type="button"
                onClick={() => setActionFeedback(null)}
                className="text-nous-subtle hover:text-nous-text cursor-pointer"
                aria-label="Dismiss notification"
              >
                <X size={13} />
              </button>
            </div>
          )}

          {synthesisError && (
            <div
              role="alert"
              className="px-6 py-3 bg-[#6E1E24]/8 dark:bg-[#6E1E24]/25 border-b border-[#6E1E24]/25 flex items-center justify-between gap-3 text-xs text-nous-text"
            >
              <span>{synthesisError}</span>
              <button
                type="button"
                onClick={() => setSynthesisError(null)}
                className="text-nous-subtle hover:text-nous-text cursor-pointer"
                aria-label="Dismiss error"
              >
                <X size={13} />
              </button>
            </div>
          )}

          {cloudDispatches.length > 0 && (
            <div className="px-6 py-3 bg-nous-base/40 border-b border-nous-border/60 space-y-2">
              <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.18em] text-[#6E1E24] dark:text-[#C48B92]">
                <span>Live Proscenium Dispatches</span>
                <span className="tabular-nums">{cloudDispatches.length} PUBLISHED</span>
              </div>
              <div className="grid gap-2 md:grid-cols-2">
                {cloudDispatches.slice(0, 4).map((d) => (
                  <div
                    key={d.dispatchId}
                    className="rounded-xl border border-nous-border bg-nous-surface px-3.5 py-2.5 flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                        {d.kind === 'curated_suite' ? 'Curated Suite' : 'Seasonal Reading'} · {d.editionLabel}
                      </p>
                      <p className="font-serif italic text-sm text-nous-text truncate">{d.title}</p>
                      <p className="text-[11px] text-nous-subtle line-clamp-2">{d.summary}</p>
                    </div>
                    {canCurateStage && (
                      <button
                        type="button"
                        onClick={() => void handleArchiveDispatch(d.dispatchId, d.title)}
                        className="shrink-0 font-mono text-[9px] uppercase tracking-wider text-nous-subtle hover:text-rose-600 dark:hover:text-rose-300 underline cursor-pointer"
                      >
                        Archive
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* =================================================================
              VIEW A: CURRENT FOLIO (Clean 01–03 Editorial Summary First)
              ================================================================= */}
          {panelMode === 'current' && (
            <div>
              {/* CORE THREE-PART EDITORIAL SYNTHESIS (Airy, generous spacing) */}
              <div className="p-6 sm:p-7 grid md:grid-cols-3 gap-7 md:gap-8">
                {/* 01 · ACTIVE SEASONAL CURRENT */}
                <article className="space-y-2.5">
                  <span className="block font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#6E1E24] dark:text-[#C48B92]">
                    01 · ACTIVE SEASONAL CURRENT
                  </span>
                  <h3 className="font-serif italic text-xl sm:text-2xl text-nous-text leading-snug">
                    {displayedEdition.activeCurrent.title}
                  </h3>
                  <p className="font-sans text-[13px] text-nous-subtle leading-relaxed">
                    {displayedEdition.activeCurrent.thesis}
                  </p>
                  {displayedEdition.activeCurrent.supportingMotifs.length > 0 && (
                    <p className="pt-1 font-mono text-[10px] text-nous-subtle/90 leading-relaxed">
                      <span className="uppercase tracking-[0.14em] text-nous-text/80 mr-1.5">
                        Motifs:
                      </span>
                      {displayedEdition.activeCurrent.supportingMotifs.slice(0, 4).join(' · ')}
                    </p>
                  )}
                  {displayedEdition.activeCurrent.isMimiInfluenced && (
                    <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#6E1E24] dark:text-[#C48B92]">
                      Includes Mimi-influenced lineage
                    </p>
                  )}
                </article>

                {/* 02 · EDITORIAL CRITIQUE & RISK */}
                <article className="space-y-2.5">
                  <span className="block font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#6E1E24] dark:text-[#C48B92]">
                    02 · EDITORIAL CRITIQUE & RISK
                  </span>
                  <h3 className="font-serif italic text-lg sm:text-xl text-nous-text leading-snug">
                    {displayedEdition.editorialCritique.headline}
                  </h3>
                  <p className="font-sans text-[13px] text-nous-subtle leading-relaxed">
                    {displayedEdition.editorialCritique.summary}
                  </p>
                  {displayedEdition.editorialCritique.observedGroundings.length > 0 && (
                    <p className="pt-1 font-mono text-[10px] text-nous-subtle/90 leading-relaxed">
                      {displayedEdition.editorialCritique.observedGroundings[0]} · Saturation{' '}
                      {displayedEdition.editorialCritique.saturationRiskScore}/100
                    </p>
                  )}
                </article>

                {/* 03 · CURATORIAL MANDATE */}
                <article className="space-y-2.5 flex flex-col justify-between">
                  <div className="space-y-2.5">
                    <span className="block font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#6E1E24] dark:text-[#C48B92]">
                      03 · CURATORIAL MANDATE
                    </span>
                    <p className="font-serif italic text-lg sm:text-xl text-nous-text leading-snug">
                      {displayedEdition.curatorialMandate.proposition}
                    </p>
                    <p className="font-sans text-[13px] text-nous-subtle leading-relaxed">
                      {displayedEdition.curatorialMandate.rationale}
                    </p>
                  </div>

                  {/* Compact Rounded Creative Handoffs */}
                  <div className="pt-3 flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleApplyToStudio('studio')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-nous-text text-nous-base hover:opacity-90 font-mono text-[9.5px] uppercase tracking-[0.14em] whitespace-nowrap transition-opacity cursor-pointer"
                    >
                      <span>Apply to Studio</span>
                      <ArrowUpRight size={11} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyToStudio('zine')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-nous-border bg-nous-base hover:border-nous-text text-nous-text font-mono text-[9.5px] uppercase tracking-[0.14em] whitespace-nowrap transition-colors cursor-pointer"
                    >
                      <Layers size={10} />
                      <span>Zine</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleCreateDarkroomTreatment}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-nous-border bg-nous-base hover:border-nous-text text-nous-text font-mono text-[9.5px] uppercase tracking-[0.14em] whitespace-nowrap transition-colors cursor-pointer"
                    >
                      <Wand2 size={10} />
                      <span>Darkroom</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveToPocket}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-nous-border bg-nous-base hover:border-nous-text text-nous-text font-mono text-[9.5px] uppercase tracking-[0.14em] whitespace-nowrap transition-colors cursor-pointer"
                    >
                      <BookmarkPlus size={10} />
                      <span>Pocket</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResearchInAtlas()}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-nous-border bg-nous-base hover:border-nous-text text-nous-text font-mono text-[9.5px] uppercase tracking-[0.14em] whitespace-nowrap transition-colors cursor-pointer"
                    >
                      <Search size={10} />
                      <span>Atlas</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (onOpenCirculationComposer) {
                          onOpenCirculationComposer();
                        } else {
                          showNotice('Open My Circulation tab to publish a circulation object.');
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-nous-border bg-nous-base hover:border-nous-text text-nous-text font-mono text-[9.5px] uppercase tracking-[0.14em] whitespace-nowrap transition-colors cursor-pointer"
                    >
                      <span>Circulate</span>
                    </button>
                  </div>
                </article>
              </div>

              {/* QUIET EDITION & SCOPE CONTEXT STRIP (Rounded, Secondary) */}
              <div className="px-6 py-3.5 border-t border-nous-border/60 bg-nous-base/40 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle tabular-nums">
                  <span className="text-nous-text">{displayedEdition.edition}</span>
                  <span>·</span>
                  <span>{displayedEdition.observationPeriod.label}</span>
                  <span>·</span>
                  <span>{formatColdStartLabel(displayedEdition.coldStartState)}</span>
                  <span>·</span>
                  <span>
                    {displayedEdition.evidenceManifest.eligibleArtifactCount} artifacts /{' '}
                    {displayedEdition.evidenceManifest.distinctContributorCount} contributor(s)
                  </span>
                  <span>·</span>
                  <span>{displayedEdition.activeCurrent.confidence} confidence</span>
                  <span>·</span>
                  <span>{formatShortDate(displayedEdition.generatedAt)}</span>
                </div>

                {canCurateCurrentScope && (
                  <button
                    type="button"
                    disabled={isSynthesizing}
                    onClick={handleRunLiveSynthesis}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-nous-border bg-nous-surface hover:border-nous-text font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-text whitespace-nowrap transition-colors cursor-pointer disabled:opacity-50 self-start lg:self-auto"
                  >
                    {isSynthesizing ? (
                      <Loader2 size={11} className="animate-spin" />
                    ) : (
                      <RefreshCw size={11} />
                    )}
                    <span>{isSynthesizing ? 'Synthesizing…' : 'Refresh with Gemini'}</span>
                  </button>
                )}
              </div>

              {/* PROGRESSIVE DISCLOSURE SECTIONS (04–07) */}
              <div className="border-t border-nous-border/60 divide-y divide-nous-border/50">
                {/* 04 · EMERGING COUNTERCURRENT */}
                <div>
                  <button
                    type="button"
                    onClick={() =>
                      setOpenSections((prev) => ({
                        ...prev,
                        countercurrent: !prev.countercurrent,
                      }))
                    }
                    aria-expanded={openSections.countercurrent}
                    className="w-full px-6 py-3.5 flex items-center justify-between text-left hover:bg-nous-base/40 transition-colors cursor-pointer"
                  >
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                      <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#6E1E24] dark:text-[#C48B92]">
                        04 · EMERGING COUNTERCURRENT
                      </span>
                      <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle tabular-nums">
                        {displayedEdition.countercurrents.length > 0
                          ? `${displayedEdition.countercurrents.length} documented opposition(s)`
                          : 'None documented in window'}
                      </span>
                    </div>
                    {openSections.countercurrent ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </button>

                  {openSections.countercurrent && (
                    <div className="px-6 pb-5 pt-1 space-y-3">
                      {displayedEdition.countercurrents.length === 0 ? (
                        <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                          {displayedEdition.countercurrentDisclosure ||
                            'No sufficiently documented opposing current was observed in this window; Mimi does not fabricate countercurrents without supporting evidence.'}
                        </p>
                      ) : (
                        <div className="grid md:grid-cols-2 gap-3.5">
                          {displayedEdition.countercurrents.map((cc) => (
                            <div
                              key={cc.id}
                              className="p-4 rounded-2xl border border-nous-border/70 bg-nous-base/50 space-y-1.5"
                            >
                              <div className="flex items-center justify-between gap-2 font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle">
                                <span>{cc.contrastAxis}</span>
                                <span>
                                  {formatTemporalStatus(cc.temporalStatus)} · {cc.confidence}
                                </span>
                              </div>
                              <h4 className="font-serif italic text-lg text-nous-text">{cc.title}</h4>
                              <p className="font-sans text-xs leading-relaxed text-nous-subtle">
                                {cc.thesis}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* 05 · SEMIOTIC REGISTER */}
                <div>
                  <button
                    type="button"
                    onClick={() =>
                      setOpenSections((prev) => ({ ...prev, semiotic: !prev.semiotic }))
                    }
                    aria-expanded={openSections.semiotic}
                    className="w-full px-6 py-3.5 flex items-center justify-between text-left hover:bg-nous-base/40 transition-colors cursor-pointer"
                  >
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                      <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#6E1E24] dark:text-[#C48B92]">
                        05 · SEMIOTIC REGISTER
                      </span>
                      <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle tabular-nums">
                        {displayedEdition.semioticRegister.length} canonical term(s)
                      </span>
                    </div>
                    {openSections.semiotic ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </button>

                  {openSections.semiotic && (
                    <div className="px-6 pb-5 pt-1 space-y-4">
                      {displayedEdition.semioticRegister.length === 0 ? (
                        <p className="font-sans text-xs text-nous-subtle">
                          No recurring semiotic terms have reached threshold in this observation period.
                        </p>
                      ) : (
                        <>
                          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                            {displayedEdition.semioticRegister.map((term) => {
                              const selected = selectedSemioticId === term.id;
                              return (
                                <button
                                  key={term.id}
                                  type="button"
                                  onClick={() =>
                                    setSelectedSemioticId(selected ? null : term.id)
                                  }
                                  className={`p-3.5 rounded-2xl text-left border transition-colors cursor-pointer ${
                                    selected
                                      ? 'border-[#6E1E24] dark:border-[#C48B92] bg-nous-base'
                                      : 'border-nous-border/70 bg-nous-surface hover:border-nous-text/50'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2 font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle">
                                    <span>{term.dimension}</span>
                                    <span className="tabular-nums">
                                      {term.supportingArtifactIds.length} ref(s)
                                    </span>
                                  </div>
                                  <div className="mt-1 flex items-center justify-between gap-2">
                                    <span className="font-serif italic text-base text-nous-text">
                                      {term.term}
                                    </span>
                                    <ChevronRight
                                      size={13}
                                      className={`text-nous-subtle transition-transform ${
                                        selected ? 'rotate-90 text-[#6E1E24] dark:text-[#C48B92]' : ''
                                      }`}
                                    />
                                  </div>
                                </button>
                              );
                            })}
                          </div>

                          {selectedSemioticTerm && (
                            <div className="p-4 rounded-2xl border border-nous-border/80 bg-nous-base/60 space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#6E1E24] dark:text-[#C48B92]">
                                    {selectedSemioticTerm.dimension} ·{' '}
                                    {selectedSemioticTerm.origin.replace(/_/g, ' ')}
                                  </span>
                                  <h4 className="font-serif italic text-xl text-nous-text">
                                    {selectedSemioticTerm.term}
                                  </h4>
                                </div>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleResearchInAtlas(selectedSemioticTerm.term)}
                                    className="px-3 py-1.5 rounded-xl border border-nous-border bg-nous-surface hover:border-nous-text font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-text whitespace-nowrap cursor-pointer"
                                  >
                                    Query Atlas
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const payload = buildBridgePayload(
                                        `Investigate semiotic motif “${selectedSemioticTerm.term}” (${selectedSemioticTerm.originalTerms.join(', ')}).`
                                      );
                                      if (onBridgeToStudio) {
                                        onBridgeToStudio(payload, 'studio');
                                      } else {
                                        handleApplyToStudio('studio');
                                      }
                                    }}
                                    className="px-3 py-1.5 rounded-xl bg-nous-text text-nous-base font-mono text-[9.5px] uppercase tracking-[0.14em] whitespace-nowrap cursor-pointer"
                                  >
                                    Send to Studio
                                  </button>
                                </div>
                              </div>

                              <p className="font-sans text-xs leading-relaxed text-nous-text/90">
                                {selectedSemioticTerm.editorialNote}
                              </p>

                              {selectedSemioticTerm.originalTerms.length > 0 && (
                                <p className="font-mono text-[10px] text-nous-subtle">
                                  <span className="uppercase tracking-[0.14em] text-nous-text mr-2">
                                    Original Vocabulary:
                                  </span>
                                  {selectedSemioticTerm.originalTerms.join(' · ')}
                                </p>
                              )}

                              {selectedSemioticTerm.supportingArtifactIds.length > 0 && (
                                <div className="pt-2 border-t border-nous-border/60 space-y-1.5">
                                  <span className="block font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle">
                                    Supporting Artifacts
                                  </span>
                                  <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                                    {selectedSemioticTerm.supportingArtifactIds.map((artId) => {
                                      const meta = artifactLookup.get(artId);
                                      const zine = zineById.get(artId);
                                      return zine && onSelectZine ? (
                                        <button
                                          key={artId}
                                          type="button"
                                          onClick={() => onSelectZine(zine)}
                                          className="font-sans text-xs text-nous-text underline underline-offset-4 hover:text-[#6E1E24] dark:hover:text-[#C48B92] cursor-pointer"
                                        >
                                          {meta?.title || zine.title}
                                        </button>
                                      ) : meta?.sourceUrl && isSafeHttpUrl(meta.sourceUrl) ? (
                                        <a
                                          key={artId}
                                          href={meta.sourceUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-1 font-sans text-xs text-nous-text underline underline-offset-4 hover:text-[#6E1E24] dark:hover:text-[#C48B92]"
                                        >
                                          <span>{meta.title}</span>
                                          <ExternalLink size={10} />
                                        </a>
                                      ) : (
                                        <span key={artId} className="font-sans text-xs text-nous-subtle">
                                          {meta?.title || artId}
                                        </span>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* 06 · CULTURAL LINEAGE & VERIFIED RESEARCH */}
                <div>
                  <button
                    type="button"
                    onClick={() =>
                      setOpenSections((prev) => ({ ...prev, lineage: !prev.lineage }))
                    }
                    aria-expanded={openSections.lineage}
                    className="w-full px-6 py-3.5 flex items-center justify-between text-left hover:bg-nous-base/40 transition-colors cursor-pointer"
                  >
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                      <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#6E1E24] dark:text-[#C48B92]">
                        06 · CULTURAL LINEAGE
                      </span>
                      <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle tabular-nums">
                        {verifiedLineageItems.length} verified · {speculativeLineageItems.length}{' '}
                        speculative
                      </span>
                    </div>
                    {openSections.lineage ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </button>

                  {openSections.lineage && (
                    <div className="px-6 pb-5 pt-1 space-y-4">
                      <div className="p-4 rounded-2xl border border-nous-border/70 bg-nous-base/50 space-y-2.5">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                          <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-text">
                            Grounded External Cultural Research
                          </span>
                          <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-nous-subtle">
                            URL-verified museum, exhibition & design press citations
                          </span>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={researchQueryInput}
                            onChange={(e) => setResearchQueryInput(e.target.value)}
                            placeholder="Optional research inquiry (e.g. brutalist travertine exhibitions, postwar print monographs)…"
                            className="flex-1 px-3.5 py-2 rounded-xl border border-nous-border bg-nous-surface text-xs text-nous-text placeholder:text-nous-subtle/70 focus:outline-none focus:border-nous-text"
                          />
                          <button
                            type="button"
                            disabled={isResearching}
                            onClick={handleIngestExternalResearch}
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-nous-text text-nous-base font-mono text-[9.5px] uppercase tracking-[0.16em] whitespace-nowrap cursor-pointer disabled:opacity-50"
                          >
                            {isResearching ? (
                              <Loader2 size={12} className="animate-spin" />
                            ) : (
                              <FileSearch size={12} />
                            )}
                            <span>{isResearching ? 'Verifying…' : 'Ingest Research'}</span>
                          </button>
                        </div>
                        {researchNotice && (
                          <p className="font-sans text-xs text-nous-subtle">{researchNotice}</p>
                        )}
                      </div>

                      <div className="grid lg:grid-cols-2 gap-4">
                        <div className="space-y-2.5">
                          <span className="block font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-text">
                            Verified Historical & Cultural Research ({verifiedLineageItems.length})
                          </span>
                          {verifiedLineageItems.length === 0 ? (
                            <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                              No verified external publications attached yet. Use the research bar
                              above to anchor this edition in dated museum or editorial citations.
                            </p>
                          ) : (
                            <div className="space-y-2.5">
                              {verifiedLineageItems.map((item) => (
                                <div
                                  key={item.id}
                                  className="p-3.5 rounded-2xl border border-nous-border/70 bg-nous-surface space-y-1.5"
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <h4 className="font-serif italic text-base text-nous-text">
                                      {item.referenceTitle}
                                    </h4>
                                    {item.sourceUrl && isSafeHttpUrl(item.sourceUrl) && (
                                      <a
                                        href={item.sourceUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#6E1E24] dark:text-[#C48B92] hover:underline shrink-0"
                                      >
                                        <span>Source</span>
                                        <ExternalLink size={10} />
                                      </a>
                                    )}
                                  </div>
                                  <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle">
                                    {item.movementOrContext}
                                    {item.publishedAt ? ` · ${item.publishedAt}` : ''}
                                  </p>
                                  <p className="font-sans text-xs leading-relaxed text-nous-subtle">
                                    {item.explanation}
                                  </p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="space-y-2.5">
                          <span className="block font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle">
                            Speculative Comparisons ({speculativeLineageItems.length})
                          </span>
                          {speculativeLineageItems.length === 0 ? (
                            <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                              No speculative historical comparisons proposed for this window.
                            </p>
                          ) : (
                            <div className="space-y-2.5">
                              {speculativeLineageItems.map((item) => (
                                <div
                                  key={item.id}
                                  className="p-3.5 rounded-2xl border border-dashed border-nous-border bg-nous-base/40 space-y-1.5"
                                >
                                  <h4 className="font-serif italic text-base text-nous-text">
                                    {item.referenceTitle}
                                  </h4>
                                  <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle">
                                    {item.movementOrContext}
                                  </p>
                                  <p className="font-sans text-xs leading-relaxed text-nous-subtle">
                                    {item.explanation}
                                  </p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* 07 · THE LEDGER */}
                <div>
                  <button
                    type="button"
                    onClick={() =>
                      setOpenSections((prev) => ({ ...prev, ledger: !prev.ledger }))
                    }
                    aria-expanded={openSections.ledger}
                    className="w-full px-6 py-3.5 flex items-center justify-between text-left hover:bg-nous-base/40 transition-colors cursor-pointer"
                  >
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                      <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#6E1E24] dark:text-[#C48B92]">
                        07 · THE LEDGER
                      </span>
                      <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle tabular-nums">
                        {displayedEdition.evidenceManifest.eligibleArtifactCount} artifacts ·{' '}
                        {displayedEdition.evidenceManifest.distinctContributorCount} contributor(s) ·{' '}
                        {displayedEdition.evidenceManifest.externalSourceCount} external
                      </span>
                    </div>
                    {openSections.ledger ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </button>

                  {openSections.ledger && (
                    <div className="px-6 pb-6 pt-2 space-y-5">
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 rounded-2xl border border-nous-border/70 divide-y sm:divide-y-0 sm:divide-x divide-nous-border/60 bg-nous-base/40 overflow-hidden">
                        <div className="p-3">
                          <span className="block font-mono text-[9px] uppercase tracking-[0.14em] text-nous-subtle">
                            Eligible Artifacts
                          </span>
                          <span className="font-mono text-lg text-nous-text tabular-nums">
                            {displayedEdition.evidenceManifest.eligibleArtifactCount}
                          </span>
                        </div>
                        <div className="p-3">
                          <span className="block font-mono text-[9px] uppercase tracking-[0.14em] text-nous-subtle">
                            Contributors
                          </span>
                          <span className="font-mono text-lg text-nous-text tabular-nums">
                            {displayedEdition.evidenceManifest.distinctContributorCount}
                          </span>
                        </div>
                        <div className="p-3">
                          <span className="block font-mono text-[9px] uppercase tracking-[0.14em] text-nous-subtle">
                            Internal / External
                          </span>
                          <span className="font-mono text-lg text-nous-text tabular-nums">
                            {displayedEdition.evidenceManifest.internalArtifactCount} /{' '}
                            {displayedEdition.evidenceManifest.externalSourceCount}
                          </span>
                        </div>
                        <div className="p-3">
                          <span className="block font-mono text-[9px] uppercase tracking-[0.14em] text-nous-subtle">
                            Excluded AI
                          </span>
                          <span className="font-mono text-lg text-nous-text tabular-nums">
                            {displayedEdition.evidenceManifest.excludedUnreviewedAiCount}
                          </span>
                        </div>
                        <div className="p-3">
                          <span className="block font-mono text-[9px] uppercase tracking-[0.14em] text-nous-subtle">
                            Deduped Lineages
                          </span>
                          <span className="font-mono text-lg text-nous-text tabular-nums">
                            {displayedEdition.evidenceManifest.deduplicatedLineageCount}
                          </span>
                        </div>
                        <div className="p-3">
                          <span className="block font-mono text-[9px] uppercase tracking-[0.14em] text-nous-subtle">
                            Mimi-Influenced
                          </span>
                          <span className="font-mono text-lg text-nous-text tabular-nums">
                            {displayedEdition.evidenceManifest.mimiInfluencedArtifactCount}
                          </span>
                        </div>
                      </div>

                      <div className="grid md:grid-cols-2 gap-5">
                        <div className="space-y-2">
                          <span className="block font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle">
                            Scoring Weights ({displayedEdition.evidenceManifest.scoringVersion})
                          </span>
                          <div className="space-y-1 font-mono text-[10.5px] text-nous-text tabular-nums">
                            <div className="flex justify-between">
                              <span>Motif Recurrence</span>
                              <span>
                                {Math.round(
                                  displayedEdition.evidenceManifest.scoringWeights.motifRecurrence * 100
                                )}
                                %
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span>Recent Normalized Growth</span>
                              <span>
                                {Math.round(
                                  displayedEdition.evidenceManifest.scoringWeights
                                    .recentNormalizedGrowth * 100
                                )}
                                %
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span>Contributor Diversity</span>
                              <span>
                                {Math.round(
                                  displayedEdition.evidenceManifest.scoringWeights
                                    .contributorDiversity * 100
                                )}
                                %
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span>Documented Cultural Relevance</span>
                              <span>
                                {Math.round(
                                  displayedEdition.evidenceManifest.scoringWeights
                                    .documentedCulturalRelevance * 100
                                )}
                                %
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span>Editorial Novelty</span>
                              <span>
                                {Math.round(
                                  displayedEdition.evidenceManifest.scoringWeights.editorialNovelty *
                                    100
                                )}
                                %
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <span className="block font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle">
                            Scope & Integrity Rules
                          </span>
                          <ul className="space-y-1 font-sans text-xs text-nous-subtle">
                            {displayedEdition.evidenceManifest.inclusionCriteria.map((c, i) => (
                              <li key={`inc_${i}`}>+ {c}</li>
                            ))}
                            {displayedEdition.evidenceManifest.exclusionCriteria.map((c, i) => (
                              <li key={`exc_${i}`}>− {c}</li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <span className="block font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle">
                          Traceable Evidence ({displayedEdition.evidenceManifest.evidenceReferences.length})
                        </span>
                        {displayedEdition.evidenceManifest.evidenceReferences.length === 0 ? (
                          <p className="font-sans text-xs text-nous-subtle">
                            No eligible artifacts observed in this window.
                          </p>
                        ) : (
                          <div className="rounded-2xl border border-nous-border/70 divide-y divide-nous-border/60 max-h-64 overflow-y-auto">
                            {displayedEdition.evidenceManifest.evidenceReferences.map((ref) => {
                              const zine = zineById.get(ref.artifactId);
                              return (
                                <div
                                  key={ref.artifactId}
                                  className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs hover:bg-nous-base/40"
                                >
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                      {zine && onSelectZine ? (
                                        <button
                                          type="button"
                                          onClick={() => onSelectZine(zine)}
                                          className="font-serif italic text-sm text-nous-text underline underline-offset-4 hover:text-[#6E1E24] dark:hover:text-[#C48B92] cursor-pointer text-left"
                                        >
                                          {ref.title}
                                        </button>
                                      ) : ref.sourceUrl && isSafeHttpUrl(ref.sourceUrl) ? (
                                        <a
                                          href={ref.sourceUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-1 font-serif italic text-sm text-nous-text underline underline-offset-4 hover:text-[#6E1E24] dark:hover:text-[#C48B92]"
                                        >
                                          <span>{ref.title}</span>
                                          <ExternalLink size={10} />
                                        </a>
                                      ) : (
                                        <span className="font-serif italic text-sm text-nous-text">
                                          {ref.title}
                                        </span>
                                      )}
                                      <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle">
                                        {ref.artifactType.replace(/_/g, ' ')}
                                      </span>
                                    </div>
                                    <p className="font-mono text-[9.5px] text-nous-subtle tabular-nums">
                                      {ref.provenanceType.replace(/_/g, ' ')} ·{' '}
                                      {formatShortDate(ref.observedAt)}
                                    </p>
                                  </div>

                                  {canCurateCurrentScope && (
                                    <button
                                      type="button"
                                      onClick={() => handleWithdrawSource(ref.artifactId)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border border-nous-border hover:border-[#6E1E24] font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle hover:text-[#6E1E24] dark:hover:text-[#C48B92] whitespace-nowrap cursor-pointer"
                                    >
                                      <Trash2 size={10} />
                                      <span>Withdraw</span>
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* =================================================================
              VIEW B: THE ALMANAC (Versioned Archive & 2-Edition Comparison)
              ================================================================= */}
          {panelMode === 'almanac' && (
            <div className="p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-nous-border/60 pb-4">
                <div>
                  <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#6E1E24] dark:text-[#C48B92]">
                    THE ALMANAC · HISTORICAL SYNTHESIS ARCHIVE
                  </span>
                  <h3 className="font-serif italic text-2xl text-nous-text mt-1">
                    Longitudinal Record for {SCOPE_META[scope].shortLabel}
                  </h3>
                </div>
                {canCurateCurrentScope && (
                  <button
                    type="button"
                    disabled={isSynthesizing}
                    onClick={handleRunLiveSynthesis}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-nous-text text-nous-base font-mono text-[10px] uppercase tracking-[0.16em] whitespace-nowrap cursor-pointer disabled:opacity-50"
                  >
                    {isSynthesizing ? (
                      <Loader2 size={12} className="animate-spin" />
                    ) : (
                      <Sparkles size={12} />
                    )}
                    <span>Record New Edition</span>
                  </button>
                )}
              </div>

              {almanacEditions.length === 0 ? (
                <div className="p-6 rounded-2xl border border-dashed border-nous-border text-center space-y-3">
                  <p className="font-serif italic text-xl text-nous-subtle">
                    No editions have been archived in The Almanac for {SCOPE_META[scope].shortLabel} yet.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      const saved = saveAlmanacEdition(deterministicBaseline);
                      setAlmanacEditions(saved);
                      setActiveEditionId(deterministicBaseline.id);
                      showNotice(`Archived ${deterministicBaseline.edition} in The Almanac.`);
                    }}
                    className="px-4 py-2 rounded-xl border border-nous-border bg-nous-base hover:border-nous-text font-mono text-[10px] uppercase tracking-[0.16em] text-nous-text cursor-pointer"
                  >
                    Archive Current Baseline
                  </button>
                </div>
              ) : (
                <>
                  <div className="rounded-2xl border border-nous-border/70 divide-y divide-nous-border/60 overflow-hidden">
                    {almanacEditions.map((ed) => {
                      const isCurrent = displayedEdition.id === ed.id;
                      return (
                        <div
                          key={ed.id}
                          className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                            isCurrent ? 'bg-nous-base/60' : 'bg-nous-surface'
                          }`}
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[9.5px] uppercase tracking-[0.16em]">
                              <span className="text-[#6E1E24] dark:text-[#C48B92]">
                                {ed.edition}
                              </span>
                              <span className="text-nous-border">·</span>
                              <span className="text-nous-subtle">
                                {ed.status.replace(/_/g, ' ')}
                              </span>
                              <span className="text-nous-border">·</span>
                              <span className="text-nous-subtle">
                                {ed.observationPeriod.label}
                              </span>
                              <span className="text-nous-border">·</span>
                              <span className="text-nous-subtle tabular-nums">
                                {formatShortDate(ed.generatedAt)}
                              </span>
                            </div>
                            <h4 className="font-serif italic text-lg text-nous-text">
                              {ed.activeCurrent.title}
                            </h4>
                            <p className="font-sans text-xs text-nous-subtle line-clamp-1">
                              {ed.curatorialMandate.proposition}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setActiveEditionId(ed.id);
                                setPanelMode('current');
                              }}
                              className="px-3 py-1.5 rounded-xl border border-nous-border bg-nous-base hover:border-nous-text font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-text whitespace-nowrap cursor-pointer"
                            >
                              Inspect Folio
                            </button>
                            {canCurateCurrentScope && ed.status !== 'approved' && (
                              <button
                                type="button"
                                onClick={() => handleApproveEdition(ed)}
                                className="px-3 py-1.5 rounded-xl bg-[#6E1E24] text-white font-mono text-[9.5px] uppercase tracking-[0.14em] whitespace-nowrap cursor-pointer"
                              >
                                Approve
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {almanacEditions.length >= 2 && (
                    <div className="rounded-2xl border border-nous-border/70 p-5 bg-nous-base/40 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <GitCompare size={14} className="text-[#6E1E24] dark:text-[#C48B92]" />
                          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-text">
                            Two-Edition Comparison
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <select
                            aria-label="Older edition"
                            value={compareOlderId}
                            onChange={(e) => setCompareOlderId(e.target.value)}
                            className="px-2.5 py-1.5 rounded-xl border border-nous-border bg-nous-surface text-nous-text font-mono text-[10px]"
                          >
                            {almanacEditions.map((ed) => (
                              <option key={ed.id} value={ed.id}>
                                Earlier: {ed.edition} · {ed.activeCurrent.title.slice(0, 26)}
                              </option>
                            ))}
                          </select>
                          <span className="font-mono text-[10px] uppercase text-nous-subtle">vs</span>
                          <select
                            aria-label="Newer edition"
                            value={compareNewerId}
                            onChange={(e) => setCompareNewerId(e.target.value)}
                            className="px-2.5 py-1.5 rounded-xl border border-nous-border bg-nous-surface text-nous-text font-mono text-[10px]"
                          >
                            {almanacEditions.map((ed) => (
                              <option key={ed.id} value={ed.id}>
                                Later: {ed.edition} · {ed.activeCurrent.title.slice(0, 26)}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {editionComparison ? (
                        <div className="space-y-4">
                          <p className="font-serif italic text-base text-nous-text">
                            {editionComparison.mandateShiftSummary}
                          </p>
                          <div className="grid sm:grid-cols-3 gap-4 border-t border-nous-border/60 pt-4">
                            <div>
                              <span className="block font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#6E1E24] dark:text-[#C48B92]">
                                Emerged ({editionComparison.emerged.length})
                              </span>
                              <p className="mt-1 font-sans text-xs text-nous-text">
                                {editionComparison.emerged.length > 0
                                  ? editionComparison.emerged.join(' · ')
                                  : 'None'}
                              </p>
                            </div>
                            <div>
                              <span className="block font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-text">
                                Persisted ({editionComparison.persisted.length})
                              </span>
                              <p className="mt-1 font-sans text-xs text-nous-text">
                                {editionComparison.persisted.length > 0
                                  ? editionComparison.persisted.join(' · ')
                                  : 'None'}
                              </p>
                            </div>
                            <div>
                              <span className="block font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle">
                                Declined ({editionComparison.declined.length})
                              </span>
                              <p className="mt-1 font-sans text-xs text-nous-subtle">
                                {editionComparison.declined.length > 0
                                  ? editionComparison.declined.join(' · ')
                                  : 'None'}
                              </p>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <p className="font-sans text-xs text-nous-subtle">
                          Select two distinct editions above to compare emergent, persistent, and
                          declining motifs.
                        </p>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* =================================================================
              VIEW C: CURATOR DESK (Governance, Weights, Cluster Ops, Telemetry)
              ================================================================= */}
          {panelMode === 'curator' && canCurateCurrentScope && (
            <div className="p-6 space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-nous-border/60 pb-4">
                <div>
                  <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#6E1E24] dark:text-[#C48B92]">
                    CURATOR DESK · GOVERNANCE & METHODOLOGY
                  </span>
                  <h3 className="font-serif italic text-2xl text-nous-text mt-1">
                    {displayedEdition.edition} · {displayedEdition.status.replace(/_/g, ' ')}
                  </h3>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isSynthesizing}
                    onClick={handleRunLiveSynthesis}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-nous-text text-nous-base font-mono text-[10px] uppercase tracking-[0.14em] whitespace-nowrap cursor-pointer disabled:opacity-50"
                  >
                    {isSynthesizing ? (
                      <Loader2 size={12} className="animate-spin" />
                    ) : (
                      <Sparkles size={12} />
                    )}
                    <span>{isSynthesizing ? 'Synthesizing…' : 'Synthesize with Gemini'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={openFramingEditor}
                    className="px-3.5 py-2 rounded-xl border border-nous-border bg-nous-base hover:border-nous-text font-mono text-[10px] uppercase tracking-[0.14em] text-nous-text whitespace-nowrap cursor-pointer"
                  >
                    Edit Framing
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApproveEdition(displayedEdition)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#6E1E24] text-white font-mono text-[10px] uppercase tracking-[0.14em] whitespace-nowrap cursor-pointer"
                  >
                    <ShieldCheck size={12} />
                    <span>Approve</span>
                  </button>
                  {canCurateStage && scope === 'stage_public' && (
                    <button
                      type="button"
                      disabled={isPublishingDispatch}
                      onClick={() => void handlePublishDispatchToStage(displayedEdition)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-600/50 bg-emerald-600/15 text-emerald-900 dark:text-emerald-200 font-mono text-[10px] uppercase tracking-[0.14em] whitespace-nowrap cursor-pointer disabled:opacity-50"
                    >
                      {isPublishingDispatch ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <ShieldCheck size={12} />
                      )}
                      <span>Publish to Stage</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleRejectEdition(displayedEdition)}
                    className="px-3 py-2 rounded-xl border border-nous-border bg-nous-surface hover:border-[#6E1E24] font-mono text-[10px] uppercase tracking-[0.14em] text-nous-subtle hover:text-[#6E1E24] dark:hover:text-[#C48B92] whitespace-nowrap cursor-pointer"
                  >
                    Reject
                  </button>
                </div>
              </div>

              {isEditingFraming && (
                <form
                  onSubmit={handleSaveFramingEdit}
                  className="p-5 rounded-2xl border border-[#6E1E24]/40 bg-nous-base/60 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#6E1E24] dark:text-[#C48B92]">
                      Curator Framing Override (Logged to Audit Trail)
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsEditingFraming(false)}
                      className="text-nous-subtle hover:text-nous-text cursor-pointer"
                    >
                      <X size={14} />
                    </button>
                  </div>
                  <div className="grid md:grid-cols-2 gap-4">
                    <label className="space-y-1 block">
                      <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle">
                        Active Current Title
                      </span>
                      <input
                        type="text"
                        value={framingForm.title}
                        onChange={(e) =>
                          setFramingForm((prev) => ({ ...prev, title: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-nous-border bg-nous-surface text-sm text-nous-text"
                      />
                    </label>
                    <label className="space-y-1 block">
                      <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle">
                        Editorial Critique Headline
                      </span>
                      <input
                        type="text"
                        value={framingForm.critiqueHeadline}
                        onChange={(e) =>
                          setFramingForm((prev) => ({
                            ...prev,
                            critiqueHeadline: e.target.value,
                          }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-nous-border bg-nous-surface text-sm text-nous-text"
                      />
                    </label>
                  </div>
                  <label className="space-y-1 block">
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle">
                      Active Current Summary
                    </span>
                    <textarea
                      rows={2}
                      value={framingForm.thesis}
                      onChange={(e) =>
                        setFramingForm((prev) => ({ ...prev, thesis: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-nous-border bg-nous-surface text-xs text-nous-text"
                    />
                  </label>
                  <label className="space-y-1 block">
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle">
                      Editorial Critique Summary
                    </span>
                    <textarea
                      rows={2}
                      value={framingForm.critiqueSummary}
                      onChange={(e) =>
                        setFramingForm((prev) => ({ ...prev, critiqueSummary: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-nous-border bg-nous-surface text-xs text-nous-text"
                    />
                  </label>
                  <label className="space-y-1 block">
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle">
                      Curatorial Mandate
                    </span>
                    <input
                      type="text"
                      value={framingForm.mandateProposition}
                      onChange={(e) =>
                        setFramingForm((prev) => ({
                          ...prev,
                          mandateProposition: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-nous-border bg-nous-surface text-sm text-nous-text"
                    />
                  </label>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setIsEditingFraming(false)}
                      className="px-3.5 py-2 rounded-xl border border-nous-border font-mono text-[10px] uppercase tracking-[0.14em] text-nous-subtle cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-nous-text text-nous-base font-mono text-[10px] uppercase tracking-[0.14em] cursor-pointer"
                    >
                      Save Framing Edit
                    </button>
                  </div>
                </form>
              )}

              <div className="grid lg:grid-cols-2 gap-5">
                <div className="p-4 rounded-2xl border border-nous-border/70 bg-nous-surface space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-nous-text">
                      <Scale size={12} />
                      <span>Scoring Weights ({totalWeightPercent}%)</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setWeights(DEFAULT_SEASONAL_SCORING_WEIGHTS)}
                      className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle hover:text-nous-text underline cursor-pointer"
                    >
                      Reset
                    </button>
                  </div>
                  <div className="space-y-2.5">
                    {weightEntries.map(({ key, label }) => (
                      <label key={key} className="block space-y-1">
                        <div className="flex justify-between font-mono text-[10px] text-nous-subtle tabular-nums">
                          <span>{label}</span>
                          <span className="text-nous-text">{Math.round(weights[key] * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={60}
                          step={5}
                          value={Math.round(weights[key] * 100)}
                          onChange={(e) =>
                            setWeights((prev) => ({
                              ...prev,
                              [key]: Number(e.target.value) / 100,
                            }))
                          }
                          className="w-full accent-[#6E1E24]"
                        />
                      </label>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-2xl border border-nous-border/70 bg-nous-surface space-y-4">
                  <span className="block font-mono text-[10px] uppercase tracking-[0.18em] text-nous-text">
                    Cluster Governance (Merge / Split)
                  </span>
                  <div className="space-y-2">
                    <div className="grid sm:grid-cols-2 gap-2">
                      <select
                        value={mergeSourceLabel}
                        onChange={(e) => setMergeSourceLabel(e.target.value)}
                        className="px-2.5 py-1.5 rounded-xl border border-nous-border bg-nous-base text-xs text-nous-text"
                      >
                        <option value="">Source cluster…</option>
                        {quantitativePackage.clusters.map((c) => (
                          <option key={`src_${c.id}`} value={c.canonicalLabel}>
                            {c.canonicalLabel}
                          </option>
                        ))}
                      </select>
                      <select
                        value={mergeTargetLabel}
                        onChange={(e) => setMergeTargetLabel(e.target.value)}
                        className="px-2.5 py-1.5 rounded-xl border border-nous-border bg-nous-base text-xs text-nous-text"
                      >
                        <option value="">Into target…</option>
                        {quantitativePackage.clusters.map((c) => (
                          <option key={`tgt_${c.id}`} value={c.canonicalLabel}>
                            {c.canonicalLabel}
                          </option>
                        ))}
                      </select>
                    </div>
                    <button
                      type="button"
                      disabled={!mergeSourceLabel || !mergeTargetLabel || mergeSourceLabel === mergeTargetLabel}
                      onClick={handleAddClusterMerge}
                      className="px-3 py-1.5 rounded-xl border border-nous-border bg-nous-base hover:border-nous-text font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-text cursor-pointer disabled:opacity-40"
                    >
                      Apply Merge
                    </button>
                  </div>

                  <div className="pt-3 border-t border-nous-border/60 space-y-2">
                    <div className="grid sm:grid-cols-3 gap-2">
                      <select
                        value={splitClusterLabel}
                        onChange={(e) => setSplitClusterLabel(e.target.value)}
                        className="px-2.5 py-1.5 rounded-xl border border-nous-border bg-nous-base text-xs text-nous-text"
                      >
                        <option value="">Cluster…</option>
                        {quantitativePackage.clusters.map((c) => (
                          <option key={`spl_${c.id}`} value={c.canonicalLabel}>
                            {c.canonicalLabel}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        placeholder="Term to split"
                        value={splitTermInput}
                        onChange={(e) => setSplitTermInput(e.target.value)}
                        className="px-2.5 py-1.5 rounded-xl border border-nous-border bg-nous-base text-xs text-nous-text"
                      />
                      <input
                        type="text"
                        placeholder="New label"
                        value={splitNewLabel}
                        onChange={(e) => setSplitNewLabel(e.target.value)}
                        className="px-2.5 py-1.5 rounded-xl border border-nous-border bg-nous-base text-xs text-nous-text"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={!splitClusterLabel || !splitTermInput.trim() || !splitNewLabel.trim()}
                      onClick={handleAddClusterSplit}
                      className="px-3 py-1.5 rounded-xl border border-nous-border bg-nous-base hover:border-nous-text font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-text cursor-pointer disabled:opacity-40"
                    >
                      Apply Split
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-5 border-t border-nous-border/60 pt-4">
                <div className="space-y-1.5 font-mono text-[10px] text-nous-subtle tabular-nums">
                  <span className="block uppercase tracking-[0.18em] text-nous-text">
                    Generation Telemetry
                  </span>
                  <p>Origin: {displayedEdition.generationTelemetry?.origin || 'deterministic_evidence_engine'}</p>
                  <p>Model: {displayedEdition.modelVersion}</p>
                  {displayedEdition.generationTelemetry?.latencyMs !== undefined && (
                    <p>Latency: {displayedEdition.generationTelemetry.latencyMs}ms</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <span className="block font-mono text-[10px] uppercase tracking-[0.18em] text-nous-text">
                    Audit Trail ({displayedEdition.curatorInterventions.length})
                  </span>
                  {displayedEdition.curatorInterventions.length === 0 ? (
                    <p className="font-sans text-xs text-nous-subtle">No manual interventions yet.</p>
                  ) : (
                    <ul className="space-y-1 max-h-32 overflow-y-auto text-xs text-nous-subtle">
                      {displayedEdition.curatorInterventions.map((rec) => (
                        <li key={rec.id}>
                          <span className="font-mono text-[9.5px] text-nous-text mr-1.5">
                            {formatShortDate(rec.timestamp)}
                          </span>
                          {rec.summary}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* =================================================================
              QUIET ROUNDED FOOTER CONTROL BAR (Scope · Window · Almanac · Desk)
              ================================================================= */}
          <div className="px-5 py-3.5 sm:px-6 bg-nous-base/50 border-t border-nous-border/60 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {(['stage_public', 'clique_collective', 'my_current'] as SeasonalScope[]).map(
                (s) => {
                  const active = scope === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setScope(s)}
                      className={`px-3 py-1 rounded-xl font-mono text-[9.5px] uppercase tracking-[0.14em] whitespace-nowrap border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#6E1E24] text-white border-[#6E1E24] font-semibold'
                          : 'bg-nous-surface text-nous-subtle border-nous-border/80 hover:text-nous-text'
                      }`}
                    >
                      {SCOPE_META[s].shortLabel}
                    </button>
                  );
                }
              )}

              <span className="text-nous-border mx-1" aria-hidden="true">·</span>

              {WINDOW_OPTIONS.map((w) => {
                const active = windowKey === w.key;
                return (
                  <button
                    key={w.key}
                    type="button"
                    onClick={() => setWindowKey(w.key)}
                    className={`px-2.5 py-1 rounded-xl font-mono text-[9.5px] uppercase tracking-[0.12em] tabular-nums whitespace-nowrap border transition-colors cursor-pointer ${
                      active
                        ? 'bg-nous-text text-nous-base border-nous-text font-semibold'
                        : 'bg-nous-surface text-nous-subtle border-nous-border/80 hover:text-nous-text'
                    }`}
                  >
                    {w.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setPanelMode('current')}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border font-mono text-[9.5px] uppercase tracking-[0.14em] whitespace-nowrap transition-colors cursor-pointer ${
                  panelMode === 'current'
                    ? 'border-nous-text bg-nous-text text-nous-base'
                    : 'border-nous-border/80 bg-nous-surface text-nous-subtle hover:text-nous-text'
                }`}
              >
                <Compass size={11} />
                <span>Synthesis</span>
              </button>
              <button
                type="button"
                onClick={() => setPanelMode('almanac')}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border font-mono text-[9.5px] uppercase tracking-[0.14em] whitespace-nowrap transition-colors cursor-pointer ${
                  panelMode === 'almanac'
                    ? 'border-nous-text bg-nous-text text-nous-base'
                    : 'border-nous-border/80 bg-nous-surface text-nous-subtle hover:text-nous-text'
                }`}
              >
                <Archive size={11} />
                <span>Almanac ({almanacEditions.length})</span>
              </button>
              {canCurateCurrentScope && (
                <button
                  type="button"
                  onClick={() => setPanelMode('curator')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border font-mono text-[9.5px] uppercase tracking-[0.14em] whitespace-nowrap transition-colors cursor-pointer ${
                    panelMode === 'curator'
                      ? 'border-nous-text bg-nous-text text-nous-base'
                      : 'border-nous-border/80 bg-nous-surface text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  <Sliders size={11} />
                  <span>Curator Desk</span>
                </button>
              )}
            </div>
          </div>

          {windowKey === 'custom' && (
            <div className="px-6 py-3 bg-nous-base/40 border-t border-nous-border/60 flex flex-wrap items-center gap-4 font-mono text-[10px] uppercase tracking-[0.14em]">
              <span className="text-nous-subtle">Custom Period</span>
              <label className="flex items-center gap-2 text-nous-text">
                <span>From</span>
                <input
                  type="date"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                  className="px-2.5 py-1 rounded-xl border border-nous-border bg-nous-surface text-nous-text font-mono text-xs"
                />
              </label>
              <label className="flex items-center gap-2 text-nous-text">
                <span>To</span>
                <input
                  type="date"
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                  className="px-2.5 py-1 rounded-xl border border-nous-border bg-nous-surface text-nous-text font-mono text-xs"
                />
              </label>
            </div>
          )}
        </div>
      )}
    </section>
  );
};

import { ChamberInterior } from './ChamberInterior';
import { ScryCentroidRadarChart } from './ScryCentroidRadarChart';
import React, { useState, useEffect, useMemo } from 'react';
import {
  PocketItem,
  ResearchFinding,
  ScryDialecticPole,
  ScryDiscoveryMode,
  ScryGroundedSource,
  ScryResultOrigin,
  TasteDecision,
  TasteEventRecord,
  ValidatedInquiryRecord,
  ZineMetadata,
} from '../types';
import { useUser } from '../contexts/UserContext';
import {
  discoverWithScry,
  generateSemanticEmbeddings,
  hydrateNeuralEmbeddingsCache,
  readIsolatedGeminiByokKey,
} from '../services/geminiService';
import { hasSignedInFirebaseSession } from '../services/commerceClient';
import {
  addToPocket,
  fetchPocketItems,
  fetchSemanticEmbeddingsFromCloud,
  fetchTasteEventsFromCloud,
  fetchUserZines,
  fetchValidatedInquiriesFromCloud,
  isCloudUser,
} from '../services/firebase';
import {
  getLocalAnchors,
  getLocalPocket,
  getLocalSavedEdits,
  getLocalScryFindings,
  getLocalTasteDecisions,
  getLocalTasteEvents,
  getLocalTasteGraph,
  getLocalTasteVersions,
  getLocalValidatedInquiries,
  getLocalWardrobeItems,
  getLocalWorktableDrafts,
  getLocalZines,
  recordLocalTasteDecision,
  saveLocalAnchors,
  saveLocalScryFindings,
  saveLocalTasteGraph,
  upsertLocalValidatedInquiry,
} from '../services/localArchive';
import {
  mergeTasteEvents,
  tasteEventToTasteDecision,
} from '../utils/tasteLedger';
import {
  buildStudioSeedFromInquiry,
  mergeValidatedInquiries,
} from '../utils/inquiryLifecycle';
import {
  promoteScryResultToInquiry,
  toInquiryObject,
} from '../utils/intellectualLineage';
import { getUnratifiedLexicon } from '../utils/unratifiedLexicon';
import { getLocalConcordanceMotifs } from '../utils/continuumMotifLineage';
import {
  getDismissedShadowIds,
  queryShadowMemory,
} from '../utils/shadowMemoryEngine';
import {
  computeCompositeTasteVector,
  createScryFindingSvgPlate,
  extractScryKeywordTelemetry,
  extractZineSemanticSignals,
  formatScryTagHandle,
  loadScryInquiryHistory,
  saveScryInquiryRecord,
  scoreAndRankScryFindings,
  ScryInquiryRecord,
  suggestShadowCounterpoint,
  synthesizeDialecticalScryBundle,
  synthesizeEmergentThemeClusters,
} from '../utils/scryTelemetryAndVectors';
import {
  buildContextualInquiryQuery,
  computeExposureConcealmentSummary,
  enrichClustersWithLinkedDefinitions,
  extractTrackedZineDefinitionVectors,
  formatDialecticPoleLabel,
} from '../utils/scryTrackedVectors';
import {
  notifyScryFindingsUpdated,
  queueScryLineageForTailor,
  SCRY_FINDINGS_UPDATED_EVENT,
} from '../utils/scryLineageBridge';
import { describeScryFindingEvidence } from '../utils/interiorContinuity';
import { DestinationControls } from './DestinationControls';
import { DocumentAnalysisPanel } from './DocumentAnalysisPanel';
import { DeepResearchPanel } from './DeepResearchPanel';
import { ProAtelierBadge, useProAtelierAccess } from './ProAtelierCue';
import { useScryInquiry } from '../hooks/useScryInquiry';
import { ScryInquiryStarters } from './intelligence/ScryInquiryStarters';
import { ScryDiscoveryModes } from './intelligence/ScryDiscoveryModes';
import {
  explainWhyScryResultAppeared,
  filterFindingsAgainstBoundaries,
  mapIntuitionModeToLegacyScryMode,
  mapLegacyScryModeToIntuitionMode,
} from '../utils/scryInquiryCompiler';
import type { ScryInquiryContext } from '../types/aestheticIntelligence';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Cpu,
  ExternalLink,
  Eye,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Smartphone,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import {
  buildScrySocialShareSpec,
  openSocialShareCard9x16,
} from '../utils/socialShareCard9x16';

const DIALECTIC_POLES: {
  id: ScryDialecticPole;
  label: string;
  gloss: string;
}[] = [
  {
    id: 'exposure',
    label: 'Exposure',
    gloss: 'Visible aperture, unshielded material clarity, proscenium reveal',
  },
  {
    id: 'balanced',
    label: 'Exposure ↔ Concealment',
    gloss: 'Held tension between surface reveal and interior restraint',
  },
  {
    id: 'concealment',
    label: 'Concealment',
    gloss: 'Shadow joints, veiled interiority, monastic enclosure, quiet restraint',
  },
];

interface ScryChamberProps {
  initialQuery?: string;
  incomingContext?: ScryInquiryContext | null;
  onSeedStudioPrompt?: (promptText: string) => void;
}

export const ScryChamber: React.FC<ScryChamberProps> = ({
  initialQuery = '',
  incomingContext = null,
  onSeedStudioPrompt,
}) => {
  const { user, profile } = useUser();
  const uid = user?.uid || profile?.uid || 'ghost_user';

  const scryInquiry = useScryInquiry({
    explicitIncomingQuery: initialQuery,
    incomingContext,
  });

  const [inputs, setInputs] = useState<string[]>(() =>
    scryInquiry.initializationPlan.initialInputs.length > 0
      ? scryInquiry.initializationPlan.initialInputs
      : ['']
  );
  const [dialecticPole, setDialecticPole] = useState<ScryDialecticPole>('balanced');
  const [showColonDefinition, setShowColonDefinition] = useState(false);

  const contextualQuery = useMemo(
    () => buildContextualInquiryQuery(inputs, dialecticPole, 'Exposure vs. Concealment'),
    [inputs, dialecticPole]
  );
  const combinedQuery = inputs.filter((i) => i.trim()).join(' :: ');

  const [selectedMode, setSelectedMode] = useState<ScryDiscoveryMode>(() =>
    mapIntuitionModeToLegacyScryMode(scryInquiry.initializationPlan.recommendedMode)
  );
  const [findings, setFindings] = useState<ResearchFinding[]>(() =>
    getLocalScryFindings(uid)
  );
  const [isSearching, setIsSearching] = useState(false);
  const [savedPocketIds, setSavedPocketIds] = useState<Record<string, boolean>>({});
  const [savedTailorIds, setSavedTailorIds] = useState<Record<string, boolean>>({});
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [searchTarget, setSearchTarget] = useState<
    'web' | 'own_items' | 'shadow_memory'
  >('web');
  const [scryAnalysisOutput, setScryAnalysisOutput] = useState<string | null>(
    null
  );
  const [activeResults, setActiveResults] = useState<{
    query: string;
    mode: ScryDiscoveryMode;
    searchTarget: 'web' | 'own_items' | 'shadow_memory';
    directAnswer: string;
    keyTakeaways: string[];
    findingIds: string[];
    groundedSources: ScryGroundedSource[];
    resultOrigin: ScryResultOrigin;
    timestamp: number;
  } | null>(null);
  const [resultsTab, setResultsTab] = useState<'latest' | 'saved_highlights' | 'archive'>(
    'archive'
  );
  const [trackedFilter, setTrackedFilter] = useState<'all' | 'definitions' | 'highlights'>(
    'all'
  );
  const [selectedRadarVectorId, setSelectedRadarVectorId] = useState<string | null>(null);
  const [showVectorPoles, setShowVectorPoles] = useState(false);
  const [cloudZines, setCloudZines] = useState<ZineMetadata[]>([]);
  const [cloudPocket, setCloudPocket] = useState<PocketItem[]>([]);
  const [cloudTasteEvents, setCloudTasteEvents] = useState<TasteEventRecord[]>([]);
  const [cloudValidatedInquiries, setCloudValidatedInquiries] = useState<
    ValidatedInquiryRecord[]
  >([]);
  const [cloudLedgerSynced, setCloudLedgerSynced] = useState(false);
  const [promotedInquiryBanner, setPromotedInquiryBanner] = useState<{
    id: string;
    title: string;
    queryCount: number;
    evidenceCount: number;
    studioSeedPrompt: string;
  } | null>(null);
  const [shadowCounterpointRationale, setShadowCounterpointRationale] =
    useState<string | null>(null);
  const [scryWorkbench, setScryWorkbench] = useState<
    'none' | 'deep_research' | 'document'
  >('none');
  const { hasAtelierAccess } = useProAtelierAccess();

  const [findingSortBy, setFindingSortBy] = useState<
    'alignment' | 'taste' | 'tension'
  >('alignment');
  const [customVectors, setCustomVectors] = useState<Record<string, number[]>>(
    {}
  );
  const [hasNeuralEmbeddings, setHasNeuralEmbeddings] = useState(false);
  const [isSyncingEmbeddings, setIsSyncingEmbeddings] = useState(false);
  const [archiveTick, setArchiveTick] = useState(0);
  const [inquiryHistory, setInquiryHistory] = useState<ScryInquiryRecord[]>(() =>
    loadScryInquiryHistory(uid)
  );
  const [lastProviderFailure, setLastProviderFailure] = useState(false);
  const [inspectedFindingIds, setInspectedFindingIds] = useState<
    Record<string, boolean>
  >(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 640) return {};
    const firstId = getLocalScryFindings(uid)[0]?.id;
    return firstId ? { [firstId]: true } : {};
  });

  const toggleEvidenceInspector = (findingId: string) => {
    setInspectedFindingIds((prev) => ({
      ...prev,
      [findingId]: !prev[findingId],
    }));
  };

  // Live sync whenever Save to Scry is triggered from any Zine or reader view
  useEffect(() => {
    setFindings(getLocalScryFindings(uid));
    setInquiryHistory(loadScryInquiryHistory(uid));
    const handleFindingsUpdated = () => {
      setFindings(getLocalScryFindings(uid));
      setArchiveTick((t) => t + 1);
    };
    window.addEventListener(SCRY_FINDINGS_UPDATED_EVENT, handleFindingsUpdated);
    return () => {
      window.removeEventListener(SCRY_FINDINGS_UPDATED_EVENT, handleFindingsUpdated);
    };
  }, [uid]);

  // Hydrate live Firestore Zines, Pocket, Taste Ledger, Validated Inquiries & Neural Embeddings
  useEffect(() => {
    let cancelled = false;
    if (!isCloudUser(uid)) {
      setCloudZines([]);
      setCloudPocket([]);
      setCloudTasteEvents([]);
      setCloudValidatedInquiries([]);
      setCloudLedgerSynced(false);
      return;
    }
    Promise.all([
      fetchUserZines(uid).catch(() => [] as ZineMetadata[]),
      fetchPocketItems(uid).catch(() => [] as PocketItem[]),
      fetchTasteEventsFromCloud(uid).catch(() => [] as TasteEventRecord[]),
      fetchValidatedInquiriesFromCloud(uid).catch(
        () => [] as ValidatedInquiryRecord[]
      ),
      fetchSemanticEmbeddingsFromCloud(uid).catch(() => []),
    ]).then(([z, p, events, inquiries, cloudEmbeddings]) => {
      if (cancelled) return;
      setCloudZines(Array.isArray(z) ? z : []);
      setCloudPocket(Array.isArray(p) ? p : []);
      setCloudTasteEvents(Array.isArray(events) ? events : []);
      setCloudValidatedInquiries(Array.isArray(inquiries) ? inquiries : []);
      setCloudLedgerSynced(true);
      if (Array.isArray(cloudEmbeddings) && cloudEmbeddings.length > 0) {
        const hydrated = hydrateNeuralEmbeddingsCache(cloudEmbeddings);
        setCustomVectors((prev) => ({ ...prev, ...hydrated }));
        setHasNeuralEmbeddings(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [uid]);

  useEffect(() => {
    if (initialQuery && initialQuery.trim()) {
      const parts = initialQuery
        .split('::')
        .map((s) => s.trim())
        .filter(Boolean);
      setInputs(parts.length > 0 ? parts : [initialQuery]);
    } else if (scryInquiry.activeContext?.querySeed) {
      const parts = scryInquiry.activeContext.querySeed
        .split('::')
        .map((s) => s.trim())
        .filter(Boolean);
      if (parts.length > 0) setInputs(parts);
    }
  }, [initialQuery, scryInquiry.activeContext?.id, scryInquiry.activeContext?.querySeed]);

  // Load unified user archive corpus
  const archiveCorpus = useMemo(() => {
    const localZines = getLocalZines(uid);
    const localPocket = getLocalPocket(uid);
    const zineMap = new Map<string, ZineMetadata>();
    for (const z of localZines) if (z?.id) zineMap.set(z.id, z);
    for (const z of cloudZines) if (z?.id) zineMap.set(z.id, z);
    const pocketMap = new Map<string, PocketItem>();
    for (const p of localPocket) if (p?.id) pocketMap.set(p.id, p);
    for (const p of cloudPocket) if (p?.id) pocketMap.set(p.id, p);

    const zines = Array.from(zineMap.values());
    const pocket = Array.from(pocketMap.values());
    const anchors = getLocalAnchors(uid);
    const mergedTasteEvents = mergeTasteEvents(
      getLocalTasteEvents(uid),
      cloudTasteEvents,
      150
    );
    const decisionMap = new Map<string, TasteDecision>();
    for (const d of getLocalTasteDecisions(uid)) {
      if (d?.id) decisionMap.set(d.id, d);
    }
    for (const evt of mergedTasteEvents) {
      if (!evt?.id) continue;
      if (!decisionMap.has(evt.id)) {
        decisionMap.set(evt.id, tasteEventToTasteDecision(evt));
      }
    }
    const tasteDecisions = Array.from(decisionMap.values());
    const mergedValidatedInquiries = mergeValidatedInquiries(
      getLocalValidatedInquiries(uid),
      cloudValidatedInquiries
    ).slice(0, 60);
    const tasteVersions = getLocalTasteVersions(uid);
    const drafts = getLocalWorktableDrafts(uid);
    const wardrobeItems = getLocalWardrobeItems(uid);
    const edits = getLocalSavedEdits(uid);
    const lexiconTerms = getUnratifiedLexicon(uid);
    const motifs = getLocalConcordanceMotifs(uid);
    const dismissedShadowIds = getDismissedShadowIds(uid);
    return {
      zines,
      pocket,
      anchors,
      tasteDecisions,
      tasteEvents: mergedTasteEvents,
      validatedInquiries: mergedValidatedInquiries,
      tasteVersions,
      drafts,
      wardrobeItems,
      edits,
      lexiconTerms,
      motifs,
      dismissedShadowIds,
    };
  }, [
    uid,
    archiveTick,
    findings,
    cloudZines,
    cloudPocket,
    cloudTasteEvents,
    cloudValidatedInquiries,
  ]);

  // 1. Composite Taste Vector Centroid (fed by Zines, Linked Definitions, Saved Highlights, Anchors, Tailor DNA & Decisions)
  const tasteVectorSummary = useMemo(() => {
    return computeCompositeTasteVector({
      zines: archiveCorpus.zines,
      pocket: archiveCorpus.pocket,
      anchors: archiveCorpus.anchors,
      scryFindings: findings,
      tasteDecisions: archiveCorpus.tasteDecisions,
      tasteVersions: archiveCorpus.tasteVersions,
      queryInputs: contextualQuery.vectorInputs,
      mode: selectedMode,
      customVectors,
      hasNeuralEmbeddings,
    });
  }, [
    archiveCorpus,
    findings,
    contextualQuery.vectorInputs,
    selectedMode,
    customVectors,
    hasNeuralEmbeddings,
  ]);

  // 2. Tracked Zine Vectors & Linked Definitions Composite
  const trackedDefinitions = useMemo(() => {
    return extractTrackedZineDefinitionVectors({
      zines: archiveCorpus.zines,
      scryFindings: findings,
      centroidVector: tasteVectorSummary.centroidVector,
    });
  }, [archiveCorpus.zines, findings, tasteVectorSummary.centroidVector]);

  const exposureConcealmentSummary = useMemo(() => {
    if (trackedDefinitions.length > 0) {
      return computeExposureConcealmentSummary(trackedDefinitions);
    }
    return (
      tasteVectorSummary.exposureConcealmentBalance || {
        score: 0,
        label: 'Balanced Tension' as const,
        exposureCount: 0,
        concealmentCount: 0,
        balancedCount: 0,
      }
    );
  }, [trackedDefinitions, tasteVectorSummary.exposureConcealmentBalance]);

  const filteredTrackedDefinitions = useMemo(() => {
    if (trackedFilter === 'highlights') {
      return trackedDefinitions.filter((d) => d.kind === 'Highlight' || d.savedToScry);
    }
    if (trackedFilter === 'definitions') {
      return trackedDefinitions.filter((d) => d.kind !== 'Highlight');
    }
    return trackedDefinitions;
  }, [trackedDefinitions, trackedFilter]);

  // 3. Keyword Telemetry (internal substrate for clusters, shadow counterpoints & finding ranking)
  const keywordTelemetry = useMemo(() => {
    return extractScryKeywordTelemetry({
      zines: archiveCorpus.zines,
      pocket: archiveCorpus.pocket,
      anchors: archiveCorpus.anchors,
      scryFindings: findings,
      compositeVector: tasteVectorSummary.centroidVector,
    });
  }, [archiveCorpus, findings, tasteVectorSummary.centroidVector]);

  // 4. Emergent Zine Theme Clusters enriched with real Linked Definitions
  const emergentThemeClusters = useMemo(() => {
    const baseClusters = synthesizeEmergentThemeClusters({
      keywords: keywordTelemetry,
      zines: archiveCorpus.zines,
      pocket: archiveCorpus.pocket,
      compositeVector: tasteVectorSummary.centroidVector,
    });
    return enrichClustersWithLinkedDefinitions(
      baseClusters,
      trackedDefinitions,
      tasteVectorSummary.centroidVector
    );
  }, [
    keywordTelemetry,
    archiveCorpus.zines,
    archiveCorpus.pocket,
    trackedDefinitions,
    tasteVectorSummary.centroidVector,
  ]);

  // 5. Ranked Scry Results & Reference Findings + Saved Zine Highlights
  const scoredFindings = useMemo(() => {
    const baseScored = scoreAndRankScryFindings(
      findings,
      tasteVectorSummary.centroidVector,
      tasteVectorSummary.queryVector,
      keywordTelemetry,
      selectedMode,
      customVectors
    );
    return [...baseScored].sort((a, b) => {
      if (findingSortBy === 'taste') {
        return (b.tasteResonanceScore || 0) - (a.tasteResonanceScore || 0);
      }
      if (findingSortBy === 'tension') {
        return (b.noveltyTensionScore || 0) - (a.noveltyTensionScore || 0);
      }
      return (b.queryAlignmentScore || 0) - (a.queryAlignmentScore || 0);
    });
  }, [
    findings,
    tasteVectorSummary.centroidVector,
    tasteVectorSummary.queryVector,
    keywordTelemetry,
    selectedMode,
    customVectors,
    findingSortBy,
  ]);

  const savedHighlightFindings = useMemo(() => {
    return scoredFindings.filter(
      (f) => f.savedKind === 'highlight' || f.savedKind === 'linked_definition'
    );
  }, [scoredFindings]);

  const latestRunFindings = useMemo(() => {
    if (!activeResults || activeResults.findingIds.length === 0) return [];
    const byId = new Map(scoredFindings.map((f) => [f.id, f]));
    return activeResults.findingIds
      .map((id) => byId.get(id))
      .filter((f): f is ResearchFinding => Boolean(f));
  }, [activeResults, scoredFindings]);

  const displayedFindings = useMemo(() => {
    const base =
      resultsTab === 'latest' && latestRunFindings.length > 0
        ? latestRunFindings
        : resultsTab === 'saved_highlights'
        ? savedHighlightFindings
        : scoredFindings;
    if (
      resultsTab !== 'saved_highlights' &&
      (scryInquiry.discoveryMode === 'disrupt' || selectedMode === 'Contrast Discovery')
    ) {
      return filterFindingsAgainstBoundaries(base, scryInquiry.excludedBoundaryLabels);
    }
    return base;
  }, [
    resultsTab,
    latestRunFindings,
    savedHighlightFindings,
    scoredFindings,
    scryInquiry.discoveryMode,
    scryInquiry.excludedBoundaryLabels,
    selectedMode,
  ]);

  // Sync Gemini Embeddings (gemini-embedding-2)
  const handleSyncGeminiEmbeddings = async (
    extraTexts: string[] = [],
    options?: { userInitiated?: boolean }
  ) => {
    const canSyncNeural = Boolean(
      hasSignedInFirebaseSession() || readIsolatedGeminiByokKey()
    );
    if (!canSyncNeural) {
      setHasNeuralEmbeddings(false);
      if (options?.userInitiated) {
        setStatusMessage(
          'Sign in or configure a personal Gemini key to sync neural Taste Vectors. Local deterministic scoring remains active.'
        );
      }
      return;
    }

    setIsSyncingEmbeddings(true);
    try {
      const zineDocs = archiveCorpus.zines
        .slice(0, 6)
        .map((z) => extractZineSemanticSignals(z).semanticDocument)
        .filter(Boolean);
      const trackedDefDocs = trackedDefinitions
        .slice(0, 8)
        .map((d) => `${d.term} ${d.definition}`.trim())
        .filter(Boolean);
      const decisionNotes = archiveCorpus.tasteDecisions
        .slice(0, 4)
        .map((d) => [d.note, d.targetType, d.decision].filter(Boolean).join(' ').trim())
        .filter(Boolean);
      const textsToEmbed = [
        ...contextualQuery.vectorInputs,
        ...extraTexts,
        ...zineDocs,
        ...trackedDefDocs,
        ...decisionNotes,
        ...findings
          .slice(0, 6)
          .map((f) => `${f.title} ${f.creatorOrEra} ${f.category} ${f.retrievedEvidence}`),
      ];
      const res = await generateSemanticEmbeddings(textsToEmbed, {
        ownerId: uid,
        artifactType: 'query',
      });
      setCustomVectors((prev) => ({ ...prev, ...res.vectors }));
      const isNeural = Boolean(res.fromServer && res.source === 'gemini_neural');
      setHasNeuralEmbeddings(isNeural);
      if (isNeural) {
        setStatusMessage(
          `Synchronized neural Taste Vectors via ${res.model} (${res.neuralCount} indexed).`
        );
      }
    } catch {
      setHasNeuralEmbeddings(false);
    } finally {
      setIsSyncingEmbeddings(false);
    }
  };

  useEffect(() => {
    const canSyncNeural = Boolean(
      hasSignedInFirebaseSession() || readIsolatedGeminiByokKey()
    );
    if (canSyncNeural) {
      handleSyncGeminiEmbeddings();
    } else {
      setHasNeuralEmbeddings(false);
    }
  }, [uid, user]);

  const handleRunScry = async (
    customQuery?: string,
    customMode?: ScryDiscoveryMode,
    customTarget?: 'web' | 'own_items' | 'shadow_memory'
  ) => {
    const targetQuery = (
      customQuery ??
      (combinedQuery ? contextualQuery.queryString : contextualQuery.queryString)
    ).trim();
    if (!targetQuery) return;
    const targetMode = customMode ?? selectedMode;
    const activeTarget = customTarget ?? searchTarget;

    setIsSearching(true);
    setLastProviderFailure(false);
    setStatusMessage(null);
    setScryAnalysisOutput(null);

    try {
      const effectiveTarget: 'web' | 'own_items' | 'shadow_memory' =
        targetMode === 'Shadow Memory' ? 'shadow_memory' : activeTarget;

      if (effectiveTarget === 'own_items' || effectiveTarget === 'shadow_memory') {
        const shadowQueryResult =
          effectiveTarget === 'shadow_memory'
            ? queryShadowMemory(
                {
                  scryFindings: findings,
                  pocketItems: archiveCorpus.pocket,
                  zines: archiveCorpus.zines,
                  drafts: archiveCorpus.drafts,
                  wardrobeItems: archiveCorpus.wardrobeItems,
                  edits: archiveCorpus.edits,
                  anchors: archiveCorpus.anchors,
                  lexiconTerms: archiveCorpus.lexiconTerms,
                  motifs: archiveCorpus.motifs,
                  keywords: keywordTelemetry,
                  dismissedIds: archiveCorpus.dismissedShadowIds,
                },
                { query: targetQuery, limit: 6 }
              )
            : null;

        const bundle = synthesizeDialecticalScryBundle({
          ownerId: uid,
          query: targetQuery,
          mode: targetMode,
          searchTarget: effectiveTarget,
          zines: archiveCorpus.zines,
          pocket: archiveCorpus.pocket,
          anchors: archiveCorpus.anchors,
          keywords: keywordTelemetry,
          scryFindings: findings,
          shadowEntries: shadowQueryResult?.entries || [],
        });
        const merged = [
          ...bundle.findings,
          ...findings.filter(
            (f) => !bundle.findings.some((nf) => nf.title === f.title)
          ),
        ].slice(0, 32);
        setFindings(merged);
        saveLocalScryFindings(merged, uid);
        notifyScryFindingsUpdated(uid);
        setScryAnalysisOutput(bundle.directAnswer || bundle.synthesisSummary);
        setActiveResults({
          query: targetQuery,
          mode: targetMode,
          searchTarget: effectiveTarget,
          directAnswer: bundle.directAnswer || bundle.synthesisSummary,
          keyTakeaways: bundle.keyTakeaways || [],
          findingIds: bundle.findings.map((f) => f.id),
          groundedSources: [],
          resultOrigin:
            effectiveTarget === 'shadow_memory' ? 'shadow_memory' : 'own_archive',
          timestamp: Date.now(),
        });
        setResultsTab('latest');
        if (
          typeof window !== 'undefined' &&
          window.innerWidth >= 640 &&
          bundle.findings[0]?.id
        ) {
          setInspectedFindingIds((prev) => ({
            ...prev,
            [bundle.findings[0].id]: true,
          }));
        }

        const nextHistory = saveScryInquiryRecord(
          {
            id: `scry_inq_${Date.now()}`,
            query: targetQuery,
            inputs: targetQuery.split('::').map((s) => s.trim()).filter(Boolean),
            mode: targetMode,
            searchTarget: effectiveTarget,
            findingCount: bundle.findings.length,
            topFindingTitle: bundle.findings[0]?.title || targetQuery,
            formulaExpression: tasteVectorSummary.formulaExpression,
            timestamp: Date.now(),
          },
          uid
        );
        setInquiryHistory(nextHistory);
        await handleSyncGeminiEmbeddings([
          targetQuery,
          ...bundle.findings.map(
            (f) => `${f.title} ${f.creatorOrEra} ${f.category} ${f.retrievedEvidence}`
          ),
        ]);
      } else {
        const res = await discoverWithScry({
          ownerId: uid,
          query: targetQuery,
          mode: targetMode,
          approvedContext: profile?.tasteProfile?.inspirations,
        });
        const enrichedFindings = res.findings.map((f, idx) => ({
          ...f,
          dialecticPole,
          visualPreviewUrl:
            f.visualPreviewUrl && f.visualPreviewUrl.trim().length > 0
              ? f.visualPreviewUrl
              : createScryFindingSvgPlate({
                  title: f.title || targetQuery,
                  creatorOrEra: f.creatorOrEra || 'Archival Plate',
                  category: f.category || 'Material Lineage',
                  mode: targetMode,
                  index: idx,
                }),
        }));
        const merged = [
          ...enrichedFindings,
          ...findings.filter(
            (f) => !enrichedFindings.some((nf) => nf.title === f.title)
          ),
        ].slice(0, 32);
        setFindings(merged);
        saveLocalScryFindings(merged, uid);
        notifyScryFindingsUpdated(uid);
        setScryAnalysisOutput(res.directAnswer);
        setActiveResults({
          query: targetQuery,
          mode: targetMode,
          searchTarget: effectiveTarget,
          directAnswer: res.directAnswer,
          keyTakeaways: res.keyTakeaways,
          findingIds: enrichedFindings.map((f) => f.id),
          groundedSources: res.groundedSources,
          resultOrigin: res.resultOrigin,
          timestamp: Date.now(),
        });
        setResultsTab('latest');
        if (
          typeof window !== 'undefined' &&
          window.innerWidth >= 640 &&
          enrichedFindings[0]?.id
        ) {
          setInspectedFindingIds((prev) => ({
            ...prev,
            [enrichedFindings[0].id]: true,
          }));
        }

        const nextHistory = saveScryInquiryRecord(
          {
            id: `scry_inq_${Date.now()}`,
            query: targetQuery,
            inputs: targetQuery.split('::').map((s) => s.trim()).filter(Boolean),
            mode: targetMode,
            searchTarget: effectiveTarget,
            findingCount: enrichedFindings.length,
            topFindingTitle: enrichedFindings[0]?.title || targetQuery,
            formulaExpression: tasteVectorSummary.formulaExpression,
            timestamp: Date.now(),
          },
          uid
        );
        setInquiryHistory(nextHistory);
        await handleSyncGeminiEmbeddings([
          targetQuery,
          ...enrichedFindings.map(
            (f) => `${f.title} ${f.creatorOrEra} ${f.category} ${f.retrievedEvidence}`
          ),
        ]);
      }
    } catch {
      setLastProviderFailure(true);
      setStatusMessage(
        'External Scry provider could not complete this request. Your saved references and tracked Zine definitions remain ranked locally, and Own Archive / Shadow Memory retrieval remains available.'
      );
    } finally {
      setIsSearching(false);
    }
  };

  const handleInjectKeywordIntoVectors = (
    keyword: string,
    action: 'replace_primary' | 'append_join'
  ) => {
    if (action === 'replace_primary') {
      setInputs((prev) => [keyword, ...prev.slice(1)]);
      setStatusMessage(`Set Primary Vector 01 to “${keyword}”.`);
    } else {
      setInputs((prev) => {
        const nonEmpty = prev.filter((p) => p.trim().length > 0);
        if (nonEmpty.includes(keyword)) return nonEmpty;
        return [...nonEmpty, keyword];
      });
      setStatusMessage(`Appended “:: ${keyword}” to dialectical vector chain.`);
    }
  };

  const handleSuggestShadowCounterpoint = () => {
    const suggestion = suggestShadowCounterpoint(
      inputs,
      keywordTelemetry,
      tasteVectorSummary.centroidVector
    );
    setInputs((prev) => {
      const clean = prev.filter((p) => p.trim().length > 0);
      if (clean.length === 0) return [suggestion.counterpoint];
      if (clean.includes(suggestion.counterpoint)) return clean;
      return [...clean, suggestion.counterpoint];
    });
    setShadowCounterpointRationale(suggestion.rationale);
  };

  const handleSeedStudioFromScry = (promptText: string, label: string) => {
    if (onSeedStudioPrompt) {
      onSeedStudioPrompt(promptText);
      return;
    }
    try {
      localStorage.setItem('mimi_pending_studio_prompt', promptText);
    } catch {}
    window.dispatchEvent(
      new CustomEvent('mimi:bridge-to-studio', { detail: { promptText } })
    );
    setStatusMessage(`Seeded Studio Zine prompt from “${label}”.`);
  };

  const handleBindFindingTagToStudio = (finding: ResearchFinding) => {
    if (finding.approvalState !== 'approved') {
      handleApproveFinding(finding);
    }
    const scryTag = formatScryTagHandle(finding.title);
    const payload = {
      scryTag,
      findingId: finding.id,
      label: finding.title,
      creatorOrEra: finding.creatorOrEra,
      retrievedEvidence: finding.linkedDefinition || finding.savedHighlightExcerpt || finding.retrievedEvidence,
      visualPreviewUrl:
        finding.visualPreviewUrl ||
        createScryFindingSvgPlate({
          title: finding.title,
          creatorOrEra: finding.creatorOrEra,
          category: finding.category,
          mode: finding.mode,
        }),
    };
    try {
      localStorage.setItem(
        'mimi_pending_studio_scry_binding',
        JSON.stringify(payload)
      );
    } catch {}
    window.dispatchEvent(
      new CustomEvent('mimi:bridge-to-studio', {
        detail: { scryBinding: payload },
      })
    );
    setStatusMessage(
      `Bound ${scryTag} (“${finding.title}”) as an authorized Studio reference.`
    );
  };

  const handleApproveFinding = (finding: ResearchFinding) => {
    const now = Date.now();
    const updated = findings.map((f) =>
      f.id === finding.id
        ? { ...f, approvalState: 'approved' as const, updatedAt: now }
        : f
    );
    setFindings(updated);
    saveLocalScryFindings(updated, uid);
    notifyScryFindingsUpdated(uid);

    const graph = getLocalTasteGraph(uid);
    const nodeId = `node_scry_${finding.id}`;
    if (!graph.nodes.some((n) => n.id === nodeId)) {
      graph.nodes.unshift({
        id: nodeId,
        ownerId: uid,
        createdAt: now,
        updatedAt: now,
        schemaVersion: 1,
        source: 'user_stated',
        approvalState: 'approved',
        visibility: 'private',
        nodeType: 'cultural_reference',
        label: finding.title || 'Untitled Reference',
        subtitle: finding.creatorOrEra,
        description: finding.retrievedEvidence,
        colorHex: '#109E6C',
        provenanceNote: `Approved from Scry (${finding.mode}): "${finding.query}"`,
        weight: 8,
      });
      if (graph.nodes[1]) {
        graph.edges.unshift({
          id: `edge_scry_${now}`,
          ownerId: uid,
          createdAt: now,
          updatedAt: now,
          schemaVersion: 1,
          source: 'user_stated',
          approvalState: 'approved',
          visibility: 'private',
          sourceNodeId: nodeId,
          targetNodeId: graph.nodes[1].id,
          relation: finding.proposedRelation || 'references',
          rationale: finding.whyItConnects,
        });
      }
      saveLocalTasteGraph(graph, uid);
    }

    const anchors = getLocalAnchors(uid);
    if (
      !anchors.some(
        (a) => a.label.toLowerCase() === (finding.title || '').toLowerCase()
      )
    ) {
      anchors.unshift({
        id: `anc_${now}`,
        ownerId: uid,
        createdAt: now,
        updatedAt: now,
        schemaVersion: 1,
        source: 'user_stated',
        approvalState: 'approved',
        visibility: 'private',
        anchorType: 'cultural_reference',
        label: finding.title || 'Untitled Reference',
        description: finding.retrievedEvidence,
        linkedZineIds: [],
        linkedAssetIds: [finding.id],
        usageCount: 1,
      });
      saveLocalAnchors(anchors, uid);
    }

    recordLocalTasteDecision(
      {
        id: `dec_${now}`,
        ownerId: uid,
        createdAt: now,
        updatedAt: now,
        schemaVersion: 1,
        source: 'user_stated',
        approvalState: 'approved',
        visibility: 'private',
        targetType: 'research_finding',
        targetId: finding.id,
        decision: 'approved',
        note: `Approved Scry reference: ${finding.title}`,
      },
      uid
    );

    setArchiveTick((t) => t + 1);
    setStatusMessage(
      `Approved “${finding.title}” — added positive attractor weight to your Composite Taste Vector.`
    );
  };

  const handleRejectFinding = (finding: ResearchFinding) => {
    const now = Date.now();
    const updated = findings.map((f) =>
      f.id === finding.id
        ? { ...f, approvalState: 'rejected' as const, updatedAt: now }
        : f
    );
    setFindings(updated);
    saveLocalScryFindings(updated, uid);
    notifyScryFindingsUpdated(uid);

    recordLocalTasteDecision(
      {
        id: `dec_rej_${now}`,
        ownerId: uid,
        createdAt: now,
        updatedAt: now,
        schemaVersion: 1,
        source: 'user_stated',
        approvalState: 'rejected',
        visibility: 'private',
        targetType: 'research_finding',
        targetId: finding.id,
        decision: 'rejected',
      },
      uid
    );
    setArchiveTick((t) => t + 1);
    setStatusMessage(
      `Rejected “${finding.title}” — applied negative repulsion weight to your Composite Taste Vector.`
    );
  };

  const handleAddFindingToTailorLineage = (finding: ResearchFinding) => {
    queueScryLineageForTailor(uid, finding.title);
    setSavedTailorIds((prev) => ({ ...prev, [finding.id]: true }));
    setStatusMessage(
      `Added “${finding.title}” to Tailor Cultural Lineage.`
    );
  };

  const exposureRatioPct = useMemo(() => {
    const total =
      exposureConcealmentSummary.exposureCount +
      exposureConcealmentSummary.concealmentCount;
    if (total === 0) return 50;
    return Math.round((exposureConcealmentSummary.exposureCount / total) * 100);
  }, [exposureConcealmentSummary]);

  const savedTrackedCount = useMemo(
    () => trackedDefinitions.filter((d) => d.kind === 'Highlight' || d.savedToScry).length,
    [trackedDefinitions]
  );

  const definitionOnlyCount = useMemo(
    () => trackedDefinitions.filter((d) => d.kind !== 'Highlight').length,
    [trackedDefinitions]
  );

  return (
    <ChamberInterior
      chamber="scry"
      className="w-full max-w-7xl mx-auto px-4 sm:px-6 md:px-12 py-6 sm:py-9 lg:py-11 space-y-8 lg:space-y-10 overflow-x-hidden"
    >
      {/* Masthead */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-nous-border pb-6">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] font-mono uppercase tracking-[0.2em] text-[#0D7A53] dark:text-emerald-300 tabular-nums">
            <span>CHAMBER 03 · SCRY</span>
            <span aria-hidden="true" className="opacity-45">·</span>
            <span className="text-nous-subtle">
              {archiveCorpus.zines.length} Zines · {definitionOnlyCount} Linked Definitions ·{' '}
              {savedHighlightFindings.length} Saved Highlights ·{' '}
              {tasteVectorSummary.positiveCount} Attractors
            </span>
          </div>
          <h1 className="font-serif italic text-4xl sm:text-6xl text-nous-text tracking-tight">
            Scry.
          </h1>
          <p className="font-sans text-xs text-nous-subtle max-w-2xl leading-relaxed">
            Synthesizes linked definitions and saved highlights surfacing across your Zines into a live Composite Taste Vector, navigated along the Exposure vs. Concealment dialectic (<code className="font-mono text-[#0D7A53]">::</code>).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto shrink-0">
          <button
            type="button"
            onClick={() => handleSyncGeminiEmbeddings([], { userInitiated: true })}
            disabled={isSyncingEmbeddings}
            className="min-h-[40px] px-4 py-2 rounded-md border border-nous-border bg-nous-surface font-mono text-[10px] uppercase tracking-[0.16em] text-nous-text hover:border-[#109E6C] flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <RefreshCw
              size={12}
              className={`text-[#109E6C] shrink-0 ${
                isSyncingEmbeddings ? 'animate-spin' : ''
              }`}
            />
            <span>
              {isSyncingEmbeddings ? 'Syncing Vectors...' : 'Sync Embeddings'}
            </span>
          </button>
        </div>
      </header>

      {/* ================================================================= */}
      {/* PILLAR 01: CONTEXTUAL INQUIRY (EXPOSURE VS. CONCEALMENT)          */}
      {/* ================================================================= */}
      <section
        data-testid="scry-contextual-inquiry-section"
        className="rounded-md p-5 sm:p-7 space-y-5 border border-nous-border bg-white dark:bg-[#121110]"
      >
        {/* Top Row: Pillar Header & Scope Selector */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-nous-border pb-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-emerald-300 font-semibold">
                01. Contextual Inquiry · Exposure vs. Concealment
              </span>
              <button
                type="button"
                aria-expanded={showColonDefinition}
                onClick={() => setShowColonDefinition(!showColonDefinition)}
                className="text-[10px] font-mono text-nous-subtle underline hover:text-[#109E6C] transition-colors cursor-pointer whitespace-nowrap"
              >
                {showColonDefinition ? 'Hide :: Vector Math' : 'How :: Vector Math Works'}
              </button>
            </div>
            <p className="font-mono text-[10px] text-nous-subtle">
              {contextualQuery.poleCue}
            </p>
          </div>

          <div
            role="group"
            aria-label="Retrieval Scope"
            className="grid grid-cols-3 sm:inline-flex items-stretch sm:items-center gap-1 p-1 rounded-md bg-nous-surface border border-nous-border w-full lg:w-auto"
          >
            {[
              { id: 'web', label: 'Web Archives' },
              { id: 'own_items', label: 'Own Zines & Pocket' },
              { id: 'shadow_memory', label: 'Shadow Memory' },
            ].map((btn) => {
              const active = searchTarget === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSearchTarget(btn.id as 'web' | 'own_items' | 'shadow_memory')}
                  className={`min-h-[36px] flex items-center justify-center px-2.5 sm:px-3 py-1.5 rounded-md font-mono text-[9.5px] sm:text-[10px] uppercase tracking-[0.08em] text-center leading-tight transition-colors sm:whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#141413] text-white dark:bg-[#FAF8F5] dark:text-[#141413] font-semibold'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  {btn.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Handoff Context Banner (when arriving from Dossier or Zine) */}
        {scryInquiry.activeContext && (
          <div
            data-testid="scry-handoff-context-banner"
            className="rounded-md border border-nous-border bg-[#FBF9F5] dark:bg-zinc-900/70 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="space-y-0.5">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#0D7A53] dark:text-emerald-300">
                {scryInquiry.activeContext.origin === 'taste_graph'
                  ? 'Continued from Aesthetic Dossier'
                  : scryInquiry.activeContext.origin === 'project'
                  ? 'Active project context'
                  : 'Contextual inquiry'}
                {scryInquiry.activeContext.relatedNodeLabels.length > 0
                  ? ` · Linked to ${scryInquiry.activeContext.relatedNodeLabels.slice(0, 2).join(', ')}`
                  : ''}
              </p>
              <p className="font-serif italic text-base text-nous-text">
                {scryInquiry.activeContext.label}
              </p>
              {scryInquiry.activeContext.summary && (
                <p className="text-xs text-nous-subtle">{scryInquiry.activeContext.summary}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => scryInquiry.clearContext()}
              className="text-[10px] font-mono uppercase tracking-[0.14em] text-nous-subtle hover:text-nous-text self-start sm:self-center cursor-pointer"
            >
              Clear context
            </button>
          </div>
        )}

        {/* Exposure vs. Concealment Dialectical Axis Selector */}
        <div
          role="radiogroup"
          aria-label="Exposure vs. Concealment axis"
          data-testid="scry-exposure-concealment-axis"
          className="grid grid-cols-1 md:grid-cols-3 gap-2.5"
        >
          {DIALECTIC_POLES.map((pole) => {
            const active = dialecticPole === pole.id;
            return (
              <button
                key={pole.id}
                type="button"
                role="radio"
                aria-checked={active}
                data-testid={`scry-pole-${pole.id}`}
                onClick={() => setDialecticPole(pole.id)}
                className={`p-3 rounded-md border text-left transition-colors cursor-pointer space-y-1 ${
                  active
                    ? 'border-[#0D7A53] bg-[#E6F7F0]/60 dark:bg-emerald-950/40 text-nous-text'
                    : 'border-nous-border bg-[#FBF9F5] dark:bg-zinc-900/50 text-nous-subtle hover:border-nous-text/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-mono text-[10px] uppercase tracking-[0.16em] font-semibold ${
                      active ? 'text-[#0D7A53] dark:text-emerald-300' : 'text-nous-text'
                    }`}
                  >
                    {pole.label}
                  </span>
                  {active && (
                    <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#0D7A53] dark:text-emerald-300">
                      Active Lens
                    </span>
                  )}
                </div>
                <p className="font-serif italic text-xs leading-snug opacity-85">
                  {pole.gloss}
                </p>
              </button>
            );
          })}
        </div>

        {/* Discovery Modes */}
        <ScryDiscoveryModes
          activeMode={scryInquiry.discoveryMode}
          excludedBoundaryCount={scryInquiry.excludedBoundaryLabels.length}
          onSelectMode={(nextMode) => {
            scryInquiry.setDiscoveryMode(nextMode);
            setSelectedMode(mapIntuitionModeToLegacyScryMode(nextMode));
          }}
        />

        {showColonDefinition && (
          <div className="p-4 rounded-md bg-[#FBF9F5] dark:bg-zinc-900 border border-[#109E6C]/40 space-y-1.5 text-xs font-sans text-nous-text leading-relaxed">
            <span className="font-mono text-[9.5px] font-semibold text-[#0D7A53] uppercase tracking-[0.16em] block">
              Dialectical Vector Arithmetic (::) & Exposure / Concealment Steering
            </span>
            <p>
              Joining concepts with <code className="font-mono font-semibold">::</code> projects them into 64-dimensional semantic space alongside your Zine linked definitions and Save-to-Scry highlights. Standard modes evaluate <code className="font-mono">normalize(vec(A) + vec(B) + 0.4·(A⊙B))</code>; Disrupt / Contrast Discovery computes <code className="font-mono">normalize(vec(A) − 0.55·vec(B))</code>.
            </p>
          </div>
        )}

        {/* Vector Input Rows */}
        <div className="space-y-2.5">
          {inputs.map((val, idx) => (
            <div key={idx} className="space-y-1.5">
              {idx > 0 && (
                <div className="flex items-center justify-center py-0.5">
                  <span className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.2em] text-[#0D7A53]">
                    :: Dialectical Vector Join {idx}
                  </span>
                </div>
              )}
              <div className="flex items-center gap-2">
                <span className="w-7 text-left sm:text-center font-mono text-[10px] font-semibold text-nous-subtle tabular-nums shrink-0">
                  V0{idx + 1}
                </span>
                <div className="relative flex-1 min-w-0">
                  <Search
                    size={15}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-nous-subtle pointer-events-none"
                  />
                  <input
                    type="text"
                    aria-label={`Scry Search Vector ${idx + 1}`}
                    value={val}
                    onChange={(e) => {
                      const next = [...inputs];
                      next[idx] = e.target.value;
                      setInputs(next);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleRunScry();
                    }}
                    placeholder={
                      idx === 0
                        ? 'Linked definition, material motif, artist, or architectural inquiry...'
                        : 'Intersecting vector or Exposure / Concealment counterpoint...'
                    }
                    className="w-full rounded-md bg-white dark:bg-zinc-900 border border-nous-border pl-10 pr-4 py-2.5 font-serif text-base sm:text-lg text-nous-text focus:outline-none focus:border-[#109E6C]"
                  />
                </div>
                {inputs.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Remove vector ${idx + 1}`}
                    onClick={() => setInputs(inputs.filter((_, i) => i !== idx))}
                    className="w-9 h-9 flex items-center justify-center rounded-md border border-nous-border hover:border-red-400 text-nous-subtle hover:text-red-600 transition-colors cursor-pointer shrink-0"
                    title="Remove vector"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Vector Action Strip */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setInputs([...inputs, ''])}
              className="px-3.5 py-2 rounded-md border border-dashed border-[#109E6C]/60 bg-white dark:bg-zinc-900 hover:bg-[#E6F7F0]/50 text-[#0D7A53] dark:text-emerald-300 font-mono text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus size={12} className="shrink-0" />
              <span>Add Vector (::)</span>
            </button>

            <button
              type="button"
              onClick={handleSuggestShadowCounterpoint}
              className="px-3.5 py-2 rounded-md border border-nous-border bg-white dark:bg-zinc-900 hover:border-[#109E6C] text-nous-text font-mono text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Wand2 size={12} className="text-[#109E6C] shrink-0" />
              <span>Suggest Counterpoint</span>
            </button>

            <button
              type="button"
              onClick={() =>
                handleSeedStudioFromScry(
                  `Dialectical study on ${contextualQuery.queryString} (${selectedMode}; lens: ${formatDialecticPoleLabel(
                    dialecticPole
                  )}). Ground in tracked Zine linked definitions and measured negative space.`,
                  contextualQuery.queryString
                )
              }
              className="px-3.5 py-2 rounded-md border border-nous-border bg-white dark:bg-zinc-900 hover:border-[#109E6C] text-nous-subtle hover:text-nous-text font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
            >
              <ArrowUpRight size={12} className="text-[#109E6C] shrink-0" />
              <span>Seed Studio</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="scry-deep-research-toggle"
              aria-pressed={scryWorkbench === 'deep_research'}
              onClick={() =>
                setScryWorkbench((prev) =>
                  prev === 'deep_research' ? 'none' : 'deep_research'
                )
              }
              className={`min-h-[40px] px-3.5 py-2 rounded-md border font-mono text-[10px] uppercase tracking-wider font-semibold transition-colors whitespace-nowrap cursor-pointer inline-flex items-center gap-2 ${
                scryWorkbench === 'deep_research'
                  ? 'bg-[#0D7A53] text-white border-[#0D7A53]'
                  : 'border-[#0D7A53]/50 bg-white dark:bg-zinc-900 text-[#0D7A53] dark:text-emerald-300 hover:bg-[#E6F7F0]/60'
              }`}
            >
              <span>Deep Research</span>
              <span aria-hidden="true" className="opacity-35">·</span>
              <ProAtelierBadge
                unlocked={hasAtelierAccess}
                surface={scryWorkbench === 'deep_research' ? 'dark' : 'light'}
                compact
              />
            </button>

            <button
              type="button"
              data-testid="scry-doc-analysis-toggle"
              aria-pressed={scryWorkbench === 'document'}
              onClick={() =>
                setScryWorkbench((prev) => (prev === 'document' ? 'none' : 'document'))
              }
              className={`min-h-[40px] px-3.5 py-2 rounded-md border font-mono text-[10px] uppercase tracking-wider font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                scryWorkbench === 'document'
                  ? 'bg-[#141413] text-white border-[#141413] dark:bg-white dark:text-black'
                  : 'border-nous-border bg-white dark:bg-zinc-900 text-nous-text hover:border-[#0D7A53]'
              }`}
            >
              Analyze Doc
            </button>

            <button
              type="button"
              onClick={() => handleRunScry()}
              disabled={isSearching}
              className="w-full md:w-auto min-h-[42px] px-6 py-2.5 rounded-md bg-[#141413] text-white font-mono text-[10px] font-semibold uppercase tracking-[0.18em] flex items-center justify-center gap-2 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isSearching ? (
                <Loader2 size={14} className="animate-spin text-[#109E6C]" />
              ) : (
                <Compass size={14} className="text-[#109E6C]" />
              )}
              <span>{isSearching ? 'Scrying...' : 'Run Scry Signal'}</span>
            </button>
          </div>
        </div>

        {/* Contextual Inquiry Starters */}
        <div className="pt-2 border-t border-nous-border/70">
          <ScryInquiryStarters
            starters={scryInquiry.initializationPlan.starters}
            isPersonalized={scryInquiry.initializationPlan.isPersonalized}
            onSelectStarter={(starter) => {
              const applied = scryInquiry.applyStarter(starter);
              if (applied.inputs.length > 0) setInputs(applied.inputs);
              setSelectedMode(applied.legacyMode);
            }}
          />
        </div>

        {scryWorkbench === 'deep_research' && (
          <div className="pt-2">
            <DeepResearchPanel
              initialPrompt={contextualQuery.queryString}
              onClose={() => setScryWorkbench('none')}
              onPromoteToStudio={({ prompt: rPrompt, reportText, citations }) => {
                const citLines = citations
                  .slice(0, 6)
                  .map((c) => `- ${c.title}: ${c.uri}`)
                  .join('\n');
                handleSeedStudioFromScry(
                  `${rPrompt}\n\nCited Deep Research Summary:\n${reportText.slice(0, 3200)}${citLines ? `\n\nSources:\n${citLines}` : ''}`,
                  rPrompt.slice(0, 80)
                );
              }}
              onSaveToPocket={async ({ title, reportText, citations }) => {
                const citationLines = citations
                  .slice(0, 8)
                  .map((c) => `- ${c.title}: ${c.uri}`)
                  .join('\n');
                const body = `${reportText.slice(0, 5500)}${citationLines ? `\n\nSources:\n${citationLines}` : ''}`;
                await addToPocket(
                  uid,
                  'script',
                  {
                    scriptHeadline: title,
                    scriptBody: body,
                    prompt: reportText.slice(0, 500),
                    sourceChamber: 'scry',
                    tags: ['Scry Deep Research', 'Cited Dossier'],
                  },
                  { folderId: 'folder_notes', source: 'user_stated', approvalState: 'approved' }
                );
                setArchiveTick((t) => t + 1);
                setStatusMessage(`Saved Deep Research dossier “${title}” to Pocket.`);
              }}
            />
          </div>
        )}

        {scryWorkbench === 'document' && (
          <div className="pt-2">
            <DocumentAnalysisPanel
              compact
              title="Scry Source Document Reader"
              onClose={() => setScryWorkbench('none')}
              onUseInStudio={({ title, promptText }) => {
                handleSeedStudioFromScry(promptText, title);
              }}
              onSaveToPocket={async ({ fileName, title, summary, keyPoints, entities }) => {
                const body = `${summary}\n\nKey Points:\n- ${keyPoints.join('\n- ')}`;
                await addToPocket(
                  uid,
                  'script',
                  {
                    scriptHeadline: `${title} (${fileName})`,
                    scriptBody: body,
                    prompt: summary,
                    sourceChamber: 'scry',
                    tags: ['Scry Document', ...entities.slice(0, 4)],
                  },
                  { folderId: 'folder_notes', source: 'user_stated', approvalState: 'approved' }
                );
                setArchiveTick((t) => t + 1);
                setStatusMessage(`Saved document analysis “${title}” to Pocket.`);
              }}
            />
          </div>
        )}

        {shadowCounterpointRationale && (
          <div className="px-4 py-3 rounded-md bg-[#FBF9F5] dark:bg-zinc-900 border border-[#109E6C]/40 flex items-center justify-between gap-3 text-xs font-serif italic text-nous-text">
            <span>{shadowCounterpointRationale}</span>
            <button
              type="button"
              onClick={() => setShadowCounterpointRationale(null)}
              className="text-nous-subtle hover:text-nous-text shrink-0 p-1 cursor-pointer"
            >
              <X size={13} />
            </button>
          </div>
        )}

        {/* Active Results Return Card */}
        {activeResults && (
          <div className="p-5 rounded-md bg-[#FBF9F5] dark:bg-zinc-900 border border-[#109E6C]/45 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 border-b border-nous-border pb-3">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#0D7A53] dark:text-emerald-400">
                  <span className="font-semibold">Results Return</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {activeResults.resultOrigin === 'live_grounded'
                      ? 'Grounded Web Search'
                      : activeResults.resultOrigin === 'live_model'
                      ? 'Live Synthesis'
                      : activeResults.resultOrigin === 'shadow_memory'
                      ? 'Shadow Memory Recall'
                      : activeResults.resultOrigin === 'own_archive'
                      ? 'Personal Archive Match'
                      : 'Local Archive Synthesis'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums text-nous-subtle">
                    {latestRunFindings.length} Result{latestRunFindings.length === 1 ? '' : 's'}
                  </span>
                </div>
                <h2 className="font-serif italic text-xl sm:text-2xl text-nous-text break-words">
                  “{activeResults.query}”
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  data-testid="scry-promote-to-inquiry-btn"
                  onClick={() => {
                    const existingMatch = archiveCorpus.validatedInquiries.find(
                      (inq) =>
                        inq.status !== 'archived' &&
                        (inq.originalThought.toLowerCase() ===
                          activeResults.query.toLowerCase() ||
                          inq.linkedScryQueries.some(
                            (q) => q.toLowerCase() === activeResults.query.toLowerCase()
                          ))
                    );
                    const promoted = promoteScryResultToInquiry({
                      ownerId: uid,
                      queryText: activeResults.query,
                      mode: activeResults.mode,
                      directAnswer: activeResults.directAnswer,
                      findings: latestRunFindings,
                      existingRecord: existingMatch || null,
                    });
                    upsertLocalValidatedInquiry(promoted, uid);
                    setArchiveTick((t) => t + 1);
                    const obj = toInquiryObject(promoted);
                    const seed = buildStudioSeedFromInquiry(promoted);
                    setPromotedInquiryBanner({
                      id: obj.id,
                      title: obj.title,
                      queryCount: obj.queries.length,
                      evidenceCount: obj.evidence_ids.length,
                      studioSeedPrompt: seed.promptText,
                    });
                    setStatusMessage(
                      existingMatch
                        ? `Extended durable Inquiry (${obj.id}) with ${obj.queries.length} queries and ${obj.evidence_ids.length} evidence items.`
                        : `Promoted Scry search into durable Inquiry (${obj.id}) with ${obj.evidence_ids.length} attached evidence items.`
                    );
                  }}
                  className="px-3 py-1.5 rounded-md border border-[#109E6C] bg-[#109E6C] hover:bg-[#0D7A53] font-mono text-[10px] uppercase tracking-wider text-white cursor-pointer whitespace-nowrap transition-colors"
                >
                  Promote to Inquiry
                </button>
                {activeResults.searchTarget !== 'web' && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchTarget('web');
                      handleRunScry(activeResults.query, activeResults.mode, 'web');
                    }}
                    className="px-3 py-1.5 rounded-md border border-nous-border bg-white dark:bg-zinc-800 hover:border-[#109E6C] font-mono text-[10px] uppercase tracking-wider text-nous-text cursor-pointer whitespace-nowrap"
                  >
                    Search Web Too
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setActiveResults(null);
                    setScryAnalysisOutput(null);
                  }}
                  aria-label="Close results summary"
                  className="p-1.5 text-nous-subtle hover:text-nous-text cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
            </div>

            {promotedInquiryBanner && (
              <div
                data-testid="scry-promoted-inquiry-banner"
                className="px-3.5 py-2.5 rounded-md border border-[#109E6C]/40 bg-[#E6F7F0]/70 dark:bg-emerald-950/30 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#0D7A53] dark:text-emerald-300 font-semibold">
                    Durable Inquiry Object · {promotedInquiryBanner.id}
                  </span>
                  <span className="font-mono text-[10px] text-nous-subtle ml-2 tabular-nums">
                    {promotedInquiryBanner.queryCount} quer
                    {promotedInquiryBanner.queryCount === 1 ? 'y' : 'ies'} ·{' '}
                    {promotedInquiryBanner.evidenceCount} evidence
                  </span>
                </div>
                {onSeedStudioPrompt && (
                  <button
                    type="button"
                    data-testid="scry-promoted-seed-studio-btn"
                    onClick={() => onSeedStudioPrompt(promotedInquiryBanner.studioSeedPrompt)}
                    className="font-mono text-[10px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-300 underline cursor-pointer whitespace-nowrap"
                  >
                    Open in Studio
                  </button>
                )}
              </div>
            )}

            <p className="font-sans text-sm text-nous-text leading-relaxed max-w-3xl">
              {activeResults.directAnswer}
            </p>

            {activeResults.keyTakeaways.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <span className="block font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle">
                  Key Takeaways
                </span>
                <ol className="space-y-1.5">
                  {activeResults.keyTakeaways.slice(0, 3).map((point, idx) => (
                    <li
                      key={idx}
                      className="flex items-baseline gap-2.5 font-sans text-xs text-nous-text leading-relaxed"
                    >
                      <span className="font-mono text-[10px] font-semibold text-[#0D7A53] dark:text-emerald-400 tabular-nums shrink-0">
                        0{idx + 1}.
                      </span>
                      <span>{point}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {activeResults.groundedSources.length > 0 && (
              <div className="pt-3 border-t border-nous-border/70 space-y-1.5">
                <span className="block font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle">
                  Verified Web Sources ({activeResults.groundedSources.length})
                </span>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                  {activeResults.groundedSources.map((src, idx) => (
                    <a
                      key={src.uri + idx}
                      href={src.uri}
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono text-[11px] text-[#0D7A53] dark:text-emerald-400 hover:underline flex items-center gap-1 max-w-xs"
                    >
                      <span className="truncate">{src.title}</span>
                      <ExternalLink size={11} className="shrink-0" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {!activeResults && scryAnalysisOutput && (
          <div className="p-4 rounded-md bg-[#FBF9F5] dark:bg-zinc-900 border border-[#109E6C]/40 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#0D7A53] font-semibold">
                Results Summary ({searchTarget.replace('_', ' ')})
              </span>
              <button
                type="button"
                onClick={() => setScryAnalysisOutput(null)}
                className="text-xs text-nous-subtle hover:text-nous-text cursor-pointer"
              >
                <X size={13} />
              </button>
            </div>
            <p className="font-sans text-sm text-nous-text leading-relaxed">
              {scryAnalysisOutput}
            </p>
          </div>
        )}

        {/* Recent Inquiry Palimpsest Trail */}
        {inquiryHistory.length > 0 && (
          <div className="pt-3 border-t border-nous-border/70 space-y-2">
            <div className="flex items-center justify-between text-[9.5px] font-mono uppercase tracking-[0.16em] text-nous-subtle">
              <span>Inquiry Trail ({inquiryHistory.length})</span>
              <span>Click to Restore</span>
            </div>
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {inquiryHistory.slice(0, 6).map((inq, idx) => (
                <button
                  key={inq.id}
                  type="button"
                  onClick={() => {
                    setInputs(inq.inputs.length > 0 ? inq.inputs : [inq.query]);
                    setSelectedMode(inq.mode);
                    setSearchTarget(inq.searchTarget);
                    handleRunScry(inq.query, inq.mode, inq.searchTarget);
                  }}
                  className="px-3 py-1.5 rounded-md border border-nous-border bg-white dark:bg-zinc-900 hover:border-[#109E6C] text-left flex items-center gap-2 shrink-0 cursor-pointer transition-colors"
                >
                  <span className="font-mono text-[9px] font-semibold text-[#0D7A53] tabular-nums">
                    #{inquiryHistory.length - idx}
                  </span>
                  <span className="font-serif italic text-xs text-nous-text truncate max-w-[180px]">
                    {inq.query}
                  </span>
                  <span className="font-mono text-[8.5px] uppercase tracking-wider text-nous-subtle">
                    {inq.mode}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {statusMessage && (
        <div
          role="status"
          className="px-4 py-3 rounded-md bg-[#E6F7F0] dark:bg-emerald-950/40 border border-[#109E6C]/40 text-[#0D7A53] dark:text-emerald-300 font-sans text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <span className="min-w-0 break-words">{statusMessage}</span>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {lastProviderFailure && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setSearchTarget('own_items');
                    handleRunScry(contextualQuery.queryString, selectedMode, 'own_items');
                  }}
                  className="min-h-[34px] px-3 py-1 rounded-md border border-[#109E6C]/50 bg-nous-surface text-nous-text font-mono text-[9.5px] uppercase tracking-wider hover:border-[#109E6C] cursor-pointer whitespace-nowrap"
                >
                  Search Own Archive
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSearchTarget('shadow_memory');
                    handleRunScry(
                      contextualQuery.queryString,
                      'Shadow Memory',
                      'shadow_memory'
                    );
                  }}
                  className="min-h-[34px] px-3 py-1 rounded-md border border-[#109E6C]/50 bg-nous-surface text-nous-text font-mono text-[9.5px] uppercase tracking-wider hover:border-[#109E6C] cursor-pointer whitespace-nowrap"
                >
                  Try Shadow Memory
                </button>
              </>
            )}
            <button
              type="button"
              aria-label="Dismiss status message"
              onClick={() => {
                setStatusMessage(null);
                setLastProviderFailure(false);
              }}
              className="w-7 h-7 rounded-md flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 shrink-0 cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* EDITORIAL TWO-COLUMN SPREAD: PILLARS 02 & 03 (LEFT) | 04 (RIGHT)  */}
      {/* ================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
        {/* LEFT COLUMN (5 COLS): PILLAR 02 (CENTROID + TRACKED DEFINITIONS) & PILLAR 03 (CLUSTERS) */}
        <aside className="lg:col-span-5 space-y-6">
          {/* PILLAR 02: COMPOSITE TASTE VECTOR CENTROID + TRACKED ZINE LINKED DEFINITIONS */}
          <section
            data-testid="scry-composite-centroid-section"
            className="rounded-md border border-nous-border bg-white dark:bg-[#121110] p-5 sm:p-6 space-y-5"
          >
            <div className="flex items-start justify-between gap-2 border-b border-nous-border pb-3.5">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.18em] text-[#0D7A53] dark:text-emerald-300 font-semibold">
                  <Cpu size={13} />
                  <span>02. Composite Taste Vector Centroid</span>
                </div>
                <p
                  className="font-mono text-[9.5px] text-nous-subtle"
                  data-testid="scry-vector-model-label"
                >
                  {tasteVectorSummary.modelId} ·{' '}
                  {tasteVectorSummary.embeddingOrigin === 'gemini_neural'
                    ? 'Neural'
                    : 'Local Index'}
                </p>
                {tasteVectorSummary.lineageSignalsCount && (
                  <p className="font-mono text-[9.5px] text-nous-subtle/85 tabular-nums">
                    {tasteVectorSummary.lineageSignalsCount.linkedDefinitions ?? 0} linked definitions ·{' '}
                    {tasteVectorSummary.lineageSignalsCount.savedHighlights ?? 0} saved highlights ·{' '}
                    {tasteVectorSummary.lineageSignalsCount.tombstones} tombstones ·{' '}
                    {tasteVectorSummary.lineageSignalsCount.tasteDecisions} decisions
                  </p>
                )}
              </div>
              <span
                data-testid="scry-ledger-persistence-badge"
                className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle tabular-nums shrink-0"
              >
                {cloudLedgerSynced ? 'Cloud Synced' : 'Local'}
              </span>
            </div>

            {/* Interactive Composite Taste Vector Centroid Radar */}
            <ScryCentroidRadarChart
              centroidPreview={tasteVectorSummary.centroidPreview}
              positiveCount={tasteVectorSummary.positiveCount}
              negativeCount={tasteVectorSummary.negativeCount}
              trackedDefinitions={
                filteredTrackedDefinitions.length >= 3
                  ? filteredTrackedDefinitions
                  : trackedDefinitions
              }
              selectedVectorId={selectedRadarVectorId}
              onSelectVectorId={setSelectedRadarVectorId}
              onInjectVector={handleInjectKeywordIntoVectors}
            />

            {/* Exposure vs. Concealment Balance Meter */}
            <div
              data-testid="scry-exposure-concealment-balance"
              className="p-3.5 rounded-md bg-[#FBF9F5] dark:bg-zinc-900/70 border border-nous-border space-y-2"
            >
              <div className="flex items-center justify-between gap-2 font-mono text-[9.5px] uppercase tracking-[0.14em]">
                <span className="text-nous-subtle">Exposure vs. Concealment Balance</span>
                <span className="text-[#0D7A53] dark:text-emerald-300 font-semibold">
                  {exposureConcealmentSummary.label}
                </span>
              </div>
              <div className="h-2 w-full rounded-sm bg-zinc-200 dark:bg-zinc-800 overflow-hidden flex">
                <div
                  className="h-full bg-[#0D7A53] transition-all duration-300"
                  style={{ width: `${exposureRatioPct}%` }}
                  title={`Exposure: ${exposureConcealmentSummary.exposureCount}`}
                />
                <div
                  className="h-full bg-[#141413] dark:bg-zinc-400 transition-all duration-300"
                  style={{ width: `${100 - exposureRatioPct}%` }}
                  title={`Concealment: ${exposureConcealmentSummary.concealmentCount}`}
                />
              </div>
              <div className="flex items-center justify-between font-mono text-[9px] text-nous-subtle tabular-nums">
                <span>Exposure ({exposureConcealmentSummary.exposureCount})</span>
                <span>Balanced ({exposureConcealmentSummary.balancedCount})</span>
                <span>Concealment ({exposureConcealmentSummary.concealmentCount})</span>
              </div>
            </div>

            {/* Tracked Zine Vectors & Linked Definitions Ledger */}
            <div
              data-testid="scry-tracked-definitions-ledger"
              className="space-y-3 pt-1 border-t border-nous-border"
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-nous-text font-semibold">
                    <BookOpen size={12} className="text-[#0D7A53]" />
                    <span>Tracked Zine Vectors & Linked Definitions</span>
                  </div>
                  <span className="font-mono text-[9.5px] text-nous-subtle tabular-nums">
                    {trackedDefinitions.length} tracked
                  </span>
                </div>
                <p className="font-sans text-[11px] text-nous-subtle leading-relaxed">
                  Composite of linked inline definitions, <code className="font-mono">*star-tags</code>, and Save-to-Scry excerpts surfacing across your Zines.
                </p>

                {/* Filter Tabs */}
                <div className="grid grid-cols-3 gap-1 p-1 rounded-md bg-[#F7F4EE] dark:bg-zinc-900 border border-nous-border">
                  {[
                    { id: 'all', label: `All (${trackedDefinitions.length})` },
                    { id: 'definitions', label: `Definitions (${definitionOnlyCount})` },
                    { id: 'highlights', label: `Saved (${savedTrackedCount})` },
                  ].map((tab) => {
                    const active = trackedFilter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() =>
                          setTrackedFilter(tab.id as 'all' | 'definitions' | 'highlights')
                        }
                        className={`py-1.5 px-2 rounded-md font-mono text-[9px] uppercase tracking-wider transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-white dark:bg-zinc-800 text-nous-text font-semibold'
                            : 'text-nous-subtle hover:text-nous-text'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {filteredTrackedDefinitions.length === 0 ? (
                <div className="p-4 rounded-md border border-dashed border-nous-border bg-[#FBF9F5] dark:bg-zinc-900/40 text-xs text-nous-subtle space-y-1">
                  <p className="font-serif italic text-sm text-nous-text">
                    No tracked definitions in this view yet.
                  </p>
                  <p>
                    Highlight any passage or open a linked margin definition inside a Zine and choose <strong>Save to Scry</strong> to anchor it here.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                  {filteredTrackedDefinitions.map((vec) => {
                    const isRadarSelected = selectedRadarVectorId === vec.id;
                    return (
                      <div
                        key={vec.id}
                        data-testid="scry-tracked-definition-item"
                        onMouseEnter={() => setSelectedRadarVectorId(vec.id)}
                        onClick={() => setSelectedRadarVectorId(vec.id)}
                        className={`p-3 rounded-md bg-[#FBF9F5] dark:bg-zinc-900/60 border transition-colors space-y-1.5 ${
                          isRadarSelected
                            ? 'border-[#0D7A53] ring-1 ring-[#0D7A53]/25 dark:border-emerald-400/80'
                            : 'border-nous-border hover:border-[#109E6C]/60'
                        }`}
                      >
                      <div className="flex items-baseline justify-between gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            handleInjectKeywordIntoVectors(vec.term, 'replace_primary')
                          }
                          className="font-serif italic text-base text-nous-text hover:text-[#0D7A53] text-left leading-snug cursor-pointer"
                          title={`Set "${vec.term}" as Vector 01`}
                        >
                          {vec.term}
                        </button>
                        <span className="font-mono text-[9.5px] text-[#0D7A53] dark:text-emerald-400 tabular-nums shrink-0 font-semibold">
                          {vec.tasteAffinity}%
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono text-[9px] uppercase tracking-[0.12em] text-nous-subtle tabular-nums">
                        <span className="text-nous-text font-semibold">{vec.kind}</span>
                        {vec.savedToScry && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#0D7A53] dark:text-emerald-300 font-semibold">
                              Saved to Scry
                            </span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>{formatDialecticPoleLabel(vec.dialecticPole)}</span>
                        {vec.occurrenceCount > 1 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{vec.occurrenceCount}×</span>
                          </>
                        )}
                      </div>

                      <p className="font-serif text-xs text-nous-subtle leading-relaxed line-clamp-3">
                        {vec.definition}
                      </p>

                      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-nous-border/60">
                        <span className="font-mono text-[9px] text-nous-subtle truncate">
                          {vec.sourceZineTitles.length > 0
                            ? vec.sourceZineTitles.slice(0, 2).join(' · ')
                            : 'Scry Archive'}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleInjectKeywordIntoVectors(vec.term, 'replace_primary');
                            }}
                            className="px-2 py-0.5 rounded-md border border-nous-border bg-white dark:bg-zinc-900 hover:border-[#109E6C] font-mono text-[8.5px] uppercase tracking-wider text-nous-text whitespace-nowrap cursor-pointer"
                          >
                            Set V01
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleInjectKeywordIntoVectors(vec.term, 'append_join');
                            }}
                            className="px-2 py-0.5 rounded-md bg-[#E6F7F0] dark:bg-emerald-950/60 hover:bg-[#109E6C] text-[#0D7A53] dark:text-emerald-300 hover:text-white font-mono text-[8.5px] font-semibold uppercase tracking-wider whitespace-nowrap cursor-pointer transition-colors"
                          >
                            + :: Join
                          </button>
                        </div>
                      </div>
                    </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Interpretable Dimension Provenance */}
            {tasteVectorSummary.dimensionProvenance &&
              tasteVectorSummary.dimensionProvenance.length > 0 && (
                <div
                  data-testid="scry-dimension-provenance"
                  className="space-y-2.5 pt-3 border-t border-nous-border"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.15em] text-nous-subtle">
                      Interpretable Dimension Provenance
                    </span>
                    <span className="font-mono text-[9px] text-nous-subtle tabular-nums">
                      {archiveCorpus.tasteEvents.length} events
                    </span>
                  </div>
                  <div className="space-y-2">
                    {tasteVectorSummary.dimensionProvenance.slice(0, 4).map((dim) => (
                      <div key={dim.id} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-sans font-medium text-nous-text truncate">
                            {dim.label}
                          </span>
                          <span className="font-mono text-[9px] text-nous-subtle tabular-nums shrink-0">
                            {dim.observationCount} obs ·{' '}
                            <strong className="text-[#0D7A53] dark:text-emerald-400">
                              {dim.score.toFixed(2)}
                            </strong>
                          </span>
                        </div>
                        <div className="h-1 w-full rounded-sm bg-nous-base overflow-hidden">
                          <div
                            className="h-full bg-[#109E6C]"
                            style={{ width: `${Math.round(dim.score * 100)}%` }}
                          />
                        </div>
                        {dim.contributingFragments.length > 0 && (
                          <p className="font-mono text-[9px] text-nous-subtle/85 truncate">
                            From: {dim.contributingFragments.join(' · ')}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

            {/* Collapsible Positive Attractors & Negative Repulsors */}
            <div className="pt-2 border-t border-nous-border">
              <button
                type="button"
                aria-expanded={showVectorPoles}
                onClick={() => setShowVectorPoles((v) => !v)}
                className="w-full flex items-center justify-between font-mono text-[9.5px] uppercase tracking-[0.15em] text-nous-subtle hover:text-nous-text cursor-pointer"
              >
                <span>
                  Vector Poles (+{tasteVectorSummary.topAttractors.length} / −
                  {tasteVectorSummary.topRepulsors.length})
                </span>
                {showVectorPoles ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
              </button>

              {showVectorPoles && (
                <div className="mt-3 space-y-3 text-xs">
                  <div className="space-y-1">
                    <span className="block font-mono text-[9px] uppercase tracking-wider text-[#0D7A53]">
                      Positive Vector Attractors
                    </span>
                    {tasteVectorSummary.topAttractors.map((node) => (
                      <div
                        key={node.id}
                        className="flex items-center justify-between gap-2 text-[11px] font-sans text-nous-text"
                      >
                        <span className="truncate">{node.label}</span>
                        <span className="font-mono text-[9px] text-[#0D7A53] tabular-nums shrink-0">
                          +{node.weight.toFixed(2)} · {node.sourceType.replace(/_/g, ' ')}
                        </span>
                      </div>
                    ))}
                  </div>

                  {tasteVectorSummary.topRepulsors.length > 0 && (
                    <div className="pt-2 border-t border-nous-border space-y-1">
                      <span className="block font-mono text-[9px] uppercase tracking-wider text-red-600 dark:text-red-400">
                        Negative Repulsion Poles
                      </span>
                      {tasteVectorSummary.topRepulsors.map((node) => (
                        <div
                          key={node.id}
                          className="flex items-center justify-between gap-2 text-[11px] font-sans text-nous-subtle"
                        >
                          <span className="truncate">{node.label}</span>
                          <span className="font-mono text-[9px] text-red-600 dark:text-red-400 tabular-nums shrink-0">
                            {node.weight.toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* PILLAR 03: EMERGENT ZINE THEME CLUSTERS (GROUNDED IN LINKED DEFINITIONS) */}
          <section
            data-testid="scry-emergent-clusters-section"
            className="rounded-md border border-nous-border bg-white dark:bg-[#121110] p-5 sm:p-6 space-y-4"
          >
            <div className="space-y-1 border-b border-nous-border pb-3.5">
              <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.18em] text-[#0D7A53] dark:text-emerald-300 font-semibold">
                <Layers size={13} />
                <span>03. Emergent Zine Theme Clusters</span>
              </div>
              <p className="font-sans text-[11px] text-nous-subtle">
                Co-occurring constellations synthesized from your Zine linked definitions, saved highlights, and Pocket specimens.
              </p>
            </div>

            <div className="space-y-3">
              {emergentThemeClusters.map((cluster) => (
                <div
                  key={cluster.id}
                  data-testid="scry-theme-cluster-card"
                  className="p-4 rounded-md bg-[#FBF9F5] dark:bg-zinc-900/60 border border-nous-border space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-serif italic text-lg text-nous-text leading-snug">
                        {cluster.title}
                      </h3>
                      <p className="font-sans text-xs text-nous-subtle mt-0.5">
                        {cluster.subtitle}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="block font-mono text-[10px] font-semibold text-[#0D7A53] dark:text-emerald-400 tabular-nums">
                        {cluster.resonanceScore}% Match
                      </span>
                      {cluster.dialecticPole && (
                        <span className="block font-mono text-[8.5px] uppercase tracking-wider text-nous-subtle">
                          {formatDialecticPoleLabel(cluster.dialecticPole)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Linked Definitions Surfacing Inside This Cluster */}
                  {cluster.linkedDefinitions && cluster.linkedDefinitions.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-nous-border/70">
                      <span className="block font-mono text-[9px] uppercase tracking-[0.14em] text-nous-subtle">
                        Linked Definitions in Cluster
                      </span>
                      <div className="space-y-1.5">
                        {cluster.linkedDefinitions.slice(0, 3).map((def) => (
                          <div
                            key={def.id}
                            className="text-xs leading-snug flex flex-col gap-0.5"
                          >
                            <div className="flex items-baseline justify-between gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  handleInjectKeywordIntoVectors(def.term, 'append_join')
                                }
                                className="font-serif italic text-sm text-nous-text underline decoration-nous-border hover:decoration-[#109E6C] hover:text-[#0D7A53] text-left cursor-pointer"
                              >
                                {def.term}
                              </button>
                              <span className="font-mono text-[8.5px] uppercase tracking-wider text-nous-subtle shrink-0">
                                {def.kind}
                              </span>
                            </div>
                            <p className="font-sans text-[11px] text-nous-subtle line-clamp-2">
                              {def.definition}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Unboxed motif list */}
                  <div className="text-[10px] font-mono text-nous-text leading-relaxed">
                    {cluster.keywords.map((kw, i) => (
                      <React.Fragment key={kw}>
                        {i > 0 && <span className="mx-1.5 text-nous-subtle">·</span>}
                        <button
                          type="button"
                          onClick={() =>
                            handleInjectKeywordIntoVectors(kw, 'append_join')
                          }
                          className="underline decoration-nous-border hover:decoration-[#109E6C] hover:text-[#109E6C] cursor-pointer"
                        >
                          {kw}
                        </button>
                      </React.Fragment>
                    ))}
                  </div>

                  <div className="text-[9.5px] font-mono text-nous-subtle tabular-nums">
                    <span>Provenance: {cluster.sourceZineTitles.join(' / ')}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{cluster.pocketCount} refs</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-nous-border/70">
                    <button
                      type="button"
                      onClick={() => {
                        setInputs([
                          cluster.dialecticalPair[0],
                          cluster.dialecticalPair[1],
                        ]);
                        handleRunScry(
                          `${cluster.dialecticalPair[0]} :: ${cluster.dialecticalPair[1]}`,
                          selectedMode
                        );
                      }}
                      className="px-3 py-1.5 rounded-md bg-white dark:bg-zinc-900 border border-nous-border hover:border-[#109E6C] font-mono text-[9.5px] uppercase tracking-wider text-nous-text flex items-center gap-1 whitespace-nowrap cursor-pointer"
                    >
                      <Compass size={11} className="text-[#109E6C]" />
                      <span>Collide Pair in ::</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleSeedStudioFromScry(
                          cluster.suggestedSeedPrompt,
                          cluster.title
                        )
                      }
                      className="px-3 py-1.5 rounded-md bg-[#141413] text-white font-mono text-[9.5px] uppercase tracking-wider flex items-center gap-1 whitespace-nowrap cursor-pointer hover:opacity-90"
                    >
                      <ArrowUpRight size={11} className="text-[#109E6C]" />
                      <span>Seed Zine in Studio</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </aside>

        {/* RIGHT COLUMN (7 COLS): PILLAR 04 (SCRY RESULTS & REFERENCE FINDINGS) */}
        <section
          data-testid="scry-results-findings-section"
          className="lg:col-span-7 space-y-5"
        >
          <div className="flex flex-col gap-3 border-b border-nous-border pb-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="block font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[#0D7A53] dark:text-emerald-300">
                  04. Scry Results & Reference Findings
                </span>
                <span className="font-sans text-xs text-nous-subtle">
                  {resultsTab === 'latest' && latestRunFindings.length > 0
                    ? `Showing ${latestRunFindings.length} result${latestRunFindings.length === 1 ? '' : 's'} for “${activeResults?.query}”.`
                    : resultsTab === 'saved_highlights'
                    ? `Showing ${savedHighlightFindings.length} Zine highlight${savedHighlightFindings.length === 1 ? '' : 's'} & linked definition${savedHighlightFindings.length === 1 ? '' : 's'} saved to Scry.`
                    : `Showing ${scoredFindings.length} saved findings ranked against your Composite Taste Vector.`}
                </span>
              </div>

              {/* 3-Way Switcher: Latest Run | Saved Highlights & Definitions | All Saved */}
              <div className="flex flex-wrap items-center gap-1 p-1 rounded-md bg-[#F7F4EE] dark:bg-zinc-900 border border-nous-border self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setResultsTab('latest')}
                  disabled={latestRunFindings.length === 0}
                  className={`px-2.5 py-1.5 rounded-md font-mono text-[9.5px] uppercase tracking-wider transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 ${
                    resultsTab === 'latest' && latestRunFindings.length > 0
                      ? 'bg-[#109E6C] text-white font-semibold'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  Latest ({latestRunFindings.length})
                </button>
                <button
                  type="button"
                  data-testid="scry-tab-saved-highlights"
                  onClick={() => setResultsTab('saved_highlights')}
                  className={`px-2.5 py-1.5 rounded-md font-mono text-[9.5px] uppercase tracking-wider transition-colors whitespace-nowrap cursor-pointer ${
                    resultsTab === 'saved_highlights'
                      ? 'bg-[#141413] text-white dark:bg-[#FAF8F5] dark:text-[#141413] font-semibold'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  Saved Highlights ({savedHighlightFindings.length})
                </button>
                <button
                  type="button"
                  onClick={() => setResultsTab('archive')}
                  className={`px-2.5 py-1.5 rounded-md font-mono text-[9.5px] uppercase tracking-wider transition-colors whitespace-nowrap cursor-pointer ${
                    resultsTab === 'archive' ||
                    (resultsTab === 'latest' && latestRunFindings.length === 0)
                      ? 'bg-white dark:bg-zinc-800 text-nous-text font-semibold'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  All Saved ({scoredFindings.length})
                </button>
              </div>
            </div>

            {/* Sort Controls */}
            {(resultsTab !== 'latest' || latestRunFindings.length === 0) && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[10px] text-nous-subtle">
                  Sort findings by:
                </span>
                <div className="flex items-center gap-1 p-1 rounded-md bg-[#F7F4EE] dark:bg-zinc-900 border border-nous-border">
                  {[
                    { id: 'alignment', label: 'Query Match' },
                    { id: 'taste', label: 'Taste Resonance' },
                    { id: 'tension', label: 'Dialectical Tension' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setFindingSortBy(opt.id as 'alignment' | 'taste' | 'tension')
                      }
                      className={`px-2.5 py-1 rounded-md font-mono text-[9px] uppercase tracking-wider transition-colors whitespace-nowrap cursor-pointer ${
                        findingSortBy === opt.id
                          ? 'bg-white dark:bg-zinc-800 text-nous-text font-semibold'
                          : 'text-nous-subtle hover:text-nous-text'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {displayedFindings.length === 0 ? (
            <div className="rounded-md border border-dashed border-nous-border bg-[#FBF9F5] dark:bg-zinc-900/50 p-8 text-center space-y-2">
              <p className="font-serif italic text-lg text-nous-text">
                {resultsTab === 'saved_highlights'
                  ? 'No Zine highlights or linked definitions saved to Scry yet.'
                  : 'No Scry findings yet.'}
              </p>
              <p className="font-sans text-xs text-nous-subtle max-w-md mx-auto">
                {resultsTab === 'saved_highlights'
                  ? 'Highlight any passage inside a Zine—or open an inline linked definition margin note—and click Save to Scry to track it as a live vector.'
                  : 'Enter a contextual inquiry above and run Scry to return grounded cultural references, personal archive hits, or Shadow Memory matches.'}
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {displayedFindings.map((finding, idx) => {
                const isInLatestRun = Boolean(
                  activeResults?.findingIds.includes(finding.id)
                );
                const evidence = describeScryFindingEvidence(
                  finding,
                  isInLatestRun ? activeResults?.resultOrigin : null
                );
                const isApproved = evidence.approvalStateKind === 'approved';
                const isRejected = evidence.approvalStateKind === 'rejected';
                const isSavedFromZine =
                  finding.savedKind === 'highlight' ||
                  finding.savedKind === 'linked_definition';
                const isEvidenceOpen = Boolean(inspectedFindingIds[finding.id]);
                const rankNum = String(idx + 1).padStart(2, '0');

                return (
                  <article
                    key={finding.id}
                    data-testid="scry-finding-card"
                    className={`min-w-0 w-full overflow-hidden rounded-md border bg-white dark:bg-[#121110] p-5 sm:p-6 space-y-4 transition-colors ${
                      isApproved
                        ? 'border-[#109E6C]'
                        : isRejected
                        ? 'border-nous-border opacity-70'
                        : 'border-nous-border'
                    }`}
                  >
                    {/* Header: Tabular Monospace Metadata Row (Zero Pill Clutter) */}
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle tabular-nums">
                          <span className="font-semibold text-[#0D7A53] dark:text-emerald-400">
                            {rankNum}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="text-nous-text font-semibold">
                            {isSavedFromZine
                              ? finding.savedKind === 'highlight'
                                ? 'Saved Zine Highlight'
                                : 'Saved Linked Definition'
                              : evidence.retrievalMethodLabel}
                          </span>
                          {finding.dialecticPole && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{formatDialecticPoleLabel(finding.dialecticPole)}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              isApproved
                                ? 'text-[#0D7A53] dark:text-emerald-300 font-semibold'
                                : isRejected
                                ? 'text-red-600 dark:text-red-400 font-semibold'
                                : ''
                            }
                          >
                            {evidence.approvalStateLabel}
                          </span>
                        </div>

                        <h3 className="font-serif italic text-2xl text-nous-text leading-snug break-words">
                          {finding.title}
                        </h3>
                        <p className="font-mono text-[10.5px] text-nous-subtle break-words">
                          {finding.sourceZineTitle
                            ? `From Zine: ${finding.sourceZineTitle} · ${finding.category}`
                            : `${finding.creatorOrEra} · ${finding.category}`}
                        </p>
                      </div>

                      <div className="flex sm:flex-col items-start sm:items-end justify-between gap-1 shrink-0">
                        <span
                          title={evidence.similarityNotice}
                          className="font-mono text-[10.5px] tabular-nums text-[#0D7A53] dark:text-emerald-400 font-semibold"
                        >
                          Match {finding.queryAlignmentScore ?? 84}% · Taste{' '}
                          {finding.tasteResonanceScore ?? 82}%
                        </span>
                        <span className="font-mono text-[9.5px] text-nous-subtle">
                          {formatScryTagHandle(finding.title)}
                        </span>
                      </div>
                    </div>

                    {/* Saved Zine Excerpt or Linked Definition Block */}
                    {isSavedFromZine &&
                      (finding.savedHighlightExcerpt || finding.linkedDefinition) && (
                        <div className="p-3.5 rounded-md bg-[#FBF9F5] dark:bg-zinc-900/70 border border-nous-border space-y-1">
                          <span className="block font-mono text-[9px] uppercase tracking-[0.16em] text-[#0D7A53] dark:text-emerald-400 font-semibold">
                            {finding.savedKind === 'highlight'
                              ? 'Highlighted Excerpt Tracked in Centroid'
                              : 'Linked Definition Tracked in Centroid'}
                          </span>
                          <p className="font-serif italic text-[15px] text-nous-text leading-relaxed">
                            “{finding.savedHighlightExcerpt || finding.linkedDefinition}”
                          </p>
                        </div>
                      )}

                    {/* Concise "Why this appeared" */}
                    {(() => {
                      const why = explainWhyScryResultAppeared({
                        finding,
                        mode: mapLegacyScryModeToIntuitionMode(selectedMode),
                        activeContext: scryInquiry.activeContext,
                      });
                      return (
                        <div
                          data-testid="scry-why-this-appeared"
                          className="px-3.5 py-2.5 rounded-md border border-nous-border/80 bg-[#FBF9F5] dark:bg-zinc-900/40 text-xs space-y-1"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle">
                            <span>Why this appeared</span>
                            <span>{why.epistemicLabel}</span>
                          </div>
                          <p className="text-nous-text/90 leading-relaxed">{why.summary}</p>
                          {why.boundarySafeNote && (
                            <p className="font-mono text-[9.5px] text-nous-subtle">
                              {why.boundarySafeNote}
                            </p>
                          )}
                        </div>
                      );
                    })()}

                    {/* Source Link + Evidence Toggle */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono pt-0.5 min-w-0">
                      <a
                        href={finding.sourceUri}
                        target={finding.sourceUri?.startsWith('#') ? undefined : '_blank'}
                        rel={finding.sourceUri?.startsWith('#') ? undefined : 'noreferrer'}
                        className="text-[#0D7A53] dark:text-emerald-400 font-medium hover:underline flex items-center gap-1 min-w-0"
                      >
                        <span className="truncate">Source: {finding.sourceTitle}</span>
                        {!finding.sourceUri?.startsWith('#') && (
                          <ExternalLink size={11} className="shrink-0" />
                        )}
                      </a>

                      <button
                        type="button"
                        data-testid="scry-inspect-evidence-btn"
                        aria-expanded={isEvidenceOpen}
                        onClick={() => toggleEvidenceInspector(finding.id)}
                        className="min-h-[36px] px-3 py-1 rounded-md border border-nous-border bg-nous-base hover:border-[#109E6C] text-nous-text font-mono text-[9.5px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                      >
                        <Eye size={12} className="text-[#109E6C]" />
                        <span>{isEvidenceOpen ? 'Hide Evidence' : 'Inspect Evidence'}</span>
                        {isEvidenceOpen ? (
                          <ChevronUp size={12} />
                        ) : (
                          <ChevronDown size={12} />
                        )}
                      </button>
                    </div>

                    {/* Evidence Inspector */}
                    {isEvidenceOpen && (
                      <div
                        data-testid="scry-evidence-inspector"
                        className="space-y-3 pt-2 border-t border-nous-border/70"
                      >
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                          <div className="p-3.5 rounded-md bg-nous-base border border-nous-border space-y-1.5 min-w-0">
                            <span className="block font-mono text-[9px] font-semibold uppercase tracking-[0.16em] text-[#0D7A53] dark:text-emerald-400">
                              {evidence.evidencePanelTitle}
                            </span>
                            <p className="font-sans text-xs text-nous-text leading-relaxed break-words">
                              {finding.retrievedEvidence}
                            </p>
                          </div>

                          <div className="p-3.5 rounded-md bg-nous-base/60 border border-dashed border-nous-border space-y-1.5 min-w-0">
                            <span className="block font-mono text-[9px] uppercase tracking-[0.16em] text-nous-subtle">
                              Editorial Hypothesis
                            </span>
                            <p className="font-serif italic text-sm text-nous-subtle leading-relaxed break-words">
                              {finding.modelInterpretation}
                            </p>
                          </div>
                        </div>

                        {finding.matchedZineKeywords &&
                          finding.matchedZineKeywords.length > 0 && (
                            <p className="text-[10px] font-mono text-nous-subtle">
                              Archive Echoes: {finding.matchedZineKeywords.slice(0, 4).join(' · ')}
                            </p>
                          )}
                      </div>
                    )}

                    {/* Action Bar */}
                    <div className="pt-3.5 border-t border-nous-border flex flex-wrap items-center justify-between gap-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleApproveFinding(finding)}
                          className={`min-h-[36px] py-1.5 px-3 rounded-md font-mono text-[10px] uppercase tracking-wider font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                            isApproved
                              ? 'bg-[#109E6C] text-white'
                              : 'bg-[#E6F7F0] dark:bg-emerald-950/60 text-[#0D7A53] dark:text-emerald-300 border border-[#109E6C]/50 hover:bg-[#109E6C] hover:text-white'
                          }`}
                        >
                          <Check size={12} className="shrink-0" />
                          <span>{isApproved ? 'Approved' : 'Approve'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleRejectFinding(finding)}
                          className="min-h-[36px] py-1.5 px-3 rounded-md border border-nous-border hover:border-red-400 text-nous-subtle hover:text-red-600 font-mono text-[10px] uppercase tracking-wider flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <X size={12} className="shrink-0" />
                          <span>Dismiss</span>
                        </button>

                        <DestinationControls
                          canonicalObjectId={finding.id}
                          sourceType="scry_finding"
                          sourceChamber="scry"
                          title={finding.title}
                          subtitle={[finding.category, finding.creatorOrEra]
                            .filter(Boolean)
                            .join(' · ')}
                          summary={
                            finding.linkedDefinition ||
                            finding.savedHighlightExcerpt ||
                            finding.relevanceSummary ||
                            finding.retrievedEvidence ||
                            finding.modelInterpretation
                          }
                          imageUrl={finding.visualPreviewUrl}
                          tags={
                            [
                              finding.category,
                              ...(finding.matchedZineKeywords?.slice(0, 3) || []),
                            ].filter(Boolean) as string[]
                          }
                          visibility="private"
                          publicationAuthorized={false}
                          variant="inline"
                          showLabels
                          size="md"
                          uid={uid}
                          onStateChange={(st) =>
                            setSavedPocketIds((prev) => ({
                              ...prev,
                              [finding.id]: st.inPocket,
                            }))
                          }
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleAddFindingToTailorLineage(finding)}
                          disabled={savedTailorIds[finding.id]}
                          className="min-h-[36px] py-1 px-2.5 rounded-md border border-nous-border bg-nous-base hover:border-[#109E6C] text-nous-text font-mono text-[9.5px] uppercase tracking-wider flex items-center gap-1 whitespace-nowrap cursor-pointer"
                        >
                          {savedTailorIds[finding.id] ? (
                            <Check size={10} className="text-[#109E6C]" />
                          ) : (
                            <Plus size={10} className="text-[#109E6C]" />
                          )}
                          <span>{savedTailorIds[finding.id] ? 'In Tailor' : 'Tailor'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            handleInjectKeywordIntoVectors(finding.title, 'append_join')
                          }
                          className="min-h-[36px] py-1 px-2.5 rounded-md border border-nous-border bg-nous-base hover:border-[#109E6C] text-nous-text font-mono text-[9.5px] uppercase tracking-wider flex items-center gap-1 whitespace-nowrap cursor-pointer"
                        >
                          <Compass size={10} className="text-[#109E6C]" />
                          <span>+ :: Join</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleBindFindingTagToStudio(finding)}
                          className="min-h-[36px] py-1 px-2.5 rounded-md border border-[#109E6C]/50 bg-[#E6F7F0] dark:bg-emerald-950/60 text-[#0D7A53] dark:text-emerald-300 font-mono text-[9.5px] font-semibold uppercase tracking-wider flex items-center gap-1 whitespace-nowrap cursor-pointer hover:bg-[#109E6C] hover:text-white transition-colors"
                        >
                          <Sparkles size={10} />
                          <span>{evidence.bindActionLabel}</span>
                        </button>

                        <button
                          type="button"
                          data-testid="scry-share-9x16-btn"
                          onClick={() =>
                            openSocialShareCard9x16(
                              buildScrySocialShareSpec({
                                ...finding,
                                provenanceLabel: evidence.evidenceStatusLabel,
                              })
                            )
                          }
                          className="min-h-[36px] py-1 px-2.5 rounded-md border border-nous-border bg-[#FAF8F5] dark:bg-zinc-900 text-nous-text hover:border-[#109E6C] font-mono text-[9.5px] uppercase tracking-wider flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
                          title="Generate 9:16 Social Share Card"
                        >
                          <Smartphone size={11} />
                          <span>9:16 Card</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            handleSeedStudioFromScry(
                              `Editorial study anchored in ${finding.title} (${finding.creatorOrEra}) ${formatScryTagHandle(
                                finding.title
                              )}: ${
                                finding.linkedDefinition ||
                                finding.savedHighlightExcerpt ||
                                finding.retrievedEvidence
                              }`,
                              finding.title
                            )
                          }
                          className="min-h-[36px] py-1 px-3 rounded-md bg-[#141413] dark:bg-[#109E6C] text-white font-mono text-[9.5px] uppercase tracking-wider flex items-center gap-1 whitespace-nowrap cursor-pointer hover:opacity-90"
                        >
                          <ArrowUpRight size={11} />
                          <span>Seed Studio</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </ChamberInterior>
  );
};

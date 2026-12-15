import { ChamberInterior } from './ChamberInterior';
import React, { useState, useEffect, useMemo } from 'react';
import {
  PocketItem,
  ResearchFinding,
  ScryDiscoveryMode,
  ScryGroundedSource,
  ScryKeywordCadence,
  ScryResultOrigin,
  TasteDecision,
  TasteEventRecord,
  ValidatedInquiryRecord,
  VisualDirective,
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
  fetchCommunityZines,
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
  getProsceniumPublicZines,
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
import { buildDefaultVisualDirectives } from '../utils/zineLogic';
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
  notifyScryFindingsUpdated,
  queueScryLineageForTailor,
} from '../utils/scryLineageBridge';
import { describeScryFindingEvidence } from '../utils/interiorContinuity';
import { DestinationControls } from './DestinationControls';
import { DocumentAnalysisPanel } from './DocumentAnalysisPanel';
import { DeepResearchPanel } from './DeepResearchPanel';
import { ProAtelierBadge, useProAtelierAccess } from './ProAtelierCue';
import { ScryArchetypeTracker } from './ScryArchetypeTracker';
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
  BarChart3,
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Cpu,
  ExternalLink,
  Eye,
  Layers,
  Loader2,
  Network,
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

const SCRY_MODES: {
  id: ScryDiscoveryMode;
  label: string;
  description: string;
}[] = [
  {
    id: 'Direct Search',
    label: 'Direct Search',
    description: 'Explicit topic, artist, movement, medium, or era.',
  },
  {
    id: 'Visual Similarity',
    label: 'Visual Similarity',
    description: 'Works sharing palette, composition, texture, or silhouette.',
  },
  {
    id: 'Historical Lineage',
    label: 'Historical Lineage',
    description: 'Precursors, influences, and descendants of a selected reference.',
  },
  {
    id: 'Contrast Discovery',
    label: 'Contrast Discovery',
    description: 'Productive counterpoints that challenge your active habits.',
  },
  {
    id: 'Shadow Memory',
    label: 'Shadow Memory',
    description: 'Overlooked motifs from earlier saved Pocket items and drafts.',
  },
  {
    id: 'Curiosity Exploration',
    label: 'Curiosity Exploration',
    description: 'Adjacent territories outside your core profile without overwriting it.',
  },
];

interface ScryChamberProps {
  initialQuery?: string;
  incomingContext?: ScryInquiryContext | null;
  onOpenTasteGraph?: () => void;
  onSeedStudioPrompt?: (promptText: string) => void;
}

export const ScryChamber: React.FC<ScryChamberProps> = ({
  initialQuery = '',
  incomingContext = null,
  onOpenTasteGraph,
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
  const [showColonDefinition, setShowColonDefinition] = useState(false);
  const combinedQuery = inputs.filter((i) => i.trim()).join(' :: ');

  const [selectedMode, setSelectedMode] = useState<ScryDiscoveryMode>(() =>
    mapIntuitionModeToLegacyScryMode(scryInquiry.initializationPlan.recommendedMode)
  );
  const [findings, setFindings] = useState<ResearchFinding[]>(() =>
    getLocalScryFindings(uid)
  );
  const [directives, setDirectives] = useState<VisualDirective[]>(() =>
    buildDefaultVisualDirectives()
  );
  const [isSearching, setIsSearching] = useState(false);
  const [savedPocketIds, setSavedPocketIds] = useState<Record<string, boolean>>({});
  const [savedTailorIds, setSavedTailorIds] = useState<Record<string, boolean>>({});
  const [approvedDirectiveCodes, setApprovedDirectiveCodes] = useState<
    Record<string, boolean>
  >({});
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
  const [resultsTab, setResultsTab] = useState<'latest' | 'archive'>('archive');
  const [cloudZines, setCloudZines] = useState<ZineMetadata[]>([]);
  const [communityZines, setCommunityZines] = useState<ZineMetadata[]>(() =>
    getProsceniumPublicZines()
  );
  const [isLoadingCommunityZines, setIsLoadingCommunityZines] = useState(false);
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
  const [scryWorkbench, setScryWorkbench] = useState<'none' | 'deep_research' | 'document'>('none');
  const { hasAtelierAccess } = useProAtelierAccess();

  // Telemetry & Vector State
  const [cadenceFilter, setCadenceFilter] = useState<
    'all' | ScryKeywordCadence
  >('all');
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

  // Hydrate live Firestore Zines, Pocket, Five-Gesture Taste Ledger, Validated Inquiries, & Durable Neural Embeddings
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

  const refreshCommunityArchetypes = React.useCallback(async () => {
    setIsLoadingCommunityZines(true);
    try {
      const remote = await fetchCommunityZines(60).catch(() => [] as ZineMetadata[]);
      const localPublic = getProsceniumPublicZines();
      const merged = new Map<string, ZineMetadata>();
      for (const z of localPublic) {
        if (z?.id) merged.set(z.id, z);
      }
      for (const z of Array.isArray(remote) ? remote : []) {
        if (z?.id) merged.set(z.id, z);
      }
      setCommunityZines(Array.from(merged.values()));
    } finally {
      setIsLoadingCommunityZines(false);
    }
  }, []);

  useEffect(() => {
    refreshCommunityArchetypes().catch(() => {});
  }, [refreshCommunityArchetypes]);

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

  // Load unified user archive corpus (Firestore + localArchive + cross-chamber Shadow Memory sources)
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

  // Compute Composite Taste Vector & Active Query Vector
  const tasteVectorSummary = useMemo(() => {
    return computeCompositeTasteVector({
      zines: archiveCorpus.zines,
      pocket: archiveCorpus.pocket,
      anchors: archiveCorpus.anchors,
      scryFindings: findings,
      tasteDecisions: archiveCorpus.tasteDecisions,
      tasteVersions: archiveCorpus.tasteVersions,
      queryInputs: inputs,
      mode: selectedMode,
      customVectors,
      hasNeuralEmbeddings,
    });
  }, [
    archiveCorpus,
    findings,
    inputs,
    selectedMode,
    customVectors,
    hasNeuralEmbeddings,
  ]);

  // Extract Scry Keyword Frequency Telemetry from Zines, Pocket & Anchors
  const keywordTelemetry = useMemo(() => {
    return extractScryKeywordTelemetry({
      zines: archiveCorpus.zines,
      pocket: archiveCorpus.pocket,
      anchors: archiveCorpus.anchors,
      scryFindings: findings,
      compositeVector: tasteVectorSummary.centroidVector,
    });
  }, [archiveCorpus, findings, tasteVectorSummary.centroidVector]);

  const filteredKeywords = useMemo(() => {
    if (cadenceFilter === 'all') return keywordTelemetry;
    return keywordTelemetry.filter((k) => k.cadence === cadenceFilter);
  }, [keywordTelemetry, cadenceFilter]);

  const maxKeywordCount = useMemo(() => {
    return Math.max(1, ...keywordTelemetry.map((k) => k.count));
  }, [keywordTelemetry]);

  // Synthesize Emergent Theme Clusters across Zines & Pocket
  const emergentThemeClusters = useMemo(() => {
    return synthesizeEmergentThemeClusters({
      keywords: keywordTelemetry,
      zines: archiveCorpus.zines,
      pocket: archiveCorpus.pocket,
      compositeVector: tasteVectorSummary.centroidVector,
    });
  }, [
    keywordTelemetry,
    archiveCorpus.zines,
    archiveCorpus.pocket,
    tasteVectorSummary.centroidVector,
  ]);

  // Score and rank findings using cosine similarity against Composite Taste Vector & Query Vector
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

  // Separate Latest Run findings (exact order from current run) vs Saved Archive findings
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
        : scoredFindings;
    if (scryInquiry.discoveryMode === 'disrupt' || selectedMode === 'Contrast Discovery') {
      return filterFindingsAgainstBoundaries(base, scryInquiry.excludedBoundaryLabels);
    }
    return base;
  }, [
    resultsTab,
    latestRunFindings,
    scoredFindings,
    scryInquiry.discoveryMode,
    scryInquiry.excludedBoundaryLabels,
    selectedMode,
  ]);

  // Sync Gemini Embeddings (gemini-embedding-2) for active query, zine tombstone documents, decisions & top findings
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
      const decisionNotes = archiveCorpus.tasteDecisions
        .slice(0, 4)
        .map((d) => [d.note, d.targetType, d.decision].filter(Boolean).join(' ').trim())
        .filter(Boolean);
      const validatedInquiryDocs = archiveCorpus.validatedInquiries
        .filter((inq) => inq.status !== 'archived')
        .slice(0, 6)
        .map((inq) =>
          [
            inq.title,
            inq.structuredAssessment?.coreThesis,
            ...(inq.structuredAssessment?.aestheticDimensions || []),
          ]
            .filter(Boolean)
            .join(' ')
            .trim()
        )
        .filter(Boolean);
      const textsToEmbed = [
        ...inputs.filter(Boolean),
        ...extraTexts,
        ...zineDocs,
        ...decisionNotes,
        ...validatedInquiryDocs,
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
    const targetQuery = (customQuery ?? combinedQuery).trim();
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
        ].slice(0, 24);
        setFindings(merged);
        saveLocalScryFindings(merged, uid);
        notifyScryFindingsUpdated(uid);
        if (bundle.directives.length > 0) {
          setDirectives(bundle.directives);
        }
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
        ].slice(0, 24);
        setFindings(merged);
        saveLocalScryFindings(merged, uid);
        notifyScryFindingsUpdated(uid);
        if (res.directives.length > 0) {
          setDirectives(res.directives);
        }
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
        'External Scry provider could not complete this request. Your saved references remain ranked locally, and Own Archive / Shadow Memory retrieval remains available.'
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
      retrievedEvidence: finding.retrievedEvidence,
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
      `Approved “${finding.title}” — added +1.15 positive attractor weight to your Taste Vector and anchored to your Taste Graph.`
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
      `Rejected “${finding.title}” — applied −0.85 negative repulsion weight to your Composite Taste Vector and excluded from Tailor lineage.`
    );
  };

  const handleAddFindingToTailorLineage = (finding: ResearchFinding) => {
    queueScryLineageForTailor(uid, finding.title);
    setSavedTailorIds((prev) => ({ ...prev, [finding.id]: true }));
    setStatusMessage(
      `Added “${finding.title}” to Tailor Cultural Lineage (Section 06).`
    );
  };

  const handleSaveFindingToPocket = async (finding: ResearchFinding) => {
    await addToPocket(
      uid,
      'image',
      {
        imageUrl: finding.visualPreviewUrl,
        prompt: `${finding.title} (${finding.creatorOrEra}) — ${finding.retrievedEvidence}`,
        aspectRatio: '3:4',
      },
      {
        folderId: 'folder_exhibitions',
        source: 'user_stated',
        approvalState: 'approved',
      }
    );
    setSavedPocketIds((prev) => ({ ...prev, [finding.id]: true }));
    setArchiveTick((t) => t + 1);
  };

  const handleApproveDirective = (dir: VisualDirective) => {
    const now = Date.now();
    const existingAnchors = getLocalAnchors(uid);
    saveLocalAnchors(
      [
        {
          id: `anc_dir_${dir.numberCode}_${now}`,
          ownerId: uid,
          createdAt: now,
          updatedAt: now,
          schemaVersion: 1,
          source: 'user_stated',
          approvalState: 'approved',
          visibility: 'private',
          label: dir.title,
          anchorType: 'visual_motif',
          description: dir.directiveQuote.replace(/^“|”$/g, ''),
          linkedZineIds: [],
          linkedAssetIds: [`scry_dir_${dir.numberCode}`],
          usageCount: 1,
        },
        ...existingAnchors,
      ],
      uid
    );
    setApprovedDirectiveCodes((prev) => ({ ...prev, [dir.numberCode]: true }));
    setArchiveTick((t) => t + 1);
    setStatusMessage(
      `Approved Visual Directive “${dir.numberCode}. ${dir.title}” as an active Semantic Anchor.`
    );
  };

  return (
    <ChamberInterior chamber="scry" className="w-full max-w-7xl mx-auto px-4 sm:px-6 md:px-12 py-6 sm:py-9 lg:py-11 space-y-8 lg:space-y-10 overflow-x-hidden">
      {/* Chamber Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-nous-border pb-6">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono uppercase tracking-[0.2em] text-[#0D7A53] dark:text-emerald-300">
            <span>CHAMBER 03 · OBSERVATORY · CULTURAL DISCOVERY & ARCHIVE INTELLIGENCE</span>
            <span aria-hidden="true">·</span>
            <span className="text-nous-subtle tabular-nums">
              {archiveCorpus.zines.length} Zines Indexed ·{' '}
              {archiveCorpus.validatedInquiries.length} Validated Inquiries ·{' '}
              {tasteVectorSummary.positiveCount} Vector Attractors
            </span>
          </div>
          <h1 className="font-serif italic text-4xl sm:text-6xl text-nous-text tracking-tight">
            Scry.
          </h1>
          <p className="font-sans text-xs text-nous-subtle max-w-2xl leading-relaxed">
            Inspect cultural lineages, recurring archive motifs, and dialectical intersections (<code className="font-mono text-[#0D7A53]">::</code>). Retrieval method, local archive matches, deterministic classification, and unapproved model interpretation remain explicitly separated.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto shrink-0">
          <button
            type="button"
            onClick={() => handleSyncGeminiEmbeddings([], { userInitiated: true })}
            disabled={isSyncingEmbeddings}
            className="min-h-[44px] px-4 py-2.5 rounded-full border border-nous-border bg-nous-surface font-mono text-[10px] uppercase tracking-[0.16em] text-nous-text hover:border-[#109E6C] flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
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

          {onOpenTasteGraph && (
            <button
              type="button"
              onClick={onOpenTasteGraph}
              className="min-h-[44px] px-4 py-2.5 rounded-full border border-nous-border bg-nous-surface font-sans text-[10px] font-semibold uppercase tracking-[0.18em] text-nous-text hover:border-[#109E6C] flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Network size={13} className="text-[#109E6C] shrink-0" />
              <span>Inspect in Taste Graph</span>
            </button>
          )}
        </div>
      </header>

      {/* Observatory Provenance & Retrieval Honesty Strip */}
      <div
        data-testid="scry-observatory-status"
        className="paper-card rounded-2xl border border-nous-border/80 bg-nous-surface/90 px-5 sm:px-6 py-3.5 sm:py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
      >
        <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-nous-subtle tabular-nums">
          <span className="px-2.5 py-0.5 rounded-full bg-nous-base border border-nous-border text-nous-text font-semibold uppercase tracking-[0.14em]">
            {searchTarget === 'web'
              ? 'Scope: Web Archives'
              : searchTarget === 'own_items'
              ? 'Scope: Own Zines & Pocket'
              : 'Scope: Shadow Memory'}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {hasNeuralEmbeddings
              ? 'Neural vector index synced'
              : 'Local deterministic vector index active'}
          </span>
          <span aria-hidden="true">·</span>
          <span>Saved findings stored on this device</span>
        </div>
        <p className="font-sans text-[11px] text-nous-subtle">
          Embedding similarity scores rank relevance only and are never verified research. Local archive retrieval remains available even if external search fails.
        </p>
      </div>

      {/* CONTEXTUAL HANDOFF & DISCOVERY ORIENTATION (Resonate / Bridge / Disrupt) */}
      {scryInquiry.activeContext && (
        <div
          data-testid="scry-handoff-context-banner"
          className="border border-current/20 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="space-y-1">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#0D7A53] dark:text-emerald-300">
              {scryInquiry.activeContext.origin === 'taste_graph'
                ? 'Continued from Taste Graph'
                : scryInquiry.activeContext.origin === 'project'
                ? 'Active project context'
                : 'Contextual inquiry'}
              {scryInquiry.activeContext.relatedNodeLabels.length > 0
                ? ` · Linked to ${scryInquiry.activeContext.relatedNodeLabels.slice(0, 2).join(', ')}`
                : ''}
            </p>
            <p className="font-serif text-base text-nous-text">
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

      <ScryDiscoveryModes
        activeMode={scryInquiry.discoveryMode}
        excludedBoundaryCount={scryInquiry.excludedBoundaryLabels.length}
        onSelectMode={(nextMode) => {
          scryInquiry.setDiscoveryMode(nextMode);
          setSelectedMode(mapIntuitionModeToLegacyScryMode(nextMode));
        }}
      />

      <ScryInquiryStarters
        starters={scryInquiry.initializationPlan.starters}
        isPersonalized={scryInquiry.initializationPlan.isPersonalized}
        onSelectStarter={(starter) => {
          const applied = scryInquiry.applyStarter(starter);
          if (applied.inputs.length > 0) setInputs(applied.inputs);
          setSelectedMode(applied.legacyMode);
        }}
      />

      {/* 1. UNIFIED DIALECTICAL CONSOLE (INPUT :: INPUT + 6 Discovery Modes) */}
      <section className="porcelain-card rounded-3xl p-5 sm:p-7 space-y-5 border border-nous-border/80 bg-white dark:bg-[#121110] shadow-md">
        {/* Top Row: Console Title, :: Definition Toggle, and Scope Selector */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-nous-border pb-4">
          <div className="flex flex-wrap items-baseline justify-between sm:justify-start gap-x-3 gap-y-1">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53] font-semibold">
              01. Dialectical Vector Console <span className="whitespace-nowrap">(Input :: Input)</span>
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

          <div
            role="group"
            aria-label="Retrieval Scope"
            className="grid grid-cols-3 sm:inline-flex items-stretch sm:items-center gap-1 p-1 rounded-2xl sm:rounded-full bg-nous-surface border border-nous-border w-full lg:w-auto"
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
                  onClick={() => setSearchTarget(btn.id as any)}
                  className={`min-h-[38px] flex items-center justify-center px-2 sm:px-3.5 py-2 sm:py-1.5 rounded-xl sm:rounded-full font-mono text-[9px] sm:text-[10px] uppercase tracking-[0.06em] sm:tracking-wider text-center leading-tight transition-all sm:whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#109E6C] text-white font-semibold shadow-2xs'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  {btn.label}
                </button>
              );
            })}
          </div>
        </div>

        {showColonDefinition && (
          <div className="p-4 rounded-2xl bg-[#E6F7F0]/70 dark:bg-zinc-800 border border-[#109E6C]/40 space-y-1.5 text-xs font-sans text-nous-text leading-relaxed">
            <span className="font-mono text-[9px] font-bold text-[#0D7A53] uppercase tracking-wider block">
              Dialectical Vector Arithmetic (`::`) & Embedding Bridge
            </span>
            <p>
              Joining two or more concepts with <code className="font-mono font-bold">::</code> computes a combined semantic embedding vector in 64-dimensional projected space. In standard modes, Scry evaluates <code className="font-mono">normalize(vec(A) + vec(B) + 0.4·(A⊙B))</code> to surface references at the intersection of both worlds. In <em>Contrast Discovery</em> mode, it computes <code className="font-mono">normalize(vec(A) − 0.55·vec(B))</code> to isolate productive counterpoints.
            </p>
          </div>
        )}

        {/* Vector Input Rows */}
        <div className="space-y-2.5">
          {inputs.map((val, idx) => (
            <div key={idx} className="space-y-1.5">
              {idx > 0 && (
                <div className="flex items-center justify-center py-0.5">
                  <span className="font-mono text-[9.5px] sm:text-[10px] font-semibold uppercase tracking-[0.2em] text-[#0D7A53]">
                    :: Dialectical Vector Join {idx}
                  </span>
                </div>
              )}
              <div className="flex items-center gap-2">
                <span className="w-6 sm:w-8 text-left sm:text-center font-mono text-[10px] font-semibold text-nous-subtle tabular-nums shrink-0">
                  V0{idx + 1}
                </span>
                <div className="relative flex-1 min-w-0">
                  <Search
                    size={15}
                    className="absolute left-3.5 sm:left-4 top-1/2 -translate-y-1/2 text-nous-subtle pointer-events-none"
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
                        ? 'Primary concept, artist, architectural movement, or material...'
                        : 'Intersecting motif or dialectical counterpoint...'
                    }
                    className="w-full rounded-2xl sm:rounded-full bg-white dark:bg-zinc-800 border border-nous-border pl-10 sm:pl-11 pr-4 sm:pr-5 py-2.5 sm:py-3 font-serif text-[15px] sm:text-lg text-nous-text focus:outline-none focus:border-[#109E6C]"
                  />
                </div>
                {inputs.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Remove vector ${idx + 1}`}
                    onClick={() => setInputs(inputs.filter((_, i) => i !== idx))}
                    className="w-9 h-9 flex items-center justify-center rounded-full border border-nous-border hover:border-red-400 text-nous-subtle hover:text-red-600 transition-colors cursor-pointer shrink-0"
                    title="Remove vector"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Vector Action Strip: Add Vector, Auto-Suggest Shadow Counterpoint, Seed Studio, Run Scry */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 sm:gap-3 pt-1">
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setInputs([...inputs, ''])}
              className="px-3 sm:px-4 py-2.5 sm:py-2 rounded-xl sm:rounded-full border border-dashed border-[#109E6C]/60 bg-white dark:bg-zinc-800 hover:bg-[#E6F7F0]/50 text-[#0D7A53] dark:text-emerald-300 font-mono text-[9.5px] sm:text-[10px] font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all whitespace-nowrap cursor-pointer"
            >
              <Plus size={12} className="shrink-0" />
              <span>
                Add Vector <span className="hidden sm:inline">(:: Input)</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                handleSeedStudioFromScry(
                  `Dialectical study on ${combinedQuery} (${selectedMode}). Incorporate verified material provenance and measured negative space.`,
                  combinedQuery
                )
              }
              className="px-3 sm:px-4 py-2.5 sm:py-2 rounded-xl sm:rounded-full border border-nous-border bg-white dark:bg-zinc-800 hover:border-[#109E6C] text-nous-subtle hover:text-nous-text font-mono text-[9.5px] sm:text-[10px] uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all whitespace-nowrap cursor-pointer sm:order-3"
            >
              <ArrowUpRight size={12} className="text-[#109E6C] shrink-0" />
              <span>
                Seed <span className="hidden sm:inline">Zine Prompt in </span>Studio
              </span>
            </button>

            <button
              type="button"
              onClick={handleSuggestShadowCounterpoint}
              className="col-span-2 sm:col-span-1 px-3.5 sm:px-4 py-2.5 sm:py-2 rounded-xl sm:rounded-full border border-nous-border bg-white dark:bg-zinc-800 hover:border-[#109E6C] text-nous-text font-mono text-[9.5px] sm:text-[10px] font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all whitespace-nowrap cursor-pointer sm:order-2"
            >
              <Wand2 size={12} className="text-[#109E6C] shrink-0" />
              <span>Suggest :: Shadow Counterpoint</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="scry-deep-research-toggle"
              aria-pressed={scryWorkbench === 'deep_research'}
              onClick={() =>
                setScryWorkbench((prev) => (prev === 'deep_research' ? 'none' : 'deep_research'))
              }
              className={`min-h-[42px] px-4 py-2 rounded-2xl sm:rounded-full border font-mono text-[10px] uppercase tracking-wider font-semibold transition-all whitespace-nowrap cursor-pointer inline-flex items-center gap-2 ${
                scryWorkbench === 'deep_research'
                  ? 'bg-[#0D7A53] text-white border-[#0D7A53]'
                  : 'border-[#0D7A53]/50 bg-white dark:bg-zinc-800 text-[#0D7A53] dark:text-emerald-300 hover:bg-[#E6F7F0]/60'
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
              className={`min-h-[42px] px-4 py-2 rounded-2xl sm:rounded-full border font-mono text-[10px] uppercase tracking-wider font-semibold transition-all whitespace-nowrap cursor-pointer ${
                scryWorkbench === 'document'
                  ? 'bg-[#141413] text-white border-[#141413] dark:bg-white dark:text-black'
                  : 'border-nous-border bg-white dark:bg-zinc-800 text-nous-text hover:border-[#0D7A53]'
              }`}
            >
              Analyze Doc
            </button>

            <button
              type="button"
              onClick={() => handleRunScry()}
              disabled={isSearching}
              className="w-full md:w-auto min-h-[44px] sm:min-h-[42px] px-6 sm:px-7 py-2.5 sm:py-3 rounded-2xl sm:rounded-full bg-[#141413] text-white font-sans text-[10px] font-semibold uppercase tracking-[0.2em] flex items-center justify-center gap-2 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
            >
              {isSearching ? (
                <Loader2 size={14} className="animate-spin text-[#109E6C]" />
              ) : (
                <Compass size={14} className="text-[#109E6C]" />
              )}
              <span>
                {isSearching ? 'Scrying Archives...' : 'Run Scry Signal'}
              </span>
            </button>
          </div>
        </div>

        {scryWorkbench === 'deep_research' && (
          <div className="pt-2">
            <DeepResearchPanel
              initialPrompt={combinedQuery}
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
          <div className="px-4 py-3 rounded-2xl bg-white dark:bg-zinc-800/90 border border-[#109E6C]/40 flex items-center justify-between gap-3 text-xs font-serif italic text-nous-text">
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

        {/* 6 Discovery Modes Integrated Strip */}
        <div className="pt-3 border-t border-nous-border space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[10px] font-mono text-nous-subtle">
            <span className="uppercase tracking-[0.18em]">
              Discovery Mode & Active Vector Equation
            </span>
            <span className="text-[#0D7A53] dark:text-emerald-400 truncate max-w-full sm:max-w-xl">
              {tasteVectorSummary.formulaExpression}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {SCRY_MODES.map((m) => {
              const active = selectedMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedMode(m.id)}
                  className={`min-w-0 p-2.5 sm:p-3 rounded-2xl border text-left transition-all flex flex-col justify-between gap-1 cursor-pointer ${
                    active
                      ? 'bg-[#E6F7F0] dark:bg-emerald-950/70 text-[#0D7A53] dark:text-emerald-300 border-[#109E6C] shadow-2xs font-semibold'
                      : 'bg-nous-surface border-nous-border text-nous-text hover:border-nous-text/50'
                  }`}
                >
                  <span className="font-sans text-[9.5px] sm:text-[10px] font-semibold uppercase tracking-[0.1em] truncate">
                    {m.label}
                  </span>
                  <span className="font-serif italic text-[11px] sm:text-xs opacity-80 leading-tight line-clamp-2">
                    {m.description}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {activeResults && (
          <div className="p-5 sm:p-6 rounded-2xl bg-[#FBF9F5] dark:bg-zinc-900 border border-[#109E6C]/45 space-y-4">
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
                      : 'Offline Fallback'}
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
                        (inq.originalThought.toLowerCase() === activeResults.query.toLowerCase() ||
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
                  className="px-3 py-1.5 rounded-lg border border-[#109E6C] bg-[#109E6C] hover:bg-[#0D7A53] font-mono text-[10px] uppercase tracking-wider text-white cursor-pointer whitespace-nowrap transition-colors"
                >
                  Promote to Inquiry
                </button>
                {activeResults.resultOrigin === 'local_fallback' && (
                  <button
                    type="button"
                    onClick={() => handleRunScry(activeResults.query, activeResults.mode, 'shadow_memory')}
                    className="px-3 py-1.5 rounded-lg border border-nous-border bg-white dark:bg-zinc-800 hover:border-[#109E6C] font-mono text-[10px] uppercase tracking-wider text-nous-text cursor-pointer whitespace-nowrap"
                  >
                    Try Shadow Memory
                  </button>
                )}
                {activeResults.searchTarget !== 'web' && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchTarget('web');
                      handleRunScry(activeResults.query, activeResults.mode, 'web');
                    }}
                    className="px-3 py-1.5 rounded-lg border border-nous-border bg-white dark:bg-zinc-800 hover:border-[#109E6C] font-mono text-[10px] uppercase tracking-wider text-nous-text cursor-pointer whitespace-nowrap"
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
                className="px-3.5 py-2.5 rounded-[12px] border border-[#109E6C]/40 bg-[#E6F7F0]/70 dark:bg-emerald-950/30 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#0D7A53] dark:text-emerald-300 font-semibold">
                    Durable Inquiry Object · {promotedInquiryBanner.id}
                  </span>
                  <span className="font-mono text-[10px] text-nous-subtle ml-2 tabular-nums">
                    {promotedInquiryBanner.queryCount} quer{promotedInquiryBanner.queryCount === 1 ? 'y' : 'ies'} · {promotedInquiryBanner.evidenceCount} evidence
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

            {/* Direct Answer */}
            <p className="font-sans text-sm text-nous-text leading-relaxed max-w-3xl">
              {activeResults.directAnswer}
            </p>

            {/* Key Takeaways */}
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

            {/* Verified Web Grounding Sources */}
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
          <div className="p-4 rounded-2xl bg-[#E6F7F0] dark:bg-zinc-800/80 border border-[#109E6C]/40 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#0D7A53] font-semibold">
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

        {/* Scry Inquiry Palimpsest Trail */}
        {inquiryHistory.length > 0 && (
          <div className="pt-3 border-t border-nous-border/70 space-y-2">
            <div className="flex items-center justify-between text-[9px] font-mono uppercase tracking-[0.18em] text-nous-subtle">
              <span>Scry Inquiry Palimpsest Trail ({inquiryHistory.length})</span>
              <span>Click to Restore Vector State</span>
            </div>
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {inquiryHistory.slice(0, 6).map((inq, idx) => (
                <button
                  key={inq.id}
                  type="button"
                  onClick={() => {
                    setInputs(
                      inq.inputs.length > 0 ? inq.inputs : [inq.query]
                    );
                    setSelectedMode(inq.mode);
                    setSearchTarget(inq.searchTarget);
                    handleRunScry(inq.query, inq.mode, inq.searchTarget);
                  }}
                  className="px-3 py-1.5 rounded-full border border-nous-border bg-white dark:bg-zinc-800 hover:border-[#109E6C] text-left flex items-center gap-2 shrink-0 cursor-pointer transition-all"
                >
                  <span className="font-mono text-[8.5px] font-bold text-[#0D7A53]">
                    #{inquiryHistory.length - idx}
                  </span>
                  <span className="font-serif italic text-xs text-nous-text truncate max-w-[180px]">
                    {inq.query}
                  </span>
                  <span className="font-mono text-[8px] uppercase tracking-wider text-nous-subtle">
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
          className="px-5 py-3.5 rounded-2xl bg-[#E6F7F0] dark:bg-emerald-950/40 border border-[#109E6C]/40 text-[#0D7A53] dark:text-emerald-300 font-sans text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <span className="min-w-0 break-words">{statusMessage}</span>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {lastProviderFailure && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setSearchTarget('own_items');
                    handleRunScry(combinedQuery, selectedMode, 'own_items');
                  }}
                  className="min-h-[38px] px-3 py-1.5 rounded-full border border-[#109E6C]/50 bg-nous-surface text-nous-text font-mono text-[9.5px] uppercase tracking-wider hover:border-[#109E6C] cursor-pointer whitespace-nowrap"
                >
                  Search Own Archive
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSearchTarget('shadow_memory');
                    handleRunScry(combinedQuery, 'Shadow Memory', 'shadow_memory');
                  }}
                  className="min-h-[38px] px-3 py-1.5 rounded-full border border-[#109E6C]/50 bg-nous-surface text-nous-text font-mono text-[9.5px] uppercase tracking-wider hover:border-[#109E6C] cursor-pointer whitespace-nowrap"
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
              className="min-h-[38px] min-w-[38px] rounded-full flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 shrink-0 cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* 2. TWO-COLUMN TELEMETRY & FINDINGS WORKBENCH */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
        {/* LEFT RAIL (5 Cols): Zine Archetype Tracker, Keyword Frequency Graph, Emergent Themes, and Composite Taste Vector */}
        <aside className="lg:col-span-5 space-y-6">
          {/* Panel 02: Zine Archetype Tracker */}
          <ScryArchetypeTracker
            personalZines={archiveCorpus.zines}
            communityZines={communityZines}
            currentUid={uid}
            isLoadingCommunity={isLoadingCommunityZines}
            onRefreshCommunity={refreshCommunityArchetypes}
            onInjectArchetypeVector={(archetypeName, mode) =>
              handleInjectKeywordIntoVectors(archetypeName, mode)
            }
            onSeedStudioFromArchetype={handleSeedStudioFromScry}
          />

          {/* Panel 03: Zine Keyword Frequency Graph */}
          <section className="porcelain-card rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-2 border-b border-nous-border pb-3.5">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.18em] text-[#0D7A53]">
                  <BarChart3 size={13} />
                  <span>03. Zine Keyword Frequency Graph</span>
                </div>
                <p className="font-sans text-[11px] text-nous-subtle">
                  Recurring Scry motifs surfaced across your Zines, plates, and Pocket. Click any bar to inject into <code className="font-mono">INPUT :: INPUT</code>.
                </p>
              </div>
            </div>

            {/* Temporal Cadence Filter Tabs */}
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#F7F4EE] dark:bg-zinc-800/80 border border-nous-border">
              {[
                { id: 'all', label: 'All Motifs' },
                { id: 'rising', label: 'Rising' },
                { id: 'core', label: 'Core Signature' },
                { id: 'dormant_shadow', label: 'Dormant Shadow' },
              ].map((tab) => {
                const active = cadenceFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCadenceFilter(tab.id as any)}
                    className={`flex-1 py-1.5 px-2 rounded-lg font-mono text-[9px] uppercase tracking-wider transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-zinc-900 text-nous-text font-semibold shadow-2xs'
                        : 'text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Horizontal Frequency Bars */}
            <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
              {filteredKeywords.map((item) => {
                const widthPct = Math.max(
                  14,
                  Math.round((item.count / maxKeywordCount) * 100)
                );
                const cadenceLabel =
                  item.cadence === 'rising'
                    ? 'Rising'
                    : item.cadence === 'dormant_shadow'
                    ? 'Dormant Shadow'
                    : 'Core';
                const cadenceColor =
                  item.cadence === 'rising'
                    ? 'text-amber-700 dark:text-amber-400'
                    : item.cadence === 'dormant_shadow'
                    ? 'text-zinc-500 dark:text-zinc-400'
                    : 'text-[#0D7A53]';

                return (
                  <div
                    key={item.keyword}
                    className="p-3 rounded-2xl bg-[#FBF9F5] dark:bg-zinc-800/60 border border-nous-border hover:border-[#109E6C]/60 transition-all space-y-2"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleInjectKeywordIntoVectors(
                            item.keyword,
                            'replace_primary'
                          )
                        }
                        className="font-serif italic text-base text-nous-text hover:text-[#109E6C] text-left truncate cursor-pointer"
                        title={`Set "${item.keyword}" as Primary Vector`}
                      >
                        {item.keyword}
                      </button>

                      <div className="flex items-center gap-1.5 font-mono text-[9px] text-nous-subtle tabular-nums shrink-0">
                        <span className={cadenceColor}>{cadenceLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.count} hits</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.tasteAffinity}% affinity</span>
                      </div>
                    </div>

                    {/* Bar Visual */}
                    <div className="w-full h-2 rounded-full bg-zinc-200/70 dark:bg-zinc-700/60 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          item.cadence === 'rising'
                            ? 'bg-amber-600'
                            : item.cadence === 'dormant_shadow'
                            ? 'bg-zinc-500'
                            : 'bg-[#109E6C]'
                        }`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>

                    {/* Provenance + Quick Vector Injection Controls */}
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <span className="font-mono text-[9px] text-nous-subtle truncate">
                        {item.zineCount > 0
                          ? `In ${item.zineCount} Zine${
                              item.zineCount > 1 ? 's' : ''
                            }: ${item.zineTitles.slice(0, 2).join(', ')}`
                          : `Pocket & Shadow Trace (${item.category})`}
                      </span>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            handleInjectKeywordIntoVectors(
                              item.keyword,
                              'replace_primary'
                            )
                          }
                          className="px-2 py-0.5 rounded-md border border-nous-border bg-white dark:bg-zinc-900 hover:border-[#109E6C] font-mono text-[8.5px] uppercase tracking-wider text-nous-text whitespace-nowrap cursor-pointer"
                        >
                          Set V01
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleInjectKeywordIntoVectors(
                              item.keyword,
                              'append_join'
                            )
                          }
                          className="px-2 py-0.5 rounded-md bg-[#E6F7F0] hover:bg-[#109E6C] text-[#0D7A53] hover:text-white font-mono text-[8.5px] font-semibold uppercase tracking-wider whitespace-nowrap cursor-pointer transition-colors"
                        >
                          + :: Join
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Panel B: Emergent Zine Theme Clusters */}
          <section className="porcelain-card rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="space-y-1 border-b border-nous-border pb-3.5">
              <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.18em] text-[#0D7A53]">
                <Layers size={13} />
                <span>04. Emergent Zine Theme Clusters</span>
              </div>
              <p className="font-sans text-[11px] text-nous-subtle">
                Co-occurring motif constellations synthesized across your published Zines and saved Pocket specimens.
              </p>
            </div>

            <div className="space-y-3">
              {emergentThemeClusters.map((cluster) => (
                <div
                  key={cluster.id}
                  className="p-4 rounded-2xl bg-[#FBF9F5] dark:bg-zinc-800/60 border border-nous-border space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-serif italic text-lg text-nous-text leading-snug">
                        {cluster.title}
                      </h3>
                      <p className="font-sans text-xs text-nous-subtle mt-0.5">
                        {cluster.subtitle}
                      </p>
                    </div>
                    <span className="font-mono text-[10px] font-semibold text-[#0D7A53] tabular-nums shrink-0">
                      {cluster.resonanceScore}% Taste Match
                    </span>
                  </div>

                  {/* Unboxed clean motif list */}
                  <div className="text-[10px] font-mono text-nous-text leading-relaxed">
                    {cluster.keywords.map((kw, i) => (
                      <React.Fragment key={kw}>
                        {i > 0 && (
                          <span className="mx-1.5 text-nous-subtle">·</span>
                        )}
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

                  <div className="text-[9px] font-mono text-nous-subtle">
                    <span>
                      Zine Provenance: {cluster.sourceZineTitles.join(' / ')}
                    </span>
                    <span aria-hidden="true"> · </span>
                    <span className="tabular-nums">
                      {cluster.pocketCount} Pocket refs
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-nous-border/70">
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
                      className="px-3 py-1.5 rounded-full bg-white dark:bg-zinc-900 border border-nous-border hover:border-[#109E6C] font-mono text-[9px] uppercase tracking-wider text-nous-text flex items-center gap-1 whitespace-nowrap cursor-pointer"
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
                      className="px-3 py-1.5 rounded-full bg-[#141413] text-white font-mono text-[9px] uppercase tracking-wider flex items-center gap-1 whitespace-nowrap cursor-pointer hover:opacity-90"
                    >
                      <ArrowUpRight size={11} className="text-[#109E6C]" />
                      <span>Seed Zine in Studio</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Panel C: Composite Taste Vector & Embedding Centroid */}
          <section className="porcelain-card rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-2 border-b border-nous-border pb-3.5">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.18em] text-[#0D7A53]">
                  <Cpu size={13} />
                  <span>05. Composite Taste Vector Centroid</span>
                </div>
                <p className="font-mono text-[9px] text-nous-subtle" data-testid="scry-vector-model-label">
                  Engine: {tasteVectorSummary.modelId}
                </p>
                {tasteVectorSummary.lineageSignalsCount && (
                  <p className="font-mono text-[9px] text-nous-subtle/85 tabular-nums">
                    Lineage: {tasteVectorSummary.lineageSignalsCount.tombstones} tombstones ·{' '}
                    {tasteVectorSummary.lineageSignalsCount.archetypes} archetypes ·{' '}
                    {tasteVectorSummary.lineageSignalsCount.touchpoints} touchpoints ·{' '}
                    {tasteVectorSummary.lineageSignalsCount.tasteDecisions} taste decisions
                  </p>
                )}
              </div>
              <span
                className={`font-mono text-[9px] uppercase tracking-wider px-2 py-0.5 rounded-full border shrink-0 ${
                  tasteVectorSummary.embeddingOrigin === 'gemini_neural'
                    ? 'border-[#109E6C]/40 bg-[#109E6C]/10 text-[#0D7A53]'
                    : 'border-nous-border bg-nous-base text-nous-subtle'
                }`}
              >
                {tasteVectorSummary.embeddingOrigin === 'gemini_neural'
                  ? 'Neural'
                  : 'Local Fallback'}
              </span>
            </div>

            {/* 16-Bin Vector Signature Sparkline */}
            <div className="p-3.5 rounded-2xl bg-[#141413] text-white space-y-2">
              <div className="flex items-center justify-between text-[9px] font-mono text-zinc-400">
                <span>CENTROID VECTOR PROJECTION (AXES 01–64)</span>
                <span className="text-[#109E6C] tabular-nums">
                  +{tasteVectorSummary.positiveCount} / −{tasteVectorSummary.negativeCount} POLES
                </span>
              </div>
              <div className="h-12 flex items-end gap-1 pt-2">
                {tasteVectorSummary.centroidPreview.map((val, idx) => (
                  <div
                    key={idx}
                    className="flex-1 bg-[#109E6C]/85 rounded-t-xs transition-all duration-300"
                    style={{ height: `${ val }%` }}
                    title={`Vector Band ${idx + 1}: ${val}% activation`}
                  />
                ))}
              </div>
            </div>

            {/* Explainable Aesthetic Dimension Provenance */}
            {tasteVectorSummary.dimensionProvenance &&
              tasteVectorSummary.dimensionProvenance.length > 0 && (
                <div
                  data-testid="scry-dimension-provenance"
                  className="space-y-2 pt-1 border-b border-nous-border pb-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="block font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                      Interpretable Dimension Provenance
                    </span>
                    <span
                      data-testid="scry-ledger-persistence-badge"
                      className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle tabular-nums"
                    >
                      {cloudLedgerSynced ? 'Cloud Ledger' : 'Device Local'} ·{' '}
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
                          <div className="flex items-center gap-1.5 shrink-0 font-mono text-[9px] tabular-nums">
                            <span className="text-nous-subtle">
                              {dim.origin === 'explicit_user'
                                ? 'Confirmed'
                                : dim.origin === 'mixed'
                                ? 'Confirmed + Archive'
                                : 'Inferred'}
                              {' · '}
                              {dim.observationCount} obs
                            </span>
                            <span className="text-[#0D7A53] font-semibold">
                              {dim.score.toFixed(2)}
                            </span>
                          </div>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-nous-base overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#109E6C]"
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

            {/* Positive Attractors & Negative Repulsors */}
            <div className="space-y-3 text-xs">
              <div>
                <span className="block font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] mb-1">
                  Positive Vector Attractors (+Weight)
                </span>
                <div className="space-y-1">
                  {tasteVectorSummary.topAttractors.map((node) => (
                    <div
                      key={node.id}
                      className="flex items-center justify-between gap-2 text-[11px] font-sans text-nous-text"
                    >
                      <span className="truncate">{node.label}</span>
                      <span className="font-mono text-[9px] text-[#0D7A53] tabular-nums shrink-0">
                        +{node.weight.toFixed(2)} ({node.sourceType.replace(/_/g, ' ')})
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {tasteVectorSummary.topRepulsors.length > 0 && (
                <div className="pt-2 border-t border-nous-border">
                  <span className="block font-mono text-[9px] uppercase tracking-wider text-red-600 dark:text-red-400 mb-1">
                    Negative Repulsion Poles (−Weight)
                  </span>
                  <div className="space-y-1">
                    {tasteVectorSummary.topRepulsors.map((node) => (
                      <div
                        key={node.id}
                        className="flex items-center justify-between gap-2 text-[11px] font-sans text-nous-subtle"
                      >
                        <span className="truncate">{node.label}</span>
                        <span className="font-mono text-[9px] text-red-600 dark:text-red-400 tabular-nums shrink-0">
                          {node.weight.toFixed(2)} (
                          {node.sourceType === 'taste_decision_rejected'
                            ? 'taste decision'
                            : 'rejected'}
                          )
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        </aside>

        {/* RIGHT WORKBENCH CANVAS (7 Cols): Visual Directives & Cosine-Ranked Reference Findings */}
        <div className="lg:col-span-7 space-y-8">
          {/* Extracted Visual Directives */}
          <section className="space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-nous-subtle">
                05. Extracted Visual Directives · Structural Signals
              </span>
              <span className="font-mono text-[9px] uppercase tracking-widest text-nous-subtle">
                Proposed Structural Signals · Confirm to Anchor
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {directives.map((dir, idx) => (
                <div
                  key={idx}
                  className="min-w-0 w-full porcelain-card rounded-2xl p-5 flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3 min-w-0">
                    <div className="flex items-baseline justify-between gap-2 border-b border-nous-border pb-2.5">
                      <div className="flex items-baseline gap-2 min-w-0">
                        <span className="font-mono text-xs text-nous-subtle tabular-nums shrink-0">
                          {dir.numberCode}.
                        </span>
                        <h3
                          className={`font-serif italic text-xl truncate ${
                            dir.isHighlighted ? 'text-[#109E6C]' : 'text-nous-text'
                          }`}
                        >
                          {dir.title}
                        </h3>
                      </div>
                      <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle shrink-0">
                        {dir.category}
                      </span>
                    </div>

                    <p className="font-serif italic text-sm text-nous-text leading-relaxed break-words">
                      {dir.directiveQuote}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-nous-border flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleInjectKeywordIntoVectors(dir.title, 'append_join')
                      }
                      className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle hover:text-[#109E6C] flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles size={10} className="shrink-0" />
                      <span>+ :: Vector</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleApproveDirective(dir)}
                      disabled={approvedDirectiveCodes[dir.numberCode]}
                      className={`px-3 py-1 rounded-full font-mono text-[9px] uppercase tracking-wider flex items-center gap-1 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                        approvedDirectiveCodes[dir.numberCode]
                          ? 'bg-[#109E6C] text-white'
                          : 'bg-[#E6F7F0] text-[#0D7A53] border border-[#109E6C]/40 hover:bg-[#109E6C] hover:text-white'
                      }`}
                    >
                      <Check size={10} className="shrink-0" />
                      <span>
                        {approvedDirectiveCodes[dir.numberCode]
                          ? 'Anchored'
                          : 'Approve'}
                      </span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Ranked Reference Findings */}
          <section className="space-y-4">
            <div className="flex flex-col gap-3 border-b border-nous-border pb-3.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="block font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-nous-subtle">
                    06. Scry Results & Reference Findings
                  </span>
                  <span className="font-sans text-xs text-nous-subtle">
                    {resultsTab === 'latest' && latestRunFindings.length > 0
                      ? `Showing ${latestRunFindings.length} fresh result${latestRunFindings.length === 1 ? '' : 's'} returned for “${activeResults?.query}”.`
                      : `Showing ${scoredFindings.length} saved findings ranked against your Taste Vector and active query.`}
                  </span>
                </div>

                {/* Latest vs Saved Archive Switcher */}
                <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F7F4EE] dark:bg-zinc-800 border border-nous-border self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => setResultsTab('latest')}
                    disabled={latestRunFindings.length === 0}
                    className={`px-3 py-1.5 rounded-lg font-mono text-[10px] uppercase tracking-wider transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 ${
                      resultsTab === 'latest' && latestRunFindings.length > 0
                        ? 'bg-[#109E6C] text-white font-semibold'
                        : 'text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    Latest Run ({latestRunFindings.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setResultsTab('archive')}
                    className={`px-3 py-1.5 rounded-lg font-mono text-[10px] uppercase tracking-wider transition-colors whitespace-nowrap cursor-pointer ${
                      resultsTab === 'archive' || latestRunFindings.length === 0
                        ? 'bg-white dark:bg-zinc-900 text-nous-text font-semibold shadow-2xs'
                        : 'text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    All Saved ({scoredFindings.length})
                  </button>
                </div>
              </div>

              {/* Sort Controls (for Archive browsing) */}
              {(resultsTab === 'archive' || latestRunFindings.length === 0) && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[10px] text-nous-subtle">
                    Sort saved findings by:
                  </span>
                  <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F7F4EE] dark:bg-zinc-800 border border-nous-border">
                    {[
                      { id: 'alignment', label: 'Query Match' },
                      { id: 'taste', label: 'Taste Resonance' },
                      { id: 'tension', label: 'Dialectical Tension' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setFindingSortBy(opt.id as any)}
                        className={`px-2.5 py-1 rounded-lg font-mono text-[9px] uppercase tracking-wider transition-colors whitespace-nowrap cursor-pointer ${
                          findingSortBy === opt.id
                            ? 'bg-white dark:bg-zinc-900 text-nous-text font-semibold shadow-2xs'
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
              <div className="rounded-2xl border border-dashed border-nous-border bg-[#FBF9F5] dark:bg-zinc-900/50 p-8 text-center space-y-2">
                <p className="font-serif italic text-lg text-nous-text">
                  No Scry findings yet.
                </p>
                <p className="font-sans text-xs text-nous-subtle">
                  Enter a query above and click “Run Scry Signal” to return grounded cultural references, personal archive hits, or Shadow Memory matches.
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
                  const isEvidenceOpen = Boolean(inspectedFindingIds[finding.id]);
                  const rankNum = String(idx + 1).padStart(2, '0');
                  return (
                    <article
                      key={finding.id}
                      data-testid="scry-finding-card"
                      className={`min-w-0 w-full overflow-hidden rounded-2xl border bg-nous-surface p-5 sm:p-6 space-y-4 transition-all ${
                        isApproved
                          ? 'border-[#109E6C] ring-1 ring-[#109E6C]/40'
                          : isRejected
                          ? 'border-nous-border opacity-70'
                          : 'border-nous-border'
                      }`}
                    >
                      {/* Clean Result Header: Rank + Explicit Retrieval Method, Evidence Status & Approval State */}
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="space-y-1.5 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-wider">
                            <span className="font-semibold text-[#0D7A53] dark:text-emerald-400 tabular-nums">
                              {rankNum}
                            </span>
                            <span className="px-2 py-0.5 rounded-full border border-nous-border bg-nous-base text-nous-text">
                              {evidence.retrievalMethodLabel}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full border ${
                                evidence.originKind === 'external_grounded'
                                  ? 'border-[#109E6C]/40 bg-[#E6F7F0] dark:bg-emerald-950/50 text-[#0D7A53] dark:text-emerald-300 font-semibold'
                                  : evidence.originKind === 'own_archive' ||
                                    evidence.originKind === 'shadow_memory'
                                  ? 'border-nous-border bg-nous-base text-nous-text'
                                  : 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300'
                              }`}
                            >
                              {evidence.evidenceStatusLabel}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full border font-semibold ${
                                isApproved
                                  ? 'border-[#109E6C]/50 bg-[#E6F7F0] dark:bg-emerald-950/60 text-[#0D7A53] dark:text-emerald-300'
                                  : isRejected
                                  ? 'border-red-400/50 bg-red-500/10 text-red-600 dark:text-red-400'
                                  : 'border-nous-border bg-nous-base text-nous-subtle'
                              }`}
                            >
                              {evidence.approvalStateLabel}
                            </span>
                          </div>

                          <h3 className="font-serif italic text-2xl text-nous-text leading-snug break-words">
                            {finding.title}
                          </h3>
                          <p className="font-mono text-[11px] text-nous-subtle break-words">
                            {finding.creatorOrEra} · {finding.category}
                          </p>
                        </div>

                        {/* Vector Similarity Heuristic (Explicitly Not Verified Research) + Tag Handle */}
                        <div className="flex sm:flex-col items-start sm:items-end justify-between gap-1 shrink-0">
                          <span
                            title={evidence.similarityNotice}
                            className="font-mono text-[11px] tabular-nums text-[#0D7A53] dark:text-emerald-400 font-semibold"
                          >
                            Match {finding.queryAlignmentScore ?? 84}% · Taste {finding.tasteResonanceScore ?? 82}%
                          </span>
                          <span className="font-mono text-[9px] text-nous-subtle">
                            Similarity heuristic · Not verified research
                          </span>
                          <span className="font-mono text-[10px] text-nous-subtle">
                            {formatScryTagHandle(finding.title)}
                          </span>
                        </div>
                      </div>

                      {/* Concise "Why this appeared" Explanation distinguishing Retrieved Reference vs Generated Interpretation */}
                      {(() => {
                        const why = explainWhyScryResultAppeared({
                          finding,
                          mode: mapLegacyScryModeToIntuitionMode(selectedMode),
                          activeContext: scryInquiry.activeContext,
                        });
                        return (
                          <div
                            data-testid="scry-why-this-appeared"
                            className="px-3.5 py-2 border-l-2 border-[#109E6C]/50 bg-current/[0.02] text-xs space-y-0.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.14em] opacity-65">
                              <span>Why this appeared</span>
                              <span>{why.epistemicLabel}</span>
                            </div>
                            <p className="text-nous-text/90 leading-relaxed">{why.summary}</p>
                            {why.boundarySafeNote && (
                              <p className="font-mono text-[10px] opacity-60">{why.boundarySafeNote}</p>
                            )}
                          </div>
                        );
                      })()}

                      {/* Concise Relationship Explanation (Actual Matching Signal or Undocumented Notice) */}
                      <div className="px-3.5 py-2.5 rounded-xl bg-[#E6F7F0]/60 dark:bg-emerald-950/35 border border-[#109E6C]/25">
                        <p className="font-sans text-xs text-nous-text leading-relaxed">
                          <span className="font-mono text-[10px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-400 font-semibold mr-2">
                            Why it matches:
                          </span>
                          {evidence.relationshipExplanation}
                        </p>
                      </div>

                      {/* Source Link + Contextual Evidence Inspector Toggle */}
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono pt-0.5 min-w-0">
                        <a
                          href={finding.sourceUri}
                          target={finding.sourceUri?.startsWith('#') ? undefined : '_blank'}
                          rel={finding.sourceUri?.startsWith('#') ? undefined : 'noreferrer'}
                          className="text-[#0D7A53] dark:text-emerald-400 font-medium hover:underline flex items-center gap-1 min-w-0"
                        >
                          <span className="truncate">
                            Source: {finding.sourceTitle}
                          </span>
                          {!finding.sourceUri?.startsWith('#') && (
                            <ExternalLink size={11} className="shrink-0" />
                          )}
                        </a>

                        <button
                          type="button"
                          data-testid="scry-inspect-evidence-btn"
                          aria-expanded={isEvidenceOpen}
                          onClick={() => toggleEvidenceInspector(finding.id)}
                          className="min-h-[40px] px-3 py-1.5 rounded-full border border-nous-border bg-nous-base hover:border-[#109E6C] text-nous-text font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                        >
                          <Eye size={12} className="text-[#109E6C]" />
                          <span>{isEvidenceOpen ? 'Hide Evidence' : 'Inspect Evidence'}</span>
                          {isEvidenceOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                        </button>
                      </div>

                      {/* Contextual Evidence & Provenance Inspector (Desktop contextual / Mobile explicitly opened) */}
                      {isEvidenceOpen && (
                        <div
                          data-testid="scry-evidence-inspector"
                          className="space-y-3 pt-2 border-t border-nous-border/70"
                        >
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                            <div className="p-3.5 rounded-xl bg-nous-base border border-nous-border space-y-1.5 min-w-0">
                              <span className="block font-mono text-[9px] font-semibold uppercase tracking-[0.16em] text-[#0D7A53] dark:text-emerald-400">
                                {evidence.evidencePanelTitle}
                              </span>
                              <p className="font-sans text-xs text-nous-text leading-relaxed break-words">
                                {finding.retrievedEvidence}
                              </p>
                            </div>

                            <div className="p-3.5 rounded-xl bg-nous-base/60 border border-dashed border-nous-border space-y-1.5 min-w-0">
                              <span className="block font-mono text-[9px] uppercase tracking-[0.16em] text-nous-subtle">
                                Editorial Hypothesis (Unapproved Until Confirmed)
                              </span>
                              <p className="font-serif italic text-sm text-nous-subtle leading-relaxed break-words">
                                {finding.modelInterpretation}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-nous-subtle">
                            <div className="flex flex-wrap items-center gap-2">
                              {finding.matchedZineKeywords && finding.matchedZineKeywords.length > 0 && (
                                <span>
                                  Archive Echoes: {finding.matchedZineKeywords.slice(0, 3).join(' · ')}
                                </span>
                              )}
                              {finding.proposedRelation && (
                                <span>Proposed relation: {finding.proposedRelation}</span>
                              )}
                            </div>
                            <span>{evidence.similarityNotice}</span>
                          </div>
                        </div>
                      )}

                      {/* Clean Action Bar */}
                      <div className="pt-3.5 border-t border-nous-border flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleApproveFinding(finding)}
                            className={`min-h-[40px] py-1.5 px-3.5 rounded-lg font-sans text-[11px] font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                              isApproved
                                ? 'bg-[#109E6C] text-white'
                                : 'bg-[#E6F7F0] dark:bg-emerald-950/60 text-[#0D7A53] dark:text-emerald-300 border border-[#109E6C]/50 hover:bg-[#109E6C] hover:text-white'
                            }`}
                          >
                            <Check size={13} className="shrink-0" />
                            <span>{isApproved ? 'Approved' : 'Approve'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleRejectFinding(finding)}
                            className="min-h-[40px] py-1.5 px-3 rounded-lg border border-nous-border hover:border-red-400 text-nous-subtle hover:text-red-600 font-sans text-[11px] font-medium flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <X size={13} className="shrink-0" />
                            <span>Dismiss / Reject</span>
                          </button>

                          <DestinationControls
                            canonicalObjectId={finding.id}
                            sourceType="scry_finding"
                            sourceChamber="scry"
                            title={finding.title}
                            subtitle={[finding.category, finding.creatorOrEra].filter(Boolean).join(' · ')}
                            summary={finding.relevanceSummary || finding.retrievedEvidence || finding.modelInterpretation}
                            imageUrl={finding.visualPreviewUrl}
                            tags={[
                              finding.category,
                              ...(finding.matchedZineKeywords?.slice(0, 3) || []),
                            ].filter(Boolean) as string[]}
                            visibility="private"
                            publicationAuthorized={false}
                            variant="inline"
                            showLabels
                            size="md"
                            uid={uid}
                            onStateChange={(st) =>
                              setSavedPocketIds((prev) => ({ ...prev, [finding.id]: st.inPocket }))
                            }
                          />
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleAddFindingToTailorLineage(finding)}
                            disabled={savedTailorIds[finding.id]}
                            className="min-h-[40px] py-1 px-2.5 rounded-lg border border-nous-border bg-nous-base hover:border-[#109E6C] text-nous-text font-mono text-[10px] uppercase tracking-wider flex items-center gap-1 whitespace-nowrap cursor-pointer"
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
                            className="min-h-[40px] py-1 px-2.5 rounded-lg border border-nous-border bg-nous-base hover:border-[#109E6C] text-nous-text font-mono text-[10px] uppercase tracking-wider flex items-center gap-1 whitespace-nowrap cursor-pointer"
                          >
                            <Compass size={10} className="text-[#109E6C]" />
                            <span>+ :: Join</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleBindFindingTagToStudio(finding)}
                            className="min-h-[40px] py-1 px-2.5 rounded-lg border border-[#109E6C]/50 bg-[#E6F7F0] dark:bg-emerald-950/60 text-[#0D7A53] dark:text-emerald-300 font-mono text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1 whitespace-nowrap cursor-pointer hover:bg-[#109E6C] hover:text-white transition-colors"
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
                            className="min-h-[40px] py-1 px-2.5 rounded-lg border border-[#109E6C]/45 bg-[#FAF8F5] dark:bg-emerald-950/40 text-[#0D7A53] dark:text-emerald-300 hover:border-[#109E6C] font-mono text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
                            title="Generate 9:16 Social Share Card for this Scry specimen"
                          >
                            <Smartphone size={11} />
                            <span>9:16 Card</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              handleSeedStudioFromScry(
                                `Editorial study anchored in ${finding.title} (${finding.creatorOrEra}) ${formatScryTagHandle(finding.title)}: ${finding.retrievedEvidence}`,
                                finding.title
                              )
                            }
                            className="min-h-[40px] py-1 px-3 rounded-lg bg-[#141413] dark:bg-[#109E6C] text-white font-mono text-[10px] uppercase tracking-wider flex items-center gap-1 whitespace-nowrap cursor-pointer hover:opacity-90"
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
      </div>
    </ChamberInterior>
  );
};

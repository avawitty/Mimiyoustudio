/**
 * MIMI.YOU — Unified Aesthetic Intelligence Orchestration Service ("Mimi Intuition")
 *
 * Connects existing intelligence infrastructure across MIO, Taste Graph, Scry,
 * Pocket, Tailor, Studio, Archive, and Loom without creating a competing memory system.
 *
 * Responsibilities:
 * - Gathers eligible owner-scoped evidence across MIOs, Pocket, Zines, Scry, Taste Graph
 * - Runs pattern detection, temporal evolution, and evidence revalidation
 * - Merges creator feedback overrides (confirm, project_only, correct, dismiss, suppress, revoke)
 * - Generates chamber-targeted MimiSuggestions across 5 categories (recognition, connection,
 *   counterpoint, rediscovery, evolution) in Mimi's restrained editorial voice
 * - Caches derived observations & suggestions keyed by owner + activeProject + consent + evidence revision,
 *   and immediately invalidates on revocation, feedback, or preference changes
 */

import type {
  PocketItem,
  ResearchFinding,
  TasteEdge,
  TasteNode,
  ZineMetadata,
} from '../types';
import type { MimiIntelligenceObject } from '../types/mimiIntelligence';
import type {
  AestheticObservation,
  IntelligencePreferences,
  MimiSuggestion,
  MimiVoiceRole,
  RankingSignals,
  SuggestionAction,
  SuggestionCategory,
  SuggestionSurface,
} from '../types/aestheticIntelligence';
import { mimiIntelligenceService } from './mimiIntelligenceService';
import {
  getActiveSuppressionsForOwner,
  loadPersistedObservations,
  purgeRevokedEvidenceFromObservations,
} from './suggestionFeedbackService';
import {
  detectAestheticPatterns,
  type PatternEvidenceItem,
} from '../utils/aestheticPatternEngine';
import {
  buildTasteEvolutionTimeline,
  type TasteEvolutionTimeline,
} from '../utils/tasteEvolution';
import { calculateSuggestionScore, rankSuggestions } from '../utils/suggestionRanking';
import {
  filterEligibleSuggestions,
  getProactiveObservationSessionCount,
} from '../utils/suggestionEligibility';
import {
  buildBoundarySafeCounterpointPrompt,
  buildScryContextFromObservation,
} from '../utils/scryInquiryCompiler';
import {
  isDemoOrFixtureRecord,
  loadIntelligencePreferences,
  loadRevokedEvidenceIds,
  normalizeCanonicalKey,
  subscribeToRevocations,
} from '../utils/intelligencePrivacy';

export interface IntelligenceWorkspaceSnapshot {
  ownerId: string;
  activeProjectId?: string;
  activeProjectTitle?: string;
  currentInquiryText?: string;
  mios?: MimiIntelligenceObject[];
  pocketItems?: PocketItem[];
  zines?: ZineMetadata[];
  scryFindings?: ResearchFinding[];
  tasteNodes?: TasteNode[];
  tasteEdges?: TasteEdge[];
  preferences?: IntelligencePreferences;
  nowMs?: number;
}

export interface CompiledIntelligenceBundle {
  ownerId: string;
  observations: AestheticObservation[];
  confirmedSignatures: AestheticObservation[];
  emergingObservations: AestheticObservation[];
  tensions: AestheticObservation[];
  rediscoveries: AestheticObservation[];
  evolutions: AestheticObservation[];
  excludedBoundaryLabels: string[];
  evolutionTimeline: TasteEvolutionTimeline;
  preferences: IntelligencePreferences;
  generatedAt: string;
}

const SURFACE_VOICE_ROLE: Record<SuggestionSurface, MimiVoiceRole> = {
  home: 'curator',
  pocket: 'archivist',
  studio: 'editor',
  scry: 'muse',
  taste_graph: 'archivist',
  tailor: 'critic',
  archive: 'archivist',
  loom: 'editor',
};

const bundleCache = new Map<string, CompiledIntelligenceBundle>();

// Immediately invalidate cached bundles whenever any MIO or observation is revoked
subscribeToRevocations((event) => {
  purgeRevokedEvidenceFromObservations(event.ownerId, event.revokedIds);
  for (const key of Array.from(bundleCache.keys())) {
    if (key.startsWith(`${event.ownerId}::`)) {
      bundleCache.delete(key);
    }
  }
});

export function invalidateIntelligenceCache(ownerId?: string): void {
  if (!ownerId) {
    bundleCache.clear();
    return;
  }
  for (const key of Array.from(bundleCache.keys())) {
    if (key.startsWith(`${ownerId}::`)) {
      bundleCache.delete(key);
    }
  }
}

function collectPatternEvidenceItems(
  snapshot: IntelligenceWorkspaceSnapshot,
  revokedIds: Set<string>
): { items: PatternEvidenceItem[]; excludedBoundaryLabels: string[] } {
  const { ownerId, mios, pocketItems = [], zines = [], scryFindings = [], tasteNodes = [] } = snapshot;

  const items: PatternEvidenceItem[] = [];
  const excludedBoundaryLabels: string[] = [];

  // 1. MIOs (if not explicitly supplied, read from mimiIntelligenceService for owner)
  const liveMios =
    mios !== undefined ? mios : mimiIntelligenceService.getAllMios(ownerId);
  for (const mio of liveMios) {
    if (!mio || mio.ownerId !== ownerId || mio.isDemoSample) continue;
    if (revokedIds.has(mio.id)) continue;
    if (mio.lifecycle === 'rejected' || mio.lifecycle === 'archived' || mio.lifecycle === 'deleted') {
      continue;
    }
    if (!mio.consent?.allowMemory || mio.consent?.allowReuse === false) continue;

    const structured = (mio.content?.structured || {}) as Record<string, unknown>;
    const title =
      typeof structured.title === 'string' && structured.title
        ? structured.title
        : (mio.content?.text || '').slice(0, 60) || 'Creator note';

    items.push({
      id: mio.id,
      ownerId,
      kind: 'mio',
      label: title,
      text: mio.content?.text || '',
      chamber:
        typeof structured.chamberOrigin === 'string' ? structured.chamberOrigin : 'MIO Memory',
      projectId: typeof structured.projectId === 'string' ? structured.projectId : undefined,
      mediaUrl:
        typeof structured.url === 'string' ? structured.url : mio.content?.mediaIds?.[0],
      parentMioId: mio.provenance?.parentIds?.[0],
      approvalState: mio.lifecycle === 'approved' ? 'approved' : 'pending',
      scope: mio.memoryScope === 'taste' ? 'personal' : 'project',
      allowMemory: mio.consent.allowMemory,
      allowReuse: mio.consent.allowReuse,
      createdAt: mio.updatedAt || mio.provenance?.createdAt || new Date().toISOString(),
    });
  }

  // 2. Pocket items
  for (const item of pocketItems) {
    if (!item || (item.userId && item.userId !== ownerId)) continue;
    if (isDemoOrFixtureRecord({ id: item.id, ownerId: item.userId })) continue;
    if (revokedIds.has(item.id)) continue;

    const label =
      item.content?.zineTitle ||
      item.content?.scriptHeadline ||
      item.content?.prompt?.slice(0, 56) ||
      'Pocket specimen';
    const text = [
      item.content?.zineTitle,
      item.content?.prompt,
      item.content?.scriptHeadline,
      item.content?.omenText,
      ...(item.content?.tags || []),
    ]
      .filter(Boolean)
      .join(' ');
    if (!text.trim()) continue;

    items.push({
      id: item.id,
      ownerId,
      kind: 'pocket',
      label,
      text,
      chamber: 'Pocket',
      projectId: item.folderId || undefined,
      mediaUrl: item.content?.imageUrl || item.content?.coverImageUrl || item.content?.fileUrl,
      approvalState: 'approved',
      scope: 'project',
      createdAt: item.savedAt ? new Date(item.savedAt).toISOString() : new Date().toISOString(),
    });
  }

  // 3. Zines / Studio projects
  for (const zine of zines) {
    if (!zine || (zine.userId && zine.userId !== ownerId)) continue;
    if (isDemoOrFixtureRecord({ id: zine.id, ownerId: zine.userId })) continue;
    if (revokedIds.has(zine.id)) continue;

    const text = [
      zine.title,
      zine.content?.seedPrompt,
      zine.content?.archetype_identity,
      zine.content?.tombstone?.materials,
      ...(zine.content?.analysis?.recurringThemes || []),
      ...(zine.content?.analysis?.vibeIndex || []),
    ]
      .filter(Boolean)
      .join(' ');
    if (!text.trim()) continue;

    items.push({
      id: zine.id,
      ownerId,
      kind: 'zine',
      label: zine.title,
      text,
      chamber: 'Studio',
      projectId: zine.id,
      mediaUrl: zine.coverImageUrl || undefined,
      approvalState: 'approved',
      scope: 'project',
      createdAt: zine.timestamp ? new Date(zine.timestamp).toISOString() : new Date().toISOString(),
    });
  }

  // 4. Approved Scry findings
  for (const finding of scryFindings) {
    if (!finding || finding.approvalState === 'rejected') {
      if (finding?.title) excludedBoundaryLabels.push(finding.title);
      continue;
    }
    if (finding.approvalState !== 'approved') continue;
    if (revokedIds.has(finding.id)) continue;

    items.push({
      id: finding.id,
      ownerId,
      kind: 'scry',
      label: finding.title,
      text: `${finding.title} ${finding.category} ${finding.creatorOrEra} ${finding.retrievedEvidence}`,
      chamber: 'Scry',
      approvalState: 'approved',
      scope: 'project',
      createdAt: finding.updatedAt
        ? new Date(finding.updatedAt).toISOString()
        : finding.createdAt
        ? new Date(finding.createdAt).toISOString()
        : new Date().toISOString(),
    });
  }

  // 5. Taste Graph nodes (separating confirmed positive nodes from explicit boundaries)
  for (const node of tasteNodes) {
    if (!node || (node.ownerId && node.ownerId !== ownerId)) continue;
    if (isDemoOrFixtureRecord({ id: node.id, ownerId: node.ownerId })) continue;
    if (node.approvalState === 'rejected' || node.nodeType === 'rejected_characteristic') {
      excludedBoundaryLabels.push(node.label);
      continue;
    }
    if (revokedIds.has(node.id)) continue;

    items.push({
      id: node.id,
      ownerId,
      kind: 'taste_node',
      label: node.label,
      text: `${node.label} ${node.description || ''} ${node.nodeType}`,
      chamber: node.sourceChamber || 'Taste Graph',
      relatedGraphNodeIds: [node.id],
      approvalState:
        node.approvalState === 'approved' || node.approvalState === 'applied'
          ? 'confirmed'
          : 'proposed',
      scope:
        node.approvalState === 'approved' || node.approvalState === 'applied'
          ? 'personal'
          : 'project',
      createdAt: node.updatedAt
        ? new Date(node.updatedAt).toISOString()
        : node.createdAt
        ? new Date(node.createdAt).toISOString()
        : new Date().toISOString(),
    });
  }

  return {
    items,
    excludedBoundaryLabels: Array.from(new Set(excludedBoundaryLabels)),
  };
}

/**
 * Compiles the full owner-scoped Aesthetic Intelligence bundle with caching.
 */
export function compileAestheticIntelligence(
  snapshot: IntelligenceWorkspaceSnapshot
): CompiledIntelligenceBundle {
  const { ownerId, activeProjectId, currentInquiryText, nowMs = Date.now() } = snapshot;
  const preferences = snapshot.preferences || loadIntelligencePreferences(ownerId);
  const revokedIds = loadRevokedEvidenceIds(ownerId);
  const activeSuppressions = getActiveSuppressionsForOwner(ownerId, nowMs);
  const persistedObs = loadPersistedObservations(ownerId);

  const cacheKey = [
    ownerId,
    activeProjectId || 'none',
    preferences.updatedAt,
    preferences.personalizedDiscoveriesEnabled ? '1' : '0',
    revokedIds.size,
    activeSuppressions.length,
    persistedObs.length,
    (snapshot.mios?.length ?? -1),
    (snapshot.pocketItems?.length ?? 0),
    (snapshot.zines?.length ?? 0),
    (snapshot.tasteNodes?.length ?? 0),
    (currentInquiryText || '').slice(0, 32),
  ].join('::');

  const cached = bundleCache.get(cacheKey);
  if (cached) return cached;

  const { items, excludedBoundaryLabels } = collectPatternEvidenceItems(snapshot, revokedIds);

  // Merge permanent suppressions into exclusion set
  const excludedKeys = new Set<string>();
  for (const label of excludedBoundaryLabels) {
    excludedKeys.add(normalizeCanonicalKey(label));
  }
  for (const sup of activeSuppressions) {
    if (!sup.expiresAt) {
      excludedKeys.add(sup.targetKey);
      excludedKeys.add(normalizeCanonicalKey(sup.label));
    }
  }

  const confirmedKeys = new Set<string>();
  const persistedById = new Map<string, AestheticObservation>();
  for (const po of persistedObs) {
    persistedById.set(po.id, po);
    if (po.status === 'confirmed' || po.status === 'corrected') {
      confirmedKeys.add(normalizeCanonicalKey(po.correctedLabel || po.label));
    }
  }

  // Run pattern detection ONLY if personalized discoveries are enabled
  const detected = preferences.personalizedDiscoveriesEnabled
    ? detectAestheticPatterns({
        ownerId,
        items,
        activeProjectId,
        currentInquiryText,
        excludedKeys,
        revokedIds,
        confirmedKeys,
        nowMs,
      })
    : [];

  // Reconcile detected observations with creator overrides (confirm/correct/project_only/dismiss/suppress/revoke)
  const mergedMap = new Map<string, AestheticObservation>();

  for (const obs of detected) {
    const override = persistedById.get(obs.id);
    if (override) {
      // Respect creator status overrides and cooldowns
      const cooldownActive =
        override.dismissedUntil && Date.parse(override.dismissedUntil) > nowMs;
      const effectiveStatus =
        override.status === 'dismissed' && !cooldownActive ? 'proposed' : override.status;
      mergedMap.set(obs.id, {
        ...obs,
        status: effectiveStatus,
        scope: override.scope,
        projectId: override.projectId || obs.projectId,
        correctedLabel: override.correctedLabel,
        correctedSummary: override.correctedSummary,
        evidenceStrengthLabel:
          effectiveStatus === 'confirmed' || effectiveStatus === 'corrected'
            ? 'Confirmed by you'
            : obs.evidenceStrengthLabel,
        evidenceStrengthScore:
          effectiveStatus === 'confirmed' || effectiveStatus === 'corrected'
            ? 0.95
            : obs.evidenceStrengthScore,
        dismissedUntil: cooldownActive ? override.dismissedUntil : undefined,
        updatedAt: override.updatedAt,
      });
    } else {
      mergedMap.set(obs.id, obs);
    }
  }

  // Also include creator-confirmed or corrected persisted observations that still have valid evidence
  for (const po of persistedObs) {
    if (mergedMap.has(po.id)) continue;
    if (po.status === 'revoked' || po.status === 'suppressed') continue;
    const liveEvidence = po.evidenceIds.filter((id) => !revokedIds.has(id));
    if (liveEvidence.length === 0) continue;
    if (po.status === 'confirmed' || po.status === 'corrected') {
      mergedMap.set(po.id, { ...po, evidenceIds: liveEvidence });
    }
  }

  const allObservations = Array.from(mergedMap.values()).filter(
    (o) => o.status !== 'revoked' && o.status !== 'suppressed'
  );

  // Keep dismissed observations hidden while cooldown is active
  const visibleObservations = allObservations.filter((o) => {
    if (o.status !== 'dismissed') return true;
    if (!o.dismissedUntil) return false;
    return Date.parse(o.dismissedUntil) <= nowMs;
  });

  const confirmedSignatures = visibleObservations.filter(
    (o) =>
      (o.status === 'confirmed' || o.status === 'corrected') &&
      o.scope === 'personal'
  );
  const emergingObservations = visibleObservations
    .filter(
      (o) =>
        (o.type === 'emergence' || o.type === 'recurrence' || o.type === 'affinity') &&
        !(o.status === 'confirmed' && o.scope === 'personal')
    )
    .slice(0, 6);
  const tensions = visibleObservations.filter((o) => o.type === 'tension');
  const rediscoveries = visibleObservations.filter((o) => o.type === 'rediscovery');
  const evolutions = visibleObservations.filter((o) => o.type === 'evolution');

  const evolutionTimeline = buildTasteEvolutionTimeline({
    ownerId,
    items,
    observations: visibleObservations,
    activeProjectId,
    nowMs,
  });

  const bundle: CompiledIntelligenceBundle = {
    ownerId,
    observations: visibleObservations,
    confirmedSignatures,
    emergingObservations,
    tensions,
    rediscoveries,
    evolutions,
    excludedBoundaryLabels,
    evolutionTimeline,
    preferences,
    generatedAt: new Date(nowMs).toISOString(),
  };

  bundleCache.set(cacheKey, bundle);
  return bundle;
}

function mapObservationToSuggestionCategory(obs: AestheticObservation): SuggestionCategory {
  switch (obs.type) {
    case 'tension':
      return 'connection';
    case 'counterpoint':
      return 'counterpoint';
    case 'rediscovery':
      return 'rediscovery';
    case 'evolution':
      return 'evolution';
    default:
      return 'recognition';
  }
}

function composeVoiceCopy(
  obs: AestheticObservation,
  surface: SuggestionSurface
): { title: string; body: string; rationale: string } {
  const displayLabel = obs.correctedLabel || obs.label;
  const count = Math.max(1, obs.independentSourceCount);

  if (obs.type === 'tension' && obs.tensionPair) {
    return {
      title: displayLabel,
      body:
        surface === 'studio'
          ? `Your references pull between ${obs.tensionPair.poleA.label.toLowerCase()} and ${obs.tensionPair.poleB.label.toLowerCase()}. Would you like to preview this tension as an editorial direction?`
          : `You've been pairing ${obs.tensionPair.poleA.label.toLowerCase()} with ${obs.tensionPair.poleB.label.toLowerCase()}. There's an interesting relationship here — would you like to explore it?`,
      rationale: `Grounded in ${count} independent references spanning both poles.`,
    };
  }

  if (obs.type === 'rediscovery') {
    return {
      title: displayLabel,
      body: obs.correctedSummary || obs.summary,
      rationale: 'An earlier eligible reference from your archive connects to what you are exploring now.',
    };
  }

  if (obs.type === 'evolution' && obs.evolutionSpan) {
    return {
      title: displayLabel,
      body: `Earlier references leaned toward ${obs.evolutionSpan.earlierLabel.toLowerCase()}, while recent work has moved toward ${obs.evolutionSpan.recentLabel.toLowerCase()}.`,
      rationale: `Observed across two distinct time windows (${count} independent references).`,
    };
  }

  if (surface === 'studio') {
    return {
      title: `Consider ${displayLabel.toLowerCase()}`,
      body: `This motif has surfaced across ${count} independent references. You can preview how it informs this piece without altering your current text.`,
      rationale: `${obs.evidenceStrengthLabel} · ${obs.scope === 'personal' ? 'Personal taste' : 'Project context'}.`,
    };
  }

  if (surface === 'pocket') {
    return {
      title: displayLabel,
      body: `You've collected ${count} independent references pointing toward ${displayLabel.toLowerCase()}. Worth keeping as a project thread or confirming as personal taste?`,
      rationale: `${obs.evidenceStrengthLabel} across your saved references.`,
    };
  }

  return {
    title: displayLabel,
    body: obs.correctedSummary || obs.summary,
    rationale: `${obs.evidenceStrengthLabel} · ${count} independent ${count === 1 ? 'reference' : 'references'}.`,
  };
}

/**
 * Generates ranked, eligibility-filtered MimiSuggestions for a specific chamber surface.
 */
export function generateSurfaceSuggestions(params: {
  snapshot: IntelligenceWorkspaceSnapshot;
  surface: SuggestionSurface;
  isUserActivelyEditing?: boolean;
  proactiveSurfacedThisSession?: number;
}): MimiSuggestion[] {
  const {
    snapshot,
    surface,
    isUserActivelyEditing = false,
  } = params;

  const nowMs = snapshot.nowMs ?? Date.now();
  const bundle = compileAestheticIntelligence(snapshot);
  const preferences = bundle.preferences;

  if (!preferences.personalizedDiscoveriesEnabled) {
    return [];
  }

  const suppressions = getActiveSuppressionsForOwner(snapshot.ownerId, nowMs);
  const voiceRole = SURFACE_VOICE_ROLE[surface] || 'curator';
  const candidates: MimiSuggestion[] = [];

  for (const obs of bundle.observations) {
    const category = mapObservationToSuggestionCategory(obs);
    const copy = composeVoiceCopy(obs, surface);
    const scryContext = buildScryContextFromObservation({
      ownerId: snapshot.ownerId,
      observation: obs,
      excludedBoundaryLabels: bundle.excludedBoundaryLabels,
    });

    const isSameProject = Boolean(
      snapshot.activeProjectId && obs.projectId === snapshot.activeProjectId
    );
    const signals: RankingSignals = {
      contextRelevance: isSameProject ? 0.92 : obs.type === 'tension' ? 0.78 : 0.68,
      semanticSimilarity: obs.dimensions.length >= 2 ? 0.82 : 0.72,
      evidenceStrength: obs.evidenceStrengthScore,
      explicitPreference:
        obs.status === 'confirmed' || obs.status === 'corrected' ? 0.95 : 0.45,
      temporalRelevance: obs.type === 'emergence' ? 0.9 : obs.type === 'rediscovery' ? 0.65 : 0.75,
      discoveryValue:
        category === 'counterpoint' || category === 'connection' || category === 'rediscovery'
          ? 0.88
          : 0.52,
    };

    const relevanceScore = calculateSuggestionScore(signals);
    const actions: SuggestionAction[] = [
      {
        type: 'explore_scry',
        label: 'Explore in Scry',
        scryContext,
      },
      {
        type: 'inspect_evidence',
        label: 'Why this?',
      },
    ];

    if (surface === 'studio') {
      actions.unshift({
        type: 'preview_studio',
        label: 'Preview suggestion',
        studioPreviewPatch: {
          summary: `Editorial note: weave ${ (obs.correctedLabel || obs.label).toLowerCase() } into visual & material direction.`,
          promptAddition: `Consider ${ (obs.correctedLabel || obs.label).toLowerCase() } — ${copy.body}`,
          aestheticDirectives: [obs.correctedLabel || obs.label],
        },
      });
    }

    candidates.push({
      id: `sug_${surface}_${obs.id}`,
      ownerId: snapshot.ownerId,
      surface,
      category,
      voiceRole,
      observationId: obs.id,
      title: copy.title,
      body: copy.body,
      rationale: copy.rationale,
      evidenceIds: obs.evidenceIds,
      sourceMioIds: obs.sourceMioIds,
      evidenceStrengthLabel: obs.evidenceStrengthLabel,
      relevanceScore,
      rankingSignals: signals,
      actions,
      status: 'active',
      scope: obs.scope,
      projectId: obs.projectId,
      createdAt: new Date(nowMs).toISOString(),
    });
  }

  // Add one boundary-safe counterpoint suggestion when counterpoints are enabled & evidence exists
  if (
    preferences.creativeCounterpointsEnabled &&
    bundle.observations.length > 0 &&
    (surface === 'scry' || surface === 'taste_graph' || surface === 'home')
  ) {
    const anchorObs = bundle.confirmedSignatures[0] || bundle.observations[0];
    const baseLabel = anchorObs.correctedLabel || anchorObs.label;
    const cpPrompt = buildBoundarySafeCounterpointPrompt(
      baseLabel,
      bundle.excludedBoundaryLabels
    );
    if (cpPrompt) {
      const cpSignals: RankingSignals = {
        contextRelevance: 0.68,
        semanticSimilarity: 0.56,
        evidenceStrength: anchorObs.evidenceStrengthScore,
        explicitPreference: anchorObs.status === 'confirmed' ? 0.8 : 0.45,
        temporalRelevance: 0.72,
        discoveryValue: 0.94,
      };
      const cpContext = buildScryContextFromObservation({
        ownerId: snapshot.ownerId,
        observation: anchorObs,
        excludedBoundaryLabels: bundle.excludedBoundaryLabels,
        preferredMode: 'disrupt',
      });
      cpContext.querySeed = cpPrompt;

      candidates.push({
        id: `sug_${surface}_cp_${anchorObs.id}`,
        ownerId: snapshot.ownerId,
        surface,
        category: 'counterpoint',
        voiceRole: surface === 'scry' ? 'muse' : 'critic',
        observationId: anchorObs.id,
        title: `Counterpoint to ${baseLabel.toLowerCase()}`,
        body: `If you want to push against your usual "${baseLabel.toLowerCase()}" register, try colliding it with a contrasting material language in Scry.`,
        rationale: 'Deliberate counterpoint filtered against your explicit boundaries.',
        evidenceIds: anchorObs.evidenceIds,
        sourceMioIds: anchorObs.sourceMioIds,
        evidenceStrengthLabel: anchorObs.evidenceStrengthLabel,
        relevanceScore: calculateSuggestionScore(cpSignals),
        rankingSignals: cpSignals,
        actions: [
          { type: 'explore_scry', label: 'Challenge in Scry', scryContext: cpContext },
          { type: 'inspect_evidence', label: 'Why this?' },
        ],
        status: 'active',
        scope: 'project',
        createdAt: new Date(nowMs).toISOString(),
      });
    }
  }

  const recentlyDismissedKeys = new Set<string>(
    suppressions
      .filter((s) => Boolean(s.expiresAt))
      .map((s) => s.targetKey)
  );

  const ranked = rankSuggestions(candidates, {
    minThreshold: 0.30,
    recentlyDismissedKeys,
    maxResults: 8,
    preserveCategoryDiversity: true,
  });

  const proactiveCount =
    params.proactiveSurfacedThisSession ?? getProactiveObservationSessionCount(snapshot.ownerId);

  return filterEligibleSuggestions(ranked, {
    surface,
    preferences,
    suppressions,
    isUserActivelyEditing,
    proactiveSurfacedThisSession: proactiveCount,
    nowMs,
  });
}

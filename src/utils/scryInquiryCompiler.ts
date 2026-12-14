/**
 * MIMI.YOU — Scry Contextual Inquiry Compiler
 *
 * Replaces hardcoded default queries ("Travertine shadow joints") with
 * strictly governed initialization precedence:
 * 1. Explicit incoming inquiry
 * 2. Active project context
 * 3. Creator-selected Taste Graph inquiry context
 * 4. Eligible personalized inquiry starters (up to 4: Pick up a thread / Follow a connection / Challenge my taste / Rediscover)
 * 5. Clearly labeled general editorial prompts (when no eligible creator history exists)
 * 6. Empty inquiry field (no fabricated personal assumption)
 *
 * Also implements:
 * - Structured Taste Graph -> Scry handoff compilation (node + neighbors + tensions + boundaries + evidence)
 * - 3 Discovery Modes: Resonate, Bridge, Disrupt (with strict explicit boundary enforcement!)
 * - Concise "Why this appeared" explanations distinguishing retrieved references vs generated interpretations
 */

import type {
  ResearchFinding,
  ScryDiscoveryMode as LegacyScryMode,
  TasteEdge,
  TasteNode,
} from '../types';
import type {
  AestheticObservation,
  IntelligencePreferences,
  IntuitionDiscoveryMode,
  ScryInquiryContext,
  ScryInquiryStarter,
} from '../types/aestheticIntelligence';
import {
  isDemoOrFixtureRecord,
  loadRevokedEvidenceIds,
  normalizeCanonicalKey,
} from './intelligencePrivacy';

export interface ScryInitializationInput {
  ownerId: string;
  explicitIncomingQuery?: string;
  activeProject?: { id: string; title: string; seedPrompt?: string } | null;
  incomingGraphContext?: ScryInquiryContext | null;
  observations?: AestheticObservation[];
  excludedBoundaryLabels?: string[];
  preferences: IntelligencePreferences;
}

export interface ScryInitializationPlan {
  precedenceLevel: 1 | 2 | 3 | 4 | 5 | 6;
  precedenceLabel: string;
  initialInputs: string[];
  activeContext: ScryInquiryContext | null;
  recommendedMode: IntuitionDiscoveryMode;
  starters: ScryInquiryStarter[];
  isPersonalized: boolean;
}

export const GENERAL_EDITORIAL_STARTERS: ScryInquiryStarter[] = [
  {
    id: 'general_material_light',
    kind: 'general_editorial',
    eyebrow: 'General editorial prompt',
    prompt: 'Translucent textiles and architectural daylight',
    rationale: 'General editorial starting point — not inferred from your personal archive.',
    isPersonalized: false,
    recommendedMode: 'resonate',
    evidenceIds: [],
    sourceMioIds: [],
  },
  {
    id: 'general_archive_bookcraft',
    kind: 'general_editorial',
    eyebrow: 'General editorial prompt',
    prompt: '1970s exhibition monographs and typographic grids',
    rationale: 'General editorial starting point — explore reference lineages across print and architecture.',
    isPersonalized: false,
    recommendedMode: 'bridge',
    evidenceIds: [],
    sourceMioIds: [],
  },
  {
    id: 'general_surface_tension',
    kind: 'general_editorial',
    eyebrow: 'General editorial prompt',
    prompt: 'Raw stone surfaces :: reflective industrial glass',
    rationale: 'General editorial prompt illustrating how :: explores contrasting visual registers.',
    isPersonalized: false,
    recommendedMode: 'disrupt',
    evidenceIds: [],
    sourceMioIds: [],
  },
];

export const DISCOVERY_MODE_DEFINITIONS: Record<
  IntuitionDiscoveryMode,
  {
    id: IntuitionDiscoveryMode;
    label: string;
    subtitle: string;
    legacyMode: LegacyScryMode;
    guidance: string;
  }
> = {
  resonate: {
    id: 'resonate',
    label: 'Resonate',
    subtitle: 'Deepen existing aesthetic affinities',
    legacyMode: 'Visual Similarity',
    guidance: 'Surfaces historical precedents, materials, and visual registers aligned with your inquiry.',
  },
  bridge: {
    id: 'bridge',
    label: 'Bridge',
    subtitle: 'Connect across disciplines',
    legacyMode: 'Historical Lineage',
    guidance: 'Links architecture, cinema, fashion, typography, and material craft sharing structural logic.',
  },
  disrupt: {
    id: 'disrupt',
    label: 'Disrupt',
    subtitle: 'Introduce deliberate contrast',
    legacyMode: 'Contrast Discovery',
    guidance: 'Offers productive counterpoints that challenge routine habits while strictly respecting your explicit boundaries.',
  },
};

export function mapIntuitionModeToLegacyScryMode(mode: IntuitionDiscoveryMode): LegacyScryMode {
  return DISCOVERY_MODE_DEFINITIONS[mode]?.legacyMode || 'Historical Lineage';
}

export function mapLegacyScryModeToIntuitionMode(mode: LegacyScryMode): IntuitionDiscoveryMode {
  if (mode === 'Contrast Discovery' || mode === 'Curiosity Exploration') return 'disrupt';
  if (mode === 'Visual Similarity' || mode === 'Direct Search') return 'resonate';
  return 'bridge';
}

/**
 * Compiles a structured ScryInquiryContext from a selected Taste Graph node,
 * preserving its connected relationships, tensions, excluded boundaries, and supporting evidence.
 */
export function buildScryContextFromTasteGraphNode(params: {
  ownerId: string;
  selectedNode: TasteNode;
  allNodes: TasteNode[];
  edges: TasteEdge[];
  activeProjectId?: string;
  activeProjectTitle?: string;
  preferredMode?: IntuitionDiscoveryMode;
}): ScryInquiryContext {
  const {
    ownerId,
    selectedNode,
    allNodes,
    edges,
    activeProjectId,
    activeProjectTitle,
    preferredMode,
  } = params;

  const revokedIds = loadRevokedEvidenceIds(ownerId);
  const nodeMap = new Map(allNodes.map((n) => [n.id, n]));

  const relatedLabels: string[] = [];
  const contrastingLabels: string[] = [];
  const sourceNodeIds: string[] = [selectedNode.id];

  for (const edge of edges) {
    const srcId = edge.sourceNodeId || edge.source;
    const tgtId = edge.targetNodeId || edge.target;
    if (srcId !== selectedNode.id && tgtId !== selectedNode.id) continue;
    const otherId = srcId === selectedNode.id ? tgtId : srcId;
    if (!otherId) continue;
    const other = nodeMap.get(otherId);
    if (!other || isDemoOrFixtureRecord({ id: other.id, ownerId: other.ownerId })) continue;
    if (other.approvalState === 'rejected' || other.nodeType === 'rejected_characteristic') continue;

    sourceNodeIds.push(other.id);
    if (edge.relation === 'contrasts_with' || edge.relation === 'rejected_against') {
      contrastingLabels.push(other.label);
    } else {
      relatedLabels.push(other.label);
    }
  }

  const excludedBoundaryLabels = allNodes
    .filter(
      (n) =>
        (n.approvalState === 'rejected' || n.nodeType === 'rejected_characteristic') &&
        !isDemoOrFixtureRecord({ id: n.id, ownerId: n.ownerId })
    )
    .map((n) => n.label);

  const evidenceIds = [selectedNode.id, ...(selectedNode.linkedEntityId ? [selectedNode.linkedEntityId] : [])]
    .filter((id) => Boolean(id) && !revokedIds.has(id));

  const queryParts = [selectedNode.label];
  if (contrastingLabels[0]) {
    queryParts.push(contrastingLabels[0]);
  } else if (relatedLabels[0]) {
    queryParts.push(relatedLabels[0]);
  }

  const mode: IntuitionDiscoveryMode =
    preferredMode ||
    (contrastingLabels.length > 0 ? 'disrupt' : relatedLabels.length > 0 ? 'bridge' : 'resonate');

  const relSummary =
    contrastingLabels.length > 0
      ? `Exploring "${selectedNode.label}" in tension with ${contrastingLabels.slice(0, 2).join(', ')}.`
      : relatedLabels.length > 0
      ? `Following "${selectedNode.label}" alongside connected motifs (${relatedLabels.slice(0, 2).join(', ')}).`
      : `Investigating "${selectedNode.label}" from your Taste Graph.`;

  return {
    id: `scry_ctx_graph_${selectedNode.id}_${Date.now()}`,
    ownerId,
    origin: 'taste_graph',
    label: selectedNode.label,
    querySeed: queryParts.join(' :: '),
    summary: relSummary,
    sourceNodeIds: Array.from(new Set(sourceNodeIds)),
    sourceNodeLabels: [selectedNode.label],
    relatedNodeLabels: Array.from(new Set(relatedLabels)).slice(0, 6),
    contrastingNodeLabels: Array.from(new Set(contrastingLabels)).slice(0, 4),
    excludedBoundaryLabels: Array.from(new Set(excludedBoundaryLabels)),
    evidenceIds,
    sourceMioIds: [],
    projectId: activeProjectId,
    projectTitle: activeProjectTitle,
    preferredMode: mode,
    createdAt: new Date().toISOString(),
  };
}

/**
 * Compiles a structured ScryInquiryContext from an AestheticObservation.
 */
export function buildScryContextFromObservation(params: {
  ownerId: string;
  observation: AestheticObservation;
  excludedBoundaryLabels?: string[];
  preferredMode?: IntuitionDiscoveryMode;
}): ScryInquiryContext {
  const { ownerId, observation, excludedBoundaryLabels = [], preferredMode } = params;
  const revokedIds = loadRevokedEvidenceIds(ownerId);
  const label = observation.correctedLabel || observation.label;

  let querySeed = label;
  let mode: IntuitionDiscoveryMode = preferredMode || 'resonate';
  const contrastingLabels: string[] = [];

  if (observation.type === 'tension' && observation.tensionPair) {
    querySeed = `${observation.tensionPair.poleA.label} :: ${observation.tensionPair.poleB.label}`;
    contrastingLabels.push(observation.tensionPair.poleB.label);
    mode = preferredMode || 'bridge';
  } else if (observation.type === 'counterpoint') {
    mode = preferredMode || 'disrupt';
  } else if (observation.type === 'rediscovery' || observation.type === 'evolution') {
    mode = preferredMode || 'bridge';
  }

  return {
    id: `scry_ctx_obs_${observation.id}_${Date.now()}`,
    ownerId,
    origin: 'observation',
    label,
    querySeed,
    summary: observation.correctedSummary || observation.summary,
    sourceNodeIds: observation.relatedGraphNodeIds || [],
    sourceNodeLabels: [label],
    relatedNodeLabels: observation.tensionPair ? [observation.tensionPair.poleA.label] : [],
    contrastingNodeLabels: contrastingLabels,
    excludedBoundaryLabels,
    evidenceIds: observation.evidenceIds.filter((id) => !revokedIds.has(id)),
    sourceMioIds: observation.sourceMioIds.filter((id) => !revokedIds.has(id)),
    projectId: observation.projectId,
    preferredMode: mode,
    createdAt: new Date().toISOString(),
  };
}

/**
 * Compiles up to 4 personalized Scry Inquiry Starters from eligible observations,
 * or clearly labeled general editorial prompts when personalization is off or history is absent.
 */
export function compileScryInquiryStarters(params: {
  ownerId: string;
  observations: AestheticObservation[];
  excludedBoundaryLabels?: string[];
  preferences: IntelligencePreferences;
}): ScryInquiryStarter[] {
  const { ownerId, observations, excludedBoundaryLabels = [], preferences } = params;

  if (!preferences.personalizedDiscoveriesEnabled) {
    return GENERAL_EDITORIAL_STARTERS.slice(0, 3);
  }

  const revokedIds = loadRevokedEvidenceIds(ownerId);
  const excludedSet = new Set(excludedBoundaryLabels.map(normalizeCanonicalKey));

  const eligibleObs = observations.filter((o) => {
    if (!o || o.ownerId !== ownerId) return false;
    if (o.status === 'dismissed' || o.status === 'suppressed' || o.status === 'revoked') return false;
    const validEvidence = o.evidenceIds.filter((id) => !revokedIds.has(id));
    if (validEvidence.length === 0) return false;
    if (excludedSet.has(normalizeCanonicalKey(o.correctedLabel || o.label))) return false;
    return true;
  });

  if (eligibleObs.length === 0) {
    return GENERAL_EDITORIAL_STARTERS.slice(0, 3);
  }

  const starters: ScryInquiryStarter[] = [];
  const usedIds = new Set<string>();

  const pushFromObs = (
    obs: AestheticObservation | undefined,
    kind: ScryInquiryStarter['kind'],
    eyebrow: string,
    mode: IntuitionDiscoveryMode
  ) => {
    if (!obs || usedIds.has(obs.id) || starters.length >= 4) return;
    usedIds.add(obs.id);
    const ctx = buildScryContextFromObservation({
      ownerId,
      observation: obs,
      excludedBoundaryLabels,
      preferredMode: mode,
    });
    starters.push({
      id: `starter_${kind}_${obs.id}`,
      kind,
      eyebrow,
      prompt: ctx.querySeed,
      rationale: obs.correctedSummary || obs.summary,
      isPersonalized: true,
      recommendedMode: mode,
      evidenceIds: ctx.evidenceIds,
      sourceMioIds: ctx.sourceMioIds,
      context: ctx,
    });
  };

  // 1. Pick up a thread (emerging or recent recurrence)
  const threadObs =
    eligibleObs.find((o) => o.type === 'emergence') ||
    eligibleObs.find((o) => o.type === 'recurrence' || o.type === 'affinity');
  pushFromObs(threadObs, 'pick_up_thread', 'Pick up a thread', 'resonate');

  // 2. Follow a connection (tension or evolution bridging two registers)
  const connectionObs =
    eligibleObs.find((o) => o.type === 'tension' && !usedIds.has(o.id)) ||
    eligibleObs.find((o) => o.type === 'evolution' && !usedIds.has(o.id));
  pushFromObs(connectionObs, 'follow_connection', 'Follow a connection', 'bridge');

  // 3. Challenge my taste (counterpoint or contrasting tension — only if counterpoints enabled)
  if (preferences.creativeCounterpointsEnabled) {
    const challengeObs =
      eligibleObs.find((o) => o.type === 'counterpoint' && !usedIds.has(o.id)) ||
      eligibleObs.find((o) => o.type === 'tension' && !usedIds.has(o.id)) ||
      eligibleObs.find((o) => o.type === 'affinity' && !usedIds.has(o.id));
    if (challengeObs && !usedIds.has(challengeObs.id)) {
      usedIds.add(challengeObs.id);
      const label = challengeObs.correctedLabel || challengeObs.label;
      const counterpointPrompt = buildBoundarySafeCounterpointPrompt(
        label,
        excludedBoundaryLabels
      );
      if (counterpointPrompt) {
        const ctx = buildScryContextFromObservation({
          ownerId,
          observation: challengeObs,
          excludedBoundaryLabels,
          preferredMode: 'disrupt',
        });
        ctx.querySeed = counterpointPrompt;
        starters.push({
          id: `starter_challenge_${challengeObs.id}`,
          kind: 'challenge_taste',
          eyebrow: 'Challenge my taste',
          prompt: counterpointPrompt,
          rationale: `Offers a deliberate counterpoint to "${label}" while respecting your explicit boundaries.`,
          isPersonalized: true,
          recommendedMode: 'disrupt',
          evidenceIds: ctx.evidenceIds,
          sourceMioIds: ctx.sourceMioIds,
          context: ctx,
        });
      }
    }
  }

  // 4. Rediscover (older eligible reference)
  const rediscoverObs = eligibleObs.find((o) => o.type === 'rediscovery' && !usedIds.has(o.id));
  pushFromObs(rediscoverObs, 'rediscover', 'Rediscover', 'bridge');

  return starters.slice(0, 4);
}

/**
 * Generates a deliberate contrast prompt that NEVER violates explicit creator boundaries.
 */
export function buildBoundarySafeCounterpointPrompt(
  baseLabel: string,
  excludedBoundaryLabels: string[]
): string | null {
  const excludedLower = excludedBoundaryLabels.map((b) => b.toLowerCase().trim()).filter(Boolean);
  const candidates = [
    'Tactile hand-bound paper craft',
    'Warm diffused domestic interiors',
    'High-contrast architectural shadow studies',
    'Industrial chrome and clear structural glass',
    'Unfinished raw clay and mineral pigment',
    'Layered archival collage and marginalia',
  ];

  const baseLower = baseLabel.toLowerCase();
  const safeCounterpoint = candidates.find((cand) => {
    const cLower = cand.toLowerCase();
    if (cLower.includes(baseLower) || baseLower.includes(cLower)) return false;
    return !excludedLower.some((ex) => ex.length >= 3 && (cLower.includes(ex) || ex.includes(cLower)));
  });

  if (!safeCounterpoint) return null;
  return `${baseLabel} :: ${safeCounterpoint}`;
}

/**
 * Enforces Section 10.1's 6-level Scry initialization precedence.
 * NEVER falls back to hardcoded "Travertine shadow joints".
 */
export function compileScryInitializationPlan(
  input: ScryInitializationInput
): ScryInitializationPlan {
  const {
    ownerId,
    explicitIncomingQuery,
    activeProject,
    incomingGraphContext,
    observations = [],
    excludedBoundaryLabels = [],
    preferences,
  } = input;

  const starters = compileScryInquiryStarters({
    ownerId,
    observations,
    excludedBoundaryLabels,
    preferences,
  });

  // 1. Explicit incoming inquiry
  const cleanExplicit = (explicitIncomingQuery || '').trim();
  if (cleanExplicit) {
    const parts = cleanExplicit
      .split('::')
      .map((s) => s.trim())
      .filter(Boolean);
    return {
      precedenceLevel: 1,
      precedenceLabel: 'Explicit inquiry',
      initialInputs: parts.length > 0 ? parts : [cleanExplicit],
      activeContext: incomingGraphContext && incomingGraphContext.ownerId === ownerId
        ? incomingGraphContext
        : null,
      recommendedMode: incomingGraphContext?.preferredMode || 'resonate',
      starters,
      isPersonalized: Boolean(incomingGraphContext),
    };
  }

  // 2. Active project context
  if (activeProject && (activeProject.title || activeProject.seedPrompt)) {
    const seed = (activeProject.title || activeProject.seedPrompt || '').trim();
    const projectCtx: ScryInquiryContext = {
      id: `scry_ctx_proj_${activeProject.id}`,
      ownerId,
      origin: 'project',
      label: activeProject.title,
      querySeed: seed,
      summary: `Anchored to active project "${activeProject.title}".`,
      sourceNodeIds: [],
      sourceNodeLabels: [activeProject.title],
      relatedNodeLabels: [],
      contrastingNodeLabels: [],
      excludedBoundaryLabels,
      evidenceIds: [activeProject.id],
      sourceMioIds: [],
      projectId: activeProject.id,
      projectTitle: activeProject.title,
      preferredMode: 'resonate',
      createdAt: new Date().toISOString(),
    };
    return {
      precedenceLevel: 2,
      precedenceLabel: 'Active project context',
      initialInputs: [seed],
      activeContext: projectCtx,
      recommendedMode: 'resonate',
      starters,
      isPersonalized: true,
    };
  }

  // 3. Creator-selected Taste Graph inquiry context
  if (incomingGraphContext && incomingGraphContext.ownerId === ownerId) {
    const parts = incomingGraphContext.querySeed
      .split('::')
      .map((s) => s.trim())
      .filter(Boolean);
    return {
      precedenceLevel: 3,
      precedenceLabel: 'Taste Graph handoff',
      initialInputs: parts.length > 0 ? parts : [incomingGraphContext.label],
      activeContext: incomingGraphContext,
      recommendedMode: incomingGraphContext.preferredMode,
      starters,
      isPersonalized: true,
    };
  }

  // 4. Eligible personalized inquiry starters (keep input empty until creator clicks one, or show starters cleanly)
  const hasPersonalizedStarters = starters.some((s) => s.isPersonalized);
  if (hasPersonalizedStarters) {
    return {
      precedenceLevel: 4,
      precedenceLabel: 'Personalized inquiry starters',
      initialInputs: [''],
      activeContext: null,
      recommendedMode: starters[0]?.recommendedMode || 'resonate',
      starters,
      isPersonalized: true,
    };
  }

  // 5. Clearly labeled general editorial prompts
  if (starters.length > 0) {
    return {
      precedenceLevel: 5,
      precedenceLabel: 'General editorial prompts',
      initialInputs: [''],
      activeContext: null,
      recommendedMode: 'resonate',
      starters,
      isPersonalized: false,
    };
  }

  // 6. Empty inquiry field
  return {
    precedenceLevel: 6,
    precedenceLabel: 'Open inquiry',
    initialInputs: [''],
    activeContext: null,
    recommendedMode: 'resonate',
    starters: [],
    isPersonalized: false,
  };
}

/**
 * Filters out any Scry finding that explicitly matches a creator's rejected boundaries,
 * even in Disrupt mode.
 */
export function filterFindingsAgainstBoundaries(
  findings: ResearchFinding[],
  excludedBoundaryLabels: string[]
): ResearchFinding[] {
  if (!excludedBoundaryLabels || excludedBoundaryLabels.length === 0) return findings;
  const boundaryTerms = excludedBoundaryLabels
    .map((b) => b.toLowerCase().trim())
    .filter((b) => b.length >= 3);
  if (boundaryTerms.length === 0) return findings;

  return findings.filter((finding) => {
    const haystack = `${finding.title} ${finding.category} ${finding.retrievedEvidence} ${finding.modelInterpretation}`.toLowerCase();
    return !boundaryTerms.some((term) => haystack.includes(term));
  });
}

/**
 * Produces a concise "Why this appeared" explanation for a Scry finding,
 * clearly distinguishing retrieved reference evidence from generated interpretation.
 */
export function explainWhyScryResultAppeared(params: {
  finding: ResearchFinding;
  mode: IntuitionDiscoveryMode;
  activeContext?: ScryInquiryContext | null;
}): {
  summary: string;
  epistemicLabel: 'Retrieved reference' | 'Generated interpretation';
  boundarySafeNote?: string;
} {
  const { finding, mode, activeContext } = params;
  const hasGroundedSource = Boolean(
    finding.sourceUri ||
      (finding.retrievedEvidence &&
        !finding.retrievedEvidence.toLowerCase().includes('no external source'))
  );
  const epistemicLabel: 'Retrieved reference' | 'Generated interpretation' = hasGroundedSource
    ? 'Retrieved reference'
    : 'Generated interpretation';

  const parts: string[] = [];
  if (activeContext?.label) {
    if (mode === 'disrupt') {
      parts.push(`Surfaced as a deliberate contrast to "${activeContext.label}"`);
    } else if (mode === 'bridge') {
      parts.push(`Bridges "${activeContext.label}" into ${finding.category || 'an adjacent discipline'}`);
    } else {
      parts.push(`Resonates with "${activeContext.label}"`);
    }
  } else if (finding.matchedZineKeywords && finding.matchedZineKeywords.length > 0) {
    parts.push(`Connects to ${finding.matchedZineKeywords.slice(0, 2).join(' and ')}`);
  } else if (finding.whyItConnects) {
    parts.push(finding.whyItConnects.slice(0, 120));
  } else {
    parts.push(`Matched your current ${DISCOVERY_MODE_DEFINITIONS[mode].label.toLowerCase()} inquiry`);
  }

  return {
    summary: parts.join(' · '),
    epistemicLabel,
    boundarySafeNote:
      mode === 'disrupt' && activeContext?.excludedBoundaryLabels?.length
        ? 'Filtered against your excluded boundaries.'
        : undefined,
  };
}

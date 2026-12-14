/**
 * MIMI.YOU — Mimi Intuition (Aesthetic Intelligence, Taste Graph & Scry Evolution)
 * Core domain contracts & lifecycle definitions.
 */

import type { MimiIntelligenceObject } from './mimiIntelligence';

export type AestheticDimension =
  | 'material'
  | 'colour'
  | 'lighting'
  | 'composition'
  | 'typography'
  | 'texture'
  | 'atmosphere'
  | 'cultural_reference'
  | 'spatial_quality'
  | 'emotional_quality'
  | 'editorial_behavior';

export const AESTHETIC_DIMENSIONS: readonly AestheticDimension[] = [
  'material',
  'colour',
  'lighting',
  'composition',
  'typography',
  'texture',
  'atmosphere',
  'cultural_reference',
  'spatial_quality',
  'emotional_quality',
  'editorial_behavior',
] as const;

export interface AestheticAttribute {
  dimension: AestheticDimension;
  label: string;
  canonicalKey: string;
  sourceQuote?: string;
  /** True only when extracted from explicit user-authored text or verified metadata */
  isVerifiedProvenance: boolean;
}

export type AestheticObservationType =
  | 'affinity'
  | 'recurrence'
  | 'emergence'
  | 'tension'
  | 'evolution'
  | 'rediscovery'
  | 'counterpoint'
  | 'boundary';

export type ObservationStatus =
  | 'proposed'
  | 'confirmed'
  | 'corrected'
  | 'dismissed'
  | 'suppressed'
  | 'revoked';

export type ObservationScope = 'session' | 'project' | 'personal';

/**
 * Qualitative evidence strength — deliberately avoids uncalibrated percentages
 * such as "94% match".
 */
export type EvidenceStrengthLabel =
  | 'Just noticed'
  | 'Emerging'
  | 'Recurring'
  | 'Confirmed by you';

export interface AestheticObservationEvidenceRef {
  id: string;
  kind: 'mio' | 'pocket' | 'zine' | 'scry' | 'anchor' | 'taste_node' | 'tailor';
  label: string;
  chamber?: string;
  projectId?: string;
  createdAt?: string;
  approvalState?: string;
  /** Deduplication fingerprint so crops/re-uploads of one artifact count once */
  sourceFingerprint?: string;
}

export interface AestheticObservation {
  id: string;
  ownerId: string;
  type: AestheticObservationType;
  label: string;
  summary: string;
  dimensions: AestheticDimension[];
  evidenceIds: string[];
  sourceMioIds: string[];
  relatedGraphNodeIds: string[];
  /** Independent (deduplicated) evidence count */
  independentSourceCount: number;
  /** Number of distinct projects/zines supporting this observation */
  independentProjectCount: number;
  /** Structured references for Evidence Drawer inspection */
  evidenceRefs?: AestheticObservationEvidenceRef[];
  /** For tension observations, paired poles with evidence on each side */
  tensionPair?: {
    poleA: { label: string; evidenceIds: string[] };
    poleB: { label: string; evidenceIds: string[] };
  };
  /** For evolution observations, earlier vs recent windows */
  evolutionSpan?: {
    earlierLabel: string;
    recentLabel: string;
    emergingLabel?: string;
  };
  scope: ObservationScope;
  projectId?: string;
  /** Qualitative evidence strength (0..1 internal score paired with readable label) */
  evidenceStrengthScore: number;
  evidenceStrengthLabel: EvidenceStrengthLabel;
  /** Internal heuristic confidence (never surfaced as a raw uncalibrated percentage) */
  confidence: number;
  status: ObservationStatus;
  createdAt: string;
  updatedAt: string;
  lastSurfacedAt?: string;
  dismissedUntil?: string;
  correctedLabel?: string;
  correctedSummary?: string;
}

export interface RankingSignals {
  contextRelevance: number;
  semanticSimilarity: number;
  evidenceStrength: number;
  explicitPreference: number;
  temporalRelevance: number;
  discoveryValue: number;
}

export type SuggestionCategory =
  | 'recognition'
  | 'connection'
  | 'counterpoint'
  | 'rediscovery'
  | 'evolution';

export type SuggestionSurface =
  | 'home'
  | 'pocket'
  | 'studio'
  | 'scry'
  | 'taste_graph'
  | 'tailor'
  | 'archive'
  | 'loom';

export type MimiVoiceRole = 'archivist' | 'curator' | 'editor' | 'muse' | 'critic';

export type SuggestionActionType =
  | 'explore_scry'
  | 'inspect_evidence'
  | 'confirm_personal'
  | 'keep_project_only'
  | 'preview_studio'
  | 'correct'
  | 'dismiss'
  | 'suppress'
  | 'revoke';

export interface SuggestionAction {
  type: SuggestionActionType;
  label: string;
  scryContext?: ScryInquiryContext;
  studioPreviewPatch?: {
    summary: string;
    promptAddition?: string;
    aestheticDirectives?: string[];
  };
}

export interface MimiSuggestion {
  id: string;
  ownerId: string;
  surface: SuggestionSurface;
  category: SuggestionCategory;
  voiceRole: MimiVoiceRole;
  observationId?: string;
  title: string;
  body: string;
  rationale: string;
  evidenceIds: string[];
  sourceMioIds: string[];
  evidenceStrengthLabel: EvidenceStrengthLabel;
  /** Normalized 0..1 contextual relevance score */
  relevanceScore: number;
  rankingSignals?: RankingSignals;
  actions: SuggestionAction[];
  status: 'active' | 'accepted' | 'dismissed' | 'suppressed' | 'expired';
  scope: ObservationScope;
  projectId?: string;
  createdAt: string;
  expiresAt?: string;
}

export type IntuitionDiscoveryMode = 'resonate' | 'bridge' | 'disrupt';

export type ScryStarterKind =
  | 'pick_up_thread'
  | 'follow_connection'
  | 'challenge_taste'
  | 'rediscover'
  | 'general_editorial';

export interface ScryInquiryContext {
  id: string;
  ownerId: string;
  origin: 'taste_graph' | 'project' | 'pocket' | 'observation' | 'starter' | 'manual';
  label: string;
  querySeed: string;
  summary?: string;
  sourceNodeIds: string[];
  sourceNodeLabels: string[];
  relatedNodeLabels: string[];
  contrastingNodeLabels: string[];
  excludedBoundaryLabels: string[];
  evidenceIds: string[];
  sourceMioIds: string[];
  projectId?: string;
  projectTitle?: string;
  preferredMode: IntuitionDiscoveryMode;
  createdAt: string;
}

export interface ScryInquiryStarter {
  id: string;
  kind: ScryStarterKind;
  eyebrow: string;
  prompt: string;
  rationale: string;
  isPersonalized: boolean;
  recommendedMode: IntuitionDiscoveryMode;
  evidenceIds: string[];
  sourceMioIds: string[];
  context?: ScryInquiryContext;
}

export type FeedbackAction =
  | 'confirm'
  | 'project_only'
  | 'explore'
  | 'dismiss'
  | 'correct'
  | 'suppress'
  | 'revoke';

export interface SuggestionFeedback {
  id: string;
  ownerId: string;
  suggestionId: string;
  observationId?: string;
  action: FeedbackAction;
  correctedText?: string;
  correctedScope?: ObservationScope;
  note?: string;
  createdAt: string;
}

export interface SuggestionSuppression {
  id: string;
  ownerId: string;
  targetType: 'observation' | 'motif' | 'dimension' | 'suggestion' | 'counterpoint';
  targetKey: string;
  label: string;
  reason?: string;
  /** Permanent when explicitly suppressed; timed ISO date when dismissed for cooldown */
  expiresAt?: string;
  createdAt: string;
}

export type IntelligenceFrequency = 'quiet' | 'balanced' | 'curious';

export interface IntelligencePreferences {
  ownerId: string;
  /** Master permission for personalized discoveries from creator memory */
  personalizedDiscoveriesEnabled: boolean;
  /** Proactive observations in Home / Pocket / Studio */
  proactiveObservationsEnabled: boolean;
  /** Creative counterpoints and Disrupt mode proposals */
  creativeCounterpointsEnabled: boolean;
  /** Cross-project suggestions (linking patterns across separate projects) */
  crossProjectSuggestionsEnabled: boolean;
  /** Cadence control */
  suggestionFrequency: IntelligenceFrequency;
  updatedAt: string;
}

export interface SemanticIndexMetadata {
  ownerId: string;
  version: number;
  indexedItemCount: number;
  evidenceRevisionHash: string;
  lastIndexedAt: string;
  embeddingModel: string;
}

export interface RetrievedSemanticEvidence {
  mio: MimiIntelligenceObject;
  relevanceScore: number; // 0..1 normalized
  legacyScore: number; // 0..100 backward-compatible score
  signals: {
    exactPreference: number;
    vectorSimilarity: number;
    attributeOverlap: number;
    graphProximity: number;
    projectContext: number;
    recency: number;
    feedbackBoost: number;
  };
  matchedDimensions: AestheticDimension[];
  matchedAttributes: string[];
  whyRelevant: string;
  sourceFingerprint: string;
}

export interface EligibilityContext {
  ownerId: string;
  activeProjectId?: string;
  chamber?: string | SuggestionSurface;
  requireReuseConsent?: boolean;
  includePending?: boolean;
  includeProposed?: boolean;
  excludedKeys?: Set<string>;
  revokedIds?: Set<string>;
}

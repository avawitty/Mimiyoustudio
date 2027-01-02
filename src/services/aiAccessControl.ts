import { createHash, randomBytes } from 'node:crypto';
import type { EntitlementTierId, MimiCapability, MimiKeyScope } from '../types/commerce';
import { microsToCredits } from '../data/creditPacks';
import type { VerifiedFirebaseCaller } from './firestoreV2AuthPoC';
import {
  DISTRIBUTED_AI_COLLECTIONS,
  DistributedStoreUnavailableError,
  resolveDistributedAiUsageBackend,
  type DistributedAiUsageBackend,
  type DistributedTxContext,
} from './distributedAiUsageStore';

export type AiFundingMode = 'managed' | 'byok';
export type AiExecutionDecision = 'allowed' | 'rejected' | 'downgraded' | 'user_cancelled';

export interface AiAccessEndpointPolicy {
  endpointKey: string;
  requiredScope: MimiKeyScope;
  defaultModel: string;
  /** Minimum platform tier required when platform-funded (`managed`) */
  minManagedTier: EntitlementTierId;
  /** Minimum platform tier required even when user supplies their own BYOK key (prevents tier bypass) */
  minPlatformTier: EntitlementTierId;
  requiredCapability?: MimiCapability;
  allowByokForPersonalStudio: boolean;
  maxBatchSize?: number;
}

export interface TierBudgetPolicy {
  tier: EntitlementTierId;
  rateLimitPerMinute: number;
  maxConcurrent: number;
  dailyRequestCap: number;
  introLifetimeMicros: number;
  dailyBudgetMicros: number;
  monthlyBudgetMicros: number;
  allowSearchGrounding: boolean;
  allowArgonDeepThink: boolean;
}

export interface UsageMetadataLike {
  promptTokenCount?: number;
  candidatesTokenCount?: number;
  thoughtsTokenCount?: number;
  cachedContentTokenCount?: number;
  totalTokenCount?: number;
  groundingSearchCount?: number;
}

export interface AiTelemetryLedgerRecord {
  recordId: string;
  uid: string;
  tier: EntitlementTierId;
  fundingMode: AiFundingMode;
  provider: 'google-gemini' | 'groq' | 'vercel-ai-gateway' | 'mixed';
  model: string;
  endpoint: string;
  capability: string;
  estimatedCostMicros: number;
  actualCostMicros: number;
  promptTokens: number;
  outputTokens: number;
  thoughtTokens: number;
  groundingCount: number;
  retries: number;
  concurrencySlot: number;
  dailyUsedMicros: number;
  monthlyUsedMicros: number;
  decision: AiExecutionDecision;
  reasonCode: string;
  createdAt: string;
}

export interface AiReservationHandle {
  reservationId: string;
  uid: string;
  canonicalEmailHash: string | null;
  tier: EntitlementTierId;
  fundingMode: AiFundingMode;
  endpoint: string;
  capability: string;
  model: string;
  estimatedCostMicros: number;
  allowanceReservedMicros?: number;
  creditReservedMicros?: number;
  concurrencySlot: number;
  dailyUsedMicros: number;
  monthlyUsedMicros: number;
  createdAtMs: number;
  expiresAtMs: number;
  requestId?: string | null;
}

export interface AiRuntimeControls {
  emergencyShutdown: boolean;
  maxGlobalDailyBudgetMicros: number | null;
  maxGlobalMonthlyBudgetMicros: number | null;
  blockedEndpoints: string[];
  disabledModels: string[];
  disableSearchGrounding: boolean;
  reason: string | null;
  updatedBy: string | null;
  updatedAt: string | null;
}

export interface AiAccessAuthorizationInput {
  caller: VerifiedFirebaseCaller;
  endpoint: string;
  model?: string;
  fundingMode: AiFundingMode;
  hasValidByokKey: boolean;
  resolvedTier: EntitlementTierId;
  billingActionRequired?: boolean;
  mimiKeyValidation?: {
    present: boolean;
    valid: boolean;
    uid?: string;
    tier?: EntitlementTierId;
    rateLimitPerMinute?: number;
    scopes?: MimiKeyScope[];
    reason?: string;
  };
  batchSize?: number;
  estimatedInputTokens?: number;
  estimatedOutputTokens?: number;
  requestedSearchGrounding?: boolean;
  compositionMode?: string;
  organizationClaimId?: string | null;
  clientIp?: string | null;
  requestId?: string | null;
}

export interface AiAccessAuthorizationResult {
  allowed: boolean;
  httpStatus: number;
  code: string;
  message: string;
  reservation?: AiReservationHandle;
  downgrades?: {
    searchGroundingDisabled?: boolean;
  };
  remainingIntroMicros: number;
  remainingDailyMicros: number;
  remainingMonthlyMicros: number;
  remainingCreditMicros?: number;
}

export interface CommercialEntitlementFlags {
  personalCreationAlwaysFree: true;
  individualProfessionalUse: boolean;
  publicExhibitionAndEmbeds: boolean;
  smallStudioHouseOperations: boolean;
  organizationLicensingRequiredForTeams: true;
}

export interface AiFinancialMeasuresSummary {
  /** Pre-flight conservative budget currently reserved across active in-flight executions */
  inFlightEstimatedReservedMicros: number;
  /** Reconciled upstream provider expenditure for the current UTC day */
  reconciledDailyProviderCostMicros: number;
  /** Reconciled upstream provider expenditure for the current UTC month */
  reconciledMonthlyProviderCostMicros: number;
  /** Explicit separation between direct provider spend and fully-loaded contribution estimates */
  fullyLoadedContributionNote: string;
}

export interface AiAccessStatusSnapshot {
  uid: string;
  tier: EntitlementTierId;
  emailVerified: boolean;
  emergencyShutdownActive: boolean;
  globalSpendCapReached: boolean;
  introBudgetMicros: number;
  introUsedMicros: number;
  introRemainingMicros: number;
  introRemainingCredits: number;
  dailyBudgetMicros: number;
  dailyUsedMicros: number;
  dailyRemainingMicros: number;
  dailyRemainingCredits: number;
  monthlyBudgetMicros: number;
  monthlyUsedMicros: number;
  monthlyRemainingMicros: number;
  monthlyRemainingCredits: number;
  creditBalanceMicros: number;
  creditBalanceCredits: number;
  lifetimeCreditsPurchasedMicros: number;
  rateLimitPerMinute: number;
  maxConcurrent: number;
  activeConcurrency: number;
  requestsLastMinute: number;
  requestsToday: number;
  dailyRequestCap: number;
  byokAllowedForPersonalStudio: boolean;
  commercialRightsActive: boolean;
  commercialEntitlements: CommercialEntitlementFlags;
  financialMeasures: AiFinancialMeasuresSummary;
  distributedBackendKind: string;
}

export interface AiAccessControlOptions {
  distributedBackend?: DistributedAiUsageBackend;
  storePath?: string;
  env?: Record<string, string | undefined>;
  nowFn?: () => number;
  maxLedgerEntries?: number;
  concurrencyLeaseTtlMs?: number;
  idempotencyTtlMs?: number;
}

const TIER_RANK: Record<EntitlementTierId, number> = {
  free_reader: 0,
  corps: 1,
  atelier: 2,
  patron: 3,
};

const MICROS_PER_USD = 1_000_000;
const RESERVATION_COLLECTION = 'ai_reservations';
const DEFAULT_LEASE_TTL_MS = 180_000; // 3 minutes lease recovery for crashed lambdas
const DEFAULT_IDEMPOTENCY_TTL_MS = 300_000; // 5 minutes duplicate-request protection
export const GLOBAL_SPEND_SHARD_COUNT = 8;
export const GLOBAL_SHARD_DOC_IDS = Array.from(
  { length: GLOBAL_SPEND_SHARD_COUNT },
  (_, idx) => `periods_shard_${idx}`
);

export function selectGlobalSpendShardDocId(seedId: string): string {
  const digest = createHash('sha256').update(seedId || 'default', 'utf8').digest();
  const shardIdx = digest[0] % GLOBAL_SPEND_SHARD_COUNT;
  return `periods_shard_${shardIdx}`;
}

export const FULLY_LOADED_CONTRIBUTION_COMMENTARY =
  'Direct provider spend measures reconciled model/grounding/media inference only. Fully-loaded contribution estimates additionally incorporate Stripe settlement fees (2.9% + $0.30), hosting/database I/O, and support overhead as non-guaranteed planning estimates; hypothetical future provider rate increases (including Dec/Jan scenarios) remain unverified assumptions until published in official provider pricing documentation.';

/**
 * Verified November 2026 baseline provider unit rates expressed in USD micro-dollars ($1e-6).
 * Includes flat per-image / per-clip / per-grounding query rates for atomic pre-flight budgeting.
 */
export const MODEL_PRICING_MICROS: Record<
  string,
  {
    inputPer1M: number;
    outputPer1M: number;
    audioInputPer1M?: number;
    perImageMicros?: number;
    perVideo5sMicros?: number;
    perAudioReqMicros?: number;
    perSearchQueryMicros?: number;
  }
> = {
  // Conservative list-price accounting; the Groq account plan determines actual billing.
  'groq/openai/gpt-oss-20b': { inputPer1M: 170_000, outputPer1M: 360_000 },
  // Conservative per-image floors; actual provider charges depend on resolution/token usage.
  'google/gemini-3.1-flash-image-preview': { inputPer1M: 500_000, outputPer1M: 3_000_000, perImageMicros: 150_000 },
  'google/gemini-nano-banana-2.1': { inputPer1M: 1_500_000, outputPer1M: 7_500_000, perImageMicros: 150_000 },
  'google/gemini-2.5-flash-image': { inputPer1M: 500_000, outputPer1M: 3_000_000, perImageMicros: 150_000 },
  'google/gemini-3-pro-image': { inputPer1M: 2_000_000, outputPer1M: 12_000_000, perImageMicros: 300_000 },
  'google/gemini-3.8-flash-lite-tts': { inputPer1M: 500_000, outputPer1M: 6_000_000, perAudioReqMicros: 3_000 },
  'google/gemini-embedding-2': { inputPer1M: 200_000, outputPer1M: 0 },
  'google/gemini-3.8-flash': { inputPer1M: 750_000, outputPer1M: 3_750_000 },
  'google/gemini-3.1-flash-lite': { inputPer1M: 250_000, outputPer1M: 1_500_000 },
  'google/gemini-4-hydrogen': { inputPer1M: 1_500_000, outputPer1M: 7_500_000 },
  'google/gemini-4-argon': { inputPer1M: 4_000_000, outputPer1M: 20_000_000 },
  'gemini-3.1-flash-lite': {
    inputPer1M: 250_000,
    outputPer1M: 1_500_000,
    perSearchQueryMicros: 35_000,
  },
  'gemini-3.8-flash': {
    inputPer1M: 250_000,
    outputPer1M: 1_500_000,
    audioInputPer1M: 500_000,
    perSearchQueryMicros: 35_000,
  },
  'gemini-4-hydrogen': {
    inputPer1M: 250_000,
    outputPer1M: 1_500_000,
    perSearchQueryMicros: 35_000,
  },
  'gemini-4-argon': {
    inputPer1M: 1_250_000,
    outputPer1M: 10_000_000,
    perSearchQueryMicros: 35_000,
  },
  'gemini-nano-banana-2.1': {
    inputPer1M: 250_000,
    outputPer1M: 1_500_000,
    perImageMicros: 67_000,
  },
  'gemini-nano-banana-3': {
    inputPer1M: 1_500_000,
    outputPer1M: 7_500_000,
    perImageMicros: 140_000,
  },
  'gemini-3.1-flash-lite-image': {
    inputPer1M: 250_000,
    outputPer1M: 1_500_000,
    perImageMicros: 20_000,
  },
  'cloudflare/flux-1-schnell': {
    inputPer1M: 0,
    outputPer1M: 0,
    perImageMicros: 0,
  },
  'gemini-3.5-transcribe': {
    inputPer1M: 250_000,
    outputPer1M: 1_500_000,
    audioInputPer1M: 500_000,
  },
  'gemini-3-pro-image': {
    inputPer1M: 1_250_000,
    outputPer1M: 10_000_000,
    perImageMicros: 134_000,
  },
  'gemini-omni-1.1-flash': {
    inputPer1M: 250_000,
    outputPer1M: 1_500_000,
    perVideo5sMicros: 250_000,
  },
  'gemini-omni-1.2-flash': {
    inputPer1M: 250_000,
    outputPer1M: 1_500_000,
    perVideo5sMicros: 250_000,
  },
  'gemini-3.8-flash-lite-tts': {
    inputPer1M: 100_000,
    outputPer1M: 600_000,
    perAudioReqMicros: 3_000,
  },
  'gemini-3.8-flash-tts': {
    inputPer1M: 250_000,
    outputPer1M: 1_500_000,
    perAudioReqMicros: 9_000,
  },
  'lyria-3-clip-preview': {
    inputPer1M: 0,
    outputPer1M: 0,
    perAudioReqMicros: 40_000,
  },
  'lyria-3-pro-preview': {
    inputPer1M: 0,
    outputPer1M: 0,
    perAudioReqMicros: 80_000,
  },
  'gemini-embedding-2': {
    inputPer1M: 200_000,
    outputPer1M: 0,
  },
  'gemini-decision-1': {
    inputPer1M: 250_000,
    outputPer1M: 0,
  },
  'deep-research-preview-04-2026': {
    inputPer1M: 2_000_000,
    outputPer1M: 12_000_000,
    perSearchQueryMicros: 35_000,
  },
  'deep-research-max-preview-04-2026': {
    inputPer1M: 3_000_000,
    outputPer1M: 15_000_000,
    perSearchQueryMicros: 35_000,
  },
  'gemini-3.8-live': {
    inputPer1M: 500_000,
    outputPer1M: 2_000_000,
    perAudioReqMicros: 50_000,
  },
  'gemini-4-live-translate': {
    inputPer1M: 400_000,
    outputPer1M: 1_600_000,
    perAudioReqMicros: 40_000,
  },
  'gemini-3.5-live-translate-preview': {
    inputPer1M: 400_000,
    outputPer1M: 1_600_000,
    perAudioReqMicros: 40_000,
  },
};

export const AI_ENDPOINT_POLICIES: Record<string, AiAccessEndpointPolicy> = {
  '/api/translate/batch': {
    endpointKey: '/api/translate/batch', requiredScope: 'studio:compose', defaultModel: 'gemini-4-hydrogen',
    minManagedTier: 'free_reader', minPlatformTier: 'free_reader', allowByokForPersonalStudio: true,
  },
  '/api/query/interpret': {
    endpointKey: '/api/query/interpret', requiredScope: 'studio:compose', defaultModel: 'gemini-4-hydrogen',
    minManagedTier: 'free_reader', minPlatformTier: 'free_reader', allowByokForPersonalStudio: true,
  },
  '/api/gemini/seasonal-synthesis': {
    endpointKey: '/api/gemini/seasonal-synthesis', requiredScope: 'studio:compose', defaultModel: 'gemini-4-hydrogen',
    minManagedTier: 'free_reader', minPlatformTier: 'free_reader', allowByokForPersonalStudio: true,
  },
  '/api/gemini/zine': {
    endpointKey: '/api/gemini/zine',
    requiredScope: 'studio:compose',
    defaultModel: 'gemini-4-hydrogen',
    minManagedTier: 'free_reader',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
    maxBatchSize: 12,
  },
  '/api/gemini/enrich-specialized-plates': {
    endpointKey: '/api/gemini/enrich-specialized-plates',
    requiredScope: 'studio:compose',
    defaultModel: 'gemini-4-hydrogen',
    minManagedTier: 'free_reader',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
    maxBatchSize: 12,
  },
  '/api/gemini/transcribe': {
    endpointKey: '/api/gemini/transcribe',
    requiredScope: 'studio:compose',
    defaultModel: 'gemini-3.5-transcribe',
    minManagedTier: 'free_reader',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
  },
  '/api/gemini/fast-spark': {
    endpointKey: '/api/gemini/fast-spark',
    requiredScope: 'studio:compose',
    defaultModel: 'gemini-3.1-flash-lite',
    minManagedTier: 'free_reader',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
  },
  '/api/gemini/tailor-commencer': {
    endpointKey: '/api/gemini/tailor-commencer',
    requiredScope: 'studio:compose',
    defaultModel: 'gemini-4-hydrogen',
    minManagedTier: 'free_reader',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
    maxBatchSize: 9,
  },
  '/api/gemini/brand-dossier': {
    endpointKey: '/api/gemini/brand-dossier',
    requiredScope: 'studio:compose',
    defaultModel: 'gemini-4-hydrogen',
    minManagedTier: 'atelier',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
  },
  '/api/gemini/task-intelligence': {
    endpointKey: '/api/gemini/task-intelligence',
    requiredScope: 'studio:compose',
    defaultModel: 'gemini-3.1-flash-lite',
    minManagedTier: 'free_reader',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
  },
  '/api/gemini/analyze-media': {
    endpointKey: '/api/gemini/analyze-media',
    requiredScope: 'studio:compose',
    defaultModel: 'gemini-4-hydrogen',
    minManagedTier: 'free_reader',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
  },
  '/api/gemini/sonic-decouple': {
    endpointKey: '/api/gemini/sonic-decouple',
    requiredScope: 'darkroom:read',
    defaultModel: 'gemini-4-hydrogen',
    minManagedTier: 'atelier',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
  },
  '/api/gemini/idiolect-synthesize': {
    endpointKey: '/api/gemini/idiolect-synthesize',
    requiredScope: 'studio:compose',
    defaultModel: 'gemini-4-hydrogen',
    minManagedTier: 'free_reader',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
  },
  '/api/gemini/loom-compile': {
    endpointKey: '/api/gemini/loom-compile',
    requiredScope: 'studio:compose',
    defaultModel: 'gemini-4-hydrogen',
    minManagedTier: 'free_reader',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
  },
  '/api/gemini/generate-image': {
    endpointKey: '/api/gemini/generate-image',
    requiredScope: 'studio:compose',
    defaultModel: 'gemini-3.1-flash-lite-image',
    minManagedTier: 'free_reader',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
  },
  '/api/gemini/edit-image': {
    endpointKey: '/api/gemini/edit-image',
    requiredScope: 'studio:compose',
    defaultModel: 'gemini-3.1-flash-lite-image',
    minManagedTier: 'free_reader',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
  },
  '/api/character/generate-base-doll': {
    endpointKey: '/api/character/generate-base-doll',
    requiredScope: 'studio:compose',
    defaultModel: 'gemini-3.1-flash-lite-image',
    minManagedTier: 'free_reader',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
  },
  '/api/character/generate-code-doll': {
    endpointKey: '/api/character/generate-code-doll',
    requiredScope: 'studio:compose',
    defaultModel: 'gemini-3.1-flash-lite-image',
    minManagedTier: 'free_reader',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
  },
  '/api/gemini/generate-video': {
    endpointKey: '/api/gemini/generate-video',
    requiredScope: 'studio:compose',
    defaultModel: 'gemini-omni-1.2-flash',
    minManagedTier: 'atelier',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
  },
  '/api/gemini/zine-trailer': {
    endpointKey: '/api/gemini/zine-trailer',
    requiredScope: 'studio:compose',
    defaultModel: 'gemini-omni-1.2-flash',
    minManagedTier: 'atelier',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
  },
  '/api/gemini/zine-trailer/:id': {
    endpointKey: '/api/gemini/zine-trailer/:id',
    requiredScope: 'studio:compose',
    defaultModel: 'gemini-omni-1.2-flash',
    minManagedTier: 'free_reader',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
  },
  '/api/gemini/zine-trailer/:id/media': {
    endpointKey: '/api/gemini/zine-trailer/:id/media',
    requiredScope: 'studio:compose',
    defaultModel: 'gemini-omni-1.2-flash',
    minManagedTier: 'free_reader',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
  },
  '/api/read-aloud/tts': {
    endpointKey: '/api/read-aloud/tts', requiredScope: 'studio:compose',
    defaultModel: 'google/gemini-3.8-flash-lite-tts', minManagedTier: 'free_reader',
    minPlatformTier: 'free_reader', allowByokForPersonalStudio: true,
  },
  '/api/gemini/tts': {
    endpointKey: '/api/gemini/tts',
    requiredScope: 'studio:compose',
    defaultModel: 'gemini-3.8-flash-lite-tts',
    minManagedTier: 'free_reader',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
  },
  '/api/gemini/music': {
    endpointKey: '/api/gemini/music',
    requiredScope: 'studio:compose',
    defaultModel: 'lyria-3-clip-preview',
    minManagedTier: 'atelier',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
  },
  '/api/gemini/chat': {
    endpointKey: '/api/gemini/chat',
    requiredScope: 'studio:compose',
    defaultModel: 'gemini-4-hydrogen',
    minManagedTier: 'free_reader',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
  },
  '/api/gemini/archivist-oracle': {
    endpointKey: '/api/gemini/archivist-oracle',
    requiredScope: 'studio:compose',
    defaultModel: 'gemini-4-hydrogen',
    minManagedTier: 'free_reader',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
  },
  '/api/gemini/season-report': {
    endpointKey: '/api/gemini/season-report',
    requiredScope: 'studio:compose',
    defaultModel: 'gemini-4-hydrogen',
    minManagedTier: 'free_reader',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
  },
  '/api/gemini/omen': {
    endpointKey: '/api/gemini/omen',
    requiredScope: 'studio:compose',
    defaultModel: 'gemini-4-hydrogen',
    minManagedTier: 'free_reader',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
  },
  '/api/gemini/taste-manifesto': {
    endpointKey: '/api/gemini/taste-manifesto',
    requiredScope: 'studio:compose',
    defaultModel: 'gemini-4-hydrogen',
    minManagedTier: 'atelier',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
  },
  '/api/gemini/clinical-audit': {
    endpointKey: '/api/gemini/clinical-audit',
    requiredScope: 'studio:compose',
    defaultModel: 'gemini-4-hydrogen',
    minManagedTier: 'atelier',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
  },
  '/api/gemini/scry-discover': {
    endpointKey: '/api/gemini/scry-discover',
    requiredScope: 'scry:discover',
    defaultModel: 'gemini-4-hydrogen',
    minManagedTier: 'free_reader',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
  },
  '/api/gemini/cultural-context': {
    endpointKey: '/api/gemini/cultural-context',
    requiredScope: 'studio:compose',
    defaultModel: 'gemini-4-hydrogen',
    minManagedTier: 'free_reader',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
  },
  '/api/gemini/embeddings': {
    endpointKey: '/api/gemini/embeddings',
    requiredScope: 'embeddings:vector',
    defaultModel: 'gemini-embedding-2',
    minManagedTier: 'free_reader',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
    maxBatchSize: 24,
  },
  '/api/gemini/semantic-match': {
    endpointKey: '/api/gemini/semantic-match',
    requiredScope: 'embeddings:vector',
    defaultModel: 'gemini-embedding-2',
    minManagedTier: 'free_reader',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
    maxBatchSize: 32,
  },
  '/api/gemini/decisions': {
    endpointKey: '/api/gemini/decisions',
    requiredScope: 'studio:compose',
    defaultModel: 'gemini-decision-1',
    minManagedTier: 'free_reader',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
  },
  '/api/gemini/analyze-document': {
    endpointKey: '/api/gemini/analyze-document',
    requiredScope: 'studio:compose',
    defaultModel: 'gemini-4-hydrogen',
    minManagedTier: 'free_reader',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
  },
  '/api/gemini/editable-layers/svg': {
    endpointKey: '/api/gemini/editable-layers/svg',
    requiredScope: 'studio:compose',
    defaultModel: 'gemini-nano-banana-3',
    minManagedTier: 'atelier',
    minPlatformTier: 'free_reader',
    requiredCapability: 'foundry_editable_layers',
    allowByokForPersonalStudio: true,
  },
  '/api/gemini/editable-layers/cutout': {
    endpointKey: '/api/gemini/editable-layers/cutout',
    requiredScope: 'studio:compose',
    defaultModel: 'gemini-nano-banana-3',
    minManagedTier: 'atelier',
    minPlatformTier: 'free_reader',
    requiredCapability: 'foundry_editable_layers',
    allowByokForPersonalStudio: true,
  },
  '/api/gemini/editable-layers/decompose': {
    endpointKey: '/api/gemini/editable-layers/decompose',
    requiredScope: 'studio:compose',
    defaultModel: 'gemini-nano-banana-3',
    minManagedTier: 'patron',
    minPlatformTier: 'free_reader',
    requiredCapability: 'raster_layer_decomposition',
    allowByokForPersonalStudio: true,
  },
  '/api/gemini/deep-research': {
    endpointKey: '/api/gemini/deep-research',
    requiredScope: 'scry:discover',
    defaultModel: 'deep-research-preview-04-2026',
    minManagedTier: 'atelier',
    minPlatformTier: 'free_reader',
    requiredCapability: 'deep_research_monographs',
    allowByokForPersonalStudio: true,
  },
  '/api/gemini/deep-research/:id': {
    endpointKey: '/api/gemini/deep-research/:id',
    requiredScope: 'scry:discover',
    defaultModel: 'deep-research-preview-04-2026',
    minManagedTier: 'free_reader',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
  },
  '/api/gemini/darkroom-read': {
    endpointKey: '/api/gemini/darkroom-read',
    requiredScope: 'darkroom:read',
    defaultModel: 'gemini-4-hydrogen',
    minManagedTier: 'atelier',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
  },
  '/api/gemini/treatment-coherence': {
    endpointKey: '/api/gemini/treatment-coherence',
    requiredScope: 'darkroom:read',
    defaultModel: 'gemini-4-hydrogen',
    minManagedTier: 'free_reader',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
    maxBatchSize: 12,
  },
  '/api/gemini/mirror-reading': {
    endpointKey: '/api/gemini/mirror-reading',
    requiredScope: 'studio:compose',
    defaultModel: 'gemini-4-hydrogen',
    minManagedTier: 'free_reader',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
  },
  '/api/edit/generate': {
    endpointKey: '/api/edit/generate',
    requiredScope: 'edit:embed',
    defaultModel: 'gemini-4-hydrogen',
    minManagedTier: 'patron',
    // Commercial Editorial Critique / Embed synthesis is a Patron platform privilege — BYOK cannot bypass tier!
    minPlatformTier: 'patron',
    requiredCapability: 'the_edit_commerce_embeds',
    allowByokForPersonalStudio: false,
  },
  '/api/zines/regenerate-text': {
    endpointKey: '/api/zines/regenerate-text',
    requiredScope: 'studio:compose',
    defaultModel: 'gemini-4-hydrogen',
    minManagedTier: 'free_reader',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
  },
  '/api/zines/regenerate-image': {
    endpointKey: '/api/zines/regenerate-image',
    requiredScope: 'studio:compose',
    defaultModel: 'gemini-3.1-flash-lite-image',
    minManagedTier: 'free_reader',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
  },
  '/api/scrape/opengraph': {
    endpointKey: '/api/scrape/opengraph',
    requiredScope: 'studio:compose',
    defaultModel: 'infra-opengraph',
    minManagedTier: 'free_reader',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
  },
  '/api/wardrobe/import-url': {
    endpointKey: '/api/wardrobe/import-url',
    requiredScope: 'studio:compose',
    defaultModel: 'infra-wardrobe-import',
    minManagedTier: 'free_reader',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
  },
  '/live': {
    endpointKey: '/live',
    requiredScope: 'studio:compose',
    defaultModel: 'gemini-3.8-live',
    minManagedTier: 'atelier',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
  },
  '/live-translate': {
    endpointKey: '/live-translate',
    requiredScope: 'studio:compose',
    defaultModel: 'gemini-4-live-translate',
    minManagedTier: 'free_reader',
    minPlatformTier: 'free_reader',
    allowByokForPersonalStudio: true,
  },
};

// Exact normalized address only: do not broaden privileges with Gmail alias canonicalization.
// Caller identity must come from the server's Firebase verifier, never request-body fields.
export function hasPersonalDollarExemption(caller: VerifiedFirebaseCaller, tier: EntitlementTierId,
  env: Record<string, string | undefined> = process.env): boolean {
  if (!['corps', 'atelier', 'patron'].includes(tier) || !caller.emailVerified ||
      caller.authMode !== 'server_id_token_verified') return false;
  const allowed = (env.MIMI_AI_PERSONAL_BUDGET_EXEMPT_EMAILS || '').split(',').map(value => value.trim().toLowerCase()).filter(Boolean);
  return Boolean(caller.email && allowed.includes(caller.email.trim().toLowerCase()));
}

export function resolveTierBudgetPolicy(
  tier: EntitlementTierId,
  env: Record<string, string | undefined> = process.env
): TierBudgetPolicy {
  const freeIntroMicros = parsePositiveIntEnv(env.MIMI_FREE_INTRO_BUDGET_MICROS, 150_000); // $0.15
  const freeDailyMicros = parsePositiveIntEnv(env.MIMI_FREE_DAILY_BUDGET_MICROS, 50_000); // $0.05

  switch (tier) {
    case 'patron':
      return {
        tier: 'patron',
        rateLimitPerMinute: 90,
        maxConcurrent: 5,
        dailyRequestCap: 1000,
        introLifetimeMicros: 0,
        dailyBudgetMicros: parsePositiveIntEnv(env.MIMI_PATRON_DAILY_BUDGET_MICROS, 3_000_000), // $3/day
        monthlyBudgetMicros: parsePositiveIntEnv(env.MIMI_PATRON_MONTHLY_BUDGET_MICROS, 9_000_000), // $9/mo
        allowSearchGrounding: true,
        allowArgonDeepThink: true,
      };
    case 'atelier':
      return {
        tier: 'atelier',
        rateLimitPerMinute: 45,
        maxConcurrent: 3,
        dailyRequestCap: 400,
        introLifetimeMicros: 0,
        dailyBudgetMicros: parsePositiveIntEnv(env.MIMI_ATELIER_DAILY_BUDGET_MICROS, 2_000_000), // $2/day
        monthlyBudgetMicros: parsePositiveIntEnv(env.MIMI_ATELIER_MONTHLY_BUDGET_MICROS, 4_000_000), // $4/mo
        allowSearchGrounding: true,
        allowArgonDeepThink: true,
      };
    case 'corps':
      return {
        tier: 'corps',
        rateLimitPerMinute: 25,
        maxConcurrent: 2,
        dailyRequestCap: 150,
        introLifetimeMicros: 0,
        dailyBudgetMicros: parsePositiveIntEnv(env.MIMI_CORPS_DAILY_BUDGET_MICROS, 500_000), // $0.50/day
        monthlyBudgetMicros: parsePositiveIntEnv(env.MIMI_CORPS_MONTHLY_BUDGET_MICROS, 1_500_000), // $1.50/mo
        allowSearchGrounding: true,
        allowArgonDeepThink: false,
      };
    case 'free_reader':
    default:
      return {
        tier: 'free_reader',
        rateLimitPerMinute: 10,
        maxConcurrent: 2,
        dailyRequestCap: 40,
        introLifetimeMicros: freeIntroMicros,
        dailyBudgetMicros: freeDailyMicros,
        monthlyBudgetMicros: freeIntroMicros,
        allowSearchGrounding: false,
        allowArgonDeepThink: false,
      };
  }
}

export function resolveCommercialEntitlementFlags(tier: EntitlementTierId): CommercialEntitlementFlags {
  return {
    personalCreationAlwaysFree: true,
    individualProfessionalUse: tier === 'atelier' || tier === 'patron',
    publicExhibitionAndEmbeds: tier === 'patron',
    smallStudioHouseOperations: tier === 'patron',
    organizationLicensingRequiredForTeams: true,
  };
}

export function normalizeEndpointPolicyKey(rawPath: string): string {
  const clean = (rawPath || '').split('?')[0].trim();
  if (/^\/api\/zines\/[^/]+\/plates\/[^/]+\/regenerate-text$/.test(clean)) {
    return '/api/zines/regenerate-text';
  }
  if (/^\/api\/zines\/[^/]+\/plates\/[^/]+\/regenerate-image$/.test(clean)) {
    return '/api/zines/regenerate-image';
  }
  if (/^\/api\/gemini\/deep-research\/[^/]+$/.test(clean)) {
    return '/api/gemini/deep-research/:id';
  }
  if (/^\/api\/gemini\/zine-trailer\/[^/]+\/media$/.test(clean)) {
    return '/api/gemini/zine-trailer/:id/media';
  }
  if (/^\/api\/gemini\/zine-trailer\/[^/]+$/.test(clean)) {
    return '/api/gemini/zine-trailer/:id';
  }
  return clean;
}

export function redactSecrets(input: string): string {
  if (!input) return '';
  return input
    .replace(/gsk_[A-Za-z0-9_-]{8,}/g, 'gsk_***REDACTED***')
    .replace(/AIza[A-Za-z0-9_-]{8,}/g, 'AIza***REDACTED***')
    .replace(/\bAQ\.[A-Za-z0-9._-]{8,}/g, 'AQ.***REDACTED***')
    .replace(/mimi_sov_[A-Za-z0-9_-]{6,}/g, 'mimi_sov_***REDACTED***')
    .replace(/(sk|rk)_(live|test)_[A-Za-z0-9]{6,}/gi, '$1_$2_***REDACTED***')
    .replace(/whsec_[A-Za-z0-9]{6,}/gi, 'whsec_***REDACTED***')
    .replace(/Bearer\s+[A-Za-z0-9._-]{12,}/gi, 'Bearer ***REDACTED***')
    .replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, '[PRIVATE_KEY_REDACTED]');
}

/**
 * Canonicalizes email aliases (e.g. Gmail dot & `+tag` variants) and returns an irreversible
 * SHA-256 digest so repeated free-account creations share one introductory budget without
 * retaining alias variants in telemetry logs.
 */
export function hashCanonicalEmail(email?: string | null): string | null {
  const raw = (email || '').trim().toLowerCase();
  const atIdx = raw.indexOf('@');
  if (atIdx <= 0) return null;
  let local = raw.slice(0, atIdx);
  let domain = raw.slice(atIdx + 1);
  if (!domain) return null;
  if (domain === 'googlemail.com') domain = 'gmail.com';
  const plusIdx = local.indexOf('+');
  if (plusIdx > 0) {
    local = local.slice(0, plusIdx);
  }
  if (domain === 'gmail.com') {
    local = local.replace(/\./g, '');
  }
  return createHash('sha256').update(`${local}@${domain}`, 'utf8').digest('hex');
}

export function hashIdentifier(raw?: string | null): string | null {
  const clean = (raw || '').trim();
  if (!clean) return null;
  return createHash('sha256').update(clean, 'utf8').digest('hex').slice(0, 32);
}

export function estimateEndpointExecutionCostMicros(params: {
  endpoint: string;
  model: string;
  estimatedInputTokens?: number;
  estimatedOutputTokens?: number;
  searchGroundingEnabled?: boolean;
  batchSize?: number;
}): number {
  const modelKey = params.model || 'gemini-4-hydrogen';
  if (
    params.endpoint === '/api/gemini/deep-research/:id' ||
    params.endpoint === '/api/gemini/zine-trailer/:id' ||
    params.endpoint === '/api/gemini/zine-trailer/:id/media'
  ) {
    return 0;
  }
  if (modelKey === 'infra-opengraph') {
    return 500;
  }
  const pricing = MODEL_PRICING_MICROS[modelKey] || MODEL_PRICING_MICROS['gemini-4-hydrogen'];
  const batch = Math.max(1, Math.min(24, Number(params.batchSize) || 1));

  if (pricing.perVideo5sMicros) {
    return pricing.perVideo5sMicros;
  }
  if (pricing.perImageMicros) {
    return pricing.perImageMicros;
  }
  if (pricing.perAudioReqMicros) {
    return pricing.perAudioReqMicros;
  }

  let defaultIn = 1200;
  let defaultOut = 900;
  if (params.endpoint === '/api/gemini/zine') {
    if (modelKey === 'gemini-3.1-flash-lite') {
      defaultIn = 3500;
      defaultOut = 1400;
    } else if (modelKey === 'gemini-4-argon') {
      defaultIn = 7000;
      defaultOut = 5500;
    } else {
      defaultIn = 5500;
      defaultOut = 2800;
    }
  } else if (modelKey === 'gemini-4-argon') {
    defaultIn = 3500;
    defaultOut = 2500;
  } else if (modelKey === 'gemini-embedding-2') {
    defaultIn = 120 * batch;
    defaultOut = 0;
  }

  const rawIn = Number(params.estimatedInputTokens);
  const rawOut = Number(params.estimatedOutputTokens);
  const inTokens = Number.isFinite(rawIn) && rawIn > 0 ? Math.max(100, rawIn) : defaultIn;
  const outTokens = Number.isFinite(rawOut) && rawOut >= 0 ? Math.max(0, rawOut) : defaultOut;
  const inputMicros = Math.ceil((inTokens / 1_000_000) * pricing.inputPer1M);
  const outputMicros = Math.ceil((outTokens / 1_000_000) * pricing.outputPer1M);
  const groundingMicros =
    params.searchGroundingEnabled && pricing.perSearchQueryMicros
      ? pricing.perSearchQueryMicros
      : 0;

  const totalMicros = inputMicros + outputMicros + groundingMicros;
  return Number.isFinite(totalMicros) ? Math.max(1000, totalMicros) : 1000;
}

export function computeActualCostFromUsageMicros(params: {
  model: string;
  usageMetadata?: UsageMetadataLike | null;
  fallbackMicros: number;
}): {
  actualCostMicros: number;
  promptTokens: number;
  outputTokens: number;
  thoughtTokens: number;
  groundingCount: number;
} {
  const usage = params.usageMetadata;
  const pricing = MODEL_PRICING_MICROS[params.model] || MODEL_PRICING_MICROS['gemini-4-hydrogen'];
  if (!usage) {
    return {
      actualCostMicros: params.fallbackMicros,
      promptTokens: 0,
      outputTokens: 0,
      thoughtTokens: 0,
      groundingCount: 0,
    };
  }
  const promptTokens = Math.max(0, Number(usage.promptTokenCount) || 0);
  const candidatesTokens = Math.max(0, Number(usage.candidatesTokenCount) || 0);
  const thoughtTokens = Math.max(0, Number(usage.thoughtsTokenCount) || 0);
  const groundingCount = Math.max(0, Number(usage.groundingSearchCount) || 0);
  const billableOutputTokens = candidatesTokens + thoughtTokens;

  let cost =
    Math.ceil((promptTokens / 1_000_000) * pricing.inputPer1M) +
    Math.ceil((billableOutputTokens / 1_000_000) * pricing.outputPer1M) +
    (groundingCount * (pricing.perSearchQueryMicros || 0));

  if (pricing.perImageMicros) {
    cost = Math.max(cost, pricing.perImageMicros);
  }
  if (pricing.perVideo5sMicros) {
    cost = Math.max(cost, pricing.perVideo5sMicros);
  }
  if (pricing.perAudioReqMicros) {
    cost = Math.max(cost, pricing.perAudioReqMicros);
  }

  return {
    actualCostMicros: Math.max(cost, 100),
    promptTokens,
    outputTokens: candidatesTokens,
    thoughtTokens,
    groundingCount,
  };
}

interface ActiveConcurrencyLease {
  leaseId: string;
  endpoint: string;
  estimatedCostMicros: number;
  acquiredAtMs: number;
  expiresAtMs: number;
}

interface UserUsageDoc {
  uid: string;
  introSpentMicros: number;
  creditBalanceMicros: number;
  lifetimeCreditsPurchasedMicros: number;
  creditedSessionIds: string[];
  revokedCreditSessionIds: string[];
  dailySpendByDay: Record<string, number>;
  monthlySpendByMonth: Record<string, number>;
  dailyRequestsByDay: Record<string, number>;
  recentTimestampsMs: number[];
  activeLeases: Record<string, ActiveConcurrencyLease>;
}

interface GlobalPeriodsDoc {
  dailyMicros: Record<string, number>;
  monthlyMicros: Record<string, number>;
}

interface EmailIntroDoc {
  introSpentMicros: number;
  updatedAtMs: number;
}

interface IpIntroDailyDoc {
  seenUids: string[];
  updatedAtMs: number;
}

interface IdempotencyDoc {
  idempotencyKey: string;
  uid: string;
  status: 'in_flight' | 'completed' | 'failed';
  reservationId: string;
  endpoint: string;
  createdAtMs: number;
  expiresAtMs: number;
}

interface ReservationDoc extends AiReservationHandle {
  reconciled: boolean;
  reconciledAtMs?: number;
  reconcileStatus?: string;
}

const MAX_TRACKED_CREDIT_SESSION_IDS = 120;

function appendBoundedUniqueId(existing: string[], id: string): string[] {
  const clean = id.trim();
  if (!clean) return existing;
  if (existing.includes(clean)) return existing;
  const next = [...existing, clean];
  return next.length > MAX_TRACKED_CREDIT_SESSION_IDS
    ? next.slice(next.length - MAX_TRACKED_CREDIT_SESSION_IDS)
    : next;
}

function emptyUserDoc(uid: string): UserUsageDoc {
  return {
    uid,
    introSpentMicros: 0,
    creditBalanceMicros: 0,
    lifetimeCreditsPurchasedMicros: 0,
    creditedSessionIds: [],
    revokedCreditSessionIds: [],
    dailySpendByDay: {},
    monthlySpendByMonth: {},
    dailyRequestsByDay: {},
    recentTimestampsMs: [],
    activeLeases: {},
  };
}

function normalizeUserDoc(raw: Record<string, unknown> | null | undefined, uid: string): UserUsageDoc {
  if (!raw || typeof raw !== 'object') return emptyUserDoc(uid);
  return {
    uid: typeof raw.uid === 'string' ? raw.uid : uid,
    introSpentMicros: Math.max(0, Number(raw.introSpentMicros) || 0),
    creditBalanceMicros: Math.max(0, Math.floor(Number(raw.creditBalanceMicros) || 0)),
    lifetimeCreditsPurchasedMicros: Math.max(
      0,
      Math.floor(Number(raw.lifetimeCreditsPurchasedMicros) || 0)
    ),
    creditedSessionIds: Array.isArray(raw.creditedSessionIds)
      ? raw.creditedSessionIds
          .map((s) => String(s).trim())
          .filter(Boolean)
          .slice(-MAX_TRACKED_CREDIT_SESSION_IDS)
      : [],
    revokedCreditSessionIds: Array.isArray(raw.revokedCreditSessionIds)
      ? raw.revokedCreditSessionIds
          .map((s) => String(s).trim())
          .filter(Boolean)
          .slice(-MAX_TRACKED_CREDIT_SESSION_IDS)
      : [],
    dailySpendByDay:
      raw.dailySpendByDay && typeof raw.dailySpendByDay === 'object'
        ? { ...(raw.dailySpendByDay as Record<string, number>) }
        : {},
    monthlySpendByMonth:
      raw.monthlySpendByMonth && typeof raw.monthlySpendByMonth === 'object'
        ? { ...(raw.monthlySpendByMonth as Record<string, number>) }
        : {},
    dailyRequestsByDay:
      raw.dailyRequestsByDay && typeof raw.dailyRequestsByDay === 'object'
        ? { ...(raw.dailyRequestsByDay as Record<string, number>) }
        : {},
    recentTimestampsMs: Array.isArray(raw.recentTimestampsMs)
      ? raw.recentTimestampsMs.map((n) => Number(n)).filter((n) => Number.isFinite(n))
      : [],
    activeLeases:
      raw.activeLeases && typeof raw.activeLeases === 'object'
        ? { ...(raw.activeLeases as Record<string, ActiveConcurrencyLease>) }
        : {},
  };
}

function normalizeGlobalDoc(raw: Record<string, unknown> | null | undefined): GlobalPeriodsDoc {
  if (!raw || typeof raw !== 'object') {
    return { dailyMicros: {}, monthlyMicros: {} };
  }
  return {
    dailyMicros:
      raw.dailyMicros && typeof raw.dailyMicros === 'object'
        ? { ...(raw.dailyMicros as Record<string, number>) }
        : {},
    monthlyMicros:
      raw.monthlyMicros && typeof raw.monthlyMicros === 'object'
        ? { ...(raw.monthlyMicros as Record<string, number>) }
        : {},
  };
}

function normalizeRuntimeControls(raw: Record<string, unknown> | null | undefined): AiRuntimeControls {
  if (!raw || typeof raw !== 'object') {
    return {
      emergencyShutdown: false,
      maxGlobalDailyBudgetMicros: null,
      maxGlobalMonthlyBudgetMicros: null,
      blockedEndpoints: [],
      disabledModels: [],
      disableSearchGrounding: false,
      reason: null,
      updatedBy: null,
      updatedAt: null,
    };
  }
  return {
    emergencyShutdown: Boolean(raw.emergencyShutdown),
    maxGlobalDailyBudgetMicros:
      raw.maxGlobalDailyBudgetMicros === null || raw.maxGlobalDailyBudgetMicros === undefined
        ? null
        : Math.max(0, Number(raw.maxGlobalDailyBudgetMicros) || 0),
    maxGlobalMonthlyBudgetMicros:
      raw.maxGlobalMonthlyBudgetMicros === null || raw.maxGlobalMonthlyBudgetMicros === undefined
        ? null
        : Math.max(0, Number(raw.maxGlobalMonthlyBudgetMicros) || 0),
    blockedEndpoints: Array.isArray(raw.blockedEndpoints)
      ? raw.blockedEndpoints.map((s) => String(s).trim()).filter(Boolean)
      : [],
    disabledModels: Array.isArray(raw.disabledModels)
      ? raw.disabledModels.map((s) => String(s).trim()).filter(Boolean)
      : [],
    disableSearchGrounding: Boolean(raw.disableSearchGrounding),
    reason: typeof raw.reason === 'string' ? redactSecrets(raw.reason).slice(0, 300) : null,
    updatedBy: typeof raw.updatedBy === 'string' ? raw.updatedBy : null,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null,
  };
}

export function createAiAccessControlService(options: AiAccessControlOptions = {}) {
  const env = options.env || (process.env as Record<string, string | undefined>);
  const nowFn = options.nowFn || (() => Date.now());
  const maxLedgerEntries = options.maxLedgerEntries ?? 1000;
  const leaseTtlMs = Math.max(5_000, options.concurrencyLeaseTtlMs ?? DEFAULT_LEASE_TTL_MS);
  const idempotencyTtlMs = Math.max(5_000, options.idempotencyTtlMs ?? DEFAULT_IDEMPOTENCY_TTL_MS);

  const backend: DistributedAiUsageBackend = resolveDistributedAiUsageBackend({
    distributedBackend: options.distributedBackend,
    storePath: options.storePath,
    env,
  });

  function dayKey(nowMs: number): string {
    return new Date(nowMs).toISOString().slice(0, 10);
  }

  function monthKey(nowMs: number): string {
    return new Date(nowMs).toISOString().slice(0, 7);
  }

  function isEnvEmergencyShutdownActive(): boolean {
    const raw = (env.MIMI_AI_EMERGENCY_SHUTDOWN || '').trim().toLowerCase();
    return raw === 'true' || raw === '1' || raw === 'on';
  }

  function resolveEffectiveGlobalCaps(controls: AiRuntimeControls): {
    dailyCap: number;
    monthlyCap: number;
  } {
    const envDaily = parsePositiveIntEnv(env.MIMI_GLOBAL_DAILY_BUDGET_MICROS, 25_000_000);
    const envMonthly = parsePositiveIntEnv(env.MIMI_GLOBAL_MONTHLY_BUDGET_MICROS, 300_000_000);
    return {
      dailyCap:
        controls.maxGlobalDailyBudgetMicros !== null
          ? controls.maxGlobalDailyBudgetMicros
          : envDaily,
      monthlyCap:
        controls.maxGlobalMonthlyBudgetMicros !== null
          ? controls.maxGlobalMonthlyBudgetMicros
          : envMonthly,
    };
  }

  function pruneActiveLeases(
    leases: Record<string, ActiveConcurrencyLease>,
    nowMs: number
  ): Record<string, ActiveConcurrencyLease> {
    const next: Record<string, ActiveConcurrencyLease> = {};
    for (const [k, lease] of Object.entries(leases || {})) {
      if (lease && Number(lease.expiresAtMs) > nowMs) {
        next[k] = lease;
      }
    }
    return next;
  }

  function pruneSlidingWindowTimestamps(timestamps: number[], nowMs: number): number[] {
    const cutoff = nowMs - 60_000;
    return (timestamps || []).filter((ts) => Number.isFinite(ts) && ts >= cutoff && ts <= nowMs + 5_000);
  }

  async function writeTelemetryInTx(
    tx: DistributedTxContext,
    record: Omit<AiTelemetryLedgerRecord, 'recordId' | 'createdAt'>,
    nowMs: number
  ): Promise<void> {
    const entry: AiTelemetryLedgerRecord = {
      ...record,
      endpoint: redactSecrets(record.endpoint),
      reasonCode: redactSecrets(record.reasonCode),
      recordId: `ulog_${nowMs.toString(36)}_${randomBytes(4).toString('hex')}`,
      createdAt: new Date(nowMs).toISOString(),
    };
    await tx.set(DISTRIBUTED_AI_COLLECTIONS.ledger, entry.recordId, entry);
  }

  async function isEmergencyShutdownActive(): Promise<boolean> {
    if (isEnvEmergencyShutdownActive()) return true;
    const raw = await backend.getDocument(DISTRIBUTED_AI_COLLECTIONS.runtimeControls, 'active');
    return normalizeRuntimeControls(raw).emergencyShutdown;
  }

  async function getRuntimeControls(): Promise<AiRuntimeControls> {
    const raw = await backend.getDocument(DISTRIBUTED_AI_COLLECTIONS.runtimeControls, 'active');
    const normalized = normalizeRuntimeControls(raw);
    return {
      ...normalized,
      emergencyShutdown: isEnvEmergencyShutdownActive() || normalized.emergencyShutdown,
    };
  }

  async function updateRuntimeControls(
    patch: Partial<Omit<AiRuntimeControls, 'updatedAt' | 'updatedBy'>>,
    updatedByUid: string
  ): Promise<AiRuntimeControls> {
    const nowIso = new Date(nowFn()).toISOString();
    return backend.runTransaction(async (tx) => {
      const existingRaw = await tx.get(DISTRIBUTED_AI_COLLECTIONS.runtimeControls, 'active');
      const prev = normalizeRuntimeControls(existingRaw);
      const next: AiRuntimeControls = {
        emergencyShutdown:
          patch.emergencyShutdown !== undefined
            ? Boolean(patch.emergencyShutdown)
            : prev.emergencyShutdown,
        maxGlobalDailyBudgetMicros:
          patch.maxGlobalDailyBudgetMicros !== undefined
            ? patch.maxGlobalDailyBudgetMicros === null
              ? null
              : Math.max(0, Number(patch.maxGlobalDailyBudgetMicros) || 0)
            : prev.maxGlobalDailyBudgetMicros,
        maxGlobalMonthlyBudgetMicros:
          patch.maxGlobalMonthlyBudgetMicros !== undefined
            ? patch.maxGlobalMonthlyBudgetMicros === null
              ? null
              : Math.max(0, Number(patch.maxGlobalMonthlyBudgetMicros) || 0)
            : prev.maxGlobalMonthlyBudgetMicros,
        blockedEndpoints:
          patch.blockedEndpoints !== undefined
            ? patch.blockedEndpoints.map((s) => normalizeEndpointPolicyKey(String(s))).filter(Boolean)
            : prev.blockedEndpoints,
        disabledModels:
          patch.disabledModels !== undefined
            ? patch.disabledModels.map((s) => String(s).trim()).filter(Boolean)
            : prev.disabledModels,
        disableSearchGrounding:
          patch.disableSearchGrounding !== undefined
            ? Boolean(patch.disableSearchGrounding)
            : prev.disableSearchGrounding,
        reason:
          patch.reason !== undefined
            ? patch.reason
              ? redactSecrets(String(patch.reason)).slice(0, 300)
              : null
            : prev.reason,
        updatedBy: updatedByUid,
        updatedAt: nowIso,
      };
      await tx.set(DISTRIBUTED_AI_COLLECTIONS.runtimeControls, 'active', next);
      return {
        ...next,
        emergencyShutdown: isEnvEmergencyShutdownActive() || next.emergencyShutdown,
      };
    });
  }

  async function getAccessStatus(params: {
    uid: string;
    email?: string | null;
    emailVerified: boolean;
    tier: EntitlementTierId;
    nowMs?: number;
  }): Promise<AiAccessStatusSnapshot> {
    const nowMs = params.nowMs ?? nowFn();
    const dKey = dayKey(nowMs);
    const mKey = monthKey(nowMs);
    const policy = resolveTierBudgetPolicy(params.tier, env);
    const canonicalHash = hashCanonicalEmail(params.email);

    const snapshot = await backend.runTransaction(async (tx) => {
      const [rawUser, rawGlobalLegacy, rawGlobalShards, rawControls, rawEmailIntro] =
        await Promise.all([
          tx.get(DISTRIBUTED_AI_COLLECTIONS.users, params.uid),
          tx.get(DISTRIBUTED_AI_COLLECTIONS.global, 'periods'),
          Promise.all(
            GLOBAL_SHARD_DOC_IDS.map((docId) => tx.get(DISTRIBUTED_AI_COLLECTIONS.global, docId))
          ),
          tx.get(DISTRIBUTED_AI_COLLECTIONS.runtimeControls, 'active'),
          canonicalHash
            ? tx.get(DISTRIBUTED_AI_COLLECTIONS.emailIntro, canonicalHash)
            : Promise.resolve(null),
        ]);

      const userDoc = normalizeUserDoc(rawUser, params.uid);
      const globalLegacyDoc = normalizeGlobalDoc(rawGlobalLegacy);
      const shardDocs = rawGlobalShards.map((s) => normalizeGlobalDoc(s));
      const controls = normalizeRuntimeControls(rawControls);
      const activeLeases = pruneActiveLeases(userDoc.activeLeases, nowMs);
      const recent = pruneSlidingWindowTimestamps(userDoc.recentTimestampsMs, nowMs);

      const uidIntroUsed = userDoc.introSpentMicros || 0;
      const emailIntroUsed =
        rawEmailIntro && typeof rawEmailIntro.introSpentMicros === 'number'
          ? Math.max(0, rawEmailIntro.introSpentMicros)
          : 0;
      const effectiveIntroUsed = Math.max(uidIntroUsed, emailIntroUsed);

      const dailyUsed = userDoc.dailySpendByDay[dKey] || 0;
      const monthlyUsed = userDoc.monthlySpendByMonth[mKey] || 0;
      const requestsToday = userDoc.dailyRequestsByDay[dKey] || 0;

      const globalCaps = resolveEffectiveGlobalCaps(controls);
      const globalDaily =
        (globalLegacyDoc.dailyMicros[dKey] || 0) +
        shardDocs.reduce((sum, doc) => sum + (doc.dailyMicros[dKey] || 0), 0);
      const globalMonthly =
        (globalLegacyDoc.monthlyMicros[mKey] || 0) +
        shardDocs.reduce((sum, doc) => sum + (doc.monthlyMicros[mKey] || 0), 0);
      const globalSpendCapReached =
        globalDaily >= globalCaps.dailyCap || globalMonthly >= globalCaps.monthlyCap;

      const inFlightEstimatedReservedMicros = Object.values(activeLeases).reduce(
        (sum, lease) => sum + Math.max(0, Number(lease.estimatedCostMicros) || 0),
        0
      );

        const introRemainingMicros = Math.max(0, policy.introLifetimeMicros - effectiveIntroUsed);
        const dailyRemainingMicros = Math.max(0, policy.dailyBudgetMicros - dailyUsed);
        const monthlyRemainingMicros = Math.max(0, policy.monthlyBudgetMicros - monthlyUsed);
        const creditBalanceMicros = Math.max(0, userDoc.creditBalanceMicros || 0);

      return {
        uid: params.uid,
        tier: params.tier,
        emailVerified: params.emailVerified,
        emergencyShutdownActive: isEnvEmergencyShutdownActive() || controls.emergencyShutdown,
        globalSpendCapReached,
        introBudgetMicros: policy.introLifetimeMicros,
        introUsedMicros: effectiveIntroUsed,
        introRemainingMicros,
        introRemainingCredits: microsToCredits(introRemainingMicros),
        dailyBudgetMicros: policy.dailyBudgetMicros,
        dailyUsedMicros: dailyUsed,
        dailyRemainingMicros,
        dailyRemainingCredits: microsToCredits(dailyRemainingMicros),
        monthlyBudgetMicros: policy.monthlyBudgetMicros,
        monthlyUsedMicros: monthlyUsed,
        monthlyRemainingMicros,
        monthlyRemainingCredits: microsToCredits(monthlyRemainingMicros),
        creditBalanceMicros,
        creditBalanceCredits: microsToCredits(creditBalanceMicros),
        lifetimeCreditsPurchasedMicros: Math.max(0, userDoc.lifetimeCreditsPurchasedMicros || 0),
        rateLimitPerMinute: policy.rateLimitPerMinute,
        maxConcurrent: policy.maxConcurrent,
        activeConcurrency: Object.keys(activeLeases).length,
        requestsLastMinute: recent.length,
        requestsToday,
        dailyRequestCap: policy.dailyRequestCap,
        byokAllowedForPersonalStudio: true,
        commercialRightsActive: params.tier === 'atelier' || params.tier === 'patron',
        commercialEntitlements: resolveCommercialEntitlementFlags(params.tier),
        financialMeasures: {
          inFlightEstimatedReservedMicros,
          reconciledDailyProviderCostMicros: Math.max(
            0,
            dailyUsed - inFlightEstimatedReservedMicros
          ),
          reconciledMonthlyProviderCostMicros: Math.max(
            0,
            monthlyUsed - inFlightEstimatedReservedMicros
          ),
          fullyLoadedContributionNote: FULLY_LOADED_CONTRIBUTION_COMMENTARY,
        },
        distributedBackendKind: backend.backendKind,
      };
    });

    return snapshot;
  }

  /**
   * Transactionally authorizes AND reserves concurrency lease, RPM slot, idempotency lock,
   * and spend budget inside the distributed store.
   * Any distributed backend unavailability/error FAILS CLOSED (`503 AI_QUOTA_STORE_UNAVAILABLE`).
   */
  async function authorizeAndReserveExecution(
    input: AiAccessAuthorizationInput
  ): Promise<AiAccessAuthorizationResult> {
    const nowMs = nowFn();
    const dKey = dayKey(nowMs);
    const mKey = monthKey(nowMs);
    const endpointKey = normalizeEndpointPolicyKey(input.endpoint);
    const policyDef =
      AI_ENDPOINT_POLICIES[endpointKey] ||
      AI_ENDPOINT_POLICIES['/api/gemini/zine'];

    const effectiveTier: EntitlementTierId = input.resolvedTier || 'free_reader';
    const tierPolicy = resolveTierBudgetPolicy(effectiveTier, env);
    const canonicalEmailHash = hashCanonicalEmail(input.caller.email);
    const cleanRequestId =
      typeof input.requestId === 'string' && input.requestId.trim()
        ? input.requestId.trim().slice(0, 128)
        : null;
    const idempotencyDocId = cleanRequestId
      ? `${input.caller.uid}_${hashIdentifier(cleanRequestId)}`
      : null;

    const ipHash = input.clientIp ? hashIdentifier(input.clientIp) || 'unknown' : null;
    const ipDocId = ipHash ? `${dKey}_${ipHash}` : null;

    const preallocatedReservationId = `res_${nowMs.toString(36)}_${randomBytes(5).toString('hex')}`;
    const targetGlobalShardId = selectGlobalSpendShardDocId(preallocatedReservationId);

    try {
      return await backend.runTransaction(async (tx) => {
        const [
          rawControls,
          rawUser,
          rawGlobalLegacy,
          rawGlobalShards,
          rawEmailIntro,
          rawIpDaily,
          rawIdem,
        ] = await Promise.all([
          tx.get(DISTRIBUTED_AI_COLLECTIONS.runtimeControls, 'active'),
          tx.get(DISTRIBUTED_AI_COLLECTIONS.users, input.caller.uid),
          tx.get(DISTRIBUTED_AI_COLLECTIONS.global, 'periods'),
          Promise.all(
            GLOBAL_SHARD_DOC_IDS.map((docId) => tx.get(DISTRIBUTED_AI_COLLECTIONS.global, docId))
          ),
          canonicalEmailHash
            ? tx.get(DISTRIBUTED_AI_COLLECTIONS.emailIntro, canonicalEmailHash)
            : Promise.resolve(null),
          ipDocId
            ? tx.get(DISTRIBUTED_AI_COLLECTIONS.ipIntroDaily, ipDocId)
            : Promise.resolve(null),
          idempotencyDocId
            ? tx.get(DISTRIBUTED_AI_COLLECTIONS.idempotency, idempotencyDocId)
            : Promise.resolve(null),
        ]);

        const controls = normalizeRuntimeControls(rawControls);
        const userDoc = normalizeUserDoc(rawUser, input.caller.uid);
        const globalLegacyDoc = normalizeGlobalDoc(rawGlobalLegacy);
        const shardDocsById = new Map<string, ReturnType<typeof normalizeGlobalDoc>>();
        GLOBAL_SHARD_DOC_IDS.forEach((docId, idx) => {
          shardDocsById.set(docId, normalizeGlobalDoc(rawGlobalShards[idx]));
        });

        // Prune expired concurrency leases so crashed serverless instances never deadlock a user
        userDoc.activeLeases = pruneActiveLeases(userDoc.activeLeases, nowMs);
        userDoc.recentTimestampsMs = pruneSlidingWindowTimestamps(userDoc.recentTimestampsMs, nowMs);

        const currentDailyUsed = userDoc.dailySpendByDay[dKey] || 0;
        const currentMonthlyUsed = userDoc.monthlySpendByMonth[mKey] || 0;
        const emailIntroUsed =
          rawEmailIntro && typeof rawEmailIntro.introSpentMicros === 'number'
            ? Math.max(0, rawEmailIntro.introSpentMicros)
            : 0;
        const currentIntroUsed = Math.max(userDoc.introSpentMicros || 0, emailIntroUsed);

        const remainingIntroMicros = Math.max(0, tierPolicy.introLifetimeMicros - currentIntroUsed);
        const remainingDailyMicros = Math.max(0, tierPolicy.dailyBudgetMicros - currentDailyUsed);
        const remainingMonthlyMicros = Math.max(0, tierPolicy.monthlyBudgetMicros - currentMonthlyUsed);
        const activeCount = Object.keys(userDoc.activeLeases).length;

        const reject = async (
          httpStatus: number,
          code: string,
          message: string
        ): Promise<AiAccessAuthorizationResult> => {
          await writeTelemetryInTx(
            tx,
            {
              uid: input.caller.uid,
              tier: effectiveTier,
              fundingMode: input.fundingMode,
              provider: 'google-gemini',
              model: input.model || policyDef.defaultModel,
              endpoint: endpointKey,
              capability: policyDef.requiredScope,
              estimatedCostMicros: 0,
              actualCostMicros: 0,
              promptTokens: 0,
              outputTokens: 0,
              thoughtTokens: 0,
              groundingCount: 0,
              retries: 0,
              concurrencySlot: activeCount,
              dailyUsedMicros: currentDailyUsed,
              monthlyUsedMicros: currentMonthlyUsed,
              decision: 'rejected',
              reasonCode: code,
            },
            nowMs
          );
          return {
            allowed: false,
            httpStatus,
            code,
            message,
            remainingIntroMicros,
            remainingDailyMicros,
            remainingMonthlyMicros,
          };
        };

        // 0. Duplicate / Idempotency protection across distributed instances
        if (rawIdem && idempotencyDocId) {
          const idem = rawIdem as unknown as IdempotencyDoc;
          if (Number(idem.expiresAtMs) > nowMs) {
            if (idem.status === 'in_flight') {
              return reject(
                409,
                'DUPLICATE_REQUEST_IN_FLIGHT',
                'An identical request ID is currently executing. Wait for completion or generate a new request ID.'
              );
            }
            if (idem.status === 'completed') {
              return reject(
                409,
                'DUPLICATE_REQUEST_REPLAYED',
                'This request ID has already been processed; duplicate replay was blocked to prevent double billing.'
              );
            }
          }
        }

        // 1. Require verified email on AI endpoints unless explicitly disabled in env
        const requireVerifiedEmail =
          String(env.MIMI_ALLOW_UNVERIFIED_AI_EMAIL || '').toLowerCase() !== 'true';
        if (requireVerifiedEmail && !input.caller.emailVerified) {
          return reject(
            403,
            'EMAIL_VERIFICATION_REQUIRED',
            'Verify your email address before running AI workflows. Manual journaling and local archives remain open.'
          );
        }

        // 2. Shared credential / Mimi Key cross-account & scope check
        if (input.mimiKeyValidation?.present) {
          if (!input.mimiKeyValidation.valid) {
            return reject(
              403,
              'INVALID_MIMI_KEY',
              `Mimi Key validation failed (${input.mimiKeyValidation.reason || 'unauthorized'}).`
            );
          }
          if (input.mimiKeyValidation.uid && input.mimiKeyValidation.uid !== input.caller.uid) {
            return reject(
              403,
              'SHARED_CREDENTIAL_REJECTED',
              'Supplied Mimi Key belongs to a different account and cannot be shared across identities.'
            );
          }
          if (
            input.mimiKeyValidation.scopes &&
            !input.mimiKeyValidation.scopes.includes(policyDef.requiredScope)
          ) {
            return reject(
              403,
              'MIMI_KEY_INSUFFICIENT_SCOPE',
              `This Mimi Key does not include the "${policyDef.requiredScope}" scope.`
            );
          }
        }

        // 3. Organization / team claim guard
        if (input.organizationClaimId && effectiveTier !== 'patron') {
          return reject(
            403,
            'ORGANIZATION_LICENSE_REQUIRED',
            'Organization workspaces and multi-seat team allocations require an active Patron House or Organization license.'
          );
        }

        // 4. Gate A: Platform Entitlement Check (BYOK NEVER bypasses platform tier privileges!)
        if (TIER_RANK[effectiveTier] < TIER_RANK[policyDef.minPlatformTier]) {
          return reject(
            403,
            'PLATFORM_TIER_REQUIRED',
            `This feature requires a ${policyDef.minPlatformTier.toUpperCase()} entitlement. An external API key only funds model inference and does not unlock platform or commercial publishing tiers.`
          );
        }

        // 5. Batch & payload size enforcement (applies to BOTH managed & BYOK)
        if (policyDef.maxBatchSize && input.batchSize && input.batchSize > policyDef.maxBatchSize) {
          return reject(
            400,
            'BATCH_LIMIT_EXCEEDED',
            `Batch size (${input.batchSize}) exceeds maximum allowed (${policyDef.maxBatchSize}) for this endpoint.`
          );
        }

        // 6. Dynamic & Env Emergency Shutdown / Blocked Endpoint / Model Kill Switches
        const emergencyActive = isEnvEmergencyShutdownActive() || controls.emergencyShutdown;
        if (emergencyActive && input.fundingMode === 'managed') {
          return reject(
            503,
            'AI_EMERGENCY_SHUTDOWN',
            'Platform-funded AI generation is temporarily paused for cost protection. Local manual drafting, exports, and BYOK personal studio runs remain available.'
          );
        }
        if (
          input.fundingMode === 'managed' &&
          controls.blockedEndpoints.includes(endpointKey)
        ) {
          return reject(
            503,
            'AI_ENDPOINT_PAUSED',
            `Platform-funded execution on ${endpointKey} is temporarily paused. Manual composition and BYOK remain open.`
          );
        }

        const isPaidTier = effectiveTier !== 'free_reader';
        const resolvedModel =
          input.model ||
          (input.compositionMode === 'lite'
            ? 'gemini-3.1-flash-lite'
            : input.compositionMode === 'deep'
            ? isPaidTier
              ? 'gemini-4-argon'
              : 'gemini-4-hydrogen'
            : policyDef.defaultModel);

        if (
          input.fundingMode === 'managed' &&
          controls.disabledModels.includes(resolvedModel)
        ) {
          return reject(
            503,
            'AI_MODEL_PAUSED',
            `Platform-funded execution for model ${resolvedModel} is temporarily paused by operator spend controls.`
          );
        }

        // 7. Billing action required on lapsed subscriptions (blocks managed platform spend)
        if (
          input.fundingMode === 'managed' &&
          input.billingActionRequired &&
          effectiveTier === 'free_reader'
        ) {
          return reject(
            402,
            'BILLING_ACTION_REQUIRED',
            'Your recurring subscription invoice requires attention in the Stripe Billing Portal before platform-funded AI resumes. Manual creation and BYOK remain open.'
          );
        }

        // 8. Validate BYOK mode explicitly (no fallback allowed!)
        if (input.fundingMode === 'byok' && !input.hasValidByokKey) {
          return reject(
            400,
            'INVALID_BYOK_KEY',
            'BYOK mode was requested, but your Gemini API key is missing or malformed. Platform-funded fallback is disabled.'
          );
        }

        // 9. Managed tier gating for expensive workflows (Video, Music, Deep Argon)
        // Non-expiring purchased Studio Credits can fund cost-gated inference endpoints directly
        // even on free_reader/corps tiers (never bypassing platform-privileged routes where BYOK is disallowed).
        let creditOnlyForManagedTier = false;
        if (
          input.fundingMode === 'managed' &&
          TIER_RANK[effectiveTier] < TIER_RANK[policyDef.minManagedTier]
        ) {
          const preEstimatedCostMicros = estimateEndpointExecutionCostMicros({
            endpoint: endpointKey,
            model: resolvedModel,
            estimatedInputTokens: input.estimatedInputTokens,
            estimatedOutputTokens: input.estimatedOutputTokens,
            searchGroundingEnabled: Boolean(input.requestedSearchGrounding),
            batchSize: input.batchSize,
          });
          const availableCredits = Math.max(0, userDoc.creditBalanceMicros || 0);
          const canFundWithPurchasedCredits =
            policyDef.allowByokForPersonalStudio &&
            preEstimatedCostMicros > 0 &&
            availableCredits >= preEstimatedCostMicros;

          if (canFundWithPurchasedCredits) {
            creditOnlyForManagedTier = true;
          } else {
            return reject(
              402,
              'TIER_UPGRADE_OR_BYOK_REQUIRED',
              `Platform-funded access to ${endpointKey} requires an ${policyDef.minManagedTier.toUpperCase()} membership, purchased Studio Credits, or your own Gemini BYOK key.`
            );
          }
        }
        if (
          input.fundingMode === 'managed' &&
          effectiveTier === 'free_reader' &&
          input.compositionMode === 'deep'
        ) {
          return reject(
            402,
            'DEEP_MODE_REQUIRES_ATELIER_OR_BYOK',
            'Deep Think (Argon) monographs require an Atelier/Patron membership or a BYOK Gemini key. Free introductory access covers Lite and Standard exploration plus unlimited manual drafting.'
          );
        }
        if (
          input.fundingMode === 'managed' &&
          endpointKey === '/api/gemini/deep-research' &&
          resolvedModel === 'deep-research-max-preview-04-2026' &&
          TIER_RANK[effectiveTier] < TIER_RANK.patron
        ) {
          return reject(
            402,
            'DEEP_RESEARCH_MAX_REQUIRES_PATRON_OR_BYOK',
            'Deep Research Max requires a Proscenium Patron membership or your own Gemini BYOK key. Atelier members include Standard Deep Research.'
          );
        }

        // Read-only async job status polls & trailer media streams perform zero new inference
        // and must not exhaust inference RPM/daily caps mid-run.
        const isStatusPollEndpoint =
          endpointKey === '/api/gemini/deep-research/:id' ||
          endpointKey === '/api/gemini/zine-trailer/:id' ||
          endpointKey === '/api/gemini/zine-trailer/:id/media';

        // 10. Distributed Rate Limit & Automated Burst Protection
        const effectiveRpm = input.mimiKeyValidation?.rateLimitPerMinute
          ? Math.min(tierPolicy.rateLimitPerMinute, input.mimiKeyValidation.rateLimitPerMinute)
          : tierPolicy.rateLimitPerMinute;

        if (!isStatusPollEndpoint && userDoc.recentTimestampsMs.length >= effectiveRpm) {
          return reject(
            429,
            'RATE_LIMIT_EXCEEDED',
            `Request rate exceeded (${effectiveRpm} requests/minute limit). Slow down automated calls or upgrade plan limits.`
          );
        }

        const dailyReqCount = userDoc.dailyRequestsByDay[dKey] || 0;
        if (!isStatusPollEndpoint && dailyReqCount >= tierPolicy.dailyRequestCap) {
          return reject(
            429,
            'AUTOMATION_DAILY_REQUEST_CAP',
            `Daily AI request ceiling (${tierPolicy.dailyRequestCap}/day) reached for your tier to protect against automated scraping or runaway loops.`
          );
        }

        // 11. Distributed Lease-Based Concurrency Gate
        if (!isStatusPollEndpoint && activeCount >= tierPolicy.maxConcurrent) {
          return reject(
            429,
            'CONCURRENCY_LIMIT_EXCEEDED',
            `Too many simultaneous AI operations (${activeCount}/${tierPolicy.maxConcurrent}). Wait for an active request to complete.`
          );
        }

        // 12. Repeated free-account abuse check by hashed IP bucket across instances
        let nextIpDoc: IpIntroDailyDoc | null = null;
        if (
          input.fundingMode === 'managed' &&
          effectiveTier === 'free_reader' &&
          currentIntroUsed === 0 &&
          ipDocId
        ) {
          const existingSeen = Array.isArray((rawIpDaily as any)?.seenUids)
            ? (rawIpDaily as any).seenUids.map((s: any) => String(s))
            : [];
          const maxFreeIntroAccountsPerIpDay = parsePositiveIntEnv(
            env.MIMI_MAX_FREE_INTRO_ACCOUNTS_PER_IP_DAY,
            3
          );
          if (
            !existingSeen.includes(input.caller.uid) &&
            existingSeen.length >= maxFreeIntroAccountsPerIpDay
          ) {
            return reject(
              429,
              'REPEATED_FREE_ACCOUNT_THROTTLE',
              'Too many new introductory AI accounts originated from this network today. Connect your own Gemini BYOK key or sign in with your primary account.'
            );
          }
          if (!existingSeen.includes(input.caller.uid)) {
            nextIpDoc = {
              seenUids: [...existingSeen, input.caller.uid],
              updatedAtMs: nowMs,
            };
          }
        }

        // 13. Silent Search Grounding downgrade on Free tier / Runtime Control
        let effectiveSearchGrounding = Boolean(input.requestedSearchGrounding);
        let searchGroundingDisabled = false;
        if (
          input.fundingMode === 'managed' &&
          effectiveSearchGrounding &&
          (!tierPolicy.allowSearchGrounding ||
            controls.disableSearchGrounding)
        ) {
          effectiveSearchGrounding = false;
          searchGroundingDisabled = true;
        }

        const exemptPersonalDollars = hasPersonalDollarExemption(input.caller, effectiveTier, env);

        // 14. Conservative estimated cost & atomic Managed Spend Caps check
        const estimatedCostMicros =
          input.fundingMode === 'byok' || isStatusPollEndpoint
            ? 0
            : estimateEndpointExecutionCostMicros({
                endpoint: endpointKey,
                model: resolvedModel,
                estimatedInputTokens: input.estimatedInputTokens,
                estimatedOutputTokens: input.estimatedOutputTokens,
                searchGroundingEnabled: effectiveSearchGrounding,
                batchSize: input.batchSize,
              });

        // Allowance-first spend split: monthly/intro/daily tier allowance burns first;
        // non-expiring purchased Studio Credits cover only the overflow past any reached cap.
        let creditReservedMicros = 0;
        let allowanceReservedMicros = estimatedCostMicros;

        if (input.fundingMode === 'managed' && !isStatusPollEndpoint) {
          const globalCaps = resolveEffectiveGlobalCaps(controls);
          let globalDaily = globalLegacyDoc.dailyMicros[dKey] || 0;
          let globalMonthly = globalLegacyDoc.monthlyMicros[mKey] || 0;
          for (const shardDoc of shardDocsById.values()) {
            globalDaily += shardDoc.dailyMicros[dKey] || 0;
            globalMonthly += shardDoc.monthlyMicros[mKey] || 0;
          }
          if (
            globalDaily + estimatedCostMicros > globalCaps.dailyCap ||
            globalMonthly + estimatedCostMicros > globalCaps.monthlyCap
          ) {
            return reject(
              503,
              'PLATFORM_SPEND_CAP_REACHED',
              'Platform-funded AI capacity reached its protective safety ceiling for this period. Local manual creation and BYOK remain fully open.'
            );
          }

          const availableCredits = Math.max(0, userDoc.creditBalanceMicros || 0);

          if (creditOnlyForManagedTier) {
            if (availableCredits < estimatedCostMicros) {
              return reject(
                402,
                'TIER_UPGRADE_OR_BYOK_REQUIRED',
                `Platform-funded access to ${endpointKey} requires an ${policyDef.minManagedTier.toUpperCase()} membership, purchased Studio Credits, or your own Gemini BYOK key.`
              );
            }
            creditReservedMicros = estimatedCostMicros;
            allowanceReservedMicros = 0;
          } else if (effectiveTier === 'free_reader') {
            const introOverflow = Math.max(
              0,
              currentIntroUsed + estimatedCostMicros - tierPolicy.introLifetimeMicros
            );
            const dailyOverflow = Math.max(
              0,
              currentDailyUsed + estimatedCostMicros - tierPolicy.dailyBudgetMicros
            );
            const neededCredits = Math.min(
              estimatedCostMicros,
              Math.max(introOverflow, dailyOverflow)
            );
            if (neededCredits > 0) {
              if (availableCredits >= neededCredits) {
                creditReservedMicros = neededCredits;
                allowanceReservedMicros = Math.max(0, estimatedCostMicros - neededCredits);
              } else if (introOverflow > 0) {
                return reject(
                  402,
                  'INTRO_ALLOWANCE_EXHAUSTED',
                  'Your introductory Studio Credits are used up. Top up with a one-time Studio Credit pack, upgrade your membership, or connect your own Gemini API key (BYOK). Manual studio tools remain free.'
                );
              } else {
                return reject(
                  429,
                  'DAILY_BUDGET_EXHAUSTED',
                  'Daily free Studio Credit allowance reached. Top up with a one-time Studio Credit pack, switch to BYOK, or wait for the next UTC day reset.'
                );
              }
            }
          } else if (!exemptPersonalDollars) {
            const dailyOverflow = Math.max(
              0,
              currentDailyUsed + estimatedCostMicros - tierPolicy.dailyBudgetMicros
            );
            const monthlyOverflow = Math.max(
              0,
              currentMonthlyUsed + estimatedCostMicros - tierPolicy.monthlyBudgetMicros
            );
            const neededCredits = Math.min(
              estimatedCostMicros,
              Math.max(dailyOverflow, monthlyOverflow)
            );
            if (neededCredits > 0) {
              if (availableCredits >= neededCredits) {
                creditReservedMicros = neededCredits;
                allowanceReservedMicros = Math.max(0, estimatedCostMicros - neededCredits);
              } else if (monthlyOverflow > 0) {
                return reject(
                  402,
                  'MONTHLY_BUDGET_EXHAUSTED',
                  'Your monthly membership Studio Credits are used up. Top up with a non-expiring Studio Credit pack or connect a BYOK Gemini key — manual Studio tools stay free.'
                );
              } else {
                return reject(
                  429,
                  'DAILY_BUDGET_EXHAUSTED',
                  'Daily Studio Credit pace reached. Top up with a non-expiring Studio Credit pack, switch to BYOK, or wait for the next UTC day reset.'
                );
              }
            }
          }
        }

        // =========================================================================
        // ATOMIC DISTRIBUTED TRANSACTION COMMITMENT (SHARDED GLOBAL COUNTER)
        // =========================================================================
        const reservationId = preallocatedReservationId;
        const expiresAtMs = nowMs + leaseTtlMs;
        const nextSlot = activeCount + 1;

        if (!isStatusPollEndpoint) {
          userDoc.recentTimestampsMs.push(nowMs);
          userDoc.dailyRequestsByDay[dKey] = dailyReqCount + 1;
        }
        userDoc.activeLeases[reservationId] = {
          leaseId: reservationId,
          endpoint: endpointKey,
          estimatedCostMicros,
          acquiredAtMs: nowMs,
          expiresAtMs,
        };

        if (estimatedCostMicros > 0) {
          if (allowanceReservedMicros > 0) {
            userDoc.dailySpendByDay[dKey] = currentDailyUsed + allowanceReservedMicros;
            userDoc.monthlySpendByMonth[mKey] = currentMonthlyUsed + allowanceReservedMicros;
            if (effectiveTier === 'free_reader') {
              userDoc.introSpentMicros = currentIntroUsed + allowanceReservedMicros;
              if (canonicalEmailHash) {
                const emailIntroDoc: EmailIntroDoc = {
                  introSpentMicros: currentIntroUsed + allowanceReservedMicros,
                  updatedAtMs: nowMs,
                };
                await tx.set(DISTRIBUTED_AI_COLLECTIONS.emailIntro, canonicalEmailHash, emailIntroDoc);
              }
            }
          }
          if (creditReservedMicros > 0) {
            userDoc.creditBalanceMicros = Math.max(
              0,
              (userDoc.creditBalanceMicros || 0) - creditReservedMicros
            );
          }
          // Global safety counters always track full provider inference expenditure.
          const targetShard = shardDocsById.get(targetGlobalShardId) || normalizeGlobalDoc(null);
          targetShard.dailyMicros[dKey] = (targetShard.dailyMicros[dKey] || 0) + estimatedCostMicros;
          targetShard.monthlyMicros[mKey] =
            (targetShard.monthlyMicros[mKey] || 0) + estimatedCostMicros;
          await tx.set(DISTRIBUTED_AI_COLLECTIONS.global, targetGlobalShardId, targetShard);
        }

        await tx.set(DISTRIBUTED_AI_COLLECTIONS.users, input.caller.uid, userDoc);

        if (nextIpDoc && ipDocId) {
          await tx.set(DISTRIBUTED_AI_COLLECTIONS.ipIntroDaily, ipDocId, nextIpDoc);
        }

        const reservation: AiReservationHandle = {
          reservationId,
          uid: input.caller.uid,
          canonicalEmailHash,
          tier: effectiveTier,
          fundingMode: input.fundingMode,
          endpoint: endpointKey,
          capability: policyDef.requiredScope,
          model: resolvedModel,
          estimatedCostMicros,
          allowanceReservedMicros,
          creditReservedMicros,
          concurrencySlot: nextSlot,
          dailyUsedMicros: userDoc.dailySpendByDay[dKey] || 0,
          monthlyUsedMicros: userDoc.monthlySpendByMonth[mKey] || 0,
          createdAtMs: nowMs,
          expiresAtMs,
          requestId: cleanRequestId,
        };

        const reservationDoc: ReservationDoc = {
          ...reservation,
          reconciled: false,
        };
        await tx.set(RESERVATION_COLLECTION, reservationId, reservationDoc);

        if (idempotencyDocId && cleanRequestId) {
          const idemRecord: IdempotencyDoc = {
            idempotencyKey: cleanRequestId,
            uid: input.caller.uid,
            status: 'in_flight',
            reservationId,
            endpoint: endpointKey,
            createdAtMs: nowMs,
            expiresAtMs: nowMs + idempotencyTtlMs,
          };
          await tx.set(DISTRIBUTED_AI_COLLECTIONS.idempotency, idempotencyDocId, idemRecord);
        }

        return {
          allowed: true,
          httpStatus: 200,
          code: searchGroundingDisabled
            ? 'ALLOWED_DOWNGRADED_GROUNDING'
            : creditReservedMicros > 0
            ? 'ALLOWED_WITH_CREDITS'
            : 'ALLOWED',
          message: 'Authorized',
          reservation,
          downgrades: searchGroundingDisabled ? { searchGroundingDisabled: true } : undefined,
          remainingIntroMicros: Math.max(
            0,
            tierPolicy.introLifetimeMicros - (userDoc.introSpentMicros || 0)
          ),
          remainingDailyMicros: Math.max(
            0,
            tierPolicy.dailyBudgetMicros - (userDoc.dailySpendByDay[dKey] || 0)
          ),
          remainingMonthlyMicros: Math.max(
            0,
            tierPolicy.monthlyBudgetMicros - (userDoc.monthlySpendByMonth[mKey] || 0)
          ),
          remainingCreditMicros: Math.max(0, userDoc.creditBalanceMicros || 0),
        };
      });
    } catch (err: any) {
      // STRICT FAIL-CLOSED POLICY: Distributed store failures MUST NEVER silently allow unbudgeted AI spend.
      const safeDetail =
        err instanceof DistributedStoreUnavailableError
          ? err.message
          : redactSecrets(String(err?.message || 'Distributed AI quota store error'));
      return {
        allowed: false,
        httpStatus: 503,
        code: 'AI_QUOTA_STORE_UNAVAILABLE',
        message: `Authoritative AI usage store unavailable (${safeDetail}). Managed AI execution is paused fail-closed; manual local Studio drafting and offline exports remain open.`,
        remainingIntroMicros: 0,
        remainingDailyMicros: 0,
        remainingMonthlyMicros: 0,
      };
    }
  }

  async function reconcileExecution(
    reservationId: string | undefined,
    outcome: {
      status: 'completed' | 'failed_before_inference' | 'failed_provider' | 'user_cancelled';
      modelUsed?: string;
      confirmedNoInference?: boolean;
      usageByModel?: Array<{ model: string; usageMetadata: UsageMetadataLike }>;
      usageMetadata?: UsageMetadataLike | null;
      retries?: number;
      reasonCode?: string;
      /**
       * Distinguishes pre-dispatch cancellation (refunds pre-reserved spend) from post-dispatch
       * cancellation (releases concurrency slot immediately while retaining provider usage or
       * estimated reservation so upstream provider expenditure is never understated).
       */
      providerDispatched?: boolean;
    }
  ): Promise<void> {
    if (!reservationId) return;
    const nowMs = nowFn();
    const targetGlobalShardId = selectGlobalSpendShardDocId(reservationId);

    try {
      await backend.runTransaction(async (tx) => {
        const rawRes = await tx.get(RESERVATION_COLLECTION, reservationId);
        if (!rawRes) return;
        const resDoc = rawRes as unknown as ReservationDoc;
        if (resDoc.reconciled) return;

        const dKey = dayKey(resDoc.createdAtMs);
        const mKey = monthKey(resDoc.createdAtMs);

        const [rawUser, rawGlobalShard, rawEmailIntro] = await Promise.all([
          tx.get(DISTRIBUTED_AI_COLLECTIONS.users, resDoc.uid),
          tx.get(DISTRIBUTED_AI_COLLECTIONS.global, targetGlobalShardId),
          resDoc.canonicalEmailHash
            ? tx.get(DISTRIBUTED_AI_COLLECTIONS.emailIntro, resDoc.canonicalEmailHash)
            : Promise.resolve(null),
        ]);

        const userDoc = normalizeUserDoc(rawUser, resDoc.uid);
        const globalShardDoc = normalizeGlobalDoc(rawGlobalShard);

        // Release this reservation's concurrency lease and prune any expired sibling leases
        delete userDoc.activeLeases[reservationId];
        userDoc.activeLeases = pruneActiveLeases(userDoc.activeLeases, nowMs);

        const actualModel = outcome.modelUsed || resDoc.model;
        let actualCostMicros = 0;
        let promptTokens = 0;
        let outputTokens = 0;
        let thoughtTokens = 0;
        let groundingCount = 0;

        const cancelledAfterDispatch =
          outcome.status === 'user_cancelled' &&
          (Boolean(outcome.providerDispatched) || Boolean(outcome.usageMetadata));

        if (resDoc.fundingMode === 'managed') {
          if (outcome.status === 'failed_before_inference' ||
              outcome.status === 'failed_provider' && outcome.confirmedNoInference && !outcome.usageMetadata && !outcome.usageByModel?.length) {
            actualCostMicros = 0;
          } else if (outcome.status === 'user_cancelled') {
            if (cancelledAfterDispatch) {
              const computed = computeActualCostFromUsageMicros({
                model: actualModel,
                usageMetadata: outcome.usageMetadata,
                fallbackMicros: resDoc.estimatedCostMicros,
              });
              actualCostMicros = computed.actualCostMicros;
              promptTokens = computed.promptTokens;
              outputTokens = computed.outputTokens;
              thoughtTokens = computed.thoughtTokens;
              groundingCount = computed.groundingCount;
            } else {
              // Cancelled before upstream AI provider dispatch -> refund pre-reserved spend
              actualCostMicros = 0;
            }
          } else {
            const computed = computeActualCostFromUsageMicros({
              model: actualModel,
              usageMetadata: outcome.usageMetadata,
              fallbackMicros: resDoc.estimatedCostMicros,
            });
            actualCostMicros = computed.actualCostMicros;
            promptTokens = computed.promptTokens;
            outputTokens = computed.outputTokens;
            thoughtTokens = computed.thoughtTokens;
            groundingCount = computed.groundingCount;
          }

          if (outcome.status !== 'failed_before_inference' && outcome.usageByModel?.length) {
            // Multi-stage managed text may use direct Gemini and Gateway Gemini.
            // Charge each successful call at its own model rate, not all tokens at the last model.
            actualCostMicros = outcome.usageByModel.reduce((sum, call) => sum + computeActualCostFromUsageMicros({
              model: call.model, usageMetadata: call.usageMetadata, fallbackMicros: 0,
            }).actualCostMicros, 0);
          }

          const deltaMicros = actualCostMicros - resDoc.estimatedCostMicros;
          if (deltaMicros !== 0) {
            const creditReserved = Math.max(0, Number(resDoc.creditReservedMicros) || 0);
            let allowanceDelta = deltaMicros;
            let creditDelta = 0;

            if (deltaMicros < 0) {
              // Refund purchased credits first so paid top-ups stay protected when estimates run high.
              const refundAmount = -deltaMicros;
              const refundToCredits = Math.min(creditReserved, refundAmount);
              creditDelta = refundToCredits; // add back to balance
              allowanceDelta = -(refundAmount - refundToCredits);
            } else if (creditReserved > 0) {
              // Reservation already overflowed allowance -> draw extra actual cost from credits first.
              creditDelta = -deltaMicros;
              allowanceDelta = 0;
            }

            if (creditDelta !== 0) {
              userDoc.creditBalanceMicros = Math.max(
                0,
                Math.floor((userDoc.creditBalanceMicros || 0) + creditDelta)
              );
            }
            if (allowanceDelta !== 0) {
              userDoc.dailySpendByDay[dKey] = Math.max(
                0,
                (userDoc.dailySpendByDay[dKey] || 0) + allowanceDelta
              );
              userDoc.monthlySpendByMonth[mKey] = Math.max(
                0,
                (userDoc.monthlySpendByMonth[mKey] || 0) + allowanceDelta
              );
              if (resDoc.tier === 'free_reader') {
                userDoc.introSpentMicros = Math.max(
                  0,
                  (userDoc.introSpentMicros || 0) + allowanceDelta
                );
                if (resDoc.canonicalEmailHash) {
                  const prevEmailIntro =
                    rawEmailIntro && typeof rawEmailIntro.introSpentMicros === 'number'
                      ? rawEmailIntro.introSpentMicros
                      : 0;
                  const emailDoc: EmailIntroDoc = {
                    introSpentMicros: Math.max(0, prevEmailIntro + allowanceDelta),
                    updatedAtMs: nowMs,
                  };
                  await tx.set(
                    DISTRIBUTED_AI_COLLECTIONS.emailIntro,
                    resDoc.canonicalEmailHash,
                    emailDoc
                  );
                }
              }
            }
            globalShardDoc.dailyMicros[dKey] = Math.max(
              0,
              (globalShardDoc.dailyMicros[dKey] || 0) + deltaMicros
            );
            globalShardDoc.monthlyMicros[mKey] = Math.max(
              0,
              (globalShardDoc.monthlyMicros[mKey] || 0) + deltaMicros
            );
            await tx.set(DISTRIBUTED_AI_COLLECTIONS.global, targetGlobalShardId, globalShardDoc);
          }
        } else if (outcome.usageMetadata) {
          promptTokens = Math.max(0, Number(outcome.usageMetadata.promptTokenCount) || 0);
          outputTokens = Math.max(0, Number(outcome.usageMetadata.candidatesTokenCount) || 0);
          thoughtTokens = Math.max(0, Number(outcome.usageMetadata.thoughtsTokenCount) || 0);
          groundingCount = Math.max(0, Number(outcome.usageMetadata.groundingSearchCount) || 0);
        }

        await tx.set(DISTRIBUTED_AI_COLLECTIONS.users, resDoc.uid, userDoc);

        const updatedRes: ReservationDoc = {
          ...resDoc,
          reconciled: true,
          reconciledAtMs: nowMs,
          reconcileStatus: outcome.status,
        };
        await tx.set(RESERVATION_COLLECTION, reservationId, updatedRes);

        if (resDoc.requestId) {
          const idemDocId = `${resDoc.uid}_${hashIdentifier(resDoc.requestId)}`;
          const existingIdem = await tx.get(DISTRIBUTED_AI_COLLECTIONS.idempotency, idemDocId);
          if (existingIdem) {
            const nextIdem: IdempotencyDoc = {
              ...(existingIdem as unknown as IdempotencyDoc),
              status:
                outcome.status === 'failed_before_inference' ||
                (outcome.status === 'user_cancelled' && !cancelledAfterDispatch)
                  ? 'failed'
                  : 'completed',
            };
            await tx.set(DISTRIBUTED_AI_COLLECTIONS.idempotency, idemDocId, nextIdem);
          }
        }

        const decision: AiExecutionDecision =
          outcome.status === 'failed_before_inference'
            ? 'rejected'
            : outcome.status === 'user_cancelled'
            ? 'user_cancelled'
            : 'allowed';

        const effectiveReasonCode =
          outcome.reasonCode ||
          (outcome.status === 'user_cancelled'
            ? cancelledAfterDispatch
              ? 'CANCELLED_AFTER_DISPATCH'
              : 'CANCELLED_BEFORE_DISPATCH'
            : outcome.status);

        await writeTelemetryInTx(
          tx,
          {
            uid: resDoc.uid,
            tier: resDoc.tier,
            fundingMode: resDoc.fundingMode,
            provider: outcome.usageByModel?.some(call => call.model.startsWith('google/')) &&
              outcome.usageByModel.some(call => !call.model.startsWith('google/')) ? 'mixed' :
              actualModel.startsWith('google/') ? 'vercel-ai-gateway' :
              actualModel.startsWith('groq/') ? 'groq' : 'google-gemini',
            model: actualModel,
            endpoint: resDoc.endpoint,
            capability: resDoc.capability,
            estimatedCostMicros: resDoc.estimatedCostMicros,
            actualCostMicros,
            promptTokens,
            outputTokens,
            thoughtTokens,
            groundingCount,
            retries: outcome.retries || 0,
            concurrencySlot: resDoc.concurrencySlot,
            dailyUsedMicros: userDoc.dailySpendByDay[dKey] || 0,
            monthlyUsedMicros: userDoc.monthlySpendByMonth[mKey] || 0,
            decision,
            reasonCode: effectiveReasonCode,
          },
          nowMs
        );
      });
    } catch {
      // Reconcile errors are logged/ignored safely; concurrency lease TTL guarantees eventual slot recovery.
    }
  }

  async function getTelemetryLedger(limit = 100): Promise<AiTelemetryLedgerRecord[]> {
    const capped = Math.max(1, Math.min(maxLedgerEntries, limit));
    const entries = await backend.listCollection<AiTelemetryLedgerRecord>(
      DISTRIBUTED_AI_COLLECTIONS.ledger,
      capped
    );
    return entries.sort((a, b) => a.createdAt.localeCompare(b.createdAt)).slice(-capped);
  }

  async function grantPurchasedCredits(params: {
    uid: string;
    amountMicros: number;
    idempotencyKey: string;
  }): Promise<{ applied: boolean; duplicate: boolean; creditBalanceMicros: number }> {
    const cleanUid = String(params.uid || '').trim();
    const cleanKey = String(params.idempotencyKey || '').trim().slice(0, 128);
    const amount = Math.max(0, Math.floor(Number(params.amountMicros) || 0));
    if (!cleanUid || !cleanKey || amount <= 0) {
      throw new Error('grantPurchasedCredits requires valid uid, idempotencyKey, and positive amountMicros.');
    }

    return backend.runTransaction(async (tx) => {
      const rawUser = await tx.get(DISTRIBUTED_AI_COLLECTIONS.users, cleanUid);
      const userDoc = normalizeUserDoc(rawUser, cleanUid);
      if (userDoc.creditedSessionIds.includes(cleanKey)) {
        return {
          applied: false,
          duplicate: true,
          creditBalanceMicros: userDoc.creditBalanceMicros,
        };
      }
      userDoc.creditBalanceMicros = Math.max(0, userDoc.creditBalanceMicros + amount);
      userDoc.lifetimeCreditsPurchasedMicros = Math.max(
        0,
        userDoc.lifetimeCreditsPurchasedMicros + amount
      );
      userDoc.creditedSessionIds = appendBoundedUniqueId(userDoc.creditedSessionIds, cleanKey);
      await tx.set(DISTRIBUTED_AI_COLLECTIONS.users, cleanUid, userDoc);
      return {
        applied: true,
        duplicate: false,
        creditBalanceMicros: userDoc.creditBalanceMicros,
      };
    });
  }

  async function revokePurchasedCredits(params: {
    uid: string;
    amountMicros: number;
    idempotencyKey: string;
  }): Promise<{ applied: boolean; duplicate: boolean; creditBalanceMicros: number }> {
    const cleanUid = String(params.uid || '').trim();
    const cleanKey = String(params.idempotencyKey || '').trim().slice(0, 128);
    const amount = Math.max(0, Math.floor(Number(params.amountMicros) || 0));
    if (!cleanUid || !cleanKey || amount <= 0) {
      return { applied: false, duplicate: false, creditBalanceMicros: 0 };
    }

    return backend.runTransaction(async (tx) => {
      const rawUser = await tx.get(DISTRIBUTED_AI_COLLECTIONS.users, cleanUid);
      const userDoc = normalizeUserDoc(rawUser, cleanUid);
      if (userDoc.revokedCreditSessionIds.includes(cleanKey)) {
        return {
          applied: false,
          duplicate: true,
          creditBalanceMicros: userDoc.creditBalanceMicros,
        };
      }
      userDoc.creditBalanceMicros = Math.max(0, userDoc.creditBalanceMicros - amount);
      userDoc.revokedCreditSessionIds = appendBoundedUniqueId(
        userDoc.revokedCreditSessionIds,
        cleanKey
      );
      await tx.set(DISTRIBUTED_AI_COLLECTIONS.users, cleanUid, userDoc);
      return {
        applied: true,
        duplicate: false,
        creditBalanceMicros: userDoc.creditBalanceMicros,
      };
    });
  }

  function formatMicrosAsUsd(micros: number): string {
    return `$${(micros / MICROS_PER_USD).toFixed(4)}`;
  }

  return {
    backend,
    authorizeAndReserveExecution,
    reconcileExecution,
    grantPurchasedCredits,
    revokePurchasedCredits,
    getAccessStatus,
    getTelemetryLedger,
    getRuntimeControls,
    updateRuntimeControls,
    formatMicrosAsUsd,
    isEmergencyShutdownActive,
  };
}

function parsePositiveIntEnv(val: string | undefined, fallback: number): number {
  if (!val) return fallback;
  const parsed = Number.parseInt(val.trim(), 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

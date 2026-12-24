/**
 * Mimi Mint — Creator Distribution & Earnings Pilot Types
 *
 * Implements the data contracts specified in Mimi-Mint-Creator-Economy.jsonld:
 * - Independent default-deny permission grants bound to component versions
 * - Strict separation between full internal records and allowlisted public projections
 * - Observable AI & renderer evidence states (visual resemblance earns zero)
 * - Monthly subscription creator pool with deterministic minor-unit rounding & single-close guarantees
 * - Direct special-use sandbox licenses with balanced ledger entries, outbox transfers & reconciliation
 */

export type MimiMintGrantScope =
  | 'publicPreview'
  | 'subscriberComposition'
  | 'externalAIInference'
  | 'directCommercialUse'
  | 'brandLikeness'
  | 'personalizeTaste'
  | 'audienceResearch'
  | 'fineTuning'
  | 'training'
  | 'onwardDistribution';

export const ALL_MIMI_MINT_GRANT_SCOPES: readonly MimiMintGrantScope[] = [
  'publicPreview',
  'subscriberComposition',
  'externalAIInference',
  'directCommercialUse',
  'brandLikeness',
  'personalizeTaste',
  'audienceResearch',
  'fineTuning',
  'training',
  'onwardDistribution',
] as const;

export const DEFAULT_MIMI_MINT_SCOPE_MAP: Record<MimiMintGrantScope, boolean> = {
  publicPreview: false,
  subscriberComposition: false,
  externalAIInference: false,
  directCommercialUse: false,
  brandLikeness: false,
  personalizeTaste: false,
  audienceResearch: false,
  fineTuning: false,
  training: false,
  onwardDistribution: false,
};

export type MimiMintAssetKind =
  | 'doll_passport_component'
  | 'specimen_component'
  | 'whole_image'
  | 'reconstructed_layer'
  | 'authorized_fork';

export type MimiMintEvidenceState =
  | 'selected'
  | 'dispatchedApprovedPayload'
  | 'providerAcknowledged'
  | 'generationCompleted'
  | 'componentPlaced'
  | 'exportSucceeded';

export type MimiMintSettlementState =
  | 'estimated'
  | 'earned'
  | 'available'
  | 'transferred'
  | 'bankPayoutConfirmed'
  | 'adjusted';

export type MimiMintFundingRoute =
  | 'subscription_pool'
  | 'direct_license'
  | 'excluded_self_use'
  | 'excluded_ineligible'
  | 'excluded_unauthorized';

export interface MimiMintContributorSplit {
  contributorId: string;
  displayName: string;
  handle: string;
  role: string;
  shareBps: number; // Basis points summing to 10_000
}

export interface MimiMintAuthorityEvidence {
  rightsHolderId: string;
  rightsHolderName: string;
  authorityKind:
    | 'original_creator'
    | 'authorized_representative'
    | 'fork_with_reuse_license';
  subjectReleaseDocumented: boolean;
  photographerReleaseDocumented: boolean;
  notes?: string;
  parentEditionId?: string;
  parentComponentRevision?: string;
  reuseGrantId?: string;
  attestedAtIso: string;
}

export interface MimiMintGrantRecord {
  grantId: string;
  grantVersion: number;
  editionId: string;
  componentId: string;
  componentRevisions: string[];
  rightsHolderId: string;
  authorityEvidence: MimiMintAuthorityEvidence;
  buyerOrClass: string; // e.g. 'eligible_subscribers', 'public_web', or specific buyer UID / org
  scopes: Record<MimiMintGrantScope, boolean>;
  purpose: string;
  medium: string;
  term: string;
  territory: string;
  attributionRequired: boolean;
  sublicensingPermitted: boolean;
  approvedProviders: string[];
  retentionPolicy: string;
  acceptedTermsVersion: string;
  acceptedAtIso: string;
  effectiveAtIso: string;
  revokedAtIso: string | null;
  expiresAtIso: string | null;
  revocationReason?: string | null;
  status: 'active' | 'revoked' | 'expired' | 'disputed';
}

export interface MimiMintDependencyFinding {
  kind:
    | 'hidden_group'
    | 'mask'
    | 'clip_path'
    | 'symbol_use'
    | 'private_raster'
    | 'external_reference'
    | 'script_or_handler';
  detail: string;
  blocking: boolean;
  referenceTarget?: string;
}

export interface MimiMintDependencyScanResult {
  passed: boolean;
  hasPrivatePixelDependency: boolean;
  findings: MimiMintDependencyFinding[];
  sanitizedSvgMarkup: string;
  sanitizedByteDigest: string;
  requiresIsolatedApproval: boolean;
}

export interface MimiMintComponentRevision {
  componentId: string; // Stable across renames and SVG path reordering
  revision: string; // e.g. 'v1', 'v2'
  label: string;
  assetKind: MimiMintAssetKind;
  visibility: 'approved-preview' | 'private';
  isDerivedReconstruction: boolean;
  parentComponentId?: string | null;
  parentRevision?: string | null;
  sanitizedSvgMarkup?: string;
  approvedPreviewDataUri: string;
  approvedByteDigest: string;
  dependencyScan: MimiMintDependencyScanResult;
  createdAtIso: string;
}

export interface MimiMintPrivateSourceRef {
  sourceKind: 'doll_passport' | 'specimen' | 'upload' | 'fork';
  sourceRecordId: string;
  privatePortraitRef?: string;
  privatePortraitLabel?: string;
  rawOriginalAssetRef?: string;
  ownerUid: string;
}

export type MimiMintKind = 'object' | 'character' | 'composition' | 'collection';

export type MimiMintCategory =
  | 'frames'
  | 'adornments'
  | 'textures'
  | 'illustrations'
  | 'typography'
  | 'layouts'
  | 'wardrobe'
  | 'dolls'
  | 'palettes'
  | 'atmospheres';

export const MIMI_MINT_LAUNCH_CATEGORIES: ReadonlyArray<{
  id: MimiMintCategory;
  label: string;
  examples: string;
  launchDefault: boolean;
}> = [
  { id: 'frames', label: 'Frames', examples: 'Cameos, borders, ornamental enclosures', launchDefault: true },
  { id: 'adornments', label: 'Adornments', examples: 'Bows, charms, ribbons, jewelry', launchDefault: true },
  { id: 'textures', label: 'Textures', examples: 'Lace, paper, fabric, grain', launchDefault: true },
  { id: 'illustrations', label: 'Illustrations', examples: 'Botanical drawings, symbols, objects', launchDefault: true },
  { id: 'dolls', label: 'Dolls & Characters', examples: 'Authorized characters and likenesses', launchDefault: true },
  { id: 'typography', label: 'Typography', examples: 'Original lettering, decorative titles', launchDefault: false },
  { id: 'layouts', label: 'Layouts', examples: 'Zine spreads, editorial templates', launchDefault: false },
  { id: 'wardrobe', label: 'Wardrobe', examples: 'Garments, accessories, styling elements', launchDefault: false },
  { id: 'palettes', label: 'Palettes', examples: 'Curated color compositions', launchDefault: false },
  { id: 'atmospheres', label: 'Atmospheres', examples: 'Creative treatments and visual recipes', launchDefault: false },
] as const;

export type MimiMintReviewState =
  | 'pending_review'
  | 'in_circulation'
  | 'changes_requested'
  | 'withdrawn';

export interface MimiMintCharacterAdaptationPermissions {
  // Appearance
  restyle: boolean;
  wardrobe: boolean;
  environment: boolean;
  differentMedium: boolean;
  // Narrative
  stories: boolean;
  collaborations: boolean;
  dialogue: boolean;
  retainSpecifiedTraits: boolean;
  // Production
  aiAssistedGeneration: boolean;
  publishedEditorials: boolean;
  commercialCampaigns: boolean;
  animation: boolean;
  // Attribution
  creditRequired: boolean;
  linkToOriginal: boolean;
  includeInAppearanceHistory: boolean;
}

export const DEFAULT_CHARACTER_ADAPTATION_PERMISSIONS: MimiMintCharacterAdaptationPermissions = {
  restyle: false,
  wardrobe: false,
  environment: false,
  differentMedium: false,
  stories: false,
  collaborations: false,
  dialogue: false,
  retainSpecifiedTraits: true,
  aiAssistedGeneration: false,
  publishedEditorials: false,
  commercialCampaigns: false,
  animation: false,
  creditRequired: true,
  linkToOriginal: true,
  includeInAppearanceHistory: false,
};

export interface MimiMintCompositionIngredient {
  assetUrn: string;
  editionId: string;
  editionLabel: string;
  componentId: string;
  componentRevision: string;
  creatorHandle: string;
  creatorCredit: string;
  role: string; // e.g. 'Original character', 'Frame', 'Wardrobe', 'Art direction'
  mintKind?: MimiMintKind;
  approvedByteDigest?: string;
}

export interface MimiMintAuthorizedAppearance {
  appearanceId: string;
  title: string; // e.g. 'Orchidelirium — Plate XVII'
  interpreterHandle: string;
  interpreterDisplayName: string;
  roleSummary: string; // e.g. 'Art direction and interpretation'
  publicationPath?: string;
  recordedAtIso: string;
  ingredients: MimiMintCompositionIngredient[];
}

export interface MimiMintPublicCharacterCard {
  dollId: string;
  characterName: string;
  canonicalTraits: string[];
  restrictedRepresentations: string[];
  adaptationPermissions: MimiMintCharacterAdaptationPermissions;
  appearanceCount: number;
  authorizedAppearances: MimiMintAuthorizedAppearance[];
  humanLikenessSeparateRelease: boolean;
}

export interface MimiMintEditionRecord {
  editionId: string;
  assetUrn?: string; // Format-independent persistent identity (e.g. mimi:character:duchess-001)
  slug: string;
  editionNumber: number;
  editionLabel: string; // e.g. "Orchid Cameo No. 001"
  title: string;
  description: string;
  mintKind?: MimiMintKind;
  category?: MimiMintCategory;
  reviewState?: MimiMintReviewState;
  reviewNote?: string;
  creatorUid: string;
  creatorHandle: string;
  creatorDisplayName: string; // e.g. "Orchid Studio"
  verifiedPublishingDomain: string;
  tags: string[];
  componentType: string; // e.g. "oval-frame"
  activeComponentId: string;
  activeComponentRevision: string;
  components: MimiMintComponentRevision[];
  contributors: MimiMintContributorSplit[];
  splitVersion: number;
  issuancePriceMinor: number; // Always 0 (free minting)
  /** Creator-settable USD commercial license price in minor units (cents), used by real Stripe Checkout. */
  directLicensePriceMinor?: number | null;
  currency: 'USD';
  openingEarningsMinor: number; // Always 0
  status: 'active' | 'disputed' | 'revoked';
  acceptedTermsVersion: string;
  issuedAtIso: string;
  updatedAtIso: string;
  authorizedEmbedDomains: string[];
  /** Character-level identity & adaptation rights (linked to Doll Passport without private photos). */
  characterIdentity?: MimiMintPublicCharacterCard | null;
  /** Recorded source ingredients if this edition builds on other Mints. */
  compositionIngredients?: MimiMintCompositionIngredient[];
  /** Strictly private fields — NEVER included in PublicEditionView, HTML, JSON-LD, embed, or print. */
  privateSource: MimiMintPrivateSourceRef;
  privateTasteObservationIds: string[];
  privateAuthorityEvidence: MimiMintAuthorityEvidence;
  /** Versioned off-chain signed receipt metadata (optional future testnet anchor; no chain writes in pilot). */
  offChainReceipt: {
    receiptVersion: string;
    algorithm: 'HMAC-SHA256-PILOT' | 'SHA256-CANONICAL';
    contentDigest: string;
    signatureHex: string;
    issuedAtIso: string;
    verificationMode: 'planned_third_party_verifier';
  };
}

/**
 * STRICT PUBLIC ALLOWLIST VIEW
 * Used exclusively to render Edition Page HTML, JSON-LD 1.1 export, Certificate of Edition,
 * Credited Embed, and public API responses.
 */
export interface MimiMintPublicEditionView {
  editionId: string;
  assetUrn: string;
  slug: string;
  editionNumber: number;
  editionLabel: string;
  title: string;
  description: string;
  mintKind: MimiMintKind;
  category: MimiMintCategory;
  reviewState: MimiMintReviewState;
  creatorCredit: string;
  creatorHandle: string;
  creatorCatalogPath: string;
  verifiedPublishingDomain: string;
  componentId: string;
  componentRevision: string;
  componentLabel: string;
  componentType: string;
  tags: string[];
  approvedPreviewDataUri: string;
  approvedPreviewSvg?: string;
  approvedByteDigest: string;
  provenanceSvgPath: string;
  permittedUsesSummary: string[];
  subscriberIncluded: boolean;
  directLicenseAvailable: boolean;
  directLicensePriceMinor: number | null;
  issuancePriceMinor: 0;
  currency: 'USD';
  termsSummary: string;
  acceptedTermsVersion: string;
  issuedAtIso: string;
  canonicalEditionPath: string;
  embedPath: string;
  jsonLdPath: string;
  certificatePath: string;
  useInStudioPath: string;
  certificateCopy: string;
  status: 'active' | 'disputed' | 'revoked';
  offChainReceiptDigest: string;
  offChainReceiptSignature: string;
  verificationStatusNote: string;
  characterIdentity?: MimiMintPublicCharacterCard | null;
  compositionIngredients: MimiMintCompositionIngredient[];
  collectCount?: number;
  usageCount?: number;
}

export interface MimiMintDiscoveryEvent {
  eventId: string;
  editionId: string;
  componentRevision: string;
  eventKind: 'view' | 'embed_view' | 'embed_click' | 'studio_open' | 'selection_abandoned';
  sourceDomain?: string;
  actorUid?: string | null;
  occurredAtIso: string;
  earnedMinor: 0; // Discovery events ALWAYS earn zero
}

export interface MimiMintTasteObservation {
  observationId: string;
  creatorUid: string;
  editionId?: string;
  observation: string;
  source: string;
  origin: 'asserted_by_creator' | 'observed' | 'machine_suggested';
  explanation: string;
  creatorAction?: 'accepted' | 'corrected' | 'rejected' | 'pending';
  correctionNote?: string;
  purpose: 'personalizeTaste' | 'audienceResearch';
  audience: string;
  grantVersion: number;
  withdrawnAtIso: string | null;
  createdAtIso: string;
}

export interface MimiMintEvidenceEvent {
  evidenceId: string;
  runId: string;
  attemptNumber: number;
  editionId: string;
  componentId: string;
  componentRevision: string;
  actorUid: string;
  workspaceId: string;
  designId?: string;
  state: MimiMintEvidenceState;
  approvedByteDigest: string;
  provider?: string;
  model?: string;
  resultRef?: string;
  resemblanceScore?: number; // Informational only — strictly 0 earnings
  earnedMinor: 0; // Evidence events alone do not pay; receipts & settled orders do
  recordedAtIso: string;
}

export interface MimiMintRendererManifestItem {
  editionId: string;
  componentId: string;
  componentRevision: string;
  placementCount: number; // Repeated placements in the same output still count as 1 unit
  svgPathCount?: number;
  approvedByteDigest: string;
  directLicenseOrderId?: string | null;
  directContractedUseId?: string | null;
}

export interface MimiMintExportReceipt {
  receiptId: string;
  dedupKey: string; // `${workspaceId}::${designId}::${materialRevisionId}::${editionId}`
  workspaceId: string;
  designId: string;
  materialRevisionId: string;
  exporterUid: string;
  exporterPlanTier: string;
  exportFormat: 'png' | 'webp' | 'jpeg' | 'svg' | 'pdf';
  editionId: string;
  componentId: string;
  componentRevision: string;
  grantId: string;
  grantVersion: number;
  acceptedTermsVersion: string;
  fundingRoute: MimiMintFundingRoute;
  qualifyingUnits: 0 | 1;
  directLicenseOrderId?: string | null;
  directContractedUseId?: string | null;
  rendererManifestDigest: string;
  placementCountOnExport: number;
  periodKey: string; // UTC YYYY-MM
  recordedAtIso: string;
  duplicateCountIgnored: number;
  exclusionReason?: string;
}

export interface MimiMintMonthlyPoolPolicy {
  policyVersion: string;
  currency: 'USD';
  eligiblePlanTiers: string[];
  poolFundingShareBps: number; // Configurable product decision; illustrative pilot default
  unitWeightPerEditionRevision: 1;
}

export interface MimiMintPoolAllocationRow {
  editionId: string;
  editionLabel: string;
  contributorId: string;
  contributorHandle: string;
  contributorDisplayName: string;
  editionUnits: number;
  totalPoolUnits: number;
  editionGrossMinor: number;
  contributorShareBps: number;
  contributorEarnedMinor: number;
  splitVersion: number;
  receiptIds: string[];
}

export interface MimiMintPoolAdjustment {
  adjustmentId: string;
  periodKey: string;
  allocationRunId: string;
  editionId: string;
  contributorId: string;
  deltaMinor: number;
  currency: 'USD';
  reason: string;
  linkedReceiptId?: string;
  recordedAtIso: string;
}

export type MimiMintMonthlyPoolAdjustment = MimiMintPoolAdjustment;

export interface MimiMintMonthlyPoolPeriod {
  periodKey: string; // UTC YYYY-MM
  currency: 'USD';
  status: 'open_estimated' | 'closed';
  policy: MimiMintMonthlyPoolPolicy;
  fundingSourceLabel: string;
  fundedMinor: number;
  carriedForwardInMinor: number;
  effectiveFundedMinor: number;
  carriedForwardOutMinor: number;
  carriedForwardApplied: boolean;
  cutoffAtIso: string;
  allocationRunId: string | null;
  totalEligibleUnits: number;
  editionUnitCounts: Record<string, number>;
  allocations: MimiMintPoolAllocationRow[];
  adjustments: MimiMintPoolAdjustment[];
  closedAtIso: string | null;
  updatedAtIso: string;
}

export interface MimiMintDirectLicenseOrder {
  orderId: string;
  orderLineId: string;
  contractedUseId: string;
  dedupKey: string; // `${orderLineId}::${contractedUseId}`
  editionId: string;
  componentId: string;
  componentRevision: string;
  creatorUid: string;
  buyerUid: string;
  buyerOrganization: string;
  buyerIdentityDisclosure: 'named_organization' | 'category_only' | 'anonymous_verified';
  commercialScope: string;
  projectName: string;
  approvedProvider: string;
  grantId: string;
  grantVersion: number;
  acceptedTermsVersion: string;
  acceptedAtIso: string;
  currency: 'USD';
  grossMinor: number;
  creatorShareBps: number;
  creatorMinor: number;
  platformMinor: number;
  splitVersion: number;
  fundingStatus: 'pending' | 'settled' | 'refunded' | 'failed';
  deliverableStatus: 'pending' | 'dispatched' | 'completed' | 'failed';
  entitlementStatus: 'pending' | 'payable' | 'reversed';
  settlementState: MimiMintSettlementState;
  paymentProvider: 'stripe_sandbox' | 'local_sandbox_simulated' | 'stripe_checkout';
  simulatedReceiptLabel?: string;
  paymentIntentId?: string | null;
  settledWebhookEventId?: string | null;
  completedRunId?: string | null;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface MimiMintTransferOutboxRecord {
  transferId: string;
  idempotencyKey: string;
  sourceKind: 'monthly_pool' | 'direct_license';
  sourceRefId: string; // allocationRunId or orderLineId
  creatorUid: string;
  amountMinor: number;
  currency: 'USD';
  status: 'queued' | 'transferred' | 'failed' | 'reversed' | 'bank_payout_confirmed';
  livePayoutsDisabled: true;
  providerKind: 'simulated_connect_sandbox';
  simulatedReceiptLabel: string;
  balanceTransactionRef?: string | null;
  failureReason?: string | null;
  attempts: number;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface MimiMintLedgerLine {
  account: string;
  debitMinor: number;
  creditMinor: number;
}

export interface MimiMintLedgerEntry {
  entryId: string;
  idempotencyKey: string;
  postedAtIso: string;
  currency: 'USD';
  entryKind:
    | 'pool_allocation_earned'
    | 'pool_carry_forward'
    | 'pool_adjustment'
    | 'direct_license_earned'
    | 'direct_license_refund_reversal'
    | 'creator_transfer_dispatched'
    | 'creator_transfer_failed_reversal'
    | 'bank_payout_confirmed';
  referenceId: string;
  memo: string;
  lines: MimiMintLedgerLine[]; // Always balanced: sum(debitMinor) === sum(creditMinor)
}

export interface MimiMintStatementLine {
  lineId: string;
  route: 'subscription_pool' | 'direct_license';
  editionId: string;
  editionLabel: string;
  componentId: string;
  componentRevision: string;
  sourceReceiptIds: string[];
  periodOrOrderRef: string;
  poolIdOrOrderLineId: string;
  denominatorUnits?: number;
  editionUnits?: number;
  allocationBasis: string;
  grossBasisMinor: number;
  deductionsMinor: number;
  splitVersion: number;
  creatorShareBps: number;
  adjustmentsMinor: number;
  netMinor: number;
  currency: 'USD';
  settlementState: MimiMintSettlementState;
  payoutStatus: 'not_eligible_yet' | 'queued_sandbox' | 'transferred_sandbox' | 'transfer_failed' | 'bank_payout_confirmed' | 'reversed';
  reconciliationRef: string;
  buyerDisplayLabel?: string;
  termsVersion: string;
  simulatedProviderLabel?: string;
}

export interface MimiMintCreatorStatement {
  creatorUid: string;
  creatorHandle: string;
  creatorDisplayName: string;
  generatedAtIso: string;
  currency: 'USD';
  livePayoutsEnabled: false;
  livePayoutsNotice: string;
  discoverySummary: {
    totalViews: number;
    embedViews: number;
    embedClicks: number;
    studioOpens: number;
    abandonedSelections: number;
    discoveryEarningsMinor: 0;
  };
  totals: {
    estimatedMinor: number;
    earnedMinor: number;
    availableMinor: number;
    transferredMinor: number;
    bankPayoutConfirmedMinor: number;
    adjustedMinor: number;
    poolNetMinor: number;
    directNetMinor: number;
    combinedNetMinor: number;
  };
  lines: MimiMintStatementLine[];
  evidenceTimeline: MimiMintEvidenceEvent[];
  recentReceipts: MimiMintExportReceipt[];
  transfers: MimiMintTransferOutboxRecord[];
  tasteObservations: MimiMintTasteObservation[];
  editions: Array<{
    editionId: string;
    slug: string;
    editionLabel: string;
    componentId: string;
    componentRevision: string;
    status: MimiMintEditionRecord['status'];
    issuancePriceMinor: number;
    openingEarningsMinor: number;
    activeGrants: MimiMintGrantRecord[];
  }>;
}

export interface MimiMintPilotFlags {
  pilotEnabled: boolean;
  livePayoutsEnabled: false; // Explicitly disabled for this pilot
  sandboxAutoSimulateTransfers: boolean;
  poolFundingShareBps: number;
  eligibleSubscriptionTiers: string[];
  defaultDirectSplitCreatorBps: number;
  defaultDirectLicenseGrossMinor: number;
  approvedAiProviders: string[];
  investmentCheckoutEnabled: false;
  audienceDataSalesEnabled: false;
  modelTrainingEnabled: false;
  publicChainIssuanceEnabled: false;
}

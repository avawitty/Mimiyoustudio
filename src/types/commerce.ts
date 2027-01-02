import type { CreditPackId } from '../data/creditPacks';

export type CommercialOfferId =
  | 'corps_monthly'
  | 'corps_annual'
  | 'atelier_monthly'
  | 'atelier_annual'
  | 'patron_monthly'
  | 'patron_annual'
  | 'spotlight_single_issue';

export type PatronagePlanGroupId = 'corps' | 'atelier' | 'patron' | 'spotlight';

export type EntitlementTierId = 'free_reader' | 'corps' | 'atelier' | 'patron';

export type StripeEnvironmentMode = 'live' | 'test' | 'unconfigured';

export type MimiCapability =
  | 'local_studio_drafting'
  | 'public_field_guide_reader'
  | 'aesthetic_identity_calibration'
  | 'cultural_reference_linking'
  | 'cultural_network_circulation'
  | 'deep_research_monographs'
  | 'deep_research_max'
  | 'foundry_editable_layers'
  | 'raster_layer_decomposition'
  | 'cloud_archive_sync'
  | 'press_ready_exports'
  | 'custom_darkroom_recipes'
  | 'mimi_key_issuance'
  | 'monthly_proscenium_stage_slot'
  | 'the_edit_commerce_embeds'
  | 'verified_curator_attribution'
  | 'multi_capsule_house_profiles';

export type MimiKeyScope =
  | 'scry:discover'
  | 'studio:compose'
  | 'embeddings:vector'
  | 'darkroom:read'
  | 'edit:embed'
  | 'proscenium:stage'
  | 'mcp:account:read'
  | 'mcp:zines:read'
  | 'mcp:tailor:read'
  | 'mcp:dossier:read'
  | 'mcp:scribe:write';

/**
 * Six explicit user-facing commerce & fulfillment states required by Section 08.
 * Payment confirmation is never conflated with entitlement activation or editorial publication.
 */
export type CommerceOperationalUiState =
  | 'available_for_purchase'
  | 'checkout_processing'
  | 'payment_confirmed'
  | 'entitlement_activated'
  | 'publishing_placement_pending'
  | 'billing_action_required';

export type SubscriptionLifecycleStatus =
  | 'active'
  | 'trialing'
  | 'past_due'
  | 'unpaid'
  | 'incomplete'
  | 'incomplete_expired'
  | 'canceled'
  | 'paused';

export type PurchasePaymentStatus =
  | 'pending_async_payment'
  | 'succeeded'
  | 'failed'
  | 'refunded'
  | 'disputed'
  | 'canceled';

/**
 * Explicit editorial placement lifecycle (Section 06).
 * Completing a one-time Single-Issue Spotlight payment creates a `purchased` or `pending_review`
 * placement record and NEVER auto-publishes unreviewed user material.
 */
export type PublishingPlacementStatus =
  | 'purchased'
  | 'pending_review'
  | 'approved'
  | 'scheduled'
  | 'published'
  | 'completed'
  | 'rejected'
  | 'refunded'
  | 'disputed'
  | 'expired'
  | 'canceled';

export interface CatalogOfferDefinition {
  offerId: CommercialOfferId;
  planGroupId: PatronagePlanGroupId;
  code: string;
  name: string;
  shortLabel: string;
  tierEmoji?: string;
  kicker: string;
  mode: 'subscription' | 'payment';
  billingInterval: 'month' | 'year' | null;
  amountCents: number;
  monthlyEquivalentCents: number | null;
  advertisedSavingsPercent: number | null;
  currency: 'usd';
  stripeProductId?: string;
  stripeLookupKey: string;
  livePriceEnvVar: string;
  testPriceEnvVar: string;
  fallbackPriceEnvVar: string;
  grantsRecurringTier: EntitlementTierId | null;
  createsPublishingPlacement: boolean;
  placementDurationDays: number | null;
  policyVersion: string;
  editorialPitch: string;
  idealFor: string;
  fulfillmentNote: string;
}

export interface FeaturePolicyDefinition {
  policyVersion: string;
  tier: EntitlementTierId;
  displayName: string;
  tierEmoji?: string;
  rateLimitPerMinute: number;
  includedMonthlySpotlights: number;
  capabilities: MimiCapability[];
  permittedKeyScopes: MimiKeyScope[];
}

export interface StripePriceMappingStatus {
  offerId: CommercialOfferId;
  stripeLookupKey: string;
  stripeProductId?: string;
  configuredPriceId: string | null;
  source: 'mode_env' | 'shared_env' | 'stripe_lookup_key' | 'stripe_product_catalog' | 'unmapped';
}

export interface StripeOperationalReadiness {
  configured: boolean;
  checkoutReady: boolean;
  portalReady: boolean;
  mode: StripeEnvironmentMode;
  customerStatusLabel: string;
  customerStatusDetail: string;
}

export interface StripeAdminDiagnostics extends StripeOperationalReadiness {
  webhookReady: boolean;
  accountExpectedId: string;
  webhookEndpointUrl: string;
  legacyPreservedWebhookUrl: string;
  apiKeyConfigured: boolean;
  webhookSecretConfigured: boolean;
  priceMappingsComplete: boolean;
  allowDevInlinePrices: boolean;
  mappedOfferCount: number;
  totalOfferCount: number;
  missingPriceEnvVars: string[];
  readinessSummary: string;
  priceMappings: StripePriceMappingStatus[];
}

export interface CustomerBillingProfile {
  uid: string;
  email: string | null;
  stripeCustomerId: string;
  livemode: boolean;
  portalConfigurationId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SubscriptionRecordV2 {
  subscriptionId: string;
  uid: string;
  stripeCustomerId: string;
  offerId: CommercialOfferId;
  stripePriceId: string;
  status: SubscriptionLifecycleStatus;
  tier: EntitlementTierId;
  policyVersion: string;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
  canceledAt: string | null;
  trialEndsAt: string | null;
  latestInvoiceId: string | null;
  latestInvoiceStatus: 'paid' | 'open' | 'void' | 'uncollectible' | 'draft' | null;
  stripeCreatedUnix: number;
  livemode: boolean;
  legacyPreservedPlanId?: 'initiation' | 'optioning' | 'atelier' | 'lab' | 'sovereign';
  legacyPreservedTier?: EntitlementTierId;
  lastProcessedStripeEventUnix?: number;
  lastProcessedEventId?: string | null;
  updatedAt: string;
}

export interface EntitlementRecordV2 {
  uid: string;
  activeTier: EntitlementTierId;
  policyVersion: string;
  capabilities: MimiCapability[];
  permittedKeyScopes: MimiKeyScope[];
  rateLimitPerMinute: number;
  includedMonthlySpotlights: number;
  sourceSubscriptionId: string | null;
  billingActionRequired: boolean;
  billingActionReason: string | null;
  validUntil: string | null;
  enterpriseAgreementId?: string | null;
  updatedAt: string;
}

export interface PurchaseRecordV2 {
  purchaseId: string;
  uid: string;
  stripeCustomerId: string | null;
  checkoutSessionId: string;
  paymentIntentId: string | null;
  chargeId: string | null;
  offerId: CommercialOfferId | CreditPackId;
  stripePriceId: string | null;
  amountTotalCents: number;
  currency: string;
  status: PurchasePaymentStatus;
  creditMicros?: number | null;
  targetZineId: string | null;
  targetZineTitle: string | null;
  mimiKeyPrefix: string | null;
  livemode: boolean;
  lastProcessedStripeEventUnix?: number;
  lastProcessedEventId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PublishingPlacementRecordV2 {
  placementId: string;
  uid: string;
  purchaseId: string;
  offerId: CommercialOfferId;
  zineId: string | null;
  zineTitle: string | null;
  canonicalSlug: string | null;
  editEmbedToken: string | null;
  attributionRef: string | null;
  status: PublishingPlacementStatus;
  durationDays: number;
  submittedAt: string | null;
  reviewedAt: string | null;
  reviewerUid: string | null;
  reviewNote: string | null;
  scheduledFor: string | null;
  featuredStartsAt: string | null;
  featuredExpiresAt: string | null;
  completedAt: string | null;
  lastProcessedStripeEventUnix?: number;
  lastProcessedEventId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ServerMimiKeyRecord {
  id: string;
  uid: string;
  label: string;
  keyPrefix: string;
  keyHash: string;
  scopes: MimiKeyScope[];
  policyVersion: string;
  entitlementTierSnapshot: EntitlementTierId;
  rateLimitPerMinute: number;
  status: 'active' | 'revoked';
  createdAt: string;
  lastValidatedAt: string | null;
  revokedAt: string | null;
  mcpInvocations?: number;
  lastMcpToolAt?: string | null;
}

export interface WebhookEventLedgerRecord {
  eventId: string;
  eventType: string;
  livemode: boolean;
  apiVersion: string | null;
  stripeCreatedUnix: number;
  status: 'processing' | 'processed' | 'ignored' | 'failed';
  deliveryAttempts: number;
  resourceId: string | null;
  errorSummary: string | null;
  firstReceivedAt: string;
  processedAt: string | null;
}

/**
 * Extensible interfaces for future usage-based API access and enterprise agreements (Section 07).
 * Intentionally interface-only in this release — no speculative credits economy is enacted.
 */
export interface UsageLedgerEntry {
  entryId: string;
  uid: string;
  mimiKeyId: string | null;
  scope: MimiKeyScope;
  endpoint: string;
  unitsConsumed: number;
  policyVersion: string;
  enterpriseAgreementId?: string | null;
  recordedAt: string;
}

export interface EnterpriseAgreementRef {
  agreementId: string;
  organizationName: string;
  ownerUid: string;
  seatLimit: number;
  customRateLimitPerMinute: number;
  grantedCapabilities: MimiCapability[];
  billingMode: 'invoiced_contract' | 'stripe_subscription_schedule' | 'metered_usage';
  effectiveFrom: string;
  effectiveUntil: string | null;
  status: 'active' | 'pending' | 'expired' | 'terminated';
}

export interface UserCommerceSnapshot {
  uid: string;
  isAdmin?: boolean;
  isPrivilegedCurator?: boolean;
  operationalState: CommerceOperationalUiState;
  operationalHeadline: string;
  operationalCommentary: string;
  entitlement: EntitlementRecordV2;
  billingProfile: Pick<CustomerBillingProfile, 'stripeCustomerId' | 'livemode' | 'updatedAt'> | null;
  subscriptions: SubscriptionRecordV2[];
  purchases: PurchaseRecordV2[];
  publishingPlacements: PublishingPlacementRecordV2[];
  mimiKeys: Omit<ServerMimiKeyRecord, 'keyHash'>[];
}

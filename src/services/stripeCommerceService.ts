import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import Stripe from 'stripe';
import {
  CatalogOfferDefinition,
  CommerceOperationalUiState,
  CommercialOfferId,
  CustomerBillingProfile,
  EntitlementRecordV2,
  EntitlementTierId,
  MimiKeyScope,
  PublishingPlacementRecordV2,
  PublishingPlacementStatus,
  PurchaseRecordV2,
  ServerMimiKeyRecord,
  StripeAdminDiagnostics,
  StripeEnvironmentMode,
  StripeOperationalReadiness,
  SubscriptionLifecycleStatus,
  SubscriptionRecordV2,
  UserCommerceSnapshot,
  WebhookEventLedgerRecord,
} from '../types/commerce';
import {
  COMMERCIAL_CATALOG,
  evaluateCatalogPriceMappings,
  FEATURE_POLICIES,
  FEATURE_POLICY_VERSION,
  findOfferByStripePriceId,
  findOfferByStripeProductAndInterval,
  isValidCommercialOfferId,
  isValidStripePriceId,
  KNOWN_LIVE_STRIPE_PRICE_GROUPS,
  MIMI_LEGACY_PRESERVED_WEBHOOK_URL,
  MIMI_PRODUCTION_ORIGIN,
  MIMI_PRODUCTION_WEBHOOK_URL,
  MIMI_STRIPE_ACCOUNT_ID,
  ORDERED_COMMERCIAL_OFFERS,
  PLACEMENT_STATUS_COMMENTARY,
  resolveCatalogOffer,
} from '../data/commercialCatalog';
import { isLiveOrTestStripeSecretConfigured, buildMimiAttributionParam } from '../data/patronageData';
import {
  resolveCreditPack,
  type CreditPackId,
} from '../data/creditPacks';
import {
  isCallerEffectiveAdmin,
  TokenVerificationResult,
  VerifiedFirebaseCaller,
  verifyFirebaseIdToken,
} from './firestoreV2AuthPoC';
import { PLANS_CATALOG } from './billingCatalog';
import {
  COMMERCE_V2_COLLECTIONS,
  DistributedStoreUnavailableError,
  resolveDistributedAiUsageBackend,
  type DistributedAiUsageBackend,
  type DistributedTxContext,
} from './distributedAiUsageStore';

export class CommerceHttpError extends Error {
  public readonly httpStatus: number;
  public readonly code: string;

  constructor(httpStatus: number, code: string, message: string) {
    super(message);
    this.name = 'CommerceHttpError';
    this.httpStatus = httpStatus;
    this.code = code;
  }
}

export interface CreditWalletHooks {
  grantPurchasedCredits: (params: {
    uid: string;
    amountMicros: number;
    idempotencyKey: string;
  }) => Promise<{ applied: boolean; duplicate: boolean; creditBalanceMicros: number }>;
  revokePurchasedCredits: (params: {
    uid: string;
    amountMicros: number;
    idempotencyKey: string;
  }) => Promise<{ applied: boolean; duplicate: boolean; creditBalanceMicros: number }>;
}

export interface StripeCommerceServiceOptions {
  distributedBackend?: DistributedAiUsageBackend;
  storePath?: string;
  env?: Record<string, string | undefined>;
  stripeClientOverride?: Stripe | null;
  tokenVerifier?: (authorizationHeader?: string | null) => Promise<TokenVerificationResult>;
  nowFn?: () => number;
  logger?: (entry: Record<string, unknown>) => void;
  creditWalletHooks?: CreditWalletHooks;
}

interface UserCommerceLedgerIndex {
  uid: string;
  subscriptionIds: string[];
  purchaseIds: string[];
  placementIds: string[];
  mimiKeyIds: string[];
  updatedAt: string;
}

interface StripeCustomerUidIndex {
  stripeCustomerId: string;
  uid: string;
  updatedAt: string;
}

interface PaymentReferenceIndex {
  refId: string;
  purchaseId: string;
  placementId: string | null;
  uid: string;
  updatedAt: string;
}

interface MimiKeyHashIndex {
  keyHash: string;
  keyId: string;
  uid: string;
  updatedAt: string;
}

interface DistributedWebhookLedgerRecord extends WebhookEventLedgerRecord {
  leaseExpiresAtMs?: number | null;
  outOfOrderSupersededBy?: string | null;
}

interface StripeEventOrderingMeta {
  eventId: string;
  stripeCreatedUnix: number;
  eventType: string;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const NINETY_DAYS_UNREDEEMED_EXPIRY_MS = 90 * 24 * 60 * 60 * 1000;
const WEBHOOK_PROCESSING_LEASE_MS = 60_000;

export function isWebhookSigningSecretConfigured(secret?: string | null): boolean {
  const trimmed = (secret || '').trim();
  if (
    !trimmed ||
    !trimmed.startsWith('whsec_') ||
    trimmed.length < 24 ||
    trimmed.endsWith('...') ||
    trimmed.includes('placeholder') ||
    trimmed.includes('mock_placeholder')
  ) {
    return false;
  }
  return true;
}

export function resolveConfiguredStripeSecretKey(
  env: Record<string, string | undefined>
): string {
  const candidates = [
    env.STRIPE_LIVE_SECRET_KEY,
    env.STRIPE_SECRET_KEY,
    env.MIMIYOU_STRIPE_SECRET_KEY,
  ];
  // Pass 1: Always prefer a valid LIVE Stripe key over any leftover sandbox/test key
  for (const raw of candidates) {
    const trimmed = (raw || '').trim();
    if (trimmed && isLiveOrTestStripeSecretConfigured(trimmed).mode === 'live') {
      return trimmed;
    }
  }
  // Pass 2: Fall back to a configured test key only when no live key is present
  for (const raw of candidates) {
    const trimmed = (raw || '').trim();
    if (trimmed && isLiveOrTestStripeSecretConfigured(trimmed).configured) {
      return trimmed;
    }
  }
  return (
    env.STRIPE_LIVE_SECRET_KEY ||
    env.STRIPE_SECRET_KEY ||
    env.MIMIYOU_STRIPE_SECRET_KEY ||
    ''
  ).trim();
}

export function resolveConfiguredStripeWebhookSecret(
  env: Record<string, string | undefined>,
  mode?: StripeEnvironmentMode
): string {
  const candidates =
    mode === 'live'
      ? [
          env.STRIPE_LIVE_WEBHOOK_SECRET,
          env.STRIPE_WEBHOOK_SECRET,
          env.MIMIYOU_STRIPE_WEBHOOK_SECRET,
        ]
      : [
          env.STRIPE_WEBHOOK_SECRET,
          env.MIMIYOU_STRIPE_WEBHOOK_SECRET,
          env.STRIPE_LIVE_WEBHOOK_SECRET,
        ];
  for (const raw of candidates) {
    const trimmed = (raw || '').trim();
    if (trimmed && isWebhookSigningSecretConfigured(trimmed)) {
      return trimmed;
    }
  }
  return (
    env.STRIPE_LIVE_WEBHOOK_SECRET ||
    env.STRIPE_WEBHOOK_SECRET ||
    env.MIMIYOU_STRIPE_WEBHOOK_SECRET ||
    ''
  ).trim();
}

export function detectStripePublishableKeyModeMismatch(
  secretMode: StripeEnvironmentMode,
  env: Record<string, string | undefined>
): { mismatch: boolean; publishableKeyMode: 'live' | 'test' | null } {
  if (secretMode === 'unconfigured') {
    return { mismatch: false, publishableKeyMode: null };
  }
  const candidates = [
    env.STRIPE_LIVE_PUBLISHABLE_KEY,
    env.STRIPE_PUBLISHABLE_KEY,
    env.VITE_STRIPE_PUBLISHABLE_KEY,
    env.NEXT_PUBLIC_MIMIYOU_STRIPE_PUBLISHABLE_KEY,
  ];
  let firstDetectedMode: 'live' | 'test' | null = null;
  for (const raw of candidates) {
    const trimmed = (raw || '').trim();
    if (!trimmed) continue;
    const keyMode: 'live' | 'test' | null = trimmed.startsWith('pk_live_')
      ? 'live'
      : trimmed.startsWith('pk_test_')
      ? 'test'
      : null;
    if (!keyMode) continue;
    if (!firstDetectedMode) firstDetectedMode = keyMode;
    // If any configured publishable key matches the active secret mode, allow checkout
    if (keyMode === secretMode) {
      return { mismatch: false, publishableKeyMode: keyMode };
    }
  }
  if (firstDetectedMode) {
    return { mismatch: firstDetectedMode !== secretMode, publishableKeyMode: firstDetectedMode };
  }
  return { mismatch: false, publishableKeyMode: null };
}

/**
 * Resolves a strictly allowlisted application origin for Stripe redirect URLs (`success_url`,
 * `cancel_url`, and Billing Portal `return_url`), blocking open-redirect header spoofing.
 */
export function resolveTrustedCommerceOrigin(params: {
  env: Record<string, string | undefined>;
  requestOriginHeader?: string | null;
  requestHostHeader?: string | null;
  requestProtocol?: string | null;
}): string {
  const configuredOriginRaw = (params.env.APP_ORIGIN || MIMI_PRODUCTION_ORIGIN).trim().replace(/\/+$/, '');
  const isProd = params.env.NODE_ENV === 'production';

  const productionAllowlist = new Set<string>([
    configuredOriginRaw,
    'https://mimi.you',
    'https://www.mimi.you',
  ]);
  const vercelHost = (params.env.VERCEL_URL || '').trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  if (vercelHost && /^[a-zA-Z0-9.-]+$/.test(vercelHost)) {
    productionAllowlist.add(`https://${vercelHost}`);
  }

  const candidateOrigin = (params.requestOriginHeader || '').trim().replace(/\/+$/, '');
  if (candidateOrigin) {
    if (productionAllowlist.has(candidateOrigin)) {
      return candidateOrigin;
    }
    if (!isProd && isTrustedDevPreviewOrigin(candidateOrigin)) {
      return candidateOrigin;
    }
    throw new CommerceHttpError(
      400,
      'UNTRUSTED_REDIRECT_ORIGIN',
      'Request origin is not an approved Mimi.you redirect origin.'
    );
  }

  if (!isProd && params.requestHostHeader) {
    const proto = params.requestProtocol === 'https' ? 'https' : 'http';
    const derived = `${proto}://${params.requestHostHeader.trim()}`.replace(/\/+$/, '');
    if (productionAllowlist.has(derived) || isTrustedDevPreviewOrigin(derived)) {
      return derived;
    }
  }

  return configuredOriginRaw;
}

function isTrustedDevPreviewOrigin(origin: string): boolean {
  try {
    const parsed = new URL(origin);
    if (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return true;
    }
    if (parsed.protocol === 'https:' && parsed.hostname.endsWith('.run.app')) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function buildDefaultFreeEntitlement(uid: string, nowIso: string): EntitlementRecordV2 {
  const basePolicy = FEATURE_POLICIES.free_reader;
  return {
    uid,
    activeTier: 'free_reader',
    policyVersion: FEATURE_POLICY_VERSION,
    capabilities: [...basePolicy.capabilities],
    permittedKeyScopes: [...basePolicy.permittedKeyScopes],
    rateLimitPerMinute: basePolicy.rateLimitPerMinute,
    includedMonthlySpotlights: basePolicy.includedMonthlySpotlights,
    sourceSubscriptionId: null,
    billingActionRequired: false,
    billingActionReason: null,
    validUntil: null,
    updatedAt: nowIso,
  };
}

export const FOUNDER_PATRON_SOURCE_ID = 'founder_sovereign_grant';

export function buildFounderPatronEntitlement(uid: string, nowIso: string): EntitlementRecordV2 {
  const patronPolicy = FEATURE_POLICIES.patron;
  return {
    uid,
    activeTier: 'patron',
    policyVersion: FEATURE_POLICY_VERSION,
    capabilities: [...patronPolicy.capabilities],
    permittedKeyScopes: [...patronPolicy.permittedKeyScopes],
    rateLimitPerMinute: patronPolicy.rateLimitPerMinute,
    includedMonthlySpotlights: patronPolicy.includedMonthlySpotlights,
    sourceSubscriptionId: FOUNDER_PATRON_SOURCE_ID,
    billingActionRequired: false,
    billingActionReason: null,
    validUntil: null,
    updatedAt: nowIso,
  };
}

/**
 * Computes the user's authoritative operational UI state across recurring subscriptions,
 * one-time purchases, and editorial placement fulfillment (Section 08).
 */
export function deriveCommerceOperationalUiState(params: {
  entitlement: EntitlementRecordV2;
  subscriptions: SubscriptionRecordV2[];
  purchases: PurchaseRecordV2[];
  placements: PublishingPlacementRecordV2[];
}): {
  state: CommerceOperationalUiState;
  headline: string;
  commentary: string;
} {
  const { entitlement, subscriptions, purchases, placements } = params;

  if (entitlement.billingActionRequired) {
    return {
      state: 'billing_action_required',
      headline: 'Billing Action Required',
      commentary:
        entitlement.billingActionReason ||
        'Stripe reported a failed renewal or incomplete payment method. Open the Stripe Billing Portal to update your card and restore uninterrupted patronage.',
    };
  }

  const pendingPlacement = placements.find((p) =>
    p.status === 'purchased' ||
    p.status === 'pending_review' ||
    p.status === 'approved' ||
    p.status === 'scheduled'
  );
  if (pendingPlacement && entitlement.activeTier === 'free_reader') {
    const statusInfo = PLACEMENT_STATUS_COMMENTARY[pendingPlacement.status];
    return {
      state: 'publishing_placement_pending',
      headline: `Publishing Placement Pending · ${statusInfo.label}`,
      commentary: statusInfo.summary,
    };
  }

  if (
    entitlement.activeTier === 'patron' ||
    entitlement.activeTier === 'atelier' ||
    entitlement.activeTier === 'corps'
  ) {
    const policy = FEATURE_POLICIES[entitlement.activeTier];
    const isFounderGrant = entitlement.sourceSubscriptionId === FOUNDER_PATRON_SOURCE_ID;
    const tierSuffix = policy.tierEmoji ? ` ${policy.tierEmoji}` : '';
    const activeSub = subscriptions.find((s) => s.subscriptionId === entitlement.sourceSubscriptionId);
    const cancelNote = activeSub?.cancelAtPeriodEnd
      ? ` Scheduled to conclude on ${new Date(activeSub.currentPeriodEnd).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        })}.`
      : '';
    return {
      state: 'entitlement_activated',
      headline: isFounderGrant
        ? `${policy.displayName}${tierSuffix} Active · Founder Discernment`
        : `${policy.displayName}${tierSuffix} Active`,
      commentary: isFounderGrant
        ? `Highest-tier ${policy.displayName}${tierSuffix} discernment, Foundational Folio curation rights, Cloud Stand synchronization, and full Mimi Key scopes are active (${entitlement.rateLimitPerMinute} req/min Studio & Scry allowance).`
        : entitlement.activeTier === 'corps'
        ? `Your ${policy.displayName}${tierSuffix} cultural participant membership, aesthetic identity calibration, and Mimi network circulation are active (${entitlement.rateLimitPerMinute} req/min Studio & Scry allowance).${cancelNote}`
        : `Your ${policy.displayName}${tierSuffix} privileges, Cloud Stand synchronization, and Mimi Key scopes are active (${entitlement.rateLimitPerMinute} req/min Studio & Scry allowance).${cancelNote}`,
    };
  }

  const asyncPendingPurchase = purchases.find((p) => p.status === 'pending_async_payment');
  if (asyncPendingPurchase) {
    return {
      state: 'checkout_processing',
      headline: 'Checkout Processing · Bank Settlement Pending',
      commentary:
        'Stripe has recorded your checkout session and is awaiting asynchronous payment settlement before activating fulfillment.',
    };
  }

  const confirmedOneTime = purchases.find((p) => p.status === 'succeeded');
  if (confirmedOneTime) {
    const publishedOrCompleted = placements.find(
      (p) => p.purchaseId === confirmedOneTime.purchaseId && (p.status === 'published' || p.status === 'completed')
    );
    if (publishedOrCompleted) {
      const statusInfo = PLACEMENT_STATUS_COMMENTARY[publishedOrCompleted.status];
      return {
        state: 'payment_confirmed',
        headline: statusInfo.label,
        commentary: statusInfo.summary,
      };
    }
    return {
      state: 'payment_confirmed',
      headline: 'Payment Confirmed',
      commentary:
        'Your one-time Stripe payment is settled. Recurring Studio membership remains optional and independent.',
    };
  }

  return {
    state: 'available_for_purchase',
    headline: 'Reader & Local Atelier 👻 · Open Baseline',
    commentary:
      'Local Studio composition, Pocket & Wardrobe archiving, and the public Field Guide are always free. Join The Corps 🕷️ ($5/mo), Atelier 👻 ($14/mo), Proscenium Patron 🦢 ($38/mo), or reserve a $29 Highlighted Proscenium Edition whenever your practice calls for deeper circulation or public exhibition.',
  };
}

function normalizeUserLedgerIndex(
  raw: UserCommerceLedgerIndex | null | undefined,
  uid: string,
  nowIso: string
): UserCommerceLedgerIndex {
  return {
    uid,
    subscriptionIds: Array.isArray(raw?.subscriptionIds) ? Array.from(new Set(raw!.subscriptionIds)) : [],
    purchaseIds: Array.isArray(raw?.purchaseIds) ? Array.from(new Set(raw!.purchaseIds)) : [],
    placementIds: Array.isArray(raw?.placementIds) ? Array.from(new Set(raw!.placementIds)) : [],
    mimiKeyIds: Array.isArray(raw?.mimiKeyIds) ? Array.from(new Set(raw!.mimiKeyIds)) : [],
    updatedAt: raw?.updatedAt || nowIso,
  };
}

function appendUniqueId(list: string[], id: string): string[] {
  return list.includes(id) ? list : [...list, id];
}

export function createStripeCommerceService(options: StripeCommerceServiceOptions = {}) {
  const env = options.env || (process.env as Record<string, string | undefined>);
  const nowFn = options.nowFn || (() => Date.now());
  const explicitStorePath = options.storePath || env.MIMI_COMMERCE_STORE_PATH || null;

  const backend = resolveDistributedAiUsageBackend({
    distributedBackend: options.distributedBackend,
    storePath: explicitStorePath,
    env,
  });

  const logEvent =
    options.logger ||
    ((entry: Record<string, unknown>) => {
      console.log(`[Mimi Stripe Commerce] ${JSON.stringify(entry)}`);
    });

  const dynamicPriceLookupCache = new Map<string, string>();
  const dynamicProductPriceCache = new Map<CommercialOfferId, string>();
  let lastPriceLookupSyncMs = 0;

  async function runCommerceTx<T>(fn: (tx: DistributedTxContext) => Promise<T> | T): Promise<T> {
    try {
      return await backend.runTransaction(fn);
    } catch (err: any) {
      if (err instanceof CommerceHttpError) {
        throw err;
      }
      if (err instanceof DistributedStoreUnavailableError || backend.backendKind === 'unconfigured_fail_closed') {
        throw new CommerceHttpError(
          503,
          'COMMERCE_STORE_UNAVAILABLE',
          `Authoritative distributed commerce store is unavailable (${
            err?.message || 'store offline'
          }). Billing mutations, webhook fulfillment, and entitlement verification fail closed until restored.`
        );
      }
      throw err;
    }
  }

  function getStripeClient(): Stripe | null {
    if (options.stripeClientOverride !== undefined) {
      return options.stripeClientOverride;
    }
    const configuredSecret = resolveConfiguredStripeSecretKey(env);
    const keyStatus = isLiveOrTestStripeSecretConfigured(configuredSecret);
    if (!keyStatus.configured) return null;
    return new Stripe(configuredSecret, {
      apiVersion: '2024-12-18.acacia' as any,
    });
  }

  function getStripeMode(): StripeEnvironmentMode {
    const configuredSecret = resolveConfiguredStripeSecretKey(env);
    if (options.stripeClientOverride) {
      const explicitKeyStatus = isLiveOrTestStripeSecretConfigured(configuredSecret);
      return explicitKeyStatus.configured ? explicitKeyStatus.mode : 'test';
    }
    return isLiveOrTestStripeSecretConfigured(configuredSecret).mode;
  }

  async function refreshStripeLookupKeysIfNeeded(stripeClient: Stripe | null): Promise<void> {
    if (!stripeClient) return;
    const now = nowFn();
    if (lastPriceLookupSyncMs > 0 && now - lastPriceLookupSyncMs < 5 * 60 * 1000) {
      return;
    }
    try {
      const lookupKeys = ORDERED_COMMERCIAL_OFFERS.map((o) => o.stripeLookupKey);
      const list = await stripeClient.prices.list({
        lookup_keys: lookupKeys,
        active: true,
        limit: 25,
      });
      for (const price of list.data || []) {
        if (price.lookup_key && isValidStripePriceId(price.id)) {
          dynamicPriceLookupCache.set(price.lookup_key, price.id);
        }
      }

      // Auto-resolve active Stripe catalog prices by linked Product ID (e.g., Vercel Stripe Sandbox)
      // for any offer not yet explicitly pinned via env vars or lookup_keys.
      const mode = getStripeMode();
      const preProductEval = evaluateCatalogPriceMappings(
        mode,
        env,
        dynamicPriceLookupCache,
        dynamicProductPriceCache
      );
      const unmappedOffers = preProductEval.mappings
        .filter((m) => !m.configuredPriceId)
        .map((m) => COMMERCIAL_CATALOG[m.offerId])
        .filter((o): o is CatalogOfferDefinition => Boolean(o?.stripeProductId));

      const uniqueProductIds = Array.from(
        new Set(unmappedOffers.map((o) => o.stripeProductId!).filter(Boolean))
      );

      for (const productId of uniqueProductIds) {
        try {
          const prodPrices = await stripeClient.prices.list({
            product: productId,
            active: true,
            limit: 20,
          });
          const activePrices = (prodPrices.data || []).filter((p) => isValidStripePriceId(p.id));
          for (const offer of unmappedOffers.filter((o) => o.stripeProductId === productId)) {
            const intervalMatches = activePrices.filter((p) =>
              offer.mode === 'payment'
                ? !p.recurring
                : p.recurring?.interval === offer.billingInterval
            );
            const exactAmountMatch = intervalMatches.find((p) => p.unit_amount === offer.amountCents);
            const chosen = exactAmountMatch || intervalMatches[0];
            if (chosen?.id) {
              dynamicProductPriceCache.set(offer.offerId, chosen.id);
            }
          }
        } catch (prodErr: any) {
          logEvent({
            level: 'warn',
            action: 'stripe_product_price_discovery_skipped',
            productId,
            reason: prodErr?.message || 'product_price_lookup_unavailable',
          });
        }
      }

      // Live-mode safety fallback: if any catalog offer is still unmapped after prices.list
      // (e.g. restricted key scoping or cold discovery), bind verified live Price IDs by
      // inspecting authoritative recurring.interval / unit_amount directly from Stripe.
      if (mode === 'live') {
        const stillUnmappedEval = evaluateCatalogPriceMappings(
          mode,
          env,
          dynamicPriceLookupCache,
          dynamicProductPriceCache
        );
        const stillUnmappedIds = new Set(
          stillUnmappedEval.mappings
            .filter((m) => !m.configuredPriceId)
            .map((m) => m.offerId)
        );
        if (stillUnmappedIds.size > 0) {
          for (const [knownPriceId, meta] of Object.entries(KNOWN_LIVE_STRIPE_PRICE_GROUPS)) {
            if (meta.fixedOfferId && stillUnmappedIds.has(meta.fixedOfferId)) {
              dynamicProductPriceCache.set(meta.fixedOfferId, knownPriceId);
              stillUnmappedIds.delete(meta.fixedOfferId);
            }
          }
          if (stillUnmappedIds.size > 0 && typeof stripeClient.prices?.retrieve === 'function') {
            for (const [knownPriceId, meta] of Object.entries(KNOWN_LIVE_STRIPE_PRICE_GROUPS)) {
              if (meta.fixedOfferId) continue;
              try {
                const livePrice = await stripeClient.prices.retrieve(knownPriceId);
                if (!livePrice || livePrice.active === false) continue;
                const interval = livePrice.recurring?.interval;
                const matchedOffer = ORDERED_COMMERCIAL_OFFERS.find(
                  (o) =>
                    stillUnmappedIds.has(o.offerId) &&
                    o.planGroupId === meta.planGroupId &&
                    o.mode === 'subscription' &&
                    o.billingInterval === interval &&
                    (typeof livePrice.unit_amount !== 'number' ||
                      livePrice.unit_amount === o.amountCents)
                );
                if (matchedOffer) {
                  dynamicProductPriceCache.set(matchedOffer.offerId, knownPriceId);
                  stillUnmappedIds.delete(matchedOffer.offerId);
                }
              } catch {
                // Skip individual price lookup failure and leave unmapped
              }
            }
          }
        }
      }

      lastPriceLookupSyncMs = now;
    } catch (err: any) {
      logEvent({
        level: 'warn',
        action: 'stripe_price_lookup_sync_skipped',
        reason: err?.message || 'lookup_unavailable',
      });
    }
  }

  async function computeInternalStripeDiagnostics(): Promise<StripeAdminDiagnostics> {
    const stripeClient = getStripeClient();
    const mode = getStripeMode();
    const storeHealthy = backend.backendKind !== 'unconfigured_fail_closed';
    const apiKeyConfigured = Boolean(stripeClient) && mode !== 'unconfigured';
    const webhookSecretConfigured = isWebhookSigningSecretConfigured(
      resolveConfiguredStripeWebhookSecret(env, mode)
    );
    const allowDevInlinePrices =
      mode === 'test' && String(env.STRIPE_ALLOW_DEV_INLINE_PRICES || '').toLowerCase() === 'true';

    if (stripeClient) {
      await refreshStripeLookupKeysIfNeeded(stripeClient);
    }

    const mappingEval = evaluateCatalogPriceMappings(
      mode,
      env,
      dynamicPriceLookupCache,
      dynamicProductPriceCache
    );
    const mappedOfferCount = mappingEval.mappings.filter((m) => Boolean(m.configuredPriceId)).length;

    const publishableMismatch = detectStripePublishableKeyModeMismatch(mode, env);
    const checkoutReady =
      storeHealthy &&
      !publishableMismatch.mismatch &&
      (mode === 'live'
        ? apiKeyConfigured && mappingEval.complete && webhookSecretConfigured
        : mode === 'test'
        ? apiKeyConfigured && (mappingEval.complete || allowDevInlinePrices)
        : false);

    const portalReady = storeHealthy && apiKeyConfigured && !publishableMismatch.mismatch;
    const webhookReady = storeHealthy && apiKeyConfigured && webhookSecretConfigured;

    const customerStatusLabel = checkoutReady
      ? mode === 'test'
        ? 'Available (Test Mode)'
        : 'Live Checkout Open'
      : 'Checkout Offline';

    const customerStatusDetail = checkoutReady
      ? mode === 'live'
        ? 'Live Stripe patronage memberships and Single-Issue Spotlights are open.'
        : 'Online patronage memberships and Single-Issue Spotlights are open in Stripe Test Mode.'
      : 'Local Studio and Atelier archives remain open. Online checkout is currently offline in this environment.';

    let readinessSummary =
      'Stripe credentials and catalog Price IDs are not yet configured in this server environment.';
    if (!storeHealthy) {
      readinessSummary =
        'Authoritative distributed commerce store is unconfigured; checkout and webhook mutations fail closed.';
    } else if (publishableMismatch.mismatch) {
      readinessSummary = `Stripe credential mode mismatch: secret key is ${mode} while publishable key is ${publishableMismatch.publishableKeyMode}.`;
    } else if (mode === 'live') {
      if (checkoutReady) {
        readinessSummary = 'Live commerce verified (catalog Price IDs & webhook secret configured).';
      } else if (!webhookSecretConfigured && !mappingEval.complete) {
        readinessSummary = `Live key detected · ${mappingEval.missingEnvVars.length} live Price IDs and webhook secret still required.`;
      } else if (!webhookSecretConfigured) {
        readinessSummary = 'Live key detected · live webhook signing secret (whsec_...) still required.';
      } else {
        readinessSummary = `Live key & webhook secret configured · ${mappingEval.missingEnvVars.length} live Price IDs still required.`;
      }
    } else if (mode === 'test') {
      if (checkoutReady && webhookReady) {
        readinessSummary =
          'Test checkout active (sk_test_/rk_test_ key configured). Replace STRIPE_SECRET_KEY (or set STRIPE_LIVE_SECRET_KEY) with sk_live_/rk_live_ and update STRIPE_WEBHOOK_SECRET to your live whsec_ secret to enable real checkout.';
      } else if (checkoutReady) {
        readinessSummary =
          'Test checkout ready · webhook signing secret not yet configured. Switch to sk_live_/rk_live_ and a live whsec_ secret to enable real checkout.';
      } else {
        readinessSummary = `Test key detected · ${mappingEval.missingEnvVars.length} test Price IDs unmapped.`;
      }
    }

    return {
      configured: checkoutReady,
      checkoutReady,
      portalReady,
      mode,
      customerStatusLabel,
      customerStatusDetail,
      webhookReady,
      accountExpectedId: MIMI_STRIPE_ACCOUNT_ID,
      webhookEndpointUrl: MIMI_PRODUCTION_WEBHOOK_URL,
      legacyPreservedWebhookUrl: MIMI_LEGACY_PRESERVED_WEBHOOK_URL,
      apiKeyConfigured,
      webhookSecretConfigured,
      priceMappingsComplete: mappingEval.complete,
      allowDevInlinePrices,
      mappedOfferCount,
      totalOfferCount: ORDERED_COMMERCIAL_OFFERS.length,
      missingPriceEnvVars: mappingEval.missingEnvVars,
      readinessSummary,
      priceMappings: mappingEval.mappings,
    };
  }

  async function inspectOperationalReadiness(): Promise<StripeOperationalReadiness> {
    const diag = await computeInternalStripeDiagnostics();
    return {
      configured: diag.configured,
      checkoutReady: diag.checkoutReady,
      portalReady: diag.portalReady,
      mode: diag.mode,
      customerStatusLabel: diag.customerStatusLabel,
      customerStatusDetail: diag.customerStatusDetail,
    };
  }

  function isEffectiveCommerceAdmin(caller: VerifiedFirebaseCaller): boolean {
    return isCallerEffectiveAdmin(caller, null) || isServerConfiguredFounderAdminUid(caller.uid);
  }

  async function inspectAdminStripeDiagnostics(
    authorizationHeader?: string | null
  ): Promise<StripeAdminDiagnostics> {
    const caller = await authenticateCaller(authorizationHeader);
    if (!isEffectiveCommerceAdmin(caller)) {
      throw new CommerceHttpError(
        403,
        'ADMIN_DIAGNOSTICS_FORBIDDEN',
        'Administrator privileges are required to inspect Stripe infrastructure diagnostics.'
      );
    }
    return computeInternalStripeDiagnostics();
  }

  async function authenticateCaller(
    authorizationHeader?: string | null
  ): Promise<VerifiedFirebaseCaller> {
    const verifyFn =
      options.tokenVerifier ||
      ((rawAuth?: string | null) =>
        verifyFirebaseIdToken(rawAuth, {
          projectId: env.FIREBASE_PROJECT_ID || env.VITE_FIREBASE_PROJECT_ID || 'mimiyou',
          requireEmailVerified: false,
          nowMs: nowFn(),
        }));

    const result = await verifyFn(authorizationHeader);
    if (!result.ok || !result.caller) {
      throw new CommerceHttpError(
        401,
        result.error?.reason || 'UNAUTHENTICATED',
        result.error?.message ||
          'Sign in to your Mimi account before starting Stripe Checkout or opening Billing.'
      );
    }
    return result.caller;
  }

  async function ensureEntitlementInTx(
    tx: DistributedTxContext,
    uid: string,
    nowIso: string
  ): Promise<EntitlementRecordV2> {
    const existing = await tx.get<EntitlementRecordV2>(COMMERCE_V2_COLLECTIONS.entitlements, uid);
    if (existing) return existing;
    const fresh = buildDefaultFreeEntitlement(uid, nowIso);
    await tx.set(COMMERCE_V2_COLLECTIONS.entitlements, uid, fresh);
    return fresh;
  }

  async function loadUserLedgerAndRecordsInTx(
    tx: DistributedTxContext,
    uid: string,
    nowIso: string
  ): Promise<{
    userIndex: UserCommerceLedgerIndex;
    subscriptions: SubscriptionRecordV2[];
    purchases: PurchaseRecordV2[];
    placements: PublishingPlacementRecordV2[];
    mimiKeys: ServerMimiKeyRecord[];
  }> {
    const rawIndex = await tx.get<UserCommerceLedgerIndex>(COMMERCE_V2_COLLECTIONS.userLedgers, uid);
    const userIndex = normalizeUserLedgerIndex(rawIndex, uid, nowIso);

    const [subsRaw, purchasesRaw, placementsRaw, keysRaw] = await Promise.all([
      Promise.all(
        userIndex.subscriptionIds.map((id) =>
          tx.get<SubscriptionRecordV2>(COMMERCE_V2_COLLECTIONS.subscriptions, id)
        )
      ),
      Promise.all(
        userIndex.purchaseIds.map((id) =>
          tx.get<PurchaseRecordV2>(COMMERCE_V2_COLLECTIONS.purchases, id)
        )
      ),
      Promise.all(
        userIndex.placementIds.map((id) =>
          tx.get<PublishingPlacementRecordV2>(COMMERCE_V2_COLLECTIONS.publishingPlacements, id)
        )
      ),
      Promise.all(
        userIndex.mimiKeyIds.map((id) =>
          tx.get<ServerMimiKeyRecord>(COMMERCE_V2_COLLECTIONS.mimiKeys, id)
        )
      ),
    ]);

    return {
      userIndex,
      subscriptions: subsRaw.filter((s): s is SubscriptionRecordV2 => Boolean(s)),
      purchases: purchasesRaw.filter((p): p is PurchaseRecordV2 => Boolean(p)),
      placements: placementsRaw.filter((pl): pl is PublishingPlacementRecordV2 => Boolean(pl)),
      mimiKeys: keysRaw.filter((k): k is ServerMimiKeyRecord => Boolean(k)),
    };
  }

  function isServerConfiguredFounderAdminUid(uid: string): boolean {
    const raw = (env.MIMI_FOUNDER_ADMIN_UIDS || env.MIMI_ADMIN_UIDS || '').trim();
    if (!raw || !uid) return false;
    const allowlist = raw
      .split(',')
      .map((entry) => entry.trim())
      .filter(Boolean);
    return allowlist.includes(uid);
  }

  async function recomputeUserEntitlementInTx(
    tx: DistributedTxContext,
    uid: string,
    preloaded?: {
      subscriptions?: SubscriptionRecordV2[];
      mimiKeys?: ServerMimiKeyRecord[];
      existingEntitlement?: EntitlementRecordV2 | null;
      preserveOneTimeBillingAction?: boolean;
      callerIsAdmin?: boolean;
      callerEmail?: string | null;
      callerEmailVerified?: boolean | null;
    }
  ): Promise<EntitlementRecordV2> {
    const nowMs = nowFn();
    const nowIso = new Date(nowMs).toISOString();

    let userSubs = preloaded?.subscriptions;
    let userKeys = preloaded?.mimiKeys;
    if (!userSubs || !userKeys) {
      const loaded = await loadUserLedgerAndRecordsInTx(tx, uid, nowIso);
      userSubs = userSubs || loaded.subscriptions;
      userKeys = userKeys || loaded.mimiKeys;
    }

    const existingEnt =
      preloaded?.existingEntitlement !== undefined
        ? preloaded.existingEntitlement
        : await tx.get<EntitlementRecordV2>(COMMERCE_V2_COLLECTIONS.entitlements, uid);

    const activeMode = getStripeMode();
    const modeFilteredSubs =
      activeMode === 'unconfigured'
        ? userSubs
        : userSubs.filter((s) => Boolean(s.livemode) === (activeMode === 'live'));
    const sortedSubs = [...modeFilteredSubs].sort(
      (a, b) => b.stripeCreatedUnix - a.stripeCreatedUnix
    );

    const activeSubs = sortedSubs.filter((s) => {
      if (s.status !== 'active' && s.status !== 'trialing') return false;
      const periodEndMs = Date.parse(s.currentPeriodEnd);
      if (Number.isFinite(periodEndMs) && periodEndMs < nowMs - 60_000) {
        return false;
      }
      return true;
    });

    const actionRequiredSub = sortedSubs.find(
      (s) =>
        s.status === 'past_due' ||
        s.status === 'unpaid' ||
        (s.status === 'incomplete' && s.latestInvoiceStatus === 'open') ||
        (s.status !== 'canceled' && s.latestInvoiceStatus === 'open')
    );

    const patronSub = activeSubs.find((s) => s.tier === 'patron');
    const atelierSub = activeSubs.find((s) => s.tier === 'atelier');
    const corpsSub = activeSubs.find((s) => s.tier === 'corps');
    const winningSub = patronSub || atelierSub || corpsSub || null;

    const isFounderDiscernment =
      preloaded?.callerIsAdmin === true ||
      isServerConfiguredFounderAdminUid(uid) ||
      (preloaded?.callerIsAdmin === undefined &&
        existingEnt?.sourceSubscriptionId === FOUNDER_PATRON_SOURCE_ID);

    const preserveAsyncFailureFlag =
      Boolean(preloaded?.preserveOneTimeBillingAction) ||
      Boolean(
        !actionRequiredSub &&
          !winningSub &&
          sortedSubs.length === 0 &&
          existingEnt?.billingActionRequired
      );

    let nextEntitlement: EntitlementRecordV2;
    if (isFounderDiscernment && winningSub?.tier !== 'patron') {
      nextEntitlement = buildFounderPatronEntitlement(uid, nowIso);
    } else if (winningSub) {
      const policy = FEATURE_POLICIES[winningSub.tier];
      nextEntitlement = {
        uid,
        activeTier: winningSub.tier,
        policyVersion: FEATURE_POLICY_VERSION,
        capabilities: [...policy.capabilities],
        permittedKeyScopes: [...policy.permittedKeyScopes],
        rateLimitPerMinute: policy.rateLimitPerMinute,
        includedMonthlySpotlights: policy.includedMonthlySpotlights,
        sourceSubscriptionId: winningSub.subscriptionId,
        billingActionRequired: Boolean(actionRequiredSub),
        billingActionReason: actionRequiredSub
          ? `Subscription ${actionRequiredSub.subscriptionId} is ${actionRequiredSub.status.replace('_', ' ')}. Please update your payment method in the Stripe Billing Portal.`
          : null,
        validUntil: winningSub.currentPeriodEnd,
        updatedAt: nowIso,
      };
    } else {
      const base = buildDefaultFreeEntitlement(uid, nowIso);
      nextEntitlement = {
        ...base,
        billingActionRequired: Boolean(actionRequiredSub) || preserveAsyncFailureFlag,
        billingActionReason: actionRequiredSub
          ? `Your recurring patronage payment (${actionRequiredSub.status.replace('_', ' ')}) requires attention in the Stripe Billing Portal before member capabilities resume.`
          : preserveAsyncFailureFlag
          ? existingEnt?.billingActionReason || null
          : null,
      };
    }

    await tx.set(COMMERCE_V2_COLLECTIONS.entitlements, uid, nextEntitlement);

    // Synchronously clamp active Mimi Keys for this user to current policy permissions
    for (const keyRecord of userKeys) {
      if (keyRecord.uid === uid && keyRecord.status === 'active') {
        const allowedSet = new Set(nextEntitlement.permittedKeyScopes);
        const clampedScopes = keyRecord.scopes.filter((sc) => allowedSet.has(sc));
        const updatedKey: ServerMimiKeyRecord = {
          ...keyRecord,
          scopes: clampedScopes.length > 0 ? clampedScopes : [...nextEntitlement.permittedKeyScopes],
          rateLimitPerMinute: Math.min(
            keyRecord.rateLimitPerMinute,
            nextEntitlement.rateLimitPerMinute
          ),
          policyVersion: FEATURE_POLICY_VERSION,
          entitlementTierSnapshot: nextEntitlement.activeTier,
        };
        await tx.set(COMMERCE_V2_COLLECTIONS.mimiKeys, updatedKey.id, updatedKey);
      }
    }

    return nextEntitlement;
  }

  async function evaluateExpiredPlacementsInTx(
    tx: DistributedTxContext,
    placements: PublishingPlacementRecordV2[]
  ): Promise<PublishingPlacementRecordV2[]> {
    const nowMs = nowFn();
    const nowIso = new Date(nowMs).toISOString();
    const nextList: PublishingPlacementRecordV2[] = [];

    for (const placement of placements) {
      let current = placement;
      if (placement.status === 'published' && placement.featuredExpiresAt) {
        const expMs = Date.parse(placement.featuredExpiresAt);
        if (Number.isFinite(expMs) && nowMs >= expMs) {
          current = {
            ...placement,
            status: 'completed',
            completedAt: nowIso,
            updatedAt: nowIso,
          };
          await tx.set(COMMERCE_V2_COLLECTIONS.publishingPlacements, current.placementId, current);
        }
      } else if (placement.status === 'purchased') {
        const createdMs = Date.parse(placement.createdAt);
        if (Number.isFinite(createdMs) && nowMs - createdMs >= NINETY_DAYS_UNREDEEMED_EXPIRY_MS) {
          current = {
            ...placement,
            status: 'expired',
            updatedAt: nowIso,
          };
          await tx.set(COMMERCE_V2_COLLECTIONS.publishingPlacements, current.placementId, current);
        }
      }
      nextList.push(current);
    }

    return nextList;
  }

  async function evaluateExpiredPlacementsForUser(uid?: string): Promise<void> {
    await runCommerceTx(async (tx) => {
      const nowIso = new Date(nowFn()).toISOString();
      if (uid) {
        const loaded = await loadUserLedgerAndRecordsInTx(tx, uid, nowIso);
        await evaluateExpiredPlacementsInTx(tx, loaded.placements);
      } else if (tx.listCollection) {
        const allPlacements = await tx.listCollection<PublishingPlacementRecordV2>(
          COMMERCE_V2_COLLECTIONS.publishingPlacements,
          250
        );
        await evaluateExpiredPlacementsInTx(tx, allPlacements);
      }
    });
  }

  async function bindStripeCustomerInTx(
    tx: DistributedTxContext,
    params: {
      uid: string;
      stripeCustomerId: string;
      email: string | null;
      livemode: boolean;
      portalConfigurationId?: string | null;
      nowIso: string;
    }
  ): Promise<CustomerBillingProfile> {
    const existing = await tx.get<CustomerBillingProfile>(
      COMMERCE_V2_COLLECTIONS.customerBillingProfiles,
      params.uid
    );
    const profile: CustomerBillingProfile = {
      uid: params.uid,
      email: params.email || existing?.email || null,
      stripeCustomerId: params.stripeCustomerId,
      livemode: params.livemode,
      portalConfigurationId:
        params.portalConfigurationId !== undefined
          ? params.portalConfigurationId
          : existing?.portalConfigurationId || null,
      createdAt: existing?.createdAt || params.nowIso,
      updatedAt: params.nowIso,
    };
    await tx.set(COMMERCE_V2_COLLECTIONS.customerBillingProfiles, params.uid, profile);
    const custIdx: StripeCustomerUidIndex = {
      stripeCustomerId: params.stripeCustomerId,
      uid: params.uid,
      updatedAt: params.nowIso,
    };
    await tx.set(COMMERCE_V2_COLLECTIONS.stripeCustomerIndex, params.stripeCustomerId, custIdx);
    return profile;
  }

  async function findUidByStripeCustomerIdInTx(
    tx: DistributedTxContext,
    stripeCustomerId?: string | null
  ): Promise<string | null> {
    const clean = (stripeCustomerId || '').trim();
    if (!clean) return null;
    const idx = await tx.get<StripeCustomerUidIndex>(
      COMMERCE_V2_COLLECTIONS.stripeCustomerIndex,
      clean
    );
    if (idx?.uid) return idx.uid;
    if (tx.listCollection) {
      const profiles = await tx.listCollection<CustomerBillingProfile>(
        COMMERCE_V2_COLLECTIONS.customerBillingProfiles,
        200
      );
      const matched = profiles.find((p) => p.stripeCustomerId === clean);
      if (matched) return matched.uid;
    }
    return null;
  }

  async function resolveOrCreateStripeCustomer(
    stripeClient: Stripe,
    caller: VerifiedFirebaseCaller,
    livemode: boolean
  ): Promise<CustomerBillingProfile> {
    const existing = await runCommerceTx((tx) =>
      tx.get<CustomerBillingProfile>(COMMERCE_V2_COLLECTIONS.customerBillingProfiles, caller.uid)
    );
    if (existing && existing.stripeCustomerId && existing.livemode === livemode) {
      return existing;
    }

    const createdCustomer = await stripeClient.customers.create({
      email: caller.email || undefined,
      metadata: {
        firebaseUid: caller.uid,
        platform: 'mimi.you',
      },
    });

    const nowIso = new Date(nowFn()).toISOString();
    return runCommerceTx((tx) =>
      bindStripeCustomerInTx(tx, {
        uid: caller.uid,
        stripeCustomerId: createdCustomer.id,
        email: caller.email || null,
        livemode,
        portalConfigurationId: env.STRIPE_PORTAL_CONFIGURATION_ID?.trim() || null,
        nowIso,
      })
    );
  }

  async function createAuthenticatedCheckoutSession(params: {
    authorizationHeader?: string | null;
    body: Record<string, unknown>;
    requestOriginHeader?: string | null;
    requestHostHeader?: string | null;
    requestProtocol?: string | null;
  }): Promise<{
    url: string | null;
    sessionId: string;
    offerId: CommercialOfferId;
    mode: 'subscription' | 'payment';
    configured: true;
  }> {
    const caller = await authenticateCaller(params.authorizationHeader);

    if (
      typeof params.body.userId === 'string' &&
      params.body.userId.trim() !== '' &&
      params.body.userId.trim() !== caller.uid
    ) {
      throw new CommerceHttpError(
        403,
        'USER_ID_SPOOF_REJECTED',
        'Supplied userId does not match authenticated Firebase caller UID.'
      );
    }

    const offer = resolveCatalogOffer({
      offerId: params.body.offerId,
      planId: params.body.planId,
      billingInterval: params.body.billingInterval,
    });
    if (!offer) {
      throw new CommerceHttpError(
        400,
        'INVALID_COMMERCIAL_OFFER',
        'Requested patronage or placement offer is not in the approved Mimi.you catalog.'
      );
    }

    const trustedOrigin = resolveTrustedCommerceOrigin({
      env,
      requestOriginHeader: params.requestOriginHeader,
      requestHostHeader: params.requestHostHeader,
      requestProtocol: params.requestProtocol,
    });

    const stripeClient = getStripeClient();
    const mode = getStripeMode();
    if (!stripeClient || mode === 'unconfigured') {
      logEvent({
        level: 'warn',
        action: 'checkout_unavailable_unconfigured',
        offerId: offer.offerId,
      });
      throw new CommerceHttpError(
        503,
        'STRIPE_NOT_CONFIGURED',
        'Online checkout is currently offline in this environment. Your local Studio and Atelier archives remain fully available.'
      );
    }

    const publishableMismatch = detectStripePublishableKeyModeMismatch(mode, env);
    if (publishableMismatch.mismatch) {
      logEvent({
        level: 'warn',
        action: 'checkout_unavailable_publishable_key_mismatch',
        offerId: offer.offerId,
        mode,
        publishableKeyMode: publishableMismatch.publishableKeyMode,
      });
      throw new CommerceHttpError(
        503,
        'STRIPE_PUBLISHABLE_KEY_MISMATCH',
        'Online checkout is temporarily paused while Stripe live credentials finish syncing.'
      );
    }

    if (
      mode === 'live' &&
      !isWebhookSigningSecretConfigured(resolveConfiguredStripeWebhookSecret(env, mode))
    ) {
      logEvent({
        level: 'warn',
        action: 'checkout_unavailable_live_webhook_secret_missing',
        offerId: offer.offerId,
      });
      throw new CommerceHttpError(
        503,
        'STRIPE_WEBHOOK_NOT_CONFIGURED',
        'Live checkout is awaiting webhook verification setup before accepting real payments.'
      );
    }

    await refreshStripeLookupKeysIfNeeded(stripeClient);
    const mappingEval = evaluateCatalogPriceMappings(
      mode,
      env,
      dynamicPriceLookupCache,
      dynamicProductPriceCache
    );
    const offerMapping = mappingEval.mappings.find((m) => m.offerId === offer.offerId);
    const configuredPriceId = offerMapping?.configuredPriceId || null;
    const allowDevInlinePrices =
      mode === 'test' && String(env.STRIPE_ALLOW_DEV_INLINE_PRICES || '').toLowerCase() === 'true';

    if (!configuredPriceId && !allowDevInlinePrices) {
      const expectedEnvVar = mode === 'live' ? offer.livePriceEnvVar : offer.testPriceEnvVar;
      logEvent({
        level: 'warn',
        action: 'checkout_unavailable_missing_price_mapping',
        offerId: offer.offerId,
        expectedEnvVar,
        mode,
      });
      throw new CommerceHttpError(
        503,
        'STRIPE_PRICE_MAPPING_MISSING',
        `${offer.name} is not yet open for online checkout. Please try again shortly.`
      );
    }

    const livemode = mode === 'live';
    const customerProfile = await resolveOrCreateStripeCustomer(stripeClient, caller, livemode);

    const targetZineId =
      typeof params.body.targetZineId === 'string' && VALID_ID_REGEX.test(params.body.targetZineId.trim())
        ? params.body.targetZineId.trim()
        : '';
    const targetZineTitle =
      typeof params.body.targetZineTitle === 'string'
        ? params.body.targetZineTitle.trim().slice(0, 160)
        : '';
    const mimiKeyPrefix =
      typeof params.body.mimiKeyPrefix === 'string'
        ? params.body.mimiKeyPrefix.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24)
        : '';

    const sharedMetadata: Record<string, string> = {
      uid: caller.uid,
      userId: caller.uid,
      offerId: offer.offerId,
      planGroupId: offer.planGroupId,
      policyVersion: FEATURE_POLICY_VERSION,
      ...(offer.stripeProductId ? { stripeProductId: offer.stripeProductId } : {}),
      ...(targetZineId ? { targetZineId } : {}),
      ...(targetZineTitle ? { targetZineTitle } : {}),
      ...(mimiKeyPrefix ? { mimiKeyPrefix } : {}),
    };

    const lineItem: Stripe.Checkout.SessionCreateParams.LineItem = configuredPriceId
      ? {
          price: configuredPriceId,
          quantity: 1,
        }
      : {
          price_data: {
            currency: offer.currency,
            product_data: {
              name: `Mimi.you — ${offer.name}`,
              description: offer.editorialPitch,
            },
            unit_amount: offer.amountCents,
            ...(offer.mode === 'subscription' && offer.billingInterval
              ? { recurring: { interval: offer.billingInterval } }
              : {}),
          },
          quantity: 1,
        };

    const sessionParams: Stripe.Checkout.SessionCreateParams = {
      mode: offer.mode,
      customer: customerProfile.stripeCustomerId,
      client_reference_id: caller.uid,
      line_items: [lineItem],
      success_url: `${trustedOrigin}/?stripe_success=true&offer=${offer.offerId}&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${trustedOrigin}/?stripe_cancel=true&offer=${offer.offerId}`,
      metadata: sharedMetadata,
      ...(offer.mode === 'subscription'
        ? {
            subscription_data: {
              metadata: sharedMetadata,
            },
          }
        : {
            payment_intent_data: {
              metadata: sharedMetadata,
            },
          }),
    };

    const session = await stripeClient.checkout.sessions.create(sessionParams);

    logEvent({
      level: 'info',
      action: 'checkout_session_created',
      sessionId: session.id,
      offerId: offer.offerId,
      mode: offer.mode,
      livemode: Boolean(session.livemode),
      priceSource: configuredPriceId ? offerMapping?.source : 'dev_inline_test',
    });

    return {
      url: session.url,
      sessionId: session.id,
      offerId: offer.offerId,
      mode: offer.mode,
      configured: true,
    };
  }

  /**
   * Creates an authenticated one-time Stripe Checkout session for a non-expiring
   * Studio Credit Top-Up Pack. Uses optional Price ID env overrides when provided,
   * otherwise falls back directly to inline Stripe `price_data` so no manual Stripe
   * Dashboard product setup is required.
   */
  async function createAuthenticatedCreditPackCheckoutSession(params: {
    authorizationHeader?: string | null;
    body: Record<string, unknown>;
    requestOriginHeader?: string | null;
    requestHostHeader?: string | null;
    requestProtocol?: string | null;
  }): Promise<{
    url: string | null;
    sessionId: string;
    packId: CreditPackId;
    credits: number;
    mode: 'payment';
    configured: true;
  }> {
    const caller = await authenticateCaller(params.authorizationHeader);

    if (
      typeof params.body.userId === 'string' &&
      params.body.userId.trim() !== '' &&
      params.body.userId.trim() !== caller.uid
    ) {
      throw new CommerceHttpError(
        403,
        'USER_ID_SPOOF_REJECTED',
        'Supplied userId does not match authenticated Firebase caller UID.'
      );
    }

    const pack = resolveCreditPack(params.body.packId);
    if (!pack) {
      throw new CommerceHttpError(
        400,
        'INVALID_CREDIT_PACK',
        'Requested Studio Credit pack is not in the approved Mimi.you catalog.'
      );
    }

    const trustedOrigin = resolveTrustedCommerceOrigin({
      env,
      requestOriginHeader: params.requestOriginHeader,
      requestHostHeader: params.requestHostHeader,
      requestProtocol: params.requestProtocol,
    });

    const stripeClient = getStripeClient();
    const mode = getStripeMode();
    if (!stripeClient || mode === 'unconfigured') {
      throw new CommerceHttpError(
        503,
        'STRIPE_NOT_CONFIGURED',
        'Online checkout is currently offline in this environment. Your local Studio and Atelier archives remain fully available.'
      );
    }

    const publishableMismatch = detectStripePublishableKeyModeMismatch(mode, env);
    if (publishableMismatch.mismatch) {
      throw new CommerceHttpError(
        503,
        'STRIPE_PUBLISHABLE_KEY_MISMATCH',
        'Online checkout is temporarily paused while Stripe live credentials finish syncing.'
      );
    }

    if (
      mode === 'live' &&
      !isWebhookSigningSecretConfigured(resolveConfiguredStripeWebhookSecret(env, mode))
    ) {
      throw new CommerceHttpError(
        503,
        'STRIPE_WEBHOOK_NOT_CONFIGURED',
        'Live checkout is awaiting webhook verification setup before accepting real payments.'
      );
    }

    const envPriceOverride =
      mode === 'live'
        ? env[pack.livePriceEnvVar]?.trim()
        : env[pack.testPriceEnvVar]?.trim();
    const configuredPriceId =
      envPriceOverride && isValidStripePriceId(envPriceOverride) ? envPriceOverride : null;

    const livemode = mode === 'live';
    const customerProfile = await resolveOrCreateStripeCustomer(stripeClient, caller, livemode);

    const sharedMetadata: Record<string, string> = {
      kind: 'credit_pack',
      uid: caller.uid,
      userId: caller.uid,
      packId: pack.packId,
      offerId: pack.packId,
      creditMicros: String(pack.creditMicros),
      credits: String(pack.credits),
      policyVersion: FEATURE_POLICY_VERSION,
    };

    const lineItem: Stripe.Checkout.SessionCreateParams.LineItem = configuredPriceId
      ? { price: configuredPriceId, quantity: 1 }
      : {
          price_data: {
            currency: pack.currency,
            product_data: {
              name: `Mimi.you — ${pack.name} (${pack.credits.toLocaleString()} Studio Credits)`,
              description: `${pack.tagline} Non-expiring balance spent only after your monthly allowance is used.`,
            },
            unit_amount: pack.priceCents,
          },
          quantity: 1,
        };

    const session = await stripeClient.checkout.sessions.create({
      mode: 'payment',
      customer: customerProfile.stripeCustomerId,
      client_reference_id: caller.uid,
      line_items: [lineItem],
      success_url: `${trustedOrigin}/?stripe_success=true&credit_pack=${pack.packId}&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${trustedOrigin}/?stripe_cancel=true&credit_pack=${pack.packId}`,
      metadata: sharedMetadata,
      payment_intent_data: {
        metadata: sharedMetadata,
      },
    });

    logEvent({
      level: 'info',
      action: 'credit_pack_checkout_created',
      sessionId: session.id,
      packId: pack.packId,
      credits: pack.credits,
      livemode: Boolean(session.livemode),
      priceSource: configuredPriceId ? 'env_override' : 'inline_price_data',
    });

    return {
      url: session.url,
      sessionId: session.id,
      packId: pack.packId,
      credits: pack.credits,
      mode: 'payment',
      configured: true,
    };
  }

  async function createAuthenticatedBillingPortalSession(params: {
    authorizationHeader?: string | null;
    body?: Record<string, unknown>;
    requestOriginHeader?: string | null;
    requestHostHeader?: string | null;
    requestProtocol?: string | null;
  }): Promise<{ url: string }> {
    const caller = await authenticateCaller(params.authorizationHeader);

    const profile = await runCommerceTx((tx) =>
      tx.get<CustomerBillingProfile>(COMMERCE_V2_COLLECTIONS.customerBillingProfiles, caller.uid)
    );

    if (
      params.body &&
      typeof params.body.stripeCustomerId === 'string' &&
      params.body.stripeCustomerId.trim() !== '' &&
      (!profile || params.body.stripeCustomerId.trim() !== profile.stripeCustomerId)
    ) {
      throw new CommerceHttpError(
        403,
        'CUSTOMER_OWNERSHIP_MISMATCH',
        'Requested Stripe customer does not belong to the authenticated user.'
      );
    }

    if (!profile || !profile.stripeCustomerId) {
      throw new CommerceHttpError(
        404,
        'BILLING_PROFILE_NOT_FOUND',
        'No Stripe billing profile is registered for this account yet. Complete a Corps, Atelier, Patron, or Spotlight checkout first.'
      );
    }

    const stripeClient = getStripeClient();
    const activeMode = getStripeMode();
    if (!stripeClient || activeMode === 'unconfigured') {
      throw new CommerceHttpError(
        503,
        'STRIPE_NOT_CONFIGURED',
        'Customer billing management is currently offline in this environment.'
      );
    }

    if (Boolean(profile.livemode) !== (activeMode === 'live')) {
      throw new CommerceHttpError(
        404,
        'BILLING_PROFILE_MODE_MISMATCH',
        'No Stripe billing profile is registered for this account in the current billing environment yet. Complete a live checkout first.'
      );
    }

    const trustedOrigin = resolveTrustedCommerceOrigin({
      env,
      requestOriginHeader: params.requestOriginHeader,
      requestHostHeader: params.requestHostHeader,
      requestProtocol: params.requestProtocol,
    });

    const portalConfigId =
      env.STRIPE_PORTAL_CONFIGURATION_ID?.trim() || profile.portalConfigurationId || undefined;

    const portalSession = await stripeClient.billingPortal.sessions.create({
      customer: profile.stripeCustomerId,
      return_url: `${trustedOrigin}/?chamber=profile&billing_portal_return=1`,
      ...(portalConfigId ? { configuration: portalConfigId } : {}),
    });

    logEvent({
      level: 'info',
      action: 'billing_portal_session_created',
      livemode: profile.livemode,
      hasCustomPortalConfig: Boolean(portalConfigId),
    });

    return { url: portalSession.url };
  }

  function inferOfferFromSubscriptionObject(sub: Stripe.Subscription): CatalogOfferDefinition | null {
    // Always prioritize the authoritative live subscription line item (price ID, lookup key,
    // product ID, and recurring interval) over stale `sub.metadata.offerId` so Billing Portal
    // upgrades, downgrades, and monthly <-> annual switches update entitlements accurately.
    const firstItem = sub.items?.data?.[0];
    const priceId = firstItem?.price?.id;
    const interval = firstItem?.price?.recurring?.interval;
    const billingInterval: 'month' | 'year' | null =
      interval === 'month' ? 'month' : interval === 'year' ? 'year' : null;
    const subMode: StripeEnvironmentMode =
      typeof sub.livemode === 'boolean' ? (sub.livemode ? 'live' : 'test') : getStripeMode();

    const byPrice = findOfferByStripePriceId(
      priceId,
      env,
      dynamicPriceLookupCache,
      dynamicProductPriceCache,
      { mode: subMode, interval: billingInterval }
    );
    if (byPrice) return byPrice;

    const lookupKey = firstItem?.price?.lookup_key;
    if (lookupKey) {
      const byLookup = ORDERED_COMMERCIAL_OFFERS.find((o) => o.stripeLookupKey === lookupKey);
      if (byLookup) return byLookup;
    }

    const rawProduct = firstItem?.price?.product;
    const productId = typeof rawProduct === 'string' ? rawProduct : rawProduct?.id;
    const byProduct = findOfferByStripeProductAndInterval(productId, billingInterval);
    if (byProduct) return byProduct;

    const productTierMeta =
      rawProduct && typeof rawProduct === 'object' && 'metadata' in rawProduct
        ? String((rawProduct as Stripe.Product).metadata?.Tier || (rawProduct as Stripe.Product).metadata?.tier || '')
            .trim()
            .toLowerCase()
        : '';
    if (productTierMeta === 'corps') {
      return interval === 'year' ? COMMERCIAL_CATALOG.corps_annual : COMMERCIAL_CATALOG.corps_monthly;
    }
    if (productTierMeta === 'atelier') {
      return interval === 'year' ? COMMERCIAL_CATALOG.atelier_annual : COMMERCIAL_CATALOG.atelier_monthly;
    }
    if (productTierMeta === 'patron') {
      return interval === 'year' ? COMMERCIAL_CATALOG.patron_annual : COMMERCIAL_CATALOG.patron_monthly;
    }

    const unitAmount = firstItem?.price?.unit_amount;
    if (unitAmount === 3800 && interval === 'month') return COMMERCIAL_CATALOG.patron_monthly;
    if (unitAmount === 36000 && interval === 'year') return COMMERCIAL_CATALOG.patron_annual;
    if (unitAmount === 1400 && interval === 'month') return COMMERCIAL_CATALOG.atelier_monthly;
    if ((unitAmount === 13300 || unitAmount === 13200) && interval === 'year') {
      return COMMERCIAL_CATALOG.atelier_annual;
    }
    if (unitAmount === 500 && interval === 'month') return COMMERCIAL_CATALOG.corps_monthly;
    if (unitAmount === 4700 && interval === 'year') return COMMERCIAL_CATALOG.corps_annual;

    const metaOfferId = sub.metadata?.offerId;
    if (isValidCommercialOfferId(metaOfferId)) {
      return COMMERCIAL_CATALOG[metaOfferId];
    }

    return null;
  }

  function inferLegacyPreservedMapping(sub: Stripe.Subscription): {
    planId: 'initiation' | 'optioning' | 'atelier' | 'lab' | 'sovereign';
    tier: EntitlementTierId;
    equivalentOfferId: CommercialOfferId;
  } | null {
    const firstItem = sub.items?.data?.[0];
    const priceId = firstItem?.price?.id?.trim() || '';
    const unitAmount = firstItem?.price?.unit_amount;
    const interval = firstItem?.price?.recurring?.interval;
    const metaPlanId = String(sub.metadata?.planId || '').trim().toLowerCase();

    const tierForLegacyPlan: Record<
      'initiation' | 'optioning' | 'atelier' | 'lab' | 'sovereign',
      EntitlementTierId
    > = {
      initiation: 'atelier',
      optioning: 'atelier',
      atelier: 'patron',
      lab: 'patron',
      sovereign: 'patron',
    };

    for (const plan of Object.values(PLANS_CATALOG)) {
      const matchesPrice =
        Boolean(priceId) && (priceId === plan.monthlyPriceId || priceId === plan.annualPriceId);
      const matchesAmount =
        (interval === 'month' && unitAmount === plan.monthlyAmountCents) ||
        (interval === 'year' && plan.annualAmountCents !== null && unitAmount === plan.annualAmountCents);
      const matchesMeta = metaPlanId === plan.planId;

      if (matchesPrice || matchesAmount || matchesMeta) {
        const tier = tierForLegacyPlan[plan.planId];
        const equivalentOfferId: CommercialOfferId =
          tier === 'patron'
            ? interval === 'year'
              ? 'patron_annual'
              : 'patron_monthly'
            : interval === 'year'
            ? 'atelier_annual'
            : 'atelier_monthly';
        return {
          planId: plan.planId,
          tier,
          equivalentOfferId,
        };
      }
    }
    return null;
  }

  async function fetchLiveOrFallbackSubscription(
    stripeClient: Stripe,
    subscriptionId: string,
    fallbackSubscription?: Stripe.Subscription | null
  ): Promise<Stripe.Subscription | null> {
    try {
      const retrieved = await stripeClient.subscriptions.retrieve(subscriptionId);
      if (retrieved) return retrieved;
    } catch {
      // Fallback to signed webhook event subscription object when Stripe retrieve fails or is omitted in fixture
    }
    return fallbackSubscription || null;
  }

  async function applySubscriptionReconciliationInTx(
    tx: DistributedTxContext,
    params: {
      liveSub: Stripe.Subscription;
      uidHint?: string | null;
      latestInvoiceStatusOverride?: SubscriptionRecordV2['latestInvoiceStatus'];
      eventMeta?: StripeEventOrderingMeta;
    }
  ): Promise<{ record: SubscriptionRecordV2 | null; staleIgnored: boolean }> {
    const { liveSub, uidHint, latestInvoiceStatusOverride, eventMeta } = params;
    const customerId =
      typeof liveSub.customer === 'string' ? liveSub.customer : liveSub.customer?.id || '';

    const uid =
      liveSub.metadata?.uid ||
      liveSub.metadata?.userId ||
      uidHint ||
      (await findUidByStripeCustomerIdInTx(tx, customerId));

    if (!uid || !VALID_ID_REGEX.test(uid)) {
      logEvent({
        level: 'warn',
        action: 'subscription_reconcile_missing_uid',
        subscriptionId: liveSub.id,
      });
      return { record: null, staleIgnored: false };
    }

    const nowIso = new Date(nowFn()).toISOString();
    const existing = await tx.get<SubscriptionRecordV2>(
      COMMERCE_V2_COLLECTIONS.subscriptions,
      liveSub.id
    );

    // Out-of-order Stripe webhook protection: never regress subscription state or invoice flags
    // when an older delayed webhook arrives after a newer webhook for the same subscription.
    if (
      existing &&
      eventMeta &&
      typeof existing.lastProcessedStripeEventUnix === 'number' &&
      eventMeta.stripeCreatedUnix < existing.lastProcessedStripeEventUnix
    ) {
      logEvent({
        level: 'info',
        action: 'webhook_out_of_order_subscription_suppressed',
        subscriptionId: liveSub.id,
        incomingEventId: eventMeta.eventId,
        incomingCreatedUnix: eventMeta.stripeCreatedUnix,
        authoritativeCreatedUnix: existing.lastProcessedStripeEventUnix,
      });
      await recomputeUserEntitlementInTx(tx, uid);
      return { record: existing, staleIgnored: true };
    }

    // Monotonic terminal cancellation guard: a deleted subscription cannot be resurrected by an
    // equal-timestamp non-deleted event for the exact same subscription ID.
    if (
      existing &&
      existing.status === 'canceled' &&
      eventMeta &&
      eventMeta.eventType !== 'customer.subscription.created' &&
      typeof existing.lastProcessedStripeEventUnix === 'number' &&
      eventMeta.stripeCreatedUnix <= existing.lastProcessedStripeEventUnix &&
      normalizeSubscriptionStatus(liveSub.status) !== 'canceled'
    ) {
      await recomputeUserEntitlementInTx(tx, uid);
      return { record: existing, staleIgnored: true };
    }

    const matchedOffer = inferOfferFromSubscriptionObject(liveSub);
    const legacyPreserved = matchedOffer ? null : inferLegacyPreservedMapping(liveSub);
    const offer =
      matchedOffer ||
      (legacyPreserved
        ? COMMERCIAL_CATALOG[legacyPreserved.equivalentOfferId]
        : COMMERCIAL_CATALOG.atelier_monthly);
    const tier: EntitlementTierId =
      legacyPreserved?.tier || offer.grantsRecurringTier || 'atelier';
    const firstItem = liveSub.items?.data?.[0];
    const stripePriceId = firstItem?.price?.id || 'unmapped_price';
    const rawPeriodStart =
      (liveSub as any).current_period_start ?? firstItem?.current_period_start ?? liveSub.created;
    const rawPeriodEnd =
      (liveSub as any).current_period_end ??
      firstItem?.current_period_end ??
      liveSub.created + 30 * 24 * 3600;

    const normalizedStatus = normalizeSubscriptionStatus(liveSub.status);
    let invoiceStatus: SubscriptionRecordV2['latestInvoiceStatus'] =
      latestInvoiceStatusOverride ?? existing?.latestInvoiceStatus ?? null;
    if (!latestInvoiceStatusOverride && typeof liveSub.latest_invoice === 'object' && liveSub.latest_invoice) {
      invoiceStatus = (liveSub.latest_invoice.status as any) || invoiceStatus;
    }

    const nextLastEventUnix = eventMeta
      ? Math.max(existing?.lastProcessedStripeEventUnix || 0, eventMeta.stripeCreatedUnix)
      : existing?.lastProcessedStripeEventUnix;

    const record: SubscriptionRecordV2 = {
      subscriptionId: liveSub.id,
      uid,
      stripeCustomerId: customerId,
      offerId: offer.offerId,
      stripePriceId,
      status: normalizedStatus,
      tier,
      policyVersion: FEATURE_POLICY_VERSION,
      currentPeriodStart: new Date(rawPeriodStart * 1000).toISOString(),
      currentPeriodEnd: new Date(rawPeriodEnd * 1000).toISOString(),
      cancelAtPeriodEnd: Boolean(liveSub.cancel_at_period_end),
      canceledAt: liveSub.canceled_at ? new Date(liveSub.canceled_at * 1000).toISOString() : null,
      trialEndsAt: liveSub.trial_end ? new Date(liveSub.trial_end * 1000).toISOString() : null,
      latestInvoiceId:
        typeof liveSub.latest_invoice === 'string'
          ? liveSub.latest_invoice
          : liveSub.latest_invoice?.id || existing?.latestInvoiceId || null,
      latestInvoiceStatus: invoiceStatus,
      stripeCreatedUnix: liveSub.created || Math.floor(nowFn() / 1000),
      livemode: Boolean(liveSub.livemode),
      ...(legacyPreserved
        ? {
            legacyPreservedPlanId: legacyPreserved.planId,
            legacyPreservedTier: legacyPreserved.tier,
          }
        : {}),
      ...(nextLastEventUnix !== undefined
        ? {
            lastProcessedStripeEventUnix: nextLastEventUnix,
            lastProcessedEventId: eventMeta?.eventId || existing?.lastProcessedEventId || null,
          }
        : {}),
      updatedAt: nowIso,
    };

    if (customerId) {
      await bindStripeCustomerInTx(tx, {
        uid,
        stripeCustomerId: customerId,
        email: null,
        livemode: Boolean(liveSub.livemode),
        nowIso,
      });
    }

    const rawUserIdx = await tx.get<UserCommerceLedgerIndex>(COMMERCE_V2_COLLECTIONS.userLedgers, uid);
    const userIdx = normalizeUserLedgerIndex(rawUserIdx, uid, nowIso);
    userIdx.subscriptionIds = appendUniqueId(userIdx.subscriptionIds, record.subscriptionId);
    userIdx.updatedAt = nowIso;

    await tx.set(COMMERCE_V2_COLLECTIONS.userLedgers, uid, userIdx);
    await tx.set(COMMERCE_V2_COLLECTIONS.subscriptions, record.subscriptionId, record);

    const loaded = await loadUserLedgerAndRecordsInTx(tx, uid, nowIso);
    const updatedSubs = loaded.subscriptions.some((s) => s.subscriptionId === record.subscriptionId)
      ? loaded.subscriptions.map((s) => (s.subscriptionId === record.subscriptionId ? record : s))
      : [...loaded.subscriptions, record];

    await recomputeUserEntitlementInTx(tx, uid, {
      subscriptions: updatedSubs,
      mimiKeys: loaded.mimiKeys,
    });

    return { record, staleIgnored: false };
  }

  async function fulfillOneTimePurchaseAndPlacementInTx(
    tx: DistributedTxContext,
    params: {
      session: Stripe.Checkout.Session;
      paymentSucceeded: boolean;
      eventMeta?: StripeEventOrderingMeta;
    }
  ): Promise<{ purchase: PurchaseRecordV2 | null; placement: PublishingPlacementRecordV2 | null }> {
    const { session, paymentSucceeded, eventMeta } = params;
    const customerId =
      typeof session.customer === 'string' ? session.customer : session.customer?.id || null;

    const uid =
      session.metadata?.uid ||
      session.metadata?.userId ||
      session.client_reference_id ||
      (await findUidByStripeCustomerIdInTx(tx, customerId));

    if (!uid || !VALID_ID_REGEX.test(uid)) {
      logEvent({
        level: 'warn',
        action: 'one_time_checkout_missing_uid',
        sessionId: session.id,
      });
      return { purchase: null, placement: null };
    }

    const offer =
      resolveCatalogOffer({
        offerId: session.metadata?.offerId,
        planId: session.metadata?.planGroupId || session.metadata?.planId,
      }) || COMMERCIAL_CATALOG.spotlight_single_issue;

    const nowIso = new Date(nowFn()).toISOString();

    if (customerId) {
      await bindStripeCustomerInTx(tx, {
        uid,
        stripeCustomerId: customerId,
        email: session.customer_details?.email || null,
        livemode: Boolean(session.livemode),
        nowIso,
      });
    }

    const purchaseId = `pur_${session.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
    const placementId = `plc_${session.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
    const existingPurchase = await tx.get<PurchaseRecordV2>(
      COMMERCE_V2_COLLECTIONS.purchases,
      purchaseId
    );
    const existingPlacement = await tx.get<PublishingPlacementRecordV2>(
      COMMERCE_V2_COLLECTIONS.publishingPlacements,
      placementId
    );

    // Out-of-order / terminal refund-dispute guard: never resurrect a refunded or disputed purchase
    if (
      existingPurchase &&
      (existingPurchase.status === 'refunded' ||
        existingPurchase.status === 'disputed' ||
        (eventMeta &&
          typeof existingPurchase.lastProcessedStripeEventUnix === 'number' &&
          eventMeta.stripeCreatedUnix < existingPurchase.lastProcessedStripeEventUnix))
    ) {
      await ensureEntitlementInTx(tx, uid, nowIso);
      return { purchase: existingPurchase, placement: existingPlacement };
    }

    const paymentIntentId =
      typeof session.payment_intent === 'string'
        ? session.payment_intent
        : session.payment_intent?.id || existingPurchase?.paymentIntentId || null;

    const targetZineId = session.metadata?.targetZineId?.trim() || existingPurchase?.targetZineId || null;
    const targetZineTitle =
      session.metadata?.targetZineTitle?.trim() || existingPurchase?.targetZineTitle || null;
    const mimiKeyPrefix =
      session.metadata?.mimiKeyPrefix?.trim() || existingPurchase?.mimiKeyPrefix || null;

    const nextEventUnix = eventMeta
      ? Math.max(existingPurchase?.lastProcessedStripeEventUnix || 0, eventMeta.stripeCreatedUnix)
      : existingPurchase?.lastProcessedStripeEventUnix;

    const resolvedPurchaseStatus =
      paymentSucceeded || existingPurchase?.status === 'succeeded'
        ? 'succeeded'
        : 'pending_async_payment';

    const purchase: PurchaseRecordV2 = {
      purchaseId,
      uid,
      stripeCustomerId: customerId,
      checkoutSessionId: session.id,
      paymentIntentId,
      chargeId: existingPurchase?.chargeId || null,
      offerId: offer.offerId,
      stripePriceId: existingPurchase?.stripePriceId || null,
      amountTotalCents: session.amount_total ?? offer.amountCents,
      currency: session.currency || offer.currency,
      status: resolvedPurchaseStatus,
      targetZineId,
      targetZineTitle,
      mimiKeyPrefix,
      livemode: Boolean(session.livemode),
      ...(nextEventUnix !== undefined
        ? {
            lastProcessedStripeEventUnix: nextEventUnix,
            lastProcessedEventId: eventMeta?.eventId || existingPurchase?.lastProcessedEventId || null,
          }
        : {}),
      createdAt: existingPurchase?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    const rawUserIdx = await tx.get<UserCommerceLedgerIndex>(COMMERCE_V2_COLLECTIONS.userLedgers, uid);
    const userIdx = normalizeUserLedgerIndex(rawUserIdx, uid, nowIso);
    userIdx.purchaseIds = appendUniqueId(userIdx.purchaseIds, purchaseId);

    await tx.set(COMMERCE_V2_COLLECTIONS.purchases, purchaseId, purchase);

    if (paymentIntentId) {
      const piIdx: PaymentReferenceIndex = {
        refId: paymentIntentId,
        purchaseId,
        placementId: offer.createsPublishingPlacement ? placementId : null,
        uid,
        updatedAt: nowIso,
      };
      await tx.set(COMMERCE_V2_COLLECTIONS.paymentIntentIndex, paymentIntentId, piIdx);
    }

    await ensureEntitlementInTx(tx, uid, nowIso);

    if (resolvedPurchaseStatus !== 'succeeded' || !offer.createsPublishingPlacement) {
      userIdx.updatedAt = nowIso;
      await tx.set(COMMERCE_V2_COLLECTIONS.userLedgers, uid, userIdx);
      return { purchase, placement: null };
    }

    userIdx.placementIds = appendUniqueId(userIdx.placementIds, placementId);
    userIdx.updatedAt = nowIso;
    await tx.set(COMMERCE_V2_COLLECTIONS.userLedgers, uid, userIdx);

    if (existingPlacement) {
      return { purchase, placement: existingPlacement };
    }

    const attribution = mimiKeyPrefix
      ? buildMimiAttributionParam(mimiKeyPrefix, uid.slice(0, 16)).refCode
      : null;

    const initialStatus: PublishingPlacementStatus = targetZineId ? 'pending_review' : 'purchased';

    const placement: PublishingPlacementRecordV2 = {
      placementId,
      uid,
      purchaseId,
      offerId: offer.offerId,
      zineId: targetZineId,
      zineTitle: targetZineTitle,
      canonicalSlug: null,
      editEmbedToken: null,
      attributionRef: attribution,
      status: initialStatus,
      durationDays: offer.placementDurationDays || 30,
      submittedAt: targetZineId ? nowIso : null,
      reviewedAt: null,
      reviewerUid: null,
      reviewNote: null,
      scheduledFor: null,
      featuredStartsAt: null,
      featuredExpiresAt: null,
      completedAt: null,
      ...(nextEventUnix !== undefined
        ? {
            lastProcessedStripeEventUnix: nextEventUnix,
            lastProcessedEventId: eventMeta?.eventId || null,
          }
        : {}),
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await tx.set(COMMERCE_V2_COLLECTIONS.publishingPlacements, placementId, placement);
    return { purchase, placement };
  }

  async function fulfillCreditPackPurchaseInTx(
    tx: DistributedTxContext,
    params: {
      session: Stripe.Checkout.Session;
      paymentSucceeded: boolean;
      eventMeta?: StripeEventOrderingMeta;
    }
  ): Promise<{
    purchase: PurchaseRecordV2 | null;
    creditGrant: { uid: string; amountMicros: number; idempotencyKey: string } | null;
  }> {
    const { session, paymentSucceeded, eventMeta } = params;
    const customerId =
      typeof session.customer === 'string' ? session.customer : session.customer?.id || null;

    const uid =
      session.metadata?.uid ||
      session.metadata?.userId ||
      session.client_reference_id ||
      (await findUidByStripeCustomerIdInTx(tx, customerId));

    if (!uid || !VALID_ID_REGEX.test(uid)) {
      logEvent({
        level: 'warn',
        action: 'credit_pack_checkout_missing_uid',
        sessionId: session.id,
      });
      return { purchase: null, creditGrant: null };
    }

    // Always resolve credit amounts from the server-side catalog — never trust raw metadata numbers.
    const pack = resolveCreditPack(session.metadata?.packId || session.metadata?.offerId);
    if (!pack) {
      logEvent({
        level: 'warn',
        action: 'credit_pack_checkout_unknown_pack',
        sessionId: session.id,
        packId: session.metadata?.packId || session.metadata?.offerId || null,
      });
      return { purchase: null, creditGrant: null };
    }

    const nowIso = new Date(nowFn()).toISOString();
    if (customerId) {
      await bindStripeCustomerInTx(tx, {
        uid,
        stripeCustomerId: customerId,
        email: session.customer_details?.email || null,
        livemode: Boolean(session.livemode),
        nowIso,
      });
    }

    const purchaseId = `pur_${session.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
    const existingPurchase = await tx.get<PurchaseRecordV2>(
      COMMERCE_V2_COLLECTIONS.purchases,
      purchaseId
    );

    if (
      existingPurchase &&
      (existingPurchase.status === 'refunded' ||
        existingPurchase.status === 'disputed' ||
        (eventMeta &&
          typeof existingPurchase.lastProcessedStripeEventUnix === 'number' &&
          eventMeta.stripeCreatedUnix < existingPurchase.lastProcessedStripeEventUnix))
    ) {
      return { purchase: existingPurchase, creditGrant: null };
    }

    const paymentIntentId =
      typeof session.payment_intent === 'string'
        ? session.payment_intent
        : session.payment_intent?.id || existingPurchase?.paymentIntentId || null;

    const nextEventUnix = eventMeta
      ? Math.max(existingPurchase?.lastProcessedStripeEventUnix || 0, eventMeta.stripeCreatedUnix)
      : existingPurchase?.lastProcessedStripeEventUnix;

    const resolvedPurchaseStatus =
      paymentSucceeded || existingPurchase?.status === 'succeeded'
        ? 'succeeded'
        : 'pending_async_payment';

    const purchase: PurchaseRecordV2 = {
      purchaseId,
      uid,
      stripeCustomerId: customerId,
      checkoutSessionId: session.id,
      paymentIntentId,
      chargeId: existingPurchase?.chargeId || null,
      offerId: pack.packId,
      stripePriceId: existingPurchase?.stripePriceId || null,
      amountTotalCents: session.amount_total ?? pack.priceCents,
      currency: session.currency || pack.currency,
      status: resolvedPurchaseStatus,
      creditMicros: pack.creditMicros,
      targetZineId: null,
      targetZineTitle: `${pack.name} (${pack.credits.toLocaleString()} Studio Credits)`,
      mimiKeyPrefix: null,
      livemode: Boolean(session.livemode),
      ...(nextEventUnix !== undefined
        ? {
            lastProcessedStripeEventUnix: nextEventUnix,
            lastProcessedEventId: eventMeta?.eventId || existingPurchase?.lastProcessedEventId || null,
          }
        : {}),
      createdAt: existingPurchase?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    const rawUserIdx = await tx.get<UserCommerceLedgerIndex>(COMMERCE_V2_COLLECTIONS.userLedgers, uid);
    const userIdx = normalizeUserLedgerIndex(rawUserIdx, uid, nowIso);
    userIdx.purchaseIds = appendUniqueId(userIdx.purchaseIds, purchaseId);
    userIdx.updatedAt = nowIso;

    await tx.set(COMMERCE_V2_COLLECTIONS.purchases, purchaseId, purchase);
    await tx.set(COMMERCE_V2_COLLECTIONS.userLedgers, uid, userIdx);

    if (paymentIntentId) {
      const piIdx: PaymentReferenceIndex = {
        refId: paymentIntentId,
        purchaseId,
        placementId: null,
        uid,
        updatedAt: nowIso,
      };
      await tx.set(COMMERCE_V2_COLLECTIONS.paymentIntentIndex, paymentIntentId, piIdx);
    }

    await ensureEntitlementInTx(tx, uid, nowIso);

    return {
      purchase,
      creditGrant:
        resolvedPurchaseStatus === 'succeeded'
          ? { uid, amountMicros: pack.creditMicros, idempotencyKey: session.id }
          : null,
    };
  }

  async function applyRefundOrDisputeInTx(
    tx: DistributedTxContext,
    params: {
      paymentIntentId?: string | null;
      chargeId?: string | null;
      nextStatus: 'refunded' | 'disputed';
      reasonNote: string;
      eventMeta?: StripeEventOrderingMeta;
    }
  ): Promise<Array<{ uid: string; amountMicros: number; idempotencyKey: string }>> {
    const nowIso = new Date(nowFn()).toISOString();
    const matchedPurchases = new Map<string, PurchaseRecordV2>();
    const pendingCreditRevocations: Array<{
      uid: string;
      amountMicros: number;
      idempotencyKey: string;
    }> = [];

    if (params.paymentIntentId) {
      const piIdx = await tx.get<PaymentReferenceIndex>(
        COMMERCE_V2_COLLECTIONS.paymentIntentIndex,
        params.paymentIntentId
      );
      if (piIdx?.purchaseId) {
        const pur = await tx.get<PurchaseRecordV2>(
          COMMERCE_V2_COLLECTIONS.purchases,
          piIdx.purchaseId
        );
        if (pur) matchedPurchases.set(pur.purchaseId, pur);
      }
    }

    if (params.chargeId && matchedPurchases.size === 0) {
      const chIdx = await tx.get<PaymentReferenceIndex>(
        COMMERCE_V2_COLLECTIONS.paymentIntentIndex,
        params.chargeId
      );
      if (chIdx?.purchaseId) {
        const pur = await tx.get<PurchaseRecordV2>(
          COMMERCE_V2_COLLECTIONS.purchases,
          chIdx.purchaseId
        );
        if (pur) matchedPurchases.set(pur.purchaseId, pur);
      }
    }

    if (matchedPurchases.size === 0 && tx.listCollection) {
      const allPurchases = await tx.listCollection<PurchaseRecordV2>(
        COMMERCE_V2_COLLECTIONS.purchases,
        250
      );
      for (const pur of allPurchases) {
        const matchesPi = params.paymentIntentId && pur.paymentIntentId === params.paymentIntentId;
        const matchesCh = params.chargeId && pur.chargeId === params.chargeId;
        if (matchesPi || matchesCh) {
          matchedPurchases.set(pur.purchaseId, pur);
        }
      }
    }

    for (const purchase of matchedPurchases.values()) {
      const nextEventUnix = params.eventMeta
        ? Math.max(purchase.lastProcessedStripeEventUnix || 0, params.eventMeta.stripeCreatedUnix)
        : purchase.lastProcessedStripeEventUnix;

      const updatedPurchase: PurchaseRecordV2 = {
        ...purchase,
        status: params.nextStatus,
        chargeId: params.chargeId || purchase.chargeId,
        ...(nextEventUnix !== undefined
          ? {
              lastProcessedStripeEventUnix: nextEventUnix,
              lastProcessedEventId:
                params.eventMeta?.eventId || purchase.lastProcessedEventId || null,
            }
          : {}),
        updatedAt: nowIso,
      };
      await tx.set(COMMERCE_V2_COLLECTIONS.purchases, updatedPurchase.purchaseId, updatedPurchase);

      if (params.chargeId) {
        const chIdx: PaymentReferenceIndex = {
          refId: params.chargeId,
          purchaseId: updatedPurchase.purchaseId,
          placementId: null,
          uid: updatedPurchase.uid,
          updatedAt: nowIso,
        };
        await tx.set(COMMERCE_V2_COLLECTIONS.paymentIntentIndex, params.chargeId, chIdx);
      }

      const loaded = await loadUserLedgerAndRecordsInTx(tx, updatedPurchase.uid, nowIso);
      for (const placement of loaded.placements) {
        if (placement.purchaseId === updatedPurchase.purchaseId) {
          const updatedPlacement: PublishingPlacementRecordV2 = {
            ...placement,
            status: params.nextStatus,
            reviewNote: params.reasonNote,
            ...(nextEventUnix !== undefined
              ? {
                  lastProcessedStripeEventUnix: nextEventUnix,
                  lastProcessedEventId:
                    params.eventMeta?.eventId || placement.lastProcessedEventId || null,
                }
              : {}),
            updatedAt: nowIso,
          };
          await tx.set(
            COMMERCE_V2_COLLECTIONS.publishingPlacements,
            updatedPlacement.placementId,
            updatedPlacement
          );
        }
      }

      const creditPack = resolveCreditPack(updatedPurchase.offerId);
      if (creditPack && updatedPurchase.creditMicros && updatedPurchase.creditMicros > 0) {
        pendingCreditRevocations.push({
          uid: updatedPurchase.uid,
          amountMicros: Math.min(creditPack.creditMicros, updatedPurchase.creditMicros),
          idempotencyKey: updatedPurchase.checkoutSessionId || updatedPurchase.purchaseId,
        });
      }
    }
    return pendingCreditRevocations;
  }

  /**
   * Processes a signed Stripe webhook delivery with raw body signature verification,
   * durable distributed event-ID idempotency, out-of-order monotonic protection, and
   * authoritative Stripe subscription reconciliation across serverless instances.
   */
  async function processSignedStripeWebhook(params: {
    rawBody: Buffer | string | undefined;
    signatureHeader: string | string[] | undefined;
  }): Promise<{
    httpStatus: number;
    body: Record<string, unknown>;
  }> {
    const activeStripeMode = getStripeMode();
    const webhookSecret = resolveConfiguredStripeWebhookSecret(env, activeStripeMode);
    const stripeClient = getStripeClient();

    if (!stripeClient || !isWebhookSigningSecretConfigured(webhookSecret)) {
      return {
        httpStatus: 503,
        body: {
          error:
            'Stripe webhook endpoint is not yet provisioned with STRIPE_WEBHOOK_SECRET or MIMIYOU_STRIPE_WEBHOOK_SECRET.',
          code: 'WEBHOOK_NOT_CONFIGURED',
        },
      };
    }

    const sig = Array.isArray(params.signatureHeader)
      ? params.signatureHeader[0]
      : params.signatureHeader;
    if (
      !sig ||
      (!Buffer.isBuffer(params.rawBody) && typeof params.rawBody !== 'string') ||
      (typeof params.rawBody === 'string' && params.rawBody.length === 0) ||
      (Buffer.isBuffer(params.rawBody) && params.rawBody.length === 0)
    ) {
      return {
        httpStatus: 400,
        body: {
          error: 'Missing raw payload or Stripe-Signature header.',
          code: 'INVALID_WEBHOOK_SIGNATURE',
        },
      };
    }

    let event: Stripe.Event;
    try {
      event = stripeClient.webhooks.constructEvent(params.rawBody, sig, webhookSecret);
    } catch {
      logEvent({
        level: 'warn',
        action: 'webhook_signature_rejected',
        reason: 'signature_verification_failed',
      });
      return {
        httpStatus: 400,
        body: {
          error: 'Stripe webhook signature verification failed.',
          code: 'INVALID_WEBHOOK_SIGNATURE',
        },
      };
    }

    // Strictly isolate live production vs sandbox/test webhook deliveries
    if (activeStripeMode !== 'unconfigured') {
      const expectedLivemode = activeStripeMode === 'live';
      if (Boolean(event.livemode) !== expectedLivemode) {
        logEvent({
          level: 'warn',
          action: 'webhook_livemode_mismatch_rejected',
          eventId: event.id,
          eventType: event.type,
          eventLivemode: Boolean(event.livemode),
          expectedLivemode,
        });
        return {
          httpStatus: 400,
          body: {
            error: 'Stripe webhook livemode does not match this server environment.',
            code: 'LIVEMODE_MISMATCH',
          },
        };
      }
    }

    const nowMs = nowFn();
    const nowIso = new Date(nowMs).toISOString();
    const eventCreatedUnix = event.created || Math.floor(nowMs / 1000);
    const eventMeta: StripeEventOrderingMeta = {
      eventId: event.id,
      stripeCreatedUnix: eventCreatedUnix,
      eventType: event.type,
    };

    // Phase 1: Durable distributed webhook claim & duplicate check
    let claimResult: { duplicate: boolean; attempts: number };
    try {
      claimResult = await runCommerceTx(async (tx) => {
        const existingEvent = await tx.get<DistributedWebhookLedgerRecord>(
          COMMERCE_V2_COLLECTIONS.webhookEvents,
          event.id
        );
        if (existingEvent) {
          if (existingEvent.status === 'processed' || existingEvent.status === 'ignored') {
            const updated: DistributedWebhookLedgerRecord = {
              ...existingEvent,
              deliveryAttempts: existingEvent.deliveryAttempts + 1,
            };
            await tx.set(COMMERCE_V2_COLLECTIONS.webhookEvents, event.id, updated);
            return { duplicate: true, attempts: updated.deliveryAttempts };
          }
          if (
            existingEvent.status === 'processing' &&
            typeof existingEvent.leaseExpiresAtMs === 'number' &&
            existingEvent.leaseExpiresAtMs > nowMs
          ) {
            const updated: DistributedWebhookLedgerRecord = {
              ...existingEvent,
              deliveryAttempts: existingEvent.deliveryAttempts + 1,
            };
            await tx.set(COMMERCE_V2_COLLECTIONS.webhookEvents, event.id, updated);
            return { duplicate: true, attempts: updated.deliveryAttempts };
          }
        }

        const claimed: DistributedWebhookLedgerRecord = {
          eventId: event.id,
          eventType: event.type,
          livemode: Boolean(event.livemode),
          apiVersion: event.api_version || null,
          stripeCreatedUnix: eventCreatedUnix,
          status: 'processing',
          deliveryAttempts: (existingEvent?.deliveryAttempts || 0) + 1,
          resourceId: (event.data?.object as any)?.id || null,
          errorSummary: null,
          firstReceivedAt: existingEvent?.firstReceivedAt || nowIso,
          processedAt: null,
          leaseExpiresAtMs: nowMs + WEBHOOK_PROCESSING_LEASE_MS,
        };
        await tx.set(COMMERCE_V2_COLLECTIONS.webhookEvents, event.id, claimed);
        return { duplicate: false, attempts: claimed.deliveryAttempts };
      });
    } catch (err: any) {
      if (err instanceof CommerceHttpError && err.code === 'COMMERCE_STORE_UNAVAILABLE') {
        return {
          httpStatus: 503,
          body: {
            error: err.message,
            code: 'COMMERCE_STORE_UNAVAILABLE',
          },
        };
      }
      throw err;
    }

    if (claimResult.duplicate) {
      logEvent({
        level: 'info',
        action: 'webhook_duplicate_ignored',
        eventId: event.id,
        eventType: event.type,
        attempts: claimResult.attempts,
      });
      return {
        httpStatus: 200,
        body: {
          received: true,
          duplicate: true,
          eventId: event.id,
        },
      };
    }

    try {
      // Pre-fetch live Stripe subscription outside DB lock when applicable,
      // and idempotently grant settled Studio Credit packs before marking the webhook processed.
      let prefetchedSubscription: Stripe.Subscription | null = null;
      if (
        event.type === 'checkout.session.completed' ||
        event.type === 'checkout.session.async_payment_succeeded' ||
        event.type === 'checkout.session.async_payment_failed'
      ) {
        const session = event.data.object as Stripe.Checkout.Session;
        if (session.mode === 'subscription') {
          const subId =
            typeof session.subscription === 'string'
              ? session.subscription
              : session.subscription?.id;
          if (subId) {
            prefetchedSubscription = await fetchLiveOrFallbackSubscription(stripeClient, subId, null);
          }
        }
      } else if (
        event.type === 'customer.subscription.created' ||
        event.type === 'customer.subscription.updated' ||
        event.type === 'customer.subscription.deleted' ||
        event.type === 'customer.subscription.trial_will_end'
      ) {
        const subObj = event.data.object as Stripe.Subscription;
        prefetchedSubscription = await fetchLiveOrFallbackSubscription(
          stripeClient,
          subObj.id,
          subObj
        );
      } else if (
        event.type === 'invoice.payment_succeeded' ||
        event.type === 'invoice.payment_failed' ||
        event.type === 'invoice.upcoming'
      ) {
        const invoice = event.data.object as Stripe.Invoice;
        const subId = resolveSubscriptionIdFromInvoice(invoice);
        if (subId) {
          prefetchedSubscription = await fetchLiveOrFallbackSubscription(stripeClient, subId, null);
        }
      }

      // Phase 2: Atomic transactional state & webhook ledger commit
      const commitOutcome = await runCommerceTx(async (tx) => {
        const currentWebhook = await tx.get<DistributedWebhookLedgerRecord>(
          COMMERCE_V2_COLLECTIONS.webhookEvents,
          event.id
        );
        if (
          currentWebhook &&
          (currentWebhook.status === 'processed' || currentWebhook.status === 'ignored')
        ) {
          return {
            duplicate: true,
            status: currentWebhook.status,
            outOfOrderIgnored: false,
            pendingCreditGrants: [] as Array<{ uid: string; amountMicros: number; idempotencyKey: string }>,
            pendingCreditRevocations: [] as Array<{ uid: string; amountMicros: number; idempotencyKey: string }>,
          };
        }

        let finalStatus: 'processed' | 'ignored' = 'processed';
        let outOfOrderIgnored = false;
        const pendingCreditGrants: Array<{ uid: string; amountMicros: number; idempotencyKey: string }> = [];
        const pendingCreditRevocations: Array<{ uid: string; amountMicros: number; idempotencyKey: string }> = [];
        const finishIso = new Date(nowFn()).toISOString();

        switch (event.type) {
          case 'checkout.session.completed': {
            const session = event.data.object as Stripe.Checkout.Session;
            const uid =
              session.metadata?.uid || session.metadata?.userId || session.client_reference_id || null;
            const customerId =
              typeof session.customer === 'string' ? session.customer : session.customer?.id || null;

            if (uid && customerId && VALID_ID_REGEX.test(uid)) {
              await bindStripeCustomerInTx(tx, {
                uid,
                stripeCustomerId: customerId,
                email: session.customer_details?.email || null,
                livemode: Boolean(session.livemode),
                nowIso: finishIso,
              });
            }

            const sessionPaymentSettled =
              session.payment_status === 'paid' ||
              session.payment_status === 'no_payment_required';

            if (session.mode === 'subscription' && prefetchedSubscription) {
              // Verify payment status before granting paid subscription access: if an async
              // checkout session is still `unpaid`, clamp status to `incomplete` until settlement.
              const effectiveSub: Stripe.Subscription =
                !sessionPaymentSettled && prefetchedSubscription.status === 'active'
                  ? ({ ...prefetchedSubscription, status: 'incomplete' } as Stripe.Subscription)
                  : prefetchedSubscription;
              const res = await applySubscriptionReconciliationInTx(tx, {
                liveSub: effectiveSub,
                uidHint: uid,
                latestInvoiceStatusOverride: sessionPaymentSettled ? 'paid' : 'open',
                eventMeta,
              });
              outOfOrderIgnored = res.staleIgnored;
            } else if (session.mode === 'payment') {
              if (session.metadata?.kind === 'credit_pack') {
                const res = await fulfillCreditPackPurchaseInTx(tx, {
                  session,
                  paymentSucceeded: sessionPaymentSettled,
                  eventMeta,
                });
                if (res.creditGrant) {
                  pendingCreditGrants.push(res.creditGrant);
                }
              } else {
                await fulfillOneTimePurchaseAndPlacementInTx(tx, {
                  session,
                  paymentSucceeded: sessionPaymentSettled,
                  eventMeta,
                });
              }
            }
            break;
          }

          case 'checkout.session.async_payment_succeeded': {
            const session = event.data.object as Stripe.Checkout.Session;
            const uid =
              session.metadata?.uid || session.metadata?.userId || session.client_reference_id || null;
            const customerId =
              typeof session.customer === 'string' ? session.customer : session.customer?.id || null;

            if (uid && customerId && VALID_ID_REGEX.test(uid)) {
              await bindStripeCustomerInTx(tx, {
                uid,
                stripeCustomerId: customerId,
                email: session.customer_details?.email || null,
                livemode: Boolean(session.livemode),
                nowIso: finishIso,
              });
            }

            if (session.mode === 'payment') {
              if (session.metadata?.kind === 'credit_pack') {
                const res = await fulfillCreditPackPurchaseInTx(tx, {
                  session,
                  paymentSucceeded: true,
                  eventMeta,
                });
                if (res.creditGrant) {
                  pendingCreditGrants.push(res.creditGrant);
                }
              } else {
                await fulfillOneTimePurchaseAndPlacementInTx(tx, {
                  session,
                  paymentSucceeded: true,
                  eventMeta,
                });
              }
            } else if (session.mode === 'subscription' && prefetchedSubscription) {
              const res = await applySubscriptionReconciliationInTx(tx, {
                liveSub: prefetchedSubscription,
                uidHint: uid,
                latestInvoiceStatusOverride: 'paid',
                eventMeta,
              });
              outOfOrderIgnored = res.staleIgnored;
            }
            break;
          }

          case 'checkout.session.async_payment_failed': {
            const session = event.data.object as Stripe.Checkout.Session;
            const uid =
              session.metadata?.uid || session.metadata?.userId || session.client_reference_id || null;
            if (session.mode === 'subscription' && prefetchedSubscription) {
              const failedSub: Stripe.Subscription =
                prefetchedSubscription.status === 'active'
                  ? ({ ...prefetchedSubscription, status: 'incomplete' } as Stripe.Subscription)
                  : prefetchedSubscription;
              const res = await applySubscriptionReconciliationInTx(tx, {
                liveSub: failedSub,
                uidHint: uid,
                latestInvoiceStatusOverride: 'open',
                eventMeta,
              });
              outOfOrderIgnored = res.staleIgnored;
              if (res.record && !res.staleIgnored) {
                const ent = await ensureEntitlementInTx(tx, res.record.uid, finishIso);
                await tx.set(COMMERCE_V2_COLLECTIONS.entitlements, res.record.uid, {
                  ...ent,
                  billingActionRequired: true,
                  billingActionReason:
                    'Asynchronous subscription payment failed to clear. Update your payment method in the Stripe Billing Portal.',
                  updatedAt: finishIso,
                });
              }
              break;
            }

            const purchaseId = `pur_${session.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
            const existingPur = await tx.get<PurchaseRecordV2>(
              COMMERCE_V2_COLLECTIONS.purchases,
              purchaseId
            );
            const isStalePur =
              existingPur &&
              typeof existingPur.lastProcessedStripeEventUnix === 'number' &&
              eventCreatedUnix < existingPur.lastProcessedStripeEventUnix;

            if (existingPur && !isStalePur && existingPur.status !== 'succeeded') {
              await tx.set(COMMERCE_V2_COLLECTIONS.purchases, purchaseId, {
                ...existingPur,
                status: 'failed',
                lastProcessedStripeEventUnix: eventCreatedUnix,
                lastProcessedEventId: event.id,
                updatedAt: finishIso,
              });
            }
            if (uid && VALID_ID_REGEX.test(uid) && !isStalePur) {
              const ent = await ensureEntitlementInTx(tx, uid, finishIso);
              if (ent.activeTier === 'free_reader') {
                await tx.set(COMMERCE_V2_COLLECTIONS.entitlements, uid, {
                  ...ent,
                  billingActionRequired: true,
                  billingActionReason:
                    'Asynchronous payment failed to clear. Please retry checkout or update your payment method.',
                  updatedAt: finishIso,
                });
              }
            }
            outOfOrderIgnored = Boolean(isStalePur);
            break;
          }

          case 'customer.subscription.created':
          case 'customer.subscription.updated':
          case 'customer.subscription.deleted':
          case 'customer.subscription.trial_will_end': {
            if (prefetchedSubscription) {
              const res = await applySubscriptionReconciliationInTx(tx, {
                liveSub: prefetchedSubscription,
                eventMeta,
              });
              outOfOrderIgnored = res.staleIgnored;
              if (event.type === 'customer.subscription.trial_will_end' && res.record && !res.staleIgnored) {
                logEvent({
                  level: 'info',
                  action: 'subscription_trial_will_end',
                  uid: res.record.uid,
                  subscriptionId: res.record.subscriptionId,
                  trialEndsAt: res.record.trialEndsAt,
                });
              }
            }
            break;
          }

          case 'invoice.upcoming': {
            const invoice = event.data.object as Stripe.Invoice;
            const custId =
              typeof invoice.customer === 'string' ? invoice.customer : invoice.customer?.id || null;
            const uid =
              prefetchedSubscription?.metadata?.uid ||
              prefetchedSubscription?.metadata?.userId ||
              (await findUidByStripeCustomerIdInTx(tx, custId));
            logEvent({
              level: 'info',
              action: 'invoice_upcoming_renewal_notice',
              eventId: event.id,
              uid: uid || null,
              subscriptionId: resolveSubscriptionIdFromInvoice(invoice),
              amountDueCents: invoice.amount_due ?? null,
              currency: invoice.currency || 'usd',
              nextPaymentAttemptIso: invoice.next_payment_attempt
                ? new Date(invoice.next_payment_attempt * 1000).toISOString()
                : null,
            });
            break;
          }

          case 'invoice.payment_succeeded': {
            const invoice = event.data.object as Stripe.Invoice;
            const invoicePaidConfirmed =
              invoice.status === 'paid' ||
              (invoice as any).paid === true ||
              (invoice.status !== 'open' &&
                invoice.status !== 'draft' &&
                invoice.status !== 'uncollectible' &&
                invoice.status !== 'void');
            if (prefetchedSubscription && invoicePaidConfirmed) {
              const res = await applySubscriptionReconciliationInTx(tx, {
                liveSub: prefetchedSubscription,
                latestInvoiceStatusOverride: 'paid',
                eventMeta,
              });
              outOfOrderIgnored = res.staleIgnored;
            }
            break;
          }

          case 'invoice.payment_failed': {
            const invoice = event.data.object as Stripe.Invoice;
            if (prefetchedSubscription) {
              const res = await applySubscriptionReconciliationInTx(tx, {
                liveSub: prefetchedSubscription,
                latestInvoiceStatusOverride: 'open',
                eventMeta,
              });
              outOfOrderIgnored = res.staleIgnored;
              if (res.record && !res.staleIgnored) {
                const ent = await ensureEntitlementInTx(tx, res.record.uid, finishIso);
                await tx.set(COMMERCE_V2_COLLECTIONS.entitlements, res.record.uid, {
                  ...ent,
                  billingActionRequired: true,
                  billingActionReason:
                    'Stripe could not collect payment on your latest patronage invoice. Update your payment method in the Stripe Billing Portal.',
                  updatedAt: finishIso,
                });
              }
            } else {
              const custId =
                typeof invoice.customer === 'string' ? invoice.customer : invoice.customer?.id;
              const uid = await findUidByStripeCustomerIdInTx(tx, custId);
              if (uid) {
                const loaded = await loadUserLedgerAndRecordsInTx(tx, uid, finishIso);
                const newerSubExists = loaded.subscriptions.some(
                  (s) =>
                    typeof s.lastProcessedStripeEventUnix === 'number' &&
                    s.lastProcessedStripeEventUnix > eventCreatedUnix
                );
                if (!newerSubExists) {
                  const ent = await ensureEntitlementInTx(tx, uid, finishIso);
                  await tx.set(COMMERCE_V2_COLLECTIONS.entitlements, uid, {
                    ...ent,
                    billingActionRequired: true,
                    billingActionReason:
                      'An invoice payment failed on your account. Open the Stripe Billing Portal to review.',
                    updatedAt: finishIso,
                  });
                } else {
                  outOfOrderIgnored = true;
                }
              }
            }
            break;
          }

          case 'charge.refunded': {
            const charge = event.data.object as Stripe.Charge;
            const paymentIntentId =
              typeof charge.payment_intent === 'string'
                ? charge.payment_intent
                : charge.payment_intent?.id || null;
            const revocations = await applyRefundOrDisputeInTx(tx, {
              paymentIntentId,
              chargeId: charge.id,
              nextStatus: 'refunded',
              reasonNote: 'Order refunded in Stripe; featured Proscenium Stage placement closed.',
              eventMeta,
            });
            pendingCreditRevocations.push(...revocations);
            break;
          }

          case 'charge.dispute.created': {
            const dispute = event.data.object as Stripe.Dispute;
            const paymentIntentId =
              typeof dispute.payment_intent === 'string'
                ? dispute.payment_intent
                : dispute.payment_intent?.id || null;
            const chargeId =
              typeof dispute.charge === 'string' ? dispute.charge : dispute.charge?.id || null;
            const revocations = await applyRefundOrDisputeInTx(tx, {
              paymentIntentId,
              chargeId,
              nextStatus: 'disputed',
              reasonNote:
                'Payment dispute opened in Stripe; public Proscenium placement suspended.',
              eventMeta,
            });
            pendingCreditRevocations.push(...revocations);
            break;
          }

          default: {
            finalStatus = 'ignored';
            break;
          }
        }

        const finalizedWebhook: DistributedWebhookLedgerRecord = {
          eventId: event.id,
          eventType: event.type,
          livemode: Boolean(event.livemode),
          apiVersion: event.api_version || null,
          stripeCreatedUnix: eventCreatedUnix,
          status: finalStatus,
          deliveryAttempts: currentWebhook?.deliveryAttempts || 1,
          resourceId: (event.data?.object as any)?.id || null,
          errorSummary: null,
          firstReceivedAt: currentWebhook?.firstReceivedAt || nowIso,
          processedAt: finishIso,
          leaseExpiresAtMs: null,
        };
        await tx.set(COMMERCE_V2_COLLECTIONS.webhookEvents, event.id, finalizedWebhook);

        return {
          duplicate: false,
          status: finalStatus,
          outOfOrderIgnored,
          pendingCreditGrants,
          pendingCreditRevocations,
        };
      });

      if (commitOutcome.duplicate) {
        return {
          httpStatus: 200,
          body: {
            received: true,
            duplicate: true,
            eventId: event.id,
          },
        };
      }

      // Apply idempotent Studio Credit wallet updates AFTER releasing the commerce transaction lock.
      if (options.creditWalletHooks) {
        for (const grant of commitOutcome.pendingCreditGrants) {
          await options.creditWalletHooks.grantPurchasedCredits(grant);
        }
        for (const rev of commitOutcome.pendingCreditRevocations) {
          await options.creditWalletHooks.revokePurchasedCredits(rev);
        }
      }

      logEvent({
        level: 'info',
        action: 'webhook_processed',
        eventId: event.id,
        eventType: event.type,
        livemode: Boolean(event.livemode),
        outcome: commitOutcome.status,
        outOfOrderIgnored: commitOutcome.outOfOrderIgnored,
      });

      return {
        httpStatus: 200,
        body: {
          received: true,
          eventId: event.id,
          status: commitOutcome.status,
          ...(commitOutcome.outOfOrderIgnored ? { outOfOrderIgnored: true } : {}),
        },
      };
    } catch (err: any) {
      if (err instanceof CommerceHttpError && err.code === 'COMMERCE_STORE_UNAVAILABLE') {
        return {
          httpStatus: 503,
          body: {
            error: err.message,
            code: 'COMMERCE_STORE_UNAVAILABLE',
          },
        };
      }

      const errorSummary = String(err?.message || 'webhook_processing_error').slice(0, 200);
      await runCommerceTx(async (tx) => {
        const existingEvent = await tx.get<DistributedWebhookLedgerRecord>(
          COMMERCE_V2_COLLECTIONS.webhookEvents,
          event.id
        );
        if (existingEvent && existingEvent.status === 'processing') {
          await tx.set(COMMERCE_V2_COLLECTIONS.webhookEvents, event.id, {
            ...existingEvent,
            status: 'failed',
            errorSummary,
            leaseExpiresAtMs: null,
          });
        }
      }).catch(() => undefined);

      logEvent({
        level: 'error',
        action: 'webhook_processing_failed',
        eventId: event.id,
        eventType: event.type,
        reason: errorSummary,
      });
      return {
        httpStatus: 500,
        body: {
          error: 'Failed to process Stripe webhook event; Stripe may retry.',
          code: 'WEBHOOK_PROCESSING_FAILED',
        },
      };
    }
  }

  async function buildUserCommerceSnapshotInTx(
    tx: DistributedTxContext,
    uid: string,
    callerIdentity?: { email?: string | null; emailVerified?: boolean | null; isAdmin?: boolean }
  ): Promise<UserCommerceSnapshot> {
    const nowIso = new Date(nowFn()).toISOString();
    const loaded = await loadUserLedgerAndRecordsInTx(tx, uid, nowIso);
    const placementsEvaluated = await evaluateExpiredPlacementsInTx(tx, loaded.placements);
    const entitlement = await recomputeUserEntitlementInTx(tx, uid, {
      subscriptions: loaded.subscriptions,
      mimiKeys: loaded.mimiKeys,
      callerIsAdmin: callerIdentity?.isAdmin,
      callerEmail: callerIdentity?.email,
      callerEmailVerified: callerIdentity?.emailVerified,
    });
    const billingProfileFull = await tx.get<CustomerBillingProfile>(
      COMMERCE_V2_COLLECTIONS.customerBillingProfiles,
      uid
    );

    const subscriptions = [...loaded.subscriptions].sort(
      (a, b) => b.stripeCreatedUnix - a.stripeCreatedUnix
    );
    const purchases = [...loaded.purchases].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
    const publishingPlacements = [...placementsEvaluated].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
    const mimiKeys = [...loaded.mimiKeys]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(({ keyHash: _redacted, ...rest }) => rest);

    const uiStatus = deriveCommerceOperationalUiState({
      entitlement,
      subscriptions,
      purchases,
      placements: publishingPlacements,
    });

    const resolvedIsAdmin =
      callerIdentity?.isAdmin === true || isServerConfiguredFounderAdminUid(uid);
    const resolvedIsPrivilegedCurator =
      resolvedIsAdmin || entitlement.sourceSubscriptionId === FOUNDER_PATRON_SOURCE_ID;

    return {
      uid,
      isAdmin: resolvedIsAdmin,
      isPrivilegedCurator: resolvedIsPrivilegedCurator,
      operationalState: uiStatus.state,
      operationalHeadline: uiStatus.headline,
      operationalCommentary: uiStatus.commentary,
      entitlement,
      billingProfile: billingProfileFull
        ? {
            stripeCustomerId: billingProfileFull.stripeCustomerId,
            livemode: billingProfileFull.livemode,
            updatedAt: billingProfileFull.updatedAt,
          }
        : null,
      subscriptions,
      purchases,
      publishingPlacements,
      mimiKeys,
    };
  }

  async function buildUserCommerceSnapshot(
    uid: string,
    callerIdentity?: { email?: string | null; emailVerified?: boolean | null; isAdmin?: boolean }
  ): Promise<UserCommerceSnapshot> {
    return runCommerceTx((tx) => buildUserCommerceSnapshotInTx(tx, uid, callerIdentity));
  }

  async function verifyCheckoutSessionForAuthenticatedCaller(params: {
    authorizationHeader?: string | null;
    sessionId: string;
  }): Promise<{
    sessionId: string;
    paymentStatus: Stripe.Checkout.Session.PaymentStatus | null;
    offerId: string | null;
    snapshot: UserCommerceSnapshot;
  }> {
    const caller = await authenticateCaller(params.authorizationHeader);
    const cleanSessionId = String(params.sessionId || '').trim();
    if (!cleanSessionId) {
      throw new CommerceHttpError(400, 'MISSING_SESSION_ID', 'Checkout sessionId is required.');
    }

    const stripeClient = getStripeClient();
    if (!stripeClient) {
      throw new CommerceHttpError(
        503,
        'STRIPE_NOT_CONFIGURED',
        'Checkout verification is currently offline in this environment.'
      );
    }

    const activeMode = getStripeMode();
    const session = await stripeClient.checkout.sessions.retrieve(cleanSessionId);
    if (activeMode !== 'unconfigured' && Boolean(session.livemode) !== (activeMode === 'live')) {
      throw new CommerceHttpError(
        400,
        'LIVEMODE_MISMATCH',
        'Stripe Checkout session mode does not match this environment.'
      );
    }
    const sessionUid =
      session.metadata?.uid || session.metadata?.userId || session.client_reference_id || null;
    if (sessionUid && sessionUid !== caller.uid) {
      throw new CommerceHttpError(
        403,
        'SESSION_OWNERSHIP_MISMATCH',
        'This Stripe Checkout session belongs to a different account.'
      );
    }

    let prefetchedSub: Stripe.Subscription | null = null;
    if (session.mode === 'subscription') {
      const subId =
        typeof session.subscription === 'string'
          ? session.subscription
          : session.subscription?.id;
      if (subId) {
        prefetchedSub = await fetchLiveOrFallbackSubscription(stripeClient, subId, null);
      }
    }

    const sessionPaymentSettled =
      session.payment_status === 'paid' || session.payment_status === 'no_payment_required';

    let pendingCreditGrant: { uid: string; amountMicros: number; idempotencyKey: string } | null = null;
    const snapshot = await runCommerceTx(async (tx) => {
      if (session.mode === 'subscription' && prefetchedSub) {
        const effectiveSub: Stripe.Subscription =
          !sessionPaymentSettled && prefetchedSub.status === 'active'
            ? ({ ...prefetchedSub, status: 'incomplete' } as Stripe.Subscription)
            : prefetchedSub;
        await applySubscriptionReconciliationInTx(tx, {
          liveSub: effectiveSub,
          uidHint: caller.uid,
          latestInvoiceStatusOverride: sessionPaymentSettled ? 'paid' : 'open',
        });
      } else if (session.mode === 'payment') {
        if (session.metadata?.kind === 'credit_pack') {
          const res = await fulfillCreditPackPurchaseInTx(tx, {
            session,
            paymentSucceeded: sessionPaymentSettled,
          });
          if (res.creditGrant) {
            pendingCreditGrant = res.creditGrant;
          }
        } else {
          await fulfillOneTimePurchaseAndPlacementInTx(tx, {
            session,
            paymentSucceeded: sessionPaymentSettled,
          });
        }
      }
      return buildUserCommerceSnapshotInTx(tx, caller.uid, {
        email: caller.email,
        emailVerified: caller.emailVerified,
        isAdmin: isEffectiveCommerceAdmin(caller),
      });
    });

    if (pendingCreditGrant && options.creditWalletHooks) {
      await options.creditWalletHooks.grantPurchasedCredits(pendingCreditGrant);
    }

    return {
      sessionId: session.id,
      paymentStatus: session.payment_status,
      offerId: session.metadata?.packId || session.metadata?.offerId || null,
      snapshot,
    };
  }

  async function getAuthenticatedUserCommerceSnapshot(
    authorizationHeader?: string | null
  ): Promise<UserCommerceSnapshot> {
    const caller = await authenticateCaller(authorizationHeader);
    return buildUserCommerceSnapshot(caller.uid, {
      email: caller.email,
      emailVerified: caller.emailVerified,
      isAdmin: isEffectiveCommerceAdmin(caller),
    });
  }

  async function submitPlacementEdition(params: {
    authorizationHeader?: string | null;
    placementId: string;
    zineId: string;
    zineTitle: string;
    canonicalSlug?: string | null;
    editEmbedToken?: string | null;
    mimiKeyPrefix?: string | null;
  }): Promise<PublishingPlacementRecordV2> {
    const caller = await authenticateCaller(params.authorizationHeader);
    const cleanZineId = String(params.zineId || '').trim();
    const cleanTitle = String(params.zineTitle || '').trim().slice(0, 200);
    if (!VALID_ID_REGEX.test(cleanZineId) || !cleanTitle) {
      throw new CommerceHttpError(
        400,
        'INVALID_ZINE_SUBMISSION',
        'A valid zineId and zineTitle are required to submit a Proscenium placement.'
      );
    }

    return runCommerceTx(async (tx) => {
      const rawPlacement = await tx.get<PublishingPlacementRecordV2>(
        COMMERCE_V2_COLLECTIONS.publishingPlacements,
        params.placementId
      );
      if (!rawPlacement) {
        throw new CommerceHttpError(
          404,
          'PLACEMENT_NOT_FOUND',
          'Publishing placement order not found.'
        );
      }
      if (rawPlacement.uid !== caller.uid) {
        throw new CommerceHttpError(
          403,
          'PLACEMENT_OWNERSHIP_MISMATCH',
          'Only the placement owner can submit an edition for review.'
        );
      }

      const [evaluated] = await evaluateExpiredPlacementsInTx(tx, [rawPlacement]);
      if (evaluated.status !== 'purchased' && evaluated.status !== 'rejected') {
        throw new CommerceHttpError(
          409,
          'INVALID_PLACEMENT_TRANSITION',
          `Cannot submit a draft when placement is in "${evaluated.status}" state.`
        );
      }

      const nowIso = new Date(nowFn()).toISOString();
      const updated: PublishingPlacementRecordV2 = {
        ...evaluated,
        zineId: cleanZineId,
        zineTitle: cleanTitle,
        canonicalSlug: params.canonicalSlug?.trim().slice(0, 96) || evaluated.canonicalSlug,
        editEmbedToken: params.editEmbedToken?.trim().slice(0, 96) || evaluated.editEmbedToken,
        attributionRef: params.mimiKeyPrefix
          ? buildMimiAttributionParam(params.mimiKeyPrefix, caller.uid.slice(0, 16)).refCode
          : evaluated.attributionRef,
        status: 'pending_review',
        submittedAt: nowIso,
        updatedAt: nowIso,
      };

      await tx.set(COMMERCE_V2_COLLECTIONS.publishingPlacements, updated.placementId, updated);
      return updated;
    });
  }

  async function transitionPublishingPlacement(params: {
    authorizationHeader?: string | null;
    placementId: string;
    nextStatus: PublishingPlacementStatus;
    scheduledFor?: string | null;
    canonicalSlug?: string | null;
    reviewNote?: string | null;
  }): Promise<PublishingPlacementRecordV2> {
    const caller = await authenticateCaller(params.authorizationHeader);

    return runCommerceTx(async (tx) => {
      const rawPlacement = await tx.get<PublishingPlacementRecordV2>(
        COMMERCE_V2_COLLECTIONS.publishingPlacements,
        params.placementId
      );
      if (!rawPlacement) {
        throw new CommerceHttpError(
          404,
          'PLACEMENT_NOT_FOUND',
          'Publishing placement order not found.'
        );
      }

      const [placement] = await evaluateExpiredPlacementsInTx(tx, [rawPlacement]);
      const isOwner = placement.uid === caller.uid;
      const isAdmin = isEffectiveCommerceAdmin(caller);

      if (params.nextStatus === 'canceled') {
        if (!isOwner && !isAdmin) {
          throw new CommerceHttpError(403, 'FORBIDDEN', 'Not authorized to cancel this placement.');
        }
        const ownerCancelable: PublishingPlacementStatus[] = [
          'purchased',
          'pending_review',
          'approved',
          'scheduled',
        ];
        if (!ownerCancelable.includes(placement.status)) {
          throw new CommerceHttpError(
            409,
            'PLACEMENT_ALREADY_PUBLISHED_OR_CLOSED',
            `Cannot cancel a placement once it is "${placement.status}".`
          );
        }
        const nowIso = new Date(nowFn()).toISOString();
        const canceled: PublishingPlacementRecordV2 = {
          ...placement,
          status: 'canceled',
          reviewNote: params.reviewNote?.slice(0, 400) || 'Canceled prior to publication.',
          updatedAt: nowIso,
        };
        await tx.set(COMMERCE_V2_COLLECTIONS.publishingPlacements, canceled.placementId, canceled);
        return canceled;
      }

      if (!isAdmin) {
        throw new CommerceHttpError(
          403,
          'CURATOR_ADMIN_REQUIRED',
          'Only an authorized Proscenium curator or administrator can advance editorial review states.'
        );
      }

      const legalCuratorTransitions: Record<PublishingPlacementStatus, PublishingPlacementStatus[]> = {
        purchased: ['pending_review', 'canceled', 'refunded'],
        pending_review: ['approved', 'rejected', 'refunded'],
        approved: ['scheduled', 'published', 'rejected', 'refunded'],
        scheduled: ['published', 'approved', 'canceled', 'refunded'],
        published: ['completed', 'refunded', 'disputed'],
        completed: ['refunded', 'disputed'],
        rejected: ['pending_review', 'approved', 'refunded', 'canceled'],
        refunded: [],
        disputed: ['published', 'refunded', 'completed'],
        expired: [],
        canceled: [],
      };

      const allowedNext = legalCuratorTransitions[placement.status] || [];
      if (!allowedNext.includes(params.nextStatus)) {
        throw new CommerceHttpError(
          409,
          'INVALID_PLACEMENT_TRANSITION',
          `Illegal placement state transition from "${placement.status}" to "${params.nextStatus}".`
        );
      }

      if (params.nextStatus === 'published' && !placement.zineId) {
        throw new CommerceHttpError(
          400,
          'MISSING_ZINE_FOR_PUBLICATION',
          'Cannot publish a placement before an edition zineId is bound.'
        );
      }

      const nowMs = nowFn();
      const nowIso = new Date(nowMs).toISOString();
      const updated: PublishingPlacementRecordV2 = {
        ...placement,
        status: params.nextStatus,
        reviewerUid: caller.uid,
        reviewedAt: nowIso,
        reviewNote:
          params.reviewNote !== undefined
            ? params.reviewNote
              ? params.reviewNote.slice(0, 400)
              : null
            : placement.reviewNote,
        canonicalSlug: params.canonicalSlug
          ? params.canonicalSlug.trim().slice(0, 96)
          : placement.canonicalSlug,
        scheduledFor:
          params.nextStatus === 'scheduled'
            ? params.scheduledFor || nowIso
            : placement.scheduledFor,
        featuredStartsAt:
          params.nextStatus === 'published' ? nowIso : placement.featuredStartsAt,
        featuredExpiresAt:
          params.nextStatus === 'published'
            ? new Date(
                nowMs + ((placement.durationDays || 30) * 24 * 60 * 60 * 1000 || THIRTY_DAYS_MS)
              ).toISOString()
            : placement.featuredExpiresAt,
        completedAt: params.nextStatus === 'completed' ? nowIso : placement.completedAt,
        updatedAt: nowIso,
      };

      await tx.set(COMMERCE_V2_COLLECTIONS.publishingPlacements, updated.placementId, updated);
      return updated;
    });
  }

  /**
   * Issues a server-registered Mimi Key (`mimi_sov_...`) bound to the verified account's
   * current distributed entitlement policy. Raw key is returned once and only SHA-256 `keyHash` is stored.
   */
  async function issueServerMimiKey(params: {
    authorizationHeader?: string | null;
    label?: string;
    requestedScopes?: MimiKeyScope[];
  }): Promise<{
    rawKey: string;
    record: Omit<ServerMimiKeyRecord, 'keyHash'>;
  }> {
    const caller = await authenticateCaller(params.authorizationHeader);
    const rawHex = randomBytes(24).toString('hex');
    const rawKey = `mimi_sov_${rawHex}`;
    const keyPrefix = rawKey.slice(0, 15);
    const keyHash = createHash('sha256').update(rawKey, 'utf8').digest('hex');
    const nowIso = new Date(nowFn()).toISOString();
    const id = `mkey_${nowFn().toString(36)}_${randomBytes(4).toString('hex')}`;

    const record = await runCommerceTx(async (tx) => {
      const entitlement = await recomputeUserEntitlementInTx(tx, caller.uid, {
        callerIsAdmin: isEffectiveCommerceAdmin(caller),
        callerEmail: caller.email,
        callerEmailVerified: caller.emailVerified,
      });
      const permittedSet = new Set(entitlement.permittedKeyScopes);
      const filteredScopes = Array.isArray(params.requestedScopes)
        ? params.requestedScopes.filter((s) => permittedSet.has(s))
        : [];
      const grantedScopes =
        filteredScopes.length > 0 ? filteredScopes : [...entitlement.permittedKeyScopes];

      const keyRecord: ServerMimiKeyRecord = {
        id,
        uid: caller.uid,
        label:
          (params.label || '').trim().slice(0, 80) ||
          `Mimi Key (${FEATURE_POLICIES[entitlement.activeTier].displayName})`,
        keyPrefix,
        keyHash,
        scopes: grantedScopes,
        policyVersion: FEATURE_POLICY_VERSION,
        entitlementTierSnapshot: entitlement.activeTier,
        rateLimitPerMinute: entitlement.rateLimitPerMinute,
        status: 'active',
        createdAt: nowIso,
        lastValidatedAt: null,
        revokedAt: null,
      };

      const rawUserIdx = await tx.get<UserCommerceLedgerIndex>(
        COMMERCE_V2_COLLECTIONS.userLedgers,
        caller.uid
      );
      const userIdx = normalizeUserLedgerIndex(rawUserIdx, caller.uid, nowIso);
      userIdx.mimiKeyIds = appendUniqueId(userIdx.mimiKeyIds, id);
      userIdx.updatedAt = nowIso;

      const hashIdx: MimiKeyHashIndex = {
        keyHash,
        keyId: id,
        uid: caller.uid,
        updatedAt: nowIso,
      };

      await tx.set(COMMERCE_V2_COLLECTIONS.mimiKeys, id, keyRecord);
      await tx.set(COMMERCE_V2_COLLECTIONS.mimiKeyHashIndex, keyHash, hashIdx);
      await tx.set(COMMERCE_V2_COLLECTIONS.userLedgers, caller.uid, userIdx);

      return keyRecord;
    });

    const { keyHash: _omit, ...publicRecord } = record;
    return {
      rawKey,
      record: publicRecord,
    };
  }

  async function revokeServerMimiKey(params: {
    authorizationHeader?: string | null;
    keyId: string;
  }): Promise<Omit<ServerMimiKeyRecord, 'keyHash'>> {
    const caller = await authenticateCaller(params.authorizationHeader);

    const record = await runCommerceTx(async (tx) => {
      const existing = await tx.get<ServerMimiKeyRecord>(
        COMMERCE_V2_COLLECTIONS.mimiKeys,
        params.keyId
      );
      if (!existing) {
        throw new CommerceHttpError(404, 'MIMI_KEY_NOT_FOUND', 'Mimi Key not found.');
      }
      if (existing.uid !== caller.uid && !isEffectiveCommerceAdmin(caller)) {
        throw new CommerceHttpError(
          403,
          'FORBIDDEN',
          'Only the key owner can revoke this Mimi Key.'
        );
      }

      const revoked: ServerMimiKeyRecord = {
        ...existing,
        status: 'revoked',
        revokedAt: new Date(nowFn()).toISOString(),
      };
      await tx.set(COMMERCE_V2_COLLECTIONS.mimiKeys, revoked.id, revoked);
      return revoked;
    });

    const { keyHash: _omit, ...publicRecord } = record;
    return publicRecord;
  }

  async function validateRawMimiKeyCapabilityInTx(
    tx: DistributedTxContext,
    rawKeyCandidate: string,
    requiredScope?: MimiKeyScope
  ): Promise<{
    valid: boolean;
    uid?: string;
    keyId?: string;
    tier?: EntitlementTierId;
    rateLimitPerMinute?: number;
    scopes?: MimiKeyScope[];
    reason?: string;
  }> {
    const clean = (rawKeyCandidate || '').trim();
    if (!clean.startsWith('mimi_sov_') || clean.length < 24) {
      return { valid: false, reason: 'malformed_mimi_key' };
    }
    const candidateHex = createHash('sha256').update(clean, 'utf8').digest('hex');
    const candidateDigest = Buffer.from(candidateHex, 'hex');

    const hashIdx = await tx.get<MimiKeyHashIndex>(
      COMMERCE_V2_COLLECTIONS.mimiKeyHashIndex,
      candidateHex
    );
    let record: ServerMimiKeyRecord | null = null;
    if (hashIdx?.keyId) {
      record = await tx.get<ServerMimiKeyRecord>(COMMERCE_V2_COLLECTIONS.mimiKeys, hashIdx.keyId);
    }

    if (!record || record.status !== 'active') {
      return { valid: false, reason: 'unknown_or_revoked_mimi_key' };
    }

    const storedDigest = Buffer.from(record.keyHash, 'hex');
    if (
      storedDigest.length !== candidateDigest.length ||
      !timingSafeEqual(storedDigest, candidateDigest)
    ) {
      return { valid: false, reason: 'unknown_or_revoked_mimi_key' };
    }

    const liveEntitlement = await recomputeUserEntitlementInTx(tx, record.uid);
    if (liveEntitlement.billingActionRequired && liveEntitlement.activeTier === 'free_reader') {
      return { valid: false, reason: 'billing_action_required' };
    }
    const effectiveScopes = record.scopes.filter((s) =>
      liveEntitlement.permittedKeyScopes.includes(s)
    );
    if (requiredScope && !effectiveScopes.includes(requiredScope)) {
      return { valid: false, reason: 'insufficient_scope' };
    }

    const updatedRecord: ServerMimiKeyRecord = {
      ...record,
      lastValidatedAt: new Date(nowFn()).toISOString(),
    };
    await tx.set(COMMERCE_V2_COLLECTIONS.mimiKeys, updatedRecord.id, updatedRecord);

    return {
      valid: true,
      uid: record.uid,
      keyId: record.id,
      tier: liveEntitlement.activeTier,
      rateLimitPerMinute: Math.min(record.rateLimitPerMinute, liveEntitlement.rateLimitPerMinute),
      scopes: effectiveScopes,
    };
  }

  async function validateRawMimiKeyCapability(
    rawKeyCandidate: string,
    requiredScope?: MimiKeyScope
  ) {
    return runCommerceTx((tx) =>
      validateRawMimiKeyCapabilityInTx(tx, rawKeyCandidate, requiredScope)
    );
  }

  async function recordMimiKeyMcpInvocation(keyId: string): Promise<void> {
    const cleanId = (keyId || '').trim();
    if (!cleanId) return;
    await runCommerceTx(async (tx) => {
      const existing = await tx.get<ServerMimiKeyRecord>(
        COMMERCE_V2_COLLECTIONS.mimiKeys,
        cleanId
      );
      if (!existing || existing.status !== 'active') return;
      const updated: ServerMimiKeyRecord = {
        ...existing,
        mcpInvocations: (typeof existing.mcpInvocations === 'number' ? existing.mcpInvocations : 0) + 1,
        lastMcpToolAt: new Date(nowFn()).toISOString(),
        lastValidatedAt: new Date(nowFn()).toISOString(),
      };
      await tx.set(COMMERCE_V2_COLLECTIONS.mimiKeys, existing.id, updated);
    });
  }

  async function resolveAiCallerContext(params: {
    authorizationHeader?: string | null;
    rawMimiKey?: string | null;
    requiredScope?: MimiKeyScope;
  }): Promise<{
    caller: VerifiedFirebaseCaller;
    entitlement: EntitlementRecordV2;
    mimiKeyValidation: {
      present: boolean;
      valid: boolean;
      uid?: string;
      keyId?: string;
      tier?: EntitlementTierId;
      rateLimitPerMinute?: number;
      scopes?: MimiKeyScope[];
      reason?: string;
    };
  }> {
    const caller = await authenticateCaller(params.authorizationHeader);
    const rawKey = (params.rawMimiKey || '').trim();

    return runCommerceTx(async (tx) => {
      const entitlement = await recomputeUserEntitlementInTx(tx, caller.uid, {
        callerIsAdmin: isEffectiveCommerceAdmin(caller),
        callerEmail: caller.email,
        callerEmailVerified: caller.emailVerified,
      });
      const mimiKeyValidation = rawKey
        ? {
            present: true,
            ...(await validateRawMimiKeyCapabilityInTx(tx, rawKey, params.requiredScope)),
          }
        : { present: false, valid: false };

      return {
        caller,
        entitlement,
        mimiKeyValidation,
      };
    });
  }

  return {
    backend,
    inspectOperationalReadiness,
    inspectAdminStripeDiagnostics,
    createAuthenticatedCheckoutSession,
    createAuthenticatedCreditPackCheckoutSession,
    createAuthenticatedBillingPortalSession,
    processSignedStripeWebhook,
    verifyCheckoutSessionForAuthenticatedCaller,
    getAuthenticatedUserCommerceSnapshot,
    buildUserCommerceSnapshot,
    submitPlacementEdition,
    transitionPublishingPlacement,
    evaluateExpiredPlacementsForUser,
    issueServerMimiKey,
    revokeServerMimiKey,
    validateRawMimiKeyCapability,
    recordMimiKeyMcpInvocation,
    authenticateCaller,
    resolveAiCallerContext,
  };
}

function normalizeSubscriptionStatus(raw: string): SubscriptionLifecycleStatus {
  switch (raw) {
    case 'active':
    case 'trialing':
    case 'past_due':
    case 'unpaid':
    case 'incomplete':
    case 'incomplete_expired':
    case 'canceled':
    case 'paused':
      return raw;
    default:
      return 'incomplete';
  }
}

function resolveSubscriptionIdFromInvoice(invoice: Stripe.Invoice): string | null {
  const directSub = (invoice as any).subscription;
  if (typeof directSub === 'string' && directSub) return directSub;
  if (directSub && typeof directSub === 'object' && typeof directSub.id === 'string') {
    return directSub.id;
  }
  const parentSub = (invoice as any).parent?.subscription_details?.subscription;
  if (typeof parentSub === 'string' && parentSub) return parentSub;
  if (parentSub && typeof parentSub === 'object' && typeof parentSub.id === 'string') {
    return parentSub.id;
  }
  return null;
}

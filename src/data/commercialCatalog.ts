import {
  CatalogOfferDefinition,
  CommercialOfferId,
  EntitlementTierId,
  FeaturePolicyDefinition,
  PatronagePlanGroupId,
  PublishingPlacementStatus,
  StripeEnvironmentMode,
  StripePriceMappingStatus,
} from '../types/commerce';

export const FEATURE_POLICY_VERSION = '2026.11.v1';

export const MIMI_STRIPE_ACCOUNT_ID = 'acct_1T0fAo9AUz0q2nVC';
export const MIMI_PRODUCTION_ORIGIN = 'https://mimi.you';
export const MIMI_PRODUCTION_WEBHOOK_URL = 'https://mimi.you/api/stripe-webhook';
export const MIMI_LEGACY_PRESERVED_WEBHOOK_URL = 'https://mimizine.app/api/stripe-webhook';

export const MIMI_LIVE_STRIPE_PRICING_TABLE_ID = 'prctbl_1UoVSt9AUz0q2nVCVPQTEoLg';

export const REQUIRED_STRIPE_WEBHOOK_EVENTS = [
  'checkout.session.completed',
  'checkout.session.async_payment_succeeded',
  'checkout.session.async_payment_failed',
  'customer.subscription.created',
  'customer.subscription.updated',
  'customer.subscription.deleted',
  'customer.subscription.trial_will_end',
  'invoice.upcoming',
  'invoice.payment_succeeded',
  'invoice.payment_failed',
  'charge.refunded',
  'charge.dispute.created',
] as const;

/**
 * Verified live Stripe Price IDs mapped to their canonical Stripe Product ID and
 * Mimi membership plan group (used strictly in `live` mode). Recurring Monthly vs
 * Annual intervals are resolved from the authoritative Stripe Price object
 * (`recurring.interval`) or explicit `STRIPE_LIVE_PRICE_*` environment variables so
 * cadence swaps can never occur.
 */
export const KNOWN_LIVE_STRIPE_PRICE_GROUPS: Readonly<
  Record<
    string,
    {
      planGroupId: PatronagePlanGroupId;
      stripeProductId: string;
      fixedOfferId?: CommercialOfferId;
    }
  >
> = {
  price_1UfF1E9AUz0q2nVCwijLz0t7: {
    planGroupId: 'spotlight',
    stripeProductId: 'prod_VgY5fxYQIMKYR2',
    fixedOfferId: 'spotlight_single_issue',
  },
  price_1UfF1A9AUz0q2nVCeVRVg8i8: {
    planGroupId: 'patron',
    stripeProductId: 'prod_VgY3XajY9AoYZ2',
  },
  price_1UfF1A9AUz0q2nVCgUMYvlv1: {
    planGroupId: 'patron',
    stripeProductId: 'prod_VgY3XajY9AoYZ2',
  },
  price_1UfF189AUz0q2nVCjcroo9mN: {
    planGroupId: 'atelier',
    stripeProductId: 'prod_VgXyu2mXj0AuIq',
  },
  price_1UfF189AUz0q2nVCUPMqDeM2: {
    planGroupId: 'atelier',
    stripeProductId: 'prod_VgXyu2mXj0AuIq',
  },
  price_1UfF119AUz0q2nVCRLfFIZbk: {
    planGroupId: 'corps',
    stripeProductId: 'prod_VgXtezoQrBPxRv',
  },
  price_1UfF119AUz0q2nVCaWoN00MA: {
    planGroupId: 'corps',
    stripeProductId: 'prod_VgXtezoQrBPxRv',
  },
};

export const FEATURE_POLICIES: Record<EntitlementTierId, FeaturePolicyDefinition> = {
  free_reader: {
    policyVersion: FEATURE_POLICY_VERSION,
    tier: 'free_reader',
    displayName: 'Reader & Local Atelier',
    rateLimitPerMinute: 20,
    includedMonthlySpotlights: 0,
    capabilities: ['local_studio_drafting', 'public_field_guide_reader'],
    permittedKeyScopes: [
      'scry:discover',
      'mcp:account:read',
      'mcp:zines:read',
      'mcp:tailor:read',
      'mcp:dossier:read',
      'mcp:scribe:write',
    ],
  },
  corps: {
    policyVersion: FEATURE_POLICY_VERSION,
    tier: 'corps',
    displayName: 'The Corps',
    tierEmoji: '🕷️',
    rateLimitPerMinute: 35,
    includedMonthlySpotlights: 0,
    capabilities: [
      'local_studio_drafting',
      'public_field_guide_reader',
      'aesthetic_identity_calibration',
      'cultural_reference_linking',
      'cultural_network_circulation',
    ],
    permittedKeyScopes: [
      'scry:discover',
      'studio:compose',
      'mcp:account:read',
      'mcp:zines:read',
      'mcp:tailor:read',
      'mcp:dossier:read',
      'mcp:scribe:write',
    ],
  },
  atelier: {
    policyVersion: FEATURE_POLICY_VERSION,
    tier: 'atelier',
    displayName: 'Atelier Membership',
    tierEmoji: '👻',
    rateLimitPerMinute: 60,
    includedMonthlySpotlights: 0,
    capabilities: [
      'local_studio_drafting',
      'public_field_guide_reader',
      'aesthetic_identity_calibration',
      'cultural_reference_linking',
      'cultural_network_circulation',
      'deep_research_monographs',
      'foundry_editable_layers',
      'cloud_archive_sync',
      'press_ready_exports',
      'custom_darkroom_recipes',
      'mimi_key_issuance',
    ],
    permittedKeyScopes: [
      'scry:discover',
      'studio:compose',
      'embeddings:vector',
      'darkroom:read',
      'mcp:account:read',
      'mcp:zines:read',
      'mcp:tailor:read',
      'mcp:dossier:read',
      'mcp:scribe:write',
    ],
  },
  patron: {
    policyVersion: FEATURE_POLICY_VERSION,
    tier: 'patron',
    displayName: 'Proscenium Patron & House',
    tierEmoji: '🦢',
    rateLimitPerMinute: 120,
    includedMonthlySpotlights: 1,
    capabilities: [
      'local_studio_drafting',
      'public_field_guide_reader',
      'aesthetic_identity_calibration',
      'cultural_reference_linking',
      'cultural_network_circulation',
      'deep_research_monographs',
      'deep_research_max',
      'foundry_editable_layers',
      'raster_layer_decomposition',
      'cloud_archive_sync',
      'press_ready_exports',
      'custom_darkroom_recipes',
      'mimi_key_issuance',
      'monthly_proscenium_stage_slot',
      'the_edit_commerce_embeds',
      'verified_curator_attribution',
      'multi_capsule_house_profiles',
    ],
    permittedKeyScopes: [
      'scry:discover',
      'studio:compose',
      'embeddings:vector',
      'darkroom:read',
      'edit:embed',
      'proscenium:stage',
      'mcp:account:read',
      'mcp:zines:read',
      'mcp:tailor:read',
      'mcp:dossier:read',
      'mcp:scribe:write',
    ],
  },
};

export const COMMERCIAL_CATALOG: Record<CommercialOfferId, CatalogOfferDefinition> = {
  corps_monthly: {
    offerId: 'corps_monthly',
    planGroupId: 'corps',
    code: '01-M',
    name: 'The Corps (Monthly)',
    shortLabel: 'The Corps Monthly',
    tierEmoji: '🕷️',
    kicker: 'Cultural Participant · Monthly',
    mode: 'subscription',
    billingInterval: 'month',
    amountCents: 500,
    monthlyEquivalentCents: 500,
    advertisedSavingsPercent: null,
    currency: 'usd',
    stripeProductId: 'prod_VgXtezoQrBPxRv',
    stripeLookupKey: 'mimi_corps_monthly_v1',
    livePriceEnvVar: 'STRIPE_LIVE_PRICE_CORPS_MONTHLY',
    testPriceEnvVar: 'STRIPE_TEST_PRICE_CORPS_MONTHLY',
    fallbackPriceEnvVar: 'STRIPE_PRICE_CORPS_MONTHLY',
    grantsRecurringTier: 'corps',
    createsPublishingPlacement: false,
    placementDurationDays: null,
    policyVersion: FEATURE_POLICY_VERSION,
    editorialPitch:
      'A society of collectors, observers and cultural intermediaries. Establish your aesthetic identity, connect cultural references and participate in Mimi’s living network of aesthetic intelligence. Collect selectively. Connect deliberately. Circulate meaningfully.',
    idealFor:
      'Collectors, observers, and cultural intermediaries building an intentional aesthetic identity and connecting cultural references across Mimi’s network.',
    fulfillmentNote:
      'Entitlements activate upon confirmed Stripe subscription settlement under policy 2026.11.v1. Switch cadences or upgrade to Atelier or Proscenium Patron anytime via the Stripe Billing Portal.',
  },
  corps_annual: {
    offerId: 'corps_annual',
    planGroupId: 'corps',
    code: '01-Y',
    name: 'The Corps (Annual)',
    shortLabel: 'The Corps Annual',
    tierEmoji: '🕷️',
    kicker: 'Cultural Participant · Annual (22% Saving)',
    mode: 'subscription',
    billingInterval: 'year',
    amountCents: 4700,
    monthlyEquivalentCents: 392,
    advertisedSavingsPercent: 22,
    currency: 'usd',
    stripeProductId: 'prod_VgXtezoQrBPxRv',
    stripeLookupKey: 'mimi_corps_annual_v1',
    livePriceEnvVar: 'STRIPE_LIVE_PRICE_CORPS_ANNUAL',
    testPriceEnvVar: 'STRIPE_TEST_PRICE_CORPS_ANNUAL',
    fallbackPriceEnvVar: 'STRIPE_PRICE_CORPS_ANNUAL',
    grantsRecurringTier: 'corps',
    createsPublishingPlacement: false,
    placementDurationDays: null,
    policyVersion: FEATURE_POLICY_VERSION,
    editorialPitch:
      'A full year inside The Corps — aesthetic identity calibration, cultural reference linking, and living network circulation at $47/year (22% saving over monthly billing).',
    idealFor:
      'Regular cultural observers and collectors who want an accessible annual membership in Mimi’s living network of aesthetic intelligence.',
    fulfillmentNote:
      'Billed once annually via Stripe Subscription; manage renewal, payment method, or tier upgrades anytime in the Stripe Billing Portal.',
  },
  atelier_monthly: {
    offerId: 'atelier_monthly',
    planGroupId: 'atelier',
    code: '02-M',
    name: 'Atelier Membership (Monthly)',
    shortLabel: 'Atelier Monthly',
    tierEmoji: '👻',
    kicker: 'Individual Creative Practice · Monthly',
    mode: 'subscription',
    billingInterval: 'month',
    amountCents: 1400,
    monthlyEquivalentCents: 1400,
    advertisedSavingsPercent: null,
    currency: 'usd',
    stripeProductId: 'prod_VgXyu2mXj0AuIq',
    stripeLookupKey: 'mimi_atelier_monthly_v1',
    livePriceEnvVar: 'STRIPE_LIVE_PRICE_ATELIER_MONTHLY',
    testPriceEnvVar: 'STRIPE_TEST_PRICE_ATELIER_MONTHLY',
    fallbackPriceEnvVar: 'STRIPE_PRICE_ATELIER_MONTHLY',
    grantsRecurringTier: 'atelier',
    createsPublishingPlacement: false,
    placementDurationDays: null,
    policyVersion: FEATURE_POLICY_VERSION,
    editorialPitch:
      'An independent atelier for sustained cultural research, aesthetic development and professional creative production. Compose deeply researched monographs, preserve your evolving archive, develop personalized Darkroom treatments and use eligible outputs in individual commercial and client practice within applicable plan permissions.',
    idealFor:
      'Independent writers, researchers, designers, and solo practitioners using Mimi for personal inquiry or individual client deliverables.',
    fulfillmentNote:
      'Entitlements activate upon confirmed Stripe subscription invoice settlement under policy 2026.11.v1. You retain your rights in personal journals, uploads, and original material you provide; as between Mimi and you, Mimi does not claim ownership of eligible outputs, and subject to applicable law, third-party rights, and service terms, you may use and commercialize eligible outputs within your plan permissions.',
  },
  atelier_annual: {
    offerId: 'atelier_annual',
    planGroupId: 'atelier',
    code: '02-Y',
    name: 'Atelier Membership (Annual)',
    shortLabel: 'Atelier Annual',
    tierEmoji: '👻',
    kicker: 'Individual Creative & Commercial Practice · Annual (21% Saving)',
    mode: 'subscription',
    billingInterval: 'year',
    amountCents: 13300,
    monthlyEquivalentCents: 1108,
    advertisedSavingsPercent: 21,
    currency: 'usd',
    stripeProductId: 'prod_VgXyu2mXj0AuIq',
    stripeLookupKey: 'mimi_atelier_annual_v1',
    livePriceEnvVar: 'STRIPE_LIVE_PRICE_ATELIER_ANNUAL',
    testPriceEnvVar: 'STRIPE_TEST_PRICE_ATELIER_ANNUAL',
    fallbackPriceEnvVar: 'STRIPE_PRICE_ATELIER_ANNUAL',
    grantsRecurringTier: 'atelier',
    createsPublishingPlacement: false,
    placementDurationDays: null,
    policyVersion: FEATURE_POLICY_VERSION,
    editorialPitch:
      'A full year of Atelier research synthesis, Cloud Stand synchronization, archival exports, Mimi Key provenance, and individual professional commercial deliverables at $133/year ($11.08/month equivalent · 21% saving over monthly billing).',
    idealFor:
      'Dedicated solo practitioners and independent creatives maintaining a year-round research archive and client or personal Studio output.',
    fulfillmentNote:
      'Billed once annually via Stripe Subscription; manage renewal, payment method, or plan switches anytime in the Stripe Billing Portal.',
  },
  patron_monthly: {
    offerId: 'patron_monthly',
    planGroupId: 'patron',
    code: '03-M',
    name: 'Proscenium Patron & House (Monthly)',
    shortLabel: 'Proscenium Patron Monthly',
    tierEmoji: '🦢',
    kicker: 'Publishers, Curators & Small Houses · Monthly',
    mode: 'subscription',
    billingInterval: 'month',
    amountCents: 3800,
    monthlyEquivalentCents: 3800,
    advertisedSavingsPercent: null,
    currency: 'usd',
    stripeProductId: 'prod_VgY3XajY9AoYZ2',
    stripeLookupKey: 'mimi_patron_monthly_v1',
    livePriceEnvVar: 'STRIPE_LIVE_PRICE_PATRON_MONTHLY',
    testPriceEnvVar: 'STRIPE_TEST_PRICE_PATRON_MONTHLY',
    fallbackPriceEnvVar: 'STRIPE_PRICE_PATRON_MONTHLY',
    grantsRecurringTier: 'patron',
    createsPublishingPlacement: false,
    placementDurationDays: 30,
    policyVersion: FEATURE_POLICY_VERSION,
    editorialPitch:
      'Combines full Atelier individual commercial instruments with public exhibition privileges: one monthly Proscenium Stage feature, syndicatable Edit commerce embeds, verified curator attribution, and small studio operations.',
    idealFor:
      'Independent editors, stylists, creative directors, and small boutique houses publishing public issues or affiliate-disclosed object capsules (multi-seat teams require organization licensing).',
    fulfillmentNote:
      'Unlocks Patron capabilities upon subscription confirmation; monthly Proscenium exhibitions follow editorial review before public staging.',
  },
  patron_annual: {
    offerId: 'patron_annual',
    planGroupId: 'patron',
    code: '03-Y',
    name: 'Proscenium Patron & House (Annual)',
    shortLabel: 'Proscenium Patron Annual',
    tierEmoji: '🦢',
    kicker: 'Publishers, Curators & Small Houses · Annual (21% Saving)',
    mode: 'subscription',
    billingInterval: 'year',
    amountCents: 36000,
    monthlyEquivalentCents: 3000,
    advertisedSavingsPercent: 21,
    currency: 'usd',
    stripeProductId: 'prod_VgY3XajY9AoYZ2',
    stripeLookupKey: 'mimi_patron_annual_v1',
    livePriceEnvVar: 'STRIPE_LIVE_PRICE_PATRON_ANNUAL',
    testPriceEnvVar: 'STRIPE_TEST_PRICE_PATRON_ANNUAL',
    fallbackPriceEnvVar: 'STRIPE_PRICE_PATRON_ANNUAL',
    grantsRecurringTier: 'patron',
    createsPublishingPlacement: false,
    placementDurationDays: 30,
    policyVersion: FEATURE_POLICY_VERSION,
    editorialPitch:
      'Year-round publishing, small studio house operations, and exhibition patronage at $30/month equivalent ($360/year · 21% saving over monthly billing), supporting seasonal monographs and external Edit commerce embeds.',
    idealFor:
      'Editorial imprints, independent curators, and small design studios running continuous seasonal dispatches and commerce critiques (multi-seat agencies require organization licensing).',
    fulfillmentNote:
      'Annual Patron subscription managed through the Stripe Customer Billing Portal with full invoice history.',
  },
  spotlight_single_issue: {
    offerId: 'spotlight_single_issue',
    planGroupId: 'spotlight',
    code: '04-S',
    name: 'Highlighted Proscenium Edition',
    shortLabel: 'Highlighted Proscenium Edition',
    kicker: 'One-Time Editorial Placement · No Membership Required',
    mode: 'payment',
    billingInterval: null,
    amountCents: 2900,
    monthlyEquivalentCents: null,
    advertisedSavingsPercent: null,
    currency: 'usd',
    stripeProductId: 'prod_VgY5fxYQIMKYR2',
    stripeLookupKey: 'mimi_spotlight_single_v1',
    livePriceEnvVar: 'STRIPE_LIVE_PRICE_SPOTLIGHT_SINGLE',
    testPriceEnvVar: 'STRIPE_TEST_PRICE_SPOTLIGHT_SINGLE',
    fallbackPriceEnvVar: 'STRIPE_PRICE_SPOTLIGHT_SINGLE',
    grantsRecurringTier: null,
    createsPublishingPlacement: true,
    placementDurationDays: 30,
    policyVersion: FEATURE_POLICY_VERSION,
    editorialPitch:
      'Reserve a 30-day featured exhibition placement on The Proscenium Stage for a single monograph, editorial essay, cultural exhibition or seasonal object capsule. Includes permanent canonical /z/:slug reader hosting and Mimi Key curator attribution.',
    idealFor:
      'Launching a flagship essay, exhibition catalogue, or seasonal object edit without entering a recurring monthly plan.',
    fulfillmentNote:
      'Creates a Single-Issue Placement order (Purchased → Pending Review → Approved → Scheduled → Published → Completed). Does not auto-publish unreviewed drafts or grant recurring subscription tiers.',
  },
};

export const ORDERED_COMMERCIAL_OFFERS: readonly CatalogOfferDefinition[] = [
  COMMERCIAL_CATALOG.corps_monthly,
  COMMERCIAL_CATALOG.corps_annual,
  COMMERCIAL_CATALOG.atelier_monthly,
  COMMERCIAL_CATALOG.atelier_annual,
  COMMERCIAL_CATALOG.patron_monthly,
  COMMERCIAL_CATALOG.patron_annual,
  COMMERCIAL_CATALOG.spotlight_single_issue,
];

export const COMMERCIAL_RIGHTS_SUMMARY = {
  authorshipNote:
    'Creators retain their rights in the journals, photographs, uploads, and original materials they write, photograph, upload, and curate; current copyright law does not guarantee exclusive copyright protection for purely AI-generated material absent human authorship.',
  outputRightsNote:
    'As between Mimi and you, Mimi claims no ownership over eligible user-created outputs, and subject to applicable law, third-party rights, and service terms, creators may use and commercialize eligible outputs within their tier permissions.',
  organizationNote:
    'Subscription tiers govern platform service permissions and licensed instruments—The Corps ($5/mo) for collectors and cultural intermediaries, Atelier ($14/mo) for individual professional use, Patron ($38/mo) for public Proscenium staging, Edit embeds, and small creative houses, and organization licensing for multi-seat teams or bulk automation.',
} as const;

export function isValidCommercialOfferId(candidate: unknown): candidate is CommercialOfferId {
  return typeof candidate === 'string' && candidate in COMMERCIAL_CATALOG;
}

/**
 * Maps either an explicit `offerId` (`corps_monthly`, `atelier_monthly`, `patron_annual`, `spotlight_single_issue`)
 * or a UI `{ planId, billingInterval }` pair into a validated `CatalogOfferDefinition`.
 * Explicitly rejects retired legacy `$19` `sovereign` identifiers so stale prices cannot execute.
 */
export function resolveCatalogOffer(input: {
  offerId?: unknown;
  planId?: unknown;
  billingInterval?: unknown;
}): CatalogOfferDefinition | null {
  if (typeof input.offerId === 'string' && input.offerId.trim()) {
    const cleanOfferId = input.offerId.trim();
    return isValidCommercialOfferId(cleanOfferId) ? COMMERCIAL_CATALOG[cleanOfferId] : null;
  }

  const cleanPlan = typeof input.planId === 'string' ? input.planId.trim().toLowerCase() : '';
  if (!cleanPlan || cleanPlan === 'sovereign' || cleanPlan === 'sovereign_tier') {
    return null;
  }

  const interval = input.billingInterval === 'year' ? 'year' : 'month';
  const groupMap: Record<PatronagePlanGroupId, CommercialOfferId> = {
    corps: interval === 'year' ? 'corps_annual' : 'corps_monthly',
    atelier: interval === 'year' ? 'atelier_annual' : 'atelier_monthly',
    patron: interval === 'year' ? 'patron_annual' : 'patron_monthly',
    spotlight: 'spotlight_single_issue',
  };

  if (cleanPlan in groupMap) {
    return COMMERCIAL_CATALOG[groupMap[cleanPlan as PatronagePlanGroupId]];
  }
  return null;
}

export function isValidStripePriceId(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  return (
    /^price_[A-Za-z0-9_-]{6,96}$/.test(trimmed) &&
    !trimmed.endsWith('...') &&
    !trimmed.toLowerCase().includes('placeholder')
  );
}

/**
 * Resolves configured Stripe Price IDs for the active mode (`live` vs `test`), keeping live and test
 * commercial mappings strictly isolated. Supports env vars, Stripe lookup keys, and Stripe Sandbox/Live
 * product catalog resolution via `stripeProductId`.
 */
export function evaluateCatalogPriceMappings(
  mode: StripeEnvironmentMode,
  env: Record<string, string | undefined>,
  dynamicLookupCache?: ReadonlyMap<string, string>,
  dynamicProductCache?: ReadonlyMap<CommercialOfferId, string>
): {
  mappings: StripePriceMappingStatus[];
  complete: boolean;
  missingEnvVars: string[];
} {
  const mappings: StripePriceMappingStatus[] = [];
  const missingEnvVars: string[] = [];

  for (const offer of ORDERED_COMMERCIAL_OFFERS) {
    const modeSpecificKey = mode === 'live' ? offer.livePriceEnvVar : offer.testPriceEnvVar;
    const modeSpecificVal = mode !== 'unconfigured' ? env[modeSpecificKey]?.trim() : undefined;
    const fallbackVal = env[offer.fallbackPriceEnvVar]?.trim();
    const cachedLookup = dynamicLookupCache?.get(offer.stripeLookupKey);
    const cachedByProduct = dynamicProductCache?.get(offer.offerId);

    if (isValidStripePriceId(modeSpecificVal)) {
      mappings.push({
        offerId: offer.offerId,
        stripeLookupKey: offer.stripeLookupKey,
        stripeProductId: offer.stripeProductId,
        configuredPriceId: modeSpecificVal,
        source: 'mode_env',
      });
    } else if (isValidStripePriceId(fallbackVal)) {
      mappings.push({
        offerId: offer.offerId,
        stripeLookupKey: offer.stripeLookupKey,
        stripeProductId: offer.stripeProductId,
        configuredPriceId: fallbackVal,
        source: 'shared_env',
      });
    } else if (isValidStripePriceId(cachedLookup)) {
      mappings.push({
        offerId: offer.offerId,
        stripeLookupKey: offer.stripeLookupKey,
        stripeProductId: offer.stripeProductId,
        configuredPriceId: cachedLookup,
        source: 'stripe_lookup_key',
      });
    } else if (isValidStripePriceId(cachedByProduct)) {
      mappings.push({
        offerId: offer.offerId,
        stripeLookupKey: offer.stripeLookupKey,
        stripeProductId: offer.stripeProductId,
        configuredPriceId: cachedByProduct,
        source: 'stripe_product_catalog',
      });
    } else {
      mappings.push({
        offerId: offer.offerId,
        stripeLookupKey: offer.stripeLookupKey,
        stripeProductId: offer.stripeProductId,
        configuredPriceId: null,
        source: 'unmapped',
      });
      missingEnvVars.push(mode === 'live' ? offer.livePriceEnvVar : offer.testPriceEnvVar);
    }
  }

  return {
    mappings,
    complete: missingEnvVars.length === 0,
    missingEnvVars,
  };
}

export function findOfferByStripePriceId(
  stripePriceId: string | null | undefined,
  env: Record<string, string | undefined>,
  dynamicLookupCache?: ReadonlyMap<string, string>,
  dynamicProductCache?: ReadonlyMap<CommercialOfferId, string>,
  options?: {
    mode?: StripeEnvironmentMode;
    interval?: 'month' | 'year' | null;
  }
): CatalogOfferDefinition | null {
  if (!stripePriceId) return null;
  const trimmed = stripePriceId.trim();
  const mode = options?.mode;

  for (const offer of ORDERED_COMMERCIAL_OFFERS) {
    const modeScopedEnvCandidates: Array<string | undefined> =
      mode === 'live'
        ? [env[offer.livePriceEnvVar]?.trim(), env[offer.fallbackPriceEnvVar]?.trim()]
        : mode === 'test'
        ? [env[offer.testPriceEnvVar]?.trim(), env[offer.fallbackPriceEnvVar]?.trim()]
        : [
            env[offer.livePriceEnvVar]?.trim(),
            env[offer.testPriceEnvVar]?.trim(),
            env[offer.fallbackPriceEnvVar]?.trim(),
          ];

    const candidates = [
      ...modeScopedEnvCandidates,
      dynamicLookupCache?.get(offer.stripeLookupKey),
      dynamicProductCache?.get(offer.offerId),
    ].filter(Boolean);
    if (candidates.includes(trimmed)) {
      return offer;
    }
  }

  // Strictly live-mode fallback for verified production Price IDs (e.g. Stripe Pricing Table
  // or cold webhook invocations before Stripe API price discovery populates caches)
  if (mode !== 'test') {
    const knownLive = KNOWN_LIVE_STRIPE_PRICE_GROUPS[trimmed];
    if (knownLive) {
      if (knownLive.fixedOfferId) {
        return COMMERCIAL_CATALOG[knownLive.fixedOfferId];
      }
      return findOfferByStripeProductAndInterval(knownLive.stripeProductId, options?.interval);
    }
  }

  return null;
}

export function findOfferByStripeProductAndInterval(
  stripeProductId: string | null | undefined,
  interval?: 'month' | 'year' | null
): CatalogOfferDefinition | null {
  if (!stripeProductId) return null;
  const cleanId = stripeProductId.trim();
  if (!cleanId) return null;
  const matching = ORDERED_COMMERCIAL_OFFERS.filter((o) => o.stripeProductId === cleanId);
  if (matching.length === 0) return null;
  if (matching.length === 1) return matching[0];
  if (interval === 'year') {
    return matching.find((o) => o.billingInterval === 'year') || matching[0];
  }
  return matching.find((o) => o.billingInterval === 'month') || matching[0];
}

export const PLACEMENT_STATUS_COMMENTARY: Record<
  PublishingPlacementStatus,
  { label: string; summary: string }
> = {
  purchased: {
    label: 'Purchased · Awaiting Issue Selection',
    summary:
      'Your Single-Issue Spotlight pass is confirmed. Attach a completed Studio monograph or Edit capsule to submit it to the Proscenium desk.',
  },
  pending_review: {
    label: 'Pending Editorial Review',
    summary:
      'Your edition is queued with the Proscenium curatorial desk to verify source citations, visual plate legibility, and attribution disclosures before public staging.',
  },
  approved: {
    label: 'Approved for Proscenium Staging',
    summary:
      'Editorial review is complete. Your monograph is cleared for exhibition staging and canonical /z/:slug indexing.',
  },
  scheduled: {
    label: 'Scheduled for Exhibition',
    summary:
      'Your edition has an assigned Proscenium Stage slot; the 30-day spotlight clock begins only once it enters live circulation.',
  },
  published: {
    label: 'Live on The Proscenium Stage',
    summary:
      'Currently featured on The Proscenium Stage & Circulation directory with active ?mimi_ref= curator attribution.',
  },
  completed: {
    label: '30-Day Stage Run Completed · Permanent Archive Active',
    summary:
      'Your 30-day Proscenium Stage feature has concluded; your canonical /z/:slug edition and attribution links remain permanently accessible.',
  },
  rejected: {
    label: 'Revision Requested by Editorial Desk',
    summary:
      'This draft requires citation or formatting adjustments before public exhibition. Your spotlight credit remains eligible for resubmission or refund.',
  },
  refunded: {
    label: 'Refunded · Placement Closed',
    summary:
      'Payment was refunded in Stripe; featured Proscenium Stage placement has been closed.',
  },
  disputed: {
    label: 'Payment Disputed · Placement Paused',
    summary:
      'An open payment dispute was reported by Stripe; public Proscenium staging is paused pending resolution.',
  },
  expired: {
    label: 'Placement Pass Expired',
    summary:
      'This unredeemed placement window has expired.',
  },
  canceled: {
    label: 'Placement Canceled Prior to Publication',
    summary:
      'Canceled by the author prior to public Proscenium staging.',
  },
};

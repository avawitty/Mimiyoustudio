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

export const REQUIRED_STRIPE_WEBHOOK_EVENTS = [
  'checkout.session.completed',
  'checkout.session.async_payment_succeeded',
  'checkout.session.async_payment_failed',
  'customer.subscription.created',
  'customer.subscription.updated',
  'customer.subscription.deleted',
  'customer.subscription.trial_will_end',
  'invoice.payment_succeeded',
  'invoice.payment_failed',
  'charge.refunded',
  'charge.dispute.created',
] as const;

export const FEATURE_POLICIES: Record<EntitlementTierId, FeaturePolicyDefinition> = {
  free_reader: {
    policyVersion: FEATURE_POLICY_VERSION,
    tier: 'free_reader',
    displayName: 'Reader & Local Atelier',
    rateLimitPerMinute: 20,
    includedMonthlySpotlights: 0,
    capabilities: ['local_studio_drafting', 'public_field_guide_reader'],
    permittedKeyScopes: ['scry:discover'],
  },
  atelier: {
    policyVersion: FEATURE_POLICY_VERSION,
    tier: 'atelier',
    displayName: 'Atelier Membership',
    rateLimitPerMinute: 60,
    includedMonthlySpotlights: 0,
    capabilities: [
      'local_studio_drafting',
      'public_field_guide_reader',
      'deep_research_monographs',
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
    ],
  },
  patron: {
    policyVersion: FEATURE_POLICY_VERSION,
    tier: 'patron',
    displayName: 'Proscenium Patron & House',
    rateLimitPerMinute: 120,
    includedMonthlySpotlights: 1,
    capabilities: [
      'local_studio_drafting',
      'public_field_guide_reader',
      'deep_research_monographs',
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
    ],
  },
};

export const COMMERCIAL_CATALOG: Record<CommercialOfferId, CatalogOfferDefinition> = {
  atelier_monthly: {
    offerId: 'atelier_monthly',
    planGroupId: 'atelier',
    code: '01-M',
    name: 'Atelier Membership (Monthly)',
    shortLabel: 'Atelier Monthly',
    kicker: 'Individual Creative Practice · Monthly',
    mode: 'subscription',
    billingInterval: 'month',
    amountCents: 1400,
    monthlyEquivalentCents: 1400,
    advertisedSavingsPercent: null,
    currency: 'usd',
    stripeLookupKey: 'mimi_atelier_monthly_v1',
    livePriceEnvVar: 'STRIPE_LIVE_PRICE_ATELIER_MONTHLY',
    testPriceEnvVar: 'STRIPE_TEST_PRICE_ATELIER_MONTHLY',
    fallbackPriceEnvVar: 'STRIPE_PRICE_ATELIER_MONTHLY',
    grantsRecurringTier: 'atelier',
    createsPublishingPlacement: false,
    placementDurationDays: null,
    policyVersion: FEATURE_POLICY_VERSION,
    editorialPitch:
      'Sustains deep multi-act research synthesis, cross-device Cloud Stand permanence, custom Darkroom optical stocks, personal Mimi Key issuance, and individual professional or commercial client deliverables within tier limits.',
    idealFor:
      'Independent writers, researchers, designers, and solo practitioners using Mimi for personal inquiry or individual client deliverables.',
    fulfillmentNote:
      'Entitlements activate upon confirmed Stripe subscription invoice settlement under policy 2026.11.v1. You retain your rights in personal journals, uploads, and original material you provide; as between Mimi and you, Mimi does not claim ownership of eligible outputs, and subject to applicable law, third-party rights, and service terms, you may use and commercialize eligible outputs within your plan permissions.',
  },
  atelier_annual: {
    offerId: 'atelier_annual',
    planGroupId: 'atelier',
    code: '01-Y',
    name: 'Atelier Membership (Annual)',
    shortLabel: 'Atelier Annual',
    kicker: 'Individual Creative & Commercial Practice · Annual (21% Saving)',
    mode: 'subscription',
    billingInterval: 'year',
    amountCents: 13200,
    monthlyEquivalentCents: 1100,
    advertisedSavingsPercent: 21,
    currency: 'usd',
    stripeLookupKey: 'mimi_atelier_annual_v1',
    livePriceEnvVar: 'STRIPE_LIVE_PRICE_ATELIER_ANNUAL',
    testPriceEnvVar: 'STRIPE_TEST_PRICE_ATELIER_ANNUAL',
    fallbackPriceEnvVar: 'STRIPE_PRICE_ATELIER_ANNUAL',
    grantsRecurringTier: 'atelier',
    createsPublishingPlacement: false,
    placementDurationDays: null,
    policyVersion: FEATURE_POLICY_VERSION,
    editorialPitch:
      'A full year of Atelier research synthesis, Cloud Stand synchronization, archival exports, Mimi Key provenance, and individual professional commercial deliverables at $11/month equivalent (21% saving over monthly billing).',
    idealFor:
      'Dedicated solo practitioners and independent creatives maintaining a year-round research archive and client or personal Studio output.',
    fulfillmentNote:
      'Billed once annually via Stripe Subscription; manage renewal, payment method, or plan switches anytime in the Stripe Billing Portal.',
  },
  patron_monthly: {
    offerId: 'patron_monthly',
    planGroupId: 'patron',
    code: '02-M',
    name: 'Proscenium Patron & House (Monthly)',
    shortLabel: 'Proscenium Patron Monthly',
    kicker: 'Publishers, Curators & Small Houses · Monthly',
    mode: 'subscription',
    billingInterval: 'month',
    amountCents: 3800,
    monthlyEquivalentCents: 3800,
    advertisedSavingsPercent: null,
    currency: 'usd',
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
    code: '02-Y',
    name: 'Proscenium Patron & House (Annual)',
    shortLabel: 'Proscenium Patron Annual',
    kicker: 'Publishers, Curators & Small Houses · Annual (21% Saving)',
    mode: 'subscription',
    billingInterval: 'year',
    amountCents: 36000,
    monthlyEquivalentCents: 3000,
    advertisedSavingsPercent: 21,
    currency: 'usd',
    stripeLookupKey: 'mimi_patron_annual_v1',
    livePriceEnvVar: 'STRIPE_LIVE_PRICE_PATRON_ANNUAL',
    testPriceEnvVar: 'STRIPE_TEST_PRICE_PATRON_ANNUAL',
    fallbackPriceEnvVar: 'STRIPE_PRICE_PATRON_ANNUAL',
    grantsRecurringTier: 'patron',
    createsPublishingPlacement: false,
    placementDurationDays: 30,
    policyVersion: FEATURE_POLICY_VERSION,
    editorialPitch:
      'Year-round publishing, small studio house operations, and exhibition patronage at $30/month equivalent (21% saving over monthly billing), supporting seasonal monographs and external Edit commerce embeds.',
    idealFor:
      'Editorial imprints, independent curators, and small design studios running continuous seasonal dispatches and commerce critiques (multi-seat agencies require organization licensing).',
    fulfillmentNote:
      'Annual Patron subscription managed through the Stripe Customer Billing Portal with full invoice history.',
  },
  spotlight_single_issue: {
    offerId: 'spotlight_single_issue',
    planGroupId: 'spotlight',
    code: '03-S',
    name: 'Single-Issue Spotlight',
    shortLabel: 'Single-Issue Spotlight',
    kicker: 'One-Time Editorial Placement · No Membership Required',
    mode: 'payment',
    billingInterval: null,
    amountCents: 2900,
    monthlyEquivalentCents: null,
    advertisedSavingsPercent: null,
    currency: 'usd',
    stripeLookupKey: 'mimi_spotlight_single_v1',
    livePriceEnvVar: 'STRIPE_LIVE_PRICE_SPOTLIGHT_SINGLE',
    testPriceEnvVar: 'STRIPE_TEST_PRICE_SPOTLIGHT_SINGLE',
    fallbackPriceEnvVar: 'STRIPE_PRICE_SPOTLIGHT_SINGLE',
    grantsRecurringTier: null,
    createsPublishingPlacement: true,
    placementDurationDays: 30,
    policyVersion: FEATURE_POLICY_VERSION,
    editorialPitch:
      'Commissions a standalone 30-day feature on The Proscenium Stage with a permanent canonical /z/:slug reader link, an embeddable Edit companion card, and verified ?mimi_ref= curator attribution.',
    idealFor:
      'Launching a flagship essay, exhibition catalogue, or seasonal object edit without entering a recurring monthly plan.',
    fulfillmentNote:
      'Creates a Single-Issue Placement order (Purchased → Pending Review → Approved → Scheduled → Published → Completed). Does not auto-publish unreviewed drafts or grant recurring subscription tiers.',
  },
};

export const ORDERED_COMMERCIAL_OFFERS: readonly CatalogOfferDefinition[] = [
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
    'Subscription tiers govern platform service permissions and licensed instruments—Atelier ($14/mo) for individual professional use, Patron ($38/mo) for public Proscenium staging, Edit embeds, and small creative houses, and organization licensing for multi-seat teams or bulk automation.',
} as const;

export function isValidCommercialOfferId(candidate: unknown): candidate is CommercialOfferId {
  return typeof candidate === 'string' && candidate in COMMERCIAL_CATALOG;
}

/**
 * Maps either an explicit `offerId` (`atelier_monthly`, `patron_annual`, `spotlight_single_issue`)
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
 * commercial mappings strictly isolated.
 */
export function evaluateCatalogPriceMappings(
  mode: StripeEnvironmentMode,
  env: Record<string, string | undefined>,
  dynamicLookupCache?: ReadonlyMap<string, string>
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

    if (isValidStripePriceId(modeSpecificVal)) {
      mappings.push({
        offerId: offer.offerId,
        stripeLookupKey: offer.stripeLookupKey,
        configuredPriceId: modeSpecificVal,
        source: 'mode_env',
      });
    } else if (isValidStripePriceId(fallbackVal)) {
      mappings.push({
        offerId: offer.offerId,
        stripeLookupKey: offer.stripeLookupKey,
        configuredPriceId: fallbackVal,
        source: 'shared_env',
      });
    } else if (isValidStripePriceId(cachedLookup)) {
      mappings.push({
        offerId: offer.offerId,
        stripeLookupKey: offer.stripeLookupKey,
        configuredPriceId: cachedLookup,
        source: 'stripe_lookup_key',
      });
    } else {
      mappings.push({
        offerId: offer.offerId,
        stripeLookupKey: offer.stripeLookupKey,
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
  dynamicLookupCache?: ReadonlyMap<string, string>
): CatalogOfferDefinition | null {
  if (!stripePriceId) return null;
  const trimmed = stripePriceId.trim();
  for (const offer of ORDERED_COMMERCIAL_OFFERS) {
    const candidates = [
      env[offer.livePriceEnvVar]?.trim(),
      env[offer.testPriceEnvVar]?.trim(),
      env[offer.fallbackPriceEnvVar]?.trim(),
      dynamicLookupCache?.get(offer.stripeLookupKey),
    ].filter(Boolean);
    if (candidates.includes(trimmed)) {
      return offer;
    }
  }
  return null;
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

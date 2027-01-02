export type CreditPackId = 'credits_mini' | 'credits_studio' | 'credits_production';

/**
 * Display unit conversion: 1 Studio Credit = $0.01 USD = 10,000 micros.
 * Keeps member-facing allowances clear without exposing raw provider dollar caps.
 */
export const MICROS_PER_CREDIT = 10_000;

export interface CreditPackDefinition {
  packId: CreditPackId;
  name: string;
  tagline: string;
  priceCents: number;
  currency: 'usd';
  creditMicros: number;
  credits: number;
  badge?: string;
  recommended?: boolean;
  exampleSummary: string;
  livePriceEnvVar: string;
  testPriceEnvVar: string;
}

export const CREDIT_PACKS: readonly CreditPackDefinition[] = [
  {
    packId: 'credits_mini',
    name: 'Mini Boost',
    tagline: 'A quick refill for finishing an issue or testing a new Doll Passport set.',
    priceCents: 600,
    currency: 'usd',
    creditMicros: 3_000_000,
    credits: 300,
    exampleSummary: '~21 hi-res images · ~150 lite renders',
    livePriceEnvVar: 'STRIPE_LIVE_PRICE_CREDITS_MINI',
    testPriceEnvVar: 'STRIPE_TEST_PRICE_CREDITS_MINI',
  },
  {
    packId: 'credits_studio',
    name: 'Studio Pack',
    tagline: 'Built for full seasonal monographs, Darkroom studies, and cover series.',
    priceCents: 1200,
    currency: 'usd',
    creditMicros: 6_500_000,
    credits: 650,
    badge: 'Best Balance',
    recommended: true,
    exampleSummary: '~46 hi-res images · ~325 lite renders',
    livePriceEnvVar: 'STRIPE_LIVE_PRICE_CREDITS_STUDIO',
    testPriceEnvVar: 'STRIPE_TEST_PRICE_CREDITS_STUDIO',
  },
  {
    packId: 'credits_production',
    name: 'Production Pack',
    tagline: 'Extra headroom for heavy image runs, motion trailers, and multi-issue drops.',
    priceCents: 2500,
    currency: 'usd',
    creditMicros: 15_000_000,
    credits: 1500,
    badge: 'Deepest Value',
    exampleSummary: '~107 hi-res images · ~750 lite renders',
    livePriceEnvVar: 'STRIPE_LIVE_PRICE_CREDITS_PRODUCTION',
    testPriceEnvVar: 'STRIPE_TEST_PRICE_CREDITS_PRODUCTION',
  },
];

export const CREDIT_PACK_BY_ID: Record<CreditPackId, CreditPackDefinition> = {
  credits_mini: CREDIT_PACKS[0],
  credits_studio: CREDIT_PACKS[1],
  credits_production: CREDIT_PACKS[2],
};

export function isValidCreditPackId(candidate: unknown): candidate is CreditPackId {
  return typeof candidate === 'string' && candidate in CREDIT_PACK_BY_ID;
}

export function resolveCreditPack(packId: unknown): CreditPackDefinition | null {
  if (!isValidCreditPackId(packId)) return null;
  return CREDIT_PACK_BY_ID[packId];
}

export function microsToCredits(micros: number): number {
  if (!Number.isFinite(micros) || micros <= 0) return 0;
  return Math.floor(micros / MICROS_PER_CREDIT);
}

export function formatCreditsLabel(micros: number): string {
  const credits = microsToCredits(micros);
  return `${credits.toLocaleString()} ${credits === 1 ? 'credit' : 'credits'}`;
}

export function formatPackPriceUsd(priceCents: number): string {
  const dollars = priceCents / 100;
  return Number.isInteger(dollars) ? `$${dollars}` : `$${dollars.toFixed(2)}`;
}

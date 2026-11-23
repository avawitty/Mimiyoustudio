/**
 * LEGACY GRANDFATHERED BILLING LOOKUP TABLE — READ-ONLY
 *
 * Active commercial offers ($5 Entry, $14 Atelier, $38 Patron, $29 Spotlight)
 * live exclusively in `src/data/commercialCatalog.ts` and are enforced by
 * `src/services/stripeCommerceService.ts`.
 *
 * This module is retained strictly so Stripe webhook reconciliation can recognize
 * historical grandfathered subscriptions without mutating or migrating legacy prices
 * (Architecture Decision D104.1). Do NOT wire new checkout flows to `PLANS_CATALOG`.
 */
export const BILLING_CATALOG_ROLE = 'legacy_grandfathered_lookup_only' as const;

export interface PlanBillingDetail {
  planId: 'initiation' | 'optioning' | 'atelier' | 'lab' | 'sovereign';
  displayName: string;
  monthlyAmountCents: number;
  annualAmountCents: number | null;
  monthlyPriceId: string;
  annualPriceId: string | null;
  monthlyEnvVar: string;
  annualEnvVar: string | null;
  monthlyCreditAllowance: number;
  annualCreditAllowance: number | null;
}

export const PLANS_CATALOG: Record<
  'initiation' | 'optioning' | 'atelier' | 'lab' | 'sovereign',
  PlanBillingDetail
> = {
  initiation: {
    planId: 'initiation',
    displayName: 'The Initiation',
    monthlyAmountCents: 1200,
    annualAmountCents: 12000,
    monthlyPriceId: 'price_1TfuI49AUz0q2nVCHuy4k4Sq',
    annualPriceId: 'price_1Tzntj9AUz0q2nVCO66J6Wps',
    monthlyEnvVar: 'STRIPE_LIVE_PRICE_INITIATION_MONTHLY',
    annualEnvVar: 'STRIPE_LIVE_PRICE_INITIATION_ANNUAL',
    monthlyCreditAllowance: 120,
    annualCreditAllowance: 1440,
  },
  optioning: {
    planId: 'optioning',
    displayName: 'The Optioning',
    monthlyAmountCents: 2500,
    annualAmountCents: 25000,
    monthlyPriceId: 'price_1TgUdR9AUz0q2nVC1EoBOgBi',
    annualPriceId: 'price_1Tznti9AUz0q2nVC83IIz3KG',
    monthlyEnvVar: 'STRIPE_LIVE_PRICE_OPTIONING_MONTHLY',
    annualEnvVar: 'STRIPE_LIVE_PRICE_OPTIONING_ANNUAL',
    monthlyCreditAllowance: 300,
    annualCreditAllowance: 3600,
  },
  atelier: {
    planId: 'atelier',
    displayName: 'The Atelier',
    monthlyAmountCents: 4000,
    annualAmountCents: 40000,
    monthlyPriceId: 'price_1TgVQC9AUz0q2nVC5POSYpI7',
    annualPriceId: 'price_1Tznti9AUz0q2nVCo7L96nzL',
    monthlyEnvVar: 'STRIPE_LIVE_PRICE_ATELIER_MONTHLY',
    annualEnvVar: 'STRIPE_LIVE_PRICE_ATELIER_ANNUAL',
    monthlyCreditAllowance: 600,
    annualCreditAllowance: 7200,
  },
  lab: {
    planId: 'lab',
    displayName: 'The Lab',
    monthlyAmountCents: 9900,
    annualAmountCents: 99000,
    monthlyPriceId: 'price_1TfwLC9AUz0q2nVCxNzPtunX',
    annualPriceId: 'price_1Tzntj9AUz0q2nVCsBYJKVze',
    monthlyEnvVar: 'STRIPE_LIVE_PRICE_LAB_MONTHLY',
    annualEnvVar: 'STRIPE_LIVE_PRICE_LAB_ANNUAL',
    monthlyCreditAllowance: 1800,
    annualCreditAllowance: 21600,
  },
  sovereign: {
    planId: 'sovereign',
    displayName: 'The Sovereign',
    monthlyAmountCents: 24900,
    annualAmountCents: null,
    monthlyPriceId: 'price_1TfwyY9AUz0q2nVC6AVQcM7t',
    annualPriceId: null,
    monthlyEnvVar: 'STRIPE_LIVE_PRICE_SOVEREIGN_MONTHLY',
    annualEnvVar: null,
    monthlyCreditAllowance: 5000,
    annualCreditAllowance: null,
  },
};

export function isValidPlanId(candidate: unknown): candidate is keyof typeof PLANS_CATALOG {
  return typeof candidate === 'string' && candidate.trim().toLowerCase() in PLANS_CATALOG;
}

export function resolvePlanBillingDetail(planId: string): PlanBillingDetail | null {
  const clean = planId.trim().toLowerCase();
  return isValidPlanId(clean) ? PLANS_CATALOG[clean] : null;
}

export function resolveStripePriceIdForTierAndCycle(
  planId: string,
  billingInterval: 'month' | 'year',
  env: Record<string, string | undefined> = process.env as Record<string, string | undefined>
): string | null {
  const plan = resolvePlanBillingDetail(planId);
  if (!plan) return null;

  if (billingInterval === 'year') {
    if (!plan.annualPriceId || !plan.annualEnvVar) return null;
    const envVal = env[plan.annualEnvVar]?.trim();
    if (envVal && envVal.startsWith('price_')) return envVal;
    return plan.annualPriceId;
  }

  // Monthly cycle
  const envVal = env[plan.monthlyEnvVar]?.trim();
  if (envVal && envVal.startsWith('price_')) return envVal;
  return plan.monthlyPriceId;
}

export function isPlanPriceActive(
  planId: string,
  billingInterval: 'month' | 'year',
  env: Record<string, string | undefined> = process.env as Record<string, string | undefined>
): boolean {
  const resolvedId = resolveStripePriceIdForTierAndCycle(planId, billingInterval, env);
  if (!resolvedId) return false;
  return (
    resolvedId.startsWith('price_') &&
    !resolvedId.endsWith('...') &&
    !resolvedId.toLowerCase().includes('placeholder')
  );
}

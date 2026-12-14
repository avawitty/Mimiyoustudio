export type PatronagePlanId = 'corps' | 'atelier' | 'patron' | 'spotlight';
export type BillingInterval = 'month' | 'year';

export interface PatronagePlanSpec {
  id: PatronagePlanId;
  code: string;
  name: string;
  tierEmoji?: string;
  kicker: string;
  tagline: string;
  audience: string;
  mode: 'subscription' | 'payment';
  monthlyCents: number;
  annualCents?: number;
  annualMonthlyEquivalentCents?: number;
  annualSavingsPercent?: number;
  oneTimeCents?: number;
  rateLimitPerMinute: number;
  recommended?: boolean;
  highlights: string[];
  deliverables: string;
}

export interface MimiKeyPillar {
  id: 'provenance' | 'proxy' | 'attribution';
  index: string;
  title: string;
  subtitle: string;
  summary: string;
  technicalBasis: string;
}

export const FREE_READER_BASELINE = {
  name: 'Reader & Local Atelier',
  tierEmoji: '👻',
  priceLabel: 'Free',
  summary:
    'Manual journaling, local-first Studio composition, PDF/PNG/9:16 exports, Pocket & Wardrobe archiving, and private/unlisted sharing remain free and decoupled from paid plans.',
  included: [
    'Manual journaling & local Studio drafting with @ specimens and # semantic anchors',
    'Uncapped local Pocket, Wardrobe, PDF/PNG/9:16 exports, and IndexedDB vault backups',
    'Public Field Guide reading and free private or unlisted /z/:slug links',
  ],
} as const;

export const PATRONAGE_PLANS: readonly PatronagePlanSpec[] = [
  {
    id: 'corps',
    code: '01',
    name: 'The Corps',
    tierEmoji: '🕷️',
    kicker: 'Cultural Participant · Collectors & Observers',
    tagline:
      'A society of collectors, observers and cultural intermediaries. Collect selectively. Connect deliberately. Circulate meaningfully.',
    audience:
      'For collectors, observers, and cultural intermediaries establishing an aesthetic identity and linking cultural references in Mimi’s living network.',
    mode: 'subscription',
    monthlyCents: 500, // $5.00 / month
    annualCents: 4700, // $47.00 / year ($3.92/mo, ~22% savings)
    annualMonthlyEquivalentCents: 392,
    annualSavingsPercent: 22,
    rateLimitPerMinute: 35,
    highlights: [
      'Establish and refine your evolving aesthetic identity inside Mimi’s living network',
      'Connect cultural references across Scry discovery, Pocket specimens, and Studio notes',
      'Expanded managed Studio & Scry monthly synthesis allowance above the free baseline',
      'Participate in living network circulation and Clique reference exchanges',
    ],
    deliverables: 'Cultural participant access · 35 req/min Studio & Scry allowance',
  },
  {
    id: 'atelier',
    code: '02',
    name: 'Atelier Membership',
    tierEmoji: '👻',
    kicker: 'Individual Creative & Commercial Practice',
    tagline:
      'Sustained research synthesis, cross-device archive permanence, personalized Darkroom treatments, and individual professional deliverables.',
    audience:
      'For independent writers, researchers, designers, and freelancers using Mimi for personal work or individual commercial client projects within tier limits.',
    mode: 'subscription',
    monthlyCents: 1400, // $14.00 / month
    annualCents: 13300, // $133.00 / year ($11.08/mo, ~21% savings)
    annualMonthlyEquivalentCents: 1108,
    annualSavingsPercent: 21,
    rateLimitPerMinute: 60,
    highlights: [
      'Everything in The Corps plus individual commercial & client use of eligible outputs within tier limits',
      'Autonomous Deep Research agent — multi-step live web investigations with cited provenance & collaborative planning',
      'Foundry Editable Layers — generate layered vector SVG plates (toggle layers, edit text live, restyle Chromatic Themes) and transparent PNG cutouts',
      'Cross-device Cloud Archive sync & custom Darkroom film recipes usable across every issue',
      'Personal Mimi Key (mimi_sov_...) for provenance & metered Studio access (or bring your own Gemini key anytime)',
    ],
    deliverables: 'Deep Research · Editable SVG & Cutouts · Cloud Archive · 60 req/min allowance',
  },
  {
    id: 'patron',
    code: '03',
    name: 'Proscenium Patron & House',
    tierEmoji: '🦢',
    kicker: 'Highest Tier · Publishers, Curators & Small Studios',
    tagline:
      'Public exhibition staging, Deep Research Max, raster layer decomposition, contextualized Edit embeds, and small studio operations.',
    audience:
      'For editors, stylists, and small creative studios publishing public issues and syndicated object selections (multi-seat teams require organization licensing).',
    mode: 'subscription',
    monthlyCents: 3800, // $38.00 / month
    annualCents: 36000, // $360.00 / year ($30/mo, ~21% savings)
    annualMonthlyEquivalentCents: 3000,
    annualSavingsPercent: 21,
    rateLimitPerMinute: 120,
    recommended: true,
    highlights: [
      'Everything in Atelier plus small creative house operations & syndication rights',
      'Deep Research Max — maximum-depth autonomous synthesis for flagship monographs & editorial dossiers',
      'Raster Layer Decomposition — split photographs & cover artwork into editable background + transparent foreground layers',
      '1 Monthly Highlighted Proscenium Edition staged in the public exhibition feed (30-day run) & The Edit commerce embeds',
      'Verified Mimi Key attribution stamps (?mimi_ref=...) & multi-capsule Brand calibration profiles',
    ],
    deliverables: 'Deep Research Max · Layer Decomposition · 1 Proscenium Feature · 120 req/min',
  },
  {
    id: 'spotlight',
    code: '04',
    name: 'Highlighted Proscenium Edition',
    kicker: 'Single-Issue Pass · No Subscription Required',
    tagline: 'Stage a standalone monograph, special report, or curated Edit capsule on The Proscenium.',
    audience: 'Ideal when launching a single essay, seasonal lookbook, or annotated gift guide without recurring billing.',
    mode: 'payment',
    monthlyCents: 0,
    oneTimeCents: 2900, // $29.00 one-time pass
    rateLimitPerMinute: 60,
    highlights: [
      'Featured placement on The Proscenium Stage & Circulation directory for 30 days',
      'Permanent canonical /z/:slug monograph hosting and downloadable reader edition',
      'Optional The Edit companion card with transparent curator & affiliate commentary disclosure',
      'Bound to your Mimi Key digest so authorship and referral attribution stay attached to you',
    ],
    deliverables: 'One-time edition pass · Permanent canonical archive link',
  },
] as const;

export const MIMI_KEY_PILLARS: readonly MimiKeyPillar[] = [
  {
    id: 'provenance',
    index: '01',
    title: 'Account-Bound Provenance Digest',
    subtitle: 'Ties published monographs, recipes, and curatorial stances back to your Mimi identity.',
    summary:
      'When you issue a Mimi Key (prefixed mimi_sov_), the full secret is shown once and only its SHA-256 cryptographic digest and short prefix are stored. Every bound edition, exported dossier, or syndicated embed can verify your authorship without exposing private credentials.',
    technicalBasis: 'Web Crypto 256-bit entropy · SHA-256 non-reversible keyHash · Instant per-key revocation',
  },
  {
    id: 'proxy',
    index: '02',
    title: 'Server-Proxied Studio Entitlement',
    subtitle: 'Scoped access to Mimi’s curatorial endpoints—never a raw cloud console key.',
    summary:
      'Your Mimi Key is native to Mimi.you. It authenticates requests through Mimi’s own server-side curatorial proxy (Studio composition, Scry lineage research, and Darkroom analysis) under scoped permissions and rate limits, rather than asking you to paste or manage third-party developer keys in the browser.',
    technicalBasis: 'Server-side /api/* proxy enforcement · Scoped studio:compose, scry:discover, darkroom:read',
  },
  {
    id: 'attribution',
    index: '03',
    title: 'Editorial & Affiliate Commentary Attribution',
    subtitle: 'Transparent curator referral stamps for The Edit and Highlighted Proscenium pieces.',
    summary:
      'In The Edit and Proscenium, object recommendations keep verifiable material specifications strictly separate from your personal critical commentary. Your Mimi Key prefix generates a clean attribution token (?mimi_ref=...) so external embeds, newsletters, and partner storefronts credit your curation.',
    technicalBasis: 'Deterministic curator ref parameter · Fact vs. commentary separation · Portable embed attribution',
  },
] as const;

export interface EditorialPaymentNote {
  id: 'why-patronage' | 'which-path' | 'editorial-fulfillment' | 'self-service-portal';
  index: string;
  title: string;
  summary: string;
  detail: string;
}

export const EDITORIAL_PAYMENT_COMMENTARY = {
  leadThesis:
    'Independent cultural tools stay honest when readers know what remains free, what sustains deep research compute, and why paid staging never bypasses editorial integrity.',
  comparisonSummary:
    'Join The Corps 🕷️ ($5/mo · $47/yr) for aesthetic identity & cultural reference linking, Atelier 👻 ($14/mo · $133/yr) for sustained research monographs and cloud archives, Proscenium Patron 🦢 ($38/mo · $360/yr) for public exhibitions and annotated Edit embeds, or a Highlighted Proscenium Edition ($29 once) for a standalone 30-day feature.',
  notes: [
    {
      id: 'why-patronage',
      index: '01',
      title: 'Why Patronage Sustains the Instrument',
      summary: 'Reader-funded compute replaces ad feeds while keeping personal creation open.',
      detail:
        'Manual journaling, local Studio drafting, PDF/PNG/9:16 exports, Pocket filing, and private/unlisted sharing remain free forever. You retain your rights in personal journals, uploads, and original material you provide; as between Mimi and you, Mimi claims no ownership of eligible user-created outputs, and subject to applicable law, third-party rights, and service terms, you may commercialize eligible outputs within your plan permissions. Paid tiers govern access to Mimi’s platform services and licensed features—The Corps ($5/mo) for collectors and cultural intermediaries, Atelier ($14/mo) for individual professional use, Patron ($38/mo) for public Proscenium exhibitions, The Edit embeds, and small studios, and organization licensing for multi-seat teams or bulk automation—rather than restricting independently owned user content.',
    },
    {
      id: 'which-path',
      index: '02',
      title: 'Membership vs. Highlighted Proscenium Edition',
      summary: 'Not every writer or house needs another monthly subscription.',
      detail:
        'Collectors and cultural observers begin in The Corps ($5/mo · $47/yr), while practitioners building a continuous archive choose Atelier ($14/mo · $133/yr) or Proscenium Patron ($38/mo · $360/yr). Authors launching a seasonal lookbook, special report, or gift guide can reserve a standalone $29 Highlighted Proscenium Edition—receiving 30 days on The Proscenium Stage plus a permanent /z/:slug reader link without recurring billing.',
    },
    {
      id: 'editorial-fulfillment',
      index: '03',
      title: 'Editorial Review & Scheduled Staging',
      summary: 'Checkout reserves your feature slot; editorial review governs public release.',
      detail:
        'Payment and publication remain distinct. Recurring memberships unlock Corps, Studio, Cloud Stand, and Mimi Key privileges once your billing is confirmed, while Highlighted Proscenium Editions reserve a 30-day Proscenium placement that goes live only after you submit a bound issue for curatorial review.',
    },
    {
      id: 'self-service-portal',
      index: '04',
      title: 'Flexible Billing & Receipts',
      summary: 'Switch cadences, update payment methods, download invoices, or cancel anytime.',
      detail:
        'Manage your active plan directly from the Customer Billing Portal in your Identity Vault—whether switching between monthly and annual billing, downloading receipts for studio accounting, or canceling at period end.',
    },
  ] as readonly EditorialPaymentNote[],
} as const;

export function getPatronagePlanById(planId: string): PatronagePlanSpec | undefined {
  return PATRONAGE_PLANS.find((plan) => plan.id === planId);
}

export function formatUsdWholeOrCents(cents: number): string {
  const dollars = cents / 100;
  return Number.isInteger(dollars) ? `$${dollars}` : `$${dollars.toFixed(2)}`;
}

export function resolvePlanDisplayPricing(
  plan: PatronagePlanSpec,
  interval: BillingInterval
): {
  primaryPrice: string;
  cadenceLabel: string;
  billingSubtext: string;
  unitAmountCents: number;
} {
  if (plan.mode === 'payment') {
    const cents = plan.oneTimeCents ?? 2900;
    return {
      primaryPrice: formatUsdWholeOrCents(cents),
      cadenceLabel: 'one-time pass',
      billingSubtext: 'Single issue placement · No recurring charge',
      unitAmountCents: cents,
    };
  }

  if (interval === 'year' && plan.annualCents && plan.annualMonthlyEquivalentCents) {
    const savingsPct = plan.annualSavingsPercent ?? 21;
    return {
      primaryPrice: formatUsdWholeOrCents(plan.annualMonthlyEquivalentCents),
      cadenceLabel: '/ mo',
      billingSubtext: `${formatUsdWholeOrCents(plan.annualCents)} billed annually · Save ${savingsPct}%`,
      unitAmountCents: plan.annualCents,
    };
  }

  return {
    primaryPrice: formatUsdWholeOrCents(plan.monthlyCents),
    cadenceLabel: '/ mo',
    billingSubtext: 'Billed monthly · Cancel anytime',
    unitAmountCents: plan.monthlyCents,
  };
}

export function resolveStripeCheckoutSpec(
  planId: string,
  interval: BillingInterval = 'month'
): {
  planId: PatronagePlanId;
  mode: 'subscription' | 'payment';
  productName: string;
  productDescription: string;
  unitAmount: number;
  recurringInterval?: BillingInterval;
} | null {
  const plan = getPatronagePlanById(planId);
  if (!plan) return null;

  if (plan.mode === 'payment') {
    return {
      planId: plan.id,
      mode: 'payment',
      productName: `Mimi.you — ${plan.name}`,
      productDescription: plan.tagline,
      unitAmount: plan.oneTimeCents ?? 2900,
    };
  }

  const normalizedInterval: BillingInterval = interval === 'year' ? 'year' : 'month';
  const unitAmount =
    normalizedInterval === 'year' && plan.annualCents ? plan.annualCents : plan.monthlyCents;

  return {
    planId: plan.id,
    mode: 'subscription',
    productName: `Mimi.you — ${plan.name} (${normalizedInterval === 'year' ? 'Annual' : 'Monthly'})`,
    productDescription: plan.tagline,
    unitAmount,
    recurringInterval: normalizedInterval,
  };
}

export function buildMimiAttributionParam(
  keyPrefix?: string | null,
  curatorHandle?: string | null
): {
  refCode: string;
  querySample: string;
} {
  const cleanHandle = (curatorHandle || 'curator')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 24) || 'curator';

  const rawToken = (keyPrefix || '')
    .trim()
    .replace(/^mimi_sov_/, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(0, 8)
    .toLowerCase();

  const suffix = rawToken || 'sov01';
  const refCode = `${cleanHandle}.${suffix}`;
  return {
    refCode,
    querySample: `?mimi_ref=${refCode}`,
  };
}

export function isLiveOrTestStripeSecretConfigured(secretKey?: string | null): {
  configured: boolean;
  mode: 'live' | 'test' | 'unconfigured';
} {
  const trimmed = (secretKey || '').trim();
  if (
    !trimmed ||
    trimmed === 'sk_test_mock_secret_key_for_dev' ||
    trimmed === 'rk_live_...' ||
    trimmed === 'sk_live_...' ||
    trimmed === 'sk_test_...' ||
    trimmed.endsWith('...')
  ) {
    return { configured: false, mode: 'unconfigured' };
  }

  if (trimmed.startsWith('sk_live_') || trimmed.startsWith('rk_live_')) {
    return { configured: true, mode: 'live' };
  }

  if (trimmed.startsWith('sk_test_') || trimmed.startsWith('rk_test_')) {
    return { configured: true, mode: 'test' };
  }

  return { configured: false, mode: 'unconfigured' };
}

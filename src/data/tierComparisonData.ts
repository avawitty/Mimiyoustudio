/**
 * Single source of truth for Atelier vs. Proscenium Patron generation limits
 * and output capacity estimates. Kept aligned with `resolveTierBudgetPolicy` and
 * `MODEL_PRICING_MICROS` in `src/services/aiAccessControl.ts` (1 credit = $0.01 = 10,000 micros).
 */

export interface TierLimitProfile {
  tierId: 'atelier' | 'patron';
  name: string;
  shortName: string;
  emoji: string;
  monthlyCredits: number;
  dailyCredits: number;
  dailyRequests: number;
  requestsPerMinute: number;
  maxConcurrent: number;
  deepResearchLabel: string;
  deepThinkEnabled: boolean;
  searchGrounding: boolean;
  monthlySpotlightSlots: number;
  tagline: string;
  idealFor: string;
}

export const TIER_LIMIT_PROFILES: Record<'atelier' | 'patron', TierLimitProfile> = {
  atelier: {
    tierId: 'atelier',
    name: 'Atelier Membership',
    shortName: 'Atelier',
    emoji: '👻',
    monthlyCredits: 400,
    dailyCredits: 200,
    dailyRequests: 400,
    requestsPerMinute: 45,
    maxConcurrent: 3,
    deepResearchLabel: 'Deep Research',
    deepThinkEnabled: true,
    searchGrounding: true,
    monthlySpotlightSlots: 0,
    tagline: 'Sustained solo research, editable vector plates, and individual client work.',
    idealFor: 'Independent writers, researchers, designers, and solo creators.',
  },
  patron: {
    tierId: 'patron',
    name: 'Proscenium Patron & House',
    shortName: 'Patron',
    emoji: '🦢',
    monthlyCredits: 900,
    dailyCredits: 300,
    dailyRequests: 1000,
    requestsPerMinute: 90,
    maxConcurrent: 5,
    deepResearchLabel: 'Deep Research Max',
    deepThinkEnabled: true,
    searchGrounding: true,
    monthlySpotlightSlots: 1,
    tagline: 'High-volume production, raster decomposition, public exhibitions, and small studios.',
    idealFor: 'Publishers, stylists, creative houses, and frequent multi-issue creators.',
  },
};

/**
 * Exact credit costs per unit derived from `MODEL_PRICING_MICROS` (1 credit = $0.01 = 10,000 micros).
 */
export const UNIT_CREDIT_COSTS = {
  liteRender: 2,          // gemini-3.1-flash-lite-image ($0.02)
  standardRender: 6.7,    // gemini-nano-banana-2.1 ($0.067)
  hiResLayerPlate: 14,    // gemini-nano-banana-3 ($0.14)
  zineTrailer5s: 25,      // gemini-omni-1.2-flash ($0.25)
  soundtrackClip: 4,      // lyria-3-clip-preview ($0.04)
  narrationRequest: 0.3,  // gemini-3.8-flash-lite-tts ($0.003)
} as const;

export interface ComparisonMetricRow {
  id: string;
  label: string;
  detail?: string;
  atelier: string;
  patron: string;
  patronAdvantage?: string;
}

export interface ComparisonSection {
  id: string;
  index: string;
  title: string;
  subtitle: string;
  rows: ComparisonMetricRow[];
}

export function estimateMonthlyOutputs(monthlyCredits: number, unitCost: number): number {
  if (!Number.isFinite(monthlyCredits) || !Number.isFinite(unitCost) || unitCost <= 0) return 0;
  return Math.floor(monthlyCredits / unitCost);
}

export function estimateDailyOutputs(dailyCredits: number, unitCost: number): number {
  if (!Number.isFinite(dailyCredits) || !Number.isFinite(unitCost) || unitCost <= 0) return 0;
  return Math.floor(dailyCredits / unitCost);
}

const atelier = TIER_LIMIT_PROFILES.atelier;
const patron = TIER_LIMIT_PROFILES.patron;

export const ATELIER_VS_PATRON_SECTIONS: readonly ComparisonSection[] = [
  {
    id: 'credits-and-pace',
    index: '01',
    title: 'Generation Limits & Pacing',
    subtitle: 'Exact monthly and daily allowances enforced automatically across studio endpoints.',
    rows: [
      {
        id: 'monthly-credits',
        label: 'Monthly Studio Credits',
        detail: 'Resets each UTC calendar month. 1 credit = $0.01 of compute.',
        atelier: `${atelier.monthlyCredits.toLocaleString()} credits / mo`,
        patron: `${patron.monthlyCredits.toLocaleString()} credits / mo`,
        patronAdvantage: '2.25× more',
      },
      {
        id: 'daily-credits',
        label: 'Daily Pace Cap',
        detail: 'Prevents accidentally burning your full month in one session.',
        atelier: `${atelier.dailyCredits.toLocaleString()} credits / day`,
        patron: `${patron.dailyCredits.toLocaleString()} credits / day`,
        patronAdvantage: '1.5× faster pace',
      },
      {
        id: 'daily-requests',
        label: 'Daily Request Cap',
        detail: 'Total AI-assisted calls per UTC day across Studio, Scry, and Darkroom.',
        atelier: `${atelier.dailyRequests.toLocaleString()} req / day`,
        patron: `${patron.dailyRequests.toLocaleString()} req / day`,
        patronAdvantage: '2.5× capacity',
      },
      {
        id: 'rate-concurrency',
        label: 'Throughput & Concurrency',
        detail: 'Simultaneous generations and per-minute burst ceiling.',
        atelier: `${atelier.requestsPerMinute} req/min · ${atelier.maxConcurrent} parallel`,
        patron: `${patron.requestsPerMinute} req/min · ${patron.maxConcurrent} parallel`,
        patronAdvantage: '2× throughput',
      },
      {
        id: 'research-mode',
        label: 'Deep Research & Reasoning',
        detail: 'Multi-step live web investigations and Deep Think synthesis.',
        atelier: 'Deep Research + Deep Think',
        patron: 'Deep Research Max + Deep Think',
      },
      {
        id: 'search-grounding',
        label: 'Live Web Search Grounding',
        detail: 'Verifiable citation lookup during synthesis.',
        atelier: 'Included',
        patron: 'Included',
      },
      {
        id: 'top-up-packs',
        label: 'Non-Expiring Credit Top-Ups',
        detail: 'One-time packs spent only after your monthly allowance is used.',
        atelier: 'Available anytime',
        patron: 'Available anytime',
      },
    ],
  },
  {
    id: 'output-capacity',
    index: '02',
    title: 'Approximate Monthly Output Capacity',
    subtitle: 'Calculated as if your full monthly credit pool went to one format. Mixed workflows share the same balance.',
    rows: [
      {
        id: 'lite-renders',
        label: 'Lite Doll Passport Renders',
        detail: `${UNIT_CREDIT_COSTS.liteRender} credits per render`,
        atelier: `~${estimateMonthlyOutputs(atelier.monthlyCredits, UNIT_CREDIT_COSTS.liteRender)} / mo (${estimateDailyOutputs(atelier.dailyCredits, UNIT_CREDIT_COSTS.liteRender)} / day)`,
        patron: `~${estimateMonthlyOutputs(patron.monthlyCredits, UNIT_CREDIT_COSTS.liteRender)} / mo (${estimateDailyOutputs(patron.dailyCredits, UNIT_CREDIT_COSTS.liteRender)} / day)`,
      },
      {
        id: 'standard-renders',
        label: 'Standard Editorial Plates',
        detail: `~${UNIT_CREDIT_COSTS.standardRender} credits per plate`,
        atelier: `~${estimateMonthlyOutputs(atelier.monthlyCredits, UNIT_CREDIT_COSTS.standardRender)} / mo (${estimateDailyOutputs(atelier.dailyCredits, UNIT_CREDIT_COSTS.standardRender)} / day)`,
        patron: `~${estimateMonthlyOutputs(patron.monthlyCredits, UNIT_CREDIT_COSTS.standardRender)} / mo (${estimateDailyOutputs(patron.dailyCredits, UNIT_CREDIT_COSTS.standardRender)} / day)`,
      },
      {
        id: 'hires-layers',
        label: 'Hi-Res & Foundry Layer Plates',
        detail: `${UNIT_CREDIT_COSTS.hiResLayerPlate} credits per plate`,
        atelier: `~${estimateMonthlyOutputs(atelier.monthlyCredits, UNIT_CREDIT_COSTS.hiResLayerPlate)} / mo (${estimateDailyOutputs(atelier.dailyCredits, UNIT_CREDIT_COSTS.hiResLayerPlate)} / day)`,
        patron: `~${estimateMonthlyOutputs(patron.monthlyCredits, UNIT_CREDIT_COSTS.hiResLayerPlate)} / mo (${estimateDailyOutputs(patron.dailyCredits, UNIT_CREDIT_COSTS.hiResLayerPlate)} / day)`,
      },
      {
        id: 'zine-trailers',
        label: '5-Second Zine Trailers',
        detail: `${UNIT_CREDIT_COSTS.zineTrailer5s} credits per 5s clip`,
        atelier: `~${estimateMonthlyOutputs(atelier.monthlyCredits, UNIT_CREDIT_COSTS.zineTrailer5s)} / mo (${estimateDailyOutputs(atelier.dailyCredits, UNIT_CREDIT_COSTS.zineTrailer5s)} / day)`,
        patron: `~${estimateMonthlyOutputs(patron.monthlyCredits, UNIT_CREDIT_COSTS.zineTrailer5s)} / mo (${estimateDailyOutputs(patron.dailyCredits, UNIT_CREDIT_COSTS.zineTrailer5s)} / day)`,
      },
      {
        id: 'soundtrack-clips',
        label: 'Lyria Soundtrack Clips',
        detail: `${UNIT_CREDIT_COSTS.soundtrackClip} credits per clip`,
        atelier: `~${estimateMonthlyOutputs(atelier.monthlyCredits, UNIT_CREDIT_COSTS.soundtrackClip)} / mo (${estimateDailyOutputs(atelier.dailyCredits, UNIT_CREDIT_COSTS.soundtrackClip)} / day)`,
        patron: `~${estimateMonthlyOutputs(patron.monthlyCredits, UNIT_CREDIT_COSTS.soundtrackClip)} / mo (${estimateDailyOutputs(patron.dailyCredits, UNIT_CREDIT_COSTS.soundtrackClip)} / day)`,
      },
    ],
  },
  {
    id: 'creative-and-rights',
    index: '03',
    title: 'Studio Tools, Publishing & Rights',
    subtitle: 'Workflow unlocks and licensing permissions beyond raw generation volume.',
    rows: [
      {
        id: 'editable-svg',
        label: 'Editable SVG & PNG Cutouts',
        detail: 'Layered vector plates and transparent subject cutouts.',
        atelier: 'Included',
        patron: 'Included',
      },
      {
        id: 'raster-decomposition',
        label: 'Raster Layer Decomposition',
        detail: 'Split photographs and cover art into background + foreground layers.',
        atelier: 'Not included',
        patron: 'Included',
      },
      {
        id: 'proscenium-stage',
        label: 'Highlighted Proscenium Edition',
        detail: '30-day featured slot on The Proscenium Stage ($29 value standalone).',
        atelier: 'Purchase separately ($29)',
        patron: '1 included every month',
      },
      {
        id: 'the-edit-embeds',
        label: 'The Edit Commerce Embeds',
        detail: 'Contextualized object capsules with verified ?mimi_ref= attribution.',
        atelier: 'Not included',
        patron: 'Included',
      },
      {
        id: 'multi-capsule',
        label: 'Multi-Capsule House Profiles',
        detail: 'Separate brand and seasonal calibration profiles.',
        atelier: 'Single profile',
        patron: 'Included',
      },
      {
        id: 'commercial-rights',
        label: 'Commercial & Client Practice',
        detail: 'Subject to applicable law, third-party rights, and upstream AI terms.',
        atelier: 'Individual & solo client work',
        patron: 'Small studio & syndication',
      },
    ],
  },
];

export interface WorkloadPreset {
  id: 'balanced' | 'lookbook' | 'motion' | 'research';
  label: string;
  description: string;
  liteRenders: number;
  standardRenders: number;
  hiResPlates: number;
  trailers5s: number;
  soundtracks: number;
}

export const WORKLOAD_PRESETS: readonly WorkloadPreset[] = [
  {
    id: 'balanced',
    label: 'Monthly Issue',
    description: '1 curated monograph with Doll Passport portraits, cover plates, and 2 trailers.',
    liteRenders: 45,
    standardRenders: 18,
    hiResPlates: 6,
    trailers5s: 2,
    soundtracks: 4,
  },
  {
    id: 'lookbook',
    label: 'Visual Lookbook',
    description: 'Image-heavy seasonal casting with multiple Passport iterations and hi-res plates.',
    liteRenders: 120,
    standardRenders: 45,
    hiResPlates: 18,
    trailers5s: 2,
    soundtracks: 2,
  },
  {
    id: 'motion',
    label: 'Trailers & Sound',
    description: 'Motion-first publishing with frequent 5s zine trailers and soundtrack cues.',
    liteRenders: 30,
    standardRenders: 15,
    hiResPlates: 8,
    trailers5s: 12,
    soundtracks: 15,
  },
  {
    id: 'research',
    label: 'Essay & Research',
    description: 'Lighter visual plates paired with Deep Research monographs and cutouts.',
    liteRenders: 25,
    standardRenders: 10,
    hiResPlates: 8,
    trailers5s: 1,
    soundtracks: 2,
  },
];

export function calculateWorkloadCredits(preset: Pick<WorkloadPreset, 'liteRenders' | 'standardRenders' | 'hiResPlates' | 'trailers5s' | 'soundtracks'>): number {
  const total =
    preset.liteRenders * UNIT_CREDIT_COSTS.liteRender +
    preset.standardRenders * UNIT_CREDIT_COSTS.standardRender +
    preset.hiResPlates * UNIT_CREDIT_COSTS.hiResLayerPlate +
    preset.trailers5s * UNIT_CREDIT_COSTS.zineTrailer5s +
    preset.soundtracks * UNIT_CREDIT_COSTS.soundtrackClip;
  return Math.ceil(total);
}

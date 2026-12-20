/**
 * Pure fortune-slip oracle engine inspired by traditional Asian red-cellophane
 * curling fortune fish (mimi.fish / omikuji).
 * Produces tactile curl postures, poetic omens, and ready-to-compose Studio seeds.
 */

export type FortuneCurlPosture =
  | 'head_curl'
  | 'tail_curl'
  | 'both_curl'
  | 'full_roll'
  | 'turn_over'
  | 'still_water';

export interface FortuneSlipReading {
  id: string;
  slipNumber: string;
  posture: FortuneCurlPosture;
  postureLabel: string;
  temperament: string;
  omen: string;
  editorialSeed: string;
  suggestedTone: string;
  coverSubtitleHint: string;
  materialNote: string;
}

export const FORTUNE_SLIP_CATALOG: readonly FortuneSlipReading[] = [
  {
    id: 'slip_01_both_curl',
    slipNumber: 'NO. 01 · 大吉',
    posture: 'both_curl',
    postureLabel: 'Head & Tail Curl',
    temperament: 'Passionate Inquiry',
    omen: 'Two edges lift toward one another in the warmth of your palm — an unfinished obsession is ready to become a physical monograph.',
    editorialSeed:
      'An archival monograph on the quiet objects people keep beside their bed at night, tracing why small domestic talismans outlast loud monuments.',
    suggestedTone: 'Chic',
    coverSubtitleHint: 'Notes on Domestic Talismans & Quiet Devotion',
    materialNote: 'Uncoated cotton rag · vermilion seal ink',
  },
  {
    id: 'slip_02_head_curl',
    slipNumber: 'NO. 02 · 中吉',
    posture: 'head_curl',
    postureLabel: 'Moving Head',
    temperament: 'Restless Curiosity',
    omen: 'Only the head rises first — look slightly off-axis from what everyone else is watching; the real story is hiding in the margin.',
    editorialSeed:
      'A field study of overlooked architectural thresholds—stairwells, rain awnings, and lobby mirrors—where strangers briefly compose themselves.',
    suggestedTone: 'Editorial',
    coverSubtitleHint: 'Threshold Studies & Minor Architecture',
    materialNote: 'Warm limestone paper · silver halide print',
  },
  {
    id: 'slip_03_tail_curl',
    slipNumber: 'NO. 03 · 小吉',
    posture: 'tail_curl',
    postureLabel: 'Lifting Tail',
    temperament: 'Unfinished Echo',
    omen: 'The tail curls upward like a footnote remembering the past — bring one old memory forward and dress it in present-day light.',
    editorialSeed:
      'An intimate visual essay on heirloom garments, faded receipts, and inherited taste—how an aesthetic travels across generations without permission.',
    suggestedTone: 'Poetic',
    coverSubtitleHint: 'Inherited Taste & Afterimages',
    materialNote: 'Linen-bound folio · sepia wash',
  },
  {
    id: 'slip_04_full_roll',
    slipNumber: 'NO. 04 · 吉',
    posture: 'full_roll',
    postureLabel: 'Full Cellophane Roll',
    temperament: 'Sovereign Shift',
    omen: 'The whole slip curls into a tight scroll — stop hedging between two directions and commit to the sharpest silhouette in the room.',
    editorialSeed:
      'A manifesto zine on creative restraint: why cutting half the ornaments makes a room, a wardrobe, or a sentence unmistakable.',
    suggestedTone: 'Chic',
    coverSubtitleHint: 'On Sharp Silhouettes & Radical Subtraction',
    materialNote: 'Heavy porcelain stock · deep carbon ink',
  },
  {
    id: 'slip_05_turn_over',
    slipNumber: 'NO. 05 · 転',
    posture: 'turn_over',
    postureLabel: 'Sudden Flip',
    temperament: 'Creative Rupture',
    omen: 'The fish turns cleanly onto its reverse side — invert your usual vantage point and treat the accidental draft as the cover plate.',
    editorialSeed:
      'A nocturnal visual diary of cities between 2 AM and dawn, photographing vending-machine light, wet asphalt, and solitary night-shift rituals.',
    suggestedTone: 'Cryptic',
    coverSubtitleHint: 'Nocturnes Between Two & Five AM',
    materialNote: 'Lead-grain darkroom negative · sodium glow',
  },
  {
    id: 'slip_06_still_water',
    slipNumber: 'NO. 06 · 静',
    posture: 'still_water',
    postureLabel: 'Still on the Palm',
    temperament: 'Unhurried Clarity',
    omen: 'The cellophane lies calm and translucent — nothing needs to be forced today; observe texture, weather, and cadence until the frame speaks.',
    editorialSeed:
      'A slow botanical and culinary sketchbook dedicated to tea steam, stoneware glazes, citrus peel, and the choreography of an unhurried afternoon.',
    suggestedTone: 'Academic',
    coverSubtitleHint: 'Ceramics, Steam & Unhurried Hours',
    materialNote: 'Mulberry tissue · botanical mineral pigment',
  },
];

const PENDING_FORTUNE_SEED_KEY = 'mimi_pending_fortune_seed_v1';

export interface PendingFortuneSeed {
  prompt: string;
  suggestedTone?: string;
  coverSubtitleHint?: string;
  slipNumber?: string;
  postureLabel?: string;
  source?: 'studio_ritual' | 'published_zine_cta';
  createdAt: number;
}

/**
 * Draws a fortune slip reading, avoiding immediate repeats when `previousId` is provided.
 */
export function drawFortuneSlipReading(options?: {
  previousId?: string | null;
  seedNumber?: number;
}): FortuneSlipReading {
  const candidates = options?.previousId
    ? FORTUNE_SLIP_CATALOG.filter((item) => item.id !== options.previousId)
    : [...FORTUNE_SLIP_CATALOG];

  const pool = candidates.length > 0 ? candidates : [...FORTUNE_SLIP_CATALOG];
  const raw =
    typeof options?.seedNumber === 'number' && Number.isFinite(options.seedNumber)
      ? Math.abs(Math.floor(options.seedNumber))
      : Math.floor(Math.random() * pool.length);

  return pool[raw % pool.length];
}

/**
 * Persists a drawn fortune seed in sessionStorage so visitors clicking from a
 * shared Published Zine Reader arrive in Studio with their prompt pre-loaded.
 */
export function savePendingFortuneSeed(seed: PendingFortuneSeed): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(PENDING_FORTUNE_SEED_KEY, JSON.stringify(seed));
  } catch {
    // Ignore storage quota / private-browsing errors
  }
}

/**
 * Reads and clears any pending fortune seed handoff when InputStudio mounts.
 */
export function consumePendingFortuneSeed(): PendingFortuneSeed | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(PENDING_FORTUNE_SEED_KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(PENDING_FORTUNE_SEED_KEY);
    const parsed = JSON.parse(raw) as Partial<PendingFortuneSeed>;
    if (!parsed || typeof parsed.prompt !== 'string' || !parsed.prompt.trim()) {
      return null;
    }
    return {
      prompt: parsed.prompt.trim(),
      suggestedTone: typeof parsed.suggestedTone === 'string' ? parsed.suggestedTone : undefined,
      coverSubtitleHint:
        typeof parsed.coverSubtitleHint === 'string' ? parsed.coverSubtitleHint : undefined,
      slipNumber: typeof parsed.slipNumber === 'string' ? parsed.slipNumber : undefined,
      postureLabel: typeof parsed.postureLabel === 'string' ? parsed.postureLabel : undefined,
      source: parsed.source,
      createdAt: typeof parsed.createdAt === 'number' ? parsed.createdAt : Date.now(),
    };
  } catch {
    return null;
  }
}

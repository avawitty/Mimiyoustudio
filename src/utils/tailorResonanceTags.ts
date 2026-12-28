export type TailorResonanceTagId =
  | 'archival'
  | 'cinematic'
  | 'minimal'
  | 'editorial'
  | 'tactile'
  | 'experimental'
  | 'chromatic'
  | 'monochrome';

export interface TailorResonanceTagDefinition {
  id: TailorResonanceTagId;
  label: string;
  keywords: ReadonlyArray<string>;
}

/**
 * Curated resonance tag taxonomy shared across all `.tailor-chamber-grid`
 * profile card collections.
 */
export const TAILOR_RESONANCE_TAG_DEFS: ReadonlyArray<TailorResonanceTagDefinition> = [
  {
    id: 'cinematic',
    label: 'Cinematic',
    keywords: [
      'cinematic',
      'cinema',
      'film',
      '35mm',
      'halide',
      'widescreen',
      'dramatic',
      'luminous',
      'twilight',
      'noir',
      'chiaroscuro',
      'shadow',
      'moody',
      'full-bleed',
      'gallery-plate',
      'gallery plate',
      'aperture',
      'dusk',
      'glow',
      'atmosphere',
      'contrast',
      'gradient',
      'theatrical',
      'frame',
    ],
  },
  {
    id: 'minimal',
    label: 'Minimal',
    keywords: [
      'minimal',
      'quiet',
      'restrained',
      'sparse',
      'clean',
      'pure',
      'silence',
      'neutral',
      'calm',
      'austere',
      'balanced',
      'generous',
      'airy',
      'crisp',
      'measured',
      'disciplined',
      'subtle',
      'whitespace',
      'still',
    ],
  },
  {
    id: 'archival',
    label: 'Archival',
    keywords: [
      'archival',
      'archive',
      'monograph',
      'cotton rag',
      'rag',
      'museum',
      'catalog',
      'catalogue',
      'specimen',
      'proof',
      'heritage',
      'patina',
      'lineage',
      'letterpress',
      'vellum',
      'canon',
      'reference',
      'faithful',
      'folio',
      'index',
      'plate',
      'dossier',
      'preservation',
    ],
  },
  {
    id: 'editorial',
    label: 'Editorial',
    keywords: [
      'editorial',
      'essay',
      'journal',
      'typography',
      'serif',
      'magazine',
      'broadsheet',
      'column',
      'grid',
      'publication',
      'press',
      'prose',
      'print',
      'book',
      'margin',
      'reading',
      'narrative',
      'literary',
      'newsreader',
      'garamond',
      'fraunces',
    ],
  },
  {
    id: 'tactile',
    label: 'Tactile',
    keywords: [
      'tactile',
      'stone',
      'travertine',
      'clay',
      'paper',
      'linen',
      'wool',
      'timber',
      'wood',
      'grain',
      'matte',
      'raw',
      'ceramic',
      'ink',
      'plaster',
      'brass',
      'leather',
      'texture',
      'material',
      'analog',
      'organic',
      'mineral',
      'uncoated',
    ],
  },
  {
    id: 'experimental',
    label: 'Experimental',
    keywords: [
      'experimental',
      'avant',
      'dissonance',
      'dissonant',
      'tension',
      'fluid',
      'subversive',
      'radical',
      'rupture',
      'hybrid',
      'playful',
      'unexpected',
      'expansive',
      'exploratory',
      'brutal',
      'kinetic',
      'syne',
      'wild',
    ],
  },
  {
    id: 'chromatic',
    label: 'Chromatic',
    keywords: [
      'chromatic',
      'saturated',
      'emerald',
      'vermilion',
      'ochre',
      'cobalt',
      'amber',
      'crimson',
      'vivid',
      'radiant',
      'polychrome',
      'jewel',
      'pigment',
      'iridescent',
      'botanical',
      'terracotta',
      'saffron',
      'indigo',
    ],
  },
  {
    id: 'monochrome',
    label: 'Monochrome',
    keywords: [
      'monochrome',
      'sepia',
      'slate',
      'charcoal',
      'obsidian',
      'ivory',
      'bone',
      'graphite',
      'silver',
      'grayscale',
      'greyscale',
      'desaturated',
      'ash',
      'chalk',
      'ink-on-paper',
    ],
  },
];

export interface TailorResonanceTagCount {
  id: TailorResonanceTagId;
  label: string;
  count: number;
}

export interface ResolveResonanceTagsInput {
  texts?: Array<string | null | undefined | ReadonlyArray<string | null | undefined>>;
  hexes?: Array<string | null | undefined>;
  explicitTags?: Array<TailorResonanceTagId>;
}

/**
 * Computes HSL saturation (0..1) for a `#RGB` or `#RRGGBB` hex color.
 * Returns null if the string is not a valid hex color.
 */
export function getHexSaturation(rawHex: string): number | null {
  const cleaned = rawHex.trim().replace(/^#/, '');
  let full = '';
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    full = cleaned
      .split('')
      .map((c) => c + c)
      .join('');
  } else if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    full = cleaned;
  } else {
    return null;
  }

  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  if (delta === 0) return 0;
  const l = (max + min) / 2;
  return delta / (1 - Math.abs(2 * l - 1));
}

/**
 * Derives authentic resonance tags from a profile card's text attributes,
 * hex palette saturation, and optional structured hints.
 */
export function resolveResonanceTags({
  texts = [],
  hexes = [],
  explicitTags = [],
}: ResolveResonanceTagsInput): TailorResonanceTagId[] {
  const matched = new Set<TailorResonanceTagId>(explicitTags);

  const haystack = texts
    .flatMap((v) => (Array.isArray(v) ? v : [v]))
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map((v) => v.toLowerCase())
    .join(' ');

  if (haystack.length > 0) {
    for (const def of TAILOR_RESONANCE_TAG_DEFS) {
      if (matched.has(def.id)) continue;
      if (def.keywords.some((kw) => haystack.includes(kw))) {
        matched.add(def.id);
      }
    }
  }

  const saturations = hexes
    .filter((h): h is string => typeof h === 'string' && h.trim().length > 0)
    .map(getHexSaturation)
    .filter((s): s is number => s !== null);

  if (saturations.length > 0) {
    const maxSat = Math.max(...saturations);
    const avgSat = saturations.reduce((sum, s) => sum + s, 0) / saturations.length;
    if (maxSat >= 0.34) matched.add('chromatic');
    if (maxSat <= 0.16 && avgSat <= 0.1) matched.add('monochrome');
  }

  return TAILOR_RESONANCE_TAG_DEFS.filter((def) => matched.has(def.id)).map((def) => def.id);
}

/**
 * Counts how many items carry each resonance tag in curated display order.
 * Returns all definitions that either match at least one item or are currently selected,
 * always keeping the core trio (Cinematic, Minimal, Archival) visible.
 */
export function countResonanceTags<T>(
  items: T[],
  getTags: (item: T) => ReadonlyArray<TailorResonanceTagId>,
  selectedTags: ReadonlyArray<TailorResonanceTagId> = []
): TailorResonanceTagCount[] {
  const counts = new Map<TailorResonanceTagId, number>();
  for (const item of items) {
    const unique = new Set(getTags(item));
    for (const id of unique) {
      counts.set(id, (counts.get(id) || 0) + 1);
    }
  }

  const coreIds = new Set<TailorResonanceTagId>(['cinematic', 'minimal', 'archival']);
  const selectedSet = new Set(selectedTags);

  return TAILOR_RESONANCE_TAG_DEFS.map((def) => ({
    id: def.id,
    label: def.label,
    count: counts.get(def.id) || 0,
  })).filter((entry) => entry.count > 0 || coreIds.has(entry.id) || selectedSet.has(entry.id));
}

/**
 * Returns true when `selectedTags` is empty or the card matches at least one selected tag.
 */
export function matchesResonanceTags(
  cardTags: ReadonlyArray<TailorResonanceTagId>,
  selectedTags: ReadonlyArray<TailorResonanceTagId>
): boolean {
  if (!selectedTags || selectedTags.length === 0) return true;
  const cardSet = new Set(cardTags);
  return selectedTags.some((tag) => cardSet.has(tag));
}

/**
 * Pure toggle helper for resonance tag pill selection.
 */
export function toggleResonanceTag(
  selectedTags: ReadonlyArray<TailorResonanceTagId>,
  tag: TailorResonanceTagId
): TailorResonanceTagId[] {
  return selectedTags.includes(tag)
    ? selectedTags.filter((item) => item !== tag)
    : [...selectedTags, tag];
}

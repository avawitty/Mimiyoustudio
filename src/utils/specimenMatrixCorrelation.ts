import type { DollRecord, VisualReferenceRole } from '../types';
import type {
  StandaloneAttachmentCategory,
  StandaloneReferenceItem,
} from './standaloneImageCompiler';

export type CorrelationDimensionKey =
  | 'material'
  | 'chromatic'
  | 'silhouette'
  | 'semantic'
  | 'provenance';

export interface CorrelationDimensionMeta {
  key: CorrelationDimensionKey;
  label: string;
  shortLabel: string;
  description: string;
}

export const CORRELATION_DIMENSIONS: CorrelationDimensionMeta[] = [
  {
    key: 'material',
    label: 'Material & Finish',
    shortLabel: 'Material',
    description: 'Surface finish, tactile textiles, mineral/porcelain/resin materiality.',
  },
  {
    key: 'chromatic',
    label: 'Chromatic & Tone',
    shortLabel: 'Chromatic',
    description: 'Palette register, garment colorways, and tonal harmony.',
  },
  {
    key: 'silhouette',
    label: 'Silhouette & Form',
    shortLabel: 'Silhouette',
    description: 'Structural line, proportion, tailoring geometry, and posture.',
  },
  {
    key: 'semantic',
    label: 'Semantic & Narrative',
    shortLabel: 'Semantic',
    description: 'Editorial thesis, motif vocabulary, narrative dossier, and voice.',
  },
  {
    key: 'provenance',
    label: 'Manifestation & Lineage',
    shortLabel: 'Lineage',
    description: 'Shared Darkroom recipes, edition stamps, series, and provenance.',
  },
];

export type DimensionWeights = Record<CorrelationDimensionKey, number>;

export const DEFAULT_DIMENSION_WEIGHTS: DimensionWeights = {
  material: 100,
  chromatic: 90,
  silhouette: 85,
  semantic: 95,
  provenance: 75,
};

export interface WeightPreset {
  id: string;
  label: string;
  weights: DimensionWeights;
}

export const DIMENSION_WEIGHT_PRESETS: WeightPreset[] = [
  {
    id: 'balanced',
    label: 'Balanced Archive',
    weights: { ...DEFAULT_DIMENSION_WEIGHTS },
  },
  {
    id: 'material_wardrobe',
    label: 'Material & Wardrobe',
    weights: {
      material: 100,
      chromatic: 85,
      silhouette: 95,
      semantic: 45,
      provenance: 40,
    },
  },
  {
    id: 'chromatic_study',
    label: 'Chromatic Study',
    weights: {
      material: 65,
      chromatic: 100,
      silhouette: 35,
      semantic: 50,
      provenance: 55,
    },
  },
  {
    id: 'narrative_semiotic',
    label: 'Narrative & Semiotic',
    weights: {
      material: 40,
      chromatic: 40,
      silhouette: 45,
      semantic: 100,
      provenance: 85,
    },
  },
  {
    id: 'edition_lineage',
    label: 'Edition Lineage',
    weights: {
      material: 55,
      chromatic: 55,
      silhouette: 45,
      semantic: 70,
      provenance: 100,
    },
  },
];

export type MediaModalityFilter = 'all' | 'native_visual' | 'any_visual' | 'text_only';
export type SpecimenSortMode = 'correlation' | 'title' | 'category' | 'visual_ready';

export interface SpecimenMatrixFilterState {
  categories: StandaloneAttachmentCategory[];
  roles: VisualReferenceRole[];
  mediaModality: MediaModalityFilter;
  authorizedOnly: boolean;
  searchQuery: string;
  focalDollId: string | null;
  compareDollId: string | null;
  minCorrelation: number;
  sortBy: SpecimenSortMode;
  matrixCell: {
    category: StandaloneAttachmentCategory;
    role: VisualReferenceRole;
  } | null;
}

export function createDefaultSpecimenMatrixFilter(
  focalDollId: string | null = null
): SpecimenMatrixFilterState {
  return {
    categories: [],
    roles: [],
    mediaModality: 'all',
    authorizedOnly: false,
    searchQuery: '',
    focalDollId,
    compareDollId: null,
    minCorrelation: 0,
    sortBy: focalDollId ? 'correlation' : 'category',
    matrixCell: null,
  };
}

export interface DollAttributeProfile {
  dollId: string;
  dollName: string;
  finish?: string;
  clothingTone?: string;
  simulationIntensity?: string;
  traits: string[];
  manifestationCount: number;
  stampCount: number;
  dimensionTokens: Record<CorrelationDimensionKey, Set<string>>;
  dimensionLabels: Record<CorrelationDimensionKey, string[]>;
}

export interface DimensionCorrelationScore {
  score: number;
  matchedTokens: string[];
  summary: string;
}

export interface SpecimenCorrelationResult {
  itemId: string;
  dollId: string;
  compositeScore: number;
  dimensions: Record<CorrelationDimensionKey, DimensionCorrelationScore>;
  sharedTokens: string[];
  dominantDimension: CorrelationDimensionKey;
}

export interface DollComparisonResult {
  dollAId: string;
  dollAName: string;
  dollBId: string;
  dollBName: string;
  compositeAffinity: number;
  dimensions: Record<
    CorrelationDimensionKey,
    {
      score: number;
      sharedTokens: string[];
      uniqueToA: string[];
      uniqueToB: string[];
    }
  >;
  sharedTokens: string[];
}

export interface SpecimenMatrixCell {
  category: StandaloneAttachmentCategory;
  role: VisualReferenceRole;
  count: number;
  nativeVisualCount: number;
  avgCorrelation: number | null;
}

export interface SpecimenMatrixGrid {
  categories: StandaloneAttachmentCategory[];
  roles: VisualReferenceRole[];
  cells: Record<string, SpecimenMatrixCell>;
  rowTotals: Record<string, number>;
  colTotals: Record<string, number>;
  totalItems: number;
}

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'onto', 'over',
  'under', 'near', 'your', 'their', 'have', 'been', 'will', 'were', 'when',
  'what', 'which', 'about', 'after', 'before', 'between', 'through', 'without',
  'item', 'items', 'specimen', 'specimens', 'wardrobe', 'pocket', 'doll',
  'passport', 'archive', 'archival', 'reference', 'saved', 'style', 'piece',
  'pieces', 'study', 'plate', 'editorial', 'curatorial', 'edit', 'capsule',
  'slip', 'anchor', 'motif', 'semiotic', 'semantic', 'manifestation', 'approved',
  'canonical', 'subject', 'persistent', 'traits', 'finish', 'tone', 'color',
  'materials', 'silhouette', 'maker', 'theme', 'context', 'curator', 'note',
]);

// Curated tactile & aesthetic affinity maps so Doll style registers genuinely align
// with Wardrobe, Specimen, Darkroom, and Semiotic vocabulary.
const MATERIAL_AFFINITIES: Record<string, string[]> = {
  porcelain: ['porcelain', 'ceramic', 'bisque', 'alabaster', 'china', 'matte', 'chalk', 'plaster', 'limestone', 'travertine', 'stone', 'cotton', 'linen', 'poplin', 'paper', 'gesso'],
  opalescent: ['opalescent', 'pearl', 'pearlescent', 'iridescent', 'silk', 'satin', 'organza', 'glass', 'crystal', 'sheer', 'translucent', 'luminous', 'velvet', 'cashmere', 'mohair'],
  resin: ['resin', 'lacquer', 'gloss', 'glossy', 'vinyl', 'leather', 'patent', 'acrylic', 'obsidian', 'chrome', 'pewter', 'metal', 'polymer', 'cast', 'sculpted', 'structured', 'wool'],
  matte: ['matte', 'chalk', 'linen', 'cotton', 'wool', 'felt', 'suede', 'stone', 'travertine', 'porcelain', 'paper'],
  gloss: ['gloss', 'glossy', 'lacquer', 'satin', 'patent', 'glass', 'resin', 'chrome', 'silk'],
  intense: ['sculptural', 'architectural', 'lacquer', 'obsidian', 'heavy', 'structured', 'metal', 'couture'],
  subtle: ['sheer', 'gauze', 'linen', 'cotton', 'porcelain', 'whisper', 'delicate', 'matte', 'soft'],
  balanced: ['tailored', 'silk', 'wool', 'cashmere', 'porcelain', 'travertine', 'satin'],
};

const CHROMATIC_AFFINITIES: Record<string, string[]> = {
  ivory: ['ivory', 'cream', 'ecru', 'bone', 'alabaster', 'chalk', 'parchment', 'white', 'offwhite', 'pearl', 'linen', 'champagne', 'vanilla', 'milk', 'porcelain'],
  ballet_blush: ['ballet', 'blush', 'rose', 'pink', 'petal', 'mauve', 'champagne', 'peach', 'shell', 'powder', 'nude', 'coral', 'terracotta', 'bloom'],
  taupe: ['taupe', 'stone', 'limestone', 'greige', 'sand', 'camel', 'umber', 'ochre', 'earth', 'beige', 'khaki', 'bronze', 'pewter', 'warm', 'charcoal', 'espresso', 'slate'],
  obsidian: ['obsidian', 'black', 'noir', 'ink', 'charcoal', 'midnight', 'onyx', 'ebony', 'jet', 'graphite', 'shadow'],
  crimson: ['crimson', 'burgundy', 'oxblood', 'vermilion', 'terracotta', 'rust', 'garnet', 'ruby', 'red'],
  cobalt: ['cobalt', 'lapis', 'indigo', 'navy', 'slate', 'cerulean', 'blue', 'midnight'],
  sage: ['sage', 'olive', 'moss', 'forest', 'celadon', 'jade', 'emerald', 'green'],
  gold: ['gold', 'gilt', 'brass', 'bronze', 'ochre', 'amber', 'honey', 'champagne'],
  silver: ['silver', 'pewter', 'chrome', 'platinum', 'ash', 'mercury', 'grey', 'gray'],
};

const SILHOUETTE_KEYWORDS = new Set([
  'column', 'boxy', 'draped', 'drape', 'asymmetric', 'asymmetrical', 'tailored',
  'sculptural', 'architectural', 'oversized', 'fitted', 'cropped', 'elongated',
  'cocoon', 'pleated', 'cinched', 'fluid', 'structured', 'minimal', 'minimalist',
  'portrait', 'profile', 'bob', 'sleek', 'sharp', 'angular', 'soft', 'curved',
  'high-neck', 'mock-neck', 'mockneck', 'turtleneck', 'blazer', 'coat', 'trench',
  'gown', 'slip', 'shell', 'cape', 'trouser', 'skirt', 'vest', 'jacket', 'collar',
  'shoulder', 'waist', 'sleeve', 'hem', 'monolithic', 'slender', 'layered',
]);

const MATERIAL_KEYWORDS = new Set([
  'porcelain', 'opalescent', 'resin', 'ceramic', 'bisque', 'alabaster', 'travertine',
  'limestone', 'marble', 'stone', 'plaster', 'paper', 'cotton', 'linen', 'poplin',
  'wool', 'gabardine', 'cashmere', 'mohair', 'tweed', 'felt', 'silk', 'satin',
  'organza', 'chiffon', 'velvet', 'lace', 'leather', 'suede', 'patent', 'vinyl',
  'lacquer', 'glass', 'crystal', 'chrome', 'pewter', 'brass', 'bronze', 'silver',
  'gold', 'steel', 'metal', 'matte', 'gloss', 'glossy', 'sheer', 'translucent',
  'woven', 'knit', 'knitted', 'brushed', 'raw', 'polished', 'textured', 'grain',
]);

const CHROMATIC_KEYWORDS = new Set<string>(
  Object.values(CHROMATIC_AFFINITIES).flat()
);

function tokenize(text?: string | null): string[] {
  if (!text) return [];
  return String(text)
    .toLowerCase()
    .replace(/[_/]+/g, ' ')
    .replace(/[^a-z0-9\s-]+/g, ' ')
    .split(/\s+/)
    .map((tok) => tok.replace(/^-+|-+$/g, ''))
    .filter((tok) => tok.length >= 3 && !STOPWORDS.has(tok));
}

function expandAffinities(
  baseTokens: Iterable<string>,
  affinityMap: Record<string, string[]>
): Set<string> {
  const expanded = new Set<string>();
  for (const tok of baseTokens) {
    expanded.add(tok);
    if (affinityMap[tok]) {
      for (const rel of affinityMap[tok]) expanded.add(rel);
    }
    // Reverse lookup: if token belongs to a family, include the canonical family head
    for (const [head, members] of Object.entries(affinityMap)) {
      if (members.includes(tok)) {
        expanded.add(head);
      }
    }
  }
  return expanded;
}

function uniqueOrdered(values: Iterable<string>, limit = 16): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of values) {
    const clean = v.trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
    if (out.length >= limit) break;
  }
  return out;
}

/**
 * Extracts a deterministic 5-axis attribute profile from a DollRecord.
 */
export function extractDollAttributeProfile(doll: DollRecord): DollAttributeProfile {
  const traits = (doll.appearanceTraits || []).filter(Boolean);
  const approvedAttrs = (doll.passport?.approvedAttributes || []).filter(Boolean);
  const style = doll.characterMeta?.style;
  const finish = style?.finish;
  const clothingTone = style?.clothingTone;
  const simulationIntensity = style?.simulationIntensity;

  const allTraitTokens = [
    ...traits.flatMap((t) => tokenize(t)),
    ...approvedAttrs.flatMap((a) => tokenize(a)),
    ...tokenize(doll.characterMeta?.likenessDescription),
  ];

  // 1. Material & Finish
  const rawMaterial = new Set<string>();
  if (finish) {
    rawMaterial.add(finish.toLowerCase());
    for (const rel of MATERIAL_AFFINITIES[finish.toLowerCase()] || []) rawMaterial.add(rel);
  }
  if (simulationIntensity) {
    rawMaterial.add(simulationIntensity.toLowerCase());
    for (const rel of MATERIAL_AFFINITIES[simulationIntensity.toLowerCase()] || []) {
      rawMaterial.add(rel);
    }
  }
  for (const tok of allTraitTokens) {
    if (MATERIAL_KEYWORDS.has(tok)) rawMaterial.add(tok);
  }
  const materialTokens = expandAffinities(rawMaterial, MATERIAL_AFFINITIES);

  // 2. Chromatic & Tone
  const rawChromatic = new Set<string>();
  if (clothingTone) {
    const toneKey = clothingTone.toLowerCase();
    rawChromatic.add(toneKey);
    for (const piece of tokenize(toneKey)) rawChromatic.add(piece);
    for (const rel of CHROMATIC_AFFINITIES[toneKey] || []) rawChromatic.add(rel);
  }
  for (const tok of allTraitTokens) {
    if (CHROMATIC_KEYWORDS.has(tok)) rawChromatic.add(tok);
  }
  const chromaticTokens = expandAffinities(rawChromatic, CHROMATIC_AFFINITIES);

  // 3. Silhouette & Form
  const silhouetteTokens = new Set<string>();
  for (const tok of allTraitTokens) {
    if (SILHOUETTE_KEYWORDS.has(tok) || !CHROMATIC_KEYWORDS.has(tok)) {
      silhouetteTokens.add(tok);
    }
  }

  // 4. Semantic & Narrative
  const semanticTokens = new Set<string>([
    ...tokenize(doll.name),
    ...tokenize(doll.narrativeDossier),
    ...tokenize(doll.personalityAndVoiceNotes),
    ...allTraitTokens,
  ]);

  // 5. Provenance & Lineage (manifestations, recipes, stamps, edition slugs, collections)
  const provenanceTokens = new Set<string>([
    ...tokenize(doll.starTag),
    ...tokenize(doll.name),
  ]);
  const manifests = doll.manifestations || [];
  const stamps = doll.stamps || [];
  for (const m of manifests) {
    for (const tok of tokenize(m.label)) provenanceTokens.add(tok);
    for (const tok of tokenize(m.recipeName)) provenanceTokens.add(tok);
    for (const tok of tokenize(m.recipeUrn)) provenanceTokens.add(tok);
    for (const tok of tokenize(m.role)) provenanceTokens.add(tok);
  }
  for (const s of stamps) {
    for (const tok of tokenize(s.label)) provenanceTokens.add(tok);
    for (const tok of tokenize(s.editionSlug)) provenanceTokens.add(tok);
    for (const tok of tokenize(s.collectionId)) provenanceTokens.add(tok);
    for (const tok of tokenize(s.recipeUrn)) provenanceTokens.add(tok);
  }

  return {
    dollId: doll.id,
    dollName: doll.name,
    finish,
    clothingTone,
    simulationIntensity,
    traits,
    manifestationCount: manifests.length,
    stampCount: stamps.length,
    dimensionTokens: {
      material: materialTokens,
      chromatic: chromaticTokens,
      silhouette: silhouetteTokens,
      semantic: semanticTokens,
      provenance: provenanceTokens,
    },
    dimensionLabels: {
      material: uniqueOrdered(
        [
          finish || '',
          simulationIntensity ? `${simulationIntensity} sim` : '',
          ...allTraitTokens.filter((t) => MATERIAL_KEYWORDS.has(t)),
        ],
        6
      ),
      chromatic: uniqueOrdered(
        [
          clothingTone ? clothingTone.replace(/_/g, ' ') : '',
          ...allTraitTokens.filter((t) => CHROMATIC_KEYWORDS.has(t)),
        ],
        6
      ),
      silhouette: uniqueOrdered(
        [
          ...allTraitTokens.filter((t) => SILHOUETTE_KEYWORDS.has(t)),
          ...traits.slice(0, 3),
        ],
        6
      ),
      semantic: uniqueOrdered(
        [
          ...tokenize(doll.narrativeDossier).slice(0, 4),
          ...tokenize(doll.personalityAndVoiceNotes).slice(0, 3),
        ],
        6
      ),
      provenance: uniqueOrdered(
        [
          ...manifests.map((m) => m.recipeName || m.label).filter(Boolean),
          ...stamps.map((s) => s.label || s.editionSlug || '').filter(Boolean),
        ],
        6
      ),
    },
  };
}

function extractItemDimensionTokens(
  item: StandaloneReferenceItem
): Record<CorrelationDimensionKey, Set<string>> {
  const fullText = [
    item.title,
    item.subtitle,
    item.summary,
    ...(item.tags || []),
    ...(item.preserveDirectives || []),
  ]
    .filter(Boolean)
    .join(' ');
  const fullTokens = tokenize(fullText);

  const explicitMaterial = tokenize(item.materialText);
  const rawMaterial = new Set<string>([
    ...explicitMaterial,
    ...(item.dollFinish ? [item.dollFinish.toLowerCase()] : []),
    ...fullTokens.filter((t) => MATERIAL_KEYWORDS.has(t)),
  ]);
  const material = expandAffinities(rawMaterial, MATERIAL_AFFINITIES);

  const explicitChromatic = tokenize(item.chromaticText);
  const rawChromatic = new Set<string>([
    ...explicitChromatic,
    ...(item.dollTone ? tokenize(item.dollTone) : []),
    ...fullTokens.filter((t) => CHROMATIC_KEYWORDS.has(t)),
  ]);
  const chromatic = expandAffinities(rawChromatic, CHROMATIC_AFFINITIES);

  const explicitSilhouette = tokenize(item.silhouetteText);
  const silhouette = new Set<string>([
    ...explicitSilhouette,
    ...fullTokens.filter((t) => SILHOUETTE_KEYWORDS.has(t)),
  ]);

  const semantic = new Set<string>([
    ...tokenize(item.semanticText),
    ...fullTokens,
  ]);

  const provenance = new Set<string>([
    ...tokenize(item.provenanceText),
    ...tokenize(item.manifestationLabel),
    ...tokenize(item.subtitle),
    ...(item.tags || []).flatMap((t) => tokenize(t)),
  ]);

  return {
    material,
    chromatic,
    silhouette,
    semantic,
    provenance,
  };
}

function computeTokenDimensionScore(
  dollTokens: Set<string>,
  itemTokens: Set<string>,
  opts?: { selfBoost?: boolean; directKeywordSet?: Set<string> }
): { score: number; matchedTokens: string[] } {
  if (opts?.selfBoost) {
    const sample = uniqueOrdered(itemTokens, 4);
    return { score: 100, matchedTokens: sample };
  }
  if (dollTokens.size === 0 || itemTokens.size === 0) {
    return { score: 0, matchedTokens: [] };
  }

  const matched: string[] = [];
  for (const tok of itemTokens) {
    if (dollTokens.has(tok)) {
      matched.push(tok);
    }
  }
  const uniqueMatches = uniqueOrdered(matched, 8);
  if (uniqueMatches.length === 0) {
    return { score: 0, matchedTokens: [] };
  }

  // Deterministic overlap ratio normalized against smaller set + diminishing curve
  // so 1 strong match registers clearly (~34-42%), 2-3 matches (~60-78%), 4+ matches (~85-100%).
  const denom = Math.max(2, Math.min(dollTokens.size, itemTokens.size, 8));
  const overlapRatio = uniqueMatches.length / denom;
  const domainBonus = opts?.directKeywordSet
    ? uniqueMatches.filter((m) => opts.directKeywordSet!.has(m)).length * 4
    : 0;
  const raw = Math.round(
    Math.min(100, Math.max(18, Math.pow(Math.min(1, overlapRatio), 0.68) * 92 + domainBonus))
  );
  return { score: raw, matchedTokens: uniqueMatches };
}

/**
 * Computes deterministic 5-axis multidimensional correlation between an archive item and a Doll profile.
 */
export function correlateItemWithDoll(
  item: StandaloneReferenceItem,
  profile: DollAttributeProfile,
  weights: DimensionWeights = DEFAULT_DIMENSION_WEIGHTS
): SpecimenCorrelationResult {
  const itemDims = extractItemDimensionTokens(item);
  const isSameDoll =
    item.dollId === profile.dollId ||
    item.id === `doll:${profile.dollId}` ||
    item.id.startsWith(`doll:${profile.dollId}:`);

  const dimensions = {} as Record<CorrelationDimensionKey, DimensionCorrelationScore>;
  let weightedSum = 0;
  let weightTotal = 0;
  let dominantDimension: CorrelationDimensionKey = 'semantic';
  let highestWeighted = -1;
  const allShared: string[] = [];

  for (const dim of CORRELATION_DIMENSIONS) {
    const key = dim.key;
    const keywordSet =
      key === 'material'
        ? MATERIAL_KEYWORDS
        : key === 'chromatic'
          ? CHROMATIC_KEYWORDS
          : key === 'silhouette'
            ? SILHOUETTE_KEYWORDS
            : undefined;

    const { score, matchedTokens } = computeTokenDimensionScore(
      profile.dimensionTokens[key],
      itemDims[key],
      { selfBoost: isSameDoll, directKeywordSet: keywordSet }
    );

    const summary = isSameDoll
      ? `Direct subject lineage (${profile.dollName})`
      : matchedTokens.length > 0
        ? matchedTokens.slice(0, 4).join(' · ')
        : 'No direct overlap';

    dimensions[key] = {
      score,
      matchedTokens,
      summary,
    };

    const w = Math.max(0, Number.isFinite(weights[key]) ? weights[key] : 0);
    weightedSum += score * w;
    weightTotal += w;

    if (score * Math.max(1, w) > highestWeighted) {
      highestWeighted = score * Math.max(1, w);
      dominantDimension = key;
    }

    for (const tok of matchedTokens) allShared.push(tok);
  }

  const compositeScore =
    weightTotal > 0 ? Math.round(Math.min(100, Math.max(0, weightedSum / weightTotal))) : 0;

  return {
    itemId: item.id,
    dollId: profile.dollId,
    compositeScore,
    dimensions,
    sharedTokens: uniqueOrdered(allShared, 8),
    dominantDimension,
  };
}

/**
 * Correlates every item in the cross-chamber catalog against a focal DollRecord.
 */
export function correlateCatalogWithDoll(
  items: StandaloneReferenceItem[],
  doll: DollRecord | null | undefined,
  weights: DimensionWeights = DEFAULT_DIMENSION_WEIGHTS
): Map<string, SpecimenCorrelationResult> {
  const map = new Map<string, SpecimenCorrelationResult>();
  if (!doll) return map;
  const profile = extractDollAttributeProfile(doll);
  for (const item of items) {
    map.set(item.id, correlateItemWithDoll(item, profile, weights));
  }
  return map;
}

/**
 * Multidimensional Doll-to-Doll attribute comparison across all 5 axes.
 */
export function compareDollsMultidimensionally(
  dollA: DollRecord,
  dollB: DollRecord,
  weights: DimensionWeights = DEFAULT_DIMENSION_WEIGHTS
): DollComparisonResult {
  const profA = extractDollAttributeProfile(dollA);
  const profB = extractDollAttributeProfile(dollB);

  const dimensions = {} as DollComparisonResult['dimensions'];
  let weightedSum = 0;
  let weightTotal = 0;
  const allShared: string[] = [];

  for (const dim of CORRELATION_DIMENSIONS) {
    const key = dim.key;
    const setA = profA.dimensionTokens[key];
    const setB = profB.dimensionTokens[key];
    const shared: string[] = [];
    const uniqueToA: string[] = [];
    const uniqueToB: string[] = [];

    for (const t of setA) {
      if (setB.has(t)) shared.push(t);
      else uniqueToA.push(t);
    }
    for (const t of setB) {
      if (!setA.has(t)) uniqueToB.push(t);
    }

    const unionSize = setA.size + setB.size - shared.length;
    const score =
      dollA.id === dollB.id
        ? 100
        : unionSize > 0
          ? Math.round(Math.min(100, (shared.length / Math.max(1, Math.min(setA.size, setB.size, 8))) * 90))
          : 0;

    dimensions[key] = {
      score: Math.min(100, score),
      sharedTokens: uniqueOrdered(shared, 6),
      uniqueToA: uniqueOrdered(uniqueToA, 4),
      uniqueToB: uniqueOrdered(uniqueToB, 4),
    };

    const w = Math.max(0, Number.isFinite(weights[key]) ? weights[key] : 0);
    weightedSum += Math.min(100, score) * w;
    weightTotal += w;
    for (const tok of shared) allShared.push(tok);
  }

  return {
    dollAId: dollA.id,
    dollAName: dollA.name,
    dollBId: dollB.id,
    dollBName: dollB.name,
    compositeAffinity:
      weightTotal > 0 ? Math.round(Math.min(100, weightedSum / weightTotal)) : 0,
    dimensions,
    sharedTokens: uniqueOrdered(allShared, 10),
  };
}

const ORDERED_CATEGORIES: StandaloneAttachmentCategory[] = [
  'doll',
  'specimen',
  'semantic',
  'wardrobe',
  'edit',
  'pocket',
  'upload',
];

const ORDERED_ROLES: VisualReferenceRole[] = [
  'character',
  'garment',
  'object',
  'material',
  'palette',
  'composition',
  'editorial',
  'image',
  'style',
  'brand',
];

export function matrixCellKey(
  category: StandaloneAttachmentCategory,
  role: VisualReferenceRole
): string {
  return `${category}::${role}`;
}

/**
 * Builds a live cross-tabulated Chamber × Role matrix over the archive catalog.
 */
export function buildSpecimenMatrixGrid(
  items: StandaloneReferenceItem[],
  correlations?: Map<string, SpecimenCorrelationResult>
): SpecimenMatrixGrid {
  const cells: Record<string, SpecimenMatrixCell> = {};
  const corrSums: Record<string, { sum: number; count: number }> = {};
  const rowTotals: Record<string, number> = {};
  const colTotals: Record<string, number> = {};
  const activeRoleSet = new Set<VisualReferenceRole>();
  const activeCatSet = new Set<StandaloneAttachmentCategory>();

  for (const item of items) {
    activeCatSet.add(item.category);
    activeRoleSet.add(item.defaultRole);
    rowTotals[item.category] = (rowTotals[item.category] || 0) + 1;
    colTotals[item.defaultRole] = (colTotals[item.defaultRole] || 0) + 1;

    const key = matrixCellKey(item.category, item.defaultRole);
    if (!cells[key]) {
      cells[key] = {
        category: item.category,
        role: item.defaultRole,
        count: 0,
        nativeVisualCount: 0,
        avgCorrelation: null,
      };
    }
    cells[key].count += 1;
    if (item.nativeImageInput) cells[key].nativeVisualCount += 1;

    const corr = correlations?.get(item.id);
    if (corr) {
      if (!corrSums[key]) corrSums[key] = { sum: 0, count: 0 };
      corrSums[key].sum += corr.compositeScore;
      corrSums[key].count += 1;
    }
  }

  for (const [key, acc] of Object.entries(corrSums)) {
    if (cells[key] && acc.count > 0) {
      cells[key].avgCorrelation = Math.round(acc.sum / acc.count);
    }
  }

  const categories = ORDERED_CATEGORIES.filter(
    (c) => activeCatSet.has(c) || c !== 'upload'
  );
  const roles = ORDERED_ROLES.filter((r) => activeRoleSet.has(r));

  return {
    categories,
    roles: roles.length > 0 ? roles : ['character', 'garment', 'object', 'material', 'editorial'],
    cells,
    rowTotals,
    colTotals,
    totalItems: items.length,
  };
}

const CATEGORY_ORDER_INDEX: Record<StandaloneAttachmentCategory, number> = {
  doll: 0,
  specimen: 1,
  semantic: 2,
  wardrobe: 3,
  edit: 4,
  pocket: 5,
  upload: 6,
};

/**
 * Applies multi-axis Specimen Matrix filters + Focal Doll correlation threshold and sorting.
 */
export function filterAndSortSpecimenMatrix(
  items: StandaloneReferenceItem[],
  filter: SpecimenMatrixFilterState,
  correlations?: Map<string, SpecimenCorrelationResult>
): StandaloneReferenceItem[] {
  const q = filter.searchQuery.trim().toLowerCase();
  const catSet = filter.categories.length > 0 ? new Set(filter.categories) : null;
  const roleSet = filter.roles.length > 0 ? new Set(filter.roles) : null;

  const filtered = items.filter((item) => {
    if (filter.matrixCell) {
      if (
        item.category !== filter.matrixCell.category ||
        item.defaultRole !== filter.matrixCell.role
      ) {
        return false;
      }
    } else {
      if (catSet && !catSet.has(item.category)) return false;
      if (roleSet && !roleSet.has(item.defaultRole)) return false;
    }

    if (filter.authorizedOnly && !item.allowGeneration) return false;

    if (filter.mediaModality === 'native_visual' && !item.nativeImageInput) return false;
    if (filter.mediaModality === 'any_visual' && !item.imageUrl) return false;
    if (filter.mediaModality === 'text_only' && Boolean(item.imageUrl)) return false;

    if (filter.focalDollId && filter.minCorrelation > 0 && correlations) {
      const score = correlations.get(item.id)?.compositeScore ?? 0;
      if (score < filter.minCorrelation) return false;
    }

    if (q) {
      const haystack = [
        item.title,
        item.subtitle,
        item.handle,
        item.summary,
        item.materialText || '',
        item.chromaticText || '',
        item.silhouetteText || '',
        item.semanticText || '',
        item.provenanceText || '',
        ...(item.tags || []),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    if (filter.sortBy === 'correlation' && correlations && filter.focalDollId) {
      const scoreA = correlations.get(a.id)?.compositeScore ?? -1;
      const scoreB = correlations.get(b.id)?.compositeScore ?? -1;
      if (scoreB !== scoreA) return scoreB - scoreA;
      return a.title.localeCompare(b.title);
    }
    if (filter.sortBy === 'visual_ready') {
      const visA = a.nativeImageInput ? 2 : a.imageUrl ? 1 : 0;
      const visB = b.nativeImageInput ? 2 : b.imageUrl ? 1 : 0;
      if (visB !== visA) return visB - visA;
      return a.title.localeCompare(b.title);
    }
    if (filter.sortBy === 'title') {
      return a.title.localeCompare(b.title);
    }
    const catDiff = CATEGORY_ORDER_INDEX[a.category] - CATEGORY_ORDER_INDEX[b.category];
    if (catDiff !== 0) return catDiff;
    return a.title.localeCompare(b.title);
  });

  return sorted;
}

/**
 * Generates a structured curatorial & synthesis brief from the active Focal Doll,
 * Specimen Matrix filters, and top correlated archive items.
 */
export function buildCorrelationCuratorialBrief(params: {
  doll: DollRecord;
  correlatedItems: Array<{
    item: StandaloneReferenceItem;
    correlation: SpecimenCorrelationResult;
  }>;
  filter: SpecimenMatrixFilterState;
  mode: 'salon_critique' | 'plate_synthesis';
}): string {
  const { doll, correlatedItems, filter, mode } = params;
  const profile = extractDollAttributeProfile(doll);
  const styleSummary = [
    profile.finish ? `finish=${profile.finish}` : '',
    profile.clothingTone ? `tone=${profile.clothingTone.replace(/_/g, ' ')}` : '',
    profile.simulationIntensity ? `intensity=${profile.simulationIntensity}` : '',
  ]
    .filter(Boolean)
    .join(', ');

  const topItems = correlatedItems.slice(0, 6);
  const itemLines = topItems.map(({ item, correlation }, idx) => {
    const dimBreakdown = CORRELATION_DIMENSIONS.map(
      (d) => `${d.shortLabel} ${correlation.dimensions[d.key].score}%`
    ).join(' · ');
    const matched = correlation.sharedTokens.length
      ? ` [shared: ${correlation.sharedTokens.slice(0, 4).join(', ')}]`
      : '';
    return `${idx + 1}. @${item.handle} (${item.category}/${item.defaultRole}) — "${item.title}" · ${correlation.compositeScore}% correlation (${dimBreakdown})${matched}`;
  });

  const filterNote = filter.matrixCell
    ? `Matrix intersection: ${filter.matrixCell.category} × ${filter.matrixCell.role}`
    : [
        filter.categories.length ? `Chambers: ${filter.categories.join(', ')}` : 'All chambers',
        filter.roles.length ? `Roles: ${filter.roles.join(', ')}` : '',
        filter.mediaModality !== 'all' ? `Modality: ${filter.mediaModality}` : '',
        filter.minCorrelation > 0 ? `Threshold >= ${filter.minCorrelation}%` : '',
      ]
        .filter(Boolean)
        .join(' · ');

  if (mode === 'salon_critique') {
    return [
      `Curatorial Correlation Review for Doll "${doll.name}" (${styleSummary || 'canonical passport profile'}${
        profile.traits.length ? `; traits: ${profile.traits.slice(0, 5).join(', ')}` : ''
      }).`,
      `Active Specimen Matrix scope — ${filterNote}.`,
      itemLines.length > 0
        ? `Top correlated archive specimens:\n${itemLines.join('\n')}`
        : 'No archive specimens matched above the current threshold yet.',
      `Please critique how these correlated specimens harmonize or create productive editorial tension with ${doll.name} across Material & Finish, Chromatic Tone, Silhouette, Semantic Resonance, and Edition Lineage — and recommend a cohesive monograph plate staging.`,
    ].join('\n\n');
  }

  const handleList = topItems.map(({ item }) => `@${item.handle}`).join(', ');
  return [
    `Stage a museum-grade editorial plate starring ${doll.name}${
      styleSummary ? ` (${styleSummary})` : ''
    }${handleList ? `, harmonizing ${handleList}` : ''}.`,
    itemLines.length > 0
      ? `Correlated dimensional affinities:\n${itemLines.slice(0, 4).join('\n')}`
      : '',
  ]
    .filter(Boolean)
    .join('\n\n');
}

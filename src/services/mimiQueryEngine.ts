/**
 * Mimi Query Intelligence v1 — Shared Compiler, Addressable Swatch Registry & Concordance Execution Engine
 *
 * Architectural contract:
 * - Single shared `MimiQuery` interface across Pocket, Open Desk, Tailor, Wardrobe, The Edit, Scry, Taste Graph, and Studio.
 * - Strict separation between read-only retrieval/interpretation and mutating actions (always requiring confirmation).
 * - Concordance permissions are strictly authoritative: a query can NEVER grant itself access to private or unselected chambers.
 */

import type {
  ConcordanceSourceType,
  ReferenceBinding,
  UniversalReference,
} from '../types';
import type { HexColor } from '../design-system/theme/types';
import { ALL_PALETTES } from '../design-system/palettes';
import {
  ALL_MIMI_QUERY_SOURCES,
  MIMI_QUERY_SOURCE_LABELS,
  type MimiQuery,
  type MimiQueryAction,
  type MimiQueryDestination,
  type MimiQueryFilters,
  type MimiQueryIntent,
  type MimiQueryPermissions,
  type MimiQueryResult,
  type MimiQueryResultItem,
  type MimiQuerySource,
  type MimiQueryType,
  type QueryableSwatch,
  type SemanticQueryEnrichment,
  type SwatchColorFamily,
} from '../types/mimiQuery';
import {
  getLocalAnchors,
  getLocalPocket,
  getLocalSavedEdits,
  getLocalScryFindings,
  getLocalTasteVersions,
  getLocalWardrobeItems,
} from './localArchive';
import { getLocalConcordanceMotifs } from '../utils/continuumMotifLineage';
import {
  CHAMBER_DISPLAY_LABELS,
  getOpenDeskDestinationRecords,
  getPocketDestinationRecords,
  type DestinationRelationRecord,
} from '../utils/destinationRegistry';
import { createUniversalReference, buildEntityAlias } from '../utils/universalReferenceCompiler';

export const MIMI_QUERY_ROUTE_TO_STUDIO_EVENT = 'mimi:query-route-to-studio';
const PENDING_STUDIO_ROUTE_KEY = 'mimi_pending_query_studio_route_v1';

export interface StudioQueryRoutePayload {
  uid: string;
  query: string;
  bindings: ReferenceBinding[];
  universalRefs: UniversalReference[];
  itemTitles: string[];
  createdAt: number;
}

interface HexSwatchSeed {
  id: string;
  name: string;
  hex: HexColor;
  family: SwatchColorFamily;
  source: 'tailor' | 'brand' | 'palette';
  paletteId?: string;
  paletteName?: string;
  roleLabel?: string;
}

const KNOWN_EDITORIAL_SWATCH_NAMES: Record<string, { name: string; family: SwatchColorFamily }> = {
  '#8F263D': { name: 'Infrared', family: 'red' },
  '#7A1C1C': { name: 'Tabloid Blood', family: 'red' },
  '#A3472A': { name: 'Oxide', family: 'ochre' },
  '#B85D3B': { name: 'Burnt Sienna', family: 'ochre' },
  '#DDD5C7': { name: 'Travertine', family: 'stone' },
  '#F7F6F3': { name: 'Alabaster', family: 'stone' },
  '#FAF8F5': { name: 'Porcelain', family: 'stone' },
  '#EDEAE4': { name: 'Limestone', family: 'mineral' },
  '#D6CEBE': { name: 'Parchment', family: 'stone' },
  '#109E6C': { name: 'Botanical Ink', family: 'botanical' },
  '#0D7A53': { name: 'Forest Ink', family: 'botanical' },
  '#1C1917': { name: 'Obsidian Ink', family: 'ink' },
  '#141413': { name: 'Carbon Ink', family: 'ink' },
  '#3B5978': { name: 'Winter Sky', family: 'sky' },
  '#6B3FA0': { name: 'Orchid Study', family: 'violet' },
  '#7D2E46': { name: 'Wild Berry', family: 'red' },
};

const COLOR_FAMILY_KEYWORDS: Record<SwatchColorFamily, string[]> = {
  red: ['red', 'infrared', 'crimson', 'blood', 'burgundy', 'berry', 'scarlet', 'rose', 'wine', 'ruby', 'garnet'],
  mineral: ['mineral', 'chalk', 'slate', 'quartz', 'pewter', 'alabaster', 'plaster', 'limestone', 'mica', 'silver'],
  stone: ['stone', 'travertine', 'sand', 'linen', 'porcelain', 'bone', 'ivory', 'cream', 'parchment', 'ecru', 'beige', 'warm'],
  botanical: ['green', 'botanical', 'moss', 'sage', 'emerald', 'forest', 'olive', 'fern', 'pine', 'jade'],
  ink: ['black', 'ink', 'obsidian', 'charcoal', 'void', 'carbon', 'noir', 'graphite', 'espresso', 'dark'],
  ochre: ['ochre', 'oxide', 'terracotta', 'rust', 'amber', 'clay', 'copper', 'sienna', 'bronze', 'camel', 'gold'],
  violet: ['violet', 'orchid', 'plum', 'lilac', 'mauve', 'lavender', 'amethyst', 'purple'],
  sky: ['blue', 'sky', 'cobalt', 'indigo', 'cerulean', 'lapis', 'navy', 'ice', 'winter', 'slate'],
  neutral: ['neutral', 'grey', 'gray', 'taupe', 'ash', 'smoke', 'mist'],
};

const MATERIAL_KEYWORDS = [
  'travertine',
  'textile',
  'silk',
  'wool',
  'linen',
  'leather',
  'cashmere',
  'velvet',
  'denim',
  'cotton',
  'mohair',
  'ceramic',
  'plaster',
  'stone',
  'glass',
  'steel',
  'chrome',
  'bronze',
  'lacquer',
  'paper',
  'mineral',
  'sculptural',
  'garment',
  'coat',
  'jacket',
  'dress',
  'shoe',
  'archive',
];

const SOURCE_SYNONYMS: Record<string, MimiQuerySource> = {
  pocket: 'pocket',
  saved: 'pocket',
  desk: 'open_desk',
  'open desk': 'open_desk',
  open_desk: 'open_desk',
  tailor: 'tailor',
  swatch: 'tailor',
  swatches: 'tailor',
  palette: 'tailor',
  theme: 'tailor',
  wardrobe: 'wardrobe',
  garment: 'wardrobe',
  garments: 'wardrobe',
  closet: 'wardrobe',
  edit: 'edit',
  'the edit': 'edit',
  scry: 'scry',
  research: 'scry',
  graph: 'taste_graph',
  'taste graph': 'taste_graph',
  taste_graph: 'taste_graph',
  motif: 'taste_graph',
  motifs: 'taste_graph',
  anchor: 'taste_graph',
  anchors: 'taste_graph',
  studio: 'studio',
};

export function normalizeHex(hex: string): HexColor | null {
  const trimmed = String(hex || '').trim();
  const prefixed = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
  if (/^#[0-9a-fA-F]{6}$/.test(prefixed)) {
    return prefixed.toUpperCase() as HexColor;
  }
  if (/^#[0-9a-fA-F]{3}$/.test(prefixed)) {
    return `#${prefixed[1]}${prefixed[1]}${prefixed[2]}${prefixed[2]}${prefixed[3]}${prefixed[3]}`.toUpperCase() as HexColor;
  }
  return null;
}

export function classifyHexToFamily(hex: string): SwatchColorFamily {
  const norm = normalizeHex(hex);
  if (!norm) return 'neutral';
  if (KNOWN_EDITORIAL_SWATCH_NAMES[norm]) {
    return KNOWN_EDITORIAL_SWATCH_NAMES[norm].family;
  }
  const r = parseInt(norm.slice(1, 3), 16) / 255;
  const g = parseInt(norm.slice(3, 5), 16) / 255;
  const b = parseInt(norm.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));

  if (l < 0.17) return 'ink';
  if (s < 0.14) {
    if (l > 0.78) return r >= b ? 'stone' : 'mineral';
    return r > b + 0.03 ? 'stone' : 'mineral';
  }

  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
  }

  if (h >= 335 || h < 14) return 'red';
  if (h >= 14 && h < 48) return l > 0.72 ? 'stone' : 'ochre';
  if (h >= 48 && h < 75) return 'stone';
  if (h >= 75 && h < 175) return 'botanical';
  if (h >= 175 && h < 252) return 'sky';
  if (h >= 252 && h < 335) return 'violet';
  return 'neutral';
}

export function deriveSwatchName(hex: string, fallbackLabel?: string): string {
  const norm = normalizeHex(hex);
  if (norm && KNOWN_EDITORIAL_SWATCH_NAMES[norm]) {
    return KNOWN_EDITORIAL_SWATCH_NAMES[norm].name;
  }
  if (fallbackLabel && fallbackLabel.trim()) {
    return fallbackLabel.trim();
  }
  const family = classifyHexToFamily(hex);
  const familyTitles: Record<SwatchColorFamily, string> = {
    red: 'Crimson Study',
    mineral: 'Mineral Chalk',
    stone: 'Warm Travertine',
    botanical: 'Botanical Green',
    ink: 'Deep Ink',
    ochre: 'Burnt Ochre',
    violet: 'Orchid Pigment',
    sky: 'Cold Sky',
    neutral: 'Archival Grey',
  };
  return familyTitles[family];
}

function makeQueryableSwatch(seed: HexSwatchSeed): QueryableSwatch {
  return {
    id: seed.id,
    name: seed.name,
    hex: seed.hex,
    family: seed.family,
    source: seed.source,
    paletteId: seed.paletteId,
    paletteName: seed.paletteName,
    roleLabel: seed.roleLabel,
    query: {
      color: seed.name.toLowerCase(),
      intent: 'swatch_lookup',
    },
  };
}

/**
 * Hydrates an addressable catalog of Tailor personal swatches, Brand swatches,
 * signature Tailor reference swatches (including Infrared #8F263D), and Chromatic System palette swatches.
 */
export function buildQueryableSwatchCatalog(
  uid: string,
  explicitTailorColors?: string[]
): QueryableSwatch[] {
  const swatches: QueryableSwatch[] = [];
  const seenIds = new Set<string>();
  const seenSourceHex = new Set<string>();

  const pushSwatch = (seed: HexSwatchSeed) => {
    const key = `${seed.source}:${seed.hex}`;
    if (seenIds.has(seed.id) || seenSourceHex.has(key)) return;
    seenIds.add(seed.id);
    seenSourceHex.add(key);
    swatches.push(makeQueryableSwatch(seed));
  };

  // 1. Personal Tailor approved swatches (from passed live calibration or saved Taste versions)
  let personalHexes: string[] = Array.isArray(explicitTailorColors)
    ? explicitTailorColors
    : [];
  if (personalHexes.length === 0) {
    try {
      const versions = getLocalTasteVersions(uid);
      const latest = versions[0];
      if (Array.isArray(latest?.calibration?.chromatics?.favoriteColors)) {
        personalHexes = latest.calibration.chromatics.favoriteColors;
      }
    } catch {
      personalHexes = [];
    }
  }

  personalHexes.forEach((rawHex, idx) => {
    const hex = normalizeHex(rawHex);
    if (!hex) return;
    const family = classifyHexToFamily(hex);
    const name = deriveSwatchName(hex);
    const num = String(idx + 1).padStart(2, '0');
    pushSwatch({
      id: `swatch_tailor_${num}`,
      name,
      hex,
      family,
      source: 'tailor',
      roleLabel: `Tailor Approved #${num}`,
    });
  });

  // 2. Brand Swatches from Tailor Axis 10 (if stored)
  if (typeof localStorage !== 'undefined') {
    const brandPrimary = normalizeHex(localStorage.getItem('mimi_brand_primary') || '');
    const brandAccent = normalizeHex(localStorage.getItem('mimi_brand_accent') || '');
    if (brandPrimary) {
      pushSwatch({
        id: 'swatch_brand_primary',
        name: deriveSwatchName(brandPrimary, 'House Primary'),
        hex: brandPrimary,
        family: classifyHexToFamily(brandPrimary),
        source: 'brand',
        roleLabel: 'Brand Primary',
      });
    }
    if (brandAccent) {
      pushSwatch({
        id: 'swatch_brand_accent',
        name: deriveSwatchName(brandAccent, 'House Accent'),
        hex: brandAccent,
        family: classifyHexToFamily(brandAccent),
        source: 'brand',
        roleLabel: 'Brand Accent',
      });
    }
  }

  // 3. Curated Signature Tailor Reference Swatches (always addressable for chromatic calibration)
  pushSwatch({
    id: 'swatch_0042',
    name: 'Infrared',
    hex: '#8F263D',
    family: 'red',
    source: 'tailor',
    roleLabel: 'Tailor Chromatic Study',
  });
  pushSwatch({
    id: 'swatch_0043',
    name: 'Travertine',
    hex: '#DDD5C7',
    family: 'stone',
    source: 'tailor',
    roleLabel: 'Tailor Chromatic Study',
  });

  // 4. Chromatic System Palette Swatches (accent + signature tones)
  for (const palette of ALL_PALETTES) {
    const lightAccent = normalizeHex(palette.light.colors.accent);
    if (lightAccent) {
      pushSwatch({
        id: `swatch_${palette.id.replace(/[^a-z0-9]/gi, '_')}_accent`,
        name: `${palette.name} Accent`,
        hex: lightAccent,
        family: classifyHexToFamily(lightAccent),
        source: 'palette',
        paletteId: palette.id,
        paletteName: palette.name,
        roleLabel: `${palette.name} · Accent`,
      });
    }
  }

  return swatches;
}

export interface CompileQueryOptions {
  permissions: MimiQueryPermissions;
  defaultSources?: MimiQuerySource[];
  enrichment?: SemanticQueryEnrichment | null;
}

function parseStructuredQueryInput(raw: string): Record<string, any> | null {
  const trimmed = raw.trim();
  if (!trimmed.startsWith('{') || !trimmed.endsWith('}')) return null;
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, any>;
    }
    return null;
  } catch {
    return null;
  }
}

function normalizeSourceToken(token: string): MimiQuerySource | null {
  const lower = token.trim().toLowerCase();
  if ((ALL_MIMI_QUERY_SOURCES as string[]).includes(lower) || lower === 'studio') {
    return lower as MimiQuerySource;
  }
  return SOURCE_SYNONYMS[lower] ?? null;
}

/**
 * Compiles either natural-language text or a structured JSON query string into
 * a normalized `MimiQuery` object while strictly enforcing Concordance `permissions`.
 */
export function compileMimiQuery(
  rawInput: string | Partial<MimiQuery>,
  options: CompileQueryOptions
): { compiled: MimiQuery; blockedSources: MimiQuerySource[] } {
  const { permissions, defaultSources, enrichment } = options;
  const allowedSet = new Set<MimiQuerySource>(permissions.allowedSources);

  let structured: Record<string, any> | null = null;
  let queryText = '';

  if (typeof rawInput === 'string') {
    structured = parseStructuredQueryInput(rawInput);
    queryText = structured
      ? String(structured.query ?? structured.color ?? '').trim()
      : rawInput.trim();
  } else {
    structured = rawInput as Record<string, any>;
    queryText = String(rawInput.query ?? '').trim();
  }

  const lower = queryText.toLowerCase();

  // 1. Extract explicit reference_ids (e.g., swatch_0042 or explicit array)
  const referenceIds = new Set<string>(
    Array.isArray(structured?.reference_ids)
      ? structured!.reference_ids.map((id: any) => String(id).trim()).filter(Boolean)
      : []
  );
  const inlineSwatchIds = queryText.match(/\bswatch_[a-z0-9_-]+\b/gi) || [];
  inlineSwatchIds.forEach((id) => referenceIds.add(id.toLowerCase()));

  // 2. Extract requested sources (before permission intersection)
  const requestedSources = new Set<MimiQuerySource>();
  if (typeof structured?.source === 'string') {
    const mapped = normalizeSourceToken(structured.source);
    if (mapped) requestedSources.add(mapped);
  }
  if (Array.isArray(structured?.sources)) {
    for (const s of structured.sources) {
      const mapped = normalizeSourceToken(String(s));
      if (mapped) requestedSources.add(mapped);
    }
  }

  // Natural-language chamber detection
  if (requestedSources.size === 0) {
    if (/\b(wardrobe|garment|garments|closet)\b/i.test(lower)) requestedSources.add('wardrobe');
    if (/\b(pocket|saved)\b/i.test(lower)) requestedSources.add('pocket');
    if (/\b(open desk|desk)\b/i.test(lower)) requestedSources.add('open_desk');
    if (/\b(tailor|swatch|swatches|palette|theme|accent|color|colour|hex|infrared)\b/i.test(lower) || inlineSwatchIds.length > 0 || /#[0-9a-f]{3,6}\b/i.test(lower)) {
      requestedSources.add('tailor');
    }
    if (/\b(scry|research|discover|lineage)\b/i.test(lower)) requestedSources.add('scry');
    if (/\b(the edit|edit)\b/i.test(lower)) requestedSources.add('edit');
    if (/\b(taste graph|motif|motifs|anchor|anchors)\b/i.test(lower)) requestedSources.add('taste_graph');
  }

  if (enrichment?.recommendedSources?.length) {
    for (const src of enrichment.recommendedSources) {
      requestedSources.add(src);
    }
  }

  const fallbackSources: MimiQuerySource[] =
    defaultSources && defaultSources.length > 0
      ? defaultSources
      : permissions.allowedSources;

  const candidateSources =
    requestedSources.size > 0 ? Array.from(requestedSources) : fallbackSources;

  // Authoritative Concordance permission enforcement:
  // Never allow a query to access chambers outside `permissions.allowedSources`.
  const authorizedSources: MimiQuerySource[] = [];
  const blockedSources: MimiQuerySource[] = [];
  for (const src of candidateSources) {
    if (allowedSet.has(src)) {
      authorizedSources.push(src);
    } else {
      blockedSources.push(src);
    }
  }

  // 3. Extract filters (hex, colorFamily, material, status, tags)
  const filters: MimiQueryFilters = {
    ...(structured?.filters && typeof structured.filters === 'object' ? structured.filters : {}),
  };

  const hexMatch = queryText.match(/#[0-9a-fA-F]{3,6}\b/);
  if (hexMatch && !filters.hex) {
    const norm = normalizeHex(hexMatch[0]);
    if (norm) filters.hex = norm;
  }

  if (!filters.colorFamily) {
    for (const [family, words] of Object.entries(COLOR_FAMILY_KEYWORDS) as [
      SwatchColorFamily,
      string[],
    ][]) {
      if (words.some((w) => new RegExp(`\\b${w}\\b`, 'i').test(lower))) {
        filters.colorFamily = family;
        break;
      }
    }
  }

  if (!filters.material) {
    const mat = MATERIAL_KEYWORDS.find((m) => new RegExp(`\\b${m}\\b`, 'i').test(lower));
    if (mat) filters.material = mat;
  }

  if (!filters.status && /\b(saved|pocket)\b/i.test(lower)) {
    filters.status = 'saved';
  }

  // 4. Determine destination
  let destination: MimiQueryDestination = null;
  if (typeof structured?.destination === 'string') {
    const d = structured.destination.trim().toLowerCase();
    if (d === 'studio' || d === 'tailor' || d === 'pocket' || d === 'scry') {
      destination = d;
    }
  } else if (/\b(to studio|into studio|for studio|send to studio)\b/i.test(lower)) {
    destination = 'studio';
  } else if (/\b(to theme|to accent|apply to theme)\b/i.test(lower)) {
    destination = 'tailor';
  }

  // 5. Determine action (strictly requires confirmation and respects permissions.allowMutation)
  let action: MimiQueryAction | null = null;
  const rawAction = structured?.action;
  if (typeof rawAction === 'string') {
    if (rawAction === 'apply_to_theme' && permissions.allowMutation) {
      action = {
        type: 'apply_to_theme',
        target: structured?.target === 'accent' || !structured?.target ? 'accent' : 'accent',
        swatchId: Array.from(referenceIds)[0],
        requiresConfirmation: true,
        summary: 'Apply resolved swatch to the active theme accent.',
      };
    } else if (rawAction === 'send_to_studio' && permissions.allowMutation) {
      action = {
        type: 'send_to_studio',
        referenceIds: Array.from(referenceIds),
        requiresConfirmation: true,
        summary: 'Route matched references into Studio Concordance context.',
      };
      destination = 'studio';
    }
  } else if (rawAction && typeof rawAction === 'object' && rawAction.type && permissions.allowMutation) {
    action = {
      type: rawAction.type,
      target: rawAction.target,
      swatchId: rawAction.swatchId,
      referenceIds: rawAction.referenceIds,
      chamber: rawAction.chamber,
      requiresConfirmation: true,
      summary: rawAction.summary || 'Confirm requested query action.',
    };
  } else if (permissions.allowMutation) {
    if (/\b(apply|set|use)\b.*\b(accent|theme|swatch)\b/i.test(lower) || /\bapply\s+#?[a-z0-9_]+\b/i.test(lower)) {
      action = {
        type: 'apply_to_theme',
        target: 'accent',
        swatchId: Array.from(referenceIds)[0],
        requiresConfirmation: true,
        summary: 'Preview and apply matching swatch to the active theme accent.',
      };
    } else if (/\b(send|route|add|bind|bring)\b.*\b(studio)\b/i.test(lower)) {
      action = {
        type: 'send_to_studio',
        referenceIds: Array.from(referenceIds),
        requiresConfirmation: true,
        summary: 'Preview and route matching references into Studio context.',
      };
      destination = 'studio';
    }
  }

  // 6. Classify intent & queryType (Retrieval / Discovery / Interpretation / Action)
  let intent: MimiQueryIntent = 'retrieval';
  let queryType: MimiQueryType = 'retrieval';

  if (typeof structured?.intent === 'string') {
    const rawIntent = structured.intent.trim().toLowerCase();
    if (
      rawIntent === 'retrieval' ||
      rawIntent === 'discovery' ||
      rawIntent === 'interpretation' ||
      rawIntent === 'action' ||
      rawIntent === 'swatch_lookup' ||
      rawIntent === 'palette_retrieval' ||
      rawIntent === 'aesthetic_analysis'
    ) {
      intent = rawIntent;
    } else if (rawIntent === 'research') {
      intent = 'discovery';
    }
  } else if (action) {
    intent = action.type === 'apply_to_theme' ? 'swatch_lookup' : 'action';
    queryType = 'action';
  } else if (/\b(why|related|material language|share|shares|feeling|mood|aesthetic|compare|how do these)\b/i.test(lower)) {
    intent = 'aesthetic_analysis';
    queryType = 'interpretation';
  } else if (/\b(discover|explore|research|new references|find new)\b/i.test(lower)) {
    intent = 'discovery';
    queryType = 'discovery';
  } else if (inlineSwatchIds.length > 0 || /\bswatch\b/i.test(lower) || filters.hex) {
    intent = 'swatch_lookup';
    queryType = 'retrieval';
  } else if (/\b(palette|color|colour|tone)\b/i.test(lower) || filters.colorFamily) {
    intent = 'palette_retrieval';
    queryType = 'retrieval';
  }

  if (action) {
    queryType = 'action';
  } else if (intent === 'discovery') {
    queryType = 'discovery';
  } else if (intent === 'interpretation' || intent === 'aesthetic_analysis') {
    queryType = 'interpretation';
  } else {
    queryType = 'retrieval';
  }

  const compiled: MimiQuery = {
    query: queryText,
    intent,
    queryType,
    sources: authorizedSources,
    filters,
    destination,
    reference_ids: Array.from(referenceIds),
    permissions: {
      ownerId: permissions.ownerId,
      allowedSources: Array.from(allowedSet),
      includePrivate: Boolean(permissions.includePrivate),
      allowMutation: Boolean(permissions.allowMutation),
    },
    action,
  };

  return { compiled, blockedSources };
}

function tokenizeQuery(query: string, enrichment?: SemanticQueryEnrichment | null): string[] {
  const stopWords = new Set([
    'find',
    'show',
    'me',
    'my',
    'the',
    'a',
    'an',
    'of',
    'for',
    'with',
    'that',
    'this',
    'these',
    'those',
    'in',
    'to',
    'from',
    'and',
    'or',
    'would',
    'work',
    'everything',
    'ive',
    "i've",
    'saved',
    'shares',
    'share',
    'apply',
    'send',
    'route',
    'studio',
    'accent',
    'theme',
    'into',
    'on',
    'all',
    'what',
    'why',
    'do',
    'feel',
    'related',
    'language',
    'material',
    'materials',
    'palette',
  ]);

  const rawTokens = query
    .toLowerCase()
    .replace(/[^a-z0-9#_-]+/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !stopWords.has(t));

  const extra = [
    ...(enrichment?.expandedTerms || []),
    ...(enrichment?.materials || []),
    ...(enrichment?.colorFamilies || []),
  ]
    .map((t) => t.toLowerCase().trim())
    .filter((t) => t.length >= 2);

  return Array.from(new Set([...rawTokens, ...extra]));
}

function scoreHaystack(
  haystack: string,
  tokens: string[],
  filters: MimiQueryFilters,
  exactIds: string[],
  canonicalId: string
): { score: number; reasons: string[] } {
  const lower = haystack.toLowerCase();
  let score = 0;
  const reasons: string[] = [];

  if (exactIds.some((id) => id.toLowerCase() === canonicalId.toLowerCase())) {
    score += 120;
    reasons.push(`Exact ID ${canonicalId}`);
  }

  if (filters.hex && lower.includes(filters.hex.toLowerCase())) {
    score += 100;
    reasons.push(`Matches ${filters.hex}`);
  }

  if (filters.colorFamily) {
    const words = COLOR_FAMILY_KEYWORDS[filters.colorFamily] || [];
    if (lower.includes(filters.colorFamily) || words.some((w) => lower.includes(w))) {
      score += 45;
      reasons.push(`${filters.colorFamily} family`);
    }
  }

  if (filters.material && lower.includes(filters.material.toLowerCase())) {
    score += 50;
    reasons.push(`Material: ${filters.material}`);
  }

  let tokenHits = 0;
  for (const token of tokens) {
    if (lower.includes(token)) {
      tokenHits += 1;
      score += token.length >= 5 ? 32 : 20;
    }
  }
  if (tokenHits > 0) {
    reasons.push(tokenHits === 1 ? `Matches "${tokens.find((t) => lower.includes(t))}"` : `Matches ${tokenHits} query terms`);
  }

  return { score, reasons };
}

export interface ExecuteMimiQueryContext {
  uid: string;
  permissions?: Partial<MimiQueryPermissions>;
  defaultSources?: MimiQuerySource[];
  activeTailorColors?: string[];
  enrichment?: SemanticQueryEnrichment | null;
  limit?: number;
}

/**
 * Executes a `MimiQuery` (or raw query string) across all Concordance-authorized chambers.
 * Returns normalized results with provenance, relevance explanations, swatches, and any
 * proposed confirmation-gated action.
 */
export function executeMimiQuery(
  rawInput: string | Partial<MimiQuery>,
  context: ExecuteMimiQueryContext
): MimiQueryResult {
  const uid = context.uid || 'ghost_user';
  const permissions: MimiQueryPermissions = {
    ownerId: context.permissions?.ownerId || uid,
    allowedSources: context.permissions?.allowedSources || ALL_MIMI_QUERY_SOURCES,
    includePrivate: context.permissions?.includePrivate ?? true,
    allowMutation: context.permissions?.allowMutation ?? true,
  };

  const { compiled, blockedSources } = compileMimiQuery(rawInput, {
    permissions,
    defaultSources: context.defaultSources,
    enrichment: context.enrichment,
  });

  const tokens = tokenizeQuery(compiled.query, context.enrichment);
  const hasFilterCriteria =
    tokens.length > 0 ||
    Boolean(compiled.filters.colorFamily) ||
    Boolean(compiled.filters.material) ||
    Boolean(compiled.filters.hex) ||
    compiled.reference_ids.length > 0;

  const items: MimiQueryResultItem[] = [];
  const matchedSwatches: QueryableSwatch[] = [];
  const authorizedSet = new Set<MimiQuerySource>(compiled.sources);

  // 1. TAILOR — Addressable Swatches
  if (authorizedSet.has('tailor')) {
    const catalog = buildQueryableSwatchCatalog(uid, context.activeTailorColors);
    for (const sw of catalog) {
      const hay = [sw.id, sw.name, sw.hex, sw.family, sw.source, sw.paletteName, sw.roleLabel]
        .filter(Boolean)
        .join(' ');
      const { score, reasons } = scoreHaystack(
        hay,
        tokens,
        compiled.filters,
        compiled.reference_ids,
        sw.id
      );

      // Boost direct name or color-family hits for swatches
      let swatchScore = score;
      if (compiled.query && sw.name.toLowerCase().includes(compiled.query.toLowerCase())) {
        swatchScore += 60;
      }
      if (compiled.filters.colorFamily && sw.family === compiled.filters.colorFamily) {
        swatchScore += 55;
      }
      if (!hasFilterCriteria) {
        swatchScore = sw.source === 'tailor' ? 30 : sw.source === 'brand' ? 25 : 15;
      }

      if (swatchScore > 0) {
        matchedSwatches.push(sw);
        items.push({
          id: `q_swatch_${sw.id}`,
          canonicalId: sw.id,
          kind: 'swatch',
          sourceChamber: 'tailor',
          title: sw.name,
          subtitle: `${sw.hex} · ${sw.family} · ${sw.id}`,
          hex: sw.hex,
          swatch: sw,
          tags: [sw.family, sw.source, sw.hex],
          visibility: sw.source === 'palette' ? 'public' : 'private',
          publicationAuthorized: sw.source === 'palette',
          provenanceLabel: `${sw.roleLabel || 'Tailor Swatch'} · ${sw.id}`,
          relevanceScore: swatchScore,
          relevanceReason: reasons[0] || `${sw.family} chromatic swatch`,
        });
      }
    }
  }

  // 2. POCKET & OPEN DESK — Canonical Destination Records + Native Pocket
  const seenPocketCanonical = new Set<string>();
  const ingestDestinationRecord = (rec: DestinationRelationRecord, chamber: 'pocket' | 'open_desk') => {
    if (rec.ownerId && rec.ownerId !== permissions.ownerId) return;
    if (!permissions.includePrivate && rec.visibility === 'private') return;
    if (seenPocketCanonical.has(rec.canonicalObjectId)) return;

    const hay = [
      rec.title,
      rec.subtitle,
      rec.excerpt,
      rec.editionTitle,
      rec.canonicalObjectId,
      CHAMBER_DISPLAY_LABELS[rec.sourceChamber],
      ...rec.tags,
    ]
      .filter(Boolean)
      .join(' ');
    const { score, reasons } = scoreHaystack(
      hay,
      tokens,
      compiled.filters,
      compiled.reference_ids,
      rec.canonicalObjectId
    );
    const effectiveScore = hasFilterCriteria ? score : 22;
    if (effectiveScore <= 0) return;

    seenPocketCanonical.add(rec.canonicalObjectId);
    items.push({
      id: `q_${chamber}_${rec.canonicalObjectId}`,
      canonicalId: rec.canonicalObjectId,
      kind: 'reference',
      sourceChamber: chamber,
      concordanceSourceType: rec.sourceType,
      title: rec.title,
      subtitle: rec.subtitle || CHAMBER_DISPLAY_LABELS[rec.sourceChamber],
      excerpt: rec.excerpt,
      imageUrl: rec.imageUrl,
      tags: rec.tags || [],
      visibility: rec.visibility,
      publicationAuthorized: rec.publicationAuthorized,
      provenanceLabel: `${MIMI_QUERY_SOURCE_LABELS[chamber]} · from ${CHAMBER_DISPLAY_LABELS[rec.sourceChamber]}`,
      relevanceScore: effectiveScore + (chamber === 'open_desk' ? 4 : 0),
      relevanceReason: reasons[0] || `Saved in ${MIMI_QUERY_SOURCE_LABELS[chamber]}`,
      editionId: rec.editionId,
      editionTitle: rec.editionTitle,
      plateNumber: rec.plateNumber,
      sourceVersion: rec.sourceVersion,
    });
  };

  if (authorizedSet.has('open_desk')) {
    for (const rec of getOpenDeskDestinationRecords(uid)) {
      ingestDestinationRecord(rec, 'open_desk');
    }
  }

  if (authorizedSet.has('pocket')) {
    for (const rec of getPocketDestinationRecords(uid)) {
      ingestDestinationRecord(rec, 'pocket');
    }
    const nativePocket = getLocalPocket(uid);
    for (const p of nativePocket) {
      if (p.userId && p.userId !== permissions.ownerId) continue;
      if (!permissions.includePrivate) continue;
      const cid = (p.content as any)?.canonicalObjectId || p.id;
      if (seenPocketCanonical.has(cid)) continue;

      const title =
        p.content?.zineTitle ||
        p.content?.plateHeadline ||
        p.content?.prompt?.slice(0, 68) ||
        'Saved Pocket Specimen';
      const tags = Array.isArray(p.content?.tags) ? p.content.tags : [];
      const hay = [title, p.content?.zineArchetype, p.content?.prompt, p.type, cid, ...tags]
        .filter(Boolean)
        .join(' ');
      const { score, reasons } = scoreHaystack(hay, tokens, compiled.filters, compiled.reference_ids, cid);
      const effectiveScore = hasFilterCriteria ? score : 20;
      if (effectiveScore <= 0) continue;

      seenPocketCanonical.add(cid);
      items.push({
        id: `q_pocket_${cid}`,
        canonicalId: cid,
        kind: 'reference',
        sourceChamber: 'pocket',
        concordanceSourceType: 'pocket_item',
        title,
        subtitle: p.content?.zineArchetype || p.type.replace(/_/g, ' '),
        excerpt: p.content?.prompt,
        imageUrl: p.content?.imageUrl,
        tags,
        visibility: 'private',
        publicationAuthorized: false,
        provenanceLabel: 'Pocket · Saved specimen',
        relevanceScore: effectiveScore,
        relevanceReason: reasons[0] || 'Saved Pocket specimen',
        editionId: p.content?.zineId,
        editionTitle: p.content?.zineTitle,
        plateNumber: p.content?.plateNumber,
        sourceVersion: 1,
      });
    }
  }

  // 3. WARDROBE — Garments & Materials
  if (authorizedSet.has('wardrobe')) {
    const garments = getLocalWardrobeItems(uid);
    for (const g of garments) {
      const visibility = g.visibility || 'private';
      if (!permissions.includePrivate && visibility === 'private') continue;
      const materialTokens = g.materials
        ? g.materials
            .split(/[,;/]+/)
            .map((part) => part.trim())
            .filter(Boolean)
        : [];
      const colorTokens = g.color
        ? g.color
            .split(/[,;/]+/)
            .map((part) => part.trim())
            .filter(Boolean)
        : [];
      const tags = [
        g.category,
        g.brandOrMaker,
        ...materialTokens,
        ...colorTokens,
        ...(g.aestheticTags || []),
      ].filter(Boolean) as string[];
      const hay = [
        g.title,
        g.brandOrMaker,
        g.category,
        g.silhouette,
        g.materials,
        g.color,
        g.stylingNotes,
        g.userCommentary,
        g.provenance,
        g.id,
        ...tags,
      ]
        .filter(Boolean)
        .join(' ');
      const { score, reasons } = scoreHaystack(hay, tokens, compiled.filters, compiled.reference_ids, g.id);
      const effectiveScore = hasFilterCriteria ? score : 18;
      if (effectiveScore <= 0) continue;

      items.push({
        id: `q_wardrobe_${g.id}`,
        canonicalId: g.id,
        kind: 'reference',
        sourceChamber: 'wardrobe',
        concordanceSourceType: 'wardrobe_item',
        title: g.title,
        subtitle: [g.brandOrMaker, g.category, materialTokens[0]].filter(Boolean).join(' · ') || 'Wardrobe Piece',
        excerpt: g.stylingNotes || g.userCommentary || g.provenance,
        imageUrl: g.imageUrl || g.images?.[0]?.url,
        tags,
        visibility,
        publicationAuthorized: Boolean(g.publicationAuthorized || visibility === 'public'),
        provenanceLabel: 'Wardrobe · Material garment record',
        relevanceScore: effectiveScore,
        relevanceReason: reasons[0] || 'Wardrobe archive piece',
        sourceVersion: g.version || 1,
      });
    }
  }

  // 4. THE EDIT — Curated Editorial Selections
  if (authorizedSet.has('edit')) {
    const edits = getLocalSavedEdits(uid);
    for (const ed of edits) {
      const visibility = ed.visibility || 'private';
      if (!permissions.includePrivate && visibility === 'private') continue;
      const hay = [
        ed.title,
        ed.subtitle,
        ed.editorialThesis,
        ed.inquiryQuestion,
        ed.alias,
        ed.id,
        ...(ed.aestheticTags || []),
      ]
        .filter(Boolean)
        .join(' ');
      const { score, reasons } = scoreHaystack(hay, tokens, compiled.filters, compiled.reference_ids, ed.id);
      const effectiveScore = hasFilterCriteria ? score : 16;
      if (effectiveScore <= 0) continue;

      items.push({
        id: `q_edit_${ed.id}`,
        canonicalId: ed.id,
        kind: 'reference',
        sourceChamber: 'edit',
        concordanceSourceType: 'edit',
        title: ed.title,
        subtitle: ed.subtitle || ed.editorialThesis || 'Curated Edit Report',
        excerpt: ed.editorialThesis || ed.inquiryQuestion,
        tags: ed.aestheticTags || [],
        visibility,
        publicationAuthorized: visibility === 'public',
        provenanceLabel: 'The Edit · Curated selection',
        relevanceScore: effectiveScore,
        relevanceReason: reasons[0] || 'Curated Edit report',
        sourceVersion: ed.version || 1,
      });
    }
  }

  // 5. SCRY — Research Findings & Lineages
  if (authorizedSet.has('scry')) {
    const findings = getLocalScryFindings(uid);
    for (const f of findings) {
      const hay = [
        f.title,
        f.category,
        f.creatorOrEra,
        f.retrievedEvidence,
        f.modelInterpretation,
        f.whyItConnects,
        f.relevanceSummary,
        f.id,
        ...(f.matchedZineKeywords || []),
      ]
        .filter(Boolean)
        .join(' ');
      const { score, reasons } = scoreHaystack(hay, tokens, compiled.filters, compiled.reference_ids, f.id);
      const effectiveScore = hasFilterCriteria ? score : 15;
      if (effectiveScore <= 0) continue;

      items.push({
        id: `q_scry_${f.id}`,
        canonicalId: f.id,
        kind: 'reference',
        sourceChamber: 'scry',
        concordanceSourceType: 'scry_finding',
        title: f.title,
        subtitle: [f.category, f.creatorOrEra].filter(Boolean).join(' · ') || 'Scry Discovery',
        excerpt: f.relevanceSummary || f.modelInterpretation || f.retrievedEvidence,
        imageUrl: f.visualPreviewUrl,
        tags: f.matchedZineKeywords || [],
        visibility: 'private',
        publicationAuthorized: false,
        provenanceLabel: 'Scry · Research finding',
        relevanceScore: effectiveScore,
        relevanceReason: reasons[0] || 'Scry lineage finding',
      });
    }
  }

  // 6. TASTE GRAPH — Anchors & Approved Continuum Motifs
  if (authorizedSet.has('taste_graph')) {
    const anchors = getLocalAnchors(uid);
    for (const anc of anchors) {
      const hay = [
        anc.label,
        anc.title,
        anc.anchorType,
        anc.description,
        anc.id,
        ...(anc.tags || []),
      ]
        .filter(Boolean)
        .join(' ');
      const { score, reasons } = scoreHaystack(hay, tokens, compiled.filters, compiled.reference_ids, anc.id);
      const effectiveScore = hasFilterCriteria ? score : 14;
      if (effectiveScore <= 0) continue;

      items.push({
        id: `q_anchor_${anc.id}`,
        canonicalId: anc.id,
        kind: 'signal',
        sourceChamber: 'taste_graph',
        title: anc.title || anc.label,
        subtitle: anc.anchorType || 'Semantic Anchor',
        excerpt: anc.description,
        tags: anc.tags && anc.tags.length > 0 ? anc.tags : [anc.anchorType || 'anchor'],
        visibility: 'private',
        publicationAuthorized: false,
        provenanceLabel: 'Taste Graph · Semantic anchor',
        relevanceScore: effectiveScore,
        relevanceReason: reasons[0] || 'Active aesthetic signal',
      });
    }

    const motifs = getLocalConcordanceMotifs(uid).filter((m) => m.approvalState === 'approved');
    for (const m of motifs) {
      const hay = [m.title, m.aliasToken, m.approvedMeaning, m.kind, m.id].filter(Boolean).join(' ');
      const { score, reasons } = scoreHaystack(hay, tokens, compiled.filters, compiled.reference_ids, m.id);
      const effectiveScore = hasFilterCriteria ? score : 14;
      if (effectiveScore <= 0) continue;

      items.push({
        id: `q_motif_${m.id}`,
        canonicalId: m.id,
        kind: 'motif',
        sourceChamber: 'taste_graph',
        concordanceSourceType: 'motif',
        title: m.title,
        subtitle: m.aliasToken,
        excerpt: m.approvedMeaning,
        tags: [m.aliasToken, m.kind].filter(Boolean),
        visibility: 'private',
        publicationAuthorized: false,
        provenanceLabel: 'Taste Graph · Approved motif',
        relevanceScore: effectiveScore,
        relevanceReason: reasons[0] || 'Approved Continuum motif',
      });
    }
  }

  // Sort deterministically by relevance score descending, then title
  items.sort((a, b) => b.relevanceScore - a.relevanceScore || a.title.localeCompare(b.title));

  const limitedItems = context.limit ? items.slice(0, context.limit) : items;

  const countsBySource: Partial<Record<MimiQuerySource, number>> = {};
  for (const item of limitedItems) {
    countsBySource[item.sourceChamber] = (countsBySource[item.sourceChamber] || 0) + 1;
  }

  // Hydrate proposedAction with concrete matched IDs if the query asked for an action
  let proposedAction: MimiQueryAction | null = compiled.action;
  if (proposedAction?.type === 'apply_to_theme') {
    const topSwatch =
      matchedSwatches.find(
        (s) => proposedAction?.swatchId && s.id.toLowerCase() === proposedAction.swatchId.toLowerCase()
      ) || matchedSwatches[0];
    if (topSwatch) {
      proposedAction = {
        ...proposedAction,
        swatchId: topSwatch.id,
        summary: `Apply ${topSwatch.name} (${topSwatch.hex} · ${topSwatch.id}) to the active theme accent.`,
      };
    } else {
      proposedAction = null;
    }
  } else if (proposedAction?.type === 'send_to_studio') {
    const routable = limitedItems.filter((i) => i.kind === 'reference' || i.kind === 'motif').slice(0, 4);
    if (routable.length > 0) {
      proposedAction = {
        ...proposedAction,
        referenceIds: routable.map((r) => r.canonicalId),
        summary: `Route ${routable.length} authorized reference${routable.length === 1 ? '' : 's'} into Studio Concordance context.`,
      };
    } else {
      proposedAction = null;
    }
  }

  return {
    compiledQuery: compiled,
    items: limitedItems,
    swatches: matchedSwatches,
    blockedSources,
    countsBySource,
    interpretationSummary: context.enrichment?.interpretationSummary,
    proposedAction,
    usedSemanticEnrichment: Boolean(context.enrichment),
  };
}

/**
 * Converts confirmed Query Intelligence results into canonical Studio bindings
 * and dispatches them into Studio without duplicating original records.
 */
export function buildStudioRoutePayloadFromQueryItems(
  uid: string,
  items: MimiQueryResultItem[],
  query: string
): StudioQueryRoutePayload {
  const bindings: ReferenceBinding[] = [];
  const universalRefs: UniversalReference[] = [];
  const itemTitles: string[] = [];

  for (const item of items) {
    if (item.kind === 'swatch') continue;
    itemTitles.push(item.title);

    const sourceType: ConcordanceSourceType =
      item.concordanceSourceType ||
      (item.sourceChamber === 'wardrobe'
        ? 'wardrobe_item'
        : item.sourceChamber === 'edit'
        ? 'edit'
        : item.sourceChamber === 'scry'
        ? 'scry_finding'
        : item.sourceChamber === 'taste_graph'
        ? 'motif'
        : 'pocket_item');

    bindings.push({
      id: `qbind_${item.canonicalId}`,
      sourceObjectId: item.canonicalId,
      sourceType: 'specimen',
      objectName: item.title,
      previewUrl: item.imageUrl,
      roles: ['aesthetic', 'citation'],
      scope: 'zine',
      influenceStrength: 80,
      userInstruction: `Retrieved via Mimi Query ("${query || item.title}") from ${MIMI_QUERY_SOURCE_LABELS[item.sourceChamber]}.`,
    });

    universalRefs.push(
      createUniversalReference({
        referenceId: `cref_q_${item.sourceChamber}_${item.canonicalId}`,
        sourceType,
        sourceId: item.canonicalId,
        sourceVersion: item.sourceVersion || 1,
        displayLabel: item.title,
        aliasToken: buildEntityAlias(sourceType, item.title),
        intent:
          sourceType === 'wardrobe_item'
            ? 'material'
            : sourceType === 'scry_finding'
            ? 'research'
            : 'feature',
        fidelity: 'interpretive',
        authorizedFields: ['metadata', 'directives'],
        publicationPermission: item.publicationAuthorized,
      })
    );
  }

  return {
    uid,
    query,
    bindings,
    universalRefs,
    itemTitles,
    createdAt: Date.now(),
  };
}

export function dispatchQueryRouteToStudio(payload: StudioQueryRoutePayload): void {
  if (typeof sessionStorage !== 'undefined') {
    try {
      sessionStorage.setItem(PENDING_STUDIO_ROUTE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage errors
    }
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<StudioQueryRoutePayload>(MIMI_QUERY_ROUTE_TO_STUDIO_EVENT, {
        detail: payload,
      })
    );
  }
}

export function consumePendingStudioQueryRoute(uid: string): StudioQueryRoutePayload | null {
  if (typeof sessionStorage === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(PENDING_STUDIO_ROUTE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StudioQueryRoutePayload;
    if (!parsed || parsed.uid !== uid) return null;
    sessionStorage.removeItem(PENDING_STUDIO_ROUTE_KEY);
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Optional server-side semantic query interpretation via Gemini (`gemini-4-hydrogen`).
 * Returns expanded conceptual facets & rationale without ever sending private chamber contents
 * to the model—local Concordance execution remains strictly authoritative.
 */
export async function requestSemanticQueryEnrichment(params: {
  query: string;
  allowedSources: MimiQuerySource[];
  activePaletteName?: string;
}): Promise<SemanticQueryEnrichment> {
  const { getAuthenticatedBearerHeaders } = await import('./commerceClient');
  const authHeaders = (await getAuthenticatedBearerHeaders().catch(() => null)) || {};
  const response = await fetch('/api/query/interpret', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify({
      query: params.query,
      allowedSources: params.allowedSources,
      activePaletteName: params.activePaletteName,
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.error || 'Semantic query interpretation is currently unavailable.');
  }

  return {
    expandedTerms: Array.isArray(data.expandedTerms) ? data.expandedTerms : [],
    materials: Array.isArray(data.materials) ? data.materials : [],
    colorFamilies: Array.isArray(data.colorFamilies) ? data.colorFamilies : [],
    recommendedSources: Array.isArray(data.recommendedSources) ? data.recommendedSources : [],
    interpretationSummary:
      typeof data.interpretationSummary === 'string' ? data.interpretationSummary : '',
  };
}

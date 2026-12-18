export type EditorialLayoutPresetId =
  | 'asymmetric-monograph'
  | 'balanced-folio'
  | 'gallery-plate'
  | 'dossier-broadsheet';

export type EditorialTypographyStyle =
  | 'editorial-serif'
  | 'book-serif'
  | 'atelier-sans'
  | 'archival-mono';

export type ZineFontStyle = 'serif' | 'sans' | 'mono';

export interface ZineFontStyleOption {
  id: ZineFontStyle;
  label: string;
  shortLabel: string;
  familyLabel: string;
  previewClass: string;
  typographyStyle: EditorialTypographyStyle;
}

export const ZINE_FONT_STYLE_OPTIONS: ZineFontStyleOption[] = [
  {
    id: 'serif',
    label: 'Serif',
    shortLabel: 'Serif',
    familyLabel: 'Cormorant Garamond · Editorial',
    previewClass: 'font-serif italic',
    typographyStyle: 'editorial-serif',
  },
  {
    id: 'sans',
    label: 'Sans-Serif',
    shortLabel: 'Sans',
    familyLabel: 'Plus Jakarta Sans · Contemporary',
    previewClass: 'font-sans font-semibold',
    typographyStyle: 'atelier-sans',
  },
  {
    id: 'mono',
    label: 'Monospace',
    shortLabel: 'Mono',
    familyLabel: 'JetBrains Mono · Archival',
    previewClass: 'font-mono font-medium',
    typographyStyle: 'archival-mono',
  },
];

export function editorialTypographyToFontStyle(
  typography?: EditorialTypographyStyle | string | null
): ZineFontStyle {
  const normalized = normalizeTypographyStyle(typography);
  if (normalized === 'atelier-sans') return 'sans';
  if (normalized === 'archival-mono') return 'mono';
  return 'serif';
}

export function fontStyleToEditorialTypography(
  style: ZineFontStyle
): EditorialTypographyStyle {
  if (style === 'sans') return 'atelier-sans';
  if (style === 'mono') return 'archival-mono';
  return 'editorial-serif';
}

export type ZineFontPairingId =
  | 'archival-editorial'
  | 'print-house-modern'
  | 'literary-folio'
  | 'swiss-broadsheet'
  | 'avant-garde-press'
  | 'archival-dossier';

export interface ZineFontPairingOption {
  id: ZineFontPairingId;
  label: string;
  shortLabel: string;
  categoryLabel: string;
  tagline: string;
  displayName: string;
  bodyName: string;
  metaName: string;
  pairSummary: string;
  headingFont: string;
  bodyFont: string;
  metaFont: string;
  headingClass: string;
  bodyClass: string;
  dropCapFontClass: string;
  fontStyle: ZineFontStyle;
  typography: EditorialTypographyStyle;
  baseBodyRem: number;
  bodyTrackingBiasEm: number;
}

export const ZINE_FONT_PAIRING_OPTIONS: ZineFontPairingOption[] = [
  {
    id: 'archival-editorial',
    label: 'Archival Editorial',
    shortLabel: 'Archival',
    categoryLabel: 'Serif + Serif',
    tagline: 'Porcelain monograph · high-contrast display & scholarly serif',
    displayName: 'Cormorant Garamond',
    bodyName: 'Source Serif 4',
    metaName: 'JetBrains Mono',
    pairSummary: 'Cormorant Garamond + Source Serif 4',
    headingFont: "'Cormorant Garamond', Georgia, serif",
    bodyFont: "'Source Serif 4', Georgia, serif",
    metaFont: "'JetBrains Mono', ui-monospace, monospace",
    headingClass: 'font-serif italic',
    bodyClass: 'font-serif',
    dropCapFontClass: 'first-letter:font-serif',
    fontStyle: 'serif',
    typography: 'editorial-serif',
    baseBodyRem: 1.06,
    bodyTrackingBiasEm: 0.001,
  },
  {
    id: 'print-house-modern',
    label: 'Print-House Modern',
    shortLabel: 'Print-House',
    categoryLabel: 'Serif + Sans',
    tagline: 'Editorial contrast · stately serif heads over crisp sans prose',
    displayName: 'Playfair Display',
    bodyName: 'Plus Jakarta Sans',
    metaName: 'Space Mono',
    pairSummary: 'Playfair Display + Plus Jakarta Sans',
    headingFont: "'Playfair Display', Georgia, serif",
    bodyFont: "'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
    metaFont: "'Space Mono', ui-monospace, monospace",
    headingClass: 'font-serif not-italic',
    bodyClass: 'font-sans',
    dropCapFontClass: 'first-letter:font-serif',
    fontStyle: 'serif',
    typography: 'editorial-serif',
    baseBodyRem: 0.97,
    bodyTrackingBiasEm: -0.003,
  },
  {
    id: 'literary-folio',
    label: 'Literary Folio',
    shortLabel: 'Literary',
    categoryLabel: 'Soft Serif + Optical',
    tagline: 'Warm book press · expressive display with optical reading serif',
    displayName: 'Fraunces',
    bodyName: 'Newsreader',
    metaName: 'JetBrains Mono',
    pairSummary: 'Fraunces + Newsreader',
    headingFont: "'Fraunces', Georgia, serif",
    bodyFont: "'Newsreader', Georgia, serif",
    metaFont: "'JetBrains Mono', ui-monospace, monospace",
    headingClass: 'font-serif italic',
    bodyClass: 'font-serif',
    dropCapFontClass: 'first-letter:font-serif',
    fontStyle: 'serif',
    typography: 'book-serif',
    baseBodyRem: 1.05,
    bodyTrackingBiasEm: 0.001,
  },
  {
    id: 'swiss-broadsheet',
    label: 'Swiss Broadsheet',
    shortLabel: 'Swiss',
    categoryLabel: 'Sans + Sans',
    tagline: 'Exhibition grid · modernist clarity & poised humanist sans',
    displayName: 'Plus Jakarta Sans',
    bodyName: 'DM Sans',
    metaName: 'JetBrains Mono',
    pairSummary: 'Plus Jakarta Sans + DM Sans',
    headingFont: "'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
    bodyFont: "'DM Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
    metaFont: "'JetBrains Mono', ui-monospace, monospace",
    headingClass: 'font-sans font-semibold tracking-tight not-italic',
    bodyClass: 'font-sans',
    dropCapFontClass: 'first-letter:font-sans first-letter:font-semibold',
    fontStyle: 'sans',
    typography: 'atelier-sans',
    baseBodyRem: 0.96,
    bodyTrackingBiasEm: -0.004,
  },
  {
    id: 'avant-garde-press',
    label: 'Avant-Garde Press',
    shortLabel: 'Avant-Garde',
    categoryLabel: 'Display + Serif',
    tagline: 'Gallery poster · sculptural display heads with literary prose',
    displayName: 'Syne',
    bodyName: 'Newsreader',
    metaName: 'Space Mono',
    pairSummary: 'Syne + Newsreader',
    headingFont: "'Syne', 'Plus Jakarta Sans', sans-serif",
    bodyFont: "'Newsreader', Georgia, serif",
    metaFont: "'Space Mono', ui-monospace, monospace",
    headingClass: 'font-sans font-semibold tracking-tight not-italic',
    bodyClass: 'font-serif',
    dropCapFontClass: 'first-letter:font-sans first-letter:font-semibold',
    fontStyle: 'sans',
    typography: 'atelier-sans',
    baseBodyRem: 1.04,
    bodyTrackingBiasEm: 0.001,
  },
  {
    id: 'archival-dossier',
    label: 'Archival Dossier',
    shortLabel: 'Dossier',
    categoryLabel: 'Mono + Mono',
    tagline: 'Field catalog · typewriter specimen heads & indexical mono body',
    displayName: 'Space Mono',
    bodyName: 'JetBrains Mono',
    metaName: 'JetBrains Mono',
    pairSummary: 'Space Mono + JetBrains Mono',
    headingFont: "'Space Mono', 'JetBrains Mono', ui-monospace, monospace",
    bodyFont: "'JetBrains Mono', 'Space Mono', ui-monospace, monospace",
    metaFont: "'JetBrains Mono', ui-monospace, monospace",
    headingClass: 'font-mono font-medium tracking-tight not-italic',
    bodyClass: 'font-mono',
    dropCapFontClass: 'first-letter:font-mono first-letter:font-semibold',
    fontStyle: 'mono',
    typography: 'archival-mono',
    baseBodyRem: 0.86,
    bodyTrackingBiasEm: -0.008,
  },
];

export const ZINE_FONT_PAIRING_BY_ID: Record<ZineFontPairingId, ZineFontPairingOption> =
  ZINE_FONT_PAIRING_OPTIONS.reduce(
    (acc, pairing) => {
      acc[pairing.id] = pairing;
      return acc;
    },
    {} as Record<ZineFontPairingId, ZineFontPairingOption>
  );

export function normalizeFontPairing(value?: unknown): ZineFontPairingId | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  const raw = String(value)
    .trim()
    .toLowerCase()
    .replace(/_/g, '-');
  if (raw in ZINE_FONT_PAIRING_BY_ID) {
    return raw as ZineFontPairingId;
  }
  return undefined;
}

export function inferDefaultFontPairing(
  typography?: EditorialTypographyStyle | string | null
): ZineFontPairingId {
  const normalized = normalizeTypographyStyle(typography);
  if (normalized === 'book-serif') return 'literary-folio';
  if (normalized === 'atelier-sans') return 'swiss-broadsheet';
  if (normalized === 'archival-mono') return 'archival-dossier';
  return 'archival-editorial';
}

export function getFontPairingDefinition(
  pairingId?: ZineFontPairingId | string | null,
  fallbackTypography?: EditorialTypographyStyle | string | null
): ZineFontPairingOption {
  const normalized = normalizeFontPairing(pairingId);
  if (normalized) return ZINE_FONT_PAIRING_BY_ID[normalized];
  return ZINE_FONT_PAIRING_BY_ID[inferDefaultFontPairing(fallbackTypography)];
}

export type ZineEditorialFontFaceId =
  | 'cormorant-garamond'
  | 'playfair-display'
  | 'fraunces'
  | 'newsreader'
  | 'source-serif-4'
  | 'plus-jakarta-sans'
  | 'dm-sans'
  | 'syne'
  | 'jetbrains-mono'
  | 'space-mono';

export interface ZineEditorialFontFace {
  id: ZineEditorialFontFaceId;
  name: string;
  shortName: string;
  category: ZineFontStyle;
  roleHint: 'display' | 'body' | 'meta' | 'versatile';
  fontFamily: string;
  headingClass: string;
  bodyClass: string;
  dropCapFontClass: string;
  typography: EditorialTypographyStyle;
  baseBodyRem: number;
  bodyTrackingBiasEm: number;
}

export const ZINE_EDITORIAL_FONT_FACES: ZineEditorialFontFace[] = [
  {
    id: 'cormorant-garamond',
    name: 'Cormorant Garamond',
    shortName: 'Cormorant',
    category: 'serif',
    roleHint: 'display',
    fontFamily: "'Cormorant Garamond', Georgia, serif",
    headingClass: 'font-serif italic',
    bodyClass: 'font-serif',
    dropCapFontClass: 'first-letter:font-serif',
    typography: 'editorial-serif',
    baseBodyRem: 1.12,
    bodyTrackingBiasEm: 0.002,
  },
  {
    id: 'playfair-display',
    name: 'Playfair Display',
    shortName: 'Playfair',
    category: 'serif',
    roleHint: 'display',
    fontFamily: "'Playfair Display', Georgia, serif",
    headingClass: 'font-serif not-italic',
    bodyClass: 'font-serif',
    dropCapFontClass: 'first-letter:font-serif',
    typography: 'editorial-serif',
    baseBodyRem: 1.03,
    bodyTrackingBiasEm: 0.001,
  },
  {
    id: 'fraunces',
    name: 'Fraunces',
    shortName: 'Fraunces',
    category: 'serif',
    roleHint: 'display',
    fontFamily: "'Fraunces', Georgia, serif",
    headingClass: 'font-serif italic',
    bodyClass: 'font-serif',
    dropCapFontClass: 'first-letter:font-serif',
    typography: 'book-serif',
    baseBodyRem: 1.04,
    bodyTrackingBiasEm: 0.001,
  },
  {
    id: 'newsreader',
    name: 'Newsreader',
    shortName: 'Newsreader',
    category: 'serif',
    roleHint: 'body',
    fontFamily: "'Newsreader', Georgia, serif",
    headingClass: 'font-serif italic',
    bodyClass: 'font-serif',
    dropCapFontClass: 'first-letter:font-serif',
    typography: 'book-serif',
    baseBodyRem: 1.05,
    bodyTrackingBiasEm: 0.001,
  },
  {
    id: 'source-serif-4',
    name: 'Source Serif 4',
    shortName: 'Source Serif',
    category: 'serif',
    roleHint: 'body',
    fontFamily: "'Source Serif 4', Georgia, serif",
    headingClass: 'font-serif not-italic',
    bodyClass: 'font-serif',
    dropCapFontClass: 'first-letter:font-serif',
    typography: 'book-serif',
    baseBodyRem: 1.03,
    bodyTrackingBiasEm: 0.001,
  },
  {
    id: 'plus-jakarta-sans',
    name: 'Plus Jakarta Sans',
    shortName: 'Jakarta',
    category: 'sans',
    roleHint: 'versatile',
    fontFamily: "'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
    headingClass: 'font-sans font-semibold tracking-tight not-italic',
    bodyClass: 'font-sans',
    dropCapFontClass: 'first-letter:font-sans first-letter:font-semibold',
    typography: 'atelier-sans',
    baseBodyRem: 0.96,
    bodyTrackingBiasEm: -0.004,
  },
  {
    id: 'dm-sans',
    name: 'DM Sans',
    shortName: 'DM Sans',
    category: 'sans',
    roleHint: 'body',
    fontFamily: "'DM Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
    headingClass: 'font-sans font-semibold tracking-tight not-italic',
    bodyClass: 'font-sans',
    dropCapFontClass: 'first-letter:font-sans first-letter:font-semibold',
    typography: 'atelier-sans',
    baseBodyRem: 0.96,
    bodyTrackingBiasEm: -0.004,
  },
  {
    id: 'syne',
    name: 'Syne',
    shortName: 'Syne',
    category: 'sans',
    roleHint: 'display',
    fontFamily: "'Syne', 'Plus Jakarta Sans', sans-serif",
    headingClass: 'font-sans font-semibold tracking-tight not-italic',
    bodyClass: 'font-sans',
    dropCapFontClass: 'first-letter:font-sans first-letter:font-semibold',
    typography: 'atelier-sans',
    baseBodyRem: 0.95,
    bodyTrackingBiasEm: -0.002,
  },
  {
    id: 'jetbrains-mono',
    name: 'JetBrains Mono',
    shortName: 'JetBrains',
    category: 'mono',
    roleHint: 'meta',
    fontFamily: "'JetBrains Mono', 'Space Mono', ui-monospace, monospace",
    headingClass: 'font-mono font-medium tracking-tight not-italic',
    bodyClass: 'font-mono',
    dropCapFontClass: 'first-letter:font-mono first-letter:font-semibold',
    typography: 'archival-mono',
    baseBodyRem: 0.86,
    bodyTrackingBiasEm: -0.008,
  },
  {
    id: 'space-mono',
    name: 'Space Mono',
    shortName: 'Space Mono',
    category: 'mono',
    roleHint: 'meta',
    fontFamily: "'Space Mono', 'JetBrains Mono', ui-monospace, monospace",
    headingClass: 'font-mono font-medium tracking-tight not-italic',
    bodyClass: 'font-mono',
    dropCapFontClass: 'first-letter:font-mono first-letter:font-semibold',
    typography: 'archival-mono',
    baseBodyRem: 0.86,
    bodyTrackingBiasEm: -0.008,
  },
];

export const ZINE_EDITORIAL_FONT_FACE_BY_ID: Record<
  ZineEditorialFontFaceId,
  ZineEditorialFontFace
> = ZINE_EDITORIAL_FONT_FACES.reduce(
  (acc, face) => {
    acc[face.id] = face;
    return acc;
  },
  {} as Record<ZineEditorialFontFaceId, ZineEditorialFontFace>
);

export function normalizeEditorialFontFaceId(
  value?: unknown
): ZineEditorialFontFaceId | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  const raw = String(value)
    .trim()
    .toLowerCase()
    .replace(/[_\s]+/g, '-');
  if (raw in ZINE_EDITORIAL_FONT_FACE_BY_ID) {
    return raw as ZineEditorialFontFaceId;
  }
  return undefined;
}

export function resolvePairingFaceIds(pairingId: ZineFontPairingId): {
  displayFaceId: ZineEditorialFontFaceId;
  bodyFaceId: ZineEditorialFontFaceId;
  metaFaceId: ZineEditorialFontFaceId;
} {
  switch (pairingId) {
    case 'print-house-modern':
      return {
        displayFaceId: 'playfair-display',
        bodyFaceId: 'plus-jakarta-sans',
        metaFaceId: 'space-mono',
      };
    case 'literary-folio':
      return {
        displayFaceId: 'fraunces',
        bodyFaceId: 'newsreader',
        metaFaceId: 'jetbrains-mono',
      };
    case 'swiss-broadsheet':
      return {
        displayFaceId: 'plus-jakarta-sans',
        bodyFaceId: 'dm-sans',
        metaFaceId: 'jetbrains-mono',
      };
    case 'avant-garde-press':
      return {
        displayFaceId: 'syne',
        bodyFaceId: 'newsreader',
        metaFaceId: 'space-mono',
      };
    case 'archival-dossier':
      return {
        displayFaceId: 'space-mono',
        bodyFaceId: 'jetbrains-mono',
        metaFaceId: 'jetbrains-mono',
      };
    case 'archival-editorial':
    default:
      return {
        displayFaceId: 'cormorant-garamond',
        bodyFaceId: 'source-serif-4',
        metaFaceId: 'jetbrains-mono',
      };
  }
}

export interface CustomFontPairingOverride {
  displayFaceId: ZineEditorialFontFaceId;
  bodyFaceId: ZineEditorialFontFaceId;
  metaFaceId: ZineEditorialFontFaceId;
  presetId?: string;
  presetName?: string;
}

export function normalizeCustomFontPairing(
  value?: unknown
): CustomFontPairingOverride | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const raw = value as Record<string, unknown>;
  const displayFaceId = normalizeEditorialFontFaceId(raw.displayFaceId);
  const bodyFaceId = normalizeEditorialFontFaceId(raw.bodyFaceId);
  const metaFaceId = normalizeEditorialFontFaceId(raw.metaFaceId) || 'jetbrains-mono';
  if (!displayFaceId || !bodyFaceId) return undefined;
  const presetId =
    typeof raw.presetId === 'string' && raw.presetId.trim().length > 0
      ? raw.presetId.trim().slice(0, 80)
      : undefined;
  const presetName =
    typeof raw.presetName === 'string' && raw.presetName.trim().length > 0
      ? raw.presetName.trim().slice(0, 80)
      : undefined;
  return {
    displayFaceId,
    bodyFaceId,
    metaFaceId,
    ...(presetId ? { presetId } : {}),
    ...(presetName ? { presetName } : {}),
  };
}

export function applyCustomFontPairing(
  base: EditorialPresentation,
  override: CustomFontPairingOverride
): EditorialPresentation {
  const normalized = normalizeCustomFontPairing(override);
  if (!normalized) return base;
  const displayFace = ZINE_EDITORIAL_FONT_FACE_BY_ID[normalized.displayFaceId];
  return {
    ...base,
    typography: displayFace.typography,
    customFontPairing: normalized,
  };
}

export function applyFontPairing(
  base: EditorialPresentation,
  pairingId: ZineFontPairingId
): EditorialPresentation {
  const pairing = ZINE_FONT_PAIRING_BY_ID[pairingId];
  if (!pairing) return base;
  return {
    ...base,
    typography: pairing.typography,
    fontPairing: pairing.id,
    customFontPairing: undefined,
  };
}

export const TITLE_FONT_WEIGHT_MIN = 300;
export const TITLE_FONT_WEIGHT_MAX = 700;
export const TITLE_FONT_WEIGHT_STEP = 10;
export const DEFAULT_TITLE_FONT_WEIGHT = 400;

export function formatTitleFontWeightLabel(weight: number): string {
  if (weight < 350) return 'Light';
  if (weight < 450) return 'Regular';
  if (weight < 550) return 'Medium';
  if (weight < 650) return 'SemiBold';
  return 'Bold';
}

export type ZineTitleTextTransform = 'capitalize' | 'uppercase' | 'lowercase';

export interface ZineTitleTextTransformOption {
  id: ZineTitleTextTransform;
  label: string;
  shortLabel: string;
  glyph: string;
}

export const ZINE_TITLE_TEXT_TRANSFORM_OPTIONS: ZineTitleTextTransformOption[] = [
  { id: 'capitalize', label: 'Capitalize', shortLabel: 'Cap', glyph: 'Aa' },
  { id: 'uppercase', label: 'Uppercase', shortLabel: 'Upper', glyph: 'AA' },
  { id: 'lowercase', label: 'Lowercase', shortLabel: 'Lower', glyph: 'aa' },
];

export const DEFAULT_TITLE_TEXT_TRANSFORM: ZineTitleTextTransform = 'capitalize';

export function normalizeTitleTextTransform(value?: unknown): ZineTitleTextTransform {
  const raw = String(value || '')
    .trim()
    .toLowerCase();
  if (raw === 'uppercase') return 'uppercase';
  if (raw === 'lowercase') return 'lowercase';
  return 'capitalize';
}

export function nextTitleTextTransform(
  current: ZineTitleTextTransform
): ZineTitleTextTransform {
  const idx = ZINE_TITLE_TEXT_TRANSFORM_OPTIONS.findIndex((opt) => opt.id === current);
  if (idx < 0) return 'uppercase';
  return ZINE_TITLE_TEXT_TRANSFORM_OPTIONS[
    (idx + 1) % ZINE_TITLE_TEXT_TRANSFORM_OPTIONS.length
  ].id;
}

export type ZineTitleTracking = 'tighter' | 'tight' | 'normal' | 'wide' | 'wider';

export interface ZineTitleTrackingOption {
  id: ZineTitleTracking;
  label: string;
  shortLabel: string;
  emValue: string;
  numericLabel: string;
  description: string;
  previewClass: string;
}

export const ZINE_TITLE_TRACKING_OPTIONS: ZineTitleTrackingOption[] = [
  {
    id: 'tighter',
    label: 'Tighter',
    shortLabel: 'Tighter',
    emValue: '-0.05em',
    numericLabel: '-0.05em',
    description: 'Compressed display headline',
    previewClass: 'tracking-[-0.05em]',
  },
  {
    id: 'tight',
    label: 'Tight',
    shortLabel: 'Tight',
    emValue: '-0.025em',
    numericLabel: '-0.025em',
    description: 'Editorial masthead default',
    previewClass: 'tracking-[-0.025em]',
  },
  {
    id: 'normal',
    label: 'Normal',
    shortLabel: 'Normal',
    emValue: '0em',
    numericLabel: '0em',
    description: 'Balanced optical neutral',
    previewClass: 'tracking-normal',
  },
  {
    id: 'wide',
    label: 'Wide',
    shortLabel: 'Wide',
    emValue: '0.06em',
    numericLabel: '+0.06em',
    description: 'Airy gallery spacing',
    previewClass: 'tracking-[0.06em]',
  },
  {
    id: 'wider',
    label: 'Wider',
    shortLabel: 'Wider',
    emValue: '0.14em',
    numericLabel: '+0.14em',
    description: 'Monumental exhibition spread',
    previewClass: 'tracking-[0.14em]',
  },
];

export const DEFAULT_TITLE_TRACKING: ZineTitleTracking = 'tight';

export function normalizeTitleTracking(value?: unknown): ZineTitleTracking {
  const raw = String(value || '')
    .trim()
    .toLowerCase();
  if (raw === 'tighter') return 'tighter';
  if (raw === 'normal') return 'normal';
  if (raw === 'wide') return 'wide';
  if (raw === 'wider') return 'wider';
  return 'tight';
}

export function resolveTitleTrackingEm(tracking: ZineTitleTracking): string {
  const match = ZINE_TITLE_TRACKING_OPTIONS.find((opt) => opt.id === tracking);
  return match ? match.emValue : '-0.025em';
}

export type ZineTitleTextAlign = 'left' | 'center' | 'right';

export function normalizeTitleTextAlign(
  value?: unknown
): ZineTitleTextAlign | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  const raw = String(value).trim().toLowerCase();
  if (raw === 'left') return 'left';
  if (raw === 'center') return 'center';
  if (raw === 'right') return 'right';
  return undefined;
}

export interface ZineTitleColorSwatch {
  id: string;
  label: string;
  hex: string;
  note: string;
}

export const ZINE_TITLE_COLOR_SWATCHES: ZineTitleColorSwatch[] = [
  { id: 'archival-ink', label: 'Archival Ink', hex: '#141413', note: 'Deep letterpress charcoal' },
  { id: 'warm-charcoal', label: 'Warm Stone', hex: '#292524', note: 'Antique limestone ink' },
  { id: 'terracotta', label: 'Terracotta', hex: '#9A3412', note: 'Curatorial clay accent' },
  { id: 'deep-lapis', label: 'Deep Lapis', hex: '#1E3A8A', note: 'Archival ultramarine' },
  { id: 'forest-ink', label: 'Forest Ink', hex: '#14532D', note: 'Botanical press green' },
  { id: 'plum-noir', label: 'Plum Noir', hex: '#5C3A52', note: 'Atelier aubergine' },
  { id: 'bronze-ochre', label: 'Bronze', hex: '#78350F', note: 'Iron-gall sepia' },
  { id: 'slate-mist', label: 'Gallery Slate', hex: '#475569', note: 'Cool curatorial slate' },
  { id: 'alabaster', label: 'Alabaster', hex: '#FAF8F5', note: 'Light ink for dark themes' },
];

export function normalizeTitleColor(value?: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  const raw = String(value).trim();
  if (!raw || raw.toLowerCase() === 'auto' || raw.toLowerCase() === 'default') {
    return undefined;
  }
  const shortMatch = raw.match(/^#([0-9a-fA-F]{3})$/);
  if (shortMatch) {
    const [r, g, b] = shortMatch[1].split('');
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  const fullMatch = raw.match(/^#([0-9a-fA-F]{6})$/);
  if (fullMatch) {
    return `#${fullMatch[1].toUpperCase()}`;
  }
  return undefined;
}

export const TITLE_SHADOW_INTENSITY_MIN = 0;
export const TITLE_SHADOW_INTENSITY_MAX = 100;
export const DEFAULT_TITLE_SHADOW_INTENSITY = 0;

export const TITLE_SHADOW_BLUR_MIN = 0;
export const TITLE_SHADOW_BLUR_MAX = 24;
export const DEFAULT_TITLE_SHADOW_BLUR = 6;

export function normalizeTitleShadowIntensity(value?: unknown): number {
  if (value === null || value === undefined || value === '') {
    return DEFAULT_TITLE_SHADOW_INTENSITY;
  }
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return DEFAULT_TITLE_SHADOW_INTENSITY;
  return Math.min(
    TITLE_SHADOW_INTENSITY_MAX,
    Math.max(TITLE_SHADOW_INTENSITY_MIN, Math.round(num))
  );
}

export function normalizeTitleShadowBlur(value?: unknown): number {
  if (value === null || value === undefined || value === '') {
    return DEFAULT_TITLE_SHADOW_BLUR;
  }
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return DEFAULT_TITLE_SHADOW_BLUR;
  return Math.min(
    TITLE_SHADOW_BLUR_MAX,
    Math.max(TITLE_SHADOW_BLUR_MIN, Math.round(num))
  );
}

export function formatTitleShadowElevationLabel(intensity?: number): string {
  const safe = normalizeTitleShadowIntensity(intensity);
  if (safe <= 0) return 'Flat';
  if (safe <= 25) return 'Subtle';
  if (safe <= 55) return 'Lifted';
  if (safe <= 80) return 'Elevated';
  return 'Deep';
}

export function buildTitleTextShadowCss(
  intensity?: number,
  blurPx?: number
): string | undefined {
  const safeIntensity = normalizeTitleShadowIntensity(intensity);
  if (safeIntensity <= 0) return undefined;
  const safeBlur = normalizeTitleShadowBlur(blurPx);
  const ratio = safeIntensity / 100;
  const offsetY = Math.max(1, Math.round(1 + ratio * 3));
  const primaryAlpha = Math.round((0.08 + ratio * 0.52) * 100) / 100;
  const primary = `0 ${offsetY}px ${safeBlur}px rgba(20, 20, 19, ${primaryAlpha})`;
  if (safeBlur >= 4) {
    const tightBlur = Math.max(1, Math.round(safeBlur * 0.35));
    const tightAlpha = Math.round(primaryAlpha * 0.5 * 100) / 100;
    return `${primary}, 0 1px ${tightBlur}px rgba(20, 20, 19, ${tightAlpha})`;
  }
  return primary;
}

export const TITLE_LINE_HEIGHT_MIN = 0.85;
export const TITLE_LINE_HEIGHT_MAX = 1.6;
export const TITLE_LINE_HEIGHT_STEP = 0.05;
export const DEFAULT_TITLE_LINE_HEIGHT = 1.0;

export function normalizeTitleLineHeight(value?: unknown): number {
  if (value === null || value === undefined || value === '') {
    return DEFAULT_TITLE_LINE_HEIGHT;
  }
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return DEFAULT_TITLE_LINE_HEIGHT;
  const clamped = Math.min(TITLE_LINE_HEIGHT_MAX, Math.max(TITLE_LINE_HEIGHT_MIN, num));
  return Math.round(clamped / TITLE_LINE_HEIGHT_STEP) * TITLE_LINE_HEIGHT_STEP === 0
    ? DEFAULT_TITLE_LINE_HEIGHT
    : Math.round(Math.round(clamped / TITLE_LINE_HEIGHT_STEP) * TITLE_LINE_HEIGHT_STEP * 100) / 100;
}

export function formatTitleLineHeightLabel(lineHeight: number): string {
  const safe = normalizeTitleLineHeight(lineHeight);
  if (safe <= 0.9) return 'Tight';
  if (safe <= 1.05) return 'Editorial';
  if (safe <= 1.25) return 'Balanced';
  if (safe <= 1.4) return 'Airy';
  return 'Open';
}

export function resolveTitleVerticalRhythmRem(lineHeight: number): string {
  const safe = normalizeTitleLineHeight(lineHeight);
  const progress =
    (safe - TITLE_LINE_HEIGHT_MIN) / (TITLE_LINE_HEIGHT_MAX - TITLE_LINE_HEIGHT_MIN);
  const rem = Math.round((0.45 + progress * 1.15) * 100) / 100;
  return `${rem}rem`;
}

export type ZineTitlePresetId = 'minimal-serif' | 'bold-mono' | 'elegant-sans';

export interface ZineTitleTypographyPreset {
  id: ZineTitlePresetId;
  label: string;
  shortLabel: string;
  description: string;
  fontStyle: ZineFontStyle;
  typography: EditorialTypographyStyle;
  titleFontWeight: number;
  titleTextTransform: ZineTitleTextTransform;
  titleTracking: ZineTitleTracking;
  titleTextAlign: ZineTitleTextAlign;
  previewClass: string;
}

export const ZINE_TITLE_TYPOGRAPHY_PRESETS: ZineTitleTypographyPreset[] = [
  {
    id: 'minimal-serif',
    label: 'Minimal Serif',
    shortLabel: 'Minimal Serif',
    description: 'Light editorial serif · tight tracking · left aligned',
    fontStyle: 'serif',
    typography: 'editorial-serif',
    titleFontWeight: 300,
    titleTextTransform: 'capitalize',
    titleTracking: 'tight',
    titleTextAlign: 'left',
    previewClass: 'font-serif font-light',
  },
  {
    id: 'bold-mono',
    label: 'Bold Mono',
    shortLabel: 'Bold Mono',
    description: 'Bold archival mono · uppercase · wide tracking',
    fontStyle: 'mono',
    typography: 'archival-mono',
    titleFontWeight: 700,
    titleTextTransform: 'uppercase',
    titleTracking: 'wide',
    titleTextAlign: 'left',
    previewClass: 'font-mono font-bold uppercase',
  },
  {
    id: 'elegant-sans',
    label: 'Elegant Sans',
    shortLabel: 'Elegant Sans',
    description: 'Medium atelier sans · balanced tracking · centered',
    fontStyle: 'sans',
    typography: 'atelier-sans',
    titleFontWeight: 500,
    titleTextTransform: 'capitalize',
    titleTracking: 'normal',
    titleTextAlign: 'center',
    previewClass: 'font-sans font-medium',
  },
];

export function detectActiveTitleTypographyPreset(
  presentation: Pick<
    EditorialPresentation,
    'typography' | 'titleFontWeight' | 'titleTextTransform' | 'titleTracking' | 'titleTextAlign' | 'symmetry'
  >
): ZineTitlePresetId | null {
  const activeFontStyle = editorialTypographyToFontStyle(presentation.typography);
  const activeWeight = clampNumber(
    presentation.titleFontWeight,
    DEFAULT_TITLE_FONT_WEIGHT,
    TITLE_FONT_WEIGHT_MIN,
    TITLE_FONT_WEIGHT_MAX
  );
  const activeTransform = normalizeTitleTextTransform(presentation.titleTextTransform);
  const activeTracking = normalizeTitleTracking(presentation.titleTracking);
  const activeAlign: ZineTitleTextAlign =
    normalizeTitleTextAlign(presentation.titleTextAlign) ||
    ((presentation.symmetry ?? 34) >= 65 ? 'center' : 'left');

  const matched = ZINE_TITLE_TYPOGRAPHY_PRESETS.find(
    (preset) =>
      preset.fontStyle === activeFontStyle &&
      preset.titleFontWeight === activeWeight &&
      preset.titleTextTransform === activeTransform &&
      preset.titleTracking === activeTracking &&
      preset.titleTextAlign === activeAlign
  );
  return matched ? matched.id : null;
}

export function applyTitleTypographyPreset(
  base: EditorialPresentation,
  presetId: ZineTitlePresetId
): EditorialPresentation {
  const preset = ZINE_TITLE_TYPOGRAPHY_PRESETS.find((item) => item.id === presetId);
  if (!preset) return base;
  return {
    ...base,
    typography: preset.typography,
    fontPairing: undefined,
    customFontPairing: undefined,
    titleFontWeight: preset.titleFontWeight,
    titleTextTransform: preset.titleTextTransform,
    titleTracking: preset.titleTracking,
    titleTextAlign: preset.titleTextAlign,
  };
}

export type EditorialSpacingMode = 'generous' | 'balanced' | 'compact';

export type EditorialImageCadence =
  | 'cinematic-alternating'
  | 'paired-spread'
  | 'plate-led'
  | 'essay-led';

export type EditorialReadingMode = 'scroll' | 'spread';

export type EditorialMarginPreset =
  | 'narrow'
  | 'editorial'
  | 'archival'
  | 'gallery'
  | 'custom';

export interface EditorialCustomMargins {
  /** Horizontal plate inset margin in px (16..96) */
  inlinePx: number;
  /** Vertical plate inset margin in px (16..96) */
  blockPx: number;
  /** Optimal reading line measure in characters (46..80ch) */
  measureCh: number;
}

export interface EditorialMarginPresetDefinition {
  id: Exclude<EditorialMarginPreset, 'custom'>;
  label: string;
  tagline: string;
  margins: EditorialCustomMargins;
}

export const EDITORIAL_MARGIN_PRESETS: Record<
  Exclude<EditorialMarginPreset, 'custom'>,
  EditorialMarginPresetDefinition
> = {
  narrow: {
    id: 'narrow',
    label: 'Narrow',
    tagline: 'Dense dossier framing · wide 72ch measure',
    margins: { inlinePx: 22, blockPx: 24, measureCh: 72 },
  },
  editorial: {
    id: 'editorial',
    label: 'Editorial',
    tagline: 'Classical monograph margins · 64ch measure',
    margins: { inlinePx: 38, blockPx: 40, measureCh: 64 },
  },
  archival: {
    id: 'archival',
    label: 'Archival',
    tagline: 'Museum paperspace · poised 58ch measure',
    margins: { inlinePx: 54, blockPx: 56, measureCh: 58 },
  },
  gallery: {
    id: 'gallery',
    label: 'Gallery',
    tagline: 'Deep exhibition matting · poetic 52ch measure',
    margins: { inlinePx: 74, blockPx: 68, measureCh: 52 },
  },
};

export const ORDERED_MARGIN_PRESETS: EditorialMarginPresetDefinition[] = [
  EDITORIAL_MARGIN_PRESETS.narrow,
  EDITORIAL_MARGIN_PRESETS.editorial,
  EDITORIAL_MARGIN_PRESETS.archival,
  EDITORIAL_MARGIN_PRESETS.gallery,
];

export interface OpticalScalePreset {
  value: number;
  label: string;
  note: string;
}

export const OPTICAL_SCALE_PRESETS: OpticalScalePreset[] = [
  { value: 92, label: 'Intimate', note: '92% scholarly folio' },
  { value: 100, label: 'Exhibition', note: '100% canonical ratio' },
  { value: 108, label: 'Monograph', note: '108% heightened contrast' },
  { value: 118, label: 'Large Print', note: '118% gallery legibility' },
];

export interface EditorialPresentation {
  schemaVersion: 1;
  preset: EditorialLayoutPresetId;
  typography: EditorialTypographyStyle;
  /** Curated display + body + caption font pairing override */
  fontPairing?: ZineFontPairingId;
  /** Custom mix-and-match Display + Body + Meta face override (or saved custom editorial preset) */
  customFontPairing?: CustomFontPairingOverride;
  spacing: EditorialSpacingMode;
  /** 0 = strongly asymmetric editorial grid, 100 = classical centered symmetry */
  symmetry: number;
  imageCadence: EditorialImageCadence;
  /** 25..80 percentage visual plate emphasis vs body prose */
  imageToTextRatio: number;
  readingMode: EditorialReadingMode;
  /** Optical typography scale percentage (85..125, default 100) driving proportional optical sizing, tracking, and leading */
  opticalScale?: number;
  /** Dynamic zine title typography weight (300..700, default 400) */
  titleFontWeight?: number;
  /** Dynamic zine title text-transform (capitalize | uppercase | lowercase) */
  titleTextTransform?: ZineTitleTextTransform;
  /** Dynamic zine title letter-spacing preset (tighter | tight | normal | wide | wider) */
  titleTracking?: ZineTitleTracking;
  /** Explicit zine title alignment override (left | center | right) */
  titleTextAlign?: ZineTitleTextAlign;
  /** Optional custom hex color override for zine title text (#RRGGBB) */
  titleColor?: string;
  /** Dynamic zine title text-shadow intensity (0..100, default 0 = off) */
  titleShadowIntensity?: number;
  /** Dynamic zine title text-shadow blur radius in px (0..24, default 6) */
  titleShadowBlur?: number;
  /** Dynamic zine title line-height and vertical rhythm multiplier (0.85..1.6, default 1.0) */
  titleLineHeight?: number;
  /** Named plate margin geometry or 'custom' when manually adjusted */
  marginPreset?: EditorialMarginPreset;
  /** Explicit custom plate margins and reading column measure (ch) */
  customMargins?: EditorialCustomMargins;
  /** Enables restrained, coherent tactile haptics during page turns & instrument ticks */
  hapticsEnabled?: boolean;
  source?: 'tailor-default' | 'studio-override' | 'reader-restyle';
  updatedAt?: string;
}

export interface EditorialPresetDefinition {
  id: EditorialLayoutPresetId;
  name: string;
  tagline: string;
  description: string;
  defaults: Omit<EditorialPresentation, 'schemaVersion' | 'source' | 'updatedAt'>;
  previewBars: {
    gridMode: 'asymmetric' | 'balanced' | 'gallery' | 'broadsheet';
    mediaSpan: number;
    textSpan: number;
  };
}

export const EDITORIAL_LAYOUT_PRESETS: Record<
  EditorialLayoutPresetId,
  EditorialPresetDefinition
> = {
  'asymmetric-monograph': {
    id: 'asymmetric-monograph',
    name: 'Asymmetric Monograph',
    tagline: 'Quiet-luxury 70/30 gallery rhythm',
    description:
      'Alternating wide plates, offset curatorial margin notes, generous porcelain paperspace, and drop-cap prose.',
    defaults: {
      preset: 'asymmetric-monograph',
      typography: 'editorial-serif',
      spacing: 'generous',
      symmetry: 34,
      imageCadence: 'cinematic-alternating',
      imageToTextRatio: 64,
      readingMode: 'scroll',
      opticalScale: 100,
      marginPreset: 'archival',
      customMargins: { ...EDITORIAL_MARGIN_PRESETS.archival.margins },
      hapticsEnabled: true,
    },
    previewBars: {
      gridMode: 'asymmetric',
      mediaSpan: 7,
      textSpan: 5,
    },
  },
  'balanced-folio': {
    id: 'balanced-folio',
    name: 'Balanced Folio',
    tagline: 'Classical porcelain exhibition catalog',
    description:
      'Harmonized 55/45 plate-to-essay cadence with centered chapter openings and measured dual-column print symmetry.',
    defaults: {
      preset: 'balanced-folio',
      typography: 'book-serif',
      spacing: 'balanced',
      symmetry: 74,
      imageCadence: 'paired-spread',
      imageToTextRatio: 55,
      readingMode: 'scroll',
      opticalScale: 102,
      marginPreset: 'editorial',
      customMargins: { ...EDITORIAL_MARGIN_PRESETS.editorial.margins },
      hapticsEnabled: true,
    },
    previewBars: {
      gridMode: 'balanced',
      mediaSpan: 6,
      textSpan: 6,
    },
  },
  'gallery-plate': {
    id: 'gallery-plate',
    name: 'Gallery Plate',
    tagline: 'Image-forward exhibition sequence',
    description:
      'Full-bleed museum-matted plates with restrained accession captions and quiet curatorial wall copy.',
    defaults: {
      preset: 'gallery-plate',
      typography: 'editorial-serif',
      spacing: 'generous',
      symmetry: 52,
      imageCadence: 'plate-led',
      imageToTextRatio: 76,
      readingMode: 'spread',
      opticalScale: 104,
      marginPreset: 'gallery',
      customMargins: { ...EDITORIAL_MARGIN_PRESETS.gallery.margins },
      hapticsEnabled: true,
    },
    previewBars: {
      gridMode: 'gallery',
      mediaSpan: 9,
      textSpan: 3,
    },
  },
  'dossier-broadsheet': {
    id: 'dossier-broadsheet',
    name: 'Dossier Broadsheet',
    tagline: 'Structured archival & research monograph',
    description:
      'Text-led analytical columns paired with compact plate callouts, crisp indexical rules, and dense evidence notes.',
    defaults: {
      preset: 'dossier-broadsheet',
      typography: 'atelier-sans',
      spacing: 'compact',
      symmetry: 42,
      imageCadence: 'essay-led',
      imageToTextRatio: 40,
      readingMode: 'scroll',
      opticalScale: 96,
      marginPreset: 'narrow',
      customMargins: { ...EDITORIAL_MARGIN_PRESETS.narrow.margins },
      hapticsEnabled: true,
    },
    previewBars: {
      gridMode: 'broadsheet',
      mediaSpan: 4,
      textSpan: 8,
    },
  },
};

export const ORDERED_EDITORIAL_PRESETS: EditorialPresetDefinition[] = [
  EDITORIAL_LAYOUT_PRESETS['asymmetric-monograph'],
  EDITORIAL_LAYOUT_PRESETS['balanced-folio'],
  EDITORIAL_LAYOUT_PRESETS['gallery-plate'],
  EDITORIAL_LAYOUT_PRESETS['dossier-broadsheet'],
];

export const DEFAULT_EDITORIAL_PRESENTATION: EditorialPresentation = {
  schemaVersion: 1,
  ...EDITORIAL_LAYOUT_PRESETS['asymmetric-monograph'].defaults,
  source: 'tailor-default',
};

function clampNumber(value: unknown, fallback: number, min: number, max: number): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

export function normalizeTypographyStyle(value?: unknown): EditorialTypographyStyle {
  const raw = String(value || '')
    .trim()
    .toLowerCase();
  if (raw === 'book-serif' || raw.includes('book') || raw.includes('lora') || raw.includes('literary')) {
    return 'book-serif';
  }
  if (raw === 'atelier-sans' || raw.includes('sans') || raw.includes('grotesk') || raw.includes('swiss')) {
    return 'atelier-sans';
  }
  if (raw === 'archival-mono' || raw.includes('mono') || raw.includes('brutalist') || raw.includes('indexical')) {
    return 'archival-mono';
  }
  return 'editorial-serif';
}

export function normalizeSpacingMode(value?: unknown): EditorialSpacingMode {
  const raw = String(value || '')
    .trim()
    .toLowerCase();
  if (raw === 'compact' || raw === 'tight' || raw === 'dense' || raw === 'minimal') {
    return 'compact';
  }
  if (raw === 'balanced' || raw === 'measured' || raw === 'moderate' || raw === 'standard') {
    return 'balanced';
  }
  return 'generous';
}

export function normalizeImageCadence(value?: unknown): EditorialImageCadence {
  const raw = String(value || '')
    .trim()
    .toLowerCase();
  if (raw === 'paired-spread' || raw === 'paired' || raw === 'balanced') return 'paired-spread';
  if (raw === 'plate-led' || raw === 'gallery' || raw === 'visual-led') return 'plate-led';
  if (raw === 'essay-led' || raw === 'text-led' || raw === 'dossier') return 'essay-led';
  return 'cinematic-alternating';
}

export function normalizeLayoutPreset(value?: unknown): EditorialLayoutPresetId {
  const raw = String(value || '')
    .trim()
    .toLowerCase();
  if (raw === 'balanced-folio') return 'balanced-folio';
  if (raw === 'gallery-plate') return 'gallery-plate';
  if (raw === 'dossier-broadsheet') return 'dossier-broadsheet';
  return 'asymmetric-monograph';
}

export function normalizeReadingMode(value?: unknown): EditorialReadingMode {
  const raw = String(value || '')
    .trim()
    .toLowerCase();
  return raw === 'spread' || raw === 'flip' ? 'spread' : 'scroll';
}

export function normalizeMarginPreset(value?: unknown): EditorialMarginPreset {
  const raw = String(value || '')
    .trim()
    .toLowerCase();
  if (raw === 'narrow') return 'narrow';
  if (raw === 'editorial') return 'editorial';
  if (raw === 'archival') return 'archival';
  if (raw === 'gallery') return 'gallery';
  if (raw === 'custom') return 'custom';
  return 'archival';
}

export function normalizeCustomMargins(
  input?: Partial<EditorialCustomMargins> | null,
  fallback: EditorialCustomMargins = EDITORIAL_MARGIN_PRESETS.archival.margins
): EditorialCustomMargins {
  return {
    inlinePx: clampNumber(input?.inlinePx, fallback.inlinePx, 16, 96),
    blockPx: clampNumber(input?.blockPx, fallback.blockPx, 16, 96),
    measureCh: clampNumber(input?.measureCh, fallback.measureCh, 46, 80),
  };
}

/**
 * Normalizes any partial or legacy EditorialPresentation object into a complete,
 * validated contract without mutating semantic content.
 */
export function normalizeEditorialPresentation(
  input?: Partial<EditorialPresentation> | null,
  fallback: EditorialPresentation = DEFAULT_EDITORIAL_PRESENTATION
): EditorialPresentation {
  if (!input || typeof input !== 'object') {
    const baseMargins = fallback.customMargins
      ? normalizeCustomMargins(fallback.customMargins)
      : { ...EDITORIAL_MARGIN_PRESETS.archival.margins };
    return {
      ...fallback,
      schemaVersion: 1,
      ...(normalizeFontPairing(fallback.fontPairing)
        ? { fontPairing: normalizeFontPairing(fallback.fontPairing) }
        : {}),
      ...(normalizeCustomFontPairing(fallback.customFontPairing)
        ? { customFontPairing: normalizeCustomFontPairing(fallback.customFontPairing) }
        : {}),
      opticalScale: clampNumber(fallback.opticalScale, 100, 85, 125),
      titleFontWeight: clampNumber(
        fallback.titleFontWeight,
        DEFAULT_TITLE_FONT_WEIGHT,
        TITLE_FONT_WEIGHT_MIN,
        TITLE_FONT_WEIGHT_MAX
      ),
      titleTextTransform: normalizeTitleTextTransform(
        fallback.titleTextTransform || DEFAULT_TITLE_TEXT_TRANSFORM
      ),
      titleTracking: normalizeTitleTracking(
        fallback.titleTracking || DEFAULT_TITLE_TRACKING
      ),
      ...(normalizeTitleTextAlign(fallback.titleTextAlign)
        ? { titleTextAlign: normalizeTitleTextAlign(fallback.titleTextAlign) }
        : {}),
      ...(normalizeTitleColor(fallback.titleColor)
        ? { titleColor: normalizeTitleColor(fallback.titleColor) }
        : {}),
      titleShadowIntensity: normalizeTitleShadowIntensity(fallback.titleShadowIntensity),
      titleShadowBlur: normalizeTitleShadowBlur(fallback.titleShadowBlur),
      titleLineHeight: normalizeTitleLineHeight(fallback.titleLineHeight),
      marginPreset: normalizeMarginPreset(fallback.marginPreset || 'archival'),
      customMargins: baseMargins,
      hapticsEnabled: fallback.hapticsEnabled ?? true,
    };
  }
  const preset = input.preset ? normalizeLayoutPreset(input.preset) : fallback.preset;
  const presetBase = EDITORIAL_LAYOUT_PRESETS[preset].defaults;

  const fallbackPresetMargins =
    fallback.customMargins ||
    presetBase.customMargins ||
    EDITORIAL_MARGIN_PRESETS.archival.margins;

  const rawMarginPreset = input.marginPreset
    ? normalizeMarginPreset(input.marginPreset)
    : fallback.marginPreset
    ? normalizeMarginPreset(fallback.marginPreset)
    : presetBase.marginPreset || 'archival';

  const resolvedMargins =
    rawMarginPreset === 'custom'
      ? normalizeCustomMargins(input.customMargins, fallbackPresetMargins)
      : input.customMargins
      ? normalizeCustomMargins(
          input.customMargins,
          EDITORIAL_MARGIN_PRESETS[rawMarginPreset].margins
        )
      : { ...EDITORIAL_MARGIN_PRESETS[rawMarginPreset].margins };

  const resolvedFontPairing =
    'fontPairing' in input
      ? normalizeFontPairing(input.fontPairing)
      : normalizeFontPairing(fallback.fontPairing ?? presetBase.fontPairing);
  const resolvedCustomFontPairing =
    'customFontPairing' in input
      ? normalizeCustomFontPairing(input.customFontPairing)
      : normalizeCustomFontPairing(fallback.customFontPairing ?? presetBase.customFontPairing);

  return {
    schemaVersion: 1,
    preset,
    typography: input.typography
      ? normalizeTypographyStyle(input.typography)
      : fallback.typography || presetBase.typography,
    ...(resolvedFontPairing ? { fontPairing: resolvedFontPairing } : {}),
    ...(resolvedCustomFontPairing ? { customFontPairing: resolvedCustomFontPairing } : {}),
    spacing: input.spacing
      ? normalizeSpacingMode(input.spacing)
      : fallback.spacing || presetBase.spacing,
    symmetry: clampNumber(
      input.symmetry,
      fallback.symmetry ?? presetBase.symmetry,
      0,
      100
    ),
    imageCadence: input.imageCadence
      ? normalizeImageCadence(input.imageCadence)
      : fallback.imageCadence || presetBase.imageCadence,
    imageToTextRatio: clampNumber(
      input.imageToTextRatio,
      fallback.imageToTextRatio ?? presetBase.imageToTextRatio,
      25,
      80
    ),
    readingMode: input.readingMode
      ? normalizeReadingMode(input.readingMode)
      : fallback.readingMode || presetBase.readingMode,
    opticalScale: clampNumber(
      input.opticalScale,
      fallback.opticalScale ?? presetBase.opticalScale ?? 100,
      85,
      125
    ),
    titleFontWeight: clampNumber(
      input.titleFontWeight,
      fallback.titleFontWeight ?? presetBase.titleFontWeight ?? DEFAULT_TITLE_FONT_WEIGHT,
      TITLE_FONT_WEIGHT_MIN,
      TITLE_FONT_WEIGHT_MAX
    ),
    titleTextTransform: normalizeTitleTextTransform(
      input.titleTextTransform ??
        fallback.titleTextTransform ??
        presetBase.titleTextTransform ??
        DEFAULT_TITLE_TEXT_TRANSFORM
    ),
    titleTracking: normalizeTitleTracking(
      input.titleTracking ??
        fallback.titleTracking ??
        presetBase.titleTracking ??
        DEFAULT_TITLE_TRACKING
    ),
    ...(normalizeTitleTextAlign(
      input.titleTextAlign ?? fallback.titleTextAlign ?? presetBase.titleTextAlign
    )
      ? {
          titleTextAlign: normalizeTitleTextAlign(
            input.titleTextAlign ?? fallback.titleTextAlign ?? presetBase.titleTextAlign
          ),
        }
      : {}),
    ...('titleColor' in input
      ? normalizeTitleColor(input.titleColor)
        ? { titleColor: normalizeTitleColor(input.titleColor) }
        : {}
      : normalizeTitleColor(fallback.titleColor ?? presetBase.titleColor)
      ? { titleColor: normalizeTitleColor(fallback.titleColor ?? presetBase.titleColor) }
      : {}),
    titleShadowIntensity: normalizeTitleShadowIntensity(
      input.titleShadowIntensity ??
        fallback.titleShadowIntensity ??
        presetBase.titleShadowIntensity ??
        DEFAULT_TITLE_SHADOW_INTENSITY
    ),
    titleShadowBlur: normalizeTitleShadowBlur(
      input.titleShadowBlur ??
        fallback.titleShadowBlur ??
        presetBase.titleShadowBlur ??
        DEFAULT_TITLE_SHADOW_BLUR
    ),
    titleLineHeight: normalizeTitleLineHeight(
      input.titleLineHeight ??
        fallback.titleLineHeight ??
        presetBase.titleLineHeight ??
        DEFAULT_TITLE_LINE_HEIGHT
    ),
    marginPreset: rawMarginPreset,
    customMargins: resolvedMargins,
    hapticsEnabled:
      typeof input.hapticsEnabled === 'boolean'
        ? input.hapticsEnabled
        : fallback.hapticsEnabled ?? presetBase.hapticsEnabled ?? true,
    source: input.source || fallback.source || 'tailor-default',
    updatedAt: input.updatedAt || fallback.updatedAt,
  };
}

/**
 * Builds a complete EditorialPresentation from Tailor calibration composition fields
 * (backward-compatible with legacy Tailor calibration profiles that only stored raw sliders).
 */
export function derivePresentationFromTailorCalibration(calibration?: {
  composition?: {
    typography?: string;
    spacing?: string;
    symmetry?: number | string;
    imageToTextRatio?: number | string;
    imageCadence?: string;
    layoutPreset?: string;
    readingMode?: string;
    opticalScale?: number | string;
    marginPreset?: string;
    customMargins?: Partial<EditorialCustomMargins>;
    hapticsEnabled?: boolean;
  };
  editorialPresentation?: Partial<EditorialPresentation>;
} | null): EditorialPresentation {
  if (!calibration) {
    return normalizeEditorialPresentation(DEFAULT_EDITORIAL_PRESENTATION);
  }
  const comp = calibration.composition;
  const explicit = calibration.editorialPresentation;

  const symmetry = clampNumber(
    explicit?.symmetry ?? comp?.symmetry,
    DEFAULT_EDITORIAL_PRESENTATION.symmetry,
    0,
    100
  );
  const imageToTextRatio = clampNumber(
    explicit?.imageToTextRatio ?? comp?.imageToTextRatio,
    DEFAULT_EDITORIAL_PRESENTATION.imageToTextRatio,
    25,
    80
  );

  let inferredPreset: EditorialLayoutPresetId = 'asymmetric-monograph';
  if (explicit?.preset || comp?.layoutPreset) {
    inferredPreset = normalizeLayoutPreset(explicit?.preset || comp?.layoutPreset);
  } else if (imageToTextRatio >= 72) {
    inferredPreset = 'gallery-plate';
  } else if (imageToTextRatio <= 45) {
    inferredPreset = 'dossier-broadsheet';
  } else if (symmetry >= 66) {
    inferredPreset = 'balanced-folio';
  }

  const presetDefaults = EDITORIAL_LAYOUT_PRESETS[inferredPreset].defaults;

  return normalizeEditorialPresentation({
    preset: inferredPreset,
    typography: normalizeTypographyStyle(explicit?.typography ?? comp?.typography),
    ...(normalizeFontPairing(explicit?.fontPairing)
      ? { fontPairing: normalizeFontPairing(explicit?.fontPairing) }
      : {}),
    spacing: normalizeSpacingMode(explicit?.spacing ?? comp?.spacing),
    symmetry,
    imageCadence: normalizeImageCadence(
      explicit?.imageCadence ?? comp?.imageCadence ?? presetDefaults.imageCadence
    ),
    imageToTextRatio,
    readingMode: normalizeReadingMode(
      explicit?.readingMode ?? comp?.readingMode ?? presetDefaults.readingMode
    ),
    opticalScale: clampNumber(
      explicit?.opticalScale ?? comp?.opticalScale,
      presetDefaults.opticalScale ?? 100,
      85,
      125
    ),
    marginPreset:
      explicit?.marginPreset ??
      (comp?.marginPreset ? normalizeMarginPreset(comp.marginPreset) : presetDefaults.marginPreset),
    customMargins: explicit?.customMargins ?? (comp?.customMargins as EditorialCustomMargins | undefined),
    hapticsEnabled: explicit?.hapticsEnabled ?? comp?.hapticsEnabled ?? true,
    source: explicit?.source || 'tailor-default',
    updatedAt: explicit?.updatedAt,
  });
}

/**
 * Applies a named layout preset while keeping an optional readingMode or explicit overrides.
 */
export function applyEditorialPreset(
  presetId: EditorialLayoutPresetId,
  options?: {
    source?: EditorialPresentation['source'];
    preserveReadingMode?: EditorialReadingMode;
    preserveHapticsEnabled?: boolean;
  }
): EditorialPresentation {
  const preset = EDITORIAL_LAYOUT_PRESETS[normalizeLayoutPreset(presetId)];
  return normalizeEditorialPresentation({
    schemaVersion: 1,
    ...preset.defaults,
    customMargins: preset.defaults.customMargins
      ? { ...preset.defaults.customMargins }
      : { ...EDITORIAL_MARGIN_PRESETS.archival.margins },
    readingMode: options?.preserveReadingMode || preset.defaults.readingMode,
    hapticsEnabled:
      typeof options?.preserveHapticsEnabled === 'boolean'
        ? options.preserveHapticsEnabled
        : preset.defaults.hapticsEnabled ?? true,
    source: options?.source || 'studio-override',
    updatedAt: new Date().toISOString(),
  });
}

function roundRem(value: number): string {
  return `${Math.round(value * 1000) / 1000}rem`;
}

function roundEm(value: number): string {
  return `${Math.round(value * 10000) / 10000}em`;
}

/**
 * Resolves typography, optical hierarchy, custom plate margins, spacing, measure,
 * and responsive grid tokens for Reader, Proscenium, Studio preview, and Print/PDF/ZIP export
 * from a single deterministic contract.
 */
export function resolveEditorialPresentationTokens(
  presentation?: Partial<EditorialPresentation> | null
) {
  const p = normalizeEditorialPresentation(presentation);

  const fontFamilies: Record<
    EditorialTypographyStyle,
    {
      heading: string;
      body: string;
      headingClass: string;
      bodyClass: string;
      dropCapFontClass: string;
      fontStyle: ZineFontStyle;
      label: string;
      /** Base body size in rem optically normalized for x-height across families */
      baseBodyRem: number;
      /** Optical tracking bias for body copy in em */
      bodyTrackingBiasEm: number;
    }
  > = {
    'editorial-serif': {
      heading: "'Cormorant Garamond', Georgia, serif",
      body: "'Cormorant Garamond', 'Source Serif 4', Georgia, serif",
      headingClass: 'font-serif italic',
      bodyClass: 'font-serif',
      dropCapFontClass: 'first-letter:font-serif',
      fontStyle: 'serif',
      label: 'Editorial Serif (Cormorant)',
      baseBodyRem: 1.15,
      bodyTrackingBiasEm: 0.002,
    },
    'book-serif': {
      heading: "'Cormorant Garamond', Georgia, serif",
      body: "'Source Serif 4', 'Lora', Georgia, serif",
      headingClass: 'font-serif',
      bodyClass: 'font-serif',
      dropCapFontClass: 'first-letter:font-serif',
      fontStyle: 'serif',
      label: 'Archival Book Serif',
      baseBodyRem: 1.03,
      bodyTrackingBiasEm: 0.001,
    },
    'atelier-sans': {
      heading: "'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
      body: "'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
      headingClass: 'font-sans font-semibold tracking-tight not-italic',
      bodyClass: 'font-sans',
      dropCapFontClass: 'first-letter:font-sans first-letter:font-semibold',
      fontStyle: 'sans',
      label: 'Sans-Serif (Plus Jakarta)',
      baseBodyRem: 0.96,
      bodyTrackingBiasEm: -0.004,
    },
    'archival-mono': {
      heading: "'JetBrains Mono', 'Space Mono', ui-monospace, monospace",
      body: "'JetBrains Mono', 'Space Mono', ui-monospace, monospace",
      headingClass: 'font-mono font-medium tracking-tight not-italic',
      bodyClass: 'font-mono',
      dropCapFontClass: 'first-letter:font-mono first-letter:font-semibold',
      fontStyle: 'mono',
      label: 'Monospace (JetBrains Mono)',
      baseBodyRem: 0.85,
      bodyTrackingBiasEm: -0.008,
    },
  };

  const spacingTokens: Record<
    EditorialSpacingMode,
    {
      sectionGapClass: string;
      cardPaddingClass: string;
      proseLeadingClass: string;
      printPaddingMm: string;
      printLineHeight: number;
    }
  > = {
    generous: {
      sectionGapClass: 'space-y-14 sm:space-y-16',
      cardPaddingClass: 'p-6 sm:p-10 lg:p-12',
      proseLeadingClass: 'leading-[1.82]',
      printPaddingMm: '18mm',
      printLineHeight: 1.72,
    },
    balanced: {
      sectionGapClass: 'space-y-10 sm:space-y-12',
      cardPaddingClass: 'p-5 sm:p-8 lg:p-10',
      proseLeadingClass: 'leading-[1.72]',
      printPaddingMm: '15mm',
      printLineHeight: 1.62,
    },
    compact: {
      sectionGapClass: 'space-y-7 sm:space-y-8',
      cardPaddingClass: 'p-4 sm:p-6 lg:p-8',
      proseLeadingClass: 'leading-[1.6]',
      printPaddingMm: '12mm',
      printLineHeight: 1.52,
    },
  };

  const explicitCustom = normalizeCustomFontPairing(p.customFontPairing);
  const explicitPairing = p.fontPairing ? ZINE_FONT_PAIRING_BY_ID[p.fontPairing] : undefined;
  const activePairing = explicitPairing || getFontPairingDefinition(undefined, p.typography);
  const activePairingFaces = resolvePairingFaceIds(activePairing.id);
  const baseFontSpec = fontFamilies[p.typography];
  const fontSpec = explicitCustom
    ? (() => {
        const displayFace = ZINE_EDITORIAL_FONT_FACE_BY_ID[explicitCustom.displayFaceId];
        const bodyFace = ZINE_EDITORIAL_FONT_FACE_BY_ID[explicitCustom.bodyFaceId];
        const metaFace = ZINE_EDITORIAL_FONT_FACE_BY_ID[explicitCustom.metaFaceId];
        const customSummary = `${displayFace.name} + ${bodyFace.name}`;
        const customLabel = explicitCustom.presetName || customSummary;
        const syntheticPairing: ZineFontPairingOption = {
          id: activePairing.id,
          label: customLabel,
          shortLabel: explicitCustom.presetName || displayFace.shortName,
          categoryLabel: `${displayFace.category.toUpperCase()} + ${bodyFace.category.toUpperCase()}`,
          tagline: `Custom mix · ${displayFace.name} display with ${bodyFace.name} prose`,
          displayName: displayFace.name,
          bodyName: bodyFace.name,
          metaName: metaFace.name,
          pairSummary: customSummary,
          headingFont: displayFace.fontFamily,
          bodyFont: bodyFace.fontFamily,
          metaFont: metaFace.fontFamily,
          headingClass: displayFace.headingClass,
          bodyClass: bodyFace.bodyClass,
          dropCapFontClass: displayFace.dropCapFontClass,
          fontStyle: displayFace.category,
          typography: displayFace.typography,
          baseBodyRem: bodyFace.baseBodyRem,
          bodyTrackingBiasEm: bodyFace.bodyTrackingBiasEm,
        };
        return {
          heading: displayFace.fontFamily,
          body: bodyFace.fontFamily,
          meta: metaFace.fontFamily,
          headingClass: displayFace.headingClass,
          bodyClass: bodyFace.bodyClass,
          dropCapFontClass: displayFace.dropCapFontClass,
          fontStyle: displayFace.category,
          label: explicitCustom.presetName
            ? `${explicitCustom.presetName} (${customSummary})`
            : `Custom Pairing (${customSummary})`,
          baseBodyRem: bodyFace.baseBodyRem,
          bodyTrackingBiasEm: bodyFace.bodyTrackingBiasEm,
          pairingId: activePairing.id,
          pairing: syntheticPairing,
          displayFaceId: explicitCustom.displayFaceId,
          bodyFaceId: explicitCustom.bodyFaceId,
          metaFaceId: explicitCustom.metaFaceId,
          customPairing: explicitCustom,
        };
      })()
    : explicitPairing
    ? {
        heading: explicitPairing.headingFont,
        body: explicitPairing.bodyFont,
        meta: explicitPairing.metaFont,
        headingClass: explicitPairing.headingClass,
        bodyClass: explicitPairing.bodyClass,
        dropCapFontClass: explicitPairing.dropCapFontClass,
        fontStyle: explicitPairing.fontStyle,
        label: `${explicitPairing.label} (${explicitPairing.pairSummary})`,
        baseBodyRem: explicitPairing.baseBodyRem,
        bodyTrackingBiasEm: explicitPairing.bodyTrackingBiasEm,
        pairingId: explicitPairing.id,
        pairing: explicitPairing,
        displayFaceId: activePairingFaces.displayFaceId,
        bodyFaceId: activePairingFaces.bodyFaceId,
        metaFaceId: activePairingFaces.metaFaceId,
        customPairing: undefined,
      }
    : {
        ...baseFontSpec,
        meta: activePairing.metaFont,
        pairingId: activePairing.id,
        pairing: activePairing,
        displayFaceId: activePairingFaces.displayFaceId,
        bodyFaceId: activePairingFaces.bodyFaceId,
        metaFaceId: activePairingFaces.metaFaceId,
        customPairing: undefined,
      };
  const spaceSpec = spacingTokens[p.spacing];

  // --- Optical Typography Hierarchy ---
  const scalePct = clampNumber(p.opticalScale, 100, 85, 125);
  const scaleFactor = scalePct / 100;
  // Sub-linear damping for micro labels (kickers/captions) so metadata stays poised at 125%
  const microScaleFactor = 1 + (scaleFactor - 1) * 0.55;
  // Super-linear display emphasis so headlines breathe gracefully at Monograph / Large Print
  const displayScaleFactor = 1 + (scaleFactor - 1) * 1.08;
  // Optical size delta (-0.15 at 85% .. +0.25 at 125%) used for tracking & leading compensation
  const opticalDelta = scaleFactor - 1;

  const bodyRem = fontSpec.baseBodyRem * scaleFactor;
  // As optical scale increases, leading tightens subtly; at intimate scale it opens up for air
  const bodyLineHeight =
    Math.round(
      Math.max(1.42, Math.min(1.94, spaceSpec.printLineHeight + 0.08 - opticalDelta * 0.24)) *
        100
    ) / 100;
  // Small sizes receive slightly wider tracking; larger sizes tighten optically
  const bodyLetterSpacing = roundEm(fontSpec.bodyTrackingBiasEm - opticalDelta * 0.018);

  const mastheadMinRem = 2.15 * displayScaleFactor;
  const mastheadMaxRem = 4.15 * displayScaleFactor;
  const mastheadVw = Math.round(5.1 * displayScaleFactor * 100) / 100;
  const mastheadTracking = roundEm(-0.022 - Math.max(0, opticalDelta) * 0.032);
  const mastheadLeading = Math.round(Math.max(0.98, 1.04 - opticalDelta * 0.08) * 100) / 100;

  const headlineMinRem = 1.62 * displayScaleFactor;
  const headlineMaxRem = 2.68 * displayScaleFactor;
  const headlineVw = Math.round(3.15 * displayScaleFactor * 100) / 100;
  const headlineTracking = roundEm(-0.016 - Math.max(0, opticalDelta) * 0.026);
  const headlineLeading = Math.round(Math.max(1.03, 1.1 - opticalDelta * 0.1) * 100) / 100;

  const subheadRem = 0.72 * microScaleFactor;
  const subheadTracking = roundEm(Math.max(0.14, 0.2 - opticalDelta * 0.06));

  const kickerRem = 0.64 * microScaleFactor;
  const kickerTracking = roundEm(Math.max(0.18, 0.24 - opticalDelta * 0.05));

  const captionRem = 0.76 * microScaleFactor;
  const pullQuoteRem = bodyRem * 1.32;
  const dropCapRem = bodyRem * 3.18;

  // --- Custom Plate Margins & Optimal Reading Measure ---
  const resolvedMarginPreset = normalizeMarginPreset(p.marginPreset || 'archival');
  const resolvedMargins = normalizeCustomMargins(
    p.customMargins,
    resolvedMarginPreset === 'custom'
      ? EDITORIAL_MARGIN_PRESETS.archival.margins
      : EDITORIAL_MARGIN_PRESETS[resolvedMarginPreset].margins
  );

  const inlineMinPx = Math.min(20, resolvedMargins.inlinePx);
  const blockMinPx = Math.min(20, resolvedMargins.blockPx);
  const outerInlinePx = Math.round(resolvedMargins.inlinePx * 0.85);
  const printMarginMm = Math.round(Math.max(10, Math.min(28, resolvedMargins.inlinePx * 0.34)));

  const margins = {
    preset: resolvedMarginPreset,
    inlinePx: resolvedMargins.inlinePx,
    blockPx: resolvedMargins.blockPx,
    measureCh: resolvedMargins.measureCh,
    printMarginMm: `${printMarginMm}mm`,
    platePaddingStyle: {
      paddingInline: `clamp(${inlineMinPx}px, 3.2vw, ${resolvedMargins.inlinePx}px)`,
      paddingBlock: `clamp(${blockMinPx}px, 3vw, ${resolvedMargins.blockPx}px)`,
    },
    canvasMarginStyle: {
      paddingInline: `clamp(14px, 2.8vw, ${outerInlinePx}px)`,
    },
    proseMeasureStyle: {
      maxWidth: `${resolvedMargins.measureCh}ch`,
    },
  };

  const resolvedTitleFontWeight = clampNumber(
    p.titleFontWeight,
    DEFAULT_TITLE_FONT_WEIGHT,
    TITLE_FONT_WEIGHT_MIN,
    TITLE_FONT_WEIGHT_MAX
  );
  const resolvedTitleTextTransform = normalizeTitleTextTransform(p.titleTextTransform);
  const resolvedTitleTracking = normalizeTitleTracking(p.titleTracking);
  const resolvedTitleTrackingEm = resolveTitleTrackingEm(resolvedTitleTracking);
  const isCenteredMasthead = p.symmetry >= 65;
  const resolvedTitleTextAlign: ZineTitleTextAlign =
    normalizeTitleTextAlign(p.titleTextAlign) || (isCenteredMasthead ? 'center' : 'left');
  const resolvedTitleColor = normalizeTitleColor(p.titleColor);
  const resolvedTitleShadowIntensity = normalizeTitleShadowIntensity(p.titleShadowIntensity);
  const resolvedTitleShadowBlur = normalizeTitleShadowBlur(p.titleShadowBlur);
  const resolvedTitleTextShadow = buildTitleTextShadowCss(
    resolvedTitleShadowIntensity,
    resolvedTitleShadowBlur
  );
  const resolvedTitleLineHeight = normalizeTitleLineHeight(p.titleLineHeight);
  const resolvedTitleVerticalRhythmRem = resolveTitleVerticalRhythmRem(resolvedTitleLineHeight);

  const optical = {
    scalePct,
    scaleFactor,
    titleFontWeight: resolvedTitleFontWeight,
    titleTextTransform: resolvedTitleTextTransform,
    titleTracking: resolvedTitleTracking,
    titleTrackingEm: resolvedTitleTrackingEm,
    titleTextAlign: resolvedTitleTextAlign,
    titleColor: resolvedTitleColor,
    titleShadowIntensity: resolvedTitleShadowIntensity,
    titleShadowBlur: resolvedTitleShadowBlur,
    titleTextShadow: resolvedTitleTextShadow,
    titleLineHeight: resolvedTitleLineHeight,
    titleVerticalRhythmRem: resolvedTitleVerticalRhythmRem,
    bodyRem: Math.round(bodyRem * 1000) / 1000,
    headlineMaxRem: Math.round(headlineMaxRem * 1000) / 1000,
    mastheadStyle: {
      fontFamily: fontSpec.heading,
      fontWeight: resolvedTitleFontWeight,
      textTransform: resolvedTitleTextTransform,
      textAlign: resolvedTitleTextAlign,
      ...(resolvedTitleColor ? { color: resolvedTitleColor } : {}),
      ...(resolvedTitleTextShadow ? { textShadow: resolvedTitleTextShadow } : {}),
      fontSize: `clamp(${roundRem(mastheadMinRem)}, ${mastheadVw}vw, ${roundRem(mastheadMaxRem)})`,
      lineHeight:
        resolvedTitleLineHeight === DEFAULT_TITLE_LINE_HEIGHT
          ? mastheadLeading
          : resolvedTitleLineHeight,
      letterSpacing:
        resolvedTitleTracking === DEFAULT_TITLE_TRACKING
          ? mastheadTracking
          : resolvedTitleTrackingEm,
    },
    plateHeadlineStyle: {
      fontFamily: fontSpec.heading,
      fontSize: `clamp(${roundRem(headlineMinRem)}, ${headlineVw}vw, ${roundRem(headlineMaxRem)})`,
      lineHeight: headlineLeading,
      letterSpacing: headlineTracking,
    },
    subheadStyle: {
      fontFamily: fontSpec.meta,
      fontSize: roundRem(subheadRem),
      lineHeight: 1.45,
      letterSpacing: subheadTracking,
    },
    kickerStyle: {
      fontFamily: fontSpec.meta,
      fontSize: roundRem(kickerRem),
      lineHeight: 1.35,
      letterSpacing: kickerTracking,
    },
    bodyStyle: {
      fontFamily: fontSpec.body,
      fontSize: roundRem(bodyRem),
      lineHeight: bodyLineHeight,
      letterSpacing: bodyLetterSpacing,
      maxWidth: `${resolvedMargins.measureCh}ch`,
    },
    dropCapStyle: {
      fontFamily: fontSpec.heading,
      fontSize: roundRem(dropCapRem),
      lineHeight: 0.78,
    },
    pullQuoteStyle: {
      fontFamily: fontSpec.heading,
      fontSize: roundRem(pullQuoteRem),
      lineHeight: 1.42,
      letterSpacing: roundEm(-0.01 - Math.max(0, opticalDelta) * 0.012),
    },
    captionStyle: {
      fontFamily: fontSpec.meta,
      fontSize: roundRem(captionRem),
      lineHeight: 1.56,
      letterSpacing: '0.02em',
    },
  };

  const fontPairingCssVars = {
    '--zine-font-display': fontSpec.heading,
    '--zine-font-body': fontSpec.body,
    '--zine-font-meta': fontSpec.meta,
  } as Record<string, string>;

  const mediaWidthPct = Math.min(76, Math.max(28, p.imageToTextRatio));
  const textWidthPct = 100 - mediaWidthPct;

  type SplitSpanKey = 4 | 5 | 6 | 7 | 8;
  const resolveSplitSpans = (ratio: number): { mediaSpan: SplitSpanKey; proseSpan: SplitSpanKey } => {
    if (ratio < 38) return { mediaSpan: 4, proseSpan: 8 };
    if (ratio < 47) return { mediaSpan: 5, proseSpan: 7 };
    if (ratio < 55) return { mediaSpan: 6, proseSpan: 6 };
    if (ratio < 68) return { mediaSpan: 7, proseSpan: 5 };
    return { mediaSpan: 8, proseSpan: 4 };
  };

  // Static class maps so Tailwind JIT compiles every 12-column span and order class
  const MD_SPAN_CLASS: Record<SplitSpanKey, string> = {
    4: 'md:col-span-4',
    5: 'md:col-span-5',
    6: 'md:col-span-6',
    7: 'md:col-span-7',
    8: 'md:col-span-8',
  };
  const LG_SPAN_CLASS: Record<SplitSpanKey, string> = {
    4: 'lg:col-span-4',
    5: 'lg:col-span-5',
    6: 'lg:col-span-6',
    7: 'lg:col-span-7',
    8: 'lg:col-span-8',
  };

  const getPlateLayoutVariant = (
    plateIndex: number
  ): 'asymmetric-left' | 'asymmetric-right' | 'full-plate' | 'paired' | 'essay-first' => {
    if (p.imageCadence === 'plate-led') {
      return 'full-plate';
    }
    if (p.imageCadence === 'essay-led') {
      return 'essay-first';
    }
    if (p.imageCadence === 'paired-spread') {
      return 'paired';
    }
    // cinematic-alternating
    return plateIndex % 2 === 0 ? 'asymmetric-left' : 'asymmetric-right';
  };

  const getPlateGridSpans = (plateIndex: number) => {
    const variant = getPlateLayoutVariant(plateIndex);
    if (variant === 'full-plate') {
      return {
        variant,
        isFullPlate: true,
        mediaSpan: 12 as const,
        proseSpan: 12 as const,
        mediaOrder: 1 as const,
        proseOrder: 2 as const,
        mediaColClass: 'md:col-span-12',
        proseColClass: isCenteredMasthead
          ? 'md:col-span-12 max-w-3xl mx-auto text-center'
          : 'md:col-span-12 max-w-3xl',
        lgMediaColClass: 'lg:col-span-12',
        lgProseColClass: isCenteredMasthead
          ? 'lg:col-span-12 max-w-3xl mx-auto text-center'
          : 'lg:col-span-12 max-w-3xl',
        mediaAspectRatio: '16:9' as const,
        proseAlignClass: isCenteredMasthead ? 'text-center items-center mx-auto' : 'text-left items-start',
      };
    }

    const { mediaSpan, proseSpan } = resolveSplitSpans(p.imageToTextRatio);
    const mediaFirst = variant === 'asymmetric-left' || variant === 'paired';
    const mediaOrder = mediaFirst ? (1 as const) : (2 as const);
    const proseOrder = mediaFirst ? (2 as const) : (1 as const);
    const mdMediaOrder = mediaFirst ? 'md:order-1' : 'md:order-2';
    const mdProseOrder = mediaFirst ? 'md:order-2' : 'md:order-1';
    const lgMediaOrder = mediaFirst ? 'lg:order-1' : 'lg:order-2';
    const lgProseOrder = mediaFirst ? 'lg:order-2' : 'lg:order-1';
    const mediaAspectRatio: '4:3' | '3:4' =
      variant === 'essay-first' || mediaSpan >= 8 ? '4:3' : '3:4';

    return {
      variant,
      isFullPlate: false,
      mediaSpan,
      proseSpan,
      mediaOrder,
      proseOrder,
      mediaColClass: `${MD_SPAN_CLASS[mediaSpan]} ${mdMediaOrder}`,
      proseColClass: `${MD_SPAN_CLASS[proseSpan]} ${mdProseOrder}`,
      lgMediaColClass: `${LG_SPAN_CLASS[mediaSpan]} ${lgMediaOrder}`,
      lgProseColClass: `${LG_SPAN_CLASS[proseSpan]} ${lgProseOrder}`,
      mediaAspectRatio,
      proseAlignClass: isCenteredMasthead && variant === 'paired'
        ? 'text-center items-center'
        : 'text-left items-start',
    };
  };

  return {
    presentation: p,
    presetDef: EDITORIAL_LAYOUT_PRESETS[p.preset],
    fonts: fontSpec,
    fontPairingCssVars,
    spacing: spaceSpec,
    optical,
    margins,
    hapticsEnabled: p.hapticsEnabled ?? true,
    isCenteredMasthead: resolvedTitleTextAlign === 'center',
    mastheadAlignClass:
      resolvedTitleTextAlign === 'center'
        ? 'text-center items-center mx-auto'
        : resolvedTitleTextAlign === 'right'
        ? 'text-right items-end ml-auto'
        : 'text-left items-start',
    proseMeasureClass:
      p.preset === 'dossier-broadsheet' ? 'max-w-3xl' : 'max-w-2xl',
    mediaWidthPct,
    textWidthPct,
    /** Determines plate grid variant for a given 0-based plate index */
    getPlateLayoutVariant,
    /** Resolves exact 12-column desktop spans, order, and aspect ratio for a plate */
    getPlateGridSpans,
  };
}

const TAILOR_PRESENTATION_STORAGE_PREFIX = 'mimi_tailor_presentation_v1:';
export const MIMI_TAILOR_PRESENTATION_UPDATED_EVENT = 'mimi:tailor-presentation-updated';

export function loadTailorPresentationDefault(ownerId = 'ghost_user'): EditorialPresentation {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = localStorage.getItem(`${TAILOR_PRESENTATION_STORAGE_PREFIX}${ownerId}`);
      if (raw) {
        return normalizeEditorialPresentation(JSON.parse(raw));
      }
    }
  } catch {
    // ignore storage fallback errors
  }
  return { ...DEFAULT_EDITORIAL_PRESENTATION };
}

export function saveTailorPresentationDefault(
  presentation: EditorialPresentation,
  ownerId = 'ghost_user'
): EditorialPresentation {
  const normalized = normalizeEditorialPresentation({
    ...presentation,
    source: 'tailor-default',
    updatedAt: new Date().toISOString(),
  });
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      localStorage.setItem(
        `${TAILOR_PRESENTATION_STORAGE_PREFIX}${ownerId}`,
        JSON.stringify(normalized)
      );
    }
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(
        new CustomEvent(MIMI_TAILOR_PRESENTATION_UPDATED_EVENT, {
          detail: { ownerId, presentation: normalized },
        })
      );
    }
  } catch {
    // ignore storage fallback errors
  }
  return normalized;
}

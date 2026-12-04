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

export type EditorialSpacingMode = 'generous' | 'balanced' | 'compact';

export type EditorialImageCadence =
  | 'cinematic-alternating'
  | 'paired-spread'
  | 'plate-led'
  | 'essay-led';

export type EditorialReadingMode = 'scroll' | 'spread';

export interface EditorialPresentation {
  schemaVersion: 1;
  preset: EditorialLayoutPresetId;
  typography: EditorialTypographyStyle;
  spacing: EditorialSpacingMode;
  /** 0 = strongly asymmetric editorial grid, 100 = classical centered symmetry */
  symmetry: number;
  imageCadence: EditorialImageCadence;
  /** 25..80 percentage visual plate emphasis vs body prose */
  imageToTextRatio: number;
  readingMode: EditorialReadingMode;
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

/**
 * Normalizes any partial or legacy EditorialPresentation object into a complete,
 * validated contract without mutating semantic content.
 */
export function normalizeEditorialPresentation(
  input?: Partial<EditorialPresentation> | null,
  fallback: EditorialPresentation = DEFAULT_EDITORIAL_PRESENTATION
): EditorialPresentation {
  if (!input || typeof input !== 'object') {
    return { ...fallback, schemaVersion: 1 };
  }
  const preset = input.preset ? normalizeLayoutPreset(input.preset) : fallback.preset;
  const presetBase = EDITORIAL_LAYOUT_PRESETS[preset].defaults;

  return {
    schemaVersion: 1,
    preset,
    typography: input.typography
      ? normalizeTypographyStyle(input.typography)
      : fallback.typography || presetBase.typography,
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
  };
  editorialPresentation?: Partial<EditorialPresentation>;
} | null): EditorialPresentation {
  if (!calibration) {
    return { ...DEFAULT_EDITORIAL_PRESENTATION };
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

  return normalizeEditorialPresentation({
    preset: inferredPreset,
    typography: normalizeTypographyStyle(explicit?.typography ?? comp?.typography),
    spacing: normalizeSpacingMode(explicit?.spacing ?? comp?.spacing),
    symmetry,
    imageCadence: normalizeImageCadence(
      explicit?.imageCadence ??
        comp?.imageCadence ??
        EDITORIAL_LAYOUT_PRESETS[inferredPreset].defaults.imageCadence
    ),
    imageToTextRatio,
    readingMode: normalizeReadingMode(
      explicit?.readingMode ??
        comp?.readingMode ??
        EDITORIAL_LAYOUT_PRESETS[inferredPreset].defaults.readingMode
    ),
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
  }
): EditorialPresentation {
  const preset = EDITORIAL_LAYOUT_PRESETS[normalizeLayoutPreset(presetId)];
  return {
    schemaVersion: 1,
    ...preset.defaults,
    readingMode: options?.preserveReadingMode || preset.defaults.readingMode,
    source: options?.source || 'studio-override',
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Resolves typography, spacing, measure, and responsive grid tokens for Reader,
 * Proscenium, Studio preview, and Print/PDF export from a single contract.
 */
export function resolveEditorialPresentationTokens(
  presentation?: Partial<EditorialPresentation> | null
) {
  const p = normalizeEditorialPresentation(presentation);

  const fontFamilies: Record<
    EditorialTypographyStyle,
    { heading: string; body: string; headingClass: string; bodyClass: string; label: string }
  > = {
    'editorial-serif': {
      heading: "'Cormorant Garamond', Georgia, serif",
      body: "'Cormorant Garamond', 'Lora', Georgia, serif",
      headingClass: 'font-serif italic',
      bodyClass: 'font-serif',
      label: 'Editorial Serif (Cormorant)',
    },
    'book-serif': {
      heading: "'Cormorant Garamond', Georgia, serif",
      body: "'Lora', Georgia, serif",
      headingClass: 'font-serif',
      bodyClass: 'font-serif',
      label: 'Archival Book Serif',
    },
    'atelier-sans': {
      heading: "'Cormorant Garamond', Georgia, serif",
      body: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
      headingClass: 'font-serif italic',
      bodyClass: 'font-sans',
      label: 'Atelier Serif + Sans',
    },
    'archival-mono': {
      heading: "'Cormorant Garamond', Georgia, serif",
      body: "'JetBrains Mono', ui-monospace, monospace",
      headingClass: 'font-serif',
      bodyClass: 'font-mono',
      label: 'Indexical Monograph',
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

  const isCenteredMasthead = p.symmetry >= 65;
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
    fonts: fontFamilies[p.typography],
    spacing: spacingTokens[p.spacing],
    isCenteredMasthead,
    mastheadAlignClass: isCenteredMasthead ? 'text-center items-center mx-auto' : 'text-left items-start',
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

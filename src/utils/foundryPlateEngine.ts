import type { ZineContent, ZineMetadata } from '../types';

export type FoundryArchetype =
  | 'frame'
  | 'triptych'
  | 'orbital'
  | 'grid'
  | 'aperture'
  | 'asymmetry';

export type FoundryBorderStyle = 'hairline' | 'double' | 'archival_frame' | 'none';
export type FoundryCornerTreatment = 'none' | 'brackets' | 'registration' | 'notches';
export type FoundryArchitecturalSilhouette = 'none' | 'arch' | 'monolith' | 'rotunda' | 'prism';
export type FoundryTypographyStyle =
  | 'editorial_serif'
  | 'archival_mono'
  | 'modernist_grotesque'
  | 'classical_roman';

export type FoundrySlotMode = 'dynamic' | 'custom' | 'hidden';

export interface FoundryEditorialSlotConfig {
  mode: FoundrySlotMode;
  customText?: string;
}

export type FoundryEditorialSlotKey =
  | 'headline'
  | 'subheadline'
  | 'actMarker'
  | 'pullQuote'
  | 'epigraph'
  | 'caption'
  | 'marginalia'
  | 'figureLabel'
  | 'indexNumber'
  | 'folio'
  | 'colophon'
  | 'keywords';

export type FoundryLogoPositionPreset =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right'
  | 'center';

export type FoundryLogoTreatment = 'original' | 'monochrome' | 'silhouette';

export type FoundrySurfaceTreatment =
  | 'clean'
  | 'cotton_rag'
  | 'silver_grain'
  | 'frosted_glass'
  | 'velvet'
  | 'parchment'
  | 'metallic'
  | 'halftone'
  | 'stippling'
  | 'lithographic_noise'
  | 'newsprint'
  | 'vellum'
  | 'embossed'
  | 'ink_bleed'
  | 'duotone'
  | 'gradient'
  | 'vignette';

export type FoundryMotifCategory =
  | 'sigil'
  | 'celestial'
  | 'botanical'
  | 'constellation'
  | 'seal'
  | 'geometric'
  | 'custom'
  | 'specimen';

export type FoundryMotifPlacement =
  | 'watermark_center'
  | 'header_crest'
  | 'corner_seal'
  | 'marginalia_accent'
  | 'auto_rotate';

export type FoundryPlateRole = 'cover' | 'interior' | 'closing';

export interface FoundryMotifItem {
  id: string;
  name: string;
  category: FoundryMotifCategory;
  /** Safe inner SVG markup positioned in a 0 0 120 120 viewBox. */
  svgInnerMarkup: string;
  sourceKind: 'builtin' | 'upload' | 'pocket' | 'taste_graph';
  createdAt: number;
}

export type FoundryCustomLayeredPlateKind =
  | 'editable_svg'
  | 'cutout_png'
  | 'decomposed_composite';

export interface FoundryCustomLayeredPlate {
  kind: FoundryCustomLayeredPlateKind;
  /** Sanitized layered SVG markup (for kind === 'editable_svg') */
  svgMarkup?: string;
  /** Compact raster/PNG data URL (for kind === 'cutout_png' or 'decomposed_composite') */
  rasterDataUrl?: string;
  /** Authored title from Editable Layers Studio */
  title?: string;
  /** Original prompt / recipe note */
  prompt?: string;
  /** Authored aspect ratio */
  aspectRatio?: string;
  /** Composite Foundry dynamic header/caption/folio/imprint/QR over the custom plate */
  overlayEditorialMeta?: boolean;
  updatedAt: number;
}

export interface FoundryPlatePreset {
  id: string;
  name: string;
  description?: string;
  isDefault: boolean;
  schemaVersion: 1;
  updatedAt: number;
  /** Optional plate authored in Editable Layers Studio (SVG layers, transparent cutout, or decomposed stack) */
  customLayeredPlate?: FoundryCustomLayeredPlate;
  repertoire: {
    archetype: FoundryArchetype;
    cycleAcrossSpreads: boolean;
    borderStyle: FoundryBorderStyle;
    cornerTreatment: FoundryCornerTreatment;
    showDividers: boolean;
    architecturalSilhouette: FoundryArchitecturalSilhouette;
    negativeSpaceScale: number; // 0.82 .. 1.14
    translucentLayerOpacity: number; // 0.04 .. 0.22
  };
  composition: {
    typographyStyle: FoundryTypographyStyle;
    slots: Record<FoundryEditorialSlotKey, FoundryEditorialSlotConfig>;
  };
  metadata: {
    showEditionNumber: boolean;
    editionLabel: string;
    showPlateNumber: boolean;
    useRomanNumerals: boolean;
    showDate: boolean;
    dateFormat: 'year' | 'iso' | 'editorial';
    originalDateOverride?: string;
    showSerialNumber: boolean;
    customSerial?: string;
    showAuthorAttribution: boolean;
    showDoiOrRef: boolean;
    doiOrRef?: string;
    showMimiId: boolean;
    showSourceAttribution: boolean;
    sourceAttributionText?: string;
    showGeneratedDisclosure: boolean;
    disclosureText: string;
    showPublisherImprint: boolean;
    publisherImprintText?: string;
    showQrCode: boolean;
  };
  imprint: {
    primaryLogoUrl?: string;
    secondaryLogoUrl?: string;
    lightVariantUrl?: string;
    darkVariantUrl?: string;
    positionPreset: FoundryLogoPositionPreset;
    offsetX: number; // -80 .. 80
    offsetY: number; // -80 .. 80
    scale: number; // 0.5 .. 2.0
    opacity: number; // 0.15 .. 1.0
    treatment: FoundryLogoTreatment;
    repeatAllPlates: boolean;
    visibility: {
      cover: boolean;
      interior: boolean;
      closing: boolean;
    };
    displayOptions: {
      showLogo: boolean;
      showHandle: boolean;
      showCreatorName: boolean;
      showHouseName: boolean;
      showWebsite: boolean;
      showCopyright: boolean;
    };
    publicHandleOverride?: string;
    creatorName?: string;
    houseName?: string;
    website?: string;
    copyrightLine?: string;
  };
  surface: {
    treatment: FoundrySurfaceTreatment;
    intensity: number; // 0 .. 1
    backgroundHex: string;
    inkHex: string;
    accentHex: string;
    secondaryHex: string;
    syncedChromaticThemeId?: string;
    syncedChromaticThemeName?: string;
    activeMotifIds: string[];
    motifPlacement: FoundryMotifPlacement;
    motifScale: number; // 0.5 .. 1.8
    motifOpacity: number; // 0.08 .. 0.85
  };
}

export interface FoundryPlateRenderContext {
  role?: FoundryPlateRole;
  title: string;
  subtitle?: string;
  actMarker?: string;
  pullQuote?: string;
  epigraph?: string;
  caption?: string;
  marginalia?: string;
  figureLabel?: string;
  plateNumber?: number;
  totalPlates?: number;
  editionNumber?: string;
  folio?: string;
  colophon?: string;
  keywords?: string[];
  serial?: string;
  mimiId?: string;
  accountHandle?: string;
  authorName?: string;
  dateIso?: string;
  /** Real live destination (/z/{slug}, /s/{token}, or https://...) — required to activate QR code. */
  publishedUrl?: string;
  /** Optional override colors from an edition/theme when preset uses dynamic colors. */
  fallbackBgHex?: string;
  fallbackInkHex?: string;
  fallbackAccentHex?: string;
  /** Enables gentle anatomical region overlays inside the Foundry preview stage. */
  showAnatomyOverlay?: boolean;
  /** Custom user Motif Cabinet items to resolve activeMotifIds against. */
  motifCabinet?: FoundryMotifItem[];
}

export const FOUNDRY_ARCHETYPE_CATALOG: Array<{
  id: FoundryArchetype;
  label: string;
  summary: string;
}> = [
  { id: 'triptych', label: 'Triptych', summary: 'Three vertical architectural bays with suspended center ring.' },
  { id: 'frame', label: 'Frame', summary: 'Museum stepped monolith with nested proportion frame.' },
  { id: 'orbital', label: 'Orbital', summary: 'Concentric celestial horizon and intersecting meridian axes.' },
  { id: 'grid', label: 'Grid', summary: 'Precision contact-sheet lattice with central optic reticle.' },
  { id: 'aperture', label: 'Aperture', summary: 'Focal concentric lens rings with architectural crosshairs.' },
  { id: 'asymmetry', label: 'Asymmetry', summary: 'Offset editorial column, diagonal poise, and quiet void.' },
];

export const FOUNDRY_SURFACE_CATALOG: Array<{
  id: FoundrySurfaceTreatment;
  label: string;
  group: 'tactile' | 'print' | 'optical';
}> = [
  { id: 'cotton_rag', label: 'Cotton Rag', group: 'tactile' },
  { id: 'silver_grain', label: 'Silver Grain', group: 'tactile' },
  { id: 'frosted_glass', label: 'Frosted Glass', group: 'optical' },
  { id: 'velvet', label: 'Velvet', group: 'tactile' },
  { id: 'parchment', label: 'Parchment', group: 'tactile' },
  { id: 'metallic', label: 'Metallic', group: 'optical' },
  { id: 'halftone', label: 'Halftone', group: 'print' },
  { id: 'stippling', label: 'Stippling', group: 'print' },
  { id: 'lithographic_noise', label: 'Lithographic Noise', group: 'print' },
  { id: 'newsprint', label: 'Newsprint', group: 'print' },
  { id: 'vellum', label: 'Vellum', group: 'tactile' },
  { id: 'embossed', label: 'Embossed', group: 'tactile' },
  { id: 'ink_bleed', label: 'Ink Bleed', group: 'print' },
  { id: 'duotone', label: 'Duotone', group: 'optical' },
  { id: 'gradient', label: 'Gradient', group: 'optical' },
  { id: 'vignette', label: 'Vignette', group: 'optical' },
  { id: 'clean', label: 'Clean Archival', group: 'tactile' },
];

export const FOUNDRY_EDITORIAL_SLOT_LABELS: Array<{
  key: FoundryEditorialSlotKey;
  label: string;
  hint: string;
}> = [
  { key: 'headline', label: 'Headline', hint: 'Edition or plate title' },
  { key: 'subheadline', label: 'Subheadline', hint: 'Secondary editorial statement' },
  { key: 'actMarker', label: 'Act Marker', hint: 'Act I, Act II, Cover, Closing' },
  { key: 'pullQuote', label: 'Pull Quote', hint: 'Extracted quotation from the spread' },
  { key: 'epigraph', label: 'Epigraph', hint: 'Opening poetic fragment' },
  { key: 'caption', label: 'Caption', hint: 'Plate-specific footer description' },
  { key: 'marginalia', label: 'Marginalia', hint: 'Peripheral side annotation' },
  { key: 'figureLabel', label: 'Figure Label', hint: 'FIG. 01, Specimen A' },
  { key: 'indexNumber', label: 'Index Number', hint: 'Plate sequence identifier' },
  { key: 'folio', label: 'Folio', hint: 'Page or publication identifier' },
  { key: 'colophon', label: 'Colophon', hint: 'Authorship & production note' },
  { key: 'keywords', label: 'Keywords', hint: 'Semantic tags or extracted motifs' },
];

export const BUILTIN_FOUNDRY_MOTIFS: FoundryMotifItem[] = [
  {
    id: 'motif_sigil_axis',
    name: 'Meridian Sigil',
    category: 'sigil',
    sourceKind: 'builtin',
    createdAt: 1700000000000,
    svgInnerMarkup:
      '<circle cx="60" cy="60" r="38" fill="none" stroke="currentColor" stroke-width="1.6"/><line x1="60" y1="8" x2="60" y2="112" stroke="currentColor" stroke-width="1.4"/><line x1="22" y1="60" x2="98" y2="60" stroke="currentColor" stroke-width="1.2"/><polygon points="60,28 74,60 60,92 46,60" fill="none" stroke="currentColor" stroke-width="1.4"/>',
  },
  {
    id: 'motif_sigil_vesica',
    name: 'Vesica Threshold',
    category: 'sigil',
    sourceKind: 'builtin',
    createdAt: 1700000000001,
    svgInnerMarkup:
      '<circle cx="44" cy="60" r="32" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="76" cy="60" r="32" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="60" cy="60" r="4" fill="currentColor"/>',
  },
  {
    id: 'motif_celestial_crescent',
    name: 'Lunar Astrolabe',
    category: 'celestial',
    sourceKind: 'builtin',
    createdAt: 1700000000002,
    svgInnerMarkup:
      '<circle cx="60" cy="60" r="42" fill="none" stroke="currentColor" stroke-width="1.2" stroke-dasharray="3 4"/><path d="M 66 28 A 32 32 0 1 0 66 92 A 24 24 0 1 1 66 28 Z" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="80" cy="44" r="3" fill="currentColor"/>',
  },
  {
    id: 'motif_celestial_eclipse',
    name: 'Solar Meridian',
    category: 'celestial',
    sourceKind: 'builtin',
    createdAt: 1700000000003,
    svgInnerMarkup:
      '<circle cx="60" cy="60" r="24" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="60" cy="60" r="44" fill="none" stroke="currentColor" stroke-width="1"/><line x1="60" y1="6" x2="60" y2="26" stroke="currentColor" stroke-width="1.4"/><line x1="60" y1="94" x2="60" y2="114" stroke="currentColor" stroke-width="1.4"/><line x1="6" y1="60" x2="26" y2="60" stroke="currentColor" stroke-width="1.4"/><line x1="94" y1="60" x2="114" y2="60" stroke="currentColor" stroke-width="1.4"/>',
  },
  {
    id: 'motif_botanical_stem',
    name: 'Herbarium Sprig',
    category: 'botanical',
    sourceKind: 'builtin',
    createdAt: 1700000000004,
    svgInnerMarkup:
      '<path d="M 60 104 C 60 76 58 46 60 18" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M 60 74 C 42 70 30 58 26 44 C 42 46 54 56 60 74 Z" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M 60 56 C 78 52 90 40 94 26 C 78 28 66 38 60 56 Z" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="60" cy="16" r="3.5" fill="none" stroke="currentColor" stroke-width="1.4"/>',
  },
  {
    id: 'motif_botanical_rosette',
    name: 'Pressed Lotus',
    category: 'botanical',
    sourceKind: 'builtin',
    createdAt: 1700000000005,
    svgInnerMarkup:
      '<path d="M 60 20 C 74 42 74 78 60 100 C 46 78 46 42 60 20 Z" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M 20 60 C 42 46 78 46 100 60 C 78 74 42 74 20 60 Z" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="60" cy="60" r="8" fill="none" stroke="currentColor" stroke-width="1.4"/>',
  },
  {
    id: 'motif_constellation_lyra',
    name: 'Lyra Chart',
    category: 'constellation',
    sourceKind: 'builtin',
    createdAt: 1700000000006,
    svgInnerMarkup:
      '<polyline points="22,36 52,24 88,42 76,84 40,92 52,24" fill="none" stroke="currentColor" stroke-width="1.2" stroke-dasharray="3 3"/><circle cx="22" cy="36" r="3.5" fill="currentColor"/><circle cx="52" cy="24" r="4.5" fill="currentColor"/><circle cx="88" cy="42" r="3" fill="currentColor"/><circle cx="76" cy="84" r="3.5" fill="currentColor"/><circle cx="40" cy="92" r="3" fill="currentColor"/>',
  },
  {
    id: 'motif_constellation_arc',
    name: 'Zenith Arc',
    category: 'constellation',
    sourceKind: 'builtin',
    createdAt: 1700000000007,
    svgInnerMarkup:
      '<path d="M 18 82 Q 60 16 102 82" fill="none" stroke="currentColor" stroke-width="1.3"/><circle cx="18" cy="82" r="3" fill="currentColor"/><circle cx="42" cy="52" r="3.2" fill="currentColor"/><circle cx="60" cy="42" r="4.2" fill="currentColor"/><circle cx="82" cy="56" r="2.8" fill="currentColor"/><circle cx="102" cy="82" r="3" fill="currentColor"/>',
  },
  {
    id: 'motif_seal_atelier',
    name: 'Archival Wax Seal',
    category: 'seal',
    sourceKind: 'builtin',
    createdAt: 1700000000008,
    svgInnerMarkup:
      '<circle cx="60" cy="60" r="44" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="60" cy="60" r="36" fill="none" stroke="currentColor" stroke-width="1" stroke-dasharray="2 3"/><polygon points="60,30 68,52 90,60 68,68 60,90 52,68 30,60 52,52" fill="none" stroke="currentColor" stroke-width="1.4"/>',
  },
  {
    id: 'motif_seal_exlibris',
    name: 'Ex Libris Cartouche',
    category: 'seal',
    sourceKind: 'builtin',
    createdAt: 1700000000009,
    svgInnerMarkup:
      '<rect x="24" y="18" width="72" height="84" rx="36" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="32" y="26" width="56" height="68" rx="28" fill="none" stroke="currentColor" stroke-width="0.9"/><line x1="42" y1="60" x2="78" y2="60" stroke="currentColor" stroke-width="1.3"/><circle cx="60" cy="46" r="5" fill="none" stroke="currentColor" stroke-width="1.3"/>',
  },
  {
    id: 'motif_geo_compass',
    name: 'Architectural Compass',
    category: 'geometric',
    sourceKind: 'builtin',
    createdAt: 1700000000010,
    svgInnerMarkup:
      '<rect x="24" y="24" width="72" height="72" fill="none" stroke="currentColor" stroke-width="1.4"/><polygon points="60,16 104,60 60,104 16,60" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="60" cy="60" r="14" fill="none" stroke="currentColor" stroke-width="1.4"/>',
  },
  {
    id: 'motif_geo_monolith',
    name: 'Stepped Ziggurat',
    category: 'geometric',
    sourceKind: 'builtin',
    createdAt: 1700000000011,
    svgInnerMarkup:
      '<rect x="20" y="78" width="80" height="18" fill="none" stroke="currentColor" stroke-width="1.5"/><rect x="32" y="54" width="56" height="24" fill="none" stroke="currentColor" stroke-width="1.5"/><rect x="44" y="30" width="32" height="24" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="60" cy="20" r="5" fill="none" stroke="currentColor" stroke-width="1.4"/>',
  },
];

export function createDefaultFoundryPreset(overrides?: Partial<FoundryPlatePreset>): FoundryPlatePreset {
  const base: FoundryPlatePreset = {
    id: 'foundry_default_atelier',
    name: 'Atelier Classic',
    description: 'Mimi archival triptych plate with balanced negative space and quiet catalog framing.',
    isDefault: true,
    schemaVersion: 1,
    updatedAt: Date.now(),
    repertoire: {
      archetype: 'triptych',
      cycleAcrossSpreads: true,
      borderStyle: 'hairline',
      cornerTreatment: 'none',
      showDividers: true,
      architecturalSilhouette: 'none',
      negativeSpaceScale: 1,
      translucentLayerOpacity: 0.08,
    },
    composition: {
      typographyStyle: 'editorial_serif',
      slots: {
        headline: { mode: 'dynamic' },
        subheadline: { mode: 'hidden' },
        actMarker: { mode: 'dynamic' },
        pullQuote: { mode: 'hidden' },
        epigraph: { mode: 'hidden' },
        caption: { mode: 'dynamic' },
        marginalia: { mode: 'hidden' },
        figureLabel: { mode: 'hidden' },
        indexNumber: { mode: 'dynamic' },
        folio: { mode: 'dynamic' },
        colophon: { mode: 'hidden' },
        keywords: { mode: 'hidden' },
      },
    },
    metadata: {
      showEditionNumber: true,
      editionLabel: 'STUDIO EDITION',
      showPlateNumber: true,
      useRomanNumerals: false,
      showDate: false,
      dateFormat: 'year',
      showSerialNumber: true,
      showAuthorAttribution: false,
      showDoiOrRef: false,
      showMimiId: false,
      showSourceAttribution: false,
      showGeneratedDisclosure: false,
      disclosureText: 'GROUNDED VECTOR PLATE',
      showPublisherImprint: false,
      showQrCode: false,
    },
    imprint: {
      positionPreset: 'top-right',
      offsetX: 0,
      offsetY: 0,
      scale: 1,
      opacity: 0.85,
      treatment: 'original',
      repeatAllPlates: true,
      visibility: {
        cover: true,
        interior: true,
        closing: true,
      },
      displayOptions: {
        showLogo: true,
        showHandle: false,
        showCreatorName: false,
        showHouseName: false,
        showWebsite: false,
        showCopyright: false,
      },
    },
    surface: {
      treatment: 'cotton_rag',
      intensity: 0.35,
      backgroundHex: '#EBE6DF',
      inkHex: '#1C1917',
      accentHex: '#0D7A53',
      secondaryHex: '#8C8276',
      activeMotifIds: [],
      motifPlacement: 'watermark_center',
      motifScale: 1,
      motifOpacity: 0.24,
    },
  };

  if (!overrides) return base;
  return {
    ...base,
    ...overrides,
    repertoire: { ...base.repertoire, ...(overrides.repertoire || {}) },
    composition: {
      ...base.composition,
      ...(overrides.composition || {}),
      slots: {
        ...base.composition.slots,
        ...(overrides.composition?.slots || {}),
      },
    },
    metadata: { ...base.metadata, ...(overrides.metadata || {}) },
    imprint: {
      ...base.imprint,
      ...(overrides.imprint || {}),
      visibility: {
        ...base.imprint.visibility,
        ...(overrides.imprint?.visibility || {}),
      },
      displayOptions: {
        ...base.imprint.displayOptions,
        ...(overrides.imprint?.displayOptions || {}),
      },
    },
    surface: { ...base.surface, ...(overrides.surface || {}) },
    ...(overrides.customLayeredPlate
      ? {
          customLayeredPlate: sanitizeCustomLayeredPlate(overrides.customLayeredPlate),
        }
      : {}),
  };
}

export function createStarterFoundryPresets(): FoundryPlatePreset[] {
  return [
    createDefaultFoundryPreset(),
    createDefaultFoundryPreset({
      id: 'foundry_monograph_obsidian',
      name: 'Nocturne Monograph',
      description: 'Deep obsidian folio with luminous silver hairline frame, registration marks, and celestial crest.',
      isDefault: false,
      repertoire: {
        archetype: 'orbital',
        cycleAcrossSpreads: false,
        borderStyle: 'double',
        cornerTreatment: 'registration',
        showDividers: true,
        architecturalSilhouette: 'rotunda',
        negativeSpaceScale: 0.96,
        translucentLayerOpacity: 0.1,
      },
      composition: {
        typographyStyle: 'classical_roman',
        slots: {
          ...createDefaultFoundryPreset().composition.slots,
          epigraph: { mode: 'dynamic' },
          figureLabel: { mode: 'dynamic' },
        },
      },
      surface: {
        treatment: 'silver_grain',
        intensity: 0.45,
        backgroundHex: '#171615',
        inkHex: '#F4F0E8',
        accentHex: '#34D399',
        secondaryHex: '#9C948A',
        activeMotifIds: ['motif_celestial_crescent'],
        motifPlacement: 'header_crest',
        motifScale: 0.9,
        motifOpacity: 0.55,
      },
    }),
    createDefaultFoundryPreset({
      id: 'foundry_specimen_grid',
      name: 'Specimen Contact Sheet',
      description: 'Archival alabaster contact grid with tabular marginalia, figure numbering, and halftone grain.',
      isDefault: false,
      repertoire: {
        archetype: 'grid',
        cycleAcrossSpreads: true,
        borderStyle: 'archival_frame',
        cornerTreatment: 'brackets',
        showDividers: true,
        architecturalSilhouette: 'none',
        negativeSpaceScale: 1,
        translucentLayerOpacity: 0.08,
      },
      composition: {
        typographyStyle: 'archival_mono',
        slots: {
          ...createDefaultFoundryPreset().composition.slots,
          marginalia: { mode: 'dynamic' },
          figureLabel: { mode: 'dynamic' },
          keywords: { mode: 'dynamic' },
        },
      },
      surface: {
        treatment: 'halftone',
        intensity: 0.4,
        backgroundHex: '#F7F4EE',
        inkHex: '#1A1816',
        accentHex: '#9A3412',
        secondaryHex: '#78716C',
        activeMotifIds: ['motif_geo_compass'],
        motifPlacement: 'corner_seal',
        motifScale: 0.85,
        motifOpacity: 0.5,
      },
    }),
    createDefaultFoundryPreset({
      id: 'foundry_bifocal_ivory',
      name: 'Bifocal Ivory Editorial',
      description:
        'High-key gallery ivory editorial plate pairing serif headlines with archival bracket rules — exterior register in a Bifocal pair.',
      isDefault: false,
      repertoire: {
        archetype: 'triptych',
        cycleAcrossSpreads: true,
        borderStyle: 'archival_frame',
        cornerTreatment: 'brackets',
        showDividers: true,
        architecturalSilhouette: 'none',
        negativeSpaceScale: 1,
        translucentLayerOpacity: 0.08,
      },
      composition: {
        typographyStyle: 'editorial_serif',
        slots: {
          ...createDefaultFoundryPreset().composition.slots,
          epigraph: { mode: 'dynamic' },
          marginalia: { mode: 'dynamic' },
          figureLabel: { mode: 'dynamic' },
        },
      },
      surface: {
        treatment: 'cotton_rag',
        intensity: 0.25,
        backgroundHex: '#FAF8F5',
        inkHex: '#141413',
        accentHex: '#0D7A53',
        secondaryHex: '#6E6860',
        activeMotifIds: ['motif_seal_exlibris'],
        motifPlacement: 'corner_seal',
        motifScale: 0.85,
        motifOpacity: 0.45,
      },
    }),
    createDefaultFoundryPreset({
      id: 'foundry_bifocal_obsidian',
      name: 'Bifocal Obsidian Dossier',
      description:
        'Low-key obsidian dossier plate with crisp monospace marginalia, registration marks, and restrained pale lavender interior accents — interior register in a Bifocal pair.',
      isDefault: false,
      repertoire: {
        archetype: 'grid',
        cycleAcrossSpreads: false,
        borderStyle: 'double',
        cornerTreatment: 'registration',
        showDividers: true,
        architecturalSilhouette: 'none',
        negativeSpaceScale: 0.96,
        translucentLayerOpacity: 0.1,
      },
      composition: {
        typographyStyle: 'archival_mono',
        slots: {
          ...createDefaultFoundryPreset().composition.slots,
          marginalia: { mode: 'dynamic' },
          figureLabel: { mode: 'dynamic' },
          keywords: { mode: 'dynamic' },
        },
      },
      surface: {
        treatment: 'silver_grain',
        intensity: 0.42,
        backgroundHex: '#0F1011',
        inkHex: '#F2EFE9',
        accentHex: '#B79CED',
        secondaryHex: '#9A96A3',
        activeMotifIds: ['motif_geo_compass'],
        motifPlacement: 'corner_seal',
        motifScale: 0.85,
        motifOpacity: 0.52,
      },
    }),
  ];
}

// ---------------------------------------------------------------------------
// Color & Contrast Utilities
// ---------------------------------------------------------------------------

function parseHexRgb(hex?: string): [number, number, number] | null {
  if (!hex || typeof hex !== 'string') return null;
  const cleaned = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    return [
      parseInt(cleaned[0] + cleaned[0], 16),
      parseInt(cleaned[1] + cleaned[1], 16),
      parseInt(cleaned[2] + cleaned[2], 16),
    ];
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return [
      parseInt(cleaned.slice(0, 2), 16),
      parseInt(cleaned.slice(2, 4), 16),
      parseInt(cleaned.slice(4, 6), 16),
    ];
  }
  return null;
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const srgb = [r, g, b].map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * srgb[0] + 0.7152 * srgb[1] + 0.0722 * srgb[2];
}

export function computeContrastRatioHex(bgHex: string, fgHex: string): number {
  const bg = parseHexRgb(bgHex);
  const fg = parseHexRgb(fgHex);
  if (!bg || !fg) return 7;
  const l1 = relativeLuminance(bg);
  const l2 = relativeLuminance(fg);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

function escapeXml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

function toRomanNumeral(num: number): string {
  const n = Math.max(1, Math.min(3999, Math.floor(num)));
  const pairs: Array<[number, string]> = [
    [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'],
    [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'],
    [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
  ];
  let rem = n;
  let out = '';
  for (const [val, sym] of pairs) {
    while (rem >= val) {
      out += sym;
      rem -= val;
    }
  }
  return out;
}

function wrapTextLines(raw: string, maxChars: number, maxLines: number): string[] {
  const cleaned = String(raw || '')
    .replace(/[<>&]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return [];
  const words = cleaned.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word.length > maxChars ? `${word.slice(0, maxChars - 1)}…` : word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  if (lines.length === maxLines) {
    const consumed = lines.join(' ').length;
    if (consumed < cleaned.length - 1 && !lines[maxLines - 1].endsWith('…')) {
      lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, Math.max(4, maxChars - 1)).trimEnd()}…`;
    }
  }
  return lines;
}

// ---------------------------------------------------------------------------
// Strict SVG Sanitizer for User-Uploaded Logos & Motif Cabinet SVGs
// ---------------------------------------------------------------------------

/**
 * Sanitizes user-supplied SVG strings by removing active scripts, event
 * handlers, foreignObject payloads, and external network hrefs while preserving
 * clean vector geometry.
 */
export function sanitizeFoundrySvgMarkup(rawSvg: string): string {
  if (typeof rawSvg !== 'string') return '';
  let clean = rawSvg.trim();
  if (!clean) return '';

  // Remove XML prolog / doctype / comments
  clean = clean
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '');

  // Strip dangerous container elements completely
  clean = clean.replace(
    /<\s*(script|foreignObject|iframe|object|embed|style|link|meta|audio|video|image)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi,
    ''
  );
  clean = clean.replace(
    /<\s*(script|foreignObject|iframe|object|embed|style|link|meta|audio|video|image)\b[^>]*\/?>/gi,
    ''
  );

  // Strip inline event handlers (onload, onclick, etc.) and javascript:/data: hrefs
  clean = clean.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  clean = clean.replace(/\s+(?:xlink:)?href\s*=\s*(?:"\s*(?:javascript|https?|data):[^"]*"|'\s*(?:javascript|https?|data):[^']*')/gi, '');

  return clean.trim();
}

/**
 * Extracts safe inner vector markup from an uploaded SVG file normalized into
 * a 0..120 motif box so it can be tinted with `currentColor`.
 */
export function extractSafeMotifInnerMarkup(rawSvg: string): string {
  const sanitized = sanitizeFoundrySvgMarkup(rawSvg);
  const svgOpenMatch = sanitized.match(/<svg\b([^>]*)>([\s\S]*?)<\/svg>/i);
  if (!svgOpenMatch) {
    // Allow direct inner SVG shape snippets
    return sanitized.slice(0, 12_000);
  }
  const attrs = svgOpenMatch[1] || '';
  const inner = (svgOpenMatch[2] || '').trim().slice(0, 12_000);
  const vbMatch = attrs.match(/viewBox\s*=\s*["']([^"']+)["']/i);
  const viewBox = vbMatch ? vbMatch[1].trim() : '0 0 120 120';
  return `<svg viewBox="${escapeXml(viewBox)}" width="120" height="120" x="0" y="0">${inner}</svg>`;
}

/**
 * Sanitizes an Editable Layers Studio SVG plate while preserving vector `<defs>`,
 * gradients, `<clipPath>`, `<g>` layers, and `<text>` nodes, while strictly removing
 * scripts, event handlers, foreignObjects, iframes, and external network hrefs.
 */
export function sanitizeEditableLayerPlateSvg(rawSvg: string): string {
  if (typeof rawSvg !== 'string') return '';
  let clean = rawSvg.trim();
  if (!clean) return '';

  clean = clean
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .replace(/<!--[\s\S]*?-->/gi, '');

  clean = clean.replace(
    /<\s*(script|foreignObject|iframe|object|embed|link|meta|audio|video)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi,
    ''
  );
  clean = clean.replace(
    /<\s*(script|foreignObject|iframe|object|embed|link|meta|audio|video)\b[^>]*\/?>/gi,
    ''
  );

  // Strip inline event handlers and dangerous hrefs (allow local #fragment refs and data:image/*)
  clean = clean.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  clean = clean.replace(
    /\s+(?:xlink:)?href\s*=\s*(?:"\s*(?:javascript:|https?:|\/\/)[^"]*"|'\s*(?:javascript:|https?:|\/\/)[^']*')/gi,
    ''
  );

  clean = clean.trim();
  if (!/<svg\b[\s\S]*<\/svg>/i.test(clean)) return '';
  return clean;
}

export function sanitizeCustomLayeredPlate(
  plate: FoundryCustomLayeredPlate | null | undefined
): FoundryCustomLayeredPlate | undefined {
  if (!plate || typeof plate !== 'object') return undefined;
  const kind: FoundryCustomLayeredPlateKind =
    plate.kind === 'cutout_png' || plate.kind === 'decomposed_composite'
      ? plate.kind
      : 'editable_svg';

  const svgMarkup =
    kind === 'editable_svg' && typeof plate.svgMarkup === 'string'
      ? sanitizeEditableLayerPlateSvg(plate.svgMarkup)
      : undefined;

  const rasterDataUrl =
    (kind === 'cutout_png' || kind === 'decomposed_composite') &&
    typeof plate.rasterDataUrl === 'string' &&
    plate.rasterDataUrl.startsWith('data:image/')
      ? plate.rasterDataUrl
      : undefined;

  if (kind === 'editable_svg' && !svgMarkup) return undefined;
  if (kind !== 'editable_svg' && !rasterDataUrl) return undefined;

  return {
    kind,
    ...(svgMarkup ? { svgMarkup } : {}),
    ...(rasterDataUrl ? { rasterDataUrl } : {}),
    title: typeof plate.title === 'string' ? plate.title.trim().slice(0, 64) : undefined,
    prompt: typeof plate.prompt === 'string' ? plate.prompt.trim().slice(0, 400) : undefined,
    aspectRatio: typeof plate.aspectRatio === 'string' ? plate.aspectRatio.trim().slice(0, 12) : undefined,
    overlayEditorialMeta:
      typeof plate.overlayEditorialMeta === 'boolean'
        ? plate.overlayEditorialMeta
        : kind === 'cutout_png',
    updatedAt: typeof plate.updatedAt === 'number' && Number.isFinite(plate.updatedAt) ? plate.updatedAt : Date.now(),
  };
}

export function hasCustomLayeredPlate(preset?: FoundryPlatePreset | null): boolean {
  const plate = preset?.customLayeredPlate;
  if (!plate) return false;
  if (plate.kind === 'editable_svg') return Boolean(plate.svgMarkup && plate.svgMarkup.trim());
  return Boolean(plate.rasterDataUrl && plate.rasterDataUrl.startsWith('data:image/'));
}

function extractNestedSvgFrame(rawSvg: string): { viewBox: string; inner: string } | null {
  const safe = sanitizeEditableLayerPlateSvg(rawSvg);
  if (!safe) return null;
  const match = safe.match(/<svg\b([^>]*)>([\s\S]*?)<\/svg>/i);
  if (!match) {
    return { viewBox: '0 0 800 1000', inner: safe };
  }
  const attrs = match[1] || '';
  const inner = (match[2] || '').trim();
  const vbMatch = attrs.match(/viewBox\s*=\s*["']([^"']+)["']/i);
  if (vbMatch && vbMatch[1].trim()) {
    return { viewBox: vbMatch[1].trim(), inner };
  }
  const wMatch = attrs.match(/\bwidth\s*=\s*["'](\d+(?:\.\d+)?)/i);
  const hMatch = attrs.match(/\bheight\s*=\s*["'](\d+(?:\.\d+)?)/i);
  if (wMatch && hMatch) {
    return { viewBox: `0 0 ${wMatch[1]} ${hMatch[1]}`, inner };
  }
  return { viewBox: '0 0 800 1000', inner };
}

/**
 * Converts a sanitized SVG string into a safe UTF-8 data URI for logo rendering.
 */
export function sanitizeSvgToDataUri(rawSvg: string): string {
  const safe = sanitizeFoundrySvgMarkup(rawSvg);
  if (!safe.toLowerCase().includes('<svg')) return '';
  return `data:image/svg+xml;utf8,${encodeURIComponent(safe)}`;
}

// ---------------------------------------------------------------------------
// Pure TypeScript Deterministic QR Code Matrix (Version 3-L, 29x29 modules)
// Zero external network requests; scannable for URLs up to 53 bytes (and falls
// back cleanly to Version 5-L 37x37 for longer unlisted /s/shr_... URLs!).
// ---------------------------------------------------------------------------

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree: number): Uint8Array {
  let poly: number[] = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const root = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
  }
  return Uint8Array.from(poly);
}

function rsComputeEcc(data: Uint8Array, eccLen: number): Uint8Array {
  const gen = rsGeneratorPoly(eccLen);
  const msg = new Uint8Array(data.length + eccLen);
  msg.set(data, 0);
  for (let i = 0; i < data.length; i++) {
    const coef = msg[i];
    if (coef !== 0) {
      for (let j = 1; j < gen.length; j++) {
        msg[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return msg.slice(data.length);
}

interface QrVersionSpec {
  version: number;
  size: number;
  totalDataCodewords: number;
  eccPerBlock: number;
  blocks: number;
  alignmentCenters: number[];
}

const QR_SPECS_L: QrVersionSpec[] = [
  { version: 2, size: 25, totalDataCodewords: 34, eccPerBlock: 10, blocks: 1, alignmentCenters: [6, 18] },
  { version: 4, size: 33, totalDataCodewords: 80, eccPerBlock: 20, blocks: 1, alignmentCenters: [6, 26] },
  { version: 6, size: 41, totalDataCodewords: 136, eccPerBlock: 18, blocks: 2, alignmentCenters: [6, 34] },
];

function buildQrMatrix(text: string): boolean[][] {
  const payloadBytes = new TextEncoder().encode(text.slice(0, 130));
  const spec =
    QR_SPECS_L.find((s) => payloadBytes.length + 3 <= s.totalDataCodewords) ||
    QR_SPECS_L[QR_SPECS_L.length - 1];
  const clamped = payloadBytes.slice(0, spec.totalDataCodewords - 3);

  // Build bit stream: Byte mode (0100), 8-bit length, payload, terminator, pad bytes
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };
  pushBits(0b0100, 4);
  pushBits(clamped.length, 8);
  for (const b of clamped) pushBits(b, 8);
  pushBits(0, Math.min(4, spec.totalDataCodewords * 8 - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);

  const dataCw = new Uint8Array(spec.totalDataCodewords);
  for (let i = 0; i < bits.length / 8; i++) {
    let byte = 0;
    for (let b = 0; b < 8; b++) byte = (byte << 1) | bits[i * 8 + b];
    dataCw[i] = byte;
  }
  const padBytes = [0xec, 0x11];
  for (let i = bits.length / 8, p = 0; i < spec.totalDataCodewords; i++, p++) {
    dataCw[i] = padBytes[p & 1];
  }

  // Split into RS blocks & interleave
  const blockDataLen = Math.floor(spec.totalDataCodewords / spec.blocks);
  const dataBlocks: Uint8Array[] = [];
  const eccBlocks: Uint8Array[] = [];
  for (let b = 0; b < spec.blocks; b++) {
    const slice = dataCw.slice(b * blockDataLen, (b + 1) * blockDataLen);
    dataBlocks.push(slice);
    eccBlocks.push(rsComputeEcc(slice, spec.eccPerBlock));
  }

  const finalBits: number[] = [];
  for (let i = 0; i < blockDataLen; i++) {
    for (let b = 0; b < spec.blocks; b++) {
      const byte = dataBlocks[b][i];
      for (let k = 7; k >= 0; k--) finalBits.push((byte >>> k) & 1);
    }
  }
  for (let i = 0; i < spec.eccPerBlock; i++) {
    for (let b = 0; b < spec.blocks; b++) {
      const byte = eccBlocks[b][i];
      for (let k = 7; k >= 0; k--) finalBits.push((byte >>> k) & 1);
    }
  }

  const size = spec.size;
  const modules: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const isFunc: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const setFunc = (r: number, c: number, dark: boolean) => {
    if (r < 0 || c < 0 || r >= size || c >= size) return;
    modules[r][c] = dark;
    isFunc[r][c] = true;
  };

  const drawFinder = (top: number, left: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || c < 0 || r >= size || c >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFunc(r, c, inOuter && (onBorder || inCenter));
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    setFunc(6, i, i % 2 === 0);
    setFunc(i, 6, i % 2 === 0);
  }

  // Alignment pattern(s)
  for (const r of spec.alignmentCenters) {
    for (const c of spec.alignmentCenters) {
      if ((r < 9 && c < 9) || (r < 9 && c > size - 9) || (r > size - 9 && c < 9)) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dist = Math.max(Math.abs(dr), Math.abs(dc));
          setFunc(r + dr, c + dc, dist === 2 || dist === 0);
        }
      }
    }
  }

  // Reserve format info areas (Error correction L = 01, Mask 0 = 000 -> 15-bit format code 0x77C4)
  const formatCode = 0x77c4;
  for (let i = 0; i <= 5; i++) setFunc(8, i, ((formatCode >>> i) & 1) === 1);
  setFunc(8, 7, ((formatCode >>> 6) & 1) === 1);
  setFunc(8, 8, ((formatCode >>> 7) & 1) === 1);
  setFunc(7, 8, ((formatCode >>> 8) & 1) === 1);
  for (let i = 9; i < 15; i++) setFunc(14 - i, 8, ((formatCode >>> i) & 1) === 1);

  for (let i = 0; i < 8; i++) setFunc(8, size - 1 - i, ((formatCode >>> i) & 1) === 1);
  for (let i = 8; i < 15; i++) setFunc(size - 15 + i, 8, ((formatCode >>> i) & 1) === 1);
  setFunc(size - 8, 8, true); // Dark module

  // Zigzag data placement with Mask 0 ((r + c) % 2 === 0)
  let bitIdx = 0;
  let upward = true;
  for (let col = size - 1; col >= 1; col -= 2) {
    if (col === 6) col = 5;
    for (let step = 0; step < size; step++) {
      const row = upward ? size - 1 - step : step;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (!isFunc[row][c]) {
          const bit = bitIdx < finalBits.length ? finalBits[bitIdx++] : 0;
          const masked = ((row + c) % 2 === 0) ? bit ^ 1 : bit;
          modules[row][c] = masked === 1;
        }
      }
    }
    upward = !upward;
  }

  return modules;
}

export function isValidPublishingDestination(url?: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (/^https?:\/\/[^/\s]+.*\/(z|s)\/[A-Za-z0-9_-]{2,}/i.test(trimmed)) return true;
  if (/^\/(z|s)\/[A-Za-z0-9_-]{2,}/i.test(trimmed)) return true;
  return false;
}

export function buildDeterministicQrSvgMarkup(
  url: string,
  x: number,
  y: number,
  boxSize: number,
  inkHex: string,
  bgHex: string
): string {
  const fullUrl = url.startsWith('/') ? `https://www.mimi.you${url}` : url;
  const matrix = buildQrMatrix(fullUrl);
  const count = matrix.length;
  const quiet = 2;
  const cell = boxSize / (count + quiet * 2);
  let rects = `<rect x="${x}" y="${y}" width="${boxSize}" height="${boxSize}" fill="${bgHex}" stroke="${inkHex}" stroke-width="0.8" stroke-opacity="0.35"/>`;
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (matrix[r][c]) {
        const rx = (x + (c + quiet) * cell).toFixed(2);
        const ry = (y + (r + quiet) * cell).toFixed(2);
        const cw = (cell + 0.08).toFixed(2);
        rects += `<rect x="${rx}" y="${ry}" width="${cw}" height="${cw}" fill="${inkHex}"/>`;
      }
    }
  }
  return rects;
}

// ---------------------------------------------------------------------------
// Surface Treatments & SVG Filter/Pattern Definitions
// ---------------------------------------------------------------------------

function buildSurfaceTreatmentMarkup(
  treatment: FoundrySurfaceTreatment,
  intensity: number,
  inkHex: string,
  accentHex: string,
  secondaryHex: string,
  bgHex: string
): { defs: string; overlay: string } {
  const alpha = Math.max(0, Math.min(1, intensity));
  if (treatment === 'clean' || alpha <= 0.01) {
    return { defs: '', overlay: '' };
  }

  switch (treatment) {
    case 'cotton_rag':
      return {
        defs: `<filter id="fnd-grain"><feTurbulence type="fractalNoise" baseFrequency="0.78" numOctaves="3" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>`,
        overlay: `<rect width="800" height="1000" filter="url(#fnd-grain)" opacity="${(0.11 * alpha).toFixed(3)}"/>`,
      };
    case 'silver_grain':
      return {
        defs: `<filter id="fnd-silver"><feTurbulence type="turbulence" baseFrequency="1.45" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>`,
        overlay: `<rect width="800" height="1000" filter="url(#fnd-silver)" opacity="${(0.16 * alpha).toFixed(3)}"/>`,
      };
    case 'lithographic_noise':
      return {
        defs: `<filter id="fnd-litho"><feTurbulence type="fractalNoise" baseFrequency="1.15" numOctaves="4" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>`,
        overlay: `<rect width="800" height="1000" filter="url(#fnd-litho)" opacity="${(0.18 * alpha).toFixed(3)}"/>`,
      };
    case 'frosted_glass':
      return {
        defs: `<linearGradient id="fnd-frost" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FFFFFF" stop-opacity="${(0.32 * alpha).toFixed(3)}"/><stop offset="50%" stop-color="${accentHex}" stop-opacity="${(0.08 * alpha).toFixed(3)}"/><stop offset="100%" stop-color="#FFFFFF" stop-opacity="${(0.22 * alpha).toFixed(3)}"/></linearGradient>`,
        overlay: `<rect x="48" y="48" width="704" height="904" fill="url(#fnd-frost)"/><line x1="48" y1="48" x2="752" y2="952" stroke="#FFFFFF" stroke-opacity="${(0.18 * alpha).toFixed(3)}" stroke-width="1"/>`,
      };
    case 'velvet':
      return {
        defs: `<radialGradient id="fnd-velvet" cx="50%" cy="42%" r="72%"><stop offset="0%" stop-color="${accentHex}" stop-opacity="${(0.12 * alpha).toFixed(3)}"/><stop offset="100%" stop-color="${inkHex}" stop-opacity="${(0.26 * alpha).toFixed(3)}"/></radialGradient>`,
        overlay: `<rect width="800" height="1000" fill="url(#fnd-velvet)"/>`,
      };
    case 'parchment':
      return {
        defs: `<radialGradient id="fnd-parch" cx="50%" cy="50%" r="70%"><stop offset="55%" stop-color="${bgHex}" stop-opacity="0"/><stop offset="100%" stop-color="#9A7B4F" stop-opacity="${(0.24 * alpha).toFixed(3)}"/></radialGradient><filter id="fnd-pgrain"><feTurbulence type="fractalNoise" baseFrequency="0.52" numOctaves="3"/></filter>`,
        overlay: `<rect width="800" height="1000" fill="url(#fnd-parch)"/><rect width="800" height="1000" filter="url(#fnd-pgrain)" opacity="${(0.08 * alpha).toFixed(3)}"/>`,
      };
    case 'metallic':
      return {
        defs: `<linearGradient id="fnd-metal" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FFFFFF" stop-opacity="${(0.22 * alpha).toFixed(3)}"/><stop offset="35%" stop-color="${secondaryHex}" stop-opacity="${(0.1 * alpha).toFixed(3)}"/><stop offset="65%" stop-color="#FFFFFF" stop-opacity="${(0.26 * alpha).toFixed(3)}"/><stop offset="100%" stop-color="${inkHex}" stop-opacity="${(0.14 * alpha).toFixed(3)}"/></linearGradient>`,
        overlay: `<rect width="800" height="1000" fill="url(#fnd-metal)"/>`,
      };
    case 'halftone':
      return {
        defs: `<pattern id="fnd-halftone" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="1.4" fill="${inkHex}" fill-opacity="${(0.22 * alpha).toFixed(3)}"/><circle cx="11" cy="11" r="1.1" fill="${inkHex}" fill-opacity="${(0.14 * alpha).toFixed(3)}"/></pattern>`,
        overlay: `<rect x="48" y="48" width="704" height="904" fill="url(#fnd-halftone)"/>`,
      };
    case 'stippling':
      return {
        defs: `<pattern id="fnd-stipple" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="3" cy="5" r="0.9" fill="${inkHex}" fill-opacity="${(0.28 * alpha).toFixed(3)}"/><circle cx="15" cy="9" r="0.7" fill="${inkHex}" fill-opacity="${(0.2 * alpha).toFixed(3)}"/><circle cx="8" cy="17" r="1" fill="${accentHex}" fill-opacity="${(0.22 * alpha).toFixed(3)}"/><circle cx="19" cy="19" r="0.8" fill="${inkHex}" fill-opacity="${(0.18 * alpha).toFixed(3)}"/></pattern>`,
        overlay: `<rect x="48" y="48" width="704" height="904" fill="url(#fnd-stipple)"/>`,
      };
    case 'newsprint':
      return {
        defs: `<pattern id="fnd-news" width="8" height="8" patternUnits="userSpaceOnUse"><line x1="0" y1="4" x2="8" y2="4" stroke="${inkHex}" stroke-width="0.5" stroke-opacity="${(0.12 * alpha).toFixed(3)}"/><circle cx="4" cy="2" r="0.6" fill="${inkHex}" fill-opacity="${(0.16 * alpha).toFixed(3)}"/></pattern>`,
        overlay: `<rect width="800" height="1000" fill="url(#fnd-news)"/>`,
      };
    case 'vellum':
      return {
        defs: `<linearGradient id="fnd-vellum" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#FFFFFF" stop-opacity="${(0.35 * alpha).toFixed(3)}"/><stop offset="100%" stop-color="${secondaryHex}" stop-opacity="${(0.12 * alpha).toFixed(3)}"/></linearGradient>`,
        overlay: `<rect x="76" y="190" width="648" height="600" fill="url(#fnd-vellum)" stroke="#FFFFFF" stroke-opacity="${(0.25 * alpha).toFixed(3)}" stroke-width="1"/>`,
      };
    case 'embossed':
      return {
        defs: '',
        overlay: `<rect x="66" y="66" width="668" height="868" fill="none" stroke="#FFFFFF" stroke-width="1.5" stroke-opacity="${(0.45 * alpha).toFixed(3)}"/><rect x="68" y="68" width="668" height="868" fill="none" stroke="${inkHex}" stroke-width="1" stroke-opacity="${(0.2 * alpha).toFixed(3)}"/>`,
      };
    case 'ink_bleed':
      return {
        defs: `<radialGradient id="fnd-bleed" cx="22%" cy="78%" r="55%"><stop offset="0%" stop-color="${accentHex}" stop-opacity="${(0.18 * alpha).toFixed(3)}"/><stop offset="100%" stop-color="${accentHex}" stop-opacity="0"/></radialGradient>`,
        overlay: `<rect width="800" height="1000" fill="url(#fnd-bleed)"/>`,
      };
    case 'duotone':
      return {
        defs: `<linearGradient id="fnd-duo" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${accentHex}" stop-opacity="${(0.2 * alpha).toFixed(3)}"/><stop offset="100%" stop-color="${secondaryHex}" stop-opacity="${(0.18 * alpha).toFixed(3)}"/></linearGradient>`,
        overlay: `<rect width="800" height="1000" fill="url(#fnd-duo)"/>`,
      };
    case 'gradient':
      return {
        defs: `<linearGradient id="fnd-grad" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="${accentHex}" stop-opacity="${(0.16 * alpha).toFixed(3)}"/><stop offset="55%" stop-color="${bgHex}" stop-opacity="0"/><stop offset="100%" stop-color="${inkHex}" stop-opacity="${(0.12 * alpha).toFixed(3)}"/></linearGradient>`,
        overlay: `<rect width="800" height="1000" fill="url(#fnd-grad)"/>`,
      };
    case 'vignette':
      return {
        defs: `<radialGradient id="fnd-vig" cx="50%" cy="50%" r="68%"><stop offset="58%" stop-color="${inkHex}" stop-opacity="0"/><stop offset="100%" stop-color="${inkHex}" stop-opacity="${(0.32 * alpha).toFixed(3)}"/></radialGradient>`,
        overlay: `<rect width="800" height="1000" fill="url(#fnd-vig)"/>`,
      };
    default:
      return { defs: '', overlay: '' };
  }
}

// ---------------------------------------------------------------------------
// Archetype Structural Geometry
// ---------------------------------------------------------------------------

function buildArchetypeGeometry(
  archetype: FoundryArchetype,
  inkHex: string,
  accentHex: string,
  layerOpacity: number,
  scale: number,
  silhouette: FoundryArchitecturalSilhouette
): string {
  const fillOp = Math.max(0.03, Math.min(0.24, layerOpacity)).toFixed(3);
  const accentOp = Math.min(0.26, layerOpacity * 1.35).toFixed(3);
  let body = '';

  switch (archetype) {
    case 'frame':
      body = `
        <rect x="200" y="235" width="400" height="495" fill="${inkHex}" fill-opacity="${fillOp}" stroke="${inkHex}" stroke-width="1" stroke-opacity="0.28"/>
        <rect x="242" y="278" width="316" height="408" fill="none" stroke="${accentHex}" stroke-width="1.5" stroke-opacity="0.68"/>
        <rect x="305" y="340" width="190" height="280" fill="${accentHex}" fill-opacity="${accentOp}" stroke="${inkHex}" stroke-width="0.85" stroke-opacity="0.32"/>
        <line x1="150" y1="482" x2="650" y2="482" stroke="${inkHex}" stroke-width="0.75" stroke-dasharray="5 5" stroke-opacity="0.28"/>
      `;
      break;
    case 'orbital':
      body = `
        <path d="M 140 560 A 260 260 0 0 1 660 560 Z" fill="${inkHex}" fill-opacity="${fillOp}" stroke="${inkHex}" stroke-width="1.1" stroke-opacity="0.3"/>
        <line x1="110" y1="560" x2="690" y2="560" stroke="${accentHex}" stroke-width="1.8" stroke-opacity="0.72"/>
        <circle cx="400" cy="445" r="158" fill="none" stroke="${inkHex}" stroke-width="0.9" stroke-opacity="0.3"/>
        <circle cx="400" cy="445" r="66" fill="${accentHex}" fill-opacity="${accentOp}" stroke="${accentHex}" stroke-width="1.4" stroke-opacity="0.7"/>
        <line x1="400" y1="210" x2="400" y2="735" stroke="${inkHex}" stroke-width="0.75" stroke-opacity="0.24"/>
      `;
      break;
    case 'grid':
      body = `
        <rect x="165" y="235" width="470" height="490" fill="${inkHex}" fill-opacity="${(layerOpacity * 0.5).toFixed(3)}" stroke="${inkHex}" stroke-width="0.9" stroke-opacity="0.28"/>
        <line x1="322" y1="235" x2="322" y2="725" stroke="${inkHex}" stroke-width="0.65" stroke-opacity="0.22"/>
        <line x1="478" y1="235" x2="478" y2="725" stroke="${inkHex}" stroke-width="0.65" stroke-opacity="0.22"/>
        <line x1="165" y1="398" x2="635" y2="398" stroke="${inkHex}" stroke-width="0.65" stroke-opacity="0.22"/>
        <line x1="165" y1="561" x2="635" y2="561" stroke="${inkHex}" stroke-width="0.65" stroke-opacity="0.22"/>
        <rect x="322" y="398" width="156" height="163" fill="${accentHex}" fill-opacity="${accentOp}" stroke="${accentHex}" stroke-width="1.3" stroke-opacity="0.64"/>
        <circle cx="400" cy="480" r="132" fill="none" stroke="${inkHex}" stroke-width="1" stroke-opacity="0.3"/>
      `;
      break;
    case 'aperture':
      body = `
        <circle cx="400" cy="480" r="215" fill="${inkHex}" fill-opacity="${fillOp}" stroke="${inkHex}" stroke-width="1" stroke-opacity="0.28"/>
        <circle cx="400" cy="480" r="160" fill="none" stroke="${accentHex}" stroke-width="1.6" stroke-opacity="0.68"/>
        <circle cx="400" cy="480" r="92" fill="${accentHex}" fill-opacity="${accentOp}" stroke="${inkHex}" stroke-width="0.95" stroke-opacity="0.34"/>
        <line x1="400" y1="220" x2="400" y2="740" stroke="${inkHex}" stroke-width="0.7" stroke-opacity="0.25"/>
        <line x1="145" y1="480" x2="655" y2="480" stroke="${inkHex}" stroke-width="0.7" stroke-opacity="0.25"/>
      `;
      break;
    case 'asymmetry':
      body = `
        <rect x="148" y="235" width="215" height="495" fill="${inkHex}" fill-opacity="${fillOp}" stroke="${inkHex}" stroke-width="0.9" stroke-opacity="0.28"/>
        <rect x="392" y="325" width="260" height="310" fill="${accentHex}" fill-opacity="${accentOp}" stroke="${accentHex}" stroke-width="1.35" stroke-opacity="0.62"/>
        <line x1="148" y1="685" x2="652" y2="275" stroke="${inkHex}" stroke-width="0.85" stroke-opacity="0.28"/>
        <circle cx="522" cy="480" r="78" fill="none" stroke="${inkHex}" stroke-width="1.1" stroke-opacity="0.34"/>
      `;
      break;
    case 'triptych':
    default:
      body = `
        <rect x="165" y="235" width="135" height="490" fill="${inkHex}" fill-opacity="${fillOp}" stroke="${inkHex}" stroke-width="0.9" stroke-opacity="0.26"/>
        <rect x="332" y="235" width="135" height="490" fill="${accentHex}" fill-opacity="${accentOp}" stroke="${accentHex}" stroke-width="1.35" stroke-opacity="0.62"/>
        <rect x="500" y="235" width="135" height="490" fill="${inkHex}" fill-opacity="${fillOp}" stroke="${inkHex}" stroke-width="0.9" stroke-opacity="0.26"/>
        <circle cx="400" cy="480" r="110" fill="none" stroke="${inkHex}" stroke-width="1.2" stroke-opacity="0.36"/>
      `;
      break;
  }

  let silhouetteMarkup = '';
  if (silhouette === 'arch') {
    silhouetteMarkup = `<path d="M 255 725 L 255 415 A 145 145 0 0 1 545 415 L 545 725" fill="none" stroke="${accentHex}" stroke-width="1.4" stroke-opacity="0.58"/>`;
  } else if (silhouette === 'monolith') {
    silhouetteMarkup = `<rect x="336" y="215" width="128" height="530" fill="${inkHex}" fill-opacity="0.05" stroke="${inkHex}" stroke-width="1" stroke-opacity="0.35"/>`;
  } else if (silhouette === 'rotunda') {
    silhouetteMarkup = `<path d="M 190 520 A 210 210 0 0 1 610 520" fill="none" stroke="${accentHex}" stroke-width="1.4" stroke-opacity="0.55"/><line x1="190" y1="520" x2="610" y2="520" stroke="${inkHex}" stroke-width="0.8" stroke-opacity="0.3"/>`;
  } else if (silhouette === 'prism') {
    silhouetteMarkup = `<polygon points="400,225 605,480 400,735 195,480" fill="none" stroke="${accentHex}" stroke-width="1.3" stroke-opacity="0.58"/>`;
  }

  const clampedScale = Math.max(0.8, Math.min(1.16, scale || 1));
  if (Math.abs(clampedScale - 1) < 0.005) {
    return `${body}${silhouetteMarkup}`;
  }
  return `<g transform="translate(400 480) scale(${clampedScale.toFixed(3)}) translate(-400 -480)">${body}${silhouetteMarkup}</g>`;
}

function buildBorderAndCorners(
  borderStyle: FoundryBorderStyle,
  cornerTreatment: FoundryCornerTreatment,
  showDividers: boolean,
  inkHex: string,
  accentHex: string
): string {
  let out = '';

  if (borderStyle === 'hairline') {
    out += `<rect x="48" y="48" width="704" height="904" fill="none" stroke="${inkHex}" stroke-width="1" stroke-opacity="0.24"/>`;
  } else if (borderStyle === 'double') {
    out += `<rect x="44" y="44" width="712" height="912" fill="none" stroke="${inkHex}" stroke-width="1.1" stroke-opacity="0.28"/>`;
    out += `<rect x="54" y="54" width="692" height="892" fill="none" stroke="${inkHex}" stroke-width="0.7" stroke-opacity="0.22"/>`;
  } else if (borderStyle === 'archival_frame') {
    out += `<rect x="44" y="44" width="712" height="912" fill="none" stroke="${inkHex}" stroke-width="1.4" stroke-opacity="0.34"/>`;
    out += `<rect x="64" y="64" width="672" height="872" fill="none" stroke="${accentHex}" stroke-width="0.85" stroke-opacity="0.45"/>`;
  }

  if (showDividers) {
    out += `<line x1="48" y1="160" x2="752" y2="160" stroke="${inkHex}" stroke-width="1" stroke-opacity="0.2"/>`;
    out += `<line x1="48" y1="818" x2="752" y2="818" stroke="${inkHex}" stroke-width="1" stroke-opacity="0.2"/>`;
  }

  if (cornerTreatment === 'brackets') {
    const b = 22;
    out += `
      <path d="M 48 ${48 + b} L 48 48 L ${48 + b} 48 M ${752 - b} 48 L 752 48 L 752 ${48 + b} M 48 ${952 - b} L 48 952 L ${48 + b} 952 M ${752 - b} 952 L 752 952 L 752 ${952 - b}" fill="none" stroke="${accentHex}" stroke-width="2" stroke-opacity="0.82"/>
    `;
  } else if (cornerTreatment === 'registration') {
    const pts: Array<[number, number]> = [
      [34, 34],
      [766, 34],
      [34, 966],
      [766, 966],
    ];
    for (const [cx, cy] of pts) {
      out += `<circle cx="${cx}" cy="${cy}" r="5" fill="none" stroke="${inkHex}" stroke-width="0.8" stroke-opacity="0.45"/><line x1="${cx - 9}" y1="${cy}" x2="${cx + 9}" y2="${cy}" stroke="${inkHex}" stroke-width="0.7" stroke-opacity="0.45"/><line x1="${cx}" y1="${cy - 9}" x2="${cx}" y2="${cy + 9}" stroke="${inkHex}" stroke-width="0.7" stroke-opacity="0.45"/>`;
    }
  } else if (cornerTreatment === 'notches') {
    out += `
      <path d="M 48 70 L 70 48 M 730 48 L 752 70 M 48 930 L 70 952 M 730 952 L 752 930" fill="none" stroke="${inkHex}" stroke-width="1.2" stroke-opacity="0.45"/>
    `;
  }

  return out;
}

// ---------------------------------------------------------------------------
// Main Grounded Plate Vector Compositor
// ---------------------------------------------------------------------------

export function renderFoundryPlateSvgString(
  presetInput: FoundryPlatePreset | null | undefined,
  context: FoundryPlateRenderContext
): string {
  const preset = presetInput || createDefaultFoundryPreset();
  const role: FoundryPlateRole = context.role || 'interior';

  const bgCandidate = preset.surface.backgroundHex || context.fallbackBgHex || '#EBE6DF';
  const resolvedBg = parseHexRgb(bgCandidate) ? bgCandidate : '#EBE6DF';
  const bgRgb = parseHexRgb(resolvedBg) || [235, 230, 223];
  const bgLum = relativeLuminance(bgRgb);
  const isDarkSurface = bgLum < 0.35;

  const inkCandidate = preset.surface.inkHex || context.fallbackInkHex || '#1C1917';
  const inkRgb = parseHexRgb(inkCandidate);
  const resolvedInk =
    inkRgb && computeContrastRatioHex(resolvedBg, inkCandidate) >= 5.0
      ? inkCandidate
      : isDarkSurface
      ? '#FAF8F5'
      : '#171413';

  const accentCandidate = preset.surface.accentHex || context.fallbackAccentHex || '#0D7A53';
  const accentRgb = parseHexRgb(accentCandidate);
  const resolvedAccent =
    accentRgb && computeContrastRatioHex(resolvedBg, accentCandidate) >= 2.4
      ? accentCandidate
      : isDarkSurface
      ? '#34D399'
      : '#0D7A53';

  const resolvedSecondary = parseHexRgb(preset.surface.secondaryHex)
    ? preset.surface.secondaryHex
    : isDarkSurface
    ? '#A8A29E'
    : '#78716C';

  // Resolve typography families (single quotes inside XML double-quoted attributes)
  const fontMap: Record<FoundryTypographyStyle, { display: string; displayStyle: string; body: string; mono: string }> = {
    editorial_serif: {
      display: "Georgia, 'Times New Roman', serif",
      displayStyle: 'italic',
      body: 'system-ui, -apple-system, sans-serif',
      mono: "'IBM Plex Mono', ui-monospace, monospace",
    },
    archival_mono: {
      display: "'IBM Plex Mono', ui-monospace, monospace",
      displayStyle: 'normal',
      body: "'IBM Plex Mono', ui-monospace, monospace",
      mono: "'IBM Plex Mono', ui-monospace, monospace",
    },
    modernist_grotesque: {
      display: "'Plus Jakarta Sans', system-ui, sans-serif",
      displayStyle: 'normal',
      body: "'Plus Jakarta Sans', system-ui, sans-serif",
      mono: 'ui-monospace, monospace',
    },
    classical_roman: {
      display: "Georgia, 'Playfair Display', serif",
      displayStyle: 'normal',
      body: 'Georgia, serif',
      mono: 'ui-monospace, monospace',
    },
  };
  const fonts = fontMap[preset.composition.typographyStyle] || fontMap.editorial_serif;

  // Deterministic archetype cycling when enabled across interior spreads
  const archetypes: FoundryArchetype[] = ['triptych', 'frame', 'orbital', 'grid', 'aperture', 'asymmetry'];
  const baseIdx = Math.max(0, archetypes.indexOf(preset.repertoire.archetype));
  const spreadOffset =
    preset.repertoire.cycleAcrossSpreads && role === 'interior' && typeof context.plateNumber === 'number'
      ? Math.max(0, context.plateNumber - 1)
      : 0;
  const effectiveArchetype = archetypes[(baseIdx + spreadOffset) % archetypes.length];

  const seed = hashSeed(`${context.title}::${context.subtitle || ''}::${context.plateNumber || 1}`);
  const serial =
    (preset.metadata.customSerial && preset.metadata.customSerial.trim()) ||
    context.serial ||
    ((seed % 900000) + 100000).toString();

  const resolveSlot = (key: FoundryEditorialSlotKey, dynamicFallback: string): string => {
    const slot = preset.composition.slots[key];
    if (!slot || slot.mode === 'hidden') return '';
    if (slot.mode === 'custom') return (slot.customText || '').trim();
    return dynamicFallback.trim();
  };

  const plateNumDisplay =
    typeof context.plateNumber === 'number'
      ? preset.metadata.useRomanNumerals
        ? toRomanNumeral(context.plateNumber)
        : String(context.plateNumber).padStart(2, '0')
      : preset.metadata.useRomanNumerals
      ? 'I'
      : '01';

  const formatDateValue = (): string => {
    if (preset.metadata.originalDateOverride?.trim()) {
      return preset.metadata.originalDateOverride.trim();
    }
    const d = context.dateIso ? new Date(context.dateIso) : new Date();
    if (Number.isNaN(d.getTime())) return String(new Date().getFullYear());
    if (preset.metadata.dateFormat === 'iso') return d.toISOString().slice(0, 10);
    if (preset.metadata.dateFormat === 'editorial') {
      return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }).toUpperCase();
    }
    return String(d.getFullYear());
  };

  // Top Header Strip (Accession / Serial / Act / Edition / Date)
  const headerSegments: string[] = [];
  const indexText = resolveSlot('indexNumber', `PLATE ${plateNumDisplay}`);
  if (preset.metadata.showPlateNumber && indexText) headerSegments.push(indexText.toUpperCase());
  if (preset.metadata.showSerialNumber) headerSegments.push(serial);
  const actText = resolveSlot(
    'actMarker',
    context.actMarker || (role === 'cover' ? 'COVER' : role === 'closing' ? 'COLOPHON' : `ACT ${toRomanNumeral(context.plateNumber || 1)}`)
  );
  if (actText) headerSegments.push(actText.toUpperCase());
  if (preset.metadata.showEditionNumber) {
    const edLabel = (context.editionNumber || preset.metadata.editionLabel || 'STUDIO EDITION').trim();
    if (edLabel) headerSegments.push(edLabel.toUpperCase());
  }
  if (preset.metadata.showDate) headerSegments.push(formatDateValue());
  const headerLine = headerSegments.join(' · ').slice(0, 74);

  // Main Editorial Elements
  const headlineText = resolveSlot('headline', context.title || 'Untitled Plate');
  const subheadlineText = resolveSlot('subheadline', context.subtitle || '');
  const epigraphText = resolveSlot('epigraph', context.epigraph || '');
  const pullQuoteText = resolveSlot('pullQuote', context.pullQuote || '');
  const captionText = resolveSlot('caption', context.caption || context.subtitle || 'ARCHIVAL SPECIMEN');
  const figureText = resolveSlot('figureLabel', context.figureLabel || `FIG. ${plateNumDisplay}`);
  const marginaliaText = resolveSlot('marginalia', context.marginalia || '');
  const folioText = resolveSlot(
    'folio',
    context.folio || (context.totalPlates ? `${plateNumDisplay} / ${String(context.totalPlates).padStart(2, '0')}` : `FOLIO ${plateNumDisplay}`)
  );
  const colophonText = resolveSlot('colophon', context.colophon || '');
  const keywordsText = resolveSlot(
    'keywords',
    Array.isArray(context.keywords) && context.keywords.length > 0 ? context.keywords.slice(0, 4).join(' · ') : ''
  );

  // Surface treatment defs & overlay
  const surface = buildSurfaceTreatmentMarkup(
    preset.surface.treatment,
    preset.surface.intensity,
    resolvedInk,
    resolvedAccent,
    resolvedSecondary,
    resolvedBg
  );

  // Imprint logo filter for monochrome / silhouette treatments
  let extraDefs = surface.defs;
  let logoFilterAttr = '';
  if (preset.imprint.treatment === 'monochrome' || preset.imprint.treatment === 'silhouette') {
    const targetRgb = parseHexRgb(resolvedInk) || [28, 25, 23];
    const r = (targetRgb[0] / 255).toFixed(3);
    const g = (targetRgb[1] / 255).toFixed(3);
    const b = (targetRgb[2] / 255).toFixed(3);
    if (preset.imprint.treatment === 'silhouette') {
      extraDefs += `<filter id="fnd-logo-treat"><feColorMatrix type="matrix" values="0 0 0 0 ${r}  0 0 0 0 ${g}  0 0 0 0 ${b}  0 0 0 1 0"/></filter>`;
    } else {
      extraDefs += `<filter id="fnd-logo-treat"><feColorMatrix type="saturate" values="0"/></filter>`;
    }
    logoFilterAttr = ' filter="url(#fnd-logo-treat)"';
  }

  // Motif Cabinet rendering
  const availableMotifs = [...BUILTIN_FOUNDRY_MOTIFS, ...(context.motifCabinet || [])];
  const selectedMotifs = preset.surface.activeMotifIds
    .map((id) => availableMotifs.find((m) => m.id === id))
    .filter((m): m is FoundryMotifItem => Boolean(m));

  let motifMarkup = '';
  if (selectedMotifs.length > 0) {
    const motifIndex =
      preset.surface.motifPlacement === 'auto_rotate' && typeof context.plateNumber === 'number'
        ? Math.max(0, context.plateNumber - 1) % selectedMotifs.length
        : 0;
    const activeMotif = selectedMotifs[motifIndex] || selectedMotifs[0];
    const mScale = Math.max(0.45, Math.min(2.0, preset.surface.motifScale || 1));
    const mOpacity = Math.max(0.06, Math.min(0.9, preset.surface.motifOpacity || 0.25));
    let tx = 400;
    let ty = 480;
    let baseSize = 230;

    if (preset.surface.motifPlacement === 'header_crest') {
      tx = 400;
      ty = 205;
      baseSize = 72;
    } else if (preset.surface.motifPlacement === 'corner_seal') {
      tx = 668;
      ty = 742;
      baseSize = 86;
    } else if (preset.surface.motifPlacement === 'marginalia_accent') {
      tx = 118;
      ty = 480;
      baseSize = 68;
    }

    const finalScale = (baseSize * mScale) / 120;
    const motifColor = preset.surface.motifPlacement === 'watermark_center' ? resolvedInk : resolvedAccent;
    motifMarkup = `
      <g color="${motifColor}" opacity="${mOpacity.toFixed(2)}" transform="translate(${(tx - 60 * finalScale).toFixed(1)} ${(ty - 60 * finalScale).toFixed(1)}) scale(${finalScale.toFixed(3)})">
        ${activeMotif.svgInnerMarkup}
      </g>
    `;
  }

  // Imprint Logo & Public Attribution rendering
  const showImprintOnThisRole =
    (preset.imprint.repeatAllPlates || role === 'cover') &&
    preset.imprint.visibility[role] !== false;

  let imprintMarkup = '';
  if (showImprintOnThisRole) {
    const resolvedLogoUrl =
      (isDarkSurface && preset.imprint.darkVariantUrl) ||
      (!isDarkSurface && preset.imprint.lightVariantUrl) ||
      preset.imprint.primaryLogoUrl ||
      preset.imprint.secondaryLogoUrl;

    if (preset.imprint.displayOptions.showLogo && resolvedLogoUrl) {
      const box = Math.round(74 * Math.max(0.45, Math.min(2.0, preset.imprint.scale || 1)));
      const anchorCoords: Record<FoundryLogoPositionPreset, [number, number]> = {
        'top-left': [80, 74],
        'top-center': [400 - box / 2, 74],
        'top-right': [720 - box, 74],
        'bottom-left': [80, 848],
        'bottom-center': [400 - box / 2, 848],
        'bottom-right': [720 - box, 848],
        center: [400 - box / 2, 480 - box / 2],
      };
      const [ax, ay] = anchorCoords[preset.imprint.positionPreset] || anchorCoords['top-right'];
      const lx = Math.max(54, Math.min(746 - box, ax + (preset.imprint.offsetX || 0)));
      const ly = Math.max(54, Math.min(946 - box, ay + (preset.imprint.offsetY || 0)));
      imprintMarkup += `<image href="${escapeXml(resolvedLogoUrl)}" x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" width="${box}" height="${box}" preserveAspectRatio="xMidYMid meet" opacity="${Math.max(0.15, Math.min(1, preset.imprint.opacity || 0.85)).toFixed(2)}"${logoFilterAttr}/>`;
    }

    const identityBits: string[] = [];
    if (preset.imprint.displayOptions.showHouseName && preset.imprint.houseName?.trim()) {
      identityBits.push(preset.imprint.houseName.trim().toUpperCase());
    }
    if (preset.imprint.displayOptions.showCreatorName && preset.imprint.creatorName?.trim()) {
      identityBits.push(preset.imprint.creatorName.trim());
    }
    if (preset.imprint.displayOptions.showHandle) {
      const handleRaw = (preset.imprint.publicHandleOverride || context.accountHandle || '').trim().replace(/^@+/, '');
      if (handleRaw) identityBits.push(`@${handleRaw}`);
    }
    if (preset.imprint.displayOptions.showWebsite && preset.imprint.website?.trim()) {
      identityBits.push(preset.imprint.website.trim().replace(/^https?:\/\//i, ''));
    }
    if (preset.imprint.displayOptions.showCopyright && preset.imprint.copyrightLine?.trim()) {
      identityBits.push(preset.imprint.copyrightLine.trim());
    }
    if (identityBits.length > 0) {
      imprintMarkup += `<text x="400" y="924" text-anchor="middle" fill="${resolvedInk}" font-family="${fonts.mono}" font-size="10.5" letter-spacing="2.2" opacity="0.72">${escapeXml(identityBits.join(' · ').slice(0, 88))}</text>`;
    }
  }

  // Headline & Center Editorial Typography
  const headlineLines = wrapTextLines(headlineText, 26, 2);
  let centerEditorialMarkup = '';

  if (epigraphText) {
    const epiLines = wrapTextLines(epigraphText, 48, 2);
    centerEditorialMarkup += `<text x="400" y="212" text-anchor="middle" fill="${resolvedInk}" font-family="${fonts.display}" font-style="italic" font-size="14.5" opacity="0.72">${epiLines
      .map((line, i) => `<tspan x="400" dy="${i === 0 ? 0 : 20}">${escapeXml(line)}</tspan>`)
      .join('')}</text>`;
  }

  if (headlineLines.length === 1) {
    centerEditorialMarkup += `<text x="400" y="488" text-anchor="middle" fill="${resolvedInk}" font-family="${fonts.display}" font-style="${fonts.displayStyle}" font-size="34">${escapeXml(headlineLines[0])}</text>`;
  } else if (headlineLines.length >= 2) {
    centerEditorialMarkup += `<text x="400" y="468" text-anchor="middle" fill="${resolvedInk}" font-family="${fonts.display}" font-style="${fonts.displayStyle}" font-size="31"><tspan x="400" dy="0">${escapeXml(headlineLines[0])}</tspan><tspan x="400" dy="42">${escapeXml(headlineLines[1])}</tspan></text>`;
  }

  if (subheadlineText) {
    const subLines = wrapTextLines(subheadlineText, 44, 1);
    if (subLines[0]) {
      centerEditorialMarkup += `<text x="400" y="${headlineLines.length >= 2 ? 550 : 532}" text-anchor="middle" fill="${resolvedInk}" font-family="${fonts.body}" font-size="13" letter-spacing="2.4" opacity="0.78">${escapeXml(subLines[0].toUpperCase())}</text>`;
    }
  }

  if (pullQuoteText) {
    const pqLines = wrapTextLines(`“${pullQuoteText}”`, 44, 2);
    centerEditorialMarkup += `<text x="400" y="758" text-anchor="middle" fill="${resolvedInk}" font-family="${fonts.display}" font-style="italic" font-size="14" opacity="0.76">${pqLines
      .map((line, i) => `<tspan x="400" dy="${i === 0 ? 0 : 19}">${escapeXml(line)}</tspan>`)
      .join('')}</text>`;
  }

  // Marginalia (vertical left margin note) & Figure label
  let peripheralMarkup = '';
  if (figureText) {
    peripheralMarkup += `<text x="80" y="196" fill="${resolvedAccent}" font-family="${fonts.mono}" font-size="11" letter-spacing="2.8" opacity="0.88">${escapeXml(figureText.toUpperCase().slice(0, 28))}</text>`;
  }
  if (marginaliaText) {
    peripheralMarkup += `<text x="72" y="485" text-anchor="middle" fill="${resolvedInk}" font-family="${fonts.mono}" font-size="9.5" letter-spacing="2.4" opacity="0.58" transform="rotate(-90 72 485)">${escapeXml(marginaliaText.toUpperCase().slice(0, 48))}</text>`;
  }
  if (keywordsText) {
    peripheralMarkup += `<text x="720" y="196" text-anchor="end" fill="${resolvedInk}" font-family="${fonts.mono}" font-size="10" letter-spacing="2" opacity="0.62">${escapeXml(keywordsText.toUpperCase().slice(0, 38))}</text>`;
  }

  // Footer Caption & Publication Metadata Strip
  let footerMarkup = '';
  const safeCaption = wrapTextLines(captionText, 54, 1)[0] || '';
  if (safeCaption) {
    footerMarkup += `<text x="400" y="862" text-anchor="middle" fill="${resolvedInk}" font-family="${fonts.body}" font-size="12" letter-spacing="3.6" opacity="0.8">${escapeXml(safeCaption.toUpperCase())}</text>`;
  }

  const metaBits: string[] = [];
  if (folioText) metaBits.push(folioText.toUpperCase());
  if (preset.metadata.showAuthorAttribution && (context.authorName || preset.imprint.creatorName || context.accountHandle)) {
    metaBits.push(`BY ${(context.authorName || preset.imprint.creatorName || context.accountHandle || '').toUpperCase()}`);
  }
  if (preset.metadata.showDoiOrRef && preset.metadata.doiOrRef?.trim()) {
    metaBits.push(`REF ${preset.metadata.doiOrRef.trim()}`);
  }
  if (preset.metadata.showMimiId && context.mimiId) {
    metaBits.push(`MIMI:${context.mimiId.slice(-8).toUpperCase()}`);
  }
  if (preset.metadata.showSourceAttribution && preset.metadata.sourceAttributionText?.trim()) {
    metaBits.push(preset.metadata.sourceAttributionText.trim().toUpperCase());
  }
  if (preset.metadata.showPublisherImprint && preset.metadata.publisherImprintText?.trim()) {
    metaBits.push(preset.metadata.publisherImprintText.trim().toUpperCase());
  }
  if (preset.metadata.showGeneratedDisclosure && preset.metadata.disclosureText?.trim()) {
    metaBits.push(preset.metadata.disclosureText.trim().toUpperCase());
  }
  if (colophonText) metaBits.push(colophonText.slice(0, 40));

  if (metaBits.length > 0) {
    footerMarkup += `<text x="400" y="894" text-anchor="middle" fill="${resolvedInk}" font-family="${fonts.mono}" font-size="10" letter-spacing="2" opacity="0.64">${escapeXml(metaBits.join(' · ').slice(0, 88))}</text>`;
  }

  // Destination-Gated QR Code
  let qrMarkup = '';
  if (preset.metadata.showQrCode) {
    const qrX = 656;
    const qrY = 834;
    const qrSize = 72;
    if (isValidPublishingDestination(context.publishedUrl)) {
      qrMarkup = buildDeterministicQrSvgMarkup(
        context.publishedUrl!,
        qrX,
        qrY,
        qrSize,
        resolvedInk,
        resolvedBg
      );
    } else {
      qrMarkup = `
        <g opacity="0.58">
          <rect x="${qrX}" y="${qrY}" width="${qrSize}" height="${qrSize}" fill="none" stroke="${resolvedInk}" stroke-width="0.9" stroke-dasharray="3 3"/>
          <rect x="${qrX + 8}" y="${qrY + 8}" width="16" height="16" fill="none" stroke="${resolvedInk}" stroke-width="1.2"/>
          <rect x="${qrX + 48}" y="${qrY + 8}" width="16" height="16" fill="none" stroke="${resolvedInk}" stroke-width="1.2"/>
          <rect x="${qrX + 8}" y="${qrY + 48}" width="16" height="16" fill="none" stroke="${resolvedInk}" stroke-width="1.2"/>
          <text x="${qrX + qrSize / 2}" y="${qrY + qrSize + 13}" text-anchor="middle" fill="${resolvedInk}" font-family="${fonts.mono}" font-size="7.5" letter-spacing="1.2">LIVE ON PUBLISH</text>
        </g>
      `;
    }
  }

  // Optional Foundry Anatomy Overlay (for live preview stage only)
  let anatomyMarkup = '';
  if (context.showAnatomyOverlay) {
    anatomyMarkup = `
      <g opacity="0.88">
        <rect x="64" y="82" width="380" height="50" fill="none" stroke="${resolvedAccent}" stroke-width="1" stroke-dasharray="4 3"/>
        <text x="68" y="76" fill="${resolvedAccent}" font-family="monospace" font-size="9" letter-spacing="1.8">01 HEADER / ACCESSION</text>
        <rect x="148" y="222" width="504" height="518" fill="none" stroke="${resolvedAccent}" stroke-width="1" stroke-dasharray="4 3"/>
        <text x="152" y="216" fill="${resolvedAccent}" font-family="monospace" font-size="9" letter-spacing="1.8">02 STRUCTURAL FIELD &amp; EDITORIAL CENTER</text>
        <rect x="64" y="832" width="576" height="106" fill="none" stroke="${resolvedAccent}" stroke-width="1" stroke-dasharray="4 3"/>
        <text x="68" y="827" fill="${resolvedAccent}" font-family="monospace" font-size="9" letter-spacing="1.8">03 CAPTION / FOLIO / IMPRINT</text>
      </g>
    `;
  }

  const geometryMarkup = buildArchetypeGeometry(
    effectiveArchetype,
    resolvedInk,
    resolvedAccent,
    preset.repertoire.translucentLayerOpacity,
    preset.repertoire.negativeSpaceScale,
    preset.repertoire.architecturalSilhouette
  );

  const frameMarkup = buildBorderAndCorners(
    preset.repertoire.borderStyle,
    preset.repertoire.cornerTreatment,
    preset.repertoire.showDividers,
    resolvedInk,
    resolvedAccent
  );

  // Custom Editable-Layer Plate rendering (SVG layers, transparent RGBA cutout, or decomposed composite)
  const customPlate = sanitizeCustomLayeredPlate(preset.customLayeredPlate);
  if (customPlate) {
    const showOverlayMeta = Boolean(customPlate.overlayEditorialMeta);
    const metaOverlayMarkup = showOverlayMeta
      ? `
  ${headerLine ? `<text x="80" y="114" fill="${resolvedInk}" font-family="${fonts.mono}" font-size="12.5" letter-spacing="3.2" opacity="0.82">${escapeXml(headerLine)}</text>` : ''}
  ${peripheralMarkup}
  ${footerMarkup}
  ${imprintMarkup}
  ${qrMarkup}`
      : '';

    if (customPlate.kind === 'editable_svg' && customPlate.svgMarkup) {
      const nested = extractNestedSvgFrame(customPlate.svgMarkup);
      if (nested) {
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000" width="800" height="1000" data-mimi-foundry-plate="1" data-foundry-preset="${escapeXml(preset.id)}" data-editable-layer-plate="1" data-editable-layer-kind="editable_svg">
  ${extraDefs && showOverlayMeta ? `<defs>${extraDefs}</defs>` : ''}
  <rect width="800" height="1000" fill="${resolvedBg}"/>
  <svg x="0" y="0" width="800" height="1000" viewBox="${escapeXml(nested.viewBox)}" preserveAspectRatio="xMidYMid meet">
    ${nested.inner}
  </svg>
  ${metaOverlayMarkup}
  ${anatomyMarkup}
</svg>`;
      }
    }

    if (customPlate.kind === 'cutout_png' && customPlate.rasterDataUrl) {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000" width="800" height="1000" data-mimi-foundry-plate="1" data-foundry-preset="${escapeXml(preset.id)}" data-editable-layer-plate="1" data-editable-layer-kind="cutout_png">
  ${extraDefs ? `<defs>${extraDefs}</defs>` : ''}
  <rect width="800" height="1000" fill="${resolvedBg}"/>
  ${surface.overlay}
  ${frameMarkup}
  <image href="${escapeXml(customPlate.rasterDataUrl)}" x="100" y="165" width="600" height="600" preserveAspectRatio="xMidYMid meet"/>
  ${metaOverlayMarkup}
  ${anatomyMarkup}
</svg>`;
    }

    if (customPlate.kind === 'decomposed_composite' && customPlate.rasterDataUrl) {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000" width="800" height="1000" data-mimi-foundry-plate="1" data-foundry-preset="${escapeXml(preset.id)}" data-editable-layer-plate="1" data-editable-layer-kind="decomposed_composite">
  ${extraDefs && showOverlayMeta ? `<defs>${extraDefs}</defs>` : ''}
  <rect width="800" height="1000" fill="${resolvedBg}"/>
  <image href="${escapeXml(customPlate.rasterDataUrl)}" x="0" y="0" width="800" height="1000" preserveAspectRatio="xMidYMid meet"/>
  ${metaOverlayMarkup}
  ${anatomyMarkup}
</svg>`;
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000" width="800" height="1000" data-mimi-foundry-plate="1" data-foundry-preset="${escapeXml(preset.id)}">
  ${extraDefs ? `<defs>${extraDefs}</defs>` : ''}
  <rect width="800" height="1000" fill="${resolvedBg}"/>
  ${surface.overlay}
  ${frameMarkup}
  ${geometryMarkup}
  ${motifMarkup}
  ${headerLine ? `<text x="80" y="114" fill="${resolvedInk}" font-family="${fonts.mono}" font-size="12.5" letter-spacing="3.2" opacity="0.78">${escapeXml(headerLine)}</text>` : ''}
  ${peripheralMarkup}
  ${centerEditorialMarkup}
  ${footerMarkup}
  ${imprintMarkup}
  ${qrMarkup}
  ${anatomyMarkup}
</svg>`;
}

export function renderFoundryPlateDataUri(
  preset: FoundryPlatePreset | null | undefined,
  context: FoundryPlateRenderContext
): string {
  const svg = renderFoundryPlateSvgString(preset, context);
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

// ---------------------------------------------------------------------------
// Non-Destructive One-Click Restyling of Stand-In Plates on Existing Editions
// ---------------------------------------------------------------------------

/**
 * Returns true if the URL is an undeveloped stand-in SVG plate (or empty)
 * that can be safely restyled with The Foundry without touching AI-generated
 * raster imagery or user photography.
 */
export function isStandInPlateUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return true;
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('data:image/svg+xml')) return true;
  if (/placeholder|default-cover/i.test(trimmed)) return true;
  return false;
}

export function countRestylableStandInPlates(zine: ZineMetadata): number {
  let count = 0;
  if (isStandInPlateUrl(zine.coverImageUrl || zine.content?.coverMediaUrl)) {
    count += 1;
  }
  if (Array.isArray(zine.content?.pages)) {
    for (const p of zine.content.pages) {
      if (isStandInPlateUrl((p as any)?.originalMediaUrl || (p as any)?.imageUrl)) {
        count += 1;
      }
    }
  }
  if (zine.content?.screenwritePlate && isStandInPlateUrl(zine.content.screenwritePlate.imageUrl)) {
    count += 1;
  }
  return count;
}

/**
 * Restyles only undeveloped stand-in plates on an edition using the supplied
 * Foundry preset, leaving all AI-generated or uploaded photography intact.
 */
export function restyleZineStandInPlatesWithFoundry(
  zine: ZineMetadata,
  preset: FoundryPlatePreset,
  options: {
    accountHandle?: string;
    publishedUrl?: string;
    motifCabinet?: FoundryMotifItem[];
    /** Optional single page index (0-based) or 'cover' | 'screenwrite' to restyle just one plate. */
    targetPlate?: 'all' | 'cover' | 'screenwrite' | number;
  } = {}
): { updated: ZineMetadata; restyledCount: number } {
  const cloned = JSON.parse(JSON.stringify(zine)) as ZineMetadata;
  const target = options.targetPlate ?? 'all';
  const totalPlates = Array.isArray(cloned.content?.pages) ? cloned.content.pages.length : 1;
  const keywords = Array.isArray((cloned.content as any)?.keywords)
    ? (cloned.content as any).keywords
    : cloned.tone
    ? [String(cloned.tone)]
    : [];
  const publishedUrl =
    options.publishedUrl ||
    (cloned.visibility === 'public' && cloned.slug ? `/z/${cloned.slug}` : undefined);

  let restyledCount = 0;

  // 1. Cover plate
  if (
    (target === 'all' || target === 'cover') &&
    isStandInPlateUrl(cloned.coverImageUrl || cloned.content?.coverMediaUrl)
  ) {
    const coverUri = renderFoundryPlateDataUri(preset, {
      role: 'cover',
      title: cloned.title || cloned.content?.title || 'Untitled Edition',
      subtitle: cloned.subtitle || cloned.content?.oracular_mirror || '',
      actMarker: 'COVER',
      epigraph: cloned.content?.oracular_mirror || '',
      caption: cloned.content?.tombstone?.materials || cloned.subtitle || 'ARCHIVAL EDITION',
      editionNumber: cloned.content?.tombstone?.accession_note || preset.metadata.editionLabel,
      folio: `EDITION · ${totalPlates} PLATES`,
      keywords,
      mimiId: cloned.id,
      accountHandle: options.accountHandle || cloned.userHandle,
      authorName: cloned.userHandle,
      dateIso: cloned.timestamp ? new Date(cloned.timestamp).toISOString() : undefined,
      publishedUrl,
      motifCabinet: options.motifCabinet,
    });
    cloned.coverImageUrl = coverUri;
    if (cloned.content) {
      cloned.content.coverMediaUrl = coverUri;
      if (cloned.content.editorialDocument?.cover && isStandInPlateUrl(cloned.content.editorialDocument.cover.sourceAssetUrl)) {
        cloned.content.editorialDocument.cover.sourceAssetUrl = coverUri;
      }
    }
    restyledCount += 1;
  }

  // 2. Interior act spread plates
  if (cloned.content && Array.isArray(cloned.content.pages)) {
    cloned.content.pages = cloned.content.pages.map((page: any, idx: number) => {
      const shouldTarget = target === 'all' || target === idx;
      if (!shouldTarget) return page;
      if (!isStandInPlateUrl(page?.originalMediaUrl || page?.imageUrl)) return page;

      const isClosing = idx === cloned.content.pages.length - 1 && cloned.content.pages.length > 2;
      const plateUri = renderFoundryPlateDataUri(preset, {
        role: isClosing ? 'closing' : 'interior',
        title: page?.headline || `Act ${toRomanNumeral(idx + 1)}`,
        subtitle: page?.subhead || '',
        actMarker: `ACT ${toRomanNumeral(idx + 1)}`,
        pullQuote: page?.pullQuote || page?.subhead || '',
        caption: page?.caption || page?.subhead || page?.bodyCopy?.slice(0, 72) || '',
        marginalia: cloned.title || '',
        figureLabel: `FIG. ${String(idx + 1).padStart(2, '0')}`,
        plateNumber: idx + 1,
        totalPlates,
        editionNumber: preset.metadata.editionLabel,
        folio: `PLATE ${String(idx + 1).padStart(2, '0')} OF ${String(totalPlates).padStart(2, '0')}`,
        keywords,
        mimiId: cloned.id,
        accountHandle: options.accountHandle || cloned.userHandle,
        authorName: cloned.userHandle,
        dateIso: cloned.timestamp ? new Date(cloned.timestamp).toISOString() : undefined,
        publishedUrl,
        motifCabinet: options.motifCabinet,
      });
      restyledCount += 1;
      if (cloned.content?.editorialDocument?.plates?.[idx] && isStandInPlateUrl(cloned.content.editorialDocument.plates[idx].imageUrl)) {
        cloned.content.editorialDocument.plates[idx].imageUrl = plateUri;
      }
      return {
        ...page,
        originalMediaUrl: plateUri,
        imageUrl: plateUri,
      };
    });
  }

  // 3. Screenwrite plate
  if (
    (target === 'all' || target === 'screenwrite') &&
    cloned.content?.screenwritePlate &&
    isStandInPlateUrl(cloned.content.screenwritePlate.imageUrl)
  ) {
    const swDialogueRaw = cloned.content.screenwritePlate.dialogue as any;
    const swSubtitle =
      typeof swDialogueRaw === 'string'
        ? swDialogueRaw
        : Array.isArray(swDialogueRaw) && swDialogueRaw.length > 0
        ? String(swDialogueRaw[0]?.line || swDialogueRaw[0]?.character || '')
        : '';
    const swUri = renderFoundryPlateDataUri(preset, {
      role: 'interior',
      title: cloned.content.screenwritePlate.sceneHeading || cloned.title || 'Screenwrite Plate',
      subtitle: swSubtitle,
      actMarker: 'SCREENWRITE',
      caption: cloned.content.screenwritePlate.visualPrompt?.slice(0, 72) || 'CINEMATIC STUDY',
      figureLabel: 'SCENE 01',
      plateNumber: totalPlates + 1,
      totalPlates: totalPlates + 1,
      mimiId: cloned.id,
      accountHandle: options.accountHandle || cloned.userHandle,
      authorName: cloned.userHandle,
      publishedUrl,
      motifCabinet: options.motifCabinet,
    });
    cloned.content.screenwritePlate = {
      ...cloned.content.screenwritePlate,
      imageUrl: swUri,
    };
    restyledCount += 1;
  }

  return { updated: cloned, restyledCount };
}

/**
 * Applies the active Foundry preset directly to a freshly generated ZineContent
 * object (cover, interior pages, screenwrite plate, and conclusion plate if
 * undeveloped stand-ins), preserving any user-uploaded photography or facade.
 */
export function applyFoundryToZineContentStandInPlates(
  content: ZineContent,
  preset: FoundryPlatePreset,
  options: {
    accountHandle?: string;
    tone?: string;
    motifCabinet?: FoundryMotifItem[];
  } = {}
): ZineContent {
  if (!content || !preset) return content;
  const totalPlates = Array.isArray(content.pages) ? content.pages.length : 1;
  const keywords = Array.isArray((content as any)?.analysis?.recurringThemes)
    ? ((content as any).analysis.recurringThemes as string[]).slice(0, 4)
    : options.tone
    ? [String(options.tone)]
    : [];

  if (isStandInPlateUrl(content.coverMediaUrl)) {
    const coverUri = renderFoundryPlateDataUri(preset, {
      role: 'cover',
      title: content.title || 'Untitled Edition',
      subtitle: content.oracular_mirror || `${options.tone || 'Editorial'} · Cover Plate`,
      actMarker: 'COVER',
      epigraph: content.oracular_mirror || '',
      caption: content.tombstone?.materials || content.oracular_mirror || 'ARCHIVAL EDITION',
      editionNumber: content.tombstone?.accession_note || preset.metadata.editionLabel,
      folio: `EDITION · ${totalPlates} PLATES`,
      keywords,
      accountHandle: options.accountHandle,
      authorName: options.accountHandle,
      dateIso: new Date().toISOString(),
      motifCabinet: options.motifCabinet,
    });
    content.coverMediaUrl = coverUri;
    if (content.editorialDocument?.cover && isStandInPlateUrl(content.editorialDocument.cover.sourceAssetUrl)) {
      content.editorialDocument.cover.sourceAssetUrl = coverUri;
    }
  }

  if (Array.isArray(content.pages)) {
    content.pages = content.pages.map((page: any, idx: number) => {
      if (!isStandInPlateUrl(page?.originalMediaUrl || page?.imageUrl)) {
        return page;
      }
      const isClosing = idx === content.pages.length - 1 && content.pages.length > 2;
      const plateUri = renderFoundryPlateDataUri(preset, {
        role: isClosing ? 'closing' : 'interior',
        title: page?.headline || `Act ${toRomanNumeral(idx + 1)}`,
        subtitle: page?.subhead || '',
        actMarker: `ACT ${toRomanNumeral(idx + 1)}`,
        pullQuote: page?.pullQuote || page?.subhead || '',
        caption: page?.caption || page?.subhead || page?.bodyCopy?.slice(0, 72) || '',
        marginalia: content.title || '',
        figureLabel: `FIG. ${String(idx + 1).padStart(2, '0')}`,
        plateNumber: idx + 1,
        totalPlates,
        editionNumber: preset.metadata.editionLabel,
        folio: `PLATE ${String(idx + 1).padStart(2, '0')} OF ${String(totalPlates).padStart(2, '0')}`,
        keywords,
        accountHandle: options.accountHandle,
        authorName: options.accountHandle,
        dateIso: new Date().toISOString(),
        motifCabinet: options.motifCabinet,
      });
      if (content.editorialDocument?.plates?.[idx] && isStandInPlateUrl(content.editorialDocument.plates[idx].imageUrl)) {
        content.editorialDocument.plates[idx].imageUrl = plateUri;
      }
      return {
        ...page,
        originalMediaUrl: plateUri,
        imageUrl: plateUri,
      };
    });
  }

  // Ensure any remaining stand-in carousel plates in editorialDocument also receive Foundry styling
  if (Array.isArray(content.editorialDocument?.plates)) {
    content.editorialDocument.plates = content.editorialDocument.plates.map((plate: any, idx: number) => {
      if (!isStandInPlateUrl(plate?.imageUrl)) return plate;
      const matchingPage = content.pages?.[idx] as any;
      if (matchingPage?.originalMediaUrl && !isStandInPlateUrl(matchingPage.originalMediaUrl)) {
        return plate;
      }
      if (matchingPage?.originalMediaUrl && matchingPage.originalMediaUrl.startsWith('data:image/svg+xml')) {
        return { ...plate, imageUrl: matchingPage.originalMediaUrl };
      }
      const plateUri = renderFoundryPlateDataUri(preset, {
        role: idx === content.editorialDocument!.plates.length - 1 ? 'closing' : 'interior',
        title: plate?.headline || content.title || `Plate ${idx + 1}`,
        subtitle: plate?.subhead || '',
        actMarker: `PLATE ${String(idx + 1).padStart(2, '0')}`,
        caption: plate?.caption || '',
        marginalia: content.title || '',
        figureLabel: `FIG. ${String(idx + 1).padStart(2, '0')}`,
        plateNumber: idx + 1,
        totalPlates: content.editorialDocument!.plates.length,
        editionNumber: preset.metadata.editionLabel,
        folio: `PLATE ${String(idx + 1).padStart(2, '0')} OF ${String(content.editorialDocument!.plates.length).padStart(2, '0')}`,
        keywords,
        accountHandle: options.accountHandle,
        authorName: options.accountHandle,
        dateIso: new Date().toISOString(),
        motifCabinet: options.motifCabinet,
      });
      return { ...plate, imageUrl: plateUri };
    });
  }

  if (content.screenwritePlate && isStandInPlateUrl(content.screenwritePlate.imageUrl)) {
    const swDialogueRaw = content.screenwritePlate.dialogue as any;
    const swSubtitle =
      typeof swDialogueRaw === 'string'
        ? swDialogueRaw
        : Array.isArray(swDialogueRaw) && swDialogueRaw.length > 0
        ? String(swDialogueRaw[0]?.line || swDialogueRaw[0]?.character || '')
        : '';
    content.screenwritePlate = {
      ...content.screenwritePlate,
      imageUrl: renderFoundryPlateDataUri(preset, {
        role: 'interior',
        title: content.screenwritePlate.sceneHeading || content.title || 'Screenwrite Plate',
        subtitle: swSubtitle,
        actMarker: 'SCREENWRITE',
        caption: content.screenwritePlate.visualPrompt?.slice(0, 72) || 'CINEMATIC STUDY',
        figureLabel: 'SCENE 01',
        plateNumber: totalPlates + 1,
        totalPlates: totalPlates + 1,
        accountHandle: options.accountHandle,
        authorName: options.accountHandle,
        dateIso: new Date().toISOString(),
        motifCabinet: options.motifCabinet,
      }),
    };
  }

  if (content.conclusionPlate && isStandInPlateUrl(content.conclusionPlate.imageUrl)) {
    content.conclusionPlate = {
      ...content.conclusionPlate,
      imageUrl: renderFoundryPlateDataUri(preset, {
        role: 'closing',
        title: content.conclusionPlate.title || content.title || 'Closing Plate',
        subtitle:
          content.conclusionPlate.finalEditorialObservation?.slice(0, 96) ||
          content.conclusionPlate.centralQuestionRevisited?.slice(0, 96) ||
          '',
        actMarker: 'CLOSING',
        caption: content.conclusionPlate.imagePrompt?.slice(0, 72) || 'COLOPHON STUDY',
        figureLabel: 'FINIS',
        plateNumber: totalPlates + 1,
        totalPlates: totalPlates + 1,
        editionNumber: preset.metadata.editionLabel,
        folio: 'CLOSING PLATE',
        keywords,
        accountHandle: options.accountHandle,
        authorName: options.accountHandle,
        dateIso: new Date().toISOString(),
        motifCabinet: options.motifCabinet,
      }),
    };
  }

  return content;
}


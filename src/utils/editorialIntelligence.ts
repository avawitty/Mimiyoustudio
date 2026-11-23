import {
  Accession,
  AccessionRole,
  AccessionSourceKind,
  AccessionUsage,
  CarouselPlateRole,
  CommentaryBlock,
  DisclosureMetadata,
  EditorialDepth,
  EditorialDocument,
  EditorialPlate,
  EditorialPosition,
  SemioticPillarTag,
  SemioticTouchpoint,
  SemioticTouchpointKind,
  TreatmentRecipe,
  ZineContent,
} from '../types';
import { computeCryptographicLedger, formatStarTag } from './starTagLedger';
import { compileCoverCovenantCompositionMap } from './motifPulseOct27';
import {
  normalizeEditorialSentenceCase,
  stripEditorialContextBundle,
  toEditorialTitleCase,
} from './zineLogic';

export interface TreatmentSetManifest extends TreatmentRecipe {
  code: string; // e.g. '01 / Archive'
  shortTitle: string;
  palette: string[];
  cropRule: string;
  typographyPairing: string;
  cssFilter: string;
  generativeDirective: string;
  modelVersion: string;
  defaultIntensity: number;
}

export const CANONICAL_TREATMENT_SETS: TreatmentSetManifest[] = [
  {
    id: 'treatment_01_archive',
    negativeId: 'neg_tn_101_archive',
    catalogueCode: 'TN-101',
    sourceImageId: 'canonical_rag_folio_101',
    sourceAnalysis: 'Cotton rag paper fiber, muted carbon ink blacks, and soft archival sepia warmth.',
    editInstructions:
      'Apply non-destructive archival warmth, cotton rag paper grain, muted carbon ink blacks, preserving garment construction and stitch fidelity.',
    treatmentVersion: 1,
    version: 1,
    ownerId: 'system',
    createdAt: 1740000000000,
    updatedAt: 1740000000000,
    schemaVersion: 1,
    source: 'system_curated',
    approvalState: 'approved',
    visibility: 'public',
    code: '01 / Archive',
    shortTitle: 'Archive',
    name: '01 / Archive — Rag Paper & Faded Ink',
    starTag: '*treatment-archive',
    description: 'Paper grain, faded ink, soft contrast, archival warmth.',
    palette: ['#F6F2EA', '#D8CFC2', '#524B42', '#1C1A17'],
    cropRule: '4:5 Archival Folio Margin (8% Warm Rag Border)',
    typographyPairing: 'Cormorant Garamond Italic + JetBrains Mono Specimen Stamp',
    cssFilter: 'sepia(0.22) contrast(0.94) brightness(1.02)',
    generativeDirective:
      'Apply non-destructive archival warmth, cotton rag paper grain, muted carbon ink blacks, preserving garment construction and stitch fidelity.',
    modelVersion: 'deterministic-shader-v1 + gemini-2.5-flash-image',
    defaultIntensity: 72,
    parameters: {
      grain: 38,
      halftone: 14,
      contrast: 92,
      saturation: 84,
      duotoneTint: '#D8CFC2',
      blendMode: 'multiply',
    },
  },
  {
    id: 'treatment_02_obscura',
    negativeId: 'neg_tn_102_obscura',
    catalogueCode: 'TN-102',
    sourceImageId: 'canonical_obscura_sheet_102',
    sourceAnalysis: 'High-contrast darkroom silver gelatin monochrome with deep shadow separation.',
    editInstructions:
      'High-contrast silver gelatin darkroom monochrome, deep architectural shadow separation, crisp specular highlights on hardware and textile weave.',
    treatmentVersion: 1,
    version: 1,
    ownerId: 'system',
    createdAt: 1740000000000,
    updatedAt: 1740000000000,
    schemaVersion: 1,
    source: 'system_curated',
    approvalState: 'approved',
    visibility: 'public',
    code: '02 / Obscura',
    shortTitle: 'Obscura',
    name: '02 / Obscura — Silver Gelatin Monochrome',
    starTag: '*treatment-obscura',
    description: 'Monochrome, deep shadows, dramatic tonal separation.',
    palette: ['#0E0E0F', '#2B2B2E', '#8E8E93', '#F4F4F6'],
    cropRule: '1:1 Contact Sheet Frame with Hairline Rule',
    typographyPairing: 'High-Contrast Editorial Serif + Monospace Exposure Log',
    cssFilter: 'grayscale(0.92) contrast(1.24) brightness(0.95)',
    generativeDirective:
      'High-contrast silver gelatin darkroom monochrome, deep architectural shadow separation, crisp specular highlights on hardware and textile weave.',
    modelVersion: 'deterministic-shader-v1 + gemini-2.5-flash-image',
    defaultIntensity: 85,
    parameters: {
      grain: 46,
      halftone: 22,
      contrast: 128,
      saturation: 8,
      duotoneTint: '#1C1C1E',
      blendMode: 'luminosity',
    },
  },
  {
    id: 'treatment_03_oxblood',
    negativeId: 'neg_tn_103_oxblood',
    catalogueCode: 'TN-103',
    sourceImageId: 'canonical_oxblood_lookbook_103',
    sourceAnalysis: 'Deep wine-red cordovan lacquer tones with warm tungsten gallery shadow falloff.',
    editInstructions:
      'Wine-red cordovan color grading, rich tactile leather and wool texture emphasis, warm tungsten gallery shadows.',
    treatmentVersion: 1,
    version: 1,
    ownerId: 'system',
    createdAt: 1740000000000,
    updatedAt: 1740000000000,
    schemaVersion: 1,
    source: 'system_curated',
    approvalState: 'approved',
    visibility: 'public',
    code: '03 / Oxblood',
    shortTitle: 'Oxblood',
    name: '03 / Oxblood — Deep Cordovan & Lacquer',
    starTag: '*treatment-oxblood',
    description: 'Wine-red grading, rich texture, cinematic saturation.',
    palette: ['#3A0E16', '#6B1D2B', '#C9A89A', '#161112'],
    cropRule: '3:4 Editorial Lookbook Bleed',
    typographyPairing: 'Italic Display Serif + Lacquered Oxblood Rules',
    cssFilter: 'contrast(1.12) saturate(1.18) hue-rotate(-8deg)',
    generativeDirective:
      'Wine-red cordovan color grading, rich tactile leather and wool texture emphasis, warm tungsten gallery shadows.',
    modelVersion: 'deterministic-shader-v1 + gemini-2.5-flash-image',
    defaultIntensity: 78,
    parameters: {
      grain: 28,
      halftone: 10,
      contrast: 114,
      saturation: 118,
      duotoneTint: '#5E1926',
      blendMode: 'overlay',
    },
  },
  {
    id: 'treatment_04_refraction',
    negativeId: 'neg_tn_104_refraction',
    catalogueCode: 'TN-104',
    sourceImageId: 'canonical_fluted_glass_104',
    sourceAnalysis: 'Fluted architectural glass refraction along frame edges with central material clarity.',
    editInstructions:
      'Subtle fluted architectural glass refraction along frame edges while preserving central product silhouette and material accuracy.',
    treatmentVersion: 1,
    version: 1,
    ownerId: 'system',
    createdAt: 1740000000000,
    updatedAt: 1740000000000,
    schemaVersion: 1,
    source: 'system_curated',
    approvalState: 'approved',
    visibility: 'public',
    code: '04 / Refraction',
    shortTitle: 'Refraction',
    name: '04 / Refraction — Fluted Glass & Specular Drift',
    starTag: '*treatment-refraction',
    description: 'Glass distortion, reflections, experimental surfaces.',
    palette: ['#E8F1EE', '#109E6C', '#1F2933', '#0B1311'],
    cropRule: 'Full-Bleed Prismatic Split Diopter',
    typographyPairing: 'Condensed Sans Metadata + Italic Specular Thesis',
    cssFilter: 'contrast(1.08) saturate(1.06) brightness(1.03)',
    generativeDirective:
      'Subtle fluted architectural glass refraction along frame edges while preserving central product silhouette and material accuracy.',
    modelVersion: 'deterministic-shader-v1 + gemini-2.5-flash-image',
    defaultIntensity: 68,
    parameters: {
      grain: 18,
      halftone: 30,
      contrast: 110,
      saturation: 105,
      duotoneTint: '#109E6C',
      blendMode: 'screen',
    },
  },
];

export const CAROUSEL_ROLE_META: Record<
  CarouselPlateRole,
  { code: string; label: string; description: string }
> = {
  '01_threshold': {
    code: '01 / Threshold',
    label: 'Threshold',
    description: 'The opening visual and editorial thesis.',
  },
  '02_observation': {
    code: '02 / Observation',
    label: 'Observation',
    description: 'What the author notices in the object.',
  },
  '03_touchpoint': {
    code: '03 / Touchpoint',
    label: 'Touchpoint',
    description: 'References, sources, and cultural associations.',
  },
  '04_interpretation': {
    code: '04 / Interpretation',
    label: 'Interpretation',
    description: 'The argument, developed through visual evidence.',
  },
  '05_conclusion': {
    code: '05 / Conclusion',
    label: 'Conclusion',
    description: 'A recommendation, question, or closing position.',
  },
};

export const EDITORIAL_DEPTH_META: Record<
  EditorialDepth,
  { label: string; description: string; wordTarget: string }
> = {
  caption: {
    label: 'Caption',
    description: 'Concise, sharp observational notes anchored to each plate.',
    wordTarget: '40–70 words / plate',
  },
  commentary: {
    label: 'Commentary',
    description: 'Structured critical perspective connecting object, material, and context.',
    wordTarget: '90–140 words / plate',
  },
  essay: {
    label: 'Essay',
    description: 'Multi-paragraph cultural and material thesis with cited touchpoints.',
    wordTarget: '180–260 words / plate',
  },
  deep_think: {
    label: 'Deep Think',
    description: 'Expanded treatise synthesizing archival lineage, dialectics, and lived wear.',
    wordTarget: '300+ words / plate',
  },
};

export function createAccessionRecord(params: {
  order: number;
  title: string;
  subtitle?: string;
  sourceKind: AccessionSourceKind;
  role?: AccessionRole;
  mediaUrl?: string;
  mediaData?: string;
  mimeType?: string;
  mediaType?: 'image' | 'video' | 'audio';
  objectId?: string;
  starTag?: string;
  sourceUrl?: string;
  editorialId?: string;
  permissions?: Partial<Accession['permissions']>;
}): Accession {
  const num = String(params.order).padStart(3, '0');
  return {
    id: `acc_${Date.now()}_${params.order}_${Math.random().toString(36).slice(2, 6)}`,
    accessionCode: `ACC.${num}`,
    editorialId: params.editorialId || 'worktable_001',
    title: params.title,
    subtitle: params.subtitle || 'Object reference · Editorial source',
    sourceKind: params.sourceKind,
    objectId: params.objectId,
    starTag: params.starTag ? formatStarTag(params.starTag) : undefined,
    sourceUrl: params.sourceUrl,
    mediaUrl: params.mediaUrl,
    mediaData: params.mediaData,
    mimeType: params.mimeType || 'image/jpeg',
    mediaType: params.mediaType || 'image',
    role: params.role || 'evidence',
    commentaryIds: [],
    touchpointIds: [],
    permissions: {
      analyze: params.permissions?.analyze ?? true,
      publish: params.permissions?.publish ?? true,
      transform: params.permissions?.transform ?? false,
    },
    order: params.order,
    createdAt: new Date().toISOString(),
  };
}

export function buildDefaultAccessions(): Accession[] {
  return [
    {
      id: 'acc_seed_001',
      accessionCode: 'ACC.001',
      editorialId: 'worktable_001',
      title: 'Burgundy Leather Bag',
      subtitle: 'Object reference · Editorial source',
      sourceKind: 'upload',
      starTag: '*burgundy-leather-bag',
      mediaUrl:
        'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=800&q=80',
      mimeType: 'image/jpeg',
      mediaType: 'image',
      role: 'subject',
      commentaryIds: ['comm_seed_01'],
      touchpointIds: ['tp_seed_01'],
      permissions: {
        analyze: true,
        publish: true,
        transform: false,
      },
      order: 1,
      createdAt: '2026-03-20T10:00:00.000Z',
    },
    {
      id: 'acc_seed_002',
      accessionCode: 'ACC.002',
      editorialId: 'worktable_001',
      title: 'Boiled Wool Duster',
      subtitle: 'Wardrobe Specimen 001 · Atelier Scarpa',
      sourceKind: 'wardrobe',
      objectId: 'wardrobe_01',
      starTag: '*boiled-wool-duster',
      mediaUrl:
        'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=800&q=80',
      mimeType: 'image/jpeg',
      mediaType: 'image',
      role: 'evidence',
      commentaryIds: ['comm_seed_02'],
      touchpointIds: ['tp_seed_02'],
      permissions: {
        analyze: true,
        publish: true,
        transform: true,
      },
      order: 2,
      createdAt: '2026-03-20T10:05:00.000Z',
    },
    {
      id: 'acc_seed_003',
      accessionCode: 'ACC.003',
      editorialId: 'worktable_001',
      title: 'Honed Roman Travertine Plinth',
      subtitle: 'Cabinet Specimen · Architectural Reference',
      sourceKind: 'cabinet',
      starTag: '*honed-travertine',
      mediaUrl:
        'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=800&q=80',
      mimeType: 'image/jpeg',
      mediaType: 'image',
      role: 'inspiration',
      commentaryIds: [],
      touchpointIds: [],
      permissions: {
        analyze: true,
        publish: false, // Analytical evidence only by default to demonstrate independent permissions!
        transform: true,
      },
      order: 3,
      createdAt: '2026-03-20T10:10:00.000Z',
    },
  ];
}

export function buildDefaultSemioticTouchpoints(ownerId = 'subject_01'): SemioticTouchpoint[] {
  const tp1Tag = '*the-burgundy-bag';
  const tp2Tag = '*boiled-wool-duster';
  return [
    {
      id: 'tp_seed_01',
      ownerId,
      subjectObjectId: 'acc_seed_001',
      kind: 'product',
      categoryLabel: 'OBJECT / FASHION / ACCESSORY',
      label: 'The Burgundy Bag',
      subtitle:
        'An object whose significance comes from its material, styling, and cultural associations.',
      annotation:
        'Vegetable-tanned oxblood box calfskin with unbranded brass clasp; privileges architectural silhouette and patina over logo visibility.',
      pillarTags: ['Materiality', 'Desire', 'Reference'],
      assetIds: ['acc_seed_001'],
      assetUrl:
        'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=800&q=80',
      starTag: tp1Tag,
      ledger: computeCryptographicLedger({
        id: 'tp_seed_01',
        starTag: tp1Tag,
        title: 'The Burgundy Bag',
        category: 'product',
        description:
          'An object whose significance comes from its material, styling, and cultural associations.',
        timestampMs: 1742464800000,
      }),
      links: [
        {
          url: 'https://example.com/archive/burgundy-box-calf-bag',
          relation: 'source',
        },
      ],
      tags: ['oxblood', 'box-calf', 'unbranded-luxury', 'patina'],
      attribution: 'Personal archive photograph · Milan 2025',
      commercialRelationship: 'owned',
      commercialDisclosure: 'Owned personal piece. No commercial sponsorship or affiliate incentive.',
      confidence: 'verified',
      anchoredAccessionIds: ['acc_seed_001'],
      anchoredPlateNumbers: [1, 3],
      createdAt: '2026-03-20T10:12:00.000Z',
    },
    {
      id: 'tp_seed_02',
      ownerId,
      subjectObjectId: 'wardrobe_01',
      kind: 'material',
      categoryLabel: 'MATERIAL / TEXTILE / PROVENANCE',
      label: 'Raw Selvage Boiled Wool',
      subtitle: 'Dense unlined felted wool that holds an architectural column without lining.',
      annotation:
        '16 documented wears at $43/wear. Demonstrates how unhemmed selvage edges soften while maintaining structural shoulder tension.',
      pillarTags: ['Materiality', 'Reference'],
      assetIds: ['acc_seed_002'],
      assetUrl:
        'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=800&q=80',
      starTag: tp2Tag,
      ledger: computeCryptographicLedger({
        id: 'tp_seed_02',
        starTag: tp2Tag,
        title: 'Raw Selvage Boiled Wool',
        category: 'material',
        description: 'Dense unlined felted wool that holds an architectural column.',
        timestampMs: 1742465000000,
      }),
      links: [
        {
          url: 'https://example.com/scarpa-duster',
          relation: 'reference',
        },
      ],
      tags: ['boiled-wool', 'selvage', 'atelier-scarpa'],
      attribution: 'Wardrobe Specimen 001 · 16 logged wears',
      commercialRelationship: 'owned',
      commercialDisclosure: 'Documented Wardrobe piece (Owned · 16 wears).',
      confidence: 'verified',
      anchoredAccessionIds: ['acc_seed_002'],
      anchoredPlateNumbers: [2, 4],
      createdAt: '2026-03-20T10:15:00.000Z',
    },
  ];
}

export function buildDefaultCommentaryBlocks(editorialId = 'worktable_001'): CommentaryBlock[] {
  return [
    {
      id: 'comm_seed_01',
      editorialId,
      text: 'Excessive hardware and loud monograms flatten a look; when the clasp is quiet, your eye actually reads the grain of the oxblood leather and the drop of the wool shoulder.',
      origin: 'user',
      status: 'approved',
      sourceAccessionIds: ['acc_seed_001', 'acc_seed_002'],
      sourceTouchpointIds: ['tp_seed_01'],
      createdAt: '2026-03-20T10:18:00.000Z',
    },
    {
      id: 'comm_seed_02',
      editorialId,
      text: 'Paired with the Boiled Wool Duster (16 wears, $43/wear), the structured burgundy calfskin acts as a specular counterweight to matte felted wool.',
      origin: 'ai_assisted',
      status: 'approved',
      sourceAccessionIds: ['acc_seed_001', 'acc_seed_002'],
      sourceTouchpointIds: ['tp_seed_01', 'tp_seed_02'],
      createdAt: '2026-03-20T10:19:00.000Z',
    },
    {
      id: 'comm_seed_03',
      editorialId,
      text: 'Proposed Hypothesis: The dialogue between oxblood lacquer and porous Roman travertine echoes Carlo Scarpa’s Olivetti showroom—where precious surfaces are framed as structural joints rather than status trophies.',
      origin: 'ai_proposed',
      status: 'draft',
      sourceAccessionIds: ['acc_seed_001', 'acc_seed_003'],
      sourceTouchpointIds: ['tp_seed_01'],
      createdAt: '2026-03-20T10:20:00.000Z',
    },
  ];
}

/**
 * Resolves the preflight & postflight AccessionUsage ledger so every selected accession
 * has an accounted-for outcome (analyzed, placed in specific plates, transformed, or excluded).
 */
export function computeAccessionUsageLedger(params: {
  accessions: Accession[];
  plateCount: number;
  activeTreatmentId?: string | null;
  hasExplicitFacade?: boolean;
}): AccessionUsage[] {
  const { accessions, plateCount, activeTreatmentId } = params;
  const totalPlates = Math.max(plateCount, 1);
  let publishSlot = 0;

  return accessions.map((acc) => {
    const analyzed = Boolean(acc.permissions.analyze);
    const placedInPlateIds: string[] = [];
    const derivativeAssetIds: string[] = [];
    let exclusionReason: string | undefined;

    if (acc.role === 'cover_candidate' && acc.permissions.publish) {
      placedInPlateIds.push('COVER_FACADE');
    }

    if (acc.permissions.publish) {
      if (acc.targetSection === 'cover' || acc.role === 'cover_candidate') {
        if (!placedInPlateIds.includes('COVER_FACADE')) {
          placedInPlateIds.push('COVER_FACADE');
        }
      } else if (acc.targetSection === 'semiotic') {
        placedInPlateIds.push('SEMIOTIC_OBJECT');
      } else if (acc.targetSection === 'conclusion') {
        placedInPlateIds.push('CONCLUSION_PLATE');
      } else if (
        typeof acc.targetPlateNumber === 'number' &&
        acc.targetPlateNumber >= 1 &&
        acc.targetPlateNumber <= totalPlates
      ) {
        placedInPlateIds.push(`PLATE_0${acc.targetPlateNumber}`);
      } else {
        const assignedPlateIndex = (publishSlot % totalPlates) + 1;
        placedInPlateIds.push(`PLATE_0${assignedPlateIndex}`);
        publishSlot += 1;
      }
    } else {
      exclusionReason = analyzed
        ? 'Used strictly as analytical evidence (Publish permission disabled by author).'
        : 'Excluded from both analysis and publication by author permission settings.';
    }

    if (acc.permissions.transform && activeTreatmentId) {
      derivativeAssetIds.push(`deriv_${acc.accessionCode.toLowerCase().replace('.', '_')}_${activeTreatmentId}`);
    }

    return {
      accessionId: acc.id,
      accessionCode: acc.accessionCode,
      title: acc.title,
      role: acc.role,
      analyzed,
      placedInPlateIds,
      derivativeAssetIds,
      exclusionReason,
    };
  });
}

/**
 * Synthesizes an independent 5-Plate Editorial Carousel (01_threshold .. 05_conclusion)
 * from an issue without mutating or padding the issue's editorial Acts array.
 */
export function buildFivePlateCarousel(
  zine: Pick<
    ZineContent,
    | 'title'
    | 'oracular_mirror'
    | 'expanded_reflection'
    | 'structuralConclusion'
    | 'coverMediaUrl'
    | 'pages'
    | 'semioticTouchpoints'
    | 'conclusionPlate'
    | 'analysis'
  >,
  fallbackThesis: string = 'A study in material, desire, and the things we choose to keep.'
): EditorialPlate[] {
  const pages = Array.isArray(zine.pages) ? zine.pages : [];
  const roles: CarouselPlateRole[] = [
    '01_threshold',
    '02_observation',
    '03_touchpoint',
    '04_interpretation',
    '05_conclusion',
  ];

  return roles.map((roleKey, idx) => {
    const roleMeta = CAROUSEL_ROLE_META[roleKey];
    const sourcePage = pages[idx];

    if (sourcePage) {
      return {
        id: `ed_plate_${idx + 1}`,
        sequenceNumber: idx + 1,
        carouselRole: roleKey,
        roleTitle: roleMeta.code,
        headline: sourcePage.headline || roleMeta.label,
        bodyCopy: sourcePage.bodyCopy || fallbackThesis,
        authorshipOrigin: sourcePage.authorshipOrigin || 'user',
        accessionId: sourcePage.sourceAccessionId,
        touchpointIds: sourcePage.touchpointIds || [],
        imageUrl: sourcePage.originalMediaUrl || zine.coverMediaUrl,
      };
    }

    if (roleKey === '03_touchpoint' && zine.semioticTouchpoints) {
      const tp = zine.semioticTouchpoints;
      return {
        id: `ed_plate_3`,
        sequenceNumber: 3,
        carouselRole: roleKey,
        roleTitle: roleMeta.code,
        headline: tp.object?.title || roleMeta.label,
        bodyCopy:
          tp.object?.description ||
          tp.inquiry?.guidingQuestion ||
          tp.lexicon?.definition ||
          fallbackThesis,
        authorshipOrigin: 'ai_assisted',
        touchpointIds: [],
        imageUrl: tp.object?.imageUrl || pages[pages.length - 1]?.originalMediaUrl || zine.coverMediaUrl,
      };
    }

    if (roleKey === '05_conclusion') {
      return {
        id: `ed_plate_5`,
        sequenceNumber: 5,
        carouselRole: roleKey,
        roleTitle: roleMeta.code,
        headline: zine.conclusionPlate?.title || roleMeta.label,
        bodyCopy:
          zine.conclusionPlate?.finalEditorialObservation ||
          zine.structuralConclusion ||
          zine.oracular_mirror ||
          fallbackThesis,
        authorshipOrigin: 'ai_assisted',
        touchpointIds: [],
        imageUrl:
          zine.conclusionPlate?.imageUrl ||
          zine.coverMediaUrl ||
          pages[pages.length - 1]?.originalMediaUrl,
      };
    }

    const fallbackAct = pages[pages.length - 1];
    return {
      id: `ed_plate_${idx + 1}`,
      sequenceNumber: idx + 1,
      carouselRole: roleKey,
      roleTitle: roleMeta.code,
      headline:
        roleKey === '04_interpretation'
          ? zine.analysis?.centralMetaphor || roleMeta.label
          : zine.title || roleMeta.label,
      bodyCopy:
        roleKey === '04_interpretation'
          ? zine.expanded_reflection || fallbackAct?.bodyCopy || fallbackThesis
          : zine.oracular_mirror || fallbackAct?.bodyCopy || fallbackThesis,
      authorshipOrigin: 'ai_assisted',
      touchpointIds: fallbackAct?.touchpointIds || [],
      imageUrl: fallbackAct?.originalMediaUrl || zine.coverMediaUrl,
    };
  });
}

/**
 * Enforces the Façade Invariant and Accession-to-Zine Integrity on a generated or fallback ZineContent.
 * - A user-selected cover (facadeUrl or cover_candidate accession) is NEVER silently replaced.
 * - Accessions with `permissions.publish === true` are deterministically placed into plates and never shifted by the Façade.
 */
export function enforceAccessionAndFacadeIntegrity(params: {
  zine: ZineContent;
  facadeUrl?: string | null;
  accessions: Accession[];
  touchpoints: SemioticTouchpoint[];
  commentary: CommentaryBlock[];
  position: EditorialPosition;
  activeTreatmentId?: string | null;
  treatmentIntensity?: number;
  worktableTitle?: string;
  worktableSubtitle?: string;
  authorId?: string;
}): ZineContent {
  const {
    zine,
    facadeUrl,
    accessions,
    touchpoints,
    commentary,
    position,
    activeTreatmentId,
    treatmentIntensity = 75,
    worktableTitle,
    worktableSubtitle,
    authorId = 'subject_01',
  } = params;

  const cleanThesis =
    normalizeEditorialSentenceCase(position.thesis) ||
    'A study in material, desire, and the things we choose to keep.';

  const updated: ZineContent = {
    ...zine,
    title: toEditorialTitleCase(zine.title),
    seedPrompt: stripEditorialContextBundle(zine.seedPrompt || ''),
    structuralConclusion: zine.structuralConclusion
      ? normalizeEditorialSentenceCase(zine.structuralConclusion)
      : zine.structuralConclusion,
    oracular_mirror: zine.oracular_mirror
      ? normalizeEditorialSentenceCase(zine.oracular_mirror)
      : zine.oracular_mirror,
    pages: Array.isArray(zine.pages)
      ? zine.pages.map((p) => ({
          ...p,
          headline: toEditorialTitleCase(p.headline),
          bodyCopy: normalizeEditorialSentenceCase(p.bodyCopy),
        }))
      : [],
  };

  // 1. Enforce Façade Invariant
  const coverCandidateAcc = accessions.find(
    (a) => a.role === 'cover_candidate' && a.permissions.publish && a.mediaUrl
  );
  const resolvedCoverUrl = facadeUrl || coverCandidateAcc?.mediaUrl || updated.coverMediaUrl;
  if (resolvedCoverUrl) {
    updated.coverMediaUrl = resolvedCoverUrl;
  }

  // 2. Filter publishable accessions for Acts, excluding cover candidates & explicitly section-bound assets
  const publishablePlateAccessions = accessions.filter(
    (a) =>
      a.permissions.publish &&
      Boolean(a.mediaUrl) &&
      a.role !== 'cover_candidate' &&
      a.targetSection !== 'cover' &&
      (!resolvedCoverUrl || a.mediaUrl !== resolvedCoverUrl || a.targetSection === 'act' || typeof a.targetPlateNumber === 'number')
  );

  // Honor section-targeted accessions (semiotic / conclusion)
  const semioticTargetAcc = publishablePlateAccessions.find((a) => a.targetSection === 'semiotic');
  if (semioticTargetAcc?.mediaUrl && updated.semioticTouchpoints?.object) {
    updated.semioticTouchpoints = {
      ...updated.semioticTouchpoints,
      object: {
        ...updated.semioticTouchpoints.object,
        imageUrl: semioticTargetAcc.mediaUrl,
      },
    };
  }
  const conclusionTargetAcc = publishablePlateAccessions.find((a) => a.targetSection === 'conclusion');
  if (conclusionTargetAcc?.mediaUrl && updated.conclusionPlate) {
    updated.conclusionPlate = {
      ...updated.conclusionPlate,
      imageUrl: conclusionTargetAcc.mediaUrl,
    };
  }

  // Approved commentary blocks (never silently promote unapproved ai_proposed blocks!)
  const approvedCommentary = commentary.filter((c) => c.status === 'approved');

  // Preserve authentic Act count (3-Act, 4-Act, 5-Act); only seed 1 Act if an issue has 0 pages.
  if (updated.pages.length === 0) {
    updated.pages.push({
      pageNumber: 1,
      layoutType: 'editorial-spread',
      headline: toEditorialTitleCase(updated.title || 'Act I'),
      subhead: 'Opening Threshold',
      bodyCopy: cleanThesis,
      imagePrompt: `${position.subject} — Opening Threshold`,
    });
  }

  // Explicit Act placement first, then deterministic fallback for remaining Act-eligible accessions
  const actEligibleAccessions = publishablePlateAccessions.filter(
    (a) => a.targetSection !== 'semiotic' && a.targetSection !== 'conclusion' && a.targetSection !== 'carousel'
  );
  const actAccessionByIdx = new Map<number, Accession>();
  const usedAccIds = new Set<string>();
  updated.pages.forEach((_, idx) => {
    const explicit = actEligibleAccessions.find(
      (a) => !usedAccIds.has(a.id) && a.targetPlateNumber === idx + 1
    );
    if (explicit) {
      actAccessionByIdx.set(idx, explicit);
      usedAccIds.add(explicit.id);
    }
  });
  const unassignedActAccessions = actEligibleAccessions.filter(
    (a) => !usedAccIds.has(a.id) && typeof a.targetPlateNumber !== 'number'
  );
  let unassignedCursor = 0;
  updated.pages.forEach((_, idx) => {
    if (!actAccessionByIdx.has(idx) && unassignedCursor < unassignedActAccessions.length) {
      actAccessionByIdx.set(idx, unassignedActAccessions[unassignedCursor]);
      unassignedCursor += 1;
    }
  });

  // 3. Bind accessions, touchpoints, and authorship metadata to existing Act spreads without inventing fake Acts
  updated.pages = updated.pages.map((page, idx) => {
    const matchedAcc = actAccessionByIdx.get(idx);
    const matchedComm =
      approvedCommentary.length > idx
        ? approvedCommentary[idx]
        : approvedCommentary[0];
    const plateTouchpoints = touchpoints.filter(
      (tp) =>
        (tp.anchoredPlateNumbers && tp.anchoredPlateNumbers.includes(idx + 1)) ||
        (matchedAcc && tp.anchoredAccessionIds?.includes(matchedAcc.id))
    );

    return {
      ...page,
      pageNumber: idx + 1,
      headline: toEditorialTitleCase(page.headline),
      bodyCopy: normalizeEditorialSentenceCase(page.bodyCopy),
      authorshipOrigin: matchedComm?.origin || page.authorshipOrigin || 'user',
      sourceAccessionId: matchedAcc?.id || page.sourceAccessionId,
      touchpointIds:
        plateTouchpoints.length > 0
          ? plateTouchpoints.map((tp) => tp.id)
          : touchpoints.slice(0, 1).map((tp) => tp.id),
      originalMediaUrl: matchedAcc?.mediaUrl || page.originalMediaUrl,
      mediaType: (matchedAcc?.mediaType === 'audio' || matchedAcc?.mediaType === 'video' || matchedAcc?.mediaType === 'image')
        ? matchedAcc.mediaType
        : (page.mediaType || 'image'),
    };
  });

  // 4. Compute AccessionUsage ledger against real Act count
  const accessionUsage = computeAccessionUsageLedger({
    accessions,
    plateCount: updated.pages.length,
    activeTreatmentId,
    hasExplicitFacade: Boolean(facadeUrl || coverCandidateAcc),
  });
  updated.accessionUsage = accessionUsage;

  // 4b. Compute The Cover Covenant Receipt & Pre-Render Composition Map
  const facadeId = coverCandidateAcc?.accessionCode || coverCandidateAcc?.id || 'ACC.001';
  const facadeTitle =
    coverCandidateAcc?.title || updated.title || worktableTitle || 'Façade Cover Study';
  const coverCovenantReceipt = compileCoverCovenantCompositionMap({
    config: {
      mode: Boolean(facadeUrl || coverCandidateAcc) ? 'visual_anchor' : 'presentation_only',
      facadeAssetId: facadeId,
      facadeTitle,
      facadeImageUrl: resolvedCoverUrl,
      targetPlateIndices: [0, 2],
      allowDarkroomTransform: Boolean(activeTreatmentId),
      darkroomTreatmentId: activeTreatmentId || undefined,
      authorDirective: position.thesis,
    },
    totalPlates: updated.pages.length,
  });
  updated.coverCovenantReceipt = coverCovenantReceipt;
  updated.pages = updated.pages.map((p, idx) => {
    const alloc = coverCovenantReceipt.plateAllocations[idx];
    if (alloc?.inheritsCoverDirection && alloc.authorizedReferenceDirective) {
      return {
        ...p,
        imagePrompt: `${p.imagePrompt} ${alloc.authorizedReferenceDirective}`,
      };
    }
    return p;
  });

  // 5. Build independent 5-Plate Carousel (01_threshold .. 05_conclusion) without padding Acts
  const editorialPlates = buildFivePlateCarousel(updated, cleanThesis);
  // Apply any carousel-targeted accessions explicitly
  publishablePlateAccessions
    .filter((a) => a.targetSection === 'carousel' && typeof a.targetPlateNumber === 'number')
    .forEach((acc) => {
      const slot = editorialPlates[acc.targetPlateNumber! - 1];
      if (slot && acc.mediaUrl) {
        slot.imageUrl = acc.mediaUrl;
        slot.accessionId = acc.id;
      }
    });

  // 6. Synthesize Commercial Disclosure metadata from touchpoints
  const hasSponsored = touchpoints.some((tp) => tp.commercialRelationship === 'sponsored');
  const hasAffiliate = touchpoints.some((tp) => tp.commercialRelationship === 'affiliate');
  const hasGifted = touchpoints.some((tp) => tp.commercialRelationship === 'gifted');
  const hasBorrowed = touchpoints.some((tp) => tp.commercialRelationship === 'borrowed');

  const disclosure: DisclosureMetadata = hasSponsored
    ? {
        relationshipType: 'sponsored',
        disclosureStatement:
          'Sponsored Editorial Collaboration · Referenced objects include commissioned placement.',
        requiresVisibleBanner: true,
      }
    : hasAffiliate
    ? {
        relationshipType: 'affiliate',
        disclosureStatement:
          'Editorial Commentary with Qualified Affiliate Links · Authored perspective remains independent.',
        requiresVisibleBanner: true,
      }
    : hasGifted
    ? {
        relationshipType: 'gifted',
        disclosureStatement:
          'Gifted Press / Archive Sample · Disclosed in accordance with Mimi Editorial Integrity.',
        requiresVisibleBanner: true,
      }
    : hasBorrowed
    ? {
        relationshipType: 'borrowed',
        disclosureStatement: 'Stylist Pull / Archive Loan · Returned after editorial study.',
        requiresVisibleBanner: true,
      }
    : {
        relationshipType: 'independent',
        disclosureStatement:
          'Independent Editorial Critique · Personally owned or archival reference material. No commercial incentive.',
        requiresVisibleBanner: false,
      };

  updated.editorialDocument = {
    id: `ed_doc_${Date.now()}`,
    worktableCode: 'WORKTABLE / 001',
    authorId,
    title: updated.title || worktableTitle || 'Editorial Study',
    subtitle:
      updated.oracular_mirror ||
      worktableSubtitle ||
      'A study in material, desire, and the things we choose to keep.',
    thesis: position.thesis,
    intent:
      position.perspective === 'promotional'
        ? 'commercial'
        : position.perspective === 'educational'
        ? 'educational'
        : position.perspective === 'critical'
        ? 'critical'
        : 'personal',
    position,
    cover: {
      sourceAccessionId: coverCandidateAcc?.id,
      sourceAssetUrl: resolvedCoverUrl,
      isUserSelectedFacade: Boolean(facadeUrl || coverCandidateAcc),
    },
    accessions,
    touchpoints,
    commentary,
    plates: editorialPlates,
    accessionUsage,
    treatmentSetId: activeTreatmentId || undefined,
    treatmentIntensity,
    disclosure,
    visibility: 'private',
    status: 'draft',
    updatedAt: new Date().toISOString(),
  };

  return updated;
}

/**
 * Compiles the explicit, bounded context bundle sent to Mimi's LLM so that:
 * - Only accessions with `permissions.analyze === true` are analyzed
 * - User-authored vs AI-assisted vs AI-proposed boundaries are preserved
 * - Requested Editorial Depth (`caption | commentary | essay | deep_think`) governs text length
 */
export function compileEditorialContextBundle(params: {
  rawPrompt: string;
  worktableTitle: string;
  worktableSubtitle: string;
  position: EditorialPosition;
  accessions: Accession[];
  touchpoints: SemioticTouchpoint[];
  commentary: CommentaryBlock[];
  activeTreatment?: TreatmentSetManifest | TreatmentRecipe | null;
  treatmentIntensity?: number;
}): string {
  const {
    rawPrompt,
    worktableTitle,
    worktableSubtitle,
    position,
    accessions,
    touchpoints,
    commentary,
    activeTreatment,
    treatmentIntensity = 75,
  } = params;

  const analyzableAccessions = accessions.filter((a) => a.permissions.analyze);
  const publishableAccessions = accessions.filter((a) => a.permissions.publish);
  const approvedCommentary = commentary.filter((c) => c.status === 'approved');
  const depthMeta = EDITORIAL_DEPTH_META[position.editorialDepth];

  const lines: string[] = [
    rawPrompt.trim(),
    '',
    '--- [MIMI EDITORIAL INTELLIGENCE // BOUNDED CONTEXT BUNDLE] ---',
    `WORKTABLE DRAFT: "${worktableTitle}" — ${worktableSubtitle}`,
    `EDITORIAL POSITION:`,
    `  · Subject: ${position.subject}`,
    `  · Central Thesis: ${position.thesis}`,
    `  · Perspective: ${position.perspective.toUpperCase()} | Intent: ${position.intent.toUpperCase()}`,
    `  · Requested Editorial Depth: ${depthMeta.label.toUpperCase()} (${depthMeta.wordTarget}) — ${depthMeta.description}`,
  ];

  if (analyzableAccessions.length > 0) {
    lines.push(
      `ANALYZABLE ACCESSIONS (${analyzableAccessions.length} of ${accessions.length} permitted for analysis; ${publishableAccessions.length} permitted for zine publication):`
    );
    analyzableAccessions.forEach((acc) => {
      lines.push(
        `  · [${acc.accessionCode}] "${acc.title}" (${acc.sourceKind.toUpperCase()}, role: ${acc.role}, publish: ${acc.permissions.publish ? 'YES' : 'NO'}, transform: ${acc.permissions.transform ? 'YES' : 'NO'})${acc.starTag ? ` ${acc.starTag}` : ''}`
      );
    });
  }

  if (touchpoints.length > 0) {
    lines.push(`SEMIOTIC TOUCHPOINTS (${touchpoints.length} bound):`);
    touchpoints.forEach((tp) => {
      lines.push(
        `  · [${tp.categoryLabel || tp.kind.toUpperCase()}] "${tp.label}" (${tp.pillarTags.join(' · ')}): ${tp.annotation || tp.subtitle || ''} [Disclosure: ${tp.commercialDisclosure || tp.commercialRelationship || 'independent'}]`
      );
    });
  }

  if (approvedCommentary.length > 0) {
    lines.push(
      `APPROVED COMMENTARY BLOCKS (Preserve user authorship; never attribute AI-proposed claims as user belief without approval):`
    );
    approvedCommentary.forEach((c) => {
      lines.push(`  · [${c.origin.toUpperCase()}]: "${c.text}"`);
    });
  }

  if (activeTreatment) {
    lines.push(
      `VISUAL TREATMENT SET: ${activeTreatment.name} (Intensity: ${treatmentIntensity}%) — ${activeTreatment.description}`
    );
  }

  lines.push(
    'EDITORIAL ACTS & INDEPENDENT CAROUSEL: Develop the Editorial Acts in 3 to 4 substantive, non-padded movements grounded in shared research stacks; the portable 5-Plate Carousel (01_threshold..05_conclusion) is distilled independently.',
    '--- [END EDITORIAL CONTEXT BUNDLE] ---'
  );

  return lines.join('\n');
}

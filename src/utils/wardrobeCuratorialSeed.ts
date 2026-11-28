import {
  GarmentImageDossierItem,
  WardrobeCategory,
  WardrobeItem,
  WardrobeOwnershipStatus,
} from '../types';
import { formatStarTag } from './starTagLedger';
import { isWardrobeDefaultUrl } from './wardrobeDefaults';
import { workspaceRecords } from '../services/workspaceRecords';
import { saveCollectionChanges } from '../services/collectionPersistence';
import { safeStorageSet } from '../services/localArchive';

export const WARDROBE_SEED_MIGRATION_VERSION = 'wardrobe_curatorial_seed_v1' as const;
export const WARDROBE_SEED_MIGRATION_RECORD_ID = 'mimi_migration_wardrobe_curatorial_seed_v1' as const;

export const MIMI_CURATORIAL_SEED_IDS = [
  'mimi_seed_rohe',
  'mimi_seed_julia',
  'mimi_seed_maxmara',
  'mimi_seed_stagni',
  'mimi_seed_ichi',
] as const;

export type MimiCuratorialSeedId = (typeof MIMI_CURATORIAL_SEED_IDS)[number];

export const LEGACY_WARDROBE_DEFAULT_IDS = [
  'wardrobe_01',
  'wardrobe_02',
  'wardrobe_03',
  'wardrobe_04',
  'wardrobe_05',
  'wardrobe_06',
] as const;

interface LegacyDefaultFingerprint {
  id: string;
  titles: string[];
  brandOrMaker: string;
  status: WardrobeOwnershipStatus;
  wearCount: number;
  purchasePrice?: number;
  materials: string;
  silhouette: string;
  color: string;
  observationCount: number;
  wearEventCount: number;
}

/**
 * Exact fingerprints of the six retired placeholder demo records previously generated
 * by buildDefaultWardrobeItems() and DEFAULT_WARDROBE_FOR_INDEX.
 * Only records that still match these untouched demo signatures are eligible for
 * automatic replacement during `wardrobe_curatorial_seed_v1`.
 */
const LEGACY_DEFAULT_FINGERPRINTS: Record<string, LegacyDefaultFingerprint> = {
  wardrobe_01: {
    id: 'wardrobe_01',
    titles: ['Boiled Wool Duster', 'Raw Edge Boiled Wool Duster'],
    brandOrMaker: 'Atelier Scarpa',
    status: 'owned',
    wearCount: 16,
    purchasePrice: 688,
    materials: '100% boiled Italian virgin wool',
    silhouette: 'Oversized, columnar, unpadded shoulder, raw selvage hem',
    color: 'Charcoal Basalt',
    observationCount: 3,
    wearEventCount: 2,
  },
  wardrobe_02: {
    id: 'wardrobe_02',
    titles: ['Square-Toe Glove Mule'],
    brandOrMaker: 'The Row Archive',
    status: 'owned',
    wearCount: 24,
    purchasePrice: 790,
    materials: 'Unlined buttery calfskin leather, 15mm stacked wood heel',
    silhouette: 'Minimalist glove fit, architectural square toe box',
    color: 'Chalk Alabaster',
    observationCount: 1,
    wearEventCount: 0,
  },
  wardrobe_03: {
    id: 'wardrobe_03',
    titles: ['Shuttle Loom 14oz Denim Kimono Jacket'],
    brandOrMaker: 'Kapital Archive',
    status: 'owned',
    wearCount: 19,
    purchasePrice: 460,
    materials: '14oz natural indigo plant-vat selvage denim',
    silhouette: 'Drop-shoulder wrap closure, sashiko hand stitch reinforcement',
    color: 'Prussian Indigo',
    observationCount: 1,
    wearEventCount: 0,
  },
  wardrobe_04: {
    id: 'wardrobe_04',
    titles: ['Travertine & Oxidized Brass Signet'],
    brandOrMaker: 'Sophie Buhai Specimen',
    status: 'gifted',
    wearCount: 52,
    purchasePrice: 220,
    materials: 'Raw porous Roman travertine stone, brushed brass shank',
    silhouette: 'Monolithic rectangular seal',
    color: 'Warm Ivory / Antique Brass',
    observationCount: 1,
    wearEventCount: 0,
  },
  wardrobe_05: {
    id: 'wardrobe_05',
    titles: ['Fluid Washed Silk Epistolary Blouse'],
    brandOrMaker: 'Lemaire Studio',
    status: 'considering',
    wearCount: 0,
    purchasePrice: 380,
    materials: '100% sand-washed mulberry silk habotai',
    silhouette: 'Generous collar drape, mother-of-pearl buttons',
    color: 'Raw Parchment',
    observationCount: 1,
    wearEventCount: 0,
  },
  wardrobe_06: {
    id: 'wardrobe_06',
    titles: ['Deep Pleat Wide-Leg Raw Trouser'],
    brandOrMaker: 'Studio Nicholson',
    status: 'borrowed',
    wearCount: 6,
    purchasePrice: 320,
    materials: 'Heavy Japanese compact cotton twill',
    silhouette: 'Curved balloon leg with deep double forward pleats',
    color: 'Dark Navy',
    observationCount: 1,
    wearEventCount: 0,
  },
};

const SEED_TIMESTAMP_ISO = '2026-11-28T00:00:00.000Z';

/**
 * Curated local image assets provided by the user for the five-piece Mimi Wardrobe seed collection.
 * RÓHE intentionally has no uploaded product photo yet and remains pending_photo (never fabricated).
 */
export const CURATORIAL_SEED_IMAGE_MAP: Record<MimiCuratorialSeedId, GarmentImageDossierItem[]> = {
  mimi_seed_rohe: [],
  mimi_seed_julia: [
    {
      id: 'img_seed_julia_front',
      role: 'front',
      url: '/assets/aistudio/Limited_Edition_Virgin_Wool_Sculptural_Knit_Sweater___Ivory_2_ce981b66.jpeg',
      label: 'Front — Flat Garment Study',
      caption: 'JULIA ALLERT Balloon-Sleeve Wool Knit in Ivory (front studio flat view)',
      isPrimary: true,
      isFactualSource: true,
      fallbackSource: 'custom',
      credit: 'JULIA ALLERT retail listing reference',
      rightsStatus: 'curatorial_reference_unverified',
      assetRef: 'Limited Edition Virgin Wool Sculptural Knit Sweater – Ivory 2.jpeg',
    },
    {
      id: 'img_seed_julia_on_body',
      role: 'on_body',
      url: '/assets/aistudio/Limited_Edition_Virgin_Wool_Sculptural_Knit_Sweater___Ivory_d60c800f.jpeg',
      label: 'On-Body — Sculptural Sleeve Proportion',
      caption: 'JULIA ALLERT Balloon-Sleeve Wool Knit styled on body showing balloon sleeve volume',
      isPrimary: false,
      isFactualSource: true,
      fallbackSource: 'custom',
      credit: 'JULIA ALLERT retail listing reference',
      rightsStatus: 'curatorial_reference_unverified',
      assetRef: 'Limited Edition Virgin Wool Sculptural Knit Sweater – Ivory.jpeg',
    },
  ],
  mimi_seed_maxmara: [
    {
      id: 'img_seed_maxmara_front',
      role: 'front',
      url: '/assets/aistudio/Max_Mara_Draped-neck_Silk_Shirt_-_White_593673ea.jpeg',
      label: 'Front — Draped Neckline',
      caption: 'Max Mara Draped-Neckline Silk Satin Blouse in White (front view)',
      isPrimary: true,
      isFactualSource: true,
      fallbackSource: 'custom',
      credit: 'Max Mara retail listing reference',
      rightsStatus: 'curatorial_reference_unverified',
      assetRef: 'Max Mara Draped-neck Silk Shirt - White.jpeg',
    },
    {
      id: 'img_seed_maxmara_back',
      role: 'back',
      url: '/assets/aistudio/Max_Mara_Draped-neck_Silk_Shirt_-_White__back__086d2170.jpeg',
      label: 'Back — Shoulder & Hem Drape',
      caption: 'Max Mara Draped-Neckline Silk Satin Blouse in White (back view)',
      isPrimary: false,
      isFactualSource: true,
      fallbackSource: 'custom',
      credit: 'Max Mara retail listing reference',
      rightsStatus: 'curatorial_reference_unverified',
      assetRef: 'Max Mara Draped-neck Silk Shirt - White (back).jpeg',
    },
  ],
  mimi_seed_stagni: [
    {
      id: 'img_seed_stagni_front',
      role: 'front',
      url: '/assets/aistudio/PRE-ORDER_Raw_Silk_Draped_Bodice_-_Cloud_Cream__front__c4367349.jpeg',
      label: 'Front — Corsetry-Inspired Bodice',
      caption: 'ST. AGNI Corsetry-Inspired Silk-Blend Top in Cloud Cream (front view)',
      isPrimary: true,
      isFactualSource: true,
      fallbackSource: 'custom',
      credit: 'ST. AGNI retail listing reference',
      rightsStatus: 'curatorial_reference_unverified',
      assetRef: 'PRE-ORDER Raw Silk Draped Bodice - Cloud Cream (front).jpeg',
    },
    {
      id: 'img_seed_stagni_detail',
      role: 'detail',
      url: '/assets/aistudio/PRE-ORDER_Raw_Silk_Draped_Bodice_-_Cloud_Cream__detail__dcbbf758.jpeg',
      label: 'Detail — Draped Silk Construction',
      caption: 'ST. AGNI Corsetry-Inspired Silk-Blend Top in Cloud Cream (construction & fabric grain detail)',
      isPrimary: false,
      isFactualSource: true,
      fallbackSource: 'custom',
      credit: 'ST. AGNI retail listing reference',
      rightsStatus: 'curatorial_reference_unverified',
      assetRef: 'PRE-ORDER Raw Silk Draped Bodice - Cloud Cream (detail).jpeg',
    },
  ],
  mimi_seed_ichi: [
    {
      id: 'img_seed_ichi_front',
      role: 'front',
      url: '/assets/aistudio/ICHI_Asymmetrical_Blazer_in_Black_at_Nordstrom__Size_36_8f7f770e.jpeg',
      label: 'Front — Asymmetric Stand Collar',
      caption: 'ICHI Asymmetric-Closure Stand-Collar Jacket in Black (front view)',
      isPrimary: true,
      isFactualSource: true,
      fallbackSource: 'custom',
      credit: 'ICHI / Nordstrom retail listing reference',
      rightsStatus: 'curatorial_reference_unverified',
      assetRef: 'ICHI Asymmetrical Blazer in Black at Nordstrom, Size 36.jpeg',
    },
    {
      id: 'img_seed_ichi_back',
      role: 'back',
      url: '/assets/aistudio/ICHI_Asymmetrical_Blazer_in_Black_at_Nordstrom__Size_36__back__f7aa9d92.jpeg',
      label: 'Back — Structured Tailored Line',
      caption: 'ICHI Asymmetric-Closure Stand-Collar Jacket in Black (back view)',
      isPrimary: false,
      isFactualSource: true,
      fallbackSource: 'custom',
      credit: 'ICHI / Nordstrom retail listing reference',
      rightsStatus: 'curatorial_reference_unverified',
      assetRef: 'ICHI Asymmetrical Blazer in Black at Nordstrom, Size 36 (back).jpeg',
    },
  ],
};

/**
 * Returns the canonical five-piece Mimi Wardrobe curatorial collection (unhydrated base records).
 * All five begin in Thimble (`considering`), with zero wears, no invented pricing, no verified
 * receipts, and honest unverified retail-reference provenance.
 */
export function buildCanonicalCuratorialWardrobeBaseItems(): WardrobeItem[] {
  const juliaImages = CURATORIAL_SEED_IMAGE_MAP.mimi_seed_julia;
  const maxMaraImages = CURATORIAL_SEED_IMAGE_MAP.mimi_seed_maxmara;
  const stAgniImages = CURATORIAL_SEED_IMAGE_MAP.mimi_seed_stagni;
  const ichiImages = CURATORIAL_SEED_IMAGE_MAP.mimi_seed_ichi;

  return [
    {
      id: 'mimi_seed_rohe',
      specimenCode: 'WARDROBE / SPECIMEN 001',
      starTag: '*outerwear',
      aliases: ['@RoheDoubleFacedJacket'],
      title: 'Double-Faced Wool Jacket',
      category: 'Outerwear',
      brandOrMaker: 'RÓHE',
      status: 'considering',
      condition: 'Pristine',
      isDemoRecord: true,
      placeholderStatus: 'pending_photo',
      imageUrl: '',
      images: [],
      materials: 'Wool / cashmere (composition unverified)',
      fiber: 'Wool / cashmere (composition unverified)',
      weight: 'Midweight (unverified)',
      silhouette: 'Cinched waist, oversized sleeves, sculptural tailoring',
      color: 'Black',
      care: 'Professional dry clean (verify label)',
      season: 'FW',
      purchasePrice: undefined,
      wearCount: 0,
      stylingNotes: 'Architectural outerwear reference in Thimble; upload front garment photograph when verified.',
      provenance: 'Sourced retail reference awaiting verification (no receipt or acquisition recorded)',
      makerProvenanceNotes:
        'Curatorial retail-listing reference from the Mimi five-piece seed collection; exact product listing, composition, and weight require label verification before publication.',
      aestheticTags: ['*outerwear', 'sculptural-tailoring', 'black'],
      scope: 'personal',
      visibility: 'private',
      generationAuthorized: true,
      publicationAuthorized: false,
      version: 1,
      sourcingHistory: {
        consideredAt: SEED_TIMESTAMP_ISO,
        sourceChannel: 'Curatorial retail reference (unverified)',
        receiptVerified: false,
      },
      observations: [],
      wearEvents: [],
      createdAt: SEED_TIMESTAMP_ISO,
      updatedAt: SEED_TIMESTAMP_ISO,
    },
    {
      id: 'mimi_seed_julia',
      specimenCode: 'WARDROBE / SPECIMEN 002',
      starTag: '*knitwear',
      aliases: ['@JuliaAllertKnit'],
      title: 'Balloon-Sleeve Wool Knit',
      category: 'Tops',
      brandOrMaker: 'JULIA ALLERT',
      status: 'considering',
      condition: 'Pristine',
      isDemoRecord: true,
      placeholderStatus: 'custom',
      imageUrl: juliaImages[0].url,
      images: juliaImages.map((img) => ({ ...img })),
      materials: '100% virgin wool (manufacturer/listing claim; verify)',
      fiber: '100% virgin wool (manufacturer/listing claim; verify)',
      weight: undefined,
      silhouette: 'Voluminous balloon sleeves',
      color: 'Ivory',
      care: 'Verify care label',
      season: 'FW',
      purchasePrice: undefined,
      wearCount: 0,
      stylingNotes: 'Sculptural knitwear reference mapped to Tops with semantic tag *knitwear.',
      provenance: 'Sourced retail reference awaiting verification (no receipt or acquisition recorded)',
      makerProvenanceNotes:
        'Limited-edition knitwear retail reference from the Mimi five-piece seed collection; listing details, fiber claim, and availability require verification.',
      aestheticTags: ['*knitwear', 'voluminous-sleeves', 'ivory'],
      scope: 'personal',
      visibility: 'private',
      generationAuthorized: true,
      publicationAuthorized: false,
      version: 1,
      sourcingHistory: {
        consideredAt: SEED_TIMESTAMP_ISO,
        sourceChannel: 'Curatorial retail reference (unverified)',
        receiptVerified: false,
      },
      observations: [],
      wearEvents: [],
      createdAt: SEED_TIMESTAMP_ISO,
      updatedAt: SEED_TIMESTAMP_ISO,
    },
    {
      id: 'mimi_seed_maxmara',
      specimenCode: 'WARDROBE / SPECIMEN 003',
      starTag: '*blouse',
      aliases: ['@MaxMaraSilkBlouse'],
      title: 'Draped-Neckline Silk Satin Blouse',
      category: 'Tops',
      brandOrMaker: 'Max Mara',
      status: 'considering',
      condition: 'Pristine',
      isDemoRecord: true,
      placeholderStatus: 'custom',
      imageUrl: maxMaraImages[0].url,
      images: maxMaraImages.map((img) => ({ ...img })),
      materials: 'Silk satin',
      fiber: 'Silk satin',
      weight: undefined,
      silhouette: 'Draped neckline',
      color: 'White',
      care: 'Verify care label',
      season: 'SS',
      purchasePrice: undefined,
      wearCount: 0,
      stylingNotes: 'Fluid draped silk satin study in luminous white.',
      provenance: 'Sourced retail reference awaiting verification (no receipt or acquisition recorded)',
      makerProvenanceNotes:
        'Silk blouse retail reference from the Mimi five-piece seed collection; exact product listing and fiber composition percentage should be verified against garment label.',
      aestheticTags: ['*blouse', 'draped-neckline', 'white'],
      scope: 'personal',
      visibility: 'private',
      generationAuthorized: true,
      publicationAuthorized: false,
      version: 1,
      sourcingHistory: {
        consideredAt: SEED_TIMESTAMP_ISO,
        sourceChannel: 'Curatorial retail reference (unverified)',
        receiptVerified: false,
      },
      observations: [],
      wearEvents: [],
      createdAt: SEED_TIMESTAMP_ISO,
      updatedAt: SEED_TIMESTAMP_ISO,
    },
    {
      id: 'mimi_seed_stagni',
      specimenCode: 'WARDROBE / SPECIMEN 004',
      starTag: '*top',
      aliases: ['@StAgniBodice'],
      title: 'Corsetry-Inspired Silk-Blend Top',
      category: 'Tops',
      brandOrMaker: 'ST. AGNI',
      status: 'considering',
      condition: 'Pristine',
      isDemoRecord: true,
      placeholderStatus: 'custom',
      imageUrl: stAgniImages[0].url,
      images: stAgniImages.map((img) => ({ ...img })),
      materials: 'Tussah silk blend (exact composition unverified)',
      fiber: 'Tussah silk blend (exact composition unverified)',
      weight: undefined,
      silhouette: 'Corsetry-inspired construction',
      color: 'Cloud Cream',
      care: 'Verify care label',
      season: 'SS',
      purchasePrice: undefined,
      wearCount: 0,
      stylingNotes: 'Draped bodice with tactile raw silk-blend sheen and structured torso lines.',
      provenance: 'Sourced retail reference awaiting verification (no receipt or acquisition recorded)',
      makerProvenanceNotes:
        'Product reference from the Mimi five-piece seed collection; listing details, exact tussah silk blend percentages, and availability require verification.',
      aestheticTags: ['*top', 'corsetry-inspired', 'cloud-cream'],
      scope: 'personal',
      visibility: 'private',
      generationAuthorized: true,
      publicationAuthorized: false,
      version: 1,
      sourcingHistory: {
        consideredAt: SEED_TIMESTAMP_ISO,
        sourceChannel: 'Curatorial retail reference (unverified)',
        receiptVerified: false,
      },
      observations: [],
      wearEvents: [],
      createdAt: SEED_TIMESTAMP_ISO,
      updatedAt: SEED_TIMESTAMP_ISO,
    },
    {
      id: 'mimi_seed_ichi',
      specimenCode: 'WARDROBE / SPECIMEN 005',
      starTag: '*outerwear-ichi',
      aliases: ['@IchiAsymmetricJacket'],
      title: 'Asymmetric-Closure Stand-Collar Jacket',
      category: 'Outerwear',
      brandOrMaker: 'ICHI',
      status: 'considering',
      condition: 'Pristine',
      isDemoRecord: true,
      placeholderStatus: 'custom',
      imageUrl: ichiImages[0].url,
      images: ichiImages.map((img) => ({ ...img })),
      materials: '',
      fiber: undefined,
      weight: undefined,
      silhouette: 'Asymmetric front closure, stand collar',
      color: 'Black',
      care: 'Verify care label',
      season: 'FW',
      purchasePrice: undefined,
      wearCount: 0,
      stylingNotes: 'Everyday architectural black blazer with asymmetric diagonal front lapel and stand collar.',
      provenance: 'Sourced retail reference awaiting verification (no receipt or acquisition recorded)',
      makerProvenanceNotes:
        'Everyday-architecture retail reference from the Mimi five-piece seed collection; exact product listing, fiber composition, and textile weight are undocumented and await verification.',
      aestheticTags: ['*outerwear', 'asymmetric-closure', 'black'],
      scope: 'personal',
      visibility: 'private',
      generationAuthorized: true,
      publicationAuthorized: false,
      version: 1,
      sourcingHistory: {
        consideredAt: SEED_TIMESTAMP_ISO,
        sourceChannel: 'Curatorial retail reference (unverified)',
        receiptVerified: false,
      },
      observations: [],
      wearEvents: [],
      createdAt: SEED_TIMESTAMP_ISO,
      updatedAt: SEED_TIMESTAMP_ISO,
    },
  ];
}

// ---------------------------------------------------------------------------
// CSV Seed Manifest Ingestion (18-column Mimi Wardrobe Seed CSV Contract)
// ---------------------------------------------------------------------------

export interface RawWardrobeSeedCsvRow {
  pieceTitle: string;
  nameTag: string;
  category: string;
  ownershipStatus: string;
  brandOrMaker: string;
  priceUsd: string;
  initialWears: string;
  fiberComposition: string;
  weightGsmOz: string;
  silhouetteFit: string;
  color: string;
  care: string;
  season: string;
  affiliateSourceUrl: string;
  makerProvenanceNotes: string;
  garmentPhotographFrontSlot: string;
  receiptVerifiedAndDocumented: string;
  markAsDemoSpecimen: string;
}

/**
 * RFC-4180-compatible CSV parser supporting quoted commas and escaped double quotes.
 */
export function parseCsvRecords(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    if (inQuotes) {
      if (ch === '"') {
        if (csvText[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (csvText[i + 1] === '\n') i++;
      row.push(field);
      if (row.some((cell) => cell.trim() !== '')) rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      if (row.some((cell) => cell.trim() !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some((cell) => cell.trim() !== '')) rows.push(row);
  }
  return rows;
}

export function mapCsvCategoryToWardrobeCategory(rawCategory: string): WardrobeCategory {
  const normalized = String(rawCategory || '').trim().toLowerCase();
  if (normalized === 'outerwear') return 'Outerwear';
  if (normalized === 'tailoring') return 'Tailoring';
  if (normalized === 'tops' || normalized === 'knitwear' || normalized === 'blouses' || normalized === 'shirts') {
    return 'Tops';
  }
  if (normalized === 'bottoms' || normalized === 'trousers' || normalized === 'skirts') return 'Bottoms';
  if (normalized === 'footwear' || normalized === 'shoes') return 'Footwear';
  if (normalized.includes('object') || normalized.includes('accessor')) return 'Objects & Accessories';
  return 'Tops';
}

export function mapCsvOwnershipToStatus(rawOwnership: string): WardrobeOwnershipStatus {
  const normalized = String(rawOwnership || '').trim().toLowerCase();
  if (normalized === 'thimble' || normalized === 'considering' || normalized === 'wishlist' || !normalized) {
    return 'considering';
  }
  if (normalized === 'owned' || normalized === 'edit') return 'owned';
  if (normalized === 'borrowed') return 'borrowed';
  if (normalized === 'loaned') return 'loaned';
  if (normalized === 'gifted') return 'gifted';
  if (normalized === 'archived') return 'archived';
  return 'considering';
}

function parseCsvBoolean(raw: string, fallback: boolean): boolean {
  const v = String(raw || '').trim().toLowerCase();
  if (v === 'true' || v === '1' || v === 'yes') return true;
  if (v === 'false' || v === '0' || v === 'no') return false;
  return fallback;
}

function resolveCanonicalSeedIdFromRow(brandOrMaker: string, index: number): string {
  const brand = String(brandOrMaker || '').trim().toLowerCase();
  if (brand.includes('róhe') || brand.includes('rohe')) return 'mimi_seed_rohe';
  if (brand.includes('julia allert')) return 'mimi_seed_julia';
  if (brand.includes('max mara')) return 'mimi_seed_maxmara';
  if (brand.includes('st. agni') || brand.includes('st agni')) return 'mimi_seed_stagni';
  if (brand === 'ichi' || brand.includes('ichi')) return 'mimi_seed_ichi';
  return `mimi_seed_custom_${index + 1}`;
}

function resolveCanonicalAliasFromSeedId(seedId: string, title: string): string {
  switch (seedId) {
    case 'mimi_seed_rohe':
      return '@RoheDoubleFacedJacket';
    case 'mimi_seed_julia':
      return '@JuliaAllertKnit';
    case 'mimi_seed_maxmara':
      return '@MaxMaraSilkBlouse';
    case 'mimi_seed_stagni':
      return '@StAgniBodice';
    case 'mimi_seed_ichi':
      return '@IchiAsymmetricJacket';
    default: {
      const compact = title
        .split(/[^a-zA-Z0-9]+/)
        .filter(Boolean)
        .slice(0, 4)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join('');
      return `@${compact || seedId}`;
    }
  }
}

/**
 * Parses a Mimi Wardrobe 18-column seed CSV into canonical WardrobeItem objects,
 * enforcing:
 * - `Thimble` -> `status: 'considering'`
 * - `Knitwear` -> `category: 'Tops'` while preserving `*knitwear` semantic tag
 * - Blank prices -> `undefined` (never fabricated)
 * - Blank fiber/weight -> empty/undefined (never invented)
 * - Unique `*name-tag` per record without losing semantic category tags
 */
export function parseWardrobeSeedCsv(
  csvText: string,
  options?: { attachCuratedImages?: boolean }
): WardrobeItem[] {
  const rows = parseCsvRecords(csvText);
  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => h.trim().toLowerCase());
  const colIndex = (label: string, fallbackIdx: number): number => {
    const idx = headers.indexOf(label.toLowerCase());
    return idx >= 0 ? idx : fallbackIdx;
  };

  const usedStarTags = new Set<string>();
  const items: WardrobeItem[] = [];

  for (let r = 1; r < rows.length; r++) {
    const cells = rows[r];
    const get = (label: string, fallbackIdx: number) => (cells[colIndex(label, fallbackIdx)] || '').trim();

    const title = get('Piece Title', 0);
    if (!title) continue;

    const rawNameTag = get('*Name-tag', 1);
    const rawCategory = get('Category', 2);
    const rawOwnership = get('Ownership Status', 3);
    const brandOrMaker = get('Brand / Maker', 4);
    const rawPrice = get('Price (USD)', 5);
    const rawWears = get('Initial Wears', 6);
    const rawFiber = get('Fiber / Composition', 7);
    const rawWeight = get('Weight (GSM / OZ)', 8);
    const rawSilhouette = get('Silhouette / Fit', 9);
    const rawColor = get('Color', 10);
    const rawCare = get('Care', 11);
    const rawSeason = get('Season', 12);
    const rawSourceUrl = get('Affiliate / Source URL', 13);
    const rawProvenanceNotes = get('Maker Provenance Notes', 14);
    const rawFrontPhoto = get('Garment Photograph (Front Slot)', 15);
    const rawReceiptVerified = get('Receipt verified & documented', 16);
    const rawIsDemo = get('Mark as demo specimen', 17);

    const id = resolveCanonicalSeedIdFromRow(brandOrMaker, items.length);
    const category = mapCsvCategoryToWardrobeCategory(rawCategory);
    const status = mapCsvOwnershipToStatus(rawOwnership);
    const semanticTag = formatStarTag(rawNameTag || title, id);

    let uniqueStarTag = semanticTag;
    if (usedStarTags.has(uniqueStarTag)) {
      const makerSlug = brandOrMaker
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-+|-+$)/g, '');
      uniqueStarTag = formatStarTag(`${semanticTag}-${makerSlug || items.length + 1}`, id);
    }
    usedStarTags.add(uniqueStarTag);

    const parsedPrice = rawPrice !== '' && !Number.isNaN(Number(rawPrice)) ? Number(rawPrice) : undefined;
    const parsedWears = rawWears !== '' && !Number.isNaN(Number(rawWears)) ? Math.max(0, Math.floor(Number(rawWears))) : 0;
    const receiptVerified = parseCsvBoolean(rawReceiptVerified, false);
    const isDemoRecord = parseCsvBoolean(rawIsDemo, true);

    let images: GarmentImageDossierItem[] = [];
    if (rawFrontPhoto) {
      images = [
        {
          id: `img_${id}_front`,
          role: 'front',
          url: rawFrontPhoto,
          label: 'Front',
          isPrimary: true,
          isFactualSource: true,
          fallbackSource: 'custom',
        },
      ];
    } else if (options?.attachCuratedImages !== false && id in CURATORIAL_SEED_IMAGE_MAP) {
      images = CURATORIAL_SEED_IMAGE_MAP[id as MimiCuratorialSeedId].map((img) => ({ ...img }));
    }

    const primaryImageUrl = images.find((img) => img.isPrimary)?.url || images[0]?.url || '';
    const semanticTags = Array.from(
      new Set([semanticTag, ...(rawCategory.toLowerCase() === 'knitwear' ? ['*knitwear'] : [])])
    );

    items.push({
      id,
      specimenCode: `WARDROBE / SPECIMEN ${String(items.length + 1).padStart(3, '0')}`,
      starTag: uniqueStarTag,
      aliases: [resolveCanonicalAliasFromSeedId(id, title)],
      title,
      category,
      brandOrMaker,
      status,
      condition: 'Pristine',
      isDemoRecord,
      placeholderStatus: primaryImageUrl ? 'custom' : 'pending_photo',
      imageUrl: primaryImageUrl,
      images,
      materials: rawFiber,
      fiber: rawFiber || undefined,
      weight: rawWeight || undefined,
      silhouette: rawSilhouette.replace(/\s*;\s*/g, ', '),
      color: rawColor,
      care: rawCare || undefined,
      season: rawSeason || undefined,
      purchasePrice: parsedPrice,
      wearCount: status === 'considering' ? 0 : parsedWears,
      sourceUrl: rawSourceUrl || undefined,
      affiliateUrl: rawSourceUrl || undefined,
      provenance: 'Sourced retail reference awaiting verification (no receipt or acquisition recorded)',
      makerProvenanceNotes: rawProvenanceNotes || undefined,
      aestheticTags: semanticTags,
      scope: 'personal',
      visibility: 'private',
      generationAuthorized: true,
      publicationAuthorized: false,
      version: 1,
      sourcingHistory: {
        consideredAt: SEED_TIMESTAMP_ISO,
        sourceChannel: 'Curatorial retail reference (unverified)',
        receiptVerified,
      },
      observations: [],
      wearEvents: [],
      createdAt: SEED_TIMESTAMP_ISO,
      updatedAt: SEED_TIMESTAMP_ISO,
    });
  }

  return items;
}

// ---------------------------------------------------------------------------
// Safe, Idempotent Seed Migration (`wardrobe_curatorial_seed_v1`)
// ---------------------------------------------------------------------------

export interface WardrobeSeedMigrationPlan {
  version: typeof WARDROBE_SEED_MIGRATION_VERSION;
  migrated: boolean;
  nextItems: WardrobeItem[];
  replacedLegacyIds: string[];
  protectedLegacyIds: string[];
  insertedSeedIds: string[];
  preservedUserIds: string[];
}

export interface WardrobeSeedMigrationMarker {
  id: typeof WARDROBE_SEED_MIGRATION_RECORD_ID;
  version: typeof WARDROBE_SEED_MIGRATION_VERSION;
  completedAt: string;
  replacedLegacyIds: string[];
  protectedLegacyIds: string[];
  insertedSeedIds: string[];
  preservedUserIds: string[];
}

/**
 * Determines whether a stored WardrobeItem is strictly an UNMODIFIED legacy demo default
 * (`wardrobe_01`–`wardrobe_06`). Any user customization (title/notes/status/wears/price/
 * observations/uploaded photo/cleared isDemoRecord flag) causes this to return `false`,
 * protecting the record from replacement.
 */
export function isUnmodifiedLegacyDemoRecord(item: WardrobeItem): boolean {
  if (!item || typeof item.id !== 'string') return false;
  const fp = LEGACY_DEFAULT_FINGERPRINTS[item.id];
  if (!fp) return false;
  if (item.isDemoRecord === false) return false;

  const titleMatches = fp.titles.includes((item.title || '').trim());
  const makerMatches = (item.brandOrMaker || '').trim() === fp.brandOrMaker;
  const statusMatches = (item.status === 'wishlist' ? 'considering' : item.status) === fp.status;
  const wearCountMatches = (item.wearCount || 0) === fp.wearCount || (item.id === 'wardrobe_03' && item.wearCount === 9);
  const priceMatches =
    item.purchasePrice === fp.purchasePrice ||
    (item.purchasePrice === undefined && fp.id !== 'wardrobe_05');
  const materialsMatch =
    (item.materials || '').trim() === fp.materials ||
    (item.id === 'wardrobe_02' && (item.materials || '').trim() === 'Unlined buttery calfskin leather');
  const silhouetteMatches = (item.silhouette || '').trim() === fp.silhouette;
  const colorMatches = (item.color || '').trim() === fp.color;

  // User uploaded a custom photo or custom data URL -> protect!
  const hasCustomImage =
    Boolean(item.assetDataUrl && item.assetDataUrl.trim() !== '') ||
    (Boolean(item.imageUrl && item.imageUrl.trim() !== '') &&
      !isWardrobeDefaultUrl(item.imageUrl) &&
      !item.imageUrl.startsWith('data:image/svg+xml'));
  if (hasCustomImage) return false;

  // User added extra observations or wear events or custom commentary -> protect!
  const obsCount = (item.observations || []).length;
  const wearEventCount = (item.wearEvents || []).length;
  if (obsCount > fp.observationCount) return false;
  if (wearEventCount > fp.wearEventCount) return false;
  if (item.userCommentary && item.userCommentary.trim().length > 0) return false;
  if (item.bookmarked === true) return false;

  return (
    titleMatches &&
    makerMatches &&
    statusMatches &&
    wearCountMatches &&
    priceMatches &&
    materialsMatch &&
    silhouetteMatches &&
    colorMatches
  );
}

/**
 * Computes a deterministic, non-destructive migration plan for `wardrobe_curatorial_seed_v1`.
 * - Never deletes user-authored garments.
 * - Never overwrites modified legacy demo records (marks them protected instead).
 * - Replaces only unmodified legacy demo records (`wardrobe_01`–`wardrobe_06`).
 * - Inserts any missing pieces of the canonical 5-piece curatorial collection without duplication.
 * - Strictly idempotent once `alreadyCompleted` is true.
 */
export function planWardrobeSeedMigration(
  currentItems: WardrobeItem[],
  canonicalSeedItems: WardrobeItem[],
  alreadyCompleted: boolean
): WardrobeSeedMigrationPlan {
  if (alreadyCompleted) {
    return {
      version: WARDROBE_SEED_MIGRATION_VERSION,
      migrated: false,
      nextItems: currentItems,
      replacedLegacyIds: [],
      protectedLegacyIds: [],
      insertedSeedIds: [],
      preservedUserIds: currentItems
        .filter((item) => !MIMI_CURATORIAL_SEED_IDS.includes(item.id as MimiCuratorialSeedId))
        .map((item) => item.id),
    };
  }

  const replacedLegacyIds: string[] = [];
  const protectedLegacyIds: string[] = [];
  const preservedUserIds: string[] = [];
  const retainedItems: WardrobeItem[] = [];
  const legacyIdSet = new Set<string>(LEGACY_WARDROBE_DEFAULT_IDS);
  const seedIdSet = new Set<string>(MIMI_CURATORIAL_SEED_IDS);

  for (const item of currentItems) {
    if (legacyIdSet.has(item.id)) {
      if (isUnmodifiedLegacyDemoRecord(item)) {
        replacedLegacyIds.push(item.id);
      } else {
        protectedLegacyIds.push(item.id);
        retainedItems.push(item);
      }
    } else {
      if (!seedIdSet.has(item.id)) {
        preservedUserIds.push(item.id);
      }
      retainedItems.push(item);
    }
  }

  const existingIds = new Set(retainedItems.map((item) => item.id));
  const insertedSeeds: WardrobeItem[] = [];
  const insertedSeedIds: string[] = [];

  for (const seed of canonicalSeedItems) {
    if (!existingIds.has(seed.id)) {
      insertedSeeds.push(seed);
      insertedSeedIds.push(seed.id);
      existingIds.add(seed.id);
    }
  }

  // Place user-authored / protected garments first if present, or canonical 5-piece order on fresh/migrated accounts
  const userAndProtected = retainedItems.filter((item) => !seedIdSet.has(item.id));
  const existingSeeds = retainedItems.filter((item) => seedIdSet.has(item.id));
  const orderedSeeds = canonicalSeedItems
    .map((seed) => existingSeeds.find((e) => e.id === seed.id) || insertedSeeds.find((i) => i.id === seed.id))
    .filter((item): item is WardrobeItem => Boolean(item));

  const nextItems = [...orderedSeeds, ...userAndProtected];
  const migrated = replacedLegacyIds.length > 0 || insertedSeedIds.length > 0;

  return {
    version: WARDROBE_SEED_MIGRATION_VERSION,
    migrated,
    nextItems,
    replacedLegacyIds,
    protectedLegacyIds,
    insertedSeedIds,
    preservedUserIds,
  };
}

function migrationCacheKey(uid: string): string {
  return `mimi_migration_v1_${encodeURIComponent(uid)}_${WARDROBE_SEED_MIGRATION_VERSION}`;
}

export async function hasCompletedWardrobeSeedMigration(uid: string): Promise<boolean> {
  try {
    const records = await workspaceRecords.records(uid, 'worktable', false);
    const marker = records.find(
      (record) => !record.deleted && record.id === WARDROBE_SEED_MIGRATION_RECORD_ID
    );
    if (marker && (marker.data as WardrobeSeedMigrationMarker | undefined)?.version === WARDROBE_SEED_MIGRATION_VERSION) {
      return true;
    }
  } catch {
    // Fall through to local cache check if storage lookup fails
  }
  try {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem(migrationCacheKey(uid)) === WARDROBE_SEED_MIGRATION_VERSION;
    }
  } catch {}
  return false;
}

/**
 * Executes the versioned `wardrobe_curatorial_seed_v1` migration for an account using
 * canonical `workspaceRecords` + `saveCollectionChanges` persistence (never wiping user records).
 */
export async function runWardrobeCuratorialSeedMigration(
  uid: string,
  currentItems: WardrobeItem[],
  canonicalSeedItems: WardrobeItem[],
  observed?: Map<string, string | null>
): Promise<{ items: WardrobeItem[]; plan: WardrobeSeedMigrationPlan }> {
  const alreadyCompleted = await hasCompletedWardrobeSeedMigration(uid);
  const plan = planWardrobeSeedMigration(currentItems, canonicalSeedItems, alreadyCompleted);

  if (alreadyCompleted) {
    return { items: currentItems, plan };
  }

  // Only persist wardrobe diffs if items actually changed OR if the account was seeded fresh without records yet
  if (plan.migrated) {
    await saveCollectionChanges(uid, 'wardrobe', currentItems, plan.nextItems, observed);
  }

  const marker: WardrobeSeedMigrationMarker = {
    id: WARDROBE_SEED_MIGRATION_RECORD_ID,
    version: WARDROBE_SEED_MIGRATION_VERSION,
    completedAt: new Date().toISOString(),
    replacedLegacyIds: plan.replacedLegacyIds,
    protectedLegacyIds: plan.protectedLegacyIds,
    insertedSeedIds: plan.insertedSeedIds,
    preservedUserIds: plan.preservedUserIds,
  };

  await workspaceRecords.save(uid, 'worktable', marker, false);
  safeStorageSet(migrationCacheKey(uid), WARDROBE_SEED_MIGRATION_VERSION);

  return { items: plan.nextItems, plan };
}

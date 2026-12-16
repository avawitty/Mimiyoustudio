import type {
  GarmentCondition,
  GarmentImageDossierItem,
  WardrobeCapsule,
  WardrobeCategory,
  WardrobeItem,
  WardrobeOwnershipStatus,
} from '../types';
import { formatStarTag } from './starTagLedger';
import { getCategoryPlaceholder } from './wardrobeDefaults';
import {
  canReportLongTermWear,
  ensureUniqueWardrobeStarTag,
  hydrateWardrobeItemLedger,
} from './wardrobeIntelligence';
import {
  createFirestoreSafeImageDataUrl,
  isHeicOrHeifCandidate,
  normalizeUploadedImageFile,
} from './imageNormalization';
import {
  sanitizeExternalHttpUrl,
  type ExtractedWardrobeLinkItem,
} from './wardrobeLinkImport';

export const WARDROBE_IMPORT_CATEGORIES: WardrobeCategory[] = [
  'Outerwear',
  'Tailoring',
  'Tops',
  'Bottoms',
  'Footwear',
  'Objects & Accessories',
];

export const WARDROBE_IMPORT_STATUSES: { value: WardrobeOwnershipStatus; label: string }[] = [
  { value: 'owned', label: 'Owned (Edit)' },
  { value: 'considering', label: 'Considering (Thimble)' },
  { value: 'borrowed', label: 'Borrowed' },
  { value: 'loaned', label: 'Loaned' },
  { value: 'gifted', label: 'Gifted' },
  { value: 'archived', label: 'Archived' },
];

export const CURATED_WARDROBE_TAGS: string[] = [
  'minimalist',
  'tailored',
  'archival',
  'daily uniform',
  'evening',
  'natural fiber',
  'monochrome',
  'layering',
  'vintage',
  'travel',
  'structured',
  'draped',
];

export interface BatchSharedDefaults {
  category: WardrobeCategory;
  status: WardrobeOwnershipStatus;
  brandOrMaker: string;
  season: string;
  color: string;
  materials: string;
  provenance: string;
  sourceUrl: string;
  affiliateUrl: string;
  tags: string[];
}

export interface BatchWardrobeDraft {
  draftId: string;
  selected: boolean;
  title: string;
  starTag: string;
  category: WardrobeCategory;
  status: WardrobeOwnershipStatus;
  brandOrMaker: string;
  color: string;
  materials: string;
  fiber: string;
  season: string;
  silhouette: string;
  purchasePrice: string;
  provenance: string;
  sourceUrl: string;
  affiliateUrl: string;
  tags: string[];
  assetDataUrl: string;
  remoteImageUrl?: string;
  assetName: string;
  assetMimeType: string;
  byteSize: number;
  statusState: 'queued' | 'saving' | 'imported' | 'error';
  errorMessage?: string;
}

export const MAX_BATCH_FILE_BYTES = 50 * 1024 * 1024;
export const TARGET_INLINE_IMAGE_BYTES = 550 * 1024;
export const MAX_IMAGE_DIMENSION_PX = 2048;
export const MAX_TAGS_PER_ITEM = 16;

const CATEGORY_PATTERNS: { category: WardrobeCategory; pattern: RegExp }[] = [
  {
    category: 'Outerwear',
    pattern: /\b(coat|trench|jacket|overcoat|parka|cape|anorak|puffer|bomber|peacoat|mac|raincoat|shearling|windbreaker)\b/i,
  },
  {
    category: 'Tailoring',
    pattern: /\b(blazer|suit|tuxedo|waistcoat|vest|tailored|double[- ]?breasted|single[- ]?breasted|dinner[- ]?jacket)\b/i,
  },
  {
    category: 'Footwear',
    pattern: /\b(boot|boots|shoe|shoes|loafer|loafers|heel|heels|sneaker|sneakers|sandal|sandals|derby|derbies|oxford|oxfords|mule|mules|clog|clogs|flat|flats|slingback|pump|pumps)\b/i,
  },
  {
    category: 'Bottoms',
    pattern: /\b(trouser|trousers|pant|pants|jean|jeans|denim|skirt|shorts|culotte|culottes|chino|chinos|slack|slacks|legging|leggings)\b/i,
  },
  {
    category: 'Tops',
    pattern: /\b(shirt|blouse|knit|sweater|jumper|cardigan|tee|tshirt|t-shirt|top|turtleneck|polo|tank|camisole|pullover|hoodie|sweatshirt|tunic|bodysuit|vest)\b/i,
  },
  {
    category: 'Objects & Accessories',
    pattern: /\b(bag|tote|handbag|clutch|backpack|crossbody|belt|scarf|hat|cap|beanie|watch|ring|necklace|bracelet|earring|sunglasses|glasses|eyewear|gloves|wallet|brooch|tie|umbrella|jewelry)\b/i,
  },
];

const COLOR_KEYWORDS: { keyword: RegExp; label: string }[] = [
  { keyword: /\b(black|obsidian|noir|onyx)\b/i, label: 'Black' },
  { keyword: /\b(white|optic)\b/i, label: 'White' },
  { keyword: /\b(ivory|alabaster|ecru|bone|chalk|cream)\b/i, label: 'Ivory' },
  { keyword: /\b(camel|tan|sand|khaki|oat|oatmeal|beige|taupe)\b/i, label: 'Camel' },
  { keyword: /\b(brown|espresso|chocolate|mahogany|cognac|chestnut|umber)\b/i, label: 'Espresso' },
  { keyword: /\b(navy|midnight|indigo)\b/i, label: 'Navy' },
  { keyword: /\b(charcoal|slate|graphite)\b/i, label: 'Charcoal' },
  { keyword: /\b(grey|gray|ash|heather|silver)\b/i, label: 'Grey' },
  { keyword: /\b(olive|moss|sage|forest|emerald|green)\b/i, label: 'Olive' },
  { keyword: /\b(burgundy|oxblood|wine|crimson|bordeaux|maroon|red)\b/i, label: 'Oxblood' },
  { keyword: /\b(blue|cobalt|chambray|denim|cerulean)\b/i, label: 'Indigo' },
  { keyword: /\b(terracotta|rust|ochre|amber)\b/i, label: 'Terracotta' },
];

const MATERIAL_KEYWORDS: { keyword: RegExp; label: string }[] = [
  { keyword: /\b(cashmere)\b/i, label: '100% Cashmere' },
  { keyword: /\b(merino|wool|gabardine|flannel|tweed|boucle)\b/i, label: 'Wool' },
  { keyword: /\b(silk|habotai|charmeuse|satin|organza|chiffon)\b/i, label: 'Silk' },
  { keyword: /\b(linen|flax)\b/i, label: 'Linen' },
  { keyword: /\b(cotton|poplin|twill|jersey|oxford|canvas)\b/i, label: 'Cotton' },
  { keyword: /\b(leather|calfskin|lambskin|suede|nubuck|cordovan)\b/i, label: 'Leather' },
  { keyword: /\b(denim|selvedge)\b/i, label: 'Selvedge Denim' },
  { keyword: /\b(velvet|corduroy)\b/i, label: 'Velvet' },
  { keyword: /\b(nylon|tech|ripstop|goretex)\b/i, label: 'Technical Nylon' },
];

export function parseAestheticTagsInput(raw: string): string[] {
  if (!raw || typeof raw !== 'string') return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(/[,;\n]+/)) {
    const cleaned = part
      .trim()
      .replace(/^[#*]+/, '')
      .replace(/\s+/g, ' ')
      .slice(0, 48);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= MAX_TAGS_PER_ITEM) break;
  }
  return out;
}

export function mergeUniqueTags(baseTags: string[], extraTags: string[]): string[] {
  const seen = new Set<string>();
  const merged: string[] = [];
  for (const raw of [...baseTags, ...extraTags]) {
    const cleaned = String(raw || '')
      .trim()
      .replace(/^[#*]+/, '')
      .replace(/\s+/g, ' ')
      .slice(0, 48);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(cleaned);
    if (merged.length >= MAX_TAGS_PER_ITEM) break;
  }
  return merged;
}

export function deriveMetadataFromFilename(
  fileName: string,
  fallbackCategory: WardrobeCategory = 'Outerwear'
): {
  title: string;
  category: WardrobeCategory;
  color: string;
  materials: string;
} {
  const withoutExt = (fileName || '')
    .replace(/\.[^/.]+$/, '')
    .replace(/^(IMG|DSC|PXL|PHOTO|IMAGE|SCREENSHOT)[_-]?\d*[_-]?/i, '')
    .replace(/[_-]+\d{6,}([_-]\d+)?$/g, '')
    .replace(/[_-]+(\d{1,2})$/g, '')
    .replace(/[._-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const title = withoutExt
    ? withoutExt
        .split(' ')
        .map((word) =>
          word.length <= 2 && /^[a-z0-9]+$/i.test(word)
            ? word.toUpperCase()
            : word.charAt(0).toUpperCase() + word.slice(1)
        )
        .join(' ')
    : 'Untitled Garment';

  const matchedCategory =
    CATEGORY_PATTERNS.find((entry) => entry.pattern.test(withoutExt))?.category ||
    fallbackCategory;

  const matchedColor =
    COLOR_KEYWORDS.find((entry) => entry.keyword.test(withoutExt))?.label || '';

  const matchedMaterial =
    MATERIAL_KEYWORDS.find((entry) => entry.keyword.test(withoutExt))?.label || '';

  return {
    title,
    category: matchedCategory,
    color: matchedColor,
    materials: matchedMaterial,
  };
}

export function isSupportedImageFile(file: Pick<File, 'name' | 'type' | 'size'>): {
  ok: boolean;
  reason?: string;
} {
  if (file.size > MAX_BATCH_FILE_BYTES) {
    return {
      ok: false,
      reason: `File exceeds the 50 MB limit (${Math.round(file.size / (1024 * 1024))} MB).`,
    };
  }
  const type = (file.type || '').toLowerCase();
  const hasImageMime = type.startsWith('image/');
  const hasImageExt = /\.(jpe?g|png|webp|gif|avif|bmp|svg|heic|heif)$/i.test(file.name || '');
  if (!hasImageMime && !hasImageExt) {
    return {
      ok: false,
      reason: 'Unsupported file format. Upload JPG, PNG, WebP, HEIC, GIF, or AVIF images.',
    };
  }
  return { ok: true };
}

function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('Could not read uploaded image.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Reads an uploaded image file and downscales/compresses large raster photos cleanly so
 * batch-imported wardrobe items stay crisp while fitting smoothly inside Firestore records.
 */
export async function prepareBatchImageFile(file: File): Promise<{
  dataUrl: string;
  mimeType: string;
  byteSize: number;
}> {
  const check = isSupportedImageFile(file);
  if (!check.ok) {
    throw new Error(check.reason || 'Unsupported image file.');
  }

  const rawMime = file.type || 'image/jpeg';
  const looksHeic = isHeicOrHeifCandidate({ fileName: file.name, mimeType: rawMime });

  // Skip canvas re-encoding for SVGs, animated GIFs, small non-HEIC images, or non-browser runtimes
  if (
    typeof document === 'undefined' ||
    typeof Image === 'undefined' ||
    (!looksHeic &&
      (rawMime === 'image/svg+xml' ||
        rawMime === 'image/gif' ||
        (rawMime.startsWith('image/') && file.size <= 120_000)))
  ) {
    const rawDataUrl = await readFileAsDataUrl(file);
    return {
      dataUrl: rawDataUrl,
      mimeType: rawMime,
      byteSize: file.size,
    };
  }

  try {
    const normalized = await normalizeUploadedImageFile(file, {
      maxEdge: MAX_IMAGE_DIMENSION_PX,
      quality: 0.84,
      maxBytes: TARGET_INLINE_IMAGE_BYTES,
    });
    // Guarantee the inline base64 fits comfortably inside Firestore's 600 KB record cap
    if (normalized.dataUrl.length <= 170_000) {
      return {
        dataUrl: normalized.dataUrl,
        mimeType: normalized.mimeType,
        byteSize: Math.round((normalized.dataUrl.length * 3) / 4),
      };
    }
    const compact = await createFirestoreSafeImageDataUrl(normalized.blob, {
      maxEdge: 1080,
      maxDataUrlChars: 170_000,
    });
    return {
      dataUrl: compact.dataUrl,
      mimeType: compact.mimeType,
      byteSize: Math.round((compact.dataUrl.length * 3) / 4),
    };
  } catch {
    const rawDataUrl = await readFileAsDataUrl(file);
    return {
      dataUrl: rawDataUrl,
      mimeType: rawMime,
      byteSize: file.size,
    };
  }
}

export function createBatchDraftFromImage(params: {
  fileName: string;
  dataUrl: string;
  mimeType: string;
  byteSize: number;
  defaults: BatchSharedDefaults;
}): BatchWardrobeDraft {
  const parsed = deriveMetadataFromFilename(params.fileName, params.defaults.category);
  const title = parsed.title;
  return {
    draftId: `batch_draft_${crypto.randomUUID()}`,
    selected: true,
    title,
    starTag: formatStarTag(title),
    category: parsed.category,
    status: params.defaults.status,
    brandOrMaker: params.defaults.brandOrMaker,
    color: parsed.color || params.defaults.color,
    materials: parsed.materials || params.defaults.materials,
    fiber: parsed.materials || params.defaults.materials,
    season: params.defaults.season,
    silhouette: '',
    purchasePrice: '',
    provenance: params.defaults.provenance,
    sourceUrl: params.defaults.sourceUrl,
    affiliateUrl: params.defaults.affiliateUrl,
    tags: [...params.defaults.tags],
    assetDataUrl: params.dataUrl,
    assetName: params.fileName,
    assetMimeType: params.mimeType,
    byteSize: params.byteSize,
    statusState: 'queued',
  };
}

export function createBatchDraftFromLinkItem(params: {
  item: ExtractedWardrobeLinkItem;
  defaults: BatchSharedDefaults;
  collectionSourceUrl?: string;
}): BatchWardrobeDraft {
  const { item, defaults, collectionSourceUrl } = params;
  const title = item.title.trim() || 'Imported Garment';
  const mergedTags = mergeUniqueTags(defaults.tags, item.tags || []);
  const resolvedSourceUrl =
    item.sourceUrl?.trim() || defaults.sourceUrl.trim() || collectionSourceUrl?.trim() || '';
  const resolvedAffiliateUrl =
    item.affiliateUrl?.trim() || defaults.affiliateUrl.trim() || '';
  const inlineDataUrl = item.assetDataUrl || '';
  const remoteImageUrl = sanitizeExternalHttpUrl(item.imageUrl) || undefined;
  const approxByteSize = inlineDataUrl ? Math.round((inlineDataUrl.length * 3) / 4) : 0;

  return {
    draftId: `batch_draft_${crypto.randomUUID()}`,
    selected: true,
    title,
    starTag: formatStarTag(title),
    category: item.category || defaults.category,
    status: defaults.status,
    brandOrMaker: item.brandOrMaker?.trim() || defaults.brandOrMaker,
    color: item.color?.trim() || defaults.color,
    materials: item.materials?.trim() || item.fiber?.trim() || defaults.materials,
    fiber: item.fiber?.trim() || item.materials?.trim() || defaults.materials,
    season: item.season?.trim() || defaults.season,
    silhouette: item.silhouette?.trim() || '',
    purchasePrice:
      typeof item.purchasePrice === 'number' && Number.isFinite(item.purchasePrice)
        ? String(item.purchasePrice)
        : '',
    provenance: defaults.provenance || item.description || '',
    sourceUrl: resolvedSourceUrl,
    affiliateUrl: resolvedAffiliateUrl,
    tags: mergedTags,
    assetDataUrl: inlineDataUrl,
    remoteImageUrl,
    assetName: inlineDataUrl ? `${title.slice(0, 48)}.jpg` : '',
    assetMimeType: item.assetMimeType || '',
    byteSize: approxByteSize,
    statusState: 'queued',
  };
}

export function createBlankBatchDraft(
  defaults: BatchSharedDefaults,
  indexNumber: number
): BatchWardrobeDraft {
  const title = `Archive Specimen ${indexNumber}`;
  return {
    draftId: `batch_draft_${crypto.randomUUID()}`,
    selected: true,
    title,
    starTag: formatStarTag(title),
    category: defaults.category,
    status: defaults.status,
    brandOrMaker: defaults.brandOrMaker,
    color: defaults.color,
    materials: defaults.materials,
    fiber: defaults.materials,
    season: defaults.season,
    silhouette: '',
    purchasePrice: '',
    provenance: defaults.provenance,
    sourceUrl: defaults.sourceUrl,
    affiliateUrl: defaults.affiliateUrl,
    tags: [...defaults.tags],
    assetDataUrl: '',
    assetName: '',
    assetMimeType: '',
    byteSize: 0,
    statusState: 'queued',
  };
}

export function applySharedDefaultsToDrafts(
  drafts: BatchWardrobeDraft[],
  defaults: BatchSharedDefaults,
  scope: 'all' | 'selected',
  fields: {
    category?: boolean;
    status?: boolean;
    brandOrMaker?: boolean;
    season?: boolean;
    color?: boolean;
    materials?: boolean;
    provenance?: boolean;
    sourceUrl?: boolean;
    affiliateUrl?: boolean;
    tags?: boolean;
  }
): BatchWardrobeDraft[] {
  return drafts.map((draft) => {
    if (scope === 'selected' && !draft.selected) return draft;
    return {
      ...draft,
      category: fields.category ? defaults.category : draft.category,
      status: fields.status ? defaults.status : draft.status,
      brandOrMaker:
        fields.brandOrMaker && defaults.brandOrMaker.trim()
          ? defaults.brandOrMaker.trim()
          : draft.brandOrMaker,
      season: fields.season && defaults.season.trim() ? defaults.season.trim() : draft.season,
      color: fields.color && defaults.color.trim() ? defaults.color.trim() : draft.color,
      materials:
        fields.materials && defaults.materials.trim()
          ? defaults.materials.trim()
          : draft.materials,
      fiber:
        fields.materials && defaults.materials.trim() ? defaults.materials.trim() : draft.fiber,
      provenance:
        fields.provenance && defaults.provenance.trim()
          ? defaults.provenance.trim()
          : draft.provenance,
      sourceUrl:
        fields.sourceUrl && defaults.sourceUrl.trim()
          ? defaults.sourceUrl.trim()
          : draft.sourceUrl,
      affiliateUrl:
        fields.affiliateUrl && defaults.affiliateUrl.trim()
          ? defaults.affiliateUrl.trim()
          : draft.affiliateUrl,
      tags: fields.tags ? mergeUniqueTags(draft.tags, defaults.tags) : draft.tags,
    };
  });
}

export function buildBatchWardrobeItems(params: {
  drafts: BatchWardrobeDraft[];
  existingCount: number;
  ownerUid?: string;
  sharedTags?: string[];
  nowIso?: string;
}): WardrobeItem[] {
  const nowIso = params.nowIso || new Date().toISOString();
  const sharedTags = params.sharedTags || [];

  const produced: WardrobeItem[] = [];

  for (let offset = 0; offset < params.drafts.length; offset++) {
    const draft = params.drafts[offset];
    const sequenceIndex = params.existingCount + offset;
    const cleanTitle = draft.title.trim() || `Archive Specimen ${sequenceIndex + 1}`;
    const specimenCode = `WARDROBE / SPECIMEN ${String(sequenceIndex + 1).padStart(3, '0')}`;
    const starTag = ensureUniqueWardrobeStarTag(
      draft.starTag.trim() || cleanTitle,
      produced
    );
    const garmentId = `wardrobe_${crypto.randomUUID()}`;
    const hasUploadedPhoto = Boolean(draft.assetDataUrl);
    const safeRemoteImage = sanitizeExternalHttpUrl(draft.remoteImageUrl);
    const hasEvidencePhoto = hasUploadedPhoto || Boolean(safeRemoteImage);
    const resolvedImage = hasUploadedPhoto
      ? draft.assetDataUrl
      : safeRemoteImage || getCategoryPlaceholder(draft.category);

    const dossierImages: GarmentImageDossierItem[] = [
      {
        id: `img_${Date.now()}_${offset}_front`,
        role: 'front',
        url: resolvedImage,
        label: `${cleanTitle} Front Specimen`,
        isPrimary: true,
        isFactualSource: hasEvidencePhoto,
        fallbackSource: hasEvidencePhoto ? 'user_evidence' : 'omni_default',
      },
    ];

    const parsedPrice = draft.purchasePrice.trim() ? Number(draft.purchasePrice.trim()) : undefined;
    const validPrice =
      typeof parsedPrice === 'number' && Number.isFinite(parsedPrice) && parsedPrice >= 0
        ? parsedPrice
        : undefined;

    const mergedTags = mergeUniqueTags(draft.tags, sharedTags);
    const materialsValue =
      draft.materials.trim() || draft.fiber.trim() || '100% natural fiber construction';
    const cleanSourceUrl = sanitizeExternalHttpUrl(draft.sourceUrl);
    const cleanAffiliateUrl = sanitizeExternalHttpUrl(draft.affiliateUrl);

    const baseItem: WardrobeItem = {
      id: garmentId,
      ownerId: params.ownerUid && !params.ownerUid.startsWith('ghost_') ? params.ownerUid : undefined,
      specimenCode,
      starTag,
      title: cleanTitle,
      category: draft.category,
      brandOrMaker: draft.brandOrMaker.trim() || 'Independent Atelier',
      status: draft.status,
      condition: (draft.status === 'considering' ? 'Pristine' : 'Good') as GarmentCondition,
      imageUrl: resolvedImage,
      assetDataUrl: hasUploadedPhoto ? draft.assetDataUrl : undefined,
      assetName: hasUploadedPhoto ? draft.assetName || undefined : undefined,
      assetMimeType: hasUploadedPhoto ? draft.assetMimeType || undefined : undefined,
      images: dossierImages,
      fiber: draft.fiber.trim() || draft.materials.trim() || undefined,
      season: draft.season.trim() || undefined,
      silhouette: draft.silhouette.trim() || 'Architectural tailored silhouette',
      materials: materialsValue,
      color: draft.color.trim() || 'Archival Neutral',
      purchasePrice: validPrice,
      wearCount: canReportLongTermWear(draft.status) ? 0 : 0,
      sourceUrl: cleanSourceUrl || cleanAffiliateUrl,
      affiliateUrl: cleanAffiliateUrl || cleanSourceUrl,
      provenance: draft.provenance.trim() || undefined,
      aestheticTags: mergedTags.length > 0 ? mergedTags : undefined,
      placeholderStatus: hasEvidencePhoto ? 'user_evidence' : 'omni_default',
      sourcingHistory:
        draft.status === 'considering'
          ? {
              consideredAt: nowIso,
              sourceChannel:
                draft.provenance.trim() ||
                (cleanSourceUrl ? `Imported from ${new URL(cleanSourceUrl).hostname.replace(/^www\./, '')}` : 'Batch imported into Thimble'),
              receiptVerified: false,
            }
          : undefined,
      observations: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    produced.push(hydrateWardrobeItemLedger(baseItem, sequenceIndex));
  }

  return produced;
}

export function buildBatchCapsuleFromItems(params: {
  title: string;
  theme?: string;
  items: WardrobeItem[];
  nowIso?: string;
}): WardrobeCapsule {
  const nowIso = params.nowIso || new Date().toISOString();
  const cleanTitle = params.title.trim() || 'Batch Imported Capsule';
  return {
    id: `capsule_${crypto.randomUUID()}`,
    starTag: formatStarTag(cleanTitle),
    title: cleanTitle,
    theme:
      params.theme?.trim() ||
      `Batch import of ${params.items.length} archival piece${params.items.length === 1 ? '' : 's'}`,
    purpose: 'creative_project',
    visibility: 'private',
    itemIds: params.items.map((item) => item.id),
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

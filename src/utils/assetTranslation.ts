/**
 * MIMI::YOU — Canonical Asset Translation Engine & Semantic Register
 *
 * Shared site-wide contract (asset-translation-v1) enabling authorized canonical
 * assets across Pocket, Ascension Pile/Drawer, Psyche (authored persona/identity),
 * Specimen Cabinet, Wardrobe, and Editions to participate in:
 *   1. Reproduction   (Direct original placement — zero AI generation)
 *   2. Translation    (Reference-conditioned generation via native multimodal visual inputs)
 *   3. Interpretation (Conceptual/semantic conditioning without claiming visual likeness)
 *
 * All human-readable Reference Passports, canonical JSON objects, and optional
 * JSON-LD semantic graphs derive strictly from the same validated canonical source record.
 */

import {
  Accession,
  AscensionReferenceCategory,
  BrandLikenessOverlayConfig,
  PlateReference,
  PocketItem,
  SpecimenKind,
  SpecimenSourceChamber,
  TailorStudioGuideConfig,
  TranslationMode,
  TreatmentRecipe,
  VisualReferenceRole,
  WardrobeItem,
} from '../types';
import {
  getLocalDolls,
  getLocalPocket,
  getLocalSpecimens,
} from '../services/localArchive';
import {
  getIndexedWardrobeItems,
  toSpecimenHandle,
} from './referenceCompiler';
import { buildDefaultAccessions } from './editorialIntelligence';
import { compileTailorGuidePromptBlocks } from './zineLogic';
import { buildBrandLikenessDirective, resolveBrandLikenessOverlay } from './brandLikeness';

export type CanonicalSourceCollection =
  | 'pocket'
  | 'ascension_pile'
  | 'psyche'
  | 'specimen_cabinet'
  | 'wardrobe'
  | 'darkroom'
  | 'proscenium'
  | 'edit'
  | 'edition_archive';

export type AscensionReferenceState =
  | 'available'
  | 'selected'
  | 'resolved'
  | 'active_for_generation'
  | 'attached_inactive'
  | 'unavailable'
  | 'unauthorized'
  | 'unsupported_by_provider';

export type ProviderTranslationStatus =
  | 'native_visual_input'
  | 'direct_reproduction_no_ai'
  | 'text_only_interpretation'
  | 'fallback_text_only_disclosed'
  | 'blocked_unauthorized'
  | 'blocked_unavailable'
  | 'unsupported_by_provider';

export interface CanonicalAssetPermissions {
  allowReference: boolean;
  allowGeneration: boolean;
  allowPublication: boolean;
  visibility: 'private' | 'unlisted' | 'public';
}

export interface CanonicalAssetRef {
  objectId: string;
  assetId: string;
  sourceCollection: CanonicalSourceCollection;
  sourceChamber: SpecimenSourceChamber;
  sourceRevision: string | number;
  handle: string;
  title: string;
  assetCategory: string;
  kind: SpecimenKind;
  mediaUrl?: string;
  hasRealVisualMedia: boolean;
  mediaType?: string;
  ownership: 'user_owned' | 'reference' | 'institutional_seed' | 'demonstration';
  permissions: CanonicalAssetPermissions;
  provenanceSummary: string;
  suggestedRole: VisualReferenceRole;
  suggestedCategory: AscensionReferenceCategory;
  aestheticAttributes: {
    summary: string;
    visualDescriptors: string[];
    palette: string[];
    styleTags: string[];
    materialNotes?: string;
  };
}

export interface AscensionReferenceSelection {
  selectionId: string;
  objectId: string;
  assetId: string;
  sourceCollection: CanonicalSourceCollection;
  sourceRevision?: string | number;
  handle: string;
  title: string;
  role: VisualReferenceRole;
  roleAssignmentOrigin: 'explicit' | 'suggested';
  referenceCategory: AscensionReferenceCategory;
  activeForGeneration: boolean;
  destination: 'zine_image_plate' | 'studio_composer' | 'darkroom' | 'project';
  preserveDirectives: string[];
  excludeDirectives: string[];
  addedAt: string;
  updatedAt: string;
}

export interface ReferencePassport {
  passportId: string;
  source: {
    collection: CanonicalSourceCollection;
    collectionLabel: string;
    canonicalObjectId: string;
    assetId: string;
    revision: string | number;
    handle: string;
    title: string;
    ownership: CanonicalAssetRef['ownership'];
  };
  conditioning: {
    referenceCategory: AscensionReferenceCategory;
    intendedRole: VisualReferenceRole;
    intendedRoleLabel: string;
    roleAssignmentOrigin: 'explicit' | 'suggested';
    activeForGeneration: boolean;
    translationMode: TranslationMode;
    referenceState: AscensionReferenceState;
  };
  contributedAttributes: {
    summary: string;
    visualDescriptors: string[];
    palette: string[];
    styleTags: string[];
    materialNotes?: string;
    extractedIntelligenceDimensions: string[];
  };
  directives: {
    preserve: string[];
    exclude: string[];
  };
  destination: {
    targetType: string;
    editionId?: string;
    plateId?: string;
    generationPurpose: string;
  };
  governance: {
    visibility: CanonicalAssetPermissions['visibility'];
    allowReference: boolean;
    allowGeneration: boolean;
    allowPublication: boolean;
    provenanceSummary: string;
    permissionState:
      | 'authorized'
      | 'private_workspace_only'
      | 'unauthorized_for_generation'
      | 'unavailable_media';
  };
  providerTranslation: {
    status: ProviderTranslationStatus;
    nativeVisualInputSupported: boolean;
    nativeWeightingSupported: boolean;
    loraLikenessGuaranteed: boolean;
    modelTarget: string;
    disclosureNote: string;
  };
  canonicalJson: Record<string, any>;
  jsonLd: Record<string, any>;
}

export interface DerivativeLineageRecord {
  '@context': {
    prov: string;
    mimi: string;
  };
  '@type': ['mimi:DerivedVisualArtifact', 'prov:Entity'];
  derivativeIdentifier: string;
  destinationIdentifier: string;
  translationMode: TranslationMode;
  outputRelationship:
    | 'DirectAssetPlacement'
    | 'GeneratedDerivative'
    | 'ConceptuallyDerivedArtifact';
  'prov:wasDerivedFrom': Array<{
    canonicalSourceIdentifier: string;
    sourceAssetIdentifier: string;
    sourceCollection: CanonicalSourceCollection;
    sourceRevision: string | number;
    handle: string;
    referenceRole: VisualReferenceRole;
    transmittedAsVisualInput: boolean;
  }>;
  'prov:wasGeneratedBy': {
    activityType: 'reproduction' | 'translation' | 'interpretation';
    generationProvider: string | null;
    providerTranslationStatus: ProviderTranslationStatus;
    generationTimestamp: string;
    userDirective?: string;
    treatmentIdentifier?: string | null;
    treatmentRevision?: string | number | null;
    appliedIntelligenceSources: string[];
    fallbackDisclosed: boolean;
  };
  'prov:used': string[];
  'prov:wasRevisionOf'?: string | null;
  disclosureScope: 'private_workspace' | 'public_authorized';
  sourceVisibilityPreserved: true;
  automaticPublication: false;
}

export interface ProviderCapabilityEntry {
  modelId: string;
  endpoint: string;
  nativeVisualReferenceInput: boolean;
  multiImageConditioning: boolean;
  maxRecommendedVisualRefs: number;
  nativeNumericWeighting: boolean;
  loraOrSubjectTraining: boolean;
  supportedInputFormats: string[];
  externalHttpUrlFetch: 'unsupported_ssrf_blocked';
  notes: string;
}

export const VISUAL_REFERENCE_ROLES: ReadonlyArray<{
  key: VisualReferenceRole;
  label: string;
  category: AscensionReferenceCategory;
  description: string;
}> = [
  {
    key: 'image',
    label: 'Image Ref',
    category: 'visual',
    description: 'General source image used directly for supported visual conditioning.',
  },
  {
    key: 'object',
    label: 'Object Ref',
    category: 'visual',
    description: 'Preserve or reinterpret recognizable properties of a specific object or product.',
  },
  {
    key: 'garment',
    label: 'Garment Ref',
    category: 'material',
    description: 'Inform garment identity, silhouette, textile construction, or editorial styling.',
  },
  {
    key: 'material',
    label: 'Material Ref',
    category: 'material',
    description: 'Inform texture, substrate, surface finish, and tactile characteristics.',
  },
  {
    key: 'composition',
    label: 'Composition Ref',
    category: 'compositional',
    description: 'Inform framing, arrangement, scale, perspective, and spatial relationships.',
  },
  {
    key: 'style',
    label: 'Style Ref',
    category: 'conceptual',
    description: 'Inform visual language and atmosphere without requiring object likeness.',
  },
  {
    key: 'palette',
    label: 'Palette Ref',
    category: 'chromatic',
    description: 'Inform chromatic relationships and tonal direction.',
  },
  {
    key: 'editorial',
    label: 'Editorial Ref',
    category: 'compositional',
    description: 'Inform editorial presentation, publication language, or visual sequencing.',
  },
  {
    key: 'brand',
    label: 'Brand Ref',
    category: 'identity',
    description: 'Authorized visual brand asset informing house identity, graphic motifs, or insignia.',
  },
  {
    key: 'character',
    label: 'Character Ref',
    category: 'identity',
    description: 'Psyche / persona / character continuity reference (distinct from mere visual likeness).',
  },
];

export const ASCENSION_REFERENCE_CATEGORIES: ReadonlyArray<{
  key: AscensionReferenceCategory;
  label: string;
}> = [
  { key: 'visual', label: 'Visual' },
  { key: 'material', label: 'Material' },
  { key: 'conceptual', label: 'Conceptual' },
  { key: 'chromatic', label: 'Chromatic' },
  { key: 'compositional', label: 'Compositional' },
  { key: 'identity', label: 'Identity / Psyche' },
];

export const SOURCE_COLLECTION_LABELS: Record<CanonicalSourceCollection, string> = {
  pocket: 'The Pocket',
  ascension_pile: 'Ascension Pile',
  psyche: 'Psyche / Persona',
  specimen_cabinet: 'Specimen Cabinet',
  wardrobe: 'The Wardrobe',
  darkroom: 'Darkroom',
  proscenium: 'Proscenium',
  edit: 'The Edit',
  edition_archive: 'Edition Archive',
};

export function getVisualReferenceRoleMeta(role: VisualReferenceRole) {
  return (
    VISUAL_REFERENCE_ROLES.find((r) => r.key === role) || VISUAL_REFERENCE_ROLES[0]
  );
}

/**
 * Distinguishes real photographic/raster/asset media from synthetic SVG fallback cards
 * or missing/unresolvable placeholders.
 */
export function isRealVisualMediaUrl(url?: string | null): boolean {
  const trimmed = String(url || '').trim();
  if (!trimmed) return false;
  // Synthetic SVG cards generated by createEditorialSvgDataUri or OMNI defaults are NOT real visual inputs
  if (/^data:image\/svg\+xml/i.test(trimmed)) return false;
  if (/^blob:/i.test(trimmed)) return false;
  if (/^data:image\/(png|jpeg|jpg|webp|gif|avif);base64,/i.test(trimmed)) return true;
  if (trimmed.startsWith('/assets/')) return true;
  if (/^https?:\/\//i.test(trimmed)) return true;
  return false;
}

/**
 * Checks whether a media URL can be directly transmitted as native inlineData by the
 * server-side Gemini adapter without triggering SSRF (only data URIs or confined /assets/ files).
 */
export function isServerResolvableVisualInput(url?: string | null): boolean {
  const trimmed = String(url || '').trim();
  if (!trimmed) return false;
  if (/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(trimmed)) return true;
  if (trimmed.startsWith('/assets/') && !trimmed.includes('..')) return true;
  return false;
}

export function getProviderCapabilityMatrix(): ProviderCapabilityEntry[] {
  return [
    {
      modelId: 'gemini-nano-banana-2.1',
      endpoint: '/api/gemini/generate-image & /api/zines/:zineId/plates/:plateId/regenerate-image',
      nativeVisualReferenceInput: true,
      multiImageConditioning: true,
      maxRecommendedVisualRefs: 4,
      nativeNumericWeighting: false,
      loraOrSubjectTraining: false,
      supportedInputFormats: ['data:image/png;base64', 'data:image/jpeg;base64', 'data:image/webp;base64', '/assets/*'],
      externalHttpUrlFetch: 'unsupported_ssrf_blocked',
      notes:
        'Supports native multimodal inlineData conditioning alongside structured role directives. Reference emphasis is prompt-steered; native numeric weight parameters and LoRA likeness guarantees are not supported.',
    },
    {
      modelId: 'gemini-3.1-flash-lite-image',
      endpoint: '/api/gemini/generate-image & /api/gemini/edit-image',
      nativeVisualReferenceInput: true,
      multiImageConditioning: true,
      maxRecommendedVisualRefs: 4,
      nativeNumericWeighting: false,
      loraOrSubjectTraining: false,
      supportedInputFormats: ['data:image/png;base64', 'data:image/jpeg;base64', 'data:image/webp;base64', '/assets/*'],
      externalHttpUrlFetch: 'unsupported_ssrf_blocked',
      notes:
        'Fast managed fallback supporting native multimodal inlineData visual conditioning (1K standard framing).',
    },
    {
      modelId: 'gemini-3-pro-image',
      endpoint: '/api/gemini/generate-image (studioQuality / 2K / 4K)',
      nativeVisualReferenceInput: true,
      multiImageConditioning: true,
      maxRecommendedVisualRefs: 4,
      nativeNumericWeighting: false,
      loraOrSubjectTraining: false,
      supportedInputFormats: ['data:image/png;base64', 'data:image/jpeg;base64', 'data:image/webp;base64', '/assets/*'],
      externalHttpUrlFetch: 'unsupported_ssrf_blocked',
      notes:
        'High-resolution studio image synthesis with native multimodal inlineData visual inputs.',
    },
  ];
}

/**
 * Resolves a Pocket item into a CanonicalAssetRef without duplicating the underlying Pocket record.
 */
export function resolvePocketAsset(item: PocketItem): CanonicalAssetRef {
  const mediaUrl =
    item.content.imageUrl ||
    item.content.coverImageUrl ||
    item.content.posterImageUrl ||
    undefined;
  const hasRealVisualMedia = isRealVisualMediaUrl(mediaUrl);
  const title =
    item.content.plateHeadline ||
    item.content.fileName ||
    item.content.zineTitle ||
    item.content.scriptHeadline ||
    item.content.prompt?.slice(0, 64) ||
    item.content.omenText?.slice(0, 64) ||
    `Pocket ${item.type} (${item.id.slice(-6)})`;

  const handle = toSpecimenHandle(title);
  const suggestedRole: VisualReferenceRole =
    item.type === 'palette'
      ? 'palette'
      : item.type === 'saved_plate' || item.type === 'zine_card'
      ? 'editorial'
      : hasRealVisualMedia
      ? 'image'
      : 'style';
  const suggestedCategory: AscensionReferenceCategory =
    item.type === 'palette'
      ? 'chromatic'
      : item.type === 'saved_plate' || item.type === 'zine_card'
      ? 'compositional'
      : hasRealVisualMedia
      ? 'visual'
      : 'conceptual';

  const isArchived = Boolean(item.archived);
  const isRejected = item.approvalState === 'rejected';

  return {
    objectId: item.id,
    assetId: `${item.id}:media`,
    sourceCollection: 'pocket',
    sourceChamber: 'pocket',
    sourceRevision: item.savedAt || 1,
    handle,
    title,
    assetCategory:
      item.type === 'saved_plate'
        ? 'EditorialPlate'
        : item.type === 'image'
        ? 'Photograph'
        : item.type === 'video'
        ? 'VideoSpecimen'
        : item.type === 'audio'
        ? 'AudioSpecimen'
        : item.type === 'file'
        ? 'DocumentSpecimen'
        : item.type === 'palette'
        ? 'ChromaticStudy'
        : 'SavedArtifact',
    kind:
      item.type === 'palette'
        ? 'palette'
        : item.type === 'image' || item.type === 'saved_plate' || item.type === 'video'
        ? 'artwork'
        : 'concept',
    mediaUrl,
    hasRealVisualMedia,
    mediaType:
      item.content.mimeType ||
      (mediaUrl?.startsWith('data:image/jpeg')
        ? 'image/jpeg'
        : mediaUrl?.startsWith('data:image/webp')
        ? 'image/webp'
        : mediaUrl
        ? 'image/png'
        : undefined),
    ownership:
      item.source === 'curatorial_salon' ||
      item.source === 'obsidian_mirror' ||
      item.source === 'user_upload'
        ? 'user_owned'
        : item.source
        ? 'reference'
        : 'user_owned',
    permissions: {
      allowReference: !isArchived && !isRejected,
      allowGeneration: !isArchived && !isRejected,
      // Pocket items remain private by default and are never auto-published
      allowPublication: false,
      visibility: 'private',
    },
    provenanceSummary: `Pocket artifact (${item.type}${item.source ? ` · ${item.source}` : ''}) · Saved ${new Date(
      item.savedAt || Date.now()
    ).toISOString().split('T')[0]}`,
    suggestedRole,
    suggestedCategory,
    aestheticAttributes: {
      summary:
        item.content.prompt ||
        item.content.scriptBody ||
        item.content.omenText ||
        item.content.colorTheory ||
        `Canonical Pocket ${item.type}: ${title}`,
      visualDescriptors: [
        title,
        item.content.prompt || '',
        item.content.zineArchetype || '',
        ...(item.content.emotions || []),
      ].filter(Boolean),
      palette: item.content.colors || [],
      styleTags: ['pocket', item.type, item.content.zineTone || ''].filter(Boolean) as string[],
    },
  };
}

export function resolveAccessionAsset(acc: Accession): CanonicalAssetRef {
  const hasRealVisualMedia = isRealVisualMediaUrl(acc.mediaUrl);
  const roleMap: Record<string, VisualReferenceRole> = {
    subject: 'object',
    cover_candidate: 'editorial',
    evidence: 'material',
    inspiration: 'style',
  };
  const suggestedRole = roleMap[acc.role] || 'image';
  return {
    objectId: acc.id,
    assetId: `${acc.id}:media`,
    sourceCollection: 'ascension_pile',
    sourceChamber: 'cabinet',
    sourceRevision: acc.accessionCode || 1,
    handle: toSpecimenHandle(acc.title),
    title: acc.title,
    assetCategory: acc.mediaType === 'image' ? 'ArchivalAccession' : 'AccessionRecord',
    kind: acc.sourceKind === 'wardrobe' ? 'garment' : 'object',
    mediaUrl: acc.mediaUrl,
    hasRealVisualMedia,
    mediaType: acc.mimeType || 'image/jpeg',
    ownership: acc.id.startsWith('acc_seed_') ? 'institutional_seed' : 'user_owned',
    permissions: {
      allowReference: Boolean(acc.permissions?.analyze ?? true),
      allowGeneration: Boolean(acc.permissions?.transform ?? false),
      allowPublication: Boolean(acc.permissions?.publish ?? false),
      visibility: acc.permissions?.publish ? 'public' : 'private',
    },
    provenanceSummary: `Ascension Pile ${acc.accessionCode} (${acc.sourceKind})`,
    suggestedRole,
    suggestedCategory: suggestedRole === 'material' ? 'material' : 'visual',
    aestheticAttributes: {
      summary: acc.subtitle || `Ascension reference ${acc.accessionCode}: ${acc.title}`,
      visualDescriptors: [acc.title, acc.subtitle || '', acc.starTag || ''].filter(Boolean),
      palette: [],
      styleTags: ['ascension_pile', acc.sourceKind, acc.role].filter(Boolean),
    },
  };
}

export function resolveWardrobeCanonicalAsset(item: WardrobeItem): CanonicalAssetRef {
  const hasRealVisualMedia = isRealVisualMediaUrl(item.imageUrl);
  return {
    objectId: item.id,
    assetId: `${item.id}:primary`,
    sourceCollection: 'wardrobe',
    sourceChamber: 'wardrobe',
    sourceRevision: item.version || 1,
    handle: toSpecimenHandle(item.title),
    title: `${item.title} (${item.brandOrMaker})`,
    assetCategory: item.category === 'Objects & Accessories' ? 'ProductImage' : 'Garment',
    kind: item.category === 'Objects & Accessories' ? 'object' : 'garment',
    mediaUrl: item.imageUrl,
    hasRealVisualMedia,
    mediaType: item.assetMimeType || (hasRealVisualMedia ? 'image/jpeg' : 'image/svg+xml'),
    ownership: item.isDemoRecord ? 'demonstration' : 'user_owned',
    permissions: {
      allowReference: true,
      allowGeneration: item.generationAuthorized ?? true,
      allowPublication: Boolean(item.publicationAuthorized || item.visibility === 'public'),
      visibility: item.visibility === 'public' ? 'public' : 'private',
    },
    provenanceSummary: `${item.isDemoRecord ? 'Demonstration Wardrobe Specimen' : 'Wardrobe Archive'} · ${item.brandOrMaker}`,
    suggestedRole: item.category === 'Objects & Accessories' ? 'object' : 'garment',
    suggestedCategory: 'material',
    aestheticAttributes: {
      summary: `${item.brandOrMaker} ${item.title}. Material: ${item.materials}. Silhouette: ${item.silhouette}.`,
      visualDescriptors: [item.title, item.materials, item.silhouette, item.color, item.brandOrMaker].filter(Boolean),
      palette: [item.color].filter(Boolean),
      styleTags: ['wardrobe', item.category.toLowerCase(), item.color.toLowerCase()].filter(Boolean),
      materialNotes: item.materials,
    },
  };
}

/**
 * Lists all eligible canonical assets across Pocket, Ascension Pile, Psyche (authored persona/character),
 * Specimen Cabinet, and Wardrobe without duplicating underlying records.
 */
export function listEligibleCanonicalAssets(uid: string = 'ghost_user'): CanonicalAssetRef[] {
  const results: CanonicalAssetRef[] = [];
  const seen = new Set<string>();

  const pushUnique = (ref: CanonicalAssetRef) => {
    const key = `${ref.sourceCollection}:${ref.objectId}`;
    if (seen.has(key)) return;
    seen.add(key);
    results.push(ref);
  };

  // 1. Pocket (Primary Vertical Slice I source)
  for (const pkt of getLocalPocket(uid)) {
    pushUnique(resolvePocketAsset(pkt));
  }

  // 2. Ascension Pile (existing Ascension Ledger / default accessions)
  for (const acc of buildDefaultAccessions()) {
    pushUnique(resolveAccessionAsset(acc));
  }

  // 3. Psyche (Authored conceptual identity / persona / character records — distinct from visual likeness)
  for (const doll of getLocalDolls(uid)) {
    const mediaUrl = doll.canonicalPortraitUrl || undefined;
    pushUnique({
      objectId: doll.id,
      assetId: `${doll.id}:portrait`,
      sourceCollection: 'psyche',
      sourceChamber: 'cabinet',
      sourceRevision: doll.updatedAt || doll.createdAt || 1,
      handle: doll.aliases?.[0] || toSpecimenHandle(doll.name),
      title: doll.name,
      assetCategory: 'PersonaReference',
      kind: 'character',
      mediaUrl,
      hasRealVisualMedia: isRealVisualMediaUrl(mediaUrl),
      mediaType: mediaUrl ? 'image/png' : undefined,
      ownership: 'user_owned',
      permissions: {
        allowReference: true,
        allowGeneration: doll.passport?.usagePermissions?.allowImageGeneration ?? true,
        allowPublication: Boolean(doll.passport?.usagePermissions?.allowPublication ?? false),
        visibility: 'private',
      },
      provenanceSummary: 'Psyche authored conceptual identity / persona record',
      suggestedRole: 'character',
      suggestedCategory: 'identity',
      aestheticAttributes: {
        summary: doll.narrativeDossier || 'Authored conceptual persona and symbolic identity.',
        visualDescriptors: doll.appearanceTraits || [doll.name],
        palette: [],
        styleTags: ['psyche', 'identity', 'persona'],
      },
    });
  }

  // 4. Specimen Cabinet
  for (const spec of getLocalSpecimens(uid)) {
    const mediaUrl = spec.imageUrl || spec.dataUrl || spec.previewSvgUrl || undefined;
    const catLower = (spec.category || '').toLowerCase();
    const suggestedRole: VisualReferenceRole =
      catLower === 'material' || catLower === 'texture'
        ? 'material'
        : catLower === 'palette'
        ? 'palette'
        : catLower === 'garment'
        ? 'garment'
        : 'object';
    pushUnique({
      objectId: spec.id,
      assetId: `${spec.id}:specimen`,
      sourceCollection: 'specimen_cabinet',
      sourceChamber: 'cabinet',
      sourceRevision: spec.updatedAt || spec.createdAt || 1,
      handle: toSpecimenHandle(spec.title),
      title: spec.title,
      assetCategory: 'MaterialSample',
      kind:
        catLower === 'material' || catLower === 'texture'
          ? 'texture'
          : catLower === 'palette'
          ? 'palette'
          : 'object',
      mediaUrl,
      hasRealVisualMedia: isRealVisualMediaUrl(mediaUrl),
      mediaType: mediaUrl ? 'image/png' : undefined,
      ownership: 'user_owned',
      permissions: {
        allowReference: true,
        allowGeneration: spec.passport?.usagePermissions?.allowImageGeneration ?? true,
        allowPublication: false,
        visibility: 'private',
      },
      provenanceSummary: `Specimen Cabinet (${spec.category || 'Specimen'})`,
      suggestedRole,
      suggestedCategory: suggestedRole === 'material' ? 'material' : 'visual',
      aestheticAttributes: {
        summary: spec.description || spec.notes || `${spec.title} (${spec.category})`,
        visualDescriptors: [spec.title, spec.category, ...(spec.tags || [])].filter(Boolean),
        palette: [],
        styleTags: spec.tags || [catLower || 'specimen'],
      },
    });
  }

  // 5. Wardrobe
  for (const item of getIndexedWardrobeItems()) {
    pushUnique(resolveWardrobeCanonicalAsset(item));
  }

  return results;
}

export function resolveCanonicalAssetById(
  objectId: string,
  uid: string = 'ghost_user',
  sourceCollection?: CanonicalSourceCollection
): CanonicalAssetRef | null {
  const all = listEligibleCanonicalAssets(uid);
  if (sourceCollection) {
    const exact = all.find(
      (a) => a.objectId === objectId && a.sourceCollection === sourceCollection
    );
    if (exact) return exact;
  }
  return all.find((a) => a.objectId === objectId) || null;
}

// -----------------------------------------------------------------------------
// Ascension Drawer Selection Store (References canonical IDs; never duplicates)
// -----------------------------------------------------------------------------

const ASCENSION_STORAGE_PREFIX = 'mimi_ascension_drawer_v1_';

function getAscensionStorageKey(uid: string): string {
  return `${ASCENSION_STORAGE_PREFIX}${uid || 'ghost_user'}`;
}

export function getAscensionDrawerSelections(
  uid: string = 'ghost_user'
): AscensionReferenceSelection[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(getAscensionStorageKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveAscensionDrawerSelections(
  uid: string = 'ghost_user',
  selections: AscensionReferenceSelection[]
): AscensionReferenceSelection[] {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(
        getAscensionStorageKey(uid),
        JSON.stringify(selections)
      );
    } catch {}
  }
  return selections;
}

/**
 * Adds or updates a canonical reference in the Ascension Drawer without duplicating
 * the underlying source record. Newly added items default to attached (activeForGeneration: false
 * unless explicitly requested) so items are never silently activated without intent.
 */
export function upsertAscensionSelection(
  uid: string,
  asset: CanonicalAssetRef,
  options: {
    role?: VisualReferenceRole;
    roleAssignmentOrigin?: 'explicit' | 'suggested';
    referenceCategory?: AscensionReferenceCategory;
    activeForGeneration?: boolean;
    destination?: AscensionReferenceSelection['destination'];
    preserveDirectives?: string[];
    excludeDirectives?: string[];
  } = {}
): AscensionReferenceSelection[] {
  const current = getAscensionDrawerSelections(uid);
  const now = new Date().toISOString();
  const existingIdx = current.findIndex(
    (s) =>
      s.objectId === asset.objectId &&
      s.sourceCollection === asset.sourceCollection
  );

  const chosenRole = options.role || asset.suggestedRole;
  const roleMeta = getVisualReferenceRoleMeta(chosenRole);

  if (existingIdx >= 0) {
    const prev = current[existingIdx];
    const updated: AscensionReferenceSelection = {
      ...prev,
      title: asset.title,
      handle: asset.handle,
      sourceRevision: asset.sourceRevision,
      role: options.role || prev.role,
      roleAssignmentOrigin:
        options.roleAssignmentOrigin ||
        (options.role ? 'explicit' : prev.roleAssignmentOrigin),
      referenceCategory: options.referenceCategory || prev.referenceCategory,
      activeForGeneration:
        typeof options.activeForGeneration === 'boolean'
          ? options.activeForGeneration
          : prev.activeForGeneration,
      destination: options.destination || prev.destination,
      preserveDirectives: options.preserveDirectives ?? prev.preserveDirectives,
      excludeDirectives: options.excludeDirectives ?? prev.excludeDirectives,
      updatedAt: now,
    };
    const next = [...current];
    next[existingIdx] = updated;
    return saveAscensionDrawerSelections(uid, next);
  }

  const created: AscensionReferenceSelection = {
    selectionId: `asc_sel_${asset.sourceCollection}_${asset.objectId}`,
    objectId: asset.objectId,
    assetId: asset.assetId,
    sourceCollection: asset.sourceCollection,
    sourceRevision: asset.sourceRevision,
    handle: asset.handle,
    title: asset.title,
    role: chosenRole,
    roleAssignmentOrigin:
      options.roleAssignmentOrigin || (options.role ? 'explicit' : 'suggested'),
    referenceCategory: options.referenceCategory || roleMeta.category,
    activeForGeneration: options.activeForGeneration ?? false,
    destination: options.destination || 'zine_image_plate',
    preserveDirectives: options.preserveDirectives || [
      `Preserve canonical ${roleMeta.label.toLowerCase()} attributes`,
    ],
    excludeDirectives: options.excludeDirectives || [
      'ui_elements',
      'screenshots',
      'watermarks',
    ],
    addedAt: now,
    updatedAt: now,
  };

  return saveAscensionDrawerSelections(uid, [created, ...current]);
}

/**
 * Removes a reference relationship from the Ascension Drawer without deleting
 * or mutating the underlying canonical source record.
 */
export function removeAscensionSelection(
  uid: string,
  objectId: string,
  sourceCollection?: CanonicalSourceCollection
): AscensionReferenceSelection[] {
  const current = getAscensionDrawerSelections(uid);
  const next = current.filter((s) =>
    sourceCollection
      ? !(s.objectId === objectId && s.sourceCollection === sourceCollection)
      : s.objectId !== objectId
  );
  return saveAscensionDrawerSelections(uid, next);
}

/**
 * Converts an Ascension selection + resolved canonical asset into a PlateReference
 * compatible with StructuredPlateEditorModal and ZinePage persistence.
 */
export function toPlateReferenceFromCanonical(
  asset: CanonicalAssetRef,
  selection?: Partial<AscensionReferenceSelection>
): PlateReference {
  const role = selection?.role || asset.suggestedRole;
  const roleMeta = getVisualReferenceRoleMeta(role);
  const usage: PlateReference['usage'] =
    role === 'palette' || role === 'style'
      ? ['image', 'style']
      : ['image', 'text', 'style'];

  return {
    specimenId: asset.objectId,
    assetId: asset.assetId,
    handle: asset.handle,
    displayName: asset.title,
    kind: asset.kind,
    sourceChamber: asset.sourceChamber,
    sourceCollection: asset.sourceCollection,
    sourceRevision: asset.sourceRevision,
    thumbnailUrl: asset.mediaUrl,
    usage,
    strength: 'balanced',
    translationRole: role,
    roleAssignmentOrigin: selection?.roleAssignmentOrigin || 'explicit',
    referenceCategory: selection?.referenceCategory || roleMeta.category,
    activeForGeneration: selection?.activeForGeneration ?? true,
    preserveDirectives: selection?.preserveDirectives || [
      `Preserve canonical ${roleMeta.label.toLowerCase()} properties`,
    ],
    excludeDirectives: selection?.excludeDirectives || [
      'ui_elements',
      'screenshots',
      'browser_chrome',
    ],
    allowGeneration: asset.permissions.allowGeneration,
    allowPublication: asset.permissions.allowPublication,
    visibility: asset.permissions.visibility,
  };
}

// -----------------------------------------------------------------------------
// Semantic Register: Reference Passport Builder (Human + JSON + Optional JSON-LD)
// -----------------------------------------------------------------------------

export function evaluateReferenceProviderStatus(params: {
  asset: CanonicalAssetRef | null;
  translationMode: TranslationMode;
  allowFallbackToInterpretation?: boolean;
}): {
  status: ProviderTranslationStatus;
  referenceState: AscensionReferenceState;
  nativeVisualInputSupported: boolean;
  disclosureNote: string;
} {
  const { asset, translationMode, allowFallbackToInterpretation } = params;
  if (!asset) {
    return {
      status: 'blocked_unavailable',
      referenceState: 'unavailable',
      nativeVisualInputSupported: false,
      disclosureNote:
        'Canonical source record could not be resolved; reference cannot be transmitted to generation providers.',
    };
  }

  if (translationMode === 'reproduction') {
    if (!asset.hasRealVisualMedia || !asset.mediaUrl) {
      return {
        status: 'blocked_unavailable',
        referenceState: 'unavailable',
        nativeVisualInputSupported: false,
        disclosureNote:
          'Direct Reproduction requires an actual source image; no generative request will be triggered.',
      };
    }
    if (!asset.permissions.allowReference) {
      return {
        status: 'blocked_unauthorized',
        referenceState: 'unauthorized',
        nativeVisualInputSupported: false,
        disclosureNote:
          'Source asset is archived or unauthorized for editorial placement.',
      };
    }
    return {
      status: 'direct_reproduction_no_ai',
      referenceState: 'resolved',
      nativeVisualInputSupported: true,
      disclosureNote:
        'Direct Reproduction: original canonical source asset will be placed without invoking an AI generation model.',
    };
  }

  if (!asset.permissions.allowGeneration) {
    return {
      status: 'blocked_unauthorized',
      referenceState: 'unauthorized',
      nativeVisualInputSupported: false,
      disclosureNote:
        'Generation permission is disabled on this canonical source record; it will not be transmitted to providers.',
    };
  }

  if (translationMode === 'interpretation') {
    return {
      status: 'text_only_interpretation',
      referenceState: 'active_for_generation',
      nativeVisualInputSupported: false,
      disclosureNote:
        'Conceptual Interpretation mode: extracted aesthetic, chromatic, and semantic attributes guide text conditioning without transmitting visual likeness.',
    };
  }

  // Translation Mode: requires actual server-resolvable visual media
  if (!asset.hasRealVisualMedia || !asset.mediaUrl) {
    if (allowFallbackToInterpretation) {
      return {
        status: 'fallback_text_only_disclosed',
        referenceState: 'unsupported_by_provider',
        nativeVisualInputSupported: false,
        disclosureNote:
          'Disclosed text-only fallback approved: source lacks a raster visual asset, so extracted descriptors are used instead of native visual input.',
      };
    }
    return {
      status: 'blocked_unavailable',
      referenceState: 'unavailable',
      nativeVisualInputSupported: false,
      disclosureNote:
        'Reference-conditioned Translation requires a real source image. Switch to Interpretation or approve explicit text-only fallback.',
    };
  }

  if (!isServerResolvableVisualInput(asset.mediaUrl)) {
    if (allowFallbackToInterpretation) {
      return {
        status: 'fallback_text_only_disclosed',
        referenceState: 'unsupported_by_provider',
        nativeVisualInputSupported: false,
        disclosureNote:
          'Disclosed text-only fallback approved: external remote URLs are not fetched server-side for provider inlineData; semantic attributes are used instead.',
      };
    }
    return {
      status: 'unsupported_by_provider',
      referenceState: 'unsupported_by_provider',
      nativeVisualInputSupported: false,
      disclosureNote:
        'Native visual transmission supports uploaded data URIs and local /assets/ media (external remote URLs are blocked server-side). Upload/save a local image or approve text-only Interpretation.',
    };
  }

  return {
    status: 'native_visual_input',
    referenceState: 'active_for_generation',
    nativeVisualInputSupported: true,
    disclosureNote:
      'Native multimodal visual conditioning: actual source image will be transmitted as inlineData alongside explicit role directives (prompt-steered emphasis; numeric weighting and LoRA training are not supported).',
  };
}

export function buildReferencePassport(params: {
  asset: CanonicalAssetRef;
  role: VisualReferenceRole;
  roleAssignmentOrigin?: 'explicit' | 'suggested';
  referenceCategory?: AscensionReferenceCategory;
  activeForGeneration?: boolean;
  translationMode?: TranslationMode;
  preserveDirectives?: string[];
  excludeDirectives?: string[];
  destinationType?: string;
  editionId?: string;
  plateId?: string;
  generationPurpose?: string;
  modelTarget?: string;
  allowFallbackToInterpretation?: boolean;
}): ReferencePassport {
  const roleMeta = getVisualReferenceRoleMeta(params.role);
  const translationMode = params.translationMode || 'translation';
  const activeForGeneration = params.activeForGeneration ?? true;
  const referenceCategory = params.referenceCategory || roleMeta.category;
  const roleAssignmentOrigin = params.roleAssignmentOrigin || 'explicit';
  const modelTarget =
    translationMode === 'reproduction'
      ? 'none (direct placement)'
      : params.modelTarget || 'gemini-nano-banana-2.1';

  const providerEval = evaluateReferenceProviderStatus({
    asset: params.asset,
    translationMode,
    allowFallbackToInterpretation: params.allowFallbackToInterpretation,
  });

  const referenceState: AscensionReferenceState = !activeForGeneration
    ? 'attached_inactive'
    : providerEval.referenceState;

  const permissionState: ReferencePassport['governance']['permissionState'] =
    !params.asset.permissions.allowGeneration && translationMode !== 'reproduction'
      ? 'unauthorized_for_generation'
      : !params.asset.hasRealVisualMedia && translationMode !== 'interpretation'
      ? 'unavailable_media'
      : params.asset.permissions.allowPublication
      ? 'authorized'
      : 'private_workspace_only';

  const preserve =
    params.preserveDirectives && params.preserveDirectives.length > 0
      ? params.preserveDirectives
      : [`Preserve ${roleMeta.label.toLowerCase()} qualities from @${params.asset.handle}`];

  const exclude =
    params.excludeDirectives && params.excludeDirectives.length > 0
      ? params.excludeDirectives
      : ['ui_elements', 'screenshots', 'browser_chrome', 'unrequested_watermarks'];

  const extractedIntelligenceDimensions: string[] = [];
  if (params.asset.aestheticAttributes.palette.length > 0) {
    extractedIntelligenceDimensions.push('Chromatic');
  }
  if (params.asset.aestheticAttributes.materialNotes) {
    extractedIntelligenceDimensions.push('Material');
  }
  if (params.asset.aestheticAttributes.visualDescriptors.length > 0) {
    extractedIntelligenceDimensions.push('Formal');
  }
  if (params.asset.aestheticAttributes.styleTags.length > 0) {
    extractedIntelligenceDimensions.push('Semiotic');
  }

  const passportId = `passport_${params.asset.sourceCollection}_${params.asset.objectId}_${params.role}`;

  const canonicalJson: Record<string, any> = {
    passportId,
    source: {
      collection: params.asset.sourceCollection,
      canonicalObjectId: params.asset.objectId,
      assetId: params.asset.assetId,
      revision: params.asset.sourceRevision,
      handle: params.asset.handle,
      title: params.asset.title,
      ownership: params.asset.ownership,
    },
    conditioning: {
      referenceCategory,
      intendedRole: params.role,
      roleAssignmentOrigin,
      activeForGeneration,
      translationMode,
      referenceState,
    },
    contributedAttributes: {
      summary: params.asset.aestheticAttributes.summary,
      visualDescriptors: params.asset.aestheticAttributes.visualDescriptors,
      palette: params.asset.aestheticAttributes.palette,
      styleTags: params.asset.aestheticAttributes.styleTags,
      ...(params.asset.aestheticAttributes.materialNotes
        ? { materialNotes: params.asset.aestheticAttributes.materialNotes }
        : {}),
      extractedIntelligenceDimensions,
    },
    directives: {
      preserve,
      exclude,
    },
    destination: {
      targetType: params.destinationType || 'ZineImagePlate',
      ...(params.editionId ? { editionId: params.editionId } : {}),
      ...(params.plateId ? { plateId: params.plateId } : {}),
      generationPurpose:
        params.generationPurpose ||
        (translationMode === 'reproduction'
          ? 'Direct canonical asset placement'
          : translationMode === 'translation'
          ? 'Reference-conditioned visual translation'
          : 'Conceptual aesthetic interpretation'),
    },
    governance: {
      visibility: params.asset.permissions.visibility,
      allowReference: params.asset.permissions.allowReference,
      allowGeneration: params.asset.permissions.allowGeneration,
      allowPublication: params.asset.permissions.allowPublication,
      permissionState,
      provenanceSummary: params.asset.provenanceSummary,
    },
    providerTranslation: {
      status: providerEval.status,
      nativeVisualInputSupported: providerEval.nativeVisualInputSupported,
      nativeWeightingSupported: false,
      loraLikenessGuaranteed: false,
      modelTarget,
      disclosureNote: providerEval.disclosureNote,
    },
  };

  const jsonLd: Record<string, any> = {
    '@context': {
      '@vocab': 'https://schema.org/',
      mimi: 'https://www.mimi.you/ns/',
      prov: 'http://www.w3.org/ns/prov#',
    },
    '@id': `https://www.mimi.you/passports/${encodeURIComponent(passportId)}`,
    '@type': ['mimi:ReferencePassport', 'prov:Entity'],
    name: params.asset.title,
    identifier: params.asset.objectId,
    'mimi:assetIdentifier': params.asset.assetId,
    'mimi:sourceCollection': params.asset.sourceCollection,
    'mimi:sourceRevision': params.asset.sourceRevision,
    'mimi:referenceCategory': referenceCategory,
    'mimi:referenceRole': params.role,
    'mimi:roleAssignmentOrigin': roleAssignmentOrigin,
    'mimi:translationMode': translationMode,
    'mimi:activeForGeneration': activeForGeneration,
    'mimi:destination': canonicalJson.destination,
    'mimi:permissionState': permissionState,
    'mimi:visibility': params.asset.permissions.visibility,
    'mimi:providerTranslationStatus': providerEval.status,
    'mimi:nativeVisualInputNote':
      'Semantic JSON-LD metadata only; native multimodal inlineData image parts carry actual visual conditioning when supported.',
    'prov:wasDerivedFrom': {
      '@id': `mimi:${params.asset.sourceCollection}/${encodeURIComponent(params.asset.objectId)}`,
      '@type': 'prov:Entity',
      name: params.asset.title,
    },
  };

  return {
    passportId,
    source: {
      collection: params.asset.sourceCollection,
      collectionLabel: SOURCE_COLLECTION_LABELS[params.asset.sourceCollection],
      canonicalObjectId: params.asset.objectId,
      assetId: params.asset.assetId,
      revision: params.asset.sourceRevision,
      handle: params.asset.handle,
      title: params.asset.title,
      ownership: params.asset.ownership,
    },
    conditioning: {
      referenceCategory,
      intendedRole: params.role,
      intendedRoleLabel: roleMeta.label,
      roleAssignmentOrigin,
      activeForGeneration,
      translationMode,
      referenceState,
    },
    contributedAttributes: {
      summary: params.asset.aestheticAttributes.summary,
      visualDescriptors: params.asset.aestheticAttributes.visualDescriptors,
      palette: params.asset.aestheticAttributes.palette,
      styleTags: params.asset.aestheticAttributes.styleTags,
      materialNotes: params.asset.aestheticAttributes.materialNotes,
      extractedIntelligenceDimensions,
    },
    directives: {
      preserve,
      exclude,
    },
    destination: canonicalJson.destination,
    governance: {
      visibility: params.asset.permissions.visibility,
      allowReference: params.asset.permissions.allowReference,
      allowGeneration: params.asset.permissions.allowGeneration,
      allowPublication: params.asset.permissions.allowPublication,
      provenanceSummary: params.asset.provenanceSummary,
      permissionState,
    },
    providerTranslation: {
      status: providerEval.status,
      nativeVisualInputSupported: providerEval.nativeVisualInputSupported,
      nativeWeightingSupported: false,
      loraLikenessGuaranteed: false,
      modelTarget,
      disclosureNote: providerEval.disclosureNote,
    },
    canonicalJson,
    jsonLd,
  };
}

// -----------------------------------------------------------------------------
// 15-Step Shared Conditioning Context Compiler
// -----------------------------------------------------------------------------

export interface CompiledVisualReferenceInput {
  objectId: string;
  assetId: string;
  sourceCollection: CanonicalSourceCollection;
  sourceRevision: string | number;
  handle: string;
  title: string;
  role: VisualReferenceRole;
  referenceCategory: AscensionReferenceCategory;
  imageInput: string;
  preserveDirectives: string[];
  excludeDirectives: string[];
}

export interface CompiledAssetTranslationContext {
  destination: {
    targetType: 'ZineImagePlate' | 'StudioComposer' | 'DarkroomDerivative' | 'ProjectAsset';
    editionId?: string;
    plateId?: string;
  };
  translationMode: TranslationMode;
  passports: ReferencePassport[];
  activeVisualInputs: CompiledVisualReferenceInput[];
  blockedReferences: Array<{
    objectId: string;
    handle: string;
    reason: string;
    status: ProviderTranslationStatus;
  }>;
  conflicts: string[];
  appliedIntelligenceSources: string[];
  tailorApplied: boolean;
  brandLikenessApplied: boolean;
  treatmentApplied: boolean;
  compiledPrompt: string;
  canExecute: boolean;
  requiresFallbackApproval: boolean;
  providerTranslationStatus: ProviderTranslationStatus;
  disclosureMessage: string;
}

export interface CompileAssetTranslationParams {
  destinationType?: CompiledAssetTranslationContext['destination']['targetType'];
  editionId?: string;
  plateId?: string;
  translationMode: TranslationMode;
  references: Array<{
    asset: CanonicalAssetRef | null;
    objectId: string;
    handle: string;
    role: VisualReferenceRole;
    roleAssignmentOrigin?: 'explicit' | 'suggested';
    referenceCategory?: AscensionReferenceCategory;
    activeForGeneration?: boolean;
    preserveDirectives?: string[];
    excludeDirectives?: string[];
  }>;
  creativeDirective?: string;
  plateContext?: {
    headline?: string;
    subhead?: string;
    layoutType?: string;
    aspectRatio?: string;
  };
  // Strictly opt-in independent conditioning layers
  tailorEnabled: boolean;
  tailorGuide?: TailorStudioGuideConfig | null;
  brandLikenessEnabled: boolean;
  brandLikenessOverlay?: BrandLikenessOverlayConfig | null;
  treatment?: TreatmentRecipe | null;
  allowFallbackToInterpretation?: boolean;
  modelTarget?: string;
}

/**
 * Executes the 15-step #conditioning-context assembly sequence with strict isolation:
 * - Disabled Personal Tailor is completely excluded (AT-010)
 * - Disabled Brand Likeness is completely excluded (AT-011)
 * - Optional Treatment applies cleanly with or without Tailor/Brand (AT-012, AT-013)
 * - Unauthorized or unavailable assets are never transmitted (AT-021)
 * - Reproduction mode never triggers AI generation (AT-005)
 * - Translation mode never silently falls back to text-only without explicit approval (AT-006, AT-007)
 */
export function compileAssetTranslationContext(
  params: CompileAssetTranslationParams
): CompiledAssetTranslationContext {
  const destination = {
    targetType: params.destinationType || ('ZineImagePlate' as const),
    editionId: params.editionId,
    plateId: params.plateId,
  };

  const passports: ReferencePassport[] = [];
  const activeVisualInputs: CompiledVisualReferenceInput[] = [];
  const blockedReferences: CompiledAssetTranslationContext['blockedReferences'] = [];
  const conflicts: string[] = [];
  const appliedIntelligenceSources: string[] = [];

  for (const ref of params.references) {
    if (!ref.asset) {
      blockedReferences.push({
        objectId: ref.objectId,
        handle: ref.handle,
        reason: 'Canonical source record unavailable or missing.',
        status: 'blocked_unavailable',
      });
      continue;
    }

    const passport = buildReferencePassport({
      asset: ref.asset,
      role: ref.role,
      roleAssignmentOrigin: ref.roleAssignmentOrigin,
      referenceCategory: ref.referenceCategory,
      activeForGeneration: ref.activeForGeneration ?? true,
      translationMode: params.translationMode,
      preserveDirectives: ref.preserveDirectives,
      excludeDirectives: ref.excludeDirectives,
      destinationType: destination.targetType,
      editionId: destination.editionId,
      plateId: destination.plateId,
      modelTarget: params.modelTarget,
      allowFallbackToInterpretation: params.allowFallbackToInterpretation,
    });
    passports.push(passport);

    if (ref.activeForGeneration === false) {
      continue;
    }

    if (
      passport.providerTranslation.status === 'blocked_unauthorized' ||
      passport.providerTranslation.status === 'blocked_unavailable' ||
      passport.providerTranslation.status === 'unsupported_by_provider'
    ) {
      blockedReferences.push({
        objectId: ref.asset.objectId,
        handle: ref.asset.handle,
        reason: passport.providerTranslation.disclosureNote,
        status: passport.providerTranslation.status,
      });
      continue;
    }

    if (
      params.translationMode === 'translation' &&
      passport.providerTranslation.status === 'native_visual_input' &&
      ref.asset.mediaUrl
    ) {
      activeVisualInputs.push({
        objectId: ref.asset.objectId,
        assetId: ref.asset.assetId,
        sourceCollection: ref.asset.sourceCollection,
        sourceRevision: ref.asset.sourceRevision,
        handle: ref.asset.handle,
        title: ref.asset.title,
        role: ref.role,
        referenceCategory: passport.conditioning.referenceCategory,
        imageInput: ref.asset.mediaUrl,
        preserveDirectives: passport.directives.preserve,
        excludeDirectives: passport.directives.exclude,
      });
    }
  }

  // Independent Layer A: Personal Tailor (strictly excluded when tailorEnabled === false)
  let tailorBlock = '';
  let tailorApplied = false;
  if (params.tailorEnabled && params.tailorGuide) {
    const compiled = compileTailorGuidePromptBlocks({
      ...params.tailorGuide,
      enabled: true,
      // Keep Brand Likeness strictly isolated from Personal Tailor block here
      applyBrandLikeness: false,
    });
    const tailorDirective =
      compiled.imagesDirective || compiled.textDirective || compiled.combinedBlock;
    if (tailorDirective) {
      tailorBlock = `[PERSONAL TAILOR CONDITIONING — ACTIVE]: ${tailorDirective}`;
      tailorApplied = true;
      appliedIntelligenceSources.push('Personal Tailor');
    }
  }

  // Independent Layer B: Brand Likeness (strictly excluded when brandLikenessEnabled === false)
  let brandBlock = '';
  let brandLikenessApplied = false;
  if (params.brandLikenessEnabled) {
    const resolvedBrand = resolveBrandLikenessOverlay({
      brandLikeness: true,
      brandLikenessOverlay: params.brandLikenessOverlay || null,
      tailorGuide: params.tailorGuide || null,
      rawModeActive: false,
    });
    if (resolvedBrand.enabled && resolvedBrand.overlay) {
      brandBlock = buildBrandLikenessDirective(resolvedBrand.overlay);
      if (brandBlock) {
        brandLikenessApplied = true;
        appliedIntelligenceSources.push(
          `Brand Likeness (${resolvedBrand.overlay.brandName || 'House Identity'})`
        );
      }
    }
  }

  // Independent Layer C: Optional Treatment Specification (independent of Tailor & Brand)
  let treatmentBlock = '';
  let treatmentApplied = false;
  if (params.treatment) {
    const specText =
      params.treatment.machineEditSpec?.compiledPrompt ||
      params.treatment.modelTransformPrompt ||
      params.treatment.description;
    if (specText) {
      treatmentBlock = `[TREATMENT SPECIFICATION — ${params.treatment.name} v${
        params.treatment.version || 1
      }]: ${specText}`;
      treatmentApplied = true;
      appliedIntelligenceSources.push(
        `Treatment: ${params.treatment.name} (v${params.treatment.version || 1})`
      );
    }
  }

  // Surface any conflicting instructions (e.g., chromatic palette reference + competing monochrome treatment)
  const hasPaletteRef = passports.some(
    (p) => p.conditioning.activeForGeneration && p.conditioning.intendedRole === 'palette'
  );
  if (
    hasPaletteRef &&
    treatmentBlock &&
    /\b(monochrome|black and white|b&w|desaturat)/i.test(treatmentBlock)
  ) {
    conflicts.push(
      'Chromatic Palette Reference is active alongside a monochrome/desaturated Treatment specification.'
    );
  }

  const activePassports = passports.filter(
    (p) =>
      p.conditioning.activeForGeneration &&
      p.providerTranslation.status !== 'blocked_unauthorized'
  );

  const referenceSemanticsBlock = activePassports
    .map((p, idx) => {
      const modeTag =
        p.providerTranslation.status === 'native_visual_input'
          ? `Visual Reference Image #${idx + 1}`
          : 'Conceptual Reference (Text-Conditioned)';
      const attrs = [
        p.contributedAttributes.summary,
        p.contributedAttributes.visualDescriptors.length > 0
          ? `Attributes: ${p.contributedAttributes.visualDescriptors.slice(0, 6).join(', ')}`
          : '',
        p.contributedAttributes.palette.length > 0
          ? `Palette: ${p.contributedAttributes.palette.join(', ')}`
          : '',
        `Preserve: ${p.directives.preserve.join('; ')}`,
        `Exclude: ${p.directives.exclude.join(', ')}`,
      ]
        .filter(Boolean)
        .join(' · ');
      return `[${modeTag} · @${p.source.handle} · Role: ${p.conditioning.intendedRoleLabel} (${p.conditioning.referenceCategory})]: ${attrs}`;
    })
    .join('\n');

  const plateContextBlock = params.plateContext
    ? [
        params.plateContext.headline ? `Plate Headline: "${params.plateContext.headline}"` : '',
        params.plateContext.layoutType ? `Editorial Layout: ${params.plateContext.layoutType}` : '',
        params.plateContext.aspectRatio ? `Aspect Ratio: ${params.plateContext.aspectRatio}` : '',
      ]
        .filter(Boolean)
        .join(' · ')
    : '';

  const compiledPrompt = [
    params.creativeDirective?.trim()
      ? `[CREATIVE DIRECTIVE]: ${params.creativeDirective.trim()}`
      : '',
    referenceSemanticsBlock,
    tailorBlock,
    brandBlock,
    treatmentBlock,
    plateContextBlock ? `[EDITORIAL PLATE CONTEXT]: ${plateContextBlock}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  // Evaluate execution eligibility & truthful disclosure
  if (params.translationMode === 'reproduction') {
    const primaryPlayable = activePassports.find(
      (p) => p.providerTranslation.status === 'direct_reproduction_no_ai'
    );
    const canExecute = Boolean(primaryPlayable);
    return {
      destination,
      translationMode: 'reproduction',
      passports,
      activeVisualInputs: [],
      blockedReferences,
      conflicts,
      appliedIntelligenceSources: ['Direct Original Asset (No AI Conditioning)'],
      tailorApplied: false,
      brandLikenessApplied: false,
      treatmentApplied: false,
      compiledPrompt: '',
      canExecute,
      requiresFallbackApproval: false,
      providerTranslationStatus: canExecute
        ? 'direct_reproduction_no_ai'
        : blockedReferences[0]?.status || 'blocked_unavailable',
      disclosureMessage: canExecute
        ? 'Direct Reproduction ready: original source image will be placed with zero AI generation.'
        : 'Select an authorized canonical asset with available visual media to place the original.',
    };
  }

  if (params.translationMode === 'interpretation') {
    const hasBlockedUnauthorized =
      blockedReferences.length > 0 &&
      activePassports.length === 0 &&
      params.references.length > 0;
    return {
      destination,
      translationMode: 'interpretation',
      passports,
      activeVisualInputs: [],
      blockedReferences,
      conflicts,
      appliedIntelligenceSources: [
        'Conceptual Interpretation (Semantic Attributes)',
        ...appliedIntelligenceSources,
      ],
      tailorApplied,
      brandLikenessApplied,
      treatmentApplied,
      compiledPrompt,
      canExecute: !hasBlockedUnauthorized && Boolean(compiledPrompt.trim()),
      requiresFallbackApproval: false,
      providerTranslationStatus: hasBlockedUnauthorized
        ? 'blocked_unauthorized'
        : 'text_only_interpretation',
      disclosureMessage: hasBlockedUnauthorized
        ? 'Selected source asset is not authorized for generation.'
        : 'Conceptual Interpretation: generating from extracted aesthetic/semantic attributes (no direct visual pixel input transmitted).',
    };
  }

  // Translation Mode (requires actual visual input unless explicit fallback approved)
  if (activeVisualInputs.length > 0) {
    return {
      destination,
      translationMode: 'translation',
      passports,
      activeVisualInputs,
      blockedReferences,
      conflicts,
      appliedIntelligenceSources: [
        `Native Visual Conditioning (${activeVisualInputs.length} image${
          activeVisualInputs.length === 1 ? '' : 's'
        })`,
        ...appliedIntelligenceSources,
      ],
      tailorApplied,
      brandLikenessApplied,
      treatmentApplied,
      compiledPrompt,
      canExecute: true,
      requiresFallbackApproval: false,
      providerTranslationStatus: 'native_visual_input',
      disclosureMessage: `Reference-Conditioned Translation ready: ${activeVisualInputs.length} authorized source image${
        activeVisualInputs.length === 1 ? '' : 's'
      } will be transmitted as native multimodal inlineData.`,
    };
  }

  const hasUnauthorizedOnly = blockedReferences.some(
    (b) => b.status === 'blocked_unauthorized'
  );
  if (hasUnauthorizedOnly && activePassports.length === 0) {
    return {
      destination,
      translationMode: 'translation',
      passports,
      activeVisualInputs: [],
      blockedReferences,
      conflicts,
      appliedIntelligenceSources,
      tailorApplied,
      brandLikenessApplied,
      treatmentApplied,
      compiledPrompt,
      canExecute: false,
      requiresFallbackApproval: false,
      providerTranslationStatus: 'blocked_unauthorized',
      disclosureMessage:
        'Selected canonical asset does not authorize generation and will not be transmitted.',
    };
  }

  if (params.allowFallbackToInterpretation && activePassports.length > 0) {
    return {
      destination,
      translationMode: 'translation',
      passports,
      activeVisualInputs: [],
      blockedReferences,
      conflicts,
      appliedIntelligenceSources: [
        'Disclosed Text-Only Fallback (User Approved)',
        ...appliedIntelligenceSources,
      ],
      tailorApplied,
      brandLikenessApplied,
      treatmentApplied,
      compiledPrompt,
      canExecute: true,
      requiresFallbackApproval: false,
      providerTranslationStatus: 'fallback_text_only_disclosed',
      disclosureMessage:
        'User-approved text-only fallback active: native visual image bytes could not be transmitted, so extracted Reference Passport attributes are conditioning generation.',
    };
  }

  return {
    destination,
    translationMode: 'translation',
    passports,
    activeVisualInputs: [],
    blockedReferences,
    conflicts,
    appliedIntelligenceSources,
    tailorApplied,
    brandLikenessApplied,
    treatmentApplied,
    compiledPrompt,
    canExecute: false,
    requiresFallbackApproval: blockedReferences.length > 0,
    providerTranslationStatus:
      blockedReferences[0]?.status || 'blocked_unavailable',
    disclosureMessage:
      blockedReferences[0]?.reason ||
      'Reference-Conditioned Translation requires an authorized source with server-resolvable visual media (upload/data URI or /assets/). Approve text-only fallback or switch to Interpretation.',
  };
}

/**
 * Constructs a W3C PROV-aligned DerivativeLineageRecord capturing all 13 required dimensions.
 */
export function buildDerivativeLineage(params: {
  derivativeIdentifier: string;
  destinationIdentifier: string;
  context: CompiledAssetTranslationContext;
  generationProvider?: string | null;
  treatment?: TreatmentRecipe | null;
  creativeDirective?: string;
  previousRevisionId?: string | null;
  timestamp?: string;
}): DerivativeLineageRecord {
  const { context } = params;
  const transmittedIds = new Set(context.activeVisualInputs.map((v) => v.objectId));
  const sources = context.passports
    .filter((p) => p.conditioning.activeForGeneration)
    .map((p) => ({
      canonicalSourceIdentifier: p.source.canonicalObjectId,
      sourceAssetIdentifier: p.source.assetId,
      sourceCollection: p.source.collection,
      sourceRevision: p.source.revision,
      handle: p.source.handle,
      referenceRole: p.conditioning.intendedRole,
      transmittedAsVisualInput: transmittedIds.has(p.source.canonicalObjectId),
    }));

  const allSourcesAllowPublic =
    sources.length > 0 &&
    context.passports
      .filter((p) => p.conditioning.activeForGeneration)
      .every((p) => p.governance.allowPublication);

  return {
    '@context': {
      prov: 'http://www.w3.org/ns/prov#',
      mimi: 'https://www.mimi.you/ns/',
    },
    '@type': ['mimi:DerivedVisualArtifact', 'prov:Entity'],
    derivativeIdentifier: params.derivativeIdentifier,
    destinationIdentifier: params.destinationIdentifier,
    translationMode: context.translationMode,
    outputRelationship:
      context.translationMode === 'reproduction'
        ? 'DirectAssetPlacement'
        : context.translationMode === 'translation'
        ? 'GeneratedDerivative'
        : 'ConceptuallyDerivedArtifact',
    'prov:wasDerivedFrom': sources,
    'prov:wasGeneratedBy': {
      activityType: context.translationMode,
      generationProvider:
        context.translationMode === 'reproduction'
          ? null
          : params.generationProvider || 'gemini-nano-banana-2.1',
      providerTranslationStatus: context.providerTranslationStatus,
      generationTimestamp: params.timestamp || new Date().toISOString(),
      ...(params.creativeDirective?.trim()
        ? { userDirective: params.creativeDirective.trim() }
        : {}),
      treatmentIdentifier: params.treatment?.id || null,
      treatmentRevision: params.treatment?.version || null,
      appliedIntelligenceSources: context.appliedIntelligenceSources,
      fallbackDisclosed:
        context.providerTranslationStatus === 'fallback_text_only_disclosed',
    },
    'prov:used': [
      ...sources.map((s) => `${s.sourceCollection}:${s.canonicalSourceIdentifier}`),
      ...context.appliedIntelligenceSources,
    ],
    'prov:wasRevisionOf': params.previousRevisionId || null,
    disclosureScope: allSourcesAllowPublic ? 'public_authorized' : 'private_workspace',
    sourceVisibilityPreserved: true,
    automaticPublication: false,
  };
}

import type {
  Anchor,
  ChromaticCalibrationProfile,
  DollRecord,
  EditReport,
  PocketItem,
  SavedSemioticSlip,
  SpecimenRecord,
  TranslationMode,
  TreatmentArtDirectionSpec,
  TreatmentRecipe,
  VisualReferenceRole,
  WardrobeCapsule,
  WardrobeItem,
} from '../types';
import {
  getApprovedManifestations,
  resolveDollConditioningImageUrl,
} from './dollPassport';
import {
  compileTreatmentSpecFromCalibration,
  hasPopulatedArtDirection,
  normalizeChromaticCalibration,
  normalizeTreatmentCalibration,
} from './treatmentCompiler';
import {
  MAX_NATIVE_VISUAL_REFERENCES,
  type ProviderVisualReferenceRequest,
} from './providerTranslationAdapter';

export type StandaloneAttachmentCategory =
  | 'doll'
  | 'specimen'
  | 'semantic'
  | 'wardrobe'
  | 'edit'
  | 'pocket'
  | 'upload';

export interface StandaloneReferenceItem {
  id: string;
  sourceId: string;
  category: StandaloneAttachmentCategory;
  sourceCollection: string;
  title: string;
  subtitle: string;
  handle: string;
  summary: string;
  imageUrl?: string;
  /** Resolvable raster image input eligible for native multimodal conditioning (data URI or /assets/ path). */
  nativeImageInput?: string;
  defaultRole: VisualReferenceRole;
  tags: string[];
  allowGeneration: boolean;
  manifestationLabel?: string;
  preserveDirectives?: string[];
  /** Structured dimensional signals used by the Specimen Matrix & Doll Attribute Correlation engine. */
  materialText?: string;
  chromaticText?: string;
  silhouetteText?: string;
  semanticText?: string;
  provenanceText?: string;
  dollId?: string;
  dollFinish?: string;
  dollTone?: string;
  dollIntensity?: string;
}

export interface BoundStandaloneReference extends StandaloneReferenceItem {
  role: VisualReferenceRole;
  note?: string;
}

export interface StandaloneInventorySources {
  dolls?: DollRecord[];
  specimens?: SpecimenRecord[];
  semioticSlips?: SavedSemioticSlip[];
  anchors?: Anchor[];
  wardrobeItems?: WardrobeItem[];
  wardrobeCapsules?: WardrobeCapsule[];
  edits?: EditReport[];
  pocketItems?: PocketItem[];
}

export interface CompiledStandaloneImageRequest {
  prompt: string;
  aspectRatio: string;
  size: '1K' | '2K' | '4K';
  studioQuality: boolean;
  translationMode: 'translation' | 'interpretation';
  allowFallbackToInterpretation: boolean;
  referenceImages: ProviderVisualReferenceRequest[];
  visualRefCount: number;
  textOnlyRefCount: number;
  skippedVisualRefs: Array<{ id: string; title: string; reason: string }>;
  appliedTreatmentLabel?: string;
}

function toSafeHandle(raw: string | undefined, fallbackPrefix: string, id: string): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/^[*@]+/, '')
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  if (cleaned) return cleaned;
  const idTail = String(id || 'ref')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .slice(-8);
  return `${fallbackPrefix}-${idTail || 'item'}`;
}

export function isNativeRasterImageInput(url?: string | null): boolean {
  const v = String(url || '').trim();
  if (!v) return false;
  if (/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(v)) return true;
  if (v.startsWith('/assets/') && !/\.svg(\?|$)/i.test(v)) return true;
  return false;
}

function pickBestVisualUrl(...candidates: Array<string | undefined | null>): {
  imageUrl?: string;
  nativeImageInput?: string;
} {
  let firstDisplay: string | undefined;
  let firstNative: string | undefined;
  for (const raw of candidates) {
    const trimmed = String(raw || '').trim();
    if (!trimmed) continue;
    if (!firstDisplay) firstDisplay = trimmed;
    if (!firstNative && isNativeRasterImageInput(trimmed)) {
      firstNative = trimmed;
    }
  }
  return { imageUrl: firstDisplay, nativeImageInput: firstNative };
}

/**
 * Normalizes every user archive item across Specimen Cabinet (Dolls, Specimens, Semantics/Anchors),
 * Wardrobe (Garments & Capsules), Edits, and Pocket into a single attachable catalog for
 * standalone image synthesis.
 */
export function collectStandaloneReferenceCatalog(
  sources: StandaloneInventorySources
): StandaloneReferenceItem[] {
  const items: StandaloneReferenceItem[] = [];

  // 1. Dolls (Specimen Cabinet · Doll Passport + approved manifestations)
  for (const doll of sources.dolls || []) {
    if (!doll?.id || !doll?.name) continue;
    const allowGen =
      doll.characterMeta?.likenessUsage?.allowSelfGeneration !== false &&
      doll.passport?.usagePermissions?.allowImageGeneration !== false;
    const primaryUrl = resolveDollConditioningImageUrl(doll, doll.activeManifestationId);
    const visual = pickBestVisualUrl(
      primaryUrl,
      doll.canonicalPortraitUrl,
      doll.baseDollUrl,
      doll.characterMeta?.profileImageUrl
    );
    const traits = (doll.appearanceTraits || []).filter(Boolean);
    const summaryParts = [
      traits.length ? `Traits: ${traits.join(', ')}` : '',
      doll.narrativeDossier ? doll.narrativeDossier.slice(0, 180) : '',
      doll.characterMeta?.style
        ? `Finish: ${doll.characterMeta.style.finish}, tone: ${doll.characterMeta.style.clothingTone}`
        : '',
    ].filter(Boolean);

    const stampLabels = (doll.stamps || [])
      .map((s) => [s.label, s.editionSlug, s.collectionId, s.recipeUrn].filter(Boolean).join(' '))
      .filter(Boolean);
    const manifRecipes = (doll.manifestations || [])
      .map((m) => [m.label, m.recipeName, m.recipeUrn].filter(Boolean).join(' '))
      .filter(Boolean);

    items.push({
      id: `doll:${doll.id}`,
      sourceId: doll.id,
      category: 'doll',
      sourceCollection: 'dolls',
      title: doll.name,
      subtitle: doll.activeManifestationId
        ? 'Doll Passport · Active Manifestation'
        : 'Doll Passport · Canonical Subject',
      handle: toSafeHandle(doll.starTag || doll.name, 'doll', doll.id),
      summary: summaryParts.join(' · ') || 'Persistent Doll Passport subject.',
      imageUrl: visual.imageUrl,
      nativeImageInput: visual.nativeImageInput,
      defaultRole: 'character',
      tags: ['doll', 'passport', ...traits.slice(0, 3)],
      allowGeneration: allowGen,
      preserveDirectives: [
        `Preserve the identity, silhouette, and signature traits of ${doll.name}`,
        ...(traits.length ? [`Maintain traits: ${traits.slice(0, 4).join(', ')}`] : []),
      ],
      materialText: [doll.characterMeta?.style?.finish, doll.characterMeta?.style?.simulationIntensity, ...traits].filter(Boolean).join(' '),
      chromaticText: [doll.characterMeta?.style?.clothingTone, ...traits].filter(Boolean).join(' '),
      silhouetteText: [doll.characterMeta?.likenessDescription, ...traits].filter(Boolean).join(' '),
      semanticText: [doll.narrativeDossier, doll.personalityAndVoiceNotes, ...traits].filter(Boolean).join(' '),
      provenanceText: [...stampLabels, ...manifRecipes].join(' '),
      dollId: doll.id,
      dollFinish: doll.characterMeta?.style?.finish,
      dollTone: doll.characterMeta?.style?.clothingTone,
      dollIntensity: doll.characterMeta?.style?.simulationIntensity,
    });

    // Also expose each approved manifestation so users can bind a specific look
    const approvedManifs = getApprovedManifestations(doll);
    for (const manif of approvedManifs) {
      if (!manif.derivativeAssetUrl) continue;
      const mVisual = pickBestVisualUrl(manif.derivativeAssetUrl);
      items.push({
        id: `doll:${doll.id}:manif:${manif.id}`,
        sourceId: doll.id,
        category: 'doll',
        sourceCollection: 'dolls',
        title: `${doll.name} — ${manif.label}`,
        subtitle: `Doll Manifestation · ${manif.recipeName || manif.role.replace(/_/g, ' ')}`,
        handle: toSafeHandle(`${doll.name}-${manif.label}`, 'doll', manif.id),
        summary: `Approved manifestation "${manif.label}" of ${doll.name}${
          manif.recipeName ? ` rendered with ${manif.recipeName}` : ''
        }. ${traits.length ? `Traits: ${traits.join(', ')}.` : ''}`,
        imageUrl: mVisual.imageUrl,
        nativeImageInput: mVisual.nativeImageInput,
        defaultRole: 'character',
        tags: ['doll', 'manifestation', manif.role],
        allowGeneration: allowGen,
        manifestationLabel: manif.label,
        preserveDirectives: [
          `Preserve ${doll.name} (${manif.label} manifestation) facial likeness and styling continuity`,
        ],
        materialText: [doll.characterMeta?.style?.finish, ...traits].filter(Boolean).join(' '),
        chromaticText: [doll.characterMeta?.style?.clothingTone, manif.recipeName].filter(Boolean).join(' '),
        silhouetteText: traits.join(' '),
        semanticText: [doll.narrativeDossier, manif.label, manif.role].filter(Boolean).join(' '),
        provenanceText: [manif.label, manif.recipeName, manif.recipeUrn, ...stampLabels].filter(Boolean).join(' '),
        dollId: doll.id,
        dollFinish: doll.characterMeta?.style?.finish,
        dollTone: doll.characterMeta?.style?.clothingTone,
        dollIntensity: doll.characterMeta?.style?.simulationIntensity,
      });
    }
  }

  // 2. Specimen Cabinet items (objects, textures, places, visual references, motifs)
  for (const sp of sources.specimens || []) {
    if (!sp?.id || !sp?.title) continue;
    const allowGen = sp.passport?.usagePermissions?.allowImageGeneration !== false;
    const visual = pickBestVisualUrl(sp.assetDataUrl, sp.dataUrl, sp.imageUrl);
    const catLower = String(sp.category || '').toLowerCase();
    const defaultRole: VisualReferenceRole =
      catLower.includes('character') || catLower.includes('identity')
        ? 'character'
        : catLower.includes('material') || catLower.includes('texture')
          ? 'material'
          : catLower.includes('palette') || catLower.includes('color')
            ? 'palette'
            : catLower.includes('garment')
              ? 'garment'
              : 'object';

    const approvedAttrs = sp.passport?.approvedAttributes?.filter(Boolean) || [];
    const summary = [
      sp.description || sp.notes || '',
      approvedAttrs.length ? `Approved attributes: ${approvedAttrs.join(', ')}` : '',
    ]
      .filter(Boolean)
      .join(' · ')
      .slice(0, 260);

    items.push({
      id: `specimen:${sp.id}`,
      sourceId: sp.id,
      category: 'specimen',
      sourceCollection: 'specimens',
      title: sp.title,
      subtitle: `Specimen · ${sp.category || 'Archival Reference'}`,
      handle: toSafeHandle(sp.starTag || sp.title, 'specimen', sp.id),
      summary: summary || `${sp.category || 'Visual'} specimen from Specimen Cabinet.`,
      imageUrl: visual.imageUrl,
      nativeImageInput: visual.nativeImageInput,
      defaultRole,
      tags: ['specimen', sp.category, ...(sp.tags || [])].filter(Boolean),
      allowGeneration: allowGen,
      preserveDirectives: approvedAttrs.length ? approvedAttrs.slice(0, 4) : undefined,
      materialText: [sp.category, sp.description, sp.notes, ...approvedAttrs].filter(Boolean).join(' '),
      chromaticText: [sp.description, ...(sp.tags || [])].filter(Boolean).join(' '),
      silhouetteText: [sp.title, sp.description, ...approvedAttrs].filter(Boolean).join(' '),
      semanticText: [sp.title, sp.description, sp.notes, ...(sp.tags || [])].filter(Boolean).join(' '),
      provenanceText: [sp.source, sp.category, ...(sp.tags || [])].filter(Boolean).join(' '),
    });
  }

  // 3. Semantics: Saved Semiotic Slips + Taste/Semiotic Anchors
  for (const slip of sources.semioticSlips || []) {
    if (!slip?.id || !slip?.title) continue;
    const visual = pickBestVisualUrl(slip.imageUrl);
    const summary = [
      slip.subtitle ? `${slip.subtitle}.` : '',
      slip.body || '',
      slip.personalNote ? `Curator note: ${slip.personalNote}` : '',
      slip.provenanceOrContext ? `Context: ${slip.provenanceOrContext}` : '',
    ]
      .filter(Boolean)
      .join(' ')
      .slice(0, 280);

    items.push({
      id: `semantic:slip:${slip.id}`,
      sourceId: slip.id,
      category: 'semantic',
      sourceCollection: 'semioticSlips',
      title: slip.title,
      subtitle: `Semiotic Slip · ${slip.slipColor}${slip.zineTitle ? ` · ${slip.zineTitle}` : ''}`,
      handle: toSafeHandle(slip.title, 'semiotic', slip.id),
      summary: summary || 'Semiotic concept slip.',
      imageUrl: visual.imageUrl,
      nativeImageInput: visual.nativeImageInput,
      defaultRole: 'editorial',
      tags: ['semiotic', 'semantic', slip.slipColor, ...(slip.tags || [])].filter(Boolean),
      allowGeneration: true,
      chromaticText: [slip.slipColor, slip.body].filter(Boolean).join(' '),
      semanticText: [slip.title, slip.subtitle, slip.body, slip.personalNote, ...(slip.tags || [])].filter(Boolean).join(' '),
      provenanceText: [slip.zineTitle, slip.zineId, slip.provenanceOrContext].filter(Boolean).join(' '),
    });
  }

  for (const anchor of sources.anchors || []) {
    if (!anchor?.id) continue;
    const label = anchor.title || anchor.label || 'Untitled Anchor';
    const visual = pickBestVisualUrl(anchor.assetDataUrl, anchor.imageUrl);
    const typeLower = String(anchor.anchorType || anchor.type || 'concept').toLowerCase();
    const defaultRole: VisualReferenceRole =
      typeLower.includes('material') || typeLower.includes('texture')
        ? 'material'
        : typeLower.includes('color') || typeLower.includes('palette')
          ? 'palette'
          : typeLower.includes('place') || typeLower.includes('architecture')
            ? 'composition'
            : 'editorial';

    items.push({
      id: `semantic:anchor:${anchor.id}`,
      sourceId: anchor.id,
      category: 'semantic',
      sourceCollection: 'anchors',
      title: label,
      subtitle: `Semantic Anchor · ${anchor.anchorType || anchor.type || 'motif'}`,
      handle: toSafeHandle(anchor.starTag || label, 'anchor', anchor.id),
      summary: (anchor.description || `${label} semantic anchor.`).slice(0, 260),
      imageUrl: visual.imageUrl,
      nativeImageInput: visual.nativeImageInput,
      defaultRole,
      tags: ['semantic', 'anchor', anchor.anchorType, ...(anchor.tags || [])].filter(Boolean),
      allowGeneration: true,
      materialText: [anchor.anchorType, anchor.description].filter(Boolean).join(' '),
      chromaticText: [anchor.description, ...(anchor.tags || [])].filter(Boolean).join(' '),
      semanticText: [label, anchor.description, ...(anchor.tags || [])].filter(Boolean).join(' '),
      provenanceText: [anchor.anchorType, anchor.type].filter(Boolean).join(' '),
    });
  }

  // 4. Wardrobe Items & Capsules
  const wardrobeById = new Map<string, WardrobeItem>();
  for (const garment of sources.wardrobeItems || []) {
    if (!garment?.id || !garment?.title) continue;
    wardrobeById.set(garment.id, garment);
    const allowGen = garment.generationAuthorized !== false;
    const primaryDossierImg =
      garment.images?.find((img) => img.isPrimary)?.url || garment.images?.[0]?.url;
    const visual = pickBestVisualUrl(garment.assetDataUrl, garment.imageUrl, primaryDossierImg);
    const summary = [
      garment.brandOrMaker ? `Maker: ${garment.brandOrMaker}` : '',
      garment.color ? `Color: ${garment.color}` : '',
      garment.materials ? `Materials: ${garment.materials}` : '',
      garment.silhouette ? `Silhouette: ${garment.silhouette}` : '',
      garment.stylingNotes || garment.userCommentary || '',
    ]
      .filter(Boolean)
      .join(' · ')
      .slice(0, 280);

    items.push({
      id: `wardrobe:item:${garment.id}`,
      sourceId: garment.id,
      category: 'wardrobe',
      sourceCollection: 'wardrobe',
      title: garment.title,
      subtitle: `Wardrobe · ${garment.category}${garment.brandOrMaker ? ` · ${garment.brandOrMaker}` : ''}`,
      handle: toSafeHandle(garment.starTag || garment.aliases?.[0] || garment.title, 'garment', garment.id),
      summary: summary || `${garment.category} garment from Wardrobe.`,
      imageUrl: visual.imageUrl,
      nativeImageInput: visual.nativeImageInput,
      defaultRole: garment.category === 'Objects & Accessories' ? 'object' : 'garment',
      tags: ['wardrobe', garment.category, garment.color, ...(garment.aestheticTags || [])].filter(Boolean),
      allowGeneration: allowGen,
      preserveDirectives: [
        `Render garment "${garment.title}" faithfully${garment.materials ? ` in ${garment.materials}` : ''}${garment.color ? ` (${garment.color})` : ''}`,
      ],
      materialText: [garment.materials, garment.stylingNotes].filter(Boolean).join(' '),
      chromaticText: [garment.color, ...(garment.aestheticTags || [])].filter(Boolean).join(' '),
      silhouetteText: [garment.silhouette, garment.category, garment.title].filter(Boolean).join(' '),
      semanticText: [garment.title, garment.stylingNotes, garment.userCommentary, ...(garment.aestheticTags || [])].filter(Boolean).join(' '),
      provenanceText: [garment.brandOrMaker, garment.category, ...(garment.aliases || [])].filter(Boolean).join(' '),
    });
  }

  for (const capsule of sources.wardrobeCapsules || []) {
    if (!capsule?.id || !capsule?.title) continue;
    const memberGarments = (capsule.itemIds || [])
      .map((id) => wardrobeById.get(id))
      .filter((g): g is WardrobeItem => Boolean(g));
    const firstImg = memberGarments
      .map((g) => g.assetDataUrl || g.imageUrl)
      .find((u) => Boolean(u));
    const visual = pickBestVisualUrl(firstImg);
    const summary = [
      capsule.theme ? `Theme: ${capsule.theme}` : '',
      memberGarments.length
        ? `Pieces (${memberGarments.length}): ${memberGarments.map((g) => g.title).slice(0, 5).join(', ')}`
        : '',
      capsule.notes || '',
    ]
      .filter(Boolean)
      .join(' · ')
      .slice(0, 280);

    items.push({
      id: `wardrobe:capsule:${capsule.id}`,
      sourceId: capsule.id,
      category: 'wardrobe',
      sourceCollection: 'capsules',
      title: capsule.title,
      subtitle: `Wardrobe Capsule · ${capsule.itemIds?.length || 0} pieces`,
      handle: toSafeHandle(capsule.starTag || capsule.title, 'capsule', capsule.id),
      summary: summary || 'Wardrobe capsule styling direction.',
      imageUrl: visual.imageUrl,
      nativeImageInput: visual.nativeImageInput,
      defaultRole: 'garment',
      tags: ['wardrobe', 'capsule', capsule.purpose || 'styling'].filter(Boolean),
      allowGeneration: true,
      materialText: memberGarments.map((g) => g.materials).filter(Boolean).join(' '),
      chromaticText: memberGarments.map((g) => g.color).filter(Boolean).join(' '),
      silhouetteText: memberGarments.map((g) => g.silhouette).filter(Boolean).join(' '),
      semanticText: [capsule.title, capsule.theme, capsule.notes, capsule.purpose].filter(Boolean).join(' '),
      provenanceText: [capsule.purpose, ...memberGarments.map((g) => g.brandOrMaker)].filter(Boolean).join(' '),
    });
  }

  // 5. Curatorial Edits
  for (const edit of sources.edits || []) {
    if (!edit?.id || !edit?.title) continue;
    const memberGarmentImg = (edit.members || [])
      .map((m) => wardrobeById.get(m.itemId))
      .filter((g): g is WardrobeItem => Boolean(g))
      .map((g) => g.assetDataUrl || g.imageUrl)
      .find(Boolean);
    const visual = pickBestVisualUrl(memberGarmentImg);
    const motifTitles = (edit.motifs || [])
      .map((m) => m.label)
      .filter(Boolean)
      .slice(0, 4);
    const summary = [
      edit.editorialThesis || '',
      motifTitles.length ? `Motifs: ${motifTitles.join(', ')}` : '',
      edit.tensions?.length ? `Tensions: ${edit.tensions.slice(0, 2).join('; ')}` : '',
    ]
      .filter(Boolean)
      .join(' · ')
      .slice(0, 300);

    items.push({
      id: `edit:${edit.id}`,
      sourceId: edit.id,
      category: 'edit',
      sourceCollection: 'editReports',
      title: edit.title,
      subtitle: `Curatorial Edit${edit.subtitle ? ` · ${edit.subtitle}` : ''}`,
      handle: toSafeHandle(edit.alias || edit.title, 'edit', edit.id),
      summary: summary || edit.inquiryQuestion || 'Curatorial edit dossier.',
      imageUrl: visual.imageUrl,
      nativeImageInput: visual.nativeImageInput,
      defaultRole: 'editorial',
      tags: ['edit', 'curatorial', ...(edit.aestheticTags || [])].filter(Boolean),
      allowGeneration: true,
      semanticText: [edit.title, edit.subtitle, edit.editorialThesis, edit.inquiryQuestion, ...motifTitles, ...(edit.tensions || [])].filter(Boolean).join(' '),
      provenanceText: [edit.alias, ...(edit.aestheticTags || [])].filter(Boolean).join(' '),
    });
  }

  // 6. Pocket Items (saved plates, images, palettes, mirror readings, echoes, scripts)
  for (const pk of sources.pocketItems || []) {
    if (!pk?.id) continue;
    const c = pk.content || ({} as PocketItem['content']);
    const visual = pickBestVisualUrl(c.imageUrl, c.coverImageUrl, c.posterImageUrl);
    const pkType = String(pk.type || 'image');
    const title =
      c.plateHeadline ||
      c.zineTitle ||
      c.scriptHeadline ||
      c.fileName ||
      (c.prompt ? c.prompt.slice(0, 60) : '') ||
      (c.textExcerpt ? c.textExcerpt.slice(0, 60) : '') ||
      (c.omenText ? c.omenText.slice(0, 60) : '') ||
      `Pocket ${pkType.replace(/_/g, ' ')}`;
    const defaultRole: VisualReferenceRole =
      pkType === 'palette'
        ? 'palette'
        : pkType === 'saved_plate' || pkType === 'image' || pkType === 'zine_card'
          ? 'image'
          : 'editorial';

    const summary = [
      c.prompt ? String(c.prompt).slice(0, 200) : '',
      c.textExcerpt ? String(c.textExcerpt).slice(0, 180) : '',
      c.colorTheory ? `Color theory: ${c.colorTheory}` : '',
      Array.isArray(c.colors) && c.colors.length ? `Colors: ${c.colors.join(', ')}` : '',
      c.omenText ? String(c.omenText).slice(0, 140) : '',
      c.scriptBody ? String(c.scriptBody).slice(0, 160) : '',
    ]
      .filter(Boolean)
      .join(' · ')
      .slice(0, 280);

    items.push({
      id: `pocket:${pk.id}`,
      sourceId: pk.id,
      category: 'pocket',
      sourceCollection: 'pocket',
      title,
      subtitle: `Pocket · ${pkType.replace(/_/g, ' ')}`,
      handle: toSafeHandle(title, 'pocket', pk.id),
      summary: summary || `Saved ${pkType.replace(/_/g, ' ')} from Pocket.`,
      imageUrl: visual.imageUrl,
      nativeImageInput: visual.nativeImageInput,
      defaultRole,
      tags: ['pocket', pkType, ...(c.emotions || [])].filter(Boolean),
      allowGeneration: true,
      chromaticText: [c.colorTheory, ...(Array.isArray(c.colors) ? c.colors : [])].filter(Boolean).join(' '),
      semanticText: [title, c.prompt, c.textExcerpt, c.omenText, c.scriptBody, ...(c.emotions || [])].filter(Boolean).join(' '),
      provenanceText: [pk.source, c.zineTitle, pkType].filter(Boolean).join(' '),
    });
  }

  return items;
}

/**
 * Compiles a standalone image synthesis payload combining:
 * - User prompt + style mode
 * - All bound cross-chamber references (up to MAX_NATIVE_VISUAL_REFERENCES native pixel inputs
 *   + full structured textual directives for every bound Doll, Specimen, Semantic, Wardrobe, Edit, and Pocket item)
 * - Optional Darkroom Treatment Recipe (including editable Art Direction & Chromatic Calibration)
 */
export function compileStandaloneImageRequest(params: {
  prompt: string;
  attachments: BoundStandaloneReference[];
  aspectRatio?: string;
  size?: '1K' | '2K' | '4K';
  studioQuality?: boolean;
  styleMode?: 'editorial' | 'photographic' | 'anime';
  treatment?: TreatmentRecipe | null;
  artDirectionOverride?: Partial<TreatmentArtDirectionSpec> | null;
  chromaticOverride?: Partial<ChromaticCalibrationProfile> | null;
  /** Optional multidimensional doll attribute correlation summary compiled into prompt context. */
  correlationSummary?: string | null;
}): CompiledStandaloneImageRequest {
  const aspectRatio = params.aspectRatio || '3:4';
  const size = params.size || (params.studioQuality ? '2K' : '1K');
  const studioQuality = params.studioQuality !== false;
  const styleMode = params.styleMode || 'editorial';

  const referenceImages: ProviderVisualReferenceRequest[] = [];
  const skippedVisualRefs: Array<{ id: string; title: string; reason: string }> = [];
  const attachmentDirectiveLines: string[] = [];

  for (const att of params.attachments) {
    if (!att.allowGeneration) {
      skippedVisualRefs.push({
        id: att.id,
        title: att.title,
        reason: 'Source permissions do not authorize image generation.',
      });
      continue;
    }

    const canSendNative =
      Boolean(att.nativeImageInput) &&
      isNativeRasterImageInput(att.nativeImageInput) &&
      referenceImages.length < MAX_NATIVE_VISUAL_REFERENCES;

    let groundingMode = 'Textual Directive';
    if (canSendNative && att.nativeImageInput) {
      referenceImages.push({
        objectId: att.sourceId,
        assetId: att.id,
        sourceCollection: att.sourceCollection,
        handle: att.handle,
        title: att.title,
        role: att.role,
        imageInput: att.nativeImageInput,
        allowGeneration: true,
        preserveDirectives: att.preserveDirectives,
      });
      groundingMode = `Native Visual Reference #${referenceImages.length}`;
    } else if (att.imageUrl && !isNativeRasterImageInput(att.imageUrl)) {
      skippedVisualRefs.push({
        id: att.id,
        title: att.title,
        reason: 'External/non-inline image URL grounded via structured metadata directive.',
      });
    } else if (att.nativeImageInput && referenceImages.length >= MAX_NATIVE_VISUAL_REFERENCES) {
      skippedVisualRefs.push({
        id: att.id,
        title: att.title,
        reason: `Exceeded ${MAX_NATIVE_VISUAL_REFERENCES} native visual inputs; grounded via structured directive.`,
      });
    }

    attachmentDirectiveLines.push(
      `- [${att.category.toUpperCase()} · @${att.handle} · role=${att.role} · ${groundingMode}] ${att.title}: ${att.summary}${
        att.note?.trim() ? ` | User direction: ${att.note.trim()}` : ''
      }`
    );
  }

  // Compile Darkroom treatment / art direction / chromatic calibration block if present
  let treatmentBlock = '';
  let appliedTreatmentLabel: string | undefined;
  const effectiveArtDir = hasPopulatedArtDirection(params.artDirectionOverride)
    ? params.artDirectionOverride
    : params.treatment?.artDirectionSpec;
  const effectiveChromatic =
    params.chromaticOverride?.swatches?.length
      ? normalizeChromaticCalibration(params.chromaticOverride)
      : params.treatment?.chromaticCalibration;

  if (params.treatment) {
    appliedTreatmentLabel = `${params.treatment.catalogueCode ? `${params.treatment.catalogueCode} · ` : ''}${params.treatment.name} v${params.treatment.version || 1}`;
    const cal = normalizeTreatmentCalibration(
      params.treatment.calibration || params.treatment.parameters
    );
    const compiled = compileTreatmentSpecFromCalibration({
      title: params.treatment.name,
      editorialCommentary: params.treatment.editorialCommentary || params.treatment.description,
      calibration: cal,
      positiveInstructions:
        params.treatment.editInstructions ||
        params.treatment.machineEditSpec?.positiveInstructions ||
        params.treatment.generativePrompt,
      preservationConstraints: params.treatment.machineEditSpec?.preservationConstraints,
      negativeConstraints: params.treatment.machineEditSpec?.negativeConstraints,
      artDirectionSpec: effectiveArtDir,
      chromaticCalibration: effectiveChromatic,
    });
    treatmentBlock = `ACTIVE DARKROOM TREATMENT & DIRECTION (${appliedTreatmentLabel}):\n${compiled.compiledPrompt}`;
  } else if (hasPopulatedArtDirection(effectiveArtDir) || effectiveChromatic?.swatches?.length) {
    const customSpec = compileTreatmentSpecFromCalibration({
      title: 'Standalone Direction Override',
      calibration: {},
      artDirectionSpec: effectiveArtDir,
      chromaticCalibration: effectiveChromatic,
    });
    treatmentBlock = `CUSTOM ART DIRECTION & CHROMATIC CALIBRATION:\n${customSpec.compiledPrompt}`;
    appliedTreatmentLabel = 'Custom Art Direction & Chromatic Spec';
  }

  const styleDirective =
    styleMode === 'anime'
      ? 'STYLE REGISTER: Fine-art editorial cel-shaded illustration & prestige anime art direction with architectural linework, atmospheric lighting, and tactile paper grain.'
      : styleMode === 'photographic'
        ? 'STYLE REGISTER: Unretouched medium-format gallery photography on 120 film, authentic optics, natural surface tactility, disciplined negative space.'
        : 'STYLE REGISTER: Museum-grade contemporary editorial monograph plate, disciplined composition, authentic materials, zero generic AI sheen.';

  const userPrompt = params.prompt.trim() ||
    (params.attachments.length > 0
      ? `Compose a cohesive standalone editorial plate uniting ${params.attachments.map((a) => `@${a.handle}`).join(', ')}.`
      : 'Compose a serene architectural editorial plate with museum-grade natural light and tactile materials.');

  const sections: string[] = [
    `STANDALONE PLATE COMMISSION: ${userPrompt}`,
    styleDirective,
  ];

  if (attachmentDirectiveLines.length > 0) {
    sections.push(
      `ATTACHED ARCHIVE REFERENCES & BINDINGS (${attachmentDirectiveLines.length}):\n${attachmentDirectiveLines.join('\n')}`
    );
  }

  if (params.correlationSummary?.trim()) {
    sections.push(
      `MULTIDIMENSIONAL DOLL ATTRIBUTE CORRELATION CONTEXT:\n${params.correlationSummary.trim()}`
    );
  }

  if (treatmentBlock) {
    sections.push(treatmentBlock);
  }

  const translationMode: 'translation' | 'interpretation' =
    referenceImages.length > 0 ? 'translation' : 'interpretation';

  return {
    prompt: sections.join('\n\n'),
    aspectRatio,
    size,
    studioQuality,
    translationMode,
    allowFallbackToInterpretation: true,
    referenceImages,
    visualRefCount: referenceImages.length,
    textOnlyRefCount: Math.max(0, attachmentDirectiveLines.length - referenceImages.length),
    skippedVisualRefs,
    appliedTreatmentLabel,
  };
}

import {
  Accession,
  Anchor,
  ReferenceBinding,
  SpecimenRecord,
  StudioLensSelection,
  StudioMediaItem,
  TreatmentRecipe,
} from '../types';
import type { MediaFile } from '../services/geminiService';
import {
  CANONICAL_TREATMENT_SETS,
  TreatmentSetManifest,
} from './editorialIntelligence';
import {
  StarTagCatalogItem,
  formatStarTag,
  resolveStarTagsForScene,
} from './starTagLedger';
import {
  computeCalibrationCssPreview,
  normalizeTreatmentCalibration,
} from './treatmentCompiler';

const GEMINI_SUPPORTED_INLINE_MIMES = new Set<string>([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/heic',
  'image/heif',
  'application/pdf',
  'audio/wav',
  'audio/mp3',
  'audio/mpeg',
  'audio/aac',
  'audio/ogg',
  'audio/flac',
  'audio/webm',
  'audio/mp4',
  'audio/x-m4a',
  'video/mp4',
  'video/mpeg',
  'video/mov',
  'video/quicktime',
  'video/avi',
  'video/x-flv',
  'video/mpg',
  'video/webm',
  'video/wmv',
  'video/3gpp',
]);

const MAX_INLINE_BASE64_CHARS = 24 * 1024 * 1024; // ~18 MB binary per inline part

export function normalizeBaseMimeType(rawMime?: string): string {
  if (!rawMime || typeof rawMime !== 'string') return '';
  const base = rawMime.split(';')[0].trim().toLowerCase();
  if (base === 'image/jpg') return 'image/jpeg';
  if (base === 'audio/x-wav') return 'audio/wav';
  if (base === 'audio/m4a') return 'audio/mp4';
  return base;
}

function isLikelyPureBase64(candidate: string): boolean {
  if (!candidate || candidate.length < 8) return false;
  if (/^(?:https?:|blob:|data:|\/)/i.test(candidate)) return false;
  const compact = candidate.replace(/\s+/g, '');
  if (compact.length % 4 === 1) return false;
  return /^[A-Za-z0-9+/]+={0,2}$/.test(compact);
}

function extractReadableTextFromSvg(svgRaw: string): string {
  if (!svgRaw) return '';
  const textMatches = Array.from(svgRaw.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/gi))
    .map((m) =>
      m[1]
        .replace(/<[^>]+>/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/\s+/g, ' ')
        .trim()
    )
    .filter(Boolean);
  return Array.from(new Set(textMatches)).slice(0, 6).join(' · ');
}

export interface ExtractedMediaPayload {
  pureBase64: string | null;
  normalizedMimeType: string;
  decodedTextSnippet?: string;
  externalUrl?: string;
}

export function extractPureBase64AndMime(
  rawDataOrUrl: string | undefined,
  declaredMimeType?: string,
  fallbackUrl?: string
): ExtractedMediaPayload {
  const normalizedDeclared = normalizeBaseMimeType(declaredMimeType);
  const source = (rawDataOrUrl || '').trim();

  if (!source) {
    if (fallbackUrl && /^(?:https?:|\/)/i.test(fallbackUrl.trim())) {
      return {
        pureBase64: null,
        normalizedMimeType: normalizedDeclared || 'text/uri-list',
        externalUrl: fallbackUrl.trim(),
      };
    }
    return { pureBase64: null, normalizedMimeType: normalizedDeclared };
  }

  // Case 1: Full data URI ("data:image/png;base64,..." or "data:image/svg+xml;utf8,...")
  if (source.startsWith('data:')) {
    const commaIdx = source.indexOf(',');
    if (commaIdx === -1) {
      return { pureBase64: null, normalizedMimeType: normalizedDeclared };
    }
    const header = source.slice(5, commaIdx);
    const body = source.slice(commaIdx + 1).trim();
    const headerMime = normalizeBaseMimeType(header.split(';')[0]);
    const effectiveMime = headerMime || normalizedDeclared;
    const isBase64Header = /;base64/i.test(header);

    if (effectiveMime === 'image/svg+xml' || effectiveMime.startsWith('text/')) {
      let decoded = body;
      try {
        if (isBase64Header && typeof Buffer !== 'undefined') {
          decoded = Buffer.from(body, 'base64').toString('utf8');
        } else if (isBase64Header && typeof atob === 'function') {
          decoded = atob(body);
        } else {
          decoded = decodeURIComponent(body);
        }
      } catch {
        decoded = body;
      }
      const snippet =
        effectiveMime === 'image/svg+xml'
          ? extractReadableTextFromSvg(decoded)
          : decoded.replace(/\s+/g, ' ').trim().slice(0, 240);
      return {
        pureBase64: null,
        normalizedMimeType: effectiveMime,
        decodedTextSnippet: snippet || undefined,
      };
    }

    if (isBase64Header) {
      const compact = body.replace(/\s+/g, '');
      if (isLikelyPureBase64(compact)) {
        return {
          pureBase64: compact,
          normalizedMimeType: effectiveMime || 'application/octet-stream',
        };
      }
    }

    return { pureBase64: null, normalizedMimeType: effectiveMime };
  }

  // Case 2: External or relative URL mistakenly stored in .data
  if (/^(?:https?:|blob:|\/)/i.test(source)) {
    return {
      pureBase64: null,
      normalizedMimeType: normalizedDeclared || 'text/uri-list',
      externalUrl: source,
    };
  }

  // Case 3: Raw SVG markup or base64 SVG
  if (normalizedDeclared === 'image/svg+xml' || source.startsWith('<svg')) {
    let decoded = source;
    if (!source.startsWith('<svg') && isLikelyPureBase64(source)) {
      try {
        if (typeof Buffer !== 'undefined') {
          decoded = Buffer.from(source.replace(/\s+/g, ''), 'base64').toString('utf8');
        } else if (typeof atob === 'function') {
          decoded = atob(source.replace(/\s+/g, ''));
        }
      } catch {
        decoded = '';
      }
    }
    return {
      pureBase64: null,
      normalizedMimeType: 'image/svg+xml',
      decodedTextSnippet: extractReadableTextFromSvg(decoded) || undefined,
    };
  }

  // Case 4: Pure base64 string
  const compact = source.replace(/\s+/g, '');
  if (isLikelyPureBase64(compact)) {
    return {
      pureBase64: compact,
      normalizedMimeType: normalizedDeclared || 'image/png',
    };
  }

  return {
    pureBase64: null,
    normalizedMimeType: normalizedDeclared || 'text/plain',
    decodedTextSnippet: source.slice(0, 200),
  };
}

export interface SanitizedMultimodalResult {
  inlineParts: Array<{ inlineData: { data: string; mimeType: string } }>;
  textualDescriptors: string[];
  mediaSummaries: string[];
}

export function sanitizeMultimodalInlineMedia(
  files: Array<{
    data?: string;
    mimeType?: string;
    url?: string;
    name?: string;
    type?: string;
    analysis?: string;
  }>
): SanitizedMultimodalResult {
  const inlineParts: Array<{ inlineData: { data: string; mimeType: string } }> = [];
  const textualDescriptors: string[] = [];
  const mediaSummaries: string[] = [];

  for (let i = 0; i < (files || []).length; i++) {
    const file = files[i];
    if (!file) continue;
    const label = (file.name || `${file.type || 'media'}_${i + 1}`).trim();
    const extracted = extractPureBase64AndMime(
      file.data || file.url,
      file.mimeType,
      file.url
    );
    const mime = extracted.normalizedMimeType || normalizeBaseMimeType(file.mimeType) || 'binary';

    if (
      extracted.pureBase64 &&
      GEMINI_SUPPORTED_INLINE_MIMES.has(mime) &&
      extracted.pureBase64.length <= MAX_INLINE_BASE64_CHARS
    ) {
      inlineParts.push({
        inlineData: {
          data: extracted.pureBase64,
          mimeType: mime,
        },
      });
      mediaSummaries.push(`${file.type || mime.split('/')[0]} (${mime}: ${label})`);
      if (file.analysis) {
        textualDescriptors.push(`Attached Media "${label}" (${mime}): ${file.analysis}`);
      }
    } else {
      mediaSummaries.push(`${file.type || 'reference'} (${mime}: ${label})`);
      const detailParts = [
        `Supplied Visual/Reference Asset "${label}" [${mime}]`,
        extracted.decodedTextSnippet ? `Inscribed content: "${extracted.decodedTextSnippet}"` : '',
        extracted.externalUrl && !extracted.externalUrl.startsWith('blob:')
          ? `Source URI: ${extracted.externalUrl}`
          : '',
        file.analysis ? `Notes: ${file.analysis}` : '',
      ].filter(Boolean);
      textualDescriptors.push(detailParts.join(' — '));
    }
  }

  return {
    inlineParts,
    textualDescriptors,
    mediaSummaries,
  };
}

export function toSpecimenAddressSlug(specimen: Pick<SpecimenRecord, 'starTag' | 'title'>): string {
  return (specimen.starTag || specimen.title || '')
    .replace(/^[\*@]+/, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export interface EnrichedReferenceBinding extends ReferenceBinding {
  title?: string;
  role?: string;
  excerpt?: string;
  category?: string;
  url?: string;
}

export interface ResolvedStudioSpecimensResult {
  starResolved: ReturnType<typeof resolveStarTagsForScene>;
  matchedSpecimens: SpecimenRecord[];
  specimenAccessions: Accession[];
  specimenMediaFiles: MediaFile[];
  resolvedReferenceBindings: EnrichedReferenceBinding[];
}

export function resolveStudioSpecimensAndTokens(params: {
  promptText: string;
  selectedSpecimenIds: string[];
  allSpecimens: SpecimenRecord[];
  starTagCatalog: StarTagCatalogItem[];
  explicitBindings?: ReferenceBinding[];
}): ResolvedStudioSpecimensResult {
  const {
    promptText,
    selectedSpecimenIds,
    allSpecimens,
    starTagCatalog,
    explicitBindings = [],
  } = params;

  const starResolved = resolveStarTagsForScene(promptText, starTagCatalog);

  // Extract @tokens typed or inserted into promptText
  const atTokens = new Set<string>(
    Array.from(String(promptText || '').matchAll(/(?:^|\s)@([a-zA-Z0-9._-]{2,64})/g)).map((m) =>
      m[1].toLowerCase()
    )
  );

  const selectedIdSet = new Set(selectedSpecimenIds || []);
  const starMatchedIds = new Set(
    starResolved.matchedItems
      .filter((item) => item.kind === 'specimen')
      .map((item) => item.id)
  );

  const matchedSpecimens: SpecimenRecord[] = [];
  const seenSpecimenIds = new Set<string>();

  for (const sp of allSpecimens || []) {
    const slug = toSpecimenAddressSlug(sp);
    const starSlug = (sp.starTag || '').replace(/^\*+/, '').toLowerCase();
    const isMatched =
      selectedIdSet.has(sp.id) ||
      starMatchedIds.has(sp.id) ||
      (slug && atTokens.has(slug)) ||
      (starSlug && atTokens.has(starSlug));

    if (isMatched && !seenSpecimenIds.has(sp.id)) {
      seenSpecimenIds.add(sp.id);
      matchedSpecimens.push(sp);
    }
  }

  // Build Accessions & MediaFiles from both matched Cabinet Specimens and any non-specimen *star-tag media assets
  const specimenAccessions: Accession[] = [];
  const specimenMediaFiles: MediaFile[] = [];
  const addedObjectIds = new Set<string>();

  matchedSpecimens.forEach((sp, idx) => {
    const rawMediaUrl =
      sp.assetDataUrl || sp.imageUrl || sp.dataUrl || sp.previewSvgUrl || '';
    const declaredMime =
      sp.mimeType ||
      (rawMediaUrl.startsWith('data:image/svg+xml') ? 'image/svg+xml' : 'image/png');
    const extracted = extractPureBase64AndMime(rawMediaUrl, declaredMime, rawMediaUrl);
    const starTag = formatStarTag(sp.starTag || sp.title, sp.id);
    const mediaType: 'image' | 'video' | 'audio' = declaredMime.startsWith('video/')
      ? 'video'
      : declaredMime.startsWith('audio/')
      ? 'audio'
      : 'image';

    addedObjectIds.add(sp.id);

    if (rawMediaUrl) {
      specimenAccessions.push({
        id: `spec_acc_${sp.id}`,
        accessionCode: `ACC.${String(idx + 1).padStart(3, '0')}`,
        editorialId: 'worktable_001',
        title: sp.title,
        subtitle: `Specimen Cabinet (${starTag} · ${sp.category})`,
        sourceKind: 'wardrobe',
        objectId: sp.id,
        starTag,
        mediaUrl: rawMediaUrl,
        mediaData: extracted.pureBase64 || undefined,
        mimeType: extracted.normalizedMimeType || declaredMime,
        mediaType,
        role: 'evidence',
        commentaryIds: [],
        touchpointIds: [],
        permissions: {
          analyze: true,
          publish: mediaType !== 'audio',
          transform: true,
        },
        order: idx + 1,
        createdAt: new Date(sp.updatedAt || sp.createdAt || Date.now()).toISOString(),
      });

      specimenMediaFiles.push({
        type: mediaType,
        url: rawMediaUrl,
        data: extracted.pureBase64 || rawMediaUrl,
        mimeType: extracted.normalizedMimeType || declaredMime,
        name: `${starTag.replace(/^\*/, '')}_${sp.title}`,
        accessionId: `spec_acc_${sp.id}`,
        analysis: `${sp.title} (${sp.category}): ${sp.description || 'Bound Cabinet specimen'}`,
        permissions: {
          analyze: true,
          publish: mediaType !== 'audio',
          transform: true,
        },
      });
    }
  });

  // Also preserve any *star-tag wardrobe/marker media assets not already added via matchedSpecimens
  starResolved.attachedMediaAssets.forEach((asset, idx) => {
    const matchingItem = starResolved.matchedItems.find(
      (it) => it.starTag === asset.starTag
    );
    if (matchingItem && addedObjectIds.has(matchingItem.id)) {
      return;
    }
    const order = specimenAccessions.length + idx + 1;
    const mediaUrl = asset.url || `data:${asset.mimeType};base64,${asset.data}`;
    const extracted = extractPureBase64AndMime(mediaUrl, asset.mimeType, asset.url);
    const mediaType: 'image' | 'video' | 'audio' = asset.mimeType.startsWith('video/')
      ? 'video'
      : asset.mimeType.startsWith('audio/')
      ? 'audio'
      : 'image';

    specimenAccessions.push({
      id: asset.ledgerId || `star_acc_${order}`,
      accessionCode: `ACC.${String(order).padStart(3, '0')}`,
      editorialId: 'worktable_001',
      title: asset.title || asset.starTag,
      subtitle: `Explicit Star-Tag Reference (${asset.starTag})`,
      sourceKind: 'wardrobe',
      objectId: matchingItem?.id || asset.ledgerId,
      starTag: asset.starTag,
      mediaUrl,
      mediaData: extracted.pureBase64 || asset.data,
      mimeType: extracted.normalizedMimeType || asset.mimeType,
      mediaType,
      role: 'evidence',
      commentaryIds: [],
      touchpointIds: [],
      permissions: {
        analyze: true,
        publish: mediaType !== 'audio',
        transform: true,
      },
      order,
      createdAt: new Date().toISOString(),
    });

    specimenMediaFiles.push({
      type: mediaType,
      url: mediaUrl,
      data: extracted.pureBase64 || asset.data,
      mimeType: extracted.normalizedMimeType || asset.mimeType,
      name: `${asset.starTag.replace(/^\*/, '')}_${asset.title || 'specimen'}`,
      analysis: `Cryptographic Ledger ${asset.ledgerId} (${asset.starTag})`,
    });
  });

  // Build unified ReferenceBindings so Stage 1, Stage 2, and Edition Desk ref counts reflect @, *, and Cabinet selections
  const bindingMap = new Map<string, EnrichedReferenceBinding>();
  for (const existing of explicitBindings) {
    bindingMap.set(existing.sourceObjectId || existing.id, {
      ...existing,
      title: (existing as EnrichedReferenceBinding).title || existing.objectName,
      role: (existing as EnrichedReferenceBinding).role || existing.roles?.[0] || 'narrative',
      excerpt: (existing as EnrichedReferenceBinding).excerpt || existing.userInstruction,
      url: existing.previewUrl,
    });
  }

  for (const sp of matchedSpecimens) {
    if (bindingMap.has(sp.id)) continue;
    const previewUrl = sp.imageUrl || sp.previewSvgUrl || sp.dataUrl || sp.assetDataUrl;
    const instruction = `${sp.category}: ${sp.description || sp.title}`.trim();
    bindingMap.set(sp.id, {
      id: sp.id,
      sourceObjectId: sp.id,
      sourceType: 'specimen',
      objectName: sp.title,
      previewUrl,
      roles: ['narrative', 'citation'],
      scope: 'zine',
      influenceStrength: 0.85,
      userInstruction: instruction,
      title: sp.title,
      role: 'specimen',
      excerpt: instruction,
      category: sp.category,
      url: previewUrl,
    });
  }

  for (const item of starResolved.matchedItems) {
    if (bindingMap.has(item.id)) continue;
    const instruction = `${item.category}: ${item.description || item.title}`.trim();
    bindingMap.set(item.id, {
      id: item.id,
      sourceObjectId: item.id,
      sourceType: item.kind === 'asset_theme' ? 'treatment' : 'specimen',
      objectName: item.title,
      previewUrl: item.assetDataUrl,
      roles: ['narrative', 'aesthetic'],
      scope: 'zine',
      influenceStrength: 0.8,
      userInstruction: instruction,
      title: item.title,
      role: item.kind,
      excerpt: instruction,
      category: item.category,
    });
  }

  return {
    starResolved,
    matchedSpecimens,
    specimenAccessions,
    specimenMediaFiles,
    resolvedReferenceBindings: Array.from(bindingMap.values()),
  };
}

function humanizeHashTagLabel(tag: string): string {
  return tag
    .replace(/^#+/, '')
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function resolveStudioAnchorsAndTopicTags(params: {
  promptText: string;
  activeAnchorIds: string[];
  approvedAnchors: Anchor[];
  customTopicTags: string[];
  uid?: string;
}): Anchor[] {
  const {
    promptText,
    activeAnchorIds,
    approvedAnchors,
    customTopicTags,
    uid = 'ghost_user',
  } = params;

  const result: Anchor[] = [];
  const seenLabels = new Set<string>();

  const pushAnchor = (anchor: Anchor) => {
    const key = (anchor.label || '').trim().toLowerCase();
    if (!key || seenLabels.has(key)) return;
    seenLabels.add(key);
    result.push(anchor);
  };

  // 1. Explicitly selected Anchors from AnchorsDrawer / @anchor addressing
  const activeIdSet = new Set(activeAnchorIds || []);
  for (const anc of approvedAnchors || []) {
    if (activeIdSet.has(anc.id)) {
      pushAnchor(anc);
    }
  }

  // 2. #hashtags from customTopicTags + inline #tags in promptText
  const inlineTags = Array.from(
    String(promptText || '').matchAll(/(?:^|\s)(#[a-zA-Z0-9_-]{2,48})/g)
  ).map((m) => m[1].toLowerCase());

  const allHashTags = Array.from(
    new Set(
      [...(customTopicTags || []), ...inlineTags]
        .map((t) => (t.startsWith('#') ? t.toLowerCase() : `#${t.toLowerCase()}`))
        .filter((t) => t.length >= 2)
    )
  );

  for (const hashTag of allHashTags) {
    const cleanSlug = hashTag.replace(/^#+/, '').toLowerCase();
    const humanized = humanizeHashTagLabel(hashTag);
    const existingApproved = (approvedAnchors || []).find((a) => {
      const anchorSlug = a.label
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '');
      return (
        a.label.toLowerCase() === humanized.toLowerCase() ||
        anchorSlug === cleanSlug ||
        (a.starTag || '').replace(/^\*+/, '').toLowerCase() === cleanSlug
      );
    });

    if (existingApproved) {
      pushAnchor(existingApproved);
    } else if (humanized) {
      pushAnchor({
        id: `tag_anchor_${cleanSlug}`,
        ownerId: uid,
        anchorType: 'theme',
        type: 'theme',
        label: humanized,
        title: humanized,
        starTag: formatStarTag(humanized),
        description: `Session #anchor motif (${hashTag})`,
        approvalState: 'applied',
        visibility: 'private',
        tags: [hashTag],
        source: 'studio_hashtag',
        createdAt: Date.now(),
      });
    }
  }

  return result;
}

export function mergeStudioAccessions(
  studioMediaItems: StudioMediaItem[],
  specimenAccessions: Accession[]
): Accession[] {
  const uploadedAccessions: Accession[] = (studioMediaItems || []).map((m, idx) => {
    const extracted = extractPureBase64AndMime(m.data || m.url, m.mimeType, m.url);
    const isPageLink = normalizeBaseMimeType(m.mimeType) === 'text/uri-list';
    return {
      id: m.id,
      accessionCode: m.accessionCode || `ACC.${String(idx + 1).padStart(3, '0')}`,
      editorialId: 'worktable_001',
      title: m.subjectContext || m.name,
      subtitle: m.touchpoint?.label || extracted.normalizedMimeType || m.mimeType,
      sourceKind: isPageLink ? 'external_url' : m.linkedObjectId ? 'wardrobe' : 'upload',
      objectId: m.linkedObjectId,
      starTag: m.starTag,
      sourceUrl: isPageLink ? m.url : undefined,
      mediaUrl: isPageLink ? undefined : m.url,
      mediaData: extracted.pureBase64 || undefined,
      mimeType: extracted.normalizedMimeType || m.mimeType,
      mediaType: m.type,
      role:
        m.targetSection === 'cover' ||
        m.role === 'facade' ||
        m.editorialRoles?.includes('facade')
          ? 'cover_candidate'
          : m.targetSection === 'act' ||
            m.targetSection === 'semiotic' ||
            m.targetSection === 'conclusion' ||
            typeof m.targetPlateNumber === 'number'
          ? 'evidence'
          : m.role === 'reference'
          ? 'inspiration'
          : 'evidence',
      ...(m.targetSection ? { targetSection: m.targetSection } : {}),
      ...(typeof m.targetPlateNumber === 'number'
        ? { targetPlateNumber: m.targetPlateNumber }
        : {}),
      commentaryIds: m.userCommentary ? [`comm_${m.id}`] : [],
      touchpointIds: m.touchpoint?.label ? [`tp_${m.id}`] : [],
      permissions: isPageLink ? {
        analyze: m.permissions?.analyze ?? true, publish: false, transform: false,
      } : m.permissions || {
        analyze: true,
        publish: m.type !== 'audio',
        transform: false,
      },
      order: idx + 1,
      createdAt: new Date(m.timestamp || Date.now()).toISOString(),
    };
  });

  const seenIds = new Set(uploadedAccessions.map((a) => a.id));
  const seenObjectIds = new Set(
    uploadedAccessions.map((a) => a.objectId).filter(Boolean) as string[]
  );

  const appendedSpecimens: Accession[] = [];
  for (const specAcc of specimenAccessions || []) {
    if (seenIds.has(specAcc.id)) continue;
    if (specAcc.objectId && seenObjectIds.has(specAcc.objectId)) continue;
    seenIds.add(specAcc.id);
    if (specAcc.objectId) seenObjectIds.add(specAcc.objectId);
    const nextOrder = uploadedAccessions.length + appendedSpecimens.length + 1;
    appendedSpecimens.push({
      ...specAcc,
      accessionCode: `ACC.${String(nextOrder).padStart(3, '0')}`,
      order: nextOrder,
    });
  }

  return [...uploadedAccessions, ...appendedSpecimens];
}

export interface VisualTreatmentPresentation {
  id: string;
  code: string;
  catalogueCode?: string;
  treatmentVersion?: number;
  shortTitle: string;
  fullName: string;
  badgeLabel: string;
  intensity: number;
  description: string;
  generativeDirective: string;
  palette: string[];
  cropRule: string;
  imageFilterClass: string;
  overlayTintClass: string;
  /** Calibration-accurate CSS filter derived from Darkroom optical analysis */
  cssFilter?: string;
  /** Subtle grain overlay opacity (0..0.36) derived from calibration */
  grainOpacity?: number;
  /** Highlight halation / bloom overlay opacity (0..0.22) derived from calibration */
  highlightOverlayOpacity?: number;
  /** Deep shadow cast hex color when extracted from a Darkroom reference */
  shadowTintHex?: string;
  /** Peak highlight / paper tint hex color when extracted from a Darkroom reference */
  highlightTintHex?: string;
  /** Complete art-direction specification directive for zine text + plate prompt replication */
  artDirectionSpecText?: string;
}

const HEX_COLOR_RE = /#[0-9a-fA-F]{6}\b/;

function extractHexFromString(value?: string | null): string | undefined {
  if (!value) return undefined;
  const match = String(value).match(HEX_COLOR_RE);
  return match ? match[0].toUpperCase() : undefined;
}

export function resolveVisualTreatmentPresentation(
  treatmentOrId?: Partial<TreatmentSetManifest & TreatmentRecipe> | string | null,
  intensity: number = 75,
  customRecipes: TreatmentRecipe[] = []
): VisualTreatmentPresentation | null {
  if (!treatmentOrId) return null;

  const clampedIntensity = Math.max(15, Math.min(100, Math.round(Number(intensity) || 75)));
  let matched: (Partial<TreatmentSetManifest> & Partial<TreatmentRecipe>) | undefined;

  if (typeof treatmentOrId === 'string') {
    const cleanId = treatmentOrId.trim();
    if (!cleanId) return null;
    matched =
      CANONICAL_TREATMENT_SETS.find(
        (c) => c.id === cleanId || c.code.toLowerCase() === cleanId.toLowerCase()
      ) || customRecipes.find((r) => r.id === cleanId);
    if (!matched) {
      matched = {
        id: cleanId,
        name: cleanId.replace(/^treatment_\d+_/, '').replace(/_/g, ' '),
        shortTitle: cleanId.replace(/^treatment_\d+_/, '').replace(/_/g, ' '),
        description: 'Applied non-destructive visual treatment recipe.',
      };
    }
  } else {
    const canonical = CANONICAL_TREATMENT_SETS.find((c) => c.id === treatmentOrId.id);
    matched = canonical ? { ...canonical, ...treatmentOrId } : treatmentOrId;
  }

  const id = matched.id || 'custom_treatment';
  const shortTitle =
    matched.shortTitle ||
    matched.name?.split('—')[0]?.trim() ||
    matched.name ||
    'Treatment';
  const isCanonicalSet = Boolean(matched.code);
  const code = isCanonicalSet
    ? matched.code!
    : matched.catalogueCode
      ? `${matched.catalogueCode} · ${shortTitle}`
      : shortTitle;
  const fullName = matched.name || shortTitle;
  const resolvedVersion = matched.treatmentVersion || matched.version;
  const verSuffix = !isCanonicalSet && resolvedVersion ? ` · v${resolvedVersion}` : '';
  const badgeLabel = `${code}${verSuffix} · ${clampedIntensity}%`;
  const strong = clampedIntensity >= 60;

  let imageFilterClass = 'contrast-105';
  let overlayTintClass = 'bg-stone-500/10 mix-blend-multiply';

  if (id.includes('obscura') || (matched.parameters?.saturation ?? 100) <= 25) {
    imageFilterClass = strong
      ? 'grayscale contrast-125 brightness-95'
      : 'grayscale-[0.65] contrast-110 brightness-98';
    overlayTintClass = 'bg-zinc-900/15 mix-blend-luminosity';
  } else if (id.includes('archive') || matched.parameters?.blendMode === 'multiply') {
    imageFilterClass = strong
      ? 'sepia-[0.24] contrast-95 brightness-[1.02]'
      : 'sepia-[0.14] contrast-98';
    overlayTintClass = 'bg-amber-900/10 mix-blend-multiply';
  } else if (id.includes('oxblood') || matched.parameters?.blendMode === 'overlay') {
    imageFilterClass = strong
      ? 'contrast-115 saturate-[1.18] -hue-rotate-6'
      : 'contrast-105 saturate-110 -hue-rotate-3';
    overlayTintClass = 'bg-rose-950/15 mix-blend-overlay';
  } else if (id.includes('refraction') || matched.parameters?.blendMode === 'screen') {
    imageFilterClass = strong
      ? 'contrast-110 saturate-110 brightness-105'
      : 'contrast-105 saturate-105';
    overlayTintClass = 'bg-emerald-500/10 mix-blend-screen';
  }

  // Exact chromatic palette preservation (no arbitrary green injection when Darkroom palette exists)
  const resolvedPalette: string[] =
    Array.isArray(matched.palette) && matched.palette.length >= 3
      ? matched.palette
          .filter((hex): hex is string => typeof hex === 'string' && hex.trim().length > 0)
          .slice(0, 6)
      : matched.parameters?.duotoneTint
      ? ['#FAF8F5', matched.parameters.duotoneTint, '#1C1917']
      : [];

  // Calibration-accurate live CSS grade derived from Darkroom optical parameters
  const rawCalibration = matched.calibration || matched.parameters || null;
  let cssFilter: string | undefined;
  let grainOpacity: number | undefined;
  let highlightOverlayOpacity: number | undefined;
  let shadowTintHex: string | undefined;
  let highlightTintHex: string | undefined;

  if (rawCalibration) {
    const norm = normalizeTreatmentCalibration(rawCalibration);
    const alpha = clampedIntensity / 100;
    const lerp = (neutral: number, target: number) =>
      Math.round(neutral + (target - neutral) * alpha);

    const scaledCal = {
      ...norm,
      contrast: lerp(40, norm.contrast),
      brightness: lerp(50, norm.brightness),
      saturation: lerp(69, norm.saturation),
      temperature: lerp(50, norm.temperature),
      grain: Math.round(norm.grain * alpha),
      highlightSoftness: Math.round(norm.highlightSoftness * alpha),
      cyanToning: Math.round((norm.cyanToning || 0) * alpha),
      hsl: norm.hsl
        ? {
            ...norm.hsl,
            hueShift: Math.round(norm.hsl.hueShift * alpha),
            saturationShift: lerp(69, norm.hsl.saturationShift),
            luminanceShift: lerp(50, norm.hsl.luminanceShift),
          }
        : undefined,
    };
    const preview = computeCalibrationCssPreview(scaledCal);
    cssFilter = preview.filter;
    grainOpacity = preview.grainOpacity;
    highlightOverlayOpacity = preview.highlightOverlayOpacity;

    shadowTintHex =
      extractHexFromString(norm.hsl?.shadowTint) ||
      extractHexFromString(norm.duotoneTint) ||
      resolvedPalette[0];
    highlightTintHex =
      extractHexFromString(norm.hsl?.highlightTint) ||
      resolvedPalette[resolvedPalette.length - 1];
  } else if (resolvedPalette.length >= 2) {
    shadowTintHex = resolvedPalette[0];
    highlightTintHex = resolvedPalette[resolvedPalette.length - 1];
  }

  // Compile rich Art Direction Spec directive for zine text, visualPalette, and plate prompts
  const specSections: string[] = [];
  if (matched.editorialCommentary) {
    specSections.push(`Editorial art direction: ${matched.editorialCommentary}`);
  } else if (matched.description) {
    specSections.push(`Visual brief: ${matched.description}`);
  }
  if (matched.machineEditSpec?.compiledPrompt) {
    specSections.push(`Optical replication directive: ${matched.machineEditSpec.compiledPrompt}`);
  } else if (matched.generativeDirective) {
    specSections.push(`Optical replication directive: ${matched.generativeDirective}`);
  }
  if (resolvedPalette.length > 0) {
    specSections.push(
      `Exact chromatic palette tokens (preserve faithfully in visualPalette, colorTheory, and plate imagePrompts): ${resolvedPalette.join(', ')}`
    );
  }
  if (rawCalibration) {
    const norm = normalizeTreatmentCalibration(rawCalibration);
    specSections.push(
      `Optical calibration: contrast ${norm.contrast}/100, brightness ${norm.brightness}/100, saturation ${norm.saturation}/100, temperature ${norm.temperature}/100, grain ${norm.grain}/100, highlight softness ${norm.highlightSoftness}/100${
        norm.hsl?.shadowTint ? `, shadow tint ${norm.hsl.shadowTint}` : ''
      }${norm.hsl?.highlightTint ? `, highlight tint ${norm.hsl.highlightTint}` : ''}.`
    );
  }
  if (
    Array.isArray(matched.machineEditSpec?.negativeConstraints) &&
    matched.machineEditSpec.negativeConstraints.length > 0
  ) {
    specSections.push(
      `Avoid: ${matched.machineEditSpec.negativeConstraints.slice(0, 6).join('; ')}.`
    );
  }
  const artDirectionSpecText = specSections.join(' ');

  return {
    id,
    code,
    catalogueCode: matched.catalogueCode,
    treatmentVersion: resolvedVersion,
    shortTitle,
    fullName,
    badgeLabel,
    intensity: clampedIntensity,
    description: matched.description || 'Non-destructive darkroom treatment.',
    generativeDirective:
      matched.generativeDirective ||
      matched.machineEditSpec?.compiledPrompt ||
      `Apply ${fullName} (${matched.description || 'tactile darkroom grading'}) at ${clampedIntensity}% intensity while preserving subject fidelity.`,
    palette: resolvedPalette,
    cropRule: matched.cropRule || 'Non-Destructive Archival Plate Frame',
    imageFilterClass,
    overlayTintClass,
    cssFilter,
    grainOpacity,
    highlightOverlayOpacity,
    shadowTintHex,
    highlightTintHex,
    artDirectionSpecText,
  };
}

const INLINE_DATA_URI_RE = /^data:[^;,]+(?:;[^;,]*)*,/i;

function isOversizedBase64String(val: string, threshold = 24_000): boolean {
  if (val.length <= threshold) return false;
  if (INLINE_DATA_URI_RE.test(val)) return true;
  // Detect raw base64 blobs mistakenly stored in non-media fields
  const sample = val.slice(0, 256).replace(/\s+/g, '');
  return sample.length >= 128 && /^[A-Za-z0-9+/=]+$/.test(sample);
}

/**
 * Recursively strips inline `data:` URIs and oversized base64 blobs from
 * metadata/options objects sent to `/api/gemini/*` endpoints so reverse proxies
 * (Cloud Run / AI Studio / Vercel) never reject generation requests with HTTP 413.
 */
export function stripInlineDataUrisDeep<T>(value: T, depth = 0): T {
  if (value === null || value === undefined || depth > 8) return value;
  if (typeof value === 'string') {
    if (INLINE_DATA_URI_RE.test(value)) {
      // Allow tiny SVG/icon placeholders (< 2 KB), strip anything larger
      if (value.length <= 2048) return value;
      return undefined as unknown as T;
    }
    if (isOversizedBase64String(value)) {
      return undefined as unknown as T;
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => stripInlineDataUrisDeep(item, depth + 1)) as unknown as T;
  }
  if (typeof value === 'object') {
    const out: Record<string, any> = {};
    for (const [key, entry] of Object.entries(value as Record<string, any>)) {
      if (entry === undefined) continue;
      if (
        (key === 'mediaData' || key === 'referenceThumbnailUrl' || key === 'rawBase64') &&
        typeof entry === 'string' &&
        (entry.length > 2048 || INLINE_DATA_URI_RE.test(entry))
      ) {
        continue;
      }
      const cleaned = stripInlineDataUrisDeep(entry, depth + 1);
      if (cleaned !== undefined) {
        out[key] = cleaned;
      }
    }
    return out as T;
  }
  return value;
}

export function stripHeavyMediaFromRequestOptions<T extends Record<string, any>>(
  options: T
): T {
  const clone: Record<string, any> = { ...options };
  if (Array.isArray(clone.accessions)) {
    clone.accessions = clone.accessions.map((acc: any) => ({
      ...acc,
      mediaData: undefined,
      mediaUrl:
        typeof acc?.mediaUrl === 'string' && acc.mediaUrl.startsWith('data:')
          ? `data:${acc.mimeType || 'image/png'};[omitted-inline-accession]`
          : acc?.mediaUrl,
    }));
  }
  if (Array.isArray(clone.touchpoints)) {
    clone.touchpoints = clone.touchpoints.map((tp: any) => ({
      ...tp,
      assetUrl:
        typeof tp?.assetUrl === 'string' && tp.assetUrl.startsWith('data:')
          ? undefined
          : tp?.assetUrl,
    }));
  }
  if (typeof clone.facadeUrl === 'string' && clone.facadeUrl.startsWith('data:')) {
    clone.facadeUrl = '[explicit-facade-supplied]';
  }
  return stripInlineDataUrisDeep(clone) as T;
}

/**
 * Extracts only the lightweight UserProfile fields read by `/api/gemini/*` endpoints,
 * preventing heavy profile portraits, Identity Vault images, or Tailor contact-sheet
 * base64 blobs from inflating generation request bodies into HTTP 413 errors.
 */
export function compactUserProfileForRequest(profile: any): Record<string, any> | null {
  if (!profile || typeof profile !== 'object') return null;
  const compact: Record<string, any> = {
    uid: profile.uid,
    handle: profile.handle,
    displayName: profile.displayName,
    currentSeason: profile.currentSeason,
    processingMode: profile.processingMode,
    coreNeed: profile.coreNeed,
    preferredLanguage: profile.preferredLanguage,
  };
  if (profile.tasteProfile && typeof profile.tasteProfile === 'object') {
    compact.tasteProfile = stripInlineDataUrisDeep({
      inspirations: profile.tasteProfile.inspirations,
      archetypes: profile.tasteProfile.archetypes,
      aestheticNotes: profile.tasteProfile.aestheticNotes,
      favoriteColors: profile.tasteProfile.favoriteColors,
    });
  }
  return compact;
}

export async function downscaleBase64ImageForTransport(
  rawBase64OrDataUrl: string,
  mimeType: string,
  maxDimension = 1280,
  jpegQuality = 0.78
): Promise<{ data: string; mimeType: string; didCompress: boolean }> {
  const extracted = extractPureBase64AndMime(rawBase64OrDataUrl, mimeType);
  const pure = extracted.pureBase64;
  const normMime = extracted.normalizedMimeType || normalizeBaseMimeType(mimeType) || 'image/jpeg';
  if (!pure) {
    return { data: rawBase64OrDataUrl, mimeType: normMime, didCompress: false };
  }
  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    typeof Image === 'undefined' ||
    !normMime.startsWith('image/') ||
    normMime === 'image/svg+xml'
  ) {
    return { data: pure, mimeType: normMime, didCompress: false };
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = (result: { data: string; mimeType: string; didCompress: boolean }) => {
      if (settled) return;
      settled = true;
      clearTimeout(guardTimer);
      resolve(result);
    };
    const guardTimer = setTimeout(() => {
      finish({ data: pure, mimeType: normMime, didCompress: false });
    }, 6_000);
    try {
      const img = new Image();
      img.onload = () => {
        try {
          const srcW = img.naturalWidth || img.width || 0;
          const srcH = img.naturalHeight || img.height || 0;
          if (!srcW || !srcH) {
            finish({ data: pure, mimeType: normMime, didCompress: false });
            return;
          }
          const scale = Math.min(1, maxDimension / Math.max(srcW, srcH));
          const targetW = Math.max(1, Math.round(srcW * scale));
          const targetH = Math.max(1, Math.round(srcH * scale));
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            finish({ data: pure, mimeType: normMime, didCompress: false });
            return;
          }
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, targetW, targetH);
          ctx.drawImage(img, 0, 0, targetW, targetH);
          const dataUrl = canvas.toDataURL('image/jpeg', jpegQuality);
          const commaIdx = dataUrl.indexOf(',');
          const nextBase64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : '';
          if (nextBase64 && nextBase64.length < pure.length) {
            finish({ data: nextBase64, mimeType: 'image/jpeg', didCompress: true });
            return;
          }
        } catch {
          // Fall back to original
        }
        finish({ data: pure, mimeType: normMime, didCompress: false });
      };
      img.onerror = () => finish({ data: pure, mimeType: normMime, didCompress: false });
      img.src = `data:${normMime};base64,${pure}`;
    } catch {
      finish({ data: pure, mimeType: normMime, didCompress: false });
    }
  });
}

export interface CompactTransportMediaFile {
  contextSourceVersionId?: string;
  permissions?: MediaFile['permissions'];
  type: MediaFile['type'];
  data?: string;
  mimeType: string;
  url?: string;
  name?: string;
  analysis?: string;
}

export interface CompactMediaTransportResult {
  files: CompactTransportMediaFile[];
  droppedBatonVersionIds: string[];
  totalBase64Chars: number;
}

/**
 * Prepares attached media files for HTTP JSON transport to `/api/gemini/*`:
 * 1. Never duplicates `url` when `url` is a `data:` URI (eliminates 2x bloat).
 * 2. Downscales large images via canvas so high-res phone photos shrink from
 *    5-12 MB down to ~120-250 KB without hurting Gemini vision accuracy.
 * 3. Enforces a safe total JSON budget (`maxTotalBase64Chars`, default ~2.4 MB)
 *    so requests never trip reverse-proxy 413 Payload Too Large limits.
 */
export async function compactMediaFilesForTransport(
  files: MediaFile[],
  config: {
    maxDimension?: number;
    jpegQuality?: number;
    perImageCompressThreshold?: number;
    maxTotalBase64Chars?: number;
    forceCompressAllImages?: boolean;
  } = {}
): Promise<CompactMediaTransportResult> {
  const maxDimension = config.maxDimension ?? 1280;
  const jpegQuality = config.jpegQuality ?? 0.78;
  const perImageCompressThreshold = config.perImageCompressThreshold ?? 220_000;
  const maxTotalBase64Chars = config.maxTotalBase64Chars ?? 2_400_000;
  const droppedBatonVersionIds: string[] = [];

  const prepared: CompactTransportMediaFile[] = [];

  for (const f of files || []) {
    const extracted = extractPureBase64AndMime(f.data || f.url, f.mimeType, f.url);
    const normMime = extracted.normalizedMimeType || normalizeBaseMimeType(f.mimeType) || 'image/jpeg';
    const safeExternalUrl =
      f.url && !f.url.startsWith('blob:') && !f.url.startsWith('data:')
        ? f.url
        : undefined;

    let dataStr = extracted.pureBase64 || '';
    let mimeStr = normMime;
    let batonId = f.contextSourceVersionId;

    const isRasterImage =
      mimeStr.startsWith('image/') && mimeStr !== 'image/svg+xml';

    // Compress non-baton raster images proactively (and baton images if forced on retry)
    if (
      isRasterImage &&
      dataStr &&
      (config.forceCompressAllImages ||
        (!batonId && dataStr.length > perImageCompressThreshold))
    ) {
      const compressed = await downscaleBase64ImageForTransport(
        dataStr,
        mimeStr,
        maxDimension,
        jpegQuality
      );
      if (compressed.didCompress) {
        if (batonId) {
          droppedBatonVersionIds.push(batonId);
          batonId = undefined;
        }
        dataStr = compressed.data;
        mimeStr = compressed.mimeType;
      }
    }

    prepared.push({
      ...(batonId ? { contextSourceVersionId: batonId } : {}),
      permissions: f.permissions,
      type: f.type,
      data: dataStr || undefined,
      mimeType: mimeStr,
      url: safeExternalUrl,
      name: f.name,
      analysis: f.analysis,
    });
  }

  const measureTotal = () =>
    prepared.reduce((sum, item) => sum + (item.data ? item.data.length : 0), 0);

  // Pass 2: If total base64 still exceeds the safe transport ceiling, downscale ALL raster images (including baton items)
  if (measureTotal() > maxTotalBase64Chars) {
    const tightMaxDim = Math.min(maxDimension, 960);
    const tightQuality = Math.min(jpegQuality, 0.68);
    for (const item of prepared) {
      if (!item.data) continue;
      if (item.mimeType.startsWith('image/') && item.mimeType !== 'image/svg+xml') {
        const compressed = await downscaleBase64ImageForTransport(
          item.data,
          item.mimeType,
          tightMaxDim,
          tightQuality
        );
        if (compressed.didCompress) {
          if (item.contextSourceVersionId) {
            droppedBatonVersionIds.push(item.contextSourceVersionId);
            delete item.contextSourceVersionId;
          }
          item.data = compressed.data;
          item.mimeType = compressed.mimeType;
        }
      }
    }
  }

  // Pass 3: If STILL over ceiling (e.g. many images or huge video/audio blobs), omit raw inline data from the largest items while keeping metadata/URL/analysis so generation succeeds
  if (measureTotal() > maxTotalBase64Chars) {
    const bySizeDesc = prepared
      .map((item, idx) => ({ idx, len: item.data?.length || 0 }))
      .sort((a, b) => b.len - a.len);

    for (const entry of bySizeDesc) {
      if (measureTotal() <= maxTotalBase64Chars) break;
      if (entry.len === 0) continue;
      const item = prepared[entry.idx];
      if (item.contextSourceVersionId) {
        droppedBatonVersionIds.push(item.contextSourceVersionId);
        delete item.contextSourceVersionId;
      }
      const sizeKb = Math.round((entry.len * 0.75) / 1024);
      item.data = undefined;
      item.analysis = [
        item.analysis,
        `Large ${item.type} attachment (${item.mimeType}, ~${sizeKb} KB) referenced by metadata to stay within upload size limits.`,
      ]
        .filter(Boolean)
        .join(' ');
    }
  }

  return {
    files: prepared,
    droppedBatonVersionIds,
    totalBase64Chars: measureTotal(),
  };
}

/**
 * Keeps `editorialBaton` consistent with `mediaFiles` when an oversized Pocket Baton image
 * had to be downscaled or omitted for HTTP transport compaction.
 */
export function pruneEditorialBatonForTransport(
  editorialBaton: any,
  droppedVersionIds: string[],
  presentVersionIds?: string[]
): any {
  if (!editorialBaton) {
    return editorialBaton;
  }
  const hasDropped = Array.isArray(droppedVersionIds) && droppedVersionIds.length > 0;
  const hasPresentFilter = Array.isArray(presentVersionIds);
  if (!hasDropped && !hasPresentFilter) {
    return editorialBaton;
  }
  const dropped = new Set(droppedVersionIds || []);
  const present = hasPresentFilter ? new Set(presentVersionIds) : null;
  const keepId = (id: unknown): id is string =>
    typeof id === 'string' && !dropped.has(id) && (!present || present.has(id));

  const nextGrants = Array.isArray(editorialBaton.grants)
    ? editorialBaton.grants.filter((g: any) => keepId(g?.sourceVersionId))
    : [];
  const nextSelected = Array.isArray(editorialBaton.selectedSourceVersionIds)
    ? editorialBaton.selectedSourceVersionIds.filter((id: string) => keepId(id))
    : [];
  if (nextGrants.length === 0 || nextSelected.length === 0) {
    return undefined;
  }
  return {
    ...editorialBaton,
    grants: nextGrants,
    selectedSourceVersionIds: nextSelected,
  };
}

export function formatActiveLensesSummary(lenses?: StudioLensSelection[]): string[] {
  if (!Array.isArray(lenses) || lenses.length === 0) return [];
  return lenses.map((l) => {
    const pct = Math.round((Number(l.weight) || 0.75) * 100);
    const label = l.id.charAt(0).toUpperCase() + l.id.slice(1);
    return l.mode ? `${label} (${l.mode}, ${pct}%)` : `${label} (${pct}%)`;
  });
}


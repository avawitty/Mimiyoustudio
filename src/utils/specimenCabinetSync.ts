import {
  Anchor,
  InlineReferenceVisibility,
  ReferenceApplicationTarget,
  ReferenceBinding,
  SpecimenAffiliateMeta,
  SpecimenRecord,
  WardrobeItem,
  ZineReferenceSnapshot,
} from '../types';
import {
  computeCryptographicLedger,
  formatStarTag,
  StarTagCatalogItem,
} from './starTagLedger';

export interface EditCabinetObjectInput {
  id: string;
  title: string;
  brand?: string;
  category?: string;
  imageUrl?: string;
  colorPalette?: string[];
  color?: string;
  materialNotes?: string;
  materials?: string;
  conceptualBrief?: string;
  curatorNote?: string;
  description?: string;
  productUrl?: string;
  affiliateUrl?: string;
  merchant?: string;
  price?: string | number;
  tags?: string[];
  starTag?: string;
}

export interface SuggestedAttributeMarker {
  id: string;
  starTag: string;
  label: string;
  materialDefinition: string;
  kind: 'material' | 'finish' | 'silhouette' | 'conceptual';
}

const COLOR_KEYWORD_HEX_MAP: Array<[RegExp, string]> = [
  [/\b(obsidian|onyx|jet|pitch|ebony|noir|black)\b/i, '#1C1917'],
  [/\b(charcoal|graphite|slate|ash|smoke)\b/i, '#3F3C3A'],
  [/\b(ivory|alabaster|chalk|bone|cream|ecru|parchment|off-white|white)\b/i, '#F5F2EB'],
  [/\b(travertine|limestone|sandstone|stone|oat|linen|taupe|putty|beige|camel)\b/i, '#D6CEBE'],
  [/\b(terracotta|rust|sienna|ochre|clay|umber|cognac|chestnut)\b/i, '#9A4B2E'],
  [/\b(espresso|walnut|mahogany|cocoa|brown|sepia|bronze)\b/i, '#4E3629'],
  [/\b(brass|gilt|gold|champagne|amber|honey)\b/i, '#B08D57'],
  [/\b(silver|pewter|steel|chrome|titanium|platinum|mercury)\b/i, '#A8ADB3'],
  [/\b(moss|olive|sage|forest|pine|emerald|jade|celadon|verdigris|green)\b/i, '#3D5A47'],
  [/\b(cobalt|indigo|navy|midnight|lapis|prussian|denim|selvedge|blue)\b/i, '#25395C'],
  [/\b(oxblood|burgundy|merlot|crimson|garnet|vermilion|red|wine)\b/i, '#6B1F2A'],
  [/\b(blush|rose|mauve|dusty pink|petal)\b/i, '#C9A2A0'],
  [/\b(plum|aubergine|violet|fig|amethyst)\b/i, '#4A314D'],
];

const HEX_PATTERN = /^#[0-9A-Fa-f]{6}$/;

export function normalizeHexPalette(
  explicitHexes?: string[],
  descriptiveText?: string
): string[] {
  const out: string[] = [];
  const push = (hex: string) => {
    const upper = hex.trim().toUpperCase();
    if (HEX_PATTERN.test(upper) && !out.includes(upper)) {
      out.push(upper);
    }
  };

  for (const h of explicitHexes || []) {
    if (typeof h === 'string') push(h);
  }

  const text = String(descriptiveText || '');
  const embeddedHexMatches = text.match(/#[0-9A-Fa-f]{6}\b/g) || [];
  for (const m of embeddedHexMatches) {
    push(m);
  }

  for (const [pattern, hex] of COLOR_KEYWORD_HEX_MAP) {
    if (out.length >= 4) break;
    if (pattern.test(text)) {
      push(hex);
    }
  }

  if (out.length === 0) {
    return ['#1C1917', '#D6CEBE', '#F7F4EE'];
  }
  return out.slice(0, 5);
}

export function sanitizeHttpsUrl(raw?: string): string | undefined {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return undefined;
  if (/^https?:\/\//i.test(trimmed)) return trimmed.slice(0, 2000);
  return undefined;
}

export function buildSpecimenFromWardrobeItem(
  ownerId: string,
  item: WardrobeItem,
  visibilityOverride?: Partial<InlineReferenceVisibility>
): SpecimenRecord {
  const now = Date.now();
  const starTag = formatStarTag(item.starTag || item.title, item.id);
  const rawPreview =
    item.images?.find((img) => img.isPrimary)?.url ||
    item.imageUrl ||
    item.assetDataUrl ||
    '';
  const safePreview =
    rawPreview && (!rawPreview.startsWith('data:') || rawPreview.length <= 180_000)
      ? rawPreview
      : undefined;

  const materialParts = [
    item.materials || item.fiber,
    item.silhouette ? `Silhouette: ${item.silhouette}` : '',
    item.color ? `Tone: ${item.color}` : '',
    item.care ? `Care: ${item.care}` : '',
  ].filter(Boolean);
  const materialNotes =
    materialParts.join(' · ') || 'Archival garment specimen with tactile drape and finish.';

  const obsNotes = (item.observations || [])
    .slice(0, 2)
    .map((o) => o.note)
    .filter(Boolean)
    .join(' ');
  const conceptualBrief =
    [
      item.stylingNotes,
      item.makerProvenanceNotes,
      obsNotes,
      item.brandOrMaker
        ? `${item.brandOrMaker} ${item.title} — ${item.category} study.`
        : `${item.title} — ${item.category} study.`,
    ]
      .filter(Boolean)
      .join(' ')
      .trim()
      .slice(0, 600);

  const paletteHex = normalizeHexPalette(
    undefined,
    [item.color, item.materials, item.fiber, item.title, ...(item.aestheticTags || [])]
      .filter(Boolean)
      .join(' ')
  );

  const productUrl = sanitizeHttpsUrl(item.sourceUrl || item.affiliateUrl);
  const affiliateUrl = sanitizeHttpsUrl(item.affiliateUrl);
  const affiliateMeta: SpecimenAffiliateMeta | undefined =
    affiliateUrl || item.brandOrMaker || typeof item.purchasePrice === 'number'
      ? {
          merchant: item.brandOrMaker || undefined,
          affiliateUrl,
          disclosure: affiliateUrl ? 'Curated affiliate link' : undefined,
          priceDisplay:
            typeof item.purchasePrice === 'number' ? `$${item.purchasePrice}` : undefined,
          currency: typeof item.purchasePrice === 'number' ? 'USD' : undefined,
        }
      : undefined;

  const defaultVisibility: InlineReferenceVisibility = {
    showInlineInZine: visibilityOverride?.showInlineInZine ?? true,
    showOutboundProductLink:
      visibilityOverride?.showOutboundProductLink ?? Boolean(productUrl && item.visibility === 'public'),
  };

  const specimenId = `spec_wardrobe_${item.id}`;
  const description = [
    item.brandOrMaker ? `${item.brandOrMaker} — ${item.title}` : item.title,
    materialNotes,
  ]
    .filter(Boolean)
    .join(' · ');

  const ledger =
    item.ledger ||
    computeCryptographicLedger({
      id: specimenId,
      starTag,
      title: item.title,
      category: item.category,
      description,
      assetPayload: safePreview,
      timestampMs: now,
      isApproved: true,
    });

  const tags = Array.from(
    new Set(
      [
        starTag,
        'wardrobe',
        item.category.toLowerCase(),
        (item.brandOrMaker || '').toLowerCase(),
        (item.color || '').toLowerCase(),
        ...(item.aestheticTags || []).map((t) => t.toLowerCase()),
      ].filter(Boolean)
    )
  );

  return {
    id: specimenId,
    ownerId: ownerId || 'ghost_user',
    createdAt: Date.parse(item.createdAt) || now,
    updatedAt: now,
    schemaVersion: 2,
    source: 'wardrobe',
    sourceType: 'wardrobe',
    sourceRecordId: item.id,
    approvalState: 'approved',
    visibility: item.visibility || 'private',
    title: item.title,
    code: item.specimenCode || `WARDROBE // ${starTag.replace(/^\*/, '').toUpperCase()}`,
    starTag,
    category: item.category === 'Objects & Accessories' ? 'Object' : 'Garment',
    description,
    notes: conceptualBrief,
    materialNotes,
    conceptualBrief,
    paletteHex,
    productUrl,
    affiliateMeta,
    defaultVisibility,
    tags,
    structuredSpec: {
      SourceType: 'Wardrobe',
      Brand: item.brandOrMaker || 'Independent Atelier',
      Category: item.category,
      Materials: materialNotes,
      Palette: paletteHex.join(', '),
      SpecimenTag: starTag,
      ...(productUrl ? { ProductUrl: productUrl } : {}),
    },
    imageUrl: safePreview,
    assetName: item.assetName,
    mimeType: item.assetMimeType || 'image/jpeg',
    ledger,
  };
}

export function buildSpecimenFromEditObject(
  ownerId: string,
  obj: EditCabinetObjectInput,
  parentEdit?: { id?: string; title?: string },
  visibilityOverride?: Partial<InlineReferenceVisibility>
): SpecimenRecord {
  const now = Date.now();
  const baseSlug = obj.starTag || `edit-${obj.title}`;
  const starTag = formatStarTag(baseSlug, obj.id);
  const safePreview =
    obj.imageUrl && (!obj.imageUrl.startsWith('data:') || obj.imageUrl.length <= 180_000)
      ? obj.imageUrl
      : undefined;

  const materialNotes = (
    obj.materialNotes ||
    obj.materials ||
    [obj.brand, obj.category, obj.color].filter(Boolean).join(' · ') ||
    'Curated object touchpoint from The Edit.'
  ).trim();

  const conceptualBrief = (
    obj.conceptualBrief ||
    obj.curatorNote ||
    obj.description ||
    (parentEdit?.title
      ? `Curated inside "${parentEdit.title}" as a semiotic and material reference.`
      : `Curated Edit touchpoint: ${obj.title}.`)
  )
    .trim()
    .slice(0, 600);

  const paletteHex = normalizeHexPalette(
    obj.colorPalette,
    [obj.color, materialNotes, conceptualBrief, obj.title, ...(obj.tags || [])]
      .filter(Boolean)
      .join(' ')
  );

  const productUrl = sanitizeHttpsUrl(obj.productUrl || obj.affiliateUrl);
  const affiliateUrl = sanitizeHttpsUrl(obj.affiliateUrl);
  const priceDisplay =
    typeof obj.price === 'number'
      ? `$${obj.price}`
      : typeof obj.price === 'string' && obj.price.trim()
      ? obj.price.trim()
      : undefined;

  const affiliateMeta: SpecimenAffiliateMeta | undefined =
    affiliateUrl || obj.merchant || obj.brand || priceDisplay
      ? {
          merchant: obj.merchant || obj.brand || undefined,
          affiliateUrl,
          disclosure: affiliateUrl ? 'Affiliate / Curated Edit source' : undefined,
          priceDisplay,
        }
      : undefined;

  const defaultVisibility: InlineReferenceVisibility = {
    showInlineInZine: visibilityOverride?.showInlineInZine ?? true,
    showOutboundProductLink:
      visibilityOverride?.showOutboundProductLink ?? Boolean(productUrl),
  };

  const specimenId = `spec_edit_${obj.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 72)}`;
  const description = [obj.brand ? `${obj.brand} — ${obj.title}` : obj.title, materialNotes]
    .filter(Boolean)
    .join(' · ');

  const ledger = computeCryptographicLedger({
    id: specimenId,
    starTag,
    title: obj.title,
    category: obj.category || 'Edit Object',
    description,
    assetPayload: safePreview,
    timestampMs: now,
    isApproved: true,
  });

  const tags = Array.from(
    new Set(
      [
        starTag,
        'edit',
        (obj.category || 'object').toLowerCase(),
        (obj.brand || '').toLowerCase(),
        ...(obj.tags || []).map((t) => t.toLowerCase()),
      ].filter(Boolean)
    )
  );

  return {
    id: specimenId,
    ownerId: ownerId || 'ghost_user',
    createdAt: now,
    updatedAt: now,
    schemaVersion: 2,
    source: 'edit',
    sourceType: 'edit',
    sourceRecordId: obj.id,
    approvalState: 'approved',
    visibility: 'private',
    title: obj.title,
    code: `EDIT // ${starTag.replace(/^\*/, '').toUpperCase()}`,
    starTag,
    category: obj.category || 'Edit Object',
    description,
    notes: conceptualBrief,
    materialNotes,
    conceptualBrief,
    paletteHex,
    productUrl,
    affiliateMeta,
    defaultVisibility,
    tags,
    structuredSpec: {
      SourceType: 'The Edit',
      ...(parentEdit?.title ? { EditCollection: parentEdit.title } : {}),
      ...(obj.brand ? { Maker: obj.brand } : {}),
      Materials: materialNotes,
      Palette: paletteHex.join(', '),
      SpecimenTag: starTag,
      ...(productUrl ? { ProductUrl: productUrl } : {}),
    },
    imageUrl: safePreview,
    ledger,
  };
}

const ATTRIBUTE_PHRASE_PATTERNS: Array<{
  regex: RegExp;
  kind: SuggestedAttributeMarker['kind'];
}> = [
  {
    regex:
      /\b((?:honed|raw|brushed|oxidized|patinated|burnished|matte|lacquered|glazed|hammered|sandblasted|unbleached|boiled|mercerized|selvedge|heavyweight|draped|pleated|sculpted|weathered|distressed|smoked|frosted|polished|anodized|woven|knitted|felted|quilted|washed)\s+[a-z]{3,16}(?:\s+(?:drape|patina|sheen|grain|weave|finish|surface|plinth|trim|hardware))?)\b/gi,
    kind: 'material',
  },
  {
    regex:
      /\b((?:travertine|limestone|alabaster|obsidian|basalt|terracotta|porcelain|stoneware|brass|bronze|pewter|silver|steel|titanium|cashmere|mohair|merino|alpaca|silk|organza|taffeta|linen|cotton|selvedge|denim|leather|calfskin|suede|velvet|wool|poplin|gabardine|canvas|nylon|corduroy|tweed)(?:\s+(?:drape|patina|sheen|grain|weave|finish|texture|surface))?)\b/gi,
    kind: 'material',
  },
  {
    regex:
      /\b((?:boxy|oversized|cropped|elongated|columnar|bias-cut|structured|unstructured|architectural|asymmetrical|tailored|cinched|fluid|monolithic|minimalist|brutalist)\s+(?:silhouette|drape|collar|shoulder|hem|lapel|cut|form|volume))\b/gi,
    kind: 'silhouette',
  },
];

/**
 * Extracts deterministic material, finish, silhouette, and conceptual attribute
 * *star-tag suggestions from a Wardrobe or Edit specimen dossier.
 */
export function suggestAttributeMarkersForSpecimen(input: {
  title: string;
  materialNotes?: string;
  conceptualBrief?: string;
  category?: string;
  tags?: string[];
  wholeItemStarTag?: string;
}): SuggestedAttributeMarker[] {
  const corpus = [
    input.materialNotes || '',
    input.conceptualBrief || '',
    input.title || '',
    ...(input.tags || []),
  ]
    .join(' · ')
    .trim();

  const suggestions: SuggestedAttributeMarker[] = [];
  const seenTags = new Set<string>();
  if (input.wholeItemStarTag) {
    seenTags.add(formatStarTag(input.wholeItemStarTag).toLowerCase());
  }

  const addCandidate = (
    rawPhrase: string,
    kind: SuggestedAttributeMarker['kind'],
    definition?: string
  ) => {
    const cleanedLabel = rawPhrase.replace(/\s+/g, ' ').trim();
    if (cleanedLabel.length < 3 || cleanedLabel.length > 48) return;
    const tag = formatStarTag(cleanedLabel);
    if (seenTags.has(tag.toLowerCase())) return;
    if (tag === '*specimen' || tag === '*wardrobe' || tag === '*edit') return;
    seenTags.add(tag.toLowerCase());
    const titleCase = cleanedLabel.replace(/\b\w/g, (c) => c.toUpperCase());
    suggestions.push({
      id: `attr_${tag.replace(/^\*/, '')}`,
      starTag: tag,
      label: titleCase,
      materialDefinition:
        definition ||
        `${titleCase} — tactile ${kind} attribute distilled from "${input.title}".`,
      kind,
    });
  };

  for (const { regex, kind } of ATTRIBUTE_PHRASE_PATTERNS) {
    regex.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(corpus)) !== null) {
      addCandidate(match[1], kind);
      if (suggestions.length >= 6) break;
    }
    if (suggestions.length >= 6) break;
  }

  // Fallback to clean comma/dot separated material segments if fewer than 2 matched
  if (suggestions.length < 2 && input.materialNotes) {
    const parts = input.materialNotes
      .split(/[,·;/|]+/)
      .map((p) => p.replace(/^(materials?|fiber|silhouette|tone|care)\s*:\s*/i, '').trim())
      .filter((p) => p.length >= 4 && p.length <= 36);
    for (const part of parts) {
      addCandidate(part, 'material');
      if (suggestions.length >= 4) break;
    }
  }

  // Conceptual tag fallback
  for (const rawTag of input.tags || []) {
    if (suggestions.length >= 5) break;
    const clean = rawTag.replace(/^[*#@]+/, '').trim();
    if (clean.length >= 4 && !/^(wardrobe|edit|object|garment|specimen)$/i.test(clean)) {
      addCandidate(clean, 'conceptual');
    }
  }

  return suggestions.slice(0, 6);
}

export function buildSemanticMarkerAnchor(params: {
  ownerId: string;
  specimen: SpecimenRecord;
  starTag: string;
  label: string;
  markerScope: 'whole_item' | 'attribute';
  materialDefinition: string;
  visibility: InlineReferenceVisibility;
}): Anchor {
  const now = Date.now();
  const normalizedTag = formatStarTag(params.starTag || params.label, params.specimen.id);
  const slugSafe = normalizedTag.replace(/^\*/, '').replace(/[^a-z0-9_-]/g, '-');
  const anchorId = `marker_${params.markerScope}_${slugSafe}_${params.specimen.id.slice(-8)}`;
  const preview =
    params.specimen.imageUrl ||
    params.specimen.assetDataUrl ||
    params.specimen.dataUrl;

  const ledger = computeCryptographicLedger({
    id: anchorId,
    starTag: normalizedTag,
    title: params.label,
    category:
      params.markerScope === 'attribute'
        ? 'material_attribute'
        : params.specimen.sourceType || 'specimen',
    description: params.materialDefinition,
    assetPayload: preview,
    timestampMs: now,
    isApproved: true,
  });

  return {
    id: anchorId,
    ownerId: params.ownerId || 'ghost_user',
    title: params.label,
    label: params.label,
    anchorType: params.markerScope === 'attribute' ? 'material' : 'specimen',
    type: params.markerScope === 'attribute' ? 'material' : 'specimen',
    starTag: normalizedTag,
    description: params.materialDefinition,
    materialDefinition: params.materialDefinition,
    conceptualBrief: params.specimen.conceptualBrief || params.specimen.notes,
    specimenId: params.specimen.id,
    markerScope: params.markerScope,
    sourceType: params.specimen.sourceType || 'cabinet',
    paletteHex: params.specimen.paletteHex,
    imageUrl: preview,
    assetDataUrl: params.specimen.assetDataUrl,
    assetName: params.specimen.assetName,
    assetMimeType: params.specimen.mimeType,
    sourceUrl: params.specimen.productUrl,
    productUrl: params.specimen.productUrl,
    affiliateMeta: params.specimen.affiliateMeta,
    defaultVisibility: params.visibility,
    ledger,
    approvalState: 'approved',
    visibility: params.visibility.showInlineInZine ? 'public' : 'private',
    tags: Array.from(
      new Set([
        normalizedTag,
        params.markerScope,
        params.specimen.sourceType || 'cabinet',
        ...(params.specimen.tags || []).slice(0, 4),
      ])
    ),
    createdAt: now,
    updatedAt: now,
    schemaVersion: 2,
    source: params.specimen.sourceType || 'cabinet',
  };
}

export interface ProposedCompositionMarker {
  catalogItem: StarTagCatalogItem;
  matchedTerm: string;
  score: number;
}

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'onto', 'over',
  'under', 'about', 'study', 'plate', 'zine', 'cover', 'only', 'item', 'object',
  'garment', 'specimen', 'wardrobe', 'edit', 'piece', 'style', 'look', 'mood',
  'very', 'more', 'some', 'such', 'like', 'have', 'been', 'will', 'your', 'our',
]);

/**
 * Surfaces subtle "Proposed Markers" beneath Studio Composition when drafted text
 * shares meaningful material, palette, or conceptual tokens with existing Wardrobe/Edit
 * specimens or minted Semantic Markers.
 */
export function findProposedMarkersForComposition(
  draftText: string,
  catalog: StarTagCatalogItem[],
  attachedIds: string[],
  attachedStarTags: string[]
): ProposedCompositionMarker[] {
  const cleanedDraft = String(draftText || '').trim().toLowerCase();
  if (cleanedDraft.length < 4) return [];

  const draftWords = Array.from(
    new Set(
      cleanedDraft
        .split(/[^a-z0-9-]+/)
        .map((w) => w.trim())
        .filter((w) => w.length >= 4 && !STOPWORDS.has(w))
    )
  );
  if (draftWords.length === 0) return [];

  const attachedIdSet = new Set(attachedIds);
  const attachedTagSet = new Set(attachedStarTags.map((t) => t.toLowerCase()));
  const proposals: ProposedCompositionMarker[] = [];

  for (const item of catalog) {
    if (item.kind === 'character_doll' || item.kind === 'asset_theme') continue;
    if (attachedIdSet.has(item.id)) continue;
    if (attachedTagSet.has(item.starTag.toLowerCase())) continue;
    if (cleanedDraft.includes(item.starTag.toLowerCase())) continue;

    const haystack = [
      item.title,
      item.starTag.replace(/^\*/, '').replace(/-/g, ' '),
      item.materialNotes || '',
      item.conceptualBrief || '',
      item.description || '',
      item.category || '',
    ]
      .join(' ')
      .toLowerCase();

    let score = 0;
    let bestTerm = '';
    for (const word of draftWords) {
      if (haystack.includes(word)) {
        const titleBoost = item.title.toLowerCase().includes(word) ? 3 : 1;
        const materialBoost = (item.materialNotes || '').toLowerCase().includes(word) ? 2 : 0;
        const delta = titleBoost + materialBoost;
        score += delta;
        if (!bestTerm || word.length > bestTerm.length) {
          bestTerm = word;
        }
      }
    }

    if (score >= 2 && bestTerm) {
      // Slightly prefer minted semantic markers and Wardrobe/Edit specimens
      const sourceBonus =
        item.kind === 'semantic_marker'
          ? 1.5
          : item.sourceType === 'wardrobe' || item.sourceType === 'edit'
          ? 1
          : 0;
      proposals.push({
        catalogItem: item,
        matchedTerm: bestTerm,
        score: score + sourceBonus,
      });
    }
  }

  return proposals.sort((a, b) => b.score - a.score).slice(0, 5);
}

export function normalizeApplicationTarget(
  binding: Partial<ReferenceBinding>
): ReferenceApplicationTarget {
  if (
    binding.applicationTarget === 'image' ||
    binding.applicationTarget === 'text' ||
    binding.applicationTarget === 'both'
  ) {
    return binding.applicationTarget;
  }
  const roles = binding.roles || [];
  const hasImage = roles.some((r) =>
    ['generate', 'insert', 'aesthetic', 'treatment', 'identity'].includes(r)
  );
  const hasText = roles.some((r) => ['narrative', 'citation'].includes(r));
  if (hasImage && !hasText) return 'image';
  if (hasText && !hasImage) return 'text';
  return 'both';
}

export function rolesForApplicationTarget(
  target: ReferenceApplicationTarget
): ReferenceBinding['roles'] {
  if (target === 'image') return ['aesthetic', 'generate'];
  if (target === 'text') return ['narrative', 'citation'];
  return ['aesthetic', 'generate', 'narrative', 'citation'];
}

export function toZineReferenceSnapshot(
  binding: ReferenceBinding
): ZineReferenceSnapshot {
  const target = normalizeApplicationTarget(binding);
  const visibility: InlineReferenceVisibility = {
    showInlineInZine: binding.visibility?.showInlineInZine ?? true,
    showOutboundProductLink: binding.visibility?.showOutboundProductLink ?? false,
  };
  return {
    id: binding.id,
    specimenId: binding.sourceObjectId,
    starTag: formatStarTag(binding.starTag || binding.objectName, binding.sourceObjectId),
    title: binding.objectName,
    category: binding.category,
    sourceType: binding.originSourceType || 'cabinet',
    imageUrl: binding.previewUrl,
    paletteHex: binding.paletteHex,
    materialNotes: binding.materialNotes,
    conceptualBrief: binding.conceptualBrief,
    applicationTarget: target,
    directive: (binding.directive || binding.userInstruction || '').trim() || undefined,
    ledger: binding.ledger,
    visibility,
    ...(binding.productUrl ? { productUrl: binding.productUrl } : {}),
    ...(binding.affiliateMeta ? { affiliateMeta: binding.affiliateMeta } : {}),
  };
}

/**
 * Strips private/hidden outbound links before persisting a reference manifest
 * to public Zine / Proscenium / User Stand views.
 */
export function sanitizeReferenceManifestForPublic(
  snapshots: ZineReferenceSnapshot[]
): ZineReferenceSnapshot[] {
  return (snapshots || [])
    .filter((snap) => snap.visibility?.showInlineInZine !== false)
    .map((snap) => {
      const allowLink = snap.visibility?.showOutboundProductLink === true;
      return {
        ...snap,
        visibility: {
          showInlineInZine: true,
          showOutboundProductLink: allowLink,
        },
        productUrl: allowLink ? sanitizeHttpsUrl(snap.productUrl) : undefined,
        affiliateMeta: allowLink ? snap.affiliateMeta : undefined,
      };
    });
}

export interface PartitionedReferences {
  textBindings: ReferenceBinding[];
  imageBindings: ReferenceBinding[];
  bothBindings: ReferenceBinding[];
  allSnapshots: ZineReferenceSnapshot[];
}

export function partitionReferenceBindingsByTarget(
  bindings: ReferenceBinding[]
): PartitionedReferences {
  const textBindings: ReferenceBinding[] = [];
  const imageBindings: ReferenceBinding[] = [];
  const bothBindings: ReferenceBinding[] = [];
  const allSnapshots: ZineReferenceSnapshot[] = [];

  for (const b of bindings || []) {
    const target = normalizeApplicationTarget(b);
    if (target === 'text') {
      textBindings.push(b);
    } else if (target === 'image') {
      imageBindings.push(b);
    } else {
      bothBindings.push(b);
      textBindings.push(b);
      imageBindings.push(b);
    }
    allSnapshots.push(toZineReferenceSnapshot(b));
  }

  return { textBindings, imageBindings, bothBindings, allSnapshots };
}

/**
 * Checks whether a single-line Application Directive scopes the reference to a
 * specific plate (e.g., "for Cover plate only", "Plate 2 only").
 */
export function doesDirectiveApplyToPlate(
  directive: string | undefined,
  plateContext?: { isCover?: boolean; plateIndex?: number; plateTitle?: string }
): boolean {
  const text = String(directive || '').trim().toLowerCase();
  if (!text || !plateContext) return true;

  const coverOnly =
    /\bcover(?:\s+plate)?\s+only\b/.test(text) ||
    /\bonly\s+(?:for|on)\s+(?:the\s+)?cover\b/.test(text);
  if (coverOnly) {
    return Boolean(plateContext.isCover);
  }

  const plateOnlyMatch = text.match(/\bplate\s*(?:#|0?)(\d+)\s*only\b/);
  if (plateOnlyMatch) {
    const targetNum = parseInt(plateOnlyMatch[1], 10);
    if (typeof plateContext.plateIndex === 'number') {
      return plateContext.plateIndex + 1 === targetNum;
    }
    return false;
  }

  const excludeCover = /\bnot\s+(?:on\s+)?(?:the\s+)?cover\b/.test(text);
  if (excludeCover && plateContext.isCover) {
    return false;
  }

  return true;
}

/**
 * Compiles strict text-routed reference instructions for Zine synthesis.
 * Strictly excludes `applicationTarget === 'image'` references.
 */
export function compileTextCompositionReferenceBlock(
  bindings: ReferenceBinding[]
): string {
  const { textBindings } = partitionReferenceBindingsByTarget(bindings);
  if (textBindings.length === 0) return '';

  const lines = textBindings.map((b, idx) => {
    const tag = formatStarTag(b.starTag || b.objectName, b.sourceObjectId);
    const target = normalizeApplicationTarget(b);
    const directive = (b.directive || b.userInstruction || '').trim();
    const parts = [
      `${idx + 1}. ${tag} — "${b.objectName}" [Routing: ${target === 'both' ? 'Text + Image' : 'Text Composition ONLY'} | Source: ${(b.originSourceType || 'cabinet').toUpperCase()}]`,
      b.materialNotes ? `   Materials: ${b.materialNotes}` : '',
      b.conceptualBrief ? `   Conceptual Brief: ${b.conceptualBrief}` : '',
      directive ? `   Application Directive: ${directive}` : '',
      b.visibility?.showInlineInZine !== false
        ? `   Inline Token: Cite ${tag} naturally in prose where conceptually relevant so readers can inspect this specimen.`
        : `   Inline Token: Keep conceptual influence implicit; do not expose inline link cards.`,
    ].filter(Boolean);
    return parts.join('\n');
  });

  return [
    '=== BOUND SPECIMEN & SEMANTIC MARKER ROUTING (TEXT COMPOSITION) ===',
    'Respect each reference strictly according to its Application Directive. References routed exclusively to Image Gen have been withheld from prose synthesis.',
    ...lines,
  ].join('\n');
}

/**
 * Compiles strict image-routed visual directives for Imagen plate generation.
 * Strictly excludes `applicationTarget === 'text'` references and honors
 * plate-scoped directives (e.g., "Cover plate only").
 */
export function compileImagePlateReferenceDirectives(
  bindings: ReferenceBinding[],
  plateContext?: { isCover?: boolean; plateIndex?: number; plateTitle?: string }
): {
  promptBlock: string;
  visualMediaUrls: string[];
  matchedBindings: ReferenceBinding[];
} {
  const { imageBindings } = partitionReferenceBindingsByTarget(bindings);
  const matchedBindings = imageBindings.filter((b) =>
    doesDirectiveApplyToPlate(b.directive || b.userInstruction, plateContext)
  );

  if (matchedBindings.length === 0) {
    return { promptBlock: '', visualMediaUrls: [], matchedBindings: [] };
  }

  const visualMediaUrls: string[] = [];
  const lines = matchedBindings.map((b) => {
    const tag = formatStarTag(b.starTag || b.objectName, b.sourceObjectId);
    const directive = (b.directive || b.userInstruction || '').trim();
    const paletteStr = b.paletteHex?.length ? `Palette: ${b.paletteHex.join(', ')}.` : '';
    const matStr = b.materialNotes ? `Materiality: ${b.materialNotes}.` : '';
    const briefStr = b.conceptualBrief ? `Visual Concept: ${b.conceptualBrief}.` : '';
    const dirStr = directive ? `Directive: ${directive}.` : '';

    if (b.previewUrl && !b.previewUrl.startsWith('data:image/svg+xml')) {
      visualMediaUrls.push(b.previewUrl);
    }

    return `[VISUAL SPECIMEN ${tag} — ${b.objectName}]: ${[dirStr, matStr, paletteStr, briefStr]
      .filter(Boolean)
      .join(' ')}`;
  });

  return {
    promptBlock: `VISUAL REFERENCE SPECIMENS (HONOR STRICTLY): ${lines.join(' | ')}`,
    visualMediaUrls,
    matchedBindings,
  };
}

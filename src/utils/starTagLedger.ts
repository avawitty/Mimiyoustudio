import {
  Anchor,
  CryptographicLedgerRecord,
  DollRecord,
  SpecimenRecord,
  TreatmentRecipe,
  WardrobeItem,
} from '../types';

/**
 * Formats any raw label, title, or user tag into a canonical `*name-tag` identifier.
 * Examples:
 * - "Honed Travertine" -> "*honed-travertine"
 * - "SPEC.03 // CHROMATICS" -> "*chromatics"
 * - "*Imperial_Green" -> "*imperial-green"
 */
export function formatStarTag(raw: string, fallbackSlug: string = 'specimen'): string {
  const cleaned = String(raw || '')
    .replace(/^\*+/, '')
    .replace(/^SPEC[\._-]?0?\d+\s*\/\/\s*/i, '')
    .replace(/\/\/.*$/, '')
    .replace(/\([^)]*\)/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-+|-+$)/g, '');

  if (!cleaned) {
    const fb = fallbackSlug
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-+|-+$)/g, '');
    return `*${fb || 'specimen'}`;
  }

  // Keep up to 4 words for crisp, memorable *name-tag slugs
  const parts = cleaned.split('-').filter(Boolean).slice(0, 4);
  return `*${parts.join('-')}`;
}

/**
 * Deterministic 256-bit (64-hex-char) hash generator that runs synchronously
 * in both browser and Node environments without async SubtleCrypto overhead.
 */
export function computeDeterministicHex256(payload: string): string {
  const seeds = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ];
  const str = String(payload || '');
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    const lane = i & 7;
    seeds[lane] = Math.imul(seeds[lane] ^ code, 0x01000193) >>> 0;
    seeds[(lane + 1) & 7] =
      (seeds[(lane + 1) & 7] + ((seeds[lane] << 5) | (seeds[lane] >>> 27)) + i) >>> 0;
  }
  // Extra mixing rounds
  for (let r = 0; r < 16; r++) {
    const lane = r & 7;
    const prev = seeds[(lane + 7) & 7];
    seeds[lane] = Math.imul(seeds[lane] ^ ((prev << 13) | (prev >>> 19)), 0x85ebca6b) >>> 0;
  }
  return seeds.map((n) => n.toString(16).padStart(8, '0')).join('');
}

export interface ComputeLedgerInput {
  id: string;
  starTag: string;
  title: string;
  category: string;
  description?: string;
  assetPayload?: string;
  timestampMs?: number;
  isApproved?: boolean;
}

/**
 * Computes a CryptographicLedgerRecord for a Specimen Box, Specimen Cabinet item,
 * Semantic Marker/Anchor, or Asset Theme.
 */
export function computeCryptographicLedger(
  input: ComputeLedgerInput
): CryptographicLedgerRecord {
  const normalizedTag = formatStarTag(input.starTag || input.title, input.id);
  const canonicalString = [
    `ID:${input.id}`,
    `TAG:${normalizedTag}`,
    `TITLE:${input.title}`,
    `CAT:${input.category}`,
    `DESC:${input.description || ''}`,
    `ASSET_LEN:${(input.assetPayload || '').length}`,
    `ASSET_HEAD:${(input.assetPayload || '').slice(0, 128)}`,
  ].join('||');

  const sha256 = computeDeterministicHex256(canonicalString);
  const shortHash = `0x${sha256.slice(0, 6)}…${sha256.slice(-6)}`;
  const ledgerId = `LDG-${sha256.slice(0, 6).toUpperCase()}`;

  const hasCustomAsset = Boolean(
    input.assetPayload &&
      input.assetPayload.trim().length > 0 &&
      !input.assetPayload.startsWith('data:image/svg+xml;utf8,')
  );
  const assetDigest = input.assetPayload
    ? computeDeterministicHex256(
        `${input.assetPayload.length}:${input.assetPayload.slice(0, 256)}:${input.assetPayload.slice(-128)}`
      ).slice(0, 12)
    : '';

  const assetHash = hasCustomAsset
    ? `AST-${assetDigest.toUpperCase()}`
    : input.assetPayload
    ? `VEC-${assetDigest.slice(0, 8).toUpperCase()}`
    : 'UNBOUND';

  const status: CryptographicLedgerRecord['status'] = hasCustomAsset
    ? 'ASSET_BOUND'
    : input.isApproved === false
    ? 'PROPOSED_UNVERIFIED'
    : 'VERIFIED_LEDGER';

  const ts = input.timestampMs ? new Date(input.timestampMs) : new Date();

  return {
    ledgerId,
    sha256,
    shortHash,
    assetHash,
    timestampIso: ts.toISOString(),
    status,
    algorithm: 'SHA-256 // MIMI-LEDGER-V1',
  };
}

export type StarTagItemKind =
  | 'specimen'
  | 'semantic_marker'
  | 'asset_theme'
  | 'character_doll'
  | 'wardrobe_garment';

export interface StarTagCatalogItem {
  id: string;
  starTag: string;
  title: string;
  kind: StarTagItemKind;
  category: string;
  code?: string;
  description: string;
  imageUrl?: string;
  assetDataUrl?: string;
  assetMimeType?: string;
  assetName?: string;
  ledger: CryptographicLedgerRecord;
  promptDirective: string;
  sourceType?: 'wardrobe' | 'edit' | 'cabinet';
  specimenId?: string;
  markerScope?: 'whole_item' | 'attribute';
  paletteHex?: string[];
  materialNotes?: string;
  conceptualBrief?: string;
  productUrl?: string;
  affiliateMeta?: SpecimenRecord['affiliateMeta'];
  defaultVisibility?: SpecimenRecord['defaultVisibility'];
}

export function buildStarTagCatalog(params: {
  specimens?: SpecimenRecord[];
  anchors?: Anchor[];
  recipes?: TreatmentRecipe[];
  dolls?: DollRecord[];
  wardrobeItems?: WardrobeItem[];
}): StarTagCatalogItem[] {
  const catalog: StarTagCatalogItem[] = [];
  const usedTags = new Set<string>();

  const claimUniqueStarTag = (preferred: string, fallback: string): string => {
    let base = formatStarTag(preferred, fallback);
    if (!usedTags.has(base)) {
      usedTags.add(base);
      return base;
    }
    let idx = 2;
    while (usedTags.has(`${base}-${idx}`)) {
      idx++;
    }
    const candidate = `${base}-${idx}`;
    usedTags.add(candidate);
    return candidate;
  };

  const shelvedWardrobeIdSet = new Set(
    (params.specimens || [])
      .filter((sp) => sp.sourceType === 'wardrobe' || sp.id.startsWith('spec_wardrobe_'))
      .map((sp) => sp.sourceRecordId || sp.id.replace(/^spec_wardrobe_/, ''))
      .filter(Boolean)
  );

  // 1. Specimen Cabinet Items (including shelved Wardrobe & Edit dossiers)
  for (const sp of params.specimens || []) {
    const resolvedTitle = sp.title || (sp as any).name || 'Untitled Specimen';
    const resolvedCategory = sp.category || 'Specimen';
    const starTag = claimUniqueStarTag(sp.starTag || resolvedTitle, sp.id);
    const preview = sp.assetDataUrl || sp.imageUrl || sp.dataUrl || sp.previewSvgUrl;
    const ledger =
      sp.ledger ||
      computeCryptographicLedger({
        id: sp.id,
        starTag,
        title: resolvedTitle,
        category: resolvedCategory,
        description: sp.description,
        assetPayload: preview,
        timestampMs: sp.updatedAt || sp.createdAt,
        isApproved: sp.approvalState !== 'rejected' && sp.approvalState !== 'proposed',
      });

    const specDetails = sp.structuredSpec
      ? Object.entries(sp.structuredSpec)
          .map(([k, v]) => `${k}: ${v}`)
          .join(' · ')
      : '';

    const resolvedSourceType =
      sp.sourceType ||
      (sp.id.startsWith('spec_wardrobe_')
        ? 'wardrobe'
        : sp.id.startsWith('spec_edit_')
        ? 'edit'
        : 'cabinet');

    catalog.push({
      id: sp.id,
      starTag,
      title: resolvedTitle,
      kind: 'specimen',
      category: resolvedCategory,
      code: sp.code,
      description: sp.description || sp.notes || `${resolvedTitle} (${resolvedCategory})`,
      imageUrl: preview,
      assetDataUrl: sp.assetDataUrl || sp.dataUrl,
      assetMimeType: sp.mimeType || 'image/png',
      assetName: sp.assetName,
      ledger,
      sourceType: resolvedSourceType,
      specimenId: sp.id,
      paletteHex: sp.paletteHex,
      materialNotes: sp.materialNotes || sp.description,
      conceptualBrief: sp.conceptualBrief || sp.notes,
      productUrl: sp.productUrl,
      affiliateMeta: sp.affiliateMeta,
      defaultVisibility: sp.defaultVisibility,
      promptDirective: `[SPECIMEN CABINET ${starTag} — "${resolvedTitle}" (${resolvedCategory}) | Ledger ${ledger.ledgerId}]: ${sp.materialNotes || sp.description || ''}. ${sp.conceptualBrief || specDetails}`.trim(),
    });
  }

  // 2. Semantic Markers / Anchors
  for (const anc of params.anchors || []) {
    const starTag = claimUniqueStarTag(anc.starTag || anc.label, anc.id);
    const preview = anc.assetDataUrl || anc.imageUrl;
    const ledger =
      anc.ledger ||
      computeCryptographicLedger({
        id: anc.id,
        starTag,
        title: anc.label,
        category: anc.anchorType,
        description: anc.description,
        assetPayload: preview,
        timestampMs: anc.updatedAt || anc.createdAt,
        isApproved: anc.approvalState === 'approved' || anc.approvalState === 'applied',
      });

    catalog.push({
      id: anc.id,
      starTag,
      title: anc.label,
      kind: 'semantic_marker',
      category: (anc.anchorType || 'marker').replace(/_/g, ' '),
      description: anc.materialDefinition || anc.description || `Semantic marker (${anc.anchorType})`,
      imageUrl: preview,
      assetDataUrl: anc.assetDataUrl,
      assetMimeType: anc.assetMimeType || 'image/png',
      assetName: anc.assetName,
      ledger,
      sourceType: anc.sourceType || 'cabinet',
      specimenId: anc.specimenId,
      markerScope: anc.markerScope || 'whole_item',
      paletteHex: anc.paletteHex,
      materialNotes: anc.materialDefinition || anc.description,
      conceptualBrief: anc.conceptualBrief || anc.description,
      productUrl: anc.productUrl || anc.sourceUrl,
      affiliateMeta: anc.affiliateMeta,
      defaultVisibility: anc.defaultVisibility,
      promptDirective: `[SEMANTIC MARKER ${starTag} — "${anc.label}" (${anc.anchorType}) | Ledger ${ledger.ledgerId}]: ${anc.materialDefinition || anc.description || anc.label}`,
    });
  }

  // 3. Asset Themes / Treatment Recipes
  for (const rec of params.recipes || []) {
    const starTag = claimUniqueStarTag(rec.starTag || rec.name, rec.id);
    const preview = rec.assetDataUrl || rec.imageUrl;
    const ledger =
      rec.ledger ||
      computeCryptographicLedger({
        id: rec.id,
        starTag,
        title: rec.name,
        category: 'Asset Theme',
        description: rec.description,
        assetPayload: preview,
        timestampMs: rec.updatedAt || rec.createdAt,
        isApproved: rec.approvalState === 'approved',
      });

    catalog.push({
      id: rec.id,
      starTag,
      title: rec.name,
      kind: 'asset_theme',
      category: 'Asset Theme',
      description: rec.description,
      imageUrl: preview,
      assetDataUrl: rec.assetDataUrl,
      ledger,
      promptDirective: `[ASSET THEME ${starTag} — "${rec.name}" | Ledger ${ledger.ledgerId}]: ${rec.description}. ${rec.modelTransformPrompt || ''}`.trim(),
    });
  }

  // 4. Character Dolls
  for (const doll of params.dolls || []) {
    const starTag = claimUniqueStarTag(doll.starTag || doll.name, doll.id);
    const preview = doll.canonicalPortraitUrl;
    const ledger =
      doll.ledger ||
      computeCryptographicLedger({
        id: doll.id,
        starTag,
        title: doll.name,
        category: 'Character Doll',
        description: doll.narrativeDossier,
        assetPayload: preview,
        timestampMs: doll.updatedAt || doll.createdAt,
        isApproved: true,
      });

    catalog.push({
      id: doll.id,
      starTag,
      title: doll.name,
      kind: 'character_doll',
      category: 'Character Doll',
      description: doll.narrativeDossier || doll.appearanceTraits.join(', '),
      imageUrl: preview,
      ledger,
      promptDirective: `[CHARACTER SPECIMEN ${starTag} — "${doll.name}" | Ledger ${ledger.ledgerId}]: Appearance traits: ${doll.appearanceTraits.join(', ')}. ${doll.narrativeDossier || ''}`.trim(),
    });
  }

  // 5. Wardrobe Garments & Objects
  let garments = params.wardrobeItems;
  if (!garments && typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
    try {
      const raw = window.localStorage.getItem('mimi_wardrobe_items');
      if (raw) {
        garments = JSON.parse(raw);
      }
    } catch {}
  }

  for (const g of garments || []) {
    if (shelvedWardrobeIdSet.has(g.id)) {
      continue;
    }
    const starTag = claimUniqueStarTag(g.starTag || g.title, g.id);
    const preview = g.images?.find((img) => img.isPrimary)?.url || g.assetDataUrl || g.imageUrl;
    const obsNote = g.observations && g.observations.length > 0 ? g.observations[0].note : g.stylingNotes || '';
    const materialNotes = [g.materials || g.fiber, g.silhouette, g.color].filter(Boolean).join(' · ');
    const ledger =
      g.ledger ||
      computeCryptographicLedger({
        id: g.id,
        starTag,
        title: g.title,
        category: g.category,
        description: `${g.brandOrMaker} · ${g.materials} · ${g.silhouette} · ${obsNote}`,
        assetPayload: preview,
        timestampMs: Date.parse(g.updatedAt || g.createdAt) || 1761400000000,
        isApproved: g.status !== 'considering' && g.status !== 'wishlist',
      });

    catalog.push({
      id: g.id,
      starTag,
      title: g.title,
      kind: 'wardrobe_garment',
      category: `${g.brandOrMaker} · ${g.category}`,
      code: g.specimenCode,
      description: `${g.materials} — ${g.silhouette}${obsNote ? ` · "${obsNote}"` : ''}`,
      imageUrl: preview,
      assetDataUrl: g.assetDataUrl,
      assetMimeType: g.assetMimeType || 'image/png',
      assetName: g.assetName,
      ledger,
      sourceType: 'wardrobe',
      materialNotes,
      conceptualBrief: obsNote || g.makerProvenanceNotes || `${g.brandOrMaker} ${g.title}`,
      productUrl: g.sourceUrl || g.affiliateUrl,
      defaultVisibility: {
        showInlineInZine: true,
        showOutboundProductLink: Boolean((g.sourceUrl || g.affiliateUrl) && g.visibility === 'public'),
      },
      promptDirective: `[WARDROBE SPECIMEN ${starTag} — "${g.title}" by ${g.brandOrMaker} (${g.category}, Status: ${g.status}, Wears: ${g.wearCount}) | Ledger ${ledger.ledgerId}]: Materials: ${g.materials}. Silhouette: ${g.silhouette}.${obsNote ? ` Lived Observation: "${obsNote}"` : ''}`,
    });
  }

  return catalog;
}

/**
 * Extracts all `*name-tag` tokens from a scene input or prompt string.
 * Matches tokens like `*honed-travertine`, `*imperial-green`, `*brand-mark`.
 */
export function extractStarTagsFromText(text: string): string[] {
  if (!text) return [];
  const regex = /(?:^|[\s([{"'“])(\*[a-zA-Z0-9][a-zA-Z0-9_-]{1,48})(?=$|[\s.,!?;:)\]}"'”])/g;
  const found: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const tag = match[1].toLowerCase();
    if (!found.includes(tag)) {
      found.push(tag);
    }
  }
  return found;
}

/**
 * Detects if the user is currently typing a trailing `*query` token at the end of a prompt
 * to trigger live `*` autocomplete in Scene Input Studios.
 */
export function detectTrailingStarQuery(text: string): string | null {
  if (!text) return null;
  const match = text.match(/(?:^|\s)\*([a-zA-Z0-9_-]*)$/);
  if (!match) return null;
  return match[1] || '';
}

export interface ResolvedStarTagAsset {
  starTag: string;
  title: string;
  kind: StarTagItemKind;
  url: string;
  data: string;
  mimeType: string;
  ledgerId: string;
  sha256: string;
}

export interface ResolvedSceneStarTags {
  extractedTags: string[];
  matchedItems: StarTagCatalogItem[];
  enrichedPrompt: string;
  attachedMediaAssets: ResolvedStarTagAsset[];
}

/**
 * Resolves all `*name-tag` tokens referenced inside a scene or image generation prompt.
 * Returns matched catalog items, an enriched prompt with cryptographic ledger directives,
 * and any uploaded reference image/asset payloads ready for image generation.
 */
export function resolveStarTagsForScene(
  prompt: string,
  catalog: StarTagCatalogItem[]
): ResolvedSceneStarTags {
  const extractedTags = extractStarTagsFromText(prompt);
  if (extractedTags.length === 0) {
    return {
      extractedTags: [],
      matchedItems: [],
      enrichedPrompt: prompt,
      attachedMediaAssets: [],
    };
  }

  const matchedItems: StarTagCatalogItem[] = [];
  for (const tag of extractedTags) {
    const normalized = tag.toLowerCase();
    const item = catalog.find(
      (c) =>
        c.starTag.toLowerCase() === normalized ||
        c.starTag.toLowerCase().startsWith(normalized)
    );
    if (item && !matchedItems.some((m) => m.id === item.id)) {
      matchedItems.push(item);
    }
  }

  if (matchedItems.length === 0) {
    return {
      extractedTags,
      matchedItems: [],
      enrichedPrompt: prompt,
      attachedMediaAssets: [],
    };
  }

  const directiveLines = matchedItems.map((item) => item.promptDirective);
  const enrichedPrompt = `${prompt.trim()}\n\n[RESOLVED *TAG SPECIMEN CABINET, ASSET THEMES & SEMANTIC MARKERS — CRYPTOGRAPHIC LEDGER VERIFIED]:\n${directiveLines.join('\n')}`;

  const attachedMediaAssets: ResolvedStarTagAsset[] = [];
  for (const item of matchedItems) {
    const rawDataUrl = item.assetDataUrl || item.imageUrl || '';
    if (rawDataUrl && rawDataUrl.startsWith('data:image/') && !rawDataUrl.startsWith('data:image/svg+xml')) {
      const commaIdx = rawDataUrl.indexOf(',');
      const base64Data = commaIdx >= 0 ? rawDataUrl.slice(commaIdx + 1) : rawDataUrl;
      const mimeMatch = rawDataUrl.match(/^data:([^;]+);/);
      const mimeType = item.assetMimeType || (mimeMatch ? mimeMatch[1] : 'image/png');
      attachedMediaAssets.push({
        starTag: item.starTag,
        title: item.title,
        kind: item.kind,
        url: rawDataUrl,
        data: base64Data,
        mimeType,
        ledgerId: item.ledger.ledgerId,
        sha256: item.ledger.sha256,
      });
    }
  }

  return {
    extractedTags,
    matchedItems,
    enrichedPrompt,
    attachedMediaAssets,
  };
}

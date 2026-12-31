import {
  Specimen,
  SpecimenKind,
  SpecimenSourceChamber,
  PlateReference,
  ResolvedReference,
  RegenerationScope,
  NoveltyThreshold,
  ZinePage,
  WardrobeItem,
  SpecimenRecord,
} from '../types';
import {
  getLocalSpecimens,
  getLocalDolls,
  getLocalPocket,
  getLocalAnchors,
  getLocalScryFindings,
  getLocalDossier,
  getLocalProfile,
  getLocalWardrobeItems,
} from '../services/localArchive';
import { createEditorialSvgDataUri } from './zineLogic';
import { compileEditorialFrequency } from './editorialFrequency';
import {
  checkDollDepictionSafety,
  isMimiExampleDoll,
} from './dollSafety';

export function toSpecimenHandle(rawTitle: string): string {
  const cleaned = rawTitle
    .replace(/\/\/.*$/, '')
    .replace(/[^a-zA-Z0-9\s_]/g, ' ')
    .trim();
  if (!cleaned) return 'Specimen_01';
  const words = cleaned.split(/\s+/).slice(0, 3);
  if (words.length === 1) return words[0];
  return words
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('');
}

export function getIndexedWardrobeItems(uid?: string): WardrobeItem[] {
  return getLocalWardrobeItems(uid);
}

/**
 * Builds the unified `@` Specimen Reference Index across:
 * 1. Specimen Cabinet & Dolls (`cabinet`)
 * 2. Wardrobe pieces (`wardrobe`)
 * 3. Saved Pocket items (`pocket`)
 */
export function buildUnifiedSpecimenIndex(
  uid: string = 'ghost_user',
  overrides?: { wardrobeItems?: WardrobeItem[]; specimens?: SpecimenRecord[] }
): Specimen[] {
  const results: Specimen[] = [];
  const seenIds = new Set<string>();

  // 1. Dolls (Character specimens like @Mimi_001)
  const dolls = getLocalDolls(uid);
  for (const doll of dolls) {
    if (seenIds.has(doll.id)) continue;
    seenIds.add(doll.id);
    const handle = doll.aliases?.[0] || toSpecimenHandle(doll.name);
    const thumb =
      doll.canonicalPortraitUrl ||
      createEditorialSvgDataUri(doll.name, 'DOLL SPECIMEN', '#FBF9F5', '#141413', '#109E6C');
    const isExampleDoll = isMimiExampleDoll(doll);
    results.push({
      id: doll.id,
      userId: doll.ownerId || uid,
      handle,
      displayName: doll.name,
      kind: 'character',
      sourceChamber: 'cabinet',
      summary: isExampleDoll
        ? 'Optional example zine doll (opt-in, deletable anytime). Depiction safety controls active: editorial, clothed, respectful framing only.'
        : doll.narrativeDossier || 'Approved character identity specimen.',
      visualDescriptors: doll.appearanceTraits || [],
      styleTags: isExampleDoll
        ? ['opt-in-example', 'porcelain', 'atelier', 'editorial']
        : ['porcelain', 'atelier', 'editorial'],
      palette: ['#FBF9F5', '#1C1917', '#D6CEBE'],
      referenceImages: [{ id: `${doll.id}_img`, url: thumb, isPrimary: true }],
      visibility: isExampleDoll ? 'private' : 'clique',
      allowInGeneration: doll.passport?.usagePermissions?.allowImageGeneration ?? true,
      createdAt: new Date(doll.createdAt).toISOString(),
      updatedAt: new Date(doll.updatedAt || doll.createdAt).toISOString(),
    });
  }

  // 2. Specimen Cabinet records (e.g. @LimestoneMonolith, @SilverHalideGrain)
  const wardrobeItemsForDedup = overrides?.wardrobeItems ?? getIndexedWardrobeItems(uid);
  const liveWardrobeIds = new Set(wardrobeItemsForDedup.map((item) => item.id));
  const cabinetItems = overrides?.specimens ?? getLocalSpecimens(uid);
  for (const spec of cabinetItems) {
    if (seenIds.has(spec.id)) continue;
    if (
      spec.id.startsWith('spec_wardrobe_') &&
      liveWardrobeIds.has(spec.id.slice('spec_wardrobe_'.length))
    ) {
      continue;
    }
    seenIds.add(spec.id);
    const handle = toSpecimenHandle(spec.title);
    const kindMap: Record<string, SpecimenKind> = {
      material: 'texture',
      texture: 'texture',
      palette: 'palette',
      place: 'place',
      garment: 'garment',
      character: 'character',
    };
    const kind: SpecimenKind = kindMap[(spec.category || '').toLowerCase()] || 'object';
    const thumb =
      spec.imageUrl ||
      spec.previewSvgUrl ||
      spec.dataUrl ||
      createEditorialSvgDataUri(spec.title, spec.category || 'SPECIMEN', '#F7F4EE', '#1C1917', '#109E6C');
    results.push({
      id: spec.id,
      userId: spec.ownerId || uid,
      handle,
      displayName: spec.title,
      kind,
      sourceChamber: 'cabinet',
      summary: spec.description || spec.notes || `${spec.title} (${spec.category})`,
      visualDescriptors: [
        spec.title,
        spec.category,
        ...(spec.tags || []),
        spec.description || '',
      ].filter(Boolean),
      styleTags: spec.tags || [spec.category.toLowerCase()],
      palette: ['#FBF9F5', '#1C1917', '#109E6C'],
      referenceImages: [{ id: `${spec.id}_img`, url: thumb, isPrimary: true }],
      visibility: 'private',
      allowInGeneration: spec.passport?.usagePermissions?.allowImageGeneration ?? true,
      createdAt: new Date(spec.createdAt).toISOString(),
      updatedAt: new Date(spec.updatedAt || spec.createdAt).toISOString(),
    });
  }

  // 3. Canonical Limestone Monolith specimen (always available for @LimestoneMonolith)
  if (!results.some((s) => s.handle.toLowerCase() === 'limestonemonolith')) {
    results.push({
      id: 'spec_limestone_monolith',
      userId: uid,
      handle: 'LimestoneMonolith',
      displayName: 'Honed Roman Limestone Monolith',
      kind: 'object',
      sourceChamber: 'cabinet',
      summary:
        'Stepped travertine and porous Roman limestone plinth exhibitingCarlo Scarpa shadow reveal tolerances.',
      visualDescriptors: [
        'Honed Roman limestone',
        'Porous travertine texture',
        'Stepped shadow reveal joint',
        'Warm ivory mineral grain',
      ],
      styleTags: ['rationalism', 'scarpa', 'travertine', 'monolith'],
      palette: ['#F9F7F2', '#D8D3CA', '#44403E', '#1C1917'],
      referenceImages: [
        {
          id: 'spec_limestone_img',
          url: createEditorialSvgDataUri(
            'LIMESTONE MONOLITH',
            'CABINET // SCARPA REVEAL',
            '#F9F7F2',
            '#1C1917',
            '#109E6C'
          ),
          isPrimary: true,
        },
      ],
      visibility: 'public',
      allowInGeneration: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  }

  // 4. Wardrobe Items (`wardrobe`)
  const wardrobeItems = overrides?.wardrobeItems ?? getIndexedWardrobeItems(uid);
  for (const item of wardrobeItems) {
    if (seenIds.has(item.id)) continue;
    seenIds.add(item.id);
    const preferredAlias = item.aliases?.[0]?.trim().replace(/^@+/, '');
    const handle = preferredAlias || toSpecimenHandle(item.title);
    const kind: SpecimenKind =
      item.category === 'Objects & Accessories' ? 'object' : 'garment';
    const materialDescriptor = (item.materials || item.fiber || '').trim();
    const ownershipDescriptor =
      item.status === 'considering' || item.status === 'wishlist'
        ? 'Ownership: Considering (Thimble).'
        : `Ownership: ${item.status}.`;
    const primaryImageUrl = (
      item.assetDataUrl ||
      item.images?.find((img) => img.isPrimary)?.url ||
      item.imageUrl ||
      ''
    ).trim();
    const referenceImages =
      item.images && item.images.length > 0
        ? item.images
            .filter((img) => Boolean(img.url && img.url.trim()))
            .map((img, idx) => ({
              id: img.id || `${item.id}_img_${idx}`,
              url: img.url,
              caption: img.caption || img.label || item.provenance,
              isPrimary: Boolean(img.isPrimary ?? idx === 0),
            }))
        : primaryImageUrl
        ? [
            {
              id: `${item.id}_img`,
              url: primaryImageUrl,
              caption: item.provenance,
              isPrimary: true,
            },
          ]
        : [];
    const summaryParts = [
      item.isDemoRecord ? '[DEMO ARCHIVE RECORD - NON-EVIDENCE]' : '',
      `${item.brandOrMaker} ${item.title}.`,
      ownershipDescriptor,
      materialDescriptor ? `Material: ${materialDescriptor}.` : 'Material: Undocumented (verify).',
      item.silhouette ? `Silhouette: ${item.silhouette}.` : '',
      item.stylingNotes || '',
    ].filter(Boolean);

    results.push({
      id: item.id,
      userId: uid,
      handle,
      displayName: `${item.title} (${item.brandOrMaker})`,
      kind,
      sourceChamber: 'wardrobe',
      summary: summaryParts.join(' ').trim(),
      visualDescriptors: [
        item.title,
        materialDescriptor,
        item.silhouette,
        item.color,
        item.brandOrMaker,
        ...(item.aestheticTags || []),
      ].filter(Boolean),
      styleTags: Array.from(
        new Set([
          item.category.toLowerCase(),
          item.color.toLowerCase(),
          'wardrobe',
          ...(item.aestheticTags || []).map((t) => t.toLowerCase()),
        ].filter(Boolean))
      ),
      palette: ['#1C1917', '#F4F0EA', '#78716C'],
      referenceImages,
      visibility: item.visibility || 'private',
      allowInGeneration: item.generationAuthorized ?? true,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    });
  }

  // 5. Pocket Items (`pocket`)
  const pocketItems = getLocalPocket(uid);
  for (const pkt of pocketItems) {
    if (seenIds.has(pkt.id)) continue;
    seenIds.add(pkt.id);
    const rawTitle =
      pkt.content.plateHeadline ||
      pkt.content.zineTitle ||
      pkt.content.scriptHeadline ||
      pkt.content.omenText?.slice(0, 28) ||
      pkt.content.prompt?.slice(0, 28) ||
      `Pocket_${pkt.id.slice(-4)}`;
    const handle = toSpecimenHandle(rawTitle);
    const actualMedia = pkt.content.imageUrl || pkt.content.coverImageUrl;
    const thumb =
      actualMedia ||
      createEditorialSvgDataUri(rawTitle.slice(0, 22), `POCKET // ${pkt.type.toUpperCase()}`, '#F4F0E8', '#141413', '#109E6C');
    const allowInGen = !pkt.archived && pkt.approvalState !== 'rejected';
    results.push({
      id: pkt.id,
      userId: pkt.userId || uid,
      handle,
      displayName: rawTitle,
      kind:
        pkt.type === 'palette'
          ? 'palette'
          : pkt.type === 'image' || pkt.type === 'saved_plate'
          ? 'artwork'
          : 'concept',
      sourceChamber: 'pocket',
      summary:
        pkt.content.prompt ||
        pkt.content.scriptBody ||
        pkt.content.omenText ||
        `Saved ${pkt.type} in The Pocket (${rawTitle}).`,
      visualDescriptors: [
        rawTitle,
        pkt.content.prompt || '',
        pkt.content.zineArchetype || '',
      ].filter(Boolean),
      styleTags: ['pocket', pkt.type],
      palette: pkt.content.colors || ['#FBF9F5', '#141413', '#109E6C'],
      referenceImages: [{ id: `${pkt.id}_img`, url: thumb, isPrimary: true }],
      visibility: 'private',
      allowInGeneration: allowInGen,
      createdAt: new Date(pkt.savedAt).toISOString(),
      updatedAt: new Date(pkt.savedAt).toISOString(),
    });
  }

  return results;
}

export interface ScryTagOption {
  id: string;
  tag: string;
  label: string;
  category: string;
  description: string;
}

export function buildUnifiedScryTagIndex(uid: string = 'ghost_user'): ScryTagOption[] {
  const tags: ScryTagOption[] = [
    {
      id: 'scry_tag_brutalist_threshold',
      tag: 'BrutalistThreshold',
      label: 'Brutalist Threshold',
      category: 'Architectural Lineage',
      description: 'Stepped concrete and travertine reveals separating public spectacle from monastic silence.',
    },
    {
      id: 'scry_tag_italian_rationalism',
      tag: 'ItalianRationalism',
      label: 'Italian Rationalism',
      category: 'Architectural Lineage',
      description: 'Adalberto Libera & Carlo Scarpa planar geometry, disciplined shadow gaps, and unhurried proportion.',
    },
    {
      id: 'scry_tag_left_bank_cinema',
      tag: 'LeftBankCinema',
      label: 'Left Bank Cinema',
      category: 'Cinematic Lineage',
      description: 'Chris Marker & Alain Resnais 35mm photo-roman stillness and memory voiceover.',
    },
  ];

  const anchors = getLocalAnchors(uid);
  for (const anc of anchors) {
    const cleanTag = toSpecimenHandle(anc.label);
    if (!tags.some((t) => t.tag.toLowerCase() === cleanTag.toLowerCase())) {
      tags.push({
        id: anc.id,
        tag: cleanTag,
        label: anc.label,
        category: anc.anchorType,
        description: anc.description || `Semantic anchor (${anc.anchorType})`,
      });
    }
  }

  const findings = getLocalScryFindings(uid);
  for (const f of findings) {
    const cleanTag = toSpecimenHandle(f.title.split('—')[0] || f.title);
    if (!tags.some((t) => t.tag.toLowerCase() === cleanTag.toLowerCase())) {
      tags.push({
        id: f.id,
        tag: cleanTag,
        label: f.title,
        category: f.mode,
        description: f.whyItConnects || f.retrievedEvidence,
      });
    }
  }

  return tags;
}

export function searchSpecimensForMention(
  query: string,
  uid: string = 'ghost_user',
  sourceFilter?: SpecimenSourceChamber | 'all'
): Specimen[] {
  const all = buildUnifiedSpecimenIndex(uid).filter((s) => s.allowInGeneration);
  const q = query.replace(/^@/, '').trim().toLowerCase();
  return all.filter((spec) => {
    if (sourceFilter && sourceFilter !== 'all' && spec.sourceChamber !== sourceFilter) {
      return false;
    }
    if (!q) return true;
    return (
      spec.handle.toLowerCase().includes(q) ||
      spec.displayName.toLowerCase().includes(q) ||
      spec.kind.toLowerCase().includes(q) ||
      spec.sourceChamber.toLowerCase().includes(q) ||
      spec.summary.toLowerCase().includes(q)
    );
  });
}

export function searchScryTagsForMention(
  query: string,
  uid: string = 'ghost_user'
): ScryTagOption[] {
  const all = buildUnifiedScryTagIndex(uid);
  const q = query.replace(/^#/, '').trim().toLowerCase();
  if (!q) return all;
  return all.filter(
    (t) =>
      t.tag.toLowerCase().includes(q) ||
      t.label.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q)
  );
}

export function extractMentionTokens(text: string): {
  specimenHandles: string[];
  scryTags: string[];
} {
  const specimenMatches = text.match(/@([a-zA-Z0-9_-]+)/g) || [];
  const scryMatches = text.match(/#([a-zA-Z0-9_-]+)/g) || [];
  return {
    specimenHandles: Array.from(new Set(specimenMatches.map((m) => m.slice(1)))),
    scryTags: Array.from(new Set(scryMatches.map((m) => m.slice(1)))),
  };
}

export function calculateSourceHash(source: string): string {
  if (!source) return 'src_000000';
  let hash = 0;
  for (let i = 0; i < source.length; i++) {
    const char = source.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  return `src_${Math.abs(hash).toString(36)}`;
}

export function calculatePromptHash(
  prompt: string,
  references: PlateReference[] = [],
  intention?: any
): string {
  const refStr = references.map((r) => r.handle).sort().join(',');
  const intStr = intention ? `${intention.imageRole}_${intention.preset}_${intention.fidelity}` : '';
  const raw = `${prompt}:${refStr}:${intStr}`;
  let hash = 0;
  for (let i = 0; i < raw.length; i++) {
    const char = raw.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  return `pmt_${Math.abs(hash).toString(36)}`;
}

export function detectScreenshotArtifacts(urlOrName: string = ''): boolean {
  if (!urlOrName) return false;
  const str = urlOrName.toLowerCase();
  return (
    str.includes('screenshot') ||
    str.includes('screen shot') ||
    str.includes('ais-dev') ||
    str.includes('img_5464') ||
    str.includes('img_5465') ||
    str.includes('img_5467') ||
    str.includes('aistudio_c4e9c303') ||
    str.includes('aistudio_6f6e63e7') ||
    /\b(heic|png|jpeg|jpg)\b.*(screen|ui|applet|modal)/i.test(str)
  );
}

export function getAutomaticExclusions(urlsOrNames: string[] = []): string[] {
  const base = ['ui_elements', 'screenshots', 'browser_chrome', 'interface_buttons', 'app_frame'];
  const hasArtifact = urlsOrNames.some(detectScreenshotArtifacts);
  if (hasArtifact) {
    return Array.from(new Set([...base, 'mobile_status_bar', 'on_screen_text', 'web_browser_chrome', 'app_header']));
  }
  return base;
}

export function resolvePlateReferences(
  references: PlateReference[],
  uid: string = 'ghost_user'
): ResolvedReference[] {
  const index = buildUnifiedSpecimenIndex(uid);
  return references.map((ref) => {
    const found =
      index.find(
        (s) =>
          s.id === ref.specimenId ||
          s.handle.toLowerCase() === ref.handle.toLowerCase()
      ) || null;

    const displayName = found?.displayName || ref.displayName || ref.handle;
    const kind = found?.kind || ref.kind || 'object';
    const sourceChamber = found?.sourceChamber || ref.sourceChamber || 'cabinet';
    const summary = found?.summary || `Referenced ${kind} specimen @${ref.handle}`;
    const visualDescriptors = found?.visualDescriptors || [displayName];
    const palette = found?.palette || ['#FBF9F5', '#1C1917', '#109E6C'];
    const strengthWeight =
      ref.strength === 'strong'
        ? 'PRIMARY ANCHOR (Strong Influence)'
        : ref.strength === 'subtle'
        ? 'SUBTLE ECHO (Light Nuance)'
        : 'BALANCED INTEGRATION';

    const primaryImageUrl = found?.referenceImages?.[0]?.url || ref.thumbnailUrl;
    const isScreenshot = detectScreenshotArtifacts(primaryImageUrl || displayName);
    const exclusions = getAutomaticExclusions([primaryImageUrl || displayName]);

    const intention = ref.intention || {
      imageRole: isScreenshot ? 'lineage_anchor' : 'specimen_reference',
      operation: 'ingest',
      fidelity: isScreenshot ? 'conceptual' : 'verbatim',
      exclusions,
      isFactualSource: !isScreenshot,
      sourceHash: calculateSourceHash(primaryImageUrl || found?.id || ref.specimenId),
      promptHash: calculatePromptHash(ref.handle, [ref]),
      provenanceVerified: true,
    };

    const hasRealVisualMedia = Boolean(
      primaryImageUrl &&
        !/^data:image\/svg\+xml/i.test(primaryImageUrl) &&
        !/^blob:/i.test(primaryImageUrl)
    );
    const roleTag = ref.translationRole ? ` · role:${ref.translationRole}` : '';

    const compiledTextDirective = ref.usage.includes('text')
      ? `[SPECIMEN @${ref.handle} — ${displayName} (${sourceChamber.toUpperCase()}${roleTag} / ${strengthWeight})]: Weave the conceptual and material reality of "${summary}" into the prose.`
      : '';

    const compiledImageDirective = ref.usage.includes('image')
      ? `[VISUAL SPECIMEN @${ref.handle} (${strengthWeight}${roleTag})]: Include ${visualDescriptors.join(', ')}.`
      : '';

    const compiledStyleDirective = ref.usage.includes('style')
      ? `[STYLE & CHROMATIC SPECIMEN @${ref.handle}${roleTag}]: Bias atmosphere toward ${palette.join(', ')} and tags ${(found?.styleTags || []).join(', ')}.`
      : '';

    return {
      specimenId: found?.id || ref.specimenId,
      handle: ref.handle,
      displayName,
      kind,
      sourceChamber,
      sourceCollection: ref.sourceCollection || sourceChamber,
      usage: ref.usage,
      strength: ref.strength,
      translationRole: ref.translationRole,
      referenceCategory: ref.referenceCategory,
      compiledTextDirective,
      compiledImageDirective,
      compiledStyleDirective,
      primaryImageUrl,
      hasRealVisualMedia,
      allowGeneration: ref.allowGeneration ?? found?.allowInGeneration ?? true,
      allowPublication: ref.allowPublication ?? found?.visibility === 'public',
      visibility: ref.visibility || (found?.visibility === 'public' ? 'public' : 'private'),
      intention,
    };
  });
}

export interface CompiledPlateGenerationContext {
  resolvedReferences: ResolvedReference[];
  activeScryTags: string[];
  textPromptBlock: string;
  imagePromptBlock: string;
  preservedQuotes: string[];
  promptHash: string;
  sourceHash: string;
  exclusions: string[];
  safetyBlocked?: boolean;
  safetyViolations?: string[];
  safetyMessage?: string | null;
  mimiSafetyDirective?: string | null;
}

export function extractQuotedPassages(text: string): string[] {
  if (!text) return [];
  const matches: string[] = [];
  const curlyRegex = /“([^”]{6,})”/g;
  const straightRegex = /"([^"]{6,})"/g;
  let m: RegExpExecArray | null;
  while ((m = curlyRegex.exec(text)) !== null) {
    matches.push(`“${m[1]}”`);
  }
  while ((m = straightRegex.exec(text)) !== null) {
    matches.push(`"${m[1]}"`);
  }
  return Array.from(new Set(matches));
}

/**
 * Enforces the 4-Tier Context Retrieval Priority Hierarchy:
 * Tier 1: Explicit Plate @Specimens & #Scry tags
 * Tier 2: Zine-Level Thesis & Seed
 * Tier 3: Aesthetic Dossier Boundaries (strict_exclusion / not_me)
 * Tier 4: Scope & Novelty constraints
 */
export function compilePlateGenerationContext(params: {
  prompt: string;
  references: PlateReference[];
  scryTags?: string[];
  scope: RegenerationScope;
  novelty: NoveltyThreshold;
  preserveApprovedQuotes: boolean;
  currentPage?: Partial<ZinePage>;
  zineTitle?: string;
  zineSeedPrompt?: string;
  uid?: string;
}): CompiledPlateGenerationContext {
  const uid = params.uid || 'ghost_user';
  const extracted = extractMentionTokens(params.prompt);
  const allSpecimens = buildUnifiedSpecimenIndex(uid);

  // Merge explicit PlateReference items with any inline @Mentions in prompt
  const mergedRefs: PlateReference[] = [...params.references];
  for (const handle of extracted.specimenHandles) {
    if (!mergedRefs.some((r) => r.handle.toLowerCase() === handle.toLowerCase())) {
      const matched = allSpecimens.find(
        (s) => s.handle.toLowerCase() === handle.toLowerCase()
      );
      mergedRefs.push({
        specimenId: matched?.id || `spec_${handle.toLowerCase()}`,
        handle: matched?.handle || handle,
        displayName: matched?.displayName || handle,
        kind: matched?.kind || 'object',
        sourceChamber: matched?.sourceChamber || 'cabinet',
        thumbnailUrl: matched?.referenceImages?.[0]?.url,
        usage: ['text', 'image', 'style'],
        strength: 'balanced',
      });
    }
  }

  const activeScryTags = Array.from(
    new Set([...(params.scryTags || []), ...extracted.scryTags])
  );

  const resolvedReferences = resolvePlateReferences(mergedRefs, uid);
  const dossier = getLocalDossier(uid);
  const negativeBoundaries = (dossier.boundaries || [])
    .filter((b) => b.category === 'strict_exclusion' || b.category === 'not_me')
    .map((b) => b.rule);

  const preservedQuotes = params.preserveApprovedQuotes
    ? extractQuotedPassages(params.currentPage?.bodyCopy || '')
    : [];

  const scopeDirective =
    params.scope === 'insights'
      ? 'SCOPE: SEMIOTIC OBSERVATIONS ONLY. Keep the core narrative prose intact and sharpen the semiotic analysis and critical subtext.'
      : params.scope === 'references'
      ? 'SCOPE: CULTURAL & MATERIAL REFERENCES ONLY. Integrate the bound @Specimens and #Scry lineages into the plate citations and material framing.'
      : 'SCOPE: ENTIRE PLATE TEXT. Synthesize a cohesive headline, subhead, and multi-sentence museum-grade body copy.';

  const noveltyDirective =
    params.novelty === 'high'
      ? 'NOVELTY THRESHOLD: HIGH. Introduce a bold, unexpected critical angle, fresh lexical metaphors, and non-repeating structural observations.'
      : params.novelty === 'low'
      ? 'NOVELTY THRESHOLD: CONSERVATIVE. Maintain high lexical fidelity to the current plate draft, polishing cadence and precision.'
      : 'NOVELTY THRESHOLD: BALANCED. Refresh imagery and phrasing while preserving the core thematic thesis.';

  const dollSafety = checkDollDepictionSafety(params.prompt, mergedRefs);
  const safeResolvedReferences = dollSafety.allowed
    ? resolvedReferences
    : resolvedReferences.filter(
        (r) =>
          !isMimiExampleDoll(r.specimenId) &&
          !isMimiExampleDoll(r.handle) &&
          !isMimiExampleDoll(r.displayName)
      );

  const tier1Text = safeResolvedReferences
    .map((r) => [r.compiledTextDirective, r.compiledStyleDirective].filter(Boolean).join(' '))
    .filter(Boolean)
    .join('\n');

  const tier1Image = safeResolvedReferences
    .map((r) => [r.compiledImageDirective, r.compiledStyleDirective].filter(Boolean).join(' '))
    .filter(Boolean)
    .join(' ');

  const scryBlock =
    activeScryTags.length > 0
      ? `ACTIVE #SCRY THEMATIC LINEAGES: ${activeScryTags.map((t) => `#${t}`).join(', ')}.`
      : '';

  const quoteBlock =
    preservedQuotes.length > 0
      ? `PRESERVE APPROVED QUOTATIONS VERBATIM: ${preservedQuotes.join(' | ')}`
      : '';

  const allUrls = safeResolvedReferences.map((r) => r.primaryImageUrl || '').filter(Boolean);
  const exclusions = getAutomaticExclusions(allUrls);

  const exclusionBlock =
    exclusions.length > 0
      ? `EXCLUSIONS (DO NOT GENERATE): ${exclusions.join(', ')}`
      : '';

  const userProfile = getLocalProfile();
  const freqProfile = userProfile?.frequencyProfile || userProfile?.aestheticFrequency;
  const compiledFreq = freqProfile
    ? compileEditorialFrequency(freqProfile as any, { prompt: params.prompt })
    : null;

  const textPromptBlock = [
    dollSafety.allowed
      ? `CURATORIAL DIRECTION: ${params.prompt}`
      : `CURATORIAL DIRECTION: [BLOCKED — ${dollSafety.message}]`,
    `ZINE CONTEXT: "${params.zineTitle || 'Untitled Monograph'}" — ${params.zineSeedPrompt || ''}`,
    tier1Text ? `TIER 1 EXPLICIT @SPECIMEN REFERENCES:\n${tier1Text}` : 'NO EXPLICIT @SPECIMEN REFERENCES BOUND (Do not inject unrelated Cabinet items).',
    dollSafety.safeguardDirective || '',
    compiledFreq?.textDirective
      ? `EDITORIAL FREQUENCY DIRECTIVE (${compiledFreq.provenanceTag}): ${compiledFreq.textDirective}`
      : '',
    scryBlock,
    scopeDirective,
    noveltyDirective,
    quoteBlock,
    exclusionBlock,
    negativeBoundaries.length > 0
      ? `DOSSIER BOUNDARY CONSTRAINTS: ${negativeBoundaries.join(' ; ')}`
      : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  const imagePromptBlock = dollSafety.allowed
    ? [
        params.prompt,
        tier1Image,
        dollSafety.safeguardDirective,
        compiledFreq?.imageDirective,
        scryBlock,
        exclusionBlock,
        '35mm medium-format archival photography, honed travertine & warm alabaster gallery light, restrained museum-grade composition.',
      ]
        .filter(Boolean)
        .join(' · ')
    : `[SAFETY BLOCKED]: ${dollSafety.message}`;

  const promptHash = calculatePromptHash(params.prompt, params.references);
  const sourceHash = calculateSourceHash(allUrls.join('|'));

  return {
    resolvedReferences: safeResolvedReferences,
    activeScryTags,
    textPromptBlock,
    imagePromptBlock,
    preservedQuotes,
    promptHash,
    sourceHash,
    exclusions,
    safetyBlocked: !dollSafety.allowed,
    safetyViolations: dollSafety.violations,
    safetyMessage: dollSafety.message,
    mimiSafetyDirective: dollSafety.safeguardDirective,
  };
}

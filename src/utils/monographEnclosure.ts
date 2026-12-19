import type {
  BrandSpaceColophonSpec,
  NativeSemioticInstrumentRef,
  SemioticTouchpointObject,
  ZineMetadata,
} from '../types';
import { interpolateDollCastingPrompt } from './dollPassport';
import { resolveEnclosureGovernance } from './brandEnclosureGovernance';

export interface EditionPublicationStatusDescriptor {
  statusKey: 'preview_edition' | 'private_draft' | 'published_edition';
  headerLabel: string;
  badgeLabel: string;
  noticeText: string | null;
  isPreviewOrDraft: boolean;
}

/**
 * Resolves one consistent publication status across both the reader header and
 * monograph threshold so preview/draft editions never display conflicting labels.
 */
export function resolveEditionPublicationStatus(params: {
  rawZine?: ZineMetadata | null;
  effectiveVisibility?: 'public' | 'unlisted' | 'private';
}): EditionPublicationStatusDescriptor {
  const { rawZine, effectiveVisibility = 'public' } = params;
  const explicit = rawZine?.content?.previewClassification;

  if (explicit === 'preview_edition') {
    return {
      statusKey: 'preview_edition',
      headerLabel: 'PROSCENIUM · PREVIEW EDITION',
      badgeLabel: 'PREVIEW EDITION',
      noticeText:
        'Curated preview edition for editorial review. Public Aperture protections remain active.',
      isPreviewOrDraft: true,
    };
  }

  if (
    explicit === 'private_draft' ||
    (rawZine && (!rawZine.isPublic || rawZine.visibility === 'private'))
  ) {
    return {
      statusKey: 'private_draft',
      headerLabel: 'PROSCENIUM · PRIVATE DRAFT',
      badgeLabel: 'PRIVATE DRAFT',
      noticeText:
        'Private editorial draft (not live in public Proscenium listings). Public Aperture protections remain active.',
      isPreviewOrDraft: true,
    };
  }

  if (effectiveVisibility === 'unlisted') {
    return {
      statusKey: 'published_edition',
      headerLabel: 'PROSCENIUM · UNLISTED EDITION',
      badgeLabel: 'UNLISTED EDITION',
      noticeText: null,
      isPreviewOrDraft: false,
    };
  }

  return {
    statusKey: 'published_edition',
    headerLabel: 'PROSCENIUM · PUBLISHED EDITION',
    badgeLabel: 'PUBLISHED EDITION',
    noticeText: null,
    isPreviewOrDraft: false,
  };
}

export interface EnclosedInstrumentsSummary {
  treatmentsCount: number;
  castingScenesCount: number;
  platesCount: number;
  foundryPresetsCount: number;
  segments: string[];
  formattedLine: string;
}

/**
 * Builds the quiet single-line enclosed instruments strip shown at the Monograph Threshold
 * (e.g. "01 Treatment · 01 Casting scene · 08 Editorial plates").
 */
export function buildEnclosedInstrumentsSummary(
  zine: ZineMetadata,
  platesCount: number
): EnclosedInstrumentsSummary {
  const collectibles = zine.content?.embeddedCollectibleObjects || [];
  const recipeCount = collectibles.filter(
    (c) => c.targetKind === 'treatment_recipe' || c.targetKind === 'treatment_pack'
  ).length;
  const treatmentsCount =
    recipeCount > 0 ? recipeCount : zine.content?.editorialEmblem ? 1 : 0;
  const foundryPresetsCount = collectibles.filter(
    (c) => c.targetKind === 'foundry_preset'
  ).length;
  const castingScenesCount = zine.content?.dollCastingPlate ? 1 : 0;
  const safePlates = Math.max(0, Math.floor(platesCount));

  const pad = (n: number) => String(n).padStart(2, '0');
  const segments: string[] = [];
  if (treatmentsCount > 0) {
    segments.push(
      `${pad(treatmentsCount)} ${treatmentsCount === 1 ? 'Treatment' : 'Treatments'}`
    );
  }
  if (foundryPresetsCount > 0) {
    segments.push(
      `${pad(foundryPresetsCount)} ${foundryPresetsCount === 1 ? 'Foundry preset' : 'Foundry presets'}`
    );
  }
  if (castingScenesCount > 0) {
    segments.push(
      `${pad(castingScenesCount)} ${castingScenesCount === 1 ? 'Casting scene' : 'Casting scenes'}`
    );
  }
  if (safePlates > 0) {
    segments.push(
      `${pad(safePlates)} ${safePlates === 1 ? 'Editorial plate' : 'Editorial plates'}`
    );
  }

  return {
    treatmentsCount,
    castingScenesCount,
    platesCount: safePlates,
    foundryPresetsCount,
    segments,
    formattedLine: segments.join(' · '),
  };
}

export type ResolvedSemioticObjectDestination =
  | {
      kind: 'native_mimi';
      instrument: NativeSemioticInstrumentRef;
    }
  | {
      kind: 'external_url';
      url: string;
      label: string;
    }
  | {
      kind: 'none';
    };

/**
 * Resolves a Semiotic Yellow Slip destination so native Mimi instruments route
 * to Mimi chambers instead of generic external search fallbacks.
 */
export function resolveSemioticObjectDestination(
  obj?: SemioticTouchpointObject | null,
  sanitizedExternalUrl?: string,
  externalLabel?: string
): ResolvedSemioticObjectDestination {
  if (!obj) return { kind: 'none' };
  if (obj.nativeInstrument && obj.nativeInstrument.chamber && obj.nativeInstrument.targetId) {
    return {
      kind: 'native_mimi',
      instrument: obj.nativeInstrument,
    };
  }
  if (sanitizedExternalUrl) {
    return {
      kind: 'external_url',
      url: sanitizedExternalUrl,
      label: externalLabel || sanitizedExternalUrl,
    };
  }
  return { kind: 'none' };
}

export interface BrandSpaceBriefInput {
  houseName: string;
  seasonOrRelease: string;
  modules: string[];
  permissionPosture: 'viewable_collectible' | 'full_composable' | 'private_preview';
  notes?: string;
}

export const BRAND_SPACE_ENCLOSURE_MODULES: Array<{
  id: string;
  code: string;
  title: string;
  summary: string;
}> = [
  {
    id: 'monograph',
    code: '01',
    title: 'Signature Monograph',
    summary: 'Multi-plate editorial narrative with custom pacing, soundscape, and archival colophon.',
  },
  {
    id: 'darkroom_pack',
    code: '02',
    title: 'Darkroom Treatment Pack',
    summary: 'Signed optical & material recipes bearing the house emblem, collectible to any creator’s cabinet.',
  },
  {
    id: 'wardrobe_capsule',
    code: '03',
    title: 'Wardrobe Capsule',
    summary: 'Authorized garments and physical objects bound as collectible references or shoppable slips.',
  },
  {
    id: 'casting_scenes',
    code: '04',
    title: 'Doll Passport Casting Scenes',
    summary: 'Ready-to-inhabit editorial scenes where readers cast their own private Doll Passport into Studio.',
  },
  {
    id: 'foundry_presets',
    code: '05',
    title: 'Foundry Plate Grammar',
    summary: 'Reusable typographic and surface presets scoped cleanly to plates without altering Mimi’s workspace.',
  },
  {
    id: 'semiotic_touchpoints',
    code: '06',
    title: 'Semiotic Touchpoints',
    summary: 'Triplicate object, lexicon, and inquiry slips bridging house artifacts to native chambers or verified links.',
  },
  {
    id: 'loom_campaign',
    code: '07',
    title: 'Loom Release & Lift Verification',
    summary: 'Multi-channel editorial dispatch audited for provenance, asset rights, and sponsorship transparency.',
  },
];

export function buildBrandSpaceCommissionBrief(input: BrandSpaceBriefInput): string {
  const house = (input.houseName || '').trim() || 'Independent House / Studio';
  const season = (input.seasonOrRelease || '').trim() || 'Upcoming Seasonal Release';
  const selectedModules =
    input.modules.length > 0
      ? input.modules
      : ['Signature Monograph', 'Darkroom Treatment Pack', 'Doll Passport Casting Scenes'];
  const postureLabel =
    input.permissionPosture === 'full_composable'
      ? 'Viewable · Collectible · Composable (full participatory Studio reinterpretation)'
      : input.permissionPosture === 'private_preview'
      ? 'Curated Preview Edition (invitation-only archival review prior to release)'
      : 'Viewable · Collectible (exhibition monograph with collectible treatments & objects)';

  const lines = [
    'MIMI HOUSE PRESS — BRAND SPACE ENCLOSURE BRIEF',
    '──────────────────────────────────────────────',
    `House / Imprint: ${house}`,
    `Release Window: ${season}`,
    `Rights Posture: ${postureLabel}`,
    `Enclosed Modules (${selectedModules.length}): ${selectedModules.join(' · ')}`,
    'Governance Standard: Immutable source attribution · Public Aperture privacy · Explicit sponsorship disclosure',
  ];

  if (input.notes && input.notes.trim()) {
    lines.push(`Curatorial Notes: ${input.notes.trim()}`);
  }

  return lines.join('\n');
}

export const DEFAULT_HOUSE_PRESS_COLOPHON: BrandSpaceColophonSpec = {
  imprintName: 'Mimi House Press · Brand & Artist Enclosures',
  editionClassification: 'house_press_demo',
  headline: 'Inhabit the editorial, not just the campaign.',
  statement:
    'Mimi monographs pair finished cultural publishing with collectible creative infrastructure. Fashion houses, independent studios, and artists can publish living editions whose visual treatments, wardrobe objects, and casting scenes remain governed by explicit rights and immutable attribution.',
  permissions: [
    {
      tier: 'viewable',
      label: 'Viewable',
      summary: 'Read in archival Scroll, Spread, or Lightbox mode and save editions to Pocket.',
    },
    {
      tier: 'collectible',
      label: 'Collectible',
      summary: 'Acquire authorized Darkroom recipes, Foundry presets, and curated wardrobe objects.',
    },
    {
      tier: 'composable',
      label: 'Composable',
      summary: 'Reinterpret scenes inside private Studio drafts with your Doll Passport and intact credit.',
    },
  ],
  disclosureNote:
    'House Press demonstration edition · Every Brand Space collaboration carries explicit provenance, asset-permission boundaries, and sponsorship disclosure.',
  emblemSymbolKey: 'house_press_aperture',
  suiteLabel: 'Open Field Guide',
  primaryCtaLabel: 'Explore Brand Space',
};

/**
 * Resolves an edition's explicit MonographEnclosureManifest or compiles a clean,
 * normalized versioned manifest from any edition's collectible objects, emblem,
 * casting plate, and semiotic touchpoints.
 */
export function buildMonographEnclosureManifest(
  zine: ZineMetadata
): import('../types').MonographEnclosureManifest {
  const existing = zine.content?.enclosure;
  if (existing && existing.urn) {
    return {
      ...existing,
      permissions: {
        viewable: existing.permissions?.viewable ?? true,
        collectible: existing.permissions?.collectible ?? true,
        composable: existing.permissions?.composable ?? true,
        forkable: existing.permissions?.forkable ?? false,
      },
      treatmentRecipeIds: Array.from(new Set(existing.treatmentRecipeIds || [])),
      treatmentPackIds: Array.from(new Set(existing.treatmentPackIds || [])),
      foundryPresetIds: Array.from(new Set(existing.foundryPresetIds || [])),
      wardrobeCues: existing.wardrobeCues || [],
      castingSceneIds: Array.from(new Set(existing.castingSceneIds || [])),
      brandGovernance: resolveEnclosureGovernance({
        explicitGovernance: existing.brandGovernance || zine.content?.brandGovernance,
        enclosure: existing,
        zine,
      }),
    };
  }

  const slug = zine.slug || zine.id || 'edition';
  const collectibles = zine.content?.embeddedCollectibleObjects || [];
  const treatmentRecipeIds = Array.from(
    new Set([
      ...(zine.content?.editorialEmblem?.recipeId ? [zine.content.editorialEmblem.recipeId] : []),
      ...(zine.content?.dollCastingPlate?.recommendedRecipeId
        ? [zine.content.dollCastingPlate.recommendedRecipeId]
        : []),
      ...collectibles
        .filter((c) => c.targetKind === 'treatment_recipe')
        .map((c) => c.targetId),
    ])
  );
  const treatmentPackIds = Array.from(
    new Set(
      collectibles
        .filter((c) => c.targetKind === 'treatment_pack')
        .map((c) => c.targetId)
    )
  );
  const foundryPresetIds = Array.from(
    new Set(
      collectibles
        .filter((c) => c.targetKind === 'foundry_preset')
        .map((c) => c.targetId)
    )
  );
  const wardrobeCues = zine.content?.dollCastingPlate?.wardrobeCue
    ? [
        {
          id: `wardrobe_${slug}_primary`,
          label: zine.content.dollCastingPlate.wardrobeCue,
          materialNote: zine.content.dollCastingPlate.lightingCue,
        },
      ]
    : [];
  const castingSceneIds = zine.content?.dollCastingPlate
    ? [zine.content.dollCastingPlate.plateCode || `casting_${slug}`]
    : [];

  const compiledManifest: import('../types').MonographEnclosureManifest = {
    id: `enclosure_${slug}`,
    version: 1,
    urn: `urn:mimi:enclosure:${slug}@v1`,
    title: `${zine.title} Enclosure`,
    imprintName:
      zine.content?.publisherHeader ||
      zine.content?.brandSpaceColophon?.imprintName ||
      'Mimi House Press',
    sourceEditionSlug: zine.slug || zine.id,
    suiteSlug: zine.content?.brandSpaceColophon?.suiteSlug,
    permissions: {
      viewable: true,
      collectible:
        treatmentRecipeIds.length > 0 ||
        treatmentPackIds.length > 0 ||
        foundryPresetIds.length > 0,
      composable: Boolean(
        zine.content?.dollCastingPlate || treatmentRecipeIds.length > 0
      ),
      forkable: false,
    },
    treatmentRecipeIds,
    treatmentPackIds,
    foundryPresetIds,
    wardrobeCues,
    castingSceneIds,
    semioticTouchpointCount: zine.content?.semioticTouchpoints ? 3 : 0,
    attributionNote: `Source credit preserved: ${zine.title} (${zine.content?.publisherHeader || 'Mimi Proscenium'}).`,
  };

  return {
    ...compiledManifest,
    brandGovernance: resolveEnclosureGovernance({
      explicitGovernance: zine.content?.brandGovernance,
      enclosure: compiledManifest,
      zine,
    }),
  };
}

/**
 * Compiles a unified suite-level MonographEnclosureManifest spanning all editions,
 * treatments, casting scenes, wardrobe cues, and Foundry presets of a curated collection.
 */
export function buildCollectionSuiteEnclosure(params: {
  collection: import('../types').CuratedCollectionManifest;
  editions: ZineMetadata[];
  packRecipes?: import('../types').TreatmentRecipe[];
}): import('../types').MonographEnclosureManifest {
  const { collection, editions, packRecipes = [] } = params;
  if (collection.suiteEnclosure && collection.suiteEnclosure.urn) {
    return {
      ...collection.suiteEnclosure,
      brandGovernance: resolveEnclosureGovernance({
        explicitGovernance:
          collection.suiteEnclosure.brandGovernance || collection.brandGovernance,
        enclosure: collection.suiteEnclosure,
        colophon: collection.brandSpaceColophon,
      }),
    };
  }

  const editionEnclosures = editions.map((ed) => buildMonographEnclosureManifest(ed));
  const treatmentRecipeIds = Array.from(
    new Set([
      ...packRecipes.map((r) => r.id),
      ...editionEnclosures.flatMap((e) => e.treatmentRecipeIds),
    ])
  );
  const treatmentPackIds = Array.from(
    new Set([
      ...(collection.treatmentPackIds || []),
      ...editionEnclosures.flatMap((e) => e.treatmentPackIds || []),
    ])
  );
  const foundryPresetIds = Array.from(
    new Set([
      ...(collection.foundryPresetIds || []),
      ...editionEnclosures.flatMap((e) => e.foundryPresetIds || []),
    ])
  );
  const castingSceneIds = Array.from(
    new Set(editionEnclosures.flatMap((e) => e.castingSceneIds || []))
  );
  const wardrobeMap = new Map<string, import('../types').MonographEnclosureWardrobeCue>();
  for (const enc of editionEnclosures) {
    for (const cue of enc.wardrobeCues || []) {
      if (!wardrobeMap.has(cue.id)) wardrobeMap.set(cue.id, cue);
    }
  }

  const anyForkable = editionEnclosures.some((e) => e.permissions.forkable);

  const suiteManifest: import('../types').MonographEnclosureManifest = {
    id: `enclosure_suite_${collection.slug}`,
    version: collection.version || 1,
    urn: `urn:mimi:enclosure:suite:${collection.slug}@v${collection.version || 1}`,
    title: `${collection.title} Complete Enclosure`,
    imprintName: collection.housePersonaLabel || 'Mimi House Press',
    suiteSlug: collection.slug,
    permissions: {
      viewable: true,
      collectible: treatmentRecipeIds.length > 0 || foundryPresetIds.length > 0,
      composable: castingSceneIds.length > 0 || treatmentRecipeIds.length > 0,
      forkable: anyForkable,
    },
    treatmentRecipeIds,
    treatmentPackIds,
    foundryPresetIds,
    wardrobeCues: Array.from(wardrobeMap.values()),
    castingSceneIds,
    semioticTouchpointCount: editionEnclosures.reduce(
      (sum, e) => sum + (e.semioticTouchpointCount || 0),
      0
    ),
    attributionNote: `Complete suite enclosure authored by ${collection.housePersonaLabel || collection.title}. Immutable source credit retained on all reinterpretations and forks.`,
  };

  return {
    ...suiteManifest,
    brandGovernance: resolveEnclosureGovernance({
      explicitGovernance: collection.brandGovernance,
      enclosure: suiteManifest,
      colophon: collection.brandSpaceColophon,
    }),
  };
}

/**
 * Resolves the canonical four-action vocabulary (Collect, Acquire Instruments,
 * Reinterpret, Fork Edition) against a MonographEnclosureManifest's explicit rights.
 */
export function resolveReaderFourActions(params: {
  enclosure: import('../types').MonographEnclosureManifest;
  isSavedToPocket?: boolean;
  isInstrumentsAcquired?: boolean;
}): import('../types').MonographReaderActionDescriptor[] {
  const { enclosure, isSavedToPocket = false, isInstrumentsAcquired = false } = params;
  const hasInstruments =
    enclosure.treatmentRecipeIds.length > 0 ||
    (enclosure.treatmentPackIds?.length || 0) > 0 ||
    (enclosure.foundryPresetIds?.length || 0) > 0;

  return [
    {
      kind: 'collect',
      label: 'Collect Edition',
      completedLabel: 'Saved in Pocket',
      summary: 'Bookmark this finished monograph to your Pocket without modifying it.',
      enabled: enclosure.permissions.viewable,
      isCompleted: isSavedToPocket,
    },
    {
      kind: 'acquire_instruments',
      label: 'Acquire Instruments',
      completedLabel: 'Instruments Acquired',
      summary:
        'Import all permitted Darkroom treatments and Foundry presets from this enclosure into your personal cabinet.',
      enabled: enclosure.permissions.collectible && hasInstruments,
      isCompleted: isInstrumentsAcquired,
      disabledReason: !enclosure.permissions.collectible
        ? 'Instruments are view-only for this edition.'
        : !hasInstruments
        ? 'No collectible instruments attached to this edition.'
        : undefined,
    },
    {
      kind: 'reinterpret',
      label: 'Reinterpret in Studio',
      summary:
        'Launch a fresh private Studio draft conditioned by this edition’s optical & casting enclosure with source credit.',
      enabled: enclosure.permissions.composable,
      disabledReason: !enclosure.permissions.composable
        ? 'Composability is disabled by the publisher.'
        : undefined,
    },
    {
      kind: 'fork_edition',
      label: 'Fork Edition',
      summary:
        'Clone the editable structural cadence and plate outline into a forked draft you can edit and republish as an attributed Forked Work while keeping the original intact.',
      enabled: enclosure.permissions.forkable,
      disabledReason: !enclosure.permissions.forkable
        ? 'Publisher locked this edition’s structure as read-only.'
        : undefined,
    },
  ];
}

/**
 * Compiles a structured, versioned Studio handoff payload for Reinterpret or Fork Edition
 * so Studio can hydrate treatments, casting scenes, wardrobe cues, and immutable attribution
 * without ever mutating the original published monograph.
 */
export function buildEnclosureHandoffPayload(params: {
  mode: 'reinterpret' | 'fork_edition';
  zine: ZineMetadata;
  enclosure?: import('../types').MonographEnclosureManifest;
  preferredDollId?: string;
  preferredManifestationId?: string;
  overridePromptSeed?: string;
}): import('../types').MonographEnclosureHandoffPayload {
  const { mode, zine } = params;
  const enclosure = params.enclosure || buildMonographEnclosureManifest(zine);
  const castingPlate = zine.content?.dollCastingPlate;
  const castingPrompt = castingPlate?.promptTemplate
    ? interpolateDollCastingPrompt(castingPlate.promptTemplate, {
        defaultPlaceholder: castingPlate.defaultDollPlaceholder,
      }).prompt
    : undefined;
  const pages = Array.isArray(zine.content?.pages) ? zine.content.pages : [];

  const lexiconCues = Array.from(
    new Set(
      [
        ...(zine.content?.craftVocabulary || []).map((v) => v.term),
        ...(zine.content?.semioticTouchpoints?.lexicon?.term
          ? [zine.content.semioticTouchpoints.lexicon.term]
          : []),
        ...(zine.content?.semioticTouchpoints?.inquiry?.fieldOrTopic
          ? [zine.content.semioticTouchpoints.inquiry.fieldOrTopic]
          : []),
      ].filter(Boolean)
    )
  ).slice(0, 6);

  const normalizedOverrideSeed = params.overridePromptSeed?.trim()
    ? interpolateDollCastingPrompt(params.overridePromptSeed.trim(), {
        defaultPlaceholder: castingPlate?.defaultDollPlaceholder,
      }).prompt
    : undefined;

  const promptSeed =
    normalizedOverrideSeed ||
    (mode === 'fork_edition'
      ? `Structural fork of "${zine.title}" (${enclosure.imprintName}). Keep the multi-plate cadence and tonal discipline while authoring your own original text, subjects, and plates — republishable as an attributed Forked Work.`
      : castingPrompt ||
        `Reinterpret "${zine.title}" inside a private Studio draft using the ${enclosure.title} optical and material register.`);

  return {
    version: 1,
    mode,
    sourceEditionId: zine.id,
    sourceEditionSlug: zine.slug || zine.id,
    sourceEditionTitle: zine.title,
    imprintName: enclosure.imprintName,
    enclosureUrn: enclosure.urn,
    attributionNote: enclosure.attributionNote,
    createdAtIso: new Date().toISOString(),
    promptSeed,
    treatmentRecipeIds: [...enclosure.treatmentRecipeIds],
    foundryPresetIds: [...(enclosure.foundryPresetIds || [])],
    wardrobeCues: [...(enclosure.wardrobeCues || [])],
    castingScenePrompt: castingPrompt,
    castingSceneTitle: castingPlate?.title,
    castingSceneImageUrl: castingPlate?.referenceImageUrl,
    lexiconCues,
    ...(params.preferredDollId ? { preferredDollId: params.preferredDollId } : {}),
    ...(params.preferredManifestationId
      ? { preferredManifestationId: params.preferredManifestationId }
      : {}),
    forkedDraftTitle: mode === 'fork_edition' ? `${zine.title} (Forked Work)` : undefined,
    plateOutline:
      mode === 'fork_edition'
        ? pages.map((p, idx) => ({
            plateNumber: p.pageNumber || idx + 1,
            headline: p.headline || `Plate ${idx + 1}`,
            caption: p.subhead,
          }))
        : undefined,
    brandGovernance: resolveEnclosureGovernance({
      explicitGovernance: enclosure.brandGovernance || zine.content?.brandGovernance,
      enclosure,
      zine,
    }),
  };
}


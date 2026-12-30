import type {
  DollRecord,
  InheritedEnclosureAttribution,
  MonographEnclosureHandoffPayload,
  MonographEnclosureWardrobeCue,
  PlateReference,
  StudioInheritanceLayerKey,
  StudioInheritedEnclosureState,
  StudioPlateBinding,
  StudioPlateSlotKey,
  TreatmentRecipe,
  ZineContent,
} from '../types';
import {
  getApprovedManifestations,
  interpolateDollCastingPrompt,
  resolveDollConditioningImageUrl,
} from './dollPassport';
import { SPONSORSHIP_STATUS_LABELS } from './brandEnclosureGovernance';

export const STUDIO_INHERITANCE_LAYERS: Array<{
  key: StudioInheritanceLayerKey;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    key: 'subject',
    label: 'Subject · Doll Passport',
    shortLabel: 'Subject',
    description: 'Attach verified Doll Passport manifestation imagery for visual conditioning (private-by-default).',
  },
  {
    key: 'treatment',
    label: 'Darkroom Treatment',
    shortLabel: 'Treatment',
    description: 'Inherit the monograph’s optical & material Darkroom recipe.',
  },
  {
    key: 'wardrobe',
    label: 'Wardrobe Capsule',
    shortLabel: 'Wardrobe',
    description: 'Carry the edition’s silhouette, garment, and lighting material cues.',
  },
  {
    key: 'scene',
    label: 'Scene Direction',
    shortLabel: 'Scene',
    description: 'Inherit the editorial casting scene framing and spatial composition.',
  },
  {
    key: 'foundry',
    label: 'Foundry Structure',
    shortLabel: 'Foundry',
    description: 'Preserve the edition’s plate cadence, typographic preset, and structural outline.',
  },
  {
    key: 'lexicon',
    label: 'Lexicon & Semiotics',
    shortLabel: 'Lexicon',
    description: 'Carry conceptual vocabulary and semiotic motifs without overwriting your own thesis.',
  },
];

export const STUDIO_PLATE_SLOTS: Array<{
  slot: StudioPlateSlotKey;
  label: string;
  code: string;
}> = [
  { slot: 'cover', label: 'Cover', code: '00' },
  { slot: 'act_1', label: 'Act I', code: '01' },
  { slot: 'act_2', label: 'Act II', code: '02' },
  { slot: 'conclusion', label: 'Conclusion', code: '03' },
];

/**
 * Verifies that an image URL is a server-resolvable raster visual conditioning
 * input (base64 raster data URI or confined local `/assets/...` path).
 * Rejects synthetic SVGs, ephemeral blob URLs, and unverified external HTTP(S) URLs.
 */
export function isResolvableConditioningImageUrl(url?: string | null): boolean {
  const trimmed = String(url || '').trim();
  if (!trimmed) return false;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(trimmed)) {
    return true;
  }
  if (trimmed.startsWith('/assets/') && !trimmed.includes('..') && !trimmed.endsWith('.svg')) {
    return true;
  }
  return false;
}

/**
 * Resolves and verifies authorized image conditioning for a user's Doll Passport
 * (or specific approved manifestation).
 *
 * Guarantees:
 * - Never returns private `userPhotoUrl` or revoked/removed manifestations.
 * - Enforces `likenessUsage.allowInImageGeneration !== false`.
 * - Enforces `allowPublication: false` by default so personal Doll imagery never
 *   leaks into Public Aperture metadata.
 */
export function resolveVerifiedDollConditioning(
  doll?: DollRecord | null,
  manifestationId?: string | null,
  overrideRasterDataUrl?: string | null
): import('../types').VerifiedDollConditioningBinding | null {
  if (!doll) {
    if (overrideRasterDataUrl && isResolvableConditioningImageUrl(overrideRasterDataUrl)) {
      return {
        dollId: 'custom_passport_portrait',
        dollName: 'Uploaded Doll Portrait',
        starTag: '*Mimi',
        conditioningImageUrl: overrideRasterDataUrl,
        isVerifiedImageBound: true,
        allowInImageGeneration: true,
        allowPublication: false,
        verificationStatus: 'verified_image_bound',
        reason: 'Verified local raster portrait bound for private Studio visual conditioning.',
      };
    }
    return null;
  }

  const allowInImageGeneration =
    doll.characterMeta?.likenessUsage?.allowSelfGeneration !== false;

  const approvedManif = manifestationId
    ? getApprovedManifestations(doll).find((m) => m.id === manifestationId)
    : doll.activeManifestationId
    ? getApprovedManifestations(doll).find((m) => m.id === doll.activeManifestationId)
    : undefined;

  const starTag =
    doll.starTag && doll.starTag.trim()
      ? doll.starTag.trim().startsWith('*')
        ? doll.starTag.trim()
        : `*${doll.starTag.trim()}`
      : `*${doll.name.replace(/\s+/g, '')}`;

  if (!allowInImageGeneration) {
    return {
      dollId: doll.id,
      dollName: doll.name,
      starTag,
      manifestationId: approvedManif?.id,
      manifestationLabel: approvedManif?.label,
      manifestationRecipeName: approvedManif?.recipeName,
      conditioningImageUrl: undefined,
      isVerifiedImageBound: false,
      allowInImageGeneration: false,
      allowPublication: false,
      verificationStatus: 'blocked_by_policy',
      reason: `Likeness policy on "${doll.name}" disables image generation. Update Doll Passport permissions to allow visual conditioning.`,
    };
  }

  const candidateUrl =
    (overrideRasterDataUrl && isResolvableConditioningImageUrl(overrideRasterDataUrl)
      ? overrideRasterDataUrl
      : undefined) ||
    resolveDollConditioningImageUrl(doll, approvedManif?.id || null);

  if (candidateUrl && isResolvableConditioningImageUrl(candidateUrl)) {
    return {
      dollId: doll.id,
      dollName: doll.name,
      starTag,
      manifestationId: approvedManif?.id,
      manifestationLabel: approvedManif?.label,
      manifestationRecipeName: approvedManif?.recipeName,
      conditioningImageUrl: candidateUrl,
      isVerifiedImageBound: true,
      allowInImageGeneration: true,
      allowPublication: false,
      verificationStatus: 'verified_image_bound',
      reason: approvedManif
        ? `Authorized manifestation "${approvedManif.label}" image bound for native visual conditioning (private-by-default).`
        : `Canonical Doll Passport portrait for "${doll.name}" bound for native visual conditioning (private-by-default).`,
    };
  }

  return {
    dollId: doll.id,
    dollName: doll.name,
    starTag,
    manifestationId: approvedManif?.id,
    manifestationLabel: approvedManif?.label,
    manifestationRecipeName: approvedManif?.recipeName,
    conditioningImageUrl: undefined,
    isVerifiedImageBound: false,
    allowInImageGeneration: true,
    allowPublication: false,
    verificationStatus: 'missing_image_asset',
    reason: candidateUrl
      ? `Portrait URL on "${doll.name}" is not a local raster or base64 image; upload or select an approved manifestation for true image conditioning.`
      : `No portrait image stored on "${doll.name}" yet; attach a portrait to avoid text-token-only casting.`,
  };
}

export function getDollSubjectBindingKey(
  ref: Pick<import('../types').VerifiedDollConditioningBinding, 'dollId' | 'manifestationId'>
): string {
  return ref.manifestationId ? `${ref.dollId}::${ref.manifestationId}` : ref.dollId;
}

export function formatDollSubjectDisplayName(
  ref: Pick<import('../types').VerifiedDollConditioningBinding, 'dollName' | 'manifestationLabel'>
): string {
  return ref.manifestationLabel ? `${ref.dollName} · ${ref.manifestationLabel}` : ref.dollName;
}

/**
 * Normalizes a list of Doll Passport subject bindings on a plate (deduplicated by
 * `dollId::manifestationId`) and keeps legacy single-subject metadata fields synced
 * for backwards compatibility with older readers and saved drafts.
 */
export function buildPlateBindingSubjectPatch(
  refs: import('../types').VerifiedDollConditioningBinding[],
  includeSubject?: boolean
): Pick<
  StudioPlateBinding,
  | 'includeSubject'
  | 'subjectRefs'
  | 'subjectDollId'
  | 'subjectManifestationId'
  | 'subjectLabel'
  | 'subjectImageUrl'
> {
  const seen = new Set<string>();
  const uniqueRefs: import('../types').VerifiedDollConditioningBinding[] = [];
  for (const ref of refs) {
    const key = getDollSubjectBindingKey(ref);
    if (seen.has(key)) continue;
    seen.add(key);
    uniqueRefs.push(ref);
  }
  const primary = uniqueRefs[0];
  const combinedLabel =
    uniqueRefs.length === 0
      ? undefined
      : uniqueRefs.map((r) => formatDollSubjectDisplayName(r)).join(' + ');
  return {
    includeSubject: includeSubject ?? uniqueRefs.length > 0,
    subjectRefs: uniqueRefs,
    subjectDollId: primary?.dollId,
    subjectManifestationId: primary?.manifestationId,
    subjectLabel: combinedLabel,
    subjectImageUrl: primary?.isVerifiedImageBound ? primary.conditioningImageUrl : undefined,
  };
}

/**
 * Resolves the effective list of Doll Passport subject bindings for a single plate slot.
 * Priority:
 * 1. Explicit `binding.subjectRefs` (1 or multiple dolls/manifestations chosen for this plate).
 * 2. Legacy single-subject fields (`binding.subjectDollId`), re-verified against `availableDolls` when present.
 * 3. Studio-level `fallbackDollBinding` when `binding.includeSubject` is enabled.
 */
export function resolvePlateBindingSubjects(
  binding: StudioPlateBinding,
  fallbackDollBinding?: import('../types').VerifiedDollConditioningBinding | null,
  availableDolls?: DollRecord[]
): import('../types').VerifiedDollConditioningBinding[] {
  const reverify = (
    ref: import('../types').VerifiedDollConditioningBinding
  ): import('../types').VerifiedDollConditioningBinding => {
    if (!availableDolls || availableDolls.length === 0 || ref.dollId === 'custom_passport_portrait') {
      return ref;
    }
    const matchedDoll = availableDolls.find((d) => d.id === ref.dollId);
    if (!matchedDoll) return ref;
    const fresh = resolveVerifiedDollConditioning(
      matchedDoll,
      ref.manifestationId || null,
      ref.conditioningImageUrl
    );
    return fresh || ref;
  };

  if (Array.isArray(binding.subjectRefs) && binding.subjectRefs.length > 0) {
    const seen = new Set<string>();
    const resolved: import('../types').VerifiedDollConditioningBinding[] = [];
    for (const ref of binding.subjectRefs) {
      const verified = reverify(ref);
      const key = getDollSubjectBindingKey(verified);
      if (seen.has(key)) continue;
      seen.add(key);
      resolved.push(verified);
    }
    return resolved;
  }

  if (binding.subjectDollId) {
    if (
      fallbackDollBinding &&
      fallbackDollBinding.dollId === binding.subjectDollId &&
      (fallbackDollBinding.manifestationId || undefined) ===
        (binding.subjectManifestationId || undefined)
    ) {
      return [fallbackDollBinding];
    }
    const matchedDoll = availableDolls?.find((d) => d.id === binding.subjectDollId) || null;
    if (matchedDoll) {
      const resolved = resolveVerifiedDollConditioning(
        matchedDoll,
        binding.subjectManifestationId || null,
        binding.subjectImageUrl
      );
      if (resolved) return [resolved];
    }
    if (binding.subjectLabel || binding.subjectImageUrl) {
      const imageBound = isResolvableConditioningImageUrl(binding.subjectImageUrl);
      return [
        {
          dollId: binding.subjectDollId,
          dollName: binding.subjectLabel || binding.subjectDollId,
          starTag: `*${(binding.subjectLabel || binding.subjectDollId).replace(/\s+/g, '')}`,
          manifestationId: binding.subjectManifestationId,
          conditioningImageUrl: imageBound ? binding.subjectImageUrl : undefined,
          isVerifiedImageBound: imageBound,
          allowInImageGeneration: true,
          allowPublication: false,
          verificationStatus: imageBound ? 'verified_image_bound' : 'missing_image_asset',
          reason: imageBound
            ? `Bound Doll Passport subject "${binding.subjectLabel || binding.subjectDollId}" for plate visual conditioning.`
            : `Text-cue Doll Passport subject "${binding.subjectLabel || binding.subjectDollId}".`,
        },
      ];
    }
  }

  if (binding.includeSubject && fallbackDollBinding) {
    return [fallbackDollBinding];
  }

  return [];
}

/**
 * Normalizes a persisted or legacy plate binding:
 * - Folds any legacy `sceneNote` into the single `imagePrompt` (Visual direction) field so older drafts never lose framing notes.
 * - Defaults `promptMode` to `'oracle_seed'` (Guide Mimi) unless explicitly set to `'direct'` (Exact prompt).
 * - Preserves `imageUsage` ('direct' for Cover when explicitly set, 'reference' otherwise).
 */
export function normalizePlateBindingForStudio(binding: StudioPlateBinding): StudioPlateBinding {
  const existingPrompt = (binding.imagePrompt || '').trim();
  const legacyNote = (binding.sceneNote || '').trim();
  let mergedPrompt = existingPrompt;
  if (legacyNote) {
    if (!existingPrompt) {
      mergedPrompt = legacyNote;
    } else if (!existingPrompt.toLowerCase().includes(legacyNote.toLowerCase())) {
      mergedPrompt = `${existingPrompt} · ${legacyNote}`;
    }
  }
  return {
    ...binding,
    id: binding.id || binding.slot,
    imagePrompt: mergedPrompt || undefined,
    promptMode: binding.promptMode || 'oracle_seed',
    imageUsage:
      binding.imageUsage ||
      (binding.referenceImageUrl
        ? binding.slot === 'cover'
          ? 'direct'
          : 'reference'
        : undefined),
    // Clear legacy sceneNote once folded into imagePrompt so it is not duplicated in UI or prompt appendices
    sceneNote: undefined,
  };
}

/**
 * Creates the minimal default Studio plate bindings list:
 * starts compact with Cover only, letting the user add named scenes via "+ Direct another plate".
 */
export function createMinimalCoverPlateBindings(options?: {
  dollBinding?: import('../types').VerifiedDollConditioningBinding | null;
  includeSubject?: boolean;
  primaryTreatmentId?: string;
  primaryTreatmentLabel?: string;
  includeTreatment?: boolean;
}): StudioPlateBinding[] {
  const doll = options?.dollBinding || null;
  const includeSubject = Boolean(options?.includeSubject ?? false);
  const subjectLabel = doll ? formatDollSubjectDisplayName(doll) : undefined;
  return [
    {
      id: 'cover',
      slot: 'cover',
      label: 'Cover',
      includeSubject,
      ...(doll && includeSubject
        ? {
            subjectRefs: [doll],
            subjectDollId: doll.dollId,
            subjectManifestationId: doll.manifestationId,
            subjectLabel,
            subjectImageUrl: doll.isVerifiedImageBound ? doll.conditioningImageUrl : undefined,
          }
        : { subjectRefs: [] }),
      treatmentMode: options?.includeTreatment === false ? 'none' : 'inherit',
      ...(options?.primaryTreatmentId
        ? {
            treatmentRecipeId: options.primaryTreatmentId,
            treatmentLabel: options.primaryTreatmentLabel,
          }
        : {}),
      promptMode: 'oracle_seed',
    },
  ];
}

/**
 * Creates a new user-named scene direction row (e.g. "the orchid auction")
 * carried into Compose and semantically matched against generated passages at Proofing.
 */
export function createNamedScenePlateBinding(
  sceneLabel: string = '',
  options?: {
    dollBinding?: import('../types').VerifiedDollConditioningBinding | null;
    includeSubject?: boolean;
    primaryTreatmentId?: string;
    primaryTreatmentLabel?: string;
  }
): StudioPlateBinding {
  const id = `scene_${Date.now()}_${Math.random().toString(36).slice(2, 6)}` as StudioPlateSlotKey;
  const doll = options?.dollBinding || null;
  const includeSubject = Boolean(options?.includeSubject && doll);
  const cleanLabel = sceneLabel.trim();
  return {
    id,
    slot: id,
    label: cleanLabel || 'Key scene',
    sceneLabel: cleanLabel,
    includeSubject,
    ...(includeSubject && doll
      ? {
          subjectRefs: [doll],
          subjectDollId: doll.dollId,
          subjectManifestationId: doll.manifestationId,
          subjectLabel: formatDollSubjectDisplayName(doll),
          subjectImageUrl: doll.isVerifiedImageBound ? doll.conditioningImageUrl : undefined,
        }
      : { subjectRefs: [] }),
    ...(options?.primaryTreatmentId
      ? {
          treatmentRecipeId: options.primaryTreatmentId,
          treatmentLabel: options.primaryTreatmentLabel,
        }
      : {}),
    treatmentMode: 'inherit',
    promptMode: 'oracle_seed',
  };
}

/**
 * Creates the 4 canonical pre-generation plate binding slots
 * (Cover · Act I · Act II · Conclusion) used by inherited Monograph Enclosures.
 */
export function createDefaultPlateBindings(options?: {
  dollBinding?: import('../types').VerifiedDollConditioningBinding | null;
  includeSubject?: boolean;
  wardrobeCues?: MonographEnclosureWardrobeCue[];
  primaryTreatmentId?: string;
  primaryTreatmentLabel?: string;
  includeTreatment?: boolean;
  castingSceneTitle?: string;
  castingScenePrompt?: string;
  plateOutline?: Array<{ plateNumber: number; headline: string; caption?: string }>;
}): StudioPlateBinding[] {
  const doll = options?.dollBinding || null;
  const includeSubject = Boolean(options?.includeSubject ?? doll?.isVerifiedImageBound);
  const cues = options?.wardrobeCues || [];
  const primaryCue = cues[0];
  const secondaryCue = cues[1] || cues[0];
  const includeTreatment = options?.includeTreatment ?? true;
  const outline = options?.plateOutline || [];

  const subjectLabel = doll ? formatDollSubjectDisplayName(doll) : undefined;

  return STUDIO_PLATE_SLOTS.map(({ slot, label }) => {
    const cueForSlot =
      slot === 'cover' || slot === 'act_1'
        ? primaryCue
        : slot === 'act_2'
        ? secondaryCue
        : undefined;
    const outlineScene =
      slot === 'act_1'
        ? outline[0]?.headline
        : slot === 'act_2'
        ? outline[1]?.headline
        : slot === 'conclusion'
        ? outline[outline.length - 1]?.headline
        : undefined;

    const defaultSceneNote =
      slot === 'cover'
        ? (options?.castingSceneTitle?.trim() ||
            (options?.castingScenePrompt ? options.castingScenePrompt.slice(0, 96) : ''))
        : outlineScene || '';

    const slotIncludesSubject = includeSubject && slot !== 'conclusion';

    return {
      id: slot,
      slot,
      label,
      includeSubject: slotIncludesSubject,
      ...(doll
        ? {
            subjectRefs: [doll],
            subjectDollId: doll.dollId,
            subjectManifestationId: doll.manifestationId,
            subjectLabel,
            subjectImageUrl: doll.isVerifiedImageBound ? doll.conditioningImageUrl : undefined,
          }
        : {
            subjectRefs: [],
          }),
      ...(cueForSlot
        ? {
            wardrobeCueId: cueForSlot.id,
            wardrobeLabel: cueForSlot.label,
          }
        : {}),
      treatmentMode: includeTreatment ? 'inherit' : 'none',
      ...(options?.primaryTreatmentId
        ? {
            treatmentRecipeId: options.primaryTreatmentId,
            treatmentLabel: options.primaryTreatmentLabel,
          }
        : {}),
      promptMode: 'oracle_seed',
      ...(defaultSceneNote ? { imagePrompt: defaultSceneNote } : {}),
    };
  });
}

/**
 * Hydrates a complete Phase 2 selective-inheritance state from a Monograph
 * Enclosure handoff payload plus the user's available Doll Passport records.
 */
export function createInitialInheritanceState(params: {
  handoff: MonographEnclosureHandoffPayload;
  dolls?: DollRecord[];
  availableTreatments?: TreatmentRecipe[];
}): StudioInheritedEnclosureState {
  const { handoff, dolls = [], availableTreatments = [] } = params;

  const preferredDoll =
    (handoff.preferredDollId
      ? dolls.find((d) => d.id === handoff.preferredDollId)
      : undefined) || dolls[0] || null;

  const dollBinding = resolveVerifiedDollConditioning(
    preferredDoll,
    handoff.preferredManifestationId || preferredDoll?.activeManifestationId || null
  );

  const normalizedHandoff: MonographEnclosureHandoffPayload = {
    ...handoff,
    promptSeed: handoff.promptSeed
      ? interpolateDollCastingPrompt(handoff.promptSeed, {
          doll: preferredDoll,
          manifestationId: dollBinding?.manifestationId || null,
        }).prompt
      : handoff.promptSeed,
    castingScenePrompt: handoff.castingScenePrompt
      ? interpolateDollCastingPrompt(handoff.castingScenePrompt, {
          doll: preferredDoll,
          manifestationId: dollBinding?.manifestationId || null,
        }).prompt
      : handoff.castingScenePrompt,
  };

  const primaryTreatmentId = normalizedHandoff.treatmentRecipeIds?.[0];
  const primaryTreatment = primaryTreatmentId
    ? availableTreatments.find((t) => t.id === primaryTreatmentId)
    : undefined;

  const layers: Record<StudioInheritanceLayerKey, boolean> = {
    subject: Boolean(dollBinding?.isVerifiedImageBound || normalizedHandoff.preferredDollId),
    treatment: (normalizedHandoff.treatmentRecipeIds || []).length > 0,
    wardrobe: (normalizedHandoff.wardrobeCues || []).length > 0,
    scene: Boolean(normalizedHandoff.castingScenePrompt || normalizedHandoff.promptSeed),
    foundry:
      (normalizedHandoff.foundryPresetIds || []).length > 0 ||
      Boolean(normalizedHandoff.plateOutline && normalizedHandoff.plateOutline.length > 0),
    lexicon: Boolean(
      (normalizedHandoff.lexiconCues && normalizedHandoff.lexiconCues.length > 0) ||
        normalizedHandoff.attributionNote
    ),
  };

  const plateBindings = createDefaultPlateBindings({
    dollBinding,
    includeSubject: layers.subject,
    wardrobeCues: layers.wardrobe ? normalizedHandoff.wardrobeCues : [],
    primaryTreatmentId,
    primaryTreatmentLabel: primaryTreatment?.name,
    includeTreatment: layers.treatment,
    castingSceneTitle: layers.scene ? normalizedHandoff.castingSceneTitle : undefined,
    castingScenePrompt: layers.scene ? normalizedHandoff.castingScenePrompt : undefined,
    plateOutline: layers.foundry ? normalizedHandoff.plateOutline : undefined,
  });

  return {
    handoff: normalizedHandoff,
    layers,
    dollBinding,
    plateBindings,
  };
}

/**
 * Converts a verified Doll Passport conditioning binding into a canonical
 * `PlateReference` consumable by `Visualizer.tsx`, `AnalysisDisplay.tsx` batch
 * translation, `StructuredPlateEditorModal.tsx`, and `server.ts` multimodal generation.
 */
export function buildDollPlateReference(
  binding: import('../types').VerifiedDollConditioningBinding
): PlateReference | null {
  if (!binding.isVerifiedImageBound || !binding.conditioningImageUrl) {
    return null;
  }
  const cleanHandle = binding.starTag.replace(/^[*@]+/, '') || binding.dollName.replace(/\s+/g, '_');
  const displayName = binding.manifestationLabel
    ? `${binding.dollName} · ${binding.manifestationLabel}`
    : binding.dollName;

  return {
    specimenId: binding.manifestationId
      ? `${binding.dollId}::${binding.manifestationId}`
      : binding.dollId,
    handle: cleanHandle,
    displayName,
    kind: 'character',
    sourceChamber: 'cabinet',
    sourceCollection: 'cabinet',
    usage: ['style', 'text'],
    strength: 'strong',
    thumbnailUrl: binding.conditioningImageUrl,
    translationRole: 'character',
    allowGeneration: binding.allowInImageGeneration,
    preserveDirectives: [
      `Preserve subject likeness and visual continuity of ${displayName}`,
      'Treat bound Doll Passport portrait as primary subject visual conditioning',
    ],
    excludeDirectives: [
      'Do not expose private source metadata in public captions',
    ],
  };
}

/**
 * Converts a per-plate uploaded reference image on a `StudioPlateBinding` into a
 * canonical `PlateReference` so plate generation & translation receive the uploaded
 * image as direct visual conditioning alongside the plate's prompt.
 */
export function buildUploadedPlateReference(
  binding: StudioPlateBinding
): PlateReference | null {
  // When imageUsage is 'direct', the user's photo IS the plate itself (not an AI generation reference)
  if (binding.imageUsage === 'direct') {
    return null;
  }
  if (!isResolvableConditioningImageUrl(binding.referenceImageUrl)) {
    return null;
  }
  const displaySlot = binding.sceneLabel?.trim() || binding.label || 'Plate';
  const rawName = (binding.referenceImageName || `${displaySlot} Reference`).trim();
  const baseName = rawName.replace(/\.[^/.]+$/, '').trim() || `${binding.slot}_reference`;
  const cleanHandle =
    baseName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || `${binding.slot}_reference`;
  const promptDirection = binding.imagePrompt?.trim();

  return {
    specimenId: `plate_ref_${binding.slot}`,
    handle: cleanHandle,
    displayName: rawName,
    kind: 'artwork',
    sourceChamber: 'upload',
    sourceCollection: 'studio_plate_binding',
    usage: ['image', 'style'],
    strength: 'strong',
    thumbnailUrl: binding.referenceImageUrl,
    translationRole: 'image',
    allowGeneration: true,
    allowPublication: false,
    preserveDirectives: [
      `Use uploaded reference image "${rawName}" as direct visual grounding for ${displaySlot}`,
      ...(promptDirection
        ? [`Follow plate visual direction referencing this image: ${promptDirection}`]
        : []),
    ],
    excludeDirectives: [
      'Do not expose private source filenames in public captions',
    ],
  };
}

export interface CompiledStudioInheritanceDirectives {
  promptAppendix: string;
  activeLayerKeys: StudioInheritanceLayerKey[];
  attribution: InheritedEnclosureAttribution | null;
  plateReferencesBySlot: Record<string, PlateReference[]>;
  checkpointSummary: {
    inheritedEnclosureSummary?: string;
    dollConditioningSummary?: string;
    plateBindingsSummary?: string;
    brandGovernanceSummary?: string;
    doubleTreatmentCautions: Array<{ title: string; summary: string }>;
    warnings: string[];
  };
}

/**
 * Compiles Studio selective inheritance choices + per-plate bindings into:
 * 1. A clean prompt appendix honoring ONLY enabled layers and immutable attribution.
 * 2. Per-slot verified `PlateReference[]` for native multimodal visual conditioning.
 * 3. Pre-flight Editorial Checkpoint / Lift summaries and governance warnings.
 */
export function compileStudioInheritanceDirectives(params: {
  inheritanceState: StudioInheritedEnclosureState | null;
  standalonePlateBindings?: StudioPlateBinding[];
  standaloneDollBinding?: import('../types').VerifiedDollConditioningBinding | null;
  availableDolls?: DollRecord[];
  activeTreatment?: TreatmentRecipe | null;
}): CompiledStudioInheritanceDirectives {
  const {
    inheritanceState,
    standalonePlateBindings = [],
    standaloneDollBinding = null,
    availableDolls = [],
    activeTreatment = null,
  } = params;

  const effectivePlateBindings =
    inheritanceState?.plateBindings || standalonePlateBindings;
  const effectiveDollBinding =
    inheritanceState?.dollBinding || standaloneDollBinding;

  const activeLayerKeys: StudioInheritanceLayerKey[] = inheritanceState
    ? (Object.entries(inheritanceState.layers)
        .filter(([, enabled]) => Boolean(enabled))
        .map(([k]) => k as StudioInheritanceLayerKey))
    : [];

  const sections: string[] = [];
  const warnings: string[] = [];
  const doubleTreatmentCautions: Array<{ title: string; summary: string }> = [];

  let attribution: InheritedEnclosureAttribution | null = null;
  let brandGovernanceSummary: string | undefined;
  if (inheritanceState) {
    const { handoff, layers } = inheritanceState;
    const gov = handoff.brandGovernance;
    const allowPublicDerivatives =
      handoff.mode === 'fork_edition'
        ? true
        : gov?.derivativePolicy?.allowPublicDerivatives ?? true;
    const sponsorshipStatus = gov?.sponsorshipStatus;
    const sponsorshipDisclosure =
      gov?.derivativePolicy?.requireSponsorshipCarryover ||
      gov?.sponsorshipStatus === 'sponsored_commission' ||
      gov?.sponsorshipStatus === 'affiliate_curated'
        ? gov.disclosureStatement
        : undefined;

    attribution = {
      mode: handoff.mode,
      sourceEditionId: handoff.sourceEditionId,
      sourceEditionSlug: handoff.sourceEditionSlug,
      sourceEditionTitle: handoff.sourceEditionTitle,
      imprintName: handoff.imprintName,
      enclosureUrn: handoff.enclosureUrn,
      attributionNote: handoff.attributionNote,
      inheritedLayers: activeLayerKeys,
      inheritedAtIso: handoff.createdAtIso,
      ...(sponsorshipStatus ? { sponsorshipStatus } : {}),
      ...(sponsorshipDisclosure ? { sponsorshipDisclosure } : {}),
      allowPublicDerivatives,
    };

    if (gov) {
      const postureText =
        handoff.mode === 'fork_edition'
          ? 'Republishable as attributed Forked Work'
          : allowPublicDerivatives
          ? 'Public derivatives allowed (attributed)'
          : 'Private Studio draft only';
      brandGovernanceSummary = `${SPONSORSHIP_STATUS_LABELS[gov.sponsorshipStatus]} · ${gov.houseName} · ${postureText}`;
      if (!allowPublicDerivatives) {
        warnings.push(
          `Source enclosure "${handoff.sourceEditionTitle}" restricts reinterpretations to private Studio drafts; external Proscenium release will be blocked at Publish Lift.`
        );
      }
    }

    const modeLabel =
      handoff.mode === 'fork_edition'
        ? 'FORKED WORK (REPUBLISHABLE WITH ATTRIBUTION)'
        : 'STUDIO REINTERPRETATION';
    sections.push(
      `[INHERITED MONOGRAPH ENCLOSURE // ${modeLabel}]\nSource: "${handoff.sourceEditionTitle}" (${handoff.imprintName})\nEnclosure URN: ${handoff.enclosureUrn}\nActive Inherited Layers: ${
        activeLayerKeys.length > 0 ? activeLayerKeys.join(', ') : 'none (detached)'
      }\nImmutable Attribution: ${handoff.attributionNote}`
    );

    if (layers.wardrobe && handoff.wardrobeCues.length > 0) {
      const wardrobeLines = handoff.wardrobeCues
        .map((c) => `- ${c.label}${c.materialNote ? ` (${c.materialNote})` : ''}`)
        .join('\n');
      sections.push(`[INHERITED WARDROBE CAPSULE]\n${wardrobeLines}`);
    }

    if (layers.scene && handoff.castingScenePrompt) {
      sections.push(
        `[INHERITED CASTING SCENE DIRECTION]\n${handoff.castingScenePrompt}`
      );
    }

    if (layers.foundry) {
      const foundryParts: string[] = [];
      if (handoff.foundryPresetIds.length > 0) {
        foundryParts.push(`Foundry Presets: ${handoff.foundryPresetIds.join(', ')}`);
      }
      if (handoff.plateOutline && handoff.plateOutline.length > 0) {
        foundryParts.push(
          `Plate Cadence:\n${handoff.plateOutline
            .map(
              (p) =>
                `  Plate ${String(p.plateNumber).padStart(2, '0')}: ${p.headline}${
                  p.caption ? ` — ${p.caption}` : ''
                }`
            )
            .join('\n')}`
        );
      }
      if (foundryParts.length > 0) {
        sections.push(`[INHERITED FOUNDRY STRUCTURE]\n${foundryParts.join('\n')}`);
      }
    }

    if (layers.lexicon && handoff.lexiconCues && handoff.lexiconCues.length > 0) {
      sections.push(
        `[INHERITED LEXICON & SEMIOTIC MOTIFS]\n${handoff.lexiconCues.join(' · ')}`
      );
    }

    if (layers.subject && (!effectiveDollBinding || !effectiveDollBinding.isVerifiedImageBound)) {
      warnings.push(
        effectiveDollBinding?.reason ||
          'Subject inheritance is enabled without a verified Doll Passport portrait image; plates will fall back to text cues until a raster portrait is attached.'
      );
    }
  }

  // Per-plate bindings (supports Cover, legacy Act slots, and dynamic user-named scenes like "the orchid auction")
  const plateReferencesBySlot: Record<string, PlateReference[]> = {
    cover: [],
    act_1: [],
    act_2: [],
    conclusion: [],
  };

  const fallbackSubjectBinding =
    !inheritanceState || inheritanceState.layers.subject ? effectiveDollBinding : null;

  const uniqueActiveSubjects = new Map<string, import('../types').VerifiedDollConditioningBinding>();
  if (
    (!inheritanceState || inheritanceState.layers.subject) &&
    effectiveDollBinding?.isVerifiedImageBound
  ) {
    uniqueActiveSubjects.set(getDollSubjectBindingKey(effectiveDollBinding), effectiveDollBinding);
  }

  const activeSlotSummaries: string[] = [];
  const slotLines: string[] = [];

  if (effectivePlateBindings.length > 0) {
    for (const rawBinding of effectivePlateBindings) {
      const binding = normalizePlateBindingForStudio(rawBinding);
      if (!plateReferencesBySlot[binding.slot]) {
        plateReferencesBySlot[binding.slot] = [];
      }
      const parts: string[] = [];
      const displayLabel = binding.sceneLabel?.trim() || binding.label || 'Plate';
      const isNamedScene = String(binding.slot).startsWith('scene_') || Boolean(binding.sceneLabel?.trim());
      const resolvedSubjects = binding.includeSubject
        ? resolvePlateBindingSubjects(binding, fallbackSubjectBinding, availableDolls)
        : [];

      const slotVerifiedNames: string[] = [];
      const slotTextOnlyNames: string[] = [];
      const seenSpecimenIds = new Set<string>();

      for (const subject of resolvedSubjects) {
        uniqueActiveSubjects.set(getDollSubjectBindingKey(subject), subject);
        const plateRef = buildDollPlateReference(subject);
        if (plateRef && !seenSpecimenIds.has(plateRef.specimenId)) {
          seenSpecimenIds.add(plateRef.specimenId);
          plateReferencesBySlot[binding.slot].push(plateRef);
          slotVerifiedNames.push(`${plateRef.displayName} [verified image]`);
        } else if (!plateRef) {
          slotTextOnlyNames.push(`${formatDollSubjectDisplayName(subject)} [text only]`);
        }
      }

      if (slotVerifiedNames.length > 0 || slotTextOnlyNames.length > 0) {
        const subjectList = [...slotVerifiedNames, ...slotTextOnlyNames].join(' + ');
        parts.push(
          resolvedSubjects.length > 1
            ? `Cast(${resolvedSubjects.length})=${subjectList}`
            : `Cast=${subjectList}`
        );
      }

      if (binding.imageUsage === 'direct' && binding.referenceImageUrl) {
        parts.push(`DirectUserPhoto="${binding.referenceImageName || 'uploaded photo'}" (keep as final image; skip AI render)`);
      } else {
        const uploadedPlateRef = buildUploadedPlateReference(binding);
        if (uploadedPlateRef && !seenSpecimenIds.has(uploadedPlateRef.specimenId)) {
          seenSpecimenIds.add(uploadedPlateRef.specimenId);
          plateReferencesBySlot[binding.slot].push(uploadedPlateRef);
          parts.push(`ReferenceImage="${uploadedPlateRef.displayName}" [guide AI render]`);
        }
      }

      if (binding.wardrobeLabel) {
        parts.push(`Wardrobe="${binding.wardrobeLabel}"`);
      }
      if (binding.treatmentMode === 'none') {
        parts.push('Treatment=Raw (None)');
      } else if (binding.treatmentMode === 'override' && binding.treatmentLabel) {
        parts.push(`Treatment=${binding.treatmentLabel}`);
      } else if (activeTreatment) {
        parts.push(`Treatment=Inherit (${activeTreatment.name})`);
      }
      if (binding.imagePrompt?.trim()) {
        const modeTag =
          binding.promptMode === 'direct' ? 'ExactImagePrompt' : 'VisualDirectionSeed';
        parts.push(`${modeTag}="${binding.imagePrompt.trim()}"`);
      }

      if (parts.length > 0 || isNamedScene) {
        const scenePrefix = isNamedScene
          ? `Dedicated Scene "${displayLabel}" (include a dedicated passage for this scene and align its imagePrompt with this direction)`
          : displayLabel;
        slotLines.push(`- ${scenePrefix}: ${parts.length > 0 ? parts.join(' · ') : 'Direct editorial scene'}`);
        const subjectCount = resolvedSubjects.filter((s) => s.isVerifiedImageBound).length;
        const subjectBadge =
          subjectCount > 1
            ? `${subjectCount} Cast · `
            : subjectCount === 1
            ? `${resolvedSubjects[0].dollName} · `
            : '';
        activeSlotSummaries.push(
          `${displayLabel} (${subjectBadge}${
            binding.imageUsage === 'direct' && binding.referenceImageUrl
              ? 'Direct photo'
              : binding.referenceImageUrl
              ? 'AI ref'
              : binding.imagePrompt?.trim()
              ? binding.promptMode === 'direct'
                ? 'Exact prompt'
                : 'Guided'
              : binding.treatmentMode === 'none'
              ? 'Raw'
              : binding.treatmentLabel || 'Studio'
          })`
        );
      }
    }
  }

  // Verified Doll Passport visual conditioning directives + double-treatment check across all bound subjects
  const allActiveSubjects = Array.from(uniqueActiveSubjects.values());
  const verifiedSubjects = allActiveSubjects.filter((s) => s.isVerifiedImageBound);

  if (verifiedSubjects.length > 0) {
    const subjectManifestLines = verifiedSubjects.map(
      (s) =>
        `- ${s.dollName} (${s.starTag})${
          s.manifestationLabel ? ` · Manifestation: ${s.manifestationLabel}` : ''
        } — Native raster portrait bound (private-by-default; allowPublication=false)`
    );
    sections.push(
      `[VERIFIED DOLL PASSPORT VISUAL CONDITIONING]\n${
        verifiedSubjects.length === 1
          ? `Subject: ${verifiedSubjects[0].dollName} (${verifiedSubjects[0].starTag})${
              verifiedSubjects[0].manifestationLabel
                ? ` · Manifestation: ${verifiedSubjects[0].manifestationLabel}`
                : ''
            }\nConditioning Status: Native raster portrait image bound (private-by-default; allowPublication=false).`
          : `Bound Subjects (${verifiedSubjects.length}):\n${subjectManifestLines.join('\n')}`
      }`
    );
  }

  if (activeTreatment) {
    for (const subject of allActiveSubjects) {
      if (subject.manifestationId) {
        doubleTreatmentCautions.push({
          title: `Already-treated manifestation + ${activeTreatment.name}`,
          summary: `"${subject.manifestationLabel || 'Selected manifestation'}" on ${subject.dollName} already carries an applied Darkroom look${
            subject.manifestationRecipeName ? ` (${subject.manifestationRecipeName})` : ''
          }. Running "${activeTreatment.name}" on top may double-treat plates unless individual plates are set to Raw.`,
        });
      }
    }
  }

  if (slotLines.length > 0) {
    sections.push(`[PRE-GENERATION PLATE BINDINGS]\n${slotLines.join('\n')}`);
  }

  const inheritedEnclosureSummary = inheritanceState
    ? `${inheritanceState.handoff.sourceEditionTitle} (${
        inheritanceState.handoff.mode === 'fork_edition' ? 'Forked Work' : 'Reinterpret'
      }) · ${activeLayerKeys.length}/6 layers (${
        activeLayerKeys
          .map((k) => STUDIO_INHERITANCE_LAYERS.find((l) => l.key === k)?.shortLabel || k)
          .join(' · ') || 'None'
      })`
    : undefined;

  const dollConditioningSummary =
    verifiedSubjects.length > 1
      ? `${verifiedSubjects.map((s) => formatDollSubjectDisplayName(s)).join(' + ')} — ${verifiedSubjects.length} verified Doll Passport portraits bound (private-by-default)`
      : verifiedSubjects.length === 1
      ? `${formatDollSubjectDisplayName(verifiedSubjects[0])} — Verified raster image bound (private-by-default)`
      : allActiveSubjects.length > 0
      ? `${allActiveSubjects[0].dollName} — ${allActiveSubjects[0].verificationStatus.replace(/_/g, ' ')}`
      : undefined;

  const plateBindingsSummary =
    activeSlotSummaries.length > 0 ? activeSlotSummaries.join(' · ') : undefined;

  return {
    promptAppendix: sections.join('\n\n'),
    activeLayerKeys,
    attribution,
    plateReferencesBySlot,
    checkpointSummary: {
      inheritedEnclosureSummary,
      dollConditioningSummary,
      plateBindingsSummary,
      brandGovernanceSummary,
      doubleTreatmentCautions,
      warnings,
    },
  };
}

const SCENE_MATCH_STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'over', 'under',
  'about', 'after', 'before', 'scene', 'plate', 'shot', 'frame', 'photo', 'image',
  'editorial', 'spread', 'passage', 'study', 'view', 'near', 'inside', 'outside',
]);

function extractMatchTokens(text: string): string[] {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !SCENE_MATCH_STOPWORDS.has(w));
}

/**
 * Semantically matches user-named scene directions (e.g. "the orchid auction")
 * against generated passages. Never silently assigns an unmatched direction to Act II.
 */
export function matchNamedSceneDirectionsToPages(
  namedDirections: StudioPlateBinding[],
  pages: ZineContent['pages']
): {
  matchedByPageIndex: Map<number, StudioPlateBinding>;
  unmatched: StudioPlateBinding[];
} {
  const matchedByPageIndex = new Map<number, StudioPlateBinding>();
  const unmatched: StudioPlateBinding[] = [];
  if (!Array.isArray(pages) || pages.length === 0) {
    return {
      matchedByPageIndex,
      unmatched: namedDirections.map((d) => ({
        ...d,
        matchedPageIndex: null,
        matchConfidence: 'unmatched',
      })),
    };
  }

  const pageCorpora = pages.map((page) => {
    const headlineText = `${page.headline || ''} ${page.subhead || ''} ${(page as any).actTitle || ''}`.toLowerCase();
    const fullText = `${headlineText} ${page.bodyCopy || ''} ${page.imagePrompt || ''}`.toLowerCase();
    const fullTokens = new Set(extractMatchTokens(fullText));
    return { headlineText, fullText, fullTokens };
  });

  const usedPageIndices = new Set<number>();

  for (const dir of namedDirections) {
    const labelPhrase = (dir.sceneLabel || dir.label || '').trim().toLowerCase();
    const querySource = `${dir.sceneLabel || ''} ${dir.imagePrompt || ''}`.trim();
    const labelTokens = extractMatchTokens(dir.sceneLabel || dir.label || '');
    const allQueryTokens = Array.from(new Set([...labelTokens, ...extractMatchTokens(querySource)]));

    if (!labelPhrase && allQueryTokens.length === 0) {
      unmatched.push({ ...dir, matchedPageIndex: null, matchConfidence: 'unmatched' });
      continue;
    }

    let bestIdx = -1;
    let bestScore = 0;

    pageCorpora.forEach((corpus, idx) => {
      if (usedPageIndices.has(idx)) return;
      let score = 0;

      // Exact phrase match in headline or body is a strong signal
      if (labelPhrase.length >= 4 && corpus.headlineText.includes(labelPhrase)) {
        score += 6;
      } else if (labelPhrase.length >= 4 && corpus.fullText.includes(labelPhrase)) {
        score += 4;
      }

      // Token hits weighted higher when coming from the user's sceneLabel
      let labelHits = 0;
      for (const tok of labelTokens) {
        if (corpus.fullTokens.has(tok) || corpus.fullText.includes(tok)) {
          labelHits += 1;
          score += corpus.headlineText.includes(tok) ? 2.5 : 1.5;
        }
      }
      if (labelTokens.length > 0 && labelHits === labelTokens.length) {
        score += 2;
      }

      // Secondary hits from visual direction text
      for (const tok of allQueryTokens) {
        if (labelTokens.includes(tok)) continue;
        if (corpus.fullTokens.has(tok)) {
          score += 0.5;
        }
      }

      if (score > bestScore) {
        bestScore = score;
        bestIdx = idx;
      }
    });

    // Require clear semantic evidence (score >= 1.5) so unrelated scenes stay unmatched instead of guessing
    if (bestIdx >= 0 && bestScore >= 1.5) {
      usedPageIndices.add(bestIdx);
      matchedByPageIndex.set(bestIdx, {
        ...dir,
        matchedPageIndex: bestIdx,
        matchConfidence: bestScore >= 4 ? 'exact' : 'matched',
      });
    } else {
      unmatched.push({
        ...dir,
        matchedPageIndex: null,
        matchConfidence: 'unmatched',
      });
    }
  }

  return { matchedByPageIndex, unmatched };
}

/**
 * Assigns a pre-compose (or unmatched) plate direction directly onto a specific generated page
 * during post-compose Proofing, wiring its Doll cast, reference/direct photo, and visual direction cleanly.
 */
export function assignDirectionToZinePage(params: {
  content: ZineContent;
  direction: StudioPlateBinding;
  pageIndex: number;
  availableDolls?: DollRecord[];
  availableTreatments?: TreatmentRecipe[];
}): ZineContent {
  const { content, direction, pageIndex, availableDolls = [], availableTreatments = [] } = params;
  const pages = Array.isArray(content.pages) ? [...content.pages] : [];
  if (pageIndex < 0 || pageIndex >= pages.length) return content;

  const normalized = normalizePlateBindingForStudio(direction);
  const resolvedSubjects = normalized.includeSubject
    ? resolvePlateBindingSubjects(normalized, null, availableDolls)
    : [];

  const nextRefs: PlateReference[] = Array.isArray(pages[pageIndex].references)
    ? [...pages[pageIndex].references!]
    : [];
  const pushRef = (ref: PlateReference | null) => {
    if (!ref) return;
    if (!nextRefs.some((r) => r.specimenId === ref.specimenId)) {
      nextRefs.unshift(ref);
    }
  };
  for (const subj of resolvedSubjects) {
    pushRef(buildDollPlateReference(subj));
  }
  pushRef(buildUploadedPlateReference(normalized));

  let resolvedTreatmentOverride = pages[pageIndex].treatmentOverride ?? null;
  if (normalized.treatmentMode === 'override' && normalized.treatmentRecipeId) {
    const matched = availableTreatments.find((t) => t.id === normalized.treatmentRecipeId);
    if (matched) resolvedTreatmentOverride = matched;
  }

  const assignedBinding: StudioPlateBinding = {
    ...normalized,
    matchedPageIndex: pageIndex,
    matchConfidence: 'exact',
    ...(normalized.subjectRefs
      ? { subjectRefs: normalized.subjectRefs.map((r) => ({ ...r })) }
      : {}),
  };

  const isDirectPhoto =
    assignedBinding.imageUsage === 'direct' && Boolean(assignedBinding.referenceImageUrl);
  const resolvedPrompt =
    assignedBinding.promptMode === 'direct' && assignedBinding.imagePrompt?.trim()
      ? assignedBinding.imagePrompt.trim()
      : pages[pageIndex].imagePrompt || assignedBinding.imagePrompt?.trim() || '';

  pages[pageIndex] = {
    ...pages[pageIndex],
    imagePrompt: resolvedPrompt || pages[pageIndex].imagePrompt,
    ...(isDirectPhoto && assignedBinding.referenceImageUrl
      ? {
          originalMediaUrl: assignedBinding.referenceImageUrl,
          imageUrl: assignedBinding.referenceImageUrl,
        }
      : {}),
    ...(nextRefs.length > 0 ? { references: nextRefs } : {}),
    ...(resolvedTreatmentOverride ? { treatmentOverride: resolvedTreatmentOverride } : {}),
    ...(nextRefs.length > 0 ? { translationMode: 'translation' as const } : {}),
    studioPlateBinding: assignedBinding,
  };

  const remainingUnmatched = (content.unmatchedPlateDirections || []).filter(
    (d) => (d.id || d.slot) !== (direction.id || direction.slot)
  );
  const existingBindings = (content.studioPlateBindings || []).map((b) =>
    (b.id || b.slot) === (direction.id || direction.slot) ? assignedBinding : b
  );
  const hasInBindings = existingBindings.some(
    (b) => (b.id || b.slot) === (direction.id || direction.slot)
  );

  return {
    ...content,
    pages,
    studioPlateBindings: hasInBindings ? existingBindings : [...existingBindings, assignedBinding],
    unmatchedPlateDirections: remainingUnmatched,
  };
}

/**
 * Attaches compiled selective inheritance attribution, verified Doll Passport
 * `PlateReference`s, Cover assignment (direct photo OR AI guide), and semantically
 * matched named scene directions onto a freshly generated `ZineContent`.
 */
export function applyStudioBindingsToZineContent(params: {
  content: ZineContent;
  inheritanceState?: StudioInheritedEnclosureState | null;
  standalonePlateBindings?: StudioPlateBinding[];
  standaloneDollBinding?: import('../types').VerifiedDollConditioningBinding | null;
  availableDolls?: DollRecord[];
  availableTreatments?: TreatmentRecipe[];
  activeTreatment?: TreatmentRecipe | null;
}): ZineContent {
  const {
    content,
    inheritanceState = null,
    standalonePlateBindings = [],
    standaloneDollBinding = null,
    availableDolls = [],
    availableTreatments = [],
    activeTreatment = null,
  } = params;

  const compiled = compileStudioInheritanceDirectives({
    inheritanceState,
    standalonePlateBindings,
    standaloneDollBinding,
    availableDolls,
    activeTreatment,
  });

  const rawBindings = inheritanceState?.plateBindings || standalonePlateBindings;
  const bindings = rawBindings.map(normalizePlateBindingForStudio);
  if (!compiled.attribution && bindings.length === 0 && !standaloneDollBinding) {
    return content;
  }

  // Only 'direct' (Exact prompt) overrides Oracle's generated wording.
  // 'oracle_seed' (Guide Mimi, default) lets Oracle's wording stand, falling back only if Oracle was empty.
  const resolveBoundPlatePrompt = (
    slotBinding: StudioPlateBinding | undefined,
    existingPrompt?: string
  ): string | undefined => {
    if (!slotBinding) return existingPrompt;
    const customPrompt = slotBinding.imagePrompt?.trim() || '';
    const isExactPrompt = slotBinding.promptMode === 'direct';
    const basePrompt =
      customPrompt && isExactPrompt
        ? customPrompt
        : existingPrompt?.trim() || customPrompt || '';

    if (
      slotBinding.wardrobeLabel?.trim() &&
      basePrompt &&
      !basePrompt.toLowerCase().includes(slotBinding.wardrobeLabel.trim().toLowerCase())
    ) {
      return `${basePrompt} · Wardrobe: ${slotBinding.wardrobeLabel.trim()}`.trim();
    }
    return basePrompt || existingPrompt;
  };

  const coverBinding = bindings.find((b) => b.slot === 'cover');
  const coverIsDirectPhoto =
    coverBinding?.imageUsage === 'direct' && Boolean(coverBinding.referenceImageUrl?.trim());
  const resolvedCoverPrompt = resolveBoundPlatePrompt(
    coverBinding,
    content.coverImagePrompt || content.pages?.[0]?.imagePrompt
  );
  const nowTs = Date.now();

  const next: ZineContent = {
    ...content,
    ...(compiled.attribution ? { inheritedEnclosureAttribution: compiled.attribution } : {}),
    ...(bindings.length > 0
      ? {
          studioPlateBindings: bindings.map((b) => ({
            ...b,
            ...(b.subjectRefs ? { subjectRefs: b.subjectRefs.map((r) => ({ ...r })) } : {}),
          })),
        }
      : {}),
    ...(coverIsDirectPhoto && coverBinding?.referenceImageUrl
      ? { coverMediaUrl: coverBinding.referenceImageUrl }
      : {}),
    ...(!coverIsDirectPhoto && (compiled.plateReferencesBySlot.cover || []).length > 0
      ? { coverConditioningReferences: compiled.plateReferencesBySlot.cover }
      : {}),
    ...(resolvedCoverPrompt ? { coverImagePrompt: resolvedCoverPrompt } : {}),
    ...(coverBinding?.promptMode === 'direct' && coverBinding?.imagePrompt?.trim() && resolvedCoverPrompt
      ? {
          coverPromptHistory: [
            {
              id: `pv_binding_cover_${nowTs}`,
              prompt: resolvedCoverPrompt,
              headline: content.title,
              label: 'Exact Pre-Gen Prompt',
              source: 'initial' as const,
              createdAt: nowTs,
            },
            ...(content.coverPromptHistory || []),
          ],
        }
      : {}),
  };

  if (Array.isArray(next.pages) && next.pages.length > 0 && bindings.length > 0) {
    const namedScenes = bindings.filter(
      (b) => b.slot !== 'cover' && (String(b.slot).startsWith('scene_') || Boolean(b.sceneLabel?.trim()))
    );
    const legacyAct1 = bindings.find((b) => b.slot === 'act_1' && !b.sceneLabel?.trim());
    const legacyAct2 = bindings.find((b) => b.slot === 'act_2' && !b.sceneLabel?.trim());
    const legacyConclusion = bindings.find((b) => b.slot === 'conclusion' && !b.sceneLabel?.trim());

    const { matchedByPageIndex, unmatched } = matchNamedSceneDirectionsToPages(
      namedScenes,
      next.pages
    );

    if (unmatched.length > 0) {
      next.unmatchedPlateDirections = unmatched;
    }

    next.pages = next.pages.map((page, idx) => {
      // 1. Prefer semantically matched user-named scene direction (e.g. "the orchid auction")
      let slotBinding: StudioPlateBinding | undefined = matchedByPageIndex.get(idx);

      // 2. Fallback to legacy fixed slots ONLY if those legacy slots were explicitly populated (e.g. inherited enclosure)
      if (!slotBinding) {
        const legacyCandidate =
          idx === 0
            ? legacyAct1
            : idx === 1
            ? legacyAct2
            : idx === next.pages.length - 1 && idx >= 2
            ? legacyConclusion
            : undefined;
        if (
          legacyCandidate &&
          (legacyCandidate.includeSubject ||
            legacyCandidate.imagePrompt?.trim() ||
            legacyCandidate.referenceImageUrl ||
            legacyCandidate.wardrobeLabel ||
            legacyCandidate.treatmentMode !== 'inherit')
        ) {
          slotBinding = legacyCandidate;
        }
      }

      // 3. If no per-plate override matched, still apply Edition-wide Doll cast if standaloneDollBinding is set on an explicit legacy includeSubject or keep untouched
      if (!slotBinding) return page;

      const slotRefs = compiled.plateReferencesBySlot[slotBinding.slot] || [];
      const existingRefs = Array.isArray(page.references) ? page.references : [];
      const mergedRefs: PlateReference[] = [...existingRefs];
      for (const ref of slotRefs) {
        if (!mergedRefs.some((r) => r.specimenId === ref.specimenId)) {
          mergedRefs.unshift(ref);
        }
      }

      let resolvedTreatmentOverride = page.treatmentOverride ?? null;
      if (slotBinding.treatmentMode === 'override' && slotBinding.treatmentRecipeId) {
        const matched = availableTreatments.find((t) => t.id === slotBinding.treatmentRecipeId);
        if (matched) resolvedTreatmentOverride = matched;
      }

      const resolvedPlatePrompt = resolveBoundPlatePrompt(slotBinding, page.imagePrompt);
      const isDirectPhoto =
        slotBinding.imageUsage === 'direct' && Boolean(slotBinding.referenceImageUrl?.trim());

      return {
        ...page,
        imagePrompt: resolvedPlatePrompt || page.imagePrompt,
        ...(isDirectPhoto && slotBinding.referenceImageUrl
          ? {
              originalMediaUrl: slotBinding.referenceImageUrl,
              imageUrl: slotBinding.referenceImageUrl,
            }
          : {}),
        ...(slotBinding.promptMode === 'direct' && slotBinding.imagePrompt?.trim() && resolvedPlatePrompt
          ? {
              promptHistory: [
                {
                  id: `pv_binding_${slotBinding.slot}_${nowTs}`,
                  prompt: resolvedPlatePrompt,
                  headline: page.headline,
                  subhead: page.subhead,
                  bodyCopy: page.bodyCopy,
                  label: 'Exact Pre-Gen Prompt',
                  source: 'initial' as const,
                  createdAt: nowTs,
                },
                ...(page.promptHistory || []),
              ],
            }
          : {}),
        ...(mergedRefs.length > 0 ? { references: mergedRefs } : {}),
        ...(resolvedTreatmentOverride ? { treatmentOverride: resolvedTreatmentOverride } : {}),
        ...(slotRefs.length > 0 ? { translationMode: 'translation' as const } : {}),
        studioPlateBinding: {
          ...slotBinding,
          matchedPageIndex: idx,
          ...(slotBinding.subjectRefs
            ? { subjectRefs: slotBinding.subjectRefs.map((r) => ({ ...r })) }
            : {}),
        },
      };
    });

    // Update studioPlateBindings with match results so Proofing knows matched vs unmatched
    if (next.studioPlateBindings) {
      const matchedMapById = new Map<string, StudioPlateBinding>();
      matchedByPageIndex.forEach((b) => matchedMapById.set(b.id || b.slot, b));
      unmatched.forEach((b) => matchedMapById.set(b.id || b.slot, b));
      next.studioPlateBindings = next.studioPlateBindings.map(
        (b) => matchedMapById.get(b.id || b.slot) || b
      );
    }
  } else if (bindings.some((b) => String(b.slot).startsWith('scene_') || Boolean(b.sceneLabel?.trim()))) {
    next.unmatchedPlateDirections = bindings.filter(
      (b) => b.slot !== 'cover' && (String(b.slot).startsWith('scene_') || Boolean(b.sceneLabel?.trim()))
    );
  }

  return next;
}

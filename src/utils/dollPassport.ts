import type {
  DollRecord,
  GenerationPassReceipt,
  PassportManifestation,
  PassportStamp,
} from '../types';
import { buildCanonicalUrn } from './canonicalEntityRef';
import { normalizeLikenessUsagePolicy } from './likenessUsage';

export interface RegisterManifestationInput {
  manifestationId?: string;
  label: string;
  role?: PassportManifestation['role'];
  derivativeAssetUrl: string;
  /** Private conditioning source reference (never exposed publicly by default). */
  sourceAssetRef: string;
  recipeId?: string;
  recipeUrn?: string;
  recipeName?: string;
  editionSlug?: string;
  collectionId?: string;
  mode?: GenerationPassReceipt['mode'];
  model?: string;
  customArtDirection?: string;
  allowPublication?: boolean;
  setAsActive?: boolean;
  nowIso?: string;
}

const DEFAULT_LIKENESS_USAGE = {
  allowInZines: true,
  allowInImageGeneration: true,
  allowProfileAvatar: false,
  allowFriendSharing: false,
} as const;

/**
 * Safely and non-destructively migrates any legacy DollRecord into the
 * multi-manifestation Doll Passport schema.
 *
 * Guarantees:
 * - Preserves all existing legacy fields verbatim.
 * - Never enables `allowProfileAvatar` automatically.
 * - Initializes `manifestations`, `stamps`, `version`, and `schemaVersion` safely.
 */
export function normalizeDollRecordForPassport(
  legacy: DollRecord,
  ownerUid?: string
): DollRecord {
  const existingManifestations = Array.isArray(legacy.manifestations)
    ? legacy.manifestations.filter(
        (m): m is PassportManifestation =>
          Boolean(m && typeof m.id === 'string' && typeof m.derivativeAssetUrl === 'string')
      )
    : [];

  const existingStamps = Array.isArray(legacy.stamps)
    ? legacy.stamps.filter(
        (s): s is PassportStamp =>
          Boolean(s && typeof s.id === 'string' && typeof s.manifestationId === 'string')
      )
    : [];

  const activeStillApproved =
    legacy.activeManifestationId &&
    existingManifestations.some(
      (m) => m.id === legacy.activeManifestationId && m.approvalState === 'approved'
    )
      ? legacy.activeManifestationId
      : undefined;

  const normalizedCharacterMeta = legacy.characterMeta
    ? {
        ...legacy.characterMeta,
        likenessUsage: normalizeLikenessUsagePolicy({
          ...(legacy.characterMeta.likenessUsage || {}),
          // Never implicitly switch on account avatar alteration during migration.
          allowProfileAvatar:
            legacy.characterMeta.likenessUsage?.allowProfileAvatar === true,
        }),
      }
    : undefined;

  return {
    ...legacy,
    ownerId: legacy.ownerId || ownerUid,
    schemaVersion: legacy.schemaVersion || 1,
    version: typeof legacy.version === 'number' && legacy.version > 0 ? legacy.version : 1,
    visibility: legacy.visibility || 'private',
    appearanceTraits: Array.isArray(legacy.appearanceTraits) ? legacy.appearanceTraits : [],
    manifestations: existingManifestations,
    stamps: existingStamps,
    activeManifestationId: activeStillApproved,
    characterMeta: normalizedCharacterMeta,
  };
}

/**
 * Registers an approved visual manifestation and an idempotent factual provenance stamp
 * on a Doll Passport without altering the user's account avatar or duplicating stamps.
 */
export function registerDollManifestationAndStamp(
  doll: DollRecord,
  input: RegisterManifestationInput
): {
  doll: DollRecord;
  manifestation: PassportManifestation;
  stamp: PassportStamp;
} {
  const base = normalizeDollRecordForPassport(doll);
  const nowIso = input.nowIso || new Date().toISOString();
  const derivativeUrl = String(input.derivativeAssetUrl || '').trim();
  if (!derivativeUrl) {
    throw new Error('A derivative asset URL is required to register a Passport manifestation.');
  }

  const recipeUrn =
    input.recipeUrn ||
    (input.recipeId
      ? buildCanonicalUrn({
          entityType: 'treatment_recipe',
          entityId: input.recipeId,
          version: 1,
        })
      : buildCanonicalUrn({
          entityType: 'treatment_recipe',
          entityId: 'custom_darkroom_pass',
          version: 1,
        }));

  const existingByIdOrPair = (base.manifestations || []).find(
    (m) =>
      (input.manifestationId && m.id === input.manifestationId) ||
      (m.approvalState === 'approved' &&
        m.derivativeAssetUrl === derivativeUrl &&
        m.recipeUrn === recipeUrn)
  );

  const manifestationId =
    existingByIdOrPair?.id ||
    input.manifestationId ||
    `manif_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

  const receipt: GenerationPassReceipt = {
    passId: `pass_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    mode: input.mode || 'cloud_ai',
    model: input.model || 'mimi-darkroom',
    recipeUrn,
    recipeName: input.recipeName || input.label,
    inputAssetRefs: [input.sourceAssetRef || base.canonicalPortraitUrl || base.id].filter(Boolean),
    outputAssetRef: derivativeUrl,
    customArtDirection: input.customArtDirection,
    approvalState: 'approved',
    createdAt: nowIso,
  };

  const manifestation: PassportManifestation = existingByIdOrPair
    ? {
        ...existingByIdOrPair,
        label: input.label.trim() || existingByIdOrPair.label,
        role: input.role || existingByIdOrPair.role,
        derivativeAssetUrl: derivativeUrl,
        sourceAssetRef: input.sourceAssetRef || existingByIdOrPair.sourceAssetRef,
        recipeUrn,
        recipeName: input.recipeName || existingByIdOrPair.recipeName,
        passReceipts: existingByIdOrPair.passReceipts.length
          ? existingByIdOrPair.passReceipts
          : [receipt],
        approvalState: 'approved',
        allowPublication:
          typeof input.allowPublication === 'boolean'
            ? input.allowPublication
            : existingByIdOrPair.allowPublication ?? false,
      }
    : {
        id: manifestationId,
        label: input.label.trim() || input.recipeName || 'Approved Manifestation',
        role: input.role || 'treated_derivative',
        derivativeAssetUrl: derivativeUrl,
        sourceAssetRef: input.sourceAssetRef || base.canonicalPortraitUrl || base.id,
        recipeUrn,
        recipeName: input.recipeName,
        passReceipts: [receipt],
        approvalState: 'approved',
        allowPublication: input.allowPublication ?? false,
        createdAt: nowIso,
      };

  const stampId = `${base.id}:${manifestation.id}`;
  const existingStamp = (base.stamps || []).find((s) => s.id === stampId);
  const recipeTitle = input.recipeName || input.label || 'Darkroom Treatment';
  const provenanceNote = input.editionSlug
    ? `Creative artifact rendered with ${recipeTitle} (edition ${input.editionSlug}). Artifact provenance only.`
    : `Creative artifact rendered with ${recipeTitle}. Artifact provenance only.`;

  const stamp: PassportStamp = existingStamp
    ? {
        ...existingStamp,
        label: input.recipeName || input.label || existingStamp.label,
        recipeUrn,
        editionSlug: input.editionSlug ?? existingStamp.editionSlug,
        collectionId: input.collectionId ?? existingStamp.collectionId,
        provenanceNote,
        revokedAt: undefined,
      }
    : {
        id: stampId,
        manifestationId: manifestation.id,
        label: input.recipeName || input.label || 'Treatment Artifact',
        recipeUrn,
        editionSlug: input.editionSlug,
        collectionId: input.collectionId,
        provenanceNote,
        stampedAt: nowIso,
      };

  const nextManifestations = [
    manifestation,
    ...(base.manifestations || []).filter((m) => m.id !== manifestation.id),
  ];

  const nextStamps = [
    stamp,
    ...(base.stamps || []).filter((s) => s.id !== stamp.id),
  ];

  const updatedDoll: DollRecord = {
    ...base,
    version: (base.version || 1) + 1,
    updatedAt: Date.now(),
    manifestations: nextManifestations,
    stamps: nextStamps,
    activeManifestationId: input.setAsActive
      ? manifestation.id
      : base.activeManifestationId,
  };

  return { doll: updatedDoll, manifestation, stamp };
}

/**
 * Revokes an approved manifestation and marks its provenance stamp revoked without
 * removing the canonical Doll portrait, original source assets, or unrelated zines.
 */
export function revokeDollManifestation(
  doll: DollRecord,
  manifestationId: string,
  nowIso: string = new Date().toISOString()
): DollRecord {
  const base = normalizeDollRecordForPassport(doll);
  const nextManifestations = (base.manifestations || []).map((m) =>
    m.id === manifestationId
      ? {
          ...m,
          approvalState: 'removed' as const,
          allowPublication: false,
        }
      : m
  );

  const nextStamps = (base.stamps || []).map((s) =>
    s.manifestationId === manifestationId
      ? {
          ...s,
          revokedAt: s.revokedAt || nowIso,
        }
      : s
  );

  return {
    ...base,
    version: (base.version || 1) + 1,
    updatedAt: Date.now(),
    manifestations: nextManifestations,
    stamps: nextStamps,
    activeManifestationId:
      base.activeManifestationId === manifestationId ? undefined : base.activeManifestationId,
  };
}

/**
 * Selects an approved manifestation for Studio/Darkroom convenience (or `null` to
 * revert to the canonical Doll portrait). Never alters the user's account avatar.
 */
export function selectActiveManifestation(
  doll: DollRecord,
  manifestationId: string | null
): DollRecord {
  const base = normalizeDollRecordForPassport(doll);
  if (!manifestationId) {
    return {
      ...base,
      activeManifestationId: undefined,
      updatedAt: Date.now(),
    };
  }
  const target = (base.manifestations || []).find(
    (m) => m.id === manifestationId && m.approvalState === 'approved'
  );
  if (!target) {
    return base;
  }
  return {
    ...base,
    activeManifestationId: target.id,
    updatedAt: Date.now(),
  };
}

export function getApprovedManifestations(doll: DollRecord): PassportManifestation[] {
  return (doll.manifestations || []).filter((m) => m.approvalState === 'approved');
}

export function getActivePassportStamps(doll: DollRecord): PassportStamp[] {
  return (doll.stamps || []).filter((s) => !s.revokedAt);
}

/**
 * Resolves the safe visual conditioning image URL for a Doll subject or specific
 * approved manifestation. Never returns private `userPhotoUrl` or removed derivatives.
 */
export function resolveDollConditioningImageUrl(
  doll: DollRecord,
  manifestationId?: string | null
): string | undefined {
  if (manifestationId) {
    const manif = (doll.manifestations || []).find(
      (m) => m.id === manifestationId && m.approvalState === 'approved'
    );
    if (manif?.derivativeAssetUrl) return manif.derivativeAssetUrl;
  }
  return doll.canonicalPortraitUrl || doll.baseDollUrl || doll.characterMeta?.profileImageUrl;
}

/**
 * Pure helper that interpolates a zine's DollPassportCastingPlate promptTemplate
 * with a user's selected Doll Passport record (and optional approved manifestation)
 * or a custom/default Doll tag placeholder.
 */
export function interpolateDollCastingPrompt(
  promptTemplate: string,
  options: {
    doll?: DollRecord | null;
    manifestationId?: string | null;
    customTag?: string;
    defaultPlaceholder?: string;
  } = {}
): {
  prompt: string;
  resolvedTag: string;
  resolvedName: string;
  manifestationLabel?: string;
} {
  const doll = options.doll || null;
  const approvedManif =
    doll && options.manifestationId
      ? getApprovedManifestations(doll).find((m) => m.id === options.manifestationId)
      : undefined;

  const rawTag =
    (doll?.starTag && doll.starTag.trim()) ||
    (options.customTag && options.customTag.trim()) ||
    (options.defaultPlaceholder && options.defaultPlaceholder.trim()) ||
    '*Mimi';
  const resolvedTag = rawTag.startsWith('*') || rawTag.startsWith('@') ? rawTag : `*${rawTag}`;
  const baseName =
    (doll?.name && doll.name.trim()) ||
    resolvedTag.replace(/^[*@]+/, '') ||
    'Your Mimi';
  const resolvedName = approvedManif
    ? `${baseName} (${approvedManif.label})`
    : baseName;

  const prompt = String(promptTemplate || '')
    .replace(/\{\{\s*DOLL_TAG\s*\}\}/g, resolvedTag)
    .replace(/\{\{\s*DOLL_NAME\s*\}\}/g, resolvedName);

  return {
    prompt,
    resolvedTag,
    resolvedName,
    manifestationLabel: approvedManif?.label,
  };
}


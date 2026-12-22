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

export interface DetectedAutoDollMention {
  /** Exact mention token found in prose, e.g. "@Vesper_02" or "*SupermodelMimi". */
  rawToken: string;
  /** Leading sigil used in the text ('@' or '*'). */
  sigil: '@' | '*';
  /** Normalized identifier without sigil, e.g. "Vesper_02". */
  handle: string;
  /** Human-readable Doll name, e.g. "Vesper 02" or "Supermodel Mimi". */
  displayName: string;
  /** Canonical star tag, e.g. "*Vesper_02". */
  starTag: string;
  /** Short surrounding prose snippet from the zine/plate prompt for dossier context. */
  contextExcerpt: string;
}

const RESERVED_MENTION_TOKENS = new Set([
  'all',
  'here',
  'everyone',
  'channel',
  'media',
  'import',
  'keyframes',
  'supports',
  'layer',
  'font-face',
  'charset',
  'page',
  'custom-variant',
  'theme',
  'apply',
  'param',
  'returns',
  'return',
  'deprecated',
  'todo',
  'note',
  'example',
  'mimi',
  'mimi.you',
  'mimigawd',
  'v1',
  'v2',
  'v3',
]);

export function normalizeDollMentionKey(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/^[*@#]+/, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

export function formatAutoDollDisplayName(rawHandle: string): string {
  const clean = String(rawHandle || '')
    .trim()
    .replace(/^[*@#]+/, '')
    .replace(/[._-]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/([a-zA-Z])(\d)/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return 'Untitled Doll';
  return clean
    .split(' ')
    .map((word) => (word.length > 0 ? word[0].toUpperCase() + word.slice(1) : word))
    .join(' ');
}

function cleanUploadedImageLabel(fileName?: string, fallbackLabel?: string): string {
  const base = String(fileName || '')
    .replace(/\.[^/.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (base && !/^img\s*\d+$/i.test(base) && !/^screenshot/i.test(base) && base.length <= 48) {
    return base
      .split(' ')
      .map((w) => (w.length > 0 ? w[0].toUpperCase() + w.slice(1) : w))
      .join(' ');
  }
  return (fallbackLabel || 'Studio Reference Portrait').trim();
}

/**
 * Extracts uncatalogued `@Name` or `*Name` character mentions from zine copy or
 * plate prompts so the user (or Studio auto-cast) can mint a Doll Passport record
 * directly from a zine mention without colliding with existing Dolls or non-doll references.
 */
export function extractAutoDollMentionsFromText(
  text: string,
  existingDolls: DollRecord[] = [],
  excludedTokens: Iterable<string> = []
): DetectedAutoDollMention[] {
  const source = String(text || '');
  if (!source.trim()) return [];

  const knownKeys = new Set<string>(RESERVED_MENTION_TOKENS);
  for (const doll of existingDolls) {
    if (doll.id) knownKeys.add(normalizeDollMentionKey(doll.id));
    if (doll.name) knownKeys.add(normalizeDollMentionKey(doll.name));
    if (doll.starTag) knownKeys.add(normalizeDollMentionKey(doll.starTag));
    for (const alias of doll.aliases || []) {
      if (alias) knownKeys.add(normalizeDollMentionKey(alias));
    }
    if (doll.characterMeta?.handle) {
      knownKeys.add(normalizeDollMentionKey(doll.characterMeta.handle));
    }
  }
  for (const excluded of excludedTokens) {
    const key = normalizeDollMentionKey(excluded);
    if (key) knownKeys.add(key);
  }

  const found: DetectedAutoDollMention[] = [];
  const seenKeys = new Set<string>();

  // Match @Handle or *Handle preceded by start-of-string, whitespace, or opening punctuation.
  // Excludes markdown bold/italic (**word** or *word*), email addresses, and URLs.
  const regex = /(^|[\s([{"'“‘])([@*])([A-Za-z][A-Za-z0-9_-]{1,31})(?=$|[\s.,;:!?)\]}"'”’/])/g;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(source)) !== null) {
    const prefix = match[1] || '';
    const sigil = match[2] as '@' | '*';
    const handle = match[3];
    const tokenStart = match.index + prefix.length;
    const tokenEnd = tokenStart + 1 + handle.length;

    // Skip markdown emphasis like *word* or **word**
    if (sigil === '*') {
      const charBefore = tokenStart > 0 ? source[tokenStart - 1] : '';
      const charAfter = tokenEnd < source.length ? source[tokenEnd] : '';
      if (charBefore === '*' || charAfter === '*') {
        continue;
      }
    }

    // Skip domain-like tokens following @ (e.g. @gmail.com)
    if (sigil === '@' && tokenEnd < source.length && source[tokenEnd] === '.') {
      const afterDot = source.slice(tokenEnd + 1, tokenEnd + 6);
      if (/^[a-z]{2,4}\b/i.test(afterDot)) {
        continue;
      }
    }

    const key = normalizeDollMentionKey(handle);
    if (!key || key.length < 2 || knownKeys.has(key) || seenKeys.has(key)) {
      continue;
    }

    // For *mentions, require either an uppercase letter, digit, or underscore/hyphen
    // so ordinary lowercase *emphasis never turns into a phantom Doll.
    if (sigil === '*' && !/[A-Z0-9_-]/.test(handle)) {
      continue;
    }

    seenKeys.add(key);

    const excerptStart = Math.max(0, tokenStart - 48);
    const excerptEnd = Math.min(source.length, tokenEnd + 72);
    const contextExcerpt = source.slice(excerptStart, excerptEnd).replace(/\s+/g, ' ').trim();

    found.push({
      rawToken: `${sigil}${handle}`,
      sigil,
      handle,
      displayName: formatAutoDollDisplayName(handle),
      starTag: `*${handle}`,
      contextExcerpt,
    });
  }

  return found;
}

export interface BuildAutoDollFromMentionInput {
  mention: Pick<DetectedAutoDollMention, 'handle' | 'displayName' | 'starTag'> & {
    rawToken?: string;
    contextExcerpt?: string;
  };
  uid: string;
  portraitDataUrl?: string;
  portraitFileName?: string;
  editionSlug?: string;
  editionTitle?: string;
  nowMs?: number;
}

/**
 * Mints a real, passport-normalized DollRecord from a zine `@Name` / `*Name` mention
 * (optionally seeded with an uploaded reference portrait). Keeps `allowProfileAvatar: false`
 * and `allowPublication: false` by default.
 */
export function buildAutoDollRecordFromMention(
  input: BuildAutoDollFromMentionInput
): DollRecord {
  const now = input.nowMs || Date.now();
  const rawHandle = String(input.mention.handle || input.mention.displayName || 'MimiMuse')
    .replace(/^[*@#]+/, '')
    .replace(/[^A-Za-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'MimiMuse';
  const displayName = (input.mention.displayName || formatAutoDollDisplayName(rawHandle)).trim();
  const starTag = input.mention.starTag?.startsWith('*')
    ? input.mention.starTag
    : `*${rawHandle}`;
  const slugKey = normalizeDollMentionKey(rawHandle) || 'doll';
  const dollId = `doll_auto_${slugKey}_${now.toString(36)}`;
  const portraitUrl = input.portraitDataUrl?.trim() || undefined;
  const dossierExcerpt = input.mention.contextExcerpt?.trim();

  const baseDoll: DollRecord = normalizeDollRecordForPassport(
    {
      id: dollId,
      ownerId: input.uid,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 2,
      version: 1,
      source: 'zine_mention_auto',
      approvalState: 'approved',
      visibility: 'private',
      name: displayName,
      starTag,
      aliases: Array.from(
        new Set([rawHandle, `@${rawHandle}`, starTag, displayName].filter(Boolean))
      ),
      ...(portraitUrl ? { canonicalPortraitUrl: portraitUrl } : {}),
      additionalReferences: portraitUrl ? [portraitUrl] : [],
      appearanceTraits: [
        `Auto-cast from zine mention ${input.mention.rawToken || starTag}`,
        ...(input.editionTitle ? [`Origin edition: ${input.editionTitle}`] : []),
      ],
      narrativeDossier: dossierExcerpt
        ? `Auto-created from zine mention (${input.mention.rawToken || starTag}): “${dossierExcerpt}”`
        : `Auto-created from zine mention (${input.mention.rawToken || starTag}) for Studio plate casting and Omni Loop continuity.`,
      personalityAndVoiceNotes:
        'Cast directly from zine manuscript mention; refine appearance traits or add manifestations in your Doll Passport anytime.',
      characterMeta: {
        id: dollId,
        userId: input.uid,
        handle: rawHandle.toLowerCase(),
        displayName,
        profileImageUrl: portraitUrl || '',
        baseImageUrl: portraitUrl || '',
        codeImageUrl: portraitUrl || '',
        style: {
          finish: 'porcelain',
          clothingTone: 'ivory',
          simulationIntensity: 'balanced',
        },
        likenessUsage: normalizeLikenessUsagePolicy({
          allowSelfGeneration: true,
          allowProfileAvatar: false,
          allowPublication: false,
          friendAccessMode: 'private_only',
          authorizedFriendHandles: [],
        }),
        tier: 'swan',
        characterVersion: 1,
        promptVersion: 'auto_doll_mention_v1',
        createdAt: new Date(now).toISOString(),
      },
      passport: {
        specimenId: `auto_doll_${slugKey}`,
        canonicalTitle: `${displayName} · Auto-Doll Passport`,
        description:
          'Automatically created Doll Passport from a zine mention. Private by default until you explicitly publish or share.',
        assetType: 'doll',
        rightsStatus: 'original_user_creation',
        creatorAttribution: `Mimi::you · ${starTag}`,
        usagePermissions: {
          allowAnalysis: true,
          allowImageGeneration: true,
          allowPublication: false,
          allowLikenessUse: true,
          allowProfileAvatar: false,
        },
        createdAt: now,
        approvedAttributes: [
          `Zine mention handle (${starTag})`,
          ...(portraitUrl ? ['Uploaded reference portrait'] : ['Text-seeded persona (upload portrait anytime)']),
        ],
      },
      identityConsistencyStrength: 92,
      negativeConstraints: [
        'Preserve subject likeness and editorial restraint',
        'Do not expose private source metadata in public captions',
      ],
    },
    input.uid
  );

  if (!portraitUrl) {
    return baseDoll;
  }

  const label = cleanUploadedImageLabel(input.portraitFileName, `${displayName} Studio Upload`);
  const registered = registerDollManifestationAndStamp(baseDoll, {
    label,
    role: input.editionSlug?.includes('supermodel') ? 'haute_editorial' : 'custom',
    derivativeAssetUrl: portraitUrl,
    sourceAssetRef: input.portraitFileName || 'studio_upload',
    recipeId: 'studio_plate_upload',
    recipeName: 'Studio Plate Upload',
    editionSlug: input.editionSlug,
    mode: 'local_optical',
    model: 'studio-upload',
    allowPublication: false,
    setAsActive: true,
  });

  return registered.doll;
}

export interface AttachUploadedImageToPassportInput {
  dataUrl: string;
  fileName: string;
  uid: string;
  targetDoll?: DollRecord | null;
  slotLabel?: string;
  editionSlug?: string;
  editionTitle?: string;
  autoMention?: Pick<DetectedAutoDollMention, 'handle' | 'displayName' | 'starTag'> & {
    rawToken?: string;
    contextExcerpt?: string;
  };
}

/**
 * Automatically adds a Studio uploaded image (plate Ref Image or Conditioning Portrait)
 * to a user's Doll Passport:
 * - If `autoMention` is provided (an uncatalogued `@Name` / `*Name` in the plate/zine prompt),
 *   mints a new Auto-Doll with the uploaded image as its canonical portrait + stamped manifestation.
 * - Otherwise registers the uploaded image as an approved, private-by-default manifestation on
 *   `targetDoll` (and populates `canonicalPortraitUrl` if missing).
 * - If no `targetDoll` exists, mints a fresh Doll Passport record named from the uploaded image.
 */
export function attachUploadedImageToDollPassport(
  input: AttachUploadedImageToPassportInput
): {
  doll: DollRecord;
  manifestation: PassportManifestation;
  stamp: PassportStamp;
  createdNewDoll: boolean;
} {
  const cleanDataUrl = String(input.dataUrl || '').trim();
  if (!cleanDataUrl) {
    throw new Error('An uploaded image data URL is required to update the Doll Passport.');
  }

  if (input.autoMention) {
    const newDoll = buildAutoDollRecordFromMention({
      mention: input.autoMention,
      uid: input.uid,
      portraitDataUrl: cleanDataUrl,
      portraitFileName: input.fileName,
      editionSlug: input.editionSlug,
      editionTitle: input.editionTitle,
    });
    const manif = newDoll.manifestations?.[0];
    const stamp = newDoll.stamps?.[0];
    if (manif && stamp) {
      return { doll: newDoll, manifestation: manif, stamp, createdNewDoll: true };
    }
  }

  if (!input.targetDoll) {
    const fallbackName = cleanUploadedImageLabel(input.fileName, 'Studio Muse');
    const fallbackHandle = fallbackName.replace(/[^A-Za-z0-9]+/g, '') || 'StudioMuse';
    const newDoll = buildAutoDollRecordFromMention({
      mention: {
        handle: fallbackHandle,
        displayName: fallbackName,
        starTag: `*${fallbackHandle}`,
      },
      uid: input.uid,
      portraitDataUrl: cleanDataUrl,
      portraitFileName: input.fileName,
      editionSlug: input.editionSlug,
      editionTitle: input.editionTitle,
    });
    return {
      doll: newDoll,
      manifestation: newDoll.manifestations![0],
      stamp: newDoll.stamps![0],
      createdNewDoll: true,
    };
  }

  const base = normalizeDollRecordForPassport(input.targetDoll, input.uid);
  const label = cleanUploadedImageLabel(
    input.fileName,
    input.slotLabel ? `${input.slotLabel} Reference` : 'Studio Upload'
  );
  const canonicalUrl = base.canonicalPortraitUrl || cleanDataUrl;
  const hydratedBase: DollRecord = {
    ...base,
    canonicalPortraitUrl: canonicalUrl,
    additionalReferences: Array.from(
      new Set([
        ...(cleanDataUrl !== canonicalUrl ? [cleanDataUrl] : []),
        ...(base.additionalReferences || []),
      ])
    )
      .filter((url) => url && url !== canonicalUrl)
      .slice(0, 6),
  };

  const { doll, manifestation, stamp } = registerDollManifestationAndStamp(hydratedBase, {
    label,
    role: input.editionSlug?.includes('supermodel') ? 'haute_editorial' : 'custom',
    derivativeAssetUrl: cleanDataUrl,
    sourceAssetRef: input.fileName || 'studio_upload',
    recipeId: 'studio_plate_upload',
    recipeName: input.slotLabel ? `Studio · ${input.slotLabel} Upload` : 'Studio Upload',
    editionSlug: input.editionSlug,
    mode: 'local_optical',
    model: 'studio-upload',
    allowPublication: false,
    setAsActive: false,
  });

  return { doll, manifestation, stamp, createdNewDoll: false };
}



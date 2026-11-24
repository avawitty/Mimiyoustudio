import {
  MimiCharacter,
  DollFinish,
  DollClothingTone,
  SimulationIntensity,
  DollRecord,
} from '../types';
import {
  saveLocalDollWithResult,
  type StorageWriteResult,
} from './localArchive';
import { formatStarTag, computeCryptographicLedger } from '../utils/starTagLedger';
import {
  CANONICAL_FOUNDER_BASE_DOLL_URL,
  CANONICAL_FOUNDER_CODE_DOLL_URL,
  isFounderCanonicalAsset,
  renderLocalDollOpticalPass,
  resolveLocalDollFallbackPlan,
} from '../utils/onboardingIdentityCompromise';
import {
  describeLikenessUsageSummary,
  normalizeLikenessUsagePolicy,
} from '../utils/likenessUsage';

export const FOUNDER_PHOTO_PRESET = {
  name: 'DSC06326.jpeg (Founder Portrait)',
  description:
    'Shoulder-length warm brunette bob with caramel highlights, center parting, almond-brown eyes, pearl necklace, warm bedroom shadow.',
  url: CANONICAL_FOUNDER_BASE_DOLL_URL,
};

export const CANONICAL_BASE_DOLL_URL = CANONICAL_FOUNDER_BASE_DOLL_URL;
export const CANONICAL_CODE_DOLL_URL = CANONICAL_FOUNDER_CODE_DOLL_URL;

export interface BaseDollParams {
  photoBase64: string;
  finish: DollFinish;
  clothingTone: DollClothingTone;
  adjustments?: string;
  isFounderPreset?: boolean;
}

export interface CodeDollParams {
  baseDollBase64: string;
  intensity: SimulationIntensity;
  bioFragment?: string;
  isFounderPreset?: boolean;
}

export interface DollSynthesisResult {
  imageUrl: string;
  model: string;
  synthesisMode: 'cloud_ai' | 'local_optical' | 'founder_preset';
  fallbackNotice?: string;
}

async function buildCharacterRequestHeaders(): Promise<{
  headers: Record<string, string>;
  customApiKey: string;
}> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  let customApiKey = '';
  if (typeof window !== 'undefined') {
    try {
      const [{ readIsolatedGeminiByokKey }, { buildAuthenticatedAiHeaders }] = await Promise.all([
        import('./geminiService'),
        import('./commerceClient'),
      ]);
      customApiKey = readIsolatedGeminiByokKey();
      Object.assign(headers, await buildAuthenticatedAiHeaders(customApiKey));
    } catch {
      // Offline / unauthenticated fallback
    }
  }
  return { headers, customApiKey };
}

export const generateBaseDoll = async (
  params: BaseDollParams
): Promise<DollSynthesisResult> => {
  const useFounderPreset =
    Boolean(params.isFounderPreset) || isFounderCanonicalAsset(params.photoBase64);

  // Instant zero-cost path when unauthenticated (Ghost Mode) and without a BYOK key:
  // avoids doomed 401 network calls while preserving custom portraits via local optical pass.
  const { headers, customApiKey } = await buildCharacterRequestHeaders();
  if (!headers.Authorization && !customApiKey) {
    const plan = resolveLocalDollFallbackPlan({
      stage: 'base',
      sourceImageUrl: params.photoBase64,
      isFounderPreset: useFounderPreset,
      httpStatus: 401,
    });
    if (plan.allowCanonicalAsset && plan.canonicalUrl) {
      return {
        imageUrl: plan.canonicalUrl,
        model: 'canonical_curated_sculpt',
        synthesisMode: 'founder_preset',
        fallbackNotice: plan.notice,
      };
    }
    const localOpticalUrl = await renderLocalDollOpticalPass(params.photoBase64, {
      stage: 'base',
      finish: params.finish,
      clothingTone: params.clothingTone,
    });
    return {
      imageUrl: localOpticalUrl,
      model: 'local_optical_porcelain',
      synthesisMode: 'local_optical',
      fallbackNotice: plan.notice,
    };
  }

  let httpStatus: number | undefined;
  try {
    const response = await fetch('/api/character/generate-base-doll', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        ...params,
        isFounderPreset: useFounderPreset,
        ...(customApiKey ? { customApiKey } : {}),
      }),
    });
    httpStatus = response.status;
    if (!response.ok) {
      const errBody = await response.json().catch(() => ({}));
      if (
        customApiKey &&
        (response.status === 400 ||
          response.status === 401 ||
          response.status === 402 ||
          response.status === 403)
      ) {
        throw new Error(
          errBody?.error || `BYOK character generation rejected (${response.status})`
        );
      }
      throw new Error(errBody?.error || `Base doll API returned status ${response.status}`);
    }
    const data = await response.json();
    if (data.imageUrl && (!isFounderCanonicalAsset(data.imageUrl) || useFounderPreset)) {
      return {
        imageUrl: data.imageUrl,
        model: data.model || 'gemini-nano-banana-2.1',
        synthesisMode: data.status === 'curated_fallback' ? 'founder_preset' : 'cloud_ai',
      };
    }
    throw new Error('Base doll response did not include a personalized image');
  } catch (error) {
    if (customApiKey) {
      throw error;
    }
    const plan = resolveLocalDollFallbackPlan({
      stage: 'base',
      sourceImageUrl: params.photoBase64,
      isFounderPreset: useFounderPreset,
      httpStatus,
    });

    if (plan.allowCanonicalAsset && plan.canonicalUrl) {
      return {
        imageUrl: plan.canonicalUrl,
        model: 'canonical_curated_sculpt',
        synthesisMode: 'founder_preset',
        fallbackNotice: plan.notice,
      };
    }

    const localOpticalUrl = await renderLocalDollOpticalPass(params.photoBase64, {
      stage: 'base',
      finish: params.finish,
      clothingTone: params.clothingTone,
    });
    return {
      imageUrl: localOpticalUrl,
      model: 'local_optical_porcelain',
      synthesisMode: 'local_optical',
      fallbackNotice: plan.notice,
    };
  }
};

export const generateCodeDoll = async (
  params: CodeDollParams
): Promise<DollSynthesisResult> => {
  const useFounderPreset =
    Boolean(params.isFounderPreset) || isFounderCanonicalAsset(params.baseDollBase64);

  const { headers, customApiKey } = await buildCharacterRequestHeaders();
  if (!headers.Authorization && !customApiKey) {
    const plan = resolveLocalDollFallbackPlan({
      stage: 'code',
      sourceImageUrl: params.baseDollBase64,
      isFounderPreset: useFounderPreset,
      httpStatus: 401,
    });
    if (plan.allowCanonicalAsset && plan.canonicalUrl) {
      return {
        imageUrl: plan.canonicalUrl,
        model: 'canonical_curated_simulation',
        synthesisMode: 'founder_preset',
        fallbackNotice: plan.notice,
      };
    }
    const localMosaicUrl = await renderLocalDollOpticalPass(params.baseDollBase64, {
      stage: 'code',
      intensity: params.intensity,
    });
    return {
      imageUrl: localMosaicUrl,
      model: 'local_optical_mosaic',
      synthesisMode: 'local_optical',
      fallbackNotice: plan.notice,
    };
  }

  let httpStatus: number | undefined;
  try {
    const response = await fetch('/api/character/generate-code-doll', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        ...params,
        isFounderPreset: useFounderPreset,
        ...(customApiKey ? { customApiKey } : {}),
      }),
    });
    httpStatus = response.status;
    if (!response.ok) {
      const errBody = await response.json().catch(() => ({}));
      if (
        customApiKey &&
        (response.status === 400 ||
          response.status === 401 ||
          response.status === 402 ||
          response.status === 403)
      ) {
        throw new Error(
          errBody?.error || `BYOK character generation rejected (${response.status})`
        );
      }
      throw new Error(errBody?.error || `Code doll API returned status ${response.status}`);
    }
    const data = await response.json();
    if (data.imageUrl && (!isFounderCanonicalAsset(data.imageUrl) || useFounderPreset)) {
      return {
        imageUrl: data.imageUrl,
        model: data.model || 'gemini-nano-banana-2.1',
        synthesisMode: data.status === 'curated_fallback' ? 'founder_preset' : 'cloud_ai',
      };
    }
    throw new Error('Code doll response did not include a personalized image');
  } catch (error) {
    if (customApiKey) {
      throw error;
    }
    const plan = resolveLocalDollFallbackPlan({
      stage: 'code',
      sourceImageUrl: params.baseDollBase64,
      isFounderPreset: useFounderPreset,
      httpStatus,
    });

    if (plan.allowCanonicalAsset && plan.canonicalUrl) {
      return {
        imageUrl: plan.canonicalUrl,
        model: 'canonical_curated_simulation',
        synthesisMode: 'founder_preset',
        fallbackNotice: plan.notice,
      };
    }

    const localMosaicUrl = await renderLocalDollOpticalPass(params.baseDollBase64, {
      stage: 'code',
      intensity: params.intensity,
    });
    return {
      imageUrl: localMosaicUrl,
      model: 'local_optical_mosaic',
      synthesisMode: 'local_optical',
      fallbackNotice: plan.notice,
    };
  }
};

/**
 * Compresses an uploaded portrait data URL to a crisp, lightweight JPEG so
 * confirmed Doll Likeness images fit cleanly in both localStorage Doll Cabinet
 * and Firestore UserProfile documents without hitting quota limits.
 */
export const compressLikenessImageDataUrl = async (
  dataUrl: string,
  maxDimension = 900,
  quality = 0.82
): Promise<string> => {
  if (
    !dataUrl ||
    !dataUrl.startsWith('data:image/') ||
    typeof document === 'undefined' ||
    typeof Image === 'undefined'
  ) {
    return dataUrl;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const { width, height } = img;
        if (!width || !height) {
          resolve(dataUrl);
          return;
        }
        const scale = Math.min(1, maxDimension / Math.max(width, height));
        const targetW = Math.max(1, Math.round(width * scale));
        const targetH = Math.max(1, Math.round(height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        resolve(compressed.length < dataUrl.length ? compressed : dataUrl);
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
};

export const buildDollRecordFromCharacter = (
  character: MimiCharacter,
  uid: string
): DollRecord => {
  const now = Date.now();
  const starTag = formatStarTag(character.handle || character.displayName, character.id);
  const usedFounderReference = isFounderCanonicalAsset(character.userPhotoUrl);

  const likenessPolicy = normalizeLikenessUsagePolicy(character.likenessUsage);
  const usageSummary = describeLikenessUsageSummary(likenessPolicy);

  const primaryPortraitUrl =
    character.profileImageUrl || character.codeImageUrl || character.baseImageUrl;
  const secondaryReferenceUrl =
    character.baseImageUrl && character.baseImageUrl !== primaryPortraitUrl
      ? character.baseImageUrl
      : undefined;

  const userTraitNotes = (character.likenessDescription || '')
    .split(/[,\n;]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  const appearanceTraits = Array.from(
    new Set([
      ...userTraitNotes,
      ...(userTraitNotes.length === 0
        ? [
            usedFounderReference
              ? 'Warm brunette shoulder-length bob with center parting'
              : 'Confirmed character likeness portrait',
          ]
        : []),
      'Consistent facial likeness & silhouette reference',
    ])
  ).slice(0, 6);

  const allowedHandles = likenessPolicy.authorizedFriendHandles || [];
  const sharingDescription =
    likenessPolicy.friendAccessMode === 'approved_friends'
      ? allowedHandles.length > 0
        ? `Shareable doll likeness authorized for ${allowedHandles
            .map((h) => `@${h}`)
            .join(', ')} in zines and image generations.`
        : 'Shareable doll likeness authorized for approved friends to include in zines and image generations.'
      : 'Private confirmed doll likeness for your own zines and image generations.';

  return {
    id: character.id,
    ownerId: uid,
    createdAt: now,
    updatedAt: now,
    schemaVersion: 2,
    source: 'doll_cabinet_likeness',
    approvalState: 'approved',
    visibility: likenessPolicy.friendAccessMode === 'approved_friends' ? 'clique' : 'private',
    name: character.displayName || 'Character Likeness',
    starTag,
    aliases: Array.from(
      new Set([character.displayName, character.handle, `@${character.handle}`].filter(Boolean))
    ),
    canonicalPortraitUrl: primaryPortraitUrl,
    baseDollUrl: secondaryReferenceUrl,
    characterMeta: {
      ...character,
      baseImageUrl: secondaryReferenceUrl || primaryPortraitUrl,
      codeImageUrl: primaryPortraitUrl,
      profileImageUrl: primaryPortraitUrl,
      userPhotoUrl:
        character.userPhotoUrl && character.userPhotoUrl !== primaryPortraitUrl
          ? character.userPhotoUrl
          : undefined,
      likenessUsage: likenessPolicy,
    },
    additionalReferences: secondaryReferenceUrl ? [secondaryReferenceUrl] : [],
    appearanceTraits,
    narrativeDossier:
      character.bioFragment?.trim() ||
      character.likenessDescription?.trim() ||
      sharingDescription,
    personalityAndVoiceNotes: sharingDescription,
    passport: {
      specimenId: `likeness_${character.id}`,
      canonicalTitle: `${character.displayName} · Confirmed Doll Likeness`,
      description:
        'Confirmed shareable likeness reference saved in your Doll Cabinet for zines, image generations, and authorized friend use.',
      assetType: 'doll',
      rightsStatus: 'original_user_creation',
      creatorAttribution: `Mimi::you · @${character.handle}`,
      usagePermissions: {
        allowAnalysis: true,
        allowImageGeneration: likenessPolicy.allowSelfGeneration,
        allowPublication: likenessPolicy.allowPublication,
        allowLikenessUse: likenessPolicy.allowSelfGeneration,
        allowProfileAvatar: likenessPolicy.allowProfileAvatar,
        friendAccessMode: likenessPolicy.friendAccessMode,
        authorizedFriendHandles: likenessPolicy.authorizedFriendHandles,
      },
      createdAt: now,
      approvedAttributes: [
        'Confirmed facial likeness & expression',
        'Hairstyle & silhouette continuity',
        likenessPolicy.friendAccessMode === 'approved_friends'
          ? 'Shareable with approved friends'
          : 'Private reference only',
      ],
    },
    ledger: computeCryptographicLedger({
      id: character.id,
      starTag,
      title: character.displayName,
      category: 'Doll Cabinet Likeness Reference',
      description: usageSummary,
      assetPayload: primaryPortraitUrl,
      timestampMs: now,
      isApproved: true,
    }),
    identityConsistencyStrength: 96,
    negativeConstraints: [
      'Preserve confirmed facial identity and proportions',
      'Do not substitute unrelated faces',
      'Maintain natural hair silhouette and styling notes',
    ],
  };
};

export const saveMimiCharacterToCabinetWithResult = (
  character: MimiCharacter,
  uid: string
): { doll: DollRecord; dolls: DollRecord[]; writeResult: StorageWriteResult } => {
  const newDollRecord = buildDollRecordFromCharacter(character, uid);
  const { dolls, writeResult } = saveLocalDollWithResult(newDollRecord, uid);
  return { doll: newDollRecord, dolls, writeResult };
};

export const saveMimiCharacterToCabinet = (
  character: MimiCharacter,
  uid: string
): DollRecord => {
  return saveMimiCharacterToCabinetWithResult(character, uid).doll;
};

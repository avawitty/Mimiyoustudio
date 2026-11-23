import {
  MimiCharacter,
  DollFinish,
  DollClothingTone,
  SimulationIntensity,
  DollRecord,
} from '../types';
import { saveLocalDoll } from './localArchive';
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

export const saveMimiCharacterToCabinet = (
  character: MimiCharacter,
  uid: string
): DollRecord => {
  const now = Date.now();
  const starTag = formatStarTag(character.handle || character.displayName, character.id);
  const usedFounderReference = isFounderCanonicalAsset(character.userPhotoUrl);

  const likenessPolicy = normalizeLikenessUsagePolicy(character.likenessUsage);
  const usageSummary = describeLikenessUsageSummary(likenessPolicy);

  const newDollRecord: DollRecord = {
    id: character.id,
    ownerId: uid,
    createdAt: now,
    updatedAt: now,
    schemaVersion: 2,
    source: 'doll_cabinet_likeness',
    approvalState: 'approved',
    visibility: likenessPolicy.friendAccessMode === 'approved_friends' ? 'clique' : 'private',
    name: character.displayName || 'Mimi Sovereign',
    starTag,
    aliases: [
      character.displayName,
      character.handle,
      `@${character.handle}`,
      `Mimi_${character.tier.toUpperCase()}`,
    ],
    canonicalPortraitUrl: character.codeImageUrl,
    baseDollUrl: character.baseImageUrl,
    characterMeta: {
      ...character,
      likenessUsage: likenessPolicy,
    },
    additionalReferences: [character.baseImageUrl, character.codeImageUrl].filter(Boolean),
    appearanceTraits: [
      character.likenessDescription ||
        (usedFounderReference
          ? 'Warm brunette shoulder-length bob with center parting and right cheek beauty mark'
          : 'Subject facial likeness preserved from uploaded portrait'),
      'Articulated ball-jointed fashion doll anatomy (neck, clavicle, shoulders)',
      `${character.style.finish.toUpperCase()} bisque porcelain finish`,
      `${character.style.clothingTone.toUpperCase()} ballerina bustier`,
      'Reflective micro-mosaic computational tile surface',
      'Infinity mirror room reflections with specular stars',
    ],
    narrativeDossier:
      character.bioFragment?.trim() ||
      `Authorized Doll Cabinet likeness anchor (${usageSummary}).`,
    personalityAndVoiceNotes:
      'Composed, observant, fluent in architectural aesthetics and editorial restraint.',
    passport: {
      specimenId: `spec_${character.id}`,
      canonicalTitle: `${character.displayName} · Likeness Passport`,
      description:
        'Permanent likeness specimen registered in the Doll Cabinet for profile identity, scene generation, and authorized usage.',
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
        'Facial likeness & eye contour',
        usedFounderReference ? 'Brunette bob parting' : 'Personal hairstyle silhouette',
        'Porcelain sculpt finish',
        'Micro-mosaic simulation surface',
        'Ball-jointed armature',
      ],
    },
    ledger: computeCryptographicLedger({
      id: character.id,
      starTag,
      title: character.displayName,
      category: 'Doll Cabinet Likeness Specimen',
      description: usageSummary,
      assetPayload: character.codeImageUrl,
      timestampMs: now,
      isApproved: true,
    }),
    identityConsistencyStrength: 98,
    negativeConstraints: usedFounderReference
      ? [
          'No cartoon exaggeration',
          'No inconsistent hair parting',
          'No missing beauty mark',
          'Preserve porcelain ball joints',
        ]
      : [
          'No cartoon exaggeration',
          'Do not substitute foreign facial traits',
          'Preserve subject hairstyle silhouette',
          'Preserve porcelain ball joints',
        ],
  };

  saveLocalDoll(newDollRecord, uid);
  return newDollRecord;
};

import {
  SonicColophonMode,
  SonicColophonPreset,
  SonicColophonSpec,
  SonicSignatureConfig,
} from '../types/sonicSignature';

const STORAGE_KEY_PREFIX = 'mimi_sonic_signature_v1_';

export const SONIC_COLOPHON_PRESETS: SonicColophonPreset[] = [
  {
    id: 'sonic_preset_travertine_tape',
    code: 'SC-01',
    title: 'Tape & Travertine',
    stylePrompt:
      'Cinematic ambient soundscape, warm tape saturation, analog modular synths, dusty vinyl crackle, contemplative 70 BPM rhythm',
    bpm: 70,
    keySignature: 'D Dorian',
    creditLine: 'Tape & Travertine · 70 BPM · Analog Modular & Warm Cassette Flutter',
  },
  {
    id: 'sonic_preset_left_bank_piano',
    code: 'SC-02',
    title: 'Left-Bank Chamber Felt',
    stylePrompt:
      'Minimalist neoclassical felt piano with soft granular pad wash, room tone, and unhurried harmonic intervals at 62 BPM',
    bpm: 62,
    keySignature: 'A Minor',
    creditLine: 'Left-Bank Chamber Felt · 62 BPM · Muted Upright Piano & Room Air',
  },
  {
    id: 'sonic_preset_nocturnal_refraction',
    code: 'SC-03',
    title: 'Nocturnal Glass Arpeggio',
    stylePrompt:
      'Spacious ambient arpeggios with resonant low-pass filter sweeps, bowed vibraphone harmonics, and silver sub-bass at 84 BPM',
    bpm: 84,
    keySignature: 'F# Minor',
    creditLine: 'Nocturnal Glass Arpeggio · 84 BPM · Bowed Vibraphone & Low-Pass Synth',
  },
];

export function formatSonicRegistrationCode(seed: string): string {
  const clean = String(seed || 'mimi').trim();
  let hash = 0;
  for (let i = 0; i < clean.length; i++) {
    hash = (hash * 33 + clean.charCodeAt(i)) >>> 0;
  }
  const hex = (hash & 0xffff).toString(16).toUpperCase().padStart(4, '0');
  return `SC-${hex}`;
}

export function getDefaultSonicSignature(userId: string): SonicSignatureConfig {
  const defaultPreset = SONIC_COLOPHON_PRESETS[0];
  return {
    userId,
    defaultPresetId: defaultPreset.id,
    defaultStylePrompt: defaultPreset.stylePrompt,
    tasteDerivedSuggestions: SONIC_COLOPHON_PRESETS.map((p) => p.stylePrompt),
    perZineOverrides: {},
    perZineModes: {},
    perZineNotes: {},
    perZineSpecs: {},
    generationParameters: {
      durationMode: 'clip',
      model: 'lyria-3-clip-preview',
      temperature: 0.7,
      bpm: defaultPreset.bpm,
      keySignature: defaultPreset.keySignature,
    },
    audioAssetReferences: {},
    sharingPermissions: {
      allowRefraction: true,
      preserveCreatorAudio: true,
    },
    updatedAt: Date.now(),
  };
}

export function loadSonicSignature(userId: string): SonicSignatureConfig {
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${userId}`);
    if (!raw) return hydrateSessionAudioIntoConfig(getDefaultSonicSignature(userId));
    const parsed = JSON.parse(raw);
    const base = getDefaultSonicSignature(userId);
    return hydrateSessionAudioIntoConfig({
      ...base,
      ...parsed,
      generationParameters: {
        ...base.generationParameters,
        ...(parsed.generationParameters || {}),
      },
      sharingPermissions: {
        ...base.sharingPermissions,
        ...(parsed.sharingPermissions || {}),
      },
    });
  } catch {
    return hydrateSessionAudioIntoConfig(getDefaultSonicSignature(userId));
  }
}

const MAX_INLINE_AUDIO_MIRROR_CHARS = 180_000;
const sessionAudioUrlMirror = new Map<string, string>();
const sessionAudioMetaMirror = new Map<
  string,
  { audioTrackTitle?: string; audioSourceType?: 'lyria' | 'uploaded_mp3' }
>();

function audioMirrorKey(userId: string, zineKey: string): string {
  return `${userId}::${zineKey}`;
}

function hydrateSessionAudioIntoConfig(config: SonicSignatureConfig): SonicSignatureConfig {
  const nextRefs: Record<string, string> = { ...(config.audioAssetReferences || {}) };
  const nextSpecs: Record<string, SonicColophonSpec> = { ...(config.perZineSpecs || {}) };
  const prefix = `${config.userId}::`;
  for (const [k, url] of sessionAudioUrlMirror.entries()) {
    if (!k.startsWith(prefix)) continue;
    const zineKey = k.slice(prefix.length);
    if (!nextRefs[zineKey] && url) {
      nextRefs[zineKey] = url;
    }
    if (nextSpecs[zineKey] && !nextSpecs[zineKey].audioAssetUrl && url) {
      const meta = sessionAudioMetaMirror.get(k);
      nextSpecs[zineKey] = {
        ...nextSpecs[zineKey],
        audioAssetUrl: url,
        ...(meta?.audioTrackTitle ? { audioTrackTitle: meta.audioTrackTitle } : {}),
        ...(meta?.audioSourceType ? { audioSourceType: meta.audioSourceType } : {}),
      };
    }
  }
  return {
    ...config,
    audioAssetReferences: nextRefs,
    perZineSpecs: nextSpecs,
  };
}

function sanitizeAudioUrlForLocalStorage(url?: string | null): string | null | undefined {
  if (!url) return url;
  if (url.startsWith('data:audio/') && url.length > MAX_INLINE_AUDIO_MIRROR_CHARS) {
    return null;
  }
  return url;
}

export function saveSonicSignature(config: SonicSignatureConfig): void {
  try {
    // Keep oversized inline audio alive in session memory so Studio-level uploads & jingles never disappear
    if (config.audioAssetReferences) {
      for (const [zineKey, url] of Object.entries(config.audioAssetReferences)) {
        const mk = audioMirrorKey(config.userId, zineKey);
        if (typeof url === 'string' && url) {
          sessionAudioUrlMirror.set(mk, url);
        } else {
          sessionAudioUrlMirror.delete(mk);
          sessionAudioMetaMirror.delete(mk);
        }
      }
    }
    if (config.perZineSpecs) {
      for (const [zineKey, spec] of Object.entries(config.perZineSpecs)) {
        const mk = audioMirrorKey(config.userId, zineKey);
        if (spec?.audioAssetUrl) {
          sessionAudioUrlMirror.set(mk, spec.audioAssetUrl);
          sessionAudioMetaMirror.set(mk, {
            audioTrackTitle: spec.audioTrackTitle,
            audioSourceType: spec.audioSourceType,
          });
        }
      }
    }

    const sanitizedSpecs: Record<string, SonicColophonSpec> | undefined = config.perZineSpecs
      ? Object.fromEntries(
          Object.entries(config.perZineSpecs).map(([k, spec]) => [
            k,
            {
              ...spec,
              audioAssetUrl: sanitizeAudioUrlForLocalStorage(spec.audioAssetUrl) ?? null,
            },
          ])
        )
      : undefined;
    const sanitizedRefs: Record<string, string> | undefined = config.audioAssetReferences
      ? Object.fromEntries(
          Object.entries(config.audioAssetReferences).filter(
            ([, v]) => typeof v === 'string' && (!v.startsWith('data:audio/') || v.length <= MAX_INLINE_AUDIO_MIRROR_CHARS)
          )
        )
      : undefined;
    const updated: SonicSignatureConfig = {
      ...config,
      ...(sanitizedSpecs ? { perZineSpecs: sanitizedSpecs } : {}),
      ...(sanitizedRefs ? { audioAssetReferences: sanitizedRefs } : {}),
      updatedAt: Date.now(),
    };
    localStorage.setItem(`${STORAGE_KEY_PREFIX}${config.userId}`, JSON.stringify(updated));
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(
        new CustomEvent('mimi:sonic-signature-updated', {
          detail: hydrateSessionAudioIntoConfig(config),
        })
      );
    }
  } catch (err) {
    console.warn('Failed to persist Sonic Signature:', err);
  }
}

export function composeLyriaPromptWithNotes(params: {
  mode: SonicColophonMode;
  basePrompt?: string;
  preCompositionNotes?: string;
  queryPremise?: string;
}): string {
  const cleanNotes = (params.preCompositionNotes || '').trim();
  const cleanBase = (params.basePrompt || '').trim();
  const cleanPremise = (params.queryPremise || '').trim();

  if (params.mode === 'query_curated') {
    const segments: string[] = [
      'Formulate a bespoke, unique-to-issue musical composition tailored directly to this edition’s atmosphere and imagery (not locked to a fixed house preset).',
    ];
    if (cleanPremise) {
      segments.push(`Edition theme: ${cleanPremise.slice(0, 220)}`);
    }
    if (cleanNotes) {
      segments.push(`Creator pre-composition sonic notes: ${cleanNotes}`);
    }
    return segments.join(' ');
  }

  if (cleanNotes) {
    return cleanBase
      ? `${cleanBase}. Creator pre-composition notes: ${cleanNotes}`
      : cleanNotes;
  }
  return cleanBase;
}

export function resolveStylePromptForZine(userId: string, zineId?: string): string {
  const sig = loadSonicSignature(userId);
  const mode = zineId ? sig.perZineModes?.[zineId] : undefined;
  const notes = zineId ? sig.perZineNotes?.[zineId] : undefined;
  if (mode === 'query_curated') {
    return composeLyriaPromptWithNotes({
      mode: 'query_curated',
      preCompositionNotes: notes,
    });
  }
  const base = (zineId && sig.perZineOverrides?.[zineId]) || sig.defaultStylePrompt;
  return composeLyriaPromptWithNotes({
    mode: mode || 'inherited',
    basePrompt: base,
    preCompositionNotes: notes,
  });
}

export function resolveEditionSonicColophon(params: {
  userId: string;
  zineId?: string;
  editionCode?: string;
  soundtrackUrl?: string | null;
  existingSpec?: SonicColophonSpec | null;
  modeOverride?: SonicColophonMode;
  customPrompt?: string;
  preCompositionNotes?: string;
  presetId?: string | null;
  titleOverride?: string;
  audioTrackTitle?: string;
  audioSourceType?: 'lyria' | 'uploaded_mp3';
}): SonicColophonSpec | null {
  // Explicit null when modeOverride is 'omitted'
  if (params.modeOverride === 'omitted') {
    return null;
  }

  const sig = loadSonicSignature(params.userId || 'ghost_user');
  const storedMode = params.zineId ? sig.perZineModes?.[params.zineId] : undefined;
  const effectiveMode: SonicColophonMode =
    params.modeOverride ||
    params.existingSpec?.sourceMode ||
    storedMode ||
    (params.zineId && sig.perZineOverrides?.[params.zineId] ? 'overridden' : 'query_curated');

  if (effectiveMode === 'omitted') {
    return null;
  }

  const storedSpec = params.zineId ? sig.perZineSpecs?.[params.zineId] : undefined;
  const baseSpec = params.existingSpec || storedSpec;

  const resolvedNotes = (
    params.preCompositionNotes ??
    baseSpec?.preCompositionNotes ??
    (params.zineId ? sig.perZineNotes?.[params.zineId] : undefined) ??
    ''
  ).trim();

  const rawBasePrompt = (
    params.customPrompt ??
    baseSpec?.stylePrompt ??
    (effectiveMode === 'overridden' && params.zineId
      ? sig.perZineOverrides?.[params.zineId]
      : undefined) ??
    (effectiveMode === 'query_curated' ? '' : sig.defaultStylePrompt)
  ).trim();

  const resolvedPrompt = composeLyriaPromptWithNotes({
    mode: effectiveMode,
    basePrompt: effectiveMode === 'query_curated' ? '' : rawBasePrompt,
    preCompositionNotes: resolvedNotes,
  });

  const matchedPreset =
    effectiveMode === 'query_curated'
      ? null
      : SONIC_COLOPHON_PRESETS.find(
          (p) =>
            p.id === (params.presetId ?? baseSpec?.presetId ?? sig.defaultPresetId) ||
            p.stylePrompt.toLowerCase() === rawBasePrompt.toLowerCase()
        ) || null;

  const resolvedAudioTrackTitle =
    params.audioTrackTitle !== undefined
      ? params.audioTrackTitle.trim() || undefined
      : baseSpec?.audioTrackTitle;
  const resolvedAudioSourceType =
    params.audioSourceType ?? baseSpec?.audioSourceType;

  const title =
    params.titleOverride?.trim() ||
    (resolvedAudioSourceType === 'uploaded_mp3' && resolvedAudioTrackTitle
      ? resolvedAudioTrackTitle
      : effectiveMode === 'query_curated'
      ? 'Unique to Issue (Query-Curated)'
      : baseSpec?.title ||
        matchedPreset?.title ||
        (effectiveMode === 'overridden' ? 'Custom Edition Score' : 'Atelier Sonic Signature'));

  const bpm =
    effectiveMode === 'query_curated'
      ? undefined
      : baseSpec?.generationSettings?.bpm ??
        matchedPreset?.bpm ??
        sig.generationParameters.bpm ??
        70;
  const keySignature =
    effectiveMode === 'query_curated'
      ? undefined
      : baseSpec?.generationSettings?.keySignature ??
        matchedPreset?.keySignature ??
        sig.generationParameters.keySignature ??
        'D Dorian';

  const audioAssetUrl =
    params.soundtrackUrl !== undefined
      ? params.soundtrackUrl || null
      : baseSpec?.audioAssetUrl ||
        (params.zineId ? sig.audioAssetReferences?.[params.zineId] || null : null);

  const registrationCode =
    baseSpec?.registrationCode ||
    formatSonicRegistrationCode(
      `${params.editionCode || params.zineId || params.userId}:${title}:${resolvedPrompt}`
    );

  const conciseDescriptor =
    resolvedAudioSourceType === 'uploaded_mp3' && resolvedAudioTrackTitle
      ? `Custom Audio Track · ${resolvedAudioTrackTitle}`
      : effectiveMode === 'query_curated'
      ? resolvedNotes
        ? `Query-Curated Score · Notes: ${resolvedNotes.slice(0, 72)}${resolvedNotes.length > 72 ? '…' : ''}`
        : 'Query-Curated Score · Bespoke to Issue Premise'
      : matchedPreset?.creditLine
      ? resolvedNotes
        ? `${matchedPreset.creditLine} · Notes attached`
        : matchedPreset.creditLine
      : `${title}${bpm ? ` · ${bpm} BPM` : ''} · ${
          resolvedNotes
            ? resolvedNotes.slice(0, 64)
            : rawBasePrompt.split(',')[0]?.trim() || 'Ambient Register'
        }`;

  return {
    presetId: matchedPreset?.id || (effectiveMode === 'query_curated' ? null : baseSpec?.presetId || null),
    title,
    stylePrompt: resolvedPrompt,
    ...(resolvedNotes ? { preCompositionNotes: resolvedNotes } : {}),
    generationSettings: {
      model: baseSpec?.generationSettings?.model || sig.generationParameters.model || 'lyria-3-clip-preview',
      durationMode:
        baseSpec?.generationSettings?.durationMode || sig.generationParameters.durationMode || 'clip',
      ...(bpm !== undefined ? { bpm } : {}),
      ...(keySignature ? { keySignature } : {}),
    },
    audioAssetUrl,
    ...(resolvedAudioTrackTitle ? { audioTrackTitle: resolvedAudioTrackTitle } : {}),
    ...(resolvedAudioSourceType ? { audioSourceType: resolvedAudioSourceType } : {}),
    registrationCode,
    creditLine: conciseDescriptor,
    sourceMode: effectiveMode,
    updatedAt: baseSpec?.updatedAt || sig.updatedAt || Date.now(),
  };
}

export function saveEditionSonicPreference(params: {
  userId: string;
  zineId?: string;
  mode: SonicColophonMode;
  stylePrompt?: string;
  preCompositionNotes?: string;
  presetId?: string | null;
  title?: string;
  audioAssetUrl?: string | null;
  audioTrackTitle?: string;
  audioSourceType?: 'lyria' | 'uploaded_mp3';
}): SonicColophonSpec | null {
  const sig = loadSonicSignature(params.userId);
  const targetKey = params.zineId || 'studio_draft';
  sig.perZineModes = sig.perZineModes || {};
  sig.perZineModes[targetKey] = params.mode;

  if (params.preCompositionNotes !== undefined) {
    sig.perZineNotes = sig.perZineNotes || {};
    const trimmedNotes = params.preCompositionNotes.trim();
    if (trimmedNotes) {
      sig.perZineNotes[targetKey] = trimmedNotes;
    } else {
      delete sig.perZineNotes[targetKey];
    }
  }

  if (params.mode === 'omitted') {
    if (sig.perZineSpecs) {
      delete sig.perZineSpecs[targetKey];
    }
    saveSonicSignature(sig);
    return null;
  }

  if (params.stylePrompt && params.mode !== 'query_curated') {
    if (params.mode === 'overridden') {
      sig.perZineOverrides = sig.perZineOverrides || {};
      sig.perZineOverrides[targetKey] = params.stylePrompt.trim();
    } else {
      sig.defaultStylePrompt = params.stylePrompt.trim();
      if (params.presetId) sig.defaultPresetId = params.presetId;
    }
  }

  if (params.audioAssetUrl !== undefined) {
    sig.audioAssetReferences = sig.audioAssetReferences || {};
    const mk = audioMirrorKey(params.userId, targetKey);
    if (params.audioAssetUrl) {
      sig.audioAssetReferences[targetKey] = params.audioAssetUrl;
      sessionAudioUrlMirror.set(mk, params.audioAssetUrl);
      sessionAudioMetaMirror.set(mk, {
        audioTrackTitle: params.audioTrackTitle,
        audioSourceType: params.audioSourceType,
      });
    } else {
      delete sig.audioAssetReferences[targetKey];
      sessionAudioUrlMirror.delete(mk);
      sessionAudioMetaMirror.delete(mk);
    }
  }

  const built = resolveEditionSonicColophon({
    userId: params.userId,
    zineId: targetKey,
    modeOverride: params.mode,
    customPrompt: params.mode === 'query_curated' ? '' : params.stylePrompt,
    preCompositionNotes:
      params.preCompositionNotes !== undefined
        ? params.preCompositionNotes
        : sig.perZineNotes?.[targetKey],
    presetId: params.mode === 'query_curated' ? null : params.presetId,
    titleOverride: params.title,
    soundtrackUrl: params.audioAssetUrl,
    audioTrackTitle: params.audioTrackTitle,
    audioSourceType: params.audioSourceType,
  });

  if (built) {
    sig.perZineSpecs = sig.perZineSpecs || {};
    sig.perZineSpecs[targetKey] = built;
  }
  saveSonicSignature(sig);
  return built;
}

export async function generateZineSoundtrack(params: {
  userId: string;
  zineId?: string;
  customPrompt?: string;
  preCompositionNotes?: string;
  queryPremise?: string;
  imageBase64?: string;
}): Promise<{ audioDataUrl: string; lyrics: string; model: string; sourcePrompt: string }> {
  const sig = loadSonicSignature(params.userId);
  const mode = (params.zineId ? sig.perZineModes?.[params.zineId] : undefined) || 'query_curated';
  const storedNotes = params.zineId ? sig.perZineNotes?.[params.zineId] : undefined;
  const effectiveNotes = (params.preCompositionNotes ?? storedNotes ?? '').trim();

  const prompt =
    params.customPrompt ||
    composeLyriaPromptWithNotes({
      mode,
      basePrompt:
        mode === 'query_curated'
          ? ''
          : (params.zineId && sig.perZineOverrides?.[params.zineId]) || sig.defaultStylePrompt,
      preCompositionNotes: effectiveNotes,
      queryPremise: params.queryPremise,
    }) ||
    resolveStylePromptForZine(params.userId, params.zineId);

  const { generateAmbientMusic } = await import('./geminiService');
  const res = await generateAmbientMusic({
    prompt,
    durationType: sig.generationParameters.durationMode,
    imageBase64: params.imageBase64,
  });

  const targetKey = params.zineId || 'studio_draft';
  const { persistAudioDataUrlDurably } = await import('../utils/audioAssetIntake');
  const persisted = await persistAudioDataUrlDurably({
    audioUrl: res.audioDataUrl,
    userId: params.userId,
    filename: `lyria_${targetKey}_${Date.now()}`,
  });

  sig.audioAssetReferences = sig.audioAssetReferences || {};
  sig.audioAssetReferences[targetKey] = persisted.audioUrl;
  saveSonicSignature(sig);

  return {
    ...res,
    audioDataUrl: persisted.audioUrl,
    sourcePrompt: prompt,
  };
}

/**
 * Refract for Me: generates a separate recipient interpretation using the recipient's own Sonic Signature
 * without overwriting the creator's original audio, retaining publication provenance and creator attribution.
 */
export async function refractZineSoundtrackForRecipient(params: {
  recipientUserId: string;
  creatorAttribution: string;
  creatorOriginalAudioUrl?: string;
  imageBase64?: string;
}): Promise<{
  recipientAudioDataUrl: string;
  recipientStylePrompt: string;
  creatorAttribution: string;
  originalAudioUrl?: string;
}> {
  const recipientSig = loadSonicSignature(params.recipientUserId);
  const { generateAmbientMusic } = await import('./geminiService');
  const res = await generateAmbientMusic({
    prompt: recipientSig.defaultStylePrompt,
    durationType: recipientSig.generationParameters.durationMode,
    imageBase64: params.imageBase64,
  });

  return {
    recipientAudioDataUrl: res.audioDataUrl,
    recipientStylePrompt: recipientSig.defaultStylePrompt,
    creatorAttribution: params.creatorAttribution,
    originalAudioUrl: params.creatorOriginalAudioUrl,
  };
}

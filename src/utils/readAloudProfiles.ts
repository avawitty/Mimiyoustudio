export type ReadAloudVoiceProfileId = 'mimi_aoede' | 'archival_muse' | 'nocturne_voice';

export interface ReadAloudVoiceProfile {
  id: ReadAloudVoiceProfileId;
  /** Real server-supported Gemini TTS voiceName (`server.ts` VALID_VOICES). */
  voiceName: 'Aoede' | 'Kore' | 'Charon';
  label: string;
  shortLabel: string;
  description: string;
  badge: string;
}

export const READ_ALOUD_VOICE_PROFILES: readonly ReadAloudVoiceProfile[] = [
  {
    id: 'mimi_aoede',
    voiceName: 'Aoede',
    label: 'Mimi (Aoede)',
    shortLabel: 'Mimi',
    description: 'Poised, articulate studio narration for issues and captions.',
    badge: 'Default',
  },
  {
    id: 'archival_muse',
    voiceName: 'Kore',
    label: 'Archival Muse',
    shortLabel: 'Muse',
    description: 'Measured, lucid literary cadence for essays and field notes.',
    badge: 'Essay',
  },
  {
    id: 'nocturne_voice',
    voiceName: 'Charon',
    label: 'Nocturne Voice',
    shortLabel: 'Nocturne',
    description: 'Low, atmospheric late-night tone for reflective editions.',
    badge: 'Nocturne',
  },
] as const;

export const PREFERRED_VOICE_STORAGE_KEY = 'mimi_read_aloud_voice_profile';
export const VOICE_PROFILE_CHANGED_EVENT = 'mimi:read-aloud-voice-changed';

export function resolveVoiceProfile(idOrVoice?: string | null): ReadAloudVoiceProfile {
  const raw = String(idOrVoice || '').trim().toLowerCase();
  if (!raw) return READ_ALOUD_VOICE_PROFILES[0];
  return (
    READ_ALOUD_VOICE_PROFILES.find(
      (p) => p.id === raw || p.voiceName.toLowerCase() === raw || p.label.toLowerCase() === raw
    ) || READ_ALOUD_VOICE_PROFILES[0]
  );
}

export function getPreferredVoiceProfile(): ReadAloudVoiceProfile {
  if (typeof window === 'undefined') return READ_ALOUD_VOICE_PROFILES[0];
  try {
    const saved = window.localStorage.getItem(PREFERRED_VOICE_STORAGE_KEY);
    return resolveVoiceProfile(saved);
  } catch {
    return READ_ALOUD_VOICE_PROFILES[0];
  }
}

export function setPreferredVoiceProfile(idOrVoice: string): ReadAloudVoiceProfile {
  const profile = resolveVoiceProfile(idOrVoice);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(PREFERRED_VOICE_STORAGE_KEY, profile.id);
    } catch {
      // Ignore storage access errors in private browsing
    }
    try {
      window.dispatchEvent(
        new CustomEvent<ReadAloudVoiceProfile>(VOICE_PROFILE_CHANGED_EVENT, {
          detail: profile,
        })
      );
    } catch {
      // Ignore event dispatch errors in restricted environments
    }
  }
  return profile;
}

export function inferAudioMimeAndExt(dataUrl: string): { mimeType: string; ext: string } {
  const match = /^data:(audio\/[a-z0-9.+-]+)(?:;|,)/i.exec(String(dataUrl || ''));
  const mimeType = (match?.[1] || 'audio/wav').toLowerCase();
  if (mimeType.includes('mpeg') || mimeType.includes('mp3')) return { mimeType, ext: 'mp3' };
  if (mimeType.includes('ogg')) return { mimeType, ext: 'ogg' };
  if (mimeType.includes('webm')) return { mimeType, ext: 'webm' };
  if (mimeType.includes('mp4') || mimeType.includes('aac') || mimeType.includes('m4a')) {
    return { mimeType, ext: 'm4a' };
  }
  return { mimeType, ext: 'wav' };
}

export function buildReadAloudFileName(
  title: string,
  profile: ReadAloudVoiceProfile,
  languageCode: string,
  ext = 'wav'
): string {
  const slug = String(title || 'mimi-recitation')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const safeLang = String(languageCode || 'en')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '');
  const safeVoice = profile.id.replace(/[^a-z0-9_]+/g, '');
  return `${slug || 'mimi-recitation'}-${safeVoice}-${safeLang || 'en'}.${ext}`;
}

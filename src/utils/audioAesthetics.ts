import type { ReadAloudVoiceProfileId } from './readAloudProfiles';

export type VisualizerMode = 'waveform' | 'rings';
export type VisualizerMotionMode = 'live' | 'ambient';
export type AudioAestheticPresetId =
  | 'emerald_amber'
  | 'noir_ivory'
  | 'velvet_rose'
  | 'cobalt_gold';

export interface AudioAestheticPreset {
  id: AudioAestheticPresetId;
  label: string;
  shortLabel: string;
  mood: string;
  originBadges: readonly [string, string];
  badgeClass: string;
  swatchClass: string;
  paletteSwatches: readonly [string, string, string];
}

export const AUDIO_AESTHETIC_PRESETS: readonly AudioAestheticPreset[] = [
  {
    id: 'emerald_amber',
    label: 'Emerald · Amber',
    shortLabel: 'Emerald',
    mood: 'Warm candlelit studio glow',
    originBadges: ['Art Deco', 'Brass Studio'],
    badgeClass: 'border-emerald-300/25 bg-emerald-400/10 text-emerald-100/90',
    swatchClass: 'bg-gradient-to-tr from-[#109E6C] to-[#FBBF24]',
    paletteSwatches: ['bg-[#0D7A53]', 'bg-[#6EE7B7]', 'bg-[#F59E0B]'],
  },
  {
    id: 'noir_ivory',
    label: 'Noir · Ivory',
    shortLabel: 'Noir',
    mood: '35mm archival monochrome calm',
    originBadges: ['Brutalist', 'Silver Gelatin'],
    badgeClass: 'border-stone-300/25 bg-stone-200/10 text-stone-100/90',
    swatchClass: 'bg-gradient-to-tr from-[#78716C] to-[#FAFAF9]',
    paletteSwatches: ['bg-[#78716C]', 'bg-[#D6D3D1]', 'bg-[#FAFAF9]'],
  },
  {
    id: 'velvet_rose',
    label: 'Velvet · Rose',
    shortLabel: 'Velvet',
    mood: 'Late-night plum & blush salon',
    originBadges: ['Salon Moderne', 'Plaster Arch'],
    badgeClass: 'border-rose-200/25 bg-rose-300/10 text-rose-100/90',
    swatchClass: 'bg-gradient-to-tr from-[#7C3A5E] to-[#FBCFE8]',
    paletteSwatches: ['bg-[#6B2F50]', 'bg-[#E598B4]', 'bg-[#FBCFE8]'],
  },
  {
    id: 'cobalt_gold',
    label: 'Cobalt · Gold',
    shortLabel: 'Cobalt',
    mood: 'Crisp midnight broadcast poise',
    originBadges: ['Mid-Century', 'Broadcast Hall'],
    badgeClass: 'border-sky-300/25 bg-sky-400/10 text-sky-100/90',
    swatchClass: 'bg-gradient-to-tr from-[#2563EB] to-[#FDE68A]',
    paletteSwatches: ['bg-[#1D4ED8]', 'bg-[#93C5FD]', 'bg-[#F59E0B]'],
  },
] as const;

export const VOICE_TO_AESTHETIC_MAP: Readonly<Record<ReadAloudVoiceProfileId, AudioAestheticPresetId>> = {
  mimi_aoede: 'emerald_amber',
  archival_muse: 'noir_ivory',
  nocturne_voice: 'velvet_rose',
};

export const STORAGE_VISUALIZER_MODE_KEY = 'mimi_read_aloud_visualizer_mode';
export const STORAGE_AESTHETIC_PRESET_KEY = 'mimi_read_aloud_aesthetic_preset';
export const STORAGE_MOTION_MODE_KEY = 'mimi_read_aloud_motion_mode';
export const STORAGE_VOICE_LINK_KEY = 'mimi_read_aloud_voice_aesthetic_link';

export const AUDIO_UI_SYNC_EVENT = 'mimi:read-aloud-ui-sync';

export interface AudioUiPreferences {
  aestheticPreset: AudioAestheticPresetId;
  visualizerMode: VisualizerMode;
  motionMode: VisualizerMotionMode;
  linkVoiceToAesthetic: boolean;
}

export function resolveAestheticPreset(id?: string | null): AudioAestheticPreset {
  const clean = String(id || '').trim();
  return AUDIO_AESTHETIC_PRESETS.find((p) => p.id === clean) || AUDIO_AESTHETIC_PRESETS[0];
}

export function getPairedAestheticForVoice(
  voiceProfileId: ReadAloudVoiceProfileId
): AudioAestheticPresetId {
  return VOICE_TO_AESTHETIC_MAP[voiceProfileId] || 'emerald_amber';
}

export function readAudioUiPreferences(): AudioUiPreferences {
  if (typeof window === 'undefined') {
    return {
      aestheticPreset: 'emerald_amber',
      visualizerMode: 'waveform',
      motionMode: 'live',
      linkVoiceToAesthetic: false,
    };
  }
  try {
    const rawPreset = window.localStorage.getItem(STORAGE_AESTHETIC_PRESET_KEY);
    const rawMode = window.localStorage.getItem(STORAGE_VISUALIZER_MODE_KEY);
    const rawMotion = window.localStorage.getItem(STORAGE_MOTION_MODE_KEY);
    const rawLink = window.localStorage.getItem(STORAGE_VOICE_LINK_KEY);
    return {
      aestheticPreset: resolveAestheticPreset(rawPreset).id,
      visualizerMode: rawMode === 'rings' ? 'rings' : 'waveform',
      motionMode: rawMotion === 'ambient' ? 'ambient' : 'live',
      linkVoiceToAesthetic: rawLink === 'true',
    };
  } catch {
    return {
      aestheticPreset: 'emerald_amber',
      visualizerMode: 'waveform',
      motionMode: 'live',
      linkVoiceToAesthetic: false,
    };
  }
}

export function writeAudioUiPreferences(patch: Partial<AudioUiPreferences>): AudioUiPreferences {
  const next: AudioUiPreferences = {
    ...readAudioUiPreferences(),
    ...patch,
  };
  if (typeof window !== 'undefined') {
    try {
      if (patch.aestheticPreset !== undefined) {
        window.localStorage.setItem(STORAGE_AESTHETIC_PRESET_KEY, next.aestheticPreset);
      }
      if (patch.visualizerMode !== undefined) {
        window.localStorage.setItem(STORAGE_VISUALIZER_MODE_KEY, next.visualizerMode);
      }
      if (patch.motionMode !== undefined) {
        window.localStorage.setItem(STORAGE_MOTION_MODE_KEY, next.motionMode);
      }
      if (patch.linkVoiceToAesthetic !== undefined) {
        window.localStorage.setItem(STORAGE_VOICE_LINK_KEY, String(next.linkVoiceToAesthetic));
      }
    } catch {
      // Ignore storage access errors in private browsing
    }
    try {
      window.dispatchEvent(
        new CustomEvent<AudioUiPreferences>(AUDIO_UI_SYNC_EVENT, { detail: next })
      );
    } catch {
      // Ignore event dispatch errors
    }
  }
  return next;
}

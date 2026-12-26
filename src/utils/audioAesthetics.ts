import type { ReadAloudVoiceProfileId } from './readAloudProfiles';

export type VisualizerMode = 'waveform' | 'rings';
export type VisualizerMotionMode = 'live' | 'ambient';
export type AudioAestheticPresetId =
  | 'emerald_amber'
  | 'noir_ivory'
  | 'velvet_rose'
  | 'cobalt_gold'
  | 'custom';

export interface CustomAudioPalette {
  name: string;
  primary: string;
  highlight: string;
  accent: string;
}

export const DEFAULT_CUSTOM_AUDIO_PALETTE: Readonly<CustomAudioPalette> = {
  name: 'Custom Palette',
  primary: '#0D7A53',
  highlight: '#6EE7B7',
  accent: '#F59E0B',
};

export interface AcousticHarmonicEq {
  /** Low-shelf harmonic gain in dB (-12 to +12, ~120Hz). */
  low: number;
  /** Mid-band presence harmonic gain in dB (-12 to +12, ~1kHz). */
  mid: number;
  /** High-shelf air/shimmer harmonic gain in dB (-12 to +12, ~4kHz). */
  high: number;
}

export const DEFAULT_ACOUSTIC_EQ: Readonly<AcousticHarmonicEq> = {
  low: 0,
  mid: 0,
  high: 0,
};

export const ACOUSTIC_EQ_CURVES: ReadonlyArray<{
  id: 'flat' | 'warm' | 'vocal' | 'airy';
  label: string;
  eq: Readonly<AcousticHarmonicEq>;
}> = [
  { id: 'flat', label: 'Flat', eq: { low: 0, mid: 0, high: 0 } },
  { id: 'warm', label: 'Warm', eq: { low: 5, mid: 1, high: -2 } },
  { id: 'vocal', label: 'Vocal', eq: { low: -2, mid: 5, high: 2 } },
  { id: 'airy', label: 'Airy', eq: { low: -1, mid: 1, high: 6 } },
] as const;

export interface AudioAestheticPreset {
  id: AudioAestheticPresetId;
  label: string;
  shortLabel: string;
  mood: string;
  acousticCharacter: string;
  visualCharacter: string;
  originBadges: readonly [string, string];
  badgeClass: string;
  swatchClass: string;
  paletteSwatches: readonly [string, string, string];
  /** Optional inline hex colors when id === 'custom'. */
  paletteHexes?: readonly [string, string, string];
}

export const AUDIO_AESTHETIC_PRESETS: readonly AudioAestheticPreset[] = [
  {
    id: 'emerald_amber',
    label: 'Emerald · Amber',
    shortLabel: 'Emerald',
    mood: 'Warm candlelit studio glow',
    acousticCharacter: 'Warm mids · relaxed intimate vocal presence',
    visualCharacter: 'Amber-edged emerald glow echoing brass studio lamps',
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
    acousticCharacter: 'Crisp, dry clarity · measured archival diction',
    visualCharacter: 'High-contrast stone & ivory lines like silver gelatin',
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
    acousticCharacter: 'Soft lows · hushed late-night salon warmth',
    visualCharacter: 'Plum & blush gradients with gentle ambient bloom',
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
    acousticCharacter: 'Clear articulation · poised broadcast projection',
    visualCharacter: 'Midnight cobalt pulse with crisp gold highlights',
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
export const STORAGE_CUSTOM_PALETTE_KEY = 'mimi_read_aloud_custom_palette';
export const STORAGE_MOTION_MODE_KEY = 'mimi_read_aloud_motion_mode';
export const STORAGE_VOICE_LINK_KEY = 'mimi_read_aloud_voice_aesthetic_link';
export const STORAGE_FAVORITE_PRESETS_KEY = 'mimi_read_aloud_favorite_presets';
export const STORAGE_ACOUSTIC_EQ_KEY = 'mimi_read_aloud_acoustic_eq';

export const AUDIO_UI_SYNC_EVENT = 'mimi:read-aloud-ui-sync';

export interface AudioUiPreferences {
  aestheticPreset: AudioAestheticPresetId;
  visualizerMode: VisualizerMode;
  motionMode: VisualizerMotionMode;
  linkVoiceToAesthetic: boolean;
  customPalette: CustomAudioPalette;
  favoritePresets: AudioAestheticPresetId[];
  harmonicEq: AcousticHarmonicEq;
}

export function normalizeAcousticEq(
  raw?: Partial<AcousticHarmonicEq> | null
): AcousticHarmonicEq {
  const clamp = (val: unknown): number => {
    const n = typeof val === 'number' ? val : Number(val);
    if (!Number.isFinite(n)) return 0;
    return Math.max(-12, Math.min(12, Math.round(n)));
  };
  return {
    low: clamp(raw?.low),
    mid: clamp(raw?.mid),
    high: clamp(raw?.high),
  };
}

export function isAcousticEqFlat(eq?: Partial<AcousticHarmonicEq> | null): boolean {
  const safe = normalizeAcousticEq(eq);
  return safe.low === 0 && safe.mid === 0 && safe.high === 0;
}

/**
 * Converts 3-band dB EQ settings into 7 smooth per-bar visual gain multipliers
 * across sub-low, low, low-mid, mid, upper-mid, presence, and air waveform bars.
 */
export function computeHarmonicEqMultipliers(
  eq?: Partial<AcousticHarmonicEq> | null
): readonly [number, number, number, number, number, number, number] {
  const safe = normalizeAcousticEq(eq);
  const weights: ReadonlyArray<readonly [number, number, number]> = [
    [1.0, 0.0, 0.0],
    [0.75, 0.25, 0.0],
    [0.25, 0.75, 0.0],
    [0.0, 1.0, 0.0],
    [0.0, 0.75, 0.25],
    [0.0, 0.25, 0.75],
    [0.0, 0.0, 1.0],
  ];
  const out = weights.map(([wL, wM, wH]) => {
    const db = safe.low * wL + safe.mid * wM + safe.high * wH;
    const gain = Math.pow(10, db / 28);
    return Math.max(0.45, Math.min(1.85, gain));
  });
  return out as unknown as readonly [number, number, number, number, number, number, number];
}

export function areAudioUiPreferencesEqual(
  a: AudioUiPreferences,
  b: AudioUiPreferences
): boolean {
  if (a === b) return true;
  if (
    a.aestheticPreset !== b.aestheticPreset ||
    a.visualizerMode !== b.visualizerMode ||
    a.motionMode !== b.motionMode ||
    a.linkVoiceToAesthetic !== b.linkVoiceToAesthetic
  ) {
    return false;
  }
  if (
    a.customPalette.name !== b.customPalette.name ||
    a.customPalette.primary !== b.customPalette.primary ||
    a.customPalette.highlight !== b.customPalette.highlight ||
    a.customPalette.accent !== b.customPalette.accent
  ) {
    return false;
  }
  if (
    a.harmonicEq.low !== b.harmonicEq.low ||
    a.harmonicEq.mid !== b.harmonicEq.mid ||
    a.harmonicEq.high !== b.harmonicEq.high
  ) {
    return false;
  }
  if (a.favoritePresets.length !== b.favoritePresets.length) {
    return false;
  }
  for (let i = 0; i < a.favoritePresets.length; i++) {
    if (a.favoritePresets[i] !== b.favoritePresets[i]) return false;
  }
  return true;
}

export function isValidHexColor(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(String(value || '').trim());
}

export function normalizeHexColor(value: string | undefined, fallback: string): string {
  const clean = String(value || '').trim();
  return isValidHexColor(clean) ? clean.toUpperCase() : fallback.toUpperCase();
}

export function hexToRgba(hex: string, alpha: number): string {
  const safe = isValidHexColor(hex) ? hex.trim() : DEFAULT_CUSTOM_AUDIO_PALETTE.primary;
  const r = parseInt(safe.slice(1, 3), 16);
  const g = parseInt(safe.slice(3, 5), 16);
  const b = parseInt(safe.slice(5, 7), 16);
  const clamped = Math.max(0, Math.min(1, alpha));
  return `rgba(${r}, ${g}, ${b}, ${clamped})`;
}

export function normalizeCustomPalette(
  raw?: Partial<CustomAudioPalette> | null
): CustomAudioPalette {
  const nameClean = String(raw?.name || '').trim().slice(0, 28);
  return {
    name: nameClean || DEFAULT_CUSTOM_AUDIO_PALETTE.name,
    primary: normalizeHexColor(raw?.primary, DEFAULT_CUSTOM_AUDIO_PALETTE.primary),
    highlight: normalizeHexColor(raw?.highlight, DEFAULT_CUSTOM_AUDIO_PALETTE.highlight),
    accent: normalizeHexColor(raw?.accent, DEFAULT_CUSTOM_AUDIO_PALETTE.accent),
  };
}

export function buildCustomAestheticCssVars(
  palette: CustomAudioPalette
): Record<string, string> {
  const p = normalizeCustomPalette(palette);
  return {
    '--ae-accent': hexToRgba(p.primary, 0.85),
    '--ae-border-active': hexToRgba(p.primary, 0.72),
    '--ae-capsule-bg-a': hexToRgba(p.primary, 0.24),
    '--ae-capsule-border-a': hexToRgba(p.primary, 0.48),
    '--ae-capsule-bg-b': hexToRgba(p.accent, 0.22),
    '--ae-capsule-border-b': hexToRgba(p.accent, 0.48),
    '--ae-inset-a': hexToRgba(p.highlight, 0.16),
    '--ae-inset-b': hexToRgba(p.accent, 0.16),
    '--ae-loading-bar': hexToRgba(p.highlight, 0.78),
    '--ae-bar-grad': `linear-gradient(to top, ${p.primary} 0%, ${p.highlight} 48%, ${p.accent} 100%)`,
    '--ae-halo-grad': `linear-gradient(110deg, ${hexToRgba(p.primary, 0.48)} 0%, ${hexToRgba(p.highlight, 0.3)} 38%, ${hexToRgba(p.accent, 0.4)} 72%, ${hexToRgba(p.primary, 0.44)} 100%)`,
    '--ae-border-hover': hexToRgba(p.highlight, 0.56),
    '--ae-wave-border-hover': hexToRgba(p.accent, 0.64),
    '--ae-glow-primary': hexToRgba(p.primary, 0.36),
    '--ae-glow-secondary': hexToRgba(p.accent, 0.24),
    '--ae-ring-primary': hexToRgba(p.highlight, 0.76),
    '--ae-ring-secondary': hexToRgba(p.accent, 0.7),
    '--ae-ring-glow-primary': hexToRgba(p.primary, 0.38),
    '--ae-ring-glow-secondary': hexToRgba(p.accent, 0.32),
    '--ae-core-grad': `linear-gradient(to top right, ${p.highlight}, ${p.accent})`,
    '--ae-play-active-bg': p.primary,
    '--ae-play-active-border': hexToRgba(p.highlight, 0.74),
    '--swatch-glow-a': hexToRgba(p.primary, 0.58),
    '--swatch-glow-b': hexToRgba(p.accent, 0.36),
  };
}

export function buildCustomPresetMeta(palette: CustomAudioPalette): AudioAestheticPreset {
  const safe = normalizeCustomPalette(palette);
  return {
    id: 'custom',
    label: safe.name,
    shortLabel: 'Custom',
    mood: 'Your bespoke studio palette',
    acousticCharacter: 'User-tuned studio balance paired to your voice choice',
    visualCharacter: 'Bespoke primary, highlight, and accent waveform spectrum',
    originBadges: ['Custom', 'Studio'],
    badgeClass: 'border-white/25 bg-white/10 text-white/90',
    swatchClass: '',
    paletteSwatches: [safe.primary, safe.highlight, safe.accent],
    paletteHexes: [safe.primary, safe.highlight, safe.accent],
  };
}

export function resolveAestheticPreset(
  id?: string | null,
  customPalette?: CustomAudioPalette | null
): AudioAestheticPreset {
  const clean = String(id || '').trim();
  if (clean === 'custom') {
    return buildCustomPresetMeta(customPalette || DEFAULT_CUSTOM_AUDIO_PALETTE);
  }
  return AUDIO_AESTHETIC_PRESETS.find((p) => p.id === clean) || AUDIO_AESTHETIC_PRESETS[0];
}

export function getPairedAestheticForVoice(
  voiceProfileId: ReadAloudVoiceProfileId
): AudioAestheticPresetId {
  return VOICE_TO_AESTHETIC_MAP[voiceProfileId] || 'emerald_amber';
}

export function readCustomAudioPalette(): CustomAudioPalette {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_CUSTOM_AUDIO_PALETTE };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_CUSTOM_PALETTE_KEY);
    if (!raw) return { ...DEFAULT_CUSTOM_AUDIO_PALETTE };
    return normalizeCustomPalette(JSON.parse(raw) as Partial<CustomAudioPalette>);
  } catch {
    return { ...DEFAULT_CUSTOM_AUDIO_PALETTE };
  }
}

const VALID_PRESET_IDS: ReadonlySet<string> = new Set<AudioAestheticPresetId>([
  'emerald_amber',
  'noir_ivory',
  'velvet_rose',
  'cobalt_gold',
  'custom',
]);

export function normalizeFavoritePresets(raw: unknown): AudioAestheticPresetId[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<AudioAestheticPresetId>();
  const out: AudioAestheticPresetId[] = [];
  for (const item of raw) {
    const clean = String(item || '').trim();
    if (VALID_PRESET_IDS.has(clean)) {
      const id = clean as AudioAestheticPresetId;
      if (!seen.has(id)) {
        seen.add(id);
        out.push(id);
      }
    }
  }
  return out;
}

export function readFavoritePresets(): AudioAestheticPresetId[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_FAVORITE_PRESETS_KEY);
    if (!raw) return [];
    return normalizeFavoritePresets(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function readAcousticEq(): AcousticHarmonicEq {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_ACOUSTIC_EQ };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_ACOUSTIC_EQ_KEY);
    if (!raw) return { ...DEFAULT_ACOUSTIC_EQ };
    return normalizeAcousticEq(JSON.parse(raw) as Partial<AcousticHarmonicEq>);
  } catch {
    return { ...DEFAULT_ACOUSTIC_EQ };
  }
}

export function readAudioUiPreferences(): AudioUiPreferences {
  if (typeof window === 'undefined') {
    return {
      aestheticPreset: 'emerald_amber',
      visualizerMode: 'waveform',
      motionMode: 'live',
      linkVoiceToAesthetic: false,
      customPalette: { ...DEFAULT_CUSTOM_AUDIO_PALETTE },
      favoritePresets: [],
      harmonicEq: { ...DEFAULT_ACOUSTIC_EQ },
    };
  }
  try {
    const rawPreset = window.localStorage.getItem(STORAGE_AESTHETIC_PRESET_KEY);
    const rawMode = window.localStorage.getItem(STORAGE_VISUALIZER_MODE_KEY);
    const rawMotion = window.localStorage.getItem(STORAGE_MOTION_MODE_KEY);
    const rawLink = window.localStorage.getItem(STORAGE_VOICE_LINK_KEY);
    const customPalette = readCustomAudioPalette();
    const favoritePresets = readFavoritePresets();
    const harmonicEq = readAcousticEq();
    return {
      aestheticPreset: resolveAestheticPreset(rawPreset, customPalette).id,
      visualizerMode: rawMode === 'rings' ? 'rings' : 'waveform',
      motionMode: rawMotion === 'ambient' ? 'ambient' : 'live',
      linkVoiceToAesthetic: rawLink === 'true',
      customPalette,
      favoritePresets,
      harmonicEq,
    };
  } catch {
    return {
      aestheticPreset: 'emerald_amber',
      visualizerMode: 'waveform',
      motionMode: 'live',
      linkVoiceToAesthetic: false,
      customPalette: { ...DEFAULT_CUSTOM_AUDIO_PALETTE },
      favoritePresets: [],
      harmonicEq: { ...DEFAULT_ACOUSTIC_EQ },
    };
  }
}

export function writeAudioUiPreferences(patch: Partial<AudioUiPreferences>): AudioUiPreferences {
  const current = readAudioUiPreferences();
  const nextCustom =
    patch.customPalette !== undefined
      ? normalizeCustomPalette(patch.customPalette)
      : current.customPalette;
  const nextFavorites =
    patch.favoritePresets !== undefined
      ? normalizeFavoritePresets(patch.favoritePresets)
      : current.favoritePresets;
  const nextEq =
    patch.harmonicEq !== undefined
      ? normalizeAcousticEq(patch.harmonicEq)
      : current.harmonicEq;
  const next: AudioUiPreferences = {
    ...current,
    ...patch,
    customPalette: nextCustom,
    favoritePresets: nextFavorites,
    harmonicEq: nextEq,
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
      if (patch.customPalette !== undefined) {
        window.localStorage.setItem(STORAGE_CUSTOM_PALETTE_KEY, JSON.stringify(next.customPalette));
      }
      if (patch.favoritePresets !== undefined) {
        window.localStorage.setItem(
          STORAGE_FAVORITE_PRESETS_KEY,
          JSON.stringify(next.favoritePresets)
        );
      }
      if (patch.harmonicEq !== undefined) {
        window.localStorage.setItem(STORAGE_ACOUSTIC_EQ_KEY, JSON.stringify(next.harmonicEq));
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

export const PRESET_PALETTE_HEX_MAP: Readonly<
  Record<Exclude<AudioAestheticPresetId, 'custom'>, readonly [string, string, string]>
> = {
  emerald_amber: ['#0D7A53', '#6EE7B7', '#F59E0B'],
  noir_ivory: ['#78716C', '#D6D3D1', '#FAFAF9'],
  velvet_rose: ['#6B2F50', '#E598B4', '#FBCFE8'],
  cobalt_gold: ['#1D4ED8', '#93C5FD', '#F59E0B'],
};

export interface AudioConfigExport {
  schema: 'mimi.audio-aesthetic.v1';
  preset: {
    id: AudioAestheticPresetId;
    label: string;
    mood: string;
    originBadges: readonly [string, string];
    colors: {
      primary: string;
      highlight: string;
      accent: string;
    };
  };
  waveform: {
    visualizerMode: VisualizerMode;
    motionMode: VisualizerMotionMode;
    linkVoiceToAesthetic: boolean;
    harmonicEq?: AcousticHarmonicEq;
  };
}

export function getPresetPaletteHexes(
  id: AudioAestheticPresetId,
  customPalette?: CustomAudioPalette | null
): readonly [string, string, string] {
  if (id === 'custom') {
    const safe = normalizeCustomPalette(customPalette);
    return [safe.primary, safe.highlight, safe.accent];
  }
  return PRESET_PALETTE_HEX_MAP[id] || PRESET_PALETTE_HEX_MAP.emerald_amber;
}

export function buildAudioConfigExportJson(
  prefs: Pick<
    AudioUiPreferences,
    'aestheticPreset' | 'visualizerMode' | 'motionMode' | 'linkVoiceToAesthetic'
  > & {
    customPalette?: CustomAudioPalette | null;
    harmonicEq?: Partial<AcousticHarmonicEq> | null;
  }
): string {
  const preset = resolveAestheticPreset(prefs.aestheticPreset, prefs.customPalette);
  const [primary, highlight, accent] = getPresetPaletteHexes(preset.id, prefs.customPalette);
  const eq = prefs.harmonicEq ? normalizeAcousticEq(prefs.harmonicEq) : undefined;
  const payload: AudioConfigExport = {
    schema: 'mimi.audio-aesthetic.v1',
    preset: {
      id: preset.id,
      label: preset.label,
      mood: preset.mood,
      originBadges: preset.originBadges,
      colors: { primary, highlight, accent },
    },
    waveform: {
      visualizerMode: prefs.visualizerMode,
      motionMode: prefs.motionMode,
      linkVoiceToAesthetic: prefs.linkVoiceToAesthetic,
      ...(eq ? { harmonicEq: eq } : {}),
    },
  };
  return JSON.stringify(payload, null, 2);
}

export function filterAestheticPresets(
  presets: readonly AudioAestheticPreset[],
  query: string
): AudioAestheticPreset[] {
  const clean = String(query || '').trim().toLowerCase();
  if (!clean) return [...presets];
  const tokens = clean.split(/\s+/).filter(Boolean);
  return presets.filter((preset) => {
    const haystack = [
      preset.id,
      preset.label,
      preset.shortLabel,
      preset.mood,
      preset.acousticCharacter,
      preset.visualCharacter,
      ...preset.originBadges,
    ]
      .join(' ')
      .toLowerCase();
    return tokens.every((token) => haystack.includes(token));
  });
}

export function toggleFavoritePresetList(
  current: readonly AudioAestheticPresetId[],
  id: AudioAestheticPresetId
): AudioAestheticPresetId[] {
  const normalized = normalizeFavoritePresets(current);
  if (normalized.includes(id)) {
    return normalized.filter((item) => item !== id);
  }
  return [id, ...normalized];
}

export function sortPresetsByFavorites(
  presets: readonly AudioAestheticPreset[],
  favorites: readonly AudioAestheticPresetId[]
): AudioAestheticPreset[] {
  if (!favorites || favorites.length === 0) return [...presets];
  const orderMap = new Map<AudioAestheticPresetId, number>();
  favorites.forEach((id, idx) => {
    if (!orderMap.has(id)) orderMap.set(id, idx);
  });
  const pinned: AudioAestheticPreset[] = [];
  const rest: AudioAestheticPreset[] = [];
  for (const preset of presets) {
    if (orderMap.has(preset.id)) {
      pinned.push(preset);
    } else {
      rest.push(preset);
    }
  }
  pinned.sort((a, b) => (orderMap.get(a.id) ?? 0) - (orderMap.get(b.id) ?? 0));
  return [...pinned, ...rest];
}

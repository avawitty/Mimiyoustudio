export type SoundscapePresetId = 'brown' | 'travertine' | 'drone' | 'chamber432';

export type VisualizerProfile = 'Pulse' | 'Wave' | 'Fractal';

export const VISUALIZER_PROFILES: VisualizerProfile[] = [
  'Pulse',
  'Wave',
  'Fractal',
];

export interface SoundscapePresetMeta {
  id: SoundscapePresetId;
  label: string;
  title: string;
  artist: string;
  totalDuration: string;
  durationSeconds: number;
  subtitle: string;
  frequencyLabel: string;
}

export const SOUNDSCAPE_PRESETS: SoundscapePresetMeta[] = [
  {
    id: 'brown',
    label: 'Brown Noise',
    title: 'Warm Brown Noise (1/f² Blanket)',
    artist: 'Mimi Acoustic Lab · Studio I',
    totalDuration: '04:00',
    durationSeconds: 240,
    subtitle: 'Warm 1/f² low-pass acoustic blanket for deep editorial focus.',
    frequencyLabel: '60–240 Hz Low-Pass',
  },
  {
    id: 'travertine',
    label: 'Travertine Rain',
    title: 'Travertine Courtyard Rain',
    artist: 'Mimi Acoustic Lab · Venice Field Archive',
    totalDuration: '06:24',
    durationSeconds: 384,
    subtitle: 'Mineral courtyard rainfall with damped stone reflections.',
    frequencyLabel: '320 Hz Band-Damped',
  },
  {
    id: 'drone',
    label: 'Harmonic Drone',
    title: 'Sub-Bass Fifth Organ Drone',
    artist: 'Mimi Acoustic Lab · Monastic Harmonium',
    totalDuration: '08:12',
    durationSeconds: 492,
    subtitle: 'Continuous 110 Hz + 165 Hz fifth interval with warm sub-bass.',
    frequencyLabel: '110 Hz / 165 Hz Fifth',
  },
  {
    id: 'chamber432',
    label: '432Hz Chamber',
    title: '432Hz Sovereign Resonance',
    artist: 'Mimi Acoustic Lab · Solfeggio Chamber',
    totalDuration: '05:48',
    durationSeconds: 348,
    subtitle: 'Pure contemplative harmonic resonance with gentle LFO shimmer.',
    frequencyLabel: '216 Hz / 432 Hz Pure',
  },
];

const PRESET_STORAGE_KEY = 'mimi_soundscape_preset';
const VOLUME_STORAGE_KEY = 'mimi_soundscape_volume';
const VISUALIZER_STORAGE_KEY = 'mimi_soundscape_visualizer_profile';

export function getSavedSoundscapePreset(): SoundscapePresetId {
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(PRESET_STORAGE_KEY);
      if (
        saved === 'brown' ||
        saved === 'travertine' ||
        saved === 'drone' ||
        saved === 'chamber432'
      ) {
        return saved;
      }
    }
  } catch {}
  return 'brown';
}

export function saveSoundscapePreset(preset: SoundscapePresetId): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(PRESET_STORAGE_KEY, preset);
    }
  } catch {}
}

export function getSavedSoundscapeVolume(): number {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(VOLUME_STORAGE_KEY);
      if (raw !== null) {
        const parsed = Number(raw);
        if (!Number.isNaN(parsed) && parsed >= 0.05 && parsed <= 1) {
          return parsed;
        }
      }
    }
  } catch {}
  return 0.45;
}

export function saveSoundscapeVolume(volume: number): void {
  try {
    if (typeof localStorage !== 'undefined') {
      const clamped = Math.max(0.05, Math.min(1, volume));
      localStorage.setItem(VOLUME_STORAGE_KEY, String(clamped));
    }
  } catch {}
}

export function getSavedVisualizerProfile(): VisualizerProfile {
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(VISUALIZER_STORAGE_KEY);
      if (saved === 'Pulse' || saved === 'Wave' || saved === 'Fractal') {
        return saved;
      }
    }
  } catch {}
  return 'Pulse';
}

export function saveVisualizerProfile(profile: VisualizerProfile): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(VISUALIZER_STORAGE_KEY, profile);
    }
  } catch {}
}

export function getPresetMetadata(presetId: SoundscapePresetId): SoundscapePresetMeta {
  return (
    SOUNDSCAPE_PRESETS.find((p) => p.id === presetId) || SOUNDSCAPE_PRESETS[0]
  );
}

/**
 * Computes normalized [0.08 .. 1.0] frequency bins for a preset and phase,
 * used both to enrich Web Audio AnalyserNode readings and for deterministic testing.
 */
export function computeFrequencyBinsForPreset(
  preset: SoundscapePresetId,
  phase: number = 0,
  volume: number = 0.45,
  binCount: number = 16
): number[] {
  const bins: number[] = [];
  const gainScale = Math.max(0.25, Math.min(1, volume * 1.35));

  for (let i = 0; i < binCount; i++) {
    const normIdx = i / Math.max(1, binCount - 1);
    let base = 0.3;
    if (preset === 'brown') {
      // Strong low-frequency roll-off (1/f^2)
      base = Math.pow(1 - normIdx * 0.72, 1.8) * 0.85;
    } else if (preset === 'travertine') {
      // Mid-band rain droplets around 0.35 - 0.65
      const centerDist = Math.abs(normIdx - 0.45);
      base = Math.max(0.2, 0.82 - centerDist * 1.1);
    } else if (preset === 'drone') {
      // Fundamental + fifth harmonic peaks
      const peak1 = Math.exp(-Math.pow((normIdx - 0.18) / 0.12, 2)) * 0.9;
      const peak2 = Math.exp(-Math.pow((normIdx - 0.42) / 0.14, 2)) * 0.75;
      const peak3 = Math.exp(-Math.pow((normIdx - 0.68) / 0.16, 2)) * 0.45;
      base = Math.max(0.16, peak1 + peak2 + peak3);
    } else {
      // 432Hz harmonic triad peaks
      const h1 = Math.exp(-Math.pow((normIdx - 0.25) / 0.1, 2)) * 0.8;
      const h2 = Math.exp(-Math.pow((normIdx - 0.52) / 0.12, 2)) * 0.85;
      const h3 = Math.exp(-Math.pow((normIdx - 0.78) / 0.12, 2)) * 0.6;
      base = Math.max(0.15, h1 + h2 + h3);
    }

    const waveA = Math.sin(phase * 2.4 + i * 0.65) * 0.14;
    const waveB = Math.cos(phase * 1.7 - i * 0.4) * 0.09;
    const val = Math.max(0.08, Math.min(0.98, (base + waveA + waveB) * gainScale));
    bins.push(Number(val.toFixed(3)));
  }

  return bins;
}

/**
 * Generates seamless loopable mono PCM samples in [-1, 1] for a given preset.
 * Pure deterministic/seeded synthesis testable in Node and browser.
 */
export function synthesizePresetSamples(
  preset: SoundscapePresetId,
  sampleRate: number = 22050,
  durationSeconds: number = 4
): Float32Array {
  const totalSamples = Math.max(256, Math.floor(sampleRate * durationSeconds));
  const output = new Float32Array(totalSamples);

  let seed =
    preset === 'brown'
      ? 0x13579bdf
      : preset === 'travertine'
      ? 0x2468ace0
      : preset === 'drone'
      ? 0x369cf012
      : 0x48ae159d;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 0xffffffff) * 2 - 1;
  };

  if (preset === 'brown') {
    let lastOut = 0;
    let lp = 0;
    for (let i = 0; i < totalSamples; i++) {
      const white = nextRand();
      lastOut = (lastOut + 0.025 * white) / 1.025;
      lp = lp + 0.12 * (lastOut - lp);
      const t = i / sampleRate;
      const sub = Math.sin(2 * Math.PI * 55 * t) * 0.04;
      output[i] = Math.max(-0.95, Math.min(0.95, lp * 2.8 + sub));
    }
  } else if (preset === 'travertine') {
    let b0 = 0,
      b1 = 0,
      b2 = 0;
    for (let i = 0; i < totalSamples; i++) {
      const white = nextRand();
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      const pink = (b0 + b1 + b2 + white * 0.1848) * 0.06;
      const t = i / sampleRate;
      const mod = 0.85 + 0.15 * Math.sin(2 * Math.PI * 0.25 * t);
      output[i] = Math.max(-0.95, Math.min(0.95, pink * mod));
    }
  } else if (preset === 'drone') {
    let brown = 0;
    for (let i = 0; i < totalSamples; i++) {
      const t = i / sampleRate;
      const white = nextRand();
      brown = (brown + 0.02 * white) / 1.02;
      const lfo = 0.88 + 0.12 * Math.sin(2 * Math.PI * 0.25 * t);
      const f1 = Math.sin(2 * Math.PI * 55 * t) * 0.22;
      const f2 = Math.sin(2 * Math.PI * 110 * t) * 0.26;
      const f3 = Math.sin(2 * Math.PI * 165 * t) * 0.16;
      const f4 =
        Math.sin(2 * Math.PI * 220 * t + Math.sin(2 * Math.PI * 0.5 * t)) * 0.08;
      output[i] = Math.max(
        -0.95,
        Math.min(0.95, (f1 + f2 + f3 + f4) * lfo + brown * 0.65)
      );
    }
  } else {
    let brown = 0;
    for (let i = 0; i < totalSamples; i++) {
      const t = i / sampleRate;
      const white = nextRand();
      brown = (brown + 0.015 * white) / 1.015;
      const shimmer = 0.85 + 0.15 * Math.cos(2 * Math.PI * 0.5 * t);
      const s108 = Math.sin(2 * Math.PI * 108 * t) * 0.24;
      const s216 = Math.sin(2 * Math.PI * 216 * t) * 0.28;
      const s324 = Math.sin(2 * Math.PI * 324 * t) * 0.12;
      const s432 = Math.sin(2 * Math.PI * 432 * t) * 0.11 * shimmer;
      output[i] = Math.max(
        -0.95,
        Math.min(0.95, s108 + s216 + s324 + s432 + brown * 0.4)
      );
    }
  }

  const fadeLen = Math.min(1024, Math.floor(totalSamples / 8));
  for (let i = 0; i < fadeLen; i++) {
    const alpha = i / fadeLen;
    const endIdx = totalSamples - fadeLen + i;
    const blended = output[i] * alpha + output[endIdx] * (1 - alpha);
    output[i] = blended;
    output[endIdx] = blended;
  }

  return output;
}

/**
 * Encodes Float32Array mono samples into a valid 16-bit PCM WAV Uint8Array.
 */
export function encodeMonoWavBytes(
  samples: Float32Array,
  sampleRate: number = 22050
): Uint8Array {
  const numSamples = samples.length;
  const dataByteLength = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(36, 'data');
  view.setUint32(40, dataByteLength, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  return new Uint8Array(buffer);
}

/**
 * AudioSessionController / SoundscapeController singleton managing playback,
 * real-time frequency analysis (AnalyserNode), track metadata, visualization profiles,
 * and transport controls (Play / Pause / Skip Next / Skip Previous).
 */
export class AudioSessionController {
  private audioCtx: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private analyserNode: AnalyserNode | null = null;
  private analyserData: Uint8Array<ArrayBuffer> | null = null;
  private sourceNode: AudioBufferSourceNode | null = null;
  private htmlAudio: HTMLAudioElement | null = null;
  private wavUrlCache = new Map<SoundscapePresetId, string>();
  private currentPreset: SoundscapePresetId = getSavedSoundscapePreset();
  private currentVolume: number = getSavedSoundscapeVolume();
  private visualizerProfile: VisualizerProfile = getSavedVisualizerProfile();
  private isPlaying: boolean = false;
  private unlockBound: boolean = false;

  public getState() {
    const track = getPresetMetadata(this.currentPreset);
    return {
      isPlaying: this.isPlaying,
      preset: this.currentPreset,
      volume: this.currentVolume,
      visualizerProfile: this.visualizerProfile,
      track,
      audioContextState: this.audioCtx?.state || 'uninitialized',
    };
  }

  public getCurrentTrackMeta(): SoundscapePresetMeta {
    return getPresetMetadata(this.currentPreset);
  }

  public getVisualizerProfile(): VisualizerProfile {
    return this.visualizerProfile;
  }

  public setVisualizerProfile(profile: VisualizerProfile): void {
    this.visualizerProfile = profile;
    saveVisualizerProfile(profile);
    this.notifyListeners();
  }

  /**
   * Returns `binCount` normalized frequency values in [0.05 .. 1.0].
   * Reads from Web Audio AnalyserNode when running, blended with harmonic envelope.
   */
  public getFrequencyBins(binCount: number = 16, phase: number = Date.now() / 1000): number[] {
    if (!this.isPlaying) {
      return Array.from({ length: binCount }, () => 0.08);
    }

    const baseBins = computeFrequencyBinsForPreset(
      this.currentPreset,
      phase,
      this.currentVolume,
      binCount
    );

    if (
      this.analyserNode &&
      this.analyserData &&
      this.audioCtx &&
      this.audioCtx.state === 'running'
    ) {
      try {
        this.analyserNode.getByteFrequencyData(this.analyserData);
        const rawLen = this.analyserData.length;
        return baseBins.map((syntheticVal, idx) => {
          const sampleIdx = Math.min(
            rawLen - 1,
            Math.floor((idx / binCount) * (rawLen * 0.65))
          );
          const liveNorm = this.analyserData![sampleIdx] / 255;
          const blended = liveNorm > 0.02 ? liveNorm * 0.55 + syntheticVal * 0.45 : syntheticVal;
          return Number(Math.max(0.08, Math.min(0.98, blended)).toFixed(3));
        });
      } catch {}
    }

    return baseBins;
  }

  private getOrCreateWavUrl(preset: SoundscapePresetId): string | null {
    if (typeof URL === 'undefined' || typeof Blob === 'undefined') return null;
    if (this.wavUrlCache.has(preset)) {
      return this.wavUrlCache.get(preset)!;
    }
    const samples = synthesizePresetSamples(preset, 22050, 4);
    const wavBytes = encodeMonoWavBytes(samples, 22050);
    const blob = new Blob([wavBytes.buffer as ArrayBuffer], { type: 'audio/wav' });
    const url = URL.createObjectURL(blob);
    this.wavUrlCache.set(preset, url);
    return url;
  }

  public start(preset?: SoundscapePresetId, volume?: number): void {
    if (preset) {
      this.currentPreset = preset;
      saveSoundscapePreset(preset);
    }
    if (typeof volume === 'number') {
      this.currentVolume = Math.max(0.05, Math.min(1, volume));
      saveSoundscapeVolume(this.currentVolume);
    }

    this.isPlaying = true;
    if (typeof window === 'undefined') {
      this.notifyListeners();
      return;
    }

    let webAudioRunning = false;

    try {
      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;

      if (AudioContextClass) {
        if (!this.audioCtx) {
          this.audioCtx = new AudioContextClass();
        }
        if (this.audioCtx.state === 'suspended') {
          this.audioCtx.resume().catch(() => {});
        }

        const ctx = this.audioCtx;
        const sampleRate = ctx.sampleRate || 44100;
        const samples = synthesizePresetSamples(this.currentPreset, sampleRate, 4);
        const audioBuffer = ctx.createBuffer(1, samples.length, sampleRate);
        audioBuffer.getChannelData(0).set(samples);

        if (this.sourceNode) {
          try {
            this.sourceNode.stop();
            this.sourceNode.disconnect();
          } catch {}
          this.sourceNode = null;
        }

        const source = ctx.createBufferSource();
        source.buffer = audioBuffer;
        source.loop = true;

        if (!this.analyserNode) {
          this.analyserNode = ctx.createAnalyser();
          this.analyserNode.fftSize = 64;
          this.analyserNode.smoothingTimeConstant = 0.78;
          this.analyserData = new Uint8Array(this.analyserNode.frequencyBinCount);
        }

        if (!this.gainNode) {
          this.gainNode = ctx.createGain();
          this.gainNode.connect(ctx.destination);
        }
        this.gainNode.gain.setValueAtTime(this.currentVolume, ctx.currentTime);

        source.connect(this.analyserNode);
        this.analyserNode.connect(this.gainNode);
        source.start(0);
        this.sourceNode = source;
        webAudioRunning = ctx.state === 'running';
      }
    } catch (err) {
      console.warn('Soundscape Web Audio error, using WAV media channel:', err);
    }

    try {
      const wavUrl = this.getOrCreateWavUrl(this.currentPreset);
      if (wavUrl && typeof Audio !== 'undefined') {
        if (!this.htmlAudio) {
          this.htmlAudio = new Audio();
          this.htmlAudio.loop = true;
          this.htmlAudio.preload = 'auto';
        }
        if (this.htmlAudio.src !== wavUrl) {
          this.htmlAudio.src = wavUrl;
        }
        this.htmlAudio.volume = webAudioRunning
          ? Math.min(0.25, this.currentVolume * 0.4)
          : this.currentVolume;
        const playPromise = this.htmlAudio.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {
            this.registerGestureUnlock();
          });
        }
      }
    } catch {}

    if (!webAudioRunning) {
      this.registerGestureUnlock();
    }

    this.notifyListeners();
  }

  public play(preset?: SoundscapePresetId): void {
    this.start(preset, this.currentVolume);
  }

  public stop(): void {
    this.isPlaying = false;
    try {
      if (this.sourceNode) {
        this.sourceNode.stop();
        this.sourceNode.disconnect();
        this.sourceNode = null;
      }
    } catch {}
    try {
      if (this.audioCtx && this.audioCtx.state === 'running') {
        this.audioCtx.suspend().catch(() => {});
      }
    } catch {}
    try {
      if (this.htmlAudio) {
        this.htmlAudio.pause();
        this.htmlAudio.currentTime = 0;
      }
    } catch {}
    this.notifyListeners();
  }

  public pause(): void {
    this.stop();
  }

  public togglePlayPause(): boolean {
    if (this.isPlaying) {
      this.pause();
      return false;
    } else {
      this.play();
      return true;
    }
  }

  public skipNext(): SoundscapePresetMeta {
    const idx = SOUNDSCAPE_PRESETS.findIndex((p) => p.id === this.currentPreset);
    const nextIdx = (idx + 1) % SOUNDSCAPE_PRESETS.length;
    const nextPreset = SOUNDSCAPE_PRESETS[nextIdx];
    this.setPreset(nextPreset.id);
    return nextPreset;
  }

  public skipPrevious(): SoundscapePresetMeta {
    const idx = SOUNDSCAPE_PRESETS.findIndex((p) => p.id === this.currentPreset);
    const prevIdx =
      (idx - 1 + SOUNDSCAPE_PRESETS.length) % SOUNDSCAPE_PRESETS.length;
    const prevPreset = SOUNDSCAPE_PRESETS[prevIdx];
    this.setPreset(prevPreset.id);
    return prevPreset;
  }

  public setVolume(volume: number): void {
    const clamped = Math.max(0.05, Math.min(1, volume));
    this.currentVolume = clamped;
    saveSoundscapeVolume(clamped);
    try {
      if (this.gainNode && this.audioCtx) {
        this.gainNode.gain.setValueAtTime(clamped, this.audioCtx.currentTime);
      }
      if (this.htmlAudio) {
        const webAudioRunning = this.audioCtx?.state === 'running';
        this.htmlAudio.volume = webAudioRunning
          ? Math.min(0.25, clamped * 0.4)
          : clamped;
      }
    } catch {}
    this.notifyListeners();
  }

  public setPreset(preset: SoundscapePresetId): void {
    this.currentPreset = preset;
    saveSoundscapePreset(preset);
    if (this.isPlaying) {
      this.start(preset, this.currentVolume);
    } else {
      this.notifyListeners();
    }
  }

  private registerGestureUnlock(): void {
    if (this.unlockBound || typeof window === 'undefined') return;
    this.unlockBound = true;
    const unlock = () => {
      if (!this.isPlaying) {
        cleanup();
        return;
      }
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        this.audioCtx.resume().catch(() => {});
      }
      if (this.htmlAudio && this.htmlAudio.paused) {
        this.htmlAudio.play().catch(() => {});
      }
      cleanup();
    };
    const cleanup = () => {
      this.unlockBound = false;
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('touchstart', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  private notifyListeners(): void {
    try {
      if (
        typeof window !== 'undefined' &&
        typeof window.dispatchEvent === 'function'
      ) {
        window.dispatchEvent(
          new CustomEvent('mimi:soundscape-state-changed', {
            detail: this.getState(),
          })
        );
      }
    } catch {}
  }
}

export const soundscapeEngine = new AudioSessionController();
export const audioSessionController = soundscapeEngine;

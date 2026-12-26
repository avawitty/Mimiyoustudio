import { useEffect, useRef, useState } from 'react';
import {
  computeHarmonicEqMultipliers,
  normalizeAcousticEq,
  type AcousticHarmonicEq,
  type VisualizerMotionMode,
} from './audioAesthetics';

export interface LiveAudioSpectrum {
  /** Normalized 7-band energy values in [0.18, 1.0]. */
  bands: number[];
  /** Overall normalized RMS amplitude in [0, 1]. */
  energy: number;
  /** True only when live Web Audio analyser frames are actively flowing. */
  isLiveActive: boolean;
}

const DEFAULT_BANDS = [0.28, 0.36, 0.42, 0.46, 0.4, 0.34, 0.26];

interface EqFilterChain {
  lowShelf: BiquadFilterNode;
  midPeak: BiquadFilterNode;
  highShelf: BiquadFilterNode;
}

function createEqFilterChain(ctx: AudioContext, eq?: AcousticHarmonicEq | null): EqFilterChain {
  const safe = normalizeAcousticEq(eq);
  const lowShelf = ctx.createBiquadFilter();
  lowShelf.type = 'lowshelf';
  lowShelf.frequency.value = 220;
  lowShelf.gain.value = safe.low;

  const midPeak = ctx.createBiquadFilter();
  midPeak.type = 'peaking';
  midPeak.frequency.value = 1100;
  midPeak.Q.value = 1.1;
  midPeak.gain.value = safe.mid;

  const highShelf = ctx.createBiquadFilter();
  highShelf.type = 'highshelf';
  highShelf.frequency.value = 3200;
  highShelf.gain.value = safe.high;

  lowShelf.connect(midPeak);
  midPeak.connect(highShelf);
  return { lowShelf, midPeak, highShelf };
}

function applyEqFilterGains(
  ctx: AudioContext | null,
  chain: EqFilterChain | null,
  eq?: AcousticHarmonicEq | null
): void {
  if (!ctx || !chain || ctx.state === 'closed') return;
  const safe = normalizeAcousticEq(eq);
  const now = ctx.currentTime;
  try {
    chain.lowShelf.gain.setTargetAtTime(safe.low, now, 0.04);
    chain.midPeak.gain.setTargetAtTime(safe.mid, now, 0.04);
    chain.highShelf.gain.setTargetAtTime(safe.high, now, 0.04);
  } catch {
    // Ignore automation errors on teardown
  }
}

interface MediaGraph {
  ctx: AudioContext;
  analyser: AnalyserNode;
  source: MediaElementAudioSourceNode;
  eqChain: EqFilterChain;
  data: Uint8Array<ArrayBuffer>;
}

const elementGraphMap = new WeakMap<HTMLAudioElement, MediaGraph>();

function getOrCreateMediaGraph(
  audioEl: HTMLAudioElement,
  eq?: AcousticHarmonicEq | null
): MediaGraph | null {
  const existing = elementGraphMap.get(audioEl);
  if (existing) {
    applyEqFilterGains(existing.ctx, existing.eqChain, eq);
    return existing;
  }

  const AudioCtx =
    typeof window !== 'undefined'
      ? window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      : undefined;
  if (!AudioCtx) return null;

  try {
    const ctx = new AudioCtx();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 64;
    analyser.smoothingTimeConstant = 0.72;
    const eqChain = createEqFilterChain(ctx, eq);
    const source = ctx.createMediaElementSource(audioEl);
    source.connect(eqChain.lowShelf);
    eqChain.highShelf.connect(analyser);
    analyser.connect(ctx.destination);
    const data = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
    const graph: MediaGraph = { ctx, analyser, source, eqChain, data };
    elementGraphMap.set(audioEl, graph);
    return graph;
  } catch {
    return null;
  }
}

const SPECTRUM_BIN_RANGES: ReadonlyArray<readonly [number, number]> = [
  [0, 2],
  [2, 4],
  [4, 7],
  [7, 11],
  [11, 16],
  [16, 22],
  [22, 30],
];

/**
 * Maps raw FFT frequency bins (0..255) into 7 smoothed normalized band levels
 * in [0.2, 1.0] plus overall RMS energy in [0, 1].
 */
export function computeSpectrumBandsFromBins(
  bins: ArrayLike<number>,
  prevBands: readonly number[],
  harmonicEq?: Partial<AcousticHarmonicEq> | null
): { bands: number[]; energy: number } {
  const eqMultipliers = harmonicEq ? computeHarmonicEqMultipliers(harmonicEq) : null;
  let sumEnergy = 0;
  const bands = SPECTRUM_BIN_RANGES.map(([start, end], idx) => {
    let total = 0;
    let count = 0;
    const upper = Math.min(end, bins.length);
    for (let i = start; i < upper; i++) {
      total += bins[i] || 0;
      count++;
    }
    const raw = count > 0 ? total / (count * 255) : 0;
    const eqGain = eqMultipliers ? eqMultipliers[idx] : 1;
    // Gentle boost so quiet spoken syllables still animate expressively
    const boosted = Math.min(1, Math.max(0.2, Math.pow(raw, 0.72) * 1.15 * eqGain));
    const prev = prevBands[idx] ?? DEFAULT_BANDS[idx] ?? 0.3;
    const smoothed = prev * 0.42 + boosted * 0.58;
    sumEnergy += Math.min(1, raw * eqGain);
    return smoothed;
  });
  const energy = Math.min(1, (sumEnergy / SPECTRUM_BIN_RANGES.length) * 1.4);
  return { bands, energy };
}

/**
 * Safely samples real-time 7-band frequency levels from an active HTMLAudioElement
 * using Web Audio API AnalyserNode. Automatically falls back to idle/CSS ambient motion
 * when motionMode === 'ambient', browser speech synthesis is used, or Web Audio is blocked.
 */
export function useLiveAudioSpectrum(
  audioElement: HTMLAudioElement | null,
  isPlaying: boolean,
  motionMode: VisualizerMotionMode,
  harmonicEq?: AcousticHarmonicEq | null
): LiveAudioSpectrum {
  const [spectrum, setSpectrum] = useState<LiveAudioSpectrum>({
    bands: DEFAULT_BANDS,
    energy: 0,
    isLiveActive: false,
  });
  const smoothBandsRef = useRef<number[]>([...DEFAULT_BANDS]);
  const eqRef = useRef<AcousticHarmonicEq | null>(harmonicEq ?? null);
  eqRef.current = harmonicEq ?? null;

  useEffect(() => {
    if (!audioElement) return;
    const existing = elementGraphMap.get(audioElement);
    if (existing) {
      applyEqFilterGains(existing.ctx, existing.eqChain, harmonicEq);
    }
  }, [audioElement, harmonicEq?.low, harmonicEq?.mid, harmonicEq?.high]);

  useEffect(() => {
    if (!isPlaying || motionMode !== 'live' || !audioElement) {
      setSpectrum((prev) =>
        prev.isLiveActive || prev.energy !== 0
          ? { bands: DEFAULT_BANDS, energy: 0, isLiveActive: false }
          : prev
      );
      return;
    }

    const graph = getOrCreateMediaGraph(audioElement, eqRef.current);
    if (!graph) {
      setSpectrum((prev) => (prev.isLiveActive ? { ...prev, isLiveActive: false } : prev));
      return;
    }

    if (graph.ctx.state === 'suspended') {
      void graph.ctx.resume().catch(() => {});
    }

    let rafId = 0;
    let lastEmitMs = 0;
    let cancelled = false;

    const tick = (now: number) => {
      if (cancelled) return;
      rafId = window.requestAnimationFrame(tick);
      if (now - lastEmitMs < 55) return; // ~18fps smooth & battery-friendly
      lastEmitMs = now;

      if (graph.ctx.state !== 'running' || audioElement.paused || audioElement.ended) {
        return;
      }

      graph.analyser.getByteFrequencyData(graph.data);
      const { bands: nextBands, energy } = computeSpectrumBandsFromBins(
        graph.data,
        smoothBandsRef.current,
        eqRef.current
      );
      smoothBandsRef.current = nextBands;
      setSpectrum({
        bands: nextBands,
        energy,
        isLiveActive: true,
      });
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
    };
  }, [audioElement, isPlaying, motionMode]);

  return spectrum;
}

export interface SpectrumTestSignalResult {
  spectrum: LiveAudioSpectrum;
  isUsingWebAudio: boolean;
}

/**
 * Generates a gentle, subtle evolving harmonic test tone routed through a real
 * Web Audio AnalyserNode so users can preview the active waveform or ring
 * configuration in real time (even when muted). Falls back gracefully to
 * ambient mode if motionMode === 'ambient' or Web Audio is unavailable.
 */
export function useSpectrumTestSignal(
  isRunning: boolean,
  motionMode: VisualizerMotionMode,
  muted: boolean,
  harmonicEq?: AcousticHarmonicEq | null
): SpectrumTestSignalResult {
  const [spectrum, setSpectrum] = useState<LiveAudioSpectrum>({
    bands: DEFAULT_BANDS,
    energy: 0,
    isLiveActive: false,
  });
  const [isUsingWebAudio, setIsUsingWebAudio] = useState(false);
  const smoothBandsRef = useRef<number[]>([...DEFAULT_BANDS]);
  const mutedRef = useRef(muted);
  const eqRef = useRef<AcousticHarmonicEq | null>(harmonicEq ?? null);
  const outputGainRef = useRef<GainNode | null>(null);
  const eqChainRef = useRef<EqFilterChain | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);

  mutedRef.current = muted;
  eqRef.current = harmonicEq ?? null;

  useEffect(() => {
    const out = outputGainRef.current;
    const ctx = ctxRef.current;
    if (!out || !ctx || ctx.state === 'closed') return;
    try {
      out.gain.cancelScheduledValues(ctx.currentTime);
      out.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.03);
    } catch {
      // Ignore audio automation errors
    }
  }, [muted]);

  useEffect(() => {
    applyEqFilterGains(ctxRef.current, eqChainRef.current, harmonicEq);
  }, [harmonicEq?.low, harmonicEq?.mid, harmonicEq?.high]);

  useEffect(() => {
    if (!isRunning || motionMode !== 'live') {
      smoothBandsRef.current = [...DEFAULT_BANDS];
      setIsUsingWebAudio(false);
      setSpectrum((prev) =>
        prev.isLiveActive || prev.energy !== 0
          ? { bands: DEFAULT_BANDS, energy: 0, isLiveActive: false }
          : prev
      );
      return;
    }

    const AudioCtx =
      typeof window !== 'undefined'
        ? window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        : undefined;
    if (!AudioCtx) {
      setIsUsingWebAudio(false);
      return;
    }

    let ctx: AudioContext | null = null;
    let rafId = 0;
    let pulseTimer = 0;
    let cancelled = false;
    const oscillators: OscillatorNode[] = [];

    try {
      ctx = new AudioCtx();
      ctxRef.current = ctx;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.72;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1400;
      filter.Q.value = 1.6;

      const masterGain = ctx.createGain();
      masterGain.gain.value = 0.001;

      const outputGain = ctx.createGain();
      outputGain.gain.value = mutedRef.current ? 0 : 1;
      outputGainRef.current = outputGain;

      // Subtle warm three-voice harmonic bed (root, fifth, shimmer harmonic)
      const voices: ReadonlyArray<{ freq: number; type: OscillatorType; gain: number }> = [
        { freq: 196, type: 'sine', gain: 0.45 },
        { freq: 293.66, type: 'triangle', gain: 0.25 },
        { freq: 523.25, type: 'sine', gain: 0.16 },
      ];

      const now = ctx.currentTime;
      voices.forEach(({ freq, type, gain }) => {
        if (!ctx) return;
        const osc = ctx.createOscillator();
        const vGain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        vGain.gain.value = gain;
        osc.connect(vGain);
        vGain.connect(filter);
        osc.start(now);
        oscillators.push(osc);
      });

      const eqChain = createEqFilterChain(ctx, eqRef.current);
      eqChainRef.current = eqChain;

      filter.connect(eqChain.lowShelf);
      eqChain.highShelf.connect(masterGain);
      masterGain.connect(analyser);
      // Output gain lets user mute audio while keeping real FFT bins flowing
      masterGain.connect(outputGain);
      outputGain.connect(ctx.destination);

      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }

      // Evolving musical cadence so low, mid, and high frequency bands visibly pulse
      const chords: ReadonlyArray<readonly [number, number, number, number]> = [
        [174.61, 261.63, 493.88, 920],
        [220.0, 329.63, 659.25, 1650],
        [261.63, 392.0, 783.99, 2300],
        [196.0, 293.66, 587.33, 1320],
      ];
      let step = 0;
      const schedulePulse = () => {
        if (cancelled || !ctx || ctx.state === 'closed') return;
        const t = ctx.currentTime;
        const [f0, f1, f2, cutoff] = chords[step % chords.length];
        step += 1;
        try {
          oscillators[0]?.frequency.setTargetAtTime(f0, t, 0.12);
          oscillators[1]?.frequency.setTargetAtTime(f1, t, 0.14);
          oscillators[2]?.frequency.setTargetAtTime(f2, t, 0.1);
          filter.frequency.setTargetAtTime(cutoff, t, 0.18);
          masterGain.gain.cancelScheduledValues(t);
          masterGain.gain.setValueAtTime(Math.max(0.001, masterGain.gain.value), t);
          masterGain.gain.linearRampToValueAtTime(0.075, t + 0.16);
          masterGain.gain.exponentialRampToValueAtTime(0.018, t + 0.62);
        } catch {
          // Ignore automation errors on teardown
        }
      };

      schedulePulse();
      pulseTimer = window.setInterval(schedulePulse, 680);

      const data = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      let lastEmitMs = 0;
      setIsUsingWebAudio(true);

      const tick = (frameNow: number) => {
        if (cancelled || !ctx) return;
        rafId = window.requestAnimationFrame(tick);
        if (frameNow - lastEmitMs < 55) return;
        lastEmitMs = frameNow;
        if (ctx.state !== 'running') return;
        analyser.getByteFrequencyData(data);
        const { bands: nextBands, energy } = computeSpectrumBandsFromBins(
          data,
          smoothBandsRef.current,
          eqRef.current
        );
        smoothBandsRef.current = nextBands;
        setSpectrum({
          bands: nextBands,
          energy,
          isLiveActive: true,
        });
      };

      rafId = window.requestAnimationFrame(tick);
    } catch {
      setIsUsingWebAudio(false);
    }

    return () => {
      cancelled = true;
      if (pulseTimer) window.clearInterval(pulseTimer);
      if (rafId) window.cancelAnimationFrame(rafId);
      oscillators.forEach((osc) => {
        try {
          osc.stop();
          osc.disconnect();
        } catch {
          // Ignore stop errors
        }
      });
      outputGainRef.current = null;
      eqChainRef.current = null;
      const toClose = ctx;
      ctxRef.current = null;
      if (toClose && toClose.state !== 'closed') {
        void toClose.close().catch(() => {});
      }
      setIsUsingWebAudio(false);
    };
  }, [isRunning, motionMode]);

  return { spectrum, isUsingWebAudio };
}

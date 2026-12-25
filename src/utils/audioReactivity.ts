import { useEffect, useRef, useState } from 'react';
import type { VisualizerMotionMode } from './audioAesthetics';

export interface LiveAudioSpectrum {
  /** Normalized 7-band energy values in [0.18, 1.0]. */
  bands: number[];
  /** Overall normalized RMS amplitude in [0, 1]. */
  energy: number;
  /** True only when live Web Audio analyser frames are actively flowing. */
  isLiveActive: boolean;
}

const DEFAULT_BANDS = [0.28, 0.36, 0.42, 0.46, 0.4, 0.34, 0.26];

interface MediaGraph {
  ctx: AudioContext;
  analyser: AnalyserNode;
  source: MediaElementAudioSourceNode;
  data: Uint8Array<ArrayBuffer>;
}

const elementGraphMap = new WeakMap<HTMLAudioElement, MediaGraph>();

function getOrCreateMediaGraph(audioEl: HTMLAudioElement): MediaGraph | null {
  const existing = elementGraphMap.get(audioEl);
  if (existing) return existing;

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
    const source = ctx.createMediaElementSource(audioEl);
    source.connect(analyser);
    analyser.connect(ctx.destination);
    const data = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
    const graph: MediaGraph = { ctx, analyser, source, data };
    elementGraphMap.set(audioEl, graph);
    return graph;
  } catch {
    return null;
  }
}

/**
 * Safely samples real-time 7-band frequency levels from an active HTMLAudioElement
 * using Web Audio API AnalyserNode. Automatically falls back to idle/CSS ambient motion
 * when motionMode === 'ambient', browser speech synthesis is used, or Web Audio is blocked.
 */
export function useLiveAudioSpectrum(
  audioElement: HTMLAudioElement | null,
  isPlaying: boolean,
  motionMode: VisualizerMotionMode
): LiveAudioSpectrum {
  const [spectrum, setSpectrum] = useState<LiveAudioSpectrum>({
    bands: DEFAULT_BANDS,
    energy: 0,
    isLiveActive: false,
  });
  const smoothBandsRef = useRef<number[]>([...DEFAULT_BANDS]);

  useEffect(() => {
    if (!isPlaying || motionMode !== 'live' || !audioElement) {
      setSpectrum((prev) =>
        prev.isLiveActive || prev.energy !== 0
          ? { bands: DEFAULT_BANDS, energy: 0, isLiveActive: false }
          : prev
      );
      return;
    }

    const graph = getOrCreateMediaGraph(audioElement);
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
    const binRanges: ReadonlyArray<readonly [number, number]> = [
      [0, 2],
      [2, 4],
      [4, 7],
      [7, 11],
      [11, 16],
      [16, 22],
      [22, 30],
    ];

    const tick = (now: number) => {
      if (cancelled) return;
      rafId = window.requestAnimationFrame(tick);
      if (now - lastEmitMs < 55) return; // ~18fps smooth & battery-friendly
      lastEmitMs = now;

      if (graph.ctx.state !== 'running' || audioElement.paused || audioElement.ended) {
        return;
      }

      graph.analyser.getByteFrequencyData(graph.data);
      let sumEnergy = 0;
      const nextBands = binRanges.map(([start, end], idx) => {
        let total = 0;
        let count = 0;
        for (let i = start; i < Math.min(end, graph.data.length); i++) {
          total += graph.data[i];
          count++;
        }
        const raw = count > 0 ? total / (count * 255) : 0;
        // Gentle boost so quiet spoken syllables still animate expressively
        const boosted = Math.min(1, Math.max(0.2, Math.pow(raw, 0.72) * 1.15));
        const smoothed = smoothBandsRef.current[idx] * 0.42 + boosted * 0.58;
        smoothBandsRef.current[idx] = smoothed;
        sumEnergy += raw;
        return smoothed;
      });

      const energy = Math.min(1, (sumEnergy / binRanges.length) * 1.4);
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

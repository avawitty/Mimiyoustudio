import React from 'react';
import type { VisualizerMode } from '../utils/audioAesthetics';
import type { LiveAudioSpectrum } from '../utils/audioReactivity';

const FREQUENCY_RINGS: ReadonlyArray<{
  delay: string;
  staticScale: string;
  amber?: boolean;
}> = [
  { delay: '0s', staticScale: '1.28' },
  { delay: '0.75s', staticScale: '1.62', amber: true },
  { delay: '1.5s', staticScale: '1.96' },
];

const WAVEFORM_BARS: ReadonlyArray<{
  dur: string;
  delay: string;
  tintDelay: string;
  peak: string;
  mid: string;
  high: string;
  rest: string;
}> = [
  { dur: '0.82s', delay: '0.00s', tintDelay: '0.00s', peak: '0.68', mid: '0.32', high: '0.56', rest: '0.42' },
  { dur: '0.66s', delay: '0.14s', tintDelay: '-0.38s', peak: '0.96', mid: '0.44', high: '0.82', rest: '0.70' },
  { dur: '0.78s', delay: '0.06s', tintDelay: '-0.76s', peak: '0.82', mid: '0.50', high: '0.94', rest: '0.88' },
  { dur: '0.62s', delay: '0.22s', tintDelay: '-1.14s', peak: '1.00', mid: '0.38', high: '0.78', rest: '0.96' },
  { dur: '0.86s', delay: '0.10s', tintDelay: '-1.52s', peak: '0.88', mid: '0.54', high: '0.72', rest: '0.76' },
  { dur: '0.70s', delay: '0.28s', tintDelay: '-1.90s', peak: '0.92', mid: '0.40', high: '0.86', rest: '0.58' },
  { dur: '0.84s', delay: '0.18s', tintDelay: '-2.28s', peak: '0.64', mid: '0.30', high: '0.52', rest: '0.38' },
];

interface ReadAloudFrequencyRingsProps {
  isActive: boolean;
  isLoading: boolean;
  visualizerMode: VisualizerMode;
  spectrum?: LiveAudioSpectrum;
}

/**
 * Radiates staggered concentric frequency rings directly behind the play trigger
 * during active recitation in `rings` spectrum mode.
 */
export const ReadAloudFrequencyRings: React.FC<ReadAloudFrequencyRingsProps> = ({
  isActive,
  isLoading,
  visualizerMode,
  spectrum,
}) => {
  if (!isActive || visualizerMode !== 'rings') return null;
  const energyBoost = spectrum?.isLiveActive ? 1 + spectrum.energy * 0.42 : 1;

  return (
    <div
      aria-hidden="true"
      data-testid="read-aloud-frequency-rings"
      data-state={isLoading ? 'loading' : 'playing'}
      data-reactivity={spectrum?.isLiveActive ? 'live' : 'ambient'}
      className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center"
    >
      {(isLoading ? FREQUENCY_RINGS.slice(0, 1) : FREQUENCY_RINGS).map((ring, idx) => (
        <span
          key={idx}
          style={
            {
              '--ring-delay': ring.delay,
              '--ring-static-scale': ring.staticScale,
              '--ring-energy-boost': energyBoost.toFixed(3),
            } as React.CSSProperties
          }
          className={`read-aloud-freq-ring ${
            isLoading
              ? 'read-aloud-freq-ring--loading'
              : ring.amber
              ? 'read-aloud-freq-ring--amber'
              : ''
          } ${spectrum?.isLiveActive && !isLoading ? 'read-aloud-freq-ring--live' : ''}`}
        />
      ))}
    </div>
  );
};

interface ReadAloudVisualizerToggleProps {
  isActive: boolean;
  isLoading: boolean;
  visualizerMode: VisualizerMode;
  onToggleMode: () => void;
  spectrum?: LiveAudioSpectrum;
}

/**
 * Compact capsule visualizer inside the floating pill. Switches between 7-bar
 * gradient waveform bars and concentric circular frequency rings on click,
 * reacting to live Web Audio frequency data when available.
 */
export const ReadAloudVisualizerToggle: React.FC<ReadAloudVisualizerToggleProps> = ({
  isActive,
  isLoading,
  visualizerMode,
  onToggleMode,
  spectrum,
}) => {
  if (!isActive) return null;
  const isLive = Boolean(spectrum?.isLiveActive && !isLoading);

  return (
    <button
      type="button"
      data-testid="read-aloud-waveform"
      data-mode={visualizerMode}
      data-state={isLoading ? 'loading' : 'playing'}
      data-reactivity={isLive ? 'live' : 'ambient'}
      aria-label={
        visualizerMode === 'waveform'
          ? 'Switch visualizer to circular frequency rings'
          : 'Switch visualizer to waveform bars'
      }
      title={
        visualizerMode === 'waveform'
          ? isLive
            ? 'Live audio spectrum · Click for circular frequency rings'
            : 'Click to switch to circular frequency rings'
          : isLive
          ? 'Live frequency rings · Click for waveform bars'
          : 'Click to switch to waveform bars'
      }
      onClick={onToggleMode}
      className={`read-aloud-waveform-hover-target h-9 shrink-0 rounded-full inline-flex items-center justify-center border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/45 focus-visible:ring-offset-1 focus-visible:ring-offset-[#141413] ${
        visualizerMode === 'rings' ? 'w-9' : 'px-2.5 gap-[2.5px]'
      } ${isLoading ? '' : 'read-aloud-waveform--playing'}`}
    >
      {visualizerMode === 'waveform' ? (
        WAVEFORM_BARS.map((bar, idx) => {
          const liveLevel = isLive ? spectrum?.bands[idx] ?? 0.35 : undefined;
          return (
            <span
              key={idx}
              aria-hidden="true"
              style={
                {
                  '--wave-dur': bar.dur,
                  '--wave-delay': bar.delay,
                  '--wave-tint-delay': bar.tintDelay,
                  '--wave-peak': bar.peak,
                  '--wave-mid': bar.mid,
                  '--wave-high': bar.high,
                  '--wave-static': bar.rest,
                  ...(liveLevel !== undefined ? { '--live-scale': liveLevel.toFixed(3) } : {}),
                } as React.CSSProperties
              }
              className={`block w-[2px] h-4 rounded-full ${
                isLoading
                  ? 'read-aloud-wave-bar--loading'
                  : isLive
                  ? 'read-aloud-wave-bar read-aloud-wave-bar--live'
                  : 'read-aloud-wave-bar'
              }`}
            />
          );
        })
      ) : (
        <span aria-hidden="true" className="relative w-5 h-5 flex items-center justify-center">
          <span
            style={{ '--ring-delay': '0s' } as React.CSSProperties}
            className="read-aloud-reticle-ring read-aloud-reticle-outer absolute inset-0 rounded-full border"
          />
          <span
            style={{ '--ring-delay': '0.35s' } as React.CSSProperties}
            className="read-aloud-reticle-ring read-aloud-reticle-inner absolute inset-[4px] rounded-full border"
          />
          <span
            style={
              isLive && spectrum
                ? ({ transform: `scale(${(0.9 + spectrum.energy * 0.65).toFixed(2)})` } as React.CSSProperties)
                : undefined
            }
            className="read-aloud-reticle-core w-1.5 h-1.5 rounded-full transition-transform duration-100"
          />
        </span>
      )}
    </button>
  );
};

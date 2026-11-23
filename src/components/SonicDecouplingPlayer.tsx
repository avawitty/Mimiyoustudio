import React, { useEffect, useState } from 'react';
import {
  Play,
  Pause,
  SkipForward,
  SkipBack,
  Volume2,
  VolumeX,
  Minimize2,
  Maximize2,
} from 'lucide-react';
import { useOptionalUser } from '../contexts/UserContext';
import {
  audioSessionController,
  soundscapeEngine,
  SoundscapePresetId,
  SoundscapePresetMeta,
  VISUALIZER_PROFILES,
  VisualizerProfile,
} from '../utils/soundscapeEngine';

interface SonicDecouplingPlayerProps {
  isActive?: boolean;
  inline?: boolean;
}

export type SoundMode = SoundscapePresetId | 'silence';

export const SonicDecouplingPlayer: React.FC<SonicDecouplingPlayerProps> = ({
  isActive = true,
  inline = false,
}) => {
  const userCtx = useOptionalUser();
  const [fallbackSonicEnabled, setFallbackSonicEnabled] = useState(false);
  const sonicDecouplingEnabled = userCtx ? userCtx.sonicDecouplingEnabled : fallbackSonicEnabled;
  const setSonicDecouplingEnabled = userCtx
    ? userCtx.setSonicDecouplingEnabled
    : setFallbackSonicEnabled;

  const [sessionState, setSessionState] = useState(() =>
    audioSessionController.getState()
  );
  const [frequencyBins, setFrequencyBins] = useState<number[]>(() =>
    audioSessionController.getFrequencyBins(16)
  );
  const [isMinimized, setIsMinimized] = useState(false);

  // Sync UserContext sonicDecouplingEnabled with AudioSessionController
  useEffect(() => {
    if (sonicDecouplingEnabled && isActive) {
      if (!audioSessionController.getState().isPlaying) {
        audioSessionController.play();
      }
    } else {
      if (audioSessionController.getState().isPlaying) {
        audioSessionController.pause();
      }
    }
    setSessionState(audioSessionController.getState());
  }, [sonicDecouplingEnabled, isActive]);

  // Listen to AudioSessionController state broadcasts
  useEffect(() => {
    const handleStateChange = () => {
      setSessionState(audioSessionController.getState());
    };
    window.addEventListener('mimi:soundscape-state-changed', handleStateChange);
    return () => {
      window.removeEventListener(
        'mimi:soundscape-state-changed',
        handleStateChange
      );
    };
  }, []);

  // Poll frequency bins at 12fps ONLY when audio is playing (subtle, zero idle CPU)
  useEffect(() => {
    if (!sessionState.isPlaying) {
      setFrequencyBins(Array.from({ length: 16 }, () => 0.08));
      return;
    }

    const updateBins = () => {
      const nowPhase = Date.now() / 1000;
      setFrequencyBins(audioSessionController.getFrequencyBins(16, nowPhase));
    };
    updateBins();
    const intervalId = window.setInterval(updateBins, 85);
    return () => window.clearInterval(intervalId);
  }, [sessionState.isPlaying, sessionState.preset, sessionState.volume]);

  const handleTogglePlayPause = () => {
    if (sessionState.isPlaying) {
      audioSessionController.pause();
      setSonicDecouplingEnabled(false);
    } else {
      audioSessionController.play();
      setSonicDecouplingEnabled(true);
    }
    setSessionState(audioSessionController.getState());
  };

  const handleSkipPrevious = () => {
    audioSessionController.skipPrevious();
    if (!sessionState.isPlaying) {
      audioSessionController.play();
      setSonicDecouplingEnabled(true);
    }
    setSessionState(audioSessionController.getState());
  };

  const handleSkipNext = () => {
    audioSessionController.skipNext();
    if (!sessionState.isPlaying) {
      audioSessionController.play();
      setSonicDecouplingEnabled(true);
    }
    setSessionState(audioSessionController.getState());
  };

  const handleSelectProfile = (profile: VisualizerProfile) => {
    audioSessionController.setVisualizerProfile(profile);
    setSessionState(audioSessionController.getState());
  };

  const track: SoundscapePresetMeta = sessionState.track;
  const activeProfile: VisualizerProfile = sessionState.visualizerProfile;
  const isPlaying = sessionState.isPlaying;

  // Build SVG wave path for 'Wave' profile
  const buildWavePath = (bins: number[], width: number = 160, height: number = 28): string => {
    if (bins.length === 0) return `M 0 ${height / 2} L ${width} ${height / 2}`;
    const step = width / Math.max(1, bins.length - 1);
    const points = bins.map((val, idx) => {
      const x = idx * step;
      const offset = (idx % 2 === 0 ? -1 : 1) * val * (height * 0.42);
      const y = Math.max(2, Math.min(height - 2, height / 2 + offset));
      return { x, y };
    });
    let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
    for (let i = 1; i < points.length; i++) {
      const prev = points[i - 1];
      const curr = points[i];
      const midX = ((prev.x + curr.x) / 2).toFixed(1);
      d += ` Q ${prev.x.toFixed(1)} ${prev.y.toFixed(1)}, ${midX} ${((prev.y + curr.y) / 2).toFixed(1)}`;
    }
    const last = points[points.length - 1];
    d += ` T ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
    return d;
  };

  // Build SVG polygon points for 'Fractal' profile
  const buildFractalPoints = (bins: number[], cx: number = 80, cy: number = 14, maxR: number = 12): string => {
    const count = Math.min(12, bins.length);
    const pts: string[] = [];
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
      const r = 3 + bins[i] * maxR;
      const x = cx + Math.cos(angle) * r * 1.9;
      const y = cy + Math.sin(angle) * r * 0.9;
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return pts.join(' ');
  };

  const renderVisualizerCanvas = () => {
    return (
      <div
        data-testid="sonic-visualizer-canvas"
        data-profile={activeProfile}
        data-playing={String(isPlaying)}
        className="w-full h-8 rounded-lg bg-nous-surface border border-nous-border/70 px-2.5 flex items-center justify-center overflow-hidden"
      >
        {activeProfile === 'Pulse' && (
          <div className="w-full h-5 flex items-end justify-between gap-1">
            {frequencyBins.map((val, idx) => {
              const heightPct = isPlaying ? Math.max(16, Math.round(val * 100)) : 14;
              return (
                <div
                  key={idx}
                  style={{
                    height: `${heightPct}%`,
                    backgroundColor: 'var(--color-accent, #109E6C)',
                    opacity: isPlaying ? 0.35 + val * 0.65 : 0.25,
                  }}
                  className="flex-1 rounded-xs transition-all duration-100"
                />
              );
            })}
          </div>
        )}

        {activeProfile === 'Wave' && (
          <svg
            viewBox="0 0 160 28"
            className="w-full h-6 overflow-visible"
            aria-label="Wave frequency visualizer"
          >
            <path
              d={buildWavePath(frequencyBins, 160, 28)}
              fill="none"
              stroke="var(--color-accent, #109E6C)"
              strokeWidth={isPlaying ? '1.75' : '1'}
              strokeLinecap="round"
              style={{ opacity: isPlaying ? 0.9 : 0.35 }}
            />
          </svg>
        )}

        {activeProfile === 'Fractal' && (
          <svg
            viewBox="0 0 160 28"
            className="w-full h-6 overflow-visible"
            aria-label="Fractal frequency visualizer"
          >
            <polygon
              points={buildFractalPoints(frequencyBins, 80, 14, 11)}
              fill="var(--color-accent, #109E6C)"
              fillOpacity={isPlaying ? 0.18 : 0.06}
              stroke="var(--color-accent, #109E6C)"
              strokeWidth="1.35"
              style={{ opacity: isPlaying ? 0.92 : 0.35 }}
            />
            <polygon
              points={buildFractalPoints(
                frequencyBins.slice().reverse(),
                80,
                14,
                7
              )}
              fill="none"
              stroke="var(--color-accent, #109E6C)"
              strokeWidth="0.9"
              strokeDasharray="2 1.5"
              style={{ opacity: isPlaying ? 0.75 : 0.25 }}
            />
          </svg>
        )}
      </div>
    );
  };

  if (inline) {
    return (
      <div
        data-testid="sonic-decoupling-inline-player"
        className="p-3 rounded-xl border border-nous-border bg-nous-surface/90 space-y-2.5"
      >
        {/* Track Metadata & Transport Row */}
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-[10px] font-mono text-nous-subtle truncate">
              <span className="font-semibold text-nous-text truncate">
                {track.title}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums shrink-0">{track.totalDuration}</span>
            </div>
            <div className="font-serif italic text-[11px] text-nous-subtle truncate">
              {track.artist}
            </div>
          </div>

          {/* Media Transport Controls (Previous / Play-Pause / Skip Next) */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleSkipPrevious}
              aria-label="Previous soundscape track"
              title="Previous Track"
              className="w-7 h-7 rounded-lg border border-nous-border bg-nous-panel text-nous-text hover:border-nous-text flex items-center justify-center transition-colors cursor-pointer"
            >
              <SkipBack size={12} />
            </button>
            <button
              type="button"
              onClick={handleTogglePlayPause}
              aria-label={isPlaying ? 'Pause soundscape' : 'Play soundscape'}
              title={isPlaying ? 'Pause' : 'Play'}
              style={
                isPlaying
                  ? {
                      backgroundColor: 'var(--color-accent, #109E6C)',
                      color: 'var(--color-on-accent, #ffffff)',
                      borderColor: 'var(--color-accent, #109E6C)',
                    }
                  : undefined
              }
              className="w-8 h-7 rounded-lg border border-nous-border bg-nous-panel text-nous-text hover:opacity-90 flex items-center justify-center transition-colors cursor-pointer"
            >
              {isPlaying ? <Pause size={12} /> : <Play size={12} />}
            </button>
            <button
              type="button"
              onClick={handleSkipNext}
              aria-label="Skip to next soundscape track"
              title="Next Track"
              className="w-7 h-7 rounded-lg border border-nous-border bg-nous-panel text-nous-text hover:border-nous-text flex items-center justify-center transition-colors cursor-pointer"
            >
              <SkipForward size={12} />
            </button>
          </div>
        </div>

        {/* Minimalist Accent-Mapped Frequency Visualizer */}
        {renderVisualizerCanvas()}

        {/* Visualization Profile Selector ('Pulse' | 'Wave' | 'Fractal') */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <span className="font-mono text-[8.5px] uppercase tracking-wider text-nous-subtle">
            Visualizer Profile
          </span>
          <div
            role="group"
            aria-label="Visualization Profile Selector"
            className="flex items-center gap-1 p-0.5 rounded-lg bg-nous-panel border border-nous-border"
          >
            {VISUALIZER_PROFILES.map((profile) => {
              const active = activeProfile === profile;
              return (
                <button
                  key={profile}
                  type="button"
                  onClick={() => handleSelectProfile(profile)}
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--color-accent, #109E6C)',
                          color: 'var(--color-on-accent, #ffffff)',
                        }
                      : undefined
                  }
                  className={`px-2 py-0.5 rounded-md font-mono text-[8.5px] font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
                    active
                      ? 'shadow-2xs'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  {profile}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // Floating subtle minimalist dock when soundscape is active
  if (!sonicDecouplingEnabled && !isPlaying) {
    return null;
  }

  return (
    <aside
      aria-label="Sonic Decoupling Audio Player"
      data-testid="sonic-decoupling-floating-player"
      className="fixed bottom-4 right-4 z-40 max-w-xs w-[300px] sm:w-[320px] rounded-2xl border border-nous-border bg-nous-surface/95 backdrop-blur-md text-nous-text shadow-lg p-3 space-y-2.5 transition-all"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Volume2
            size={13}
            style={{ color: 'var(--color-accent, #109E6C)' }}
            className="shrink-0"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-[10px] font-mono truncate">
              <span className="font-semibold text-nous-text truncate">
                {track.title}
              </span>
              <span aria-hidden="true" className="text-nous-subtle">
                ·
              </span>
              <span className="text-nous-subtle tabular-nums shrink-0">
                {track.totalDuration}
              </span>
            </div>
            <div className="font-serif italic text-[11px] text-nous-subtle truncate">
              {track.artist}
            </div>
          </div>
        </div>

        {/* Transport + Minimize Controls */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleSkipPrevious}
            aria-label="Previous soundscape track"
            title="Previous Track"
            className="w-6 h-6 rounded-md border border-nous-border bg-nous-panel text-nous-text hover:border-nous-text flex items-center justify-center transition-colors cursor-pointer"
          >
            <SkipBack size={11} />
          </button>
          <button
            type="button"
            onClick={handleTogglePlayPause}
            aria-label={isPlaying ? 'Pause soundscape' : 'Play soundscape'}
            title={isPlaying ? 'Pause' : 'Play'}
            style={
              isPlaying
                ? {
                    backgroundColor: 'var(--color-accent, #109E6C)',
                    color: 'var(--color-on-accent, #ffffff)',
                    borderColor: 'var(--color-accent, #109E6C)',
                  }
                : undefined
            }
            className="w-7 h-6 rounded-md border border-nous-border bg-nous-panel text-nous-text hover:opacity-90 flex items-center justify-center transition-colors cursor-pointer"
          >
            {isPlaying ? <Pause size={11} /> : <Play size={11} />}
          </button>
          <button
            type="button"
            onClick={handleSkipNext}
            aria-label="Skip to next soundscape track"
            title="Next Track"
            className="w-6 h-6 rounded-md border border-nous-border bg-nous-panel text-nous-text hover:border-nous-text flex items-center justify-center transition-colors cursor-pointer"
          >
            <SkipForward size={11} />
          </button>
          <button
            type="button"
            onClick={() => setIsMinimized((prev) => !prev)}
            aria-label={isMinimized ? 'Expand visualizer' : 'Minimize visualizer'}
            className="w-6 h-6 rounded-md text-nous-subtle hover:text-nous-text flex items-center justify-center cursor-pointer"
          >
            {isMinimized ? <Maximize2 size={11} /> : <Minimize2 size={11} />}
          </button>
        </div>
      </div>

      {!isMinimized && (
        <>
          {renderVisualizerCanvas()}

          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[8.5px] uppercase tracking-wider text-nous-subtle">
              {track.frequencyLabel}
            </span>
            <div
              role="group"
              aria-label="Visualization Profile Selector"
              className="flex items-center gap-1 p-0.5 rounded-lg bg-nous-panel border border-nous-border"
            >
              {VISUALIZER_PROFILES.map((profile) => {
                const active = activeProfile === profile;
                return (
                  <button
                    key={profile}
                    type="button"
                    onClick={() => handleSelectProfile(profile)}
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--color-accent, #109E6C)',
                            color: 'var(--color-on-accent, #ffffff)',
                          }
                        : undefined
                    }
                    className={`px-2 py-0.5 rounded-md font-mono text-[8.5px] font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
                      active
                        ? 'shadow-2xs'
                        : 'text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    {profile}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </aside>
  );
};

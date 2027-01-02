import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Clapperboard,
  Film,
  Grid3x3,
  Loader2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Repeat,
  SkipBack,
  SkipForward,
  Subtitles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { CinematicFrameSnapshot } from '../types';
import type { SalonStoryboardShot } from '../services/salonStoryboardStore';
import { releaseCanvasMemory } from '../utils/mobileRuntime';
import {
  buildStoryboardPlaybackTimeline,
  computeCameraMotionVector,
  computePreviewFrameDimensions,
  formatCinemaTimecode,
  getPreviewAspectFrameSpec,
  PREVIEW_ASPECT_RATIO_OPTIONS,
  resolveStoryboardShotAtTime,
  type ActiveStoryboardFrameState,
  type CameraMotionVector,
  type PreviewAspectFrameSpec,
  type PreviewAspectRatio,
  type PreviewFrameDimensions,
  type StoryboardPlaybackTimeline,
  type StoryboardTimelineSegment,
} from '../utils/salonStoryboardPlayback';

export {
  buildStoryboardPlaybackTimeline,
  computeCameraMotionVector,
  computePreviewFrameDimensions,
  formatCinemaTimecode,
  getPreviewAspectFrameSpec,
  PREVIEW_ASPECT_RATIO_OPTIONS,
  resolveStoryboardShotAtTime,
  type ActiveStoryboardFrameState,
  type CameraMotionVector,
  type PreviewAspectFrameSpec,
  type PreviewAspectRatio,
  type PreviewFrameDimensions,
  type StoryboardPlaybackTimeline,
  type StoryboardTimelineSegment,
};

const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5] as const;

function captureVideoFrameStill(videoEl: HTMLVideoElement | null): string | undefined {
  if (!videoEl || videoEl.readyState < 2 || !videoEl.videoWidth || !videoEl.videoHeight) {
    return undefined;
  }
  const maxEdge = 640;
  const scale = Math.min(1, maxEdge / Math.max(videoEl.videoWidth, videoEl.videoHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(videoEl.videoWidth * scale));
  canvas.height = Math.max(1, Math.round(videoEl.videoHeight * scale));
  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;
    ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
    let dataUrl = canvas.toDataURL('image/webp', 0.8);
    if (!dataUrl.startsWith('data:image/webp')) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    }
    return dataUrl;
  } catch {
    return undefined;
  } finally {
    releaseCanvasMemory(canvas);
  }
}

export type PreviewPlaybackSource = 'video' | 'storyboard';

export interface SalonCinematicPreviewPlayerProps {
  title: string;
  subtitle?: string;
  aspectRatio: PreviewAspectRatio;
  onAspectRatioChange?: (nextRatio: PreviewAspectRatio) => void;
  videoUrl?: string | null;
  posterUrl?: string | null;
  isLoadingVideo?: boolean;
  videoError?: string | null;
  storyboardShots: SalonStoryboardShot[];
  storyboardLabel?: string;
  defaultSource?: PreviewPlaybackSource;
  showFilmstrip?: boolean;
  emptyHeadline?: string;
  emptyDescription?: string;
  primaryAction?: {
    label: string;
    onClick: () => void;
    testId?: string;
  };
  secondaryAction?: {
    label: string;
    onClick: () => void;
  };
  seekToShotSignal?: { shotIndex: number; nonce: number } | null;
  onActiveShotChange?: (shotIndex: number) => void;
  storyboardId?: string;
  savedSnapshots?: CinematicFrameSnapshot[];
  onSaveSnapshot?: (snapshot: CinematicFrameSnapshot) => Promise<void> | void;
  onDeleteSnapshot?: (snapshotId: string) => Promise<void> | void;
  footerSlot?: React.ReactNode;
}

export const SalonCinematicPreviewPlayer: React.FC<SalonCinematicPreviewPlayerProps> = ({
  title,
  subtitle,
  aspectRatio,
  onAspectRatioChange,
  videoUrl,
  posterUrl,
  isLoadingVideo = false,
  videoError = null,
  storyboardShots,
  storyboardLabel,
  defaultSource,
  showFilmstrip = true,
  emptyHeadline,
  emptyDescription,
  primaryAction,
  secondaryAction,
  seekToShotSignal = null,
  onActiveShotChange,
  storyboardId,
  savedSnapshots = [],
  onSaveSnapshot,
  onDeleteSnapshot,
  footerSlot,
}) => {
  const hasVideo = Boolean(videoUrl);
  const hasStoryboard = storyboardShots.length > 0;

  const preferredSource: PreviewPlaybackSource = useMemo(() => {
    if (defaultSource === 'video' && (hasVideo || isLoadingVideo)) return 'video';
    if (defaultSource === 'storyboard' && hasStoryboard) return 'storyboard';
    if (hasVideo || isLoadingVideo) return 'video';
    return 'storyboard';
  }, [defaultSource, hasVideo, isLoadingVideo, hasStoryboard]);

  const [sourceMode, setSourceMode] = useState<PreviewPlaybackSource>(preferredSource);
  const [previewAspectRatio, setPreviewAspectRatio] = useState<PreviewAspectRatio>(aspectRatio);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLooping, setIsLooping] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [showCaptions, setShowCaptions] = useState(true);
  const [cinemaMatte, setCinemaMatte] = useState(false);
  const [showFramingGuides, setShowFramingGuides] = useState(false);
  const [cropToFill, setCropToFill] = useState(true);
  const [playbackRateIdx, setPlaybackRateIdx] = useState(1); // 1x
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isSavingSnapshot, setIsSavingSnapshot] = useState(false);
  const [snapshotJustSaved, setSnapshotJustSaved] = useState(false);
  const [activeSnapshotId, setActiveSnapshotId] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  // Storyboard animatic playhead
  const [storyboardTimeSec, setStoryboardTimeSec] = useState(0);
  // Video playhead
  const [videoTimeSec, setVideoTimeSec] = useState(0);
  const [videoDurationSec, setVideoDurationSec] = useState(0);
  const [videoPlaybackError, setVideoPlaybackError] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameTsRef = useRef<number | null>(null);
  const [stageWidth, setStageWidth] = useState<number>(0);

  const playbackRate = PLAYBACK_RATES[playbackRateIdx];

  const timeline = useMemo(
    () => buildStoryboardPlaybackTimeline(storyboardShots),
    [storyboardShots]
  );

  const activeFrame = useMemo(
    () => resolveStoryboardShotAtTime(timeline, storyboardTimeSec),
    [timeline, storyboardTimeSec]
  );

  const prefersReducedMotion = useMemo(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  const activeAspectSpec = useMemo(
    () => getPreviewAspectFrameSpec(previewAspectRatio),
    [previewAspectRatio]
  );

  const frameDimensions = useMemo(
    () => computePreviewFrameDimensions(previewAspectRatio, stageWidth),
    [previewAspectRatio, stageWidth]
  );

  // Track screening stage width so 16:9 / 9:16 / 1:1 transitions interpolate smoothly between concrete px bounds
  useEffect(() => {
    const node = stageRef.current;
    if (!node) return;
    const measure = () => {
      const next = Math.round(node.clientWidth);
      if (next > 0) setStageWidth(next);
    };
    measure();

    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(() => measure());
      observer.observe(node);
      return () => observer.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  // Sync local preview aspect ratio when the parent's default framing prop changes
  useEffect(() => {
    setPreviewAspectRatio(aspectRatio);
  }, [aspectRatio]);

  // Re-sync source mode when underlying media identity or availability changes (without fighting manual toggles)
  useEffect(() => {
    if (defaultSource === 'video' && (hasVideo || isLoadingVideo)) {
      setSourceMode('video');
      setIsPlaying(false);
    } else if (defaultSource === 'storyboard' && hasStoryboard) {
      setSourceMode('storyboard');
      setIsPlaying(false);
    } else if (hasVideo || isLoadingVideo) {
      setSourceMode('video');
      setIsPlaying(false);
    } else if (hasStoryboard) {
      setSourceMode('storyboard');
      setIsPlaying(false);
    }
  }, [defaultSource, hasVideo, isLoadingVideo, hasStoryboard, videoUrl]);

  // Reset playhead when switching media identity or total duration shrinks
  const storyboardIdentity = useMemo(
    () => storyboardShots.map((s) => `${s.id}:${s.durationSec}`).join('|'),
    [storyboardShots]
  );

  useEffect(() => {
    setStoryboardTimeSec((prev) =>
      timeline.totalDurationSec > 0 ? Math.min(prev, timeline.totalDurationSec) : 0
    );
  }, [timeline.totalDurationSec, storyboardIdentity]);

  useEffect(() => {
    setVideoTimeSec(0);
    setVideoDurationSec(0);
    setVideoPlaybackError(null);
    setIsPlaying(false);
  }, [videoUrl]);

  // Notify parent when active storyboard shot index changes
  useEffect(() => {
    if (sourceMode === 'storyboard' && activeFrame.shot) {
      onActiveShotChange?.(activeFrame.shotIndex);
    }
  }, [sourceMode, activeFrame.shotIndex, activeFrame.shot, onActiveShotChange]);

  // Jump playhead when parent requests previewing a specific storyboard shot
  useEffect(() => {
    if (!seekToShotSignal) return;
    const seg = timeline.segments[seekToShotSignal.shotIndex];
    if (!seg) return;
    setSourceMode('storyboard');
    setStoryboardTimeSec(seg.startSec);
  }, [seekToShotSignal, timeline.segments]);

  // Storyboard animatic playback clock (requestAnimationFrame)
  useEffect(() => {
    if (sourceMode !== 'storyboard' || !isPlaying || timeline.totalDurationSec <= 0) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      lastFrameTsRef.current = null;
      return;
    }

    const step = (now: number) => {
      if (lastFrameTsRef.current === null) {
        lastFrameTsRef.current = now;
      }
      const deltaSec = Math.min(0.15, Math.max(0, (now - lastFrameTsRef.current) / 1000));
      lastFrameTsRef.current = now;

      setStoryboardTimeSec((prev) => {
        const next = prev + deltaSec * playbackRate;
        if (next >= timeline.totalDurationSec) {
          if (isLooping) {
            return next % timeline.totalDurationSec;
          }
          setIsPlaying(false);
          return timeline.totalDurationSec;
        }
        return next;
      });

      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      lastFrameTsRef.current = null;
    };
  }, [sourceMode, isPlaying, playbackRate, isLooping, timeline.totalDurationSec]);

  // Keep HTMLVideoElement synchronized with playback rate & mute state
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.playbackRate = playbackRate;
    el.defaultMuted = isMuted;
    el.muted = isMuted;
    el.loop = isLooping;
    el.setAttribute('webkit-playsinline', 'true');
  }, [playbackRate, isMuted, isLooping, sourceMode, videoUrl]);

  // Track fullscreen status changes
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement && document.fullscreenElement === containerRef.current));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const handleTogglePlay = useCallback(() => {
    if (sourceMode === 'video') {
      const el = videoRef.current;
      if (!el) return;
      if (el.paused) {
        void el.play().catch(() => {
          setIsPlaying(false);
        });
      } else {
        el.pause();
      }
      return;
    }

    if (!hasStoryboard || timeline.totalDurationSec <= 0) return;
    if (!isPlaying && storyboardTimeSec >= timeline.totalDurationSec - 0.05) {
      setStoryboardTimeSec(0);
    }
    setIsPlaying((prev) => !prev);
  }, [sourceMode, hasStoryboard, timeline.totalDurationSec, isPlaying, storyboardTimeSec]);

  const handleSeekTo = useCallback(
    (targetSec: number) => {
      if (sourceMode === 'video') {
        const el = videoRef.current;
        if (!el || !Number.isFinite(targetSec)) return;
        const clamped = Math.max(0, Math.min(videoDurationSec || el.duration || 0, targetSec));
        el.currentTime = clamped;
        setVideoTimeSec(clamped);
        return;
      }
      const clamped = Math.max(0, Math.min(timeline.totalDurationSec, targetSec));
      setStoryboardTimeSec(clamped);
    },
    [sourceMode, videoDurationSec, timeline.totalDurationSec]
  );

  const handleStepShot = useCallback(
    (delta: -1 | 1) => {
      if (sourceMode === 'video') {
        handleSeekTo(videoTimeSec + delta * 2);
        return;
      }
      if (timeline.segments.length === 0) return;
      const targetIdx = Math.max(
        0,
        Math.min(timeline.segments.length - 1, activeFrame.shotIndex + delta)
      );
      setStoryboardTimeSec(timeline.segments[targetIdx].startSec);
    },
    [sourceMode, handleSeekTo, videoTimeSec, timeline.segments, activeFrame.shotIndex]
  );

  const handleSelectShot = useCallback(
    (shotIdx: number, autoplay = false) => {
      const seg = timeline.segments[shotIdx];
      if (!seg) return;
      setSourceMode('storyboard');
      setStoryboardTimeSec(seg.startSec);
      if (autoplay) setIsPlaying(true);
    },
    [timeline.segments]
  );

  const handleToggleFullscreen = useCallback(async () => {
    const node = containerRef.current;
    const videoEl = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (!node || typeof document === 'undefined') return;
    try {
      if (document.fullscreenElement === node) {
        await document.exitFullscreen();
      } else if (typeof node.requestFullscreen === 'function') {
        await node.requestFullscreen();
      } else if (sourceMode === 'video' && typeof videoEl?.webkitEnterFullscreen === 'function') {
        videoEl.webkitEnterFullscreen();
      }
    } catch {
      if (sourceMode === 'video' && typeof videoEl?.webkitEnterFullscreen === 'function') {
        try {
          videoEl.webkitEnterFullscreen();
        } catch {
          // Non-fatal in constrained iframe environments
        }
      }
    }
  }, [sourceMode]);

  const handleSwitchSource = useCallback(
    (next: PreviewPlaybackSource) => {
      if (next === sourceMode) return;
      if (sourceMode === 'video' && videoRef.current && !videoRef.current.paused) {
        videoRef.current.pause();
      }
      setIsPlaying(false);
      setSourceMode(next);
    },
    [sourceMode]
  );

  const handleSelectAspectRatio = useCallback(
    (nextRatio: PreviewAspectRatio) => {
      setPreviewAspectRatio(nextRatio);
      onAspectRatioChange?.(nextRatio);
    },
    [onAspectRatioChange]
  );

  const handleApplyReframePreset = useCallback(
    (nextRatio: PreviewAspectRatio) => {
      setPreviewAspectRatio(nextRatio);
      setCropToFill(true);
      if (nextRatio !== '16:9') {
        setCinemaMatte(false);
      }
      onAspectRatioChange?.(nextRatio);
    },
    [onAspectRatioChange]
  );

  const handleCaptureSnapshot = useCallback(async () => {
    if (!onSaveSnapshot || isSavingSnapshot) return;
    setIsSavingSnapshot(true);
    try {
      const timeSec = sourceMode === 'video' ? videoTimeSec : storyboardTimeSec;
      const frameImageUrl =
        sourceMode === 'storyboard'
          ? activeFrame.shot?.url || posterUrl || undefined
          : captureVideoFrameStill(videoRef.current) || posterUrl || undefined;

      const snapshot: CinematicFrameSnapshot = {
        id: `snap_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        capturedAt: Date.now(),
        aspectRatio: previewAspectRatio,
        sourceMode,
        timecodeSec: Number(timeSec.toFixed(2)),
        timecodeLabel: formatCinemaTimecode(timeSec),
        cropToFill,
        cinemaMatte: previewAspectRatio === '16:9' ? cinemaMatte : false,
        showCaptions,
        showFramingGuides,
        ...(sourceMode === 'storyboard' && activeFrame.shot
          ? {
              shotIndex: activeFrame.shotIndex,
              shotLabel: activeFrame.shot.label,
              sceneBeat: activeFrame.shot.sceneBeat,
              cameraNote: activeFrame.shot.cameraNote,
            }
          : {}),
        ...(frameImageUrl ? { frameImageUrl } : {}),
        ...(storyboardId ? { storyboardId } : {}),
      };

      await onSaveSnapshot(snapshot);
      setActiveSnapshotId(snapshot.id);
      setSnapshotJustSaved(true);
      window.setTimeout(() => setSnapshotJustSaved(false), 2200);
    } finally {
      setIsSavingSnapshot(false);
    }
  }, [
    onSaveSnapshot,
    isSavingSnapshot,
    sourceMode,
    videoTimeSec,
    storyboardTimeSec,
    activeFrame.shot,
    activeFrame.shotIndex,
    posterUrl,
    previewAspectRatio,
    cropToFill,
    cinemaMatte,
    showCaptions,
    showFramingGuides,
    storyboardId,
  ]);

  const handleRestoreSnapshot = useCallback(
    (snapshot: CinematicFrameSnapshot) => {
      setPreviewAspectRatio(snapshot.aspectRatio);
      onAspectRatioChange?.(snapshot.aspectRatio);
      setCropToFill(snapshot.cropToFill);
      setCinemaMatte(snapshot.aspectRatio === '16:9' ? snapshot.cinemaMatte : false);
      setShowCaptions(snapshot.showCaptions);
      setShowFramingGuides(snapshot.showFramingGuides);
      setActiveSnapshotId(snapshot.id);
      setIsPlaying(false);

      if (snapshot.sourceMode === 'video' && hasVideo) {
        setSourceMode('video');
        const el = videoRef.current;
        if (el) {
          const clamped = Math.max(0, Math.min(el.duration || snapshot.timecodeSec, snapshot.timecodeSec));
          el.currentTime = clamped;
          setVideoTimeSec(clamped);
        }
      } else if (hasStoryboard) {
        setSourceMode('storyboard');
        const clamped = Math.max(0, Math.min(timeline.totalDurationSec, snapshot.timecodeSec));
        setStoryboardTimeSec(clamped);
      }
    },
    [hasVideo, hasStoryboard, timeline.totalDurationSec, onAspectRatioChange]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        handleStepShot(-1);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        handleStepShot(1);
      }
    },
    [handleTogglePlay, handleStepShot]
  );

  const canPlayCurrentMode =
    (sourceMode === 'video' && hasVideo) || (sourceMode === 'storyboard' && hasStoryboard);

  const displayCurrentSec = sourceMode === 'video' ? videoTimeSec : storyboardTimeSec;
  const displayTotalSec =
    sourceMode === 'video' ? videoDurationSec : timeline.totalDurationSec;

  // Compute smooth GPU-composited Ken Burns motion for the active storyboard shot
  const activeMotionStyle = useMemo<React.CSSProperties>(() => {
    if (prefersReducedMotion || !activeFrame.shot) {
      return { transform: 'scale(1.01) translate3d(0, 0, 0)' };
    }
    const vec = computeCameraMotionVector(activeFrame.shot.cameraNote, activeFrame.shotIndex);
    const p = activeFrame.shotProgress;
    const scale = vec.startScale + (vec.endScale - vec.startScale) * p;
    const tx = vec.startX + (vec.endX - vec.startX) * p;
    const ty = vec.startY + (vec.endY - vec.startY) * p;
    return {
      transform: `scale(${scale.toFixed(4)}) translate3d(${tx.toFixed(2)}%, ${ty.toFixed(2)}%, 0)`,
      willChange: isPlaying ? 'transform' : 'auto',
    };
  }, [prefersReducedMotion, activeFrame.shot, activeFrame.shotIndex, activeFrame.shotProgress, isPlaying]);

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      data-testid="salon-cinematic-preview-player"
      data-aspect-ratio={previewAspectRatio}
      aria-label={`Cinematic preview player for ${title}`}
      className="video-player-preview-wrapper rounded-2xl border border-nous-border/80 bg-[#0D0D0C] text-white overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A53]"
    >
      {/* Top Cinema Frame Header */}
      <div className="px-3.5 sm:px-5 py-2.5 border-b border-white/10 bg-[#141312] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono text-white/70 tabular-nums min-w-0">
          <span className="text-white/95 font-medium truncate max-w-[200px] sm:max-w-[280px]">
            {sourceMode === 'video'
              ? 'Trailer Cut'
              : storyboardLabel || 'Storyboard Animatic'}
          </span>
          <span aria-hidden="true">·</span>
          <span>{activeAspectSpec.label}</span>
          {sourceMode === 'storyboard' && hasStoryboard && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                Shot {String(activeFrame.shotIndex + 1).padStart(2, '0')} /{' '}
                {String(timeline.segments.length).padStart(2, '0')}
              </span>
            </>
          )}
          {displayTotalSec > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>{formatCinemaTimecode(displayTotalSec)}</span>
            </>
          )}
        </div>

        {hasVideo && hasStoryboard && (
          <div
            role="group"
            aria-label="Preview playback source"
            data-testid="salon-preview-source-switcher"
            className="flex items-center gap-0.5 p-0.5 rounded-lg bg-white/8 border border-white/12 shrink-0"
          >
            <button
              type="button"
              onClick={() => handleSwitchSource('video')}
              className={`min-h-[32px] px-2.5 py-1 rounded-md text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                sourceMode === 'video'
                  ? 'bg-[#FAF8F5] text-[#141413]'
                  : 'text-white/75 hover:text-white'
              }`}
            >
              <Film size={12} />
              <span>Trailer Cut</span>
            </button>
            <button
              type="button"
              onClick={() => handleSwitchSource('storyboard')}
              className={`min-h-[32px] px-2.5 py-1 rounded-md text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                sourceMode === 'storyboard'
                  ? 'bg-[#FAF8F5] text-[#141413]'
                  : 'text-white/75 hover:text-white'
              }`}
            >
              <Clapperboard size={12} />
              <span>Storyboard</span>
            </button>
          </div>
        )}
      </div>

      {/* One-Click Cinematic Reframing Presets & Aspect Ratio Switcher Bar */}
      <div
        role="group"
        aria-label="Cinematic reframing presets"
        data-testid="salon-reframe-preset-bar"
        className="px-3.5 sm:px-5 py-2 border-b border-white/10 bg-[#181715] flex flex-wrap items-center justify-between gap-2"
      >
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <span className="text-[11px] font-mono text-white/55 pr-1 whitespace-nowrap">
            Reframe
          </span>
          {PREVIEW_ASPECT_RATIO_OPTIONS.map((preset) => {
            const isActive = previewAspectRatio === preset.id && cropToFill;
            return (
              <button
                key={preset.id}
                type="button"
                data-testid={`salon-reframe-preset-${preset.id.replace(':', '-')}`}
                aria-pressed={isActive}
                onClick={() => handleApplyReframePreset(preset.id)}
                className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'border-[#0D7A53] bg-[#0D7A53]/25 text-white'
                    : 'border-white/12 bg-white/[0.03] text-white/75 hover:border-white/30 hover:text-white'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`inline-block rounded-[2px] border-[1.5px] shrink-0 ${
                    isActive ? 'border-emerald-300' : 'border-current opacity-75'
                  } ${
                    preset.id === '16:9'
                      ? 'w-[16px] h-[10px]'
                      : preset.id === '9:16'
                      ? 'w-[9px] h-[14px]'
                      : 'w-[12px] h-[12px]'
                  }`}
                />
                <span>{preset.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {/* Compact Aspect Ratio Switcher */}
          <div
            role="group"
            aria-label="Preview aspect ratio"
            data-testid="salon-preview-aspect-switcher"
            className="flex items-center gap-0.5 p-0.5 rounded-lg bg-white/8 border border-white/12"
          >
            {PREVIEW_ASPECT_RATIO_OPTIONS.map((option) => {
              const isSelected = previewAspectRatio === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  data-testid={`salon-preview-aspect-${option.id.replace(':', '-')}`}
                  aria-pressed={isSelected}
                  aria-label={option.label}
                  title={option.label}
                  onClick={() => handleSelectAspectRatio(option.id)}
                  className={`min-h-[32px] px-2 py-1 rounded-md text-[11px] font-mono tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                    isSelected
                      ? 'bg-[#FAF8F5] text-[#141413] font-semibold'
                      : 'text-white/75 hover:text-white'
                  }`}
                >
                  {option.shortLabel}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            data-testid="salon-preview-guides-toggle"
            onClick={() => setShowFramingGuides((v) => !v)}
            aria-pressed={showFramingGuides}
            title="Toggle rule-of-thirds and safe-area framing guides"
            className={`min-h-[34px] px-2 py-1 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
              showFramingGuides
                ? 'border-emerald-400/70 bg-emerald-500/15 text-emerald-200'
                : 'border-white/15 text-white/70 hover:text-white hover:border-white/35'
            }`}
          >
            <Grid3x3 size={12} />
            <span className="hidden sm:inline">Guides</span>
          </button>

          {canPlayCurrentMode && (
            <button
              type="button"
              data-testid="salon-preview-fit-toggle"
              onClick={() => setCropToFill((v) => !v)}
              aria-pressed={cropToFill}
              title={cropToFill ? 'Framing: Fill crop (click to fit full frame)' : 'Framing: Fit full frame (click to fill crop)'}
              className="min-h-[34px] px-2 py-1 rounded-lg border border-white/15 text-white/75 hover:text-white hover:border-white/35 text-[11px] font-mono transition-colors cursor-pointer whitespace-nowrap"
            >
              {cropToFill ? 'Fill' : 'Fit'}
            </button>
          )}

          {previewAspectRatio === '16:9' && canPlayCurrentMode && (
            <button
              type="button"
              onClick={() => setCinemaMatte((v) => !v)}
              aria-pressed={cinemaMatte}
              title="Toggle 2.39:1 widescreen cinema matte"
              className={`min-h-[34px] px-2 py-1 rounded-lg border text-[11px] font-mono transition-colors cursor-pointer whitespace-nowrap ${
                cinemaMatte
                  ? 'border-emerald-400/70 bg-emerald-500/15 text-emerald-200'
                  : 'border-white/15 text-white/65 hover:text-white hover:border-white/35'
              }`}
            >
              2.39:1
            </button>
          )}

          {onSaveSnapshot && (
            <button
              type="button"
              data-testid="salon-preview-snapshot-btn"
              disabled={isSavingSnapshot}
              onClick={() => void handleCaptureSnapshot()}
              title="Save current framed cinematic state to the active zine session"
              className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                snapshotJustSaved
                  ? 'border-emerald-400 bg-emerald-500/25 text-emerald-100'
                  : 'border-[#0D7A53]/80 bg-[#0D7A53]/25 hover:bg-[#0D7A53]/40 text-emerald-100'
              }`}
            >
              {isSavingSnapshot ? (
                <Loader2 size={12} className="animate-spin" />
              ) : snapshotJustSaved ? (
                <Check size={12} />
              ) : (
                <BookmarkPlus size={12} />
              )}
              <span>{snapshotJustSaved ? 'Saved Frame' : 'Save Frame'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Screening Viewport */}
      <div
        ref={stageRef}
        className={`relative w-full flex items-center justify-center overflow-hidden transition-[padding,background-color] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${activeAspectSpec.stageClassName}`}
      >
        <div
          data-testid="salon-preview-viewport-frame"
          style={
            frameDimensions
              ? {
                  width: `${frameDimensions.width}px`,
                  height: `${frameDimensions.height}px`,
                }
              : undefined
          }
          className={`relative mx-auto bg-black flex items-center justify-center overflow-hidden transition-[width,height,max-width,border-radius,box-shadow] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
            frameDimensions
              ? previewAspectRatio === '16:9'
                ? 'rounded-none'
                : 'rounded-lg ring-1 ring-white/15 shadow-2xl'
              : `w-full ${activeAspectSpec.frameClassName}`
          }`}
        >
          {/* CASE 1: Rendered Trailer Video Playback */}
          {sourceMode === 'video' && hasVideo && videoUrl ? (
            <>
              <video
                ref={(node) => {
                  videoRef.current = node;
                  if (node) {
                    node.defaultMuted = isMuted;
                    node.muted = isMuted;
                    node.setAttribute('webkit-playsinline', 'true');
                  }
                }}
                key={videoUrl}
                src={videoUrl}
                playsInline
                loop={isLooping}
                muted={isMuted}
                preload="metadata"
                poster={posterUrl || undefined}
                data-testid="salon-trailer-screening-video"
                onClick={handleTogglePlay}
                onLoadedMetadata={(e) => {
                  const dur = e.currentTarget.duration;
                  if (Number.isFinite(dur) && dur > 0) setVideoDurationSec(dur);
                  setVideoPlaybackError(null);
                }}
                onTimeUpdate={(e) => {
                  setVideoTimeSec(e.currentTarget.currentTime);
                }}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onEnded={() => {
                  if (!isLooping) setIsPlaying(false);
                }}
                onError={() => {
                  setIsPlaying(false);
                  setVideoPlaybackError(
                    'This mobile browser could not play the trailer stream. Try opening the storyboard or directing a fresh cut.'
                  );
                }}
                className={`w-full h-full bg-black cursor-pointer ${
                  cropToFill ? 'object-cover' : 'object-contain'
                }`}
              />
              {videoPlaybackError ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/85 p-5 text-center gap-2 z-20">
                  <p className="text-xs text-amber-200 max-w-xs leading-relaxed">
                    {videoPlaybackError}
                  </p>
                </div>
              ) : !isPlaying ? (
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  aria-label={`Play trailer for ${title}`}
                  className="absolute inset-0 flex items-center justify-center bg-black/25 hover:bg-black/15 transition-colors cursor-pointer group"
                >
                  <span className="w-14 h-14 rounded-full bg-[#FAF8F5]/95 text-[#141413] flex items-center justify-center shadow-lg transition-transform duration-200 group-hover:scale-105">
                    <Play size={22} className="fill-current ml-0.5" />
                  </span>
                </button>
              ) : null}
            </>
          ) : isLoadingVideo && sourceMode === 'video' ? (
            /* CASE 2: Resolving Authenticated Trailer Stream */
            <div className="flex flex-col items-center justify-center gap-2.5 p-6 text-center text-white/80">
              <Loader2 size={22} className="animate-spin text-emerald-400" />
              <span className="font-mono text-xs text-white/80">
                Loading screening reel…
              </span>
            </div>
          ) : sourceMode === 'storyboard' && hasStoryboard && activeFrame.shot ? (
            /* CASE 3: Cinematic Storyboard Animatic Playback */
            <div
              data-testid="salon-storyboard-animatic-stage"
              onClick={handleTogglePlay}
              className="relative w-full h-full overflow-hidden bg-[#0A0A09] cursor-pointer select-none"
            >
              {/* Shot Frame Layer with Compositor-Only Camera Drift */}
              {!brokenImages[activeFrame.shot.url] ? (
                <img
                  key={activeFrame.shot.id}
                  src={activeFrame.shot.url}
                  alt={activeFrame.shot.label}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setBrokenImages((prev) => ({
                      ...prev,
                      [activeFrame.shot!.url]: true,
                    }))
                  }
                  style={activeMotionStyle}
                  className={`w-full h-full transition-opacity duration-200 ${
                    cropToFill ? 'object-cover' : 'object-contain bg-black'
                  }`}
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#23201D] via-[#151413] to-[#090908] flex flex-col items-center justify-center p-6 text-center gap-2">
                  <Clapperboard size={24} className="text-white/45" />
                  <span className="font-serif text-lg text-white/90">
                    {activeFrame.shot.label}
                  </span>
                </div>
              )}

              {/* Optional 2.39:1 Anamorphic Cinema Matte */}
              {cinemaMatte && previewAspectRatio === '16:9' && (
                <>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-[12%] bg-black z-10"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-[12%] bg-black z-10"
                  />
                </>
              )}

              {/* Measured Scrim & Shot Beat Subtitles */}
              {showCaptions && (
                <div
                  className={`pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/90 via-black/55 to-transparent px-4 sm:px-6 pt-12 ${
                    cinemaMatte && previewAspectRatio === '16:9' ? 'pb-8 sm:pb-10' : 'pb-4 sm:pb-5'
                  }`}
                >
                  <div className="max-w-2xl space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono text-white/75 tabular-nums">
                      <span>
                        Shot {String(activeFrame.shotIndex + 1).padStart(2, '0')}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-white/95">{activeFrame.shot.label}</span>
                      {activeFrame.shot.cameraNote && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-emerald-300/90">
                            {activeFrame.shot.cameraNote}
                          </span>
                        </>
                      )}
                    </div>
                    {activeFrame.shot.sceneBeat && (
                      <p className="font-serif text-sm sm:text-base text-white leading-snug line-clamp-2">
                        {activeFrame.shot.sceneBeat}
                      </p>
                    )}
                    {activeFrame.shot.audioCue && (
                      <p className="text-[11px] font-mono text-white/65 line-clamp-1">
                        Sound: {activeFrame.shot.audioCue}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Center Play Affordance when Paused */}
              {!isPlaying && (
                <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-black/20">
                  <span className="w-14 h-14 rounded-full bg-[#FAF8F5]/95 text-[#141413] flex items-center justify-center shadow-lg">
                    <Play size={22} className="fill-current ml-0.5" />
                  </span>
                </div>
              )}
            </div>
          ) : (
            /* CASE 4: Empty Slate (No Trailer & No Storyboard Shots Yet) */
            <div className="relative w-full h-full flex flex-col justify-between p-4 sm:p-6">
              {posterUrl && !brokenImages[posterUrl] ? (
                <img
                  src={posterUrl}
                  alt={title}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setBrokenImages((prev) => ({ ...prev, [posterUrl]: true }))
                  }
                  className="absolute inset-0 w-full h-full object-cover opacity-35"
                />
              ) : (
                <div className="absolute inset-0 bg-gradient-to-br from-[#23201D] via-[#141413] to-[#0B0B0A]" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/50 to-black/35" />

              <div className="relative z-10 flex items-center justify-between gap-2 text-[11px] font-mono text-white/70">
                <span>Preview Slate</span>
              </div>

              <div className="relative z-10 space-y-3 max-w-xl">
                <div className="space-y-1">
                  <h4 className="font-serif text-xl sm:text-3xl text-white leading-tight text-balance">
                    {emptyHeadline || title}
                  </h4>
                  {videoError ? (
                    <p className="text-xs text-amber-300/90 leading-relaxed">{videoError}</p>
                  ) : (
                    <p className="text-xs sm:text-sm text-white/75 line-clamp-2 leading-relaxed">
                      {emptyDescription ||
                        subtitle ||
                        'Add storyboard frames or direct an edition trailer to screen it here.'}
                    </p>
                  )}
                </div>

                {(primaryAction || secondaryAction) && (
                  <div className="flex flex-wrap items-center gap-2">
                    {primaryAction && (
                      <button
                        type="button"
                        data-testid={primaryAction.testId}
                        onClick={primaryAction.onClick}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-[#FAF8F5] hover:bg-white text-[#141413] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                      >
                        <Play size={13} className="fill-current" />
                        <span>{primaryAction.label}</span>
                      </button>
                    )}
                    {secondaryAction && (
                      <button
                        type="button"
                        onClick={secondaryAction.onClick}
                        className="min-h-[44px] px-4 py-2 rounded-xl border border-white/25 hover:border-white/55 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <Clapperboard size={13} />
                        <span>{secondaryAction.label}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Optional Rule-of-Thirds & Title-Safe Framing Guides Overlay */}
          {showFramingGuides && (
            <div
              aria-hidden="true"
              data-testid="salon-preview-framing-guides"
              className="pointer-events-none absolute inset-0 z-30"
            >
              <div className="absolute inset-y-0 left-1/3 w-px bg-white/25" />
              <div className="absolute inset-y-0 left-2/3 w-px bg-white/25" />
              <div className="absolute inset-x-0 top-1/3 h-px bg-white/25" />
              <div className="absolute inset-x-0 top-2/3 h-px bg-white/25" />
              <div className="absolute inset-[8%] border border-dashed border-white/20" />
            </div>
          )}

          {/* Discreet Active Aspect Ratio Corner Badge */}
          <div
            data-testid="salon-preview-aspect-badge"
            data-aspect-ratio={previewAspectRatio}
            aria-live="polite"
            aria-label={`Active frame format ${activeAspectSpec.label}`}
            className={`preview-aspect-ratio-badge pointer-events-none select-none absolute right-2.5 sm:right-3 z-30 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#0B0B0A]/80 backdrop-blur-md border border-white/20 shadow-sm text-[11px] font-mono tabular-nums text-white/95 tracking-tight transition-[top,opacity,transform] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
              cinemaMatte && previewAspectRatio === '16:9' && sourceMode === 'storyboard' && hasStoryboard
                ? 'top-[14%]'
                : 'top-2.5 sm:top-3'
            }`}
          >
            <span
              aria-hidden="true"
              className={`inline-block rounded-[2px] border border-emerald-300/90 shrink-0 ${
                previewAspectRatio === '16:9'
                  ? 'w-[13px] h-[8px]'
                  : previewAspectRatio === '9:16'
                  ? 'w-[8px] h-[12px]'
                  : 'w-[10px] h-[10px]'
              }`}
            />
            <span className="font-semibold">{activeAspectSpec.shortLabel}</span>
            <span className="text-white/65 font-sans text-[10px]">
              {activeAspectSpec.descriptor}
            </span>
            {cinemaMatte && previewAspectRatio === '16:9' && canPlayCurrentMode && (
              <span className="text-emerald-300/90">· 2.39:1</span>
            )}
          </div>
        </div>
      </div>

      {/* Precision Scrubber & Transport Controls */}
      {canPlayCurrentMode && (
        <div className="px-3.5 sm:px-5 pt-3 pb-3 border-t border-white/10 bg-[#141312] space-y-2.5">
          {/* Segmented Shot Timeline (Storyboard) or Continuous Bar (Video) */}
          {sourceMode === 'storyboard' && timeline.segments.length > 0 ? (
            <div
              data-testid="salon-preview-scrubber"
              aria-label="Storyboard shot timeline"
              className="flex items-center gap-1 w-full"
            >
              {timeline.segments.map((seg) => {
                const isPast = storyboardTimeSec >= seg.endSec;
                const isCurrent = activeFrame.shotIndex === seg.index;
                const fillPct = isPast
                  ? 100
                  : isCurrent
                  ? Math.round(activeFrame.shotProgress * 100)
                  : 0;
                const widthPct =
                  timeline.totalDurationSec > 0
                    ? (seg.durationSec / timeline.totalDurationSec) * 100
                    : 100 / timeline.segments.length;

                return (
                  <button
                    key={seg.shot.id}
                    type="button"
                    style={{ width: `${widthPct}%` }}
                    onClick={() => handleSeekTo(seg.startSec)}
                    title={`Shot ${String(seg.index + 1).padStart(2, '0')}: ${seg.shot.label} (${seg.durationSec}s)`}
                    aria-label={`Jump to shot ${seg.index + 1}: ${seg.shot.label}`}
                    className="group py-2 -my-1.5 cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-emerald-400 rounded-sm"
                  >
                    <span className="block h-1.5 w-full rounded-full bg-white/15 overflow-hidden group-hover:bg-white/25 transition-colors">
                      <span
                        className={`block h-full rounded-full transition-colors ${
                          isCurrent ? 'bg-emerald-400' : 'bg-white/75'
                        }`}
                        style={{ width: `${fillPct}%` }}
                      />
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div data-testid="salon-preview-scrubber" className="w-full flex items-center">
              <input
                type="range"
                aria-label="Seek video timeline"
                min={0}
                max={displayTotalSec > 0 ? displayTotalSec : 1}
                step={0.05}
                value={Math.min(displayCurrentSec, displayTotalSec || 1)}
                onChange={(e) => handleSeekTo(Number(e.target.value))}
                className="w-full h-1.5 accent-emerald-400 cursor-pointer bg-white/15 rounded-full"
              />
            </div>
          )}

          {/* Transport Controls Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="salon-preview-play-toggle"
                onClick={handleTogglePlay}
                aria-label={isPlaying ? 'Pause preview' : 'Play preview'}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#FAF8F5] hover:bg-white text-[#141413] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {isPlaying ? (
                  <>
                    <Pause size={13} className="fill-current" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play size={13} className="fill-current" />
                    <span>Play</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => handleStepShot(-1)}
                aria-label={sourceMode === 'storyboard' ? 'Previous shot' : 'Rewind 2 seconds'}
                title={sourceMode === 'storyboard' ? 'Previous shot' : 'Back 2s'}
                className="min-h-[40px] min-w-[40px] rounded-xl border border-white/15 hover:border-white/40 text-white/85 hover:text-white inline-flex items-center justify-center cursor-pointer"
              >
                <SkipBack size={14} />
              </button>

              <button
                type="button"
                onClick={() => handleStepShot(1)}
                aria-label={sourceMode === 'storyboard' ? 'Next shot' : 'Forward 2 seconds'}
                title={sourceMode === 'storyboard' ? 'Next shot' : 'Forward 2s'}
                className="min-h-[40px] min-w-[40px] rounded-xl border border-white/15 hover:border-white/40 text-white/85 hover:text-white inline-flex items-center justify-center cursor-pointer"
              >
                <SkipForward size={14} />
              </button>

              <span className="pl-1.5 text-xs font-mono text-white/75 tabular-nums whitespace-nowrap">
                {formatCinemaTimecode(displayCurrentSec)} / {formatCinemaTimecode(displayTotalSec)}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setPlaybackRateIdx((idx) => (idx + 1) % PLAYBACK_RATES.length)
                }
                aria-label={`Playback speed ${playbackRate}x`}
                title="Cycle playback speed"
                className="min-h-[40px] px-2.5 rounded-xl border border-white/15 hover:border-white/40 text-xs font-mono text-white/85 hover:text-white tabular-nums cursor-pointer whitespace-nowrap"
              >
                {playbackRate}x
              </button>

              <button
                type="button"
                onClick={() => setIsLooping((v) => !v)}
                aria-pressed={isLooping}
                aria-label={isLooping ? 'Disable loop' : 'Enable loop'}
                title={isLooping ? 'Loop: On' : 'Loop: Off'}
                className={`min-h-[40px] min-w-[40px] rounded-xl border inline-flex items-center justify-center cursor-pointer transition-colors ${
                  isLooping
                    ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-300'
                    : 'border-white/15 text-white/65 hover:text-white hover:border-white/40'
                }`}
              >
                <Repeat size={14} />
              </button>

              {sourceMode === 'video' ? (
                <button
                  type="button"
                  onClick={() => setIsMuted((v) => !v)}
                  aria-label={isMuted ? 'Unmute trailer' : 'Mute trailer'}
                  title={isMuted ? 'Unmute' : 'Mute'}
                  className="min-h-[40px] min-w-[40px] rounded-xl border border-white/15 hover:border-white/40 text-white/85 hover:text-white inline-flex items-center justify-center cursor-pointer"
                >
                  {isMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowCaptions((v) => !v)}
                  aria-pressed={showCaptions}
                  aria-label={showCaptions ? 'Hide shot captions' : 'Show shot captions'}
                  title={showCaptions ? 'Shot notes: On' : 'Shot notes: Off'}
                  className={`min-h-[40px] min-w-[40px] rounded-xl border inline-flex items-center justify-center cursor-pointer transition-colors ${
                    showCaptions
                      ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-300'
                      : 'border-white/15 text-white/65 hover:text-white hover:border-white/40'
                  }`}
                >
                  <Subtitles size={14} />
                </button>
              )}

              <button
                type="button"
                onClick={() => void handleToggleFullscreen()}
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen preview'}
                className="min-h-[40px] min-w-[40px] rounded-xl border border-white/15 hover:border-white/40 text-white/85 hover:text-white inline-flex items-center justify-center cursor-pointer"
              >
                {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
              </button>
            </div>
          </div>

          {/* Interactive Contact-Sheet Filmstrip (Storyboard Playback) */}
          {sourceMode === 'storyboard' && showFilmstrip && timeline.segments.length > 1 && (
            <div
              data-testid="salon-preview-filmstrip"
              className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1.5 border-t border-white/8"
            >
              {timeline.segments.map((seg) => {
                const isCurrent = activeFrame.shotIndex === seg.index;
                return (
                  <button
                    key={seg.shot.id}
                    type="button"
                    onClick={() => handleSelectShot(seg.index)}
                    className={`group shrink-0 flex items-center gap-2 pr-2.5 pl-1 py-1 rounded-xl border text-left transition-colors cursor-pointer ${
                      isCurrent
                        ? 'border-emerald-400/80 bg-emerald-500/12 text-white'
                        : 'border-white/10 bg-white/[0.03] text-white/70 hover:border-white/30 hover:text-white'
                    }`}
                  >
                    <div className="relative w-12 h-9 rounded-lg overflow-hidden bg-stone-900 shrink-0">
                      {!brokenImages[seg.shot.url] ? (
                        <img
                          src={seg.shot.url}
                          alt={seg.shot.label}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setBrokenImages((prev) => ({
                              ...prev,
                              [seg.shot.url]: true,
                            }))
                          }
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-white/40">
                          <Clapperboard size={12} />
                        </div>
                      )}
                      <span className="absolute bottom-0.5 left-0.5 px-1 rounded bg-black/75 text-[9px] font-mono text-white tabular-nums">
                        {String(seg.index + 1).padStart(2, '0')}
                      </span>
                    </div>
                    <div className="min-w-0 max-w-[110px]">
                      <div className="text-[11px] font-medium truncate">{seg.shot.label}</div>
                      <div className="text-[10px] font-mono text-white/55 tabular-nums">
                        {seg.durationSec}s
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Saved Framed Snapshots Recall Tray */}
      {savedSnapshots.length > 0 && (
        <div
          data-testid="salon-preview-snapshots-tray"
          className="px-3.5 sm:px-5 py-2.5 border-t border-white/10 bg-[#121110] space-y-2"
        >
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-white/60 tabular-nums">
            <span>Saved Frame Bookmarks · {savedSnapshots.length}</span>
            <span className="text-white/45">Click to recall framing</span>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {savedSnapshots.map((snap) => {
              const isSelected = activeSnapshotId === snap.id;
              return (
                <div
                  key={snap.id}
                  data-testid={`salon-preview-snapshot-item-${snap.id}`}
                  className={`shrink-0 flex items-center gap-1 rounded-xl border transition-colors ${
                    isSelected
                      ? 'border-emerald-400/75 bg-emerald-500/15 text-white'
                      : 'border-white/12 bg-white/[0.03] text-white/80 hover:border-white/30'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleRestoreSnapshot(snap)}
                    title={`Restore ${snap.aspectRatio} frame at ${snap.timecodeLabel}`}
                    className="flex items-center gap-2 pl-1.5 pr-2 py-1 text-left cursor-pointer"
                  >
                    <div className="relative w-11 h-8 rounded-md overflow-hidden bg-stone-900 shrink-0 flex items-center justify-center">
                      {snap.frameImageUrl && !brokenImages[snap.frameImageUrl] ? (
                        <img
                          src={snap.frameImageUrl}
                          alt={snap.shotLabel || `${snap.aspectRatio} frame`}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setBrokenImages((prev) => ({
                              ...prev,
                              [snap.frameImageUrl!]: true,
                            }))
                          }
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Clapperboard size={11} className="text-white/45" />
                      )}
                    </div>
                    <div className="min-w-0 max-w-[115px] leading-tight">
                      <div className="text-[11px] font-mono tabular-nums text-white/95 truncate">
                        {snap.aspectRatio} · {snap.timecodeLabel}
                      </div>
                      <div className="text-[10px] text-white/55 truncate">
                        {snap.shotLabel || (snap.cinemaMatte ? '2.39:1 Matte' : snap.cropToFill ? 'Fill' : 'Fit')}
                      </div>
                    </div>
                  </button>
                  {onDeleteSnapshot && (
                    <button
                      type="button"
                      onClick={() => void onDeleteSnapshot(snap.id)}
                      aria-label={`Remove ${snap.aspectRatio} frame bookmark`}
                      title="Remove bookmark"
                      className="min-h-[30px] min-w-[26px] pr-1.5 inline-flex items-center justify-center text-white/45 hover:text-red-300 cursor-pointer"
                    >
                      <X size={11} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Optional Footer Slot (Edition Metadata & Actions Bar) */}
      {footerSlot}
    </div>
  );
};

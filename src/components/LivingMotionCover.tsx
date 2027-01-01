import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Film, Pause, Play } from 'lucide-react';
import { resolvePlayableTrailerUrl } from '../services/geminiService';
import { getDirectFallbackMediaUrl, resolveCdnMediaUrl } from '../services/mediaCdn';
import { isConstrainedMobileBrowser } from '../utils/mobileRuntime';

export function isMotionVideoUrl(url?: string | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  return (
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('data:video/') ||
    /\/api\/gemini\/zine-trailer\/[^/]+\/media/i.test(trimmed) ||
    /\.(mp4|webm|mov)(\?.*)?$/i.test(trimmed)
  );
}

interface LivingMotionCoverProps {
  videoUrl?: string | null;
  posterUrl?: string | null;
  alt: string;
  /** Whether living motion cover is enabled on this edition */
  enabled?: boolean;
  className?: string;
  imgClassName?: string;
  videoClassName?: string;
  /** Compact control layout for exhibition/archive cards */
  compact?: boolean;
  /** Position of the play/pause control */
  controlPosition?: 'bottom-left' | 'bottom-right';
  onPosterError?: () => void;
  fallbackContent?: React.ReactNode;
}

export const LivingMotionCover: React.FC<LivingMotionCoverProps> = ({
  videoUrl,
  posterUrl,
  alt,
  enabled = true,
  className = '',
  imgClassName = 'w-full h-full object-cover',
  videoClassName,
  compact = false,
  controlPosition = 'bottom-left',
  onPosterError,
  fallbackContent,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [resolvedSrc, setResolvedSrc] = useState<string | null>(null);
  const [videoReady, setVideoReady] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [posterFailed, setPosterFailed] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  const mobileConstrained = useMemo(() => isConstrainedMobileBrowser(), []);
  const [isPaused, setIsPaused] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    if (isConstrainedMobileBrowser()) return true;
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  });

  const canPlayVideo = Boolean(enabled && isMotionVideoUrl(videoUrl) && !videoFailed);
  const shouldActivateDecoder = canPlayVideo && (!mobileConstrained || !isPaused);

  const optimizedPosterUrl = useMemo(() => {
    if (!posterUrl) return '';
    return resolveCdnMediaUrl(posterUrl, {
      width: compact ? 640 : 960,
      quality: 78,
    });
  }, [posterUrl, compact]);

  const directPosterFallback = useMemo(
    () => (posterUrl ? getDirectFallbackMediaUrl(posterUrl) : ''),
    [posterUrl]
  );

  useEffect(() => {
    setPosterFailed(false);
  }, [posterUrl]);

  // Auto-pause offscreen videos to prevent simultaneous hardware decoder exhaustion
  useEffect(() => {
    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === 'undefined' || !canPlayVideo) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const nextVisible = entry.isIntersecting;
        setIsVisible(nextVisible);
        if (!nextVisible && mobileConstrained) {
          setIsPaused(true);
        }
      },
      { threshold: 0.1 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [canPlayVideo, mobileConstrained]);

  useEffect(() => {
    setVideoReady(false);
    setVideoFailed(false);

    if (!shouldActivateDecoder || !videoUrl || !isMotionVideoUrl(videoUrl)) {
      setResolvedSrc(null);
      return;
    }

    let cancelled = false;
    let createdBlobUrl: string | null = null;

    const loadStream = async () => {
      try {
        if (
          videoUrl.startsWith('blob:') ||
          (/^https?:\/\//i.test(videoUrl) && !/\/api\/gemini\/zine-trailer\/[^/]+\/media/i.test(videoUrl))
        ) {
          if (!cancelled) setResolvedSrc(videoUrl);
          return;
        }
        const playable = await resolvePlayableTrailerUrl(videoUrl);
        if (cancelled) {
          if (playable.startsWith('blob:')) URL.revokeObjectURL(playable);
          return;
        }
        if (playable.startsWith('blob:')) {
          createdBlobUrl = playable;
        }
        setResolvedSrc(playable);
      } catch {
        if (!cancelled) {
          setVideoFailed(true);
          setResolvedSrc(null);
        }
      }
    };

    void loadStream();

    return () => {
      cancelled = true;
      if (createdBlobUrl) {
        URL.revokeObjectURL(createdBlobUrl);
      }
    };
  }, [videoUrl, shouldActivateDecoder]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !resolvedSrc || !canPlayVideo) return;
    el.defaultMuted = true;
    el.muted = true;
    el.setAttribute('webkit-playsinline', 'true');
    if (isPaused || !isVisible) {
      el.pause();
    } else {
      el.play().catch(() => {
        // Browser autoplay policy blocked playback; keep stream warm so next tap plays immediately
        setIsPaused(true);
      });
    }
  }, [isPaused, isVisible, resolvedSrc, canPlayVideo, videoReady]);

  const handleTogglePlayback = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const el = videoRef.current;
    if (isPaused && el && resolvedSrc) {
      el.defaultMuted = true;
      el.muted = true;
      el.setAttribute('webkit-playsinline', 'true');
      void el.play().catch(() => {});
    }
    setIsPaused((prev) => !prev);
  };

  const handlePosterImgError = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (
      directPosterFallback &&
      img.dataset.cdnFallbackApplied !== '1' &&
      img.src !== directPosterFallback
    ) {
      img.dataset.cdnFallbackApplied = '1';
      img.src = directPosterFallback;
      return;
    }
    setPosterFailed(true);
    onPosterError?.();
  };

  const controlPositionClass =
    controlPosition === 'bottom-right' ? 'bottom-3 right-3' : 'bottom-3 left-3';

  return (
    <div ref={containerRef} className={`relative w-full h-full overflow-hidden ${className}`}>
      {/* Crisp Still-Frame Poster Fallback (always present underneath for zero flash/broken frames) */}
      {optimizedPosterUrl && !posterFailed ? (
        <img
          src={optimizedPosterUrl}
          alt={alt}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={handlePosterImgError}
          className={imgClassName}
        />
      ) : fallbackContent ? (
        fallbackContent
      ) : (
        <div className="w-full h-full bg-[#1C1917] flex items-center justify-center p-6 text-center">
          <span className="font-serif italic text-base text-[#FAF8F5]/80">{alt}</span>
        </div>
      )}

      {/* Calm Muted Looping Living Cover Video Layer (lazily mounted on mobile to avoid OOM) */}
      {shouldActivateDecoder && resolvedSrc && (
        <video
          ref={(node) => {
            videoRef.current = node;
            if (node) {
              node.defaultMuted = true;
              node.muted = true;
              node.setAttribute('webkit-playsinline', 'true');
            }
          }}
          src={resolvedSrc}
          poster={optimizedPosterUrl || undefined}
          muted
          loop
          playsInline
          autoPlay={!isPaused && isVisible}
          preload="metadata"
          aria-label={`Living motion cover for ${alt}`}
          data-testid="living-motion-cover-video"
          onCanPlay={() => setVideoReady(true)}
          onError={() => setVideoFailed(true)}
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${
            videoReady && !isPaused ? 'opacity-100' : 'opacity-0 pointer-events-none'
          } ${videoClassName || ''}`}
        />
      )}

      {/* Subtle Measured Play/Pause Affordance */}
      {canPlayVideo && (mobileConstrained || resolvedSrc) && (
        <button
          type="button"
          onClick={handleTogglePlayback}
          aria-label={isPaused ? 'Play living motion cover' : 'Pause living motion cover'}
          title={isPaused ? 'Play living cover' : 'Pause living cover'}
          data-testid="living-motion-cover-toggle"
          className={`no-print absolute ${controlPositionClass} z-20 inline-flex items-center gap-1.5 rounded-lg bg-black/75 hover:bg-black/90 text-white border border-white/20 backdrop-blur-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
            compact ? 'h-8 px-2.5 text-[9.5px]' : 'h-9 px-3 text-[10px]'
          } font-mono uppercase tracking-[0.14em] whitespace-nowrap`}
        >
          {isPaused ? (
            <>
              <Play size={compact ? 11 : 12} className="fill-current" />
              <span>{compact ? 'Motion' : 'Play cover'}</span>
            </>
          ) : (
            <>
              <Pause size={compact ? 11 : 12} />
              <span>{compact ? 'Pause' : 'Pause cover'}</span>
            </>
          )}
        </button>
      )}
    </div>
  );
};

export const LivingCoverIndicatorLabel: React.FC<{ active: boolean }> = ({ active }) => (
  <span className="inline-flex items-center gap-1 font-mono text-[9.5px] uppercase tracking-[0.15em]">
    <Film size={11} />
    <span>{active ? 'Living cover on' : 'Living cover off'}</span>
  </span>
);

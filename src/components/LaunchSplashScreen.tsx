import React, { useEffect, useRef, useState, useCallback } from 'react';
import { isSafeBootMode } from '../utils/mobileRuntime';

const SPLASH_VIDEO_SRC = '/assets/mimi-dice-splash-white.mp4';
const SPLASH_POSTER_SRC = '/assets/mimi-dice-splash-poster.png';
const FADE_DURATION_MS = 420;
const REDUCED_MOTION_HOLD_MS = 650;
const FAILSAFE_DISMISS_MS = 2800;

function shouldSkipLaunchSplash(): boolean {
  if (typeof window === 'undefined') return true;
  if (isSafeBootMode()) return true;
  const path = (window.location.pathname || '/').replace(/\/+$/, '').toLowerCase();
  if (path.startsWith('/embed/') || path === '/privacy' || path === '/tos') {
    return true;
  }
  const params = new URLSearchParams(window.location.search);
  if (params.get('nosplash') === '1') {
    return true;
  }
  return false;
}

export const LaunchSplashScreen: React.FC = () => {
  const [phase, setPhase] = useState<'showing' | 'fading' | 'done'>(() =>
    shouldSkipLaunchSplash() ? 'done' : 'showing'
  );
  const [reducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [videoFailed, setVideoFailed] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const dismissedRef = useRef(false);
  const unmountTimerRef = useRef<number | null>(null);
  const fallbackHoldTimerRef = useRef<number | null>(null);

  const beginFadeOut = useCallback(() => {
    if (dismissedRef.current) return;
    dismissedRef.current = true;
    setPhase('fading');
    unmountTimerRef.current = window.setTimeout(() => {
      setPhase('done');
    }, FADE_DURATION_MS);
  }, []);

  useEffect(() => {
    if (shouldSkipLaunchSplash()) return;

    const failsafeTimer = window.setTimeout(
      beginFadeOut,
      reducedMotion ? REDUCED_MOTION_HOLD_MS : FAILSAFE_DISMISS_MS
    );

    if (!reducedMotion && videoRef.current) {
      const playPromise = videoRef.current.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          setVideoFailed(true);
          fallbackHoldTimerRef.current = window.setTimeout(beginFadeOut, REDUCED_MOTION_HOLD_MS);
        });
      }
    }

    return () => {
      window.clearTimeout(failsafeTimer);
      if (fallbackHoldTimerRef.current !== null) {
        window.clearTimeout(fallbackHoldTimerRef.current);
      }
      if (unmountTimerRef.current !== null) {
        window.clearTimeout(unmountTimerRef.current);
      }
    };
  }, [beginFadeOut, reducedMotion]);

  if (phase === 'done') {
    return null;
  }

  return (
    <div
      data-testid="launch-splash-screen"
      role="status"
      aria-label="Loading mimi.you"
      onClick={beginFadeOut}
      className={`fixed inset-0 z-[9999] bg-[#FFFFFF] flex items-center justify-center transition-opacity duration-[420ms] ease-out cursor-pointer select-none ${
        phase === 'fading' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="w-36 h-36 sm:w-44 sm:h-44 flex items-center justify-center bg-[#FFFFFF]">
        {reducedMotion || videoFailed ? (
          <img
            src={SPLASH_POSTER_SRC}
            alt="Mimi::you"
            className="w-full h-full object-contain block"
            draggable={false}
          />
        ) : (
          <video
            ref={videoRef}
            src={SPLASH_VIDEO_SRC}
            autoPlay
            muted
            playsInline
            preload="auto"
            disablePictureInPicture
            onEnded={beginFadeOut}
            onError={() => {
              setVideoFailed(true);
              if (fallbackHoldTimerRef.current === null) {
                fallbackHoldTimerRef.current = window.setTimeout(
                  beginFadeOut,
                  REDUCED_MOTION_HOLD_MS
                );
              }
            }}
            className="w-full h-full object-contain block bg-[#FFFFFF]"
          />
        )}
      </div>
    </div>
  );
};

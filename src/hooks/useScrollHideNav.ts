import { useEffect, useRef, useState } from 'react';
import type { Transition } from 'motion/react';

export const MIMI_NAV_VISIBILITY_EVENT = 'mimi:nav-visibility-change';

/**
 * Spring drawer physics:
 * - Opening: responsive pull-out with velvety deceleration and tactile spring settle (~420ms)
 * - Closing: taut, decisive drawer tuck into the viewport edge with zero bounce-back (~340ms)
 */
export const NAV_SPRING_DRAWER_OPEN: Transition = {
  y: { type: 'spring', stiffness: 340, damping: 26, mass: 0.9 },
  opacity: { duration: 0.2, ease: [0.22, 1, 0.36, 1] },
};

export const NAV_SPRING_DRAWER_CLOSE: Transition = {
  y: { type: 'spring', stiffness: 390, damping: 33, mass: 0.85 },
  opacity: { duration: 0.18, ease: [0.4, 0, 1, 1] },
};

export const NAV_REDUCED_MOTION_TRANSITION: Transition = {
  duration: 0.14,
  ease: 'easeOut',
};

export interface ScrollNavState {
  lastScrollY: number;
  accumulatedDelta: number;
  isHidden: boolean;
}

export interface ScrollNavOptions {
  /** Always reveal when scrollY is at or above this top zone (px). */
  topRevealOffset?: number;
  /** Do not begin hiding until scrolled past this offset from the top (px). */
  hideStartOffset?: number;
  /** Accumulated downward pixels required before tucking the nav away. */
  hideThreshold?: number;
  /** Accumulated upward pixels required before springing the nav back open. */
  revealThreshold?: number;
}

export interface ScrollNavMetrics {
  scrollY: number;
  viewportHeight?: number;
  documentHeight?: number;
}

const DEFAULT_OPTIONS: Required<ScrollNavOptions> = {
  topRevealOffset: 64,
  hideStartOffset: 110,
  hideThreshold: 48,
  revealThreshold: 20,
};

/**
 * Pure, deterministic state transition for scroll-driven nav drawer visibility.
 * Handles iOS elastic overscroll at the top & bottom and filters tiny micro-jitters.
 */
export function evaluateScrollNavVisibility(
  prev: ScrollNavState,
  metrics: ScrollNavMetrics,
  options: ScrollNavOptions = {}
): ScrollNavState {
  const cfg = { ...DEFAULT_OPTIONS, ...options };
  const currentY = Math.max(0, Number.isFinite(metrics.scrollY) ? metrics.scrollY : 0);

  // Always show near the top of the document (also guards iOS top rubber-banding)
  if (currentY <= cfg.topRevealOffset) {
    return {
      lastScrollY: currentY,
      accumulatedDelta: 0,
      isHidden: false,
    };
  }

  const delta = currentY - prev.lastScrollY;
  if (Math.abs(delta) < 1) {
    return prev;
  }

  // Guard iOS/mobile bottom rubber-band overscroll bounce so the nav doesn't flicker open at the bottom
  const hasDocMetrics =
    typeof metrics.viewportHeight === 'number' &&
    typeof metrics.documentHeight === 'number' &&
    metrics.documentHeight > metrics.viewportHeight + cfg.hideStartOffset;
  if (
    hasDocMetrics &&
    delta < 0 &&
    prev.isHidden &&
    currentY + metrics.viewportHeight! >= metrics.documentHeight! - 24
  ) {
    return {
      ...prev,
      lastScrollY: currentY,
      accumulatedDelta: 0,
    };
  }

  // Direction flip resets accumulated travel
  const sameDirection =
    (delta > 0 && prev.accumulatedDelta >= 0) ||
    (delta < 0 && prev.accumulatedDelta <= 0);
  const nextAccumulated = sameDirection ? prev.accumulatedDelta + delta : delta;

  if (nextAccumulated >= cfg.hideThreshold && currentY > cfg.hideStartOffset) {
    return {
      lastScrollY: currentY,
      accumulatedDelta: 0,
      isHidden: true,
    };
  }

  if (nextAccumulated <= -cfg.revealThreshold) {
    return {
      lastScrollY: currentY,
      accumulatedDelta: 0,
      isHidden: false,
    };
  }

  return {
    lastScrollY: currentY,
    accumulatedDelta: nextAccumulated,
    isHidden: prev.isHidden,
  };
}

function broadcastNavHiddenState(hidden: boolean): void {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.mimiNavHidden = hidden ? 'true' : 'false';
  }
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(
      new CustomEvent(MIMI_NAV_VISIBILITY_EVENT, { detail: { isHidden: hidden } })
    );
  }
}

export interface UseScrollHideNavParams extends ScrollNavOptions {
  /** Force nav open when drawers, menus, or modals are active. */
  lockedOpen?: boolean;
  /** Changing this key (e.g., active chamber) immediately reveals the nav. */
  resetKey?: string | number;
  /** Syncs global DOM state (`data-mimi-nav-hidden`) for companion chrome. */
  broadcastGlobal?: boolean;
}

/**
 * Tracks scroll direction with rAF throttling and returns whether the navigation
 * chrome should be tucked away (`isNavHidden`) plus an imperative `revealNav` helper.
 */
export function useScrollHideNav({
  lockedOpen = false,
  resetKey,
  broadcastGlobal = true,
  topRevealOffset = DEFAULT_OPTIONS.topRevealOffset,
  hideStartOffset = DEFAULT_OPTIONS.hideStartOffset,
  hideThreshold = DEFAULT_OPTIONS.hideThreshold,
  revealThreshold = DEFAULT_OPTIONS.revealThreshold,
}: UseScrollHideNavParams = {}) {
  const [isNavHidden, setIsNavHidden] = useState(false);
  const stateRef = useRef<ScrollNavState>({
    lastScrollY: typeof window !== 'undefined' ? window.scrollY || 0 : 0,
    accumulatedDelta: 0,
    isHidden: false,
  });
  const rafRef = useRef<number | null>(null);

  const revealNav = () => {
    const currentY = typeof window !== 'undefined' ? window.scrollY || 0 : 0;
    stateRef.current = {
      lastScrollY: currentY,
      accumulatedDelta: 0,
      isHidden: false,
    };
    setIsNavHidden(false);
  };

  // Reveal whenever lockedOpen becomes true or chamber changes
  useEffect(() => {
    if (lockedOpen) {
      revealNav();
    }
  }, [lockedOpen]);

  useEffect(() => {
    revealNav();
  }, [resetKey]);

  // Sync global dataset & custom event so companion elements (RibbonIndex, CorpsCornerWidget, sticky bars) move in lockstep
  useEffect(() => {
    if (!broadcastGlobal) return;
    broadcastNavHiddenState(isNavHidden);
  }, [isNavHidden, broadcastGlobal]);

  useEffect(() => {
    return () => {
      if (broadcastGlobal) {
        broadcastNavHiddenState(false);
      }
    };
  }, [broadcastGlobal]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (lockedOpen) return;

    const handleScroll = () => {
      if (rafRef.current !== null) return;
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        const next = evaluateScrollNavVisibility(
          stateRef.current,
          {
            scrollY: window.scrollY || document.documentElement.scrollTop || 0,
            viewportHeight: window.innerHeight,
            documentHeight: document.documentElement.scrollHeight,
          },
          {
            topRevealOffset,
            hideStartOffset,
            hideThreshold,
            revealThreshold,
          }
        );
        stateRef.current = next;
        setIsNavHidden((prev) => (prev === next.isHidden ? prev : next.isHidden));
      });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [lockedOpen, topRevealOffset, hideStartOffset, hideThreshold, revealThreshold]);

  return { isNavHidden, revealNav };
}

/**
 * Lightweight subscriber hook for companion chrome elements (RibbonIndex, CorpsCornerWidget)
 * that want to animate in lockstep with the primary nav drawer without duplicating scroll listeners.
 */
export function useGlobalNavHidden(): boolean {
  const [hidden, setHidden] = useState<boolean>(() => {
    if (typeof document === 'undefined') return false;
    return document.documentElement.dataset.mimiNavHidden === 'true';
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onVisibilityChange = (event: Event) => {
      const detail = (event as CustomEvent<{ isHidden?: boolean }>).detail;
      if (typeof detail?.isHidden === 'boolean') {
        setHidden(detail.isHidden);
      }
    };
    window.addEventListener(MIMI_NAV_VISIBILITY_EVENT, onVisibilityChange);
    return () => {
      window.removeEventListener(MIMI_NAV_VISIBILITY_EVENT, onVisibilityChange);
    };
  }, []);

  return hidden;
}

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { EditorialHapticCue, triggerEditorialHaptic } from '../utils/editorialHaptics';

/**
 * Paper-weight exhibition easing curve: swift, crisp onset with an unhurried,
 * zero-overshoot museum settle.
 */
export const ARCHIVAL_EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Damped museum-grade spring for rearranging Tailor profile cards, active rings,
 * and switching layout modes with crisp tactile settle and zero rubbery overshoot.
 */
export const TAILOR_SPRING = {
  type: 'spring',
  stiffness: 380,
  damping: 32,
  mass: 0.88,
} as const;

/**
 * Slightly softer damped spring for multi-column workspace reflows and large mode changes.
 */
export const TAILOR_LAYOUT_SPRING = {
  type: 'spring',
  stiffness: 320,
  damping: 30,
  mass: 0.94,
} as const;

/**
 * Silky damped transition dedicated to Framer Motion `layout="position"` projections
 * and smooth bidirectional elevation/shadow settling on `.tailor-chamber-grid` cards.
 * Delays `zIndex` drop on hover-out so the card's scaled floating shadow never clips
 * behind adjacent siblings while settling back to rest.
 */
export const TAILOR_REORDER_TRANSITION = {
  layout: {
    type: 'spring' as const,
    stiffness: 300,
    damping: 28,
    mass: 0.86,
  },
  y: {
    type: 'spring' as const,
    stiffness: 340,
    damping: 24,
    mass: 0.8,
  },
  scale: {
    type: 'spring' as const,
    stiffness: 340,
    damping: 24,
    mass: 0.8,
  },
  zIndex: {
    duration: 0,
    delay: 0.32,
  },
  boxShadow: {
    duration: 0.36,
    ease: ARCHIVAL_EASE,
  },
  opacity: {
    duration: 0.2,
    ease: ARCHIVAL_EASE,
  },
};

/**
 * Responsive damped spring tuned specifically for card hover depth scaling,
 * floating lift, and tactile elevation inside `.tailor-chamber-grid`.
 */
export const TAILOR_HOVER_SPRING = {
  type: 'spring',
  stiffness: 340,
  damping: 24,
  mass: 0.8,
} as const;

/**
 * Matching five-layer resting shadow so Framer Motion smoothly interpolates
 * contact edge, ambient cradle, directional drop, wide floating floor shadow,
 * and emerald rim glow on both hover-in and hover-out with zero snap.
 */
export const TAILOR_CARD_REST_SHADOW =
  '0 1px 2px 0 rgba(20, 20, 19, 0.05), 0 4px 10px -4px rgba(15, 14, 13, 0.045), 0 0 0 0 rgba(15, 14, 13, 0), 0 0 0 0 rgba(16, 158, 108, 0), 0 0 0 0 rgba(16, 158, 108, 0)';

/**
 * Tactile spring hover depth elevation and floating shadow scaling for profile
 * cards within `.tailor-chamber-grid`, pairing a poised lift + micro-scale with
 * a wide five-layer archival shadow and quiet emerald rim halo.
 */
export const TAILOR_CARD_HOVER = {
  y: -8,
  scale: 1.028,
  zIndex: 30,
  boxShadow:
    '0 30px 56px -18px rgba(15, 14, 13, 0.24), 0 14px 28px -10px rgba(15, 14, 13, 0.14), 0 4px 10px -2px rgba(15, 14, 13, 0.08), 0 2px 10px -2px rgba(16, 158, 108, 0.11), 0 0 22px -4px rgba(16, 158, 108, 0.20)',
  transition: {
    ...TAILOR_HOVER_SPRING,
    zIndex: { duration: 0, delay: 0 },
    boxShadow: { duration: 0.34, ease: ARCHIVAL_EASE },
  },
} as const;

/**
 * Gentler spring hover depth lift and floating shadow scaling for dense list cards
 * inside scrollable `.tailor-chamber-grid` containers.
 */
export const TAILOR_ROW_HOVER = {
  y: -4.5,
  scale: 1.015,
  zIndex: 24,
  boxShadow:
    '0 20px 38px -14px rgba(15, 14, 13, 0.21), 0 9px 18px -7px rgba(15, 14, 13, 0.12), 0 3px 8px -2px rgba(15, 14, 13, 0.07), 0 2px 7px -2px rgba(16, 158, 108, 0.09), 0 0 16px -4px rgba(16, 158, 108, 0.16)',
  transition: {
    ...TAILOR_HOVER_SPRING,
    zIndex: { duration: 0, delay: 0 },
    boxShadow: { duration: 0.28, ease: ARCHIVAL_EASE },
  },
} as const;

/**
 * Grounded press feedback compressing the floating shadow smoothly back toward
 * the surface when clicking a card inside `.tailor-chamber-grid`.
 */
export const TAILOR_CARD_TAP = {
  y: -2,
  scale: 0.986,
  boxShadow:
    '0 10px 20px -10px rgba(15, 14, 13, 0.19), 0 4px 10px -4px rgba(15, 14, 13, 0.10), 0 1px 3px 0 rgba(15, 14, 13, 0.06), 0 1px 4px 0 rgba(16, 158, 108, 0.08), 0 0 8px -3px rgba(16, 158, 108, 0.14)',
  transition: { type: 'spring', stiffness: 460, damping: 30, mass: 0.7 },
} as const;

export type SpreadTransitionStyle = 'book' | 'slide';

interface AnimatedSpreadStageProps {
  /** Unique plate identifier / index driving transitions */
  plateKey: string | number;
  /** +1 for forward turn, -1 for backward turn */
  direction: 1 | -1;
  /** Book-like 3D page turn or crisp horizontal exhibition slide */
  transitionStyle?: SpreadTransitionStyle;
  /** Show subtle archival center spine crease on desktop 2-page spreads */
  showSpineShadow?: boolean;
  /** Tailwind positioning class for aligning the desktop spine crease with the layout seam */
  spineOffsetClassName?: string;
  /** Optional boundary nudge counter to trigger subtle resistance feedback */
  boundaryPulse?: number;
  /** Optional swipe/keyboard handlers for cohesive spread turning */
  onTurnNext?: () => void;
  onTurnPrev?: () => void;
  canTurnNext?: boolean;
  canTurnPrev?: boolean;
  hapticsEnabled?: boolean;
  className?: string;
  children: React.ReactNode;
}

const BOOK_TURN_VARIANTS = {
  enter: ({ dir, reduced }: { dir: 1 | -1; reduced: boolean }) =>
    reduced
      ? { opacity: 0 }
      : {
          opacity: 0,
          x: dir > 0 ? 34 : -34,
          rotateY: dir > 0 ? 16 : -16,
          scale: 0.988,
          transformOrigin: dir > 0 ? 'left center' : 'right center',
        },
  center: ({ reduced }: { dir: 1 | -1; reduced: boolean }) =>
    reduced
      ? { opacity: 1 }
      : {
          opacity: 1,
          x: 0,
          rotateY: 0,
          scale: 1,
          transformOrigin: 'center center',
        },
  exit: ({ dir, reduced }: { dir: 1 | -1; reduced: boolean }) =>
    reduced
      ? { opacity: 0 }
      : {
          opacity: 0,
          x: dir > 0 ? -42 : 42,
          rotateY: dir > 0 ? -24 : 24,
          scale: 0.978,
          transformOrigin: dir > 0 ? 'left center' : 'right center',
        },
};

const SLIDE_VARIANTS = {
  enter: ({ dir, reduced }: { dir: 1 | -1; reduced: boolean }) =>
    reduced
      ? { opacity: 0 }
      : {
          opacity: 0,
          x: dir > 0 ? 52 : -52,
          scale: 0.992,
        },
  center: ({ reduced }: { dir: 1 | -1; reduced: boolean }) =>
    reduced
      ? { opacity: 1 }
      : {
          opacity: 1,
          x: 0,
          scale: 1,
        },
  exit: ({ dir, reduced }: { dir: 1 | -1; reduced: boolean }) =>
    reduced
      ? { opacity: 0 }
      : {
          opacity: 0,
          x: dir > 0 ? -40 : 40,
          scale: 0.994,
        },
};

/**
 * Editorial spread transition stage supporting:
 * - 'book': Smooth 3D book-like page turning with perspective, spine-anchored rotateY,
 *   ambient paper-leaf shadow sweep, and subtle desktop book gutter crease
 * - 'slide': Crisp directional exhibition slide with micro-scale depth settle
 * - Interactive horizontal touch swipe with live drag resistance preview & boundary pulse
 * - Degrades cleanly to calm opacity crossfade under `prefers-reduced-motion`
 */
export const AnimatedSpreadStage: React.FC<AnimatedSpreadStageProps> = ({
  plateKey,
  direction,
  transitionStyle = 'book',
  showSpineShadow = true,
  spineOffsetClassName = 'lg:left-[58.333%]',
  boundaryPulse = 0,
  onTurnNext,
  onTurnPrev,
  canTurnNext = false,
  canTurnPrev = false,
  hapticsEnabled = true,
  className = '',
  children,
}) => {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const touchStartXRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const isHorizontalSwipeRef = useRef<boolean>(false);
  const [nudgeDir, setNudgeDir] = useState<0 | 1 | -1>(0);
  const [dragPreviewX, setDragPreviewX] = useState<number>(0);

  const triggerBoundaryFeedback = useCallback(
    (dir: 1 | -1) => {
      triggerEditorialHaptic('boundary_resist', {
        enabled: hapticsEnabled,
        reducedMotion: prefersReducedMotion,
      });
      if (!prefersReducedMotion) {
        setNudgeDir(dir);
        window.setTimeout(() => setNudgeDir(0), 220);
      }
    },
    [hapticsEnabled, prefersReducedMotion]
  );

  useEffect(() => {
    if (boundaryPulse > 0) {
      triggerBoundaryFeedback(direction);
    }
  }, [boundaryPulse, direction, triggerBoundaryFeedback]);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    touchStartXRef.current = e.touches[0].clientX;
    touchStartYRef.current = e.touches[0].clientY;
    isHorizontalSwipeRef.current = false;
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (prefersReducedMotion) return;
    if (touchStartXRef.current === null || touchStartYRef.current === null) return;
    const touch = e.touches[0];
    if (!touch) return;
    const dx = touch.clientX - touchStartXRef.current;
    const dy = touch.clientY - touchStartYRef.current;

    if (!isHorizontalSwipeRef.current) {
      if (Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.35) {
        isHorizontalSwipeRef.current = true;
      } else {
        return;
      }
    }

    const resistingEdge = (dx < 0 && !canTurnNext) || (dx > 0 && !canTurnPrev);
    const maxOffset = resistingEdge ? 10 : 28;
    const damped = Math.max(-maxOffset, Math.min(maxOffset, dx * (resistingEdge ? 0.14 : 0.28)));
    setDragPreviewX(damped);
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    setDragPreviewX(0);
    if (touchStartXRef.current === null || touchStartYRef.current === null) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - touchStartXRef.current;
    const dy = touch.clientY - touchStartYRef.current;
    touchStartXRef.current = null;
    touchStartYRef.current = null;
    isHorizontalSwipeRef.current = false;

    // Require clear horizontal intent (> 48px and dominant over vertical scroll)
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.35) return;

    if (dx < 0) {
      if (canTurnNext && onTurnNext) {
        onTurnNext();
      } else {
        triggerBoundaryFeedback(1);
      }
    } else if (dx > 0) {
      if (canTurnPrev && onTurnPrev) {
        onTurnPrev();
      } else {
        triggerBoundaryFeedback(-1);
      }
    }
  };

  const handleTouchCancel = () => {
    touchStartXRef.current = null;
    touchStartYRef.current = null;
    isHorizontalSwipeRef.current = false;
    setDragPreviewX(0);
  };

  const isBookMode = transitionStyle === 'book';
  const variants = isBookMode ? BOOK_TURN_VARIANTS : SLIDE_VARIANTS;
  const customPayload = { dir: direction, reduced: prefersReducedMotion };

  return (
    <div
      data-testid="animated-spread-stage"
      data-transition-style={transitionStyle}
      className={`relative overflow-hidden ${isBookMode ? '[perspective:1800px]' : ''} ${className}`}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchCancel}
    >
      {/* Subtle Desktop Book Gutter / Spine Shadow in Book Mode */}
      {isBookMode && showSpineShadow && (
        <div
          aria-hidden="true"
          data-testid="spread-book-spine-shadow"
          className={`hidden lg:block pointer-events-none absolute inset-y-0 ${spineOffsetClassName} -translate-x-1/2 w-10 z-20 bg-[linear-gradient(90deg,rgba(20,20,19,0)_0%,rgba(20,20,19,0.06)_44%,rgba(20,20,19,0.12)_50%,rgba(255,255,255,0.22)_54%,rgba(20,20,19,0)_100%)]`}
        />
      )}

      <motion.div
        animate={
          nudgeDir !== 0
            ? { x: nudgeDir === 1 ? [-7, 0] : [7, 0] }
            : { x: dragPreviewX }
        }
        transition={
          dragPreviewX !== 0
            ? { duration: 0 }
            : { duration: 0.22, ease: ARCHIVAL_EASE }
        }
        className={`relative ${isBookMode ? '[transform-style:preserve-3d]' : ''}`}
      >
        <AnimatePresence mode="popLayout" initial={false} custom={customPayload}>
          <motion.div
            key={String(plateKey)}
            custom={customPayload}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{
              duration: prefersReducedMotion ? 0.14 : isBookMode ? 0.44 : 0.34,
              ease: ARCHIVAL_EASE,
            }}
            className={`relative w-full will-change-[transform,opacity] ${
              isBookMode && !prefersReducedMotion ? '[backface-visibility:hidden]' : ''
            }`}
          >
            {children}

            {/* Ambient Page-Leaf Shadow Sheen during Book Turn */}
            {isBookMode && !prefersReducedMotion && (
              <motion.div
                aria-hidden="true"
                initial={{
                  opacity: 0.22,
                  x: direction > 0 ? '35%' : '-35%',
                }}
                animate={{
                  opacity: 0,
                  x: direction > 0 ? '-15%' : '15%',
                }}
                exit={{
                  opacity: 0.18,
                  x: direction > 0 ? '-30%' : '30%',
                }}
                transition={{ duration: 0.42, ease: ARCHIVAL_EASE }}
                className={`pointer-events-none absolute inset-0 z-10 ${
                  direction > 0
                    ? 'bg-[linear-gradient(90deg,rgba(20,20,19,0)_20%,rgba(20,20,19,0.14)_52%,rgba(255,255,255,0.12)_64%,rgba(20,20,19,0)_90%)]'
                    : 'bg-[linear-gradient(270deg,rgba(20,20,19,0)_20%,rgba(20,20,19,0.14)_52%,rgba(255,255,255,0.12)_64%,rgba(20,20,19,0)_90%)]'
                }`}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </motion.div>
    </div>
  );
};

interface ScrollRevealPlateProps {
  /** Index for subtle stagger restraint */
  plateIndex?: number;
  className?: string;
  children: React.ReactNode;
}

/**
 * Understated scroll-mode plate reveal: calm exhibition entry with a 12px upward settle
 * and crisp opacity bloom. Strictly `once: true` so revisiting plates never flickers.
 */
export const ScrollRevealPlate: React.FC<ScrollRevealPlateProps> = ({
  plateIndex = 0,
  className = '',
  children,
}) => {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{
        duration: 0.42,
        delay: plateIndex === 0 ? 0.02 : 0.04,
        ease: ARCHIVAL_EASE,
      }}
    >
      {children}
    </motion.div>
  );
};

interface TactileEditorialButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  hapticCue?: EditorialHapticCue;
  hapticsEnabled?: boolean;
}

/**
 * Tactile editorial control with a quiet micro-detent (`scale: 0.982`) and coherent haptic cue.
 */
export const TactileEditorialButton: React.FC<TactileEditorialButtonProps> = ({
  hapticCue = 'ui_detent',
  hapticsEnabled = true,
  onClick,
  disabled,
  className = '',
  children,
  ...rest
}) => {
  const prefersReducedMotion = useReducedMotion();

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (disabled) return;
    triggerEditorialHaptic(hapticCue, {
      enabled: hapticsEnabled,
      reducedMotion: Boolean(prefersReducedMotion),
    });
    onClick?.(e);
  };

  return (
    <motion.button
      whileTap={disabled || prefersReducedMotion ? undefined : { scale: 0.982 }}
      transition={{ duration: 0.1, ease: ARCHIVAL_EASE }}
      disabled={disabled}
      onClick={handleClick}
      className={className}
      {...(rest as any)}
    >
      {children}
    </motion.button>
  );
};

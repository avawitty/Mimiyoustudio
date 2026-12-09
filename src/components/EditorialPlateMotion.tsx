import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { EditorialHapticCue, triggerEditorialHaptic } from '../utils/editorialHaptics';

/**
 * Paper-weight exhibition easing curve: swift, crisp onset with an unhurried,
 * zero-overshoot museum settle.
 */
export const ARCHIVAL_EASE = [0.22, 1, 0.36, 1] as const;

interface AnimatedSpreadStageProps {
  /** Unique plate identifier / index driving transitions */
  plateKey: string | number;
  /** +1 for forward turn, -1 for backward turn */
  direction: 1 | -1;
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

/**
 * Understated archival spread transition:
 * - Subtle directional horizontal paper drift (±22px)
 * - Soft opacity dissolve with micro-scale settle (0.992 → 1)
 * - Optional horizontal touch swipe gesture with tactile boundary resistance
 * - Degrades cleanly to instant opacity crossfade under `prefers-reduced-motion`
 */
export const AnimatedSpreadStage: React.FC<AnimatedSpreadStageProps> = ({
  plateKey,
  direction,
  boundaryPulse = 0,
  onTurnNext,
  onTurnPrev,
  canTurnNext = false,
  canTurnPrev = false,
  hapticsEnabled = true,
  className = '',
  children,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const touchStartXRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const [nudgeDir, setNudgeDir] = useState<0 | 1 | -1>(0);

  const triggerBoundaryFeedback = useCallback(
    (dir: 1 | -1) => {
      triggerEditorialHaptic('boundary_resist', {
        enabled: hapticsEnabled,
        reducedMotion: Boolean(prefersReducedMotion),
      });
      if (!prefersReducedMotion) {
        setNudgeDir(dir);
        window.setTimeout(() => setNudgeDir(0), 210);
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
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartXRef.current === null || touchStartYRef.current === null) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - touchStartXRef.current;
    const dy = touch.clientY - touchStartYRef.current;
    touchStartXRef.current = null;
    touchStartYRef.current = null;

    // Require clear horizontal intent (> 54px and dominant over vertical scroll)
    if (Math.abs(dx) < 54 || Math.abs(dx) < Math.abs(dy) * 1.45) return;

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

  const drift = prefersReducedMotion ? 0 : 22;

  return (
    <div
      className={`relative overflow-x-clip ${className}`}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <motion.div
        animate={
          nudgeDir === 0
            ? { x: 0 }
            : { x: nudgeDir === 1 ? [-6, 0] : [6, 0] }
        }
        transition={{ duration: 0.2, ease: ARCHIVAL_EASE }}
      >
        <AnimatePresence mode="wait" initial={false} custom={direction}>
          <motion.div
            key={String(plateKey)}
            custom={direction}
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, x: direction > 0 ? drift : -drift, scale: 0.994 }
            }
            animate={
              prefersReducedMotion
                ? { opacity: 1 }
                : { opacity: 1, x: 0, scale: 1 }
            }
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, x: direction > 0 ? -drift * 0.72 : drift * 0.72, scale: 0.996 }
            }
            transition={{
              duration: prefersReducedMotion ? 0.14 : 0.34,
              ease: ARCHIVAL_EASE,
            }}
            onAnimationComplete={() => {
              // Quietly settle without double-firing on exit
            }}
          >
            {children}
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
 * Tactile editorial control with a quiet micro-detent (`scale: 0.985`) and coherent haptic cue.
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

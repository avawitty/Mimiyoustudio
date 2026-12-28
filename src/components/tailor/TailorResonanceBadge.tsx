import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ARCHIVAL_EASE, TAILOR_SPRING } from '../EditorialPlateMotion';

interface TailorResonanceBadgeProps {
  score: number;
  label?: string;
  testId?: string;
  className?: string;
}

const RING_RADIUS = 5.5;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

/**
 * Animated archival resonance match score badge anchored to the top corner of
 * individual `.tailor-chamber-grid` profile cards. Renders a crisp radial meter
 * ring and percentage pill tinted by alignment tier.
 */
export const TailorResonanceBadge: React.FC<TailorResonanceBadgeProps> = ({
  score,
  label = 'Resonance match',
  testId,
  className = '',
}) => {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const clamped = Number.isFinite(score) ? Math.max(0, Math.min(100, Math.round(score))) : 0;
  const fraction = clamped / 100;

  const tier =
    clamped >= 80
      ? {
          badge:
            'border-[#109E6C]/70 bg-[#E6F7F0] dark:bg-emerald-950/95 text-[#0D7A53] dark:text-emerald-300 shadow-[0_3px_10px_-3px_rgba(16,158,108,0.38)]',
          ringTrack: 'stroke-[#109E6C]/22',
          ringArc: 'stroke-[#109E6C] dark:stroke-emerald-400',
          name: 'High resonance',
        }
      : clamped >= 55
      ? {
          badge:
            'border-amber-500/55 bg-[#FDF7EC] dark:bg-amber-950/90 text-amber-800 dark:text-amber-300 shadow-[0_3px_10px_-4px_rgba(180,120,24,0.28)]',
          ringTrack: 'stroke-amber-500/22',
          ringArc: 'stroke-amber-600 dark:stroke-amber-400',
          name: 'Moderate resonance',
        }
      : {
          badge:
            'border-nous-border bg-[#FAF8F4] dark:bg-zinc-900/95 text-nous-subtle shadow-[0_2px_6px_-2px_rgba(15,14,13,0.14)]',
          ringTrack: 'stroke-current/20',
          ringArc: 'stroke-current/60',
          name: 'Exploratory resonance',
        };

  return (
    <motion.div
      data-testid={testId}
      data-score={clamped}
      data-tier={clamped >= 80 ? 'high' : clamped >= 55 ? 'mid' : 'low'}
      data-parallax-layer="badge"
      title={`${label}: ${clamped}% (${tier.name})`}
      aria-label={`${label}: ${clamped} percent`}
      initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.85, y: -2 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      whileHover={prefersReducedMotion ? undefined : { scale: 1.07, y: -1 }}
      transition={prefersReducedMotion ? { duration: 0 } : TAILOR_SPRING}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      className={`pointer-events-auto absolute -top-2.5 right-3 z-20 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[9px] font-semibold tabular-nums tracking-[0.06em] backdrop-blur-sm select-none ${tier.badge} ${className}`}
    >
      <svg
        width="14"
        height="14"
        viewBox="0 0 14 14"
        aria-hidden="true"
        className="shrink-0 -rotate-90"
      >
        <circle
          cx="7"
          cy="7"
          r={RING_RADIUS}
          fill="none"
          strokeWidth="1.8"
          className={tier.ringTrack}
        />
        <motion.circle
          cx="7"
          cy="7"
          r={RING_RADIUS}
          fill="none"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeDasharray={RING_CIRCUMFERENCE}
          initial={prefersReducedMotion ? false : { strokeDashoffset: RING_CIRCUMFERENCE }}
          animate={{ strokeDashoffset: RING_CIRCUMFERENCE * (1 - fraction) }}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { duration: 0.65, ease: ARCHIVAL_EASE }
          }
          className={tier.ringArc}
        />
      </svg>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={clamped}
          initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
          transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.18, ease: ARCHIVAL_EASE }}
          className="leading-none"
        >
          {clamped}%
        </motion.span>
      </AnimatePresence>
    </motion.div>
  );
};

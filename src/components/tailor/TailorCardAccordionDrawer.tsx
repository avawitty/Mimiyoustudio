import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ARCHIVAL_EASE, TAILOR_SPRING } from '../EditorialPlateMotion';

export interface TailorAccordionWeight {
  label: string;
  value: number;
}

interface TailorCardAccordionDrawerProps {
  isOpen: boolean;
  drawerKey: string;
  weights: TailorAccordionWeight[];
  toneTags: string[];
  touchpoints: string[];
  summaryNote?: string;
  testId?: string;
  footer?: React.ReactNode;
}

/**
 * Inline expandable accordion drawer rendered inside individual `.tailor-chamber-grid`
 * profile cards to inspect deep aesthetic weights, tone tags, and touchpoint references.
 */
export const TailorCardAccordionDrawer: React.FC<TailorCardAccordionDrawerProps> = ({
  isOpen,
  drawerKey,
  weights,
  toneTags,
  touchpoints,
  summaryNote,
  testId,
  footer,
}) => {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const cleanWeights = weights.filter((w) => Number.isFinite(w.value));
  const cleanToneTags = toneTags.map((t) => t.trim()).filter(Boolean);
  const cleanTouchpoints = touchpoints.map((t) => t.trim()).filter(Boolean);

  return (
    <AnimatePresence initial={false}>
      {isOpen && (
        <motion.div
          key={drawerKey}
          data-testid={testId}
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
          animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, height: 'auto' }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
          transition={
            prefersReducedMotion
              ? { duration: 0.1 }
              : { ...TAILOR_SPRING, opacity: { duration: 0.18, ease: ARCHIVAL_EASE } }
          }
          className="relative z-10 overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="mt-3 pt-3 border-t border-nous-border/75 space-y-3 text-left">
            {summaryNote && (
              <p className="font-serif italic text-[12px] text-nous-subtle leading-relaxed">
                {summaryNote}
              </p>
            )}

            {cleanWeights.length > 0 && (
              <div className="space-y-1.5">
                <div className="font-mono text-[8.5px] uppercase tracking-[0.18em] text-[#0D7A53] dark:text-emerald-400 font-semibold">
                  Aesthetic Weights
                </div>
                <div className="space-y-1.5">
                  {cleanWeights.map((weight) => {
                    const clamped = Math.max(0, Math.min(100, Math.round(weight.value)));
                    return (
                      <div key={weight.label} className="space-y-0.5">
                        <div className="flex items-center justify-between gap-2 font-mono text-[8.5px]">
                          <span className="text-nous-subtle truncate">{weight.label}</span>
                          <span className="text-nous-text font-semibold tabular-nums shrink-0">
                            {clamped}%
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                          <motion.div
                            initial={prefersReducedMotion ? false : { width: 0 }}
                            animate={{ width: `${clamped}%` }}
                            transition={
                              prefersReducedMotion
                                ? { duration: 0 }
                                : { ...TAILOR_SPRING, delay: 0.04 }
                            }
                            className="h-full rounded-full bg-[#109E6C]"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {cleanToneTags.length > 0 && (
              <div className="space-y-1">
                <div className="font-mono text-[8.5px] uppercase tracking-[0.18em] text-nous-subtle">
                  Tone Tags
                </div>
                <div className="flex flex-wrap gap-1">
                  {cleanToneTags.map((tag, i) => (
                    <span
                      key={`${tag}-${i}`}
                      className="px-2 py-0.5 rounded-full border border-[#109E6C]/30 bg-[#E6F7F0]/65 dark:bg-emerald-950/45 font-mono text-[8.5px] uppercase tracking-[0.1em] text-[#0D7A53] dark:text-emerald-300"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {cleanTouchpoints.length > 0 && (
              <div className="space-y-1">
                <div className="font-mono text-[8.5px] uppercase tracking-[0.18em] text-nous-subtle">
                  Touchpoint References
                </div>
                <div className="flex flex-wrap gap-1">
                  {cleanTouchpoints.map((ref, i) => (
                    <span
                      key={`${ref}-${i}`}
                      className="px-2 py-0.5 rounded-md border border-nous-border bg-white/85 dark:bg-zinc-900/80 font-sans text-[10px] text-nous-text leading-snug"
                    >
                      {ref}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {footer && <div className="pt-0.5">{footer}</div>}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

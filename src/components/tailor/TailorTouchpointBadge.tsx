import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { BookOpen } from 'lucide-react';
import { TAILOR_SPRING } from '../EditorialPlateMotion';

interface TailorTouchpointBadgeProps {
  touchpoints: string[];
  active?: boolean;
  journalCount?: number;
  inspectHint?: string;
  onInspect: () => void;
  testId?: string;
}

interface PopoverCoords {
  top: number;
  left: number;
  placement: 'top' | 'bottom';
}

const POPOVER_WIDTH = 248;

/**
 * Interactive archival badge displaying the count of linked journal touchpoints
 * on individual `.tailor-chamber-grid` cards. Hovering or focusing reveals an
 * unclipped floating preview popover; clicking expands the card's drawer or
 * attribute inspector directly.
 */
export const TailorTouchpointBadge: React.FC<TailorTouchpointBadgeProps> = ({
  touchpoints,
  active = false,
  journalCount = 0,
  inspectHint = 'Click badge to inspect',
  onInspect,
  testId,
}) => {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const tooltipId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState<PopoverCoords | null>(null);

  const count = touchpoints.length;
  const preview =
    count > 0
      ? `${count} linked journal touchpoint${count === 1 ? '' : 's'}: ${touchpoints
          .slice(0, 3)
          .join(', ')}${count > 3 ? ` +${count - 3} more` : ''}`
      : 'No linked journal touchpoints yet — click to inspect';

  const updateCoords = useCallback(() => {
    const el = buttonRef.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    const margin = 10;
    const idealLeft = rect.left + rect.width / 2 - POPOVER_WIDTH / 2;
    const clampedLeft = Math.max(
      margin,
      Math.min(idealLeft, window.innerWidth - POPOVER_WIDTH - margin)
    );
    const spaceAbove = rect.top;
    const placement: 'top' | 'bottom' = spaceAbove > 140 ? 'top' : 'bottom';
    const top = placement === 'top' ? rect.top - 8 : rect.bottom + 8;
    setCoords({ top, left: clampedLeft, placement });
  }, []);

  const showPopover = useCallback(() => {
    updateCoords();
    setIsOpen(true);
  }, [updateCoords]);

  const hidePopover = useCallback(() => {
    setIsOpen(false);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const handleReposition = () => updateCoords();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('scroll', handleReposition, true);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('scroll', handleReposition, true);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('keydown', handleKey);
    };
  }, [isOpen, updateCoords]);

  const canPortal = typeof document !== 'undefined' && Boolean(document.body);
  const shownItems = touchpoints.slice(0, 4);
  const remainingCount = Math.max(0, count - shownItems.length);

  return (
    <>
      <motion.button
        ref={buttonRef}
        type="button"
        whileHover={prefersReducedMotion ? undefined : { scale: 1.07, y: -1 }}
        whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
        transition={prefersReducedMotion ? { duration: 0 } : TAILOR_SPRING}
        data-testid={testId}
        data-count={count}
        data-journal-count={journalCount}
        aria-label={preview}
        aria-pressed={active}
        aria-describedby={isOpen ? tooltipId : undefined}
        onMouseEnter={showPopover}
        onMouseLeave={hidePopover}
        onFocus={showPopover}
        onBlur={hidePopover}
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen(false);
          onInspect();
        }}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Escape') {
            setIsOpen(false);
          }
        }}
        className={`relative inline-flex items-center gap-1 px-2 py-0.5 rounded-full border font-mono text-[8.5px] leading-none tabular-nums transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
          active
            ? 'bg-[#0D7A53] dark:bg-[#109E6C] border-[#0D7A53] dark:border-[#109E6C] text-white font-semibold shadow-xs'
            : count > 0
            ? 'bg-[#E6F7F0]/85 dark:bg-emerald-950/55 border-[#109E6C]/40 text-[#0D7A53] dark:text-emerald-300 font-semibold hover:bg-[#E6F7F0] hover:border-[#109E6C]'
            : 'bg-white/75 dark:bg-zinc-900/70 border-nous-border/80 text-nous-subtle hover:text-nous-text hover:border-nous-text/40'
        }`}
      >
        <BookOpen className="w-2.5 h-2.5 shrink-0" />
        <span>{count}</span>
        {journalCount > 0 && !active && (
          <span
            aria-hidden="true"
            className="w-1.5 h-1.5 rounded-full bg-[#109E6C] dark:bg-emerald-400 shrink-0"
          />
        )}
      </motion.button>

      {canPortal &&
        createPortal(
          <AnimatePresence>
            {isOpen && coords && (
              <motion.div
                id={tooltipId}
                role="tooltip"
                data-testid={testId ? `${testId}-popover` : undefined}
                initial={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, y: coords.placement === 'top' ? 6 : -6, scale: 0.97 }
                }
                animate={
                  prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }
                }
                exit={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, y: coords.placement === 'top' ? 4 : -4, scale: 0.98 }
                }
                transition={prefersReducedMotion ? { duration: 0.08 } : TAILOR_SPRING}
                style={{
                  position: 'fixed',
                  top: coords.top,
                  left: coords.left,
                  width: POPOVER_WIDTH,
                  transform: coords.placement === 'top' ? 'translateY(-100%)' : undefined,
                  zIndex: 9999,
                }}
                className="pointer-events-none rounded-xl border border-[#109E6C]/35 bg-[#FAF8F4]/98 dark:bg-zinc-900/98 backdrop-blur-md shadow-[0_14px_34px_-12px_rgba(28,25,23,0.28),0_2px_8px_rgba(16,158,108,0.12)] p-2.5 text-left space-y-2"
              >
                <div className="flex items-center justify-between gap-2 border-b border-nous-border/70 pb-1.5">
                  <span className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-[#0D7A53] dark:text-emerald-300 font-semibold">
                    Journal Touchpoints
                  </span>
                  <span className="font-mono text-[8.5px] tabular-nums px-1.5 py-0.5 rounded-full bg-[#E6F7F0] dark:bg-emerald-950/70 text-[#0D7A53] dark:text-emerald-300 font-semibold">
                    {count}
                  </span>
                </div>

                {shownItems.length > 0 ? (
                  <ul className="space-y-1">
                    {shownItems.map((item, idx) => (
                      <li
                        key={`${item}-${idx}`}
                        className="flex items-start gap-1.5 text-[10.5px] leading-snug text-nous-text"
                      >
                        <span
                          aria-hidden="true"
                          className="mt-1.5 w-1 h-1 rounded-full bg-[#109E6C] shrink-0"
                        />
                        <span className="line-clamp-2">{item}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="font-serif italic text-[11px] text-nous-subtle leading-snug">
                    No linked journal touchpoints recorded yet.
                  </p>
                )}

                {remainingCount > 0 && (
                  <div className="font-mono text-[8.5px] text-nous-subtle">
                    +{remainingCount} more linked touchpoint{remainingCount === 1 ? '' : 's'}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-1 border-t border-nous-border/60 font-mono text-[8px] uppercase tracking-[0.12em] text-nous-subtle">
                  <span>{journalCount > 0 ? `${journalCount} from archive` : inspectHint}</span>
                  {journalCount > 0 && <span>Click</span>}
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
};

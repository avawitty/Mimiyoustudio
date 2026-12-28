import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { X } from 'lucide-react';
import { ARCHIVAL_EASE, TAILOR_SPRING } from '../EditorialPlateMotion';

interface TailorAttributeModalProps {
  open: boolean;
  onClose: () => void;
  eyebrow: string;
  title: string;
  subtitle?: string;
  badge?: string;
  testId?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Accessible archival dossier modal for inspecting deep aesthetic attributes
 * of individual cards inside `.tailor-chamber-grid`.
 */
export const TailorAttributeModal: React.FC<TailorAttributeModalProps> = ({
  open,
  onClose,
  eyebrow,
  title,
  subtitle,
  badge,
  testId = 'tailor-attribute-modal',
  footer,
  children,
}) => {
  const prefersReducedMotion = Boolean(useReducedMotion());

  useEffect(() => {
    if (!open || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="tailor-attribute-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0.08 : 0.2, ease: ARCHIVAL_EASE }}
          className="fixed inset-0 z-[120] flex items-center justify-center p-4 sm:p-6 bg-black/55 backdrop-blur-xs"
          onClick={onClose}
        >
          <motion.div
            key="tailor-attribute-panel"
            role="dialog"
            aria-modal="true"
            aria-label={title}
            data-testid={testId}
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 18, scale: 0.965 }
            }
            animate={
              prefersReducedMotion
                ? { opacity: 1 }
                : { opacity: 1, y: 0, scale: 1 }
            }
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 10, scale: 0.975 }
            }
            transition={
              prefersReducedMotion
                ? { duration: 0.1 }
                : { ...TAILOR_SPRING, opacity: { duration: 0.18, ease: ARCHIVAL_EASE } }
            }
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-3xl border border-nous-border bg-[#FBF9F5] dark:bg-[#151413] text-nous-text shadow-[0_28px_70px_-20px_rgba(0,0,0,0.45)] overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 px-5 sm:px-7 py-5 border-b border-nous-border/80 bg-white/70 dark:bg-zinc-900/60 shrink-0">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-emerald-400 font-semibold">
                    {eyebrow}
                  </span>
                  {badge && (
                    <span className="px-2 py-0.5 rounded-full bg-[#E6F7F0] dark:bg-emerald-950/60 border border-[#109E6C]/30 font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-300 font-semibold">
                      {badge}
                    </span>
                  )}
                </div>
                <h3 className="font-serif italic text-2xl sm:text-[1.7rem] leading-tight text-nous-text break-words">
                  {title}
                </h3>
                {subtitle && (
                  <p className="font-mono text-[10px] text-nous-subtle tracking-wide break-words">
                    {subtitle}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close attribute inspector"
                data-testid={`${testId}-close`}
                className="p-2 rounded-full border border-nous-border bg-white dark:bg-zinc-900 text-nous-subtle hover:text-nous-text hover:border-nous-text transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-5 space-y-5 min-w-0">
              {children}
            </div>

            {/* Footer */}
            {footer && (
              <div className="px-5 sm:px-7 py-3.5 border-t border-nous-border/80 bg-white/70 dark:bg-zinc-900/60 flex flex-wrap items-center justify-end gap-2 shrink-0">
                {footer}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};

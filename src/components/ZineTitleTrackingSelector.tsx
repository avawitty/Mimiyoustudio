import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Check, ChevronDown, MoveHorizontal } from 'lucide-react';
import {
  ZINE_TITLE_TRACKING_OPTIONS,
  ZineTitleTracking,
} from '../utils/editorialPresentation';
import { triggerEditorialHaptic } from '../utils/editorialHaptics';

export interface ZineTitleTrackingSelectorProps {
  value: ZineTitleTracking;
  onChange: (next: ZineTitleTracking) => void;
  /** Visual surface harmony: 'paper' for PublishedZineReader, 'workspace' for Studio AnalysisDisplay */
  variant?: 'paper' | 'workspace';
  align?: 'left' | 'right';
  hapticsEnabled?: boolean;
  className?: string;
}

export const ZineTitleTrackingSelector: React.FC<ZineTitleTrackingSelectorProps> = ({
  value,
  onChange,
  variant = 'paper',
  align = 'right',
  hapticsEnabled = true,
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const prefersReducedMotion = Boolean(useReducedMotion());

  const activeOption =
    ZINE_TITLE_TRACKING_OPTIONS.find((opt) => opt.id === value) ||
    ZINE_TITLE_TRACKING_OPTIONS[1];

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setIsOpen(false);
        triggerRef.current?.focus();
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const currentIdx = ZINE_TITLE_TRACKING_OPTIONS.findIndex(
          (opt) => opt.id === value
        );
        const step = event.key === 'ArrowDown' ? 1 : -1;
        const nextIdx =
          (currentIdx + step + ZINE_TITLE_TRACKING_OPTIONS.length) %
          ZINE_TITLE_TRACKING_OPTIONS.length;
        const nextTracking = ZINE_TITLE_TRACKING_OPTIONS[nextIdx].id;
        triggerEditorialHaptic('preset_select', { enabled: hapticsEnabled });
        onChange(nextTracking);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, value, onChange, hapticsEnabled]);

  const handleSelect = (tracking: ZineTitleTracking) => {
    if (tracking !== value) {
      triggerEditorialHaptic('preset_select', { enabled: hapticsEnabled });
      onChange(tracking);
    }
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  const isPaper = variant === 'paper';

  const triggerClasses = isPaper
    ? isOpen
      ? 'border-[#141413] bg-[#141413] text-white'
      : 'border-[#D8D3CA] bg-white text-[#141413] hover:border-[#141413]'
    : isOpen
    ? 'border-[#141413] bg-[#141413] text-[#FAF8F5] dark:border-[#F4F0E8] dark:bg-[#F4F0E8] dark:text-[#141413]'
    : 'border-nous-border bg-white/80 dark:bg-zinc-900/70 text-nous-text hover:border-[#141413] dark:hover:border-zinc-400';

  const panelClasses = isPaper
    ? 'bg-white border-[#D8D3CA] text-[#141413] shadow-lg'
    : 'bg-[#FAF8F5] dark:bg-zinc-900 border-nous-border text-nous-text shadow-lg';

  const headerBorderClass = isPaper ? 'border-[#E5E0D8]' : 'border-nous-border/70';
  const subtleTextClass = isPaper ? 'text-[#6E6A63]' : 'text-nous-subtle';

  return (
    <div
      ref={containerRef}
      data-testid="zine-title-tracking-selector"
      data-title-tracking={value}
      className={`relative inline-flex shrink-0 ${className}`}
    >
      <button
        ref={triggerRef}
        type="button"
        data-testid="zine-title-tracking-trigger"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={`Title letter spacing: ${activeOption.label} (${activeOption.numericLabel})`}
        title={`Title tracking: ${activeOption.label} (${activeOption.numericLabel}) — click to adjust letter spacing`}
        onClick={() => {
          triggerEditorialHaptic('ui_detent', { enabled: hapticsEnabled });
          setIsOpen((prev) => !prev);
        }}
        className={`px-2 py-1 sm:py-1.5 border inline-flex items-center gap-1.5 transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
          isPaper ? '' : 'rounded-md'
        } ${triggerClasses}`}
      >
        <MoveHorizontal size={11} aria-hidden="true" className="shrink-0 opacity-80" />
        <span className="font-mono text-[9px] sm:text-[9.5px] uppercase tracking-wider font-semibold">
          {activeOption.shortLabel}
        </span>
        <ChevronDown
          size={11}
          aria-hidden="true"
          className={`shrink-0 opacity-75 transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            role="listbox"
            aria-label="Zine title letter spacing"
            data-testid="zine-title-tracking-menu"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -3, scale: 0.98 }}
            transition={{ duration: prefersReducedMotion ? 0.1 : 0.16, ease: [0.16, 1, 0.3, 1] }}
            className={`absolute top-full mt-1.5 w-60 border z-50 overflow-hidden text-left ${
              align === 'left' ? 'left-0' : 'right-0'
            } ${isPaper ? '' : 'rounded-xl'} ${panelClasses}`}
          >
            <div
              className={`px-3.5 py-2 border-b ${headerBorderClass} flex items-center justify-between`}
            >
              <span
                className={`font-mono text-[9px] uppercase tracking-[0.2em] ${subtleTextClass}`}
              >
                Title Tracking
              </span>
              <span
                className={`font-mono text-[9px] tabular-nums ${subtleTextClass}`}
              >
                {activeOption.numericLabel}
              </span>
            </div>

            <div className="p-1.5 space-y-0.5">
              {ZINE_TITLE_TRACKING_OPTIONS.map((option) => {
                const isSelected = option.id === value;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    data-testid={`zine-title-tracking-option-${option.id}`}
                    onClick={() => handleSelect(option.id)}
                    className={`w-full px-2.5 py-2 text-left flex items-center justify-between gap-2.5 transition-colors duration-150 cursor-pointer ${
                      isPaper ? '' : 'rounded-lg'
                    } ${
                      isSelected
                        ? isPaper
                          ? 'bg-[#E6F7F0]/75 text-[#141413]'
                          : 'bg-[#109E6C]/12 text-nous-text'
                        : isPaper
                        ? 'text-[#141413] hover:bg-[#FAF8F5]'
                        : 'text-nous-text hover:bg-black/5 dark:hover:bg-white/5'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span
                        aria-hidden="true"
                        className={`w-9 h-7 border flex items-center justify-center font-mono text-[10px] font-semibold uppercase shrink-0 ${
                          isPaper ? '' : 'rounded-md'
                        } ${
                          isSelected
                            ? 'border-[#0D7A53] bg-[#0D7A53] text-white'
                            : isPaper
                            ? 'border-[#D8D3CA] bg-[#FAF8F5] text-[#141413]'
                            : 'border-nous-border bg-nous-base text-nous-text'
                        } ${option.previewClass}`}
                      >
                        AV
                      </span>
                      <span className="min-w-0">
                        <span className="flex items-center gap-1.5 text-xs leading-tight">
                          <span className="font-sans font-medium truncate">
                            {option.label}
                          </span>
                          <span
                            className={`font-mono text-[9px] tabular-nums ${subtleTextClass}`}
                          >
                            {option.numericLabel}
                          </span>
                        </span>
                        <span
                          className={`block font-mono text-[9px] tracking-wide truncate mt-0.5 ${subtleTextClass}`}
                        >
                          {option.description}
                        </span>
                      </span>
                    </span>
                    {isSelected && (
                      <Check
                        size={13}
                        aria-hidden="true"
                        className="shrink-0 text-[#0D7A53] dark:text-emerald-400"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

import React, { useRef } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Layers } from 'lucide-react';
import { TAILOR_SPRING } from '../EditorialPlateMotion';

export type TailorCardCategory = 'all' | 'active' | 'archived' | 'calibration';

export interface TailorCategoryCounts {
  all: number;
  active: number;
  archived: number;
  calibration: number;
}

interface TailorCategoryFilterPillsProps {
  value: TailorCardCategory;
  onChange: (next: TailorCardCategory) => void;
  counts: TailorCategoryCounts;
  layoutGroupId: string;
  /** Optional custom role-type chip labels per category slot. */
  labels?: Partial<Record<TailorCardCategory, string>>;
  /** Optional eyebrow label displayed at the start of the chip bar. */
  groupLabel?: string;
  ariaLabel?: string;
  testId?: string;
  compact?: boolean;
  className?: string;
}

const DEFAULT_CATEGORY_OPTIONS: Array<{ id: TailorCardCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'calibration', label: 'Calibration' },
  { id: 'archived', label: 'Archived' },
];

/**
 * Quiet archival category filter chip bar rendered directly above `.tailor-chamber-grid`
 * card collections to switch instantaneously by profile role type, paired with live
 * animated count badges and full WAI-ARIA keyboard tab navigation.
 */
export const TailorCategoryFilterPills: React.FC<TailorCategoryFilterPillsProps> = ({
  value,
  onChange,
  counts,
  layoutGroupId,
  labels,
  groupLabel = 'Role',
  ariaLabel = 'Filter tailor profile cards by role type',
  testId,
  compact = false,
  className = '',
}) => {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const currentIndex = DEFAULT_CATEGORY_OPTIONS.findIndex((opt) => opt.id === value);
    let nextIndex = -1;
    if (event.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % DEFAULT_CATEGORY_OPTIONS.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex =
        (currentIndex - 1 + DEFAULT_CATEGORY_OPTIONS.length) %
        DEFAULT_CATEGORY_OPTIONS.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = DEFAULT_CATEGORY_OPTIONS.length - 1;
    }
    if (nextIndex === -1) return;
    event.preventDefault();
    const nextOption = DEFAULT_CATEGORY_OPTIONS[nextIndex];
    onChange(nextOption.id);
    tabRefs.current[nextIndex]?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      data-testid={testId}
      onKeyDown={handleKeyDown}
      className={`inline-flex flex-wrap items-center gap-1 rounded-full border border-nous-border bg-[#F7F4EE]/90 dark:bg-zinc-900/75 p-1 ${className}`}
    >
      <span className="inline-flex items-center gap-1 pl-2 pr-1 font-mono text-[8px] uppercase tracking-[0.16em] text-nous-subtle/80 shrink-0 select-none">
        <Layers className="w-2.5 h-2.5 text-[#109E6C]" aria-hidden="true" />
        <span>{groupLabel}</span>
      </span>

      {DEFAULT_CATEGORY_OPTIONS.map((option, idx) => {
        const isActive = value === option.id;
        const count = counts[option.id];
        const isZero = count === 0;
        const displayLabel = labels?.[option.id] || option.label;
        return (
          <motion.button
            key={option.id}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            type="button"
            role="tab"
            tabIndex={isActive ? 0 : -1}
            aria-selected={isActive}
            data-testid={testId ? `${testId}-${option.id}` : undefined}
            data-count={count}
            whileHover={prefersReducedMotion ? undefined : { y: -0.5 }}
            whileTap={prefersReducedMotion ? undefined : { scale: 0.95 }}
            transition={prefersReducedMotion ? { duration: 0 } : TAILOR_SPRING}
            onClick={() => onChange(option.id)}
            className={`relative inline-flex items-center gap-1.5 rounded-full font-mono uppercase tracking-[0.12em] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#109E6C]/60 ${
              compact ? 'pl-2.5 pr-1.5 py-1 text-[8.5px]' : 'pl-3 pr-2 py-1.5 text-[9px]'
            } ${
              isActive
                ? 'text-white font-semibold'
                : isZero
                ? 'text-nous-subtle/60 hover:text-nous-text'
                : 'text-nous-subtle hover:text-nous-text'
            }`}
          >
            {isActive && (
              <motion.span
                layoutId={`${layoutGroupId}-active-pill`}
                aria-hidden="true"
                transition={prefersReducedMotion ? { duration: 0 } : TAILOR_SPRING}
                className="pointer-events-none absolute inset-0 rounded-full bg-[#0D7A53] dark:bg-[#109E6C] shadow-xs"
              />
            )}
            <span className="relative z-10">{displayLabel}</span>
            <motion.span
              key={`${option.id}-${count}`}
              initial={prefersReducedMotion ? false : { scale: 0.78, opacity: 0.7 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={prefersReducedMotion ? { duration: 0 } : TAILOR_SPRING}
              aria-label={`${count} matching`}
              data-testid={testId ? `${testId}-${option.id}-count` : undefined}
              className={`relative z-10 inline-flex items-center justify-center min-w-[16px] h-[16px] px-1 rounded-full tabular-nums text-[8px] leading-none font-semibold transition-colors ${
                isActive
                  ? 'bg-white/22 text-white'
                  : isZero
                  ? 'bg-black/[0.04] dark:bg-white/[0.05] text-nous-subtle/60'
                  : 'bg-white dark:bg-zinc-800 border border-nous-border/80 text-[#0D7A53] dark:text-emerald-300 shadow-[0_1px_1px_rgba(20,20,19,0.04)]'
              }`}
            >
              {count}
            </motion.span>
          </motion.button>
        );
      })}
    </div>
  );
};

import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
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
  ariaLabel?: string;
  testId?: string;
  compact?: boolean;
  className?: string;
}

const CATEGORY_OPTIONS: Array<{ id: TailorCardCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'archived', label: 'Archived' },
  { id: 'calibration', label: 'Calibration' },
];

/**
 * Quiet archival category filter pills rendered directly above `.tailor-chamber-grid`
 * card collections to switch instantaneously between All, Active, Archived, and Calibration,
 * paired with live animated count badges reflecting matching cards in real time.
 */
export const TailorCategoryFilterPills: React.FC<TailorCategoryFilterPillsProps> = ({
  value,
  onChange,
  counts,
  layoutGroupId,
  ariaLabel = 'Filter tailor profile cards by category',
  testId,
  compact = false,
  className = '',
}) => {
  const prefersReducedMotion = Boolean(useReducedMotion());

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      data-testid={testId}
      className={`inline-flex flex-wrap items-center gap-1 rounded-full border border-nous-border bg-[#F7F4EE]/90 dark:bg-zinc-900/75 p-1 ${className}`}
    >
      {CATEGORY_OPTIONS.map((option) => {
        const isActive = value === option.id;
        const count = counts[option.id];
        const isZero = count === 0;
        return (
          <button
            key={option.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            data-testid={testId ? `${testId}-${option.id}` : undefined}
            data-count={count}
            onClick={() => onChange(option.id)}
            className={`relative inline-flex items-center gap-1.5 rounded-full font-mono uppercase tracking-[0.13em] transition-colors cursor-pointer whitespace-nowrap ${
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
            <span className="relative z-10">{option.label}</span>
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
          </button>
        );
      })}
    </div>
  );
};

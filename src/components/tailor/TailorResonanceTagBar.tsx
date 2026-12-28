import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Sparkles, X } from 'lucide-react';
import { TAILOR_SPRING } from '../EditorialPlateMotion';
import type {
  TailorResonanceTagCount,
  TailorResonanceTagId,
} from '../../utils/tailorResonanceTags';

interface TailorResonanceTagBarProps {
  tags: TailorResonanceTagCount[];
  selectedTags: TailorResonanceTagId[];
  totalCount: number;
  onToggle: (tag: TailorResonanceTagId) => void;
  onClear: () => void;
  layoutGroupId: string;
  ariaLabel?: string;
  testId?: string;
  compact?: boolean;
  className?: string;
}

/**
 * Interactive resonance tag filter pill bar rendered directly above
 * `.tailor-chamber-grid` profile card collections to narrow creators and
 * profiles by curated aesthetic resonance (e.g., Cinematic, Minimal, Archival).
 */
export const TailorResonanceTagBar: React.FC<TailorResonanceTagBarProps> = ({
  tags,
  selectedTags,
  totalCount,
  onToggle,
  onClear,
  layoutGroupId,
  ariaLabel = 'Filter profile cards by resonance tags',
  testId,
  compact = false,
  className = '',
}) => {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const isAllSelected = selectedTags.length === 0;

  if (tags.length === 0) return null;

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      data-testid={testId}
      className={`flex flex-wrap items-center gap-1.5 rounded-xl border border-nous-border/75 bg-[#FAF8F4]/90 dark:bg-zinc-900/65 px-2.5 py-1.5 ${className}`}
    >
      <span className="inline-flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.16em] text-nous-subtle/80 mr-0.5 shrink-0">
        <Sparkles className="w-2.5 h-2.5 text-[#109E6C]" aria-hidden="true" />
        <span>Resonance</span>
      </span>

      <motion.button
        type="button"
        layout="position"
        whileHover={prefersReducedMotion ? undefined : { y: -1 }}
        whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
        transition={prefersReducedMotion ? { duration: 0 } : TAILOR_SPRING}
        aria-pressed={isAllSelected}
        data-testid={testId ? `${testId}-all` : undefined}
        onClick={onClear}
        className={`relative inline-flex items-center gap-1 rounded-full border font-mono leading-none transition-colors cursor-pointer whitespace-nowrap ${
          compact
            ? 'px-2 py-1 text-[8.5px] tracking-[0.08em]'
            : 'px-2.5 py-1 text-[9px] tracking-[0.1em]'
        } ${
          isAllSelected
            ? 'border-[#0D7A53] dark:border-[#109E6C] text-white font-semibold'
            : 'border-nous-border bg-white/85 dark:bg-zinc-900/75 text-nous-subtle hover:text-nous-text hover:border-[#109E6C]/60'
        }`}
      >
        {isAllSelected && (
          <motion.span
            layoutId={`${layoutGroupId}-all-bg`}
            transition={prefersReducedMotion ? { duration: 0 } : TAILOR_SPRING}
            aria-hidden="true"
            className="absolute inset-0 rounded-full bg-[#0D7A53] dark:bg-[#109E6C]"
          />
        )}
        <span className="relative z-10">All</span>
        <span
          className={`relative z-10 tabular-nums text-[7.5px] ${
            isAllSelected ? 'text-white/85' : 'text-nous-subtle/70'
          }`}
        >
          {totalCount}
        </span>
      </motion.button>

      {tags.map((tag) => {
        const isSelected = selectedTags.includes(tag.id);
        const isEmpty = tag.count === 0 && !isSelected;
        return (
          <motion.button
            key={tag.id}
            type="button"
            layout="position"
            whileHover={prefersReducedMotion || isEmpty ? undefined : { y: -1 }}
            whileTap={prefersReducedMotion || isEmpty ? undefined : { scale: 0.94 }}
            transition={prefersReducedMotion ? { duration: 0 } : TAILOR_SPRING}
            aria-pressed={isSelected}
            disabled={isEmpty}
            data-testid={testId ? `${testId}-${tag.id}` : undefined}
            onClick={() => onToggle(tag.id)}
            className={`inline-flex items-center gap-1 rounded-full border font-mono leading-none transition-colors whitespace-nowrap ${
              compact
                ? 'px-2 py-1 text-[8.5px] tracking-[0.08em]'
                : 'px-2.5 py-1 text-[9px] tracking-[0.1em]'
            } ${
              isSelected
                ? 'border-[#0D7A53] dark:border-[#109E6C] bg-[#0D7A53] dark:bg-[#109E6C] text-white font-semibold shadow-xs cursor-pointer'
                : isEmpty
                ? 'border-nous-border/55 bg-white/45 dark:bg-zinc-900/35 text-nous-subtle/45 cursor-not-allowed'
                : 'border-nous-border bg-white/85 dark:bg-zinc-900/75 text-nous-subtle hover:text-nous-text hover:border-[#109E6C]/60 cursor-pointer'
            }`}
          >
            <span>{tag.label}</span>
            <span
              className={`tabular-nums text-[7.5px] ${
                isSelected
                  ? 'text-white/85'
                  : isEmpty
                  ? 'text-nous-subtle/40'
                  : 'text-nous-subtle/70'
              }`}
            >
              {tag.count}
            </span>
          </motion.button>
        );
      })}

      {selectedTags.length > 0 && (
        <button
          type="button"
          onClick={onClear}
          data-testid={testId ? `${testId}-clear` : undefined}
          aria-label={`Clear ${selectedTags.length} resonance tag filter${selectedTags.length === 1 ? '' : 's'}`}
          className="ml-auto inline-flex items-center gap-1 rounded-full border border-nous-border bg-white dark:bg-zinc-900 px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.12em] text-nous-subtle hover:text-[#0D7A53] dark:hover:text-emerald-300 hover:border-[#109E6C]/60 transition-colors cursor-pointer whitespace-nowrap"
        >
          <X className="w-2.5 h-2.5 shrink-0" />
          <span>Reset</span>
        </button>
      )}
    </div>
  );
};

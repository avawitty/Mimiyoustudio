import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Check, Search, Tag, X } from 'lucide-react';
import { TAILOR_SPRING } from '../EditorialPlateMotion';
import type {
  TailorFacetMatchMode,
  TailorFacetOption,
} from '../../utils/tailorFacetFilter';

interface TailorMultiSelectFilterBarProps {
  options: TailorFacetOption[];
  selectedIds: string[];
  onToggle: (id: string) => void;
  onClear: () => void;
  matchMode?: TailorFacetMatchMode;
  onMatchModeChange?: (next: TailorFacetMatchMode) => void;
  testId?: string;
  ariaLabel?: string;
  compact?: boolean;
  className?: string;
}

/**
 * Interactive archival multi-select tag filtering toolbar rendered above
 * `.tailor-chamber-grid` collections to narrow profile cards by calibration domains,
 * aesthetic lineages, and specific aesthetic traits.
 */
export const TailorMultiSelectFilterBar: React.FC<TailorMultiSelectFilterBarProps> = ({
  options,
  selectedIds,
  onToggle,
  onClear,
  matchMode = 'any',
  onMatchModeChange,
  testId,
  ariaLabel = 'Filter cards by calibration domain, aesthetic lineage, or trait tags',
  compact = false,
  className = '',
}) => {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [tagQuery, setTagQuery] = useState('');

  const filteredOptions = useMemo(() => {
    const q = tagQuery.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        o.group.toLowerCase().includes(q) ||
        selectedIds.includes(o.id)
    );
  }, [options, tagQuery, selectedIds]);

  if (options.length < 2) return null;

  const domainOptions = filteredOptions.filter((o) => o.group === 'domain');
  const lineageOptions = filteredOptions.filter((o) => o.group === 'lineage');
  const traitOptions = filteredOptions.filter((o) => o.group === 'trait');
  const activeCount = selectedIds.length;
  const showTagSearch = options.length >= 8;
  const selectedOptions = options.filter((o) => selectedIds.includes(o.id));

  const renderPill = (option: TailorFacetOption) => {
    const isSelected = selectedIds.includes(option.id);
    return (
      <motion.button
        key={option.id}
        layout="position"
        type="button"
        whileHover={prefersReducedMotion ? undefined : { y: -1 }}
        whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
        transition={prefersReducedMotion ? { duration: 0 } : TAILOR_SPRING}
        aria-pressed={isSelected}
        data-testid={testId ? `${testId}-opt-${option.id}` : undefined}
        onClick={() => onToggle(option.id)}
        className={`inline-flex items-center gap-1 rounded-full border font-mono leading-none transition-colors cursor-pointer whitespace-nowrap ${
          compact ? 'px-2 py-1 text-[8.5px] tracking-[0.08em]' : 'px-2.5 py-1 text-[9px] tracking-[0.1em]'
        } ${
          isSelected
            ? 'border-[#0D7A53] dark:border-[#109E6C] bg-[#0D7A53] dark:bg-[#109E6C] text-white font-semibold shadow-xs'
            : 'border-nous-border bg-white/85 dark:bg-zinc-900/75 text-nous-subtle hover:text-nous-text hover:border-[#109E6C]/60'
        }`}
      >
        {isSelected && <Check className="w-2.5 h-2.5 shrink-0" strokeWidth={2.75} />}
        <span className="capitalize">{option.label}</span>
        <span
          className={`tabular-nums text-[7.5px] ${
            isSelected ? 'text-white/85' : 'text-nous-subtle/70'
          }`}
        >
          {option.count}
        </span>
      </motion.button>
    );
  };

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      data-testid={testId}
      className={`rounded-xl border border-nous-border/75 bg-[#FAF8F4]/92 dark:bg-zinc-900/65 px-2.5 py-2 space-y-2 ${className}`}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        {domainOptions.length > 0 && (
          <div className="flex flex-wrap items-center gap-1">
            <span className="font-mono text-[8px] uppercase tracking-[0.16em] text-nous-subtle/75 mr-0.5">
              Domain
            </span>
            {domainOptions.map(renderPill)}
          </div>
        )}

        {domainOptions.length > 0 && (lineageOptions.length > 0 || traitOptions.length > 0) && (
          <span aria-hidden="true" className="hidden sm:inline-block h-3.5 w-px bg-nous-border" />
        )}

        {lineageOptions.length > 0 && (
          <div className="flex flex-wrap items-center gap-1">
            <span className="font-mono text-[8px] uppercase tracking-[0.16em] text-nous-subtle/75 mr-0.5">
              Lineage
            </span>
            {lineageOptions.map(renderPill)}
          </div>
        )}

        {lineageOptions.length > 0 && traitOptions.length > 0 && (
          <span aria-hidden="true" className="hidden sm:inline-block h-3.5 w-px bg-nous-border" />
        )}

        {traitOptions.length > 0 && (
          <div className="flex flex-wrap items-center gap-1">
            <span className="inline-flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.16em] text-nous-subtle/75 mr-0.5">
              <Tag className="w-2.5 h-2.5 text-[#109E6C]" />
              <span>Traits</span>
            </span>
            {traitOptions.map(renderPill)}
          </div>
        )}

        {(showTagSearch || (activeCount >= 2 && onMatchModeChange)) && (
          <div className="ml-auto flex flex-wrap items-center gap-1.5">
            {showTagSearch && (
              <div className="relative flex items-center">
                <Search className="w-2.5 h-2.5 text-nous-subtle/70 pointer-events-none absolute left-2" />
                <input
                  type="text"
                  value={tagQuery}
                  onChange={(e) => setTagQuery(e.target.value)}
                  placeholder="Find tag..."
                  aria-label="Filter available trait tags"
                  data-testid={testId ? `${testId}-tag-search` : undefined}
                  className="w-24 sm:w-28 pl-6 pr-5 py-0.5 rounded-full border border-nous-border bg-white/90 dark:bg-zinc-900 font-mono text-[8.5px] text-nous-text placeholder:text-nous-subtle/60 focus:outline-none focus:border-[#109E6C]"
                />
                {tagQuery && (
                  <button
                    type="button"
                    aria-label="Clear tag search"
                    onClick={() => setTagQuery('')}
                    className="absolute right-1.5 text-nous-subtle hover:text-nous-text cursor-pointer"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>
            )}

            {activeCount >= 2 && onMatchModeChange && (
              <div
                role="radiogroup"
                aria-label="Tag match mode"
                data-testid={testId ? `${testId}-match-mode` : undefined}
                className="inline-flex items-center rounded-full border border-nous-border bg-white/90 dark:bg-zinc-900 p-0.5 font-mono text-[7.5px] uppercase tracking-[0.12em]"
              >
                {(['any', 'all'] as const).map((mode) => {
                  const selected = matchMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      data-testid={testId ? `${testId}-match-${mode}` : undefined}
                      onClick={() => onMatchModeChange(mode)}
                      className={`px-1.5 py-0.5 rounded-full transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#0D7A53] dark:bg-[#109E6C] text-white font-semibold'
                          : 'text-nous-subtle hover:text-nous-text'
                      }`}
                    >
                      {mode}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      <AnimatePresence initial={false}>
        {activeCount > 0 && (
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, height: 'auto' }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={prefersReducedMotion ? { duration: 0.08 } : TAILOR_SPRING}
            className="overflow-hidden"
          >
            <div className="flex flex-wrap items-center gap-1 pt-1.5 border-t border-nous-border/60">
              <span className="font-mono text-[7.5px] uppercase tracking-[0.14em] text-nous-subtle/80 mr-1">
                Active ({matchMode === 'all' && activeCount > 1 ? 'All' : 'Any'}):
              </span>
              {selectedOptions.map((opt) => (
                <button
                  key={`chip-${opt.id}`}
                  type="button"
                  onClick={() => onToggle(opt.id)}
                  aria-label={`Remove filter ${opt.label}`}
                  className="inline-flex items-center gap-1 rounded-full bg-[#E6F7F0] dark:bg-emerald-950/60 border border-[#109E6C]/35 px-2 py-0.5 font-mono text-[8px] text-[#0D7A53] dark:text-emerald-300 hover:bg-[#d5f0e5] transition-colors cursor-pointer"
                >
                  <span className="capitalize">{opt.label}</span>
                  <X className="w-2.5 h-2.5 shrink-0" />
                </button>
              ))}
              <button
                type="button"
                onClick={onClear}
                data-testid={testId ? `${testId}-clear` : undefined}
                aria-label={`Clear ${activeCount} active filter${activeCount === 1 ? '' : 's'}`}
                className="ml-auto inline-flex items-center gap-1 rounded-full border border-nous-border bg-white dark:bg-zinc-900 px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.12em] text-nous-subtle hover:text-[#0D7A53] dark:hover:text-emerald-300 hover:border-[#109E6C]/60 transition-colors cursor-pointer whitespace-nowrap"
              >
                <X className="w-2.5 h-2.5 shrink-0" />
                <span>Clear {activeCount}</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

import React from 'react';
import { Search, X } from 'lucide-react';

interface TailorGridSearchInputProps {
  value: string;
  onChange: (nextValue: string) => void;
  placeholder?: string;
  ariaLabel: string;
  matchCount: number;
  totalCount: number;
  testId?: string;
  compact?: boolean;
  className?: string;
}

/**
 * Minimal archival search and query filter input for `.tailor-chamber-grid` profile lists.
 * Supports instant filtering, Escape-to-clear, and live tabular match counts.
 */
export const TailorGridSearchInput: React.FC<TailorGridSearchInputProps> = ({
  value,
  onChange,
  placeholder = 'Filter by @handle, keyword, pigment, or style...',
  ariaLabel,
  matchCount,
  totalCount,
  testId = 'tailor-grid-search',
  compact = false,
  className = '',
}) => {
  const hasQuery = value.trim().length > 0;

  return (
    <div
      className={`relative flex items-center gap-2 rounded-xl border border-nous-border bg-white/85 dark:bg-zinc-900/80 transition-colors focus-within:border-[#109E6C] focus-within:ring-1 focus-within:ring-[#109E6C]/25 ${
        compact ? 'px-2.5 py-1.5' : 'px-3 py-2'
      } ${className}`}
    >
      <Search
        size={compact ? 12 : 13}
        aria-hidden="true"
        className="text-nous-subtle shrink-0"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && hasQuery) {
            e.preventDefault();
            onChange('');
          }
        }}
        placeholder={placeholder}
        aria-label={ariaLabel}
        data-testid={testId}
        className={`flex-1 min-w-0 bg-transparent font-sans text-nous-text placeholder:text-nous-subtle/75 focus:outline-none ${
          compact ? 'text-[11px]' : 'text-xs'
        }`}
      />
      {hasQuery && (
        <>
          <span
            data-testid={`${testId}-count`}
            className="font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-400 font-semibold tabular-nums shrink-0"
          >
            {matchCount}/{totalCount}
          </span>
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label={`Clear ${ariaLabel}`}
            data-testid={`${testId}-clear`}
            className="p-0.5 rounded-full text-nous-subtle hover:text-nous-text hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X size={compact ? 11 : 12} />
          </button>
        </>
      )}
    </div>
  );
};

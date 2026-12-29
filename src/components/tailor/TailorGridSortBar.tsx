import React, { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowDown,
  ArrowDownAZ,
  ArrowUp,
  ArrowUpAZ,
  ArrowUpDown,
  BookOpen,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  GripVertical,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { TAILOR_SPRING } from '../EditorialPlateMotion';
import type { TailorGridSortMode } from '../../utils/tailorGridOrder';

interface TailorGridSortBarProps {
  onSortAsc: () => void;
  onSortDesc: () => void;
  onSortResonance?: (direction?: 'asc' | 'desc') => void;
  onSortTouchpoints?: () => void;
  onSortDate?: (direction?: 'asc' | 'desc') => void;
  onResetOrder: () => void;
  hasCustomOrder: boolean;
  activeSort?: TailorGridSortMode;
  testId?: string;
  compact?: boolean;
  className?: string;
}

interface SortMenuOption {
  mode: TailorGridSortMode;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
  onSelect: () => void;
}

/**
 * Quiet archival sort toolbar featuring an interactive sorting dropdown menu
 * (Resonance Match Score, Recent Updates, Touchpoints, Name, Default Order)
 * paired with compact quick-order pills and a sliding Framer Motion active indicator.
 */
export const TailorGridSortBar: React.FC<TailorGridSortBarProps> = ({
  onSortAsc,
  onSortDesc,
  onSortResonance,
  onSortTouchpoints,
  onSortDate,
  onResetOrder,
  hasCustomOrder,
  activeSort = hasCustomOrder ? 'custom' : 'default',
  testId,
  compact = false,
  className = '',
}) => {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const indicatorLayoutId = `${testId || 'tailor-grid-sort'}-active-pill`;
  const [menuOpen, setMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const listboxId = useId();

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen]);

  const sortOptions: SortMenuOption[] = [
    ...(onSortResonance
      ? [
          {
            mode: 'resonance_desc' as const,
            label: 'Resonance Match (High → Low)',
            shortLabel: 'Resonance ↓',
            icon: Sparkles,
            onSelect: () => onSortResonance('desc'),
          },
          {
            mode: 'resonance_asc' as const,
            label: 'Resonance Match (Low → High)',
            shortLabel: 'Resonance ↑',
            icon: Sparkles,
            onSelect: () => onSortResonance('asc'),
          },
        ]
      : []),
    ...(onSortDate
      ? [
          {
            mode: 'date_desc' as const,
            label: 'Recent Updates (Newest)',
            shortLabel: 'Recent ↓',
            icon: CalendarClock,
            onSelect: () => onSortDate('desc'),
          },
          {
            mode: 'date_asc' as const,
            label: 'Recent Updates (Oldest)',
            shortLabel: 'Oldest ↑',
            icon: CalendarClock,
            onSelect: () => onSortDate('asc'),
          },
        ]
      : []),
    ...(onSortTouchpoints
      ? [
          {
            mode: 'touchpoints_desc' as const,
            label: 'Touchpoints (Most first)',
            shortLabel: 'Touchpoints ↓',
            icon: BookOpen,
            onSelect: () => onSortTouchpoints(),
          },
        ]
      : []),
    {
      mode: 'alpha_asc',
      label: 'Name (A–Z)',
      shortLabel: 'A–Z',
      icon: ArrowDownAZ,
      onSelect: onSortAsc,
    },
    {
      mode: 'alpha_desc',
      label: 'Name (Z–A)',
      shortLabel: 'Z–A',
      icon: ArrowUpAZ,
      onSelect: onSortDesc,
    },
    {
      mode: 'default',
      label: 'Default Order',
      shortLabel: 'Default',
      icon: RotateCcw,
      onSelect: onResetOrder,
    },
  ];

  useEffect(() => {
    if (!menuOpen) return;
    const activeIndex = Math.max(
      0,
      sortOptions.findIndex((opt) => opt.mode === activeSort)
    );
    const frame = window.requestAnimationFrame(() => {
      optionRefs.current[activeIndex]?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
    // Focus active option once when the dropdown opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menuOpen]);

  const handleMenuKeyDown = (e: React.KeyboardEvent<HTMLUListElement>) => {
    const count = sortOptions.length;
    if (count === 0) return;
    const currentIndex = optionRefs.current.findIndex(
      (btn) => btn === document.activeElement
    );
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      optionRefs.current[(currentIndex + 1 + count) % count]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      optionRefs.current[(currentIndex - 1 + count) % count]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      optionRefs.current[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      optionRefs.current[count - 1]?.focus();
    }
  };

  const activeOption = sortOptions.find((opt) => opt.mode === activeSort);
  const triggerLabel =
    activeOption && activeOption.mode !== 'default'
      ? activeOption.shortLabel
      : activeSort === 'custom'
      ? 'Custom'
      : 'Sort by';

  const pillBase = compact
    ? 'relative inline-flex items-center gap-1 px-2 py-1 rounded-full border font-mono text-[8.5px] uppercase tracking-[0.12em] transition-colors cursor-pointer whitespace-nowrap overflow-hidden'
    : 'relative inline-flex items-center gap-1 px-2.5 py-1 rounded-full border font-mono text-[9px] uppercase tracking-[0.13em] transition-colors cursor-pointer whitespace-nowrap overflow-hidden';

  const activePillClass =
    'border-transparent text-[#0D7A53] dark:text-emerald-300 font-semibold';
  const idlePillClass =
    'border-nous-border bg-white/80 dark:bg-zinc-900/75 text-nous-subtle hover:text-nous-text hover:border-[#109E6C]/50';

  const renderActiveBackdrop = () => (
    <motion.span
      layoutId={indicatorLayoutId}
      aria-hidden="true"
      transition={prefersReducedMotion ? { duration: 0 } : TAILOR_SPRING}
      className="pointer-events-none absolute inset-0 rounded-full border border-[#109E6C] bg-[#E6F7F0] dark:bg-emerald-950/55 shadow-xs"
    />
  );

  const isResonanceActive =
    activeSort === 'resonance_desc' || activeSort === 'resonance_asc';
  const isTouchpointsActive =
    activeSort === 'touchpoints_desc' || activeSort === 'touchpoints_asc';
  const isDateActive = activeSort === 'date_desc' || activeSort === 'date_asc';

  return (
    <div
      data-testid={testId}
      className={`flex flex-wrap items-center gap-1.5 ${className}`}
    >
      {/* Interactive Sorting Dropdown Control */}
      <div ref={dropdownRef} className="relative">
        <motion.button
          ref={triggerRef}
          type="button"
          whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
          transition={prefersReducedMotion ? { duration: 0 } : TAILOR_SPRING}
          onClick={() => setMenuOpen((prev) => !prev)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' && !menuOpen) {
              e.preventDefault();
              setMenuOpen(true);
            }
          }}
          aria-haspopup="listbox"
          aria-expanded={menuOpen}
          aria-controls={listboxId}
          aria-label={`Sort profile cards${activeOption ? `, currently ${activeOption.label}` : ''}`}
          data-testid={testId ? `${testId}-dropdown` : undefined}
          className={`inline-flex items-center gap-1.5 rounded-full border font-mono uppercase tracking-[0.12em] transition-colors cursor-pointer whitespace-nowrap ${
            compact ? 'px-2.5 py-1 text-[8.5px]' : 'px-3 py-1 text-[9px]'
          } ${
            menuOpen || activeSort !== 'default'
              ? 'border-[#109E6C] bg-[#E6F7F0]/80 dark:bg-emerald-950/55 text-[#0D7A53] dark:text-emerald-300 font-semibold shadow-xs'
              : 'border-nous-border bg-white/90 dark:bg-zinc-900/85 text-nous-text hover:border-[#109E6C]/60'
          }`}
        >
          <ArrowUpDown className="w-3 h-3 shrink-0" />
          <span>{triggerLabel}</span>
          <ChevronDown
            className={`w-3 h-3 shrink-0 transition-transform duration-200 ${
              menuOpen ? 'rotate-180' : ''
            }`}
          />
        </motion.button>

        <AnimatePresence>
          {menuOpen && (
            <motion.ul
              id={listboxId}
              role="listbox"
              aria-label="Order profile cards by"
              data-testid={testId ? `${testId}-menu` : undefined}
              onKeyDown={handleMenuKeyDown}
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -5, scale: 0.96 }}
              animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.96 }}
              transition={prefersReducedMotion ? { duration: 0.1 } : TAILOR_SPRING}
              className="absolute left-0 sm:left-auto sm:right-0 top-full mt-1.5 z-50 min-w-[228px] rounded-xl border border-nous-border bg-[#FAF8F4]/98 dark:bg-zinc-900/98 backdrop-blur-md p-1 shadow-[0_16px_38px_-14px_rgba(15,14,13,0.28),0_4px_12px_-4px_rgba(15,14,13,0.12)]"
            >
              {sortOptions.map((opt, idx) => {
                const Icon = opt.icon;
                const selected = activeSort === opt.mode;
                return (
                  <li key={opt.mode} role="option" aria-selected={selected}>
                    <button
                      ref={(el) => {
                        optionRefs.current[idx] = el;
                      }}
                      type="button"
                      data-testid={testId ? `${testId}-option-${opt.mode}` : undefined}
                      onClick={() => {
                        opt.onSelect();
                        setMenuOpen(false);
                        triggerRef.current?.focus();
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg font-mono text-[9.5px] uppercase tracking-[0.09em] text-left transition-colors cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-[#109E6C] ${
                        selected
                          ? 'bg-[#E6F7F0] dark:bg-emerald-950/65 text-[#0D7A53] dark:text-emerald-300 font-semibold'
                          : 'text-nous-text/85 hover:bg-black/5 dark:hover:bg-white/10 focus-visible:bg-black/5 dark:focus-visible:bg-white/10'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <Icon className="w-3 h-3 shrink-0 opacity-80" />
                        <span className="truncate">{opt.label}</span>
                      </span>
                      {selected && <Check className="w-3 h-3 shrink-0" />}
                    </button>
                  </li>
                );
              })}
            </motion.ul>
          )}
        </AnimatePresence>
      </div>

      {onSortResonance && (
        <motion.button
          type="button"
          whileTap={prefersReducedMotion ? undefined : { scale: 0.95 }}
          transition={prefersReducedMotion ? { duration: 0 } : TAILOR_SPRING}
          onClick={() => onSortResonance()}
          title={
            activeSort === 'resonance_desc'
              ? 'Sorted by resonance match (highest first) — click for lowest first'
              : activeSort === 'resonance_asc'
              ? 'Sorted by resonance match (lowest first) — click for highest first'
              : 'Sort cards by resonance match score'
          }
          aria-label={
            activeSort === 'resonance_desc'
              ? 'Sort by resonance match ascending'
              : 'Sort by resonance match descending'
          }
          aria-pressed={isResonanceActive}
          data-testid={testId ? `${testId}-resonance` : undefined}
          className={`${pillBase} ${isResonanceActive ? activePillClass : idlePillClass}`}
        >
          {isResonanceActive && renderActiveBackdrop()}
          <Sparkles className="relative z-10 w-3 h-3 shrink-0" />
          <span className="relative z-10">Resonance</span>
          {activeSort === 'resonance_desc' && (
            <ArrowDown className="relative z-10 w-2.5 h-2.5 shrink-0" />
          )}
          {activeSort === 'resonance_asc' && (
            <ArrowUp className="relative z-10 w-2.5 h-2.5 shrink-0" />
          )}
        </motion.button>
      )}
      {onSortTouchpoints && (
        <motion.button
          type="button"
          whileTap={prefersReducedMotion ? undefined : { scale: 0.95 }}
          transition={prefersReducedMotion ? { duration: 0 } : TAILOR_SPRING}
          onClick={onSortTouchpoints}
          title={
            activeSort === 'touchpoints_desc'
              ? 'Sorted by touchpoints (most first) — click for fewest first'
              : activeSort === 'touchpoints_asc'
              ? 'Sorted by touchpoints (fewest first) — click for most first'
              : 'Sort cards by linked touchpoint count'
          }
          aria-label={
            activeSort === 'touchpoints_desc'
              ? 'Sort by touchpoints ascending'
              : 'Sort by touchpoints descending'
          }
          aria-pressed={isTouchpointsActive}
          data-testid={testId ? `${testId}-touchpoints` : undefined}
          className={`${pillBase} ${isTouchpointsActive ? activePillClass : idlePillClass}`}
        >
          {isTouchpointsActive && renderActiveBackdrop()}
          <BookOpen className="relative z-10 w-3 h-3 shrink-0" />
          <span className="relative z-10">Touchpoints</span>
          {activeSort === 'touchpoints_desc' && (
            <ArrowDown className="relative z-10 w-2.5 h-2.5 shrink-0" />
          )}
          {activeSort === 'touchpoints_asc' && (
            <ArrowUp className="relative z-10 w-2.5 h-2.5 shrink-0" />
          )}
        </motion.button>
      )}
      {onSortDate && (
        <motion.button
          type="button"
          whileTap={prefersReducedMotion ? undefined : { scale: 0.95 }}
          transition={prefersReducedMotion ? { duration: 0 } : TAILOR_SPRING}
          onClick={() => onSortDate()}
          title={
            activeSort === 'date_desc'
              ? 'Sorted by recent updates (newest first) — click for oldest first'
              : activeSort === 'date_asc'
              ? 'Sorted by recent updates (oldest first) — click for newest first'
              : 'Sort cards by recent updates'
          }
          aria-label={
            activeSort === 'date_desc'
              ? 'Sort by recent updates oldest first'
              : 'Sort by recent updates newest first'
          }
          aria-pressed={isDateActive}
          data-testid={testId ? `${testId}-date` : undefined}
          className={`${pillBase} ${isDateActive ? activePillClass : idlePillClass}`}
        >
          {isDateActive && renderActiveBackdrop()}
          <CalendarClock className="relative z-10 w-3 h-3 shrink-0" />
          <span className="relative z-10">Updated</span>
          {activeSort === 'date_desc' && (
            <ArrowDown className="relative z-10 w-2.5 h-2.5 shrink-0" />
          )}
          {activeSort === 'date_asc' && (
            <ArrowUp className="relative z-10 w-2.5 h-2.5 shrink-0" />
          )}
        </motion.button>
      )}
      <motion.button
        type="button"
        whileTap={prefersReducedMotion ? undefined : { scale: 0.95 }}
        transition={prefersReducedMotion ? { duration: 0 } : TAILOR_SPRING}
        onClick={onSortAsc}
        title="Sort cards A to Z"
        aria-label="Sort cards A to Z"
        aria-pressed={activeSort === 'alpha_asc'}
        data-testid={testId ? `${testId}-asc` : undefined}
        className={`${pillBase} ${activeSort === 'alpha_asc' ? activePillClass : idlePillClass}`}
      >
        {activeSort === 'alpha_asc' && renderActiveBackdrop()}
        <ArrowDownAZ className="relative z-10 w-3 h-3 shrink-0" />
        <span className="relative z-10">A–Z</span>
      </motion.button>
      <motion.button
        type="button"
        whileTap={prefersReducedMotion ? undefined : { scale: 0.95 }}
        transition={prefersReducedMotion ? { duration: 0 } : TAILOR_SPRING}
        onClick={onSortDesc}
        title="Sort cards Z to A"
        aria-label="Sort cards Z to A"
        aria-pressed={activeSort === 'alpha_desc'}
        data-testid={testId ? `${testId}-desc` : undefined}
        className={`${pillBase} ${activeSort === 'alpha_desc' ? activePillClass : idlePillClass}`}
      >
        {activeSort === 'alpha_desc' && renderActiveBackdrop()}
        <ArrowUpAZ className="relative z-10 w-3 h-3 shrink-0" />
        <span className="relative z-10">Z–A</span>
      </motion.button>
      {hasCustomOrder && (
        <motion.button
          type="button"
          whileTap={prefersReducedMotion ? undefined : { scale: 0.95 }}
          transition={prefersReducedMotion ? { duration: 0 } : TAILOR_SPRING}
          onClick={onResetOrder}
          title="Reset to default order"
          aria-label="Reset card order"
          data-testid={testId ? `${testId}-reset` : undefined}
          className={`${pillBase} border-nous-border bg-transparent text-nous-subtle hover:text-nous-text hover:border-nous-text/50`}
        >
          <RotateCcw className="w-2.5 h-2.5 shrink-0" />
          <span>Reset</span>
        </motion.button>
      )}
    </div>
  );
};

interface TailorCardOrderControlsProps {
  label: string;
  orientation?: 'horizontal' | 'vertical';
  canMovePrev: boolean;
  canMoveNext: boolean;
  onMovePrev: () => void;
  onMoveNext: () => void;
  testIdPrefix?: string;
}

/**
 * Compact inline drag grip and quick nudge buttons for a single profile card.
 * Stops click propagation so sorting never toggles expansion or deletes a card.
 */
export const TailorCardOrderControls: React.FC<TailorCardOrderControlsProps> = ({
  label,
  orientation = 'horizontal',
  canMovePrev,
  canMoveNext,
  onMovePrev,
  onMoveNext,
  testIdPrefix,
}) => {
  const PrevIcon = orientation === 'vertical' ? ChevronUp : ChevronLeft;
  const NextIcon = orientation === 'vertical' ? ChevronDown : ChevronRight;
  const prevTitle = orientation === 'vertical' ? `Move ${label} up` : `Move ${label} earlier`;
  const nextTitle = orientation === 'vertical' ? `Move ${label} down` : `Move ${label} later`;

  return (
    <div
      className="inline-flex items-center gap-0.5 rounded-full border border-nous-border/75 bg-white/75 dark:bg-zinc-900/70 px-1 py-0.5 shrink-0"
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <span
        aria-hidden="true"
        title="Drag card to reorder"
        className="inline-flex items-center justify-center p-0.5 text-nous-subtle/60 hover:text-nous-text cursor-grab active:cursor-grabbing"
      >
        <GripVertical className="w-3 h-3" />
      </span>
      <button
        type="button"
        disabled={!canMovePrev}
        onClick={onMovePrev}
        aria-label={prevTitle}
        title={prevTitle}
        data-testid={testIdPrefix ? `${testIdPrefix}-prev` : undefined}
        className="inline-flex items-center justify-center p-0.5 rounded-full text-nous-subtle hover:text-[#0D7A53] dark:hover:text-emerald-300 hover:bg-[#E6F7F0]/70 dark:hover:bg-emerald-950/50 disabled:opacity-25 disabled:pointer-events-none transition-colors cursor-pointer"
      >
        <PrevIcon className="w-3 h-3" />
      </button>
      <button
        type="button"
        disabled={!canMoveNext}
        onClick={onMoveNext}
        aria-label={nextTitle}
        title={nextTitle}
        data-testid={testIdPrefix ? `${testIdPrefix}-next` : undefined}
        className="inline-flex items-center justify-center p-0.5 rounded-full text-nous-subtle hover:text-[#0D7A53] dark:hover:text-emerald-300 hover:bg-[#E6F7F0]/70 dark:hover:bg-emerald-950/50 disabled:opacity-25 disabled:pointer-events-none transition-colors cursor-pointer"
      >
        <NextIcon className="w-3 h-3" />
      </button>
    </div>
  );
};

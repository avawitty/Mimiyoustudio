import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Check,
  ChevronDown,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
} from 'lucide-react';
import { TAILOR_SPRING } from '../EditorialPlateMotion';
import {
  buildExportFilename,
  downloadTextFile,
  formatProfilesAsCsv,
  formatProfilesAsMarkdown,
  type TailorExportProfileRecord,
} from '../../utils/tailorProfileExport';

interface TailorExportMenuProps {
  collectionTitle: string;
  collectionSlug: string;
  records: TailorExportProfileRecord[];
  selectedIds: string[];
  onSelectAll?: () => void;
  onClearSelection?: () => void;
  testId?: string;
  compact?: boolean;
  className?: string;
}

/**
 * Archival export dropdown menu for `.tailor-chamber-grid` collections.
 * Exports either explicitly selected profile cards or all currently visible cards
 * as a formatted RFC 4180 CSV file, Markdown summary file, or copied Markdown text.
 */
export const TailorExportMenu: React.FC<TailorExportMenuProps> = ({
  collectionTitle,
  collectionSlug,
  records,
  selectedIds,
  onSelectAll,
  onClearSelection,
  testId = 'tailor-export-menu',
  compact = false,
  className = '',
}) => {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [open, setOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const feedbackTimerRef = useRef<number | null>(null);

  const selectedRecords =
    selectedIds.length > 0
      ? records.filter((r) => selectedIds.includes(r.id))
      : [];
  const targetRecords = selectedRecords.length > 0 ? selectedRecords : records;
  const isUsingSelection = selectedRecords.length > 0;
  const targetCount = targetRecords.length;
  const isDisabled = targetCount === 0;

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const showFeedback = (label: string) => {
    setFeedback(label);
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => setFeedback(null), 2200);
  };

  const handleExportCsv = () => {
    if (targetRecords.length === 0) return;
    const csv = formatProfilesAsCsv(targetRecords);
    const filename = buildExportFilename(collectionSlug, 'csv', targetRecords.length);
    downloadTextFile(csv, filename, 'text/csv;charset=utf-8');
    showFeedback(`CSV (${targetRecords.length})`);
    setOpen(false);
  };

  const handleExportMarkdown = () => {
    if (targetRecords.length === 0) return;
    const md = formatProfilesAsMarkdown(targetRecords, collectionTitle);
    const filename = buildExportFilename(collectionSlug, 'md', targetRecords.length);
    downloadTextFile(md, filename, 'text/markdown;charset=utf-8');
    showFeedback(`MD (${targetRecords.length})`);
    setOpen(false);
  };

  const handleCopyMarkdown = async () => {
    if (targetRecords.length === 0) return;
    const md = formatProfilesAsMarkdown(targetRecords, collectionTitle);
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(md);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = md;
        textarea.setAttribute('readonly', 'true');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      showFeedback('Copied MD');
      setOpen(false);
    } catch {
      showFeedback('Copy failed');
    }
  };

  return (
    <div ref={containerRef} className={`relative inline-flex shrink-0 ${className}`}>
      <motion.button
        type="button"
        whileHover={prefersReducedMotion || isDisabled ? undefined : { y: -1 }}
        whileTap={prefersReducedMotion || isDisabled ? undefined : { scale: 0.96 }}
        transition={prefersReducedMotion ? { duration: 0 } : TAILOR_SPRING}
        disabled={isDisabled}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Export ${isUsingSelection ? `${targetCount} selected` : `${targetCount} visible`} profiles`}
        data-testid={`${testId}-trigger`}
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex items-center gap-1.5 rounded-xl border font-mono uppercase tracking-[0.1em] transition-colors whitespace-nowrap ${
          compact ? 'px-2.5 py-1.5 text-[9px]' : 'px-3 py-2 text-[10px]'
        } ${
          isDisabled
            ? 'border-nous-border/60 bg-white/40 dark:bg-zinc-900/40 text-nous-subtle/45 cursor-not-allowed'
            : feedback
            ? 'border-[#0D7A53] dark:border-[#109E6C] bg-[#E6F7F0] dark:bg-emerald-950/60 text-[#0D7A53] dark:text-emerald-300 font-semibold cursor-pointer'
            : isUsingSelection
            ? 'border-[#0D7A53] dark:border-[#109E6C] bg-[#0D7A53] dark:bg-[#109E6C] text-white font-semibold cursor-pointer shadow-xs'
            : 'border-nous-border bg-white/85 dark:bg-zinc-900/80 text-nous-text hover:border-[#109E6C] hover:text-[#0D7A53] dark:hover:text-emerald-300 cursor-pointer'
        }`}
      >
        {feedback ? (
          <Check className="w-3 h-3 shrink-0" strokeWidth={2.5} aria-hidden="true" />
        ) : (
          <Download className="w-3 h-3 shrink-0" aria-hidden="true" />
        )}
        <span>
          {feedback
            ? feedback
            : isUsingSelection
            ? `Export (${targetCount})`
            : 'Export'}
        </span>
        {!feedback && (
          <ChevronDown
            className={`w-3 h-3 shrink-0 transition-transform duration-150 ${
              open ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        )}
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            aria-label={`${collectionTitle} export formats`}
            data-testid={`${testId}-popover`}
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.97 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.97 }}
            transition={prefersReducedMotion ? { duration: 0.08 } : TAILOR_SPRING}
            className="absolute right-0 top-full mt-1.5 z-50 w-56 rounded-xl border border-nous-border bg-[#FAF8F4] dark:bg-zinc-900 shadow-lg overflow-hidden"
          >
            <div className="px-2.5 py-2 border-b border-nous-border/70 flex items-center justify-between gap-2">
              <span className="font-mono text-[8.5px] uppercase tracking-[0.12em] text-nous-subtle tabular-nums">
                {isUsingSelection
                  ? `${targetCount} selected`
                  : `All ${targetCount} visible`}
              </span>
              {(onSelectAll || (isUsingSelection && onClearSelection)) && (
                <div className="flex items-center gap-1.5">
                  {onSelectAll && selectedRecords.length < records.length && records.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onSelectAll()}
                      className="font-mono text-[8px] uppercase tracking-[0.1em] text-[#0D7A53] dark:text-emerald-300 hover:underline cursor-pointer"
                    >
                      All
                    </button>
                  )}
                  {isUsingSelection && onClearSelection && (
                    <button
                      type="button"
                      onClick={() => onClearSelection()}
                      className="font-mono text-[8px] uppercase tracking-[0.1em] text-nous-subtle hover:text-nous-text hover:underline cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="p-1 space-y-0.5">
              <button
                type="button"
                role="menuitem"
                data-testid={`${testId}-csv`}
                onClick={handleExportCsv}
                className="w-full flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-nous-text hover:bg-[#E6F7F0] dark:hover:bg-emerald-950/50 hover:text-[#0D7A53] dark:hover:text-emerald-300 transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-[#109E6C] shrink-0" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <div className="font-mono text-[9.5px] uppercase tracking-[0.08em] font-semibold">
                    Export as CSV
                  </div>
                  <div className="text-[10px] text-nous-subtle truncate">
                    Spreadsheet table (.csv)
                  </div>
                </div>
              </button>

              <button
                type="button"
                role="menuitem"
                data-testid={`${testId}-md`}
                onClick={handleExportMarkdown}
                className="w-full flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-nous-text hover:bg-[#E6F7F0] dark:hover:bg-emerald-950/50 hover:text-[#0D7A53] dark:hover:text-emerald-300 transition-colors cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-[#109E6C] shrink-0" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <div className="font-mono text-[9.5px] uppercase tracking-[0.08em] font-semibold">
                    Export as Markdown
                  </div>
                  <div className="text-[10px] text-nous-subtle truncate">
                    Formatted summary (.md)
                  </div>
                </div>
              </button>

              <button
                type="button"
                role="menuitem"
                data-testid={`${testId}-copy-md`}
                onClick={() => void handleCopyMarkdown()}
                className="w-full flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-nous-text hover:bg-[#E6F7F0] dark:hover:bg-emerald-950/50 hover:text-[#0D7A53] dark:hover:text-emerald-300 transition-colors cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5 text-nous-subtle shrink-0" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <div className="font-mono text-[9.5px] uppercase tracking-[0.08em] font-semibold">
                    Copy Markdown
                  </div>
                  <div className="text-[10px] text-nous-subtle truncate">
                    Paste summary to clipboard
                  </div>
                </div>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

interface TailorCardSelectCheckboxProps {
  selected: boolean;
  label: string;
  onToggle: () => void;
  testId?: string;
}

/**
 * Compact top-left selection checkbox badge mounted opposite `TailorResonanceBadge`
 * so creators can pick specific profile cards for CSV or Markdown export without
 * triggering card expand or drag gestures.
 */
export const TailorCardSelectCheckbox: React.FC<TailorCardSelectCheckboxProps> = ({
  selected,
  label,
  onToggle,
  testId,
}) => {
  const prefersReducedMotion = Boolean(useReducedMotion());
  return (
    <motion.button
      type="button"
      role="checkbox"
      aria-checked={selected}
      aria-label={`Select ${label} for export`}
      data-testid={testId}
      data-parallax-layer="badge"
      whileHover={prefersReducedMotion ? undefined : { scale: 1.08 }}
      whileTap={prefersReducedMotion ? undefined : { scale: 0.92 }}
      transition={prefersReducedMotion ? { duration: 0 } : TAILOR_SPRING}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      className={`absolute -top-2.5 left-3 z-20 inline-flex items-center justify-center w-5 h-5 rounded-full border shadow-xs transition-colors cursor-pointer ${
        selected
          ? 'bg-[#0D7A53] dark:bg-[#109E6C] border-[#0D7A53] dark:border-[#109E6C] text-white'
          : 'bg-[#FAF8F4]/95 dark:bg-zinc-900/95 border-nous-border text-transparent hover:border-[#109E6C] hover:text-[#109E6C]/60'
      }`}
    >
      <Check className="w-3 h-3" strokeWidth={2.75} aria-hidden="true" />
    </motion.button>
  );
};

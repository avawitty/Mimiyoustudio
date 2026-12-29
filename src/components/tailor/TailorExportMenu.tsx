import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Archive,
  ArchiveRestore,
  Check,
  ChevronDown,
  Copy,
  Download,
  FileDown,
  FileJson,
  FileSpreadsheet,
  FileText,
  SquareCheck,
  X,
} from 'lucide-react';
import { TAILOR_SPRING } from '../EditorialPlateMotion';
import {
  buildExportFilename,
  downloadTextFile,
  formatProfilesAsCsv,
  formatProfilesAsJsonArchive,
  formatProfilesAsMarkdown,
  type TailorExportProfileRecord,
} from '../../utils/tailorProfileExport';
import {
  TAILOR_CARD_META_UPDATED_EVENT,
  getCardQuickMeta,
  loadTailorCardQuickMetaMap,
  saveTailorCardQuickMetaMap,
  setQuickMetaArchivedBatch,
  type TailorCardQuickMetaMap,
} from '../../utils/tailorCardBookmarks';
import {
  getTailorSortModeLabel,
  getTailorSortModeShortLabel,
  type TailorGridSortMode,
} from '../../utils/tailorGridOrder';

interface TailorExportMenuProps {
  collectionTitle: string;
  collectionSlug: string;
  records: TailorExportProfileRecord[];
  selectedIds: string[];
  onSelectAll?: () => void;
  onClearSelection?: () => void;
  /** Optional resolver mapping an export record to its `tailorCardBookmarks` key. */
  getMetaKey?: (record: TailorExportProfileRecord) => string;
  /** Active grid sort mode included in exported CSV, PDF, Markdown, and JSON summaries. */
  sortMode?: TailorGridSortMode;
  testId?: string;
  compact?: boolean;
  className?: string;
}

/**
 * Archival export dropdown menu for `.tailor-chamber-grid` collections.
 * Exports either explicitly selected profile cards or all currently visible cards
 * as a formatted PDF archive, structured JSON archive, RFC 4180 CSV file,
 * Markdown summary file, or copied Markdown text.
 */
export const TailorExportMenu: React.FC<TailorExportMenuProps> = ({
  collectionTitle,
  collectionSlug,
  records,
  selectedIds,
  onSelectAll,
  onClearSelection,
  getMetaKey,
  sortMode = 'default',
  testId = 'tailor-export-menu',
  compact = false,
  className = '',
}) => {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [open, setOpen] = useState(false);
  const [batchMode, setBatchMode] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [metaMap, setMetaMap] = useState<TailorCardQuickMetaMap>(() =>
    loadTailorCardQuickMetaMap()
  );
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuItemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const feedbackTimerRef = useRef<number | null>(null);
  const sortLabel = getTailorSortModeLabel(sortMode);
  const sortShortLabel = getTailorSortModeShortLabel(sortMode);

  useEffect(() => {
    const syncMeta = () => setMetaMap(loadTailorCardQuickMetaMap());
    window.addEventListener(TAILOR_CARD_META_UPDATED_EVENT, syncMeta);
    window.addEventListener('storage', syncMeta);
    return () => {
      window.removeEventListener(TAILOR_CARD_META_UPDATED_EVENT, syncMeta);
      window.removeEventListener('storage', syncMeta);
    };
  }, []);

  const resolveMetaKey = (record: TailorExportProfileRecord): string =>
    getMetaKey ? getMetaKey(record) : record.id;

  const selectedRecords =
    selectedIds.length > 0
      ? records.filter((r) => selectedIds.includes(r.id))
      : [];
  const rawTargetRecords = selectedRecords.length > 0 ? selectedRecords : records;
  const targetRecords = rawTargetRecords.map((record) => {
    const meta = getCardQuickMeta(metaMap, resolveMetaKey(record));
    return {
      ...record,
      bookmarked: record.bookmarked ?? meta.bookmarked,
      archived: record.archived ?? meta.archived,
      customTags:
        record.customTags && record.customTags.length > 0
          ? record.customTags
          : meta.tags.length > 0
          ? meta.tags
          : undefined,
      note: record.note ?? (meta.note || undefined),
    };
  });
  const isUsingSelection = selectedRecords.length > 0;
  const showBatchBar = batchMode || isUsingSelection;
  const selectedArchivedCount = selectedRecords.filter(
    (r) => getCardQuickMeta(metaMap, resolveMetaKey(r)).archived
  ).length;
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
        triggerRef.current?.focus();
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
    if (!open) return;
    const frame = window.requestAnimationFrame(() => {
      menuItemRefs.current[0]?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open]);

  const handleMenuKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const items = menuItemRefs.current.filter(
      (el): el is HTMLButtonElement => el !== null && !el.disabled
    );
    if (items.length === 0) return;
    const activeIndex = items.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      items[(activeIndex + 1 + items.length) % items.length]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      items[(activeIndex - 1 + items.length) % items.length]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      items[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      items[items.length - 1]?.focus();
    }
  };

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

  const handleBulkArchive = (archived: boolean) => {
    if (selectedRecords.length === 0) return;
    const keys = selectedRecords.map(resolveMetaKey);
    const nextMap = setQuickMetaArchivedBatch(
      loadTailorCardQuickMetaMap(),
      keys,
      archived
    );
    saveTailorCardQuickMetaMap(nextMap);
    setMetaMap(nextMap);
    showFeedback(
      `${archived ? 'Archived' : 'Restored'} (${selectedRecords.length})`
    );
  };

  const handleExitBatchMode = () => {
    setBatchMode(false);
    onClearSelection?.();
  };

  const handleExportPdf = async () => {
    if (targetRecords.length === 0 || exportingPdf) return;
    setExportingPdf(true);
    try {
      const { downloadProfilesAsPdf } = await import('../../utils/tailorProfilePdf');
      downloadProfilesAsPdf(targetRecords, collectionTitle, collectionSlug, sortLabel);
      showFeedback(`PDF (${targetRecords.length})`);
      setOpen(false);
      triggerRef.current?.focus();
    } catch {
      showFeedback('PDF failed');
    } finally {
      setExportingPdf(false);
    }
  };

  const handleExportJson = () => {
    if (targetRecords.length === 0) return;
    const json = formatProfilesAsJsonArchive(targetRecords, collectionTitle, new Date(), sortLabel);
    const filename = buildExportFilename(collectionSlug, 'json', targetRecords.length);
    downloadTextFile(json, filename, 'application/json;charset=utf-8');
    showFeedback(`JSON (${targetRecords.length})`);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleExportCsv = () => {
    if (targetRecords.length === 0) return;
    const csv = formatProfilesAsCsv(targetRecords, { sortLabel });
    const filename = buildExportFilename(collectionSlug, 'csv', targetRecords.length);
    downloadTextFile(csv, filename, 'text/csv;charset=utf-8');
    showFeedback(`CSV (${targetRecords.length})`);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleExportMarkdown = () => {
    if (targetRecords.length === 0) return;
    const md = formatProfilesAsMarkdown(targetRecords, collectionTitle, new Date(), sortLabel);
    const filename = buildExportFilename(collectionSlug, 'md', targetRecords.length);
    downloadTextFile(md, filename, 'text/markdown;charset=utf-8');
    showFeedback(`MD (${targetRecords.length})`);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleCopyMarkdown = async () => {
    if (targetRecords.length === 0) return;
    const md = formatProfilesAsMarkdown(targetRecords, collectionTitle, new Date(), sortLabel);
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
      triggerRef.current?.focus();
    } catch {
      showFeedback('Copy failed');
    }
  };

  return (
    <div
      ref={containerRef}
      data-batch-mode={showBatchBar ? 'true' : 'false'}
      className={`relative inline-flex flex-wrap items-center gap-1.5 shrink-0 ${className}`}
    >
      {(onSelectAll || onClearSelection) && records.length > 0 && (
        <motion.button
          type="button"
          layout={prefersReducedMotion ? undefined : 'position'}
          whileHover={prefersReducedMotion ? undefined : { y: -1 }}
          whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
          transition={prefersReducedMotion ? { duration: 0 } : TAILOR_SPRING}
          aria-pressed={showBatchBar}
          aria-label={
            showBatchBar
              ? 'Exit multi-select batch mode'
              : 'Enter multi-select batch mode'
          }
          data-testid={`${testId}-batch-toggle`}
          onClick={() => {
            if (showBatchBar) {
              handleExitBatchMode();
            } else {
              setBatchMode(true);
            }
          }}
          className={`inline-flex items-center gap-1 rounded-xl border font-mono uppercase tracking-[0.1em] transition-colors whitespace-nowrap cursor-pointer ${
            compact ? 'px-2.5 py-1.5 text-[9px]' : 'px-3 py-2 text-[10px]'
          } ${
            showBatchBar
              ? 'border-[#0D7A53] dark:border-[#109E6C] bg-[#E6F7F0] dark:bg-emerald-950/60 text-[#0D7A53] dark:text-emerald-300 font-semibold'
              : 'border-nous-border bg-white/85 dark:bg-zinc-900/80 text-nous-text hover:border-[#109E6C] hover:text-[#0D7A53] dark:hover:text-emerald-300'
          }`}
        >
          <SquareCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
          <span className="inline-flex items-center overflow-hidden tabular-nums">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={isUsingSelection ? `sel-${selectedRecords.length}` : 'sel-idle'}
                initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0.08 }
                    : { type: 'spring', stiffness: 460, damping: 32, mass: 0.7 }
                }
                className="inline-block whitespace-nowrap"
              >
                {isUsingSelection ? `${selectedRecords.length} selected` : 'Select'}
              </motion.span>
            </AnimatePresence>
          </span>
        </motion.button>
      )}

      <AnimatePresence initial={false}>
        {showBatchBar && (
          <motion.div
            key="batch-controls-shell"
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, width: 0, scale: 0.92, x: -8 }
            }
            animate={
              prefersReducedMotion
                ? { opacity: 1 }
                : { opacity: 1, width: 'auto', scale: 1, x: 0 }
            }
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, width: 0, scale: 0.94, x: -8 }
            }
            transition={
              prefersReducedMotion
                ? { duration: 0.1 }
                : {
                    type: 'spring',
                    stiffness: 380,
                    damping: 30,
                    mass: 0.82,
                    opacity: { duration: 0.18 },
                  }
            }
            style={{ originX: 0 }}
            className="overflow-hidden inline-flex shrink-0"
          >
            <div
              role="toolbar"
              aria-label={`Batch actions for ${collectionTitle}`}
              data-testid={`${testId}-batch-bar`}
              className="inline-flex items-center gap-1 rounded-xl border border-[#0D7A53]/40 bg-[#FAF8F4]/95 dark:bg-zinc-900/95 px-1.5 py-1 shadow-xs whitespace-nowrap"
            >
              <AnimatePresence initial={false}>
                {onSelectAll && selectedRecords.length < records.length && (
                  <motion.button
                    key="batch-all"
                    type="button"
                    data-testid={`${testId}-batch-all`}
                    onClick={() => onSelectAll()}
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.88 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.88 }}
                    whileHover={prefersReducedMotion ? undefined : { scale: 1.04 }}
                    whileTap={prefersReducedMotion ? undefined : { scale: 0.93 }}
                    transition={prefersReducedMotion ? { duration: 0.08 } : TAILOR_SPRING}
                    className="px-1.5 py-0.5 rounded-lg font-mono text-[8.5px] uppercase tracking-[0.08em] text-[#0D7A53] dark:text-emerald-300 hover:bg-[#E6F7F0] dark:hover:bg-emerald-950/60 cursor-pointer whitespace-nowrap"
                  >
                    All ({records.length})
                  </motion.button>
                )}
              </AnimatePresence>
              <AnimatePresence initial={false}>
                {isUsingSelection && onClearSelection && (
                  <motion.button
                    key="batch-none"
                    type="button"
                    data-testid={`${testId}-batch-none`}
                    onClick={() => onClearSelection()}
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.88 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.88 }}
                    whileHover={prefersReducedMotion ? undefined : { scale: 1.04 }}
                    whileTap={prefersReducedMotion ? undefined : { scale: 0.93 }}
                    transition={prefersReducedMotion ? { duration: 0.08 } : TAILOR_SPRING}
                    className="px-1.5 py-0.5 rounded-lg font-mono text-[8.5px] uppercase tracking-[0.08em] text-nous-subtle hover:text-nous-text hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer whitespace-nowrap"
                  >
                    None
                  </motion.button>
                )}
              </AnimatePresence>
              <motion.button
                type="button"
                disabled={!isUsingSelection}
                data-testid={`${testId}-batch-archive`}
                onClick={() => handleBulkArchive(true)}
                whileHover={prefersReducedMotion || !isUsingSelection ? undefined : { scale: 1.04, y: -0.5 }}
                whileTap={prefersReducedMotion || !isUsingSelection ? undefined : { scale: 0.93 }}
                transition={prefersReducedMotion ? { duration: 0 } : TAILOR_SPRING}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg border border-transparent font-mono text-[8.5px] uppercase tracking-[0.08em] text-amber-800 dark:text-amber-300 hover:border-amber-500/50 hover:bg-amber-50 dark:hover:bg-amber-950/45 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
              >
                <Archive className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                <span>Archive</span>
              </motion.button>
              <AnimatePresence initial={false}>
                {selectedArchivedCount > 0 && (
                  <motion.button
                    key="batch-restore"
                    type="button"
                    data-testid={`${testId}-batch-restore`}
                    onClick={() => handleBulkArchive(false)}
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.85, x: -4 }}
                    animate={{ opacity: 1, scale: 1, x: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.85, x: -4 }}
                    whileHover={prefersReducedMotion ? undefined : { scale: 1.04, y: -0.5 }}
                    whileTap={prefersReducedMotion ? undefined : { scale: 0.93 }}
                    transition={prefersReducedMotion ? { duration: 0.08 } : TAILOR_SPRING}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg border border-amber-500/45 bg-amber-50/90 dark:bg-amber-950/45 font-mono text-[8.5px] uppercase tracking-[0.08em] text-amber-800 dark:text-amber-300 hover:bg-amber-100/80 cursor-pointer whitespace-nowrap tabular-nums"
                  >
                    <ArchiveRestore className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                    <span>Restore ({selectedArchivedCount})</span>
                  </motion.button>
                )}
              </AnimatePresence>
              <motion.button
                type="button"
                data-testid={`${testId}-batch-done`}
                onClick={handleExitBatchMode}
                aria-label="Clear selection and close batch bar"
                title="Done"
                whileHover={prefersReducedMotion ? undefined : { scale: 1.12, rotate: 90 }}
                whileTap={prefersReducedMotion ? undefined : { scale: 0.88 }}
                transition={prefersReducedMotion ? { duration: 0 } : TAILOR_SPRING}
                className="inline-flex items-center justify-center p-0.5 rounded-lg text-nous-subtle hover:text-nous-text hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-3 h-3" aria-hidden="true" />
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div
        layout={prefersReducedMotion ? undefined : 'position'}
        transition={prefersReducedMotion ? { duration: 0 } : TAILOR_SPRING}
        className="relative inline-flex shrink-0"
      >
      <motion.button
        ref={triggerRef}
        type="button"
        whileHover={prefersReducedMotion || isDisabled ? undefined : { y: -1 }}
        whileTap={prefersReducedMotion || isDisabled ? undefined : { scale: 0.96 }}
        transition={prefersReducedMotion ? { duration: 0 } : TAILOR_SPRING}
        disabled={isDisabled}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Export ${isUsingSelection ? `${targetCount} selected` : `${targetCount} visible`} profiles ordered by ${sortLabel}`}
        data-testid={`${testId}-trigger`}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && !open && !isDisabled) {
            e.preventDefault();
            setOpen(true);
          }
        }}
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
            onKeyDown={handleMenuKeyDown}
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.97 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.97 }}
            transition={prefersReducedMotion ? { duration: 0.08 } : TAILOR_SPRING}
            className="absolute right-0 top-full mt-1.5 z-50 w-60 rounded-xl border border-nous-border bg-[#FAF8F4] dark:bg-zinc-900 shadow-lg overflow-hidden"
          >
            <div className="px-2.5 py-2 border-b border-nous-border/70 space-y-1">
              <div className="flex items-center justify-between gap-2">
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
              <div
                data-testid={`${testId}-sort-summary`}
                className="font-mono text-[8px] uppercase tracking-[0.09em] text-[#0D7A53] dark:text-emerald-300 truncate"
                title={`Sorted order: ${sortLabel}`}
              >
                Order: {sortShortLabel}
              </div>
            </div>

            <div className="p-1 space-y-0.5">
              <button
                ref={(el) => {
                  menuItemRefs.current[0] = el;
                }}
                type="button"
                role="menuitem"
                data-testid={`${testId}-csv`}
                onClick={handleExportCsv}
                className="w-full flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-nous-text hover:bg-[#E6F7F0] dark:hover:bg-emerald-950/50 hover:text-[#0D7A53] dark:hover:text-emerald-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#109E6C]/60 focus-visible:bg-[#E6F7F0] dark:focus-visible:bg-emerald-950/50 transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-[#0D7A53] dark:text-emerald-400 shrink-0" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <div className="font-mono text-[9.5px] uppercase tracking-[0.08em] font-semibold">
                    Export as CSV
                  </div>
                  <div className="text-[10px] text-nous-subtle truncate">
                    Formatted ranked table (.csv)
                  </div>
                </div>
              </button>

              <button
                ref={(el) => {
                  menuItemRefs.current[1] = el;
                }}
                type="button"
                role="menuitem"
                data-testid={`${testId}-pdf`}
                disabled={exportingPdf}
                onClick={() => void handleExportPdf()}
                className="w-full flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-nous-text hover:bg-[#E6F7F0] dark:hover:bg-emerald-950/50 hover:text-[#0D7A53] dark:hover:text-emerald-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#109E6C]/60 focus-visible:bg-[#E6F7F0] dark:focus-visible:bg-emerald-950/50 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-wait"
              >
                <FileDown className="w-3.5 h-3.5 text-[#0D7A53] dark:text-emerald-400 shrink-0" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <div className="font-mono text-[9.5px] uppercase tracking-[0.08em] font-semibold">
                    {exportingPdf ? 'Generating PDF…' : 'Export as PDF'}
                  </div>
                  <div className="text-[10px] text-nous-subtle truncate">
                    Archive summary (.pdf)
                  </div>
                </div>
              </button>

              <div className="my-1 border-t border-nous-border/70" role="separator" />

              <button
                ref={(el) => {
                  menuItemRefs.current[2] = el;
                }}
                type="button"
                role="menuitem"
                data-testid={`${testId}-json`}
                onClick={handleExportJson}
                className="w-full flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-nous-text hover:bg-[#E6F7F0] dark:hover:bg-emerald-950/50 hover:text-[#0D7A53] dark:hover:text-emerald-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#109E6C]/60 focus-visible:bg-[#E6F7F0] dark:focus-visible:bg-emerald-950/50 transition-colors cursor-pointer"
              >
                <FileJson className="w-3.5 h-3.5 text-[#109E6C] shrink-0" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <div className="font-mono text-[9.5px] uppercase tracking-[0.08em] font-semibold">
                    Export as JSON
                  </div>
                  <div className="text-[10px] text-nous-subtle truncate">
                    Structured archive (.json)
                  </div>
                </div>
              </button>

              <button
                ref={(el) => {
                  menuItemRefs.current[3] = el;
                }}
                type="button"
                role="menuitem"
                data-testid={`${testId}-md`}
                onClick={handleExportMarkdown}
                className="w-full flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-nous-text hover:bg-[#E6F7F0] dark:hover:bg-emerald-950/50 hover:text-[#0D7A53] dark:hover:text-emerald-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#109E6C]/60 focus-visible:bg-[#E6F7F0] dark:focus-visible:bg-emerald-950/50 transition-colors cursor-pointer"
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
                ref={(el) => {
                  menuItemRefs.current[4] = el;
                }}
                type="button"
                role="menuitem"
                data-testid={`${testId}-copy-md`}
                onClick={() => void handleCopyMarkdown()}
                className="w-full flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-nous-text hover:bg-[#E6F7F0] dark:hover:bg-emerald-950/50 hover:text-[#0D7A53] dark:hover:text-emerald-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#109E6C]/60 focus-visible:bg-[#E6F7F0] dark:focus-visible:bg-emerald-950/50 transition-colors cursor-pointer"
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
      </motion.div>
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
 * so creators can pick specific profile cards for PDF, JSON, CSV, or Markdown export
 * without triggering card expand or drag gestures.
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

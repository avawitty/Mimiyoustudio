import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Archive,
  ArchiveRestore,
  Bookmark,
  Check,
  ChevronDown,
  Copy,
  Download,
  FileText,
  Link2,
  Plus,
  Share2,
  StickyNote,
  Tag,
  X,
} from 'lucide-react';
import { TAILOR_SPRING } from '../EditorialPlateMotion';
import { TAILOR_RESONANCE_TAG_DEFS } from '../../utils/tailorResonanceTags';
import {
  TAILOR_CARD_META_UPDATED_EVENT,
  TAILOR_CARD_NOTE_MAX_LENGTH,
  addQuickMetaTag,
  getCardQuickMeta,
  loadTailorCardQuickMetaMap,
  removeQuickMetaTag,
  saveTailorCardQuickMetaMap,
  setQuickMetaNote,
  toggleQuickMetaArchived,
  toggleQuickMetaBookmark,
  toggleQuickMetaTag,
  type TailorCardQuickMeta,
} from '../../utils/tailorCardBookmarks';

interface TailorCardActionBarProps {
  profileName: string;
  onClone: () => void;
  onExportDna: () => void;
  cardKey?: string;
  testIdPrefix?: string;
  compact?: boolean;
  className?: string;
}

const PRESET_QUICK_TAGS = TAILOR_RESONANCE_TAG_DEFS.map((def) => def.label);

/**
 * Quiet archival inline quick action bar placed directly inside `.tailor-chamber-grid`
 * profile cards with one-click Duplicate, Archive/Restore, Tag Management, Bookmarking,
 * Export DNA, and Quick Notes drawer controls.
 */
export const TailorCardActionBar: React.FC<TailorCardActionBarProps> = ({
  profileName,
  onClone,
  onExportDna,
  cardKey,
  testIdPrefix,
  compact = false,
  className = '',
}) => {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const resolvedCardKey = cardKey || testIdPrefix || profileName;
  const [feedback, setFeedback] = useState<
    | 'cloned'
    | 'exported'
    | 'bookmarked'
    | 'unbookmarked'
    | 'archived'
    | 'restored'
    | 'noted'
    | 'shared-link'
    | 'shared-details'
    | null
  >(null);
  const [tagMenuOpen, setTagMenuOpen] = useState(false);
  const [noteMenuOpen, setNoteMenuOpen] = useState(false);
  const [shareMenuOpen, setShareMenuOpen] = useState(false);
  const [shareActionFeedback, setShareActionFeedback] = useState<'link' | 'details' | null>(null);
  const [customTagInput, setCustomTagInput] = useState('');
  const [meta, setMeta] = useState<TailorCardQuickMeta>(() =>
    getCardQuickMeta(loadTailorCardQuickMetaMap(), resolvedCardKey)
  );
  const [noteDraft, setNoteDraft] = useState<string>(meta.note);
  const [noteSaveState, setNoteSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [noteCopied, setNoteCopied] = useState(false);
  const timerRef = useRef<number | null>(null);
  const noteSaveTimerRef = useRef<number | null>(null);
  const noteCopyTimerRef = useRef<number | null>(null);
  const shareCopyTimerRef = useRef<number | null>(null);
  const noteDraftRef = useRef<string>(meta.note);
  const barRef = useRef<HTMLDivElement>(null);
  const noteToggleRef = useRef<HTMLButtonElement>(null);
  const shareToggleRef = useRef<HTMLButtonElement>(null);
  const noteInputRef = useRef<HTMLTextAreaElement>(null);
  const safeIdSuffix = (testIdPrefix || resolvedCardKey).replace(/[^a-zA-Z0-9_-]/g, '-');
  const noteDrawerId = `quick-note-drawer-${safeIdSuffix}`;
  const shareDrawerId = `quick-share-drawer-${safeIdSuffix}`;

  useEffect(() => {
    noteDraftRef.current = noteDraft;
  }, [noteDraft]);

  useEffect(() => {
    const syncMeta = () => {
      const next = getCardQuickMeta(loadTailorCardQuickMetaMap(), resolvedCardKey);
      setMeta(next);
      setNoteDraft((prev) => (noteMenuOpen ? prev : next.note));
    };
    syncMeta();
    window.addEventListener(TAILOR_CARD_META_UPDATED_EVENT, syncMeta);
    window.addEventListener('storage', syncMeta);
    return () => {
      window.removeEventListener(TAILOR_CARD_META_UPDATED_EVENT, syncMeta);
      window.removeEventListener('storage', syncMeta);
    };
  }, [resolvedCardKey, noteMenuOpen]);

  useEffect(() => {
    if (!noteMenuOpen || !noteInputRef.current) return;
    const el = noteInputRef.current;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
  }, [noteDraft, noteMenuOpen]);

  useEffect(() => {
    if (!tagMenuOpen && !noteMenuOpen && !shareMenuOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (noteMenuOpen) {
          persistNote(noteDraftRef.current, false);
          noteToggleRef.current?.focus();
        } else if (shareMenuOpen) {
          shareToggleRef.current?.focus();
        }
        setTagMenuOpen(false);
        setNoteMenuOpen(false);
        setShareMenuOpen(false);
      }
    };
    const handleOutside = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        if (noteMenuOpen) {
          persistNote(noteDraftRef.current, false);
        }
        setTagMenuOpen(false);
        setNoteMenuOpen(false);
        setShareMenuOpen(false);
      }
    };
    document.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleOutside);
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleOutside);
    };
  }, [tagMenuOpen, noteMenuOpen, shareMenuOpen]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      if (noteSaveTimerRef.current !== null) {
        window.clearTimeout(noteSaveTimerRef.current);
      }
      if (noteCopyTimerRef.current !== null) {
        window.clearTimeout(noteCopyTimerRef.current);
      }
      if (shareCopyTimerRef.current !== null) {
        window.clearTimeout(shareCopyTimerRef.current);
      }
    };
  }, []);

  const flashFeedback = (
    kind:
      | 'cloned'
      | 'exported'
      | 'bookmarked'
      | 'unbookmarked'
      | 'archived'
      | 'restored'
      | 'noted'
      | 'shared-link'
      | 'shared-details'
  ) => {
    setFeedback(kind);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setFeedback((prev) => (prev === kind ? null : prev));
    }, 1800);
  };

  const stopEvent = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  const handleClone = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    onClone();
    flashFeedback('cloned');
  };

  const handleExport = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    onExportDna();
    flashFeedback('exported');
  };

  const handleToggleBookmark = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const nextMap = toggleQuickMetaBookmark(loadTailorCardQuickMetaMap(), resolvedCardKey);
    saveTailorCardQuickMetaMap(nextMap);
    const nextMeta = getCardQuickMeta(nextMap, resolvedCardKey);
    setMeta(nextMeta);
    flashFeedback(nextMeta.bookmarked ? 'bookmarked' : 'unbookmarked');
  };

  const handleToggleArchived = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const nextMap = toggleQuickMetaArchived(loadTailorCardQuickMetaMap(), resolvedCardKey);
    saveTailorCardQuickMetaMap(nextMap);
    const nextMeta = getCardQuickMeta(nextMap, resolvedCardKey);
    setMeta(nextMeta);
    flashFeedback(nextMeta.archived ? 'archived' : 'restored');
  };

  const handleToggleTag = (tag: string) => {
    const nextMap = toggleQuickMetaTag(loadTailorCardQuickMetaMap(), resolvedCardKey, tag);
    saveTailorCardQuickMetaMap(nextMap);
    setMeta(getCardQuickMeta(nextMap, resolvedCardKey));
  };

  const handleAddCustomTag = () => {
    if (!customTagInput.trim()) return;
    const nextMap = addQuickMetaTag(
      loadTailorCardQuickMetaMap(),
      resolvedCardKey,
      customTagInput
    );
    saveTailorCardQuickMetaMap(nextMap);
    setMeta(getCardQuickMeta(nextMap, resolvedCardKey));
    setCustomTagInput('');
  };

  const handleRemoveTag = (tag: string) => {
    const nextMap = removeQuickMetaTag(loadTailorCardQuickMetaMap(), resolvedCardKey, tag);
    saveTailorCardQuickMetaMap(nextMap);
    setMeta(getCardQuickMeta(nextMap, resolvedCardKey));
  };

  const handleClearTags = () => {
    let nextMap = loadTailorCardQuickMetaMap();
    const currentTags = getCardQuickMeta(nextMap, resolvedCardKey).tags;
    for (const tag of currentTags) {
      nextMap = removeQuickMetaTag(nextMap, resolvedCardKey, tag);
    }
    saveTailorCardQuickMetaMap(nextMap);
    setMeta(getCardQuickMeta(nextMap, resolvedCardKey));
  };

  const persistNote = (rawNote: string, showFlash = false) => {
    if (noteSaveTimerRef.current !== null) {
      window.clearTimeout(noteSaveTimerRef.current);
      noteSaveTimerRef.current = null;
    }
    const nextMap = setQuickMetaNote(
      loadTailorCardQuickMetaMap(),
      resolvedCardKey,
      rawNote
    );
    saveTailorCardQuickMetaMap(nextMap);
    const updated = getCardQuickMeta(nextMap, resolvedCardKey);
    setMeta(updated);
    setNoteSaveState('saved');
    if (showFlash) flashFeedback('noted');
  };

  const handleNoteChange = (nextValue: string) => {
    const capped = nextValue.slice(0, TAILOR_CARD_NOTE_MAX_LENGTH);
    setNoteDraft(capped);
    noteDraftRef.current = capped;
    setNoteSaveState('saving');
    if (noteSaveTimerRef.current !== null) {
      window.clearTimeout(noteSaveTimerRef.current);
    }
    noteSaveTimerRef.current = window.setTimeout(() => {
      persistNote(capped, false);
    }, 220);
  };

  const copyTextToClipboard = async (text: string): Promise<boolean> => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
      const temp = document.createElement('textarea');
      temp.value = text;
      temp.setAttribute('readonly', 'true');
      temp.style.position = 'fixed';
      temp.style.opacity = '0';
      document.body.appendChild(temp);
      temp.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(temp);
      return copied;
    } catch {
      return false;
    }
  };

  const buildDirectCardUrl = (): string => {
    if (typeof window === 'undefined') {
      return `#tailor-card=${encodeURIComponent(resolvedCardKey)}`;
    }
    const base = `${window.location.origin}${window.location.pathname}${window.location.search}`;
    return `${base}#tailor-card=${encodeURIComponent(resolvedCardKey)}`;
  };

  const buildProfileDetailsSummary = (): string => {
    const lines = [
      profileName,
      `ID: ${resolvedCardKey}`,
      ...(meta.bookmarked ? ['Status: Bookmarked'] : []),
      ...(meta.archived ? ['Archive: Archived'] : []),
      ...(meta.tags.length > 0 ? [`Tags: ${meta.tags.join(', ')}`] : []),
      ...(meta.note ? [`Note: ${meta.note}`] : []),
      `Link: ${buildDirectCardUrl()}`,
    ];
    return lines.join('\n');
  };

  const flashShareFeedback = (kind: 'link' | 'details') => {
    setShareActionFeedback(kind);
    flashFeedback(kind === 'link' ? 'shared-link' : 'shared-details');
    if (shareCopyTimerRef.current !== null) {
      window.clearTimeout(shareCopyTimerRef.current);
    }
    shareCopyTimerRef.current = window.setTimeout(() => {
      setShareActionFeedback((prev) => (prev === kind ? null : prev));
    }, 1800);
  };

  const handleCopyShareLink = async () => {
    const ok = await copyTextToClipboard(buildDirectCardUrl());
    if (ok) flashShareFeedback('link');
  };

  const handleCopyShareDetails = async () => {
    const ok = await copyTextToClipboard(buildProfileDetailsSummary());
    if (ok) flashShareFeedback('details');
  };

  const handleCopyNote = async () => {
    const text = noteDraft.trim() || meta.note.trim();
    if (!text) return;
    const ok = await copyTextToClipboard(text);
    setNoteCopied(ok);
    if (ok) {
      if (noteCopyTimerRef.current !== null) {
        window.clearTimeout(noteCopyTimerRef.current);
      }
      noteCopyTimerRef.current = window.setTimeout(() => setNoteCopied(false), 1600);
    }
  };

  const handleToggleShareMenu = (e?: React.MouseEvent<HTMLButtonElement>) => {
    e?.stopPropagation();
    setShareMenuOpen((prev) => {
      const nextOpen = !prev;
      if (nextOpen) {
        if (noteMenuOpen) {
          persistNote(noteDraftRef.current, false);
          setNoteMenuOpen(false);
        }
        setTagMenuOpen(false);
      }
      return nextOpen;
    });
  };

  const handleToggleNoteMenu = (e?: React.MouseEvent<HTMLButtonElement>) => {
    e?.stopPropagation();
    setNoteMenuOpen((prev) => {
      const nextOpen = !prev;
      if (nextOpen) {
        setTagMenuOpen(false);
        setShareMenuOpen(false);
        setNoteDraft(meta.note);
        noteDraftRef.current = meta.note;
        setNoteSaveState(meta.note ? 'saved' : 'idle');
        window.setTimeout(() => noteInputRef.current?.focus(), 40);
      } else {
        persistNote(noteDraftRef.current, false);
      }
      return nextOpen;
    });
  };

  const noteTimestampLabel =
    meta.note && meta.updatedAt > 0
      ? new Date(meta.updatedAt).toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
        })
      : '';

  const isCloned = feedback === 'cloned';
  const isExported = feedback === 'exported';
  const isBookmarked = meta.bookmarked;
  const isArchived = meta.archived;
  const tagCount = meta.tags.length;
  const hasNote = meta.note.length > 0;

  const buttonSizing = compact
    ? 'px-1.5 py-0.5 text-[8.5px] gap-1'
    : 'px-2 py-0.5 text-[9px] gap-1';

  const visibleAssignedTags = meta.tags.slice(0, 4);
  const overflowTagCount = Math.max(0, meta.tags.length - visibleAssignedTags.length);

  return (
    <div
      ref={barRef}
      role="group"
      aria-label={`Profile quick actions for ${profileName}`}
      data-testid={testIdPrefix ? `${testIdPrefix}-bar` : undefined}
      data-archived={isArchived ? 'true' : 'false'}
      onClick={stopEvent}
      onPointerDown={stopEvent}
      onKeyDown={stopEvent}
      className={`pt-1.5 mt-1.5 border-t border-nous-border/60 w-full space-y-1.5 ${className}`}
    >
      {isArchived && (
        <div
          data-testid={testIdPrefix ? `${testIdPrefix}-archived-badge` : undefined}
          className="inline-flex items-center gap-1 rounded-full border border-amber-500/45 bg-amber-50/90 dark:bg-amber-950/45 px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-[0.1em] text-amber-800 dark:text-amber-300"
        >
          <Archive className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
          <span>Archived</span>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-1">
        <motion.button
          type="button"
          whileHover={prefersReducedMotion ? undefined : { y: -0.5 }}
          whileTap={prefersReducedMotion ? undefined : { scale: 0.95 }}
          transition={prefersReducedMotion ? { duration: 0 } : TAILOR_SPRING}
          data-testid={testIdPrefix ? `${testIdPrefix}-clone` : undefined}
          aria-label={`Duplicate profile ${profileName}`}
          title="Duplicate profile card"
          onClick={handleClone}
          className={`inline-flex items-center rounded-md border font-mono uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${buttonSizing} ${
            isCloned
              ? 'border-[#109E6C] bg-[#E6F7F0] dark:bg-emerald-950/60 text-[#0D7A53] dark:text-emerald-300'
              : 'border-nous-border/90 bg-[#FAF8F4]/90 dark:bg-zinc-900/75 text-nous-text/80 hover:border-[#109E6C]/70 hover:text-[#0D7A53] dark:hover:text-emerald-300 hover:bg-[#E6F7F0]/40 dark:hover:bg-emerald-950/35'
          }`}
        >
          {isCloned ? (
            <Check size={compact ? 9 : 10} className="shrink-0" />
          ) : (
            <Copy size={compact ? 9 : 10} className="shrink-0" />
          )}
          <span>{isCloned ? 'Duplicated' : 'Duplicate'}</span>
        </motion.button>

        <motion.button
          type="button"
          whileHover={prefersReducedMotion ? undefined : { y: -0.5 }}
          whileTap={prefersReducedMotion ? undefined : { scale: 0.95 }}
          transition={prefersReducedMotion ? { duration: 0 } : TAILOR_SPRING}
          data-testid={testIdPrefix ? `${testIdPrefix}-archive` : undefined}
          aria-pressed={isArchived}
          aria-label={
            isArchived
              ? `Restore ${profileName} from archive`
              : `Archive ${profileName}`
          }
          title={isArchived ? 'Archived (click to restore)' : 'Archive profile card'}
          onClick={handleToggleArchived}
          className={`inline-flex items-center rounded-md border font-mono uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${buttonSizing} ${
            isArchived
              ? 'border-amber-500/70 bg-amber-50 dark:bg-amber-950/55 text-amber-800 dark:text-amber-300 font-semibold hover:bg-amber-100/80'
              : 'border-nous-border/90 bg-[#FAF8F4]/90 dark:bg-zinc-900/75 text-nous-text/80 hover:border-amber-500/60 hover:text-amber-800 dark:hover:text-amber-300 hover:bg-amber-50/60 dark:hover:bg-amber-950/30'
          }`}
        >
          {isArchived ? (
            <ArchiveRestore size={compact ? 9 : 10} className="shrink-0" />
          ) : (
            <Archive size={compact ? 9 : 10} className="shrink-0" />
          )}
          <span>
            {feedback === 'archived'
              ? 'Archived'
              : feedback === 'restored'
              ? 'Restored'
              : isArchived
              ? 'Restore'
              : 'Archive'}
          </span>
        </motion.button>

        <motion.button
          type="button"
          whileHover={prefersReducedMotion ? undefined : { y: -0.5 }}
          whileTap={prefersReducedMotion ? undefined : { scale: 0.95 }}
          transition={prefersReducedMotion ? { duration: 0 } : TAILOR_SPRING}
          data-testid={testIdPrefix ? `${testIdPrefix}-export-dna` : undefined}
          aria-label={`Export DNA for ${profileName}`}
          onClick={handleExport}
          className={`inline-flex items-center rounded-md border font-mono uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${buttonSizing} ${
            isExported
              ? 'border-[#109E6C] bg-[#E6F7F0] dark:bg-emerald-950/60 text-[#0D7A53] dark:text-emerald-300'
              : 'border-nous-border/90 bg-[#FAF8F4]/90 dark:bg-zinc-900/75 text-nous-text/80 hover:border-[#109E6C]/70 hover:text-[#0D7A53] dark:hover:text-emerald-300 hover:bg-[#E6F7F0]/40 dark:hover:bg-emerald-950/35'
          }`}
        >
          {isExported ? (
            <Check size={compact ? 9 : 10} className="shrink-0" />
          ) : (
            <Download size={compact ? 9 : 10} className="shrink-0" />
          )}
          <span>{isExported ? 'Exported' : 'Export DNA'}</span>
        </motion.button>

        <motion.button
          ref={shareToggleRef}
          type="button"
          whileHover={prefersReducedMotion ? undefined : { y: -0.5 }}
          whileTap={prefersReducedMotion ? undefined : { scale: 0.95 }}
          transition={prefersReducedMotion ? { duration: 0 } : TAILOR_SPRING}
          data-testid={testIdPrefix ? `${testIdPrefix}-share-toggle` : undefined}
          aria-expanded={shareMenuOpen}
          aria-controls={shareDrawerId}
          aria-label={`Quick share options for ${profileName}`}
          title="Copy direct link or export profile details"
          onClick={handleToggleShareMenu}
          className={`inline-flex items-center rounded-md border font-mono uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${buttonSizing} ${
            shareMenuOpen || feedback === 'shared-link' || feedback === 'shared-details'
              ? 'border-[#109E6C]/75 bg-[#E6F7F0]/75 dark:bg-emerald-950/55 text-[#0D7A53] dark:text-emerald-300 font-semibold'
              : 'border-nous-border/90 bg-[#FAF8F4]/90 dark:bg-zinc-900/75 text-nous-text/80 hover:border-[#109E6C]/70 hover:text-[#0D7A53] dark:hover:text-emerald-300 hover:bg-[#E6F7F0]/40 dark:hover:bg-emerald-950/35'
          }`}
        >
          {feedback === 'shared-link' || feedback === 'shared-details' ? (
            <Check size={compact ? 9 : 10} className="shrink-0" />
          ) : (
            <Share2 size={compact ? 9 : 10} className="shrink-0" />
          )}
          <span>
            {feedback === 'shared-link'
              ? 'Copied Link'
              : feedback === 'shared-details'
              ? 'Copied Details'
              : 'Share'}
          </span>
        </motion.button>

        <motion.button
          type="button"
          whileHover={prefersReducedMotion ? undefined : { y: -0.5 }}
          whileTap={prefersReducedMotion ? undefined : { scale: 0.95 }}
          transition={prefersReducedMotion ? { duration: 0 } : TAILOR_SPRING}
          data-testid={testIdPrefix ? `${testIdPrefix}-bookmark` : undefined}
          aria-pressed={isBookmarked}
          aria-label={
            isBookmarked
              ? `Remove bookmark for ${profileName}`
              : `Bookmark ${profileName}`
          }
          title={isBookmarked ? 'Bookmarked (click to remove)' : 'Quick bookmark'}
          onClick={handleToggleBookmark}
          className={`inline-flex items-center rounded-md border font-mono uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${buttonSizing} ${
            isBookmarked
              ? 'border-[#0D7A53] dark:border-[#109E6C] bg-[#E6F7F0] dark:bg-emerald-950/65 text-[#0D7A53] dark:text-emerald-300 font-semibold'
              : 'border-nous-border/90 bg-[#FAF8F4]/90 dark:bg-zinc-900/75 text-nous-text/80 hover:border-[#109E6C]/70 hover:text-[#0D7A53] dark:hover:text-emerald-300 hover:bg-[#E6F7F0]/40 dark:hover:bg-emerald-950/35'
          }`}
        >
          <Bookmark
            size={compact ? 9 : 10}
            className={`shrink-0 ${isBookmarked ? 'fill-current' : ''}`}
          />
          <span>
            {feedback === 'bookmarked'
              ? 'Saved'
              : feedback === 'unbookmarked'
              ? 'Removed'
              : isBookmarked
              ? 'Saved'
              : 'Save'}
          </span>
        </motion.button>

        <motion.button
          type="button"
          whileHover={prefersReducedMotion ? undefined : { y: -0.5 }}
          whileTap={prefersReducedMotion ? undefined : { scale: 0.95 }}
          transition={prefersReducedMotion ? { duration: 0 } : TAILOR_SPRING}
          data-testid={testIdPrefix ? `${testIdPrefix}-tag-toggle` : undefined}
          aria-expanded={tagMenuOpen}
          aria-label={`Tag ${profileName}`}
          title="Quick tag profile"
          onClick={(e) => {
            e.stopPropagation();
            setTagMenuOpen((prev) => {
              const nextOpen = !prev;
              if (nextOpen) {
                if (noteMenuOpen) {
                  persistNote(noteDraftRef.current, false);
                  setNoteMenuOpen(false);
                }
                setShareMenuOpen(false);
              }
              return nextOpen;
            });
          }}
          className={`inline-flex items-center rounded-md border font-mono uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${buttonSizing} ${
            tagMenuOpen || tagCount > 0
              ? 'border-[#109E6C]/75 bg-[#E6F7F0]/75 dark:bg-emerald-950/55 text-[#0D7A53] dark:text-emerald-300 font-semibold'
              : 'border-nous-border/90 bg-[#FAF8F4]/90 dark:bg-zinc-900/75 text-nous-text/80 hover:border-[#109E6C]/70 hover:text-[#0D7A53] dark:hover:text-emerald-300 hover:bg-[#E6F7F0]/40 dark:hover:bg-emerald-950/35'
          }`}
        >
          <Tag size={compact ? 9 : 10} className="shrink-0" />
          <span>{tagCount > 0 ? `Tags (${tagCount})` : 'Tag'}</span>
        </motion.button>

        <motion.button
          ref={noteToggleRef}
          type="button"
          whileHover={prefersReducedMotion ? undefined : { y: -0.5 }}
          whileTap={prefersReducedMotion ? undefined : { scale: 0.95 }}
          transition={prefersReducedMotion ? { duration: 0 } : TAILOR_SPRING}
          data-testid={testIdPrefix ? `${testIdPrefix}-note-toggle` : undefined}
          aria-expanded={noteMenuOpen}
          aria-controls={noteDrawerId}
          aria-label={hasNote ? `Edit quick note for ${profileName}` : `Add quick note for ${profileName}`}
          title={hasNote ? 'Edit quick note' : 'Expand quick-notes drawer'}
          onClick={handleToggleNoteMenu}
          className={`inline-flex items-center rounded-md border font-mono uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${buttonSizing} ${
            noteMenuOpen || hasNote || feedback === 'noted'
              ? 'border-[#109E6C]/75 bg-[#E6F7F0]/75 dark:bg-emerald-950/55 text-[#0D7A53] dark:text-emerald-300 font-semibold'
              : 'border-nous-border/90 bg-[#FAF8F4]/90 dark:bg-zinc-900/75 text-nous-text/80 hover:border-[#109E6C]/70 hover:text-[#0D7A53] dark:hover:text-emerald-300 hover:bg-[#E6F7F0]/40 dark:hover:bg-emerald-950/35'
          }`}
        >
          {feedback === 'noted' ? (
            <Check size={compact ? 9 : 10} className="shrink-0" />
          ) : (
            <StickyNote size={compact ? 9 : 10} className="shrink-0" />
          )}
          <span>{feedback === 'noted' ? 'Noted' : hasNote ? 'Note •' : 'Note'}</span>
          <ChevronDown
            size={compact ? 8 : 9}
            aria-hidden="true"
            className={`shrink-0 opacity-75 transition-transform duration-150 ${
              noteMenuOpen ? 'rotate-180' : ''
            }`}
          />
        </motion.button>
      </div>

      {!noteMenuOpen && hasNote && (
        <button
          type="button"
          data-testid={testIdPrefix ? `${testIdPrefix}-note-preview` : undefined}
          onClick={() => handleToggleNoteMenu()}
          aria-label={`Open note for ${profileName}`}
          className="w-full flex items-start gap-1.5 rounded-md border border-nous-border/60 bg-[#FAF8F4]/75 dark:bg-zinc-900/55 px-2 py-1 text-left hover:border-[#109E6C]/60 transition-colors cursor-pointer"
        >
          <StickyNote className="w-2.5 h-2.5 text-[#109E6C] shrink-0 mt-0.5" aria-hidden="true" />
          <span className="font-serif italic text-[10.5px] leading-snug text-nous-text/80 line-clamp-2 min-w-0">
            {meta.note}
          </span>
        </button>
      )}

      {!tagMenuOpen && visibleAssignedTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1">
          {visibleAssignedTags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => handleRemoveTag(tag)}
              aria-label={`Remove tag ${tag} from ${profileName}`}
              title={`Remove ${tag}`}
              className="inline-flex items-center gap-0.5 rounded-full border border-[#109E6C]/35 bg-[#E6F7F0]/75 dark:bg-emerald-950/50 px-1.5 py-0.5 font-mono text-[8px] tracking-[0.06em] text-[#0D7A53] dark:text-emerald-300 hover:bg-[#d5f0e5] transition-colors cursor-pointer"
            >
              <span>{tag}</span>
              <X className="w-2 h-2 shrink-0" />
            </button>
          ))}
          {overflowTagCount > 0 && (
            <button
              type="button"
              onClick={() => setTagMenuOpen(true)}
              className="font-mono text-[8px] text-nous-subtle hover:text-[#0D7A53] dark:hover:text-emerald-300 cursor-pointer"
            >
              +{overflowTagCount}
            </button>
          )}
        </div>
      )}

      <AnimatePresence initial={false}>
        {tagMenuOpen && (
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, height: 'auto' }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={prefersReducedMotion ? { duration: 0.08 } : TAILOR_SPRING}
            className="overflow-hidden"
          >
            <div
              data-testid={testIdPrefix ? `${testIdPrefix}-tag-menu` : undefined}
              className="rounded-lg border border-nous-border bg-[#FAF8F4] dark:bg-zinc-900/95 p-2 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[8px] uppercase tracking-[0.14em] text-nous-subtle">
                  Tag Management
                </span>
                <div className="flex items-center gap-2">
                  {meta.tags.length > 0 && (
                    <button
                      type="button"
                      onClick={handleClearTags}
                      data-testid={testIdPrefix ? `${testIdPrefix}-clear-tags` : undefined}
                      className="font-mono text-[8px] uppercase tracking-[0.08em] text-nous-subtle hover:text-rose-600 cursor-pointer"
                    >
                      Clear all
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setTagMenuOpen(false)}
                    aria-label="Close tag management menu"
                    className="text-nous-subtle hover:text-nous-text cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1">
                {PRESET_QUICK_TAGS.map((tag) => {
                  const active = meta.tags.some(
                    (t) => t.toLowerCase() === tag.toLowerCase()
                  );
                  return (
                    <button
                      key={tag}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleToggleTag(tag)}
                      className={`inline-flex items-center gap-0.5 rounded-full border px-1.5 py-0.5 font-mono text-[8px] tracking-[0.06em] transition-colors cursor-pointer ${
                        active
                          ? 'border-[#0D7A53] dark:border-[#109E6C] bg-[#0D7A53] dark:bg-[#109E6C] text-white font-semibold'
                          : 'border-nous-border bg-white/85 dark:bg-zinc-800/80 text-nous-subtle hover:text-nous-text hover:border-[#109E6C]/60'
                      }`}
                    >
                      {active && <Check className="w-2 h-2 shrink-0" strokeWidth={2.75} />}
                      <span>{tag}</span>
                    </button>
                  );
                })}
              </div>

              {meta.tags.some(
                (t) => !PRESET_QUICK_TAGS.some((p) => p.toLowerCase() === t.toLowerCase())
              ) && (
                <div className="flex flex-wrap gap-1 pt-1 border-t border-nous-border/60">
                  {meta.tags
                    .filter(
                      (t) =>
                        !PRESET_QUICK_TAGS.some((p) => p.toLowerCase() === t.toLowerCase())
                    )
                    .map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => handleRemoveTag(tag)}
                        aria-label={`Remove custom tag ${tag}`}
                        className="inline-flex items-center gap-0.5 rounded-full border border-[#109E6C]/45 bg-[#E6F7F0] dark:bg-emerald-950/60 px-1.5 py-0.5 font-mono text-[8px] text-[#0D7A53] dark:text-emerald-300 cursor-pointer"
                      >
                        <span>{tag}</span>
                        <X className="w-2 h-2 shrink-0" />
                      </button>
                    ))}
                </div>
              )}

              <div className="flex items-center gap-1">
                <input
                  type="text"
                  value={customTagInput}
                  onChange={(e) => setCustomTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    e.stopPropagation();
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomTag();
                    } else if (e.key === 'Escape') {
                      e.preventDefault();
                      setTagMenuOpen(false);
                    }
                  }}
                  placeholder="Add custom tag..."
                  aria-label={`Add custom tag for ${profileName}`}
                  data-testid={testIdPrefix ? `${testIdPrefix}-custom-tag-input` : undefined}
                  className="flex-1 min-w-0 rounded-md border border-nous-border bg-white/90 dark:bg-zinc-800 px-2 py-1 font-mono text-[9px] text-nous-text placeholder:text-nous-subtle/65 focus:outline-none focus:border-[#109E6C]"
                />
                <button
                  type="button"
                  onClick={handleAddCustomTag}
                  disabled={!customTagInput.trim()}
                  aria-label={`Save custom tag for ${profileName}`}
                  data-testid={testIdPrefix ? `${testIdPrefix}-custom-tag-add` : undefined}
                  className="inline-flex items-center gap-0.5 rounded-md border border-nous-border bg-white dark:bg-zinc-800 px-1.5 py-1 font-mono text-[8.5px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-300 hover:border-[#109E6C] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shrink-0"
                >
                  <Plus className="w-2.5 h-2.5" />
                  <span>Add</span>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {noteMenuOpen && (
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, height: 'auto' }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={prefersReducedMotion ? { duration: 0.08 } : TAILOR_SPRING}
            className="overflow-hidden"
          >
            <div
              id={noteDrawerId}
              role="region"
              aria-label={`Quick notes drawer for ${profileName}`}
              data-testid={testIdPrefix ? `${testIdPrefix}-note-drawer` : undefined}
              className="rounded-lg border border-nous-border bg-[#FAF8F4] dark:bg-zinc-900/95 p-2 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.14em] text-nous-subtle min-w-0">
                  <StickyNote className="w-2.5 h-2.5 text-[#109E6C] shrink-0" aria-hidden="true" />
                  <span>Quick Note</span>
                  {noteTimestampLabel && (
                    <span className="text-nous-subtle/65 font-normal normal-case tracking-normal truncate">
                      · {noteTimestampLabel}
                    </span>
                  )}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {(noteDraft.trim().length > 0 || hasNote) && (
                    <button
                      type="button"
                      onClick={() => void handleCopyNote()}
                      aria-label={`Copy note for ${profileName}`}
                      title={noteCopied ? 'Copied!' : 'Copy note'}
                      data-testid={testIdPrefix ? `${testIdPrefix}-note-copy` : undefined}
                      className="text-nous-subtle hover:text-[#0D7A53] dark:hover:text-emerald-300 cursor-pointer"
                    >
                      {noteCopied ? (
                        <Check className="w-2.5 h-2.5 text-[#0D7A53] dark:text-emerald-400" strokeWidth={2.5} />
                      ) : (
                        <Copy className="w-2.5 h-2.5" />
                      )}
                    </button>
                  )}
                  <span className="font-mono text-[8px] tabular-nums text-nous-subtle/75">
                    {noteDraft.length}/{TAILOR_CARD_NOTE_MAX_LENGTH}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      persistNote(noteDraftRef.current, false);
                      setNoteMenuOpen(false);
                      noteToggleRef.current?.focus();
                    }}
                    aria-label="Close quick notes drawer"
                    className="text-nous-subtle hover:text-nous-text cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              </div>

              <textarea
                ref={noteInputRef}
                rows={2}
                value={noteDraft}
                onChange={(e) => handleNoteChange(e.target.value)}
                onBlur={() => persistNote(noteDraftRef.current, false)}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                    e.preventDefault();
                    persistNote(noteDraftRef.current, true);
                    setNoteMenuOpen(false);
                    noteToggleRef.current?.focus();
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    persistNote(noteDraftRef.current, false);
                    setNoteMenuOpen(false);
                    noteToggleRef.current?.focus();
                  }
                }}
                placeholder="Jot an archival note, critique, or reference..."
                aria-label={`Quick note for ${profileName}`}
                data-testid={testIdPrefix ? `${testIdPrefix}-note-input` : undefined}
                className="w-full min-h-[54px] max-h-36 resize-none overflow-y-auto rounded-md border border-nous-border bg-white/90 dark:bg-zinc-800 px-2 py-1.5 font-sans text-[11px] leading-relaxed text-nous-text placeholder:text-nous-subtle/65 focus:outline-none focus:border-[#109E6C]"
              />

              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[8px] text-nous-subtle/75 tabular-nums">
                  {noteSaveState === 'saving'
                    ? 'Saving…'
                    : noteSaveState === 'saved' && hasNote
                    ? 'Saved · ⌘/Ctrl+Enter to finish'
                    : 'Auto-saved · ⌘/Ctrl+Enter'}
                </span>
                <div className="flex items-center gap-1">
                  {noteDraft.trim().length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setNoteDraft('');
                        noteDraftRef.current = '';
                        persistNote('', false);
                        noteInputRef.current?.focus();
                      }}
                      data-testid={testIdPrefix ? `${testIdPrefix}-note-clear` : undefined}
                      className="px-1.5 py-0.5 rounded-md border border-nous-border bg-white dark:bg-zinc-800 font-mono text-[8px] uppercase tracking-wider text-nous-subtle hover:text-rose-600 hover:border-rose-300 cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      persistNote(noteDraftRef.current, true);
                      setNoteMenuOpen(false);
                      noteToggleRef.current?.focus();
                    }}
                    data-testid={testIdPrefix ? `${testIdPrefix}-note-save` : undefined}
                    className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md border border-[#0D7A53] dark:border-[#109E6C] bg-[#0D7A53] dark:bg-[#109E6C] text-white font-mono text-[8px] uppercase tracking-wider font-semibold cursor-pointer"
                  >
                    <Check className="w-2.5 h-2.5" strokeWidth={2.5} />
                    <span>Done</span>
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {shareMenuOpen && (
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, height: 'auto' }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={prefersReducedMotion ? { duration: 0.08 } : TAILOR_SPRING}
            className="overflow-hidden"
          >
            <div
              id={shareDrawerId}
              role="region"
              aria-label={`Quick share options for ${profileName}`}
              data-testid={testIdPrefix ? `${testIdPrefix}-share-drawer` : undefined}
              className="rounded-lg border border-nous-border bg-[#FAF8F4] dark:bg-zinc-900/95 p-2 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 font-mono text-[8px] uppercase tracking-[0.14em] text-nous-subtle">
                  <Share2 className="w-2.5 h-2.5 text-[#109E6C] shrink-0" aria-hidden="true" />
                  <span>Quick Share</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setShareMenuOpen(false);
                    shareToggleRef.current?.focus();
                  }}
                  aria-label="Close quick share drawer"
                  className="text-nous-subtle hover:text-nous-text cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1">
                <button
                  type="button"
                  data-testid={testIdPrefix ? `${testIdPrefix}-share-copy-link` : undefined}
                  onClick={() => void handleCopyShareLink()}
                  className="inline-flex items-center justify-center gap-1 rounded-md border border-nous-border bg-white/90 dark:bg-zinc-800 px-2 py-1.5 font-mono text-[8.5px] uppercase tracking-wider text-nous-text hover:border-[#109E6C] hover:text-[#0D7A53] dark:hover:text-emerald-300 hover:bg-[#E6F7F0]/45 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {shareActionFeedback === 'link' ? (
                    <Check className="w-2.5 h-2.5 text-[#0D7A53] dark:text-emerald-400 shrink-0" strokeWidth={2.5} />
                  ) : (
                    <Link2 className="w-2.5 h-2.5 text-[#109E6C] shrink-0" aria-hidden="true" />
                  )}
                  <span>{shareActionFeedback === 'link' ? 'Copied' : 'Copy Link'}</span>
                </button>

                <button
                  type="button"
                  data-testid={testIdPrefix ? `${testIdPrefix}-share-copy-details` : undefined}
                  onClick={() => void handleCopyShareDetails()}
                  className="inline-flex items-center justify-center gap-1 rounded-md border border-nous-border bg-white/90 dark:bg-zinc-800 px-2 py-1.5 font-mono text-[8.5px] uppercase tracking-wider text-nous-text hover:border-[#109E6C] hover:text-[#0D7A53] dark:hover:text-emerald-300 hover:bg-[#E6F7F0]/45 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {shareActionFeedback === 'details' ? (
                    <Check className="w-2.5 h-2.5 text-[#0D7A53] dark:text-emerald-400 shrink-0" strokeWidth={2.5} />
                  ) : (
                    <FileText className="w-2.5 h-2.5 text-[#109E6C] shrink-0" aria-hidden="true" />
                  )}
                  <span>{shareActionFeedback === 'details' ? 'Copied' : 'Copy Details'}</span>
                </button>

                <button
                  type="button"
                  data-testid={testIdPrefix ? `${testIdPrefix}-share-export` : undefined}
                  onClick={(e) => {
                    handleExport(e);
                  }}
                  className="inline-flex items-center justify-center gap-1 rounded-md border border-nous-border bg-white/90 dark:bg-zinc-800 px-2 py-1.5 font-mono text-[8.5px] uppercase tracking-wider text-nous-text hover:border-[#109E6C] hover:text-[#0D7A53] dark:hover:text-emerald-300 hover:bg-[#E6F7F0]/45 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {isExported ? (
                    <Check className="w-2.5 h-2.5 text-[#0D7A53] dark:text-emerald-400 shrink-0" strokeWidth={2.5} />
                  ) : (
                    <Download className="w-2.5 h-2.5 text-[#109E6C] shrink-0" aria-hidden="true" />
                  )}
                  <span>{isExported ? 'Exported' : 'Export DNA'}</span>
                </button>
              </div>

              <div
                className="rounded border border-nous-border/60 bg-white/70 dark:bg-zinc-800/60 px-2 py-1 font-mono text-[8px] text-nous-subtle truncate"
                title={buildDirectCardUrl()}
              >
                {buildDirectCardUrl()}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

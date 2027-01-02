import React, { useEffect, useState } from 'react';
import { Bookmark, BookmarkCheck, Check, Link2, Share2 } from 'lucide-react';
import {
  deletePocketItemLocally,
  savePocketItemLocally,
} from '../services/localArchive';
import type { PocketItem } from '../types';

const QUICK_BOOKMARKS_STORAGE_KEY = 'mimi_quick_bookmarks_v1';
const QUICK_BOOKMARKS_EVENT = 'mimi:quick-bookmarks-updated';

interface StoredBookmarkEntry {
  id: string;
  title: string;
  url: string;
  savedAt: number;
}

function readQuickBookmarks(): Record<string, StoredBookmarkEntry> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(QUICK_BOOKMARKS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeQuickBookmarks(map: Record<string, StoredBookmarkEntry>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(QUICK_BOOKMARKS_STORAGE_KEY, JSON.stringify(map));
    window.dispatchEvent(new CustomEvent(QUICK_BOOKMARKS_EVENT));
  } catch {
    // Non-fatal in storage-restricted contexts
  }
}

export interface QuickActionToolbarProps {
  /** Unique ID used for Pocket & local bookmark persistence */
  itemId: string;
  /** Human-readable title used in share sheet and Pocket bookmark */
  title: string;
  /** Canonical or current URL to share/copy */
  shareUrl: string;
  /** Optional descriptive excerpt for share sheet and Pocket bookmark */
  shareText?: string;
  /** Optional user ID for scoping Pocket archive writes */
  userId?: string | null;
  /** Optional image preview saved with the Pocket bookmark */
  imageUrl?: string;
  /** Optional tags saved with the Pocket bookmark */
  tags?: string[];
  /** Controlled bookmark override (e.g., Wardrobe items with native `bookmarked` state) */
  bookmarked?: boolean;
  /** Optional controlled toggle handler for bookmarking */
  onToggleBookmark?: () => void;
  /** Optional override for share action when custom payload formatting is needed */
  onCustomShare?: () => Promise<'native' | 'clipboard' | 'none'> | void;
  /** Label shown on bookmark action when not active */
  bookmarkLabel?: string;
  /** Label shown on bookmark action when active */
  bookmarkedLabel?: string;
  /** Show direct Copy Link button alongside Share */
  showCopyLink?: boolean;
  /** Optional compact density for tight toolbars */
  compact?: boolean;
  className?: string;
  'data-testid'?: string;
}

export const QuickActionToolbar: React.FC<QuickActionToolbarProps> = ({
  itemId,
  title,
  shareUrl,
  shareText,
  userId,
  imageUrl,
  tags,
  bookmarked: controlledBookmarked,
  onToggleBookmark,
  onCustomShare,
  bookmarkLabel = 'Bookmark',
  bookmarkedLabel = 'Bookmarked',
  showCopyLink = true,
  compact = false,
  className = '',
  'data-testid': testId = 'quick-action-toolbar',
}) => {
  const isControlled = typeof controlledBookmarked === 'boolean' && Boolean(onToggleBookmark);
  const [localBookmarked, setLocalBookmarked] = useState<boolean>(() => {
    if (isControlled) return Boolean(controlledBookmarked);
    return Boolean(readQuickBookmarks()[itemId]);
  });
  const [shareFeedback, setShareFeedback] = useState<'idle' | 'shared' | 'copied'>('idle');
  const [linkFeedback, setLinkFeedback] = useState<'idle' | 'copied'>('idle');

  useEffect(() => {
    if (isControlled) return;
    const sync = () => {
      setLocalBookmarked(Boolean(readQuickBookmarks()[itemId]));
    };
    sync();
    window.addEventListener(QUICK_BOOKMARKS_EVENT, sync);
    return () => window.removeEventListener(QUICK_BOOKMARKS_EVENT, sync);
  }, [itemId, isControlled]);

  const effectiveBookmarked = isControlled ? Boolean(controlledBookmarked) : localBookmarked;
  const pocketId = `bm_${itemId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 72)}`;

  const handleBookmarkClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isControlled && onToggleBookmark) {
      onToggleBookmark();
      return;
    }

    const targetUid = userId || 'ghost_user';
    const currentMap = readQuickBookmarks();
    const nextSaved = !currentMap[itemId];

    if (nextSaved) {
      currentMap[itemId] = {
        id: itemId,
        title,
        url: shareUrl,
        savedAt: Date.now(),
      };
      writeQuickBookmarks(currentMap);
      setLocalBookmarked(true);

      const pocketItem: PocketItem = {
        id: pocketId,
        userId: targetUid,
        type: imageUrl ? 'image' : 'zine_card',
        savedAt: Date.now(),
        source: 'quick_bookmark',
        content: {
          zineTitle: title,
          textExcerpt: shareText ? `${shareText}\n${shareUrl}` : shareUrl,
          ...(imageUrl ? { imageUrl } : {}),
          ...(tags && tags.length > 0 ? { tags } : {}),
        },
      };
      savePocketItemLocally(pocketItem, targetUid);
    } else {
      delete currentMap[itemId];
      writeQuickBookmarks(currentMap);
      setLocalBookmarked(false);
      deletePocketItemLocally(pocketId, targetUid);
    }
  };

  const handleCopyUrl = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      // Clipboard API may be blocked in sandboxed iframes
    }
    setLinkFeedback('copied');
    window.setTimeout(() => setLinkFeedback('idle'), 2000);
  };

  const handleShareClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onCustomShare) {
      const outcome = await onCustomShare();
      if (outcome === 'native') {
        setShareFeedback('shared');
        window.setTimeout(() => setShareFeedback('idle'), 2000);
      } else if (outcome === 'clipboard') {
        setShareFeedback('copied');
        window.setTimeout(() => setShareFeedback('idle'), 2000);
      }
      return;
    }

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title,
          text: shareText || title,
          url: shareUrl,
        });
        setShareFeedback('shared');
        window.setTimeout(() => setShareFeedback('idle'), 2000);
        return;
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
        // Fall through to clipboard copy when share sheet is unavailable
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      // Clipboard fallback ignored if restricted
    }
    setShareFeedback('copied');
    window.setTimeout(() => setShareFeedback('idle'), 2000);
  };

  const btnBase = compact
    ? 'min-h-[34px] px-2.5 py-1 rounded-xl text-[11px] font-sans font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0'
    : 'min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-sans font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0';

  return (
    <div
      role="toolbar"
      aria-label={`Quick actions for ${title}`}
      data-testid={testId}
      className={`inline-flex items-center gap-1.5 ${className}`}
    >
      <button
        type="button"
        data-testid={`${testId}-bookmark-btn`}
        aria-pressed={effectiveBookmarked}
        onClick={handleBookmarkClick}
        className={`${btnBase} border ${
          effectiveBookmarked
            ? 'border-[#0D7A53]/50 bg-[#0D7A53]/10 text-[#0D7A53] dark:text-emerald-300'
            : 'border-nous-border/80 bg-nous-surface text-nous-text hover:border-nous-text'
        }`}
      >
        {effectiveBookmarked ? (
          <BookmarkCheck size={compact ? 13 : 14} className="shrink-0" />
        ) : (
          <Bookmark size={compact ? 13 : 14} className="shrink-0" />
        )}
        <span>{effectiveBookmarked ? bookmarkedLabel : bookmarkLabel}</span>
      </button>

      <button
        type="button"
        data-testid={`${testId}-share-btn`}
        onClick={handleShareClick}
        className={`${btnBase} border border-nous-border/80 bg-nous-surface text-nous-text hover:border-nous-text`}
      >
        {shareFeedback !== 'idle' ? (
          <Check size={compact ? 13 : 14} className="shrink-0 text-[#0D7A53] dark:text-emerald-400" />
        ) : (
          <Share2 size={compact ? 13 : 14} className="shrink-0" />
        )}
        <span>
          {shareFeedback === 'shared'
            ? 'Shared'
            : shareFeedback === 'copied'
            ? 'Copied'
            : 'Share'}
        </span>
      </button>

      {showCopyLink && (
        <button
          type="button"
          data-testid={`${testId}-copy-link-btn`}
          onClick={handleCopyUrl}
          aria-label={linkFeedback === 'copied' ? 'Link copied' : 'Copy link'}
          title={linkFeedback === 'copied' ? 'Link copied' : 'Copy link'}
          className={`${btnBase} border border-nous-border/80 bg-nous-surface text-nous-subtle hover:text-nous-text hover:border-nous-text`}
        >
          {linkFeedback === 'copied' ? (
            <Check size={compact ? 13 : 14} className="shrink-0 text-[#0D7A53] dark:text-emerald-400" />
          ) : (
            <Link2 size={compact ? 13 : 14} className="shrink-0" />
          )}
          <span>{linkFeedback === 'copied' ? 'Copied' : 'Copy link'}</span>
        </button>
      )}
    </div>
  );
};

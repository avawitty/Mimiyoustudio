import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useUser } from '../contexts/UserContext';
import { QuickActionToolbar } from './QuickActionToolbar';

interface ActivePorcelainTarget {
  el: HTMLElement;
  itemId: string;
  title: string;
  shareUrl: string;
  shareText?: string;
  imageUrl?: string;
  top: number;
  right: number;
}

function slugifyCardKey(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function extractCardMetadata(el: HTMLElement): Omit<ActivePorcelainTarget, 'el' | 'top' | 'right'> {
  const headingEl = el.querySelector<HTMLElement>(
    '[data-porcelain-title], h1, h2, h3, h4'
  );
  const rawTitle =
    el.getAttribute('data-porcelain-title') ||
    headingEl?.textContent ||
    el.getAttribute('aria-label') ||
    'Archive Card';
  const title = rawTitle.replace(/\s+/g, ' ').trim().slice(0, 96) || 'Archive Card';

  const excerptEl = el.querySelector<HTMLElement>('p, blockquote');
  const rawExcerpt = excerptEl?.textContent?.replace(/\s+/g, ' ').trim();
  const shareText = rawExcerpt ? rawExcerpt.slice(0, 140) : undefined;

  const imgEl = Array.from(el.querySelectorAll<HTMLImageElement>('img[src]')).find(
    (img) => {
      const rect = img.getBoundingClientRect();
      return rect.width >= 48 && rect.height >= 48;
    }
  );
  const imageUrl = imgEl?.currentSrc || imgEl?.src || undefined;

  const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';
  const search = typeof window !== 'undefined' ? window.location.search : '';
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://mimi.you';
  const explicitId = el.getAttribute('data-porcelain-id') || el.id;
  const itemId = explicitId
    ? `porcelain-${slugifyCardKey(explicitId)}`
    : `porcelain-${slugifyCardKey(`${pathname}-${title}`)}`;
  const hash = el.id ? `#${encodeURIComponent(el.id)}` : '';
  const shareUrl = `${origin}${pathname}${search}${hash}`;

  return { itemId, title, shareUrl, shareText, imageUrl };
}

function isEligiblePorcelainCard(el: HTMLElement): boolean {
  if (el.getAttribute('data-porcelain-no-actions') === 'true') return false;
  if (el.getAttribute('role') === 'status') return false;
  if (el.querySelector('[data-testid*="quick-actions"]')) return false;
  const rect = el.getBoundingClientRect();
  if (rect.width < 180 || rect.height < 84) return false;
  if (rect.bottom < 28 || rect.top > window.innerHeight - 28) return false;
  return true;
}

/**
 * Global hover & focus overlay that attaches instant Bookmark and Quick Share
 * actions to the top-right corner of every `.porcelain-card` without altering
 * resting layout or interfering with inner card controls.
 */
export const PorcelainCardQuickActions: React.FC = () => {
  const { user } = useUser();
  const [target, setTarget] = useState<ActivePorcelainTarget | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [isPointerInsideBar, setIsPointerInsideBar] = useState(false);
  const activeElRef = useRef<HTMLElement | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);
  const hideTimerRef = useRef<number | null>(null);

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const syncPosition = useCallback((el: HTMLElement) => {
    const rect = el.getBoundingClientRect();
    if (rect.bottom < 28 || rect.top > window.innerHeight - 28 || rect.width < 120) {
      setIsVisible(false);
      return;
    }
    const clampedTop = Math.max(12, Math.min(window.innerHeight - 52, rect.top + 12));
    const clampedRight = Math.max(12, window.innerWidth - rect.right + 12);
    setTarget((prev) =>
      prev && prev.el === el
        ? { ...prev, top: clampedTop, right: clampedRight }
        : {
            el,
            ...extractCardMetadata(el),
            top: clampedTop,
            right: clampedRight,
          }
    );
  }, []);

  const activateCard = useCallback(
    (el: HTMLElement) => {
      if (!isEligiblePorcelainCard(el)) return;
      clearHideTimer();
      const rect = el.getBoundingClientRect();
      const clampedTop = Math.max(12, Math.min(window.innerHeight - 52, rect.top + 12));
      const clampedRight = Math.max(12, window.innerWidth - rect.right + 12);
      activeElRef.current = el;
      setTarget({
        el,
        ...extractCardMetadata(el),
        top: clampedTop,
        right: clampedRight,
      });
      setIsVisible(true);
    },
    [clearHideTimer]
  );

  const scheduleHide = useCallback(() => {
    clearHideTimer();
    hideTimerRef.current = window.setTimeout(() => {
      setIsVisible(false);
      activeElRef.current = null;
    }, 170);
  }, [clearHideTimer]);

  useEffect(() => {
    const handlePointerOver = (event: PointerEvent) => {
      const node = event.target as Element | null;
      if (!node) return;
      if (barRef.current && barRef.current.contains(node)) {
        clearHideTimer();
        return;
      }
      const card = node.closest<HTMLElement>('.porcelain-card');
      if (card) {
        if (activeElRef.current === card) {
          clearHideTimer();
          setIsVisible(true);
          syncPosition(card);
        } else {
          activateCard(card);
        }
      }
    };

    const handlePointerOut = (event: PointerEvent) => {
      const active = activeElRef.current;
      if (!active) return;
      const related = event.relatedTarget as Element | null;
      if (
        related &&
        (active.contains(related) || (barRef.current && barRef.current.contains(related)))
      ) {
        return;
      }
      scheduleHide();
    };

    const handleFocusIn = (event: FocusEvent) => {
      const node = event.target as Element | null;
      if (!node) return;
      if (barRef.current && barRef.current.contains(node)) {
        clearHideTimer();
        return;
      }
      const card = node.closest<HTMLElement>('.porcelain-card');
      if (card) {
        activateCard(card);
      }
    };

    const handleScrollOrResize = () => {
      if (activeElRef.current && document.body.contains(activeElRef.current)) {
        syncPosition(activeElRef.current);
      } else {
        setIsVisible(false);
        activeElRef.current = null;
      }
    };

    document.addEventListener('pointerover', handlePointerOver, { passive: true });
    document.addEventListener('pointerout', handlePointerOut, { passive: true });
    document.addEventListener('focusin', handleFocusIn, { passive: true });
    window.addEventListener('scroll', handleScrollOrResize, { passive: true, capture: true });
    window.addEventListener('resize', handleScrollOrResize, { passive: true });

    return () => {
      clearHideTimer();
      document.removeEventListener('pointerover', handlePointerOver);
      document.removeEventListener('pointerout', handlePointerOut);
      document.removeEventListener('focusin', handleFocusIn);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [activateCard, clearHideTimer, scheduleHide, syncPosition]);

  if (!target || typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={barRef}
      data-no-card-expand="true"
      data-testid="porcelain-card-hover-actions"
      onPointerEnter={() => {
        setIsPointerInsideBar(true);
        clearHideTimer();
      }}
      onPointerLeave={() => {
        setIsPointerInsideBar(false);
        scheduleHide();
      }}
      style={{
        top: `${target.top}px`,
        right: `${target.right}px`,
      }}
      className={`porcelain-card-hover-actions fixed z-[180] rounded-2xl p-1 ${
        isVisible || isPointerInsideBar
          ? 'porcelain-card-hover-actions--visible'
          : ''
      }`}
    >
      <QuickActionToolbar
        itemId={target.itemId}
        title={target.title}
        shareUrl={target.shareUrl}
        shareText={target.shareText}
        userId={user?.uid}
        imageUrl={target.imageUrl}
        tags={['archive', 'porcelain-card']}
        bookmarkLabel="Save"
        bookmarkedLabel="Saved"
        compact
        showCopyLink={false}
        data-testid="porcelain-card-quick-actions"
      />
    </div>,
    document.body
  );
};

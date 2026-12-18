import React, { useState, useEffect } from 'react';
import { Bookmark, Check, Compass, Quote, StickyNote } from 'lucide-react';
import { IdiolectGestureIcon } from './IdiolectGestureIcon';

interface FloatingSelectionPinProps {
  containerRef: React.RefObject<HTMLElement | null>;
  onPinQuote?: (selectedText: string) => void;
  onSaveToPocket?: (selectedText: string) => Promise<void> | void;
  onSaveToScry?: (selectedText: string) => Promise<void> | void;
  onSaveToIdiolect?: (selectedText: string) => Promise<void> | void;
  onCreateQuoteCard?: (selectedText: string) => void;
}

export const FloatingSelectionPin: React.FC<FloatingSelectionPinProps> = ({
  containerRef,
  onPinQuote,
  onSaveToPocket,
  onSaveToScry,
  onSaveToIdiolect,
  onCreateQuoteCard,
}) => {
  const [position, setPosition] = useState<{ x: number; y: number } | null>(null);
  const [selectedText, setSelectedText] = useState<string>('');
  const [justSaved, setJustSaved] = useState(false);
  const [justSavedScry, setJustSavedScry] = useState(false);
  const [justSavedIdiolect, setJustSavedIdiolect] = useState(false);

  useEffect(() => {
    const handleSelectionChange = () => {
      const selection = window.getSelection();
      if (!selection || selection.isCollapsed || !selection.toString().trim()) {
        setPosition(null);
        setSelectedText('');
        setJustSaved(false);
        setJustSavedScry(false);
        setJustSavedIdiolect(false);
        return;
      }

      // Ignore selections inside inputs or textareas
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') {
        setPosition(null);
        setSelectedText('');
        return;
      }

      const text = selection.toString().trim();
      if (text.length < 4) {
        setPosition(null);
        setSelectedText('');
        return;
      }

      const container = containerRef.current;
      if (!container) return;

      const range = selection.getRangeAt(0);
      if (!container.contains(range.commonAncestorContainer)) {
        setPosition(null);
        setSelectedText('');
        return;
      }

      const rect = range.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) {
        setPosition(null);
        return;
      }

      // Clamp horizontally within viewport so toolbar never overflows edges
      const viewportW = window.innerWidth || 1024;
      const clampedX = Math.max(185, Math.min(viewportW - 185, rect.left + rect.width / 2));
      const clampedY = Math.max(64, rect.top - 10);

      setPosition({ x: clampedX, y: clampedY });
      setSelectedText(text);
    };

    document.addEventListener('selectionchange', handleSelectionChange);
    return () => {
      document.removeEventListener('selectionchange', handleSelectionChange);
    };
  }, [containerRef]);

  if (!position || !selectedText) return null;

  const clearSelection = () => {
    setPosition(null);
    setSelectedText('');
    setJustSaved(false);
    setJustSavedScry(false);
    setJustSavedIdiolect(false);
    window.getSelection()?.removeAllRanges();
  };

  return (
    <div
      style={{
        position: 'fixed',
        left: `${position.x}px`,
        top: `${position.y}px`,
        transform: 'translate(-50%, -100%)',
        zIndex: 230,
      }}
      role="toolbar"
      aria-label="Highlight actions"
      data-testid="floating-selection-toolbar"
      className="no-print animate-in fade-in zoom-in-95 duration-100"
    >
      <div className="inline-flex max-w-[calc(100vw-1.5rem)] overflow-x-auto no-scrollbar items-center rounded-md bg-[#141413] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#141413] shadow-xl border border-white/15 dark:border-black/15 divide-x divide-white/15 dark:divide-black/12">
        {onSaveToIdiolect && (
          <button
            type="button"
            data-testid="selection-save-idiolect-btn"
            onMouseDown={(e) => e.preventDefault()}
            onClick={async () => {
              const quote = selectedText;
              await onSaveToIdiolect(quote);
              setJustSavedIdiolect(true);
              window.setTimeout(() => {
                clearSelection();
              }, 750);
            }}
            title="Save this standout line into your Account Dossier Idiolect corpus"
            className="h-9 px-3 flex items-center gap-1.5 bg-[#4B1D3F] hover:bg-[#5E244F] text-[#FAF5F8] font-mono text-[10px] uppercase tracking-[0.14em] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {justSavedIdiolect ? (
              <>
                <Check size={12} className="text-[#F3D9EA]" />
                <span>In Idiolect</span>
              </>
            ) : (
              <>
                <IdiolectGestureIcon size={13} className="text-[#F5DCEB]" />
                <span>Idiolect</span>
              </>
            )}
          </button>
        )}

        {onSaveToScry && (
          <button
            type="button"
            data-testid="selection-save-scry-btn"
            onMouseDown={(e) => e.preventDefault()}
            onClick={async () => {
              const quote = selectedText;
              await onSaveToScry(quote);
              setJustSavedScry(true);
              window.setTimeout(() => {
                clearSelection();
              }, 700);
            }}
            className="h-9 px-3 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] font-semibold hover:bg-white/12 dark:hover:bg-black/8 transition-colors cursor-pointer whitespace-nowrap"
          >
            {justSavedScry ? (
              <>
                <Check size={12} className="text-emerald-400 dark:text-[#0D7A53]" />
                <span>In Scry</span>
              </>
            ) : (
              <>
                <Compass size={12} />
                <span>Save to Scry</span>
              </>
            )}
          </button>
        )}

        {onCreateQuoteCard && (
          <button
            type="button"
            data-testid="selection-quote-card-btn"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              const quote = selectedText;
              clearSelection();
              onCreateQuoteCard(quote);
            }}
            className="h-9 px-3 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] font-semibold hover:bg-white/12 dark:hover:bg-black/8 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Quote size={12} />
            <span>Quote Card</span>
          </button>
        )}

        {onSaveToPocket && (
          <button
            type="button"
            data-testid="selection-save-pocket-btn"
            onMouseDown={(e) => e.preventDefault()}
            onClick={async () => {
              const quote = selectedText;
              await onSaveToPocket(quote);
              setJustSaved(true);
              window.setTimeout(() => {
                clearSelection();
              }, 700);
            }}
            className="h-9 px-3 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] font-semibold hover:bg-white/12 dark:hover:bg-black/8 transition-colors cursor-pointer whitespace-nowrap"
          >
            {justSaved ? (
              <>
                <Check size={12} className="text-emerald-400 dark:text-[#0D7A53]" />
                <span>Saved</span>
              </>
            ) : (
              <>
                <Bookmark size={12} />
                <span>Save to Pocket</span>
              </>
            )}
          </button>
        )}

        {onPinQuote && (
          <button
            type="button"
            data-testid="selection-pin-note-btn"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              const quote = selectedText;
              clearSelection();
              onPinQuote(quote);
            }}
            className="h-9 px-3 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] font-semibold hover:bg-white/12 dark:hover:bg-black/8 transition-colors cursor-pointer whitespace-nowrap"
          >
            <StickyNote size={12} />
            <span>Note</span>
          </button>
        )}
      </div>
    </div>
  );
};

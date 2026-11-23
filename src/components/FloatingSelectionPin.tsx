import React, { useState, useEffect } from 'react';

interface FloatingSelectionPinProps {
  containerRef: React.RefObject<HTMLElement | null>;
  onPinQuote: (selectedText: string) => void;
}

export const FloatingSelectionPin: React.FC<FloatingSelectionPinProps> = ({
  containerRef,
  onPinQuote,
}) => {
  const [position, setPosition] = useState<{ x: number; y: number } | null>(null);
  const [selectedText, setSelectedText] = useState<string>('');

  useEffect(() => {
    const handleSelectionChange = () => {
      const selection = window.getSelection();
      if (!selection || selection.isCollapsed || !selection.toString().trim()) {
        setPosition(null);
        setSelectedText('');
        return;
      }

      const text = selection.toString().trim();
      if (text.length < 3) {
        setPosition(null);
        setSelectedText('');
        return;
      }

      // Ensure the selection is inside our container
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

      setPosition({
        x: rect.left + rect.width / 2,
        y: rect.top - 10,
      });
      setSelectedText(text);
    };

    document.addEventListener('selectionchange', handleSelectionChange);
    return () => {
      document.removeEventListener('selectionchange', handleSelectionChange);
    };
  }, [containerRef]);

  if (!position || !selectedText) return null;

  return (
    <div
      style={{
        position: 'fixed',
        left: `${position.x}px`,
        top: `${position.y}px`,
        transform: 'translate(-50%, -100%)',
        zIndex: 9999,
      }}
      className="animate-in fade-in zoom-in-95 duration-100"
    >
      <button
        type="button"
        onMouseDown={(e) => {
          // Prevent losing selection on mousedown
          e.preventDefault();
        }}
        onClick={() => {
          onPinQuote(selectedText);
          setPosition(null);
          window.getSelection()?.removeAllRanges();
        }}
        className="px-3 py-1.5 rounded-full bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 shadow-xl border border-white/20 flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider font-semibold hover:scale-105 active:scale-95 transition-all cursor-pointer"
      >
        <span>📌</span>
        <span>Pin Sticky Note</span>
      </button>
    </div>
  );
};

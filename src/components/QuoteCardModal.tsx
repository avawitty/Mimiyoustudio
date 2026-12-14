import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Quote,
  Share2,
  X,
} from 'lucide-react';
import {
  QUOTE_CARD_ASPECTS,
  QUOTE_CARD_STOCKS,
  QuoteCardAspectId,
  QuoteCardStockId,
  renderQuoteCardToCanvas,
} from '../utils/quoteCardCanvas';

interface QuoteCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialQuote: string;
  editionTitle: string;
  editionCode?: string;
  authorHandle?: string;
  plateLabel?: string;
  coverImageUrl?: string | null;
  onSaveToPocket?: (payload: { quote: string; imageDataUrl?: string }) => Promise<void> | void;
}

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 42) || 'mimi-quote'
  );
}

export const QuoteCardModal: React.FC<QuoteCardModalProps> = ({
  isOpen,
  onClose,
  initialQuote,
  editionTitle,
  editionCode,
  authorHandle,
  plateLabel,
  coverImageUrl,
  onSaveToPocket,
}) => {
  const [quoteText, setQuoteText] = useState(initialQuote);
  const [stockId, setStockId] = useState<QuoteCardStockId>('cotton_ivory');
  const [aspectId, setAspectId] = useState<QuoteCardAspectId>('4:5');
  const [includeCoverBackdrop, setIncludeCoverBackdrop] = useState(false);
  const [previewDataUrl, setPreviewDataUrl] = useState<string>('');
  const [copiedState, setCopiedState] = useState<'idle' | 'copied'>('idle');
  const [savedState, setSavedState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [shareNote, setShareNote] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    setQuoteText(initialQuote);
    setSavedState('idle');
    setCopiedState('idle');
    setShareNote(null);
  }, [initialQuote, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  // Re-render canvas preview whenever options change
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    const render = async () => {
      const canvas = canvasRef.current || document.createElement('canvas');
      canvasRef.current = canvas;
      const dataUrl = await renderQuoteCardToCanvas(canvas, {
        quote: quoteText || initialQuote,
        editionTitle,
        editionCode,
        authorHandle,
        plateLabel,
        stockId,
        aspectId,
        coverImageUrl,
        includeCoverBackdrop,
      });
      if (!cancelled && dataUrl) {
        setPreviewDataUrl(dataUrl);
      }
    };
    void render();
    return () => {
      cancelled = true;
    };
  }, [
    isOpen,
    quoteText,
    initialQuote,
    editionTitle,
    editionCode,
    authorHandle,
    plateLabel,
    stockId,
    aspectId,
    coverImageUrl,
    includeCoverBackdrop,
  ]);

  if (!isOpen) return null;

  const handleDownloadPng = () => {
    if (!previewDataUrl) return;
    const a = document.createElement('a');
    a.href = previewDataUrl;
    a.download = `${slugify(editionTitle)}-quote-${aspectId.replace(':', 'x')}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleCopyImage = async () => {
    try {
      const canvas = canvasRef.current;
      if (canvas && navigator.clipboard && 'ClipboardItem' in window) {
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), 'image/png')
        );
        if (blob) {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
          setCopiedState('copied');
          setShareNote('Quote card image copied to clipboard.');
          window.setTimeout(() => {
            setCopiedState('idle');
            setShareNote(null);
          }, 2400);
          return;
        }
      }
      await navigator.clipboard.writeText(
        `“${quoteText.trim()}” — ${editionTitle}${authorHandle ? ` (@${authorHandle})` : ''}`
      );
      setCopiedState('copied');
      setShareNote('Formatted quote copied to clipboard.');
      window.setTimeout(() => {
        setCopiedState('idle');
        setShareNote(null);
      }, 2400);
    } catch {
      setShareNote('Use Download PNG to save your quote card.');
      window.setTimeout(() => setShareNote(null), 2600);
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator === 'undefined' || !navigator.share) {
      await handleCopyImage();
      return;
    }
    try {
      const canvas = canvasRef.current;
      if (canvas && navigator.canShare) {
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), 'image/png')
        );
        if (blob) {
          const file = new File(
            [blob],
            `${slugify(editionTitle)}-quote.png`,
            { type: 'image/png' }
          );
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: editionTitle,
              text: `“${quoteText.trim()}” — ${editionTitle}`,
              files: [file],
            });
            return;
          }
        }
      }
      await navigator.share({
        title: editionTitle,
        text: `“${quoteText.trim()}” — ${editionTitle}`,
      });
    } catch {
      // User dismissed native share sheet
    }
  };

  const handleSavePocket = async () => {
    if (!onSaveToPocket || savedState === 'saving') return;
    setSavedState('saving');
    try {
      await onSaveToPocket({
        quote: quoteText.trim() || initialQuote,
        imageDataUrl: previewDataUrl || undefined,
      });
      setSavedState('saved');
    } catch {
      setSavedState('idle');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[250] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-5 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Pull-Quote Card Studio"
      data-testid="quote-card-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[92dvh] bg-[#FAF8F4] dark:bg-[#151413] text-[#171413] dark:text-[#F4F0E8] border-t sm:border border-[#DCD6CB] dark:border-white/15 rounded-t-2xl sm:rounded-xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <header className="px-5 py-4 border-b border-[#E5E0D8] dark:border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg border border-[#DCD6CB] dark:border-white/15 bg-white dark:bg-white/5 flex items-center justify-center shrink-0">
              <Quote size={16} className="text-[#8B1E24] dark:text-emerald-400" />
            </div>
            <div className="min-w-0">
              <div className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#6E6A63] dark:text-white/55 truncate">
                Pull-Quote Press · {editionCode || 'Archival Edition'}
              </div>
              <h2 className="font-serif italic text-lg sm:text-xl leading-tight truncate">
                {editionTitle}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Quote Card Studio"
            className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-[#6E6A63] dark:text-white/65 hover:text-[#171413] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </header>

        {/* Split Body: Live Typeset Preview + Stock & Format Controls */}
        <div className="flex-1 min-h-0 flex flex-col md:grid md:grid-cols-[minmax(0,1.05fr)_minmax(290px,0.95fr)] overflow-y-auto md:overflow-hidden">
          {/* Left: High-DPI Rendered Preview */}
          <section className="p-5 sm:p-7 bg-[#EFECE4] dark:bg-[#0D0C0C] flex flex-col items-center justify-center border-b md:border-b-0 md:border-r border-[#E5E0D8] dark:border-white/10">
            <div className="w-full max-w-[340px] flex items-center justify-center">
              {previewDataUrl ? (
                <img
                  src={previewDataUrl}
                  alt={`Typeset pull-quote card from ${editionTitle}`}
                  className="w-full max-h-[54dvh] object-contain shadow-xl border border-black/10 dark:border-white/10"
                />
              ) : (
                <div className="w-full aspect-[4/5] bg-[#FAF7F1] border border-[#DCD6CB] flex items-center justify-center font-serif italic text-sm text-[#6E6A63]">
                  Typesetting quote card…
                </div>
              )}
            </div>
            {shareNote && (
              <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.14em] text-[#0D7A53] dark:text-emerald-400">
                {shareNote}
              </p>
            )}
          </section>

          {/* Right: Controls */}
          <aside className="p-5 sm:p-6 space-y-5 md:overflow-y-auto">
            {/* Quote Text Refinement */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="quote-card-excerpt-input"
                  className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#6E6A63] dark:text-white/60"
                >
                  Excerpt Text
                </label>
                <span className="font-mono text-[10px] tabular-nums text-[#6E6A63] dark:text-white/45">
                  {quoteText.trim().length} chars
                </span>
              </div>
              <textarea
                id="quote-card-excerpt-input"
                rows={4}
                value={quoteText}
                onChange={(e) => setQuoteText(e.target.value)}
                maxLength={340}
                className="w-full p-3 rounded-lg border border-[#DCD6CB] dark:border-white/15 bg-white dark:bg-black/40 text-sm font-serif leading-relaxed focus:outline-none focus:border-[#0D7A53] resize-none"
              />
            </div>

            {/* Paper Stock Selector */}
            <div className="space-y-2">
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#6E6A63] dark:text-white/60">
                Paper &amp; Ink Stock
              </div>
              <div className="grid grid-cols-2 gap-2">
                {QUOTE_CARD_STOCKS.map((stock) => {
                  const active = stock.id === stockId;
                  return (
                    <button
                      key={stock.id}
                      type="button"
                      onClick={() => setStockId(stock.id)}
                      className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer flex items-center gap-2.5 ${
                        active
                          ? 'border-[#141413] dark:border-white bg-white dark:bg-white/10'
                          : 'border-[#DCD6CB] dark:border-white/12 hover:border-[#8C857B] dark:hover:border-white/30'
                      }`}
                    >
                      <span
                        className="w-6 h-6 rounded-sm border border-black/15 shrink-0"
                        style={{ backgroundColor: stock.bg }}
                        aria-hidden="true"
                      />
                      <span className="min-w-0">
                        <span className="block font-sans text-xs font-medium truncate">
                          {stock.label}
                        </span>
                        <span className="block text-[10px] text-[#6E6A63] dark:text-white/50 truncate">
                          {stock.description}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Aspect Ratio & Cover Backdrop */}
            <div className="space-y-2.5">
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#6E6A63] dark:text-white/60">
                Card Format
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {QUOTE_CARD_ASPECTS.map((aspect) => {
                  const active = aspect.id === aspectId;
                  return (
                    <button
                      key={aspect.id}
                      type="button"
                      onClick={() => setAspectId(aspect.id)}
                      className={`min-h-[38px] px-2 py-1.5 rounded-lg border font-mono text-[10px] tabular-nums uppercase tracking-[0.12em] transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#141413] text-white border-[#141413] dark:bg-[#FAF8F5] dark:text-[#141413] dark:border-[#FAF8F5] font-semibold'
                          : 'border-[#DCD6CB] dark:border-white/15 text-[#57534E] dark:text-white/70 hover:border-[#141413] dark:hover:border-white/40'
                      }`}
                    >
                      {aspect.label}
                    </button>
                  );
                })}
              </div>

              {coverImageUrl && (
                <button
                  type="button"
                  onClick={() => setIncludeCoverBackdrop((v) => !v)}
                  className={`w-full min-h-[40px] px-3 py-2 rounded-lg border flex items-center justify-between text-xs font-sans transition-colors cursor-pointer ${
                    includeCoverBackdrop
                      ? 'border-[#0D7A53] bg-[#0D7A53]/10 text-[#0D7A53] dark:text-emerald-300 font-medium'
                      : 'border-[#DCD6CB] dark:border-white/15 text-[#57534E] dark:text-white/75 hover:border-[#8C857B]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <ImageIcon size={14} />
                    <span>Blend edition cover photography</span>
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em]">
                    {includeCoverBackdrop ? 'On' : 'Off'}
                  </span>
                </button>
              )}
            </div>

            {/* Export & Pocket Actions */}
            <div className="pt-3 border-t border-[#E5E0D8] dark:border-white/10 space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  disabled={!previewDataUrl}
                  data-testid="quote-card-download-btn"
                  className="min-h-[42px] px-4 py-2 rounded-lg bg-[#141413] hover:bg-[#292524] dark:bg-[#FAF8F5] dark:hover:bg-white text-white dark:text-[#141413] font-mono text-[10px] font-semibold uppercase tracking-[0.15em] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <Download size={13} />
                  <span>Download PNG</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleCopyImage()}
                  className="min-h-[42px] px-4 py-2 rounded-lg border border-[#DCD6CB] dark:border-white/20 hover:border-[#141413] dark:hover:border-white/45 font-mono text-[10px] font-semibold uppercase tracking-[0.15em] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copiedState === 'copied' ? (
                    <>
                      <Check size={13} className="text-[#0D7A53] dark:text-emerald-400" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy size={13} />
                      <span>Copy Card</span>
                    </>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {onSaveToPocket && (
                  <button
                    type="button"
                    onClick={() => void handleSavePocket()}
                    disabled={savedState === 'saving' || savedState === 'saved'}
                    data-testid="quote-card-save-pocket-btn"
                    className={`min-h-[40px] px-3.5 py-2 rounded-lg border font-mono text-[10px] uppercase tracking-[0.14em] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      savedState === 'saved'
                        ? 'border-[#0D7A53] bg-[#0D7A53] text-white'
                        : 'border-[#DCD6CB] dark:border-white/15 hover:border-[#0D7A53] text-[#171413] dark:text-white/85'
                    }`}
                  >
                    {savedState === 'saved' ? <Check size={13} /> : <Bookmark size={13} />}
                    <span>
                      {savedState === 'saved'
                        ? 'Saved to Pocket'
                        : savedState === 'saving'
                        ? 'Saving…'
                        : 'Save to Pocket'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => void handleNativeShare()}
                  className={`min-h-[40px] px-3.5 py-2 rounded-lg border border-[#DCD6CB] dark:border-white/15 hover:border-[#141413] dark:hover:border-white/40 font-mono text-[10px] uppercase tracking-[0.14em] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    onSaveToPocket ? '' : 'col-span-2'
                  }`}
                >
                  <Share2 size={13} />
                  <span>Share</span>
                </button>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};

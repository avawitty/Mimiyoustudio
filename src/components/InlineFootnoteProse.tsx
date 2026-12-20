import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownRight, Bookmark, Check, Compass, ExternalLink, X } from 'lucide-react';
import {
  annotateParagraphWithFootnotes,
  EditorialFootnote,
} from '../utils/editorialFootnotes';
import type { ZineReferenceSnapshot } from '../types';
import type { StarTagCatalogItem } from '../utils/starTagLedger';
import { InlineStarTagText } from './InlineStarTagText';
import { isConstrainedMobileBrowser } from '../utils/mobileRuntime';

interface InlineFootnoteProseProps {
  paragraphs: string[];
  footnotes: EditorialFootnote[];
  /** Plate index so trailing plate-assigned footnotes distribute naturally across spreads */
  plateIndex?: number;
  bodyStyle?: React.CSSProperties;
  bodyClassName?: string;
  dropCapClassName?: string;
  containerStyle?: React.CSSProperties;
  /** Light or dark archival theme adaptation */
  surfaceTone?: 'auto' | 'paper';
  onSaveFootnoteToPocket?: (footnote: EditorialFootnote) => Promise<void> | void;
  onSaveFootnoteToScry?: (footnote: EditorialFootnote) => Promise<void> | void;
  onJumpToPlate?: (target: NonNullable<EditorialFootnote['jumpTarget']>) => void;
  referenceManifest?: ZineReferenceSnapshot[];
  fallbackStarCatalog?: StarTagCatalogItem[];
  isAuthorView?: boolean;
  onInspectReference?: (snapshot: ZineReferenceSnapshot) => void;
  /** Subtle self-writing ink reveal when plate prose enters view (default true) */
  oracleReveal?: boolean;
  /** Key that resets the gentle ink reveal on spread turns */
  revealKey?: string | number;
}

export const InlineFootnoteProse: React.FC<InlineFootnoteProseProps> = ({
  paragraphs,
  footnotes,
  plateIndex = 0,
  bodyStyle,
  bodyClassName = '',
  dropCapClassName = '',
  containerStyle,
  surfaceTone = 'auto',
  onSaveFootnoteToPocket,
  onSaveFootnoteToScry,
  onJumpToPlate,
  referenceManifest,
  fallbackStarCatalog,
  isAuthorView = false,
  onInspectReference,
  oracleReveal = true,
  revealKey,
}) => {
  const safeParagraphs = useMemo(
    () => (Array.isArray(paragraphs) ? paragraphs.filter((p): p is string => typeof p === 'string') : []),
    [paragraphs]
  );
  const safeFootnotes = useMemo(
    () => (Array.isArray(footnotes) ? footnotes : []),
    [footnotes]
  );
  const constrainedMobile = useMemo(() => isConstrainedMobileBrowser(), []);
  const effectiveOracleReveal = oracleReveal && !constrainedMobile && safeParagraphs.length <= 8;

  const [activeFootnote, setActiveFootnote] = useState<EditorialFootnote | null>(null);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const [savedScryIds, setSavedScryIds] = useState<Record<string, boolean>>({});
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [hasEnteredView, setHasEnteredView] = useState<boolean>(() => !effectiveOracleReveal);

  const proseRevealIdentity = `${String(revealKey ?? plateIndex)}::${safeParagraphs[0]?.slice(0, 28) || ''}`;

  useEffect(() => {
    if (!effectiveOracleReveal) {
      setHasEnteredView(true);
      return;
    }
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced || typeof IntersectionObserver === 'undefined') {
      setHasEnteredView(true);
      return;
    }
    setHasEnteredView(false);
    const node = wrapperRef.current;
    if (!node) {
      setHasEnteredView(true);
      return;
    }
    let settled = false;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          settled = true;
          setHasEnteredView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
    );
    observer.observe(node);
    const safetyTimer = window.setTimeout(() => {
      if (!settled) {
        setHasEnteredView(true);
        observer.disconnect();
      }
    }, 900);
    return () => {
      window.clearTimeout(safetyTimer);
      observer.disconnect();
    };
  }, [effectiveOracleReveal, proseRevealIdentity]);

  // Close open margin note on Escape or outside click
  useEffect(() => {
    if (!activeFootnote) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveFootnote(null);
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setActiveFootnote(null);
      }
    };
    window.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [activeFootnote]);

  // Compute annotated paragraphs + assign 1–2 contextual unlinked footnotes cleanly to the plate
  const { annotatedParagraphs, plateMarginFootnotes } = useMemo(() => {
    const linked = new Set<string>();
    const parsed = safeParagraphs.map((para) => {
      const res = annotateParagraphWithFootnotes(para, safeFootnotes, linked, 2);
      res.linkedIds.forEach((id) => linked.add(id));
      return res.segments;
    });

    // Distribute up to 2 footnotes per plate so every spread has discoverable margin notes
    // even if exact lexical matches didn't occur verbatim in the prose.
    const linkedFootnotes = safeFootnotes.filter((fn) => linked.has(fn.id));
    const unlinkedFootnotes = safeFootnotes.filter((fn) => !linked.has(fn.id));

    const assignedTrailing: EditorialFootnote[] = [];
    if (safeFootnotes.length > 0 && linkedFootnotes.length < 2 && unlinkedFootnotes.length > 0) {
      const startOffset = (plateIndex * 2) % unlinkedFootnotes.length;
      const needed = Math.min(2 - linkedFootnotes.length, unlinkedFootnotes.length);
      for (let i = 0; i < needed; i += 1) {
        const candidate = unlinkedFootnotes[(startOffset + i) % unlinkedFootnotes.length];
        if (candidate && !assignedTrailing.some((x) => x.id === candidate.id)) {
          assignedTrailing.push(candidate);
        }
      }
    }

    return {
      annotatedParagraphs: parsed,
      plateMarginFootnotes: [...linkedFootnotes, ...assignedTrailing],
    };
  }, [safeParagraphs, safeFootnotes, plateIndex]);

  const handleToggleFootnote = (fn: EditorialFootnote) => {
    setActiveFootnote((prev) => (prev?.id === fn.id ? null : fn));
  };

  const handleSave = async (fn: EditorialFootnote) => {
    if (!onSaveFootnoteToPocket) return;
    await onSaveFootnoteToPocket(fn);
    setSavedIds((prev) => ({ ...prev, [fn.id]: true }));
  };

  const handleSaveToScry = async (fn: EditorialFootnote) => {
    if (!onSaveFootnoteToScry) return;
    await onSaveFootnoteToScry(fn);
    setSavedScryIds((prev) => ({ ...prev, [fn.id]: true }));
  };

  const trailingOnlyFootnotes = useMemo(() => {
    const inlineIds = new Set<string>();
    annotatedParagraphs.forEach((segs) => {
      segs.forEach((s) => {
        if (s.type === 'anchor' && s.footnote) inlineIds.add(s.footnote.id);
      });
    });
    return plateMarginFootnotes.filter((fn) => !inlineIds.has(fn.id));
  }, [annotatedParagraphs, plateMarginFootnotes]);

  const isPaper = surfaceTone === 'paper';

  return (
    <div ref={wrapperRef} className="space-y-4 w-full" style={containerStyle}>
      {annotatedParagraphs.map((segments, pIdx) => {
        const isLastParagraph = pIdx === annotatedParagraphs.length - 1;
        const writeDelayMs = Math.min(pIdx * 180, 720);
        return (
          <p
            key={`${proseRevealIdentity}-${pIdx}`}
            style={{
              ...bodyStyle,
              ...(effectiveOracleReveal && hasEnteredView
                ? { animationDelay: `${writeDelayMs}ms` }
                : undefined),
            }}
            className={`${bodyClassName} ${pIdx === 0 ? dropCapClassName : ''} ${
              effectiveOracleReveal
                ? hasEnteredView
                  ? 'oracle-prose-writing'
                  : 'opacity-0'
                : ''
            }`}
          >
            {segments.map((seg, sIdx) => {
              if (seg.type === 'text' || !seg.footnote) {
                return onInspectReference ? (
                  <InlineStarTagText
                    key={sIdx}
                    text={seg.text}
                    referenceManifest={referenceManifest}
                    fallbackCatalog={fallbackStarCatalog}
                    isAuthorView={isAuthorView}
                    onInspectReference={onInspectReference}
                  />
                ) : (
                  <React.Fragment key={sIdx}>{seg.text}</React.Fragment>
                );
              }
              const fn = seg.footnote;
              const isSelected = activeFootnote?.id === fn.id;
              return (
                <React.Fragment key={sIdx}>
                  <button
                    type="button"
                    onClick={() => handleToggleFootnote(fn)}
                    aria-expanded={isSelected}
                    aria-label={`Read footnote ${fn.index}: ${fn.title}`}
                    className={`inline text-left font-inherit underline decoration-dotted underline-offset-[4px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A53] rounded-xs ${
                      isSelected
                        ? isPaper
                          ? 'decoration-[#0D7A53] bg-[#0D7A53]/10 text-[#141413]'
                          : 'decoration-[#109E6C] bg-[#109E6C]/15 text-nous-text'
                        : isPaper
                        ? 'decoration-[#8B1E24]/55 hover:decoration-[#0D7A53] hover:text-[#141413]'
                        : 'decoration-[#8B1E24]/55 dark:decoration-emerald-400/55 hover:decoration-[#0D7A53]'
                    }`}
                  >
                    {seg.text}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleFootnote(fn)}
                    aria-expanded={isSelected}
                    aria-label={`Open footnote ${fn.index}: ${fn.title}`}
                    data-testid={`inline-footnote-marker-${fn.index}`}
                    className={`inline-flex items-center justify-center align-super font-mono text-[10px] leading-none font-semibold tabular-nums ml-0.5 mr-0.5 px-1 py-0.5 rounded-xs transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A53] ${
                      isSelected
                        ? 'bg-[#141413] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#141413]'
                        : isPaper
                        ? 'text-[#8B1E24] hover:bg-[#141413]/8'
                        : 'text-[#8B1E24] dark:text-emerald-400 hover:bg-nous-text/10'
                    }`}
                  >
                    {fn.index}
                  </button>
                </React.Fragment>
              );
            })}

            {/* Subtle trailing superscript references for contextual edition layers */}
            {isLastParagraph && trailingOnlyFootnotes.length > 0 && (
              <span className="inline-flex items-baseline gap-0.5 ml-1">
                {trailingOnlyFootnotes.map((fn) => {
                  const isSelected = activeFootnote?.id === fn.id;
                  return (
                    <button
                      key={fn.id}
                      type="button"
                      onClick={() => handleToggleFootnote(fn)}
                      aria-expanded={isSelected}
                      aria-label={`Open margin note ${fn.index}: ${fn.title}`}
                      data-testid={`inline-footnote-marker-${fn.index}`}
                      className={`inline-flex items-center justify-center align-super font-mono text-[10px] leading-none font-semibold tabular-nums px-1 py-0.5 rounded-xs transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A53] ${
                        isSelected
                          ? 'bg-[#141413] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#141413]'
                          : isPaper
                          ? 'text-[#8B1E24] hover:bg-[#141413]/8'
                          : 'text-[#8B1E24] dark:text-emerald-400 hover:bg-nous-text/10'
                      }`}
                    >
                      {fn.index}
                    </button>
                  );
                })}
              </span>
            )}
          </p>
        );
      })}

      {/* Whisper-quiet footnote index strip beneath the prose so readers can also browse notes in order */}
      {plateMarginFootnotes.length > 0 && (
        <div
          className={`no-print pt-3 border-t flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-sans ${
            isPaper
              ? 'border-[#E5E0D8] text-[#6E6A63]'
              : 'border-nous-border/55 text-nous-subtle'
          }`}
        >
          <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] opacity-75">
            Notes
          </span>
          {plateMarginFootnotes.map((fn) => {
            const isSelected = activeFootnote?.id === fn.id;
            return (
              <button
                key={fn.id}
                type="button"
                onClick={() => handleToggleFootnote(fn)}
                className={`inline-flex items-baseline gap-1.5 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:underline ${
                  isSelected
                    ? isPaper
                      ? 'text-[#141413] font-medium underline underline-offset-4'
                      : 'text-nous-text font-medium underline underline-offset-4'
                    : isPaper
                    ? 'hover:text-[#141413]'
                    : 'hover:text-nous-text'
                }`}
              >
                <span className="font-mono text-[10px] tabular-nums text-[#8B1E24] dark:text-emerald-400 font-semibold">
                  {String(fn.index).padStart(2, '0')}
                </span>
                <span className="truncate max-w-[200px]">{fn.title}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Expandable Archival Margin-Note Card (inline, clean hairline border, zero-pill metadata) */}
      {activeFootnote && (
        <aside
          role="note"
          aria-label={`Margin note ${activeFootnote.index}: ${activeFootnote.title}`}
          data-testid="inline-footnote-card"
          className={`no-print mt-3 p-4 sm:p-5 rounded-xl border transition-all animate-in fade-in duration-150 ${
            isPaper
              ? 'bg-[#FAF8F4] border-[#DCD6CB] text-[#1C1917] shadow-xs'
              : 'bg-white/95 dark:bg-[#191817] border-nous-border text-nous-text shadow-xs'
          }`}
        >
          <div className="flex items-start justify-between gap-3 pb-2.5 border-b border-current/10">
            <div className="space-y-1 min-w-0">
              <div
                className={`flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] tabular-nums ${
                  isPaper ? 'text-[#6E6A63]' : 'text-nous-subtle'
                }`}
              >
                <span className="text-[#8B1E24] dark:text-emerald-400 font-semibold">
                  Note {String(activeFootnote.index).padStart(2, '0')}
                </span>
                <span aria-hidden="true">·</span>
                <span>{activeFootnote.category}</span>
                {activeFootnote.meta && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="truncate max-w-[240px]">{activeFootnote.meta}</span>
                  </>
                )}
              </div>
              <h4 className="font-serif italic text-lg leading-snug">
                {activeFootnote.title}
              </h4>
            </div>

            <button
              type="button"
              onClick={() => setActiveFootnote(null)}
              aria-label="Close margin note"
              className="w-8 h-8 rounded-lg inline-flex items-center justify-center opacity-60 hover:opacity-100 transition-opacity cursor-pointer shrink-0"
            >
              <X size={14} />
            </button>
          </div>

          <p
            className={`pt-3 font-serif text-[14.5px] leading-relaxed ${
              isPaper ? 'text-[#292524]' : 'text-nous-text/90'
            }`}
          >
            {activeFootnote.body}
          </p>

          <div className="pt-3.5 mt-3.5 border-t border-current/10 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-3">
              {onSaveFootnoteToScry && (
                <button
                  type="button"
                  data-testid="footnote-save-scry-btn"
                  onClick={() => void handleSaveToScry(activeFootnote)}
                  disabled={Boolean(savedScryIds[activeFootnote.id])}
                  className={`inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.15em] transition-colors cursor-pointer disabled:opacity-70 ${
                    savedScryIds[activeFootnote.id]
                      ? 'text-[#0D7A53] dark:text-emerald-400 font-semibold'
                      : isPaper
                      ? 'text-[#141413] hover:opacity-75 font-semibold'
                      : 'text-nous-text hover:opacity-75 font-semibold'
                  }`}
                >
                  {savedScryIds[activeFootnote.id] ? <Check size={12} /> : <Compass size={12} />}
                  <span>{savedScryIds[activeFootnote.id] ? 'In Scry' : 'Save to Scry'}</span>
                </button>
              )}

              {onSaveFootnoteToPocket && (
                <button
                  type="button"
                  onClick={() => void handleSave(activeFootnote)}
                  disabled={Boolean(savedIds[activeFootnote.id])}
                  className={`inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.15em] transition-colors cursor-pointer disabled:opacity-70 ${
                    savedIds[activeFootnote.id]
                      ? 'text-[#0D7A53] dark:text-emerald-400 font-semibold'
                      : isPaper
                      ? 'text-[#57534E] hover:text-[#141413]'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  {savedIds[activeFootnote.id] ? <Check size={12} /> : <Bookmark size={12} />}
                  <span>{savedIds[activeFootnote.id] ? 'Saved to Pocket' : 'Save note'}</span>
                </button>
              )}

              {activeFootnote.jumpTarget && onJumpToPlate && (
                <button
                  type="button"
                  onClick={() => {
                    onJumpToPlate(activeFootnote.jumpTarget!);
                    setActiveFootnote(null);
                  }}
                  className={`inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.15em] transition-colors cursor-pointer ${
                    isPaper
                      ? 'text-[#57534E] hover:text-[#141413]'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  <ArrowDownRight size={12} />
                  <span>Full plate</span>
                </button>
              )}
            </div>

            {activeFootnote.url && (
              <a
                href={activeFootnote.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.15em] text-[#0D7A53] dark:text-emerald-400 hover:underline"
              >
                <span>Source</span>
                <ExternalLink size={11} />
              </a>
            )}
          </div>
        </aside>
      )}
    </div>
  );
};

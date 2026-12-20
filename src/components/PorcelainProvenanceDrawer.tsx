import React, { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, ChevronDown, ChevronUp, Maximize2, X } from 'lucide-react';

export interface PorcelainProvenanceItem {
  label: string;
  value: string;
  accent?: boolean;
}

export interface PorcelainNoteSection {
  heading: string;
  body: string;
}

export interface PorcelainProvenanceDrawerProps {
  /** Short archival eyebrow shown in the detail modal header */
  eyebrow: string;
  /** Primary title shown in the detail modal and aria-label */
  title: string;
  /** Optional subtitle or framing sentence */
  subtitle?: string;
  /** Controlled expanded state for the inline accordion */
  expanded?: boolean;
  /** Controlled change handler for the inline accordion */
  onExpandedChange?: (next: boolean) => void;
  /** Controlled modal visibility (optional) */
  modalOpen?: boolean;
  /** Controlled modal visibility change handler (optional) */
  onModalOpenChange?: (next: boolean) => void;
  /** Expanded editorial notes displayed in accordion & modal */
  notes: PorcelainNoteSection[];
  /** Key-value provenance ledger displayed with 1px hairlines */
  provenance: PorcelainProvenanceItem[];
  /** Optional quiet inline lineage items (rendered with middot separators, no pills) */
  lineageItems?: string[];
  /** Optional color swatch hex codes */
  paletteHexes?: string[];
  /** Optional archival monospace excerpt (e.g., compiled prompt or plate spec) */
  excerptLabel?: string;
  excerptText?: string;
  /** Optional summary hint shown next to the toggle button */
  triggerHint?: string;
  /** Optional test id prefix */
  testIdPrefix?: string;
}

const INTERACTIVE_SELECTOR = [
  'button',
  'a',
  'input',
  'textarea',
  'select',
  'label',
  'summary',
  '[role="button"]',
  '[role="tab"]',
  '[role="switch"]',
  '[role="checkbox"]',
  '[role="radio"]',
  '[contenteditable="true"]',
  '[data-no-card-expand="true"]',
].join(', ');

/**
 * Returns true if a click originated from an interactive control inside a
 * `.porcelain-card` or while the user is highlighting text, so card-level
 * accordion toggling never interferes with inner controls.
 */
export function isInteractiveCardClick(target: EventTarget | null): boolean {
  if (typeof window !== 'undefined') {
    const selection = window.getSelection?.();
    if (selection && selection.toString().trim().length > 0) {
      return true;
    }
  }
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest(INTERACTIVE_SELECTOR));
}

export const PorcelainProvenanceDrawer: React.FC<PorcelainProvenanceDrawerProps> = ({
  eyebrow,
  title,
  subtitle,
  expanded: controlledExpanded,
  onExpandedChange,
  modalOpen: controlledModalOpen,
  onModalOpenChange,
  notes,
  provenance,
  lineageItems,
  paletteHexes,
  excerptLabel,
  excerptText,
  triggerHint,
  testIdPrefix = 'porcelain-provenance',
}) => {
  const [internalExpanded, setInternalExpanded] = useState(false);
  const [internalModalOpen, setInternalModalOpen] = useState(false);
  const panelId = useId();
  const modalTitleId = useId();

  const isExpanded =
    controlledExpanded !== undefined ? controlledExpanded : internalExpanded;
  const isModalOpen =
    controlledModalOpen !== undefined ? controlledModalOpen : internalModalOpen;

  const setExpanded = (next: boolean) => {
    if (controlledExpanded === undefined) {
      setInternalExpanded(next);
    }
    onExpandedChange?.(next);
  };

  const setModalOpen = (next: boolean) => {
    if (controlledModalOpen === undefined) {
      setInternalModalOpen(next);
    }
    onModalOpenChange?.(next);
  };

  useEffect(() => {
    if (!isModalOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setModalOpen(false);
      }
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isModalOpen]);

  const validNotes = notes.filter((n) => n.body && n.body.trim().length > 0);
  const validProvenance = provenance.filter((p) => p.value && p.value.trim().length > 0);
  const cleanLineage = (lineageItems || []).map((item) => item.trim()).filter(Boolean);
  const cleanSwatches = (paletteHexes || []).filter(Boolean).slice(0, 8);

  const summaryText =
    triggerHint ||
    `${validNotes.length} ${validNotes.length === 1 ? 'note' : 'notes'} · ${validProvenance.length} provenance`;

  return (
    <div
      data-testid={`${testIdPrefix}-drawer`}
      data-no-card-expand="true"
      className="pt-3 mt-1 border-t border-nous-border/75 space-y-3"
    >
      {/* Hairline Accordion Trigger + Detail Modal Action */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          data-testid={`${testIdPrefix}-toggle`}
          aria-expanded={isExpanded}
          aria-controls={panelId}
          onClick={(e) => {
            e.stopPropagation();
            setExpanded(!isExpanded);
          }}
          className="inline-flex items-center gap-2 text-left group cursor-pointer py-1 focus:outline-none focus-visible:underline"
        >
          <BookOpen
            size={12}
            className="text-[#0D7A53] dark:text-emerald-400 shrink-0"
            aria-hidden="true"
          />
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] font-semibold text-nous-text group-hover:text-[#0D7A53] dark:group-hover:text-emerald-400 transition-colors">
            {isExpanded ? 'Hide Notes & Provenance' : 'Notes & Provenance'}
          </span>
          <span
            aria-hidden="true"
            className="text-nous-border hidden sm:inline"
          >
            ·
          </span>
          <span className="font-mono text-[9.5px] text-nous-subtle tabular-nums hidden sm:inline">
            {summaryText}
          </span>
          {isExpanded ? (
            <ChevronUp
              size={13}
              className="text-nous-subtle group-hover:text-nous-text transition-colors shrink-0"
              aria-hidden="true"
            />
          ) : (
            <ChevronDown
              size={13}
              className="text-nous-subtle group-hover:text-nous-text transition-colors shrink-0"
              aria-hidden="true"
            />
          )}
        </button>

        <button
          type="button"
          data-testid={`${testIdPrefix}-open-modal`}
          onClick={(e) => {
            e.stopPropagation();
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-nous-border/80 bg-[#FBF9F5] dark:bg-zinc-900/80 hover:border-[#0D7A53] text-nous-subtle hover:text-nous-text font-mono text-[9.5px] uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Maximize2 size={10} aria-hidden="true" />
          <span>Full Dossier</span>
        </button>
      </div>

      {/* Expandable Inline Accordion Content */}
      {isExpanded && (
        <div
          id={panelId}
          data-testid={`${testIdPrefix}-accordion-body`}
          className="rounded-2xl border border-nous-border/80 bg-[#FAF8F4] dark:bg-zinc-900/65 p-4 space-y-4"
        >
          {subtitle && (
            <p className="font-serif italic text-sm text-nous-subtle leading-relaxed border-b border-nous-border/60 pb-2.5">
              {subtitle}
            </p>
          )}

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
            {/* Expanded Editorial Notes */}
            <div className="md:col-span-7 space-y-3 min-w-0">
              <span className="block font-mono text-[9px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-emerald-400 font-semibold">
                Expanded Notes
              </span>

              {validNotes.length > 0 ? (
                <div className="space-y-2.5">
                  {validNotes.map((note, idx) => (
                    <div key={`${note.heading}-${idx}`} className="space-y-0.5">
                      <div className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-nous-subtle">
                        {note.heading}
                      </div>
                      <p className="font-sans text-xs text-nous-text leading-relaxed whitespace-pre-line">
                        {note.body}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="font-serif italic text-xs text-nous-subtle">
                  No additional editorial notes recorded yet.
                </p>
              )}

              {cleanLineage.length > 0 && (
                <div className="pt-2 border-t border-nous-border/60 space-y-1">
                  <span className="block font-mono text-[9px] uppercase tracking-[0.16em] text-nous-subtle">
                    Recorded Lineage
                  </span>
                  <p className="font-mono text-[10px] text-nous-text leading-relaxed">
                    {cleanLineage.join(' · ')}
                  </p>
                </div>
              )}
            </div>

            {/* Provenance Ledger */}
            <div className="md:col-span-5 space-y-2 min-w-0 md:border-l md:border-nous-border/60 md:pl-4">
              <span className="block font-mono text-[9px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-emerald-400 font-semibold">
                Provenance Ledger
              </span>

              <dl className="divide-y divide-nous-border/60">
                {validProvenance.map((row, idx) => (
                  <div
                    key={`${row.label}-${idx}`}
                    className="py-1.5 flex items-baseline justify-between gap-3 text-[11px]"
                  >
                    <dt className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-nous-subtle shrink-0">
                      {row.label}
                    </dt>
                    <dd
                      className={`font-mono text-[10.5px] text-right truncate tabular-nums ${
                        row.accent
                          ? 'text-[#0D7A53] dark:text-emerald-400 font-semibold'
                          : 'text-nous-text'
                      }`}
                      title={row.value}
                    >
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>

              {cleanSwatches.length > 0 && (
                <div className="pt-2 border-t border-nous-border/60 flex items-center justify-between gap-2">
                  <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-nous-subtle">
                    Chromatic Register
                  </span>
                  <div className="flex items-center gap-1.5">
                    {cleanSwatches.map((hex, idx) => (
                      <span
                        key={`${hex}-${idx}`}
                        title={hex}
                        className="w-3.5 h-3.5 rounded-full border border-black/15 dark:border-white/20 shrink-0"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {excerptText && excerptText.trim().length > 0 && (
            <div className="pt-3 border-t border-nous-border/60 space-y-1.5">
              <span className="block font-mono text-[9px] uppercase tracking-[0.18em] text-nous-subtle">
                {excerptLabel || 'Archival Excerpt'}
              </span>
              <p className="font-mono text-[10.5px] text-nous-text leading-relaxed line-clamp-4 bg-white/80 dark:bg-zinc-950/60 border border-nous-border/70 rounded-xl p-3">
                {excerptText}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Full Detail Modal (Portal to escape overflow/stacking contexts) */}
      {isModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            data-testid={`${testIdPrefix}-modal-backdrop`}
            onClick={() => setModalOpen(false)}
            className="fixed inset-0 z-[90] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby={modalTitleId}
              data-testid={`${testIdPrefix}-modal`}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl max-h-[86vh] overflow-y-auto rounded-3xl border border-nous-border bg-[#FDFBF7] dark:bg-[#141413] text-nous-text shadow-2xl"
            >
              {/* Modal Header */}
              <div className="sticky top-0 z-10 flex items-start justify-between gap-4 px-6 py-5 border-b border-nous-border bg-[#FDFBF7]/95 dark:bg-[#141413]/95 backdrop-blur-md">
                <div className="space-y-1 min-w-0">
                  <span className="block font-mono text-[9.5px] uppercase tracking-[0.22em] text-[#0D7A53] dark:text-emerald-400 font-semibold">
                    {eyebrow}
                  </span>
                  <h3
                    id={modalTitleId}
                    className="font-serif italic text-2xl sm:text-3xl text-nous-text leading-tight"
                  >
                    {title}
                  </h3>
                  {subtitle && (
                    <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                      {subtitle}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  data-testid={`${testIdPrefix}-modal-close`}
                  aria-label="Close dossier modal"
                  onClick={() => setModalOpen(false)}
                  className="p-2 rounded-full border border-nous-border bg-white dark:bg-zinc-900 text-nous-subtle hover:text-nous-text hover:border-nous-text/50 transition-colors cursor-pointer shrink-0"
                >
                  <X size={15} />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-6 space-y-6">
                {/* Provenance Ledger Table */}
                {validProvenance.length > 0 && (
                  <section className="space-y-2.5">
                    <span className="block font-mono text-[9.5px] uppercase tracking-[0.22em] text-nous-subtle font-semibold">
                      01 // Provenance Ledger
                    </span>
                    <dl className="rounded-2xl border border-nous-border/80 bg-white/80 dark:bg-zinc-900/60 divide-y divide-nous-border/60 px-4">
                      {validProvenance.map((row, idx) => (
                        <div
                          key={`modal-prov-${row.label}-${idx}`}
                          className="py-2.5 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 sm:gap-4"
                        >
                          <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-nous-subtle shrink-0">
                            {row.label}
                          </dt>
                          <dd
                            className={`font-mono text-xs sm:text-right tabular-nums break-words ${
                              row.accent
                                ? 'text-[#0D7A53] dark:text-emerald-400 font-semibold'
                                : 'text-nous-text'
                            }`}
                          >
                            {row.value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </section>
                )}

                {/* Expanded Editorial Notes */}
                <section className="space-y-3">
                  <span className="block font-mono text-[9.5px] uppercase tracking-[0.22em] text-nous-subtle font-semibold">
                    02 // Expanded Notes &amp; Interpretation
                  </span>
                  {validNotes.length > 0 ? (
                    <div className="space-y-4">
                      {validNotes.map((note, idx) => (
                        <div
                          key={`modal-note-${note.heading}-${idx}`}
                          className="rounded-2xl border border-nous-border/80 bg-white/75 dark:bg-zinc-900/50 p-4 space-y-1.5"
                        >
                          <h4 className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#0D7A53] dark:text-emerald-400 font-semibold">
                            {note.heading}
                          </h4>
                          <p className="font-sans text-sm text-nous-text leading-relaxed whitespace-pre-line">
                            {note.body}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="font-serif italic text-sm text-nous-subtle">
                      No additional notes recorded for this entry yet.
                    </p>
                  )}
                </section>

                {/* Lineage & Chromatic Swatches */}
                {(cleanLineage.length > 0 || cleanSwatches.length > 0) && (
                  <section className="space-y-3 pt-2 border-t border-nous-border/70">
                    {cleanLineage.length > 0 && (
                      <div className="space-y-1">
                        <span className="block font-mono text-[9.5px] uppercase tracking-[0.2em] text-nous-subtle font-semibold">
                          Recorded Lineage &amp; References
                        </span>
                        <p className="font-serif text-base text-nous-text leading-relaxed">
                          {cleanLineage.join(' · ')}
                        </p>
                      </div>
                    )}

                    {cleanSwatches.length > 0 && (
                      <div className="space-y-1.5">
                        <span className="block font-mono text-[9.5px] uppercase tracking-[0.2em] text-nous-subtle font-semibold">
                          Chromatic Register
                        </span>
                        <div className="flex flex-wrap items-center gap-3">
                          {cleanSwatches.map((hex, idx) => (
                            <div
                              key={`modal-sw-${hex}-${idx}`}
                              className="inline-flex items-center gap-1.5 font-mono text-[10.5px] text-nous-text tabular-nums"
                            >
                              <span
                                className="w-4 h-4 rounded-full border border-black/15 dark:border-white/20 shrink-0"
                                style={{ backgroundColor: hex }}
                              />
                              <span>{hex}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </section>
                )}

                {/* Full Unclipped Archival Excerpt */}
                {excerptText && excerptText.trim().length > 0 && (
                  <section className="space-y-2 pt-2 border-t border-nous-border/70">
                    <span className="block font-mono text-[9.5px] uppercase tracking-[0.2em] text-nous-subtle font-semibold">
                      {excerptLabel || '03 // Archival Specification'}
                    </span>
                    <pre className="font-mono text-[11px] text-nous-text leading-relaxed whitespace-pre-wrap break-words rounded-2xl border border-nous-border/80 bg-[#F7F4EE] dark:bg-zinc-950 p-4">
                      {excerptText}
                    </pre>
                  </section>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

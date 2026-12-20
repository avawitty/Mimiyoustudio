import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  FileText,
  Film,
  Globe,
  Music,
  Paperclip,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { EditorialCheckpointSpec } from '../utils/editorialCheckpoint';

interface EditorialCheckpointModalProps {
  spec: EditorialCheckpointSpec | null;
  isBusy?: boolean;
  onCancel: () => void;
  onConfirm: (spec: EditorialCheckpointSpec) => void;
}

export const EditorialCheckpointModal: React.FC<EditorialCheckpointModalProps> = ({
  spec,
  isBusy = false,
  onCancel,
  onConfirm,
}) => {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!spec) return;
    previouslyFocusedRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeBtnRef.current?.focus({ preventScroll: true });
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isBusy) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      previouslyFocusedRef.current?.focus?.();
    };
  }, [spec, isBusy, onCancel]);

  if (!spec || typeof document === 'undefined') return null;

  const ActionIcon =
    spec.actionType === 'generate'
      ? Sparkles
      : spec.actionType === 'publish'
      ? Globe
      : CreditCard;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="editorial-checkpoint-title"
      data-testid={`editorial-checkpoint-${spec.actionType}`}
      className="fixed inset-0 z-[265] bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-6 overflow-hidden"
      onClick={() => {
        if (!isBusy) onCancel();
      }}
    >
      <div
        className="relative w-full max-w-lg max-h-[92dvh] sm:max-h-[min(88dvh,780px)] bg-nous-base text-nous-text border-t sm:border border-nous-border rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Pinned Header */}
        <div className="shrink-0 flex items-start justify-between gap-3 px-5 sm:px-7 pt-5 sm:pt-6 pb-4 border-b border-nous-border bg-nous-base">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 font-mono text-[11px] text-[#0D7A53] dark:text-emerald-400">
              <ActionIcon size={13} className="shrink-0" aria-hidden="true" />
              <span className="truncate">{spec.kicker}</span>
            </div>
            <h2
              id="editorial-checkpoint-title"
              className="font-serif italic text-2xl sm:text-3xl text-nous-text leading-tight"
              style={{ textWrap: 'balance' }}
            >
              {spec.title}
            </h2>
            <p className="font-sans text-xs text-nous-subtle leading-relaxed">
              {spec.summary}
            </p>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onCancel}
            disabled={isBusy}
            aria-label="Close Editorial Checkpoint"
            className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 rounded-lg flex items-center justify-center text-nous-subtle hover:text-nous-text hover:bg-nous-surface transition-colors shrink-0 cursor-pointer disabled:opacity-40"
          >
            <X size={17} />
          </button>
        </div>

        {/* Independently Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 sm:px-7 py-4 sm:py-5 space-y-5">
          {/* Blockers & Warnings */}
          {(spec.blockers.length > 0 || spec.warnings.length > 0) && (
            <div className="space-y-2">
              {spec.blockers.map((blocker, idx) => (
                <div
                  key={`chk_blk_${idx}`}
                  role="alert"
                  className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200 text-xs font-sans flex items-start gap-2"
                >
                  <AlertTriangle size={14} className="shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{blocker}</span>
                </div>
              ))}
              {spec.warnings.map((warning, idx) => (
                <div
                  key={`chk_warn_${idx}`}
                  className="p-3 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200 text-xs font-sans flex items-start gap-2"
                >
                  <AlertTriangle size={14} className="shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{warning}</span>
                </div>
              ))}
            </div>
          )}

          {/* Action-Specific Consequence Table (Definition List with Hairline Dividers) */}
          <dl className="divide-y divide-nous-border border-y border-nous-border">
            {spec.facts.map((fact) => (
              <div
                key={fact.label}
                className="py-3 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 sm:gap-4"
              >
                <dt className="font-mono text-[11px] text-nous-subtle shrink-0">
                  {fact.label}
                </dt>
                <dd
                  className={`font-sans text-xs sm:text-right break-words tabular-nums ${
                    fact.emphasis === 'positive'
                      ? 'text-[#0D7A53] font-medium'
                      : fact.emphasis === 'caution'
                      ? 'text-nous-text font-semibold'
                      : 'text-nous-text'
                  }`}
                >
                  {fact.value}
                </dd>
              </div>
            ))}
          </dl>

          {/* Gathered Asset References (auto-collected from Loom Asset Manifest rows) */}
          {spec.gatheredReferences && spec.gatheredReferences.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-nous-subtle">
                <span className="inline-flex items-center gap-1.5">
                  <Paperclip size={12} aria-hidden="true" />
                  <span>Gathered Asset References</span>
                </span>
                <span className="tabular-nums">
                  {spec.gatheredReferences.length}{' '}
                  {spec.gatheredReferences.length === 1 ? 'file' : 'files'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {spec.gatheredReferences.map((ref) => (
                  <div
                    key={ref.id}
                    className="flex items-center gap-2.5 p-2 rounded-xl border border-nous-border bg-nous-surface/70 min-w-0"
                  >
                    {ref.kind === 'image' && ref.previewDataUrl ? (
                      <img
                        src={ref.previewDataUrl}
                        alt={ref.fileName}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-lg object-cover shrink-0 border border-nous-border"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-lg border border-nous-border bg-nous-base flex items-center justify-center shrink-0 text-nous-subtle">
                        {ref.kind === 'video' ? (
                          <Film size={15} aria-hidden="true" />
                        ) : ref.kind === 'audio' ? (
                          <Music size={15} aria-hidden="true" />
                        ) : (
                          <FileText size={15} aria-hidden="true" />
                        )}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium text-nous-text truncate">
                        {ref.fileName}
                      </div>
                      <div className="text-[11px] text-nous-subtle truncate">
                        {ref.assetTitle}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Scoped Authorization Notice */}
          <div className="flex items-start gap-2.5 text-xs font-sans text-nous-subtle leading-relaxed">
            {spec.canProceed ? (
              <ShieldCheck size={15} className="text-[#0D7A53] shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <CheckCircle2 size={15} className="text-nous-subtle shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <p>{spec.consequenceNotice}</p>
          </div>
        </div>

        {/* Pinned Footer Actions — Always Visible Without Scrolling */}
        <div className="shrink-0 flex items-center justify-end gap-2.5 px-5 sm:px-7 pt-3.5 pb-[max(1.1rem,env(safe-area-inset-bottom))] border-t border-nous-border bg-nous-base">
          <button
            type="button"
            onClick={onCancel}
            disabled={isBusy}
            className="min-h-[44px] px-4 py-2.5 rounded-xl border border-nous-border text-nous-text font-sans text-xs font-medium hover:border-nous-text transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            {spec.cancelLabel}
          </button>

          <button
            type="button"
            data-testid={`editorial-checkpoint-confirm-${spec.actionType}`}
            disabled={!spec.canProceed || isBusy}
            onClick={() => onConfirm(spec)}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-nous-text text-nous-base font-sans text-xs font-semibold inline-flex items-center gap-2 hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap disabled:opacity-45"
          >
            <span>{isBusy ? 'Processing…' : spec.confirmLabel}</span>
            <ArrowRight size={14} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

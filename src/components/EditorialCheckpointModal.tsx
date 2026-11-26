import React, { useEffect, useRef } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Globe,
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
    closeBtnRef.current?.focus();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isBusy) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      previouslyFocusedRef.current?.focus?.();
    };
  }, [spec, isBusy, onCancel]);

  if (!spec) return null;

  const ActionIcon =
    spec.actionType === 'generate'
      ? Sparkles
      : spec.actionType === 'publish'
      ? Globe
      : CreditCard;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="editorial-checkpoint-title"
      data-testid={`editorial-checkpoint-${spec.actionType}`}
      className="fixed inset-0 z-[265] bg-black/65 backdrop-blur-sm flex items-start sm:items-center justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={() => {
        if (!isBusy) onCancel();
      }}
    >
      <div
        className="relative w-full max-w-lg bg-nous-base text-nous-text border border-nous-border rounded-2xl p-5 sm:p-7 space-y-5 my-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-nous-border pb-4">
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

        {/* Scoped Authorization Notice */}
        <div className="flex items-start gap-2.5 text-xs font-sans text-nous-subtle leading-relaxed">
          {spec.canProceed ? (
            <ShieldCheck size={15} className="text-[#0D7A53] shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <CheckCircle2 size={15} className="text-nous-subtle shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <p>{spec.consequenceNotice}</p>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2.5 pt-1">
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
    </div>
  );
};

import React, { type CSSProperties, type HTMLAttributes } from 'react';
import { CHAMBER_ARCHITECTURE, INTERIOR_TYPOLOGIES, type InteriorChamberId } from '../data/chamberArchitecture';

/** Keeps each chamber's working components and state intact; owns only spatial grammar. */
export function ChamberInterior({ chamber, className = '', style, children, ...props }: HTMLAttributes<HTMLElement> & { chamber: InteriorChamberId }) {
  const architecture = CHAMBER_ARCHITECTURE[chamber];
  return (
    <section
      {...props}
      aria-label={props['aria-label'] || architecture.operation}
      data-chamber={chamber}
      data-interior={architecture.typology}
      className={`chamber-interior ${className}`}
      style={{ '--interior-measure': INTERIOR_TYPOLOGIES[architecture.typology].measure, ...style } as CSSProperties}
    >
      {children}
    </section>
  );
}

/** Native disclosure: keyboard operable, no focus trap, no JS or provider required. */
export function ChamberInstruments({
  label,
  subtitle,
  meta,
  compact = false,
  children,
  className = '',
}: {
  label: React.ReactNode;
  subtitle?: string;
  meta?: string;
  compact?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <details className={`chamber-instruments transition-colors hover:border-nous-text/30 ${className}`}>
      <summary className={compact ? '!py-2.5 !px-3.5 sm:!py-3 sm:!px-4' : undefined}>
        {subtitle || meta ? (
          <span className="inline-flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-3 align-middle ml-1.5 flex-1 min-w-0">
            <span className="inline-flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0">
              <span className="font-serif text-sm font-medium text-nous-text leading-snug">
                {label}
              </span>
              {subtitle && (
                <span
                  className={`${
                    compact ? 'hidden sm:inline' : 'inline'
                  } font-sans text-xs text-nous-subtle leading-snug truncate`}
                >
                  {subtitle}
                </span>
              )}
            </span>
            {meta && (
              <span
                className={`${
                  compact ? 'hidden sm:inline' : 'inline'
                } font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle/75 shrink-0`}
              >
                {meta}
              </span>
            )}
          </span>
        ) : (
          label
        )}
      </summary>
      <div className="chamber-instruments-content">{children}</div>
    </details>
  );
}

/** Shared single-row chamber identity strip: Chamber / Context left, status or primary action right. */
export function ChamberTopStrip({
  kicker,
  context,
  right,
  className = '',
  ...props
}: HTMLAttributes<HTMLDivElement> & {
  kicker: string;
  context?: React.ReactNode;
  right?: React.ReactNode;
}) {
  return (
    <div
      {...props}
      className={`rounded-2xl border border-nous-border/80 bg-nous-surface/92 px-4 sm:px-5 py-2.5 sm:py-3 shadow-2xs flex flex-wrap items-center justify-between gap-3 ${className}`}
    >
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.18em] text-nous-text whitespace-nowrap">
          {kicker}
        </span>
        {context && (
          <>
            <span aria-hidden="true" className="text-nous-subtle">/</span>
            <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-nous-subtle truncate">
              {context}
            </span>
          </>
        )}
      </div>
      {right && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{right}</div>}
    </div>
  );
}

/** Shared full-width bottom contextual continuity tray across desktop chambers and sticky mobile thumb zone. */
export function ChamberContinuityTray({
  label,
  actions,
  stickyMobile = false,
  children,
  className = '',
  ...props
}: HTMLAttributes<HTMLDivElement> & {
  label?: React.ReactNode;
  actions?: React.ReactNode;
  stickyMobile?: boolean;
}) {
  return (
    <div
      {...props}
      className={`rounded-2xl border border-nous-border/80 bg-nous-surface/95 paper-card px-3.5 sm:px-4 py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 ${
        stickyMobile
          ? 'sticky bottom-[calc(4.25rem+env(safe-area-inset-bottom,0px))] sm:bottom-3 z-30 backdrop-blur-md shadow-lg lg:static lg:z-auto lg:backdrop-blur-none lg:shadow-2xs'
          : 'shadow-2xs'
      } ${className}`}
    >
      {label || actions ? (
        <>
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 min-w-0">
            {label && (
              <span className="font-mono text-[10px] sm:text-[10.5px] font-semibold uppercase tracking-[0.18em] text-nous-text whitespace-nowrap">
                {label}
              </span>
            )}
            {children}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
        </>
      ) : (
        children
      )}
    </div>
  );
}

/** Tactile mobile-only bottom sheet drawer (<1024px) for secondary rails, previews, and inspectors. */
export function MobileBottomSheet({
  isOpen,
  onClose,
  title,
  kicker,
  testId,
  children,
}: {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  kicker?: string;
  testId?: string;
  children: React.ReactNode;
}) {
  React.useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-testid={testId}
      className="lg:hidden fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end justify-center p-0 sm:p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[88dvh] overflow-y-auto overscroll-contain rounded-t-3xl sm:rounded-3xl bg-nous-surface paper-card border-t sm:border border-nous-border px-4 sm:px-5 pt-4 pb-[max(1.75rem,env(safe-area-inset-bottom))] shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col items-center gap-3 border-b border-nous-border pb-3">
          <span
            aria-hidden="true"
            className="w-10 h-1.5 rounded-full bg-nous-border"
          />
          <div className="w-full flex items-start justify-between gap-3">
            <div className="min-w-0">
              {kicker && (
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#0D7A53] dark:text-emerald-400 font-semibold block">
                  {kicker}
                </span>
              )}
              <h3 className="font-serif italic text-xl text-nous-text leading-snug truncate">
                {title}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={`Close ${title}`}
              className="min-h-[44px] min-w-[44px] px-3.5 rounded-full border border-nous-border bg-nous-panel font-mono text-[10.5px] uppercase tracking-wider text-nous-subtle hover:text-nous-text cursor-pointer shrink-0 flex items-center justify-center"
            >
              Done
            </button>
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}

import React, { useId } from 'react';
import { AlertCircle, AlertTriangle, Check, CheckCircle2, RotateCcw } from 'lucide-react';
import { validateZineTitle } from '../utils/zineTitleValidation';
import { triggerEditorialHaptic } from '../utils/editorialHaptics';

export interface ZineTitleBarInputProps {
  value: string;
  committedValue: string;
  onChange: (nextValue: string) => void;
  onCommit: (nextTitle: string) => void;
  onRevert: () => void;
  headingFontFamily?: string;
  headingFontClass?: string;
  headingFontWeight?: number;
  headingTextTransform?: 'capitalize' | 'uppercase' | 'lowercase';
  headingLetterSpacing?: string;
  headingTextAlign?: 'left' | 'center' | 'right';
  headingColor?: string;
  headingTextShadow?: string;
  headingLineHeight?: number;
  hapticsEnabled?: boolean;
}

export const ZineTitleBarInput: React.FC<ZineTitleBarInputProps> = ({
  value,
  committedValue,
  onChange,
  onCommit,
  onRevert,
  headingFontFamily,
  headingFontClass = 'font-serif italic',
  headingFontWeight = 400,
  headingTextTransform,
  headingLetterSpacing,
  headingTextAlign = 'left',
  headingColor,
  headingTextShadow,
  headingLineHeight,
  hapticsEnabled = true,
}) => {
  const feedbackId = useId();
  const validation = validateZineTitle(value);
  const isDirty = value.trim() !== committedValue.trim();

  const handleCommit = () => {
    if (!validation.isValid) {
      triggerEditorialHaptic('boundary_resist', { enabled: hapticsEnabled });
      return;
    }
    if (isDirty) {
      triggerEditorialHaptic('preset_select', { enabled: hapticsEnabled });
      onCommit(value.trim());
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleCommit();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onRevert();
      e.currentTarget.blur();
    }
  };

  const statusToneClass =
    validation.status === 'valid'
      ? 'text-[#0D7A53] dark:text-emerald-400'
      : validation.status === 'near-limit'
      ? 'text-[#B45309] dark:text-amber-400'
      : 'text-[#B91C1C] dark:text-red-400';

  const inputBorderClass = !validation.isValid
    ? 'border-[#B91C1C]/60 focus:border-[#B91C1C] dark:border-red-400/60 dark:focus:border-red-400'
    : validation.status === 'near-limit'
    ? 'border-[#B45309]/50 focus:border-[#B45309] dark:border-amber-400/50 dark:focus:border-amber-400'
    : 'border-transparent hover:border-nous-border focus:border-[#0D7A53] dark:focus:border-emerald-400';

  const counterToneClass = !validation.isValid
    ? 'text-[#B91C1C] dark:text-red-400 font-semibold'
    : validation.status === 'near-limit'
    ? 'text-[#B45309] dark:text-amber-400 font-semibold'
    : 'text-nous-subtle';

  const StatusIcon = !validation.isValid
    ? AlertCircle
    : validation.status === 'near-limit'
    ? AlertTriangle
    : CheckCircle2;

  return (
    <div
      data-testid="zine-title-bar-input-row"
      data-validation-status={validation.status}
      className="border-t border-nous-border/70 px-2.5 sm:px-4 py-1.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 bg-white/55 dark:bg-zinc-950/35"
    >
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <label
          htmlFor={`${feedbackId}-input`}
          className="font-mono text-[9px] uppercase tracking-[0.18em] text-nous-subtle whitespace-nowrap shrink-0 select-none"
        >
          Title
        </label>
        <input
          id={`${feedbackId}-input`}
          type="text"
          data-testid="zine-title-bar-input"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={() => {
            if (isDirty && validation.isValid) {
              onCommit(value.trim());
            }
          }}
          placeholder="Enter zine title..."
          aria-label="Zine title"
          aria-invalid={!validation.isValid}
          aria-describedby={feedbackId}
          style={{
            ...(headingFontFamily ? { fontFamily: headingFontFamily } : {}),
            fontWeight: headingFontWeight,
            ...(headingTextTransform ? { textTransform: headingTextTransform } : {}),
            ...(headingLetterSpacing ? { letterSpacing: headingLetterSpacing } : {}),
            ...(headingColor ? { color: headingColor } : {}),
            ...(headingTextShadow ? { textShadow: headingTextShadow } : {}),
            ...(typeof headingLineHeight === 'number'
              ? { lineHeight: headingLineHeight }
              : {}),
          }}
          data-title-color={headingColor}
          data-text-shadow={headingTextShadow ? 'active' : 'none'}
          data-line-height={
            typeof headingLineHeight === 'number'
              ? headingLineHeight.toFixed(2)
              : undefined
          }
          className={`min-w-0 flex-1 px-2 py-0.5 rounded-md border bg-transparent text-sm sm:text-[15px] ${
            headingColor ? '' : 'text-nous-text'
          } placeholder:text-nous-subtle/60 focus:outline-none focus:bg-white/85 dark:focus:bg-zinc-900/75 transition-colors ${
            headingTextAlign === 'center'
              ? 'text-center'
              : headingTextAlign === 'right'
              ? 'text-right'
              : 'text-left'
          } ${headingFontClass} ${inputBorderClass}`}
        />
      </div>

      {/* Live Character Counter & Validation Indicator */}
      <div
        id={feedbackId}
        role="status"
        aria-live="polite"
        className="flex items-center gap-2.5 shrink-0 ml-auto"
      >
        <span
          data-testid="zine-title-validation-indicator"
          data-status={validation.status}
          title={validation.detail}
          className={`inline-flex items-center gap-1 font-mono text-[9.5px] uppercase tracking-[0.12em] whitespace-nowrap ${statusToneClass}`}
        >
          <StatusIcon size={11} aria-hidden="true" className="shrink-0" />
          <span>{validation.label}</span>
          {!validation.isValid && (
            <span className="hidden lg:inline normal-case tracking-normal opacity-85">
              · {validation.detail}
            </span>
          )}
        </span>

        <span aria-hidden="true" className="h-3 w-px bg-nous-border/80" />

        <span
          data-testid="zine-title-char-counter"
          aria-label={`${validation.length} of ${validation.maxLength} characters`}
          className={`font-mono text-[9.5px] sm:text-[10px] tabular-nums tracking-wider whitespace-nowrap ${counterToneClass}`}
        >
          {validation.length}/{validation.maxLength}
        </span>

        {isDirty && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              data-testid="zine-title-bar-apply"
              disabled={!validation.isValid}
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleCommit}
              title={validation.isValid ? 'Apply title change' : validation.detail}
              className="px-2 py-0.5 rounded-md bg-[#0D7A53] hover:bg-[#0A6444] disabled:opacity-40 disabled:cursor-not-allowed text-white font-mono text-[9px] font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Check size={10} />
              <span>Apply</span>
            </button>
            <button
              type="button"
              data-testid="zine-title-bar-revert"
              onMouseDown={(e) => e.preventDefault()}
              onClick={onRevert}
              aria-label="Revert title change"
              title="Revert title"
              className="p-1 rounded-md border border-nous-border text-nous-subtle hover:text-nous-text transition-colors cursor-pointer"
            >
              <RotateCcw size={10} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

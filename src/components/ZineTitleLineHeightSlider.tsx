import React, { useRef } from 'react';
import { MoveVertical } from 'lucide-react';
import {
  DEFAULT_TITLE_LINE_HEIGHT,
  TITLE_LINE_HEIGHT_MAX,
  TITLE_LINE_HEIGHT_MIN,
  TITLE_LINE_HEIGHT_STEP,
  formatTitleLineHeightLabel,
  normalizeTitleLineHeight,
} from '../utils/editorialPresentation';
import { triggerEditorialHaptic } from '../utils/editorialHaptics';

export interface ZineTitleLineHeightSliderProps {
  value: number;
  onChange: (nextLineHeight: number) => void;
  /** Visual surface harmony: 'paper' for PublishedZineReader, 'workspace' for Studio AnalysisDisplay */
  variant?: 'paper' | 'workspace';
  hapticsEnabled?: boolean;
  className?: string;
}

export const ZineTitleLineHeightSlider: React.FC<ZineTitleLineHeightSliderProps> = ({
  value,
  onChange,
  variant = 'paper',
  hapticsEnabled = true,
  className = '',
}) => {
  const lastHapticAtRef = useRef<number>(0);
  const clamped = normalizeTitleLineHeight(value);
  const formatted = clamped.toFixed(2);
  const rhythmLabel = formatTitleLineHeightLabel(clamped);
  const isDefault = Math.abs(clamped - DEFAULT_TITLE_LINE_HEIGHT) < 0.001;
  const isPaper = variant === 'paper';

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = Number(e.target.value);
    if (!Number.isFinite(raw)) return;
    const next = normalizeTitleLineHeight(raw);
    const now = Date.now();
    if (now - lastHapticAtRef.current >= 32) {
      lastHapticAtRef.current = now;
      triggerEditorialHaptic('margin_tick', { enabled: hapticsEnabled });
    }
    onChange(next);
  };

  const handleResetLineHeight = () => {
    if (isDefault) return;
    triggerEditorialHaptic('ui_detent', { enabled: hapticsEnabled });
    onChange(DEFAULT_TITLE_LINE_HEIGHT);
  };

  const containerClasses = isPaper
    ? 'border-[#D8D3CA] bg-white text-[#141413] hover:border-[#141413]'
    : 'rounded-md border-nous-border bg-white/80 dark:bg-zinc-900/70 text-nous-text hover:border-[#141413] dark:hover:border-zinc-400';

  const labelClasses = isPaper ? 'text-[#6E6A63]' : 'text-nous-subtle';
  const sliderAccentClasses = isPaper
    ? 'accent-[#0D7A53]'
    : 'accent-[#141413] dark:accent-[#F4F0E8]';

  return (
    <div
      data-testid="zine-title-line-height-control"
      data-title-line-height={formatted}
      title={`Line height & vertical rhythm: ${formatted} (${rhythmLabel}) — drag to adjust, click readout to reset`}
      className={`inline-flex items-center gap-1.5 sm:gap-2 px-2 sm:px-2.5 py-1 sm:py-1.5 border transition-colors duration-150 whitespace-nowrap shrink-0 ${containerClasses} ${className}`}
    >
      <span
        aria-hidden="true"
        className={`inline-flex items-center gap-0.5 font-mono text-[9px] uppercase tracking-[0.14em] select-none ${labelClasses}`}
      >
        <MoveVertical className="w-2.5 h-2.5 shrink-0" />
        LH
      </span>
      <input
        type="range"
        data-testid="zine-title-line-height-slider"
        aria-label="Zine title line height and vertical rhythm"
        aria-valuemin={TITLE_LINE_HEIGHT_MIN}
        aria-valuemax={TITLE_LINE_HEIGHT_MAX}
        aria-valuenow={clamped}
        aria-valuetext={`${formatted} ${rhythmLabel}`}
        min={TITLE_LINE_HEIGHT_MIN}
        max={TITLE_LINE_HEIGHT_MAX}
        step={TITLE_LINE_HEIGHT_STEP}
        value={clamped}
        onChange={handleChange}
        className={`w-14 sm:w-20 h-1 cursor-pointer ${sliderAccentClasses}`}
      />
      <button
        type="button"
        data-testid="zine-title-line-height-readout"
        onDoubleClick={handleResetLineHeight}
        onClick={handleResetLineHeight}
        disabled={isDefault}
        title={
          isDefault
            ? `Line height ${formatted} (${rhythmLabel})`
            : `Reset line height to ${DEFAULT_TITLE_LINE_HEIGHT.toFixed(2)} (Editorial)`
        }
        className={`font-mono text-[9px] sm:text-[9.5px] font-semibold tabular-nums tracking-wider select-none transition-opacity ${
          isDefault
            ? 'opacity-80 cursor-default'
            : 'text-[#0D7A53] dark:text-emerald-400 hover:opacity-75 cursor-pointer'
        }`}
      >
        {formatted}
      </button>
    </div>
  );
};

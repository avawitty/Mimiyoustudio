import React from 'react';
import {
  DEFAULT_TITLE_FONT_WEIGHT,
  TITLE_FONT_WEIGHT_MAX,
  TITLE_FONT_WEIGHT_MIN,
  TITLE_FONT_WEIGHT_STEP,
  formatTitleFontWeightLabel,
} from '../utils/editorialPresentation';
import { triggerEditorialHaptic } from '../utils/editorialHaptics';

export interface ZineTitleWeightSliderProps {
  value: number;
  onChange: (nextWeight: number) => void;
  /** Visual surface harmony: 'paper' for PublishedZineReader, 'workspace' for Studio AnalysisDisplay */
  variant?: 'paper' | 'workspace';
  hapticsEnabled?: boolean;
  className?: string;
}

export const ZineTitleWeightSlider: React.FC<ZineTitleWeightSliderProps> = ({
  value,
  onChange,
  variant = 'paper',
  hapticsEnabled = true,
  className = '',
}) => {
  const clamped = Math.min(
    TITLE_FONT_WEIGHT_MAX,
    Math.max(TITLE_FONT_WEIGHT_MIN, Math.round(value || DEFAULT_TITLE_FONT_WEIGHT))
  );
  const weightLabel = formatTitleFontWeightLabel(clamped);
  const isPaper = variant === 'paper';

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = Number(e.target.value);
    if (!Number.isFinite(next)) return;
    triggerEditorialHaptic('margin_tick', { enabled: hapticsEnabled });
    onChange(next);
  };

  const handleResetWeight = () => {
    if (clamped === DEFAULT_TITLE_FONT_WEIGHT) return;
    triggerEditorialHaptic('ui_detent', { enabled: hapticsEnabled });
    onChange(DEFAULT_TITLE_FONT_WEIGHT);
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
      data-testid="zine-title-weight-control"
      data-title-weight={clamped}
      title={`Title weight: ${clamped} (${weightLabel}) — drag to adjust, double-click readout to reset`}
      className={`inline-flex items-center gap-1.5 sm:gap-2 px-2 sm:px-2.5 py-1 sm:py-1.5 border transition-colors duration-150 whitespace-nowrap shrink-0 ${containerClasses} ${className}`}
    >
      <span
        aria-hidden="true"
        className={`font-mono text-[9px] uppercase tracking-[0.14em] select-none ${labelClasses}`}
      >
        Wt
      </span>
      <input
        type="range"
        data-testid="zine-title-weight-slider"
        aria-label="Zine title font weight"
        aria-valuemin={TITLE_FONT_WEIGHT_MIN}
        aria-valuemax={TITLE_FONT_WEIGHT_MAX}
        aria-valuenow={clamped}
        aria-valuetext={`${clamped} ${weightLabel}`}
        min={TITLE_FONT_WEIGHT_MIN}
        max={TITLE_FONT_WEIGHT_MAX}
        step={TITLE_FONT_WEIGHT_STEP}
        value={clamped}
        onChange={handleChange}
        className={`w-14 sm:w-20 h-1 cursor-pointer ${sliderAccentClasses}`}
      />
      <button
        type="button"
        data-testid="zine-title-weight-readout"
        onDoubleClick={handleResetWeight}
        onClick={handleResetWeight}
        disabled={clamped === DEFAULT_TITLE_FONT_WEIGHT}
        title={
          clamped === DEFAULT_TITLE_FONT_WEIGHT
            ? `Title weight ${clamped} (${weightLabel})`
            : `Reset title weight to ${DEFAULT_TITLE_FONT_WEIGHT} (Regular)`
        }
        className={`font-mono text-[9px] sm:text-[9.5px] font-semibold tabular-nums tracking-wider select-none transition-opacity ${
          clamped === DEFAULT_TITLE_FONT_WEIGHT
            ? 'opacity-80 cursor-default'
            : 'text-[#0D7A53] dark:text-emerald-400 hover:opacity-75 cursor-pointer'
        }`}
      >
        {clamped}
      </button>
    </div>
  );
};

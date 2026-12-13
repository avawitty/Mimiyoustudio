import React from 'react';
import {
  ZINE_TITLE_TEXT_TRANSFORM_OPTIONS,
  ZineTitleTextTransform,
  nextTitleTextTransform,
} from '../utils/editorialPresentation';
import { triggerEditorialHaptic } from '../utils/editorialHaptics';

export interface ZineTitleTransformToggleProps {
  value: ZineTitleTextTransform;
  onChange: (next: ZineTitleTextTransform) => void;
  /** Visual surface harmony: 'paper' for PublishedZineReader, 'workspace' for Studio AnalysisDisplay */
  variant?: 'paper' | 'workspace';
  hapticsEnabled?: boolean;
  className?: string;
}

export const ZineTitleTransformToggle: React.FC<ZineTitleTransformToggleProps> = ({
  value,
  onChange,
  variant = 'paper',
  hapticsEnabled = true,
  className = '',
}) => {
  const activeOption =
    ZINE_TITLE_TEXT_TRANSFORM_OPTIONS.find((opt) => opt.id === value) ||
    ZINE_TITLE_TEXT_TRANSFORM_OPTIONS[0];
  const nextOptionId = nextTitleTextTransform(activeOption.id);
  const nextOption =
    ZINE_TITLE_TEXT_TRANSFORM_OPTIONS.find((opt) => opt.id === nextOptionId) ||
    ZINE_TITLE_TEXT_TRANSFORM_OPTIONS[0];

  const isPaper = variant === 'paper';
  const isCustomActive = activeOption.id !== 'capitalize';

  const buttonClasses = isPaper
    ? isCustomActive
      ? 'border-[#141413] bg-[#141413] text-white'
      : 'border-[#D8D3CA] bg-white text-[#141413] hover:border-[#141413]'
    : isCustomActive
    ? 'rounded-md border-[#141413] bg-[#141413] text-[#FAF8F5] dark:border-[#F4F0E8] dark:bg-[#F4F0E8] dark:text-[#141413]'
    : 'rounded-md border-nous-border bg-white/80 dark:bg-zinc-900/70 text-nous-text hover:border-[#141413] dark:hover:border-zinc-400';

  const handleCycle = () => {
    triggerEditorialHaptic('preset_select', { enabled: hapticsEnabled });
    onChange(nextOptionId);
  };

  return (
    <button
      type="button"
      data-testid="zine-title-transform-toggle"
      data-text-transform={activeOption.id}
      aria-label={`Title case: ${activeOption.label}. Click to switch to ${nextOption.label}`}
      title={`Title case: ${activeOption.label} — click to cycle (Capitalize → Uppercase → Lowercase)`}
      onClick={handleCycle}
      className={`px-2 py-1 sm:py-1.5 border inline-flex items-center gap-1.5 transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 ${buttonClasses} ${className}`}
    >
      <span
        aria-hidden="true"
        className="font-mono text-[10.5px] font-semibold leading-none tracking-tight"
      >
        {activeOption.glyph}
      </span>
      <span className="font-mono text-[9px] uppercase tracking-wider opacity-85 hidden 2xl:inline">
        {activeOption.shortLabel}
      </span>
    </button>
  );
};

import React from 'react';
import {
  ZINE_TITLE_TYPOGRAPHY_PRESETS,
  ZineTitlePresetId,
} from '../utils/editorialPresentation';
import { triggerEditorialHaptic } from '../utils/editorialHaptics';

export interface ZineTitlePresetButtonsProps {
  activePresetId: ZineTitlePresetId | null;
  onSelectPreset: (presetId: ZineTitlePresetId) => void;
  /** Visual surface harmony: 'paper' for PublishedZineReader, 'workspace' for Studio AnalysisDisplay */
  variant?: 'paper' | 'workspace';
  hapticsEnabled?: boolean;
  className?: string;
}

export const ZineTitlePresetButtons: React.FC<ZineTitlePresetButtonsProps> = ({
  activePresetId,
  onSelectPreset,
  variant = 'paper',
  hapticsEnabled = true,
  className = '',
}) => {
  const isPaper = variant === 'paper';

  const groupClasses = isPaper
    ? 'border-[#D8D3CA] bg-white divide-x divide-[#D8D3CA]'
    : 'rounded-md border-nous-border bg-white/80 dark:bg-zinc-900/70 divide-x divide-nous-border overflow-hidden';

  return (
    <div
      role="group"
      aria-label="Zine title typography presets"
      data-testid="zine-title-presets"
      data-active-preset={activePresetId || 'custom'}
      className={`inline-flex items-center border shrink-0 whitespace-nowrap ${groupClasses} ${className}`}
    >
      {ZINE_TITLE_TYPOGRAPHY_PRESETS.map((preset) => {
        const isActive = activePresetId === preset.id;
        const btnClasses = isPaper
          ? isActive
            ? 'bg-[#141413] text-white'
            : 'text-[#524E48] hover:text-[#141413] hover:bg-[#FAF8F5]'
          : isActive
          ? 'bg-[#141413] text-[#FAF8F5] dark:bg-[#F4F0E8] dark:text-[#141413]'
          : 'text-nous-subtle hover:text-nous-text hover:bg-black/5 dark:hover:bg-white/5';

        const typeCueClass =
          preset.id === 'minimal-serif'
            ? 'font-serif italic text-[11px] tracking-normal'
            : preset.id === 'bold-mono'
            ? 'font-mono text-[9px] font-bold uppercase tracking-[0.08em]'
            : 'font-sans text-[10px] font-medium tracking-[0.01em]';

        return (
          <button
            key={preset.id}
            type="button"
            data-testid={`zine-title-preset-${preset.id}`}
            aria-pressed={isActive}
            title={`${preset.label} — ${preset.description}`}
            onClick={() => {
              triggerEditorialHaptic('preset_select', { enabled: hapticsEnabled });
              onSelectPreset(preset.id);
            }}
            className={`px-2 py-1 sm:py-1.5 inline-flex items-center justify-center transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 leading-none ${btnClasses}`}
          >
            <span className={typeCueClass}>{preset.shortLabel}</span>
          </button>
        );
      })}
    </div>
  );
};

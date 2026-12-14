import React from 'react';
import { Columns3, Maximize2, Minimize2, Rows3 } from 'lucide-react';
import {
  ZINE_TITLE_BAR_LAYOUT_OPTIONS,
  ZineTitleBarLayoutMode,
} from '../utils/zineTitleBarLayout';
import { triggerEditorialHaptic } from '../utils/editorialHaptics';

export interface ZineTitleBarLayoutSwitcherProps {
  value: ZineTitleBarLayoutMode;
  onChange: (next: ZineTitleBarLayoutMode) => void;
  /** Visual surface harmony: 'paper' for PublishedZineReader, 'workspace' for Studio AnalysisDisplay */
  variant?: 'paper' | 'workspace';
  hapticsEnabled?: boolean;
  className?: string;
}

const LAYOUT_ICONS: Record<ZineTitleBarLayoutMode, typeof Minimize2> = {
  compact: Minimize2,
  stacked: Rows3,
  expanded: Columns3,
};

export const ZineTitleBarLayoutSwitcher: React.FC<ZineTitleBarLayoutSwitcherProps> = ({
  value,
  onChange,
  variant = 'paper',
  hapticsEnabled = true,
  className = '',
}) => {
  const isPaper = variant === 'paper';

  const groupClasses = isPaper
    ? 'border-[#D8D3CA] bg-white divide-x divide-[#D8D3CA]'
    : 'rounded-md border-nous-border bg-white/80 dark:bg-zinc-900/70 divide-x divide-nous-border overflow-hidden';

  const prefixClasses = isPaper
    ? 'bg-[#FAF8F5] text-[#6E6A63]'
    : 'bg-black/[0.025] dark:bg-white/[0.04] text-nous-subtle';

  return (
    <div
      role="group"
      aria-label="Title bar layout presets"
      data-testid="zine-title-bar-layout-switcher"
      data-title-bar-layout={value}
      className={`inline-flex items-stretch border shrink-0 whitespace-nowrap ${groupClasses} ${className}`}
    >
      <span
        aria-hidden="true"
        className={`hidden md:inline-flex items-center gap-1 px-2 py-1 sm:py-1.5 font-mono text-[8.5px] uppercase tracking-[0.16em] select-none shrink-0 ${prefixClasses}`}
      >
        <Maximize2 size={9} className="opacity-70 shrink-0" />
        Layout
      </span>
      {ZINE_TITLE_BAR_LAYOUT_OPTIONS.map((option) => {
        const isActive = value === option.id;
        const Icon = LAYOUT_ICONS[option.id];
        const btnClasses = isPaper
          ? isActive
            ? 'bg-[#141413] text-white font-semibold'
            : 'text-[#524E48] hover:text-[#141413] hover:bg-[#FAF8F5]'
          : isActive
          ? 'bg-[#141413] text-[#FAF8F5] dark:bg-[#F4F0E8] dark:text-[#141413] font-semibold'
          : 'text-nous-subtle hover:text-nous-text hover:bg-black/5 dark:hover:bg-white/5';

        return (
          <button
            key={option.id}
            type="button"
            data-testid={`zine-title-bar-layout-${option.id}`}
            aria-pressed={isActive}
            aria-label={`${option.label} title bar layout`}
            title={`${option.label} — ${option.description}`}
            onClick={() => {
              if (option.id === value) return;
              triggerEditorialHaptic('preset_select', { enabled: hapticsEnabled });
              onChange(option.id);
            }}
            className={`px-2 py-1 sm:py-1.5 inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-wider transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 ${btnClasses}`}
          >
            <Icon size={11} aria-hidden="true" className="shrink-0" />
            <span>{option.label}</span>
          </button>
        );
      })}
    </div>
  );
};

import React from 'react';
import { AlignCenter, AlignLeft, AlignRight } from 'lucide-react';
import { ZineTitleTextAlign } from '../utils/editorialPresentation';
import { triggerEditorialHaptic } from '../utils/editorialHaptics';

export interface ZineTitleAlignToggleProps {
  value: ZineTitleTextAlign;
  onChange: (next: ZineTitleTextAlign) => void;
  /** Visual surface harmony: 'paper' for PublishedZineReader, 'workspace' for Studio AnalysisDisplay */
  variant?: 'paper' | 'workspace';
  hapticsEnabled?: boolean;
  className?: string;
}

const ALIGN_OPTIONS: ReadonlyArray<{
  id: ZineTitleTextAlign;
  label: string;
  Icon: typeof AlignLeft;
}> = [
  { id: 'left', label: 'Align left', Icon: AlignLeft },
  { id: 'center', label: 'Align center', Icon: AlignCenter },
  { id: 'right', label: 'Align right', Icon: AlignRight },
];

export const ZineTitleAlignToggle: React.FC<ZineTitleAlignToggleProps> = ({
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

  return (
    <div
      role="group"
      aria-label="Zine title alignment"
      data-testid="zine-title-align-toggle"
      data-text-align={value}
      className={`inline-flex items-center border shrink-0 whitespace-nowrap ${groupClasses} ${className}`}
    >
      {ALIGN_OPTIONS.map(({ id, label, Icon }) => {
        const isSelected = value === id;
        const btnClasses = isPaper
          ? isSelected
            ? 'bg-[#141413] text-white'
            : 'text-[#6E6A63] hover:text-[#141413]'
          : isSelected
          ? 'bg-[#141413] text-[#FAF8F5] dark:bg-[#F4F0E8] dark:text-[#141413]'
          : 'text-nous-subtle hover:text-nous-text';

        return (
          <button
            key={id}
            type="button"
            data-testid={`zine-title-align-${id}`}
            aria-label={label}
            aria-pressed={isSelected}
            title={label}
            onClick={() => {
              if (id === value) return;
              triggerEditorialHaptic('preset_select', { enabled: hapticsEnabled });
              onChange(id);
            }}
            className={`px-1.5 sm:px-2 py-1 sm:py-1.5 inline-flex items-center justify-center transition-colors duration-150 cursor-pointer ${btnClasses}`}
          >
            <Icon size={12} aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
};

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PlateNavigatorProps {
  currentIndex: number;
  totalPlates: number;
  onPrevious: () => void;
  onNext: () => void;
}

export const PlateNavigator: React.FC<PlateNavigatorProps> = ({
  currentIndex,
  totalPlates,
  onPrevious,
  onNext,
}) => {
  return (
    <div className="flex items-center justify-between gap-3 w-full py-2.5 px-4 rounded-2xl border border-nous-border bg-nous-surface shadow-2xs">
      <button
        type="button"
        onClick={onPrevious}
        disabled={currentIndex === 0}
        aria-label="Previous Press Proof Plate"
        className="p-1.5 rounded-full border border-nous-border bg-nous-panel text-nous-text hover:border-nous-text disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
      >
        <ChevronLeft size={16} />
      </button>

      <span className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-nous-subtle">
        PREVIEW NAVIGATION
      </span>

      <button
        type="button"
        onClick={onNext}
        disabled={currentIndex >= totalPlates - 1}
        aria-label="Next Press Proof Plate"
        className="p-1.5 rounded-full border border-nous-border bg-nous-panel text-nous-text hover:border-nous-text disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
      >
        <ChevronRight size={16} />
      </button>
    </div>
  );
};

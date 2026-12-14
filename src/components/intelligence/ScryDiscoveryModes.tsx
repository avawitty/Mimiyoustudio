import React from 'react';
import type { IntuitionDiscoveryMode } from '../../types/aestheticIntelligence';
import { DISCOVERY_MODE_DEFINITIONS } from '../../utils/scryInquiryCompiler';

interface ScryDiscoveryModesProps {
  activeMode: IntuitionDiscoveryMode;
  excludedBoundaryCount: number;
  onSelectMode: (mode: IntuitionDiscoveryMode) => void;
}

const MODES_ORDER: IntuitionDiscoveryMode[] = ['resonate', 'bridge', 'disrupt'];

/**
 * Three-mode Scry discovery lens selector: Resonate, Bridge, Disrupt.
 */
export const ScryDiscoveryModes: React.FC<ScryDiscoveryModesProps> = ({
  activeMode,
  excludedBoundaryCount,
  onSelectMode,
}) => {
  return (
    <div
      data-testid="scry-discovery-modes"
      role="radiogroup"
      aria-label="Scry discovery orientation"
      className="grid grid-cols-1 sm:grid-cols-3 gap-2"
    >
      {MODES_ORDER.map((modeId) => {
        const def = DISCOVERY_MODE_DEFINITIONS[modeId];
        const isSelected = activeMode === modeId;
        return (
          <button
            key={modeId}
            type="button"
            role="radio"
            aria-checked={isSelected}
            onClick={() => onSelectMode(modeId)}
            className={`text-left px-3.5 py-2.5 border transition-colors ${
              isSelected
                ? 'border-current bg-current/[0.06]'
                : 'border-current/15 hover:border-current/40'
            }`}
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-mono uppercase tracking-[0.16em] font-medium">
                {def.label}
              </span>
              {modeId === 'disrupt' && excludedBoundaryCount > 0 && (
                <span className="text-[9px] font-mono opacity-55">
                  Boundaries respected
                </span>
              )}
            </div>
            <p className="mt-1 text-[11px] opacity-75 leading-snug">{def.subtitle}</p>
          </button>
        );
      })}
    </div>
  );
};

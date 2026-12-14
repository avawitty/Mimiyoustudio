import React from 'react';
import { Compass, Eye } from 'lucide-react';
import type {
  AestheticObservation,
  FeedbackAction,
  ObservationScope,
} from '../../types/aestheticIntelligence';
import { SuggestionFeedback } from './SuggestionFeedback';

interface TasteTensionsProps {
  tensions: AestheticObservation[];
  onExploreInScry: (observation: AestheticObservation) => void;
  onInspectEvidence: (observation: AestheticObservation) => void;
  onFeedback: (
    observation: AestheticObservation,
    action: FeedbackAction,
    details?: { correctedText?: string; correctedScope?: ObservationScope; note?: string }
  ) => void;
}

/**
 * Taste Graph Overview — "In tension" section showing contrasting aesthetic pulls
 * backed by independent evidence on both sides.
 */
export const TasteTensions: React.FC<TasteTensionsProps> = ({
  tensions,
  onExploreInScry,
  onInspectEvidence,
  onFeedback,
}) => {
  if (tensions.length === 0) {
    return (
      <p className="text-xs opacity-65 leading-relaxed">
        No supported contrasting pairs detected yet. Tensions appear only when independent references support both sides of an aesthetic pull.
      </p>
    );
  }

  return (
    <div className="space-y-4" data-testid="taste-tensions-list">
      {tensions.map((obs) => {
        const displayLabel = obs.correctedLabel || obs.label;
        return (
          <article
            key={obs.id}
            className="border border-current/15 p-4"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h4 className="text-base font-serif">{displayLabel}</h4>
              <span className="text-[10px] font-mono uppercase tracking-[0.14em] opacity-60">
                {obs.evidenceStrengthLabel}
              </span>
            </div>

            {obs.tensionPair && (
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 border-y border-current/10 py-3 text-xs">
                <div>
                  <p className="text-[10px] font-mono uppercase tracking-[0.14em] opacity-55">
                    Pole A · {obs.tensionPair.poleA.evidenceIds.length} ref
                    {obs.tensionPair.poleA.evidenceIds.length === 1 ? '' : 's'}
                  </p>
                  <p className="mt-1 font-medium">{obs.tensionPair.poleA.label}</p>
                </div>
                <div className="sm:border-l sm:border-current/10 sm:pl-3">
                  <p className="text-[10px] font-mono uppercase tracking-[0.14em] opacity-55">
                    Pole B · {obs.tensionPair.poleB.evidenceIds.length} ref
                    {obs.tensionPair.poleB.evidenceIds.length === 1 ? '' : 's'}
                  </p>
                  <p className="mt-1 font-medium">{obs.tensionPair.poleB.label}</p>
                </div>
              </div>
            )}

            <p className="mt-2.5 text-xs leading-relaxed opacity-80">
              {obs.correctedSummary || obs.summary}
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] font-mono">
              <button
                type="button"
                onClick={() => onExploreInScry(obs)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-current/25 hover:border-current uppercase tracking-[0.13em] transition-colors"
              >
                <Compass size={11} />
                <span>Explore tension in Scry</span>
              </button>
              <button
                type="button"
                onClick={() => onInspectEvidence(obs)}
                className="inline-flex items-center gap-1.5 uppercase tracking-[0.13em] opacity-70 hover:opacity-100 underline-offset-4 hover:underline transition-opacity"
              >
                <Eye size={11} />
                <span>Why this?</span>
              </button>
            </div>

            <SuggestionFeedback
              currentLabel={displayLabel}
              currentScope={obs.scope}
              onAction={(action, details) => onFeedback(obs, action, details)}
            />
          </article>
        );
      })}
    </div>
  );
};

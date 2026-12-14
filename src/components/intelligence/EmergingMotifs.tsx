import React from 'react';
import { Compass, Eye } from 'lucide-react';
import type {
  AestheticObservation,
  FeedbackAction,
  ObservationScope,
} from '../../types/aestheticIntelligence';
import { SuggestionFeedback } from './SuggestionFeedback';

interface EmergingMotifsProps {
  observations: AestheticObservation[];
  maxVisible?: number;
  onExploreInScry: (observation: AestheticObservation) => void;
  onInspectEvidence: (observation: AestheticObservation) => void;
  onFeedback: (
    observation: AestheticObservation,
    action: FeedbackAction,
    details?: { correctedText?: string; correctedScope?: ObservationScope; note?: string }
  ) => void;
}

/**
 * Taste Graph Overview — Emerging motifs section (capped at 3 by default).
 */
export const EmergingMotifs: React.FC<EmergingMotifsProps> = ({
  observations,
  maxVisible = 3,
  onExploreInScry,
  onInspectEvidence,
  onFeedback,
}) => {
  const visible = observations.slice(0, maxVisible);

  if (visible.length === 0) {
    return (
      <p className="text-xs opacity-65 leading-relaxed">
        No emerging motifs yet. Save a few independent references across Pocket, Scry, or Studio and Mimi will note patterns here without assuming permanent taste.
      </p>
    );
  }

  return (
    <div className="divide-y divide-current/10 border-y border-current/15" data-testid="taste-emerging-motifs">
      {visible.map((obs) => {
        const displayLabel = obs.correctedLabel || obs.label;
        const displaySummary = obs.correctedSummary || obs.summary;
        return (
          <article key={obs.id} className="py-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h4 className="text-base font-serif">{displayLabel}</h4>
              <span className="text-[10px] font-mono uppercase tracking-[0.14em] opacity-60">
                {obs.evidenceStrengthLabel} · {obs.independentSourceCount} independent{' '}
                {obs.independentSourceCount === 1 ? 'source' : 'sources'}
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed opacity-80">{displaySummary}</p>

            <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] font-mono">
              <button
                type="button"
                onClick={() => onExploreInScry(obs)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-current/25 hover:border-current uppercase tracking-[0.13em] transition-colors"
              >
                <Compass size={11} />
                <span>Explore in Scry</span>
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

import React, { useState } from 'react';
import { Compass, Eye, RotateCcw } from 'lucide-react';
import type {
  FeedbackAction,
  MimiSuggestion,
  ObservationScope,
} from '../../types/aestheticIntelligence';
import { SuggestionFeedback } from './SuggestionFeedback';

interface MimiObservationCardProps {
  suggestion: MimiSuggestion;
  /** Optional Studio non-destructive preview callback */
  onPreviewInStudio?: (patch: {
    summary: string;
    promptAddition?: string;
    aestheticDirectives?: string[];
  }) => void;
  /** Optional immediate Undo callback when Studio preview is active */
  onUndoStudioPreview?: () => void;
  onExploreInScry?: (suggestion: MimiSuggestion) => void;
  onInspectEvidence?: (suggestion: MimiSuggestion) => void;
  onFeedback?: (
    action: FeedbackAction,
    details?: { correctedText?: string; correctedScope?: ObservationScope; note?: string }
  ) => void;
  compact?: boolean;
}

/**
 * Restrained editorial observation & suggestion card ("Mimi Intuition").
 * Never shows uncalibrated percentages, never modifies content automatically,
 * and supports non-destructive Studio preview with immediate Undo.
 */
export const MimiObservationCard: React.FC<MimiObservationCardProps> = ({
  suggestion,
  onPreviewInStudio,
  onUndoStudioPreview,
  onExploreInScry,
  onInspectEvidence,
  onFeedback,
  compact = false,
}) => {
  const [isPreviewApplied, setIsPreviewApplied] = useState(false);

  const previewAction = suggestion.actions.find((a) => a.type === 'preview_studio');

  const handleTogglePreview = () => {
    if (isPreviewApplied) {
      onUndoStudioPreview?.();
      setIsPreviewApplied(false);
    } else if (previewAction?.studioPreviewPatch && onPreviewInStudio) {
      onPreviewInStudio(previewAction.studioPreviewPatch);
      setIsPreviewApplied(true);
    }
  };

  return (
    <aside
      data-testid="mimi-observation-card"
      aria-label={`Mimi observation: ${suggestion.title}`}
      className="border border-current/15 bg-current/[0.02] px-4 py-3.5 transition-colors"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-[10px] font-mono uppercase tracking-[0.18em] opacity-60">
          Mimi noticed · {suggestion.evidenceStrengthLabel}
        </span>
        <span className="text-[10px] font-mono uppercase tracking-[0.14em] opacity-50">
          {suggestion.scope === 'personal' ? 'Personal taste' : 'Project context'}
        </span>
      </div>

      <h3 className="mt-1.5 text-base font-serif leading-snug">
        {suggestion.title}
      </h3>
      <p className="mt-1 text-xs leading-relaxed opacity-80">
        {suggestion.body}
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] font-mono">
        {previewAction?.studioPreviewPatch && onPreviewInStudio && (
          <button
            type="button"
            onClick={handleTogglePreview}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-current/35 hover:border-current uppercase tracking-[0.13em] transition-colors"
          >
            {isPreviewApplied ? (
              <>
                <RotateCcw size={11} />
                <span>Undo preview</span>
              </>
            ) : (
              <span>Preview suggestion</span>
            )}
          </button>
        )}

        {onExploreInScry && (
          <button
            type="button"
            onClick={() => onExploreInScry(suggestion)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-current/25 hover:border-current/60 uppercase tracking-[0.13em] transition-colors"
          >
            <Compass size={11} />
            <span>Explore in Scry</span>
          </button>
        )}

        {onInspectEvidence && (
          <button
            type="button"
            onClick={() => onInspectEvidence(suggestion)}
            className="inline-flex items-center gap-1.5 uppercase tracking-[0.13em] opacity-70 hover:opacity-100 underline-offset-4 hover:underline transition-opacity"
          >
            <Eye size={11} />
            <span>Why this?</span>
          </button>
        )}
      </div>

      {onFeedback && (
        <SuggestionFeedback
          currentLabel={suggestion.title}
          currentScope={suggestion.scope}
          compact={compact}
          onAction={onFeedback}
        />
      )}
    </aside>
  );
};

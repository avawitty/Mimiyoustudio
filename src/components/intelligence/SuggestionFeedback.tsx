import React, { useState } from 'react';
import type { FeedbackAction, ObservationScope } from '../../types/aestheticIntelligence';

interface SuggestionFeedbackProps {
  currentLabel: string;
  currentScope?: ObservationScope;
  compact?: boolean;
  onAction: (
    action: FeedbackAction,
    details?: { correctedText?: string; correctedScope?: ObservationScope; note?: string }
  ) => void;
}

/**
 * Creator sovereignty feedback controls for observations and suggestions.
 * Follows restrained editorial styling with inline correction (no window.prompt/alert).
 */
export const SuggestionFeedback: React.FC<SuggestionFeedbackProps> = ({
  currentLabel,
  currentScope = 'project',
  compact = false,
  onAction,
}) => {
  const [isCorrecting, setIsCorrecting] = useState(false);
  const [correctedText, setCorrectedText] = useState(currentLabel);
  const [correctedScope, setCorrectedScope] = useState<ObservationScope>(currentScope);
  const [showMoreActions, setShowMoreActions] = useState(false);

  const handleSubmitCorrection = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = correctedText.trim();
    if (!clean) return;
    onAction('correct', { correctedText: clean, correctedScope });
    setIsCorrecting(false);
  };

  if (isCorrecting) {
    return (
      <form
        onSubmit={handleSubmitCorrection}
        className="mt-3 pt-3 border-t border-current/15 space-y-2.5"
        aria-label="Correct observation"
      >
        <label className="block text-[10px] font-mono uppercase tracking-[0.16em] opacity-70">
          In your own words
        </label>
        <input
          type="text"
          value={correctedText}
          onChange={(e) => setCorrectedText(e.target.value)}
          className="w-full px-2.5 py-1.5 text-xs bg-transparent border border-current/25 focus:border-current/60 focus:outline-none"
          placeholder="Describe what you're actually exploring..."
          autoFocus
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3 text-[10px] font-mono">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                name={`scope-${currentLabel}`}
                checked={correctedScope === 'project'}
                onChange={() => setCorrectedScope('project')}
              />
              <span>Just for this project</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                name={`scope-${currentLabel}`}
                checked={correctedScope === 'personal'}
                onChange={() => setCorrectedScope('personal')}
              />
              <span>Personal taste</span>
            </label>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsCorrecting(false)}
              className="px-2.5 py-1 text-[10px] font-mono uppercase tracking-[0.14em] opacity-65 hover:opacity-100 transition-opacity"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-3 py-1 text-[10px] font-mono uppercase tracking-[0.14em] border border-current/40 hover:border-current transition-colors"
            >
              Save correction
            </button>
          </div>
        </div>
      </form>
    );
  }

  return (
    <div className="mt-3 pt-2.5 border-t border-current/10 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <button
          type="button"
          onClick={() => onAction('confirm')}
          className="uppercase tracking-[0.14em] underline-offset-4 hover:underline opacity-85 hover:opacity-100 transition-opacity"
        >
          This feels like me
        </button>
        <button
          type="button"
          onClick={() => onAction('project_only')}
          className="uppercase tracking-[0.14em] underline-offset-4 hover:underline opacity-70 hover:opacity-100 transition-opacity"
        >
          Just for this project
        </button>
        <button
          type="button"
          onClick={() => {
            setCorrectedText(currentLabel);
            setIsCorrecting(true);
          }}
          className="uppercase tracking-[0.14em] underline-offset-4 hover:underline opacity-70 hover:opacity-100 transition-opacity"
        >
          Not quite
        </button>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => onAction('dismiss')}
          className="uppercase tracking-[0.14em] opacity-60 hover:opacity-100 transition-opacity"
        >
          Not right now
        </button>
        {!compact && (
          <button
            type="button"
            onClick={() => setShowMoreActions((v) => !v)}
            className="uppercase tracking-[0.14em] opacity-55 hover:opacity-100 transition-opacity"
            aria-expanded={showMoreActions}
          >
            {showMoreActions ? 'Less' : 'Controls'}
          </button>
        )}
      </div>

      {showMoreActions && (
        <div className="w-full pt-2 mt-1 border-t border-current/10 flex flex-wrap items-center justify-end gap-4">
          <button
            type="button"
            onClick={() => onAction('suppress')}
            className="uppercase tracking-[0.14em] opacity-70 hover:opacity-100 transition-opacity"
          >
            Don&apos;t suggest this again
          </button>
          <button
            type="button"
            onClick={() => onAction('revoke')}
            className="uppercase tracking-[0.14em] text-rose-500 hover:text-rose-400 transition-colors"
          >
            Forget this
          </button>
        </div>
      )}
    </div>
  );
};

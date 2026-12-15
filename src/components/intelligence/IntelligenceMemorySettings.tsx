import React from 'react';
import { RotateCcw, Shield } from 'lucide-react';
import type {
  IntelligenceFrequency,
  IntelligencePreferences,
  SuggestionFeedback,
  SuggestionSuppression,
} from '../../types/aestheticIntelligence';

interface IntelligenceMemorySettingsProps {
  preferences: IntelligencePreferences;
  suppressions: SuggestionSuppression[];
  feedbackHistory: SuggestionFeedback[];
  pendingProposalCount: number;
  confirmedSignatureCount: number;
  onUpdatePreferences: (patch: Partial<Omit<IntelligencePreferences, 'ownerId'>>) => void;
  onRestoreSuppression: (suppressionId: string) => void;
  onOpenMioGateway?: () => void;
  onJumpToOverview?: () => void;
}

const FREQUENCY_OPTIONS: Array<{
  id: IntelligenceFrequency;
  label: string;
  description: string;
}> = [
  {
    id: 'quiet',
    label: 'Quiet',
    description: 'Only surface observations with strong multi-project evidence.',
  },
  {
    id: 'balanced',
    label: 'Balanced',
    description: 'Surface considered observations when clear threads emerge.',
  },
  {
    id: 'curious',
    label: 'Curious',
    description: 'Offer earlier patterns, bridges, and exploratory counterpoints.',
  },
];

/**
 * Intelligence & Memory Settings panel — creator sovereignty controls for
 * personalized discoveries, proactive observations, counterpoints, cross-project
 * links, suggestion frequency, and exclusions/suppressions management.
 */
export const IntelligenceMemorySettings: React.FC<IntelligenceMemorySettingsProps> = ({
  preferences,
  suppressions,
  feedbackHistory,
  pendingProposalCount,
  confirmedSignatureCount,
  onUpdatePreferences,
  onRestoreSuppression,
  onOpenMioGateway,
  onJumpToOverview,
}) => {
  const toggleRows: Array<{
    key: keyof Pick<
      IntelligencePreferences,
      | 'personalizedDiscoveriesEnabled'
      | 'proactiveObservationsEnabled'
      | 'creativeCounterpointsEnabled'
      | 'crossProjectSuggestionsEnabled'
    >;
    label: string;
    description: string;
  }> = [
    {
      key: 'personalizedDiscoveriesEnabled',
      label: 'Personalized discoveries',
      description:
        'Allow Mimi to recognize recurring visual and conceptual threads across your eligible, consented archive.',
    },
    {
      key: 'proactiveObservationsEnabled',
      label: 'Proactive observations',
      description:
        'Surface at most one quiet observation per session in Home, Pocket, or Studio (never while typing).',
    },
    {
      key: 'creativeCounterpointsEnabled',
      label: 'Creative counterpoints',
      description:
        'Offer deliberate contrasts in Scry Disrupt mode and Aesthetic Dossier while strictly respecting your explicit boundaries.',
    },
    {
      key: 'crossProjectSuggestionsEnabled',
      label: 'Cross-project suggestions',
      description:
        'Connect related references across separate zines and projects without automatically merging them into personal taste.',
    },
  ];

  return (
    <section
      data-testid="intelligence-memory-settings"
      aria-label="Intelligence and Memory Settings"
      className="space-y-8"
    >
      {/* Master toggles */}
      <div>
        <div className="pb-2 border-b border-current/20">
          <p className="text-[10px] font-mono uppercase tracking-[0.2em] opacity-55">
            Creator sovereignty
          </p>
          <h3 className="mt-1 text-xl font-serif">Intelligence &amp; Memory</h3>
        </div>

        <div className="mt-4 divide-y divide-current/10 border-b border-current/15">
          {toggleRows.map((row) => {
            const checked = Boolean(preferences[row.key]);
            const disabled =
              row.key !== 'personalizedDiscoveriesEnabled' &&
              !preferences.personalizedDiscoveriesEnabled;
            return (
              <div
                key={row.key}
                className={`py-3.5 flex items-start justify-between gap-4 ${
                  disabled ? 'opacity-45' : ''
                }`}
              >
                <div>
                  <label
                    htmlFor={`intel-toggle-${row.key}`}
                    className="text-sm font-medium cursor-pointer"
                  >
                    {row.label}
                  </label>
                  <p className="mt-0.5 text-xs opacity-70 leading-relaxed max-w-xl">
                    {row.description}
                  </p>
                </div>
                <button
                  id={`intel-toggle-${row.key}`}
                  type="button"
                  role="switch"
                  aria-checked={checked}
                  disabled={disabled}
                  onClick={() => onUpdatePreferences({ [row.key]: !checked })}
                  className={`shrink-0 px-3 py-1 text-[10px] font-mono uppercase tracking-[0.15em] border transition-colors ${
                    checked
                      ? 'border-current bg-current/[0.08]'
                      : 'border-current/25 opacity-70'
                  }`}
                >
                  {checked ? 'On' : 'Off'}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Suggestion frequency */}
      <div>
        <h4 className="text-[10px] font-mono uppercase tracking-[0.18em] opacity-60">
          Suggestion frequency
        </h4>
        <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2.5" role="radiogroup" aria-label="Suggestion frequency">
          {FREQUENCY_OPTIONS.map((opt) => {
            const selected = preferences.suggestionFrequency === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => onUpdatePreferences({ suggestionFrequency: opt.id })}
                className={`text-left p-3 border transition-colors ${
                  selected
                    ? 'border-current bg-current/[0.06]'
                    : 'border-current/15 hover:border-current/40'
                }`}
              >
                <div className="text-xs font-mono uppercase tracking-[0.15em] font-medium">
                  {opt.label}
                </div>
                <p className="mt-1 text-[11px] opacity-70 leading-snug">{opt.description}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Quick Memory Review Links */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="border border-current/15 p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-[0.15em] opacity-60">
              Proposed memories
            </p>
            <p className="mt-1 text-sm font-serif">
              {pendingProposalCount} awaiting review
            </p>
          </div>
          {onOpenMioGateway && (
            <button
              type="button"
              onClick={onOpenMioGateway}
              className="px-2.5 py-1.5 border border-current/30 hover:border-current text-[10px] font-mono uppercase tracking-[0.14em]"
            >
              Review MIOs
            </button>
          )}
        </div>

        <div className="border border-current/15 p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-[0.15em] opacity-60">
              Confirmed preferences
            </p>
            <p className="mt-1 text-sm font-serif">
              {confirmedSignatureCount} personal signatures
            </p>
          </div>
          {onJumpToOverview && (
            <button
              type="button"
              onClick={onJumpToOverview}
              className="px-2.5 py-1.5 border border-current/30 hover:border-current text-[10px] font-mono uppercase tracking-[0.14em]"
            >
              View overview
            </button>
          )}
        </div>
      </div>

      {/* Exclusions & Suppressions */}
      <div>
        <div className="flex items-center gap-2 pb-2 border-b border-current/15">
          <Shield size={13} className="opacity-65" />
          <h4 className="text-[10px] font-mono uppercase tracking-[0.18em] opacity-65">
            Suppressed motifs &amp; cooldowns ({suppressions.length})
          </h4>
        </div>

        {suppressions.length === 0 ? (
          <p className="mt-3 text-xs opacity-65">
            No motifs are currently suppressed or cooling down.
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-current/10 border-b border-current/15">
            {suppressions.map((sup) => (
              <li
                key={sup.id}
                className="py-2.5 flex items-center justify-between gap-3 text-xs"
              >
                <div>
                  <span className="font-medium">{sup.label}</span>
                  <span className="ml-2 text-[10px] font-mono opacity-55">
                    {sup.expiresAt
                      ? `Cooldown until ${new Date(sup.expiresAt).toLocaleDateString()}`
                      : 'Excluded permanently'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onRestoreSuppression(sup.id)}
                  className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-[0.14em] opacity-70 hover:opacity-100"
                >
                  <RotateCcw size={10} />
                  <span>Restore</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Recent Feedback History */}
      {feedbackHistory.length > 0 && (
        <div>
          <h4 className="text-[10px] font-mono uppercase tracking-[0.18em] opacity-60 pb-2 border-b border-current/15">
            Recent memory decisions ({Math.min(feedbackHistory.length, 6)})
          </h4>
          <ul className="mt-2 divide-y divide-current/10 text-xs">
            {feedbackHistory.slice(0, 6).map((fb) => (
              <li key={fb.id} className="py-2 flex items-baseline justify-between gap-3">
                <span className="opacity-85">
                  <strong className="font-mono text-[10px] uppercase tracking-[0.12em] mr-2">
                    {fb.action.replace('_', ' ')}
                  </strong>
                  {fb.correctedText || fb.note || fb.observationId || fb.suggestionId}
                </span>
                <span className="text-[10px] font-mono opacity-50 shrink-0">
                  {new Date(fb.createdAt).toLocaleDateString()}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};

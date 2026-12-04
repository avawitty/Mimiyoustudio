import React from 'react';
import { CheckCircle2, Compass, SlidersHorizontal, X } from 'lucide-react';
import type { CalibratedDecisionResult, DecisionAnswer } from '../services/geminiService';

interface DecisionLabelMap {
  [key: string]: string;
}

const DEFAULT_QUESTION_LABELS: DecisionLabelMap = {
  recommended_format: 'Optimal Format',
  recommended_tone: 'Recommended Tone',
  needs_deep_research: 'Needs Deep Research',
  editorial_readiness: 'Editorial Readiness',
  specimen_category: 'Archival Category',
  archival_significance: 'Archival Significance',
  ready_for_zine_promotion: 'Ready to Anchor Zine',
  thematic_coherence: 'Thematic Coherence',
  evidence_grounding: 'Evidence Grounding',
  publication_ready: 'Publication Readiness',
  needs_fact_verification: 'Fact Verification Check',
};

function formatKeyLabel(key: string): string {
  if (DEFAULT_QUESTION_LABELS[key]) return DEFAULT_QUESTION_LABELS[key];
  return key
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function renderAnswerReadout(answer: DecisionAnswer) {
  if (answer.type === 'noul') {
    const pct = Math.round(answer.noul * 100);
    const yes = answer.noul >= 0.5;
    return (
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span
            className={`font-mono text-[11px] font-semibold uppercase tracking-wider ${
              yes ? 'text-[#0D7A53] dark:text-emerald-400' : 'text-nous-subtle'
            }`}
          >
            {yes ? 'Yes' : 'No'} · {pct}%
          </span>
          <span className="font-mono text-[9px] text-nous-subtle">
            {Math.round(answer.confidence * 100)}% conf.
          </span>
        </div>
        <div className="h-1.5 rounded-full bg-nous-border/50 overflow-hidden">
          <div
            className="h-full rounded-full bg-[#0D7A53] transition-all"
            style={{ width: `${Math.max(4, pct)}%` }}
          />
        </div>
      </div>
    );
  }

  if (answer.type === 'choice') {
    const label = answer.choice.replace(/_/g, ' ');
    return (
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-serif italic text-sm text-nous-text capitalize">{label}</span>
        <span className="font-mono text-[9px] text-[#0D7A53] dark:text-emerald-400 font-semibold">
          {Math.round(answer.confidence * 100)}% match
        </span>
      </div>
    );
  }

  // score rubric
  const levelCount = Math.max(2, Object.keys(answer.legend || {}).length);
  const maxIdx = levelCount - 1;
  const pct = Math.round((answer.score / maxIdx) * 100);
  const topLevelKey = Object.entries(answer.probabilities || {}).sort(([, a], [, b]) => b - a)[0]?.[0];
  const topLevelDesc = topLevelKey ? answer.legend?.[topLevelKey] : undefined;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] font-semibold text-nous-text tabular-nums">
          {answer.score.toFixed(2)} / {maxIdx.toFixed(0)}
        </span>
        <span className="font-mono text-[9px] text-[#0D7A53] dark:text-emerald-400 font-semibold">
          {pct}%
        </span>
      </div>
      <div className="h-1.5 rounded-full bg-nous-border/50 overflow-hidden">
        <div
          className="h-full rounded-full bg-[#0D7A53] transition-all"
          style={{ width: `${Math.max(4, Math.min(100, pct))}%` }}
        />
      </div>
      {topLevelDesc && (
        <p className="font-sans text-[11px] text-nous-subtle leading-snug">{topLevelDesc}</p>
      )}
    </div>
  );
}

export interface CalibratedDecisionCardProps {
  title?: string;
  result: CalibratedDecisionResult;
  onClose?: () => void;
  onApplyRecommendation?: () => void;
  applyLabel?: string;
  onLaunchDeepResearch?: () => void;
}

export const CalibratedDecisionCard: React.FC<CalibratedDecisionCardProps> = ({
  title = 'Calibrated Decision Rubric',
  result,
  onClose,
  onApplyRecommendation,
  applyLabel = 'Apply Calibrated Routing',
  onLaunchDeepResearch,
}) => {
  const entries = Object.entries(result.answers || {});
  const needsResearch = result.answers?.needs_deep_research;
  const recommendResearch =
    needsResearch?.type === 'noul' && needsResearch.noul >= 0.55 && Boolean(onLaunchDeepResearch);

  return (
    <div
      data-testid="calibrated-decision-card"
      className="rounded-2xl border border-[#0D7A53]/35 bg-[#FAF8F5] dark:bg-zinc-950 p-4 space-y-3 text-nous-text"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-emerald-400 font-semibold">
          <SlidersHorizontal size={11} />
          <span>{title}</span>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close calibrated decision card"
            className="p-1 rounded-lg text-nous-subtle hover:text-nous-text cursor-pointer"
          >
            <X size={13} />
          </button>
        )}
      </div>

      <div className="grid sm:grid-cols-2 gap-2.5">
        {entries.map(([key, ans]) => (
          <div
            key={key}
            className="p-3 rounded-xl border border-nous-border bg-white dark:bg-zinc-900 space-y-1.5"
          >
            <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-nous-subtle">
              {formatKeyLabel(key)}
            </div>
            {renderAnswerReadout(ans)}
          </div>
        ))}
      </div>

      {(onApplyRecommendation || recommendResearch) && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {onApplyRecommendation && (
            <button
              type="button"
              data-testid="decision-apply-btn"
              onClick={onApplyRecommendation}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#141413] dark:bg-white text-white dark:text-[#141413] font-mono text-[10px] uppercase tracking-wider font-semibold hover:opacity-90 cursor-pointer"
            >
              <CheckCircle2 size={11} />
              <span>{applyLabel}</span>
            </button>
          )}
          {recommendResearch && onLaunchDeepResearch && (
            <button
              type="button"
              onClick={onLaunchDeepResearch}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#0D7A53] text-[#0D7A53] dark:text-emerald-400 font-mono text-[10px] uppercase tracking-wider font-semibold hover:bg-[#0D7A53] hover:text-white transition-colors cursor-pointer"
            >
              <Compass size={11} />
              <span>Run Deep Research</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};

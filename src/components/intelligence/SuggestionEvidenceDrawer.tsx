import React, { useEffect, useMemo } from 'react';
import { X, Compass, ShieldAlert } from 'lucide-react';
import type {
  AestheticObservation,
  FeedbackAction,
  MimiSuggestion,
  ObservationScope,
} from '../../types/aestheticIntelligence';
import type { MimiIntelligenceObject } from '../../types/mimiIntelligence';
import type { PocketItem, TasteNode, ZineMetadata } from '../../types';
import { resolveAndRevalidateEvidence } from '../../utils/tasteEvidenceResolver';
import { SuggestionFeedback } from './SuggestionFeedback';

interface SuggestionEvidenceDrawerProps {
  ownerId: string;
  isOpen: boolean;
  observation?: AestheticObservation | null;
  suggestion?: MimiSuggestion | null;
  mios: MimiIntelligenceObject[];
  pocketItems: PocketItem[];
  zines: ZineMetadata[];
  tasteNodes: TasteNode[];
  onClose: () => void;
  onExploreInScry?: () => void;
  onFeedback?: (
    action: FeedbackAction,
    details?: { correctedText?: string; correctedScope?: ObservationScope; note?: string }
  ) => void;
}

/**
 * "Why this?" Evidence Inspection Drawer.
 * Revalidates every supporting reference against current permissions before rendering.
 */
export const SuggestionEvidenceDrawer: React.FC<SuggestionEvidenceDrawerProps> = ({
  ownerId,
  isOpen,
  observation,
  suggestion,
  mios,
  pocketItems,
  zines,
  tasteNodes,
  onClose,
  onExploreInScry,
  onFeedback,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const target = observation || suggestion || null;

  const resolved = useMemo(() => {
    if (!target) return null;
    return resolveAndRevalidateEvidence(target, {
      ownerId,
      mios,
      pocketItems,
      zines,
      tasteNodes,
    });
  }, [target, ownerId, mios, pocketItems, zines, tasteNodes]);

  if (!isOpen || !target || !resolved) return null;

  const title = observation
    ? observation.correctedLabel || observation.label
    : suggestion?.title || 'Observation';

  const summary = observation
    ? observation.correctedSummary || observation.summary
    : suggestion?.body || '';

  const strengthLabel = observation
    ? observation.evidenceStrengthLabel
    : suggestion?.evidenceStrengthLabel || 'Just noticed';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Why this appeared — Evidence Drawer"
      data-testid="mimi-evidence-drawer"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md h-full overflow-y-auto bg-[var(--mimi-bg,#FAF9F6)] text-[var(--mimi-ink,#18181B)] border-l border-current/15 p-6 flex flex-col justify-between">
        <div>
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-current/15">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-[0.2em] opacity-60">
                Why this appeared · Evidence ledger
              </p>
              <h2 className="mt-1.5 text-xl font-serif leading-snug">{title}</h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close evidence drawer"
              className="p-2 -mr-2 opacity-65 hover:opacity-100 transition-opacity"
            >
              <X size={16} />
            </button>
          </div>

          <div className="mt-5 space-y-5 text-sm">
            <p className="leading-relaxed opacity-90">{summary}</p>

            {/* Metadata Grid */}
            <dl className="grid grid-cols-2 gap-3 py-3 border-y border-current/10 text-xs">
              <div>
                <dt className="text-[10px] font-mono uppercase tracking-[0.14em] opacity-55">
                  Evidence strength
                </dt>
                <dd className="mt-0.5 font-medium">{strengthLabel}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-mono uppercase tracking-[0.14em] opacity-55">
                  Memory scope
                </dt>
                <dd className="mt-0.5 font-medium">{resolved.memoryScopeLabel}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-mono uppercase tracking-[0.14em] opacity-55">
                  Chambers represented
                </dt>
                <dd className="mt-0.5">
                  {resolved.chambersRepresented.length > 0
                    ? resolved.chambersRepresented.join(', ')
                    : 'None active'}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-mono uppercase tracking-[0.14em] opacity-55">
                  Approval status
                </dt>
                <dd className="mt-0.5 capitalize">
                  {observation ? observation.status.replace('_', ' ') : 'Proposed'}
                </dd>
              </div>
            </dl>

            {/* Rationale */}
            <div>
              <h3 className="text-[10px] font-mono uppercase tracking-[0.18em] opacity-60">
                Rationale
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed opacity-85">
                {resolved.rationale}
              </p>
            </div>

            {/* Supporting References (live permission-revalidated) */}
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-[10px] font-mono uppercase tracking-[0.18em] opacity-60">
                  Supporting references ({resolved.validEntries.length})
                </h3>
                {(resolved.revokedCount > 0 || resolved.excludedCount > 0) && (
                  <span className="text-[10px] font-mono opacity-60">
                    {resolved.revokedCount + resolved.excludedCount} removed/excluded
                  </span>
                )}
              </div>

              {resolved.validEntries.length === 0 ? (
                <div className="mt-2 p-3 border border-current/15 text-xs flex items-start gap-2.5 opacity-80">
                  <ShieldAlert size={14} className="mt-0.5 shrink-0" />
                  <p>
                    No eligible supporting references remain under your current permissions.
                    This observation will be cleared automatically.
                  </p>
                </div>
              ) : (
                <ul className="mt-2 divide-y divide-current/10 border-y border-current/10">
                  {resolved.validEntries.map((entry) => (
                    <li key={entry.id} className="py-2.5 text-xs">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-medium">{entry.label}</span>
                        <span className="text-[10px] font-mono uppercase tracking-[0.12em] opacity-55 shrink-0">
                          {entry.chamber}
                        </span>
                      </div>
                      {entry.excerpt && (
                        <p className="mt-1 opacity-70 line-clamp-2">{entry.excerpt}</p>
                      )}
                      <div className="mt-1 flex items-center gap-3 text-[10px] font-mono opacity-55">
                        <span className="capitalize">{entry.approvalStatus.replace('_', ' ')}</span>
                        {entry.createdAt && (
                          <span>{new Date(entry.createdAt).toLocaleDateString()}</span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="pt-5 mt-6 border-t border-current/15 space-y-3">
          {onExploreInScry && resolved.isStillSupported && (
            <button
              type="button"
              onClick={() => {
                onExploreInScry();
                onClose();
              }}
              className="w-full py-2 px-3 border border-current/35 hover:border-current text-xs font-mono uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-colors"
            >
              <Compass size={13} />
              <span>Explore this thread in Scry</span>
            </button>
          )}

          {onFeedback && (
            <SuggestionFeedback
              currentLabel={title}
              currentScope={target.scope}
              onAction={(action, details) => {
                onFeedback(action, details);
                if (action === 'dismiss' || action === 'suppress' || action === 'revoke') {
                  onClose();
                }
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
};

import React from 'react';
import { ArrowRight, Compass, Eye, Network } from 'lucide-react';
import type {
  AestheticObservation,
  FeedbackAction,
  ObservationScope,
} from '../../types/aestheticIntelligence';
import type { CompiledIntelligenceBundle } from '../../services/aestheticIntelligenceService';
import { EmergingMotifs } from './EmergingMotifs';
import { TasteTensions } from './TasteTensions';

interface TasteOverviewProps {
  bundle: CompiledIntelligenceBundle;
  onOpenGraphView: () => void;
  onExploreInScry: (observation: AestheticObservation) => void;
  onInspectEvidence: (observation: AestheticObservation) => void;
  onFeedback: (
    observation: AestheticObservation,
    action: FeedbackAction,
    details?: { correctedText?: string; correctedScope?: ObservationScope; note?: string }
  ) => void;
}

/**
 * Taste Graph Editorial Overview — default entry surface for Taste Graph.
 *
 * Sections:
 * 1. Signature (creator-confirmed long-term preferences only)
 * 2. Emerging (up to 3 recent patterns across independent sources)
 * 3. In tension (supported contrasting aesthetic pairs)
 * 4. Rediscover (older eligible references linked to current inquiries)
 * 5. Evolution (Earlier -> Recently -> Emerging, distinguishing project vs personal)
 */
export const TasteOverview: React.FC<TasteOverviewProps> = ({
  bundle,
  onOpenGraphView,
  onExploreInScry,
  onInspectEvidence,
  onFeedback,
}) => {
  const {
    confirmedSignatures,
    emergingObservations,
    tensions,
    rediscoveries,
    evolutionTimeline,
    preferences,
  } = bundle;

  if (!preferences.personalizedDiscoveriesEnabled) {
    return (
      <section
        data-testid="taste-overview-paused"
        className="border border-current/15 p-6 space-y-3"
      >
        <p className="text-[10px] font-mono uppercase tracking-[0.2em] opacity-60">
          Personalized discoveries paused
        </p>
        <h3 className="text-lg font-serif">
          Mimi is not inferring patterns from your archive right now.
        </h3>
        <p className="text-xs leading-relaxed opacity-75 max-w-xl">
          You can still inspect and curate your Taste Graph manually, or re-enable personalized observations anytime in the Boundaries &amp; Settings tab.
        </p>
        <button
          type="button"
          onClick={onOpenGraphView}
          className="inline-flex items-center gap-2 px-3 py-1.5 border border-current/30 hover:border-current text-xs font-mono uppercase tracking-[0.14em]"
        >
          <Network size={12} />
          <span>Open interactive graph</span>
        </button>
      </section>
    );
  }

  return (
    <div className="space-y-10" data-testid="taste-editorial-overview">
      {/* 1. Signature (confirmed only) */}
      <section aria-labelledby="taste-section-signature">
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-current/20">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-[0.2em] opacity-55">
              01 · Confirmed identity
            </p>
            <h3 id="taste-section-signature" className="mt-1 text-xl font-serif">
              Signature
            </h3>
          </div>
          <span className="text-[10px] font-mono uppercase tracking-[0.14em] opacity-55">
            Only preferences you explicitly confirmed
          </span>
        </div>

        <div className="mt-4">
          {confirmedSignatures.length === 0 ? (
            <p className="text-xs opacity-65 leading-relaxed">
              Nothing has been promoted to your personal signature yet. Emerging observations stay scoped to their project until you choose &ldquo;This feels like me&rdquo;.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {confirmedSignatures.map((sig) => (
                <article key={sig.id} className="border border-current/15 p-4 flex flex-col justify-between">
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <h4 className="text-base font-serif">{sig.correctedLabel || sig.label}</h4>
                      <span className="text-[10px] font-mono uppercase tracking-[0.14em] opacity-60">
                        Confirmed by you
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs opacity-80 leading-relaxed">
                      {sig.correctedSummary || sig.summary}
                    </p>
                  </div>
                  <div className="mt-3 pt-2.5 border-t border-current/10 flex items-center gap-4 text-[10px] font-mono uppercase tracking-[0.14em]">
                    <button
                      type="button"
                      onClick={() => onExploreInScry(sig)}
                      className="inline-flex items-center gap-1.5 opacity-80 hover:opacity-100"
                    >
                      <Compass size={11} />
                      <span>Explore in Scry</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onInspectEvidence(sig)}
                      className="inline-flex items-center gap-1.5 opacity-65 hover:opacity-100"
                    >
                      <Eye size={11} />
                      <span>Why this?</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 2. Emerging */}
      <section aria-labelledby="taste-section-emerging">
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-current/20">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-[0.2em] opacity-55">
              02 · Recent accumulation
            </p>
            <h3 id="taste-section-emerging" className="mt-1 text-xl font-serif">
              Emerging
            </h3>
          </div>
          <span className="text-[10px] font-mono uppercase tracking-[0.14em] opacity-55">
            Project-scoped until confirmed
          </span>
        </div>
        <div className="mt-4">
          <EmergingMotifs
            observations={emergingObservations}
            maxVisible={3}
            onExploreInScry={onExploreInScry}
            onInspectEvidence={onInspectEvidence}
            onFeedback={onFeedback}
          />
        </div>
      </section>

      {/* 3. In tension */}
      <section aria-labelledby="taste-section-tension">
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-current/20">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-[0.2em] opacity-55">
              03 · Productive contrast
            </p>
            <h3 id="taste-section-tension" className="mt-1 text-xl font-serif">
              In tension
            </h3>
          </div>
          <span className="text-[10px] font-mono uppercase tracking-[0.14em] opacity-55">
            Paired evidence across opposing registers
          </span>
        </div>
        <div className="mt-4">
          <TasteTensions
            tensions={tensions}
            onExploreInScry={onExploreInScry}
            onInspectEvidence={onInspectEvidence}
            onFeedback={onFeedback}
          />
        </div>
      </section>

      {/* 4. Rediscover */}
      <section aria-labelledby="taste-section-rediscover">
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-current/20">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-[0.2em] opacity-55">
              04 · Dormant archive threads
            </p>
            <h3 id="taste-section-rediscover" className="mt-1 text-xl font-serif">
              Rediscover
            </h3>
          </div>
        </div>
        <div className="mt-4">
          {rediscoveries.length === 0 ? (
            <p className="text-xs opacity-65 leading-relaxed">
              No older dormant references currently intersect your active inquiry.
            </p>
          ) : (
            <div className="divide-y divide-current/10 border-y border-current/15">
              {rediscoveries.map((obs) => (
                <article key={obs.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-serif">{obs.correctedLabel || obs.label}</h4>
                    <p className="mt-1 text-xs opacity-75">{obs.correctedSummary || obs.summary}</p>
                  </div>
                  <div className="flex items-center gap-3 text-[10px] font-mono uppercase tracking-[0.14em] shrink-0">
                    <button
                      type="button"
                      onClick={() => onExploreInScry(obs)}
                      className="px-2.5 py-1 border border-current/25 hover:border-current"
                    >
                      Explore in Scry
                    </button>
                    <button
                      type="button"
                      onClick={() => onInspectEvidence(obs)}
                      className="opacity-70 hover:opacity-100 underline-offset-4 hover:underline"
                    >
                      Why this?
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 5. Evolution (Earlier -> Recently -> Emerging) */}
      <section aria-labelledby="taste-section-evolution">
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-current/20">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-[0.2em] opacity-55">
              05 · Temporal movement
            </p>
            <h3 id="taste-section-evolution" className="mt-1 text-xl font-serif">
              Evolution
            </h3>
          </div>
          <span className="text-[10px] font-mono uppercase tracking-[0.14em] opacity-55">
            Project explorations stay distinct from personal taste
          </span>
        </div>

        <div className="mt-4">
          {!evolutionTimeline.hasSufficientHistory ? (
            <p className="text-xs opacity-65 leading-relaxed">
              Your evolution timeline will appear once references span earlier and recent creative windows.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4" data-testid="taste-evolution-timeline">
              {[
                { label: 'Earlier', items: evolutionTimeline.earlier },
                { label: 'Recently', items: evolutionTimeline.recently },
                { label: 'Emerging', items: evolutionTimeline.emerging },
              ].map((col, idx) => (
                <div key={col.label} className="border border-current/15 p-4">
                  <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.16em] opacity-60 pb-2 border-b border-current/10">
                    <span>{col.label}</span>
                    {idx < 2 && <ArrowRight size={11} className="hidden md:inline opacity-50" />}
                  </div>
                  {col.items.length === 0 ? (
                    <p className="mt-3 text-xs opacity-55">Quiet window</p>
                  ) : (
                    <ul className="mt-3 space-y-2.5 text-xs">
                      {col.items.map((entry) => (
                        <li key={entry.canonicalKey} className="flex items-baseline justify-between gap-2">
                          <span className="font-medium">{entry.label}</span>
                          <span className="text-[10px] font-mono uppercase tracking-[0.12em] opacity-55 shrink-0">
                            {entry.scope === 'personal' ? 'Personal' : 'Project'}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

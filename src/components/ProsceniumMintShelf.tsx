import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Plus, ShieldCheck } from 'lucide-react';
import type { MimiMintPublicEditionView } from '../types/mimiMint';
import { fetchPublicMintEditions } from '../services/mimiMintClient';

interface ProsceniumMintShelfProps {
  onOpenProposeMint?: () => void;
  onUseInStudio?: (editionId: string, componentRevision: string) => void;
}

export const ProsceniumMintShelf: React.FC<ProsceniumMintShelfProps> = ({
  onOpenProposeMint,
  onUseInStudio,
}) => {
  const [editions, setEditions] = useState<MimiMintPublicEditionView[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = () => {
      void fetchPublicMintEditions()
        .then((rows) => {
          if (active) setEditions(rows);
        })
        .catch(() => {
          if (active) setEditions([]);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    };
    load();
    const onRefresh = () => load();
    window.addEventListener('mimi:mint-edition-issued', onRefresh);
    return () => {
      active = false;
      window.removeEventListener('mimi:mint-edition-issued', onRefresh);
    };
  }, []);

  const handleOpenEdition = (slug: string) => {
    if (typeof window === 'undefined') return;
    window.history.pushState({}, '', `/editions/${encodeURIComponent(slug)}`);
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  const handleUseInStudio = (edition: MimiMintPublicEditionView) => {
    if (onUseInStudio) {
      onUseInStudio(edition.editionId, edition.componentRevision);
      return;
    }
    if (typeof window !== 'undefined') {
      window.history.pushState(
        {},
        '',
        `/?chamber=studio&mintEdition=${encodeURIComponent(edition.editionId)}&componentRev=${encodeURIComponent(edition.componentRevision)}`
      );
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  };

  const handlePropose = () => {
    if (onOpenProposeMint) {
      onOpenProposeMint();
      return;
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('mimi:open-propose-mint'));
    }
  };

  return (
    <section
      data-testid="proscenium-mint-shelf"
      className="border-t border-b border-nous-border py-8 space-y-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-[#0D7A53] dark:text-emerald-300">
            <ShieldCheck size={12} />
            <span>Mimi Mint Pilot · Public Allowlisted Editions</span>
          </div>
          <h3 className="font-serif italic text-2xl sm:text-3xl text-nous-text tracking-tight">
            Licensed Components for Studio &amp; Foundry
          </h3>
          <p className="font-serif text-sm text-nous-subtle leading-relaxed">
            Discover approved visual frames and motifs published without revealing private Doll
            Passport portraits. Subscribers compose without per-asset checkout.
          </p>
        </div>

        <button
          type="button"
          data-testid="proscenium-propose-mint-btn"
          onClick={handlePropose}
          className="px-4 py-2 border border-nous-text bg-nous-base hover:bg-nous-text hover:text-nous-base text-nous-text font-mono text-[10px] uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Plus size={12} />
          <span>Propose a Mint</span>
        </button>
      </div>

      {loading ? (
        <div className="font-mono text-[11px] text-nous-subtle py-4">
          Loading published creator editions…
        </div>
      ) : editions.length === 0 ? (
        <div className="font-serif italic text-sm text-nous-subtle py-4 border-t border-nous-border/60">
          No public editions listed yet. Issue a free isolated component to seed the catalog.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {editions.map((edition) => (
            <article
              key={edition.editionId}
              data-testid={`mint-shelf-card-${edition.slug}`}
              className="border border-nous-border bg-nous-panel/40 flex flex-col justify-between"
            >
              <button
                type="button"
                onClick={() => handleOpenEdition(edition.slug)}
                className="block w-full bg-[#F7F4ED] border-b border-nous-border p-4 cursor-pointer text-left hover:opacity-95 transition-opacity"
              >
                <div className="aspect-[4/5] max-h-[260px] mx-auto flex items-center justify-center overflow-hidden">
                  <img
                    src={edition.approvedPreviewDataUri}
                    alt={`${edition.editionLabel} approved preview`}
                    className="w-full h-full object-contain"
                  />
                </div>
              </button>

              <div className="p-4 space-y-3">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.12em] text-nous-subtle">
                    <span className="truncate">{edition.componentLabel}</span>
                    <span className="tabular-nums shrink-0">{edition.componentRevision}</span>
                  </div>
                  <h4 className="font-serif text-lg text-nous-text leading-snug">
                    {edition.editionLabel}
                  </h4>
                  <p className="font-sans text-xs text-nous-subtle truncate">
                    {edition.creatorCredit}
                  </p>
                </div>

                <div className="pt-2 border-t border-nous-border/60 flex items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-[0.1em]">
                  <span className="text-[#0D7A53] dark:text-emerald-300">
                    {edition.subscriberIncluded ? 'Subscriber Included' : 'Restricted'}
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleOpenEdition(edition.slug)}
                      className="text-nous-subtle hover:text-nous-text underline underline-offset-4 cursor-pointer"
                    >
                      Edition Page
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUseInStudio(edition)}
                      className="text-nous-text hover:text-[#0D7A53] inline-flex items-center gap-0.5 cursor-pointer"
                    >
                      <span>Use in Studio</span>
                      <ArrowUpRight size={11} />
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
};

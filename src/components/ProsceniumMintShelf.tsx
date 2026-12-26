import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Plus } from 'lucide-react';
const MintProvenanceInspector = lazy(() =>
  import('./MintProvenanceInspector').then((m) => ({ default: m.MintProvenanceInspector }))
);
import {
  MIMI_MINT_LAUNCH_CATEGORIES,
  type MimiMintCategory,
  type MimiMintPublicEditionView,
} from '../types/mimiMint';
import { fetchPublicMintEditions } from '../services/mimiMintClient';

interface ProsceniumMintShelfProps {
  onOpenProposeMint?: () => void;
  onUseInStudio?: (editionId: string, componentRevision: string) => void;
}

const LAUNCH_FILTERS = MIMI_MINT_LAUNCH_CATEGORIES.filter((c) => c.launchDefault);

export const ProsceniumMintShelf: React.FC<ProsceniumMintShelfProps> = ({
  onOpenProposeMint,
  onUseInStudio,
}) => {
  const [editions, setEditions] = useState<MimiMintPublicEditionView[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<'all' | MimiMintCategory>('all');
  const [showGuide, setShowGuide] = useState(false);
  const [showVerify, setShowVerify] = useState(false);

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

  const visibleEditions = useMemo(() => {
    if (activeCategory === 'all') return editions;
    return editions.filter(
      (ed) => ed.category === activeCategory || ed.componentType === activeCategory
    );
  }, [activeCategory, editions]);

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
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#0D7A53] dark:text-emerald-300">
            Mints
          </p>
          <h3 className="font-serif italic text-2xl sm:text-3xl text-nous-text tracking-tight">
            A little something for your next creation.
          </h3>
          <p className="font-serif text-sm text-nous-subtle leading-relaxed">
            Small pieces creators share so others can compose with them — frames, ribbons,
            botanical drawings, and authorized characters. Keep your original; earn when your
            work travels.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowVerify((v) => !v)}
            className="px-3.5 py-2 border border-nous-border text-nous-subtle hover:text-nous-text hover:border-nous-text font-mono text-[10px] uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap"
          >
            {showVerify ? 'Hide Inspector' : 'Verify a Mint'}
          </button>
          <button
            type="button"
            onClick={() => setShowGuide((v) => !v)}
            className="px-3.5 py-2 border border-nous-border text-nous-subtle hover:text-nous-text hover:border-nous-text font-mono text-[10px] uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap"
          >
            {showGuide ? 'Hide Guide' : 'How it works'}
          </button>
          <button
            type="button"
            data-testid="proscenium-propose-mint-btn"
            onClick={handlePropose}
            className="px-4 py-2 border border-nous-text bg-nous-base hover:bg-nous-text hover:text-nous-base text-nous-text font-mono text-[10px] uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus size={12} />
            <span>Submit a Mint</span>
          </button>
        </div>
      </div>

      {showVerify && (
        <Suspense
          fallback={
            <div className="font-mono text-[11px] text-nous-subtle py-3">
              Loading provenance inspector…
            </div>
          }
        >
          <MintProvenanceInspector />
        </Suspense>
      )}

      {showGuide && (
        <div className="grid sm:grid-cols-3 gap-5 border-t border-b border-nous-border/70 py-5 text-sm">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#0D7A53]">
              I. Bring a piece
            </p>
            <p className="font-serif text-nous-subtle mt-1">
              Submit something you made — as small as a cameo frame or a ribbon. Submission is
              free and your original stays yours.
            </p>
          </div>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#0D7A53]">
              II. Choose permissions
            </p>
            <p className="font-serif text-nous-subtle mt-1">
              Decide whether subscribers may use it, whether to offer a commercial license at
              your own price, and keep optional rights turned off.
            </p>
          </div>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#0D7A53]">
              III. Keep your credit
            </p>
            <p className="font-serif text-nous-subtle mt-1">
              Every approved SVG carries embedded Mimi provenance linking back to your edition
              and its authorized lineage.
            </p>
          </div>
        </div>
      )}

      {/* Launch Category Filter Strip */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-nous-border/60 pb-2.5">
        <button
          type="button"
          onClick={() => setActiveCategory('all')}
          className={`font-mono text-[10px] uppercase tracking-[0.14em] cursor-pointer transition-colors ${
            activeCategory === 'all'
              ? 'text-[#0D7A53] underline underline-offset-4'
              : 'text-nous-subtle hover:text-nous-text'
          }`}
        >
          All
        </button>
        {LAUNCH_FILTERS.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setActiveCategory(cat.id)}
            className={`font-mono text-[10px] uppercase tracking-[0.14em] cursor-pointer transition-colors ${
              activeCategory === cat.id
                ? 'text-[#0D7A53] underline underline-offset-4'
                : 'text-nous-subtle hover:text-nous-text'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="font-mono text-[11px] text-nous-subtle py-4">
          Loading Mints…
        </div>
      ) : visibleEditions.length === 0 ? (
        <div className="font-serif italic text-sm text-nous-subtle py-4">
          No Mints in this category yet. Submit a piece to place it on the shelf.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleEditions.map((edition) => (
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
                  {edition.approvedPreviewDataUri?.trim() ? (
                    <img
                      src={edition.approvedPreviewDataUri.trim()}
                      alt={`${edition.editionLabel} preview`}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-nous-subtle px-3 text-center">
                      {edition.editionLabel}
                    </span>
                  )}
                </div>
              </button>

              <div className="p-4 space-y-3">
                <div className="space-y-1">
                  <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-nous-subtle truncate">
                    {edition.mintKind || 'object'} · {edition.category || edition.componentLabel}
                  </div>
                  <h4 className="font-serif text-lg text-nous-text leading-snug">
                    {edition.editionLabel}
                  </h4>
                  <p className="font-sans text-xs text-nous-subtle truncate">
                    {edition.creatorCredit}
                  </p>
                </div>

                <div className="pt-2 border-t border-nous-border/60 flex items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-[0.1em]">
                  <span className="text-[#0D7A53] dark:text-emerald-300 tabular-nums">
                    {typeof edition.directLicensePriceMinor === 'number'
                      ? `$${(edition.directLicensePriceMinor / 100).toFixed(2)} license`
                      : edition.subscriberIncluded
                        ? 'Subscriber Included'
                        : 'View Terms'}
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleOpenEdition(edition.slug)}
                      className="text-nous-subtle hover:text-nous-text underline underline-offset-4 cursor-pointer"
                    >
                      Edition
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

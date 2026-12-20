import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  ExternalLink,
  Link2,
  Loader2,
  Plus,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { EditReport, ZineLinkedEditCard } from '../types';
import type { EditObject } from '../utils/editIntelligenceDesk';
import { fetchAuthoredCollection } from '../services/collectionPersistence';
import { fetchCompleteSemioticSlips } from '../services/semioticSlips';
import {
  buildEditObjectFromSemioticSlip,
  compileEditObjectToZineCard,
  compileProductMentionToZineCard,
  sanitizeCardExternalUrl,
} from '../utils/editZineBridge';

interface ZineLinkedEditCardsSectionProps {
  cards: ZineLinkedEditCard[];
  variant?: 'zine' | 'monograph';
  uid?: string;
  canManage?: boolean;
  onAttachCards?: (
    cards: ZineLinkedEditCard[],
    options: { syncPrimaryTouchpointObject: boolean }
  ) => void;
  onRemoveCard?: (cardId: string) => void;
  onOpenTheEdit?: () => void;
}

export const ZineLinkedEditCardsSection: React.FC<ZineLinkedEditCardsSectionProps> = ({
  cards,
  variant = 'zine',
  uid = 'ghost_user',
  canManage = false,
  onAttachCards,
  onRemoveCard,
  onOpenTheEdit,
}) => {
  const isMonograph = variant === 'monograph';
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [isLoadingSources, setIsLoadingSources] = useState(false);
  const [candidateCards, setCandidateCards] = useState<ZineLinkedEditCard[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [kindFilter, setKindFilter] = useState<'all' | 'commerce' | 'touchpoint'>('all');
  const [syncPrimaryTouchpoint, setSyncPrimaryTouchpoint] = useState(false);

  const loadEditCandidates = useCallback(async () => {
    setIsLoadingSources(true);
    try {
      const [editObjects, editReports, savedSlips] = await Promise.all([
        fetchAuthoredCollection<EditObject>(uid, 'editObjects').catch(() => []),
        fetchAuthoredCollection<EditReport>(uid, 'editReports').catch(() => []),
        fetchCompleteSemioticSlips(uid).catch(() => []),
      ]);

      const byId = new Map<string, ZineLinkedEditCard>();

      // 1. Saved Edit report commerce/product cards
      for (const report of editReports) {
        for (const mention of report.productMentions || []) {
          const card = compileProductMentionToZineCard(mention, {
            editId: report.id,
            editTitle: report.title,
          });
          byId.set(card.id, card);
        }
      }

      // 2. Accessioned Edit objects
      for (const obj of editObjects) {
        const card = compileEditObjectToZineCard(obj, {
          editTitle: obj.provenance?.collection || 'The Edit',
        });
        if (!byId.has(card.id)) byId.set(card.id, card);
      }

      // 3. Saved Semiotic Touchpoint Slips
      for (const slip of savedSlips.filter((s) => s.status !== 'archived')) {
        const asObj = buildEditObjectFromSemioticSlip(slip);
        const card = compileEditObjectToZineCard(asObj, {
          editTitle: 'Semiotic Touchpoints',
        });
        if (!byId.has(card.id)) byId.set(card.id, card);
      }

      setCandidateCards(Array.from(byId.values()));
    } finally {
      setIsLoadingSources(false);
    }
  }, [uid]);

  useEffect(() => {
    if (isPickerOpen) {
      void loadEditCandidates();
    }
  }, [isPickerOpen, loadEditCandidates]);

  const linkedIdSet = useMemo(() => new Set(cards.map((c) => c.id)), [cards]);

  const filteredCandidates = useMemo(() => {
    if (kindFilter === 'all') return candidateCards;
    return candidateCards.filter((c) => c.cardKind === kindFilter);
  }, [candidateCards, kindFilter]);

  const toggleCandidate = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleConfirmAttach = () => {
    if (!onAttachCards || selectedIds.length === 0) return;
    const chosen = candidateCards.filter((c) => selectedIds.includes(c.id));
    if (chosen.length === 0) return;
    onAttachCards(chosen, { syncPrimaryTouchpointObject: syncPrimaryTouchpoint });
    setSelectedIds([]);
    setIsPickerOpen(false);
  };

  // In read-only monograph view or non-author view with zero cards, stay completely silent
  if (cards.length === 0 && (!canManage || isMonograph)) {
    return null;
  }

  return (
    <section
      data-testid="zine-linked-edit-cards-section"
      aria-label="Linked Touchpoint and Commerce Cards from The Edit"
      className={
        isMonograph
          ? 'py-8 border-y border-[#D8D3CA] space-y-6'
          : 'py-8 border-t border-nous-border/70 space-y-6'
      }
    >
      {/* Editorial Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <div
            className={`flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] font-semibold ${
              isMonograph ? 'text-[#0D7A53]' : 'text-[#0D7A53] dark:text-[#109E6C]'
            }`}
          >
            <span>The Edit · Compiled Cards</span>
            {cards.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {cards.length} {cards.length === 1 ? 'Card Linked' : 'Cards Linked'}
                </span>
              </>
            )}
          </div>
          <h3
            className={`font-serif italic text-2xl sm:text-[26px] leading-snug ${
              isMonograph ? 'text-[#141413]' : 'text-nous-text'
            }`}
          >
            {cards.length > 0
              ? 'Touchpoint & Commerce Cards in This Issue'
              : 'Link Touchpoint or Commerce Cards from The Edit'}
          </h3>
          {cards.length === 0 && canManage && (
            <p className="font-sans text-xs text-nous-subtle max-w-2xl leading-relaxed">
              Attach compiled commerce dossiers, wardrobe pieces, or saved semiotic touchpoint
              cards from The Edit directly into this Zine and its published monograph view.
            </p>
          )}
        </div>

        {canManage && !isMonograph && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="zine-open-edit-card-picker-btn"
              onClick={() => setIsPickerOpen((prev) => !prev)}
              className="h-9 px-3.5 rounded-xl bg-nous-text text-nous-base hover:opacity-90 font-sans text-xs font-medium inline-flex items-center gap-1.5 transition-opacity cursor-pointer whitespace-nowrap"
            >
              {isPickerOpen ? <X size={13} /> : <Plus size={13} />}
              <span>{isPickerOpen ? 'Close Picker' : 'Link from The Edit'}</span>
            </button>
            {onOpenTheEdit && (
              <button
                type="button"
                onClick={onOpenTheEdit}
                className="h-9 px-3.5 rounded-xl border border-nous-border hover:border-nous-text font-sans text-xs font-medium text-nous-text inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Link2 size={13} />
                <span>Open The Edit</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Inline Picker Drawer (Author Mode) */}
      {canManage && !isMonograph && isPickerOpen && (
        <div
          data-testid="zine-edit-card-picker"
          className="rounded-2xl border border-nous-border bg-nous-base/50 p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Filter Edit cards"
              className="inline-flex items-center gap-1 p-1 rounded-xl border border-nous-border bg-nous-surface"
            >
              {(
                [
                  { id: 'all', label: `All (${candidateCards.length})` },
                  {
                    id: 'commerce',
                    label: `Commerce (${candidateCards.filter((c) => c.cardKind === 'commerce').length})`,
                  },
                  {
                    id: 'touchpoint',
                    label: `Touchpoints (${candidateCards.filter((c) => c.cardKind === 'touchpoint').length})`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={kindFilter === tab.id}
                  onClick={() => setKindFilter(tab.id)}
                  className={`h-7 px-3 rounded-lg font-sans text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    kindFilter === tab.id
                      ? 'bg-nous-text text-nous-base'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <label className="inline-flex items-center gap-2 font-sans text-xs text-nous-subtle cursor-pointer">
              <input
                type="checkbox"
                checked={syncPrimaryTouchpoint}
                onChange={(e) => setSyncPrimaryTouchpoint(e.target.checked)}
                className="accent-[#0D7A53]"
              />
              <span>Also update Yellow Touchpoint Object slot</span>
            </label>
          </div>

          {isLoadingSources ? (
            <div className="py-8 flex items-center justify-center gap-2 text-xs text-nous-subtle">
              <Loader2 size={14} className="animate-spin" />
              <span>Loading compiled cards from The Edit…</span>
            </div>
          ) : filteredCandidates.length === 0 ? (
            <p className="py-6 text-center text-xs text-nous-subtle">
              No matching cards found in The Edit yet. Stage objects or touchpoint slips in The Edit first.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[300px] overflow-y-auto pr-1">
              {filteredCandidates.map((cand) => {
                const isSelected = selectedIds.includes(cand.id);
                const alreadyLinked = linkedIdSet.has(cand.id);
                return (
                  <button
                    key={cand.id}
                    type="button"
                    data-testid={`zine-picker-candidate-${cand.id}`}
                    onClick={() => toggleCandidate(cand.id)}
                    className={`text-left p-3 rounded-xl border transition-colors flex items-start gap-3 cursor-pointer ${
                      isSelected
                        ? 'border-nous-text bg-nous-surface'
                        : 'border-nous-border/80 bg-nous-surface/60 hover:border-nous-subtle'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                        isSelected
                          ? 'bg-nous-text border-nous-text text-nous-base'
                          : 'border-nous-border bg-nous-paper text-transparent'
                      }`}
                    >
                      <Check size={11} />
                    </span>
                    {cand.imageUrl && (
                      <img
                        src={cand.imageUrl}
                        alt={cand.title}
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 rounded-lg object-cover border border-nous-border/70 shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="font-serif italic text-sm text-nous-text leading-snug truncate">
                        {cand.title}
                      </div>
                      <div className="font-mono text-[10px] text-nous-subtle truncate">
                        {cand.cardKind === 'commerce' ? 'Commerce' : 'Touchpoint'} ·{' '}
                        {cand.brandOrMaker}
                        {cand.price ? ` · $${cand.price}` : ''}
                        {alreadyLinked ? ' · Linked' : ''}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <div className="pt-2 border-t border-nous-border/60 flex items-center justify-between gap-3">
            <span className="font-mono text-[10.5px] text-nous-subtle tabular-nums">
              {selectedIds.length} {selectedIds.length === 1 ? 'card' : 'cards'} selected
            </span>
            <button
              type="button"
              data-testid="zine-confirm-attach-edit-cards-btn"
              onClick={handleConfirmAttach}
              disabled={selectedIds.length === 0}
              className="h-9 px-4 rounded-xl bg-[#0D7A53] text-white hover:opacity-90 disabled:opacity-50 font-sans text-xs font-medium inline-flex items-center gap-1.5 transition-opacity cursor-pointer whitespace-nowrap"
            >
              <Link2 size={13} />
              <span>Attach to Zine</span>
            </button>
          </div>
        </div>
      )}

      {/* Linked Cards Editorial Grid */}
      {cards.length > 0 && (
        <div
          className={`grid gap-4 ${
            cards.length === 1 ? 'grid-cols-1 max-w-2xl' : 'grid-cols-1 md:grid-cols-2'
          }`}
        >
          {cards.map((card) => {
            const safeUrl = sanitizeCardExternalUrl(card.merchantUrl);
            const isCommerce = card.cardKind === 'commerce';
            return (
              <article
                key={card.id}
                data-testid={`zine-linked-edit-card-${card.id}`}
                className={`rounded-2xl border p-4 sm:p-5 flex flex-col justify-between gap-4 transition-colors ${
                  isMonograph
                    ? 'border-[#D8D3CA] bg-white'
                    : 'border-nous-border bg-nous-surface/90'
                }`}
              >
                <div className="flex items-start gap-4">
                  {card.imageUrl && (
                    <div
                      className={`w-20 h-24 rounded-xl overflow-hidden border shrink-0 ${
                        isMonograph
                          ? 'border-[#E5E0D8] bg-[#F7F4EE]'
                          : 'border-nous-border bg-nous-base'
                      }`}
                    >
                      <img
                        src={card.imageUrl}
                        alt={card.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                  )}

                  <div className="min-w-0 flex-1 space-y-1.5">
                    {/* Quiet unboxed metadata line */}
                    <div
                      className={`flex flex-wrap items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] ${
                        isMonograph ? 'text-[#6E6A63]' : 'text-nous-subtle'
                      }`}
                    >
                      <span
                        className={`font-semibold ${
                          isCommerce
                            ? isMonograph
                              ? 'text-[#0D7A53]'
                              : 'text-[#0D7A53] dark:text-[#109E6C]'
                            : ''
                        }`}
                      >
                        {isCommerce ? 'Commerce Card' : 'Touchpoint Card'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{card.brandOrMaker}</span>
                      {card.starTag && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{card.starTag}</span>
                        </>
                      )}
                    </div>

                    <h4
                      className={`font-serif italic text-lg sm:text-xl leading-snug ${
                        isMonograph ? 'text-[#141413]' : 'text-nous-text'
                      }`}
                    >
                      {card.title}
                    </h4>

                    {(card.materials || card.category) && (
                      <p
                        className={`font-mono text-[10.5px] leading-snug ${
                          isMonograph ? 'text-[#524E48]' : 'text-nous-subtle'
                        }`}
                      >
                        {[card.category, card.materials].filter(Boolean).join(' · ')}
                      </p>
                    )}

                    {card.summary && (
                      <p
                        className={`font-sans text-xs leading-relaxed line-clamp-3 pt-0.5 ${
                          isMonograph ? 'text-[#3E3B36]' : 'text-nous-text/85'
                        }`}
                      >
                        {card.summary}
                      </p>
                    )}
                  </div>
                </div>

                {/* Economics & Outbound Link Footer */}
                <div
                  className={`pt-3 border-t flex flex-wrap items-center justify-between gap-2.5 ${
                    isMonograph ? 'border-[#E5E0D8]' : 'border-nous-border/70'
                  }`}
                >
                  <div
                    className={`font-mono text-[11px] tabular-nums flex flex-wrap items-center gap-2 ${
                      isMonograph ? 'text-[#524E48]' : 'text-nous-subtle'
                    }`}
                  >
                    {typeof card.price === 'number' && card.price > 0 && (
                      <span
                        className={`font-semibold ${
                          isMonograph ? 'text-[#141413]' : 'text-nous-text'
                        }`}
                      >
                        ${card.price}
                      </span>
                    )}
                    {typeof card.wearCount === 'number' && card.wearCount > 0 && (
                      <>
                        {typeof card.price === 'number' && card.price > 0 && (
                          <span aria-hidden="true">·</span>
                        )}
                        <span>{card.wearCount} wears</span>
                      </>
                    )}
                    {typeof card.costPerWear === 'number' && card.costPerWear > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>${card.costPerWear}/wear</span>
                      </>
                    )}
                    {card.sourceEditTitle && (
                      <>
                        {(card.price || card.wearCount) && <span aria-hidden="true">·</span>}
                        <span className="truncate max-w-[160px]">{card.sourceEditTitle}</span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    {safeUrl && (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`font-mono text-[10.5px] uppercase tracking-[0.14em] font-semibold inline-flex items-center gap-1 hover:underline underline-offset-4 whitespace-nowrap ${
                          isMonograph
                            ? 'text-[#0D7A53]'
                            : 'text-[#0D7A53] dark:text-[#109E6C]'
                        }`}
                      >
                        <span>
                          {isCommerce && card.merchantName
                            ? `Shop ${card.merchantName}`
                            : 'Open Source'}
                        </span>
                        <ArrowUpRight size={12} />
                      </a>
                    )}

                    {canManage && !isMonograph && onRemoveCard && (
                      <button
                        type="button"
                        data-testid={`zine-unlink-edit-card-${card.id}`}
                        onClick={() => onRemoveCard(card.id)}
                        aria-label={`Unlink ${card.title}`}
                        className="p-1.5 rounded-lg text-nous-subtle hover:text-red-500 transition-colors cursor-pointer"
                        title="Unlink card from this Zine"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>

                {card.affiliateDisclosure && safeUrl && (
                  <p
                    className={`font-sans text-[10.5px] -mt-2 ${
                      isMonograph ? 'text-[#6E6A63]' : 'text-nous-subtle'
                    }`}
                  >
                    {card.affiliateDisclosure}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};

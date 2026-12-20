import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  ExternalLink,
  Link2,
  Loader2,
  Search,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import type { ZineMetadata } from '../types';
import type { EditObject } from '../utils/editIntelligenceDesk';
import {
  compileEditObjectToZineCard,
  mergeLinkedEditCardsIntoZine,
} from '../utils/editZineBridge';
import { saveCompleteIssue } from '../services/workspaceRecords';

interface LinkEditToZineModalProps {
  isOpen: boolean;
  onClose: () => void;
  editId: string;
  editTitle: string;
  objects: EditObject[];
  initialSelectedObjectIds?: string[];
  zines: ZineMetadata[];
  onLinkedSuccess: (result: {
    linkedZineCount: number;
    linkedCardCount: number;
    updatedZines: ZineMetadata[];
  }) => void;
}

export const LinkEditToZineModal: React.FC<LinkEditToZineModalProps> = ({
  isOpen,
  onClose,
  editId,
  editTitle,
  objects,
  initialSelectedObjectIds,
  zines,
  onLinkedSuccess,
}) => {
  const [selectedObjIds, setSelectedObjIds] = useState<string[]>([]);
  const [selectedZineIds, setSelectedZineIds] = useState<string[]>([]);
  const [zineSearch, setZineSearch] = useState('');
  const [syncPrimaryTouchpoint, setSyncPrimaryTouchpoint] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setZineSearch('');
    setSelectedZineIds([]);
    if (initialSelectedObjectIds && initialSelectedObjectIds.length > 0) {
      setSelectedObjIds(initialSelectedObjectIds);
    } else {
      setSelectedObjIds(objects.map((o) => o.id));
    }
  }, [isOpen, initialSelectedObjectIds, objects]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const filteredZines = useMemo(() => {
    const q = zineSearch.trim().toLowerCase();
    const sorted = [...zines].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    if (!q) return sorted;
    return sorted.filter(
      (z) =>
        z.title.toLowerCase().includes(q) ||
        (z.tone || '').toLowerCase().includes(q) ||
        (z.content?.archetype_identity || '').toLowerCase().includes(q)
    );
  }, [zines, zineSearch]);

  const compiledPreviewCards = useMemo(() => {
    const idSet = new Set(selectedObjIds);
    return objects
      .filter((o) => idSet.has(o.id))
      .map((obj) => compileEditObjectToZineCard(obj, { editId, editTitle }));
  }, [objects, selectedObjIds, editId, editTitle]);

  if (!isOpen) return null;

  const toggleObject = (id: string) => {
    setSelectedObjIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleZine = (id: string) => {
    setSelectedZineIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleLinkNow = async () => {
    if (compiledPreviewCards.length === 0) {
      setErrorMsg('Select at least one touchpoint or commerce card to link.');
      return;
    }
    if (selectedZineIds.length === 0) {
      setErrorMsg('Choose at least one Zine to attach these cards to.');
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);
    try {
      const targetZines = zines.filter((z) => selectedZineIds.includes(z.id));
      const updatedList: ZineMetadata[] = [];

      for (const zine of targetZines) {
        const { updatedZine } = mergeLinkedEditCardsIntoZine(zine, compiledPreviewCards, {
          syncPrimaryTouchpointObject: syncPrimaryTouchpoint,
        });
        const saved = await saveCompleteIssue(updatedZine);
        updatedList.push(saved);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('mimi:zine-updated', { detail: { zine: saved } })
          );
        }
      }

      onLinkedSuccess({
        linkedZineCount: updatedList.length,
        linkedCardCount: compiledPreviewCards.length,
        updatedZines: updatedList,
      });
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not save linked cards to the selected Zine.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      data-testid="link-edit-to-zine-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="link-edit-to-zine-heading"
        className="w-full max-w-4xl max-h-[88vh] bg-nous-surface border border-nous-border rounded-2xl shadow-2xl flex flex-col overflow-hidden text-nous-text"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-nous-border flex items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-[#0D7A53] dark:text-emerald-400 font-semibold">
              The Edit · Zine Binding Desk
            </p>
            <h2
              id="link-edit-to-zine-heading"
              className="font-serif italic text-2xl sm:text-3xl text-nous-text leading-tight"
            >
              Link Touchpoint &amp; Commerce Cards to Zines
            </h2>
            <p className="font-sans text-xs text-nous-subtle leading-relaxed">
              Attach compiled cards from <span className="text-nous-text font-medium">{editTitle}</span>{' '}
              directly into one or more of your Zines. Linked cards appear inside the Zine and its published monograph view.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close link to zine dialog"
            className="p-2 rounded-lg text-nous-subtle hover:text-nous-text hover:bg-nous-base transition-colors cursor-pointer shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Two-Column Body: Cards to Compile (Left) + Target Zines (Right) */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-nous-border">
          {/* Left: Select Cards (5 cols) */}
          <div className="md:col-span-5 p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle">
                01. Cards to Compile ({selectedObjIds.length}/{objects.length})
              </span>
              <button
                type="button"
                onClick={() =>
                  setSelectedObjIds((prev) =>
                    prev.length === objects.length ? [] : objects.map((o) => o.id)
                  )
                }
                className="font-sans text-[11px] text-nous-subtle hover:text-nous-text underline underline-offset-4 cursor-pointer"
              >
                {selectedObjIds.length === objects.length ? 'Clear all' : 'Select all'}
              </button>
            </div>

            {objects.length === 0 ? (
              <p className="font-sans text-xs text-nous-subtle py-6 text-center">
                No cards are staged in this Edit yet.
              </p>
            ) : (
              <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                {objects.map((obj) => {
                  const isChecked = selectedObjIds.includes(obj.id);
                  const card = compileEditObjectToZineCard(obj, { editId, editTitle });
                  return (
                    <button
                      key={obj.id}
                      type="button"
                      data-testid={`link-modal-card-${obj.id}`}
                      onClick={() => toggleObject(obj.id)}
                      className={`w-full text-left p-3 rounded-xl border transition-colors flex items-start gap-3 cursor-pointer ${
                        isChecked
                          ? 'border-nous-text bg-nous-base/80'
                          : 'border-nous-border/80 bg-nous-surface hover:border-nous-subtle'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                          isChecked
                            ? 'bg-nous-text border-nous-text text-nous-base'
                            : 'border-nous-border bg-nous-paper text-transparent'
                        }`}
                      >
                        <Check size={11} />
                      </span>
                      {obj.mediaUrl && (
                        <img
                          src={obj.mediaUrl}
                          alt={obj.title}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-lg object-cover border border-nous-border/70 shrink-0"
                        />
                      )}
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="font-serif italic text-sm text-nous-text leading-snug truncate">
                          {card.title}
                        </div>
                        <div className="font-mono text-[10px] text-nous-subtle truncate">
                          {card.cardKind === 'commerce' ? 'Commerce Card' : 'Touchpoint Card'} ·{' '}
                          {card.brandOrMaker}
                          {card.price ? ` · $${card.price}` : ''}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Optional Semiotic Touchpoint Slot Sync */}
            <label className="flex items-start gap-2.5 pt-3 border-t border-nous-border/70 cursor-pointer">
              <input
                type="checkbox"
                checked={syncPrimaryTouchpoint}
                onChange={(e) => setSyncPrimaryTouchpoint(e.target.checked)}
                className="mt-0.5 accent-[#0D7A53]"
              />
              <span className="font-sans text-xs text-nous-subtle leading-relaxed">
                Also bind the primary card into each Zine’s{' '}
                <span className="text-nous-text font-medium">Yellow Semiotic Touchpoint</span>{' '}
                object slot (keeps link, price, and photo synced).
              </span>
            </label>
          </div>

          {/* Right: Target Zines (7 cols) */}
          <div className="md:col-span-7 p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle">
                02. Target Zines ({selectedZineIds.length} Selected)
              </span>
              <div className="relative w-full sm:w-56">
                <Search
                  size={13}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-nous-subtle"
                />
                <input
                  type="text"
                  value={zineSearch}
                  onChange={(e) => setZineSearch(e.target.value)}
                  placeholder="Filter your Zines…"
                  className="w-full h-8 pl-8 pr-3 rounded-lg border border-nous-border bg-nous-base text-xs text-nous-text focus:outline-none focus:border-nous-text"
                />
              </div>
            </div>

            {filteredZines.length === 0 ? (
              <div className="py-10 px-4 text-center rounded-xl border border-dashed border-nous-border space-y-2">
                <BookOpen size={22} className="mx-auto text-nous-subtle" />
                <p className="font-serif italic text-base text-nous-text">
                  No matching Zines found in your archive.
                </p>
                <p className="font-sans text-xs text-nous-subtle max-w-sm mx-auto">
                  Create or save a Zine in Studio first, or click “Stage in Studio to Publish” to start a new edition from this Edit.
                </p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                {filteredZines.map((zine) => {
                  const isSelected = selectedZineIds.includes(zine.id);
                  const existingCount = zine.content?.linkedEditCards?.length || 0;
                  const coverUrl =
                    zine.coverImageUrl ||
                    zine.content?.coverMediaUrl ||
                    zine.content?.pages?.[0]?.originalMediaUrl;

                  return (
                    <button
                      key={zine.id}
                      type="button"
                      data-testid={`link-modal-zine-${zine.id}`}
                      onClick={() => toggleZine(zine.id)}
                      className={`w-full text-left p-3 rounded-xl border transition-colors flex items-center gap-3.5 cursor-pointer ${
                        isSelected
                          ? 'border-[#0D7A53] bg-[#0D7A53]/8'
                          : 'border-nous-border/80 bg-nous-surface hover:border-nous-subtle'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                          isSelected
                            ? 'bg-[#0D7A53] border-[#0D7A53] text-white'
                            : 'border-nous-border bg-nous-paper text-transparent'
                        }`}
                      >
                        <Check size={11} />
                      </span>
                      <div className="w-11 h-14 rounded-md overflow-hidden border border-nous-border/70 bg-nous-base shrink-0 flex items-center justify-center">
                        {coverUrl ? (
                          <img
                            src={coverUrl}
                            alt={zine.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <BookOpen size={15} className="text-nous-subtle" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="font-serif italic text-base text-nous-text leading-snug truncate">
                          {zine.title}
                        </div>
                        <div className="font-mono text-[10px] text-nous-subtle flex flex-wrap items-center gap-1.5">
                          <span>{zine.tone || 'Editorial'}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {existingCount} linked {existingCount === 1 ? 'card' : 'cards'}
                          </span>
                          {(zine.publishedUrl || zine.slug) && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#0D7A53] dark:text-emerald-400">
                                Published
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-nous-border bg-nous-base/40 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-sans text-nous-subtle min-w-0">
            {errorMsg ? (
              <span role="alert" className="text-amber-700 dark:text-amber-300 font-medium">
                {errorMsg}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5">
                <ShoppingBag size={13} className="text-[#0D7A53] dark:text-emerald-400 shrink-0" />
                <span>
                  {compiledPreviewCards.filter((c) => c.cardKind === 'commerce').length} commerce ·{' '}
                  {compiledPreviewCards.filter((c) => c.cardKind === 'touchpoint').length} touchpoint{' '}
                  {compiledPreviewCards.length === 1 ? 'card' : 'cards'} ready
                </span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-xl border border-nous-border text-xs font-sans text-nous-subtle hover:text-nous-text transition-colors cursor-pointer whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="button"
              data-testid="confirm-link-edit-to-zine-btn"
              onClick={() => void handleLinkNow()}
              disabled={isSaving || compiledPreviewCards.length === 0 || selectedZineIds.length === 0}
              className="h-9 px-4 rounded-xl bg-nous-text text-nous-base hover:opacity-90 disabled:opacity-50 font-sans text-xs font-medium inline-flex items-center gap-1.5 transition-opacity cursor-pointer whitespace-nowrap"
            >
              {isSaving ? <Loader2 size={13} className="animate-spin" /> : <Link2 size={13} />}
              <span>
                {isSaving
                  ? 'Linking…'
                  : `Link to ${selectedZineIds.length || ''} ${
                      selectedZineIds.length === 1 ? 'Zine' : 'Zines'
                    }`.trim()}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

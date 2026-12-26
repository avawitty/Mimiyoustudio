import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ExternalLink, Plus, Sparkles, X } from 'lucide-react';
import type {
  MimiMintCompositionIngredient,
  MimiMintPublicEditionView,
} from '../types/mimiMint';
import {
  fetchPublicMintEdition,
  fetchPublicMintEditions,
} from '../services/mimiMintClient';

function editionToIngredient(ed: MimiMintPublicEditionView): MimiMintCompositionIngredient {
  return {
    assetUrn: ed.assetUrn || `mimi:${ed.mintKind || 'object'}:${ed.slug}`,
    editionId: ed.editionId,
    editionLabel: ed.editionLabel,
    componentId: ed.componentId,
    componentRevision: ed.componentRevision,
    creatorHandle: ed.creatorHandle,
    creatorCredit: ed.creatorCredit,
    role: ed.mintKind === 'character' ? 'Featured character' : ed.category || 'Component',
    mintKind: ed.mintKind,
    approvedByteDigest: ed.approvedByteDigest,
  };
}

interface StudioMintBarProps {
  attached: MimiMintCompositionIngredient[];
  onChange: (next: MimiMintCompositionIngredient[]) => void;
}

export const StudioMintBar: React.FC<StudioMintBarProps> = ({ attached, onChange }) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [catalog, setCatalog] = useState<MimiMintPublicEditionView[]>([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [stageNotice, setStageNotice] = useState<string | null>(null);

  const stageByEditionId = useCallback(
    async (editionId: string) => {
      if (!editionId) return;
      try {
        const view = await fetchPublicMintEdition(editionId);
        if (!view) return;
        const nextItem = editionToIngredient(view);
        onChange(
          attached.some((row) => row.editionId === view.editionId)
            ? attached
            : [...attached, nextItem]
        );
        setStageNotice(`Attached Mint: ${view.editionLabel}`);
        window.setTimeout(() => setStageNotice(null), 3200);
      } catch {
        // Non-blocking handoff
      }
    },
    [attached, onChange]
  );

  // Auto-load from URL query param (?mintEdition=...) and sessionStorage handoff on mount
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let targetId = '';
    try {
      const params = new URLSearchParams(window.location.search);
      const fromUrl = params.get('mintEdition')?.trim();
      if (fromUrl) {
        targetId = fromUrl;
        params.delete('mintEdition');
        params.delete('componentRev');
        const nextQs = params.toString();
        window.history.replaceState(
          {},
          '',
          `${window.location.pathname}${nextQs ? `?${nextQs}` : ''}${window.location.hash}`
        );
      }
    } catch {}

    if (!targetId) {
      try {
        const raw = window.sessionStorage.getItem('mimi_active_mint_selection');
        if (raw) {
          window.sessionStorage.removeItem('mimi_active_mint_selection');
          const parsed = JSON.parse(raw) as { editionId?: string };
          if (parsed?.editionId) targetId = parsed.editionId;
        }
      } catch {}
    }

    if (targetId) {
      void stageByEditionId(targetId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Listen for live custom events when a user clicks Use in Studio from an open modal
  useEffect(() => {
    const onSelect = (ev: Event) => {
      const detail = (ev as CustomEvent<{ editionId?: string }>).detail;
      if (detail?.editionId) void stageByEditionId(detail.editionId);
    };
    window.addEventListener('mimi:mint-edition-selected', onSelect);
    return () => window.removeEventListener('mimi:mint-edition-selected', onSelect);
  }, [stageByEditionId]);

  const openPicker = () => {
    setDrawerOpen(true);
    if (catalog.length === 0) {
      setLoading(true);
      void fetchPublicMintEditions()
        .then((rows) => setCatalog(rows))
        .catch(() => setCatalog([]))
        .finally(() => setLoading(false));
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return catalog;
    return catalog.filter(
      (ed) =>
        ed.editionLabel.toLowerCase().includes(q) ||
        ed.creatorCredit.toLowerCase().includes(q) ||
        (ed.category || '').toLowerCase().includes(q) ||
        (ed.mintKind || '').toLowerCase().includes(q)
    );
  }, [catalog, query]);

  const toggleEdition = (ed: MimiMintPublicEditionView) => {
    const exists = attached.some((row) => row.editionId === ed.editionId);
    if (exists) {
      onChange(attached.filter((row) => row.editionId !== ed.editionId));
    } else {
      onChange([...attached, editionToIngredient(ed)]);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 min-w-0">
          <button
            type="button"
            data-testid="studio-open-mint-picker-btn"
            onClick={openPicker}
            className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#0D7A53] dark:text-emerald-300 hover:underline cursor-pointer"
          >
            <Plus size={11} />
            <span>Attach a Mint</span>
          </button>

          {attached.map((item) => (
            <span
              key={item.editionId}
              className="inline-flex items-center gap-1.5 font-mono text-[10px] text-nous-text border-b border-[#0D7A53]/40 pb-0.5"
            >
              <Sparkles size={10} className="text-[#0D7A53] shrink-0" />
              <span className="truncate max-w-[180px]">{item.editionLabel}</span>
              <span className="text-nous-subtle">· @{item.creatorHandle}</span>
              <button
                type="button"
                aria-label={`Remove ${item.editionLabel}`}
                onClick={() =>
                  onChange(attached.filter((row) => row.editionId !== item.editionId))
                }
                className="text-nous-subtle hover:text-[#9E2A2B] cursor-pointer"
              >
                <X size={11} />
              </button>
            </span>
          ))}
        </div>

        {stageNotice && (
          <span className="font-mono text-[10px] text-[#0D7A53]">{stageNotice}</span>
        )}
      </div>

      {drawerOpen && (
        <div
          role="dialog"
          aria-label="Choose a Mint from the Tin"
          className="border border-nous-border bg-[#FAF8F5] dark:bg-[#18181B] text-nous-text p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-3 border-b border-nous-border pb-2.5">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#0D7A53]">
                Studio Mint Tin
              </p>
              <p className="font-serif italic text-base leading-snug">
                Attached Mints record credit and lineage when you compose.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close Mint picker"
              className="p-1 text-nous-subtle hover:text-nous-text cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>

          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by name, creator, or category…"
            className="w-full px-3 py-1.5 border border-nous-border bg-nous-base text-xs focus:border-[#0D7A53] focus:outline-none"
          />

          {loading ? (
            <p className="font-mono text-[11px] text-nous-subtle py-3">Loading Mints…</p>
          ) : filtered.length === 0 ? (
            <p className="font-serif italic text-xs text-nous-subtle py-3">
              No matching Mints in circulation yet.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-72 overflow-y-auto pr-1">
              {filtered.map((ed) => {
                const isSelected = attached.some((row) => row.editionId === ed.editionId);
                return (
                  <div
                    key={ed.editionId}
                    className={`border p-2.5 flex gap-2.5 items-center transition-colors ${
                      isSelected
                        ? 'border-[#0D7A53] bg-[#F2F7F4] dark:bg-emerald-950/25'
                        : 'border-nous-border bg-nous-base/60'
                    }`}
                  >
                    {ed.approvedPreviewDataUri?.trim() ? (
                      <img
                        src={ed.approvedPreviewDataUri.trim()}
                        alt={ed.editionLabel}
                        className="w-12 h-14 object-contain bg-[#F7F4ED] border border-nous-border shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-14 bg-[#F7F4ED] border border-nous-border shrink-0 flex items-center justify-center font-mono text-[9px] text-nous-subtle uppercase">
                        Mint
                      </div>
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="font-serif text-sm leading-tight truncate">{ed.editionLabel}</p>
                      <p className="font-mono text-[10px] text-nous-subtle truncate">
                        @{ed.creatorHandle} · {ed.mintKind || 'object'}
                      </p>
                      <div className="flex items-center gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() => toggleEdition(ed)}
                          className={`font-mono text-[10px] uppercase tracking-[0.1em] cursor-pointer ${
                            isSelected ? 'text-[#0D7A53] font-medium' : 'text-nous-text hover:text-[#0D7A53]'
                          }`}
                        >
                          {isSelected ? 'Attached' : 'Attach'}
                        </button>
                        <a
                          href={ed.canonicalEditionPath || `/editions/${encodeURIComponent(ed.slug)}`}
                          className="font-mono text-[10px] text-nous-subtle hover:text-nous-text inline-flex items-center gap-0.5"
                        >
                          View <ExternalLink size={9} />
                        </a>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

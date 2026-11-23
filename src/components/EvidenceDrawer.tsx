import React from 'react';
import { X, ExternalLink, ShieldCheck, Tag } from 'lucide-react';

export interface EvidenceItem {
  id: string;
  title: string;
  category?: string;
  description?: string;
  imageUrl?: string;
  notes?: string;
  sourceUri?: string;
  sourceType?: 'wardrobe' | 'look' | 'specimen' | 'zine' | 'custom';
  starTag?: string;
  brandOrMaker?: string;
  wearCount?: number;
  purchasePrice?: number;
  fiber?: string;
  weight?: string;
  season?: string;
  care?: string;
  silhouette?: string;
  condition?: string;
  status?: 'owned' | 'considering' | 'borrowed' | 'loaned' | 'gifted' | 'archived' | 'wishlist';
  provenancePhotos?: Array<{ role: string; url: string; label?: string }>;
}

interface EvidenceDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: EvidenceItem[];
  highlightedId?: string | null;
}

export const EvidenceDrawer: React.FC<EvidenceDrawerProps> = ({
  isOpen,
  onClose,
  items,
  highlightedId,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        className="w-full max-w-md h-full bg-nous-surface border-l border-nous-border shadow-2xl flex flex-col p-6 overflow-hidden"
        role="dialog"
        aria-label="Source Evidence Drawer"
      >
        <div className="flex items-center justify-between pb-4 border-b border-nous-border">
          <div>
            <span className="font-mono text-xs uppercase tracking-wider text-[#109E6C] font-semibold">
              Provenance Ledger
            </span>
            <h2 className="text-xl font-serif italic text-nous-text">Source Evidence</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-nous-subtle hover:text-nous-text hover:bg-nous-base rounded-md transition-colors cursor-pointer"
            aria-label="Close evidence drawer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-4 space-y-4">
          {items.length === 0 ? (
            <div className="text-center py-12 text-nous-subtle text-sm">
              No evidence artifacts linked to this reading.
            </div>
          ) : (
            items.map((item, idx) => {
              const isHighlighted = highlightedId === item.id;
              const cpw =
                item.purchasePrice && item.purchasePrice > 0
                  ? Math.round(item.purchasePrice / Math.max(1, item.wearCount || 1))
                  : null;
              return (
                <div
                  key={item.id || idx}
                  className={`p-4 rounded-xl border transition-all ${
                    isHighlighted
                      ? 'border-[#109E6C] bg-[#109E6C]/5 shadow-sm ring-1 ring-[#109E6C]/30'
                      : 'border-nous-border bg-nous-base/50 hover:border-nous-subtle'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span className="font-mono text-xs text-nous-subtle">
                      REF-0{idx + 1} · {item.starTag || item.id}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[#109E6C]">
                      <ShieldCheck size={12} />
                      {item.sourceType ? item.sourceType.toUpperCase() : 'VERIFIED'}
                    </span>
                  </div>

                  {item.imageUrl && (
                    <div className="mb-3 rounded-lg overflow-hidden border border-nous-border/60 bg-black/5 aspect-4/3 flex items-center justify-center">
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                    </div>
                  )}

                  {item.provenancePhotos && item.provenancePhotos.length > 1 && (
                    <div className="grid grid-cols-4 gap-1.5 mb-3">
                      {item.provenancePhotos.slice(0, 4).map((photo, pIdx) => (
                        <div
                          key={pIdx}
                          className="aspect-square rounded border border-nous-border overflow-hidden bg-nous-surface relative"
                          title={photo.label || photo.role}
                        >
                          <img
                            src={photo.url}
                            alt={photo.role}
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute bottom-0 inset-x-0 bg-black/65 text-white font-mono text-[7px] uppercase text-center py-0.5 truncate">
                            {photo.role}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <h3 className="font-serif italic text-base font-medium text-nous-text mb-1">
                    {item.title}
                  </h3>

                  {item.category && (
                    <div className="flex items-center gap-1.5 text-xs text-nous-subtle mb-2">
                      <Tag size={12} />
                      <span>{item.category}</span>
                    </div>
                  )}

                  {(typeof item.wearCount === 'number' || cpw || item.fiber || item.weight) && (
                    <div className="flex flex-wrap gap-1.5 mb-2.5">
                      {typeof item.wearCount === 'number' && (
                        <span className="px-2 py-0.5 rounded bg-nous-surface border border-nous-border font-mono text-[9.5px] text-nous-text">
                          {item.wearCount} Wears
                        </span>
                      )}
                      {cpw !== null && (
                        <span className="px-2 py-0.5 rounded bg-[#109E6C]/10 border border-[#109E6C]/30 font-mono text-[9.5px] text-[#0D7A53] font-semibold">
                          ${cpw}/wear
                        </span>
                      )}
                      {item.fiber && (
                        <span className="px-2 py-0.5 rounded bg-nous-surface border border-nous-border font-mono text-[9.5px] text-nous-subtle">
                          {item.fiber}
                        </span>
                      )}
                      {item.weight && (
                        <span className="px-2 py-0.5 rounded bg-nous-surface border border-nous-border font-mono text-[9.5px] text-nous-subtle">
                          {item.weight}
                        </span>
                      )}
                    </div>
                  )}

                  {item.description && (
                    <p className="text-xs text-nous-text/80 leading-relaxed mb-2">
                      {item.description}
                    </p>
                  )}

                  {item.notes && (
                    <p className="text-[11px] font-mono text-nous-subtle bg-nous-surface p-2 rounded border border-nous-border">
                      Notes: {item.notes}
                    </p>
                  )}

                  {item.sourceUri && (
                    <a
                      href={item.sourceUri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-[#109E6C] hover:underline mt-2"
                    >
                      <span>Original Link</span>
                      <ExternalLink size={11} />
                    </a>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="pt-4 border-t border-nous-border flex items-center justify-between text-xs text-nous-subtle">
          <span>{items.length} artifacts in active source pack</span>
          <span className="font-mono">SOVEREIGN ARCHIVE</span>
        </div>
      </div>
    </div>
  );
};

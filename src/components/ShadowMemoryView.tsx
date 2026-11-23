import React, { useState, useEffect } from 'react';
import { Archive, Bookmark, Compass, ExternalLink, Network, Pin, Sparkles, Trash2, X } from 'lucide-react';
import { ViewMode } from './NavigationMenu';

interface ShadowMemoryViewProps {
  onExploreInScry?: (query: string) => void;
  onSelectView?: (view: ViewMode) => void;
}

export const ShadowMemoryView: React.FC<ShadowMemoryViewProps> = ({
  onExploreInScry,
  onSelectView,
}) => {
  const [pinnedItems, setPinnedItems] = useState<string[]>([]);
  const [pocketItems, setPocketItems] = useState<any[]>([]);
  const [scryFindings, setScryFindings] = useState<any[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      // Load pinned preferences
      const pins: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('mimi_pinned_') && localStorage.getItem(key) === 'true') {
          pins.push(key.replace('mimi_pinned_', ''));
        }
      }
      setPinnedItems(pins);

      // Load Pocket items
      const pocket = JSON.parse(localStorage.getItem('mimi_local_pocket_v3') || '[]');
      setPocketItems(pocket);

      // Load Scry findings
      let scry: any[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('mimi_scry_findings_v3_')) {
          const val = JSON.parse(localStorage.getItem(key) || '[]');
          if (Array.isArray(val)) scry = [...scry, ...val];
        }
      }
      setScryFindings(scry);
    } catch (err) {
      console.warn('Shadow memory hydration error:', err);
    }
  }, []);

  const handleUnpin = (id: string) => {
    localStorage.removeItem(`mimi_pinned_${id}`);
    setPinnedItems((prev) => prev.filter((p) => p !== id));
    setStatusMessage(`Unpinned "${id}" from Shadow Memory.`);
  };

  const handleClearArchive = () => {
    localStorage.removeItem('mimi_local_pocket_v3');
    setPocketItems([]);
    setStatusMessage('Cleared local Pocket archive.');
  };

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 md:px-12 py-6 sm:py-10 space-y-8 sm:space-y-12">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-nous-border pb-6">
        <div className="space-y-2 min-w-0">
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-[#E6F7F0] text-[#0D7A53] border border-[#109E6C]/30 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] flex items-center gap-1.5">
              <span>🕸️</span>
              <span>SHADOW MEMORY · SPIDER WEB ARCHIVE & ACCOUNT-BOUND DATA</span>
            </span>
          </div>
          <h1 className="font-serif italic text-4xl sm:text-6xl text-nous-text tracking-tight flex items-center gap-3">
            <span>Shadow Memory</span>
            <span className="text-2xl opacity-80">🕸️</span>
          </h1>
          <p className="font-sans text-xs text-nous-subtle max-w-2xl leading-relaxed">
            Your decentralized substrate memory. Inspect account-bound data, pinned dashboard shortcuts, dormant scry findings, and preserved archive records woven across sessions.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#0D7A53] bg-[#E6F7F0] dark:bg-zinc-800 px-3.5 py-1.5 rounded-full border border-[#109E6C]/30">
            {pinnedItems.length} PINS · {pocketItems.length} POCKET · {scryFindings.length} SCRY
          </span>
        </div>
      </header>

      {statusMessage && (
        <div
          role="status"
          className="px-5 py-3.5 rounded-2xl bg-[#E6F7F0] border border-[#109E6C]/40 text-[#0D7A53] font-sans text-xs flex items-center justify-between gap-4"
        >
          <span>{statusMessage}</span>
          <button type="button" onClick={() => setStatusMessage(null)}>
            <X size={14} />
          </button>
        </div>
      )}

      {/* Spider Web Decorative Matrix & Pinned Shortcuts */}
      <section className="porcelain-card rounded-3xl p-6 sm:p-8 space-y-6 relative overflow-hidden border border-[#109E6C]/30 bg-gradient-to-br from-[#FBF9F5] via-[#F7F4EE] to-[#E6F7F0]/30 dark:from-zinc-900 dark:to-zinc-950">
        <div className="absolute top-3 right-4 text-3xl opacity-20 select-none pointer-events-none">
          🕸️🕷️🕸️
        </div>

        <div className="space-y-1">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-[#0D7A53]">
            SPIDER WEB MATRIX // PINNED DASHBOARD PREFERENCES ({pinnedItems.length})
          </span>
          <p className="font-serif italic text-sm text-nous-subtle">
            Shortcuts and chambers anchored to your active navigation dashboard.
          </p>
        </div>

        {pinnedItems.length === 0 ? (
          <div className="p-8 rounded-2xl bg-white/60 dark:bg-zinc-800/50 border border-dashed border-nous-border text-center space-y-2">
            <span className="text-2xl">🕸️</span>
            <p className="font-serif italic text-sm text-nous-subtle">
              No pinned preferences found. Right-click or click [⋯] on any command result to pin chambers here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {pinnedItems.map((pinId) => (
              <div
                key={pinId}
                className="p-4 rounded-2xl bg-white dark:bg-zinc-800 border border-nous-border shadow-xs flex items-center justify-between gap-3 group hover:border-[#109E6C] transition-all"
              >
                <div className="min-w-0 flex items-center gap-2.5">
                  <span className="text-base shrink-0">🕸️</span>
                  <div className="min-w-0">
                    <span className="block font-sans text-xs font-semibold uppercase tracking-wider text-nous-text truncate">
                      {pinId.replace('_', ' ')}
                    </span>
                    <span className="block font-mono text-[9px] text-[#0D7A53] uppercase">
                      PINNED DASHBOARD NODE
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {onSelectView && (
                    <button
                      type="button"
                      onClick={() => onSelectView(pinId as ViewMode)}
                      className="p-1.5 rounded-full hover:bg-[#E6F7F0] text-[#0D7A53] transition-colors"
                      title="Jump to chamber"
                    >
                      <ExternalLink size={13} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleUnpin(pinId)}
                    className="p-1.5 rounded-full hover:bg-red-50 text-nous-subtle hover:text-red-600 transition-colors"
                    title="Unpin"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Saved Pocket & Archive Artifacts */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-nous-border pb-3">
          <div className="space-y-0.5">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-nous-subtle">
              ACCOUNT ARCHIVE & POCKET ARTIFACTS ({pocketItems.length})
            </span>
          </div>
          {pocketItems.length > 0 && (
            <button
              type="button"
              onClick={handleClearArchive}
              className="px-3 py-1.5 rounded-full border border-red-200 text-red-600 hover:bg-red-50 font-mono text-[9px] uppercase tracking-wider transition-colors self-start sm:self-auto cursor-pointer flex items-center gap-1.5"
            >
              <Trash2 size={12} />
              <span>Clear Local Archive</span>
            </button>
          )}
        </div>

        {pocketItems.length === 0 ? (
          <div className="porcelain-card rounded-3xl p-8 text-center space-y-2">
            <span className="text-3xl">🕸️</span>
            <p className="font-serif italic text-base text-nous-text">
              Pocket archive is currently pristine and unpopulated.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {pocketItems.map((item, idx) => (
              <div key={item.id || idx} className="porcelain-card rounded-3xl p-5 space-y-4 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-[9px] font-mono uppercase text-nous-subtle">
                    <span>TYPE: {item.type}</span>
                    <span>{new Date(item.savedAt || Date.now()).toLocaleDateString()}</span>
                  </div>
                  <h3 className="font-serif italic text-xl text-nous-text">
                    {item.content?.zineTitle || item.content?.prompt || 'Archival Object'}
                  </h3>
                  <p className="font-sans text-xs text-nous-subtle line-clamp-2">
                    {item.content?.zineArchetype || item.content?.scriptBody || 'Stored in Spider Web memory substrate.'}
                  </p>
                </div>
                {item.content?.imageUrl && (
                  <div className="w-full aspect-[4/3] rounded-2xl overflow-hidden border border-nous-border bg-[#F7F4EE]">
                    <img src={item.content.imageUrl} alt="" className="w-full h-full object-cover" />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Scry Findings Substrate */}
      <section className="space-y-4">
        <div className="border-b border-nous-border pb-3">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-nous-subtle">
            DORMANT SCRY FINDINGS & RESEARCH THREADS ({scryFindings.length})
          </span>
        </div>

        {scryFindings.length === 0 ? (
          <div className="porcelain-card rounded-3xl p-8 text-center space-y-2">
            <span className="text-3xl">🕸️</span>
            <p className="font-serif italic text-base text-nous-text">
              No scry findings cached in shadow memory yet. Run Scry signals to populate the web.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {scryFindings.slice(0, 9).map((f, i) => (
              <div key={f.id || i} className="porcelain-card rounded-2xl p-4 space-y-3 flex flex-col justify-between">
                <div className="space-y-1.5">
                  <span className="font-mono text-[8px] uppercase tracking-wider text-[#0D7A53]">
                    {f.mode} · {f.category}
                  </span>
                  <h4 className="font-serif italic text-lg text-nous-text leading-snug">
                    {f.title}
                  </h4>
                  <p className="font-sans text-xs text-nous-subtle line-clamp-2">
                    {f.retrievedEvidence}
                  </p>
                </div>
                {onExploreInScry && (
                  <button
                    type="button"
                    onClick={() => onExploreInScry(f.title)}
                    className="pt-2 border-t border-nous-border font-mono text-[9px] uppercase tracking-wider text-[#109E6C] hover:underline flex items-center gap-1"
                  >
                    <Compass size={11} />
                    <span>Re-scry lineage</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

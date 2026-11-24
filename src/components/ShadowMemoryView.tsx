import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  Check,
  Compass,
  ExternalLink,
  EyeOff,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { ViewMode } from './NavigationMenu';
import { useUser } from '../contexts/UserContext';
import {
  fetchPocketItems,
  fetchUserZines,
  isCloudUser,
} from '../services/firebase';
import {
  getLocalAnchors,
  getLocalPocket,
  getLocalSavedEdits,
  getLocalScryFindings,
  getLocalWardrobeItems,
  getLocalWorktableDrafts,
  getLocalZines,
  saveLocalAnchors,
} from '../services/localArchive';
import { getUnratifiedLexicon } from '../utils/unratifiedLexicon';
import { getLocalConcordanceMotifs } from '../utils/continuumMotifLineage';
import {
  computeCompositeTasteVector,
  extractScryKeywordTelemetry,
} from '../utils/scryTelemetryAndVectors';
import {
  buildStudioBridgeFromShadowEntry,
  dismissShadowEntryId,
  getDismissedShadowIds,
  queryShadowMemory,
  restoreDismissedShadowIds,
  ShadowMemoryEntry,
  ShadowMemoryKind,
  ShadowMemoryState,
} from '../utils/shadowMemoryEngine';
import { PocketItem, ZineMetadata } from '../types';

interface ShadowMemoryViewProps {
  onExploreInScry?: (query: string) => void;
  onSelectView?: (view: ViewMode) => void;
}

const KIND_TABS: { id: 'all' | ShadowMemoryKind; label: string }[] = [
  { id: 'all', label: 'All Traces' },
  { id: 'scry_finding', label: 'Scry' },
  { id: 'pocket_item', label: 'Pocket' },
  { id: 'zine_draft', label: 'Drafts & Zines' },
  { id: 'material_trace', label: 'Wardrobe & Edits' },
  { id: 'lexicon_motif', label: 'Lexicon & Motifs' },
  { id: 'dormant_motif', label: 'Dormant Motifs' },
];

const STATE_OPTIONS: { id: 'all' | ShadowMemoryState; label: string }[] = [
  { id: 'all', label: 'All States' },
  { id: 'proposed', label: 'Proposed' },
  { id: 'draft', label: 'Drafts' },
  { id: 'dormant', label: 'Dormant' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'archived', label: 'Archived' },
];

const STATE_LABEL: Record<ShadowMemoryState, string> = {
  proposed: 'Proposed',
  draft: 'Draft',
  dormant: 'Dormant',
  rejected: 'Rejected',
  archived: 'Archived',
};

function mergeById<T extends { id: string }>(primary: T[], secondary: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of secondary) {
    if (item?.id) map.set(item.id, item);
  }
  for (const item of primary) {
    if (item?.id) map.set(item.id, item);
  }
  return Array.from(map.values());
}

export const ShadowMemoryView: React.FC<ShadowMemoryViewProps> = ({
  onExploreInScry,
  onSelectView,
}) => {
  const { user, profile } = useUser();
  const uid = user?.uid || profile?.uid || 'ghost_user';

  const [searchQuery, setSearchQuery] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | ShadowMemoryKind>('all');
  const [stateFilter, setStateFilter] = useState<'all' | ShadowMemoryState>('all');
  const [pinnedItems, setPinnedItems] = useState<string[]>([]);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [cloudZines, setCloudZines] = useState<ZineMetadata[]>([]);
  const [cloudPocket, setCloudPocket] = useState<PocketItem[]>([]);
  const [isSyncingCloud, setIsSyncingCloud] = useState(false);
  const [cloudSyncedAt, setCloudSyncedAt] = useState<number | null>(null);
  const [promotedIds, setPromotedIds] = useState<Record<string, boolean>>({});
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const hydratePinnedAndDismissed = useCallback(() => {
    try {
      const pins: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('mimi_pinned_') && localStorage.getItem(key) === 'true') {
          pins.push(key.replace('mimi_pinned_', ''));
        }
      }
      setPinnedItems(pins);
      setDismissedIds(getDismissedShadowIds(uid));
    } catch (err) {
      console.warn('Shadow memory local state hydration error:', err);
    }
  }, [uid]);

  const hydrateCloudRecords = useCallback(async () => {
    if (!isCloudUser(uid)) {
      setCloudZines([]);
      setCloudPocket([]);
      return;
    }
    setIsSyncingCloud(true);
    try {
      const [zinesRes, pocketRes] = await Promise.all([
        fetchUserZines(uid).catch(() => [] as ZineMetadata[]),
        fetchPocketItems(uid).catch(() => [] as PocketItem[]),
      ]);
      setCloudZines(Array.isArray(zinesRes) ? zinesRes : []);
      setCloudPocket(Array.isArray(pocketRes) ? pocketRes : []);
      setCloudSyncedAt(Date.now());
    } catch (err) {
      console.warn('Shadow memory cloud sync skipped:', err);
    } finally {
      setIsSyncingCloud(false);
    }
  }, [uid]);

  useEffect(() => {
    hydratePinnedAndDismissed();
    hydrateCloudRecords();
  }, [hydratePinnedAndDismissed, hydrateCloudRecords, refreshTick]);

  // Compile unified cross-chamber Shadow Memory corpus (Firestore + localArchive)
  const corpus = useMemo(() => {
    const localZines = getLocalZines(uid);
    const localPocket = getLocalPocket(uid);
    const mergedZines = mergeById(cloudZines, localZines);
    const mergedPocket = mergeById(cloudPocket, localPocket);
    const scryFindings = getLocalScryFindings(uid);
    const anchors = getLocalAnchors(uid);
    const drafts = getLocalWorktableDrafts(uid);
    const wardrobeItems = getLocalWardrobeItems(uid);
    const edits = getLocalSavedEdits(uid);
    const lexiconTerms = getUnratifiedLexicon(uid);
    const motifs = getLocalConcordanceMotifs(uid);

    const vectorSummary = computeCompositeTasteVector({
      zines: mergedZines,
      pocket: mergedPocket,
      anchors,
      scryFindings,
      queryInputs: searchQuery ? searchQuery.split('::') : [],
      mode: 'Shadow Memory',
    });

    const keywords = extractScryKeywordTelemetry({
      zines: mergedZines,
      pocket: mergedPocket,
      anchors,
      scryFindings,
      compositeVector: vectorSummary.centroidVector,
    });

    return {
      scryFindings,
      pocketItems: mergedPocket,
      zines: mergedZines,
      drafts,
      wardrobeItems,
      edits,
      anchors,
      lexiconTerms,
      motifs,
      keywords,
      dismissedIds,
    };
  }, [uid, cloudZines, cloudPocket, dismissedIds, refreshTick, searchQuery]);

  const queryResult = useMemo(() => {
    return queryShadowMemory(corpus, {
      query: searchQuery,
      kindFilter,
      stateFilter,
      limit: 48,
    });
  }, [corpus, searchQuery, kindFilter, stateFilter]);

  const handleUnpin = (id: string) => {
    try {
      localStorage.removeItem(`mimi_pinned_${id}`);
    } catch {}
    setPinnedItems((prev) => prev.filter((p) => p !== id));
    setStatusMessage(`Unpinned “${id.replace(/_/g, ' ')}” from navigation shortcuts.`);
  };

  const handlePromoteToAnchor = (entry: ShadowMemoryEntry) => {
    const now = Date.now();
    const existing = getLocalAnchors(uid);
    const alreadyExists = existing.some(
      (a) => a.label.toLowerCase() === entry.title.toLowerCase()
    );
    if (!alreadyExists) {
      saveLocalAnchors(
        [
          {
            id: `anc_shadow_${now}`,
            ownerId: uid,
            createdAt: now,
            updatedAt: now,
            schemaVersion: 1,
            source: 'user_stated',
            approvalState: 'approved',
            visibility: 'private',
            anchorType: 'cultural_reference',
            label: entry.title,
            description: entry.summary,
            linkedZineIds: [],
            linkedAssetIds: [entry.sourceId],
            usageCount: 1,
          },
          ...existing,
        ],
        uid
      );
    }
    setPromotedIds((prev) => ({ ...prev, [entry.id]: true }));
    setRefreshTick((t) => t + 1);
    setStatusMessage(
      alreadyExists
        ? `“${entry.title}” is already active in your Semantic Anchors.`
        : `Promoted “${entry.title}” to an approved Semantic Anchor.`
    );
  };

  const handleSendToStudio = (entry: ShadowMemoryEntry) => {
    const { concordanceRef, promptSeed } = buildStudioBridgeFromShadowEntry(entry);
    try {
      if (concordanceRef) {
        const prev = JSON.parse(
          sessionStorage.getItem('mimi_pending_studio_concordance_refs') || '[]'
        );
        const next = Array.isArray(prev)
          ? [concordanceRef, ...prev.filter((r: any) => r.sourceId !== concordanceRef.sourceId)]
          : [concordanceRef];
        sessionStorage.setItem(
          'mimi_pending_studio_concordance_refs',
          JSON.stringify(next)
        );
      } else {
        localStorage.setItem('mimi_pending_studio_prompt', promptSeed);
      }
    } catch {}

    window.dispatchEvent(
      new CustomEvent('mimi:bridge-to-studio', {
        detail: concordanceRef
          ? { concordanceReferences: [concordanceRef] }
          : { promptText: promptSeed },
      })
    );

    if (onSelectView) {
      onSelectView('studio');
    } else {
      setStatusMessage(
        `Queued “${entry.title}” for Studio (${entry.chamberLabel}).`
      );
    }
  };

  const handleDismiss = (entry: ShadowMemoryEntry) => {
    const next = dismissShadowEntryId(entry.id, uid);
    setDismissedIds(next);
    setStatusMessage(`Dismissed “${entry.title}” from Shadow Memory.`);
  };

  const handleRestoreDismissed = () => {
    const next = restoreDismissedShadowIds(uid);
    setDismissedIds(next);
    setStatusMessage('Restored all dismissed Shadow Memory traces.');
  };

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 md:px-12 py-6 sm:py-10 space-y-8">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-nous-border pb-6">
        <div className="space-y-2 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase tracking-[0.18em] text-[#0D7A53]">
            <span>Shadow Memory</span>
            <span aria-hidden="true">·</span>
            <span className="text-nous-subtle tabular-nums">
              {queryResult.totalCorpusCount} Indexed Traces Across Chambers
            </span>
            {cloudSyncedAt && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-nous-subtle">Cloud Synced</span>
              </>
            )}
          </div>
          <h1 className="font-serif italic text-4xl sm:text-5xl text-nous-text tracking-tight text-balance">
            Shadow Memory
          </h1>
          <p className="font-sans text-sm text-nous-subtle max-w-2xl leading-relaxed">
            Search and recover overlooked material across your account: unpromoted Scry findings, Pocket fragments, unfinished Worktable drafts, archived issues, desired Wardrobe pieces, and unratified Lexicon terms.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {dismissedIds.length > 0 && (
            <button
              type="button"
              onClick={handleRestoreDismissed}
              className="px-4 py-2 rounded-lg border border-nous-border bg-white dark:bg-zinc-900 hover:border-[#109E6C] font-mono text-[10px] uppercase tracking-wider text-nous-text flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw size={12} className="text-[#109E6C]" />
              <span className="tabular-nums">Restore Dismissed ({dismissedIds.length})</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setRefreshTick((t) => t + 1);
              hydrateCloudRecords();
            }}
            disabled={isSyncingCloud}
            className="px-4 py-2 rounded-lg border border-nous-border bg-white dark:bg-zinc-900 hover:border-[#109E6C] font-mono text-[10px] uppercase tracking-wider text-nous-text flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            {isSyncingCloud ? (
              <Loader2 size={12} className="animate-spin text-[#109E6C]" />
            ) : (
              <RefreshCw size={12} className="text-[#109E6C]" />
            )}
            <span>{isSyncingCloud ? 'Syncing...' : 'Refresh Index'}</span>
          </button>
        </div>
      </header>

      {statusMessage && (
        <div
          role="status"
          className="px-4 py-3 rounded-xl bg-[#E6F7F0] dark:bg-emerald-950/50 border border-[#109E6C]/40 text-[#0D7A53] dark:text-emerald-300 font-sans text-xs flex items-center justify-between gap-4"
        >
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            aria-label="Dismiss notification"
            className="p-1 cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Search & Filter Workbench */}
      <section className="rounded-2xl border border-nous-border bg-white dark:bg-[#141413] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1 min-w-0">
            <Search
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-nous-subtle pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Shadow Memory by topic, material, title, or :: terms..."
              aria-label="Search Shadow Memory"
              className="w-full rounded-xl bg-[#FBF9F5] dark:bg-zinc-900 border border-nous-border pl-10 pr-9 py-2.5 font-sans text-sm text-nous-text focus:outline-none focus:border-[#109E6C]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-nous-subtle hover:text-nous-text cursor-pointer"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="shadow-state-filter" className="sr-only">
              Filter by state
            </label>
            <select
              id="shadow-state-filter"
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value as 'all' | ShadowMemoryState)}
              className="rounded-xl bg-[#FBF9F5] dark:bg-zinc-900 border border-nous-border px-3 py-2.5 font-mono text-[11px] text-nous-text focus:outline-none focus:border-[#109E6C] cursor-pointer"
            >
              {STATE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>

            {onExploreInScry && searchQuery.trim() && (
              <button
                type="button"
                onClick={() => onExploreInScry(searchQuery.trim())}
                className="px-4 py-2.5 rounded-xl bg-[#141413] dark:bg-[#109E6C] text-white font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:opacity-90"
              >
                <Compass size={13} />
                <span>Scry Query</span>
              </button>
            )}
          </div>
        </div>

        {/* Source Chamber Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-nous-border/70">
          {KIND_TABS.map((tab) => {
            const active = kindFilter === tab.id;
            const count =
              tab.id === 'all'
                ? queryResult.totalCorpusCount
                : queryResult.countsByKind[tab.id] || 0;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setKindFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg font-mono text-[10px] uppercase tracking-wider transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#109E6C] text-white font-semibold'
                    : 'bg-[#F7F4EE] dark:bg-zinc-900 text-nous-subtle hover:text-nous-text'
                }`}
              >
                <span>{tab.label}</span>
                <span className="ml-1.5 tabular-nums opacity-80">{count}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Ranked Shadow Memory Results */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-nous-border pb-3">
          <div className="space-y-0.5">
            <h2 className="font-serif italic text-2xl text-nous-text">
              {searchQuery.trim()
                ? `Matching Traces for “${searchQuery.trim()}”`
                : 'Active Shadow Traces'}
            </h2>
            <p className="font-mono text-[11px] text-nous-subtle tabular-nums">
              Showing {queryResult.entries.length} of {queryResult.totalCorpusCount} indexed records
              {searchQuery.trim() ? ' · Ranked by keyword overlap and semantic similarity' : ' · Prioritizing unreviewed proposals and drafts'}
            </p>
          </div>
        </div>

        {queryResult.entries.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-nous-border bg-[#FBF9F5] dark:bg-zinc-900/50 p-10 text-center space-y-3">
            <p className="font-serif italic text-xl text-nous-text">
              {searchQuery.trim()
                ? `No Shadow Memory records matched “${searchQuery.trim()}”.`
                : 'No Shadow Memory traces are indexed yet.'}
            </p>
            <p className="font-sans text-xs text-nous-subtle max-w-md mx-auto leading-relaxed">
              {searchQuery.trim()
                ? 'Try broader keywords, clear the chamber filter, or run a fresh Web Archives query in Scry.'
                : 'As you run Scry searches, clip fragments into Pocket, draft prompts on the Worktable, or catalog Wardrobe items, overlooked traces will appear here automatically.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              {searchQuery.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setKindFilter('all');
                    setStateFilter('all');
                  }}
                  className="px-4 py-2 rounded-lg border border-nous-border bg-white dark:bg-zinc-900 font-mono text-[10px] uppercase tracking-wider text-nous-text hover:border-[#109E6C] cursor-pointer"
                >
                  Clear Filters
                </button>
              )}
              {onExploreInScry && (
                <button
                  type="button"
                  onClick={() => onExploreInScry(searchQuery.trim() || 'Material lineage')}
                  className="px-4 py-2 rounded-lg bg-[#141413] dark:bg-[#109E6C] text-white font-mono text-[10px] uppercase tracking-wider cursor-pointer"
                >
                  Explore in Scry
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {queryResult.entries.map((entry) => {
              const isPromoted = Boolean(promotedIds[entry.id]);
              return (
                <article
                  key={entry.id}
                  className="rounded-2xl border border-nous-border bg-white dark:bg-[#141413] p-5 flex flex-col justify-between gap-4 hover:border-[#109E6C]/60 transition-colors"
                >
                  <div className="space-y-3 min-w-0">
                    {/* Clean unboxed metadata header */}
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-nous-subtle">
                      <span className="truncate text-[#0D7A53] dark:text-emerald-400 font-medium">
                        {entry.chamberLabel} · {STATE_LABEL[entry.state]}
                      </span>
                      <span className="tabular-nums shrink-0">
                        {searchQuery.trim()
                          ? `${entry.relevanceScore}% match`
                          : new Date(entry.timestamp || Date.now()).toLocaleDateString()}
                      </span>
                    </div>

                    {entry.imageUrl && (
                      <div className="w-full aspect-[16/9] rounded-xl overflow-hidden border border-nous-border bg-[#F7F4EE] dark:bg-zinc-900">
                        <img
                          src={entry.imageUrl}
                          alt={entry.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}

                    <div className="space-y-1.5 min-w-0">
                      <h3 className="font-serif italic text-xl text-nous-text leading-snug break-words">
                        {entry.title}
                      </h3>
                      <p className="font-sans text-xs text-nous-subtle leading-relaxed line-clamp-3 break-words">
                        {entry.summary}
                      </p>
                    </div>

                    {/* Transparent relevance / provenance explanation */}
                    <div className="pt-2 border-t border-nous-border/70 space-y-1">
                      <p className="font-mono text-[10px] text-nous-text/80 leading-snug">
                        {entry.matchReason}
                      </p>
                      {entry.tags.length > 0 && (
                        <p className="font-mono text-[10px] text-nous-subtle truncate">
                          {entry.tags.slice(0, 4).join(' · ')}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Working Actions */}
                  <div className="pt-3 border-t border-nous-border flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleSendToStudio(entry)}
                        className="px-3 py-1.5 rounded-lg bg-[#141413] dark:bg-[#109E6C] text-white font-mono text-[10px] uppercase tracking-wider flex items-center gap-1 whitespace-nowrap cursor-pointer hover:opacity-90"
                      >
                        <ArrowUpRight size={11} />
                        <span>Studio</span>
                      </button>

                      {onExploreInScry && (
                        <button
                          type="button"
                          onClick={() => onExploreInScry(entry.title)}
                          className="px-2.5 py-1.5 rounded-lg border border-nous-border bg-[#FBF9F5] dark:bg-zinc-900 hover:border-[#109E6C] font-mono text-[10px] uppercase tracking-wider text-nous-text flex items-center gap-1 whitespace-nowrap cursor-pointer"
                        >
                          <Compass size={11} className="text-[#109E6C]" />
                          <span>Scry</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handlePromoteToAnchor(entry)}
                        disabled={isPromoted}
                        className={`px-2.5 py-1.5 rounded-lg border font-mono text-[10px] uppercase tracking-wider flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                          isPromoted
                            ? 'border-[#109E6C] bg-[#E6F7F0] dark:bg-emerald-950/60 text-[#0D7A53] dark:text-emerald-300'
                            : 'border-nous-border bg-white dark:bg-zinc-900 hover:border-[#109E6C] text-nous-text'
                        }`}
                      >
                        {isPromoted ? <Check size={11} /> : <Sparkles size={11} className="text-[#109E6C]" />}
                        <span>{isPromoted ? 'Anchored' : 'Anchor'}</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDismiss(entry)}
                      title="Dismiss from Shadow Memory"
                      aria-label={`Dismiss ${entry.title}`}
                      className="p-1.5 rounded-lg text-nous-subtle hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                    >
                      <EyeOff size={13} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Pinned Chambers Rail */}
      <section className="rounded-2xl border border-nous-border bg-[#FBF9F5] dark:bg-zinc-900/60 p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-nous-border pb-3">
          <div>
            <h2 className="font-serif italic text-xl text-nous-text">
              Pinned Navigation Shortcuts
            </h2>
            <p className="font-mono text-[11px] text-nous-subtle tabular-nums">
              {pinnedItems.length} pinned chamber{pinnedItems.length === 1 ? '' : 's'}
            </p>
          </div>
        </div>

        {pinnedItems.length === 0 ? (
          <p className="font-sans text-xs text-nous-subtle">
            No pinned shortcuts yet. Pin chambers from the navigation menu to keep quick access nodes here.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {pinnedItems.map((pinId) => (
              <div
                key={pinId}
                className="px-4 py-3 rounded-xl bg-white dark:bg-zinc-900 border border-nous-border flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <span className="block font-sans text-xs font-semibold capitalize text-nous-text truncate">
                    {pinId.replace(/_/g, ' ')}
                  </span>
                  <span className="block font-mono text-[10px] text-nous-subtle">
                    Pinned shortcut
                  </span>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {onSelectView && (
                    <button
                      type="button"
                      onClick={() => onSelectView(pinId as ViewMode)}
                      className="p-2 rounded-lg hover:bg-[#E6F7F0] dark:hover:bg-emerald-950/50 text-[#0D7A53] dark:text-emerald-400 cursor-pointer"
                      title="Open chamber"
                      aria-label={`Open ${pinId.replace(/_/g, ' ')}`}
                    >
                      <ExternalLink size={13} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleUnpin(pinId)}
                    className="p-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 text-nous-subtle hover:text-red-600 cursor-pointer"
                    title="Unpin shortcut"
                    aria-label={`Unpin ${pinId.replace(/_/g, ' ')}`}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Compass, Loader2, RefreshCw, Sparkles, Users } from 'lucide-react';
import type { ZineMetadata } from '../types';
import {
  buildArchetypeScrySeedPrompt,
  buildScryArchetypeTrackerReport,
  type ArchetypeTrackerScope,
  type ScryArchetypeEntry,
} from '../utils/scryArchetypeTracker';
import {
  isInteractiveCardClick,
  PorcelainProvenanceDrawer,
  type PorcelainNoteSection,
  type PorcelainProvenanceItem,
} from './PorcelainProvenanceDrawer';

export interface ScryArchetypeTrackerProps {
  personalZines: ZineMetadata[];
  communityZines: ZineMetadata[];
  currentUid?: string | null;
  isLoadingCommunity?: boolean;
  onRefreshCommunity?: () => void;
  onInjectArchetypeVector: (archetypeName: string, mode: 'replace_primary' | 'append_join') => void;
  onSeedStudioFromArchetype?: (promptText: string, archetypeName: string) => void;
}

const SCOPE_OPTIONS: { id: ArchetypeTrackerScope; label: string }[] = [
  { id: 'all', label: 'All Users' },
  { id: 'community', label: 'Community' },
  { id: 'personal', label: 'Your Archive' },
];

export const ScryArchetypeTracker: React.FC<ScryArchetypeTrackerProps> = ({
  personalZines,
  communityZines,
  currentUid,
  isLoadingCommunity = false,
  onRefreshCommunity,
  onInjectArchetypeVector,
  onSeedStudioFromArchetype,
}) => {
  const [scope, setScope] = useState<ArchetypeTrackerScope>('all');
  const [provenanceExpanded, setProvenanceExpanded] = useState(false);
  const [focusedArchetypeId, setFocusedArchetypeId] = useState<string | null>(null);

  const report = useMemo(
    () =>
      buildScryArchetypeTrackerReport({
        personalZines,
        communityZines,
        scope,
        currentUid,
      }),
    [personalZines, communityZines, scope, currentUid]
  );

  const maxCount = useMemo(
    () => Math.max(1, ...report.entries.map((entry) => entry.count)),
    [report.entries]
  );

  const focusedEntry = useMemo(
    () =>
      report.entries.find((e) => e.id === focusedArchetypeId) ||
      report.entries[0] ||
      null,
    [report.entries, focusedArchetypeId]
  );

  const renderCadenceLabel = (cadence: ScryArchetypeEntry['cadence']) => {
    if (cadence === 'trending') return 'Rising';
    if (cadence === 'established') return 'Recurring';
    return 'Emerging';
  };

  const scopeLabel =
    SCOPE_OPTIONS.find((opt) => opt.id === scope)?.label || 'All Users';

  const drawerNotes: PorcelainNoteSection[] = useMemo(() => {
    if (!focusedEntry) {
      return [
        {
          heading: 'Index Status',
          body:
            scope === 'personal'
              ? 'No personal editions have recorded an archetype signature yet. Generate a zine in Studio or switch scope to All Users to inspect circulating lineages.'
              : 'Published editions with archetype metadata are indexed automatically into this circulation ledger.',
        },
      ];
    }
    const recentList =
      focusedEntry.recentTitles.length > 0
        ? `Recent editions carrying this archetype include ${focusedEntry.recentTitles.join(', ')}.`
        : 'Archetype is recorded across editions without public title excerpts.';
    return [
      {
        heading: `Focused Archetype · ${focusedEntry.name}`,
        body: `${focusedEntry.name} accounts for ${focusedEntry.sharePct}% of indexed editions in ${scopeLabel} (${focusedEntry.count} ${focusedEntry.count === 1 ? 'zine' : 'zines'} across ${focusedEntry.userCount} ${focusedEntry.userCount === 1 ? 'curator' : 'curators'}). Dominant tonal register: ${focusedEntry.dominantTone}.`,
      },
      {
        heading: 'Circulation & Archive Notes',
        body: `${recentList} Cadence reads as ${renderCadenceLabel(focusedEntry.cadence).toLowerCase()}${focusedEntry.isUserReceived ? ', and this archetype is present in your personal archive.' : '.'}`,
      },
    ];
  }, [focusedEntry, scope, scopeLabel]);

  const drawerProvenance: PorcelainProvenanceItem[] = useMemo(() => {
    const items: PorcelainProvenanceItem[] = [
      { label: 'Active Scope', value: scopeLabel },
      { label: 'Indexed Editions', value: `${report.totalZinesTracked}` },
      { label: 'Distinct Archetypes', value: `${report.uniqueArchetypes}` },
      {
        label: 'Personal Archive',
        value: `${personalZines.length} ${personalZines.length === 1 ? 'zine' : 'zines'}`,
      },
      {
        label: 'Community Feed',
        value: `${communityZines.length} ${communityZines.length === 1 ? 'zine' : 'zines'}`,
      },
    ];
    if (focusedEntry) {
      items.unshift(
        { label: 'Focused Entry', value: focusedEntry.name, accent: true },
        { label: 'Dominant Tone', value: focusedEntry.dominantTone },
        {
          label: 'Cadence / Share',
          value: `${renderCadenceLabel(focusedEntry.cadence)} · ${focusedEntry.sharePct}%`,
        }
      );
    }
    return items;
  }, [scopeLabel, report.totalZinesTracked, report.uniqueArchetypes, personalZines.length, communityZines.length, focusedEntry]);

  return (
    <section
      data-testid="scry-archetype-tracker"
      data-provenance-card="true"
      onClick={(e) => {
        if (isInteractiveCardClick(e.target)) return;
        setProvenanceExpanded((prev) => !prev);
      }}
      className="porcelain-card rounded-3xl p-5 sm:p-6 space-y-4"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-nous-border pb-3.5">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.18em] text-[#0D7A53]">
            <Sparkles size={13} aria-hidden="true" />
            <span>02. Zine Archetype Tracker</span>
          </div>
          <p className="font-sans text-[11px] text-nous-subtle leading-relaxed">
            Live index of zine archetypes users are receiving across published editions and your
            personal archive. Click any archetype to probe it in{' '}
            <code className="font-mono">INPUT :: INPUT</code>.
          </p>
        </div>

        {onRefreshCommunity && (
          <button
            type="button"
            data-testid="scry-archetype-refresh-btn"
            onClick={onRefreshCommunity}
            disabled={isLoadingCommunity}
            title="Refresh live community zine archetypes"
            className="p-2 rounded-xl border border-nous-border bg-white/80 dark:bg-zinc-900 hover:border-[#109E6C] text-nous-subtle hover:text-nous-text transition-colors cursor-pointer shrink-0 disabled:opacity-50"
          >
            {isLoadingCommunity ? (
              <Loader2 size={13} className="animate-spin text-[#109E6C]" />
            ) : (
              <RefreshCw size={13} />
            )}
          </button>
        )}
      </div>

      {/* Scope Switcher */}
      <div
        role="tablist"
        aria-label="Archetype tracker scope"
        className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#F7F4EE] dark:bg-zinc-800/80 border border-nous-border"
      >
        {SCOPE_OPTIONS.map((tab) => {
          const active = scope === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`scry-archetype-scope-${tab.id}`}
              onClick={() => setScope(tab.id)}
              className={`flex-1 py-1.5 px-2 rounded-lg font-mono text-[9px] uppercase tracking-wider transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-white dark:bg-zinc-900 text-nous-text font-semibold shadow-2xs'
                  : 'text-nous-subtle hover:text-nous-text'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Summary Telemetry Strip */}
      <div className="px-3.5 py-2.5 rounded-2xl bg-[#141413] text-white flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <span className="block font-mono text-[8.5px] uppercase tracking-[0.2em] text-zinc-400">
            Leading Archetype
          </span>
          <span
            data-testid="scry-archetype-leader"
            className="block font-serif italic text-sm sm:text-base text-white truncate"
          >
            {report.topArchetype ? report.topArchetype.name : 'Awaiting editions'}
          </span>
        </div>
        <div className="flex items-center gap-2 font-mono text-[9.5px] text-zinc-300 tabular-nums shrink-0">
          <span>{report.totalZinesTracked} zines</span>
          <span aria-hidden="true" className="text-zinc-600">
            ·
          </span>
          <span>{report.uniqueArchetypes} archetypes</span>
          <span aria-hidden="true" className="text-zinc-600">
            ·
          </span>
          <span className="inline-flex items-center gap-1 text-[#5eead4]">
            <Users size={10} aria-hidden="true" />
            {report.uniqueCurators}
          </span>
        </div>
      </div>

      {/* Ranked Archetype Distribution List */}
      {report.entries.length === 0 ? (
        <div className="p-5 rounded-2xl border border-dashed border-nous-border bg-[#FBF9F5] dark:bg-zinc-800/40 text-center space-y-2">
          <p className="font-serif italic text-sm text-nous-text">
            No zine archetypes recorded in this scope yet.
          </p>
          <p className="font-sans text-xs text-nous-subtle">
            {scope === 'personal'
              ? 'Generate a zine in Studio or switch to All Users to see archetypes circulating across Mimi::you.'
              : 'Published editions with an archetype identity will appear here automatically.'}
          </p>
          {scope !== 'all' && (
            <button
              type="button"
              onClick={() => setScope('all')}
              className="mt-1 px-3 py-1.5 rounded-lg border border-nous-border bg-white dark:bg-zinc-900 hover:border-[#109E6C] font-mono text-[9px] uppercase tracking-wider text-nous-text cursor-pointer"
            >
              View All Users
            </button>
          )}
        </div>
      ) : (
        <div
          data-testid="scry-archetype-list"
          className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1"
        >
          {report.entries.slice(0, 12).map((entry, idx) => {
            const widthPct = Math.max(12, Math.round((entry.count / maxCount) * 100));
            const rankLabel = String(idx + 1).padStart(2, '0');
            const cadenceToneClass =
              entry.cadence === 'trending'
                ? 'text-amber-700 dark:text-amber-400'
                : entry.cadence === 'established'
                ? 'text-[#0D7A53] dark:text-emerald-400'
                : 'text-nous-subtle';
            const barClass =
              idx === 0
                ? 'bg-[#109E6C]'
                : entry.cadence === 'trending'
                ? 'bg-amber-600'
                : 'bg-zinc-600 dark:bg-zinc-400';

            return (
              <div
                key={entry.id}
                data-testid={`scry-archetype-row-${entry.id}`}
                onClick={(e) => {
                  if (isInteractiveCardClick(e.target)) return;
                  e.stopPropagation();
                  setFocusedArchetypeId(entry.id);
                  setProvenanceExpanded(true);
                }}
                className={`p-3 rounded-2xl bg-[#FBF9F5] dark:bg-zinc-800/60 border transition-all space-y-2 cursor-pointer ${
                  focusedEntry?.id === entry.id && provenanceExpanded
                    ? 'border-[#0D7A53] dark:border-emerald-500/70'
                    : 'border-nous-border hover:border-[#109E6C]/60'
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <div className="flex items-baseline gap-2 min-w-0">
                    <span className="font-mono text-[9.5px] text-nous-subtle tabular-nums shrink-0">
                      {rankLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => onInjectArchetypeVector(entry.name, 'replace_primary')}
                      className="font-serif italic text-base text-nous-text hover:text-[#109E6C] text-left truncate cursor-pointer"
                      title={`Set "${entry.name}" as Primary Scry Vector`}
                    >
                      {entry.name}
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 font-mono text-[9px] text-nous-subtle tabular-nums shrink-0">
                    <span className={cadenceToneClass}>{renderCadenceLabel(entry.cadence)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-nous-text font-semibold">
                      {entry.count} {entry.count === 1 ? 'zine' : 'zines'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{entry.sharePct}%</span>
                  </div>
                </div>

                {/* Proportional Bar */}
                <div className="w-full h-1.5 rounded-full bg-zinc-200/75 dark:bg-zinc-700/60 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${barClass}`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>

                {/* Provenance + Curator Count + Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <div className="font-mono text-[9px] text-nous-subtle truncate min-w-0 flex-1">
                    <span className="tabular-nums">
                      {entry.userCount} {entry.userCount === 1 ? 'user' : 'users'}
                    </span>
                    <span aria-hidden="true"> · </span>
                    <span>{entry.dominantTone}</span>
                    {entry.isUserReceived && (
                      <>
                        <span aria-hidden="true"> · </span>
                        <span className="text-[#0D7A53] dark:text-emerald-400 font-semibold">
                          In your archive
                        </span>
                      </>
                    )}
                    {entry.recentTitles.length > 0 && (
                      <>
                        <span aria-hidden="true"> · </span>
                        <span className="italic">{entry.recentTitles[0]}</span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onInjectArchetypeVector(entry.name, 'append_join')}
                      className="px-2 py-0.5 rounded-md bg-[#E6F7F0] hover:bg-[#109E6C] text-[#0D7A53] hover:text-white font-mono text-[8.5px] font-semibold uppercase tracking-wider inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
                    >
                      <Compass size={9} aria-hidden="true" />
                      <span>+ :: Join</span>
                    </button>

                    {onSeedStudioFromArchetype && (
                      <button
                        type="button"
                        onClick={() =>
                          onSeedStudioFromArchetype(
                            buildArchetypeScrySeedPrompt(entry),
                            entry.name
                          )
                        }
                        className="px-2 py-0.5 rounded-md border border-nous-border bg-white dark:bg-zinc-900 hover:border-nous-text font-mono text-[8.5px] uppercase tracking-wider text-nous-text inline-flex items-center gap-0.5 whitespace-nowrap cursor-pointer transition-colors"
                      >
                        <span>Seed</span>
                        <ArrowUpRight size={9} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <PorcelainProvenanceDrawer
        eyebrow="SCRY INDEX · ARCHETYPE PROVENANCE"
        title={focusedEntry ? focusedEntry.name : 'Zine Archetype Tracker'}
        subtitle="Click any archetype row or the card surface to inspect expanded circulation notes and archive provenance."
        expanded={provenanceExpanded}
        onExpandedChange={setProvenanceExpanded}
        notes={drawerNotes}
        provenance={drawerProvenance}
        lineageItems={focusedEntry?.recentTitles || []}
        triggerHint={
          focusedEntry
            ? `${focusedEntry.name} · ${report.totalZinesTracked} indexed`
            : `${report.totalZinesTracked} indexed`
        }
        testIdPrefix="scry-archetype-provenance"
      />
    </section>
  );
};

import React from 'react';
import type { MaterialIndexEntry } from '../types';
import { getIntentMeta, INSTRUMENT_LABELS } from '../utils/materialReferenceResolver';

interface MaterialIndexPanelProps {
  entries: MaterialIndexEntry[];
  mode?: 'creator' | 'public';
  title?: string;
}

const ATTRIBUTION_LABELS: Record<MaterialIndexEntry['attributionState'], string> = {
  selected: 'Selected',
  included_in_model_request: 'Included in brief',
  represented_in_output: 'Represented in edition',
};

export const MaterialIndexPanel: React.FC<MaterialIndexPanelProps> = ({
  entries,
  mode = 'creator',
  title = 'Material Index · Objects in this edition',
}) => {
  if (!Array.isArray(entries) || entries.length === 0) return null;

  const visibleEntries =
    mode === 'public'
      ? entries.filter((e) => e.publicationPermission)
      : entries;

  if (visibleEntries.length === 0) return null;

  const derivedEditTitles = Array.from(
    new Set(visibleEntries.map((e) => e.derivedFromEditTitle).filter(Boolean))
  );

  return (
    <section
      data-testid="zine-material-index"
      aria-label="Material Index"
      className="pt-8 border-t border-nous-border/70 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
        <div className="space-y-1">
          <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#0D7A53] dark:text-emerald-400">
            Editorial Apparatus · Material Index
          </div>
          <h3 className="font-serif italic text-2xl text-nous-text">
            {title}
          </h3>
        </div>
        <div className="font-mono text-[10px] tabular-nums text-nous-subtle">
          {visibleEntries.length} specimen{visibleEntries.length === 1 ? '' : 's'}
          {derivedEditTitles.length > 0 && (
            <> · Curated via {derivedEditTitles.join(', ')}</>
          )}
        </div>
      </div>

      <div className="divide-y divide-nous-border/60 border-y border-nous-border/70">
        {visibleEntries.map((entry) => {
          const intentMeta = getIntentMeta(entry.intent);
          return (
            <div
              key={`${entry.catalogueCode}_${entry.sourceId}`}
              className="py-4 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-4 items-start"
            >
              {/* Catalogue Code & Attribution */}
              <div className="md:col-span-3 space-y-1">
                <div className="font-mono text-xs font-semibold tabular-nums text-[#0D7A53] dark:text-emerald-400">
                  {entry.catalogueCode}
                </div>
                <div className="font-mono text-[10px] text-nous-subtle">
                  {ATTRIBUTION_LABELS[entry.attributionState]}
                </div>
                {mode === 'creator' && (
                  <div className="font-mono text-[9.5px] text-nous-subtle">
                    {entry.publicationPermission ? 'Public-authorized' : 'Private to studio'} · v{entry.sourceVersion}
                  </div>
                )}
              </div>

              {/* Object Identity & Frozen Snapshot */}
              <div className="md:col-span-5 space-y-1">
                <div className="flex items-start gap-3">
                  {entry.publicSafeImageUrl && (
                    <img
                      src={entry.publicSafeImageUrl}
                      alt={entry.title}
                      className="w-11 h-11 object-cover border border-nous-border shrink-0"
                    />
                  )}
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-serif italic text-lg text-nous-text leading-snug">
                      {entry.title}
                    </div>
                    <div className="font-mono text-[10px] text-nous-subtle">
                      {[
                        entry.brandOrMaker,
                        entry.category,
                        entry.materialPassportSnapshot?.materials.slice(0, 2).join(', '),
                        entry.materialPassportSnapshot?.colors.slice(0, 2).join('/'),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                    {entry.derivedFromEditTitle && (
                      <div className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-400">
                        Curatorial Edit: {entry.derivedFromEditTitle}
                      </div>
                    )}
                    {mode === 'creator' && entry.privateUserCommentary && (
                      <p className="text-xs italic text-nous-subtle pt-1">
                        “{entry.privateUserCommentary}”
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Intent & Routed Instruments */}
              <div className="md:col-span-4 space-y-1 md:text-right">
                <div className="font-mono text-[10px] uppercase tracking-wider text-nous-text">
                  {intentMeta.label} · {entry.fidelity}
                </div>
                <div className="font-mono text-[10px] text-nous-subtle leading-relaxed">
                  {entry.instrumentsInfluenced
                    .map((inst) => INSTRUMENT_LABELS[inst])
                    .join(' · ')}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

import React, { useMemo } from 'react';
import { ZineMetadata } from '../types';
import {
  computeDecayFactor,
  createEditorialSvgDataUri,
  normalizeEditorialSentenceCase,
  toEditorialTitleCase,
} from '../utils/zineLogic';
import { DestinationControls } from './DestinationControls';

interface ZineCardProps {
  zine: ZineMetadata;
  onClick: () => void;
  currentUserId?: string;
  isSocialFloor?: boolean;
}

export const ZineCard: React.FC<ZineCardProps> = ({ zine, onClick, currentUserId, isSocialFloor }) => {
  const decayFactor = useMemo(() => computeDecayFactor(zine.timestamp), [zine.timestamp]);

  const coverSrc = useMemo(() => {
    if (zine.coverImageUrl) return zine.coverImageUrl;
    if (zine.content.pages?.[0]?.originalMediaUrl) {
      return zine.content.pages[0].originalMediaUrl;
    }
    return createEditorialSvgDataUri(
      zine.title,
      `Tone ${zine.tone}`,
      '#F4F0EA',
      '#1C1917',
      '#78350F'
    );
  }, [zine]);

  return (
    <article
      className={`group border border-nous-border bg-nous-surface/40 hover:border-nous-text transition-colors ${
        isSocialFloor ? 'w-full max-w-4xl mx-auto p-8 md:p-12' : 'w-full p-6'
      }`}
      style={{
        opacity: 1 - decayFactor * 0.15,
      }}
    >
      <div className="flex items-center justify-between text-xs font-sans text-nous-subtle mb-4">
        <div className="flex items-center gap-2">
          <span className="font-medium text-nous-text">@{zine.userHandle}</span>
          <span aria-hidden="true">·</span>
          <span>{zine.tone}</span>
        </div>
        <span className="font-mono tabular-nums">
          {new Date(zine.timestamp).toLocaleDateString()}
        </span>
      </div>

      <div
        className={`grid gap-6 ${
          isSocialFloor ? 'md:grid-cols-2 items-center' : 'grid-cols-1'
        }`}
      >
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-nous-base border border-nous-border">
          <img
            src={coverSrc}
            alt={zine.title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
          />
          <DestinationControls
            canonicalObjectId={zine.id}
            sourceType="previous_zine"
            sourceChamber="proscenium"
            title={toEditorialTitleCase(zine.title)}
            subtitle={`${zine.tone} · @${zine.userHandle}`}
            summary={zine.content.oracular_mirror}
            imageUrl={coverSrc}
            tags={[zine.tone, zine.content.archetype_identity || ''].filter(Boolean)}
            editionId={zine.id}
            editionTitle={zine.title}
            visibility={isSocialFloor ? 'public' : 'private'}
            publicationAuthorized={Boolean(isSocialFloor)}
            variant="overlay"
            position="top-right"
            size="sm"
            uid={currentUserId}
          />
        </div>

        <div className="flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <p className="font-mono text-xs uppercase tracking-widest text-nous-subtle">
              {zine.content.tombstone?.accession_note || 'ACC. 2026'} ·{' '}
              {zine.content.archetype_identity || 'Archival Study'}
            </p>
            <h3
              className={`font-serif italic text-nous-text leading-tight text-balance ${
                isSocialFloor ? 'text-3xl md:text-5xl' : 'text-2xl'
              }`}
            >
              {toEditorialTitleCase(zine.title)}
            </h3>
            <p className="font-serif text-base text-nous-subtle line-clamp-3 leading-relaxed">
              “{normalizeEditorialSentenceCase(zine.content.oracular_mirror)}”
            </p>
          </div>

          <div className="pt-4 border-t border-nous-border flex items-center justify-between">
            <span className="font-mono text-xs text-nous-subtle tabular-nums">
              {zine.content.pages?.length || 1} Spreads · {zine.likes || 0} Echoes
            </span>
            <button
              type="button"
              onClick={onClick}
              className="px-4 py-2 bg-nous-text text-nous-base font-sans text-xs uppercase tracking-wider hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
            >
              Read Issue
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};

import React, { useMemo } from 'react';
import { ZineMetadata } from '../types';
import {
  computeDecayFactor,
  createEditorialSvgDataUri,
  normalizeEditorialSentenceCase,
  toEditorialTitleCase,
} from '../utils/zineLogic';
import { DestinationControls } from './DestinationControls';
import { LivingMotionCover, isMotionVideoUrl } from './LivingMotionCover';
import { getDirectFallbackMediaUrl, resolveCdnMediaUrl } from '../services/mediaCdn';

interface ZineCardProps {
  zine: ZineMetadata;
  onClick: () => void;
  currentUserId?: string;
  isSocialFloor?: boolean;
}

export const ZineCard: React.FC<ZineCardProps> = ({ zine, onClick, currentUserId, isSocialFloor }) => {
  const decayFactor = useMemo(() => computeDecayFactor(zine.timestamp), [zine.timestamp]);

  const coverSrc = useMemo(() => {
    if (zine.coverImageUrl?.trim()) return zine.coverImageUrl.trim();
    if (zine.content.pages?.[0]?.originalMediaUrl?.trim()) {
      return zine.content.pages[0].originalMediaUrl.trim();
    }
    return createEditorialSvgDataUri(
      zine.title,
      `Tone ${zine.tone}`,
      '#F4F0EA',
      '#1C1917',
      '#78350F'
    );
  }, [zine]);

  const displayCoverSrc = useMemo(
    () =>
      resolveCdnMediaUrl(coverSrc, {
        width: isSocialFloor ? 960 : 640,
        quality: 78,
      }) || coverSrc,
    [coverSrc, isSocialFloor]
  );
  const directCoverFallback = useMemo(() => getDirectFallbackMediaUrl(coverSrc), [coverSrc]);

  return (
    <article
      className={`group rounded-3xl border border-nous-border/85 bg-nous-surface/65 hover:border-nous-text/60 shadow-2xs hover:shadow-sm transition-all duration-200 ${
        isSocialFloor ? 'w-full max-w-4xl mx-auto p-7 sm:p-10 lg:p-12' : 'w-full p-6 lg:p-7'
      }`}
      style={{
        opacity: 1 - decayFactor * 0.15,
      }}
    >
      <div className="flex items-center justify-between text-xs font-sans text-nous-subtle pb-3.5 mb-5 border-b border-nous-border/55">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-medium text-nous-text truncate">@{zine.userHandle}</span>
          <span aria-hidden="true" className="opacity-45">·</span>
          <span className="truncate">{zine.tone}</span>
        </div>
        <span className="font-mono text-[11px] tabular-nums shrink-0">
          {new Date(zine.timestamp).toLocaleDateString()}
        </span>
      </div>

      <div
        className={`grid gap-6 lg:gap-7 ${
          isSocialFloor ? 'md:grid-cols-2 items-center' : 'grid-cols-1'
        }`}
      >
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-nous-base border border-nous-border/80">
          {zine.mediaBindings?.livingCoverEnabled &&
          isMotionVideoUrl(zine.mediaBindings?.trailerOrAudioUrl) ? (
            <LivingMotionCover
              videoUrl={zine.mediaBindings.trailerOrAudioUrl}
              posterUrl={coverSrc}
              alt={zine.title}
              enabled={true}
              compact={true}
              imgClassName="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
            />
          ) : (
            <img
              src={displayCoverSrc}
              alt={zine.title}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={(e) => {
                const img = e.currentTarget;
                if (
                  directCoverFallback &&
                  img.dataset.cdnFallbackApplied !== '1' &&
                  img.src !== directCoverFallback
                ) {
                  img.dataset.cdnFallbackApplied = '1';
                  img.src = directCoverFallback;
                }
              }}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
            />
          )}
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

        <div className="flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-nous-subtle">
              {zine.content.tombstone?.accession_note || 'ACC. 2026'} ·{' '}
              {zine.content.archetype_identity || 'Archival Study'}
            </p>
            <h3
              className={`font-serif italic text-nous-text leading-[1.15] text-balance ${
                isSocialFloor ? 'text-3xl md:text-5xl' : 'text-2xl lg:text-[26px]'
              }`}
            >
              {toEditorialTitleCase(zine.title)}
            </h3>
            <p className="font-serif text-[15px] text-nous-subtle line-clamp-3 leading-relaxed">
              “{normalizeEditorialSentenceCase(zine.content.oracular_mirror)}”
            </p>
          </div>

          <div className="pt-4 border-t border-nous-border/70 flex items-center justify-between gap-3">
            <span className="font-mono text-[11px] text-nous-subtle tabular-nums">
              {zine.content.pages?.length || 1} Spreads · {zine.likes || 0} Echoes
            </span>
            <button
              type="button"
              onClick={onClick}
              className="px-4 py-2 rounded-full bg-nous-text text-nous-base font-mono text-[10.5px] font-semibold uppercase tracking-[0.16em] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
            >
              Read Issue
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};

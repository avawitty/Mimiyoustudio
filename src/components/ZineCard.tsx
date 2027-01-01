import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Copy, Sparkles } from 'lucide-react';
import { ZineMetadata } from '../types';
import {
  computeDecayFactor,
  createEditorialSvgDataUri,
  normalizeEditorialSentenceCase,
  toEditorialTitleCase,
} from '../utils/zineLogic';
import { DestinationControls } from './DestinationControls';
import { LivingMotionCover, isMotionVideoUrl } from './LivingMotionCover';
import { getDirectFallbackMediaUrl, resolveCdnMediaUrl, resolveZineCoverUrl } from '../services/mediaCdn';
import {
  buildPublicCompiledPromptBlock,
  extractZineDossierSummary,
  launchZineInStudio,
} from '../utils/zineFeedPrompt';

interface ZineCardProps {
  zine: ZineMetadata;
  onClick: () => void;
  onTryInStudio?: (zine: ZineMetadata) => void;
  currentUserId?: string;
  isSocialFloor?: boolean;
}

export const ZineCard: React.FC<ZineCardProps> = ({
  zine,
  onClick,
  onTryInStudio,
  currentUserId,
  isSocialFloor,
}) => {
  const decayFactor = useMemo(() => computeDecayFactor(zine.timestamp), [zine.timestamp]);
  const dossierSummary = useMemo(() => extractZineDossierSummary(zine), [zine]);
  const [dossierExpanded, setDossierExpanded] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [mesopicLensActive, setMesopicLensActive] = useState(false);
  const mesopicTimerRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (mesopicTimerRef.current !== null) window.clearTimeout(mesopicTimerRef.current);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const coverFallbackSvg = useMemo(
    () =>
      createEditorialSvgDataUri(
        zine.title,
        `Tone ${zine.tone}`,
        '#F4F0EA',
        '#1C1917',
        '#78350F'
      ),
    [zine.title, zine.tone]
  );

  const coverSrc = useMemo(() => {
    const resolved = resolveZineCoverUrl(zine);
    return resolved || coverFallbackSvg;
  }, [zine, coverFallbackSvg]);

  const displayCoverSrc = useMemo(
    () =>
      resolveCdnMediaUrl(coverSrc, {
        width: isSocialFloor ? 960 : 640,
        quality: 78,
      }) || coverSrc,
    [coverSrc, isSocialFloor]
  );
  const directCoverFallback = useMemo(() => getDirectFallbackMediaUrl(coverSrc), [coverSrc]);

  const handleCopyPrompt = (e: React.MouseEvent) => {
    e.stopPropagation();
    const { clipboardBlock } = buildPublicCompiledPromptBlock(zine);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(clipboardBlock).catch(() => {});
    }
    setCopiedPrompt(true);
    setMesopicLensActive(true);
    if (mesopicTimerRef.current !== null) window.clearTimeout(mesopicTimerRef.current);
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    mesopicTimerRef.current = window.setTimeout(() => setMesopicLensActive(false), 1650);
    copyTimerRef.current = window.setTimeout(() => setCopiedPrompt(false), 2200);
  };

  const handleTryInStudio = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onTryInStudio) {
      onTryInStudio(zine);
      return;
    }
    launchZineInStudio(zine);
  };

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
          {zine.mediaBindings?.livingCoverEnabled !== false &&
          isMotionVideoUrl(zine.mediaBindings?.trailerOrAudioUrl) ? (
            <LivingMotionCover
              videoUrl={zine.mediaBindings?.trailerOrAudioUrl}
              posterUrl={coverSrc}
              alt={zine.title}
              enabled={true}
              compact={true}
              imgClassName={`w-full h-full object-cover transition-[filter,transform] duration-500 motion-reduce:transition-none group-hover:scale-[1.02] ${
                mesopicLensActive ? 'grayscale contrast-[1.08] brightness-[0.94]' : ''
              }`}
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
                  return;
                }
                if (img.dataset.svgFallbackApplied !== '1' && img.src !== coverFallbackSvg) {
                  img.dataset.svgFallbackApplied = '1';
                  img.src = coverFallbackSvg;
                }
              }}
              className={`w-full h-full object-cover transition-[filter,transform] duration-500 motion-reduce:transition-none group-hover:scale-[1.02] ${
                mesopicLensActive ? 'grayscale contrast-[1.08] brightness-[0.94]' : ''
              }`}
            />
          )}
          {mesopicLensActive && (
            <div
              aria-live="polite"
              className="pointer-events-none absolute inset-0 bg-black/15 flex items-center justify-center p-4"
            >
              <span className="px-3 py-1 rounded-full bg-black/80 text-white border border-white/25 backdrop-blur-md font-mono text-[9.5px] uppercase tracking-[0.2em]">
                Mesopic · Copied
              </span>
            </div>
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

            {/* Tap-anywhere Notes & Provenance Dossier Preview */}
            <div
              className={`rounded-2xl border transition-colors ${
                dossierExpanded
                  ? 'border-nous-border bg-[#FAF8F4] dark:bg-stone-900/75'
                  : 'border-nous-border/75 bg-nous-base/60 hover:border-nous-text/40'
              }`}
            >
              <button
                type="button"
                aria-expanded={dossierExpanded}
                onClick={(e) => {
                  e.stopPropagation();
                  setDossierExpanded((prev) => !prev);
                }}
                className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer"
              >
                <div className="min-w-0 flex-1">
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] font-semibold text-nous-text">
                    {dossierExpanded ? 'Hide notes' : 'Notes & provenance'}
                  </span>
                  {!dossierExpanded && (
                    <span className="ml-2 font-mono text-[9.5px] text-nous-subtle hidden sm:inline">
                      · {dossierSummary.previewLine}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <div className="flex items-center gap-1" aria-hidden="true">
                    {dossierSummary.chromaticRegister.slice(0, 4).map((swatch) => (
                      <span
                        key={swatch.hex}
                        className="w-2.5 h-2.5 rounded-full border border-black/15 dark:border-white/25"
                        style={{ backgroundColor: swatch.hex }}
                      />
                    ))}
                  </div>
                  {dossierExpanded ? <ChevronUp size={14} className="text-nous-subtle" /> : <ChevronDown size={14} className="text-nous-subtle" />}
                </div>
              </button>

              {dossierExpanded && (
                <div className="px-3.5 py-3 border-t border-nous-border/65 space-y-3">
                  <div className="space-y-2">
                    {dossierSummary.notes.map((note, idx) => (
                      <div key={`${note.label}-${idx}`} className="space-y-0.5">
                        <span className="block font-mono text-[9px] uppercase tracking-[0.14em] text-nous-subtle">
                          {note.label}
                        </span>
                        <p className="font-sans text-xs text-nous-text leading-relaxed">{note.text}</p>
                      </div>
                    ))}
                  </div>
                  <div className="pt-2 border-t border-nous-border/60 space-y-1.5">
                    <span className="block font-mono text-[9px] uppercase tracking-[0.16em] text-nous-subtle">
                      Chromatic Register
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {dossierSummary.chromaticRegister.map((swatch) => (
                        <div
                          key={swatch.hex}
                          className="flex items-center gap-2 rounded-lg border border-nous-border/65 bg-nous-surface px-2 py-1"
                        >
                          <span
                            className="w-3.5 h-3.5 rounded-sm border border-black/15 shrink-0"
                            style={{ backgroundColor: swatch.hex }}
                            aria-hidden="true"
                          />
                          <div className="min-w-0 leading-tight">
                            <span className="block font-sans text-[10.5px] text-nous-text truncate">
                              {swatch.label}
                            </span>
                            <span className="block font-mono text-[9px] text-nous-subtle tabular-nums">
                              {swatch.hex}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <dl className="pt-2 border-t border-nous-border/60 divide-y divide-nous-border/50">
                    {dossierSummary.credits.map((credit, idx) => (
                      <div key={`${credit.label}-${idx}`} className="py-1 flex items-baseline justify-between gap-3">
                        <dt className="font-mono text-[9px] uppercase tracking-[0.12em] text-nous-subtle shrink-0">
                          {credit.label}
                        </dt>
                        <dd className="font-mono text-[10px] text-nous-text text-right truncate">
                          {credit.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  {dossierSummary.citations.length > 0 && (
                    <div className="pt-2 border-t border-nous-border/60 space-y-1">
                      <span className="block font-mono text-[9px] uppercase tracking-[0.14em] text-nous-subtle">
                        Color &amp; Type Citations
                      </span>
                      <ul className="space-y-1 text-[9.5px] leading-snug text-nous-subtle">
                        {dossierSummary.citations.map((cite) => (
                          <li key={`${cite.scope}-${cite.id}`}>
                            <span className="font-mono text-[8.5px] uppercase tracking-[0.08em] text-nous-text">
                              {cite.scope === 'color' ? 'Color' : 'Type'}
                            </span>{' '}
                            · <span className="text-nous-text">{cite.authors}</span> ({cite.year}),{' '}
                            <em>{cite.title}</em>{' '}
                            <span className="font-mono text-[8.5px] uppercase opacity-80">
                              [{cite.basis}]
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-nous-border/70 flex flex-wrap items-center justify-between gap-2.5">
            <span className="font-mono text-[11px] text-nous-subtle tabular-nums">
              {zine.content.pages?.length || 1} Spreads · {zine.likes || 0} Echoes
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleTryInStudio}
                className="px-4 py-2 rounded-full bg-nous-text text-nous-base font-mono text-[10.5px] font-semibold uppercase tracking-[0.16em] hover:opacity-90 transition-opacity inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles size={11} aria-hidden="true" />
                <span>Try in Studio</span>
              </button>
              <button
                type="button"
                onClick={handleCopyPrompt}
                className="px-3.5 py-2 rounded-full border border-nous-border bg-nous-base text-nous-text hover:border-nous-text/60 font-mono text-[10px] uppercase tracking-[0.14em] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedPrompt ? <Check size={11} aria-hidden="true" /> : <Copy size={11} aria-hidden="true" />}
                <span>{copiedPrompt ? 'Copied' : 'Copy prompt'}</span>
              </button>
              <button
                type="button"
                onClick={onClick}
                className="px-3.5 py-2 rounded-full border border-nous-border/80 bg-transparent text-nous-subtle hover:text-nous-text hover:border-nous-text/50 font-mono text-[10px] uppercase tracking-[0.14em] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Read Issue
              </button>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
};


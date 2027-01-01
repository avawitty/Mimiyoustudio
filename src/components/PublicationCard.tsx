import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ZineMetadata } from '../types';
import { createEditorialSvgDataUri } from '../utils/zineLogic';
import {
  Check,
  Copy,
  ChevronDown,
  ChevronUp,
  Share2,
  Heart,
  ArrowUpRight,
  Lock,
  Users,
  Globe,
  Building,
  Code2,
  MessageSquare,
  Loader2,
  GitBranch,
  Award,
  Pin,
  EyeOff,
  Eye,
  Sparkles,
} from 'lucide-react';
import { buildCanonicalZineUrl } from '../services/localArchive';
import { useUser } from '../contexts/UserContext';
import { DestinationControls } from './DestinationControls';
import { LivingMotionCover, isMotionVideoUrl } from './LivingMotionCover';
import { formatBridgedVersionLabel, resolveZineContinuumBridge } from '../utils/continuumBridge';
import { getDirectFallbackMediaUrl, resolveCdnMediaUrl, resolveZineCoverUrl } from '../services/mediaCdn';
import {
  buildPublicCompiledPromptBlock,
  extractZineDossierSummary,
  launchZineInStudio,
} from '../utils/zineFeedPrompt';

interface PublicationCardProps {
  zine: ZineMetadata;
  onOpen: () => void;
  onTryInStudio?: (zine: ZineMetadata) => void;
  onOpenEmbed?: (zine: ZineMetadata) => void;
  onOpenComments?: (zine: ZineMetadata) => void;
  onShareToFriends?: (zine: ZineMetadata) => void;
  onMakePrivate?: (zine: ZineMetadata) => Promise<void> | void;
  isMakingPrivate?: boolean;
  isFollowingAuthor?: boolean;
  onToggleFollowAuthor?: (zine: ZineMetadata) => void;
  isOwnZine?: boolean;
  isFeatured?: boolean;
  audience?: 'private' | 'clique' | 'maison' | 'proscenium';
  canPromoteToFieldGuide?: boolean;
  isPromotedToFieldGuide?: boolean;
  onPromoteToFieldGuide?: (zine: ZineMetadata) => void;
  canCurateStage?: boolean;
  stageCurationAction?: 'spotlight' | 'hidden' | null;
  onToggleStageSpotlight?: (zine: ZineMetadata) => void;
  onToggleStageHidden?: (zine: ZineMetadata) => void;
}

export const PublicationCard: React.FC<PublicationCardProps> = ({
  zine,
  onOpen,
  onTryInStudio,
  onOpenEmbed,
  onOpenComments,
  onShareToFriends,
  onMakePrivate,
  isMakingPrivate = false,
  isFollowingAuthor = false,
  onToggleFollowAuthor,
  isOwnZine = false,
  isFeatured = false,
  audience = 'proscenium',
  canPromoteToFieldGuide = false,
  isPromotedToFieldGuide = false,
  onPromoteToFieldGuide,
  canCurateStage = false,
  stageCurationAction = null,
  onToggleStageSpotlight,
  onToggleStageHidden,
}) => {
  const { user } = useUser();
  const uid = user?.uid || 'ghost_user';
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [mesopicLensActive, setMesopicLensActive] = useState(false);
  const [dossierExpanded, setDossierExpanded] = useState(false);
  const [likesCount, setLikesCount] = useState(zine.likes || 12);
  const [hasLiked, setHasLiked] = useState(false);
  const [confirmingPrivate, setConfirmingPrivate] = useState(false);
  const mesopicTimerRef = useRef<number | null>(null);
  const copyLabelTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (mesopicTimerRef.current !== null) window.clearTimeout(mesopicTimerRef.current);
      if (copyLabelTimerRef.current !== null) window.clearTimeout(copyLabelTimerRef.current);
    };
  }, []);

  const dossierSummary = useMemo(() => extractZineDossierSummary(zine), [zine]);

  const canMakePrivate = Boolean(
    (isOwnZine || canCurateStage) &&
      audience === 'proscenium' &&
      onMakePrivate &&
      zine.edition !== 'foundational' &&
      zine.userId !== 'system'
  );
  const unpublishLabel = isOwnZine ? 'Unpublish' : 'Remove Public';
  const confirmUnpublishLabel = isOwnZine ? 'Confirm Unpublish' : 'Confirm Remove';

  const showPromoteToFieldGuide = Boolean(
    canPromoteToFieldGuide &&
      onPromoteToFieldGuide &&
      audience === 'proscenium' &&
      zine.edition !== 'foundational'
  );

  const showStageModeration = Boolean(
    canCurateStage &&
      audience === 'proscenium' &&
      (onToggleStageSpotlight || onToggleStageHidden)
  );

  const handleConfirmMakePrivate = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!onMakePrivate || isMakingPrivate) return;
    try {
      await onMakePrivate(zine);
    } finally {
      setConfirmingPrivate(false);
    }
  };

  const coverFallbackSvg = useMemo(
    () => createEditorialSvgDataUri(zine.title || 'Untitled Publication', zine.tone || 'Editorial'),
    [zine.title, zine.tone]
  );
  const coverUrl = resolveZineCoverUrl(zine) || coverFallbackSvg;
  const displayCoverUrl =
    resolveCdnMediaUrl(coverUrl, {
      width: isFeatured ? 960 : 640,
      quality: 78,
    }) || coverUrl;
  const directCoverFallback = getDirectFallbackMediaUrl(coverUrl);
  const handleCoverImgError = (e: React.SyntheticEvent<HTMLImageElement>) => {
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
  };
  const hasLivingCover = Boolean(
    zine.mediaBindings?.livingCoverEnabled !== false &&
      isMotionVideoUrl(zine.mediaBindings?.trailerOrAudioUrl)
  );
  const forkLineage = resolveZineContinuumBridge(zine);
  const forkLabel = forkLineage ? formatBridgedVersionLabel(forkLineage) : null;

  const destinationMetadata = {
    canonicalObjectId: zine.id,
    sourceType: 'previous_zine' as const,
    sourceChamber: 'proscenium' as const,
    title: zine.title || 'Untitled Publication',
    subtitle: zine.tone ? `${zine.tone} · @${zine.userHandle || 'curator'}` : `@${zine.userHandle || 'curator'}`,
    summary: zine.content?.oracular_mirror || zine.content?.tombstone?.accession_note || '',
    imageUrl: coverUrl,
    tags: [zine.tone || '', zine.visualAnchor || '', audience].filter(Boolean),
    editionId: zine.id,
    editionTitle: zine.title,
    visibility: audience === 'proscenium' ? ('public' as const) : ('private' as const),
    publicationAuthorized: audience === 'proscenium',
    uid,
  };

  const handleShareLink = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onShareToFriends) {
      onShareToFriends(zine);
      return;
    }
    const shareUrl = buildCanonicalZineUrl(zine);
    navigator.clipboard?.writeText(shareUrl).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleCopyCompiledPrompt = (e: React.MouseEvent) => {
    e.stopPropagation();
    const { clipboardBlock } = buildPublicCompiledPromptBlock(zine);

    const copyFallback = () => {
      try {
        const ta = document.createElement('textarea');
        ta.value = clipboardBlock;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        // Clipboard unavailable
      }
    };

    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(clipboardBlock).catch(copyFallback);
    } else {
      copyFallback();
    }

    setCopiedPrompt(true);
    setMesopicLensActive(true);

    if (mesopicTimerRef.current !== null) window.clearTimeout(mesopicTimerRef.current);
    if (copyLabelTimerRef.current !== null) window.clearTimeout(copyLabelTimerRef.current);

    mesopicTimerRef.current = window.setTimeout(() => {
      setMesopicLensActive(false);
    }, 1650);
    copyLabelTimerRef.current = window.setTimeout(() => {
      setCopiedPrompt(false);
    }, 2200);
  };

  const handleTryInStudio = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onTryInStudio) {
      onTryInStudio(zine);
      return;
    }
    launchZineInStudio(zine);
  };

  const handleToggleDossier = (e: React.MouseEvent) => {
    e.stopPropagation();
    setDossierExpanded((prev) => !prev);
  };

  const handleLike = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!hasLiked) {
      setHasLiked(true);
      setLikesCount((prev) => prev + 1);
    }
  };

  const audienceBadge = {
    private: { label: 'POCKET PRIVATE', icon: Lock, bg: 'bg-zinc-800/80 text-zinc-300' },
    clique: { label: 'CLIQUE EXCLUSIVE', icon: Users, bg: 'bg-[#6E1E24]/90 text-rose-100 border border-[#6E1E24]' },
    maison: { label: 'MAISON ENSEMBLE', icon: Building, bg: 'bg-amber-950/80 text-amber-200 border border-amber-800/40' },
    proscenium: { label: 'PROSCENIUM STAGE', icon: Globe, bg: 'bg-black/80 text-zinc-100 border border-white/25' },
  }[audience];

  const AudienceIcon = audienceBadge.icon;

  const renderDossierPreview = (compact: boolean) => (
    <div
      onClick={(e) => e.stopPropagation()}
      data-testid={compact ? 'proscenium-card-dossier' : 'proscenium-featured-dossier'}
      className={`rounded-2xl border transition-colors ${
        dossierExpanded
          ? 'border-white/20 bg-white/[0.04]'
          : 'border-white/10 bg-white/[0.02] hover:border-white/25 hover:bg-white/[0.04]'
      }`}
    >
      <button
        type="button"
        aria-expanded={dossierExpanded}
        data-testid={compact ? 'proscenium-card-dossier-toggle' : 'proscenium-featured-dossier-toggle'}
        onClick={handleToggleDossier}
        className={`w-full text-left flex items-center justify-between gap-3 cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-white/60 rounded-2xl ${
          compact ? 'px-3.5 py-2.5' : 'px-4 py-3'
        }`}
      >
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] font-semibold text-zinc-100">
              {dossierExpanded ? 'Hide notes' : 'Notes & provenance'}
            </span>
            {!dossierExpanded && (
              <span className="hidden sm:inline font-mono text-[9.5px] text-zinc-400 truncate">
                · {dossierSummary.previewLine}
              </span>
            )}
          </div>
          {!dossierExpanded && (
            <p className="font-serif italic text-[12px] text-zinc-400 truncate">
              {dossierSummary.notes[0]?.text}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-1" aria-hidden="true">
            {dossierSummary.chromaticRegister.slice(0, 4).map((swatch) => (
              <span
                key={swatch.hex}
                title={`${swatch.label} ${swatch.hex}`}
                className="w-2.5 h-2.5 rounded-full border border-white/25 shrink-0"
                style={{ backgroundColor: swatch.hex }}
              />
            ))}
          </div>
          {dossierExpanded ? (
            <ChevronUp size={14} className="text-zinc-300" aria-hidden="true" />
          ) : (
            <ChevronDown size={14} className="text-zinc-400" aria-hidden="true" />
          )}
        </div>
      </button>

      {dossierExpanded && (
        <div
          data-testid={compact ? 'proscenium-card-dossier-body' : 'proscenium-featured-dossier-body'}
          className={`border-t border-white/10 space-y-3.5 ${compact ? 'px-3.5 py-3' : 'px-4 py-4'}`}
        >
          {/* Editorial Notes */}
          <div className="space-y-2">
            <span className="block font-mono text-[9px] uppercase tracking-[0.2em] text-zinc-400">
              Editorial Notes
            </span>
            <div className="space-y-2">
              {dossierSummary.notes.map((note, idx) => (
                <div key={`${note.label}-${idx}`} className="space-y-0.5">
                  <span className="block font-mono text-[9px] uppercase tracking-[0.14em] text-[#C48B92]">
                    {note.label}
                  </span>
                  <p className="font-sans text-[12px] text-zinc-200 leading-relaxed">
                    {note.text}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Chromatic Register (cover stays in full color for inspection) */}
          <div className="pt-2.5 border-t border-white/10 space-y-2">
            <span className="block font-mono text-[9px] uppercase tracking-[0.2em] text-zinc-400">
              Chromatic Register
            </span>
            <div className="grid grid-cols-2 gap-2">
              {dossierSummary.chromaticRegister.map((swatch) => (
                <div
                  key={swatch.hex}
                  className="flex items-center gap-2 min-w-0 rounded-lg border border-white/10 bg-black/40 px-2 py-1.5"
                >
                  <span
                    className="w-4 h-4 rounded-sm border border-white/25 shrink-0"
                    style={{ backgroundColor: swatch.hex }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 leading-tight">
                    <span className="block font-sans text-[11px] text-zinc-100 truncate">
                      {swatch.label}
                    </span>
                    <span className="block font-mono text-[9px] text-zinc-400 tabular-nums">
                      {swatch.hex}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Provenance & Credits */}
          <div className="pt-2.5 border-t border-white/10 space-y-1.5">
            <span className="block font-mono text-[9px] uppercase tracking-[0.2em] text-zinc-400">
              Credits &amp; Provenance
            </span>
            <dl className="divide-y divide-white/10">
              {dossierSummary.credits.map((credit, idx) => (
                <div
                  key={`${credit.label}-${idx}`}
                  className="py-1 flex items-baseline justify-between gap-3 text-[11px]"
                >
                  <dt className="font-mono text-[9px] uppercase tracking-[0.12em] text-zinc-400 shrink-0">
                    {credit.label}
                  </dt>
                  <dd className="font-mono text-[10px] text-zinc-200 text-right truncate">
                    {credit.value}
                  </dd>
                </div>
              ))}
            </dl>
            {dossierSummary.citations.length > 0 && (
              <div className="pt-2 border-t border-white/10 space-y-1">
                <span className="block font-mono text-[9px] uppercase tracking-[0.14em] text-zinc-400">
                  Color &amp; Type Citations
                </span>
                <ul className="space-y-1 text-[9.5px] leading-snug text-zinc-400">
                  {dossierSummary.citations.map((cite) => (
                    <li key={`${cite.scope}-${cite.id}`}>
                      <span className="font-mono text-[8.5px] uppercase tracking-[0.08em] text-zinc-200">
                        {cite.scope === 'color' ? 'Color' : 'Type'}
                      </span>{' '}
                      · <span className="text-zinc-200">{cite.authors}</span> ({cite.year}),{' '}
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
        </div>
      )}
    </div>
  );

  if (isFeatured) {
    return (
      <article
        onClick={onOpen}
        className="group relative cursor-pointer overflow-hidden rounded-[28px] border border-zinc-800 bg-[#0A0A0A] text-white shadow-2xl transition-all duration-300 hover:border-[#6E1E24]/80 hover:shadow-[0_20px_60px_-15px_rgba(110,30,36,0.35)]"
      >
        <div className="grid lg:grid-cols-12 items-stretch min-h-[480px]">
          {/* Edge-to-edge High Fidelity Cover */}
          <div className="lg:col-span-7 relative overflow-hidden bg-zinc-950 min-h-[320px] lg:min-h-full">
            {hasLivingCover ? (
              <LivingMotionCover
                videoUrl={zine.mediaBindings?.trailerOrAudioUrl}
                posterUrl={coverUrl}
                alt={zine.title}
                enabled={true}
                imgClassName={`w-full h-full object-cover transition-[filter,transform] duration-500 ease-out motion-reduce:transition-none group-hover:scale-105 ${
                  mesopicLensActive ? 'grayscale contrast-[1.08] brightness-[0.94]' : ''
                }`}
              />
            ) : (
              <img
                src={displayCoverUrl}
                alt={zine.title}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={handleCoverImgError}
                className={`w-full h-full object-cover transition-[filter,transform] duration-500 ease-out motion-reduce:transition-none group-hover:scale-105 ${
                  mesopicLensActive ? 'grayscale contrast-[1.08] brightness-[0.94]' : ''
                }`}
              />
            )}
            {mesopicLensActive && (
              <div
                aria-live="polite"
                data-testid="proscenium-featured-mesopic-overlay"
                className="pointer-events-none absolute inset-0 bg-black/15 flex items-end justify-start p-5 transition-opacity duration-300 motion-reduce:transition-none"
              >
                <span className="px-3 py-1 rounded-full bg-black/80 text-zinc-100 border border-white/25 backdrop-blur-md font-mono text-[9.5px] uppercase tracking-[0.2em]">
                  Mesopic · Prompt Copied
                </span>
              </div>
            )}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent lg:hidden" />
            <div className="absolute top-5 left-5 flex flex-wrap items-center gap-2">
              <span className={`px-3 py-1 rounded-full font-mono text-[9px] uppercase tracking-[0.2em] flex items-center gap-1.5 backdrop-blur-md ${audienceBadge.bg}`}>
                <AudienceIcon size={11} />
                <span>{audienceBadge.label}</span>
              </span>
              {forkLineage && forkLabel && (
                <span
                  data-testid="proscenium-featured-forked-badge"
                  className="px-3 py-1 rounded-full font-mono text-[9px] uppercase tracking-[0.18em] flex items-center gap-1.5 backdrop-blur-md bg-[#4B1D3F]/90 text-[#F8E2F0] border border-[#E7B5D7]/30"
                >
                  <GitBranch size={10} />
                  <span>{forkLabel}</span>
                </span>
              )}
              <span className="px-3 py-1 rounded-full font-mono text-[9px] uppercase tracking-widest bg-black/70 text-zinc-300 backdrop-blur-md border border-white/10">
                FEATURED MONOGRAPH
              </span>
              {stageCurationAction === 'spotlight' && (
                <span className="px-3 py-1 rounded-full font-mono text-[9px] uppercase tracking-widest bg-amber-500/25 text-amber-100 backdrop-blur-md border border-amber-400/50 inline-flex items-center gap-1">
                  <Pin size={10} />
                  <span>Pinned Spotlight</span>
                </span>
              )}
              {stageCurationAction === 'hidden' && (
                <span className="px-3 py-1 rounded-full font-mono text-[9px] uppercase tracking-widest bg-rose-900/80 text-rose-100 backdrop-blur-md border border-rose-400/50 inline-flex items-center gap-1">
                  <EyeOff size={10} />
                  <span>Hidden from Stage</span>
                </span>
              )}
            </div>
            <DestinationControls
              {...destinationMetadata}
              variant="overlay"
              position="top-right"
              size="md"
            />
          </div>

          {/* Editorial Monograph Details */}
          <div className="lg:col-span-5 p-8 sm:p-10 flex flex-col justify-between space-y-6 bg-gradient-to-br from-zinc-900/90 to-black text-white">
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs font-mono text-zinc-400">
                <span className="tracking-[0.24em] uppercase text-[#C48B92]">
                  EXHIBITION STAGE · TIER 01
                </span>
                <span className="tabular-nums">
                  {zine.content?.pages?.length || 8} PLATES
                </span>
              </div>

              <h2 className="font-serif italic text-3xl sm:text-4xl lg:text-5xl tracking-tight leading-[1.08] text-zinc-100 group-hover:text-rose-100 transition-colors">
                {zine.title}
              </h2>

              {forkLineage && (
                <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#E7B5D7]">
                  <GitBranch size={11} className="shrink-0" />
                  <span className="truncate">
                    Forked from “{forkLineage.parentTitle}”
                    {forkLineage.parentHandle ? ` · @${forkLineage.parentHandle.replace(/^@+/, '')}` : ''}
                  </span>
                </div>
              )}

              <p className="font-serif italic text-base sm:text-lg text-zinc-300 leading-relaxed line-clamp-3">
                {zine.content?.oracular_mirror ||
                  zine.content?.tombstone?.accession_note ||
                  'A curated exhibition of visual silence, brutalist travertine structures, and optical apertures.'}
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-2">
                <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 font-mono text-[9px] uppercase tracking-wider text-zinc-400">
                  @{zine.userHandle || 'curator'}
                </span>
                {onToggleFollowAuthor && !isOwnZine && zine.userId && zine.userId !== 'system' && (
                  <button
                    type="button"
                    data-testid="publication-card-follow-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFollowAuthor(zine);
                    }}
                    className={`px-2.5 py-1 rounded-full font-mono text-[9px] uppercase tracking-wider border transition-colors cursor-pointer ${
                      isFollowingAuthor
                        ? 'bg-[#109E6C] border-[#109E6C] text-white'
                        : 'bg-white/5 border-white/20 text-zinc-200 hover:border-emerald-400/60 hover:text-emerald-200'
                    }`}
                  >
                    {isFollowingAuthor ? 'Following' : '+ Follow Collection'}
                  </button>
                )}
                {zine.tone && (
                  <span className="px-2.5 py-1 rounded-full bg-[#6E1E24]/20 border border-[#6E1E24]/40 font-mono text-[9px] uppercase tracking-wider text-rose-200">
                    {zine.tone}
                  </span>
                )}
                {zine.visualAnchor && (
                  <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 font-mono text-[9px] text-zinc-400 truncate max-w-[200px]">
                    {zine.visualAnchor}
                  </span>
                )}
              </div>
              {renderDossierPreview(false)}
            </div>

            {/* Action Bar */}
            <div className="space-y-3 pt-5 border-t border-white/10">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="proscenium-featured-try-studio-btn"
                  onClick={handleTryInStudio}
                  className="px-4 py-2.5 rounded-full bg-[#FBF9F5] text-[#141413] font-mono text-[10px] font-semibold uppercase tracking-[0.18em] flex items-center gap-1.5 hover:bg-white transition-colors shrink-0 whitespace-nowrap cursor-pointer"
                >
                  <Sparkles size={12} aria-hidden="true" />
                  <span>Try in Studio</span>
                </button>

                <button
                  type="button"
                  data-testid="proscenium-featured-copy-prompt-btn"
                  onClick={handleCopyCompiledPrompt}
                  className={`px-3.5 py-2.5 rounded-full border font-mono text-[10px] uppercase tracking-[0.16em] flex items-center gap-1.5 transition-colors shrink-0 whitespace-nowrap cursor-pointer ${
                    copiedPrompt
                      ? 'border-white/70 bg-white/15 text-white'
                      : 'border-white/20 bg-white/5 text-zinc-200 hover:border-white/45 hover:text-white'
                  }`}
                  title="Copy compiled prompt block with prefilled Studio link"
                >
                  {copiedPrompt ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
                  <span>{copiedPrompt ? 'Copied' : 'Copy prompt'}</span>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpen();
                  }}
                  className="px-3.5 py-2.5 rounded-full border border-white/15 bg-transparent text-zinc-200 font-mono text-[10px] uppercase tracking-[0.16em] flex items-center gap-1.5 hover:border-white/40 hover:text-white transition-colors shrink-0 whitespace-nowrap cursor-pointer"
                >
                  <span>Open Issue</span>
                  <ArrowUpRight size={12} aria-hidden="true" />
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleLike}
                  className={`px-3 py-2 rounded-full border text-xs font-mono flex items-center gap-1.5 transition-colors ${
                    hasLiked
                      ? 'border-[#6E1E24] bg-[#6E1E24] text-white'
                      : 'border-white/15 bg-white/5 text-zinc-300 hover:border-white/30 hover:text-white'
                  }`}
                >
                  <Heart size={13} className={hasLiked ? 'fill-current' : ''} />
                  <span className="tabular-nums">{likesCount}</span>
                </button>

                <DestinationControls
                  {...destinationMetadata}
                  variant="inline"
                  surfaceTone="dark"
                  size="sm"
                />

                <button
                  type="button"
                  onClick={handleShareLink}
                  className="p-2 rounded-full border border-white/15 bg-white/5 text-zinc-300 hover:border-white/30 hover:text-white transition-colors"
                  title="Copy Public Stage Link"
                >
                  {copiedLink ? <Check size={14} className="text-rose-400" /> : <Share2 size={14} />}
                </button>

                {onOpenComments && audience === 'proscenium' && (
                  <button
                    type="button"
                    data-testid="proscenium-featured-comments-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenComments(zine);
                    }}
                    className="px-3 py-2 rounded-full border border-white/15 bg-white/5 text-zinc-300 hover:border-white/40 hover:text-white font-mono text-[9.5px] uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer"
                    title="Open Reader Comments"
                  >
                    <MessageSquare size={13} />
                    <span>Comments</span>
                  </button>
                )}

                {onOpenEmbed && audience === 'proscenium' && (
                  <button
                    type="button"
                    data-testid="proscenium-featured-embed-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenEmbed(zine);
                    }}
                    className="px-3 py-2 rounded-full border border-white/15 bg-white/5 text-zinc-300 hover:border-emerald-400/50 hover:text-emerald-300 font-mono text-[9.5px] uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer"
                    title="Embed Public Edition"
                  >
                    <Code2 size={13} />
                    <span>Embed</span>
                  </button>
                )}

                {showPromoteToFieldGuide && (
                  <button
                    type="button"
                    data-testid="proscenium-featured-promote-fg-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      onPromoteToFieldGuide?.(zine);
                    }}
                    className={`px-3 py-2 rounded-full border font-mono text-[9.5px] uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer ${
                      isPromotedToFieldGuide
                        ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                        : 'border-amber-400/45 bg-amber-500/10 text-amber-200 hover:border-amber-300 hover:bg-amber-500/20'
                    }`}
                    title={
                      isPromotedToFieldGuide
                        ? 'Manage Field Guide promotion (Admin)'
                        : 'Promote edition to Field Guide (Admin)'
                    }
                  >
                    <Award size={13} />
                    <span>{isPromotedToFieldGuide ? 'In Field Guide' : 'Promote to Field Guide'}</span>
                  </button>
                )}

                </div>
              </div>

              {(showStageModeration || canMakePrivate) && (
                <div
                  data-testid="proscenium-featured-controls-bar"
                  onClick={(e) => e.stopPropagation()}
                  className="pt-2.5 border-t border-white/10 flex flex-wrap items-center gap-2"
                >
                  {showStageModeration && onToggleStageHidden && (
                    <button
                      type="button"
                      data-testid="proscenium-featured-hide-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleStageHidden(zine);
                      }}
                      className={`min-h-[36px] px-3.5 py-1.5 rounded-full border font-mono text-[10px] font-medium uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                        stageCurationAction === 'hidden'
                          ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/30'
                          : 'border-white/25 bg-white/10 text-zinc-100 hover:border-rose-400/70 hover:bg-rose-500/20 hover:text-rose-100'
                      }`}
                      title={
                        stageCurationAction === 'hidden'
                          ? 'Restore to public Stage'
                          : 'Hide from public Stage (keeps author copy)'
                      }
                    >
                      {stageCurationAction === 'hidden' ? <Eye size={12} /> : <EyeOff size={12} />}
                      <span>{stageCurationAction === 'hidden' ? 'Restore to Stage' : 'Hide from Stage'}</span>
                    </button>
                  )}

                  {canMakePrivate && (
                    confirmingPrivate ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          data-testid="proscenium-featured-confirm-private-btn"
                          disabled={isMakingPrivate}
                          onClick={(e) => void handleConfirmMakePrivate(e)}
                          className="min-h-[36px] px-3.5 py-1.5 rounded-full border border-rose-400/80 bg-[#6E1E24] text-white font-mono text-[10px] font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 hover:bg-[#85252c] transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
                        >
                          {isMakingPrivate ? <Loader2 size={12} className="animate-spin" /> : <Lock size={12} />}
                          <span>{isMakingPrivate ? 'Removing…' : confirmUnpublishLabel}</span>
                        </button>
                        <button
                          type="button"
                          disabled={isMakingPrivate}
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmingPrivate(false);
                          }}
                          className="min-h-[36px] px-3 py-1.5 rounded-full border border-white/20 bg-white/5 text-zinc-300 hover:text-white font-mono text-[10px] uppercase tracking-[0.12em] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        data-testid="proscenium-featured-make-private-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmingPrivate(true);
                        }}
                        className="min-h-[36px] px-3.5 py-1.5 rounded-full border border-rose-400/45 bg-rose-500/15 text-rose-100 hover:border-rose-300 hover:bg-rose-500/25 font-mono text-[10px] font-medium uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                        title={
                          isOwnZine
                            ? 'Unpublish from Proscenium and make Private'
                            : 'Unpublish this edition from the public Stage (keeps author copy)'
                        }
                      >
                        <Lock size={12} />
                        <span>{unpublishLabel}</span>
                      </button>
                    )
                  )}

                  {showStageModeration && onToggleStageSpotlight && (
                    <button
                      type="button"
                      data-testid="proscenium-featured-spotlight-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleStageSpotlight(zine);
                      }}
                      className={`min-h-[36px] px-3 py-1.5 rounded-full border font-mono text-[10px] uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                        stageCurationAction === 'spotlight'
                          ? 'border-amber-400/80 bg-amber-500/25 text-amber-100 hover:bg-amber-500/35'
                          : 'border-white/20 bg-white/5 text-zinc-200 hover:border-amber-400/60 hover:text-amber-200'
                      }`}
                      title={
                        stageCurationAction === 'spotlight'
                          ? 'Unpin from Stage Spotlight'
                          : 'Pin as Stage Spotlight (Tier 01)'
                      }
                    >
                      <Pin size={12} />
                      <span>{stageCurationAction === 'spotlight' ? 'Unpin' : 'Pin Spotlight'}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </article>
    );
  }

  // Secondary Rounded Editorial Card (24px radius)
  return (
    <article
      onClick={onOpen}
      data-testid="proscenium-stage-card"
      className="group relative cursor-pointer overflow-hidden rounded-[24px] border border-zinc-800/90 bg-[#0A0A0A] text-white shadow-xl transition-all duration-300 hover:border-[#6E1E24]/80 hover:-translate-y-1 hover:shadow-[0_15px_40px_-10px_rgba(110,30,36,0.35)] flex flex-col justify-between"
    >
      <div>
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-black">
          {hasLivingCover ? (
            <LivingMotionCover
              videoUrl={zine.mediaBindings?.trailerOrAudioUrl}
              posterUrl={coverUrl}
              alt={zine.title}
              enabled={true}
              compact={true}
              controlPosition="bottom-right"
              imgClassName={`w-full h-full object-cover transition-[filter,transform] duration-500 ease-out motion-reduce:transition-none group-hover:scale-105 ${
                mesopicLensActive ? 'grayscale contrast-[1.08] brightness-[0.94]' : ''
              }`}
            />
          ) : (
            <img
              src={displayCoverUrl}
              alt={zine.title}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={handleCoverImgError}
              className={`w-full h-full object-cover transition-[filter,transform] duration-500 ease-out motion-reduce:transition-none group-hover:scale-105 ${
                mesopicLensActive ? 'grayscale contrast-[1.08] brightness-[0.94]' : ''
              }`}
            />
          )}
          {mesopicLensActive && (
            <div
              aria-live="polite"
              data-testid="proscenium-card-mesopic-overlay"
              className="pointer-events-none absolute inset-0 bg-black/15 flex items-center justify-center p-4 transition-opacity duration-300 motion-reduce:transition-none"
            >
              <span className="px-3 py-1 rounded-full bg-black/80 text-zinc-100 border border-white/25 backdrop-blur-md font-mono text-[9px] uppercase tracking-[0.2em]">
                Mesopic · Copied
              </span>
            </div>
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/10" />
          <div className="absolute top-3.5 left-3.5 flex flex-wrap items-center gap-1.5">
            <span className={`px-2.5 py-0.5 rounded-full font-mono text-[8.5px] uppercase tracking-wider backdrop-blur-md ${audienceBadge.bg}`}>
              {audienceBadge.label}
            </span>
            {forkLineage && forkLabel && (
              <span
                data-testid="proscenium-card-forked-badge"
                className="px-2.5 py-0.5 rounded-full font-mono text-[8.5px] uppercase tracking-wider backdrop-blur-md bg-[#4B1D3F]/90 text-[#F8E2F0] border border-[#E7B5D7]/30 inline-flex items-center gap-1"
              >
                <GitBranch size={9} />
                <span>{forkLabel}</span>
              </span>
            )}
            {stageCurationAction === 'spotlight' && (
              <span className="px-2.5 py-0.5 rounded-full font-mono text-[8.5px] uppercase tracking-wider backdrop-blur-md bg-amber-500/25 text-amber-100 border border-amber-400/50 inline-flex items-center gap-1">
                <Pin size={9} />
                <span>Spotlight</span>
              </span>
            )}
            {stageCurationAction === 'hidden' && (
              <span className="px-2.5 py-0.5 rounded-full font-mono text-[8.5px] uppercase tracking-wider backdrop-blur-md bg-rose-900/80 text-rose-100 border border-rose-400/50 inline-flex items-center gap-1">
                <EyeOff size={9} />
                <span>Hidden</span>
              </span>
            )}
          </div>
          <DestinationControls
            {...destinationMetadata}
            variant="overlay"
            position="top-right"
            size="sm"
          />
          <div className="absolute bottom-3 left-3.5 right-3.5 flex items-center justify-between text-[10px] font-mono text-zinc-100">
            <div className="flex items-center gap-2">
              <span>@{zine.userHandle || 'curator'}</span>
              {onToggleFollowAuthor && !isOwnZine && zine.userId && zine.userId !== 'system' && (
                <button
                  type="button"
                  data-testid="publication-card-follow-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleFollowAuthor(zine);
                  }}
                  className={`px-2 py-0.5 rounded-full font-mono text-[8.5px] uppercase tracking-wider border backdrop-blur-md transition-colors cursor-pointer ${
                    isFollowingAuthor
                      ? 'bg-[#109E6C] border-[#109E6C] text-white'
                      : 'bg-black/60 border-white/25 text-zinc-200 hover:border-emerald-400 hover:text-emerald-200'
                  }`}
                >
                  {isFollowingAuthor ? 'Following' : '+ Follow'}
                </button>
              )}
            </div>
            <span className="tabular-nums">{zine.content?.pages?.length || 4}p</span>
          </div>
        </div>

        <div className="p-5 space-y-2.5 bg-[#0A0A0A]">
          <h3 className="font-serif italic text-2xl text-white leading-snug group-hover:text-rose-100 transition-colors line-clamp-2">
            {zine.title}
          </h3>
          {forkLineage && (
            <div className="flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#E7B5D7]">
              <GitBranch size={10} className="shrink-0" />
              <span className="truncate">
                Forked from “{forkLineage.parentTitle}”
                {forkLineage.parentHandle ? ` (@${forkLineage.parentHandle.replace(/^@+/, '')})` : ''}
              </span>
            </div>
          )}
          <p className="font-serif italic text-sm text-zinc-300 leading-relaxed line-clamp-2">
            {zine.content?.oracular_mirror || zine.tone || 'Curated collective specimen'}
          </p>
          <div className="pt-1.5">{renderDossierPreview(true)}</div>
        </div>
      </div>

      <div className="px-5 py-3.5 space-y-3 border-t border-white/10 bg-[#0A0A0A]">
        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="proscenium-card-try-studio-btn"
            onClick={handleTryInStudio}
            className="flex-1 min-h-[38px] px-3.5 py-2 rounded-full bg-[#FBF9F5] text-[#141413] font-mono text-[10px] font-semibold uppercase tracking-[0.16em] hover:bg-white transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Sparkles size={11} aria-hidden="true" />
            <span>Try in Studio</span>
          </button>

          <button
            type="button"
            data-testid="proscenium-card-copy-prompt-btn"
            onClick={handleCopyCompiledPrompt}
            title="Copy compiled prompt block with prefilled Studio link"
            className={`min-h-[38px] px-3 py-2 rounded-full border font-mono text-[9.5px] uppercase tracking-[0.14em] transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              copiedPrompt
                ? 'border-white/70 bg-white/15 text-white'
                : 'border-white/20 bg-white/5 text-zinc-200 hover:border-white/45 hover:text-white'
            }`}
          >
            {copiedPrompt ? <Check size={11} aria-hidden="true" /> : <Copy size={11} aria-hidden="true" />}
            <span>{copiedPrompt ? 'Copied' : 'Copy prompt'}</span>
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleLike}
            aria-label="Like monograph"
            className={`p-1.5 rounded-full text-zinc-300 hover:text-rose-300 transition-colors cursor-pointer ${hasLiked ? 'text-rose-400' : ''}`}
          >
            <Heart size={14} className={hasLiked ? 'fill-current' : ''} />
          </button>
          <span className="font-mono text-[11px] text-zinc-300 tabular-nums">{likesCount}</span>
        </div>

        <div className="flex items-center gap-2">
          <DestinationControls
            {...destinationMetadata}
            variant="inline"
            surfaceTone="dark"
            size="sm"
          />
          <button
            type="button"
            onClick={handleShareLink}
            aria-label="Share monograph"
            title={onShareToFriends ? 'Share to friends or copy link' : 'Copy public link'}
            className="p-1.5 rounded-full border border-white/20 bg-white/5 text-zinc-300 hover:border-white/50 hover:text-white transition-colors cursor-pointer"
          >
            {copiedLink ? <Check size={13} className="text-emerald-400" /> : <Share2 size={13} />}
          </button>
          {onOpenComments && audience === 'proscenium' && (
            <button
              type="button"
              data-testid="proscenium-card-comments-btn"
              onClick={(e) => {
                e.stopPropagation();
                onOpenComments(zine);
              }}
              aria-label="Open reader comments"
              title="Open reader comments"
              className="p-1.5 rounded-full border border-white/20 bg-white/5 text-zinc-300 hover:border-white/50 hover:text-white transition-colors cursor-pointer"
            >
              <MessageSquare size={13} />
            </button>
          )}
          {onOpenEmbed && audience === 'proscenium' && (
            <button
              type="button"
              data-testid="proscenium-card-embed-btn"
              onClick={(e) => {
                e.stopPropagation();
                onOpenEmbed(zine);
              }}
              aria-label="Embed public monograph"
              title="Embed public monograph"
              className="p-1.5 rounded-full border border-white/20 bg-white/5 text-zinc-300 hover:border-emerald-400/60 hover:text-emerald-300 transition-colors cursor-pointer"
            >
              <Code2 size={13} />
            </button>
          )}
          {showPromoteToFieldGuide && (
            <button
              type="button"
              data-testid="proscenium-card-promote-fg-btn"
              onClick={(e) => {
                e.stopPropagation();
                onPromoteToFieldGuide?.(zine);
              }}
              aria-label={
                isPromotedToFieldGuide
                  ? 'Manage Field Guide promotion'
                  : 'Promote to Field Guide'
              }
              title={
                isPromotedToFieldGuide
                  ? 'In Field Guide · Click to edit note or remove (Admin)'
                  : 'Promote to Field Guide (Admin)'
              }
              className={`p-1.5 rounded-full border transition-colors cursor-pointer ${
                isPromotedToFieldGuide
                  ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                  : 'border-amber-400/45 bg-amber-500/10 text-amber-200 hover:border-amber-300 hover:bg-amber-500/20'
              }`}
            >
              <Award size={13} />
            </button>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpen();
            }}
            className="px-3 py-1.5 rounded-full border border-white/20 bg-white/5 font-mono text-[9.5px] uppercase tracking-widest text-zinc-200 hover:border-white/50 hover:text-white transition-all flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <span>VIEW</span>
            <ArrowUpRight size={11} />
          </button>
        </div>
        </div>

        {(showStageModeration || canMakePrivate) && (
          <div
            data-testid="proscenium-card-controls-bar"
            onClick={(e) => e.stopPropagation()}
            className="pt-2.5 border-t border-white/10 flex flex-wrap items-center gap-1.5"
          >
            {showStageModeration && onToggleStageHidden && (
              <button
                type="button"
                data-testid="proscenium-card-hide-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleStageHidden(zine);
                }}
                aria-label={
                  stageCurationAction === 'hidden'
                    ? 'Restore to public Stage'
                    : 'Hide from public Stage'
                }
                title={
                  stageCurationAction === 'hidden'
                    ? 'Restore to public Stage (Admin)'
                    : 'Hide from public Stage without deleting author copy (Admin)'
                }
                className={`min-h-[34px] px-3 py-1.5 rounded-full border font-mono text-[9.5px] font-medium uppercase tracking-[0.12em] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  stageCurationAction === 'hidden'
                    ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/30'
                    : 'border-white/25 bg-white/10 text-zinc-100 hover:border-rose-400/70 hover:bg-rose-500/20 hover:text-rose-100'
                }`}
              >
                {stageCurationAction === 'hidden' ? <Eye size={12} /> : <EyeOff size={12} />}
                <span>{stageCurationAction === 'hidden' ? 'Restore' : 'Hide'}</span>
              </button>
            )}
            {canMakePrivate && (
              confirmingPrivate ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="proscenium-card-confirm-private-btn"
                    disabled={isMakingPrivate}
                    onClick={(e) => void handleConfirmMakePrivate(e)}
                    className="min-h-[34px] px-3 py-1.5 rounded-full border border-rose-400/80 bg-[#6E1E24] font-mono text-[9.5px] font-semibold uppercase tracking-[0.12em] text-white hover:bg-[#85252c] transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
                  >
                    {isMakingPrivate ? <Loader2 size={11} className="animate-spin" /> : <Lock size={11} />}
                    <span>{isMakingPrivate ? 'Removing…' : confirmUnpublishLabel}</span>
                  </button>
                  <button
                    type="button"
                    disabled={isMakingPrivate}
                    onClick={(e) => {
                      e.stopPropagation();
                      setConfirmingPrivate(false);
                    }}
                    className="min-h-[34px] px-2.5 py-1.5 rounded-full border border-white/20 bg-white/5 font-mono text-[9.5px] uppercase tracking-[0.1em] text-zinc-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  data-testid="proscenium-card-make-private-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setConfirmingPrivate(true);
                  }}
                  aria-label={isOwnZine ? 'Unpublish and make Private' : 'Remove from public Stage'}
                  title={
                    isOwnZine
                      ? 'Unpublish from Proscenium and make Private'
                      : 'Unpublish from public Stage (keeps author copy)'
                  }
                  className="min-h-[34px] px-3 py-1.5 rounded-full border border-rose-400/45 bg-rose-500/15 font-mono text-[9.5px] font-medium uppercase tracking-[0.12em] text-rose-100 hover:border-rose-300 hover:bg-rose-500/25 transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Lock size={11} />
                  <span>{unpublishLabel}</span>
                </button>
              )
            )}
            {showStageModeration && onToggleStageSpotlight && (
              <button
                type="button"
                data-testid="proscenium-card-spotlight-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleStageSpotlight(zine);
                }}
                aria-label={
                  stageCurationAction === 'spotlight'
                    ? 'Unpin from Stage Spotlight'
                    : 'Pin as Stage Spotlight'
                }
                title={
                  stageCurationAction === 'spotlight'
                    ? 'Unpin from Stage Spotlight'
                    : 'Pin to Tier 01 Spotlight (Admin)'
                }
                className={`min-h-[34px] px-2.5 py-1.5 rounded-full border font-mono text-[9.5px] uppercase tracking-[0.12em] inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                  stageCurationAction === 'spotlight'
                    ? 'border-amber-400/80 bg-amber-500/25 text-amber-100 hover:bg-amber-500/35'
                    : 'border-white/20 bg-white/5 text-zinc-200 hover:border-amber-400/60 hover:text-amber-200'
                }`}
              >
                <Pin size={11} />
                <span>{stageCurationAction === 'spotlight' ? 'Unpin' : 'Pin'}</span>
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
};

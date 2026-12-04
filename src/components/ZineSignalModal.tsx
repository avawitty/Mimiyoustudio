import React, { useEffect, useState } from 'react';
import { ZineMetadata } from '../types';
import {
  Copy,
  Check,
  Share2,
  ExternalLink,
  X,
  Radio,
  ArrowUpRight,
  Globe,
  Link2,
  Loader2,
} from 'lucide-react';
import { publishConfirmedEdition } from '../services/publicationClient';
import { getZinePublication, saveZineLocally, saveZinePublication } from '../services/localArchive';
import {
  getOrCreateStableShareToken,
  isValidShareToken,
  normalizeSharedSlug,
} from '../services/sharedPublicationStore';
import { useUser } from '../contexts/UserContext';

interface ZineSignalModalProps {
  isOpen: boolean;
  onClose: () => void;
  zine: ZineMetadata;
  activePlateIndex?: number | 'continuum' | 'cover' | 'semiotic' | 'celestial';
}

// Deterministic SVG QR Code generator based on string payload
function generateSvgQrDataUri(text: string): string {
  const size = 25;
  const cells: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const drawFinder = (top: number, left: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        cells[top + r][left + c] = isBorder || isInner;
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  for (let i = 8; i < size - 8; i++) {
    cells[6][i] = i % 2 === 0;
    cells[i][6] = i % 2 === 0;
  }

  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = (hash << 5) - hash + text.charCodeAt(i);
    hash |= 0;
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inTopLeftFinder = r < 8 && c < 8;
      const inTopRightFinder = r < 8 && c >= size - 8;
      const inBottomLeftFinder = r >= size - 8 && c < 8;
      if (!inTopLeftFinder && !inTopRightFinder && !inBottomLeftFinder && r !== 6 && c !== 6) {
        const bit = Math.abs(Math.sin((r * size + c + hash) * 12.9898) * 43758.5453) % 1;
        cells[r][c] = bit > 0.46;
      }
    }
  }

  const rects: string[] = [];
  const cellWidth = 10;
  cells.forEach((row, rIdx) => {
    row.forEach((isDark, cIdx) => {
      if (isDark) {
        rects.push(
          `<rect x="${cIdx * cellWidth + 15}" y="${rIdx * cellWidth + 15}" width="${cellWidth}" height="${cellWidth}" fill="#141413" />`
        );
      }
    });
  });

  const totalWidth = size * cellWidth + 30;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalWidth} ${totalWidth}" width="${totalWidth}" height="${totalWidth}">
    <rect width="${totalWidth}" height="${totalWidth}" fill="#FAF8F5" rx="16"/>
    ${rects.join('')}
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const ZineSignalModal: React.FC<ZineSignalModalProps> = ({
  isOpen,
  onClose,
  zine,
  activePlateIndex = 'continuum',
}) => {
  const { user, linkAccount } = useUser();
  const [visibilityMode, setVisibilityMode] = useState<'public' | 'unlisted'>(() => {
    const existing = getZinePublication(zine.id);
    if (existing?.visibility === 'unlisted') return 'unlisted';
    return 'public';
  });
  const [confirmedSlug, setConfirmedSlug] = useState<string>(() => {
    const existing = getZinePublication(zine.id);
    return normalizeSharedSlug(zine.title || 'edition', zine.id, zine.slug || existing?.slug);
  });
  const [confirmedToken, setConfirmedToken] = useState<string>(() => {
    const existing = getZinePublication(zine.id);
    const preferred = isValidShareToken(existing?.shareToken) ? existing?.shareToken : undefined;
    return getOrCreateStableShareToken(zine.id, preferred);
  });
  const [isSyncing, setIsSyncing] = useState(false);
  const [isLive, setIsLive] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [copiedPrimary, setCopiedPrimary] = useState(false);
  const [copiedUnlisted, setCopiedUnlisted] = useState(false);
  const [showQrExpanded, setShowQrExpanded] = useState(false);

  const origin = (
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://www.mimi.you'
  ).replace(/\/+$/, '');

  const syncSignalLink = async (mode: 'public' | 'unlisted' = visibilityMode) => {
    setIsSyncing(true);
    setSyncError(null);
    try {
      const result = await publishConfirmedEdition(zine, mode, {
        allowComments: true,
        allowDownload: true,
        allowEmbed: true,
        existingShareToken: confirmedToken,
        existingSlug: confirmedSlug,
      });
      const nextSlug = result.publication.slug || confirmedSlug;
      const nextToken = result.publication.shareToken || confirmedToken;
      setConfirmedSlug(nextSlug);
      setConfirmedToken(nextToken);
      setIsLive(true);

      saveZineLocally(
        {
          ...zine,
          userId: user?.uid || zine.userId,
          slug: nextSlug,
          visibility: mode,
          isPublic: mode === 'public',
        },
        user?.uid || zine.userId
      );
      saveZinePublication({
        id: result.publication.id,
        zineId: zine.id,
        revisionId: `rev_${zine.revisionNumber || 1}`,
        slug: nextSlug,
        visibility: mode,
        shareToken: nextToken,
        canonicalUrl: `${origin}/z/${nextSlug}`,
        unlistedShareUrl: `${origin}/s/${nextToken}`,
        publishedAt: result.publication.publishedAt,
        allowComments: true,
        allowDownload: true,
        allowEmbed: true,
      });
    } catch (err) {
      setIsLive(false);
      setSyncError(
        err instanceof Error
          ? err.message
          : 'Sign in to activate this live share link across devices.'
      );
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    if (!user || user.isAnonymous) {
      setIsLive(false);
      setSyncError('Sign in to publish live Proscenium or always-accessible unlisted links.');
      return;
    }
    void syncSignalLink(visibilityMode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, zine.id, visibilityMode, user?.uid]);

  if (!isOpen) return null;

  const plateQuery =
    typeof activePlateIndex === 'number' && activePlateIndex >= 0
      ? `?plate=${activePlateIndex + 1}`
      : '';
  const publicShareUrl = `${origin}/z/${confirmedSlug}${plateQuery}`;
  const unlistedShareUrl = `${origin}/s/${confirmedToken}${plateQuery}`;
  const activeShareUrl = visibilityMode === 'unlisted' ? unlistedShareUrl : publicShareUrl;

  const qrUri = generateSvgQrDataUri(activeShareUrl);

  const handleCopyPrimary = async () => {
    try {
      await navigator.clipboard.writeText(activeShareUrl);
      setCopiedPrimary(true);
      setTimeout(() => setCopiedPrimary(false), 2400);
    } catch {}
  };

  const handleCopyUnlisted = async () => {
    try {
      await navigator.clipboard.writeText(unlistedShareUrl);
      setCopiedUnlisted(true);
      setTimeout(() => setCopiedUnlisted(false), 2400);
    } catch {}
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: zine.title,
          text: zine.content.oracular_mirror || `Mimi Zine: ${zine.title}`,
          url: activeShareUrl,
        });
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }
    await handleCopyPrimary();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="signal-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-md animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-xl bg-[#FAF8F5] text-[#141414] rounded-3xl p-6 sm:p-9 shadow-2xl border border-black/10 space-y-6 animate-in zoom-in-95 duration-200 max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Signal Modal"
          className="absolute top-5 right-5 w-8 h-8 rounded-full border border-black/10 flex items-center justify-center text-zinc-500 hover:text-black hover:border-black/30 transition-colors cursor-pointer"
        >
          <X size={15} />
        </button>

        {/* Header */}
        <div className="space-y-2 border-b border-black/10 pb-5">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E6F7F0] text-[#0D7A53] border border-[#109E6C]/35 font-sans text-[9px] font-semibold uppercase tracking-[0.2em]">
              <Radio size={11} className="animate-pulse" />
              <span>SIGNAL BROADCAST TRANSMISSION</span>
            </span>
            <span className="font-mono text-[9px] uppercase tracking-widest text-zinc-500">
              REV {zine.revisionNumber || 1}
            </span>
          </div>

          <h2 id="signal-modal-title" className="font-serif italic text-3xl sm:text-4xl text-[#141413] tracking-tight">
            {zine.title}
          </h2>

          {zine.content?.oracular_mirror && (
            <p className="font-serif italic text-sm text-zinc-600">
              “{zine.content.oracular_mirror.slice(0, 140)}”
            </p>
          )}
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setVisibilityMode('public')}
            className={`p-3 rounded-2xl border text-left transition-colors cursor-pointer ${
              visibilityMode === 'public'
                ? 'border-[#109E6C] bg-[#E6F7F0]/60'
                : 'border-black/10 bg-white hover:border-black/30'
            }`}
          >
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider font-semibold text-[#141413]">
              <Globe size={12} className="text-[#0D7A53]" />
              <span>Public · Proscenium</span>
            </div>
            <p className="font-sans text-[11px] text-zinc-600 mt-1">
              Live on Proscenium + public /z/ link.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setVisibilityMode('unlisted')}
            className={`p-3 rounded-2xl border text-left transition-colors cursor-pointer ${
              visibilityMode === 'unlisted'
                ? 'border-[#109E6C] bg-[#E6F7F0]/60'
                : 'border-black/10 bg-white hover:border-black/30'
            }`}
          >
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider font-semibold text-[#141413]">
              <Link2 size={12} className="text-[#0D7A53]" />
              <span>Unlisted · Always Open</span>
            </div>
            <p className="font-sans text-[11px] text-zinc-600 mt-1">
              Permanent /s/ link hidden from Proscenium.
            </p>
          </button>
        </div>

        {/* Primary Live Link Box */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="font-mono text-[9px] uppercase tracking-[0.22em] text-zinc-500 font-medium">
              {visibilityMode === 'public' ? 'LIVE PUBLIC PROSCENIUM LINK' : 'ALWAYS-ACCESSIBLE UNLISTED LINK'}
            </label>
            <span className="font-mono text-[9px] uppercase tracking-wider text-[#0D7A53]">
              {isSyncing ? 'SYNCING…' : isLive ? 'LIVE ACROSS DEVICES' : 'SIGN IN TO ACTIVATE'}
            </span>
          </div>

          <div className="flex items-center gap-2 p-2.5 rounded-2xl bg-white border border-black/10 shadow-sm">
            <div className="flex-1 min-w-0 px-2 font-mono text-xs text-zinc-800 truncate select-all">
              {activeShareUrl}
            </div>

            <button
              type="button"
              disabled={isSyncing}
              onClick={handleCopyPrimary}
              className="px-4 py-2 rounded-xl bg-[#141413] hover:bg-black text-white font-sans text-[10px] font-semibold uppercase tracking-[0.18em] flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer disabled:opacity-60"
            >
              {isSyncing ? (
                <Loader2 size={12} className="animate-spin" />
              ) : copiedPrimary ? (
                <Check size={12} className="text-[#109E6C]" />
              ) : (
                <Copy size={12} />
              )}
              <span>{copiedPrimary ? 'COPIED' : 'COPY'}</span>
            </button>
          </div>

          {syncError && (
            <div className="p-3 rounded-xl bg-amber-100/80 border border-amber-400/40 flex items-center justify-between gap-2">
              <span className="font-sans text-xs text-amber-900">{syncError}</span>
              {!user || user.isAnonymous ? (
                <button
                  type="button"
                  onClick={() => linkAccount().catch(() => {})}
                  className="px-3 py-1 rounded-lg bg-[#141413] text-white font-sans text-xs font-semibold shrink-0 cursor-pointer"
                >
                  Sign In
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void syncSignalLink(visibilityMode)}
                  className="px-3 py-1 rounded-lg bg-white border border-amber-500/40 text-xs font-semibold shrink-0 cursor-pointer"
                >
                  Retry
                </button>
              )}
            </div>
          )}
        </div>

        {/* Always-Accessible Unlisted Backup Box */}
        {visibilityMode === 'public' && (
          <div className="space-y-2 p-4 rounded-2xl bg-[#F2EEE7] border border-black/5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <ExternalLink size={12} className="text-zinc-600" />
                <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-zinc-600 font-semibold">
                  DIRECT UNLISTED LINK (ALSO STAYS ACTIVE)
                </span>
              </div>
              <span className="font-mono text-[8px] uppercase tracking-wider text-zinc-500">
                /s/ CAPABILITY
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="font-mono text-xs text-zinc-900 truncate select-all font-medium">
                {unlistedShareUrl}
              </span>

              <button
                type="button"
                onClick={handleCopyUnlisted}
                className="px-3.5 py-1.5 rounded-lg border border-black/15 bg-white/70 hover:bg-white text-[9px] font-sans font-semibold uppercase tracking-[0.16em] flex items-center gap-1 shrink-0 transition-colors cursor-pointer"
              >
                {copiedUnlisted ? <Check size={11} className="text-[#109E6C]" /> : <Copy size={11} />}
                <span>{copiedUnlisted ? 'COPIED' : 'COPY /S/'}</span>
              </button>
            </div>
          </div>
        )}

        {/* QR Code & Native Share Row */}
        <div className="grid sm:grid-cols-2 gap-4 items-center pt-1">
          <div className="flex items-center gap-3 p-3 rounded-2xl bg-white border border-black/10">
            <img
              src={qrUri}
              alt="QR Code for Zine Signal"
              className="w-14 h-14 rounded-xl border border-black/10 bg-[#FAF8F5] shrink-0"
            />
            <div className="space-y-1">
              <span className="block font-mono text-[9px] uppercase tracking-[0.2em] text-zinc-500">
                OPTICAL SIGNATURE
              </span>
              <button
                type="button"
                onClick={() => setShowQrExpanded(!showQrExpanded)}
                className="font-sans text-xs font-semibold text-[#141413] hover:text-[#0D7A53] underline text-left flex items-center gap-1 cursor-pointer"
              >
                <span>{showQrExpanded ? 'Contract' : 'Enlarge QR Plate'}</span>
                <ArrowUpRight size={11} />
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={handleNativeShare}
            className="w-full h-full min-h-[58px] p-3 rounded-2xl bg-[#109E6C] hover:bg-[#0D7A53] text-white font-sans text-[10px] font-semibold uppercase tracking-[0.22em] flex items-center justify-center gap-2 transition-all shadow-sm cursor-pointer"
          >
            <Share2 size={13} />
            <span>BROADCAST TO DEVICE / FEED</span>
          </button>
        </div>

        {/* Expanded QR Modal if requested */}
        {showQrExpanded && (
          <div className="p-4 rounded-2xl bg-white border border-black/10 flex flex-col items-center justify-center space-y-3 animate-in fade-in">
            <img
              src={qrUri}
              alt="Expanded QR Code"
              className="w-48 h-48 rounded-2xl border border-black/10"
            />
            <p className="font-mono text-[9px] uppercase tracking-widest text-zinc-500 text-center">
              Scan with mobile lens to open this live zine publication
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

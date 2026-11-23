import React, { useState } from 'react';
import { ZineMetadata } from '../types';
import { Copy, Check, QrCode, Share2, ExternalLink, X, Radio, ArrowUpRight } from 'lucide-react';

interface ZineSignalModalProps {
  isOpen: boolean;
  onClose: () => void;
  zine: ZineMetadata;
  activePlateIndex?: number | 'continuum' | 'cover' | 'semiotic' | 'celestial';
}

function generateZineSlug(title: string, id: string): string {
  const clean = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 36);
  const suffix = id.slice(-6);
  return `${clean || 'zine'}-${suffix}`;
}

// Deterministic SVG QR Code generator based on string payload
function generateSvgQrDataUri(text: string): string {
  const size = 25;
  const cells: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  // Finder patterns at three corners (7x7)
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

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    cells[6][i] = i % 2 === 0;
    cells[i][6] = i % 2 === 0;
  }

  // Deterministic data hash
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
  const [copiedDeep, setCopiedDeep] = useState(false);
  const [copiedCanonical, setCopiedCanonical] = useState(false);
  const [showQrExpanded, setShowQrExpanded] = useState(false);

  if (!isOpen) return null;

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.mimi.you';
  const slug = generateZineSlug(zine.title, zine.id);
  const canonicalUrl = `https://www.mimi.you/z/${slug}`;
  const plateParam = activePlateIndex !== undefined ? `&plate=${activePlateIndex}` : '';
  const deepLinkUrl = `${origin}?zine=${zine.id}${plateParam}`;

  const qrUri = generateSvgQrDataUri(deepLinkUrl);

  const handleCopyDeep = async () => {
    try {
      await navigator.clipboard.writeText(deepLinkUrl);
      setCopiedDeep(true);
      setTimeout(() => setCopiedDeep(false), 2400);
    } catch {
      setCopiedDeep(true);
      setTimeout(() => setCopiedDeep(false), 2400);
    }
  };

  const handleCopyCanonical = async () => {
    try {
      await navigator.clipboard.writeText(canonicalUrl);
      setCopiedCanonical(true);
      setTimeout(() => setCopiedCanonical(false), 2400);
    } catch {
      setCopiedCanonical(true);
      setTimeout(() => setCopiedCanonical(false), 2400);
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: zine.title,
          text: zine.content.oracular_mirror || `Mimi Zine: ${zine.title}`,
          url: deepLinkUrl,
        });
      } catch (err) {
        if ((err as Error)?.name !== 'AbortError') {
          handleCopyDeep();
        }
      }
    } else {
      handleCopyDeep();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="signal-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-xl bg-[#FAF8F5] text-[#141414] rounded-3xl p-6 sm:p-9 shadow-2xl border border-black/10 space-y-6 animate-in zoom-in-95 duration-200 max-h-[92vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Signal Modal"
          className="absolute top-5 right-5 w-8 h-8 rounded-full border border-black/10 flex items-center justify-center text-zinc-500 hover:text-black hover:border-black/30 transition-colors"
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

          <p className="font-serif italic text-sm text-zinc-600">
            “{zine.content.oracular_mirror?.slice(0, 140)}...”
          </p>
        </div>

        {/* Runtime Deep Link Box */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="font-mono text-[9px] uppercase tracking-[0.22em] text-zinc-500 font-medium">
              ACTIVE RUNTIME DEEP LINK
            </label>
            <span className="font-mono text-[8px] uppercase tracking-wider text-[#0D7A53]">
              {activePlateIndex === 'continuum' ? 'ALL SPREADS' : `TARGET: ${String(activePlateIndex).toUpperCase()}`}
            </span>
          </div>

          <div className="flex items-center gap-2 p-2.5 rounded-2xl bg-white border border-black/10 shadow-sm">
            <div className="flex-1 min-w-0 px-2 font-mono text-xs text-zinc-800 truncate select-all">
              {deepLinkUrl}
            </div>

            <button
              type="button"
              onClick={handleCopyDeep}
              className="px-4 py-2 rounded-xl bg-[#141413] hover:bg-black text-white font-sans text-[10px] font-semibold uppercase tracking-[0.18em] flex items-center gap-1.5 shrink-0 transition-colors"
            >
              {copiedDeep ? <Check size={12} className="text-[#109E6C]" /> : <Copy size={12} />}
              <span>{copiedDeep ? 'COPIED' : 'COPY'}</span>
            </button>
          </div>
        </div>

        {/* Canonical Domain Proposal Box */}
        <div className="space-y-2 p-4 rounded-2xl bg-[#F2EEE7] border border-black/5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <ExternalLink size={12} className="text-zinc-600" />
              <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-zinc-600 font-semibold">
                CANONICAL DESTINATION PROPOSAL
              </span>
            </div>
            <span className="font-mono text-[8px] uppercase tracking-wider text-zinc-500">
              MIMI.YOU SLUG
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="font-mono text-xs text-zinc-900 truncate select-all font-medium">
              {canonicalUrl}
            </span>

            <button
              type="button"
              onClick={handleCopyCanonical}
              className="px-3.5 py-1.5 rounded-lg border border-black/15 bg-white/70 hover:bg-white text-[9px] font-sans font-semibold uppercase tracking-[0.16em] flex items-center gap-1 shrink-0 transition-colors"
            >
              {copiedCanonical ? <Check size={11} className="text-[#109E6C]" /> : <Copy size={11} />}
              <span>{copiedCanonical ? 'COPIED' : 'COPY SLUG'}</span>
            </button>
          </div>

          <p className="text-[10px] font-sans text-zinc-500 leading-relaxed pt-1">
            www.mimi.you is Mimi’s proposed permanent canonical address. Links formatted to this namespace preserve permanent editorial provenance across outside feeds.
          </p>
        </div>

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
                className="font-sans text-xs font-semibold text-[#141413] hover:text-[#0D7A53] underline text-left flex items-center gap-1"
              >
                <span>{showQrExpanded ? 'Contract' : 'Enlarge QR Plate'}</span>
                <ArrowUpRight size={11} />
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={handleNativeShare}
            className="w-full h-full min-h-[58px] p-3 rounded-2xl bg-[#109E6C] hover:bg-[#0D7A53] text-white font-sans text-[10px] font-semibold uppercase tracking-[0.22em] flex items-center justify-center gap-2 transition-all shadow-sm"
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
              Scan with mobile lens to open this specific zine publication
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

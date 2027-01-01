import React, { useEffect, useMemo, useRef } from 'react';
import {
  type ProsceniumFramingId,
  getProsceniumFramingOption,
} from '../data/mimiCanonSlots';
import {
  buildCdnSrcSet,
  getDirectFallbackMediaUrl,
  resolveCdnMediaUrl,
} from '../services/mediaCdn';
import { isConstrainedMobileBrowser } from '../utils/mobileRuntime';

export type ProsceniumFrameFit = 'cover' | 'contain';

interface ProsceniumPlateFrameProps {
  framingId: ProsceniumFramingId;
  fit?: ProsceniumFrameFit;
  imageUrl?: string;
  videoUrl?: string;
  alt: string;
  slotCode?: string;
  captionCode?: string;
  objectPositionClass?: string;
  onImageError?: (e: React.SyntheticEvent<HTMLImageElement>) => void;
  hoverZoom?: boolean;
  className?: string;
}

/**
 * Renders any Mimi onboarding reference plate, generated spin-off, or motion film
 * inside an authentic Proscenium exhibition framing register (Full-Bleed,
 * Bifocal Ivory Mat, Bifocal Obsidian Vault, 1:1 Contact Sheet Proof, or 16:9 Proscenium Aperture).
 */
export const ProsceniumPlateFrame: React.FC<ProsceniumPlateFrameProps> = ({
  framingId,
  fit = 'cover',
  imageUrl,
  videoUrl,
  alt,
  slotCode = '001 / 003',
  captionCode,
  objectPositionClass = 'object-center',
  onImageError,
  hoverZoom = false,
  className = '',
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mobileConstrained = useMemo(() => isConstrainedMobileBrowser(), []);
  const framing = getProsceniumFramingOption(framingId);
  const fitClass = fit === 'contain' ? 'object-contain' : `object-cover ${objectPositionClass}`;
  const zoomClass = hoverZoom && fit === 'cover' ? 'group-hover:scale-[1.015] transition-transform duration-200' : '';

  const resolvedVideoUrl = videoUrl ? resolveCdnMediaUrl(videoUrl, { disableOptimizer: true }) : undefined;
  const targetWidth = mobileConstrained ? 720 : 1080;
  const resolvedImageUrl = imageUrl ? resolveCdnMediaUrl(imageUrl, { width: targetWidth, quality: 80 }) : undefined;
  const resolvedImageSrcSet = imageUrl
    ? buildCdnSrcSet(imageUrl, mobileConstrained ? [360, 640, 840] : [480, 960, 1440], { quality: 80 })
    : undefined;
  const directFallbackUrl = imageUrl ? getDirectFallbackMediaUrl(imageUrl) : '';

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !resolvedVideoUrl || typeof IntersectionObserver === 'undefined') return;
    el.defaultMuted = true;
    el.muted = true;
    el.playsInline = true;
    el.setAttribute('webkit-playsinline', 'true');
    const prefersReduced =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (!entry.isIntersecting && !el.paused) {
          el.pause();
        } else if (entry.isIntersecting && !prefersReduced && el.paused) {
          void el.play().catch(() => {});
        }
      },
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [resolvedVideoUrl]);

  const handleImgError = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (
      directFallbackUrl &&
      img.dataset.cdnFallbackApplied !== '1' &&
      img.src !== directFallbackUrl
    ) {
      img.dataset.cdnFallbackApplied = '1';
      img.srcset = '';
      img.src = directFallbackUrl;
      return;
    }
    onImageError?.(e);
  };

  const renderMedia = (bgClass: string) => {
    if (resolvedVideoUrl) {
      return (
        <video
          ref={(node) => {
            videoRef.current = node;
            if (node) {
              node.defaultMuted = true;
              node.muted = true;
              node.playsInline = true;
              node.setAttribute('webkit-playsinline', 'true');
            }
          }}
          key={resolvedVideoUrl}
          src={resolvedVideoUrl}
          poster={resolvedImageUrl || undefined}
          controls
          playsInline
          muted
          loop
          autoPlay
          preload="metadata"
          className={`w-full h-full ${fit === 'contain' ? 'object-contain' : 'object-cover'} ${bgClass}`}
        />
      );
    }
    if (resolvedImageUrl) {
      return (
        <img
          src={resolvedImageUrl}
          srcSet={resolvedImageSrcSet}
          sizes="(max-width: 640px) 92vw, (max-width: 1024px) 48vw, 33vw"
          alt={alt}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={handleImgError}
          className={`w-full h-full ${fitClass} ${zoomClass} ${bgClass}`}
        />
      );
    }
    return (
      <div className={`w-full h-full flex items-center justify-center p-6 font-serif italic text-xl ${bgClass}`}>
        {alt}
      </div>
    );
  };

  if (framingId === 'bifocal_ivory') {
    return (
      <div
        data-framing="bifocal_ivory"
        className={`w-full aspect-[4/5] bg-[#FAF8F5] text-[#141413] p-4 sm:p-5 flex flex-col justify-between relative overflow-hidden ${className}`}
      >
        {/* Architectural Corner Brackets */}
        <span aria-hidden="true" className="pointer-events-none absolute top-2.5 left-2.5 w-2.5 h-2.5 border-t border-l border-[#141413]/45" />
        <span aria-hidden="true" className="pointer-events-none absolute top-2.5 right-2.5 w-2.5 h-2.5 border-t border-r border-[#141413]/45" />
        <span aria-hidden="true" className="pointer-events-none absolute bottom-2.5 left-2.5 w-2.5 h-2.5 border-b border-l border-[#141413]/45" />
        <span aria-hidden="true" className="pointer-events-none absolute bottom-2.5 right-2.5 w-2.5 h-2.5 border-b border-r border-[#141413]/45" />

        <div className="flex-1 min-h-0 border border-[#D8D3CA] bg-[#F1ECE3] overflow-hidden">
          {renderMedia('bg-[#F1ECE3]')}
        </div>

        <div className="pt-2.5 flex items-center justify-between gap-2 font-mono text-[8.5px] uppercase tracking-[0.2em] text-[#524E48] tabular-nums">
          <span className="truncate">{captionCode || `BIFOCAL IVORY · ${slotCode}`}</span>
          <span className="text-[#0D7A53] font-semibold shrink-0">{framing.ratioLabel}</span>
        </div>
      </div>
    );
  }

  if (framingId === 'bifocal_obsidian') {
    return (
      <div
        data-framing="bifocal_obsidian"
        className={`w-full aspect-[4/5] bg-[#0F1011] text-[#F2EFE9] p-4 sm:p-5 flex flex-col justify-between relative overflow-hidden ${className}`}
      >
        {/* Double Hairline Interior Vault Border + Pale Lavender Registration Ticks */}
        <span aria-hidden="true" className="pointer-events-none absolute inset-2 border border-white/10" />
        <span aria-hidden="true" className="pointer-events-none absolute top-2 left-2 w-2.5 h-2.5 border-t border-l border-[#B79CED]" />
        <span aria-hidden="true" className="pointer-events-none absolute top-2 right-2 w-2.5 h-2.5 border-t border-r border-[#B79CED]" />
        <span aria-hidden="true" className="pointer-events-none absolute bottom-2 left-2 w-2.5 h-2.5 border-b border-l border-[#B79CED]" />
        <span aria-hidden="true" className="pointer-events-none absolute bottom-2 right-2 w-2.5 h-2.5 border-b border-r border-[#B79CED]" />

        <div className="flex-1 min-h-0 border border-[#B79CED]/35 bg-[#15141A] overflow-hidden relative z-10">
          {renderMedia('bg-[#15141A]')}
        </div>

        <div className="pt-2.5 flex items-center justify-between gap-2 font-mono text-[8.5px] uppercase tracking-[0.2em] text-[#A9A4B4] tabular-nums relative z-10">
          <span className="truncate">{captionCode || `UNIT 7 VAULT · ${slotCode}`}</span>
          <span className="text-[#B79CED] font-semibold shrink-0">{framing.ratioLabel}</span>
        </div>
      </div>
    );
  }

  if (framingId === 'contact_sheet') {
    return (
      <div
        data-framing="contact_sheet"
        className={`w-full aspect-[4/5] bg-[#141413] text-[#E6E2D8] px-3.5 py-3 flex flex-col justify-between overflow-hidden ${className}`}
      >
        <div className="flex items-center justify-between font-mono text-[8px] uppercase tracking-[0.22em] text-[#9A958B] tabular-nums pb-2">
          <span>MIMI 120MM · PROOF</span>
          <span>EXP {slotCode.slice(0, 3)}A</span>
        </div>

        <div className="w-full aspect-square border border-white/20 bg-black overflow-hidden my-auto">
          {renderMedia('bg-black')}
        </div>

        <div className="flex items-center justify-between font-mono text-[8px] uppercase tracking-[0.22em] text-[#9A958B] tabular-nums pt-2">
          <span className="truncate">{captionCode || 'CONTACT SHEET · 1:1'}</span>
          <span className="text-[#E6E2D8] shrink-0">1:1</span>
        </div>
      </div>
    );
  }

  if (framingId === 'widescreen_proscenium') {
    return (
      <div
        data-framing="widescreen_proscenium"
        className={`w-full aspect-[4/5] bg-[#111111] text-[#F2EFE9] px-3 py-4 flex flex-col justify-between overflow-hidden ${className}`}
      >
        <div className="flex items-center justify-between font-mono text-[8px] uppercase tracking-[0.22em] text-[#8E8A82] tabular-nums">
          <span>PROSCENIUM APERTURE</span>
          <span>16:9</span>
        </div>

        <div className="w-full aspect-video border-y border-white/20 bg-black overflow-hidden my-auto">
          {renderMedia('bg-black')}
        </div>

        <div className="flex items-center justify-between font-mono text-[8px] uppercase tracking-[0.22em] text-[#8E8A82] tabular-nums">
          <span className="truncate">{captionCode || `STAGE FRAME · ${slotCode}`}</span>
          <span className="text-[#109E6C] shrink-0">STAGE</span>
        </div>
      </div>
    );
  }

  // Default: full_bleed (4:5 edge-to-edge Proscenium plate)
  return (
    <div
      data-framing="full_bleed"
      className={`w-full aspect-[4/5] bg-[#141413] overflow-hidden relative ${className}`}
    >
      {renderMedia('bg-[#141413]')}
    </div>
  );
};

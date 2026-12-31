import React from 'react';
import { PublicationPlateItem } from '../types';
import { Sparkles, Maximize2, Code2 } from 'lucide-react';
import { MimiWordmark } from './MimiWordmark';
import { UseDollPassportTag } from './UseDollPassportModal';
import {
  normalizeEditorialSentenceCase,
  toEditorialTitleCase,
} from '../utils/zineLogic';

interface PressProofLightboxProps {
  plate: PublicationPlateItem;
  totalPlates: number;
  zineTitle: string;
  provenanceCode: string;
  previewMode: 'mobile' | 'desktop';
  disableInternalTear?: boolean;
  onExpandLightbox?: () => void;
  onOpenEmbed?: () => void;
  onUseDollPassport?: () => void;
  dollPassportOverrideUrl?: string;
}

export const PressProofLightbox: React.FC<PressProofLightboxProps> = ({
  plate,
  totalPlates,
  zineTitle,
  provenanceCode,
  previewMode,
  disableInternalTear = false,
  onExpandLightbox,
  onOpenEmbed,
  onUseDollPassport,
  dollPassportOverrideUrl,
}) => {
  const isMobileStage = previewMode === 'mobile';
  const [animKey, setAnimKey] = React.useState(plate.plateNumber);
  const [isTearing, setIsTearing] = React.useState(false);

  React.useEffect(() => {
    if (disableInternalTear) {
      setAnimKey(plate.plateNumber);
      setIsTearing(false);
      return;
    }
    if (plate.plateNumber !== animKey) {
      setIsTearing(true);
      const t = setTimeout(() => {
        setAnimKey(plate.plateNumber);
        setIsTearing(false);
      }, 400);
      return () => clearTimeout(t);
    }
  }, [plate.plateNumber, disableInternalTear]);

  return (
    <div className="w-full flex justify-center items-center py-3">
      {/* Dark Gallery Stage Box with Physical Tear-Off & Perforated Edge */}
      <div
        key={disableInternalTear ? undefined : animKey}
        className={`w-full transition-all duration-300 rounded-3xl bg-[#121214] text-[#F8FAFC] border border-zinc-800 p-5 sm:p-7 shadow-2xl space-y-5 perforated-top-edge ${
          isMobileStage ? 'max-w-[380px]' : 'max-w-2xl'
        } ${disableInternalTear ? '' : isTearing ? 'animate-zine-tear' : 'animate-zine-slide'}`}
      >
        {/* Stage Header Line */}
        <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.22em] text-zinc-400 border-b border-zinc-800 pb-3">
          <span className="truncate max-w-[200px]">{zineTitle}</span>
          <span className="shrink-0">
            {plate.plateCode} · {plate.plateNumber}/{totalPlates}
          </span>
        </div>

        {/* Edition Plate Tag & Title */}
        <div className="space-y-1.5">
          <span className="font-mono text-[9.5px] uppercase tracking-[0.24em] text-emerald-400 font-semibold block">
            {plate.subhead || `EDITION PLATE ${plate.plateNumber}`}
          </span>
          <h2 className="font-serif italic text-2xl sm:text-3xl text-white leading-tight">
            {toEditorialTitleCase(plate.headline)}
          </h2>
        </div>

        {/* Artwork Stage Frame */}
        <div className="relative rounded-2xl overflow-hidden bg-black/60 border border-zinc-800 aspect-[4/3] flex items-center justify-center group">
          {(dollPassportOverrideUrl || plate.imageUrl) ? (
            <img
              src={dollPassportOverrideUrl || plate.imageUrl || undefined}
              alt={plate.headline}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="p-6 text-center space-y-2">
              <Sparkles size={24} className="mx-auto text-emerald-400 opacity-60" />
              <p className="font-serif italic text-sm text-zinc-400">
                {plate.imagePrompt || 'Visual frequency pending accession'}
              </p>
            </div>
          )}

          {onUseDollPassport && (dollPassportOverrideUrl || plate.imageUrl) && (
            <UseDollPassportTag
              hasOverride={Boolean(dollPassportOverrideUrl)}
              onClick={onUseDollPassport}
              className="absolute top-3 left-3 z-10"
            />
          )}

          {/* Provenance Badge */}
          <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-md bg-black/75 backdrop-blur-md text-zinc-300 font-mono text-[9px] uppercase tracking-wider border border-white/10">
            MIMI ARCHIVE // {plate.plateCode}
          </span>

          {onExpandLightbox && (
            <button
              type="button"
              onClick={onExpandLightbox}
              aria-label="Expand Lightbox Stage"
              className="absolute top-3 right-3 p-2 rounded-full bg-black/60 text-white opacity-0 group-hover:opacity-100 transition-opacity backdrop-blur-xs border border-white/20 hover:scale-110"
            >
              <Maximize2 size={13} />
            </button>
          )}
        </div>

        {/* Literary Prose Description */}
        <p className="font-serif italic text-sm sm:text-base text-zinc-300 leading-relaxed">
          “{normalizeEditorialSentenceCase(plate.bodyCopy)}”
        </p>

        {/* Bottom Metadata Bar */}
        <div className="pt-3 border-t border-zinc-800 flex flex-wrap items-center justify-between gap-2 font-mono text-[9.5px] uppercase tracking-[0.22em] text-zinc-500">
          <div className="flex items-center gap-2">
            <MimiWordmark height={15} variant="white" title={null} className="opacity-85" />
            <span>MIMI::YOU / PRESS PROOF</span>
          </div>
          <div className="flex items-center gap-2.5">
            {onOpenEmbed && (
              <button
                type="button"
                data-testid="lightbox-embed-btn"
                onClick={onOpenEmbed}
                className="px-2.5 py-1 rounded-lg border border-white/15 bg-white/5 hover:border-emerald-400/60 hover:text-emerald-300 text-zinc-300 font-mono text-[9px] uppercase tracking-wider inline-flex items-center gap-1 transition-colors cursor-pointer"
                title="Open Embed Distribution for this edition"
              >
                <Code2 size={11} />
                <span>Embed</span>
              </button>
            )}
            <span className="text-amber-300/80">{provenanceCode}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

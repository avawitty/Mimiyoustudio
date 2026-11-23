import React, { useState } from 'react';
import { ZineAnnotation, StickyNoteColor, AnnotationType } from '../types';
import { VoiceMemoPlayer } from './VoiceMemoPlayer';
import {
  Trash2,
  ExternalLink,
  Quote,
  Image as ImageIcon,
  X,
  Play,
  Pause,
  Eye,
  Radio,
  Music,
  FolderArchive,
  Volume2,
} from 'lucide-react';

interface InlineStickyNoteCardProps {
  annotation: ZineAnnotation;
  onDelete?: (id: string) => void;
  canDelete?: boolean;
  compact?: boolean;
  onSelectAnchor?: (annotation: ZineAnnotation) => void;
  className?: string;
}

const COLOR_MAP: Record<
  StickyNoteColor,
  {
    bg: string;
    border: string;
    badgeBg: string;
    badgeText: string;
    foldedCorner: string;
    shadow: string;
  }
> = {
  amber: {
    bg: 'bg-[#FEF9C3] dark:bg-[#713F12]/30 text-[#451A03] dark:text-[#FEF08A]',
    border: 'border-[#FDE047] dark:border-[#A16207]',
    badgeBg: 'bg-[#FEF08A]/70 text-[#854D0E] dark:bg-[#A16207]/40 dark:text-[#FEF08A]',
    badgeText: 'text-[#854D0E] dark:text-[#FEF08A]',
    foldedCorner: 'border-t-[#EAB308]/40 border-r-[#CA8A04]/60',
    shadow: 'shadow-[0_4px_12px_rgba(202,138,4,0.15)]',
  },
  bone: {
    bg: 'bg-[#FAF7F2] dark:bg-[#27272A] text-[#292524] dark:text-[#F5F5F4]',
    border: 'border-[#E7E5E4] dark:border-[#44403C]',
    badgeBg: 'bg-[#E7E5E4]/80 text-[#57534E] dark:bg-[#44403C] dark:text-[#D6D3D1]',
    badgeText: 'text-[#57534E] dark:text-[#D6D3D1]',
    foldedCorner: 'border-t-[#D6D3D1] border-r-[#A8A29E]',
    shadow: 'shadow-[0_4px_12px_rgba(0,0,0,0.08)]',
  },
  rose: {
    bg: 'bg-[#FEE2E2] dark:bg-[#881337]/30 text-[#4C0519] dark:text-[#FECDD3]',
    border: 'border-[#FECACA] dark:border-[#9F1239]',
    badgeBg: 'bg-[#FECDD3]/80 text-[#9F1239] dark:bg-[#9F1239]/50 dark:text-[#FFE4E6]',
    badgeText: 'text-[#9F1239] dark:text-[#FFE4E6]',
    foldedCorner: 'border-t-[#FB7185]/40 border-r-[#E11D48]/60',
    shadow: 'shadow-[0_4px_12px_rgba(225,29,72,0.12)]',
  },
  sage: {
    bg: 'bg-[#DCFCE7] dark:bg-[#064E3B]/30 text-[#052E16] dark:text-[#BBF7D0]',
    border: 'border-[#BBF7D0] dark:border-[#047857]',
    badgeBg: 'bg-[#BBF7D0]/80 text-[#047857] dark:bg-[#047857]/50 dark:text-[#D1FAE5]',
    badgeText: 'text-[#047857] dark:text-[#D1FAE5]',
    foldedCorner: 'border-t-[#34D399]/40 border-r-[#059669]/60',
    shadow: 'shadow-[0_4px_12px_rgba(5,150,105,0.12)]',
  },
  slate: {
    bg: 'bg-[#F1F5F9] dark:bg-[#0F172A]/70 text-[#0F172A] dark:text-[#E2E8F0]',
    border: 'border-[#CBD5E1] dark:border-[#334155]',
    badgeBg: 'bg-[#E2E8F0] text-[#334155] dark:bg-[#334155] dark:text-[#CBD5E1]',
    badgeText: 'text-[#334155] dark:text-[#CBD5E1]',
    foldedCorner: 'border-t-[#94A3B8]/40 border-r-[#64748B]/60',
    shadow: 'shadow-[0_4px_12px_rgba(15,23,42,0.1)]',
  },
};

const TYPE_SYMBOLS: Record<AnnotationType, { label: string; symbol: string }> = {
  annotation: { label: 'Annotation', symbol: '§' },
  counterpoint: { label: 'Counterpoint', symbol: '∷' },
  reference: { label: 'Reference', symbol: '⁂' },
  question: { label: 'Question', symbol: '?' },
  appreciation: { label: 'Appreciation', symbol: '✦' },
};

export const InlineStickyNoteCard: React.FC<InlineStickyNoteCardProps> = ({
  annotation,
  onDelete,
  canDelete = true,
  compact = false,
  onSelectAnchor,
  className = '',
}) => {
  const [showImageZoom, setShowImageZoom] = useState(false);
  const [isAudioExpanded, setIsAudioExpanded] = useState(false);
  const [isMediaPreviewExpanded, setIsMediaPreviewExpanded] = useState(false);

  const color = annotation.stickyColor || 'amber';
  const colorTheme = COLOR_MAP[color] || COLOR_MAP.amber;
  const typeInfo = TYPE_SYMBOLS[annotation.type] || TYPE_SYMBOLS.annotation;

  const formattedDate = new Date(annotation.timestamp).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const effectiveAudioUrl = annotation.audioUrl || annotation.voiceMemoUrl;
  const isSunoLink = Boolean(
    annotation.audioSourceType === 'suno' ||
      (effectiveAudioUrl && effectiveAudioUrl.includes('suno.com'))
  );

  const formatSecs = (sec?: number) => {
    if (!sec || isNaN(sec)) return '0:14';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div
      className={`relative rounded-sm border ${colorTheme.border} ${colorTheme.bg} ${colorTheme.shadow} p-4 transition-all duration-150 ${className}`}
      style={{
        transform: 'rotate(-0.3deg)',
      }}
    >
      {/* Visual Folded Corner in Top-Right */}
      <div
        className="absolute top-0 right-0 w-0 h-0 border-t-[14px] border-r-[14px] border-t-black/10 border-r-transparent pointer-events-none"
        aria-hidden="true"
      />

      {/* Header bar: Pin, Author, Type, Timestamp, Delete */}
      <div className="flex items-start justify-between gap-2 border-b border-black/10 dark:border-white/10 pb-2 mb-2.5">
        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[9px] uppercase tracking-wider">
          <span className="text-base leading-none select-none">📌</span>
          <span className="font-bold tracking-normal">@{annotation.authorHandle}</span>
          <span className="opacity-50">·</span>
          <span
            className={`px-1.5 py-0.5 rounded-sm font-semibold flex items-center gap-0.5 ${colorTheme.badgeBg}`}
          >
            <span className="font-mono">{typeInfo.symbol}</span>
            <span>{typeInfo.label}</span>
          </span>
          <span className="opacity-50">·</span>
          <span className="opacity-70 tabular-nums">{formattedDate}</span>
        </div>

        {canDelete && onDelete && (
          <button
            type="button"
            onClick={() => onDelete(annotation.id)}
            title="Delete this note"
            className="text-black/40 hover:text-red-600 dark:text-white/40 dark:hover:text-red-400 transition-colors p-0.5 cursor-pointer"
          >
            <Trash2 size={11} />
          </button>
        )}
      </div>

      {/* Target Anchor: Quoted text or Media element */}
      {annotation.targetQuote && (
        <div
          onClick={() => onSelectAnchor && onSelectAnchor(annotation)}
          className={`mb-2.5 p-2 rounded-sm bg-black/[0.04] dark:bg-white/[0.06] border-l-2 border-black/30 dark:border-white/30 text-xs font-serif italic cursor-pointer hover:opacity-85 transition-opacity`}
          title="Jump to or inspect quoted passage"
        >
          <div className="flex items-center gap-1 text-[8.5px] font-mono uppercase tracking-wider opacity-60 mb-1">
            <Quote size={9} />
            <span>Passage Anchor</span>
          </div>
          <p className="line-clamp-3">“{annotation.targetQuote}”</p>
        </div>
      )}

      {annotation.targetType === 'media' && (
        <div className="mb-2.5 flex items-center gap-1.5 px-2 py-1 rounded bg-black/[0.04] dark:bg-white/[0.06] text-[9px] font-mono uppercase tracking-wider opacity-80">
          <ImageIcon size={11} className="shrink-0 text-[#109E6C]" />
          <span>Anchored to: {annotation.mediaLabel || 'Plate Artwork / Media'}</span>
        </div>
      )}

      {/* Main Comment Text */}
      {annotation.content && (
        <p className="font-sans text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words">
          {annotation.content}
        </p>
      )}

      {/* INTERACTIVE 'LISTEN / VIEW' BADGES ROW */}
      <div className="mt-3 pt-2.5 border-t border-black/10 dark:border-white/10 flex flex-wrap items-center gap-2">
        {/* 1. Interactive 'LISTEN' Badge */}
        {effectiveAudioUrl && (
          <div className="w-full space-y-2">
            <button
              type="button"
              onClick={() => setIsAudioExpanded((prev) => !prev)}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#109E6C]/50 bg-[#109E6C]/10 hover:bg-[#109E6C]/20 text-[#0D7A53] dark:text-emerald-300 font-mono text-[9.5px] uppercase tracking-wider font-bold transition-all shadow-xs cursor-pointer group"
              title={isSunoLink ? 'Listen to Suno Track' : 'Listen to Audio / Voice Memo'}
            >
              <span className="w-4 h-4 rounded-full bg-[#109E6C] text-white flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                {isAudioExpanded ? <Pause size={9} /> : <Play size={9} className="ml-0.5" />}
              </span>
              <span>
                ▶ LISTEN · {annotation.audioTitle || (isSunoLink ? 'Suno Ambient Track' : 'Voice Memo')} (
                {formatSecs(annotation.voiceMemoDuration)})
              </span>
              {isSunoLink && <ExternalLink size={10} className="opacity-70" />}
            </button>

            {/* Audio Drawer: Player or Suno Embed */}
            {isAudioExpanded && (
              <div className="p-2.5 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 space-y-2 animate-in fade-in duration-150">
                {isSunoLink ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[9px] font-mono opacity-70">
                      <span>SUNO AUDIO STREAM LINK</span>
                      <a
                        href={effectiveAudioUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#109E6C] hover:underline flex items-center gap-0.5"
                      >
                        <span>Open on Suno</span>
                        <ExternalLink size={9} />
                      </a>
                    </div>
                    <p className="font-mono text-xs text-nous-text truncate select-all bg-white dark:bg-black/30 p-2 rounded border border-black/10">
                      {effectiveAudioUrl}
                    </p>
                    <p className="font-serif italic text-xs text-nous-subtle">
                      Curated acoustic stream: Solitairia ambient score with resonant harmonic undertones.
                    </p>
                  </div>
                ) : (
                  <VoiceMemoPlayer
                    audioUrl={effectiveAudioUrl}
                    duration={annotation.voiceMemoDuration}
                  />
                )}
              </div>
            )}
          </div>
        )}

        {/* 2. Interactive 'VIEW' Badge */}
        {annotation.attachedImageUrl && (
          <div className="w-full space-y-2">
            <button
              type="button"
              onClick={() => setIsMediaPreviewExpanded((prev) => !prev)}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-blue-500/40 bg-blue-500/10 hover:bg-blue-500/20 text-blue-800 dark:text-blue-300 font-mono text-[9.5px] uppercase tracking-wider font-bold transition-all shadow-xs cursor-pointer group"
              title="View attached specimen image"
            >
              <Eye size={12} className="text-blue-600 dark:text-blue-400 group-hover:scale-105 transition-transform" />
              <span>
                👁️ VIEW · {annotation.mediaOriginTitle || annotation.attachedImageName || 'Specimen Asset'}
              </span>
              <span className="opacity-60 text-[8px] font-normal">
                [{annotation.mediaSourceType === 'archive' ? 'LOCAL ARCHIVE' : 'UPLOAD'}]
              </span>
            </button>

            {/* Media Specimen Expanded View */}
            {isMediaPreviewExpanded && (
              <div className="p-2.5 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 space-y-2 animate-in fade-in duration-150">
                <div className="flex items-center justify-between text-[9px] font-mono opacity-70">
                  <span>
                    {annotation.mediaSourceType === 'archive'
                      ? 'ARCHIVE POCKET SPECIMEN'
                      : 'ATTACHED DEVICE SPECIMEN'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowImageZoom(true)}
                    className="hover:underline flex items-center gap-0.5 text-[#109E6C]"
                  >
                    <span>Full Lightbox</span>
                    <ExternalLink size={9} />
                  </button>
                </div>
                <div
                  onClick={() => setShowImageZoom(true)}
                  className="w-full max-h-56 rounded-lg overflow-hidden border border-black/15 dark:border-white/15 cursor-zoom-in group"
                >
                  <img
                    src={annotation.attachedImageUrl}
                    alt={annotation.attachedImageName || 'Note attachment'}
                    className="w-full h-auto object-cover group-hover:scale-[1.02] transition-transform"
                  />
                </div>
                {annotation.attachedImageName && (
                  <p className="font-mono text-[9px] opacity-70 truncate">
                    {annotation.attachedImageName}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Image Zoom Modal Lightbox */}
      {showImageZoom && annotation.attachedImageUrl && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 backdrop-blur-sm"
          onClick={() => setShowImageZoom(false)}
        >
          <div
            className="relative max-w-3xl max-h-[90vh] bg-nous-surface rounded-2xl overflow-hidden border border-nous-border p-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowImageZoom(false)}
              className="absolute top-4 right-4 z-10 w-8 h-8 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-black cursor-pointer"
            >
              <X size={16} />
            </button>
            <img
              src={annotation.attachedImageUrl}
              alt={annotation.attachedImageName || 'Zoomed attachment'}
              className="max-h-[80vh] w-auto mx-auto object-contain rounded-xl"
            />
            <div className="mt-2.5 px-2 flex items-center justify-between text-nous-subtle font-mono text-[10px] uppercase tracking-wider">
              <span>{annotation.mediaOriginTitle || annotation.attachedImageName}</span>
              <span>{annotation.mediaSourceType === 'archive' ? 'LOCAL ARCHIVE' : 'DEVICE UPLOAD'}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

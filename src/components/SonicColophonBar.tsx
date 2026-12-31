import React from 'react';
import { Volume2, Pause, Share2, Download } from 'lucide-react';
import { SonicColophonSpec } from '../types/sonicSignature';

interface SonicColophonBarProps {
  spec?: SonicColophonSpec | null;
  editionCode?: string;
  audioUrl?: string | null;
  isPlaying?: boolean;
  onTogglePlay?: () => void;
  onShareAudio?: () => void;
  onDownloadAudio?: () => void;
  variant?: 'monograph' | 'composite' | 'embed';
}

export const SonicColophonBar: React.FC<SonicColophonBarProps> = ({
  spec,
  editionCode = 'MIMI-0001',
  audioUrl,
  isPlaying = false,
  onTogglePlay,
  onShareAudio,
  onDownloadAudio,
  variant = 'monograph',
}) => {
  if (!spec || spec.sourceMode === 'omitted') {
    return null;
  }

  const hasPlayableAudio = Boolean(audioUrl && onTogglePlay);

  if (variant === 'embed') {
    return (
      <div
        data-testid="sonic-colophon-embed"
        className="pt-2 border-t border-current/10 flex flex-wrap items-center justify-between gap-2 font-mono text-[9.5px] tabular-nums opacity-80"
      >
        <div className="flex items-center gap-2 min-w-0">
          <svg
            aria-hidden="true"
            width="16"
            height="12"
            viewBox="0 0 16 12"
            className="text-[#109E6C] shrink-0"
          >
            <line x1="2" y1="4" x2="2" y2="8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            <line x1="5" y1="2" x2="5" y2="10" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            <line x1="8" y1="1" x2="8" y2="11" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            <line x1="11" y1="3" x2="11" y2="9" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            <line x1="14" y1="5" x2="14" y2="7" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
          <span className="truncate">
            Sonic Colophon · {editionCode} · {spec.registrationCode} · {spec.title}
          </span>
        </div>

        {hasPlayableAudio && (
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause edition score' : 'Play edition score'}
              className="px-2.5 py-1 border border-current/20 hover:border-[#109E6C] font-mono text-[9px] uppercase tracking-wider flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              {isPlaying ? <Pause size={10} /> : <Volume2 size={10} />}
              <span>{isPlaying ? 'Pause' : 'Listen'}</span>
            </button>
            {onShareAudio && (
              <button
                type="button"
                onClick={onShareAudio}
                aria-label="Share edition audio"
                title="Share audio"
                className="p-1 border border-current/20 hover:border-[#109E6C] cursor-pointer shrink-0"
              >
                <Share2 size={10} />
              </button>
            )}
            {onDownloadAudio && (
              <button
                type="button"
                onClick={onDownloadAudio}
                aria-label="Download edition audio"
                title="Download audio"
                className="p-1 border border-current/20 hover:border-[#109E6C] cursor-pointer shrink-0"
              >
                <Download size={10} />
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      data-testid={`sonic-colophon-${variant}`}
      className="py-3.5 border-t border-b border-[#D8D3CA] flex flex-wrap items-center justify-between gap-3"
    >
      <div className="flex items-center gap-3 min-w-0">
        {/* Subtle Static SVG Waveform Registration Mark */}
        <svg
          aria-hidden="true"
          width="24"
          height="16"
          viewBox="0 0 24 16"
          className="text-[#0D7A53] shrink-0"
        >
          <line x1="2" y1="6" x2="2" y2="10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="6" y1="3" x2="6" y2="13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="10" y1="5" x2="10" y2="11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="14" y1="1.5" x2="14" y2="14.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="18" y1="4" x2="18" y2="12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="22" y1="6.5" x2="22" y2="9.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>

        <div className="min-w-0 space-y-0.5">
          <div className="font-mono text-[10px] tabular-nums text-[#6E6A63] flex flex-wrap items-center gap-1.5">
            <span className="font-semibold text-[#141413]">Sonic Colophon</span>
            <span aria-hidden="true">·</span>
            <span>{editionCode}</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#0D7A53] font-semibold">{spec.registrationCode}</span>
          </div>
          <p className="font-serif italic text-sm text-[#262523] truncate">
            {spec.creditLine}
          </p>
        </div>
      </div>

      {hasPlayableAudio && (
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="sonic-colophon-play-btn"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause edition score' : 'Play edition score'}
            className="px-3.5 py-2 border border-[#D8D3CA] bg-white hover:border-[#141413] text-[#141413] font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            {isPlaying ? (
              <Pause size={12} className="text-[#109E6C]" />
            ) : (
              <Volume2 size={12} className="text-[#0D7A53]" />
            )}
            <span>{isPlaying ? 'Pause Score' : 'Play Score'}</span>
          </button>
          {onShareAudio && (
            <button
              type="button"
              onClick={onShareAudio}
              aria-label="Share edition audio"
              title="Share MP3 / jingle"
              className="px-2.5 py-2 border border-[#D8D3CA] bg-white hover:border-[#109E6C] text-[#141413] font-mono text-[10px] uppercase tracking-wider flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Share2 size={12} className="text-[#0D7A53]" />
              <span className="hidden sm:inline">Share</span>
            </button>
          )}
          {onDownloadAudio && (
            <button
              type="button"
              onClick={onDownloadAudio}
              aria-label="Download edition audio"
              title="Download MP3 / jingle"
              className="p-2 border border-[#D8D3CA] bg-white hover:border-[#141413] text-[#141413] flex items-center justify-center cursor-pointer shrink-0"
            >
              <Download size={12} />
            </button>
          )}
        </div>
      )}
    </div>
  );
};

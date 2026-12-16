import React, { useState, useRef, useEffect } from 'react';
import { CoverCompositeMonograph as CoverCompositeType, EditorialTitleStyle } from '../types';
import {
  Square,
  Play,
  Pause,
  ExternalLink,
  Sparkles,
  Check,
  Upload,
  Type,
  X,
} from 'lucide-react';
import { SonicSignatureTailorControl } from './SonicSignatureTailorControl';
import {
  EditorialZineMasthead,
  EDITORIAL_TITLE_STYLE_OPTIONS,
  resolveEditorialTitleStyle,
} from './EditorialZineMasthead';
import { LivingMotionCover, isMotionVideoUrl } from './LivingMotionCover';

import {
  extractAudioFileFromDataTransfer,
  ingestDroppedAudioFile,
  resolvePlayableAudioUrl,
} from '../utils/audioAssetIntake';

interface CoverCompositeMonographProps {
  composite: CoverCompositeType;
  onOpenSpecimen?: () => void;
  className?: string;
  userId?: string;
  // Dynamic Zine-Relevant Audio & Stand Media
  zineTitle?: string;
  zineSubtitle?: string;
  zineTone?: string;
  titleStyle?: EditorialTitleStyle;
  onUpdateTitle?: (
    title: string,
    subtitle?: string,
    titleStyle?: EditorialTitleStyle
  ) => void;
  voiceoverUrl?: string;
  isPlayingVoiceover?: boolean;
  onToggleVoiceover?: () => void;
  isLoadingVoiceover?: boolean;
  lyriaMusicUrl?: string;
  customTrackTitle?: string;
  audioSourceType?: 'lyria' | 'uploaded_mp3';
  isGeneratingMusic?: boolean;
  onGenerateLyriaScore?: () => void;
  onReplaceSoundtrack?: (payload: {
    audioUrl: string;
    playbackUrl: string;
    trackTitle: string;
    sourceType: 'lyria' | 'uploaded_mp3';
  }) => void;
  activeCoverMediaUrl?: string;
  onUpdateCoverMediaUrl?: (url: string) => void;
  livingCoverVideoUrl?: string | null;
  livingCoverEnabled?: boolean;
}

export const CoverCompositeMonograph: React.FC<CoverCompositeMonographProps> = ({
  composite,
  onOpenSpecimen,
  className = '',
  userId,
  zineTitle,
  zineSubtitle,
  zineTone,
  titleStyle,
  onUpdateTitle,
  voiceoverUrl: _voiceoverUrl,
  isPlayingVoiceover = false,
  onToggleVoiceover,
  isLoadingVoiceover = false,
  lyriaMusicUrl,
  customTrackTitle,
  audioSourceType,
  isGeneratingMusic = false,
  onGenerateLyriaScore,
  onReplaceSoundtrack,
  activeCoverMediaUrl,
  onUpdateCoverMediaUrl,
  livingCoverVideoUrl,
  livingCoverEnabled = false,
}) => {
  const [showEmbedModal, setShowEmbedModal] = useState(false);
  const [copied, setCopied] = useState(false);

  // Audio Channel Selection: 'lyria' | 'kore' | 'suno'
  const [selectedChannel, setSelectedChannel] = useState<'lyria' | 'kore' | 'suno'>('lyria');

  // Lyria / Custom MP3 Audio playback state
  const lyriaAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioFileInputRef = useRef<HTMLInputElement | null>(null);
  const [isPlayingLyria, setIsPlayingLyria] = useState(false);
  const [lyriaCurrentTime, setLyriaCurrentTime] = useState(0);
  const [lyriaDuration, setLyriaDuration] = useState(164); // 2m 44s default
  const [localAudioOverrideUrl, setLocalAudioOverrideUrl] = useState<string | null>(null);
  const [localTrackTitleOverride, setLocalTrackTitleOverride] = useState<string | undefined>(undefined);
  const [localSourceTypeOverride, setLocalSourceTypeOverride] = useState<
    'lyria' | 'uploaded_mp3' | undefined
  >(undefined);
  const [resolvedAudioSrc, setResolvedAudioSrc] = useState<string | null>(null);
  const [isDraggingAudio, setIsDraggingAudio] = useState(false);
  const [isUploadingAudio, setIsUploadingAudio] = useState(false);
  const [audioUploadError, setAudioUploadError] = useState<string | null>(null);

  // Media file input ref
  const mediaFileInputRef = useRef<HTMLInputElement | null>(null);
  const [mediaLoadError, setMediaLoadError] = useState(false);

  // Cover Title Composer state
  const resolvedInitialTitle =
    zineTitle || composite.titleHierarchy?.mainTitle || 'Untitled Edition';
  const resolvedInitialSubtitle =
    zineSubtitle || composite.titleHierarchy?.subtitle || '';
  const resolvedInitialStyle = resolveEditorialTitleStyle(
    titleStyle || composite.editorialTitleStyle,
    zineTone
  );

  const [isTitleComposerOpen, setIsTitleComposerOpen] = useState(false);
  const [draftTitle, setDraftTitle] = useState(resolvedInitialTitle);
  const [draftSubtitle, setDraftSubtitle] = useState(resolvedInitialSubtitle);
  const [draftStyle, setDraftStyle] = useState<EditorialTitleStyle>(resolvedInitialStyle);
  const [titleSavedFeedback, setTitleSavedFeedback] = useState(false);

  useEffect(() => {
    setDraftTitle(resolvedInitialTitle);
  }, [resolvedInitialTitle]);

  useEffect(() => {
    setDraftSubtitle(resolvedInitialSubtitle);
  }, [resolvedInitialSubtitle]);

  useEffect(() => {
    setDraftStyle(resolvedInitialStyle);
  }, [resolvedInitialStyle]);

  const displayTitle = isTitleComposerOpen
    ? draftTitle.trim() || resolvedInitialTitle
    : resolvedInitialTitle;
  const displaySubtitle = isTitleComposerOpen
    ? draftSubtitle.trim()
    : resolvedInitialSubtitle;
  const activeTitleStyle = isTitleComposerOpen ? draftStyle : resolvedInitialStyle;
  const displayMediaUrl = activeCoverMediaUrl || composite.coverMediaUrl;

  useEffect(() => {
    setMediaLoadError(false);
  }, [displayMediaUrl]);

  const effectiveRawAudioUrl = localAudioOverrideUrl || lyriaMusicUrl || null;
  const effectiveTrackTitle = localTrackTitleOverride ?? customTrackTitle;
  const effectiveSourceType =
    localSourceTypeOverride ??
    audioSourceType ??
    (effectiveTrackTitle ? 'uploaded_mp3' : 'lyria');

  useEffect(() => {
    // Sync away local override once parent reflects a new URL
    if (lyriaMusicUrl && localAudioOverrideUrl && lyriaMusicUrl === localAudioOverrideUrl) {
      return;
    }
    if (!lyriaMusicUrl) return;
    setLocalAudioOverrideUrl(null);
  }, [lyriaMusicUrl]);

  useEffect(() => {
    let cancelled = false;
    if (!effectiveRawAudioUrl) {
      setResolvedAudioSrc(null);
      return;
    }
    void resolvePlayableAudioUrl(effectiveRawAudioUrl).then((url) => {
      if (!cancelled) setResolvedAudioSrc(url);
    });
    return () => {
      cancelled = true;
    };
  }, [effectiveRawAudioUrl]);

  useEffect(() => {
    const audio = lyriaAudioRef.current;
    if (!audio) return;

    const onTimeUpdate = () => setLyriaCurrentTime(audio.currentTime);
    const onLoadedMetadata = () => {
      if (audio.duration && !isNaN(audio.duration) && isFinite(audio.duration)) {
        setLyriaDuration(audio.duration);
      }
    };
    const onEnded = () => {
      setIsPlayingLyria(false);
      setLyriaCurrentTime(0);
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('ended', onEnded);

    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('ended', onEnded);
    };
  }, [resolvedAudioSrc]);

  const handleIngestAudioFile = async (file: File) => {
    setIsUploadingAudio(true);
    setAudioUploadError(null);
    try {
      const asset = await ingestDroppedAudioFile({ file, userId });
      if (lyriaAudioRef.current) {
        lyriaAudioRef.current.pause();
      }
      setIsPlayingLyria(false);
      setLyriaCurrentTime(0);
      setSelectedChannel('lyria');
      setLocalAudioOverrideUrl(asset.playbackUrl);
      setResolvedAudioSrc(asset.playbackUrl);
      setLocalTrackTitleOverride(asset.trackTitle);
      setLocalSourceTypeOverride('uploaded_mp3');
      onReplaceSoundtrack?.({
        audioUrl: asset.audioUrl,
        playbackUrl: asset.playbackUrl,
        trackTitle: asset.trackTitle,
        sourceType: 'uploaded_mp3',
      });
    } catch (err: any) {
      setAudioUploadError(err?.message || 'Could not load audio file.');
    } finally {
      setIsUploadingAudio(false);
    }
  };

  const togglePlayLyria = () => {
    const audio = lyriaAudioRef.current;
    if (!audio) return;

    if (isPlayingLyria) {
      audio.pause();
      setIsPlayingLyria(false);
    } else {
      audio
        .play()
        .then(() => {
          setIsPlayingLyria(true);
        })
        .catch((err) => {
          console.warn('Lyria playback failed:', err);
        });
    }
  };

  const formatSecs = (sec: number) => {
    if (isNaN(sec) || !isFinite(sec)) return '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const handleCopyEmbed = () => {
    if (composite.embedCode?.iframeHtml) {
      navigator.clipboard.writeText(composite.embedCode.iframeHtml);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleMediaUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (onUpdateCoverMediaUrl && typeof reader.result === 'string') {
        onUpdateCoverMediaUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleApplyCoverTitle = () => {
    const cleanedTitle = draftTitle.trim() || resolvedInitialTitle;
    const cleanedSubtitle = draftSubtitle.trim();
    onUpdateTitle?.(cleanedTitle, cleanedSubtitle, draftStyle);
    setTitleSavedFeedback(true);
    setTimeout(() => {
      setTitleSavedFeedback(false);
      setIsTitleComposerOpen(false);
    }, 900);
  };

  const currentTrackTitle =
    selectedChannel === 'kore'
      ? `Mimi Transmission · Kore · ${displayTitle}`
      : selectedChannel === 'lyria'
      ? effectiveSourceType === 'uploaded_mp3' && effectiveTrackTitle
        ? effectiveTrackTitle
        : `Lyria Ambient Score · ${displayTitle}`
      : composite.audioEmbed?.trackTitle || 'Suno Ambient Score · @wittyworld';

  const currentProviderTag =
    selectedChannel === 'kore'
      ? 'KORE VOICE'
      : selectedChannel === 'lyria'
      ? effectiveSourceType === 'uploaded_mp3'
        ? 'CUSTOM MP3'
        : 'LYRIA'
      : 'SUNO AI';

  const issueNumeral =
    composite.provenanceTombstone?.caseCitation?.match(/\d+/)?.[0] ||
    composite.issueNumeral ||
    '01';

  return (
    <div className={`w-full max-w-2xl mx-auto ${className}`}>
      {/* Hidden Audio element for Lyria Ambient Jingle / Custom MP3 */}
      {resolvedAudioSrc && (
        <audio ref={lyriaAudioRef} src={resolvedAudioSrc} preload="metadata" />
      )}

      <input
        ref={audioFileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.m4a,.ogg,.aac"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleIngestAudioFile(file);
          e.target.value = '';
        }}
        className="hidden"
      />

      <input
        ref={mediaFileInputRef}
        type="file"
        accept="image/*"
        onChange={handleMediaUpload}
        className="hidden"
      />

      {/* Cover Composer Bar (when editable) */}
      {onUpdateTitle && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
          <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-nous-subtle">
            Cover Composer · 3:4 Monograph
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="cover-composer-edit-title-button"
              onClick={() => setIsTitleComposerOpen((prev) => !prev)}
              className={`px-3 py-1.5 rounded-lg border font-mono text-[10px] uppercase tracking-[0.16em] flex items-center gap-1.5 transition-colors cursor-pointer ${
                isTitleComposerOpen
                  ? 'bg-nous-text text-nous-base border-nous-text'
                  : 'bg-nous-surface border-nous-border text-nous-text hover:border-[#109E6C]'
              }`}
            >
              <Type size={12} />
              <span>{isTitleComposerOpen ? 'Close Title Editor' : 'Customize Cover Title'}</span>
            </button>
            {onUpdateCoverMediaUrl && (
              <button
                type="button"
                onClick={() => mediaFileInputRef.current?.click()}
                className="px-3 py-1.5 rounded-lg border border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text hover:border-nous-text font-mono text-[10px] uppercase tracking-[0.16em] flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Upload size={11} />
                <span>Swap Plate</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Inline Cover Title Composer Panel */}
      {onUpdateTitle && isTitleComposerOpen && (
        <div
          data-testid="cover-composer-title-panel"
          className="mb-4 p-4 sm:p-5 rounded-2xl border border-nous-border bg-nous-surface shadow-sm space-y-4 animate-in fade-in duration-150"
        >
          <div className="flex items-center justify-between gap-2 border-b border-nous-border/70 pb-2.5">
            <div>
              <span className="font-mono text-[9.5px] uppercase tracking-[0.22em] text-[#0D7A53] font-bold block">
                Cover Title &amp; Masthead Composer
              </span>
              <p className="font-sans text-xs text-nous-subtle mt-0.5">
                Set your own edition title, optional deck, and display typography — updates the cover poster and issue masthead live.
              </p>
            </div>
            <button
              type="button"
              aria-label="Close cover title editor"
              onClick={() => setIsTitleComposerOpen(false)}
              className="p-1 text-nous-subtle hover:text-nous-text cursor-pointer"
            >
              <X size={15} />
            </button>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <label className="space-y-1 block">
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle block">
                Zine Title
              </span>
              <input
                type="text"
                data-testid="cover-composer-title-input"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder="Write your edition title..."
                maxLength={120}
                className="w-full px-3.5 py-2.5 rounded-xl border border-nous-border bg-nous-base text-nous-text font-serif italic text-lg focus:outline-none focus:border-[#109E6C]"
              />
            </label>

            <label className="space-y-1 block">
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle block">
                Cover Deck / Subtitle (Optional)
              </span>
              <input
                type="text"
                data-testid="cover-composer-subtitle-input"
                value={draftSubtitle}
                onChange={(e) => setDraftSubtitle(e.target.value)}
                placeholder="Optional short editorial subtitle..."
                maxLength={140}
                className="w-full px-3.5 py-2.5 rounded-xl border border-nous-border bg-nous-base text-nous-text font-sans text-sm focus:outline-none focus:border-[#109E6C]"
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle block">
              Editorial Title Style
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {EDITORIAL_TITLE_STYLE_OPTIONS.map((opt) => {
                const active = draftStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`cover-title-style-${opt.id}`}
                    onClick={() => setDraftStyle(opt.id)}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      active
                        ? 'bg-nous-text text-nous-base border-nous-text'
                        : 'bg-nous-base border-nous-border text-nous-text hover:border-[#109E6C]'
                    }`}
                  >
                    <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] block">
                      {opt.shortLabel}
                    </span>
                    <span className="font-sans text-[10px] opacity-75 leading-snug mt-0.5 block">
                      {opt.description}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setDraftTitle(resolvedInitialTitle);
                setDraftSubtitle(resolvedInitialSubtitle);
                setDraftStyle(resolvedInitialStyle);
                setIsTitleComposerOpen(false);
              }}
              className="px-3.5 py-2 rounded-xl border border-nous-border text-nous-subtle hover:text-nous-text font-mono text-[10px] uppercase tracking-[0.16em] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              data-testid="cover-composer-save-title-button"
              onClick={handleApplyCoverTitle}
              className="px-4 py-2 rounded-xl bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[10px] font-bold uppercase tracking-[0.18em] flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {titleSavedFeedback ? <Check size={12} /> : <Type size={12} />}
              <span>{titleSavedFeedback ? 'Title Applied' : 'Apply Title to Zine'}</span>
            </button>
          </div>
        </div>
      )}

      {/* 3:4 US Poster Monograph Frame */}
      <div
        className="relative w-full bg-[#FAF8F5] text-[#171413] shadow-xl border border-[#E5E0D8] overflow-hidden flex flex-col font-serif select-none"
        style={{ aspectRatio: '3 / 4' }}
      >
        {/* Top Watermark & Crosshair Header */}
        <div className="w-full px-6 sm:px-8 pt-4 pb-2 flex items-center justify-between border-b border-[#EAE4DC]/70 text-[10px] tracking-[0.35em] text-[#78716C] font-mono">
          <div className="flex items-center gap-2">
            <span>{composite.headerWatermark || 'M I M I : : Y O U'}</span>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShowEmbedModal(true)}
              className="hover:text-[#171413] transition-colors cursor-pointer text-[9px] tracking-wider uppercase border-b border-[#78716C]/40 hover:border-[#171413]"
              title="Get external embed code"
            >
              EMBED ↗
            </button>
            <span className="text-[#C4BDB5]">✛</span>
          </div>
        </div>

        {/* Hero Artwork Area - The Media Portrayed in the Stand */}
        <div className="relative flex-1 w-full bg-[#F4F0E8] overflow-hidden flex items-center justify-center group">
          {livingCoverEnabled && isMotionVideoUrl(livingCoverVideoUrl) ? (
            <LivingMotionCover
              videoUrl={livingCoverVideoUrl}
              posterUrl={!mediaLoadError ? displayMediaUrl : undefined}
              alt={displayTitle}
              enabled={true}
              imgClassName="w-full h-full object-cover object-center filter grayscale contrast-[1.08] brightness-[0.98]"
              videoClassName="filter contrast-[1.04]"
              onPosterError={() => setMediaLoadError(true)}
            />
          ) : displayMediaUrl && !mediaLoadError ? (
            <img
              src={displayMediaUrl}
              alt={displayTitle}
              referrerPolicy="no-referrer"
              onError={() => setMediaLoadError(true)}
              className="w-full h-full object-cover object-center filter grayscale contrast-[1.08] brightness-[0.98]"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center text-[#57534E]">
              <EditorialZineMasthead
                title={displayTitle}
                subtitle={displaySubtitle || undefined}
                style={activeTitleStyle}
                tone={zineTone}
                issueNumber={issueNumeral}
                variant="cover-poster"
                align="center"
                as="h2"
              />
              <span className="text-[10px] font-mono tracking-[0.28em] uppercase text-[#78716C] mt-4">
                Archival Stand Plate 00
              </span>
            </div>
          )}

          {/* Stand Media Swap Trigger */}
          {onUpdateCoverMediaUrl && (
            <button
              type="button"
              onClick={() => mediaFileInputRef.current?.click()}
              title="Update Stand Media Specimen"
              className="absolute top-4 right-14 opacity-0 group-hover:opacity-100 bg-black/75 hover:bg-black text-white px-2.5 py-1 rounded-md text-[9px] font-mono uppercase tracking-wider flex items-center gap-1 transition-all shadow-md cursor-pointer z-10"
            >
              <Upload size={10} />
              <span>Update Stand Media</span>
            </button>
          )}

          {/* Corner Crosshairs */}
          <div className="absolute top-4 left-4 text-[#A8A29E]/70 font-mono text-[9px] pointer-events-none">
            ⌜ 00.1
          </div>
          <div className="absolute top-4 right-4 text-[#A8A29E]/70 font-mono text-[9px] pointer-events-none">
            00.2 ⌝
          </div>
        </div>

        {/* AUDIO EMBED STRIP: Connected directly to Zine's Lyria Jingle, Custom MP3 Dropzone, and Mimi Transmission */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDraggingAudio(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDraggingAudio(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDraggingAudio(false);
            const dropped = extractAudioFileFromDataTransfer(e.dataTransfer);
            if (dropped) {
              void handleIngestAudioFile(dropped);
            } else if (e.dataTransfer.files?.length) {
              setAudioUploadError('Drop an MP3 or supported audio file (.mp3, .wav, .m4a).');
            }
          }}
          className={`w-full bg-[#0F172A] text-white px-5 py-2.5 border-y transition-colors space-y-2 relative ${
            isDraggingAudio
              ? 'border-[#109E6C] ring-2 ring-inset ring-[#109E6C]/70 bg-[#0D2129]'
              : 'border-[#1E293B]'
          }`}
        >
          {isDraggingAudio && (
            <div className="absolute inset-0 z-20 bg-[#0F172A]/90 flex items-center justify-center pointer-events-none">
              <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#34D399] font-bold">
                Drop MP3 to Replace Lyria Jingle &amp; Play Here
              </span>
            </div>
          )}

          {/* Channel Selector Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[8.5px] font-mono tracking-[0.2em] text-[#94A3B8] uppercase">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[#38BDF8] font-bold">AUDIO FEED:</span>
              <button
                type="button"
                onClick={() => setSelectedChannel('lyria')}
                className={`px-1.5 py-0.5 rounded transition-colors cursor-pointer ${
                  selectedChannel === 'lyria'
                    ? 'bg-[#38BDF8] text-[#0F172A] font-bold'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {effectiveSourceType === 'uploaded_mp3' ? 'CUSTOM MP3' : 'LYRIA JINGLE'}
              </button>
              <button
                type="button"
                onClick={() => setSelectedChannel('kore')}
                className={`px-1.5 py-0.5 rounded transition-colors cursor-pointer ${
                  selectedChannel === 'kore'
                    ? 'bg-[#38BDF8] text-[#0F172A] font-bold'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                MIMI TRANSMISSION
              </button>
              <button
                type="button"
                onClick={() => setSelectedChannel('suno')}
                className={`px-1.5 py-0.5 rounded transition-colors cursor-pointer ${
                  selectedChannel === 'suno'
                    ? 'bg-[#38BDF8] text-[#0F172A] font-bold'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                SUNO
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isUploadingAudio}
                onClick={() => audioFileInputRef.current?.click()}
                title="Drop or upload an MP3 to replace the Lyria jingle on this monograph"
                className="px-2 py-0.5 rounded border border-slate-700 hover:border-[#38BDF8] text-slate-300 hover:text-white transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <Upload size={9} />
                <span>{isUploadingAudio ? 'Loading…' : resolvedAudioSrc ? 'Swap MP3' : 'Drop MP3'}</span>
              </button>
              <span className="text-[#38BDF8]">{currentProviderTag}</span>
            </div>
          </div>

          {audioUploadError && (
            <p className="text-[10px] font-mono text-amber-300">{audioUploadError}</p>
          )}

          {/* Audio Player Controls */}
          <div className="flex items-center gap-3.5">
            {/* Specimen Thumbnail */}
            <div
              className="w-9 h-9 rounded bg-[#1E293B] overflow-hidden flex-shrink-0 border border-[#334155] relative group cursor-pointer"
              onClick={onOpenSpecimen}
              title="Inspect anchored specimen"
            >
              {displayMediaUrl && !mediaLoadError ? (
                <img
                  src={displayMediaUrl}
                  alt="Audio Cover"
                  referrerPolicy="no-referrer"
                  onError={() => setMediaLoadError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[10px] text-[#94A3B8]">
                  ♫
                </div>
              )}
            </div>

            {/* Track Info & Scrubber */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between mb-1 gap-2">
                <span className="text-xs font-sans font-medium text-slate-100 truncate">
                  {currentTrackTitle}
                </span>
                <span className="text-[10px] font-mono text-slate-400 tabular-nums shrink-0">
                  {selectedChannel === 'lyria'
                    ? `${formatSecs(lyriaCurrentTime)} / ${formatSecs(lyriaDuration)}`
                    : selectedChannel === 'kore'
                    ? isPlayingVoiceover
                      ? 'STREAMING'
                      : '0:00 / 01:20'
                    : '0:00 / 02:44'}
                </span>
              </div>

              {/* Progress Slider Track */}
              <div
                className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden relative cursor-pointer"
                onClick={(e) => {
                  if (selectedChannel === 'lyria' && lyriaAudioRef.current) {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const ratio = (e.clientX - rect.left) / rect.width;
                    lyriaAudioRef.current.currentTime = ratio * (lyriaDuration || 1);
                  }
                }}
              >
                <div
                  className="bg-[#38BDF8] h-full rounded-full transition-all duration-300"
                  style={{
                    width:
                      selectedChannel === 'lyria'
                        ? `${(lyriaCurrentTime / (lyriaDuration || 1)) * 100}%`
                        : selectedChannel === 'kore' && isPlayingVoiceover
                        ? '65%'
                        : '0%',
                  }}
                />
              </div>
            </div>

            {/* Transport Button */}
            {selectedChannel === 'lyria' ? (
              resolvedAudioSrc ? (
                <button
                  type="button"
                  onClick={togglePlayLyria}
                  className="w-8 h-8 rounded-full bg-white text-slate-900 flex items-center justify-center flex-shrink-0 hover:bg-slate-200 transition-colors shadow-sm cursor-pointer"
                  aria-label={isPlayingLyria ? 'Pause Track' : 'Play Track'}
                >
                  {isPlayingLyria ? (
                    <Pause size={12} className="fill-current" />
                  ) : (
                    <Play size={12} className="ml-0.5 fill-current" />
                  )}
                </button>
              ) : (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => audioFileInputRef.current?.click()}
                    disabled={isUploadingAudio}
                    className="px-2.5 py-1.5 rounded-full bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-[9px] font-mono uppercase font-bold tracking-wider flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-40"
                    title="Upload or drop an MP3 track to play on this monograph"
                  >
                    <Upload size={10} />
                    <span>MP3</span>
                  </button>
                  {onGenerateLyriaScore && (
                    <button
                      type="button"
                      onClick={onGenerateLyriaScore}
                      disabled={isGeneratingMusic}
                      className="px-2.5 py-1.5 rounded-full bg-[#109E6C] hover:bg-[#0D7A53] text-white text-[9px] font-mono uppercase font-bold tracking-wider flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-40"
                      title="Generate bespoke Lyria ambient jingle for this zine"
                    >
                      <Sparkles size={10} />
                      <span>{isGeneratingMusic ? 'Synthesizing...' : 'Gen Jingle'}</span>
                    </button>
                  )}
                </div>
              )
            ) : selectedChannel === 'kore' ? (
              <button
                type="button"
                onClick={onToggleVoiceover}
                disabled={isLoadingVoiceover}
                className="w-8 h-8 rounded-full bg-[#109E6C] text-white flex items-center justify-center flex-shrink-0 hover:bg-[#0D7A53] transition-colors shadow-sm cursor-pointer"
                aria-label={isPlayingVoiceover ? 'Pause Transmission' : 'Play Transmission'}
              >
                {isLoadingVoiceover ? (
                  <span className="w-3 h-3 rounded-full border-2 border-white border-t-transparent animate-spin" />
                ) : isPlayingVoiceover ? (
                  <Square size={10} className="fill-current" />
                ) : (
                  <Play size={12} className="ml-0.5 fill-current" />
                )}
              </button>
            ) : (
              <a
                href={
                  composite.audioEmbed?.streamUrl &&
                  composite.audioEmbed.streamUrl !== '#ambient-stream'
                    ? composite.audioEmbed.streamUrl
                    : 'https://suno.com/@wittyworld'
                }
                target="_blank"
                rel="noreferrer"
                className="w-8 h-8 rounded-full bg-[#38BDF8] text-[#0F172A] flex items-center justify-center flex-shrink-0 hover:bg-sky-300 transition-colors shadow-sm cursor-pointer"
                title="Open Suno Stream"
              >
                <ExternalLink size={12} />
              </a>
            )}
          </div>
        </div>

        {/* Editorial Masthead Title, Year & Provenance Block */}
        <div className="w-full px-6 sm:px-8 py-5 border-t border-[#EAE4DC] flex flex-col justify-between text-[#171413]">
          <div className="space-y-1.5">
            <EditorialZineMasthead
              title={displayTitle}
              subtitle={displaySubtitle || undefined}
              style={activeTitleStyle}
              tone={zineTone}
              issueNumber={issueNumeral}
              variant="cover-poster"
              as="h2"
            />
            <p className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#78716C] pt-1">
              {composite.provenanceTombstone?.classificationCode || 'Autumn 2026'}
            </p>
          </div>

          <div className="flex items-end justify-between pt-3.5 mt-2 border-t border-[#EAE4DC]/60">
            <span className="text-4xl sm:text-5xl font-mono font-light text-[#171413] leading-none">
              {issueNumeral}
            </span>
            <span className="text-[9px] font-mono tracking-[0.3em] text-[#A8A29E] uppercase">
              M I M I : : Y O U
            </span>
          </div>
        </div>
      </div>

      {/* ♪ Sonic Signature Tailor Sound Control for Cover Composer & Poster */}
      <div className="w-full mt-4">
        <SonicSignatureTailorControl
          userId={userId || 'current-user'}
          zineId={composite.provenanceTombstone?.caseCitation || 'cover'}
          compact={true}
          onAudioGenerated={(audioUrl, meta) => {
            const playbackUrl = meta?.playbackUrl || audioUrl;
            setSelectedChannel('lyria');
            setLocalAudioOverrideUrl(playbackUrl);
            setResolvedAudioSrc(playbackUrl);
            setLocalTrackTitleOverride(meta?.trackTitle);
            setLocalSourceTypeOverride(meta?.sourceType || 'lyria');
            onReplaceSoundtrack?.({
              audioUrl,
              playbackUrl,
              trackTitle: meta?.trackTitle || displayTitle,
              sourceType: meta?.sourceType || 'lyria',
            });
          }}
        />
      </div>

      {/* External Embed Modal */}
      {showEmbedModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={() => setShowEmbedModal(false)}
        >
          <div
            className="relative w-full max-w-lg bg-nous-surface border border-nous-border rounded-2xl shadow-2xl overflow-hidden p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-nous-border pb-3">
              <div>
                <h3 className="font-serif italic text-lg text-nous-text font-bold">
                  External Poster Monograph Embed
                </h3>
                <p className="font-mono text-[9px] text-nous-subtle uppercase tracking-wider">
                  Zero-dependency 3:4 responsive iframe code
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowEmbedModal(false)}
                className="text-nous-subtle hover:text-nous-text cursor-pointer"
              >
                ✕
              </button>
            </div>

            <textarea
              readOnly
              value={composite.embedCode?.iframeHtml}
              rows={6}
              className="w-full p-3 font-mono text-xs bg-black/5 dark:bg-white/5 border border-nous-border rounded-xl text-nous-text resize-none select-all"
            />

            <div className="flex items-center justify-between pt-2">
              <span className="font-mono text-[9px] text-nous-subtle uppercase">
                {copied ? '✓ COPIED TO CLIPBOARD' : 'READY TO EMBED ON CANVA / WEB'}
              </span>
              <button
                type="button"
                onClick={handleCopyEmbed}
                className="px-4 py-2 rounded-xl bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-xs uppercase font-bold tracking-wider transition-colors cursor-pointer"
              >
                {copied ? 'Copied' : 'Copy HTML'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

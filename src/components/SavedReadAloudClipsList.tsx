import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Loader2, Pause, Play, Trash2 } from 'lucide-react';
import type { ZineMetadata } from '../types';
import {
  deleteSavedReadAloudClip,
  downloadReadAloudAudio,
  listSavedReadAloudClips,
  READ_ALOUD_ARCHIVE_CHANGED_EVENT,
  resolvePlayableReadAloudUrl,
  type SavedReadAloudClip,
} from '../utils/readAloudArchive';

interface SavedReadAloudClipsListProps {
  uid?: string | null;
  activeZine?: ZineMetadata | null;
  /** Dark frosted styling inside drawers, or surface-adaptive styling in reader/Pocket. */
  variant?: 'dark' | 'adaptive';
  onStatus?: (message: string) => void;
  onZineUpdated?: (updatedZine: ZineMetadata) => void;
  maxItems?: number;
}

export const SavedReadAloudClipsList: React.FC<SavedReadAloudClipsListProps> = ({
  uid,
  activeZine,
  variant = 'dark',
  onStatus,
  onZineUpdated,
  maxItems,
}) => {
  const [clips, setClips] = useState<SavedReadAloudClip[]>(() =>
    listSavedReadAloudClips(uid, activeZine)
  );
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const activeZineRef = useRef(activeZine);
  activeZineRef.current = activeZine;
  const activeZineId = activeZine?.id ?? null;
  const activeZineAudioCount = activeZine?.content?.readAloudAudio?.length ?? 0;

  const refresh = useCallback(() => {
    const next = listSavedReadAloudClips(uid, activeZineRef.current);
    setClips((prev) => {
      if (
        prev.length === next.length &&
        prev.every(
          (clip, i) =>
            clip.id === next[i].id &&
            clip.savedAt === next[i].savedAt &&
            clip.source === next[i].source
        )
      ) {
        return prev;
      }
      return next;
    });
  }, [uid]);

  useEffect(() => {
    refresh();
  }, [refresh, activeZineId, activeZineAudioCount]);

  useEffect(() => {
    const onArchiveChanged = () => refresh();
    window.addEventListener(READ_ALOUD_ARCHIVE_CHANGED_EVENT, onArchiveChanged);
    return () => window.removeEventListener(READ_ALOUD_ARCHIVE_CHANGED_EVENT, onArchiveChanged);
  }, [refresh]);

  const stopPlayback = useCallback(() => {
    if (audioRef.current) {
      try {
        audioRef.current.pause();
        audioRef.current.src = '';
      } catch {
        // Ignore teardown errors
      }
      audioRef.current = null;
    }
    setPlayingId(null);
    setLoadingId(null);
  }, []);

  useEffect(() => {
    return () => stopPlayback();
  }, [stopPlayback]);

  const handleTogglePlay = async (clip: SavedReadAloudClip) => {
    if (playingId === clip.id || loadingId === clip.id) {
      stopPlayback();
      return;
    }
    stopPlayback();
    setLoadingId(clip.id);
    const playable = await resolvePlayableReadAloudUrl(clip.audioUrl);
    if (!playable) {
      setLoadingId(null);
      onStatus?.('Audio clip is unavailable in local cache.');
      return;
    }
    try {
      const audio = new Audio(playable);
      audioRef.current = audio;
      audio.onended = () => setPlayingId(null);
      audio.onerror = () => {
        setPlayingId(null);
        setLoadingId(null);
        onStatus?.('Could not play this saved audio clip.');
      };
      await audio.play();
      setLoadingId(null);
      setPlayingId(clip.id);
    } catch {
      setLoadingId(null);
      setPlayingId(null);
      onStatus?.('Playback blocked by browser.');
    }
  };

  const handleDownload = async (clip: SavedReadAloudClip) => {
    const playable = await resolvePlayableReadAloudUrl(clip.audioUrl);
    if (!playable) {
      onStatus?.('Audio file unavailable for download.');
      return;
    }
    const name = downloadReadAloudAudio(playable, {
      title: clip.title,
      voiceName: clip.voiceName,
      languageCode: clip.languageCode,
      fileName: clip.fileName,
    });
    if (name) onStatus?.(`Downloaded ${name}`);
  };

  const handleDelete = (clip: SavedReadAloudClip) => {
    if (playingId === clip.id) stopPlayback();
    const { updatedZine } = deleteSavedReadAloudClip(clip.id, uid, activeZine);
    if (updatedZine) onZineUpdated?.(updatedZine);
    onStatus?.(`Removed "${clip.title}".`);
    refresh();
  };

  const visibleClips = maxItems ? clips.slice(0, maxItems) : clips;
  const isDark = variant === 'dark';

  if (visibleClips.length === 0) {
    return (
      <div
        data-testid="saved-read-aloud-empty"
        className={`rounded-xl border px-3 py-4 text-center text-[11px] leading-relaxed ${
          isDark
            ? 'border-white/10 bg-white/[0.03] text-white/55'
            : 'border-nous-border bg-nous-panel text-nous-subtle'
        }`}
      >
        No saved recitation clips yet. Press Play to generate audio, then click{' '}
        <span className="font-mono text-[9.5px] uppercase tracking-[0.08em]">Save</span>.
      </div>
    );
  }

  return (
    <div
      data-testid="saved-read-aloud-clips-list"
      className={isDark ? 'space-y-1.5 max-h-[220px] overflow-y-auto pr-0.5' : 'grid grid-cols-1 sm:grid-cols-2 gap-2.5'}
    >
      {visibleClips.map((clip) => {
        const isPlaying = playingId === clip.id;
        const isLoading = loadingId === clip.id;
        return (
          <div
            key={clip.id}
            data-testid={`saved-clip-${clip.id}`}
            className={`rounded-xl border px-2.5 py-2 flex items-start gap-2.5 transition-colors ${
              isDark
                ? isPlaying
                  ? 'border-[#109E6C]/70 bg-[#0D7A53]/22 text-white'
                  : 'border-white/10 bg-white/5 text-white/90 hover:border-white/25'
                : isPlaying
                ? 'border-[#0D7A53]/60 bg-[#0D7A53]/10 text-nous-text'
                : 'border-nous-border bg-nous-panel text-nous-text'
            }`}
          >
            <button
              type="button"
              onClick={() => void handleTogglePlay(clip)}
              aria-label={isPlaying ? `Pause ${clip.title}` : `Play ${clip.title}`}
              className={`mt-0.5 w-7 h-7 rounded-full shrink-0 inline-flex items-center justify-center border transition-colors cursor-pointer ${
                isPlaying
                  ? 'bg-[#0D7A53] border-[#109E6C] text-white'
                  : isDark
                  ? 'bg-white/10 border-white/15 text-white hover:bg-[#0D7A53]'
                  : 'bg-nous-surface border-nous-border text-nous-text hover:bg-[#0D7A53] hover:text-white'
              }`}
            >
              {isLoading ? (
                <Loader2 size={11} className="animate-spin" />
              ) : isPlaying ? (
                <Pause size={11} fill="currentColor" />
              ) : (
                <Play size={11} fill="currentColor" className="ml-0.5" />
              )}
            </button>

            <div className="min-w-0 flex-1">
              <div className="font-serif text-xs font-medium leading-snug truncate">
                {clip.title}
              </div>
              <div
                className={`mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono text-[8px] uppercase tracking-[0.1em] ${
                  isDark ? 'text-white/55' : 'text-nous-subtle'
                }`}
              >
                <span>{clip.voiceLabel}</span>
                <span>·</span>
                <span>{clip.languageCode.toUpperCase()}</span>
                <span>·</span>
                <span>{clip.source === 'both' ? 'Zine & Pocket' : clip.source}</span>
              </div>
              {clip.excerpt && (
                <p
                  className={`mt-1 text-[10px] leading-snug line-clamp-1 ${
                    isDark ? 'text-white/45' : 'text-nous-subtle'
                  }`}
                >
                  {clip.excerpt}
                </p>
              )}
            </div>

            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={() => void handleDownload(clip)}
                aria-label={`Download ${clip.title}`}
                title="Download clip"
                className={`w-6 h-6 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer ${
                  isDark
                    ? 'text-white/60 hover:text-white hover:bg-white/12'
                    : 'text-nous-subtle hover:text-nous-text hover:bg-nous-surface'
                }`}
              >
                <Download size={11} />
              </button>
              <button
                type="button"
                onClick={() => handleDelete(clip)}
                aria-label={`Delete ${clip.title}`}
                title="Remove saved clip"
                className={`w-6 h-6 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer ${
                  isDark
                    ? 'text-white/55 hover:text-red-300 hover:bg-red-500/15'
                    : 'text-nous-subtle hover:text-red-600 hover:bg-red-500/10'
                }`}
              >
                <Trash2 size={11} />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};

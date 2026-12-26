import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookAudio,
  ChevronDown,
  ChevronUp,
  Globe,
  List,
  Loader2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react';
import type { ZineMetadata } from '../types';
import {
  compileFullZineNarration,
  formatNarrationDuration,
  NarrationChapter,
} from '../utils/zineNarration';
import { useLiveTranslation } from '../contexts/LiveTranslationContext';
import { getActiveByokRequestHeaders } from '../utils/byokVault';
import { getAuthenticatedBearerHeaders } from '../services/commerceClient';
import {
  getPreferredVoiceProfile,
  setPreferredVoiceProfile,
  VOICE_PROFILE_CHANGED_EVENT,
  type ReadAloudVoiceProfile,
} from '../utils/readAloudProfiles';

export const NARRATION_VOICES = [
  { id: 'Aoede', label: 'Mimi (Aoede)' },
  { id: 'Kore', label: 'Kore' },
  { id: 'Zephyr', label: 'Zephyr' },
  { id: 'Charon', label: 'Charon' },
  { id: 'Puck', label: 'Puck' },
  { id: 'Fenrir', label: 'Fenrir' },
] as const;

export const PLAYBACK_SPEEDS = [0.85, 1.0, 1.15, 1.35] as const;

export interface ReadAloudControllerState {
  isPlaying: boolean;
  isLoadingChunk: boolean;
  isTranslatingChunk: boolean;
  currentChunkIndex: number;
  totalChunks: number;
  progressPercent: number;
  currentChapter: NarrationChapter | null;
  chapters: NarrationChapter[];
  totalEstimatedSeconds: number;
  activeSpokenExcerpt: string;
  activeAudioDataUrl: string | null;
  activeLanguageCode: string;
  voiceName: string;
  playbackRate: number;
  engineMode: 'studio' | 'browser';
  statusMessage: string | null;
}

export interface ReadAloudControllerHandle {
  togglePlayPause: () => void;
  prevChapter: () => void;
  nextChapter: () => void;
  jumpToChapter: (chapterIndex: number) => void;
  setVoiceName: (voice: string) => void;
  setPlaybackRate: (rate: number) => void;
  stopAndClose: () => void;
  getAudioElement: () => HTMLAudioElement | null;
}

interface ZineReadAloudPlayerProps {
  zine: ZineMetadata;
  isOpen: boolean;
  autoStart?: boolean;
  headless?: boolean;
  onStateChange?: (state: ReadAloudControllerState) => void;
  controllerRef?: React.MutableRefObject<ReadAloudControllerHandle | null>;
  onClose: () => void;
  onActiveChapterChange?: (chapter: NarrationChapter) => void;
}

export const ZineReadAloudPlayer: React.FC<ZineReadAloudPlayerProps> = ({
  zine,
  isOpen,
  autoStart = true,
  headless = false,
  onStateChange,
  controllerRef,
  onClose,
  onActiveChapterChange,
}) => {
  const { targetLanguage, languageMeta, translateStrings, openTranslationModal } =
    useLiveTranslation();

  const compiledCacheRef = useRef<{ sig: string; value: ReturnType<typeof compileFullZineNarration> } | null>(null);
  const compiledCandidate = compileFullZineNarration(zine);
  const compiledSig = `${compiledCandidate.zineId}|${compiledCandidate.zineTitle}|${compiledCandidate.totalWords}|${compiledCandidate.totalEstimatedSeconds}|${compiledCandidate.chapters.map((c) => `${c.id}:${c.chunkStartIndex}:${c.chunkCount}:${c.title}`).join(',')}|${compiledCandidate.chunks.map((ch) => `${ch.id}:${ch.text.length}`).join(',')}`;
  if (!compiledCacheRef.current || compiledCacheRef.current.sig !== compiledSig) {
    compiledCacheRef.current = { sig: compiledSig, value: compiledCandidate };
  }
  const compiled = compiledCacheRef.current.value;

  const onStateChangeRef = useRef(onStateChange);
  const onActiveChapterChangeRef = useRef(onActiveChapterChange);
  onStateChangeRef.current = onStateChange;
  onActiveChapterChangeRef.current = onActiveChapterChange;

  const compiledRef = useRef(compiled);
  compiledRef.current = compiled;

  const lastEmittedSnapshotSigRef = useRef<string | null>(null);

  const [currentChunkIndex, setCurrentChunkIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingChunk, setIsLoadingChunk] = useState(false);
  const [isTranslatingChunk, setIsTranslatingChunk] = useState(false);
  const [voiceName, setVoiceName] = useState<string>(() => getPreferredVoiceProfile().voiceName);
  const [playbackRate, setPlaybackRate] = useState<number>(1.0);
  const [showChapters, setShowChapters] = useState(false);
  const [activeSpokenExcerpt, setActiveSpokenExcerpt] = useState<string>('');
  const [activeAudioDataUrl, setActiveAudioDataUrl] = useState<string | null>(null);
  const [engineMode, setEngineMode] = useState<'studio' | 'browser'>('studio');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Refs for clean async cancellation, pre-fetching, and audio element lifecycle
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCacheRef = useRef<Map<string, string>>(new Map());
  const translatedTextCacheRef = useRef<Map<string, string>>(new Map());
  const inFlightFetchRef = useRef<Map<string, Promise<string | null>>>(new Map());
  const playTokenRef = useRef(0);
  const isPlayingRef = useRef(false);
  const playbackRateRef = useRef(playbackRate);
  const voiceNameRef = useRef(voiceName);
  const targetLangRef = useRef(targetLanguage);
  const currentChunkIndexRef = useRef(currentChunkIndex);
  const lastAutoStartedOpenRef = useRef(false);

  useEffect(() => {
    currentChunkIndexRef.current = currentChunkIndex;
  }, [currentChunkIndex]);

  useEffect(() => {
    playbackRateRef.current = playbackRate;
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  useEffect(() => {
    voiceNameRef.current = voiceName;
  }, [voiceName]);

  useEffect(() => {
    const onVoiceChanged = (e: Event) => {
      const detail = (e as CustomEvent<ReadAloudVoiceProfile>).detail;
      if (detail?.voiceName && detail.voiceName !== voiceNameRef.current) {
        setVoiceName(detail.voiceName);
      }
    };
    window.addEventListener(VOICE_PROFILE_CHANGED_EVENT, onVoiceChanged);
    return () => window.removeEventListener(VOICE_PROFILE_CHANGED_EVENT, onVoiceChanged);
  }, []);

  useEffect(() => {
    targetLangRef.current = targetLanguage;
  }, [targetLanguage]);

  const currentChunk = compiled.chunks[currentChunkIndex] || compiled.chunks[0];
  const currentChapter =
    compiled.chapters[currentChunk?.chapterIndex ?? 0] || compiled.chapters[0];

  // Notify host zine reader when active chapter changes so it can track/scroll to the active plate
  const currentChapterId = currentChapter?.id;
  const currentChapterRef = useRef(currentChapter);
  currentChapterRef.current = currentChapter;
  useEffect(() => {
    if (isOpen && currentChapterRef.current && onActiveChapterChangeRef.current) {
      onActiveChapterChangeRef.current(currentChapterRef.current);
    }
  }, [isOpen, currentChapterId]);

  // Reset position only when switching to a different zine
  const prevZineIdRef = useRef(zine.id);
  useEffect(() => {
    if (prevZineIdRef.current !== zine.id) {
      prevZineIdRef.current = zine.id;
      setCurrentChunkIndex(0);
      setActiveSpokenExcerpt(compiledRef.current.chunks[0]?.text || '');
    } else if (!activeSpokenExcerpt && compiledRef.current.chunks[0]?.text) {
      setActiveSpokenExcerpt(compiledRef.current.chunks[0].text);
    }
  }, [zine.id, activeSpokenExcerpt]);

  const stopActiveAudio = useCallback(() => {
    playTokenRef.current += 1;
    if (audioRef.current) {
      try {
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      } catch {}
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
  }, []);

  const resolveChunkText = useCallback(
    async (chunkIdx: number, langCode: string): Promise<string> => {
      const chunk = compiled.chunks[chunkIdx];
      if (!chunk) return '';
      if (langCode === 'en') return chunk.text;

      const cacheKey = JSON.stringify([langCode, chunk.text]);
      const cached = translatedTextCacheRef.current.get(cacheKey);
      if (cached) return cached;

      try {
        const [translated] = await translateStrings([chunk.text], langCode);
        const result = translated && translated.trim() ? translated.trim() : chunk.text;
        translatedTextCacheRef.current.set(cacheKey, result);
        return result;
      } catch {
        return chunk.text;
      }
    },
    [compiled.chunks, translateStrings]
  );

  const fetchTtsAudioUrl = useCallback(
    async (chunkIdx: number, voice: string, langCode: string): Promise<string | null> => {
      const chunk = compiled.chunks[chunkIdx];
      if (!chunk) return null;

      const spokenText = await resolveChunkText(chunkIdx, langCode);
      if (!spokenText) return null;
      const cacheKey = JSON.stringify(['google/gemini-3.8-flash-lite-tts', voice, langCode, spokenText]);
      const existing = audioCacheRef.current.get(cacheKey);
      if (existing) return existing;

      const pending = inFlightFetchRef.current.get(cacheKey);
      if (pending) return pending;

      const promise = (async () => {
        try {
          const byokHeaders = getActiveByokRequestHeaders();
          const authHeaders = (await getAuthenticatedBearerHeaders().catch(() => null)) || {};
          if (!authHeaders.Authorization) return null; // Signed-out readers use device speech.
          const response = await fetch('/api/read-aloud/tts', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...authHeaders,
              ...byokHeaders,
            },
            body: JSON.stringify({
              text: spokenText,
              voiceName: voice,
              languageCode: langCode,
            }),
          });

          if (!response.ok) {
            return null;
          }

          const data = await response.json();
          if (typeof data?.audioDataUrl === 'string' && data.audioDataUrl.startsWith('data:audio/')) {
            audioCacheRef.current.set(cacheKey, data.audioDataUrl);
            return data.audioDataUrl;
          }
          return null;
        } catch {
          return null;
        } finally {
          inFlightFetchRef.current.delete(cacheKey);
        }
      })();

      inFlightFetchRef.current.set(cacheKey, promise);
      return promise;
    },
    [compiled.chunks, resolveChunkText]
  );

  const playChunkAtIndex = useCallback(
    async (chunkIdx: number) => {
      if (chunkIdx < 0 || chunkIdx >= compiled.chunks.length) {
        stopActiveAudio();
        isPlayingRef.current = false;
        setIsPlaying(false);
        setIsLoadingChunk(false);
        setStatusMessage('Finished reading the entire edition.');
        return;
      }

      stopActiveAudio();
      const token = playTokenRef.current;
      const lang = targetLangRef.current;
      const voice = voiceNameRef.current;

      setCurrentChunkIndex(chunkIdx);
      setIsPlaying(true);
      isPlayingRef.current = true;
      setStatusMessage(null);
      setIsLoadingChunk(true);
      setIsTranslatingChunk(lang !== 'en');

      const spokenText = await resolveChunkText(chunkIdx, lang);
      if (playTokenRef.current !== token) return;

      setIsTranslatingChunk(false);
      setActiveSpokenExcerpt(spokenText);

      // Synthesize only the chunk the listener has reached; do not bill unread audio.
      const audioUrl = await fetchTtsAudioUrl(chunkIdx, voice, lang);
      if (playTokenRef.current !== token) return;

      setIsLoadingChunk(false);

      if (audioUrl) {
        setActiveAudioDataUrl(audioUrl);
        setEngineMode('studio');
        try {
          const audio = audioRef.current || new Audio();
          audioRef.current = audio;
          audio.src = audioUrl;
          audio.playbackRate = playbackRateRef.current;
          audio.onended = () => {
            if (playTokenRef.current !== token) return;
            if (chunkIdx + 1 < compiled.chunks.length) {
              void playChunkAtIndex(chunkIdx + 1);
            } else {
              isPlayingRef.current = false;
              setIsPlaying(false);
              setStatusMessage('Finished reading the entire edition.');
            }
          };
          audio.onerror = () => {
            if (playTokenRef.current !== token) return;
            speakWithBrowserFallback(spokenText, chunkIdx, token, lang);
          };
          await audio.play();
          return;
        } catch {
          if (playTokenRef.current !== token) return;
        }
      }

      // Seamless browser SpeechSynthesis fallback so Read Aloud always plays
      speakWithBrowserFallback(spokenText, chunkIdx, token, lang);
    },
    [compiled.chunks.length, fetchTtsAudioUrl, resolveChunkText, stopActiveAudio]
  );

  const speakWithBrowserFallback = (
    spokenText: string,
    chunkIdx: number,
    token: number,
    lang: string
  ) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      isPlayingRef.current = false;
      setIsPlaying(false);
      setStatusMessage('Audio playback is unavailable in this browser.');
      return;
    }

    setEngineMode('browser');
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(spokenText);
    utterance.rate = playbackRateRef.current;
    utterance.lang = languageMeta.speechLocale || lang;

    const voices = window.speechSynthesis.getVoices();
    const matchingVoice =
      voices.find((v) => v.lang?.toLowerCase().startsWith(lang.toLowerCase())) ||
      voices.find((v) => v.lang?.toLowerCase().startsWith('en'));
    if (matchingVoice) {
      utterance.voice = matchingVoice;
    }

    utterance.onend = () => {
      if (playTokenRef.current !== token) return;
      if (chunkIdx + 1 < compiled.chunks.length) {
        void playChunkAtIndex(chunkIdx + 1);
      } else {
        isPlayingRef.current = false;
        setIsPlaying(false);
        setStatusMessage('Finished reading the entire edition.');
      }
    };
    utterance.onerror = () => {
      if (playTokenRef.current !== token) return;
      isPlayingRef.current = false;
      setIsPlaying(false);
    };
    window.speechSynthesis.speak(utterance);
  };

  // Auto-start playback when player transitions from closed -> open (if autoStart)
  useEffect(() => {
    if (isOpen && autoStart && !lastAutoStartedOpenRef.current) {
      lastAutoStartedOpenRef.current = true;
      void playChunkAtIndex(currentChunkIndexRef.current);
    }
    if (!isOpen) {
      lastAutoStartedOpenRef.current = false;
      stopActiveAudio();
      isPlayingRef.current = false;
      setIsPlaying(false);
      setIsLoadingChunk(false);
    }
  }, [isOpen, autoStart, playChunkAtIndex, stopActiveAudio]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      stopActiveAudio();
    };
  }, [stopActiveAudio]);

  // If user switches voice or translation language while playing, re-narrate current chunk cleanly
  const prevLangVoiceRef = useRef(`${targetLanguage}::${voiceName}`);
  useEffect(() => {
    const sig = `${targetLanguage}::${voiceName}`;
    if (prevLangVoiceRef.current !== sig) {
      prevLangVoiceRef.current = sig;
      if (isOpen && isPlayingRef.current) {
        void playChunkAtIndex(currentChunkIndex);
      }
    }
  }, [targetLanguage, voiceName, isOpen, currentChunkIndex, playChunkAtIndex]);

  const handleTogglePlayPause = () => {
    if (isPlaying) {
      stopActiveAudio();
      isPlayingRef.current = false;
      setIsPlaying(false);
      setIsLoadingChunk(false);
    } else {
      void playChunkAtIndex(currentChunkIndex);
    }
  };

  const handleJumpToChapter = (chapterIndex: number) => {
    const ch = compiled.chapters[chapterIndex];
    if (!ch) return;
    void playChunkAtIndex(ch.chunkStartIndex);
  };

  const handlePrevChapter = () => {
    const prevIdx = Math.max(0, (currentChapter?.index ?? 0) - 1);
    handleJumpToChapter(prevIdx);
  };

  const handleNextChapter = () => {
    const nextIdx = Math.min(compiled.chapters.length - 1, (currentChapter?.index ?? 0) + 1);
    handleJumpToChapter(nextIdx);
  };

  const handleClose = () => {
    stopActiveAudio();
    isPlayingRef.current = false;
    setIsPlaying(false);
    onClose();
  };

  const progressPercent =
    compiled.chunks.length > 0
      ? Math.round(((currentChunkIndex + 1) / compiled.chunks.length) * 100)
      : 0;

  const handleSelectVoiceName = useCallback((nextVoice: string) => {
    setVoiceName(nextVoice);
    setPreferredVoiceProfile(nextVoice);
  }, []);

  // Expose live imperative handle & snapshot so the unified floating pill controls playback directly
  useEffect(() => {
    if (!controllerRef) return;
    controllerRef.current = {
      togglePlayPause: handleTogglePlayPause,
      prevChapter: handlePrevChapter,
      nextChapter: handleNextChapter,
      jumpToChapter: handleJumpToChapter,
      setVoiceName: handleSelectVoiceName,
      setPlaybackRate,
      stopAndClose: handleClose,
      getAudioElement: () => audioRef.current,
    };
    return () => {
      controllerRef.current = null;
    };
  });

  useEffect(() => {
    if (!onStateChangeRef.current) return;
    const excerpt = activeSpokenExcerpt || currentChunk?.text || '';
    const sig = [
      compiledSig,
      isPlaying ? 1 : 0,
      isLoadingChunk ? 1 : 0,
      isTranslatingChunk ? 1 : 0,
      currentChunkIndex,
      compiled.chunks.length,
      progressPercent,
      currentChapter?.id || '',
      compiled.totalEstimatedSeconds,
      excerpt,
      activeAudioDataUrl ? activeAudioDataUrl.length : 0,
      activeAudioDataUrl ? activeAudioDataUrl.slice(-24) : '',
      targetLanguage,
      voiceName,
      playbackRate,
      engineMode,
      statusMessage || '',
    ].join('|');
    if (lastEmittedSnapshotSigRef.current === sig) return;
    lastEmittedSnapshotSigRef.current = sig;
    onStateChangeRef.current({
      isPlaying,
      isLoadingChunk,
      isTranslatingChunk,
      currentChunkIndex,
      totalChunks: compiled.chunks.length,
      progressPercent,
      currentChapter: currentChapter || null,
      chapters: compiled.chapters,
      totalEstimatedSeconds: compiled.totalEstimatedSeconds,
      activeSpokenExcerpt: excerpt,
      activeAudioDataUrl,
      activeLanguageCode: targetLanguage,
      voiceName,
      playbackRate,
      engineMode,
      statusMessage,
    });
  }, [
    compiledSig,
    isPlaying,
    isLoadingChunk,
    isTranslatingChunk,
    currentChunkIndex,
    compiled.chunks.length,
    progressPercent,
    currentChapter,
    compiled.chapters,
    compiled.totalEstimatedSeconds,
    activeSpokenExcerpt,
    activeAudioDataUrl,
    targetLanguage,
    currentChunk?.text,
    voiceName,
    playbackRate,
    engineMode,
    statusMessage,
  ]);

  if (headless || !isOpen) return null;

  return (
    <div
      data-testid="zine-read-aloud-player"
      data-no-translate="true"
      className="no-print fixed bottom-0 inset-x-0 z-[95] bg-[#FAF8F5]/95 backdrop-blur-md text-[#141413] border-t border-[#141413]/20 shadow-[0_-12px_40px_rgba(20,20,19,0.14)]"
      role="region"
      aria-label="Zine Read Aloud Player"
    >
      {/* Full-Zine Reading Progress Hairline */}
      <div className="h-1 w-full bg-[#E6E0D6]">
        <div
          className="h-full bg-[#0D7A53] transition-[width] duration-300"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Expandable Chapter Index & Spoken Excerpt Panel */}
      {showChapters && (
        <div
          data-testid="read-aloud-chapters-panel"
          className="border-b border-[#D8D3CA] bg-[#F4F0E8]/95 max-h-[46vh] overflow-y-auto"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 grid md:grid-cols-12 gap-5">
            {/* Chapter List */}
            <div className="md:col-span-7 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#0D7A53]">
                  Full Edition Reading Sequence ({compiled.chapters.length} Sections · ~
                  {formatNarrationDuration(compiled.totalEstimatedSeconds)})
                </span>
              </div>
              <div className="grid sm:grid-cols-2 gap-1.5">
                {compiled.chapters.map((ch) => {
                  const isCurrent = ch.index === currentChapter?.index;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      data-testid={`read-aloud-chapter-${ch.id}`}
                      onClick={() => handleJumpToChapter(ch.index)}
                      className={`px-3 py-2 text-left border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                        isCurrent
                          ? 'border-[#0D7A53] bg-[#E6F7F0] text-[#141413]'
                          : 'border-[#D8D3CA] bg-white hover:border-[#141413] text-[#141413]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#0D7A53]">
                          {ch.code}
                        </div>
                        <div className="font-serif text-sm leading-snug truncate">{ch.title}</div>
                      </div>
                      <span className="font-mono text-[9.5px] text-[#6E6A63] shrink-0">
                        {formatNarrationDuration(ch.estimatedSeconds)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Spoken Excerpt */}
            <div className="md:col-span-5 border border-[#D8D3CA] bg-white p-3.5 flex flex-col justify-between gap-2">
              <div>
                <div className="flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.18em] text-[#6E6A63] pb-1.5 border-b border-[#ECE7DF]">
                  <span>Currently Reading</span>
                  <span>
                    Part {(currentChunk?.chunkIndexInChapter ?? 0) + 1} /{' '}
                    {currentChunk?.totalChunksInChapter ?? 1}
                  </span>
                </div>
                <p
                  className="pt-2.5 font-serif text-sm text-[#141413] leading-relaxed"
                  dir={languageMeta.rtl ? 'rtl' : 'ltr'}
                >
                  {activeSpokenExcerpt || currentChunk?.text}
                </p>
              </div>
              <div className="font-mono text-[9px] uppercase tracking-wider text-[#6E6A63] flex items-center justify-between pt-2 border-t border-[#ECE7DF]">
                <span>
                  Language: {languageMeta.nativeName} ({languageMeta.code.toUpperCase()})
                </span>
                <span>{engineMode === 'studio' ? 'Studio Voice' : 'Browser Voice'}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Compact Control Strip */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        {/* Left: Transport Controls + Active Section */}
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handlePrevChapter}
              disabled={(currentChapter?.index ?? 0) === 0}
              aria-label="Previous Chapter"
              title="Previous Chapter"
              className="w-8 h-8 border border-[#D8D3CA] bg-white hover:border-[#141413] flex items-center justify-center cursor-pointer disabled:opacity-35"
            >
              <SkipBack size={13} />
            </button>

            <button
              type="button"
              data-testid="read-aloud-play-pause"
              onClick={handleTogglePlayPause}
              aria-label={isPlaying ? 'Pause Read Aloud' : 'Play Read Aloud'}
              className="w-10 h-10 bg-[#0D7A53] text-white hover:opacity-95 flex items-center justify-center cursor-pointer"
            >
              {isLoadingChunk ? (
                <Loader2 size={16} className="animate-spin" />
              ) : isPlaying ? (
                <Pause size={16} />
              ) : (
                <Play size={16} className="ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={handleNextChapter}
              disabled={(currentChapter?.index ?? 0) >= compiled.chapters.length - 1}
              aria-label="Next Chapter"
              title="Next Chapter"
              className="w-8 h-8 border border-[#D8D3CA] bg-white hover:border-[#141413] flex items-center justify-center cursor-pointer disabled:opacity-35"
            >
              <SkipForward size={13} />
            </button>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#0D7A53]">
              <BookAudio size={11} className="shrink-0" />
              <span className="truncate">
                {currentChapter?.code} · Section {(currentChapter?.index ?? 0) + 1} of{' '}
                {compiled.chapters.length}
              </span>
              {isTranslatingChunk && (
                <span className="text-[#6E6A63]">· Translating to {languageMeta.code.toUpperCase()}…</span>
              )}
              {statusMessage && <span className="text-[#6E6A63]">· {statusMessage}</span>}
            </div>
            <div className="font-serif text-base text-[#141413] truncate">
              {currentChapter?.title || zine.title}
            </div>
          </div>
        </div>

        {/* Right: Speed, Voice, Language, Chapters Drawer, Close */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Speed */}
          <select
            aria-label="Narration Speed"
            data-testid="read-aloud-speed-select"
            value={playbackRate}
            onChange={(e) => setPlaybackRate(Number(e.target.value))}
            className="h-8 px-2 border border-[#D8D3CA] bg-white font-mono text-[10px] uppercase tracking-wider text-[#141413] focus:border-[#0D7A53] focus:outline-none cursor-pointer"
          >
            {PLAYBACK_SPEEDS.map((spd) => (
              <option key={spd} value={spd}>
                {spd.toFixed(2).replace(/\.00$/, '.0')}×
              </option>
            ))}
          </select>

          {/* Voice */}
          <select
            aria-label="Narration Voice"
            data-testid="read-aloud-voice-select"
            value={voiceName}
            onChange={(e) => setVoiceName(e.target.value)}
            className="h-8 px-2 border border-[#D8D3CA] bg-white font-mono text-[10px] uppercase tracking-wider text-[#141413] focus:border-[#0D7A53] focus:outline-none cursor-pointer"
          >
            {NARRATION_VOICES.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>

          {/* Language Shortcut */}
          <button
            type="button"
            onClick={() => openTranslationModal('app')}
            className="h-8 px-2.5 border border-[#D8D3CA] bg-white hover:border-[#141413] font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
            title="Change reading & app translation language"
          >
            <Globe size={12} className="text-[#0D7A53]" />
            <span>{languageMeta.code.toUpperCase()}</span>
          </button>

          {/* Chapters Drawer Toggle */}
          <button
            type="button"
            data-testid="read-aloud-chapters-btn"
            onClick={() => setShowChapters((prev) => !prev)}
            className={`h-8 px-3 border font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-colors ${
              showChapters
                ? 'border-[#0D7A53] bg-[#E6F7F0] text-[#0D7A53] font-semibold'
                : 'border-[#D8D3CA] bg-white hover:border-[#141413] text-[#141413]'
            }`}
          >
            <List size={12} />
            <span>Sections ({compiled.chapters.length})</span>
            {showChapters ? <ChevronDown size={11} /> : <ChevronUp size={11} />}
          </button>

          {/* Stop & Close */}
          <button
            type="button"
            data-testid="read-aloud-close-btn"
            onClick={handleClose}
            aria-label="Close Read Aloud Player"
            title="Stop & Close Read Aloud"
            className="w-8 h-8 border border-[#D8D3CA] bg-white hover:border-[#141413] flex items-center justify-center cursor-pointer"
          >
            <X size={13} />
          </button>
        </div>
      </div>
    </div>
  );
};

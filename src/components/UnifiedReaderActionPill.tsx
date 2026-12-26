import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ChevronsLeft,
  ChevronsRight,
  Download,
  Film,
  GitBranch,
  Globe,
  GripVertical,
  List,
  Loader2,
  Mic,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sparkles,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import type { ZineMetadata } from '../types';
import { useLiveTranslation } from '../contexts/LiveTranslationContext';
import { AsterismIcon } from './AsterismIcon';
import {
  NARRATION_VOICES,
  PLAYBACK_SPEEDS,
  type ReadAloudControllerHandle,
  type ReadAloudControllerState,
} from './ZineReadAloudPlayer';
import { ReadAloudVoiceDrawer } from './ReadAloudVoiceDrawer';
import { ReadAloudPresetPopover } from './ReadAloudPresetPopover';
import { ReadAloudFrequencyRings, ReadAloudVisualizerToggle } from './ReadAloudVisualizer';
import {
  areAudioUiPreferencesEqual,
  AUDIO_UI_SYNC_EVENT,
  getPairedAestheticForVoice,
  readAudioUiPreferences,
  writeAudioUiPreferences,
  type AudioAestheticPresetId,
  type AudioUiPreferences,
  type VisualizerMotionMode,
} from '../utils/audioAesthetics';
import { useLiveAudioSpectrum } from '../utils/audioReactivity';
import { formatNarrationDuration } from '../utils/zineNarration';
import {
  getPreferredVoiceProfile,
  resolveVoiceProfile,
  setPreferredVoiceProfile,
  type ReadAloudVoiceProfile,
} from '../utils/readAloudProfiles';
import {
  cacheReadAloudToZineAndPocket,
  downloadReadAloudAudio,
} from '../utils/readAloudArchive';
import {
  computeHandleRubberOffset,
  computePillDragProgress,
  PILL_DRAG_TAP_SLOP_PX,
  resolvePillReleaseState,
} from '../utils/translatorPillGesture';

const STORAGE_EXPANDED_KEY = 'mimi_reader_dock_expanded';

interface UnifiedReaderActionPillProps {
  activeZine?: ZineMetadata | null;
  uid?: string | null;
  isReadAloudOpen: boolean;
  onToggleReadAloud: () => void;
  readAloudState?: ReadAloudControllerState | null;
  readAloudControllerRef?: React.MutableRefObject<ReadAloudControllerHandle | null>;
  isPlayingVoiceover: boolean;
  isLoadingVoiceover: boolean;
  onToggleVoiceover: () => void;
  showArchivistOracleModal: boolean;
  onOpenArchivistOracle: () => void;
  readingMode: 'spread' | 'scroll' | string;
  onToggleReadingMode: () => void;
  onOpenOutputs: () => void;
  showTrailerModal: boolean;
  onOpenTrailer: () => void;
  onTriggerContinuum: () => void;
}

/**
 * Combined bottom floating pill for Zine Reader:
 * - Plays Mimi (Aoede) Read Aloud directly from this pill (no separate full-width bottom bar!)
 * - Collapsed: 1-tap Play / Pause + interactive slide handle
 * - Slide/tap right: smoothly reveals inline Read Aloud controls (prev/next section, sections drawer,
 *   speed, voice), Live Voice/Caption Translation, Oracle, Reading Mode, Outputs, Trailer, and Continuum.
 */
export const UnifiedReaderActionPill: React.FC<UnifiedReaderActionPillProps> = ({
  activeZine = null,
  uid = null,
  isReadAloudOpen,
  onToggleReadAloud,
  readAloudState,
  readAloudControllerRef,
  isPlayingVoiceover,
  isLoadingVoiceover,
  onToggleVoiceover,
  showArchivistOracleModal,
  onOpenArchivistOracle,
  readingMode,
  onToggleReadingMode,
  onOpenOutputs,
  showTrailerModal,
  onOpenTrailer,
  onTriggerContinuum,
}) => {
  const {
    targetLanguage,
    languageMeta,
    supportedLanguages,
    isTranslating,
    translatedNodeCount,
    setTargetLanguage,
    restoreOriginalLanguage,
    openTranslationModal,
    closeTranslationModal,
    isModalOpen,
    modalTab,
  } = useLiveTranslation();

  const [isExpanded, setIsExpanded] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_EXPANDED_KEY);
      if (saved === 'true') return true;
      if (saved === 'false') return false;
    } catch {
      // Ignore storage access errors in private browsing
    }
    return false;
  });

  const [showSectionsPopover, setShowSectionsPopover] = useState(false);
  const [showVoiceDrawer, setShowVoiceDrawer] = useState(false);
  const [showPresetMenu, setShowPresetMenu] = useState(false);
  const [audioPrefs, setAudioPrefs] = useState<AudioUiPreferences>(() => readAudioUiPreferences());
  const [isSavingAudio, setIsSavingAudio] = useState(false);
  const [saveAudioStatus, setSaveAudioStatus] = useState<string | null>(null);
  const [dragProgress, setDragProgress] = useState<number | null>(null);
  const [handleOffsetX, setHandleOffsetX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [controlsWidth, setControlsWidth] = useState(0);

  const controlsInnerRef = useRef<HTMLDivElement | null>(null);
  const dragStartRef = useRef<{
    clientX: number;
    timeMs: number;
    startExpanded: boolean;
    moved: boolean;
  } | null>(null);
  const prevMoveRef = useRef<{ clientX: number; timeMs: number } | null>(null);
  const lastMoveRef = useRef<{ clientX: number; timeMs: number } | null>(null);
  const suppressClickRef = useRef(false);

  const isVoiceOpen = isModalOpen && modalTab === 'voice';
  const isTranslated = targetLanguage !== 'en';
  const isPlaying = Boolean(readAloudState?.isPlaying);
  const isLoadingAudio = Boolean(readAloudState?.isLoadingChunk);
  const isAudioActive = isReadAloudOpen || isPlaying || isPlayingVoiceover;
  const chapters = readAloudState?.chapters || [];
  const currentChapter = readAloudState?.currentChapter || null;
  const progressPercent = readAloudState?.progressPercent ?? 0;
  const activeVoiceProfile = resolveVoiceProfile(
    readAloudState?.voiceName || getPreferredVoiceProfile().voiceName
  );
  const activeAudioDataUrl = readAloudState?.activeAudioDataUrl || null;
  const readerAudioEl =
    isPlaying && readAloudControllerRef?.current
      ? readAloudControllerRef.current.getAudioElement()
      : null;

  const liveSpectrum = useLiveAudioSpectrum(
    readerAudioEl,
    isPlaying && !isLoadingAudio,
    audioPrefs.motionMode
  );

  useEffect(() => {
    const onUiSync = (e: Event) => {
      const detail = (e as CustomEvent<AudioUiPreferences>).detail;
      if (!detail) return;
      setAudioPrefs((prev) => (areAudioUiPreferencesEqual(prev, detail) ? prev : detail));
    };
    window.addEventListener(AUDIO_UI_SYNC_EVENT, onUiSync);
    return () => window.removeEventListener(AUDIO_UI_SYNC_EVENT, onUiSync);
  }, []);

  const handleAestheticChange = useCallback((nextId: AudioAestheticPresetId) => {
    setAudioPrefs(writeAudioUiPreferences({ aestheticPreset: nextId }));
    setShowPresetMenu(false);
  }, []);

  const toggleVisualizerMode = useCallback(() => {
    const next = audioPrefs.visualizerMode === 'waveform' ? 'rings' : 'waveform';
    setAudioPrefs(writeAudioUiPreferences({ visualizerMode: next }));
  }, [audioPrefs.visualizerMode]);

  const handleChangeMotionMode = useCallback((mode: VisualizerMotionMode) => {
    setAudioPrefs(writeAudioUiPreferences({ motionMode: mode }));
  }, []);

  const handleToggleLinkVoice = useCallback(() => {
    const nextLink = !audioPrefs.linkVoiceToAesthetic;
    const patch: Partial<AudioUiPreferences> = { linkVoiceToAesthetic: nextLink };
    if (nextLink) {
      patch.aestheticPreset = getPairedAestheticForVoice(activeVoiceProfile.id);
    }
    setAudioPrefs(writeAudioUiPreferences(patch));
  }, [audioPrefs.linkVoiceToAesthetic, activeVoiceProfile.id]);

  const measureControlsWidth = useCallback(() => {
    const el = controlsInnerRef.current;
    if (!el) return;
    const nextWidth = Math.ceil(el.scrollWidth);
    if (nextWidth > 0) {
      setControlsWidth((prev) => (prev === nextWidth ? prev : nextWidth));
    }
  }, []);

  useLayoutEffect(() => {
    measureControlsWidth();
  }, [
    measureControlsWidth,
    isTranslated,
    isTranslating,
    translatedNodeCount,
    isVoiceOpen,
    isReadAloudOpen,
    isPlaying,
    isPlayingVoiceover,
    readingMode,
    targetLanguage,
    currentChapter?.index,
    chapters.length,
  ]);

  useEffect(() => {
    const el = controlsInnerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => measureControlsWidth());
    observer.observe(el);
    return () => observer.disconnect();
  }, [measureControlsWidth]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_EXPANDED_KEY, String(isExpanded));
    } catch {
      // Ignore storage access errors
    }
  }, [isExpanded]);

  useEffect(() => {
    if (!isExpanded || !isReadAloudOpen) {
      setShowSectionsPopover(false);
    }
  }, [isExpanded, isReadAloudOpen]);

  const openFraction = dragProgress !== null ? dragProgress : isExpanded ? 1 : 0;
  const isTrackOpen = openFraction > 0.04;
  const isSettledOpen = isExpanded && !isDragging && openFraction === 1;

  const computedTrackWidth =
    openFraction === 0
      ? '0px'
      : controlsWidth > 0
      ? `${Math.round(controlsWidth * openFraction)}px`
      : isExpanded
      ? 'auto'
      : '0px';

  const handlePrimaryPlayClick = () => {
    if (!isReadAloudOpen) {
      onToggleReadAloud();
      return;
    }
    if (readAloudControllerRef?.current) {
      readAloudControllerRef.current.togglePlayPause();
    } else {
      onToggleReadAloud();
    }
  };

  const handleVoiceToggle = useCallback(() => {
    if (isVoiceOpen) {
      closeTranslationModal();
    } else {
      openTranslationModal('voice');
    }
  }, [isVoiceOpen, closeTranslationModal, openTranslationModal]);

  const handleSelectVoiceProfile = useCallback(
    (profile: ReadAloudVoiceProfile) => {
      setPreferredVoiceProfile(profile.voiceName);
      readAloudControllerRef?.current?.setVoiceName(profile.voiceName);
      if (audioPrefs.linkVoiceToAesthetic) {
        setAudioPrefs(
          writeAudioUiPreferences({ aestheticPreset: getPairedAestheticForVoice(profile.id) })
        );
      }
      setSaveAudioStatus(`Switched to ${profile.label}.`);
    },
    [audioPrefs.linkVoiceToAesthetic, readAloudControllerRef]
  );

  const handleSaveAudioToArchive = useCallback(async () => {
    if (!activeAudioDataUrl || isSavingAudio) return;
    setIsSavingAudio(true);
    setSaveAudioStatus(null);
    try {
      const result = await cacheReadAloudToZineAndPocket({
        audioDataUrl: activeAudioDataUrl,
        voiceName: activeVoiceProfile.voiceName,
        languageCode: readAloudState?.activeLanguageCode || targetLanguage,
        title: activeZine?.title,
        sectionLabel: currentChapter?.title,
        excerpt: readAloudState?.activeSpokenExcerpt,
        uid,
        activeZine,
      });
      setSaveAudioStatus(
        result.updatedZine
          ? `Saved to Zine & Pocket (${result.storedInBlobVault ? 'cached' : 'local'}).`
          : 'Saved to local Pocket archive.'
      );
    } catch (err) {
      setSaveAudioStatus(err instanceof Error ? err.message : 'Could not save audio.');
    } finally {
      setIsSavingAudio(false);
    }
  }, [
    activeAudioDataUrl,
    activeVoiceProfile.voiceName,
    activeZine,
    currentChapter?.title,
    isSavingAudio,
    readAloudState?.activeLanguageCode,
    readAloudState?.activeSpokenExcerpt,
    targetLanguage,
    uid,
  ]);

  const handleDownloadAudio = useCallback(() => {
    if (!activeAudioDataUrl) return;
    const fileName = downloadReadAloudAudio(activeAudioDataUrl, {
      title: currentChapter?.title || activeZine?.title || 'mimi-recitation',
      voiceName: activeVoiceProfile.voiceName,
      languageCode: readAloudState?.activeLanguageCode || targetLanguage,
    });
    if (fileName) setSaveAudioStatus(`Downloaded ${fileName}`);
  }, [
    activeAudioDataUrl,
    activeVoiceProfile.voiceName,
    activeZine?.title,
    currentChapter?.title,
    readAloudState?.activeLanguageCode,
    targetLanguage,
  ]);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    measureControlsWidth();
    const now = performance.now();
    dragStartRef.current = {
      clientX: e.clientX,
      timeMs: now,
      startExpanded: isExpanded,
      moved: false,
    };
    prevMoveRef.current = { clientX: e.clientX, timeMs: now };
    lastMoveRef.current = { clientX: e.clientX, timeMs: now };
    setIsDragging(true);
    setDragProgress(isExpanded ? 1 : 0);
    setHandleOffsetX(0);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors on synthetic events
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const start = dragStartRef.current;
    if (!start) return;
    const now = performance.now();
    const deltaX = e.clientX - start.clientX;
    if (Math.abs(deltaX) > PILL_DRAG_TAP_SLOP_PX) {
      start.moved = true;
    }
    if (lastMoveRef.current && now - lastMoveRef.current.timeMs >= 8) {
      prevMoveRef.current = lastMoveRef.current;
    }
    lastMoveRef.current = { clientX: e.clientX, timeMs: now };
    const distancePx =
      controlsWidth > 0 ? Math.min(200, Math.max(92, controlsWidth * 0.42)) : undefined;
    setDragProgress(computePillDragProgress(start.startExpanded, deltaX, distancePx));
    setHandleOffsetX(computeHandleRubberOffset(start.startExpanded, deltaX));
  };

  const finishDrag = (e: React.PointerEvent<HTMLButtonElement>) => {
    const start = dragStartRef.current;
    if (!start) return;

    const now = performance.now();
    const deltaX = e.clientX - start.clientX;
    const prevSample = prevMoveRef.current;
    const recentDt = prevSample
      ? Math.max(1, now - prevSample.timeMs)
      : Math.max(1, now - start.timeMs);
    const recentDx = prevSample ? e.clientX - prevSample.clientX : deltaX;
    const velocity = recentDx / recentDt;
    const didMove = start.moved;
    const startExpanded = start.startExpanded;
    const distancePx =
      controlsWidth > 0 ? Math.min(200, Math.max(92, controlsWidth * 0.42)) : undefined;

    dragStartRef.current = null;
    prevMoveRef.current = null;
    lastMoveRef.current = null;
    setIsDragging(false);
    setDragProgress(null);
    setHandleOffsetX(0);

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }

    if (didMove) {
      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 60);
      setIsExpanded(resolvePillReleaseState(startExpanded, deltaX, velocity, distancePx));
    }
  };

  const handleHandleClick = () => {
    if (suppressClickRef.current) return;
    setIsExpanded((prev) => !prev);
  };

  const handleHandleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setIsExpanded(true);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setIsExpanded(false);
    }
  };

  return (
    <nav
      aria-label="Zine Reader & Live Translation Controls"
      data-testid="reader-floating-action-pill"
      data-expanded={isExpanded ? 'true' : 'false'}
      data-no-translate="true"
      className="no-print fixed bottom-[calc(1rem+env(safe-area-inset-bottom,0px))] sm:bottom-5 left-1/2 -translate-x-1/2 z-30 max-w-[calc(100vw-1rem)] flex flex-col items-center gap-2"
    >
      {/* Floating Voice Selection, Saved Clips & Save/Download Drawer */}
      {showVoiceDrawer && (
        <ReadAloudVoiceDrawer
          selectedVoiceName={activeVoiceProfile.voiceName}
          onSelectProfile={handleSelectVoiceProfile}
          onClose={() => setShowVoiceDrawer(false)}
          uid={uid}
          activeZine={activeZine}
          hasActiveZine={Boolean(activeZine)}
          hasAudioReady={Boolean(activeAudioDataUrl)}
          isSaving={isSavingAudio}
          saveStatus={saveAudioStatus}
          onSaveToArchive={() => void handleSaveAudioToArchive()}
          onDownloadAudio={handleDownloadAudio}
          onStatus={setSaveAudioStatus}
        />
      )}

      {/* Compact Dark Sections Popover floating directly above the pill */}
      {showSectionsPopover && isReadAloudOpen && chapters.length > 0 && (
        <div
          data-testid="read-aloud-chapters-panel"
          className="w-[min(460px,calc(100vw-1.5rem))] max-h-[42vh] overflow-y-auto rounded-2xl bg-[#141413]/96 dark:bg-zinc-900/96 text-[#F9F8F6] backdrop-blur-xl border border-white/15 shadow-2xl p-3.5 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
            <div className="min-w-0">
              <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-emerald-300 truncate">
                Reading Sequence · {chapters.length} sections (~
                {formatNarrationDuration(readAloudState?.totalEstimatedSeconds || 0)})
              </div>
              {readAloudState?.activeSpokenExcerpt && (
                <p
                  className="pt-1 font-serif text-xs text-white/80 line-clamp-2"
                  dir={languageMeta.rtl ? 'rtl' : 'ltr'}
                >
                  {readAloudState.activeSpokenExcerpt}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowSectionsPopover(false)}
              aria-label="Close sections list"
              className="w-7 h-7 rounded-full hover:bg-white/12 flex items-center justify-center text-white/75 hover:text-white cursor-pointer shrink-0"
            >
              <X size={13} />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {chapters.map((ch) => {
              const isCurrent = ch.index === currentChapter?.index;
              return (
                <button
                  key={ch.id}
                  type="button"
                  data-testid={`read-aloud-chapter-${ch.id}`}
                  onClick={() => {
                    readAloudControllerRef?.current?.jumpToChapter(ch.index);
                    setShowSectionsPopover(false);
                  }}
                  className={`px-2.5 py-2 rounded-xl text-left border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                    isCurrent
                      ? 'border-[#109E6C] bg-[#0D7A53]/35 text-white'
                      : 'border-white/10 bg-white/5 hover:border-white/30 text-white/85'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-emerald-300">
                      {ch.code}
                    </div>
                    <div className="font-serif text-xs leading-snug truncate">{ch.title}</div>
                  </div>
                  <span className="font-mono text-[8.5px] text-white/60 shrink-0 tabular-nums">
                    {formatNarrationDuration(ch.estimatedSeconds)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Unified White Floating Pill */}
      <div
        data-aesthetic={audioPrefs.aestheticPreset}
        className={`read-aloud-floating-shell relative flex items-center rounded-full p-1 bg-white/95 text-[#141413] backdrop-blur-xl border shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_14px_36px_rgba(20,20,19,0.14)] ${
          isAudioActive || isVoiceOpen || isTranslated
            ? 'border-[var(--ae-border-active)]'
            : 'border-[#141413]/15'
        } ${isTrackOpen ? 'gap-1 sm:gap-1.5' : 'gap-1'}`}
      >
        {/* Subtle bottom progress hairline when Read Aloud is active */}
        {isReadAloudOpen && (
          <div className="pointer-events-none absolute bottom-0 inset-x-3 h-[2px] rounded-full bg-[#141413]/10 overflow-hidden">
            <div
              className="read-aloud-hairline h-full transition-[width] duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        )}

        {/* 1-Tap Play Read Aloud Pill with Radiating Circular Frequency Rings */}
        <div className="relative inline-flex items-center justify-center shrink-0">
          <ReadAloudFrequencyRings
            isActive={isReadAloudOpen && isPlaying}
            isLoading={isLoadingAudio}
            visualizerMode={audioPrefs.visualizerMode}
            spectrum={liveSpectrum}
          />
          <button
            type="button"
            data-testid="dock-read-aloud-btn"
            aria-pressed={isReadAloudOpen && isPlaying}
            title={
              isReadAloudOpen && isPlaying
                ? `Pause ${activeVoiceProfile.label} Read Aloud${currentChapter ? ` · ${currentChapter.title}` : ''}`
                : `1-tap play ${activeVoiceProfile.label} Read Aloud`
            }
            onClick={handlePrimaryPlayClick}
            className={`relative z-10 h-9 shrink-0 rounded-full inline-flex items-center gap-1.5 px-3.5 font-mono text-[9.5px] uppercase tracking-[0.13em] transition-all duration-150 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#109E6C] focus-visible:ring-offset-1 focus-visible:ring-offset-white ${
              isReadAloudOpen && isPlaying
                ? 'read-aloud-play-btn--active text-white border'
                : isReadAloudOpen
                ? 'bg-[#0D7A53]/12 text-[#0D7A53] border border-[#0D7A53]/35'
                : 'bg-[#141413]/[0.06] hover:bg-[#0D7A53] text-[#141413] hover:text-white border border-[#141413]/12 hover:border-[#0D7A53]'
            }`}
          >
            {isLoadingAudio ? (
              <Loader2 size={12} className="animate-spin shrink-0" />
            ) : isReadAloudOpen && isPlaying ? (
              <Pause size={12} fill="currentColor" className="shrink-0" />
            ) : (
              <Play size={12} fill="currentColor" className="shrink-0 ml-0.5" />
            )}
            <span>
              {isReadAloudOpen && isPlaying
                ? 'Playing'
                : isReadAloudOpen
                ? 'Paused'
                : activeVoiceProfile.label}
            </span>
            {!isExpanded && isReadAloudOpen && chapters.length > 0 && (
              <span
                className={`ml-0.5 px-1.5 py-0.5 rounded-full text-[8.5px] leading-none tracking-[0.06em] tabular-nums ${
                  isReadAloudOpen && isPlaying ? 'bg-white/20' : 'bg-[#141413]/10'
                }`}
              >
                {String((currentChapter?.index ?? 0) + 1).padStart(2, '0')}/
                {String(chapters.length).padStart(2, '0')}
              </span>
            )}
            {!isExpanded && !isReadAloudOpen && isTranslated && (
              <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-[#141413]/10 text-[8.5px] leading-none tracking-[0.08em]">
                {targetLanguage.toUpperCase()}
              </span>
            )}
          </button>
        </div>

        {/* Shared Live Waveform / Circular Rings Visualizer Switcher */}
        <ReadAloudVisualizerToggle
          isActive={isReadAloudOpen && (isPlaying || isLoadingAudio)}
          isLoading={isLoadingAudio}
          visualizerMode={audioPrefs.visualizerMode}
          onToggleMode={toggleVisualizerMode}
          spectrum={liveSpectrum}
        />

        {/* Shared Audio Aesthetic Preset Popover */}
        <ReadAloudPresetPopover
          isOpen={showPresetMenu}
          onToggleOpen={() => {
            setShowPresetMenu((prev) => !prev);
            setShowVoiceDrawer(false);
            setShowSectionsPopover(false);
          }}
          onClose={() => setShowPresetMenu(false)}
          aestheticPreset={audioPrefs.aestheticPreset}
          onSelectAesthetic={handleAestheticChange}
          motionMode={audioPrefs.motionMode}
          onChangeMotionMode={handleChangeMotionMode}
          linkVoiceToAesthetic={audioPrefs.linkVoiceToAesthetic}
          onToggleLinkVoice={handleToggleLinkVoice}
          align="center"
          triggerSurface="light"
        />

        {/* Compact Voice Profile & Saved Clips Drawer Trigger */}
        <button
          type="button"
          data-testid="pill-voice-drawer-toggle"
          aria-expanded={showVoiceDrawer}
          title="Choose voice profile, replay saved clips & export audio"
          onClick={() => {
            setShowVoiceDrawer((prev) => !prev);
            setShowSectionsPopover(false);
            setShowPresetMenu(false);
          }}
          className={`h-9 w-9 shrink-0 rounded-full inline-flex items-center justify-center border transition-colors cursor-pointer ${
            showVoiceDrawer
              ? 'read-aloud-play-btn--active text-white'
              : 'bg-[#141413]/[0.04] text-[#141413]/80 border-[#141413]/12 hover:bg-[#141413]/[0.09] hover:text-[#141413]'
          }`}
        >
          <Sparkles size={13} />
        </button>

        {/* Expandable Unified Toolbar Track (Inline Read Aloud Transport + Live Translation + Reader Controls) */}
        <div
          aria-hidden={!isExpanded}
          style={{
            width: computedTrackWidth,
            maxWidth: isReadAloudOpen ? 'calc(100vw - 17rem)' : 'calc(100vw - 14rem)',
            opacity: openFraction,
            transition: isDragging
              ? 'none'
              : 'width 340ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease',
          }}
          className={`shrink-0 ${
            isSettledOpen ? 'overflow-visible pointer-events-auto' : 'overflow-hidden pointer-events-none'
          }`}
        >
          <div
            ref={controlsInnerRef}
            style={{
              transform: `translateX(${(1 - openFraction) * -10}px)`,
              transition: isDragging ? 'none' : 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
            className="w-max max-w-full flex items-center gap-1 sm:gap-1.5 overflow-x-auto no-scrollbar py-0.5 px-0.5"
          >
            {/* Inline Read Aloud Controls (replaces the old full-width cream bottom bar) */}
            {isReadAloudOpen && (
              <>
                <div className="inline-flex items-center gap-0.5 rounded-full bg-[#141413]/[0.04] border border-[#141413]/12 px-1 py-0.5 shrink-0">
                  <button
                    type="button"
                    tabIndex={isExpanded ? 0 : -1}
                    disabled={(currentChapter?.index ?? 0) === 0}
                    onClick={() => readAloudControllerRef?.current?.prevChapter()}
                    aria-label="Previous section"
                    title="Previous section"
                    className="w-7 h-7 rounded-full inline-flex items-center justify-center text-[#141413]/70 hover:text-[#141413] hover:bg-[#141413]/[0.08] disabled:opacity-30 cursor-pointer"
                  >
                    <SkipBack size={11} />
                  </button>
                  <button
                    type="button"
                    tabIndex={isExpanded ? 0 : -1}
                    data-testid="read-aloud-chapters-btn"
                    onClick={() => setShowSectionsPopover((prev) => !prev)}
                    title={currentChapter?.title || 'Browse reading sections'}
                    className={`h-7 px-2 rounded-full inline-flex items-center gap-1 font-mono text-[8.5px] uppercase tracking-[0.08em] tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                      showSectionsPopover
                        ? 'bg-[#0D7A53] text-white'
                        : 'text-[#141413]/85 hover:bg-[#141413]/[0.08]'
                    }`}
                  >
                    <List size={10} />
                    <span>
                      {String((currentChapter?.index ?? 0) + 1).padStart(2, '0')}/
                      {String(Math.max(1, chapters.length)).padStart(2, '0')}
                    </span>
                  </button>
                  <button
                    type="button"
                    tabIndex={isExpanded ? 0 : -1}
                    disabled={(currentChapter?.index ?? 0) >= chapters.length - 1}
                    onClick={() => readAloudControllerRef?.current?.nextChapter()}
                    aria-label="Next section"
                    title="Next section"
                    className="w-7 h-7 rounded-full inline-flex items-center justify-center text-[#141413]/70 hover:text-[#141413] hover:bg-[#141413]/[0.08] disabled:opacity-30 cursor-pointer"
                  >
                    <SkipForward size={11} />
                  </button>
                  <select
                    aria-label="Narration speed"
                    data-testid="read-aloud-speed-select"
                    tabIndex={isExpanded ? 0 : -1}
                    value={readAloudState?.playbackRate ?? 1.0}
                    onChange={(e) =>
                      readAloudControllerRef?.current?.setPlaybackRate(Number(e.target.value))
                    }
                    className="h-7 px-1.5 rounded-full bg-transparent font-mono text-[8.5px] text-[#141413]/85 focus:outline-none cursor-pointer"
                  >
                    {PLAYBACK_SPEEDS.map((spd) => (
                      <option key={spd} value={spd} className="bg-white text-[#141413]">
                        {spd.toFixed(2).replace(/\.00$/, '.0')}×
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Narration voice"
                    data-testid="read-aloud-voice-select"
                    tabIndex={isExpanded ? 0 : -1}
                    value={readAloudState?.voiceName ?? 'Aoede'}
                    onChange={(e) =>
                      readAloudControllerRef?.current?.setVoiceName(e.target.value)
                    }
                    className="h-7 px-1.5 rounded-full bg-transparent font-mono text-[8.5px] text-[#141413]/85 focus:outline-none cursor-pointer max-w-[92px]"
                  >
                    {NARRATION_VOICES.map((v) => (
                      <option key={v.id} value={v.id} className="bg-white text-[#141413]">
                        {v.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    tabIndex={isExpanded ? 0 : -1}
                    data-testid="read-aloud-close-btn"
                    onClick={() => readAloudControllerRef?.current?.stopAndClose()}
                    aria-label="Stop and close Read Aloud"
                    title="Stop Read Aloud"
                    className="w-7 h-7 rounded-full inline-flex items-center justify-center text-[#141413]/60 hover:text-[#141413] hover:bg-[#141413]/[0.08] cursor-pointer"
                  >
                    <X size={11} />
                  </button>
                </div>
                <span className="h-3.5 w-px bg-[#141413]/12 shrink-0" />
              </>
            )}

            {/* Quick Voiceover */}
            <button
              type="button"
              tabIndex={isExpanded ? 0 : -1}
              onClick={onToggleVoiceover}
              disabled={isLoadingVoiceover}
              aria-label={isPlayingVoiceover ? 'Stop voiceover' : 'Play quick voiceover'}
              title={isPlayingVoiceover ? 'Stop voiceover' : 'Quick voiceover'}
              className={`w-8 h-8 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                isPlayingVoiceover
                  ? 'bg-red-500/15 text-red-600'
                  : 'hover:bg-[#141413]/[0.08] text-[#141413]/75 hover:text-[#141413]'
              }`}
            >
              {isLoadingVoiceover ? (
                <Loader2 size={12} className="animate-spin" />
              ) : isPlayingVoiceover ? (
                <Square size={10} className="text-red-600" />
              ) : (
                <Volume2 size={12} />
              )}
            </button>

            <span className="h-3.5 w-px bg-[#141413]/12 shrink-0" />

            {/* Live Voice Translation Pill */}
            <button
              type="button"
              tabIndex={isExpanded ? 0 : -1}
              data-testid="footer-voice-translate-toggle"
              aria-pressed={isVoiceOpen}
              onClick={handleVoiceToggle}
              title="Open real-time voice translation interpreter"
              className={`h-8 px-2.5 sm:px-3 rounded-full border font-mono text-[9px] sm:text-[9.5px] uppercase tracking-[0.12em] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isVoiceOpen
                  ? 'border-[#0D7A53] bg-[#0D7A53] text-white'
                  : 'border-[#141413]/12 bg-[#141413]/[0.04] text-[#141413]/85 hover:bg-[#141413]/[0.09] hover:border-[#0D7A53]/50'
              }`}
            >
              <Mic size={11} />
              <span>{isVoiceOpen ? 'Voice Open' : 'Voice'}</span>
            </button>

            {/* Instant Caption Language Picker Pill */}
            <div
              className={`h-8 inline-flex items-center rounded-full border px-2 transition-colors shrink-0 focus-within:border-[#0D7A53] ${
                isTranslated
                  ? 'border-[#0D7A53]/45 bg-[#0D7A53]/10'
                  : 'border-[#141413]/12 bg-[#141413]/[0.04] hover:bg-[#141413]/[0.08]'
              }`}
            >
              <span className="pr-1 text-[#141413]/65 flex items-center" aria-hidden="true">
                {isTranslating ? (
                  <Loader2 size={11} className="animate-spin text-[#0D7A53]" />
                ) : (
                  <Globe size={11} className={isTranslated ? 'text-[#0D7A53]' : ''} />
                )}
              </span>
              <label className="sr-only" htmlFor="reader-caption-lang-select">
                Translate zine captions language
              </label>
              <select
                id="reader-caption-lang-select"
                tabIndex={isExpanded ? 0 : -1}
                data-testid="footer-caption-lang-select"
                value={targetLanguage}
                onChange={(e) => setTargetLanguage(e.target.value)}
                aria-label="Translate zine captions language"
                title={`Translate captions & UI (current: ${languageMeta.name})`}
                className={`bg-transparent pr-1 font-mono text-[9px] sm:text-[9.5px] uppercase tracking-[0.1em] focus:outline-none cursor-pointer ${
                  isTranslated ? 'text-[#0D7A53] font-semibold' : 'text-[#141413]/85'
                }`}
              >
                {supportedLanguages.map((lang) => (
                  <option
                    key={lang.code}
                    value={lang.code}
                    className="bg-white text-[#141413]"
                  >
                    {lang.code.toUpperCase()} · {lang.nativeName}
                  </option>
                ))}
              </select>
            </div>

            {/* Reset EN Pill when translated */}
            {isTranslated && (
              <>
                {!isTranslating && translatedNodeCount > 0 && (
                  <span className="px-2 py-1 rounded-full bg-[#0D7A53]/12 text-[#0D7A53] font-mono text-[8.5px] tracking-[0.08em] tabular-nums whitespace-nowrap shrink-0">
                    {translatedNodeCount}
                  </span>
                )}
                <button
                  type="button"
                  tabIndex={isExpanded ? 0 : -1}
                  data-testid="footer-caption-restore"
                  onClick={restoreOriginalLanguage}
                  title="Restore original English captions"
                  aria-label="Restore original English captions"
                  className="h-8 px-2.5 rounded-full border border-[#141413]/15 bg-[#141413]/[0.04] hover:bg-[#141413]/[0.1] text-[#141413]/80 hover:text-[#141413] inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.11em] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCcw size={10} />
                  <span>EN</span>
                </button>
              </>
            )}

            <span className="h-3.5 w-px bg-[#141413]/12 shrink-0" />

            {/* The Archivist & The Oracle Salon */}
            <button
              type="button"
              tabIndex={isExpanded ? 0 : -1}
              data-testid="dock-archivist-oracle-btn"
              onClick={onOpenArchivistOracle}
              aria-label="Open The Archivist & The Oracle Salon"
              title="The Archivist & The Oracle Salon"
              className={`w-8 h-8 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                showArchivistOracleModal
                  ? 'bg-[#141413] text-white'
                  : 'hover:bg-[#141413]/[0.08] text-[#6E3B5E] hover:text-[#4B1D3F]'
              }`}
            >
              <AsterismIcon size={14} />
            </button>

            <span className="h-3.5 w-px bg-[#141413]/12 shrink-0" />

            {/* Reading Mode */}
            <button
              type="button"
              tabIndex={isExpanded ? 0 : -1}
              title={
                readingMode === 'spread'
                  ? 'Switch to continuous Scroll view'
                  : 'Switch to editorial Spread view'
              }
              onClick={onToggleReadingMode}
              className="h-8 px-2.5 sm:px-3 rounded-full text-[#141413]/85 hover:text-[#141413] hover:bg-[#141413]/[0.08] font-mono text-[9px] sm:text-[9.5px] uppercase tracking-[0.12em] sm:tracking-[0.14em] inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>{readingMode === 'spread' ? 'Spread' : 'Scroll'}</span>
            </button>

            <span className="h-3.5 w-px bg-[#141413]/12 shrink-0" />

            {/* Outputs */}
            <button
              type="button"
              tabIndex={isExpanded ? 0 : -1}
              data-testid="dock-outputs-btn"
              title="Export PDF, Print, Poster, Trailer & Share Outputs"
              onClick={onOpenOutputs}
              className="h-8 px-2.5 sm:px-3 rounded-full text-[#141413]/85 hover:text-[#141413] hover:bg-[#141413]/[0.08] font-mono text-[9px] sm:text-[9.5px] uppercase tracking-[0.12em] sm:tracking-[0.14em] inline-flex items-center gap-1 sm:gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download size={11} />
              <span>Outputs</span>
            </button>

            <span className="h-3.5 w-px bg-[#141413]/12 shrink-0" />

            {/* Trailer */}
            <button
              type="button"
              tabIndex={isExpanded ? 0 : -1}
              data-testid="dock-trailer-btn"
              onClick={onOpenTrailer}
              title="Direct Cinematic Edition Trailer"
              className={`h-8 px-2.5 sm:px-3 rounded-full font-mono text-[9px] sm:text-[9.5px] uppercase tracking-[0.12em] sm:tracking-[0.14em] inline-flex items-center gap-1 sm:gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                showTrailerModal
                  ? 'bg-[#141413] text-white'
                  : 'hover:bg-[#141413]/[0.08] text-[#6E3B5E] hover:text-[#4B1D3F]'
              }`}
            >
              <Film size={11} />
              <span>Trailer</span>
            </button>

            <span className="h-3.5 w-px bg-[#141413]/12 shrink-0" />

            {/* Continuum */}
            <button
              type="button"
              tabIndex={isExpanded ? 0 : -1}
              onClick={onTriggerContinuum}
              className="h-8 px-2.5 sm:px-3.5 rounded-full bg-[#5C3A52] hover:bg-[#724966] text-white font-mono text-[9px] sm:text-[9.5px] font-semibold uppercase tracking-[0.12em] sm:tracking-[0.14em] inline-flex items-center gap-1 sm:gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <GitBranch size={10} />
              <span>Continuum</span>
            </button>
          </div>
        </div>

        {/* Interactive Slide Handle Pill on the Right */}
        <button
          type="button"
          data-testid="floating-translator-slide-handle"
          aria-expanded={isExpanded}
          aria-label={
            isExpanded
              ? 'Slide left or click to collapse toolbar'
              : 'Slide right or click to reveal full toolbar'
          }
          title={
            isExpanded
              ? 'Slide left or tap to collapse (← key)'
              : 'Slide right or tap to reveal full toolbar (→ key)'
          }
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          onClick={handleHandleClick}
          onKeyDown={handleHandleKeyDown}
          style={{
            transform: handleOffsetX ? `translateX(${handleOffsetX}px)` : undefined,
            transition: isDragging
              ? 'background-color 150ms ease, color 150ms ease, border-color 150ms ease'
              : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1), background-color 200ms ease, color 200ms ease, border-color 200ms ease',
          }}
          className={`h-9 shrink-0 rounded-full inline-flex items-center justify-center border touch-none select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#109E6C] focus-visible:ring-offset-1 focus-visible:ring-offset-white ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          } ${
            isExpanded
              ? 'w-9 bg-[#141413] text-white border-[#141413] hover:opacity-90'
              : 'px-2.5 gap-0.5 bg-[#141413]/[0.06] text-[#141413]/80 border-[#141413]/12 hover:bg-[#141413]/[0.12] hover:text-[#141413]'
          }`}
        >
          {isExpanded ? (
            <ChevronsLeft size={14} />
          ) : (
            <>
              <GripVertical size={11} className="opacity-60 -ml-0.5 shrink-0" />
              <ChevronsRight size={13} className="shrink-0" />
            </>
          )}
        </button>
      </div>
    </nav>
  );
};

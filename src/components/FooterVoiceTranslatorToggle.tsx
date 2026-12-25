import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  Globe,
  GripVertical,
  Headphones,
  Loader2,
  Mic,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useLiveTranslation } from '../contexts/LiveTranslationContext';
import { useOptionalUser } from '../contexts/UserContext';
import { ReadAloudVoiceDrawer } from './ReadAloudVoiceDrawer';
import {
  getPreferredVoiceProfile,
  setPreferredVoiceProfile,
  VOICE_PROFILE_CHANGED_EVENT,
  type ReadAloudVoiceProfile,
} from '../utils/readAloudProfiles';
import {
  cacheReadAloudToZineAndPocket,
  downloadReadAloudAudio,
} from '../utils/readAloudArchive';
import { audioSessionController } from '../utils/soundscapeEngine';
import { getActiveByokRequestHeaders } from '../utils/byokVault';
import { getAuthenticatedBearerHeaders } from '../services/commerceClient';
import {
  computeHandleRubberOffset,
  computePillDragProgress,
  PILL_DRAG_TAP_SLOP_PX,
  resolvePillReleaseState,
} from '../utils/translatorPillGesture';

const STORAGE_EXPANDED_KEY = 'mimi_translator_toolbar_expanded';
const STORAGE_VISUALIZER_MODE_KEY = 'mimi_read_aloud_visualizer_mode';
const STORAGE_AESTHETIC_PRESET_KEY = 'mimi_read_aloud_aesthetic_preset';

type VisualizerMode = 'waveform' | 'rings';
type AudioAestheticPresetId = 'emerald_amber' | 'noir_ivory' | 'velvet_rose' | 'cobalt_gold';

const AUDIO_AESTHETIC_PRESETS: ReadonlyArray<{
  id: AudioAestheticPresetId;
  label: string;
  shortLabel: string;
  mood: string;
  swatchClass: string;
}> = [
  {
    id: 'emerald_amber',
    label: 'Emerald · Amber',
    shortLabel: 'Emerald',
    mood: 'Warm candlelit studio glow',
    swatchClass: 'bg-gradient-to-tr from-[#109E6C] to-[#FBBF24]',
  },
  {
    id: 'noir_ivory',
    label: 'Noir · Ivory',
    shortLabel: 'Noir',
    mood: '35mm archival monochrome calm',
    swatchClass: 'bg-gradient-to-tr from-[#78716C] to-[#FAFAF9]',
  },
  {
    id: 'velvet_rose',
    label: 'Velvet · Rose',
    shortLabel: 'Velvet',
    mood: 'Late-night plum & blush salon',
    swatchClass: 'bg-gradient-to-tr from-[#7C3A5E] to-[#FBCFE8]',
  },
  {
    id: 'cobalt_gold',
    label: 'Cobalt · Gold',
    shortLabel: 'Cobalt',
    mood: 'Crisp midnight broadcast poise',
    swatchClass: 'bg-gradient-to-tr from-[#2563EB] to-[#FDE68A]',
  },
];

const FREQUENCY_RINGS: ReadonlyArray<{
  delay: string;
  staticScale: string;
  amber?: boolean;
}> = [
  { delay: '0s', staticScale: '1.28' },
  { delay: '0.75s', staticScale: '1.62', amber: true },
  { delay: '1.5s', staticScale: '1.96' },
];

const WAVEFORM_BARS: ReadonlyArray<{
  dur: string;
  delay: string;
  tintDelay: string;
  peak: string;
  mid: string;
  high: string;
  rest: string;
}> = [
  { dur: '0.82s', delay: '0.00s', tintDelay: '0.00s', peak: '0.68', mid: '0.32', high: '0.56', rest: '0.42' },
  { dur: '0.66s', delay: '0.14s', tintDelay: '-0.38s', peak: '0.96', mid: '0.44', high: '0.82', rest: '0.70' },
  { dur: '0.78s', delay: '0.06s', tintDelay: '-0.76s', peak: '0.82', mid: '0.50', high: '0.94', rest: '0.88' },
  { dur: '0.62s', delay: '0.22s', tintDelay: '-1.14s', peak: '1.00', mid: '0.38', high: '0.78', rest: '0.96' },
  { dur: '0.86s', delay: '0.10s', tintDelay: '-1.52s', peak: '0.88', mid: '0.54', high: '0.72', rest: '0.76' },
  { dur: '0.70s', delay: '0.28s', tintDelay: '-1.90s', peak: '0.92', mid: '0.40', high: '0.86', rest: '0.58' },
  { dur: '0.84s', delay: '0.18s', tintDelay: '-2.28s', peak: '0.64', mid: '0.30', high: '0.52', rest: '0.38' },
];

/**
 * Extracts a concise, natural spoken excerpt of the current visible page
 * so 1-tap Mimi (Aoede) Read Aloud works on any chamber outside the Zine Reader.
 */
function extractVisiblePageExcerpt(): string {
  if (typeof document === 'undefined') return '';
  const main = document.querySelector('main') || document.body;
  const seen = new Set<string>();
  const collected: string[] = [];

  const isVisibleTextNode = (el: Element): boolean => {
    if (el.closest('[aria-hidden="true"], [data-no-translate="true"], .no-print, script, style')) {
      return false;
    }
    const htmlEl = el as HTMLElement;
    return htmlEl.offsetParent !== null || el.getClientRects().length > 0;
  };

  const pushUnique = (raw: string | null | undefined, minLen: number, maxLen: number) => {
    const clean = (raw || '').replace(/\s+/g, ' ').trim();
    if (clean.length < minLen || clean.length > maxLen) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    collected.push(clean);
  };

  const primaryHeading = Array.from(main.querySelectorAll('h1, h2')).find(isVisibleTextNode);
  if (primaryHeading) {
    pushUnique(primaryHeading.textContent, 3, 180);
  }

  for (const el of Array.from(main.querySelectorAll('p, blockquote, figcaption, h3'))) {
    if (collected.length >= 4) break;
    if (!isVisibleTextNode(el)) continue;
    const minLen = el.tagName === 'H3' ? 4 : 20;
    pushUnique(el.textContent, minLen, 420);
  }

  const combined = collected.join('. ').slice(0, 560).trim();
  return combined || document.title || 'Mimi editorial studio.';
}

export const FloatingVoiceTranslatorPill: React.FC = () => {
  const {
    targetLanguage,
    languageMeta,
    supportedLanguages,
    isTranslating,
    translatedNodeCount,
    setTargetLanguage,
    restoreOriginalLanguage,
    translateStrings,
    openTranslationModal,
    closeTranslationModal,
    isModalOpen,
    modalTab,
  } = useLiveTranslation();

  const userCtx = useOptionalUser();

  const [isExpanded, setIsExpanded] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_EXPANDED_KEY);
      if (saved === 'true') return true;
      if (saved === 'false') return false;
    } catch {
      // Ignore storage access errors in restricted browsing contexts
    }
    return false;
  });

  // 1-Tap Read Aloud state, voice profile selection & in-memory audio cache
  const [voiceProfile, setVoiceProfile] = useState<ReadAloudVoiceProfile>(() =>
    getPreferredVoiceProfile()
  );
  const [showVoiceDrawer, setShowVoiceDrawer] = useState(false);
  const [lastAudioDataUrl, setLastAudioDataUrl] = useState<string | null>(null);
  const [lastSpokenExcerpt, setLastSpokenExcerpt] = useState('');
  const [isSavingAudio, setIsSavingAudio] = useState(false);
  const [saveAudioStatus, setSaveAudioStatus] = useState<string | null>(null);
  const [isReadAloudActive, setIsReadAloudActive] = useState(false);
  const [isReadAloudLoading, setIsReadAloudLoading] = useState(false);
  const [visualizerMode, setVisualizerMode] = useState<VisualizerMode>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_VISUALIZER_MODE_KEY);
      if (saved === 'rings' || saved === 'waveform') return saved;
    } catch {
      // Ignore storage access errors in restricted browsing contexts
    }
    return 'waveform';
  });
  const [aestheticPreset, setAestheticPreset] = useState<AudioAestheticPresetId>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_AESTHETIC_PRESET_KEY);
      if (AUDIO_AESTHETIC_PRESETS.some((p) => p.id === saved)) {
        return saved as AudioAestheticPresetId;
      }
    } catch {
      // Ignore storage access errors in restricted browsing contexts
    }
    return 'emerald_amber';
  });
  const [showPresetMenu, setShowPresetMenu] = useState(false);
  const presetMenuRef = useRef<HTMLDivElement | null>(null);
  const presetTriggerRef = useRef<HTMLButtonElement | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const ttsCacheRef = useRef<Map<string, string>>(new Map());
  const readTokenRef = useRef(0);

  const activeAesthetic =
    AUDIO_AESTHETIC_PRESETS.find((p) => p.id === aestheticPreset) || AUDIO_AESTHETIC_PRESETS[0];

  const handleAestheticChange = useCallback((nextId: AudioAestheticPresetId) => {
    setAestheticPreset(nextId);
    setShowPresetMenu(false);
    try {
      window.localStorage.setItem(STORAGE_AESTHETIC_PRESET_KEY, nextId);
    } catch {
      // Ignore storage access errors
    }
  }, []);

  useEffect(() => {
    if (!showPresetMenu) return;
    const handlePointerOutside = (e: MouseEvent) => {
      if (presetMenuRef.current && !presetMenuRef.current.contains(e.target as Node)) {
        setShowPresetMenu(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowPresetMenu(false);
        presetTriggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handlePointerOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handlePointerOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [showPresetMenu]);

  const toggleVisualizerMode = useCallback(() => {
    setVisualizerMode((prev) => {
      const next: VisualizerMode = prev === 'waveform' ? 'rings' : 'waveform';
      try {
        window.localStorage.setItem(STORAGE_VISUALIZER_MODE_KEY, next);
      } catch {
        // Ignore storage access errors
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const onVoiceChanged = (e: Event) => {
      const detail = (e as CustomEvent<ReadAloudVoiceProfile>).detail;
      if (detail?.id) setVoiceProfile(detail);
    };
    window.addEventListener(VOICE_PROFILE_CHANGED_EVENT, onVoiceChanged);
    return () => window.removeEventListener(VOICE_PROFILE_CHANGED_EVENT, onVoiceChanged);
  }, []);

  // Soundscape audio transport state synced with global audioSessionController
  const [soundState, setSoundState] = useState(() => audioSessionController.getState());
  const prevVolumeRef = useRef<number>(soundState.volume > 0.06 ? soundState.volume : 0.45);
  const [isMuted, setIsMuted] = useState(false);

  // Slide gesture & pixel-measured expansion state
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
  const isAnyActive = isReadAloudActive || isVoiceOpen || isTranslated || soundState.isPlaying;

  useEffect(() => {
    const syncSoundState = () => setSoundState(audioSessionController.getState());
    window.addEventListener('mimi:soundscape-state-changed', syncSoundState);
    return () => window.removeEventListener('mimi:soundscape-state-changed', syncSoundState);
  }, []);

  const stopReadAloud = useCallback(() => {
    readTokenRef.current += 1;
    if (audioElRef.current) {
      try {
        audioElRef.current.pause();
        audioElRef.current.src = '';
      } catch {
        // Ignore media teardown errors
      }
      audioElRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore speech synthesis errors
      }
    }
    setIsReadAloudLoading(false);
    setIsReadAloudActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopReadAloud();
    };
  }, [stopReadAloud]);

  const speakWithBrowserFallback = useCallback(
    (spokenText: string, token: number) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        if (readTokenRef.current === token) setIsReadAloudActive(false);
        return;
      }
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(spokenText);
        utterance.lang = languageMeta.speechLocale || targetLanguage || 'en-US';
        const voices = window.speechSynthesis.getVoices();
        const preferred =
          voices.find((v) => v.lang?.toLowerCase().startsWith(targetLanguage.toLowerCase())) ||
          voices.find((v) => v.lang?.toLowerCase().startsWith('en'));
        if (preferred) utterance.voice = preferred;
        utterance.onend = () => {
          if (readTokenRef.current === token) setIsReadAloudActive(false);
        };
        utterance.onerror = () => {
          if (readTokenRef.current === token) setIsReadAloudActive(false);
        };
        window.speechSynthesis.speak(utterance);
      } catch {
        if (readTokenRef.current === token) setIsReadAloudActive(false);
      }
    },
    [languageMeta.speechLocale, targetLanguage]
  );

  const handleToggleReadAloud = useCallback(async () => {
    if (isReadAloudActive || isReadAloudLoading) {
      stopReadAloud();
      return;
    }

    const token = ++readTokenRef.current;
    const rawText = extractVisiblePageExcerpt();
    if (!rawText) return;

    setIsReadAloudLoading(true);
    setIsReadAloudActive(true);

    let spokenText = rawText;
    if (targetLanguage !== 'en') {
      try {
        const [translated] = await translateStrings([rawText], targetLanguage);
        if (readTokenRef.current !== token) return;
        if (translated && translated.trim()) spokenText = translated.trim();
      } catch {
        // Keep original text if translation fails
      }
    }

    const cacheKey = JSON.stringify([voiceProfile.voiceName, targetLanguage, spokenText]);
    let audioUrl = ttsCacheRef.current.get(cacheKey) || null;

    if (!audioUrl) {
      try {
        const authHeaders = (await getAuthenticatedBearerHeaders().catch(() => null)) || {};
        if (authHeaders.Authorization) {
          const byokHeaders = getActiveByokRequestHeaders();
          const res = await fetch('/api/read-aloud/tts', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...authHeaders,
              ...byokHeaders,
            },
            body: JSON.stringify({
              text: spokenText,
              voiceName: voiceProfile.voiceName,
              languageCode: targetLanguage,
            }),
          });
          if (readTokenRef.current !== token) return;
          if (res.ok) {
            const data = (await res.json()) as { audioDataUrl?: string };
            if (
              typeof data?.audioDataUrl === 'string' &&
              data.audioDataUrl.startsWith('data:audio/')
            ) {
              audioUrl = data.audioDataUrl;
              ttsCacheRef.current.set(cacheKey, audioUrl);
            }
          }
        }
      } catch {
        // Fall back cleanly to browser speech synthesis below
      }
    }

    if (readTokenRef.current !== token) return;
    setIsReadAloudLoading(false);
    setLastSpokenExcerpt(spokenText);

    if (audioUrl) {
      setLastAudioDataUrl(audioUrl);
      try {
        const audio = new Audio(audioUrl);
        audioElRef.current = audio;
        audio.onended = () => {
          if (readTokenRef.current === token) setIsReadAloudActive(false);
        };
        audio.onerror = () => {
          if (readTokenRef.current === token) speakWithBrowserFallback(spokenText, token);
        };
        await audio.play();
        return;
      } catch {
        // Fall back seamlessly to device speech if audio playback is blocked
      }
    }

    speakWithBrowserFallback(spokenText, token);
  }, [
    isReadAloudActive,
    isReadAloudLoading,
    speakWithBrowserFallback,
    stopReadAloud,
    targetLanguage,
    translateStrings,
    voiceProfile.voiceName,
  ]);

  const handleSelectVoiceProfile = useCallback(
    (profile: ReadAloudVoiceProfile) => {
      const updated = setPreferredVoiceProfile(profile.voiceName);
      setVoiceProfile(updated);
      setSaveAudioStatus(`Switched to ${updated.label}.`);
      if (isReadAloudActive || isReadAloudLoading) {
        stopReadAloud();
      }
    },
    [isReadAloudActive, isReadAloudLoading, stopReadAloud]
  );

  const handleSaveAudioToPocket = useCallback(async () => {
    if (!lastAudioDataUrl || isSavingAudio) return;
    setIsSavingAudio(true);
    setSaveAudioStatus(null);
    try {
      const result = await cacheReadAloudToZineAndPocket({
        audioDataUrl: lastAudioDataUrl,
        voiceName: voiceProfile.voiceName,
        languageCode: targetLanguage,
        title: document.title || 'Mimi Read-Aloud',
        excerpt: lastSpokenExcerpt,
        uid: userCtx?.user?.uid || 'ghost_user',
      });
      setSaveAudioStatus(
        `Saved to Pocket (${result.storedInBlobVault ? 'cached' : 'local'}).`
      );
    } catch (err) {
      setSaveAudioStatus(err instanceof Error ? err.message : 'Could not save audio.');
    } finally {
      setIsSavingAudio(false);
    }
  }, [isSavingAudio, lastAudioDataUrl, lastSpokenExcerpt, targetLanguage, userCtx?.user?.uid, voiceProfile.voiceName]);

  const handleDownloadAudio = useCallback(() => {
    if (!lastAudioDataUrl) return;
    const fileName = downloadReadAloudAudio(lastAudioDataUrl, {
      title: document.title || 'mimi-recitation',
      voiceName: voiceProfile.voiceName,
      languageCode: targetLanguage,
    });
    if (fileName) setSaveAudioStatus(`Downloaded ${fileName}`);
  }, [lastAudioDataUrl, targetLanguage, voiceProfile.voiceName]);

  // Stop active recitation cleanly if user switches caption language mid-read
  const prevTargetLangRef = useRef(targetLanguage);
  useEffect(() => {
    if (prevTargetLangRef.current !== targetLanguage) {
      prevTargetLangRef.current = targetLanguage;
      if (isReadAloudActive || isReadAloudLoading) {
        stopReadAloud();
      }
    }
  }, [targetLanguage, isReadAloudActive, isReadAloudLoading, stopReadAloud]);

  const handleToggleSoundscape = useCallback(() => {
    const currentlyPlaying = audioSessionController.getState().isPlaying;
    if (currentlyPlaying) {
      audioSessionController.pause();
      userCtx?.setSonicDecouplingEnabled(false);
    } else {
      audioSessionController.play();
      userCtx?.setSonicDecouplingEnabled(true);
    }
    setSoundState(audioSessionController.getState());
  }, [userCtx]);

  const handleSkipPrev = useCallback(() => {
    audioSessionController.skipPrevious();
    if (!audioSessionController.getState().isPlaying) {
      audioSessionController.play();
      userCtx?.setSonicDecouplingEnabled(true);
    }
    setSoundState(audioSessionController.getState());
  }, [userCtx]);

  const handleSkipNext = useCallback(() => {
    audioSessionController.skipNext();
    if (!audioSessionController.getState().isPlaying) {
      audioSessionController.play();
      userCtx?.setSonicDecouplingEnabled(true);
    }
    setSoundState(audioSessionController.getState());
  }, [userCtx]);

  const handleToggleMute = useCallback(() => {
    if (!isMuted) {
      prevVolumeRef.current = soundState.volume > 0.06 ? soundState.volume : 0.45;
      audioSessionController.setVolume(0.05);
      setIsMuted(true);
    } else {
      audioSessionController.setVolume(prevVolumeRef.current || 0.45);
      setIsMuted(false);
    }
    setSoundState(audioSessionController.getState());
  }, [isMuted, soundState.volume]);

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
    soundState.isPlaying,
    isMuted,
    targetLanguage,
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

  const handleVoiceToggle = useCallback(() => {
    if (isVoiceOpen) {
      closeTranslationModal();
    } else {
      openTranslationModal('voice');
    }
  }, [isVoiceOpen, closeTranslationModal, openTranslationModal]);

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
      controlsWidth > 0 ? Math.min(190, Math.max(90, controlsWidth * 0.45)) : undefined;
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
      controlsWidth > 0 ? Math.min(190, Math.max(90, controlsWidth * 0.45)) : undefined;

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
    <aside
      id="footer-voice-translator-toggle"
      aria-label="Mimi (Aoede) Read Aloud, audio playback, and live translation toolbar"
      data-no-translate="true"
      data-testid="floating-translator-toolbar"
      data-expanded={isExpanded ? 'true' : 'false'}
      data-reciting={isReadAloudActive ? 'true' : 'false'}
      className="no-print fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] sm:bottom-5 left-[4.5rem] sm:left-[4.75rem] z-30 max-w-[calc(100vw-5.5rem)] flex flex-col items-start gap-2 transition-transform duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] [[data-mimi-nav-hidden='true']_&]:translate-y-12 sm:[[data-mimi-nav-hidden='true']_&]:translate-y-0"
    >
      {/* Floating Voice Profile & Pocket Cache Drawer */}
      {showVoiceDrawer && (
        <ReadAloudVoiceDrawer
          selectedVoiceName={voiceProfile.voiceName}
          onSelectProfile={handleSelectVoiceProfile}
          onClose={() => setShowVoiceDrawer(false)}
          hasActiveZine={false}
          hasAudioReady={Boolean(lastAudioDataUrl)}
          isSaving={isSavingAudio}
          saveStatus={saveAudioStatus}
          onSaveToArchive={() => void handleSaveAudioToPocket()}
          onDownloadAudio={handleDownloadAudio}
        />
      )}

      <div
        data-aesthetic={aestheticPreset}
        className={`read-aloud-floating-shell relative flex items-center rounded-full p-1 bg-[#141413]/95 dark:bg-zinc-900/95 text-[#F9F8F6] backdrop-blur-xl border shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_12px_34px_rgba(0,0,0,0.28)] ${
          isAnyActive ? 'border-[var(--ae-border-active)]' : 'border-white/15'
        } ${isTrackOpen ? 'gap-1 sm:gap-1.5' : 'gap-1'}`}
      >
        {/* Subtle bottom accent hairline while Read Aloud recitation is active */}
        {isReadAloudActive && (
          <div
            aria-hidden="true"
            className="read-aloud-hairline pointer-events-none absolute bottom-0 inset-x-4 h-[2px] rounded-full"
          />
        )}

        {/* 1-Tap Play Primary Pill (defaults to Mimi (Aoede)) with optional Circular Frequency Rings */}
        <div className="relative inline-flex items-center justify-center shrink-0">
          {isReadAloudActive && visualizerMode === 'rings' && (
            <div
              aria-hidden="true"
              data-testid="read-aloud-frequency-rings"
              data-state={isReadAloudLoading ? 'loading' : 'playing'}
              className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center"
            >
              {(isReadAloudLoading ? FREQUENCY_RINGS.slice(0, 1) : FREQUENCY_RINGS).map(
                (ring, idx) => (
                  <span
                    key={idx}
                    style={
                      {
                        '--ring-delay': ring.delay,
                        '--ring-static-scale': ring.staticScale,
                      } as React.CSSProperties
                    }
                    className={`read-aloud-freq-ring ${
                      isReadAloudLoading
                        ? 'read-aloud-freq-ring--loading'
                        : ring.amber
                        ? 'read-aloud-freq-ring--amber'
                        : ''
                    }`}
                  />
                )
              )}
            </div>
          )}
          <button
            type="button"
            data-testid="footer-read-aloud-play-btn"
            aria-pressed={isReadAloudActive}
            title={
              isReadAloudActive
                ? `Stop ${voiceProfile.label} Read Aloud`
                : `1-tap play ${voiceProfile.label} Read Aloud`
            }
            onClick={() => void handleToggleReadAloud()}
            className={`relative z-10 h-9 shrink-0 rounded-full inline-flex items-center gap-1.5 px-3 sm:px-3.5 border font-mono text-[9.5px] uppercase tracking-[0.13em] transition-all duration-150 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#109E6C] focus-visible:ring-offset-1 focus-visible:ring-offset-[#141413] ${
              isReadAloudActive
                ? 'read-aloud-play-btn--active text-white'
                : 'bg-white/12 hover:bg-[#0D7A53] text-[#F9F8F6] border-white/15 hover:border-[#109E6C]/80'
            }`}
          >
            {isReadAloudLoading ? (
              <Loader2 size={12} className="animate-spin shrink-0" />
            ) : isReadAloudActive ? (
              <Pause size={12} fill="currentColor" className="shrink-0" />
            ) : (
              <Play size={12} fill="currentColor" className="shrink-0 ml-0.5" />
            )}
            <span className="sm:hidden">{isReadAloudActive ? 'Playing' : 'Play'}</span>
            <span className="hidden sm:inline">
              {isReadAloudActive ? 'Playing' : voiceProfile.label}
            </span>
            {!isExpanded && isTranslated && (
              <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-white/15 text-[8.5px] leading-none tracking-[0.08em]">
                {targetLanguage.toUpperCase()}
              </span>
            )}
          </button>
        </div>

        {/* Visualizer Capsule & 1-Tap Frequency Spectrum Mode Switcher */}
        {isReadAloudActive && (
          <button
            type="button"
            data-testid="read-aloud-waveform"
            data-mode={visualizerMode}
            data-state={isReadAloudLoading ? 'loading' : 'playing'}
            aria-label={
              visualizerMode === 'waveform'
                ? 'Switch visualizer to circular frequency rings'
                : 'Switch visualizer to waveform bars'
            }
            title={
              visualizerMode === 'waveform'
                ? 'Click to switch to circular frequency rings'
                : 'Click to switch to waveform bars'
            }
            onClick={toggleVisualizerMode}
            className={`read-aloud-waveform-hover-target h-9 shrink-0 rounded-full inline-flex items-center justify-center border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#109E6C] focus-visible:ring-offset-1 focus-visible:ring-offset-[#141413] ${
              visualizerMode === 'rings' ? 'w-9' : 'px-2.5 gap-[2.5px]'
            } ${isReadAloudLoading ? '' : 'read-aloud-waveform--playing'}`}
          >
            {visualizerMode === 'waveform' ? (
              WAVEFORM_BARS.map((bar, idx) => (
                <span
                  key={idx}
                  aria-hidden="true"
                  style={
                    {
                      '--wave-dur': bar.dur,
                      '--wave-delay': bar.delay,
                      '--wave-tint-delay': bar.tintDelay,
                      '--wave-peak': bar.peak,
                      '--wave-mid': bar.mid,
                      '--wave-high': bar.high,
                      '--wave-static': bar.rest,
                    } as React.CSSProperties
                  }
                  className={`block w-[2px] h-4 rounded-full ${
                    isReadAloudLoading
                      ? 'read-aloud-wave-bar--loading'
                      : 'read-aloud-wave-bar'
                  }`}
                />
              ))
            ) : (
              <span
                aria-hidden="true"
                className="relative w-5 h-5 flex items-center justify-center"
              >
                <span
                  style={{ '--ring-delay': '0s' } as React.CSSProperties}
                  className="read-aloud-reticle-ring read-aloud-reticle-outer absolute inset-0 rounded-full border"
                />
                <span
                  style={{ '--ring-delay': '0.35s' } as React.CSSProperties}
                  className="read-aloud-reticle-ring read-aloud-reticle-inner absolute inset-[4px] rounded-full border"
                />
                <span className="read-aloud-reticle-core w-1.5 h-1.5 rounded-full" />
              </span>
            )}
          </button>
        )}

        {/* Audio Aesthetic Preset Selector Dropdown with Mood Descriptions */}
        <div ref={presetMenuRef} className="relative shrink-0">
          <button
            ref={presetTriggerRef}
            type="button"
            id="audio-aesthetic-preset-select"
            data-testid="audio-aesthetic-preset-select"
            aria-haspopup="listbox"
            aria-expanded={showPresetMenu}
            aria-label={`Audio aesthetic style: ${activeAesthetic.label}`}
            title={`${activeAesthetic.label} — ${activeAesthetic.mood}`}
            onClick={() => {
              setShowPresetMenu((prev) => !prev);
              setShowVoiceDrawer(false);
            }}
            className={`h-9 shrink-0 rounded-full inline-flex items-center gap-1.5 px-2.5 border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/45 focus-visible:ring-offset-1 focus-visible:ring-offset-[#141413] ${
              showPresetMenu
                ? 'border-white/35 bg-white/18 text-white'
                : 'border-white/15 bg-white/8 hover:bg-white/15 text-white/90'
            }`}
          >
            <span
              aria-hidden="true"
              className={`w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-white/25 ${activeAesthetic.swatchClass}`}
            />
            <span
              aria-hidden="true"
              className="hidden sm:inline font-mono text-[9px] uppercase tracking-[0.1em] whitespace-nowrap"
            >
              {activeAesthetic.shortLabel}
            </span>
            <ChevronDown
              size={11}
              aria-hidden="true"
              className={`text-white/65 shrink-0 transition-transform duration-200 ${
                showPresetMenu ? 'rotate-180' : ''
              }`}
            />
          </button>

          {showPresetMenu && (
            <div
              role="listbox"
              aria-label="Audio aesthetic style presets"
              data-testid="audio-aesthetic-preset-menu"
              className="absolute bottom-full left-0 mb-2.5 z-40 w-[min(264px,calc(100vw-6rem))] rounded-2xl bg-[#141413]/96 dark:bg-zinc-900/96 text-[#F9F8F6] backdrop-blur-xl border border-white/15 shadow-2xl p-1.5 space-y-0.5"
            >
              <div className="px-2.5 pt-1 pb-1.5 font-mono text-[8.5px] uppercase tracking-[0.16em] text-white/50">
                Audio Aesthetic Style
              </div>
              {AUDIO_AESTHETIC_PRESETS.map((preset) => {
                const isSelected = preset.id === aestheticPreset;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    data-testid={`audio-aesthetic-option-${preset.id}`}
                    title={`${preset.label} — ${preset.mood}`}
                    onClick={() => handleAestheticChange(preset.id)}
                    className={`w-full px-2.5 py-2 rounded-xl text-left flex items-start gap-2.5 transition-colors cursor-pointer border ${
                      isSelected
                        ? 'bg-white/12 border-white/20 text-white'
                        : 'bg-transparent border-transparent hover:bg-white/8 text-white/85 hover:text-white'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`mt-1 w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-white/25 ${preset.swatchClass}`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="font-mono text-[9.5px] uppercase tracking-[0.1em] leading-snug">
                        {preset.label}
                      </div>
                      <div className="text-[10.5px] leading-snug text-white/55">
                        {preset.mood}
                      </div>
                    </div>
                    {isSelected && (
                      <Check size={12} aria-hidden="true" className="mt-1 text-white/85 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Voice Profile Drawer Trigger */}
        <button
          type="button"
          data-testid="pill-voice-drawer-toggle"
          aria-expanded={showVoiceDrawer}
          title="Choose voice profile (Mimi Aoede, Archival Muse, Nocturne Voice) & save audio"
          onClick={() => {
            setShowVoiceDrawer((prev) => !prev);
            setShowPresetMenu(false);
          }}
          className={`h-9 w-9 shrink-0 rounded-full inline-flex items-center justify-center border transition-colors cursor-pointer ${
            showVoiceDrawer
              ? 'read-aloud-play-btn--active text-white'
              : 'bg-white/8 text-white/85 border-white/15 hover:bg-white/16 hover:text-white'
          }`}
        >
          <Sparkles size={13} />
        </button>

        {/* Cross-browser pixel-interpolated track: Audio Playback + Live Translation */}
        <div
          aria-hidden={!isExpanded}
          style={{
            width: computedTrackWidth,
            maxWidth: isReadAloudActive ? 'calc(100vw - 18.75rem)' : 'calc(100vw - 15.25rem)',
            opacity: openFraction,
            transition: isDragging
              ? 'none'
              : 'width 320ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease',
          }}
          className={`shrink-0 ${
            isSettledOpen ? 'overflow-visible pointer-events-auto' : 'overflow-hidden pointer-events-none'
          }`}
        >
          <div
            ref={controlsInnerRef}
            style={{
              transform: `translateX(${(1 - openFraction) * -10}px)`,
              transition: isDragging ? 'none' : 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
            className="w-max max-w-full flex items-center gap-1 sm:gap-1.5 overflow-x-auto no-scrollbar py-0.5 px-0.5"
          >
            {/* Audio Playback Cluster */}
            <div className="inline-flex items-center gap-0.5 rounded-full bg-white/6 border border-white/10 px-1 py-0.5 shrink-0">
              <button
                type="button"
                tabIndex={isExpanded ? 0 : -1}
                onClick={handleSkipPrev}
                aria-label="Previous soundscape track"
                title="Previous track"
                className="w-7 h-7 rounded-full inline-flex items-center justify-center text-white/75 hover:text-white hover:bg-white/12 transition-colors cursor-pointer"
              >
                <SkipBack size={11} />
              </button>
              <button
                type="button"
                tabIndex={isExpanded ? 0 : -1}
                data-testid="footer-soundscape-toggle-btn"
                aria-pressed={soundState.isPlaying}
                onClick={handleToggleSoundscape}
                aria-label={soundState.isPlaying ? 'Pause ambient audio' : 'Play ambient audio'}
                title={soundState.isPlaying ? 'Pause soundscape' : 'Play soundscape'}
                className={`h-7 px-2 rounded-full inline-flex items-center gap-1 font-mono text-[8.5px] uppercase tracking-[0.1em] transition-colors cursor-pointer whitespace-nowrap ${
                  soundState.isPlaying
                    ? 'bg-[#0D7A53] text-white'
                    : 'text-white/85 hover:bg-white/12'
                }`}
              >
                {soundState.isPlaying ? <Pause size={10} /> : <Headphones size={10} />}
                <span className="hidden sm:inline">
                  {soundState.isPlaying ? 'Audio' : 'Sound'}
                </span>
              </button>
              <button
                type="button"
                tabIndex={isExpanded ? 0 : -1}
                onClick={handleSkipNext}
                aria-label="Next soundscape track"
                title="Next track"
                className="w-7 h-7 rounded-full inline-flex items-center justify-center text-white/75 hover:text-white hover:bg-white/12 transition-colors cursor-pointer"
              >
                <SkipForward size={11} />
              </button>
              <button
                type="button"
                tabIndex={isExpanded ? 0 : -1}
                onClick={handleToggleMute}
                aria-label={isMuted ? 'Unmute ambient audio' : 'Mute ambient audio'}
                title={isMuted ? 'Unmute' : 'Mute'}
                className="w-7 h-7 rounded-full inline-flex items-center justify-center text-white/75 hover:text-white hover:bg-white/12 transition-colors cursor-pointer"
              >
                {isMuted ? <VolumeX size={11} /> : <Volume2 size={11} />}
              </button>
            </div>

            <span className="h-3.5 w-px bg-white/15 shrink-0" />

            {/* Live Voice Translation Pill */}
            <button
              type="button"
              tabIndex={isExpanded ? 0 : -1}
              data-testid="footer-voice-translate-toggle"
              aria-pressed={isVoiceOpen}
              onClick={handleVoiceToggle}
              title="Open real-time voice translation interpreter"
              className={`h-8 px-2.5 sm:px-3 rounded-full border font-mono text-[9px] sm:text-[9.5px] uppercase tracking-[0.12em] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#109E6C] ${
                isVoiceOpen
                  ? 'border-[#109E6C] bg-[#0D7A53] text-white'
                  : 'border-white/15 bg-white/8 text-white/90 hover:bg-white/16 hover:border-[#109E6C]/70'
              }`}
            >
              <Mic size={11} />
              <span>{isVoiceOpen ? 'Voice Open' : 'Voice'}</span>
            </button>

            {/* Instant Caption Language Selector Pill */}
            <div
              className={`h-8 inline-flex items-center rounded-full border px-2 transition-colors shrink-0 focus-within:border-[#109E6C] ${
                isTranslated
                  ? 'border-[#109E6C]/80 bg-[#0D7A53]/30'
                  : 'border-white/15 bg-white/8 hover:bg-white/14'
              }`}
            >
              <span className="pr-1 text-white/75 flex items-center" aria-hidden="true">
                {isTranslating ? (
                  <Loader2 size={11} className="animate-spin text-emerald-300" />
                ) : (
                  <Globe size={11} className={isTranslated ? 'text-emerald-300' : ''} />
                )}
              </span>
              <label className="sr-only" htmlFor="floating-caption-lang-select">
                Translate zine captions language
              </label>
              <select
                id="floating-caption-lang-select"
                tabIndex={isExpanded ? 0 : -1}
                data-testid="footer-caption-lang-select"
                value={targetLanguage}
                onChange={(e) => setTargetLanguage(e.target.value)}
                aria-label="Translate zine captions language"
                title={`Translate captions & UI (current: ${languageMeta.name})`}
                className={`bg-transparent pr-1 font-mono text-[9px] sm:text-[9.5px] uppercase tracking-[0.1em] focus:outline-none cursor-pointer ${
                  isTranslated ? 'text-emerald-200 font-semibold' : 'text-white/90'
                }`}
              >
                {supportedLanguages.map((lang) => (
                  <option
                    key={lang.code}
                    value={lang.code}
                    className="bg-[#141413] text-[#F9F8F6]"
                  >
                    {lang.code.toUpperCase()} · {lang.nativeName}
                  </option>
                ))}
              </select>
            </div>

            {/* Live caption count + One-click EN reset pill */}
            {isTranslated && (
              <div className="flex items-center gap-1 shrink-0">
                {!isTranslating && translatedNodeCount > 0 && (
                  <span className="px-2 py-1 rounded-full bg-[#0D7A53]/30 text-emerald-200 font-mono text-[8.5px] tracking-[0.08em] tabular-nums whitespace-nowrap">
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
                  className="h-8 px-2.5 rounded-full border border-white/15 bg-white/8 hover:bg-white/18 text-white/85 hover:text-white inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.11em] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw size={10} />
                  <span>EN</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Interactive Slide Handle Pill on the Right */}
        <button
          type="button"
          data-testid="floating-translator-slide-handle"
          aria-expanded={isExpanded}
          aria-label={
            isExpanded
              ? 'Slide left or click to collapse playback and translation toolbar'
              : 'Slide right or click to reveal full playback and translation toolbar'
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
          className={`h-9 shrink-0 rounded-full inline-flex items-center justify-center border touch-none select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#109E6C] focus-visible:ring-offset-1 focus-visible:ring-offset-[#141413] ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          } ${
            isExpanded
              ? 'w-9 bg-[#FAF8F5] text-[#141413] border-[#FAF8F5] hover:opacity-90'
              : 'px-2.5 gap-0.5 bg-white/10 text-white/90 border-white/15 hover:bg-white/18 hover:text-white'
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
    </aside>
  );
};

// Backward-compatible export for App.tsx
export const FooterVoiceTranslatorToggle = FloatingVoiceTranslatorPill;

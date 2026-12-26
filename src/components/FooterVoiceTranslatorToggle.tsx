import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ChevronsLeft,
  Globe,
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
import { ReadAloudPresetPopover } from './ReadAloudPresetPopover';
import { CustomAudioPaletteModal } from './CustomAudioPaletteModal';
import { ReadAloudFrequencyRings, ReadAloudVisualizerToggle } from './ReadAloudVisualizer';
import {
  areAudioUiPreferencesEqual,
  AUDIO_UI_SYNC_EVENT,
  buildCustomAestheticCssVars,
  getPairedAestheticForVoice,
  readAudioUiPreferences,
  toggleFavoritePresetList,
  writeAudioUiPreferences,
  type AcousticHarmonicEq,
  type AudioAestheticPresetId,
  type AudioUiPreferences,
  type CustomAudioPalette,
  type VisualizerMotionMode,
} from '../utils/audioAesthetics';
import { useLiveAudioSpectrum } from '../utils/audioReactivity';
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

const DIAL_TICK_ANGLES = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];

interface DialectalVectorDieIconProps {
  /** 0 = collapsed circular dial, 1 = extended cylinder */
  openFraction: number;
  isActive: boolean;
  isLoading: boolean;
  isDragging: boolean;
  /** Optional 4-band energy levels [0..1] driving the four :: pips when reciting */
  pipEnergies?: [number, number, number, number];
}

/**
 * Tactile rotary dial + dice emblem playing on Mimi's `::` dialectal vector joint.
 * Four chamfered die pips form the `::` vector joint, rotating smoothly as the
 * circular dial extends rightward into the horizontal cylinder toolbar.
 */
const DialectalVectorDieIcon: React.FC<DialectalVectorDieIconProps> = ({
  openFraction,
  isActive,
  isLoading,
  isDragging,
  pipEnergies,
}) => {
  const dialRotationDeg = Math.round(openFraction * 90);
  const dieRotationDeg = Math.round(openFraction * 90);
  const transitionStyle = isDragging
    ? 'none'
    : 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1)';

  const pipScale = (idx: 0 | 1 | 2 | 3) => {
    if (!isActive || !pipEnergies) return 1;
    const e = Math.max(0, Math.min(1, pipEnergies[idx] ?? 0));
    return Number((0.92 + e * 0.34).toFixed(3));
  };

  return (
    <span className="relative inline-flex items-center justify-center w-full h-full select-none pointer-events-none">
      {/* Precision machined radial dial ticks */}
      <svg
        viewBox="0 0 40 40"
        aria-hidden="true"
        style={{
          transform: `rotate(${dialRotationDeg}deg)`,
          transition: transitionStyle,
        }}
        className="absolute inset-0 w-full h-full motion-reduce:transition-none"
      >
        {DIAL_TICK_ANGLES.map((deg) => {
          const isCardinal = deg % 90 === 0;
          return (
            <line
              key={deg}
              x1="20"
              y1={isCardinal ? '2.2' : '3.0'}
              x2="20"
              y2={isCardinal ? '4.8' : '4.6'}
              stroke="currentColor"
              strokeWidth={isCardinal ? '1.25' : '0.9'}
              strokeLinecap="round"
              strokeOpacity={isActive ? (isCardinal ? 0.9 : 0.45) : isCardinal ? 0.62 : 0.28}
              transform={`rotate(${deg} 20 20)`}
            />
          );
        })}
      </svg>

      {/* Center Die Face with :: Dialectal Vector Joint Pips */}
      {isLoading ? (
        <Loader2 size={15} className="animate-spin text-current shrink-0" />
      ) : (
        <svg
          viewBox="0 0 22 22"
          width="19"
          height="19"
          aria-hidden="true"
          style={{
            transform: `rotate(${dieRotationDeg}deg)`,
            transition: transitionStyle,
          }}
          className="relative z-10 shrink-0 motion-reduce:transition-none"
        >
          {/* Chamfered architectural die silhouette */}
          <rect
            x="2.25"
            y="2.25"
            width="17.5"
            height="17.5"
            rx="4.25"
            fill="currentColor"
            fillOpacity={isActive ? '0.16' : '0.07'}
            stroke="currentColor"
            strokeWidth="1.25"
            strokeOpacity={isActive ? '0.95' : '0.82'}
          />
          {/* Subtle dialectal vector tension bridge connecting the two : axes */}
          <line
            x1="8.7"
            y1="11"
            x2="13.3"
            y2="11"
            stroke="currentColor"
            strokeWidth="0.85"
            strokeDasharray="1.1 1.4"
            strokeLinecap="round"
            strokeOpacity={isActive ? '0.62' : '0.35'}
          />
          {/* Left colon (:) of the :: dialectal vector joint */}
          <circle
            cx="7.4"
            cy="7.6"
            r={1.55 * pipScale(0)}
            fill="currentColor"
          />
          <circle
            cx="7.4"
            cy="14.4"
            r={1.55 * pipScale(1)}
            fill="currentColor"
          />
          {/* Right colon (:) of the :: dialectal vector joint */}
          <circle
            cx="14.6"
            cy="7.6"
            r={1.55 * pipScale(2)}
            fill="currentColor"
          />
          <circle
            cx="14.6"
            cy="14.4"
            r={1.55 * pipScale(3)}
            fill="currentColor"
          />
        </svg>
      )}
    </span>
  );
};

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
  const [audioPrefs, setAudioPrefs] = useState<AudioUiPreferences>(() => readAudioUiPreferences());
  const [showPresetMenu, setShowPresetMenu] = useState(false);
  const [showCustomPaletteModal, setShowCustomPaletteModal] = useState(false);
  const [activeAudioElement, setActiveAudioElement] = useState<HTMLAudioElement | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const ttsCacheRef = useRef<Map<string, string>>(new Map());
  const readTokenRef = useRef(0);

  const liveSpectrum = useLiveAudioSpectrum(
    activeAudioElement,
    isReadAloudActive && !isReadAloudLoading,
    audioPrefs.motionMode,
    audioPrefs.harmonicEq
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

  const handleApplyCustomPalette = useCallback((palette: CustomAudioPalette) => {
    setAudioPrefs(
      writeAudioUiPreferences({
        customPalette: palette,
        aestheticPreset: 'custom',
      })
    );
    setShowCustomPaletteModal(false);
    setSaveAudioStatus(`Applied "${palette.name}" palette.`);
  }, []);

  const handleToggleFavoritePreset = useCallback((id: AudioAestheticPresetId) => {
    const nextFavorites = toggleFavoritePresetList(readAudioUiPreferences().favoritePresets, id);
    const next = writeAudioUiPreferences({ favoritePresets: nextFavorites });
    setAudioPrefs((prev) => (areAudioUiPreferencesEqual(prev, next) ? prev : next));
  }, []);

  const toggleVisualizerMode = useCallback(() => {
    const next = audioPrefs.visualizerMode === 'waveform' ? 'rings' : 'waveform';
    setAudioPrefs(writeAudioUiPreferences({ visualizerMode: next }));
  }, [audioPrefs.visualizerMode]);

  const handleChangeMotionMode = useCallback((mode: VisualizerMotionMode) => {
    setAudioPrefs(writeAudioUiPreferences({ motionMode: mode }));
  }, []);

  const handleChangeHarmonicEq = useCallback((eq: AcousticHarmonicEq) => {
    const next = writeAudioUiPreferences({ harmonicEq: eq });
    setAudioPrefs((prev) => (areAudioUiPreferencesEqual(prev, next) ? prev : next));
  }, []);

  const handleToggleLinkVoice = useCallback(() => {
    const nextLink = !audioPrefs.linkVoiceToAesthetic;
    const patch: Partial<AudioUiPreferences> = { linkVoiceToAesthetic: nextLink };
    if (nextLink) {
      patch.aestheticPreset = getPairedAestheticForVoice(voiceProfile.id);
    }
    setAudioPrefs(writeAudioUiPreferences(patch));
  }, [audioPrefs.linkVoiceToAesthetic, voiceProfile.id]);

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
    setActiveAudioElement(null);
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
        setActiveAudioElement(audio);
        audio.onended = () => {
          if (readTokenRef.current === token) {
            setActiveAudioElement(null);
            setIsReadAloudActive(false);
          }
        };
        audio.onerror = () => {
          if (readTokenRef.current === token) {
            setActiveAudioElement(null);
            speakWithBrowserFallback(spokenText, token);
          }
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
      if (audioPrefs.linkVoiceToAesthetic) {
        setAudioPrefs(
          writeAudioUiPreferences({ aestheticPreset: getPairedAestheticForVoice(updated.id) })
        );
      }
      setSaveAudioStatus(`Switched to ${updated.label}.`);
      if (isReadAloudActive || isReadAloudLoading) {
        stopReadAloud();
      }
    },
    [audioPrefs.linkVoiceToAesthetic, isReadAloudActive, isReadAloudLoading, stopReadAloud]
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
    isReadAloudActive,
    isReadAloudLoading,
    voiceProfile.label,
    audioPrefs.visualizerMode,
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
    if (!isExpanded) {
      setShowPresetMenu(false);
      setShowVoiceDrawer(false);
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

  const dialPipEnergies: [number, number, number, number] = [
    liveSpectrum.bands[0] ?? 0.3,
    liveSpectrum.bands[2] ?? 0.4,
    liveSpectrum.bands[4] ?? 0.4,
    liveSpectrum.bands[6] ?? 0.3,
  ];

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
      controlsWidth > 0 ? Math.min(220, Math.max(100, controlsWidth * 0.42)) : undefined;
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
      controlsWidth > 0 ? Math.min(220, Math.max(100, controlsWidth * 0.42)) : undefined;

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
    } else if (e.key === 'ArrowLeft' || e.key === 'Escape') {
      e.preventDefault();
      setIsExpanded(false);
    }
  };

  return (
    <aside
      id="footer-voice-translator-toggle"
      aria-label="Mimi dialectal vector dial — Read Aloud, audio playback, and live translation toolbar"
      data-no-translate="true"
      data-testid="floating-translator-toolbar"
      data-expanded={isExpanded ? 'true' : 'false'}
      data-reciting={isReadAloudActive ? 'true' : 'false'}
      className="no-print fixed bottom-[calc(8.125rem+env(safe-area-inset-bottom,0px))] sm:bottom-[4.625rem] left-4 sm:left-5 z-[35] max-w-[calc(100vw-2rem)] sm:max-w-[calc(100vw-2.5rem)] flex flex-col items-start gap-2 transition-transform duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] [[data-mimi-nav-hidden='true']_&]:translate-y-12 sm:[[data-mimi-nav-hidden='true']_&]:translate-y-0"
    >
      {/* Floating Voice Profile & Saved Clips Drawer */}
      {showVoiceDrawer && isExpanded && (
        <ReadAloudVoiceDrawer
          selectedVoiceName={voiceProfile.voiceName}
          onSelectProfile={handleSelectVoiceProfile}
          onClose={() => setShowVoiceDrawer(false)}
          uid={userCtx?.user?.uid || 'ghost_user'}
          hasActiveZine={false}
          hasAudioReady={Boolean(lastAudioDataUrl)}
          isSaving={isSavingAudio}
          saveStatus={saveAudioStatus}
          onSaveToArchive={() => void handleSaveAudioToPocket()}
          onDownloadAudio={handleDownloadAudio}
          onStatus={setSaveAudioStatus}
        />
      )}

      {/* Circle-to-Cylinder Housing: 44x44 pure circle when collapsed, smooth horizontal cylinder when expanded */}
      <div
        data-aesthetic={audioPrefs.aestheticPreset}
        data-shape={isTrackOpen ? 'cylinder' : 'circle'}
        style={
          audioPrefs.aestheticPreset === 'custom'
            ? (buildCustomAestheticCssVars(audioPrefs.customPalette) as React.CSSProperties)
            : undefined
        }
        className={`read-aloud-floating-shell relative h-11 inline-flex items-center rounded-full p-[3px] bg-[#141413]/95 dark:bg-zinc-900/95 text-[#F9F8F6] backdrop-blur-xl border shadow-[inset_0_1px_0_rgba(255,255,255,0.16),inset_0_-1px_0_rgba(0,0,0,0.35),0_12px_32px_rgba(0,0,0,0.28)] transition-[border-color,box-shadow] duration-200 ${
          isAnyActive ? 'border-[var(--ae-border-active)]' : 'border-white/15'
        }`}
      >
        {/* Subtle bottom accent hairline along the cylinder while Read Aloud recitation is active */}
        {isReadAloudActive && isTrackOpen && (
          <div
            aria-hidden="true"
            className="read-aloud-hairline pointer-events-none absolute bottom-0 inset-x-5 h-[2px] rounded-full"
          />
        )}

        {/* Rotary Dial Cap & Dialectal Vector Joint (::) Die Trigger (36x36 inside 44x44 circle) */}
        <div className="relative inline-flex items-center justify-center shrink-0">
          <ReadAloudFrequencyRings
            isActive={isReadAloudActive}
            isLoading={isReadAloudLoading}
            visualizerMode={audioPrefs.visualizerMode}
            spectrum={liveSpectrum}
          />
          <button
            type="button"
            data-testid="mimi-dial-trigger"
            aria-expanded={isExpanded}
            aria-label={
              isExpanded
                ? 'Collapse Mimi screen reader cylinder back into dial'
                : 'Open Mimi screen reader dial into toolbar'
            }
            title={
              isExpanded
                ? 'Tap or drag left to retract into :: dial'
                : `Mimi :: Screen Reader Dial · Tap or pull right to extend toolbar`
            }
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishDrag}
            onPointerCancel={finishDrag}
            onClick={handleHandleClick}
            onKeyDown={handleHandleKeyDown}
            className={`relative z-10 w-9 h-9 shrink-0 rounded-full inline-flex items-center justify-center touch-none select-none transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#109E6C] focus-visible:ring-offset-1 focus-visible:ring-offset-[#141413] ${
              isDragging ? 'cursor-grabbing' : 'cursor-pointer'
            } ${
              isReadAloudActive
                ? 'read-aloud-play-btn--active text-white'
                : isTrackOpen
                ? 'bg-white/10 text-[#F9F8F6] hover:bg-white/16 ring-1 ring-inset ring-white/15'
                : 'bg-transparent text-[#F9F8F6] hover:bg-white/10'
            }`}
          >
            <DialectalVectorDieIcon
              openFraction={openFraction}
              isActive={isReadAloudActive}
              isLoading={isReadAloudLoading}
              isDragging={isDragging}
              pipEnergies={dialPipEnergies}
            />
          </button>

          {/* Compact language indicator tucked on the dial rim when collapsed & translated */}
          {!isTrackOpen && isTranslated && (
            <span
              aria-label={`Translated to ${languageMeta.name}`}
              className="pointer-events-none absolute -top-1.5 -right-1.5 z-20 px-1 py-[1px] rounded-full bg-[#0D7A53] text-white border border-[#141413] font-mono text-[7.5px] font-semibold leading-none tracking-[0.06em]"
            >
              {targetLanguage.toUpperCase()}
            </span>
          )}
        </div>

        {/* Extruding Cylinder Barrel: Smooth pixel-interpolated expansion rightward from the circle */}
        <div
          aria-hidden={!isExpanded}
          style={{
            width: computedTrackWidth,
            maxWidth: 'calc(100vw - 5.25rem)',
            opacity: openFraction,
            transition: isDragging
              ? 'none'
              : 'width 360ms cubic-bezier(0.22, 1, 0.36, 1), opacity 240ms ease',
          }}
          className={`shrink-0 h-9 flex items-center ${
            isSettledOpen
              ? 'overflow-visible pointer-events-auto'
              : 'overflow-hidden pointer-events-none'
          }`}
        >
          <div
            ref={controlsInnerRef}
            style={{
              transform: `translateX(${(1 - openFraction) * -12}px)`,
              transition: isDragging
                ? 'none'
                : 'transform 360ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
            className={`w-max max-w-full flex items-center gap-1 sm:gap-1.5 pl-1 pr-1 ${
              isSettledOpen && showPresetMenu
                ? 'overflow-visible'
                : 'overflow-x-auto sm:overflow-visible no-scrollbar'
            }`}
          >
            {/* Machined cylinder seam separating the rotary dial cap from the barrel */}
            <span aria-hidden="true" className="h-5 w-px bg-white/15 mr-0.5 shrink-0" />

            {/* 1-Tap Play / Pause Mimi Read Aloud */}
            <button
              type="button"
              tabIndex={isExpanded ? 0 : -1}
              data-testid="footer-read-aloud-play-btn"
              aria-pressed={isReadAloudActive}
              title={
                isReadAloudActive
                  ? `Stop ${voiceProfile.label} Read Aloud`
                  : `1-tap play ${voiceProfile.label} Read Aloud`
              }
              onClick={() => void handleToggleReadAloud()}
              className={`h-8 shrink-0 rounded-full inline-flex items-center gap-1.5 px-2.5 sm:px-3 border font-mono text-[9.5px] uppercase tracking-[0.13em] transition-all duration-150 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#109E6C] focus-visible:ring-offset-1 focus-visible:ring-offset-[#141413] ${
                isReadAloudActive
                  ? 'read-aloud-play-btn--active text-white'
                  : 'bg-white/12 hover:bg-[#0D7A53] text-[#F9F8F6] border-white/15 hover:border-[#109E6C]/80'
              }`}
            >
              {isReadAloudLoading ? (
                <Loader2 size={11} className="animate-spin shrink-0" />
              ) : isReadAloudActive ? (
                <Pause size={11} fill="currentColor" className="shrink-0" />
              ) : (
                <Play size={11} fill="currentColor" className="shrink-0 ml-0.5" />
              )}
              <span className="sm:hidden">{isReadAloudActive ? 'Playing' : 'Read'}</span>
              <span className="hidden sm:inline">
                {isReadAloudActive ? 'Playing' : voiceProfile.label}
              </span>
            </button>

            {/* Visualizer Capsule & 1-Tap Frequency Spectrum Mode Switcher */}
            <ReadAloudVisualizerToggle
              isActive={isReadAloudActive}
              isLoading={isReadAloudLoading}
              visualizerMode={audioPrefs.visualizerMode}
              onToggleMode={toggleVisualizerMode}
              spectrum={liveSpectrum}
            />

            {/* Shared Audio Aesthetic Preset Selector Popover */}
            <ReadAloudPresetPopover
              isOpen={showPresetMenu}
              onToggleOpen={() => {
                setShowPresetMenu((prev) => !prev);
                setShowVoiceDrawer(false);
              }}
              onClose={() => setShowPresetMenu(false)}
              aestheticPreset={audioPrefs.aestheticPreset}
              onSelectAesthetic={handleAestheticChange}
              motionMode={audioPrefs.motionMode}
              onChangeMotionMode={handleChangeMotionMode}
              linkVoiceToAesthetic={audioPrefs.linkVoiceToAesthetic}
              onToggleLinkVoice={handleToggleLinkVoice}
              customPalette={audioPrefs.customPalette}
              onApplyCustomPalette={handleApplyCustomPalette}
              visualizerMode={audioPrefs.visualizerMode}
              enableTabs
              enablePresetSearch
              favoritePresets={audioPrefs.favoritePresets}
              onToggleFavoritePreset={handleToggleFavoritePreset}
              enableSpectrumTest
              showPresetMoodNotes
              onToggleVisualizerMode={toggleVisualizerMode}
              harmonicEq={audioPrefs.harmonicEq}
              onChangeHarmonicEq={handleChangeHarmonicEq}
              showExportJson
              onOpenCustomPalette={() => {
                setShowPresetMenu(false);
                setShowVoiceDrawer(false);
                setShowCustomPaletteModal(true);
              }}
            />

            {/* Voice Profile Drawer Trigger */}
            <button
              type="button"
              tabIndex={isExpanded ? 0 : -1}
              data-testid="pill-voice-drawer-toggle"
              aria-expanded={showVoiceDrawer}
              title="Choose voice profile, replay saved clips & export audio"
              onClick={() => {
                setShowVoiceDrawer((prev) => !prev);
                setShowPresetMenu(false);
              }}
              className={`h-8 w-8 shrink-0 rounded-full inline-flex items-center justify-center border transition-colors cursor-pointer ${
                showVoiceDrawer
                  ? 'read-aloud-play-btn--active text-white'
                  : 'bg-white/8 text-white/85 border-white/15 hover:bg-white/16 hover:text-white'
              }`}
            >
              <Sparkles size={12} />
            </button>

            <span aria-hidden="true" className="h-3.5 w-px bg-white/15 shrink-0" />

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

            <span aria-hidden="true" className="h-3.5 w-px bg-white/15 shrink-0" />

            {/* Live Voice Translation Pill */}
            <button
              type="button"
              tabIndex={isExpanded ? 0 : -1}
              data-testid="footer-voice-translate-toggle"
              aria-pressed={isVoiceOpen}
              onClick={handleVoiceToggle}
              title="Open real-time voice translation interpreter"
              className={`h-8 px-2.5 rounded-full border font-mono text-[9px] sm:text-[9.5px] uppercase tracking-[0.12em] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#109E6C] ${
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

            {/* Right Cylinder Retract Cap (Drag left or click to fold cylinder back into :: circle dial) */}
            <button
              type="button"
              tabIndex={isExpanded ? 0 : -1}
              data-testid="floating-translator-slide-handle"
              aria-expanded={isExpanded}
              aria-label="Slide left or click to retract cylinder back into dial"
              title="Slide left or tap to retract into :: dial (← key)"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={finishDrag}
              onPointerCancel={finishDrag}
              onClick={handleHandleClick}
              onKeyDown={handleHandleKeyDown}
              style={{
                transform: handleOffsetX ? `translateX(${handleOffsetX}px)` : undefined,
                transition: isDragging
                  ? 'background-color 150ms ease, color 150ms ease'
                  : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1), background-color 200ms ease, color 200ms ease',
              }}
              className={`h-8 w-8 shrink-0 rounded-full inline-flex items-center justify-center border bg-[#FAF8F5] text-[#141413] border-[#FAF8F5] hover:opacity-90 touch-none select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#109E6C] focus-visible:ring-offset-1 focus-visible:ring-offset-[#141413] ${
                isDragging ? 'cursor-grabbing' : 'cursor-grab'
              }`}
            >
              <ChevronsLeft size={13} />
            </button>
          </div>
        </div>
      </div>

      <CustomAudioPaletteModal
        isOpen={showCustomPaletteModal}
        initialPalette={audioPrefs.customPalette}
        onApply={handleApplyCustomPalette}
        onClose={() => setShowCustomPaletteModal(false)}
      />
    </aside>
  );
};

// Backward-compatible export for App.tsx
export const FooterVoiceTranslatorToggle = FloatingVoiceTranslatorPill;

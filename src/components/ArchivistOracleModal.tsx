import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookmarkCheck,
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  FileText,
  GitBranch,
  Loader2,
  Mic,
  MicOff,
  RefreshCw,
  Send,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  ArchivistOracleSpeaker,
  ArchivistOracleTurn,
  AttractionCuriositySynthesis,
  ZineMetadata,
} from '../types';
import {
  buildArchivistOracleContextSnapshot,
  buildContinuumPromptFromSynthesis,
  formatSynthesisAsJson,
} from '../utils/archivistOracleContext';
import {
  generateSpeechAudioUrl,
  runArchivistOracleDialogue,
  synthesizeArchivistOracleVectors,
} from '../services/geminiService';
import { useUser } from '../contexts/UserContext';
import { AsterismIcon } from './AsterismIcon';

interface ArchivistOracleModalProps {
  isOpen: boolean;
  onClose: () => void;
  metadata: ZineMetadata;
  activeReaderTab?: string | number;
  standaloneMode?: boolean;
  onSaveSynthesisToEdition?: (synthesis: AttractionCuriositySynthesis) => void;
  onFeedToContinuum?: (continuumPrompt: string, synthesis: AttractionCuriositySynthesis) => void;
}

const DEFAULT_STARTER_NUDGES = [
  'Challenge what I am safely anchored to here',
  'Where is the Unique Contrast on this page?',
  'Interrogate the tension between form and material',
];

type BrowserSpeechRecognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: any) => void) | null;
  onerror: ((event: any) => void) | null;
  onend: (() => void) | null;
};

function getSpeechRecognitionCtor(): (new () => BrowserSpeechRecognition) | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export const ArchivistOracleModal: React.FC<ArchivistOracleModalProps> = ({
  isOpen,
  onClose,
  metadata,
  activeReaderTab,
  standaloneMode = false,
  onSaveSynthesisToEdition,
  onFeedToContinuum,
}) => {
  const { login, user } = useUser();

  const [activeView, setActiveView] = useState<'dialogue' | 'vectors'>('dialogue');
  const [vectorFormat, setVectorFormat] = useState<'summary' | 'json'>('summary');
  const [turns, setTurns] = useState<ArchivistOracleTurn[]>([]);
  const [userInvitation, setUserInvitation] = useState<string>('');
  const [suggestedReplies, setSuggestedReplies] = useState<string[]>(DEFAULT_STARTER_NUDGES);
  const [inputText, setInputText] = useState('');
  const [addressTo, setAddressTo] = useState<'both' | 'archivist' | 'oracle'>('both');
  const [isResponding, setIsResponding] = useState(false);
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorRequiresAuth, setErrorRequiresAuth] = useState(false);
  const [showLoadedMaterials, setShowLoadedMaterials] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);
  const [savedSynthesisId, setSavedSynthesisId] = useState<string | null>(null);

  // Voice Mode (TTS + Mic Dictation)
  const [voiceModeEnabled, setVoiceModeEnabled] = useState(false);
  const [speakingTurnId, setSpeakingTurnId] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);

  const savedSyntheses = useMemo(
    () =>
      Array.isArray(metadata.content.archivistOracleSyntheses)
        ? metadata.content.archivistOracleSyntheses
        : [],
    [metadata.content.archivistOracleSyntheses]
  );

  const [currentSynthesis, setCurrentSynthesis] = useState<AttractionCuriositySynthesis | null>(
    () => savedSyntheses[0] || null
  );

  const pageContext = useMemo(
    () => buildArchivistOracleContextSnapshot(metadata, activeReaderTab),
    [metadata, activeReaderTab]
  );

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const hasAutoOpenedRef = useRef<string | null>(null);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const speechAbortRef = useRef<boolean>(false);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const voiceModeRef = useRef<boolean>(voiceModeEnabled);

  useEffect(() => {
    voiceModeRef.current = voiceModeEnabled;
  }, [voiceModeEnabled]);

  const stopAllSpeech = useCallback(() => {
    speechAbortRef.current = true;
    if (activeAudioRef.current) {
      try {
        activeAudioRef.current.pause();
        activeAudioRef.current.currentTime = 0;
      } catch {
        // ignore
      }
      activeAudioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    setSpeakingTurnId(null);
  }, []);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
    setInterimTranscript('');
  }, []);

  const speakWithBrowserPersona = useCallback(
    (text: string, speaker: ArchivistOracleSpeaker): Promise<void> => {
      return new Promise((resolve) => {
        if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
          resolve();
          return;
        }
        try {
          window.speechSynthesis.cancel();
          const utterance = new SpeechSynthesisUtterance(text);
          const voices = window.speechSynthesis.getVoices();
          const englishVoices = voices.filter((v) => v.lang?.toLowerCase().startsWith('en'));
          if (speaker === 'archivist') {
            const analyticalVoice =
              englishVoices.find((v) =>
                /Daniel|Alex|Arthur|Google UK English Male|Male/i.test(v.name)
              ) || englishVoices[0];
            if (analyticalVoice) utterance.voice = analyticalVoice;
            utterance.rate = 0.93;
            utterance.pitch = 0.88;
          } else {
            const oracleVoice =
              englishVoices.find((v) =>
                /Samantha|Victoria|Ava|Karen|Google UK English Female|Female/i.test(v.name)
              ) || englishVoices[1] || englishVoices[0];
            if (oracleVoice) utterance.voice = oracleVoice;
            utterance.rate = 0.98;
            utterance.pitch = 1.08;
          }
          utterance.onend = () => resolve();
          utterance.onerror = () => resolve();
          window.speechSynthesis.speak(utterance);
        } catch {
          resolve();
        }
      });
    },
    []
  );

  const speakTurnQueue = useCallback(
    async (queue: Array<{ id: string; speaker: ArchivistOracleSpeaker; text: string }>) => {
      stopAllSpeech();
      speechAbortRef.current = false;

      for (const item of queue) {
        if (speechAbortRef.current) break;
        const cleanText = item.text.trim();
        if (!cleanText) continue;
        setSpeakingTurnId(item.id);

        const isSignedIn = Boolean(
          user && !user.isAnonymous && !(user.uid || '').startsWith('ghost_')
        );
        if (isSignedIn) {
          try {
            const voiceName = item.speaker === 'archivist' ? 'Charon' : 'Aoede';
            const audioUrl = await generateSpeechAudioUrl(cleanText, voiceName);
            if (speechAbortRef.current) break;

            if (audioUrl && audioUrl !== 'local_synthesis_triggered') {
              await new Promise<void>((resolve) => {
                const audio = new Audio(audioUrl);
                activeAudioRef.current = audio;
                audio.onended = () => {
                  if (activeAudioRef.current === audio) activeAudioRef.current = null;
                  resolve();
                };
                audio.onerror = () => {
                  if (activeAudioRef.current === audio) activeAudioRef.current = null;
                  resolve();
                };
                audio.play().catch(() => {
                  if (activeAudioRef.current === audio) activeAudioRef.current = null;
                  resolve();
                });
              });
              continue;
            }
          } catch {
            // Fall through to browser Web Speech persona synthesis
          }
        }

        if (speechAbortRef.current) break;
        await speakWithBrowserPersona(cleanText, item.speaker);
      }

      if (!speechAbortRef.current) {
        setSpeakingTurnId(null);
      }
    },
    [speakWithBrowserPersona, stopAllSpeech, user]
  );

  // Stop voice playback / mic immediately when modal closes or unmounts
  useEffect(() => {
    if (!isOpen) {
      stopAllSpeech();
      stopListening();
    }
    return () => {
      stopAllSpeech();
      stopListening();
    };
  }, [isOpen, stopAllSpeech, stopListening]);

  // Sync latest saved synthesis if edition switches
  useEffect(() => {
    if (savedSyntheses[0] && (!currentSynthesis || currentSynthesis.zineId !== metadata.id)) {
      setCurrentSynthesis(savedSyntheses[0]);
    }
  }, [metadata.id, savedSyntheses, currentSynthesis]);

  // Reset transcript when switching to a different zine
  useEffect(() => {
    stopAllSpeech();
    stopListening();
    setTurns([]);
    setUserInvitation('');
    setSuggestedReplies(DEFAULT_STARTER_NUDGES);
    setErrorMsg(null);
    setErrorRequiresAuth(false);
    hasAutoOpenedRef.current = null;
  }, [metadata.id, stopAllSpeech, stopListening]);

  // Auto-open with a grounded 2-voice opening reading of the currently loaded page materials
  useEffect(() => {
    if (!isOpen) return;
    if (turns.length > 0 || isResponding) return;
    const autoKey = `${metadata.id}:${pageContext.activeSectionLabel}`;
    if (hasAutoOpenedRef.current === autoKey) return;
    hasAutoOpenedRef.current = autoKey;
    void triggerDialogueTurn('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, metadata.id, pageContext.activeSectionLabel]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [turns, isResponding]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const triggerDialogueTurn = async (
    userText: string,
    overrideAddress?: 'both' | 'archivist' | 'oracle'
  ) => {
    const trimmed = userText.trim();
    const targetAddress = overrideAddress || addressTo;
    setErrorMsg(null);
    setErrorRequiresAuth(false);
    setIsResponding(true);

    const nextHistory = trimmed
      ? [
          ...turns,
          {
            id: `u-${Date.now()}`,
            speaker: 'user' as const,
            text: trimmed,
            createdAt: Date.now(),
          },
        ]
      : [...turns];

    if (trimmed) {
      setTurns(nextHistory);
      setInputText('');
      setInterimTranscript('');
    }

    try {
      const result = await runArchivistOracleDialogue({
        pageContext,
        history: nextHistory.map((t) => ({ speaker: t.speaker, text: t.text })),
        userPrompt: trimmed,
        addressTo: targetAddress,
      });

      const now = Date.now();
      const newTurns: ArchivistOracleTurn[] = [];
      if (result.archivistReply && targetAddress !== 'oracle') {
        newTurns.push({
          id: `arch-${now}`,
          speaker: 'archivist',
          text: result.archivistReply,
          createdAt: now,
          referencedMaterials: result.referencedMaterials,
        });
      }
      if (result.oracleReply && targetAddress !== 'archivist') {
        newTurns.push({
          id: `orac-${now + 1}`,
          speaker: 'oracle',
          text: result.oracleReply,
          createdAt: now + 1,
          referencedMaterials: result.referencedMaterials,
        });
      }
      if (newTurns.length === 0) {
        if (result.archivistReply) {
          newTurns.push({
            id: `arch-${now}`,
            speaker: 'archivist',
            text: result.archivistReply,
            createdAt: now,
            referencedMaterials: result.referencedMaterials,
          });
        }
        if (result.oracleReply) {
          newTurns.push({
            id: `orac-${now + 1}`,
            speaker: 'oracle',
            text: result.oracleReply,
            createdAt: now + 1,
            referencedMaterials: result.referencedMaterials,
          });
        }
      }

      setTurns([...nextHistory, ...newTurns]);
      setUserInvitation(result.userInvitation || '');
      if (result.suggestedReplies.length > 0) {
        setSuggestedReplies(result.suggestedReplies);
      }

      if (voiceModeRef.current && newTurns.length > 0) {
        void speakTurnQueue(
          newTurns.map((t) => ({ id: t.id, speaker: t.speaker, text: t.text }))
        );
      }
    } catch (err: any) {
      const isAuthErr =
        err?.code === 'AUTH_REQUIRED' || /sign in|firebase id token|auth/i.test(String(err?.message || ''));
      setErrorRequiresAuth(isAuthErr);
      setErrorMsg(
        isAuthErr
          ? err?.message || 'Sign in with Google to continue your live Archivist & Oracle Salon.'
          : err?.message || 'The Salon could not respond right now. Please retry.'
      );
    } finally {
      setIsResponding(false);
    }
  };

  const handleToggleVoiceMode = () => {
    setVoiceNotice(null);
    if (voiceModeEnabled) {
      stopAllSpeech();
      setVoiceModeEnabled(false);
    } else {
      setVoiceModeEnabled(true);
      const lastPersonaTurns = turns.filter(
        (t) => t.speaker === 'archivist' || t.speaker === 'oracle'
      );
      if (lastPersonaTurns.length > 0) {
        const latestPair = lastPersonaTurns.slice(-2);
        void speakTurnQueue(
          latestPair.map((t) => ({ id: t.id, speaker: t.speaker, text: t.text }))
        );
      }
    }
  };

  const handleToggleMic = () => {
    setVoiceNotice(null);
    if (isListening) {
      stopListening();
      return;
    }

    const SpeechCtor = getSpeechRecognitionCtor();
    if (!SpeechCtor) {
      setVoiceNotice('Voice dictation requires a Chromium or Safari browser with Speech Recognition.');
      return;
    }

    stopAllSpeech();
    try {
      const recognition = new SpeechCtor();
      recognition.lang = 'en-US';
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.maxAlternatives = 1;

      let finalCaptured = '';

      recognition.onresult = (event: any) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = String(event.results[i][0]?.transcript || '');
          if (event.results[i].isFinal) {
            finalCaptured = `${finalCaptured} ${transcript}`.trim();
          } else {
            interim += transcript;
          }
        }
        if (finalCaptured) {
          setInputText((prev) => {
            const base = prev.trim();
            return base ? `${base} ${finalCaptured}` : finalCaptured;
          });
          finalCaptured = '';
        }
        setInterimTranscript(interim.trim());
      };

      recognition.onerror = (event: any) => {
        const code = String(event?.error || '');
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          setVoiceNotice('Microphone permission was denied. Allow microphone access to speak to the Salon.');
        } else if (code !== 'aborted' && code !== 'no-speech') {
          setVoiceNotice('Voice capture paused. You can type or tap the mic again.');
        }
        stopListening();
      };

      recognition.onend = () => {
        recognitionRef.current = null;
        setIsListening(false);
        setInterimTranscript('');
      };

      recognitionRef.current = recognition;
      setIsListening(true);
      recognition.start();
    } catch {
      setVoiceNotice('Could not start microphone capture on this device.');
      stopListening();
    }
  };

  const handleSynthesize = async () => {
    setErrorMsg(null);
    setErrorRequiresAuth(false);
    setIsSynthesizing(true);
    try {
      const synthesis = await synthesizeArchivistOracleVectors({
        pageContext,
        history: turns.map((t) => ({ speaker: t.speaker, text: t.text })),
      });
      setCurrentSynthesis(synthesis);
      setActiveView('vectors');
      setVectorFormat('summary');
    } catch (err: any) {
      const isAuthErr =
        err?.code === 'AUTH_REQUIRED' || /sign in|firebase id token|auth/i.test(String(err?.message || ''));
      setErrorRequiresAuth(isAuthErr);
      setErrorMsg(
        isAuthErr
          ? err?.message || 'Sign in with Google to synthesize Attraction & Curiosity vectors.'
          : err?.message || 'Could not synthesize Attraction & Curiosity vectors right now.'
      );
    } finally {
      setIsSynthesizing(false);
    }
  };

  const handleCopyJson = async () => {
    if (!currentSynthesis) return;
    try {
      await navigator.clipboard.writeText(formatSynthesisAsJson(currentSynthesis));
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleSaveToEdition = () => {
    if (!currentSynthesis || !onSaveSynthesisToEdition) return;
    onSaveSynthesisToEdition(currentSynthesis);
    setSavedSynthesisId(currentSynthesis.id);
    setTimeout(() => setSavedSynthesisId(null), 2600);
  };

  const handleFeedContinuum = () => {
    if (!currentSynthesis) return;
    const continuumPrompt = buildContinuumPromptFromSynthesis(
      currentSynthesis,
      pageContext.title || metadata.title || 'Editorial Edition'
    );
    if (onSaveSynthesisToEdition && !standaloneMode) {
      onSaveSynthesisToEdition(currentSynthesis);
    }
    onClose();
    if (onFeedToContinuum) {
      onFeedToContinuum(continuumPrompt, currentSynthesis);
    }
  };

  const handleResetSession = () => {
    stopAllSpeech();
    stopListening();
    setTurns([]);
    setUserInvitation('');
    setSuggestedReplies(DEFAULT_STARTER_NUDGES);
    setErrorMsg(null);
    setErrorRequiresAuth(false);
    hasAutoOpenedRef.current = null;
    void triggerDialogueTurn('');
  };

  if (!isOpen) return null;

  const synthesisJson = currentSynthesis ? formatSynthesisAsJson(currentSynthesis) : '';
  const hasSpeechRecognition = Boolean(getSpeechRecognitionCtor());

  return (
    <div
      className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-md p-0 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="The Archivist & The Oracle Salon"
      data-testid="archivist-oracle-modal"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-[780px] max-h-[92vh] sm:max-h-[86vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#FBF9F5] dark:bg-[#141413] text-[#141413] dark:text-[#F4F0E8] border border-black/10 dark:border-white/12 shadow-[0_28px_80px_-20px_rgba(0,0,0,0.45)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Matured Editorial Masthead */}
        <header className="px-5 sm:px-6 pt-5 pb-4 border-b border-black/8 dark:border-white/10 bg-[#FAF7F1] dark:bg-[#171615] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="min-w-0 flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#5C3A52]/10 dark:bg-[#D5AECA]/12 border border-[#5C3A52]/20 dark:border-[#D5AECA]/25 flex items-center justify-center text-[#5C3A52] dark:text-[#D5AECA] shrink-0">
              <AsterismIcon size={17} />
            </div>
            <div className="min-w-0">
              <div className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-black/50 dark:text-white/50 truncate">
                {standaloneMode ? 'Workbench Salon' : 'Dual-Persona Salon'} · {pageContext.activeSectionLabel}
              </div>
              <h2 className="font-serif italic text-xl sm:text-[23px] leading-tight tracking-tight text-[#141413] dark:text-[#F4F0E8] truncate">
                The Archivist &amp; The Oracle
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Voice Mode Toggle */}
            <button
              type="button"
              onClick={handleToggleVoiceMode}
              data-testid="ao-voice-mode-toggle"
              aria-pressed={voiceModeEnabled}
              title={
                voiceModeEnabled
                  ? 'Voice Mode active — replies read aloud with persona voices (click to mute)'
                  : 'Enable Voice Mode to hear The Archivist & The Oracle speak'
              }
              className={`min-h-[36px] px-3 rounded-full border font-mono text-[9.5px] uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                voiceModeEnabled
                  ? 'bg-[#5C3A52] text-[#FAF8F5] border-[#5C3A52] shadow-sm'
                  : 'bg-white/75 dark:bg-white/5 text-black/70 dark:text-white/75 border-black/12 dark:border-white/12 hover:border-black/30 dark:hover:border-white/30'
              }`}
            >
              {voiceModeEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
              <span className="hidden xs:inline">{voiceModeEnabled ? 'Voice On' : 'Voice'}</span>
            </button>

            {/* Segmented View Switcher */}
            <div className="inline-flex items-center rounded-full p-1 bg-black/[0.05] dark:bg-white/[0.06] border border-black/8 dark:border-white/10">
              <button
                type="button"
                onClick={() => setActiveView('dialogue')}
                data-testid="ao-tab-dialogue"
                className={`px-3 py-1.5 rounded-full font-mono text-[9.5px] uppercase tracking-[0.15em] transition-all cursor-pointer ${
                  activeView === 'dialogue'
                    ? 'bg-[#141413] text-[#FAF8F5] dark:bg-[#F4F0E8] dark:text-[#141413] shadow-xs font-semibold'
                    : 'text-black/60 dark:text-white/60 hover:text-black dark:hover:text-white'
                }`}
              >
                Dialogue
              </button>
              <button
                type="button"
                onClick={() => setActiveView('vectors')}
                data-testid="ao-tab-vectors"
                className={`px-3 py-1.5 rounded-full font-mono text-[9.5px] uppercase tracking-[0.15em] transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeView === 'vectors'
                    ? 'bg-[#141413] text-[#FAF8F5] dark:bg-[#F4F0E8] dark:text-[#141413] shadow-xs font-semibold'
                    : 'text-black/60 dark:text-white/60 hover:text-black dark:hover:text-white'
                }`}
              >
                <span>Continuum</span>
                {currentSynthesis && (
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500" />
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Archivist and Oracle Salon"
              data-testid="ao-close-btn"
              className="w-9 h-9 rounded-full inline-flex items-center justify-center border border-black/10 dark:border-white/12 bg-white/70 dark:bg-white/5 text-black/65 dark:text-white/65 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </header>

        {/* Grounded Page Material Ribbon (Collapsible) */}
        <div className="px-5 sm:px-6 py-2.5 border-b border-black/8 dark:border-white/10 bg-[#F4F0E8]/70 dark:bg-[#1B1A18] shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex items-center gap-2 font-mono text-[9.5px] uppercase tracking-[0.15em] text-black/60 dark:text-white/60 truncate">
              <span className="font-semibold text-[#141413] dark:text-[#F4F0E8]">Reading</span>
              <span className="truncate">{pageContext.title || pageContext.activeSectionLabel}</span>
              <span className="opacity-35">·</span>
              <span className="shrink-0">
                {pageContext.plateInventory.length}{' '}
                {pageContext.plateInventory.length === 1 ? 'Plate' : 'Plates'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowLoadedMaterials((v) => !v)}
              className="shrink-0 font-mono text-[9.5px] uppercase tracking-[0.14em] text-black/55 dark:text-white/55 hover:text-black dark:hover:text-white inline-flex items-center gap-1 px-2 py-1 rounded-full hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
            >
              <span>{showLoadedMaterials ? 'Hide Material' : 'Inspect Material'}</span>
              {showLoadedMaterials ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
            </button>
          </div>

          {showLoadedMaterials && (
            <div className="mt-3 pt-3 border-t border-black/8 dark:border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-2xl bg-white/80 dark:bg-white/[0.04] border border-black/8 dark:border-white/10 p-3.5 space-y-1">
                <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-black/45 dark:text-white/45">
                  Active Focus · {pageContext.activePlate?.label || pageContext.activeSectionLabel}
                </div>
                <p className="font-serif italic text-[14px] text-[#141413] dark:text-[#F4F0E8]">
                  {pageContext.activePlate?.headline || pageContext.title}
                </p>
                <p className="font-serif text-[12.5px] leading-relaxed text-black/70 dark:text-white/70 line-clamp-3">
                  {pageContext.activePlate?.bodyExcerpt ||
                    pageContext.oracularMirror ||
                    pageContext.structuralConclusion ||
                    'Edition prose, plate headlines & image prompts'}
                </p>
              </div>
              <div className="rounded-2xl bg-white/80 dark:bg-white/[0.04] border border-black/8 dark:border-white/10 p-3.5 space-y-1.5">
                <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-black/45 dark:text-white/45">
                  Loaded Signals ({pageContext.semioticTouchpoints.length + pageContext.materialCues.length})
                </div>
                <div className="text-[11.5px] leading-relaxed text-black/70 dark:text-white/70">
                  {pageContext.semioticTouchpoints
                    .slice(0, 3)
                    .map((tp) => tp.title)
                    .join(' · ') ||
                    pageContext.materialCues.slice(0, 4).join(' · ') ||
                    'Edition prose, plate headlines & image prompts'}
                </div>
                {Array.isArray(metadata.content.analysis?.visualPalette) &&
                  metadata.content.analysis.visualPalette.length > 0 && (
                    <div className="flex items-center gap-1.5 pt-1">
                      {metadata.content.analysis.visualPalette.slice(0, 5).map((hex: string, idx: number) => (
                        <span
                          key={`${hex}-${idx}`}
                          title={hex}
                          className="w-4 h-4 rounded-full border border-black/15 dark:border-white/20"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  )}
              </div>
            </div>
          )}
        </div>

        {/* Active Error or Voice Notice Banner */}
        {errorMsg && (
          <div
            role="alert"
            className="mx-5 sm:mx-6 mt-3.5 px-4 py-3 rounded-2xl bg-amber-500/10 border border-amber-600/25 flex flex-wrap items-center justify-between gap-3 shrink-0"
          >
            <span className="font-sans text-xs text-amber-950 dark:text-amber-200 leading-relaxed flex-1 min-w-[200px]">
              {errorMsg}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              {errorRequiresAuth && (
                <button
                  type="button"
                  onClick={() => void login()}
                  className="px-3.5 py-1.5 rounded-full bg-[#141413] text-[#FAF8F5] dark:bg-[#F4F0E8] dark:text-[#141413] font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] hover:opacity-90 transition-opacity cursor-pointer"
                >
                  Sign in with Google
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setErrorRequiresAuth(false);
                  void triggerDialogueTurn('');
                }}
                className="px-3 py-1.5 rounded-full border border-amber-700/30 dark:border-amber-300/30 font-mono text-[9.5px] uppercase tracking-[0.14em] text-amber-950 dark:text-amber-200 hover:bg-amber-500/15 transition-colors cursor-pointer"
              >
                Retry
              </button>
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setErrorRequiresAuth(false);
                }}
                aria-label="Dismiss notice"
                className="text-amber-900/65 dark:text-amber-200/65 hover:text-amber-950 dark:hover:text-amber-100 p-1 cursor-pointer"
              >
                <X size={13} />
              </button>
            </div>
          </div>
        )}

        {voiceNotice && !errorMsg && (
          <div className="mx-5 sm:mx-6 mt-3 px-3.5 py-2 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/8 dark:border-white/10 flex items-center justify-between gap-2 text-[11px] font-sans text-black/70 dark:text-white/75 shrink-0">
            <span>{voiceNotice}</span>
            <button
              type="button"
              onClick={() => setVoiceNotice(null)}
              className="text-black/50 dark:text-white/50 hover:text-black dark:hover:text-white cursor-pointer"
            >
              <X size={12} />
            </button>
          </div>
        )}

        {/* MAIN BODY */}
        {activeView === 'dialogue' ? (
          <>
            <div
              ref={scrollRef}
              className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-4"
            >
              {turns.length === 0 && isResponding && (
                <div className="py-12 text-center space-y-3">
                  <div className="w-11 h-11 rounded-2xl mx-auto bg-[#5C3A52]/10 dark:bg-[#D5AECA]/12 border border-[#5C3A52]/20 flex items-center justify-center text-[#5C3A52] dark:text-[#D5AECA]">
                    <Loader2 size={18} className="animate-spin" />
                  </div>
                  <p className="font-serif italic text-base text-black/75 dark:text-white/75">
                    The Archivist is inspecting the plates; The Oracle is reading the tension…
                  </p>
                  <p className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-black/45 dark:text-white/45">
                    Grounding in {pageContext.activeSectionLabel}
                  </p>
                </div>
              )}

              {turns.map((turn) => {
                if (turn.speaker === 'user') {
                  return (
                    <div key={turn.id} className="flex justify-end">
                      <div className="max-w-[85%] rounded-2xl rounded-br-md bg-[#141413] text-[#FAF8F5] dark:bg-[#F4F0E8] dark:text-[#141413] px-4 py-3 shadow-xs">
                        <div className="font-mono text-[8.5px] uppercase tracking-[0.18em] opacity-60 mb-1">
                          You · Author Interjection
                        </div>
                        <p className="text-[13.5px] leading-relaxed">{turn.text}</p>
                      </div>
                    </div>
                  );
                }

                const isArchivist = turn.speaker === 'archivist';
                const isSpeakingThis = speakingTurnId === turn.id;

                return (
                  <article
                    key={turn.id}
                    className={`rounded-2xl px-4 sm:px-5 py-4 transition-colors ${
                      isArchivist
                        ? 'bg-white dark:bg-[#1C1B19] border border-black/10 dark:border-white/10 shadow-[0_2px_10px_rgba(0,0,0,0.03)]'
                        : 'bg-[#F5EEF3] dark:bg-[#231921] border border-[#5C3A52]/20 dark:border-[#D5AECA]/20'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`font-mono text-[9.5px] font-semibold uppercase tracking-[0.2em] ${
                            isArchivist
                              ? 'text-[#141413] dark:text-[#F4F0E8]'
                              : 'text-[#5C3A52] dark:text-[#D5AECA]'
                          }`}
                        >
                          {isArchivist ? 'The Archivist' : 'The Oracle'}
                        </span>
                        <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-black/40 dark:text-white/40">
                          {isArchivist ? '· Evidence & Structure' : '· Unique Contrast'}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          if (isSpeakingThis) {
                            stopAllSpeech();
                          } else {
                            void speakTurnQueue([
                              { id: turn.id, speaker: turn.speaker, text: turn.text },
                            ]);
                          }
                        }}
                        aria-label={
                          isSpeakingThis
                            ? 'Stop speaking'
                            : `Listen to ${isArchivist ? 'The Archivist' : 'The Oracle'}`
                        }
                        title={isSpeakingThis ? 'Stop speaking' : 'Listen to this passage'}
                        className={`w-7 h-7 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer ${
                          isSpeakingThis
                            ? 'bg-[#5C3A52] text-[#FAF8F5]'
                            : 'text-black/45 dark:text-white/45 hover:text-black dark:hover:text-white hover:bg-black/6 dark:hover:bg-white/10'
                        }`}
                      >
                        {isSpeakingThis ? <Square size={10} /> : <Volume2 size={13} />}
                      </button>
                    </div>

                    <p
                      className={`text-[14px] leading-relaxed ${
                        isArchivist
                          ? 'font-sans text-[#1F1E1C] dark:text-[#E8E4DC]'
                          : 'font-serif text-[15.5px] text-[#1F1A1E] dark:text-[#F2EAF0]'
                      }`}
                    >
                      {turn.text}
                    </p>

                    {!isArchivist &&
                      Array.isArray(turn.referencedMaterials) &&
                      turn.referencedMaterials.length > 0 && (
                        <div className="mt-3 pt-2.5 border-t border-[#5C3A52]/12 dark:border-[#D5AECA]/15 font-mono text-[9px] uppercase tracking-[0.13em] text-black/45 dark:text-white/50">
                          Cited: {turn.referencedMaterials.slice(0, 4).join(' · ')}
                        </div>
                      )}
                  </article>
                );
              })}

              {turns.length > 0 && isResponding && (
                <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-black/[0.03] dark:bg-white/[0.04] font-mono text-[10px] uppercase tracking-[0.16em] text-black/55 dark:text-white/55">
                  <Loader2 size={13} className="animate-spin text-[#5C3A52] dark:text-[#D5AECA]" />
                  <span>Weighing the tension…</span>
                </div>
              )}

              {/* Direct Invitation to the User */}
              {userInvitation && !isResponding && (
                <div className="rounded-2xl bg-[#F4F0E8]/90 dark:bg-[#1C1B19] border border-black/10 dark:border-white/10 px-4 sm:px-5 py-3.5 space-y-2.5">
                  <div className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#5C3A52] dark:text-[#D5AECA]">
                    Invited into the Salon
                  </div>
                  <p className="font-serif italic text-[15px] leading-snug text-[#141413] dark:text-[#F4F0E8]">
                    “{userInvitation}”
                  </p>
                  {suggestedReplies.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {suggestedReplies.slice(0, 3).map((reply, idx) => (
                        <button
                          key={`${reply}-${idx}`}
                          type="button"
                          onClick={() => void triggerDialogueTurn(reply)}
                          className="text-left text-[11px] font-sans px-3 py-1.5 rounded-full border border-black/12 dark:border-white/14 bg-white/80 dark:bg-white/[0.05] text-black/75 dark:text-white/80 hover:border-[#5C3A52] hover:text-[#141413] dark:hover:text-white transition-colors cursor-pointer"
                        >
                          {reply}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Composer & Continuum Action Footer */}
            <footer className="px-5 sm:px-6 py-4 border-t border-black/8 dark:border-white/10 bg-[#FAF7F1] dark:bg-[#171615] space-y-3 shrink-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-black/45 dark:text-white/45 mr-1">
                    Address
                  </span>
                  <div className="inline-flex items-center rounded-full p-0.5 bg-black/[0.05] dark:bg-white/[0.06] border border-black/8 dark:border-white/10">
                    {(['both', 'archivist', 'oracle'] as const).map((target) => (
                      <button
                        key={target}
                        type="button"
                        onClick={() => setAddressTo(target)}
                        className={`px-2.5 py-1 rounded-full font-mono text-[9px] uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                          addressTo === target
                            ? 'bg-[#141413] text-[#FAF8F5] dark:bg-[#F4F0E8] dark:text-[#141413] font-semibold'
                            : 'text-black/55 dark:text-white/55 hover:text-black dark:hover:text-white'
                        }`}
                      >
                        {target}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {turns.length > 0 && (
                    <button
                      type="button"
                      onClick={handleResetSession}
                      disabled={isResponding}
                      title="Restart Salon reading"
                      className="w-8 h-8 rounded-full inline-flex items-center justify-center border border-black/10 dark:border-white/12 text-black/50 dark:text-white/50 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-40"
                    >
                      <RefreshCw size={12} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleSynthesize()}
                    disabled={isSynthesizing || isResponding}
                    data-testid="ao-synthesize-btn"
                    className="px-3.5 py-2 rounded-full bg-[#5C3A52] text-[#FAF8F5] font-mono text-[9.5px] uppercase tracking-[0.15em] inline-flex items-center gap-1.5 hover:bg-[#492C41] transition-colors cursor-pointer disabled:opacity-50 shadow-xs"
                  >
                    {isSynthesizing ? (
                      <Loader2 size={12} className="animate-spin" />
                    ) : (
                      <Sparkles size={12} />
                    )}
                    <span>
                      {isSynthesizing ? 'Synthesizing…' : 'Synthesize for Continuum'}
                    </span>
                  </button>
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const combined = `${inputText} ${interimTranscript}`.trim();
                  if (!combined || isResponding) return;
                  stopListening();
                  void triggerDialogueTurn(combined);
                }}
                className="flex items-center gap-2 rounded-2xl border border-black/12 dark:border-white/14 bg-white dark:bg-[#121211] p-1.5 pl-3.5 focus-within:border-[#5C3A52] dark:focus-within:border-[#D5AECA] transition-colors shadow-xs"
              >
                <input
                  type="text"
                  value={interimTranscript ? `${inputText} ${interimTranscript}`.trim() : inputText}
                  onChange={(e) => {
                    setInterimTranscript('');
                    setInputText(e.target.value);
                  }}
                  placeholder={
                    isListening
                      ? 'Listening… speak to The Archivist & The Oracle'
                      : 'Step into the debate — question a motif, push back, or name what pulls you.'
                  }
                  disabled={isResponding}
                  data-testid="ao-input"
                  className="flex-1 bg-transparent py-1.5 text-[13px] text-[#141413] dark:text-[#F4F0E8] placeholder:text-black/40 dark:placeholder:text-white/40 focus:outline-none min-w-0"
                />

                <button
                  type="button"
                  onClick={handleToggleMic}
                  disabled={isResponding}
                  data-testid="ao-mic-btn"
                  aria-label={isListening ? 'Stop voice input' : 'Speak into the Salon'}
                  title={
                    isListening
                      ? 'Stop listening'
                      : hasSpeechRecognition
                        ? 'Dictate with your voice'
                        : 'Voice dictation (requires Chromium/Safari)'
                  }
                  className={`w-9 h-9 rounded-full inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:opacity-40 ${
                    isListening
                      ? 'bg-rose-600 text-white'
                      : 'text-black/55 dark:text-white/55 hover:text-black dark:hover:text-white hover:bg-black/6 dark:hover:bg-white/10'
                  }`}
                >
                  {isListening ? <MicOff size={15} /> : <Mic size={15} />}
                </button>

                <button
                  type="submit"
                  disabled={isResponding || !(`${inputText} ${interimTranscript}`.trim())}
                  data-testid="ao-send-btn"
                  className="px-4 h-9 rounded-full bg-[#141413] text-[#FAF8F5] dark:bg-[#F4F0E8] dark:text-[#141413] font-mono text-[9.5px] font-semibold uppercase tracking-[0.15em] inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-35 shrink-0"
                >
                  <Send size={12} />
                  <span>Reply</span>
                </button>
              </form>
            </footer>
          </>
        ) : (
          /* CONTINUUM / ATTRACTION & CURIOSITY VECTOR VIEW */
          <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
            {!currentSynthesis ? (
              <div className="py-12 text-center space-y-4">
                <div className="w-12 h-12 rounded-2xl mx-auto bg-[#5C3A52]/10 dark:bg-[#D5AECA]/12 border border-[#5C3A52]/20 flex items-center justify-center text-[#5C3A52] dark:text-[#D5AECA]">
                  <AsterismIcon size={20} />
                </div>
                <p className="font-serif italic text-lg text-[#141413] dark:text-[#F4F0E8]">
                  No Continuum packet distilled yet.
                </p>
                <p className="text-xs text-black/60 dark:text-white/60 max-w-md mx-auto leading-relaxed">
                  Distill the loaded page materials and your Salon debate into structured
                  Attraction &amp; Curiosity JSON vectors ready to seed your next Continuum edition.
                </p>
                <button
                  type="button"
                  onClick={() => void handleSynthesize()}
                  disabled={isSynthesizing}
                  className="px-5 py-2.5 rounded-full bg-[#5C3A52] text-[#FAF8F5] font-mono text-[10px] uppercase tracking-[0.16em] inline-flex items-center gap-2 hover:bg-[#492C41] transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isSynthesizing ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <Sparkles size={13} />
                  )}
                  <span>Distill Vectors Now</span>
                </button>
              </div>
            ) : (
              <>
                {/* Format Toggle + Re-Synthesize */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-black/8 dark:border-white/10">
                  <div className="inline-flex items-center rounded-full p-1 bg-black/[0.05] dark:bg-white/[0.06] border border-black/8 dark:border-white/10">
                    <button
                      type="button"
                      onClick={() => setVectorFormat('summary')}
                      data-testid="ao-format-summary"
                      className={`px-3 py-1 rounded-full font-mono text-[9.5px] uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                        vectorFormat === 'summary'
                          ? 'bg-[#141413] text-[#FAF8F5] dark:bg-[#F4F0E8] dark:text-[#141413] font-semibold'
                          : 'text-black/60 dark:text-white/60'
                      }`}
                    >
                      <FileText size={11} />
                      <span>Summary</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setVectorFormat('json')}
                      data-testid="ao-format-json"
                      className={`px-3 py-1 rounded-full font-mono text-[9.5px] uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                        vectorFormat === 'json'
                          ? 'bg-[#141413] text-[#FAF8F5] dark:bg-[#F4F0E8] dark:text-[#141413] font-semibold'
                          : 'text-black/60 dark:text-white/60'
                      }`}
                    >
                      <Code2 size={11} />
                      <span>JSON Packet</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleSynthesize()}
                    disabled={isSynthesizing}
                    className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-black/55 dark:text-white/55 hover:text-black dark:hover:text-white inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
                  >
                    <RefreshCw size={11} className={isSynthesizing ? 'animate-spin' : ''} />
                    <span>Refresh Synthesis</span>
                  </button>
                </div>

                {vectorFormat === 'summary' ? (
                  <div className="space-y-4">
                    {/* Aesthetic Tension & Summary */}
                    <section className="rounded-2xl bg-white dark:bg-[#1C1B19] border border-black/10 dark:border-white/10 p-4 sm:p-5 space-y-2">
                      <div className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#5C3A52] dark:text-[#D5AECA]">
                        Core Aesthetic Tension
                      </div>
                      <h3 className="font-serif italic text-xl leading-snug text-[#141413] dark:text-[#F4F0E8]">
                        {currentSynthesis.aestheticTension}
                      </h3>
                      <p className="text-[13.5px] leading-relaxed text-black/75 dark:text-white/80">
                        {currentSynthesis.summary}
                      </p>
                    </section>

                    {/* Archivist Anchor vs Oracle Trajectory */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="rounded-2xl bg-white dark:bg-[#1C1B19] border border-black/10 dark:border-white/10 p-4 space-y-1.5">
                        <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-black/50 dark:text-white/50">
                          Archivist Anchor
                        </div>
                        <p className="text-xs leading-relaxed text-black/80 dark:text-white/80">
                          {currentSynthesis.archivistAnchor}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-[#F5EEF3] dark:bg-[#231921] border border-[#5C3A52]/20 dark:border-[#D5AECA]/20 p-4 space-y-1.5">
                        <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#5C3A52] dark:text-[#D5AECA]">
                          Oracle Unique Contrast
                        </div>
                        <p className="text-xs leading-relaxed text-black/85 dark:text-white/85">
                          {currentSynthesis.uniqueContrast || currentSynthesis.oracleTrajectory}
                        </p>
                      </div>
                    </div>

                    {/* Attraction Vectors */}
                    {currentSynthesis.attractionVectors.length > 0 && (
                      <section className="space-y-2.5">
                        <div className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-black/50 dark:text-white/50">
                          Attraction Vectors ({currentSynthesis.attractionVectors.length})
                        </div>
                        <div className="space-y-2.5">
                          {currentSynthesis.attractionVectors.map((vec, idx) => (
                            <div
                              key={`${vec.label}-${idx}`}
                              className="rounded-2xl bg-white dark:bg-[#1C1B19] border border-black/10 dark:border-white/10 p-4 space-y-1.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-serif italic text-[15px] text-[#141413] dark:text-[#F4F0E8]">
                                  {vec.label}
                                </span>
                                <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#5C3A52] dark:text-[#D5AECA] tabular-nums">
                                  {vec.dimension} · {Math.round(vec.intensity * 100)}%
                                </span>
                              </div>
                              <div className="h-1.5 w-full rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-[#5C3A52] dark:bg-[#D5AECA]"
                                  style={{
                                    width: `${Math.max(8, Math.round(vec.intensity * 100))}%`,
                                  }}
                                />
                              </div>
                              <p className="text-[11.5px] text-black/65 dark:text-white/70 leading-relaxed">
                                <strong className="font-mono text-[9px] uppercase tracking-[0.12em] mr-1">
                                  Evidence:
                                </strong>
                                {vec.evidence}
                              </p>
                              <p className="text-[11.5px] text-black/80 dark:text-white/85 leading-relaxed">
                                <strong className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#5C3A52] dark:text-[#D5AECA] mr-1">
                                  Pull:
                                </strong>
                                {vec.trajectory}
                              </p>
                            </div>
                          ))}
                        </div>
                      </section>
                    )}

                    {/* Curiosity Points */}
                    {currentSynthesis.curiosityPoints.length > 0 && (
                      <section className="space-y-2.5">
                        <div className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-black/50 dark:text-white/50">
                          Curiosity Points
                        </div>
                        <div className="space-y-2">
                          {currentSynthesis.curiosityPoints.map((cp, idx) => (
                            <div
                              key={`${cp.question}-${idx}`}
                              className="rounded-2xl bg-white dark:bg-[#1C1B19] border border-black/10 dark:border-white/10 p-4 space-y-1"
                            >
                              <p className="font-serif italic text-[14.5px] text-[#141413] dark:text-[#F4F0E8]">
                                {cp.question}
                              </p>
                              <div className="font-mono text-[9px] uppercase tracking-[0.13em] text-black/45 dark:text-white/50">
                                Grounded in: {cp.referencedMaterial}
                              </div>
                              <p className="text-[11.5px] text-black/75 dark:text-white/75 pt-0.5">
                                {cp.continuumSeed}
                              </p>
                            </div>
                          ))}
                        </div>
                      </section>
                    )}

                    {/* Audience / Cultural Signal */}
                    {currentSynthesis.audienceSignal && (
                      <section className="rounded-2xl bg-[#F4F0E8]/90 dark:bg-[#1C1B19] border border-black/10 dark:border-white/10 p-4 space-y-1.5">
                        <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-black/50 dark:text-white/50">
                          Cultural Resonance &amp; Audience Signal
                        </div>
                        <p className="text-xs text-[#141413] dark:text-[#F4F0E8] font-medium">
                          {currentSynthesis.audienceSignal.culturalArchetype}
                        </p>
                        <p className="text-[11.5px] text-black/70 dark:text-white/70 leading-relaxed">
                          {currentSynthesis.audienceSignal.consumerResonance} · Microtrend Anchor:{' '}
                          {currentSynthesis.audienceSignal.microtrendAnchor}
                        </p>
                      </section>
                    )}

                    {/* Continuum Seed */}
                    <section className="rounded-2xl bg-[#F5EEF3] dark:bg-[#231921] border border-[#5C3A52]/25 p-4 sm:p-5 space-y-1.5">
                      <div className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#5C3A52] dark:text-[#D5AECA]">
                        Next Continuum Seed Prompt
                      </div>
                      <p className="font-serif italic text-[15px] leading-relaxed text-[#141413] dark:text-[#F4F0E8]">
                        “{currentSynthesis.suggestedContinuumPrompt}”
                      </p>
                    </section>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <pre
                      data-testid="ao-json-preview"
                      className="rounded-2xl bg-[#111110] text-[#E6E2D8] border border-black/15 dark:border-white/12 p-4 text-[11px] font-mono leading-relaxed overflow-x-auto max-h-[380px] whitespace-pre-wrap break-words"
                    >
                      {synthesisJson}
                    </pre>
                  </div>
                )}

                {/* Action Footer for Continuum Packet */}
                <div className="pt-4 border-t border-black/8 dark:border-white/10 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyJson()}
                      data-testid="ao-copy-json-btn"
                      className="px-3.5 py-2 rounded-full border border-black/14 dark:border-white/16 bg-white/80 dark:bg-white/[0.05] font-mono text-[9.5px] uppercase tracking-[0.14em] inline-flex items-center gap-1.5 hover:border-black dark:hover:border-white transition-colors cursor-pointer"
                    >
                      {copiedJson ? <Check size={12} /> : <Copy size={12} />}
                      <span>{copiedJson ? 'Copied JSON' : 'Copy JSON'}</span>
                    </button>

                    {!standaloneMode && onSaveSynthesisToEdition && (
                      <button
                        type="button"
                        onClick={handleSaveToEdition}
                        data-testid="ao-save-edition-btn"
                        className="px-3.5 py-2 rounded-full border border-black/14 dark:border-white/16 bg-white/80 dark:bg-white/[0.05] font-mono text-[9.5px] uppercase tracking-[0.14em] inline-flex items-center gap-1.5 hover:border-black dark:hover:border-white transition-colors cursor-pointer"
                      >
                        <BookmarkCheck size={12} />
                        <span>
                          {savedSynthesisId === currentSynthesis.id
                            ? 'Saved to Edition'
                            : 'Save to Edition'}
                        </span>
                      </button>
                    )}
                  </div>

                  {onFeedToContinuum && (
                    <button
                      type="button"
                      onClick={handleFeedContinuum}
                      data-testid="ao-feed-continuum-btn"
                      className="px-4 py-2.5 rounded-full bg-[#141413] text-[#FAF8F5] dark:bg-[#F4F0E8] dark:text-[#141413] font-mono text-[9.5px] font-semibold uppercase tracking-[0.15em] inline-flex items-center gap-2 hover:opacity-90 transition-opacity cursor-pointer shadow-xs"
                    >
                      <GitBranch size={12} />
                      <span>Feed to Continuum</span>
                      <ArrowRight size={12} />
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Globe,
  Loader2,
  Mic,
  MicOff,
  Radio,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useLiveTranslation } from '../contexts/LiveTranslationContext';
import {
  computeGaplessSchedule,
  computeRmsLevel,
  float32ToPcm16Base64,
  getTranslationLanguage,
  pcm16Base64ToFloat32,
  resampleFloat32Linear,
} from '../utils/liveTranslation';
import { readIsolatedGeminiByokKey } from '../services/geminiService';
import { requestRealtimeWsTicket } from '../services/wsTicketClient';

type VoiceConnectionStatus = 'idle' | 'connecting' | 'live' | 'error';

export const LiveTranslationModal: React.FC = () => {
  const {
    targetLanguage,
    languageMeta,
    supportedLanguages,
    isTranslating,
    translatedNodeCount,
    translationError,
    setTargetLanguage,
    restoreOriginalLanguage,
    retranslateCurrentView,
    isModalOpen,
    modalTab,
    closeTranslationModal,
    setModalTab,
  } = useLiveTranslation();

  // Tab 01: App Translation search
  const [searchQuery, setSearchQuery] = useState('');

  // Tab 02: Real-Time Speech-to-Speech Translation (gemini-4-live-translate)
  const [voiceTargetLang, setVoiceTargetLang] = useState<string>(() =>
    targetLanguage !== 'en' ? targetLanguage : 'es'
  );
  const [voiceStatus, setVoiceStatus] = useState<VoiceConnectionStatus>('idle');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [isPlaybackMuted, setIsPlaybackMuted] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [inputTranscript, setInputTranscript] = useState('');
  const [outputTranscript, setOutputTranscript] = useState('');
  const [copiedTranscript, setCopiedTranscript] = useState(false);

  // Refs for WebSocket & Web Audio pipelines (strictly refs inside audio callbacks, never stale state)
  const wsRef = useRef<WebSocket | null>(null);
  const sessionAttemptRef = useRef(0);
  const isStreamingRef = useRef(false);
  const isPlaybackMutedRef = useRef(false);
  const micStreamRef = useRef<MediaStream | null>(null);
  const captureCtxRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const silentGainRef = useRef<GainNode | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const playbackCtxRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  useEffect(() => {
    isPlaybackMutedRef.current = isPlaybackMuted;
  }, [isPlaybackMuted]);

  // Keep voice target synced when user switches app language to a non-English language while idle
  useEffect(() => {
    if (targetLanguage !== 'en' && voiceStatus === 'idle') {
      setVoiceTargetLang(targetLanguage);
    }
  }, [targetLanguage, voiceStatus]);

  const stopScheduledPlayback = useCallback(() => {
    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
        src.disconnect();
      } catch {}
    });
    activeSourcesRef.current.clear();
    nextStartTimeRef.current = 0;
  }, []);

  const stopLiveVoiceSession = useCallback(
    (options?: { preserveError?: boolean }) => {
      sessionAttemptRef.current += 1;
      isStreamingRef.current = false;
      setMicLevel(0);

      if (processorRef.current) {
        try {
          processorRef.current.disconnect();
          processorRef.current.onaudioprocess = null;
        } catch {}
        processorRef.current = null;
      }

      if (sourceNodeRef.current) {
        try {
          sourceNodeRef.current.disconnect();
        } catch {}
        sourceNodeRef.current = null;
      }

      if (silentGainRef.current) {
        try {
          silentGainRef.current.disconnect();
        } catch {}
        silentGainRef.current = null;
      }

      if (captureCtxRef.current) {
        try {
          void captureCtxRef.current.close();
        } catch {}
        captureCtxRef.current = null;
      }

      if (micStreamRef.current) {
        micStreamRef.current.getTracks().forEach((t) => {
          try {
            t.stop();
          } catch {}
        });
        micStreamRef.current = null;
      }

      stopScheduledPlayback();

      if (playbackCtxRef.current) {
        try {
          void playbackCtxRef.current.close();
        } catch {}
        playbackCtxRef.current = null;
      }

      if (wsRef.current) {
        try {
          wsRef.current.onopen = null;
          wsRef.current.onmessage = null;
          wsRef.current.onerror = null;
          wsRef.current.onclose = null;
          if (
            wsRef.current.readyState === WebSocket.OPEN ||
            wsRef.current.readyState === WebSocket.CONNECTING
          ) {
            wsRef.current.close();
          }
        } catch {}
        wsRef.current = null;
      }

      setVoiceStatus(options?.preserveError ? 'error' : 'idle');
    },
    [stopScheduledPlayback]
  );

  // Clean up live audio session on unmount or modal close
  useEffect(() => {
    if (!isModalOpen) {
      stopLiveVoiceSession();
    }
  }, [isModalOpen, stopLiveVoiceSession]);

  useEffect(() => {
    return () => {
      stopLiveVoiceSession();
    };
  }, [stopLiveVoiceSession]);

  // Escape key closes modal
  useEffect(() => {
    if (!isModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeTranslationModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isModalOpen, closeTranslationModal]);

  const schedulePcm24kAudio = useCallback((base64Pcm: string) => {
    if (isPlaybackMutedRef.current) return;
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;

    if (!playbackCtxRef.current || playbackCtxRef.current.state === 'closed') {
      playbackCtxRef.current = new AudioCtx({ sampleRate: 24000 });
      nextStartTimeRef.current = 0;
    }

    const ctx = playbackCtxRef.current;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const float32 = pcm16Base64ToFloat32(base64Pcm);
    if (float32.length === 0) return;

    const audioBuffer = ctx.createBuffer(1, float32.length, 24000);
    audioBuffer.copyToChannel(float32, 0);

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);

    const { startAt, nextStartTime } = computeGaplessSchedule(
      ctx.currentTime,
      nextStartTimeRef.current,
      audioBuffer.duration
    );
    nextStartTimeRef.current = nextStartTime;

    activeSourcesRef.current.add(source);
    source.onended = () => {
      activeSourcesRef.current.delete(source);
    };
    source.start(startAt);
  }, []);

  const startLiveVoiceSession = useCallback(
    async (langOverride?: string) => {
      const targetLang = langOverride || voiceTargetLang;
      stopLiveVoiceSession();
      const attemptId = sessionAttemptRef.current;
      setVoiceError(null);
      setVoiceStatus('connecting');

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setVoiceStatus('error');
        setVoiceError('Microphone capture is unavailable in this browser environment.');
        return;
      }

      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioCtx) {
          throw new Error('Web Audio API is unavailable in this browser.');
        }

        // Request microphone inside user click gesture
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        if (sessionAttemptRef.current !== attemptId) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        micStreamRef.current = stream;

        // Initialize & resume BOTH 16kHz capture and 24kHz playback AudioContexts inside user gesture
        // so Safari / iOS / mobile Chromium never suspend onaudioprocess or audio output.
        const playbackCtx = new AudioCtx({ sampleRate: 24000 });
        playbackCtxRef.current = playbackCtx;
        nextStartTimeRef.current = 0;
        if (playbackCtx.state === 'suspended') {
          void playbackCtx.resume().catch(() => {});
        }

        const captureCtx = new AudioCtx({ sampleRate: 16000 });
        captureCtxRef.current = captureCtx;
        if (captureCtx.state === 'suspended') {
          void captureCtx.resume().catch(() => {});
        }

        // Obtain a short-lived, single-use server-issued WS ticket (zero secrets in URL)
        const { ticket } = await requestRealtimeWsTicket({
          targetPath: '/live-translate',
          targetLang,
        });
        if (sessionAttemptRef.current !== attemptId) {
          return;
        }

        // Connect to server-side /live-translate WebSocket bridge using opaque single-use ticket
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const params = new URLSearchParams({ lang: targetLang, ticket });
        const wsUrl = `${protocol}//${window.location.host}/live-translate?${params.toString()}`;
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        const beginMicCapture = () => {
          if (
            sessionAttemptRef.current !== attemptId ||
            wsRef.current !== ws ||
            isStreamingRef.current
          ) {
            return;
          }
          isStreamingRef.current = true;
          setVoiceStatus('live');

          const activeCaptureCtx = captureCtxRef.current;
          const activeStream = micStreamRef.current;
          if (!activeCaptureCtx || !activeStream || activeCaptureCtx.state === 'closed') {
            return;
          }
          if (activeCaptureCtx.state === 'suspended') {
            void activeCaptureCtx.resume().catch(() => {});
          }
          if (playbackCtxRef.current?.state === 'suspended') {
            void playbackCtxRef.current.resume().catch(() => {});
          }

          const sourceNode = activeCaptureCtx.createMediaStreamSource(activeStream);
          const processor = activeCaptureCtx.createScriptProcessor(4096, 1, 1);
          // Zero-gain sink prevents mic feedback while keeping onaudioprocess active
          const silentGain = activeCaptureCtx.createGain();
          silentGain.gain.value = 0;

          sourceNodeRef.current = sourceNode;
          processorRef.current = processor;
          silentGainRef.current = silentGain;

          processor.onaudioprocess = (event) => {
            if (
              !isStreamingRef.current ||
              !wsRef.current ||
              wsRef.current.readyState !== WebSocket.OPEN
            ) {
              return;
            }
            const inputData = event.inputBuffer.getChannelData(0);
            setMicLevel(computeRmsLevel(inputData));

            // Resample linearly if browser ignored requested 16kHz AudioContext sampleRate
            const pcm16kFloat =
              Math.abs(activeCaptureCtx.sampleRate - 16000) > 1
                ? resampleFloat32Linear(inputData, activeCaptureCtx.sampleRate, 16000)
                : inputData;

            const base64Pcm = float32ToPcm16Base64(pcm16kFloat);
            try {
              wsRef.current.send(JSON.stringify({ audio: base64Pcm }));
            } catch {}
          };

          sourceNode.connect(processor);
          processor.connect(silentGain);
          silentGain.connect(activeCaptureCtx.destination);
        };

        ws.onopen = () => {
          if (wsRef.current !== ws || sessionAttemptRef.current !== attemptId) return;
          // Wait for server `{ status: 'connected' }` confirming upstream Gemini Live handshake
          setVoiceStatus('connecting');
        };

        ws.onmessage = (event) => {
          if (wsRef.current !== ws || sessionAttemptRef.current !== attemptId) return;
          try {
            const payload = JSON.parse(event.data);
            if (payload.error) {
              setVoiceError(String(payload.error));
              stopLiveVoiceSession({ preserveError: true });
              return;
            }
            if (payload.status === 'connected') {
              beginMicCapture();
              return;
            }
            if (payload.status === 'closed') {
              stopLiveVoiceSession();
              return;
            }
            if (payload.interrupted) {
              stopScheduledPlayback();
            }
            if (typeof payload.inputTranscript === 'string' && payload.inputTranscript) {
              setInputTranscript((prev) => `${prev}${payload.inputTranscript}`);
            }
            if (typeof payload.outputTranscript === 'string' && payload.outputTranscript) {
              setOutputTranscript((prev) => `${prev}${payload.outputTranscript}`);
            }
            if (typeof payload.audio === 'string' && payload.audio) {
              schedulePcm24kAudio(payload.audio);
            }
          } catch {}
        };

        ws.onerror = () => {
          if (wsRef.current !== ws || sessionAttemptRef.current !== attemptId) return;
          setVoiceError('Live translation connection interrupted. Please try again.');
          stopLiveVoiceSession({ preserveError: true });
        };

        ws.onclose = () => {
          if (wsRef.current !== ws || sessionAttemptRef.current !== attemptId) return;
          if (isStreamingRef.current) {
            stopLiveVoiceSession();
          } else {
            setVoiceError(
              (prev) =>
                prev ||
                'Unable to establish live speech translation session. Please try again.'
            );
            stopLiveVoiceSession({ preserveError: true });
          }
        };
      } catch (err: any) {
        if (sessionAttemptRef.current !== attemptId) return;
        setVoiceError(
          err?.name === 'NotAllowedError'
            ? 'Microphone permission was denied. Allow microphone access to use Live Voice Translation.'
            : err?.message || 'Unable to start live speech translation.'
        );
        stopLiveVoiceSession({ preserveError: true });
      }
    },
    [voiceTargetLang, stopLiveVoiceSession, stopScheduledPlayback, schedulePcm24kAudio]
  );

  const filteredLanguages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return supportedLanguages;
    return supportedLanguages.filter(
      (lang) =>
        lang.name.toLowerCase().includes(q) ||
        lang.nativeName.toLowerCase().includes(q) ||
        lang.code.toLowerCase().includes(q) ||
        lang.regionLabel.toLowerCase().includes(q)
    );
  }, [supportedLanguages, searchQuery]);

  const voiceTargetMeta = useMemo(
    () => getTranslationLanguage(voiceTargetLang),
    [voiceTargetLang]
  );

  const handleCopyTranscripts = async () => {
    const combined = [
      inputTranscript.trim() ? `Original:\n${inputTranscript.trim()}` : '',
      outputTranscript.trim()
        ? `${voiceTargetMeta.name} (${voiceTargetMeta.nativeName}):\n${outputTranscript.trim()}`
        : '',
    ]
      .filter(Boolean)
      .join('\n\n');
    if (!combined) return;
    try {
      await navigator.clipboard.writeText(combined);
      setCopiedTranscript(true);
      window.setTimeout(() => setCopiedTranscript(false), 1800);
    } catch {}
  };

  if (!isModalOpen) return null;

  return (
    <div
      data-testid="live-translation-modal"
      data-no-translate="true"
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/55 backdrop-blur-xs p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Live Translation"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeTranslationModal();
      }}
    >
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col bg-[#FAF8F5] text-[#141413] border border-[#141413]/20 shadow-2xl overflow-hidden">
        {/* Museum-Editorial Header */}
        <div className="px-5 sm:px-7 py-4 border-b border-[#D8D3CA] flex items-center justify-between gap-4 bg-[#F4F0E8]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 font-mono text-[9.5px] uppercase tracking-[0.22em] text-[#0D7A53]">
              <Globe size={12} />
              <span>App-Wide &amp; Real-Time Speech Translation</span>
            </div>
            <h2 className="font-serif italic text-2xl sm:text-[26px] text-[#141413] leading-tight mt-0.5">
              Live Translation
            </h2>
          </div>

          <button
            type="button"
            onClick={closeTranslationModal}
            aria-label="Close Live Translation"
            className="w-9 h-9 border border-[#D8D3CA] bg-white text-[#141413] hover:border-[#141413] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X size={15} />
          </button>
        </div>

        {/* Two-Tab Navigation Strip */}
        <div className="px-5 sm:px-7 pt-3 border-b border-[#D8D3CA] bg-[#FAF8F5] flex items-center gap-6">
          <button
            type="button"
            data-testid="live-translate-tab-app"
            onClick={() => setModalTab('app')}
            className={`pb-3 font-mono text-[10.5px] uppercase tracking-[0.18em] border-b-2 transition-colors cursor-pointer flex items-center gap-2 ${
              modalTab === 'app'
                ? 'border-[#0D7A53] text-[#141413] font-semibold'
                : 'border-transparent text-[#6E6A63] hover:text-[#141413]'
            }`}
          >
            <Globe size={13} />
            <span>01 · App Language ({languageMeta.code.toUpperCase()})</span>
          </button>

          <button
            type="button"
            data-testid="live-translate-tab-voice"
            onClick={() => setModalTab('voice')}
            className={`pb-3 font-mono text-[10.5px] uppercase tracking-[0.18em] border-b-2 transition-colors cursor-pointer flex items-center gap-2 ${
              modalTab === 'voice'
                ? 'border-[#0D7A53] text-[#141413] font-semibold'
                : 'border-transparent text-[#6E6A63] hover:text-[#141413]'
            }`}
          >
            <Radio size={13} className={voiceStatus === 'live' ? 'text-[#0D7A53] animate-pulse' : ''} />
            <span>02 · Live Voice Interpreter</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-5 space-y-5">
          {modalTab === 'app' ? (
            <>
              {/* Active Translation Status Bar */}
              <div className="p-4 border border-[#D8D3CA] bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#6E6A63]">
                    Active Interface &amp; Zine Language
                  </div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="font-serif text-xl text-[#141413]">
                      {languageMeta.nativeName}
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#0D7A53]">
                      {languageMeta.name} · {languageMeta.code.toUpperCase()}
                    </span>
                    {isTranslating && (
                      <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-[#0D7A53]">
                        <Loader2 size={11} className="animate-spin" />
                        Translating view…
                      </span>
                    )}
                    {!isTranslating && targetLanguage !== 'en' && translatedNodeCount > 0 && (
                      <span className="font-mono text-[10px] text-[#6E6A63]">
                        · {translatedNodeCount} elements live
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#524E48]">
                    Translates chambers, menus, and zines live as you browse — and automatically adapts Zine Read Aloud narration.
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {targetLanguage !== 'en' && (
                    <>
                      <button
                        type="button"
                        onClick={retranslateCurrentView}
                        disabled={isTranslating}
                        className="px-3 py-2 border border-[#D8D3CA] bg-[#FAF8F5] hover:border-[#141413] font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        title="Refresh translation for current view"
                      >
                        <RefreshCw size={11} className={isTranslating ? 'animate-spin' : ''} />
                        <span>Refresh</span>
                      </button>
                      <button
                        type="button"
                        data-testid="restore-english-btn"
                        onClick={restoreOriginalLanguage}
                        className="px-3.5 py-2 bg-[#141413] text-white hover:opacity-90 font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw size={11} />
                        <span>Original (EN)</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {translationError && (
                <div className="p-3 border border-red-300 bg-red-50 text-red-900 text-xs font-mono">
                  {translationError}
                </div>
              )}

              {/* Search Input */}
              <div className="relative">
                <Search
                  size={14}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6E6A63]"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search 22 languages (e.g. Español, Français, 日本語, العربية, 한국어)…"
                  className="w-full pl-9 pr-4 py-2.5 bg-white border border-[#D8D3CA] focus:border-[#0D7A53] focus:outline-none text-sm text-[#141413]"
                />
              </div>

              {/* Language Grid */}
              <div
                data-testid="translation-language-grid"
                className="grid grid-cols-2 sm:grid-cols-3 gap-2.5"
              >
                {filteredLanguages.map((lang) => {
                  const isActive = lang.code === targetLanguage;
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      data-testid={`lang-option-${lang.code}`}
                      onClick={() => setTargetLanguage(lang.code)}
                      className={`p-3 text-left border transition-colors cursor-pointer flex items-start justify-between gap-2 ${
                        isActive
                          ? 'border-[#0D7A53] bg-[#E6F7F0]/70 text-[#141413]'
                          : 'border-[#D8D3CA] bg-white hover:border-[#141413] text-[#141413]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-serif text-base leading-snug truncate">
                          {lang.nativeName}
                        </div>
                        <div className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#6E6A63] truncate">
                          {lang.name}
                        </div>
                      </div>
                      <span
                        className={`font-mono text-[9px] uppercase tracking-wider shrink-0 mt-0.5 ${
                          isActive ? 'text-[#0D7A53] font-semibold' : 'text-[#8C877E]'
                        }`}
                      >
                        {isActive ? <Check size={13} /> : lang.code}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            /* Tab 02: Live Speech-to-Speech Interpreter */
            <div className="space-y-5" data-testid="live-voice-interpreter-panel">
              <div className="p-4 border border-[#D8D3CA] bg-white space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#0D7A53]">
                      Simultaneous Speech-to-Speech Translation
                    </div>
                    <p className="text-xs text-[#524E48] mt-1">
                      Speak naturally in any language — Mimi streams real-time translated audio and synchronized transcripts in your chosen target language.
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <label
                      htmlFor="voice-target-language"
                      className="font-mono text-[9.5px] uppercase tracking-wider text-[#6E6A63]"
                    >
                      Translate to
                    </label>
                    <select
                      id="voice-target-language"
                      data-testid="voice-target-lang-select"
                      value={voiceTargetLang}
                      onChange={(e) => {
                        const nextLang = e.target.value;
                        setVoiceTargetLang(nextLang);
                        if (voiceStatus === 'live' || voiceStatus === 'connecting') {
                          void startLiveVoiceSession(nextLang);
                        }
                      }}
                      className="px-3 py-2 border border-[#D8D3CA] bg-[#FAF8F5] text-xs font-mono text-[#141413] focus:border-[#0D7A53] focus:outline-none cursor-pointer"
                    >
                      {supportedLanguages.map((lang) => (
                        <option key={lang.code} value={lang.code}>
                          {lang.nativeName} ({lang.name})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Live Controls & Mic Level Bar */}
                <div className="pt-3 border-t border-[#ECE7DF] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    {voiceStatus === 'live' || voiceStatus === 'connecting' ? (
                      <button
                        type="button"
                        data-testid="voice-translate-stop-btn"
                        onClick={() => stopLiveVoiceSession()}
                        className="px-5 py-2.5 bg-[#8E2A2A] text-white hover:opacity-95 font-mono text-[10.5px] uppercase tracking-[0.16em] flex items-center gap-2 cursor-pointer"
                      >
                        <MicOff size={14} />
                        <span>
                          {voiceStatus === 'connecting' ? 'Connecting…' : 'Stop Interpreter'}
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        data-testid="voice-translate-start-btn"
                        onClick={() => void startLiveVoiceSession()}
                        className="px-5 py-2.5 bg-[#0D7A53] text-white hover:opacity-95 font-mono text-[10.5px] uppercase tracking-[0.16em] flex items-center gap-2 cursor-pointer"
                      >
                        <Mic size={14} />
                        <span>Start Live Voice Translation</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setIsPlaybackMuted((prev) => !prev)}
                      className="px-3 py-2.5 border border-[#D8D3CA] bg-[#FAF8F5] hover:border-[#141413] font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                      title={isPlaybackMuted ? 'Unmute translated audio' : 'Mute translated audio'}
                    >
                      {isPlaybackMuted ? <VolumeX size={13} /> : <Volume2 size={13} />}
                      <span>{isPlaybackMuted ? 'Muted' : 'Audio On'}</span>
                    </button>
                  </div>

                  {/* Live Input Level Meter */}
                  <div className="flex items-center gap-2.5 min-w-[160px]">
                    <span className="font-mono text-[9.5px] uppercase tracking-wider text-[#6E6A63]">
                      {voiceStatus === 'live'
                        ? 'Live 16kHz'
                        : voiceStatus === 'connecting'
                        ? 'Linking…'
                        : 'Standby'}
                    </span>
                    <div className="w-24 h-2 bg-[#ECE7DF] overflow-hidden">
                      <div
                        className="h-full bg-[#0D7A53] transition-[width] duration-75"
                        style={{ width: `${Math.round(micLevel * 100)}%` }}
                      />
                    </div>
                  </div>
                </div>

                {voiceError && (
                  <div className="p-3 border border-red-300 bg-red-50 text-red-900 text-xs font-mono">
                    {voiceError}
                  </div>
                )}
              </div>

              {/* Dual-Column Live Transcripts */}
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="border border-[#D8D3CA] bg-white p-4 flex flex-col min-h-[190px]">
                  <div className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#6E6A63] pb-2 border-b border-[#ECE7DF]">
                    Spoken Input (Auto-Detected)
                  </div>
                  <div className="flex-1 pt-3 text-sm text-[#262523] leading-relaxed whitespace-pre-wrap">
                    {inputTranscript || (
                      <span className="italic text-[#8C877E]">
                        Start the interpreter and speak to see live transcription here…
                      </span>
                    )}
                  </div>
                </div>

                <div
                  className="border border-[#0D7A53]/40 bg-white p-4 flex flex-col min-h-[190px]"
                  dir={voiceTargetMeta.rtl ? 'rtl' : 'ltr'}
                >
                  <div className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#0D7A53] pb-2 border-b border-[#ECE7DF]">
                    Translated Output · {voiceTargetMeta.nativeName}
                  </div>
                  <div className="flex-1 pt-3 font-serif text-base text-[#141413] leading-relaxed whitespace-pre-wrap">
                    {outputTranscript || (
                      <span className="italic font-sans text-sm text-[#8C877E]">
                        Simultaneous translated speech &amp; transcript will stream here…
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Transcript Actions */}
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={handleCopyTranscripts}
                  disabled={!inputTranscript && !outputTranscript}
                  className="px-3.5 py-2 border border-[#D8D3CA] bg-white hover:border-[#141413] font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  {copiedTranscript ? <Check size={12} className="text-[#0D7A53]" /> : <Copy size={12} />}
                  <span>{copiedTranscript ? 'Copied' : 'Copy Transcript'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInputTranscript('');
                    setOutputTranscript('');
                  }}
                  disabled={!inputTranscript && !outputTranscript}
                  className="px-3.5 py-2 border border-[#D8D3CA] bg-white hover:border-[#141413] font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <Trash2 size={12} />
                  <span>Clear</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

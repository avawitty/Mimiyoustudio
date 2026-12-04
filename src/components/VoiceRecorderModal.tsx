import React, { useState, useEffect, useRef } from 'react';
import { Mic, Square, Play, Pause, Check, X, Loader2, RefreshCw, ShieldCheck, Sparkles } from 'lucide-react';
import { readIsolatedGeminiByokKey, transcribeAudioWithProvenance } from '../services/geminiService';
import { hasSignedInFirebaseSession } from '../services/commerceClient';
import { useOptionalUser } from '../contexts/UserContext';
import { globalAudioSession } from '../utils/audioSessionController';
import { ScribeTranscriptProvenance } from '../types';

export interface VoiceRecorderConfirmedAudio {
  url: string;
  data: string;
  mimeType: string;
}

interface VoiceRecorderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmTranscript: (
    transcript: string,
    audioItem?: VoiceRecorderConfirmedAudio,
    provenance?: ScribeTranscriptProvenance
  ) => void;
}

const MODAL_SOURCE_ID = 'voice_recorder_modal';

export const VoiceRecorderModal: React.FC<VoiceRecorderModalProps> = ({
  isOpen,
  onClose,
  onConfirmTranscript,
}) => {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioBase64, setAudioBase64] = useState<string | null>(null);
  const [audioMimeType, setAudioMimeType] = useState<string>('audio/webm');
  const [isPlaying, setIsPlaying] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);

  // Separate raw model transcription from creator-edited text (Update 105)
  const [transcriptionMode, setTranscriptionMode] = useState<'verbatim' | 'editorial'>('verbatim');
  const [translateToLanguage, setTranslateToLanguage] = useState<string>('');
  const [rawModelTranscript, setRawModelTranscript] = useState<string>('');
  const [transcriptModel, setTranscriptModel] = useState<string | undefined>(undefined);
  const [transcriptionStatus, setTranscriptionStatus] = useState<
    'untranscribed' | 'verified_model' | 'unavailable'
  >('untranscribed');
  const [transcript, setTranscript] = useState('');

  const userCtx = useOptionalUser();
  const hasTranscriptionAuth = Boolean(
    userCtx?.user || hasSignedInFirebaseSession() || readIsolatedGeminiByokKey()
  );

  // Explicit Scribe consent & audio retention boundary
  const [consentToScribe, setConsentToScribe] = useState(true);
  const [retainAudioAsset, setRetainAudioAsset] = useState(true);
  const [autoTranscribe, setAutoTranscribe] = useState<boolean>(() => hasTranscriptionAuth);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [transcriptionNotice, setTranscriptionNotice] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const playbackAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const captureGenerationRef = useRef<number>(0);

  const stopMediaStreamTracks = () => {
    if (streamRef.current) {
      try {
        streamRef.current.getTracks().forEach((track) => {
          try {
            track.stop();
          } catch {}
        });
      } catch {}
      streamRef.current = null;
    }
  };

  const stopPlayback = () => {
    if (playbackAudioRef.current) {
      try {
        playbackAudioRef.current.pause();
        playbackAudioRef.current.onended = null;
      } catch {}
      playbackAudioRef.current = null;
    }
    setIsPlaying(false);
  };

  const handleReset = () => {
    captureGenerationRef.current += 1;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.onstop = null;
        mediaRecorderRef.current.stop();
      } catch {}
    }
    mediaRecorderRef.current = null;
    stopMediaStreamTracks();
    stopPlayback();

    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }

    globalAudioSession.releaseExternalLock(MODAL_SOURCE_ID);

    setIsRecording(false);
    setRecordingSeconds(0);
    setAudioBlob(null);
    setAudioUrl(null);
    setAudioBase64(null);
    setIsTranscribing(false);
    setRawModelTranscript('');
    setTranscriptModel(undefined);
    setTranscriptionStatus('untranscribed');
    setTranscript('');
    setErrorMessage(null);
    setTranscriptionNotice(null);
  };

  // Sync auto-transcribe default when modal opens or auth state upgrades
  useEffect(() => {
    if (isOpen) {
      setAutoTranscribe(hasTranscriptionAuth);
    }
  }, [isOpen, hasTranscriptionAuth]);

  // Cleanup on close and on unmount
  useEffect(() => {
    if (!isOpen) {
      handleReset();
    }
    return () => {
      handleReset();
    };
  }, [isOpen]);

  const runTranscriptionForCapture = async (
    base64Data: string,
    cleanMimeType: string,
    mode: 'verbatim' | 'editorial',
    generationToken: number,
    targetLanguage: string = translateToLanguage
  ) => {
    setIsTranscribing(true);
    setErrorMessage(null);
    setTranscriptionNotice(null);
    try {
      const result = await transcribeAudioWithProvenance(
        base64Data,
        cleanMimeType,
        mode,
        targetLanguage || undefined
      );
      if (captureGenerationRef.current !== generationToken) {
        return; // Ignore stale callback after close/retake
      }
      setRawModelTranscript(result.text);
      setTranscriptModel(result.model);
      setTranscriptionStatus('verified_model');
      setTranscript(result.text);
    } catch (err: any) {
      if (captureGenerationRef.current !== generationToken) {
        return;
      }
      console.warn('Transcription unavailable:', err);
      setTranscriptionStatus('unavailable');
      setTranscriptModel(undefined);
      const isAuthErr =
        err?.code === 'AUTH_REQUIRED' ||
        err?.statusCode === 401 ||
        /sign in|firebase id token|authentication/i.test(String(err?.message || ''));
      setTranscriptionNotice(
        isAuthErr
          ? 'Audio recorded locally. Sign in with Google (or add a Gemini API key in Settings) to run AI transcription — you can still type a note or insert the raw voice memo now.'
          : err?.message ||
              'Transcription service is currently unavailable. Your original audio recording is preserved and can still be attached.'
      );
    } finally {
      if (captureGenerationRef.current === generationToken) {
        setIsTranscribing(false);
      }
    }
  };

  const startRecording = async () => {
    if (isRecording) return;

    // Clean up any prior recording / playback before starting a retake
    handleReset();

    const acquired = globalAudioSession.acquireExternalLock(
      MODAL_SOURCE_ID,
      'voice_note',
      'app_media_recorder',
      'scribe'
    );
    if (!acquired) {
      setErrorMessage(
        globalAudioSession.getState().errorMessage ||
          'Another audio recording or dictation session is currently active.'
      );
      return;
    }

    const generationToken = ++captureGenerationRef.current;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (captureGenerationRef.current !== generationToken) {
        stream.getTracks().forEach((t) => t.stop());
        globalAudioSession.releaseExternalLock(MODAL_SOURCE_ID);
        return;
      }
      streamRef.current = stream;
      audioChunksRef.current = [];

      const mimeType =
        typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : 'audio/webm';
      const cleanMime = mimeType.split(';')[0];
      setAudioMimeType(cleanMime);

      const mediaRecorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        stopMediaStreamTracks();
        globalAudioSession.releaseExternalLock(MODAL_SOURCE_ID);
        mediaRecorderRef.current = null;

        if (captureGenerationRef.current !== generationToken) {
          return;
        }

        const fullBlob = new Blob(audioChunksRef.current, { type: mimeType });
        setAudioBlob(fullBlob);
        const url = URL.createObjectURL(fullBlob);
        audioUrlRef.current = url;
        setAudioUrl(url);

        const reader = new FileReader();
        reader.onloadend = async () => {
          if (captureGenerationRef.current !== generationToken) return;
          const result = (reader.result as string) || '';
          const base64Data = result.includes(',') ? result.split(',')[1] : result;
          setAudioBase64(base64Data);
          if (autoTranscribe) {
            await runTranscriptionForCapture(
              base64Data,
              cleanMime,
              transcriptionMode,
              generationToken,
              translateToLanguage
            );
          } else {
            setTranscriptionStatus('untranscribed');
            setTranscriptionNotice(
              hasTranscriptionAuth
                ? 'Audio recorded locally without AI transcription. You can attach the voice memo directly or run transcription below.'
                : 'Audio recorded locally. Sign in with Google (or add a Gemini API key in Settings) to transcribe with Gemini, or attach the audio memo directly.'
            );
          }
        };
        reader.readAsDataURL(fullBlob);
      };

      mediaRecorder.start(250);
      setIsRecording(true);
      setRecordingSeconds(0);

      timerIntervalRef.current = setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err: any) {
      stopMediaStreamTracks();
      globalAudioSession.releaseExternalLock(MODAL_SOURCE_ID);
      console.error('Microphone access denied:', err);
      setErrorMessage(
        err?.name === 'NotAllowedError'
          ? 'Microphone permission was denied. Please allow microphone access in your browser.'
          : 'Could not initialize microphone recorder.'
      );
    }
  };

  const stopRecording = () => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {}
    } else {
      stopMediaStreamTracks();
      globalAudioSession.releaseExternalLock(MODAL_SOURCE_ID);
    }
    setIsRecording(false);
  };

  const togglePlayback = () => {
    if (!audioUrl) return;
    if (isPlaying && playbackAudioRef.current) {
      stopPlayback();
    } else {
      stopPlayback();
      const audio = new Audio(audioUrl);
      playbackAudioRef.current = audio;
      audio.onended = () => setIsPlaying(false);
      audio.play().catch(() => setIsPlaying(false));
      setIsPlaying(true);
    }
  };

  const handleApplyToScribe = () => {
    if (!consentToScribe) return;

    const trimmedTranscript = transcript.trim();
    const editedByCreator =
      trimmedTranscript.length > 0 && trimmedTranscript !== rawModelTranscript.trim();

    const provenance: ScribeTranscriptProvenance = {
      captureOrigin: 'app_media_recorder',
      transcriptionMode:
        transcriptionStatus === 'verified_model' ? transcriptionMode : 'untranscribed',
      transcriptionStatus,
      ...(transcriptModel ? { model: transcriptModel } : {}),
      ...(rawModelTranscript ? { rawTranscript: rawModelTranscript } : {}),
      ...(translateToLanguage ? { translatedToLanguage: translateToLanguage } : {}),
      editedByCreator,
      retainAudioAsset,
      consentToScribe,
      capturedAt: new Date().toISOString(),
    };

    const retainedAudio: VoiceRecorderConfirmedAudio | undefined =
      retainAudioAsset && audioUrl && audioBase64
        ? {
            url: audioUrl,
            data: audioBase64,
            mimeType: audioMimeType,
          }
        : undefined;

    // Prevent handleReset on close from revoking the objectURL if transferred to Studio
    if (retainedAudio) {
      audioUrlRef.current = null;
    }

    // Store creator-approved transcript in Acoustic Aperture for Idiolect / Continuum recall without reactivating mic
    if (trimmedTranscript) {
      globalAudioSession.approveTranscript(trimmedTranscript, 'scribe', MODAL_SOURCE_ID);
    }

    onConfirmTranscript(trimmedTranscript, retainedAudio, provenance);
    onClose();
  };

  if (!isOpen) return null;

  const formatTime = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const hasEditedTranscript =
    Boolean(rawModelTranscript) && transcript.trim() !== rawModelTranscript.trim();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-recorder-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-lg bg-[#FAF8F5] text-[#141414] rounded-3xl p-6 sm:p-8 shadow-2xl border border-black/10 space-y-5 animate-in zoom-in-95 duration-200 max-h-[92vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Voice Recorder"
          className="absolute top-5 right-5 w-9 h-9 rounded-full border border-black/10 flex items-center justify-center text-zinc-500 hover:text-black hover:border-black/30 transition-colors"
        >
          <X size={15} />
        </button>

        {/* Header */}
        <div className="space-y-1.5 border-b border-black/10 pb-4">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#141413] text-white font-mono text-[9px] uppercase tracking-[0.2em] font-semibold">
              <Mic size={11} className={isRecording ? 'text-red-500 animate-pulse' : 'text-[#109E6C]'} />
              <span>VOICE DICTATION</span>
            </span>
            <span className="font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] font-semibold">
              TRANSCRIBE & TRANSLATE
            </span>
          </div>

          <h2 id="voice-recorder-title" className="font-serif italic text-3xl text-[#141413]">
            Record Spoken Reflection
          </h2>
          <p className="text-xs font-sans text-zinc-600">
            Single-session voice recorder with transcription, optional translation, and explicit audio retention control.
          </p>
        </div>

        {/* Transcription Fidelity Mode & Optional Translation */}
        <div className="grid sm:grid-cols-2 gap-2">
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-black/10">
            <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-600">
              Mode
            </span>
            <div className="inline-flex items-center gap-1">
              {(['verbatim', 'editorial'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={isRecording || isTranscribing}
                  onClick={() => {
                    setTranscriptionMode(m);
                    if (audioBase64 && !isRecording && !isTranscribing) {
                      const nextToken = captureGenerationRef.current;
                      runTranscriptionForCapture(
                        audioBase64,
                        audioMimeType,
                        m,
                        nextToken,
                        translateToLanguage
                      );
                    }
                  }}
                  className={`px-2 py-1 rounded-lg font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer ${
                    transcriptionMode === m
                      ? 'bg-[#141413] text-white'
                      : 'text-zinc-600 hover:bg-black/5'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-black/10">
            <label
              htmlFor="voice-recorder-translate-select"
              className="font-mono text-[10px] uppercase tracking-wider text-zinc-600 shrink-0"
            >
              Translate
            </label>
            <select
              id="voice-recorder-translate-select"
              data-testid="voice-recorder-translate-select"
              disabled={isRecording || isTranscribing}
              value={translateToLanguage}
              onChange={(e) => {
                const nextLang = e.target.value;
                setTranslateToLanguage(nextLang);
                if (audioBase64 && !isRecording && !isTranscribing) {
                  const nextToken = captureGenerationRef.current;
                  runTranscriptionForCapture(
                    audioBase64,
                    audioMimeType,
                    transcriptionMode,
                    nextToken,
                    nextLang
                  );
                }
              }}
              className="flex-1 min-w-0 bg-transparent font-mono text-[10px] text-zinc-800 focus:outline-none cursor-pointer text-right"
            >
              <option value="">Original language</option>
              <option value="English">→ English</option>
              <option value="French">→ French</option>
              <option value="Spanish">→ Spanish</option>
              <option value="Japanese">→ Japanese</option>
              <option value="Korean">→ Korean</option>
              <option value="Italian">→ Italian</option>
              <option value="German">→ German</option>
              <option value="Portuguese">→ Portuguese</option>
            </select>
          </div>
        </div>

        {/* Main Recording Surface */}
        <div className="p-6 rounded-2xl bg-white border border-black/10 flex flex-col items-center justify-center space-y-4">
          <div className="relative flex items-center justify-center">
            {isRecording && (
              <span className="absolute w-24 h-24 rounded-full bg-red-500/15 animate-ping" />
            )}
            <button
              type="button"
              onClick={isRecording ? stopRecording : startRecording}
              aria-label={isRecording ? 'Stop audio recording' : 'Begin audio recording'}
              className={`w-20 h-20 rounded-full flex items-center justify-center transition-all shadow-md relative z-10 ${
                isRecording
                  ? 'bg-red-600 hover:bg-red-700 text-white'
                  : audioUrl
                  ? 'bg-[#109E6C] hover:bg-[#0D7A53] text-white'
                  : 'bg-[#141413] hover:bg-black text-white'
              }`}
            >
              {isRecording ? <Square size={24} /> : <Mic size={28} />}
            </button>
          </div>

          <div className="text-center space-y-1">
            <span className="font-mono text-2xl font-bold text-zinc-800 tabular-nums">
              {formatTime(recordingSeconds)}
            </span>
            <span className="block font-mono text-[9px] uppercase tracking-[0.24em] text-zinc-500">
              {isRecording ? 'RECORDING SPOKEN THOUGHT...' : audioUrl ? 'AUDIO CAPTURED LOCALLY' : 'TAP TO BEGIN RECORDING'}
            </span>
          </div>

          {audioUrl && !isRecording && (
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={togglePlayback}
                className="px-4 py-2 rounded-full border border-black/15 bg-[#F4F0E8] font-sans text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5 hover:bg-black hover:text-white transition-all"
              >
                {isPlaying ? <Pause size={12} /> : <Play size={12} />}
                <span>{isPlaying ? 'PAUSE' : 'PREVIEW PLAYBACK'}</span>
              </button>

              {audioBase64 && !isTranscribing && transcriptionStatus !== 'verified_model' && (
                <button
                  type="button"
                  onClick={() =>
                    runTranscriptionForCapture(
                      audioBase64,
                      audioMimeType,
                      transcriptionMode,
                      captureGenerationRef.current,
                      translateToLanguage
                    )
                  }
                  className="px-3.5 py-2 rounded-full border border-[#109E6C]/35 bg-[#109E6C]/10 text-[#0D7A53] hover:bg-[#109E6C] hover:text-white text-xs font-mono uppercase tracking-wider flex items-center gap-1.5 transition-colors"
                >
                  <Sparkles size={11} />
                  <span>{transcriptionStatus === 'unavailable' ? 'RETRY TRANSCRIBE' : 'TRANSCRIBE'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={startRecording}
                className="px-3 py-2 rounded-full border border-black/10 text-zinc-500 hover:text-black text-xs font-mono uppercase tracking-wider flex items-center gap-1"
                title="Retake Audio Memo"
              >
                <RefreshCw size={11} />
                <span>RETAKE</span>
              </button>
            </div>
          )}
        </div>

        {/* Auto-transcribe toggle */}
        <label className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-white border border-black/10 text-xs cursor-pointer">
          <div className="space-y-0.5">
            <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-800 font-semibold block">
              Auto-transcribe with Gemini
            </span>
            <span className="text-[11px] text-zinc-500 block">
              {hasTranscriptionAuth
                ? 'Automatically runs AI transcription after recording stops.'
                : 'Requires Google sign-in or a Gemini API key. Local audio recording works without it.'}
            </span>
          </div>
          <input
            type="checkbox"
            checked={autoTranscribe}
            onChange={(e) => setAutoTranscribe(e.target.checked)}
            disabled={isRecording || isTranscribing}
            className="h-4 w-4 accent-[#109E6C] shrink-0"
          />
        </label>

        {/* Microphone / recorder error notice */}
        {errorMessage && (
          <p className="font-sans text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl p-3">
            {errorMessage}
          </p>
        )}

        {/* Non-fatal transcription notice (audio capture succeeded locally) */}
        {transcriptionNotice && !errorMessage && (
          <p className="font-sans text-xs text-amber-900 bg-amber-50/90 border border-amber-200/90 rounded-xl p-3 leading-relaxed">
            {transcriptionNotice}
          </p>
        )}

        {/* Transcribed Output Box + Provenance */}
        {(isTranscribing || transcript || audioUrl) && (
          <div className="space-y-2.5 p-4 rounded-2xl bg-[#F2EEE7] border border-black/5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-zinc-700 font-semibold">
                SCRIBE TRANSCRIPT ({transcriptionStatus === 'verified_model' ? `${transcriptionMode.toUpperCase()} · ${transcriptModel}` : transcriptionStatus.toUpperCase()})
              </span>
              {isTranscribing && (
                <span className="font-mono text-[9px] text-[#0D7A53] flex items-center gap-1">
                  <Loader2 size={11} className="animate-spin" />
                  <span>TRANSCRIBING...</span>
                </span>
              )}
              {!isTranscribing && hasEditedTranscript && (
                <span className="font-mono text-[9px] text-amber-800 uppercase">
                  Creator Edited
                </span>
              )}
            </div>

            <textarea
              rows={3}
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder={
                transcriptionStatus === 'unavailable'
                  ? 'Transcription unavailable — add your own note or attach audio only.'
                  : 'Transcribed speech will appear here...'
              }
              className="w-full p-3 rounded-xl bg-white border border-black/10 font-serif italic text-base text-zinc-900 focus:outline-none focus:border-[#109E6C] leading-relaxed"
            />
          </div>
        )}

        {/* Explicit Consent & Audio Retention Boundary */}
        <div className="space-y-2 p-3.5 rounded-2xl bg-white border border-black/10 text-xs">
          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-zinc-700 font-semibold">
            <ShieldCheck size={13} className="text-[#0D7A53]" />
            <span>Scribe Consent & Retention</span>
          </div>
          <label className="flex items-start gap-2 cursor-pointer text-zinc-700">
            <input
              type="checkbox"
              checked={consentToScribe}
              onChange={(e) => setConsentToScribe(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              I consent to attach this transcript / note to my active Scribe draft with source provenance.
            </span>
          </label>
          <label className="flex items-start gap-2 cursor-pointer text-zinc-700">
            <input
              type="checkbox"
              checked={retainAudioAsset}
              onChange={(e) => setRetainAudioAsset(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              Retain raw recorded audio asset in the draft media tray (uncheck for transcript-only).
            </span>
          </label>
        </div>

        {/* Action buttons */}
        <div className="pt-2 flex items-center justify-end gap-3 border-t border-black/10">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 min-h-[44px] rounded-full border border-black/15 text-zinc-600 font-sans text-[10px] font-semibold uppercase tracking-[0.18em] hover:text-black transition-colors"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleApplyToScribe}
            disabled={!consentToScribe || (!transcript.trim() && !(retainAudioAsset && audioBlob))}
            className="px-6 py-2.5 min-h-[44px] rounded-full bg-[#109E6C] hover:bg-[#0D7A53] disabled:opacity-50 text-white font-sans text-[10px] font-semibold uppercase tracking-[0.2em] flex items-center gap-1.5 transition-all shadow-sm"
          >
            <Check size={12} />
            <span>INSERT INTO SCRIBE</span>
          </button>
        </div>
      </div>
    </div>
  );
};

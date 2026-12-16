import { useCallback, useEffect, useRef, useState } from 'react';
import { transcribeAudioWithProvenance } from '../services/geminiService';
import type { ScribeTranscriptProvenance } from '../types';
import { globalAudioSession } from '../utils/audioSessionController';

const INLINE_DICTATION_SOURCE_ID = 'studio_inline_live_dictation';

export interface CapturedVoiceMemoArtifact {
  id: string;
  name: string;
  url: string; // Playable data:audio/... URL
  data: string; // Pure base64 audio payload
  mimeType: string; // Normalized IANA audio MIME type (e.g. audio/webm)
  durationSeconds: number;
  transcript: string;
  capturedAt: string;
  transcriptionStatus: 'verified_model' | 'os_live_dictation' | 'untranscribed' | 'unavailable';
  transcriptionMode: 'verbatim' | 'editorial' | 'untranscribed' | 'os_dictation';
  model?: string;
  provenance: ScribeTranscriptProvenance;
}

interface SpeechRecognitionAlternativeLike {
  transcript?: string;
}

interface SpeechRecognitionResultLike {
  isFinal?: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex?: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error?: string;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

/**
 * Strips codec parameters (e.g. `audio/webm;codecs=opus` -> `audio/webm`)
 * so Gemini 3.5 Transcribe receives a clean IANA audio MIME type.
 */
export function normalizeAudioMimeType(rawMime?: string): string {
  const cleaned = String(rawMime || 'audio/webm')
    .split(';')[0]
    .trim()
    .toLowerCase();
  return cleaned || 'audio/webm';
}

/**
 * Joins existing Composition box text with finalized and live interim dictated speech
 * without duplicating spaces or overwriting what was already typed.
 */
export function composeLiveDictationText(
  baseText: string,
  finalSegments: string,
  interimSegment: string = ''
): string {
  const spoken = [finalSegments.trim(), interimSegment.trim()]
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!spoken) return baseText;
  const trimmedBase = baseText.trimEnd();
  if (!trimmedBase) return spoken;
  const separator = /[\n\r]$/.test(trimmedBase) ? '' : ' ';
  return `${trimmedBase}${separator}${spoken}`;
}

/**
 * Formats recording elapsed seconds as tabular MM:SS.
 */
export function formatDictationTimer(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getSpeechRecognitionConstructor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

function chooseRecorderMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return undefined;
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  return candidates.find((candidate) => MediaRecorder.isTypeSupported(candidate));
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Unable to encode recorded audio'));
      }
    };
    reader.onerror = () => reject(reader.error || new Error('Audio read error'));
    reader.readAsDataURL(blob);
  });
}

export interface UseInlineDictationOptions {
  onTextChange: (nextText: string) => void;
  onMemoCaptured?: (memo: CapturedVoiceMemoArtifact) => void;
}

export interface UseInlineDictationReturn {
  isListening: boolean;
  isTranscribing: boolean;
  liveSupported: boolean;
  elapsedSeconds: number;
  interimText: string;
  error: string | null;
  statusNote: string | null;
  capturedMemo: CapturedVoiceMemoArtifact | null;
  startDictation: (currentText: string) => Promise<boolean>;
  stopDictation: () => void;
  refineMemoWithGemini: (mode?: 'editorial' | 'verbatim') => Promise<void>;
  clearCapturedMemo: () => void;
  clearError: () => void;
}

export function useInlineDictation({
  onTextChange,
  onMemoCaptured,
}: UseInlineDictationOptions): UseInlineDictationReturn {
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [interimText, setInterimText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [capturedMemo, setCapturedMemo] = useState<CapturedVoiceMemoArtifact | null>(null);

  const onTextChangeRef = useRef(onTextChange);
  onTextChangeRef.current = onTextChange;
  const onMemoCapturedRef = useRef(onMemoCaptured);
  onMemoCapturedRef.current = onMemoCaptured;

  const isListeningRef = useRef(false);
  const baseTextRef = useRef('');
  const finalTranscriptRef = useRef('');
  const interimTranscriptRef = useRef('');
  const startTimestampRef = useRef(0);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lockAcquiredRef = useRef(false);

  const liveSupported = getSpeechRecognitionConstructor() !== null;

  const stopTimer = useCallback(() => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
  }, []);

  const releaseTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore cleanup failures
        }
      });
      streamRef.current = null;
    }
  }, []);

  const releaseLock = useCallback(() => {
    if (lockAcquiredRef.current) {
      lockAcquiredRef.current = false;
      globalAudioSession.releaseExternalLock(INLINE_DICTATION_SOURCE_ID);
    }
  }, []);

  const stopSpeechRecognition = useCallback(() => {
    const rec = recognitionRef.current;
    recognitionRef.current = null;
    if (rec) {
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.stop();
      } catch {
        try {
          rec.abort?.();
        } catch {
          // ignore
        }
      }
    }
  }, []);

  const finalizeAudioBlob = useCallback(
    async (blob: Blob, rawMimeType: string, durationSeconds: number) => {
      const cleanMime = normalizeAudioMimeType(rawMimeType || blob.type);
      const dataUrl = await blobToDataUrl(blob);
      const pureBase64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      const liveText = [finalTranscriptRef.current.trim(), interimTranscriptRef.current.trim()]
        .filter(Boolean)
        .join(' ')
        .trim();
      const capturedAt = new Date().toISOString();
      const memoId = `voice_memo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

      const buildArtifact = (
        transcriptText: string,
        status: CapturedVoiceMemoArtifact['transcriptionStatus'],
        mode: CapturedVoiceMemoArtifact['transcriptionMode'],
        model?: string
      ): CapturedVoiceMemoArtifact => ({
        id: memoId,
        name: `Voice Memo · ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
        url: dataUrl,
        data: pureBase64,
        mimeType: cleanMime,
        durationSeconds: Math.max(1, Math.round(durationSeconds)),
        transcript: transcriptText,
        capturedAt,
        transcriptionStatus: status,
        transcriptionMode: mode,
        ...(model ? { model } : {}),
        provenance: {
          captureOrigin: liveText && status === 'os_live_dictation' ? 'os_dictation' : 'app_media_recorder',
          transcriptionMode: mode,
          transcriptionStatus: status,
          ...(model ? { model } : {}),
          rawTranscript: transcriptText || undefined,
          editedByCreator: false,
          retainAudioAsset: true,
          consentToScribe: true,
          capturedAt,
        },
      });

      // Immediately surface the playable Voice Memo Artifact even before any fallback transcription finishes
      const initialArtifact = buildArtifact(
        liveText,
        liveText ? 'os_live_dictation' : 'untranscribed',
        liveText ? 'os_dictation' : 'untranscribed'
      );
      setCapturedMemo(initialArtifact);
      onMemoCapturedRef.current?.(initialArtifact);

      // If browser SpeechRecognition produced live text, commit it cleanly to the Composition box.
      if (liveText) {
        onTextChangeRef.current(composeLiveDictationText(baseTextRef.current, liveText, ''));
        setStatusNote(null);
        return;
      }

      // Otherwise (e.g. Safari/Firefox/headless or quiet browser speech recognition), automatically transcribe with Gemini 3.5 Transcribe!
      if (blob.size < 400) {
        setStatusNote('Voice memo saved (no speech detected).');
        return;
      }

      setIsTranscribing(true);
      setStatusNote('Transcribing voice memo with Gemini…');
      try {
        const result = await transcribeAudioWithProvenance(pureBase64, cleanMime, 'editorial');
        const transcriptText = (result.text || '').trim();
        if (transcriptText) {
          finalTranscriptRef.current = transcriptText;
          onTextChangeRef.current(
            composeLiveDictationText(baseTextRef.current, transcriptText, '')
          );
          const verifiedArtifact = buildArtifact(
            transcriptText,
            'verified_model',
            'editorial',
            result.model || 'gemini-3.5-transcribe'
          );
          setCapturedMemo(verifiedArtifact);
          onMemoCapturedRef.current?.(verifiedArtifact);
          setStatusNote(null);
          setError(null);
        } else {
          setStatusNote('Voice memo saved. Click "Transcribe with Gemini" to retry.');
        }
      } catch (err: any) {
        setError(
          err?.message ||
            'Audio transcription is temporarily unavailable. Your recorded voice memo is preserved below.'
        );
        setStatusNote(null);
      } finally {
        setIsTranscribing(false);
      }
    },
    []
  );

  const stopDictation = useCallback(() => {
    if (!isListeningRef.current) return;
    isListeningRef.current = false;
    setIsListening(false);
    stopTimer();

    // Freeze any in-flight interim text into finalized transcript before stopping recognition
    if (interimTranscriptRef.current.trim()) {
      finalTranscriptRef.current = [
        finalTranscriptRef.current.trim(),
        interimTranscriptRef.current.trim(),
      ]
        .filter(Boolean)
        .join(' ');
      interimTranscriptRef.current = '';
      setInterimText('');
      onTextChangeRef.current(
        composeLiveDictationText(baseTextRef.current, finalTranscriptRef.current, '')
      );
    }

    stopSpeechRecognition();

    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        releaseTracks();
        releaseLock();
      }
    } else {
      releaseTracks();
      releaseLock();
    }
  }, [releaseLock, releaseTracks, stopSpeechRecognition, stopTimer]);

  const startDictation = useCallback(
    async (currentText: string): Promise<boolean> => {
      if (isListeningRef.current) {
        stopDictation();
        return false;
      }

      setError(null);
      setStatusNote(null);
      baseTextRef.current = currentText;
      finalTranscriptRef.current = '';
      interimTranscriptRef.current = '';
      setInterimText('');
      setElapsedSeconds(0);
      chunksRef.current = [];

      const SpeechRecognitionCtor = getSpeechRecognitionConstructor();
      const canRecordAudio =
        typeof navigator !== 'undefined' &&
        Boolean(navigator.mediaDevices?.getUserMedia) &&
        typeof MediaRecorder !== 'undefined';

      if (!SpeechRecognitionCtor && !canRecordAudio) {
        setError(
          'Microphone dictation is not supported in this browser frame. You can upload an audio file via + Attach.'
        );
        return false;
      }

      const acquired = globalAudioSession.acquireExternalLock(
        INLINE_DICTATION_SOURCE_ID,
        'voice_note',
        'app_media_recorder'
      );
      if (!acquired) {
        setError(
          globalAudioSession.getState().errorMessage ||
            'Another microphone session is currently active.'
        );
        return false;
      }
      lockAcquiredRef.current = true;

      let audioStarted = false;
      if (canRecordAudio) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          streamRef.current = stream;
          const preferredMime = chooseRecorderMimeType();
          const recorder = preferredMime
            ? new MediaRecorder(stream, { mimeType: preferredMime })
            : new MediaRecorder(stream);
          mediaRecorderRef.current = recorder;

          recorder.ondataavailable = (event) => {
            if (event.data && event.data.size > 0) {
              chunksRef.current.push(event.data);
            }
          };

          recorder.onstop = () => {
            const rawMime = recorder.mimeType || preferredMime || 'audio/webm';
            const blob = new Blob(chunksRef.current, { type: rawMime });
            const durationSec = Math.max(1, (Date.now() - startTimestampRef.current) / 1000);
            mediaRecorderRef.current = null;
            releaseTracks();
            releaseLock();
            if (blob.size > 0) {
              void finalizeAudioBlob(blob, rawMime, durationSec);
            }
          };

          recorder.start(250);
          audioStarted = true;
        } catch (err: any) {
          releaseTracks();
          mediaRecorderRef.current = null;
          if (!SpeechRecognitionCtor) {
            releaseLock();
            setError(
              err?.name === 'NotAllowedError'
                ? 'Microphone permission was denied. Allow mic access in your browser bar and try again.'
                : 'Could not access the microphone. Check browser permissions or upload audio via + Attach.'
            );
            return false;
          }
        }
      }

      let recognitionStarted = false;
      if (SpeechRecognitionCtor) {
        const launchRecognition = () => {
          if (!isListeningRef.current) return;
          try {
            const recognition = new SpeechRecognitionCtor();
            recognition.continuous = true;
            recognition.interimResults = true;
            recognition.lang =
              (typeof navigator !== 'undefined' && navigator.language) || 'en-US';

            recognition.onresult = (event) => {
              let newlyFinalized = '';
              let currentInterim = '';
              const startIdx = typeof event.resultIndex === 'number' ? event.resultIndex : 0;
              for (let i = startIdx; i < event.results.length; i++) {
                const res = event.results[i];
                const transcriptPiece = res?.[0]?.transcript || '';
                if (!transcriptPiece) continue;
                if (res.isFinal) {
                  newlyFinalized += `${transcriptPiece} `;
                } else {
                  currentInterim += transcriptPiece;
                }
              }

              if (newlyFinalized.trim()) {
                finalTranscriptRef.current = [
                  finalTranscriptRef.current.trim(),
                  newlyFinalized.trim(),
                ]
                  .filter(Boolean)
                  .join(' ');
              }
              interimTranscriptRef.current = currentInterim.trim();
              setInterimText(interimTranscriptRef.current);

              const merged = composeLiveDictationText(
                baseTextRef.current,
                finalTranscriptRef.current,
                interimTranscriptRef.current
              );
              onTextChangeRef.current(merged);
            };

            recognition.onerror = (event) => {
              const code = event?.error || '';
              if (code === 'not-allowed' || code === 'service-not-allowed') {
                if (!audioStarted) {
                  setError('Microphone permission was denied.');
                  stopDictation();
                } else {
                  setStatusNote('Recording voice memo — Gemini will transcribe when you stop.');
                }
              } else if (code === 'network' && audioStarted) {
                setStatusNote('Recording voice memo — Gemini will transcribe when you stop.');
              }
            };

            recognition.onend = () => {
              // Keep live recognition alive across brief pauses while the user is still dictating
              if (isListeningRef.current && recognitionRef.current === recognition) {
                try {
                  recognition.start();
                } catch {
                  // If restart fails while MediaRecorder is still running, Gemini fallback handles it on stop
                }
              }
            };

            recognitionRef.current = recognition;
            recognition.start();
            recognitionStarted = true;
          } catch {
            // Fall back cleanly to MediaRecorder + Gemini transcription on stop
          }
        };

        isListeningRef.current = true;
        launchRecognition();
      } else {
        isListeningRef.current = true;
      }

      if (!audioStarted && !recognitionStarted) {
        isListeningRef.current = false;
        releaseLock();
        setError('Unable to start microphone capture in this browser.');
        return false;
      }

      startTimestampRef.current = Date.now();
      setIsListening(true);
      setStatusNote(
        recognitionStarted
          ? null
          : 'Recording voice memo — Gemini will transcribe directly into the box when you stop.'
      );

      stopTimer();
      timerIntervalRef.current = setInterval(() => {
        setElapsedSeconds(Math.floor((Date.now() - startTimestampRef.current) / 1000));
      }, 250);

      return true;
    },
    [finalizeAudioBlob, releaseLock, releaseTracks, stopDictation, stopTimer]
  );

  const refineMemoWithGemini = useCallback(
    async (mode: 'editorial' | 'verbatim' = 'editorial') => {
      if (!capturedMemo || isTranscribing) return;
      setIsTranscribing(true);
      setError(null);
      setStatusNote(
        mode === 'verbatim'
          ? 'Transcribing verbatim with Gemini…'
          : 'Refining transcript with Gemini…'
      );
      try {
        const result = await transcribeAudioWithProvenance(
          capturedMemo.data,
          capturedMemo.mimeType,
          mode
        );
        const transcriptText = (result.text || '').trim();
        if (transcriptText) {
          finalTranscriptRef.current = transcriptText;
          onTextChangeRef.current(
            composeLiveDictationText(baseTextRef.current, transcriptText, '')
          );
          const updated: CapturedVoiceMemoArtifact = {
            ...capturedMemo,
            transcript: transcriptText,
            transcriptionStatus: 'verified_model',
            transcriptionMode: mode,
            model: result.model || 'gemini-3.5-transcribe',
            provenance: {
              ...capturedMemo.provenance,
              captureOrigin: 'app_media_recorder',
              transcriptionMode: mode,
              transcriptionStatus: 'verified_model',
              model: result.model || 'gemini-3.5-transcribe',
              rawTranscript: transcriptText,
            },
          };
          setCapturedMemo(updated);
          onMemoCapturedRef.current?.(updated);
        }
        setStatusNote(null);
      } catch (err: any) {
        setError(
          err?.message ||
            'Audio transcription is temporarily unavailable. Your recorded voice memo is preserved.'
        );
        setStatusNote(null);
      } finally {
        setIsTranscribing(false);
      }
    },
    [capturedMemo, isTranscribing]
  );

  const clearCapturedMemo = useCallback(() => {
    setCapturedMemo(null);
    setStatusNote(null);
    setError(null);
  }, []);

  const clearError = useCallback(() => setError(null), []);

  useEffect(() => {
    return () => {
      isListeningRef.current = false;
      stopTimer();
      stopSpeechRecognition();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.onstop = null;
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      mediaRecorderRef.current = null;
      releaseTracks();
      releaseLock();
    };
  }, [releaseLock, releaseTracks, stopSpeechRecognition, stopTimer]);

  return {
    isListening,
    isTranscribing,
    liveSupported,
    elapsedSeconds,
    interimText,
    error,
    statusNote,
    capturedMemo,
    startDictation,
    stopDictation,
    refineMemoWithGemini,
    clearCapturedMemo,
    clearError,
  };
}

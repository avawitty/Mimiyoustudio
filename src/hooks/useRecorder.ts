import { useState, useRef, useCallback, useEffect } from 'react';
import { globalAudioSession } from '../utils/audioSessionController';

export interface UseRecorderReturn {
  isRecording: boolean;
  audioBlob: Blob | null;
  duration: number;
  recorderError: string | null;
  startRecording: () => Promise<boolean>;
  stopRecording: () => void;
  resetRecording: () => void;
  clearError: () => void;
}

const RECORDER_SOURCE_ID = 'studio_inline_recorder';

export const useRecorder = (): UseRecorderReturn => {
  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [duration, setDuration] = useState(0);
  const [recorderError, setRecorderError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startTimeRef = useRef<number>(0);

  const cleanupStream = useCallback(() => {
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
  }, []);

  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.onstop = null;
          mediaRecorderRef.current.stop();
        } catch {}
      }
      cleanupStream();
      globalAudioSession.releaseExternalLock(RECORDER_SOURCE_ID);
    };
  }, [cleanupStream]);

  const startRecording = useCallback(async (): Promise<boolean> => {
    setRecorderError(null);
    if (isRecording) {
      return true;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      setRecorderError(
        'Direct microphone capture is restricted in this browser frame. Upload an existing audio file instead.'
      );
      return false;
    }

    const acquired = globalAudioSession.acquireExternalLock(
      RECORDER_SOURCE_ID,
      'voice_note',
      'app_media_recorder'
    );
    if (!acquired) {
      setRecorderError(
        globalAudioSession.getState().errorMessage ||
          'Another audio capture session is currently active.'
      );
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];
      startTimeRef.current = Date.now();

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const mimeType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mimeType });
        setAudioBlob(blob);
        setDuration((Date.now() - startTimeRef.current) / 1000);
        cleanupStream();
        mediaRecorderRef.current = null;
        globalAudioSession.releaseExternalLock(RECORDER_SOURCE_ID);
      };

      recorder.start();
      setIsRecording(true);
      return true;
    } catch {
      cleanupStream();
      mediaRecorderRef.current = null;
      globalAudioSession.releaseExternalLock(RECORDER_SOURCE_ID);
      setRecorderError(
        'Microphone permission was declined or blocked by the browser. You can upload an audio file instead.'
      );
      return false;
    }
  }, [cleanupStream, isRecording]);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {}
    } else {
      cleanupStream();
      globalAudioSession.releaseExternalLock(RECORDER_SOURCE_ID);
    }
    setIsRecording(false);
  }, [cleanupStream]);

  const resetRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.onstop = null;
        mediaRecorderRef.current.stop();
      } catch {}
    }
    mediaRecorderRef.current = null;
    cleanupStream();
    globalAudioSession.releaseExternalLock(RECORDER_SOURCE_ID);
    setAudioBlob(null);
    setDuration(0);
    setIsRecording(false);
  }, [cleanupStream]);

  const clearError = useCallback(() => {
    setRecorderError(null);
  }, []);

  return {
    isRecording,
    audioBlob,
    duration,
    recorderError,
    startRecording,
    stopRecording,
    resetRecording,
    clearError,
  };
};

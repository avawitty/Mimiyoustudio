import React, { useEffect, useState } from 'react';
import { Mic, Square, X, Check, Loader2, Volume2, AlertTriangle, Lock } from 'lucide-react';
import {
  globalAudioSession,
  AudioSessionState,
  AudioCaptureMode,
  AttachedAudioRecord,
} from '../utils/audioSessionController';

interface AudioSessionControllerProps {
  /** Optional component source ID mounting this controller instance (e.g., 'studio_composer', 'scribe_panel', 'drawer') */
  sourceId?: string;
  /** Callback fired when an audio recording finishes processing and attaches */
  onAttachedMedia?: (record: AttachedAudioRecord) => void;
  /** Whether to render as a floating bar or embedded card */
  variant?: 'floating' | 'embedded';
  /** Optional custom class name */
  className?: string;
}

export const AudioSessionController: React.FC<AudioSessionControllerProps> = ({
  sourceId = 'global_studio',
  onAttachedMedia,
  variant = 'floating',
  className = '',
}) => {
  const [sessionState, setSessionState] = useState<AudioSessionState>(globalAudioSession.getState());
  const lastNotifiedAttachmentIdRef = React.useRef<string | null>(null);
  const onAttachedMediaRef = React.useRef(onAttachedMedia);
  onAttachedMediaRef.current = onAttachedMedia;

  useEffect(() => {
    const unsubscribe = globalAudioSession.subscribe((newState) => {
      setSessionState(newState);
      if (
        newState.status === 'attached' &&
        newState.attachedMedia &&
        onAttachedMediaRef.current &&
        lastNotifiedAttachmentIdRef.current !== newState.attachedMedia.id
      ) {
        lastNotifiedAttachmentIdRef.current = newState.attachedMedia.id;
        onAttachedMediaRef.current(newState.attachedMedia);
      }
    });
    return unsubscribe;
  }, []);

  const { status, mode, captureOrigin, captureDestination, activeSourceId, durationMs, audioLevel, errorMessage, attachedMedia } = sessionState;

  const formatTime = (ms: number) => {
    const totalSec = Math.floor(ms / 1000);
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleStartCapture = async (captureMode: AudioCaptureMode) => {
    await globalAudioSession.startRecording(sourceId, captureMode);
  };

  const handleStopCapture = async () => {
    await globalAudioSession.stopRecording();
  };

  const handleCancelCapture = () => {
    globalAudioSession.cancelRecording();
  };

  const isLockedByOther = status === 'recording' && activeSourceId !== sourceId;

  if (variant === 'floating') {
    // Only show floating controller if active state, processing, attached, or locked error
    if (status === 'idle' && !errorMessage) return null;

    return (
      <div
        data-testid="audio-session-controller-floating"
        className={`fixed top-[calc(0.75rem+env(safe-area-inset-top,0px))] left-1/2 -translate-x-1/2 z-50 max-w-md w-[94vw] sm:w-auto animate-in slide-in-from-top duration-200 ${className}`}
      >
        <div className="px-3.5 sm:px-4 py-2.5 rounded-full bg-[#141413]/95 text-white border border-white/20 shadow-2xl backdrop-blur-md flex items-center justify-between gap-2.5 sm:gap-3 font-mono text-xs">
          {/* Status Indicator & Mode */}
          <div className="flex items-center gap-2.5 min-w-0">
            {status === 'recording' && (
              <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping shrink-0" />
            )}
            {status === 'processing' && (
              <Loader2 size={14} className="animate-spin text-amber-400 shrink-0" />
            )}
            {status === 'attached' && (
              <Check size={14} className="text-emerald-400 shrink-0" />
            )}
            {(status === 'error' || errorMessage) && (
              <AlertTriangle size={14} className="text-amber-400 shrink-0" />
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-[10px]">
                <span className="text-[#109E6C]">Acoustic Aperture</span>
                <span className="text-stone-400">·</span>
                <span className="text-stone-200 truncate">
                  {captureDestination
                    ? `→ ${captureDestination}`
                    : captureOrigin === 'os_dictation'
                    ? 'OS Dictation'
                    : mode
                    ? mode.replace('_', ' ')
                    : status}
                </span>
                {isLockedByOther && (
                  <span className="text-amber-300 text-[8.5px] flex items-center gap-0.5">
                    <Lock size={8} /> [{activeSourceId}]
                  </span>
                )}
              </div>
              <p className="text-[9.5px] text-stone-300 truncate tabular-nums">
                {errorMessage
                  ? errorMessage
                  : status === 'recording'
                  ? captureOrigin === 'os_dictation'
                    ? `OS dictation active · [${activeSourceId}] → ${captureDestination || 'scribe'}`
                    : `Capturing signal [${activeSourceId}] → ${captureDestination || 'studio'} · ${formatTime(durationMs)}`
                  : status === 'processing'
                  ? 'Finalizing audio specimen...'
                  : status === 'attached' && attachedMedia
                  ? `Specimen attached: ${attachedMedia.name} (${attachedMedia.durationSeconds}s)`
                  : 'Single accountable capture session active'}
              </p>
            </div>
          </div>

          {/* Dynamic Audio Level Visualizer */}
          {status === 'recording' && (
            <div className="hidden xs:flex items-center gap-0.5 h-4 shrink-0 px-2 border-x border-white/10">
              {[30, 60, 90, 45, 80].map((baseHeight, idx) => {
                const heightPercent = Math.min(100, Math.max(15, (audioLevel * (baseHeight / 100))));
                return (
                  <div
                    key={idx}
                    className="w-1 rounded-full bg-red-500 transition-all duration-150"
                    style={{ height: `${heightPercent}%` }}
                  />
                );
              })}
            </div>
          )}

          {/* Action Controls */}
          <div className="flex items-center gap-1.5 shrink-0">
            {status === 'recording' && (
              <>
                <button
                  type="button"
                  onClick={handleStopCapture}
                  className="min-h-[36px] px-3 py-1.5 rounded-full bg-red-600 hover:bg-red-500 text-white text-[9.5px] font-bold uppercase tracking-wider transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Square size={10} fill="currentColor" />
                  <span>Stop & Attach</span>
                </button>
                <button
                  type="button"
                  onClick={handleCancelCapture}
                  aria-label="Cancel recording"
                  className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/10 text-stone-300 hover:text-white transition-colors cursor-pointer"
                >
                  <X size={14} />
                </button>
              </>
            )}

            {(status === 'attached' || errorMessage) && (
              <button
                type="button"
                onClick={handleCancelCapture}
                aria-label="Dismiss message"
                className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/10 text-stone-300 hover:text-white cursor-pointer"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Embedded card variant
  return (
    <div
      data-testid="audio-session-controller-embedded"
      className={`p-4 rounded-2xl border border-nous-border bg-[#FAF8F5] dark:bg-stone-900/70 space-y-3 font-mono text-xs ${className}`}
    >
      <div className="flex items-center justify-between border-b border-nous-border/60 pb-2">
        <div className="flex items-center gap-2">
          <Mic size={15} className={status === 'recording' ? 'text-red-500 animate-pulse' : 'text-[#109E6C]'} />
          <span className="font-bold uppercase tracking-wider text-nous-text text-xs">
            Soundcheck Session Controller
          </span>
        </div>
        <span className="px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/5 border border-nous-border text-[9px] font-bold uppercase text-nous-subtle">
          SOURCE: {sourceId}
        </span>
      </div>

      {/* Lock Notice */}
      {isLockedByOther && (
        <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center gap-2 text-amber-700 dark:text-amber-300 text-[10px]">
          <Lock size={12} className="shrink-0" />
          <span>Microphone active in another component [{activeSourceId}]. Concurrent capture prevented.</span>
        </div>
      )}

      {/* Error Message Notice */}
      {errorMessage && !isLockedByOther && (
        <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center gap-2 text-red-700 dark:text-red-300 text-[10px]">
          <AlertTriangle size={12} className="shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Main Recording Interface */}
      {status === 'recording' ? (
        <div className="p-3 rounded-xl bg-white dark:bg-stone-800 border border-nous-border space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-red-600 dark:text-red-400 font-bold flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
              Recording active ({mode})
            </span>
            <span className="font-bold font-mono text-nous-text">{formatTime(durationMs)}</span>
          </div>

          {/* Level Visualizer */}
          <div className="flex items-center gap-1 h-5 w-full bg-stone-100 dark:bg-stone-900 rounded-lg p-1">
            {Array.from({ length: 24 }).map((_, i) => {
              const active = (i / 24) * 100 <= audioLevel;
              return (
                <div
                  key={i}
                  className={`flex-1 h-full rounded-xs transition-colors duration-100 ${
                    active ? (i > 18 ? 'bg-red-500' : 'bg-[#109E6C]') : 'bg-stone-300 dark:bg-stone-700'
                  }`}
                />
              );
            })}
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={handleCancelCapture}
              className="px-3 py-1.5 rounded-lg border border-nous-border bg-stone-100 dark:bg-stone-700 text-nous-text hover:bg-stone-200 text-[10px] uppercase font-bold"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleStopCapture}
              className="px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[10px] font-bold uppercase tracking-wider flex items-center gap-1"
            >
              <Square size={10} fill="currentColor" />
              <span>Stop & Attach</span>
            </button>
          </div>
        </div>
      ) : status === 'processing' ? (
        <div className="p-4 rounded-xl bg-white dark:bg-stone-800 border border-nous-border flex items-center justify-center gap-2 text-nous-subtle text-xs">
          <Loader2 size={16} className="animate-spin text-amber-500" />
          <span>Processing audio specimen & Scribe interpretation...</span>
        </div>
      ) : status === 'attached' && attachedMedia ? (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-xs space-y-1">
          <div className="flex items-center gap-1.5 font-bold">
            <Check size={14} />
            <span>Audio Specimen Attached</span>
          </div>
          <p className="text-[10px] text-nous-subtle">{attachedMedia.name} • {attachedMedia.durationSeconds} seconds</p>
          {attachedMedia.transcript && (
            <p className="text-[10px] italic text-stone-600 dark:text-stone-300">"{attachedMedia.transcript}"</p>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={status !== 'idle'}
            onClick={() => handleStartCapture('voice_note')}
            className="p-2.5 rounded-xl border border-nous-border bg-white dark:bg-stone-800 hover:border-[#109E6C] text-left transition-all cursor-pointer group disabled:opacity-50"
          >
            <span className="block font-bold text-nous-text group-hover:text-[#109E6C] text-xs">
              Voice Note Specimen
            </span>
            <span className="block text-[9px] text-nous-subtle mt-0.5">Hold capture for audio attachment</span>
          </button>
          <button
            type="button"
            disabled={status !== 'idle'}
            onClick={() => handleStartCapture('dictation')}
            className="p-2.5 rounded-xl border border-nous-border bg-white dark:bg-stone-800 hover:border-[#109E6C] text-left transition-all cursor-pointer group disabled:opacity-50"
          >
            <span className="block font-bold text-nous-text group-hover:text-[#109E6C] text-xs">
              Dictation to Text
            </span>
            <span className="block text-[9px] text-nous-subtle mt-0.5">Stream speech directly to manuscript</span>
          </button>
        </div>
      )}
    </div>
  );
};

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Bell, BellOff, Check, Pause, Play, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import {
  POMODORO_PRESET_MINUTES,
  PomodoroState,
  computeProgressRatio,
  createPomodoroState,
  didSessionJustComplete,
  formatRemainingTime,
  parseCustomMinutesInput,
  pausePomodoro,
  resetPomodoro,
  setPomodoroFocusDuration,
  startPomodoro,
  switchPomodoroPhase,
  tickPomodoro,
} from '../utils/pomodoroTimer';
import { triggerHaptic } from '../utils/haptics';

interface FocusPomodoroTimerProps {
  onStatusChange?: (summary: {
    formattedTime: string;
    status: PomodoroState['status'];
    phase: PomodoroState['phase'];
  }) => void;
}

function playFocusCompletionChime(): void {
  try {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;
    const playTone = (freq: number, startOffset: number, duration: number, peakGain: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(peakGain, now + startOffset + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.05);
    };

    // Warm, unhurried editorial chime (A4 432Hz -> E5 648Hz fifth)
    playTone(432, 0, 1.4, 0.14);
    playTone(648, 0.24, 1.8, 0.11);

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 2400);
  } catch {
    // Ignore audio restrictions if AudioContext is unavailable
  }
}

export const FocusPomodoroTimer: React.FC<FocusPomodoroTimerProps> = ({ onStatusChange }) => {
  const [timer, setTimer] = useState<PomodoroState>(() => createPomodoroState(25, 5));
  const [isCustomOpen, setIsCustomOpen] = useState(false);
  const [customInput, setCustomInput] = useState('25');
  const [customError, setCustomError] = useState<string | null>(null);
  const [alertDismissed, setAlertDismissed] = useState(false);

  const prevTimerRef = useRef<PomodoroState>(timer);
  const originalTitleRef = useRef<string>(
    typeof document !== 'undefined' ? document.title : 'Mimi::you'
  );

  // Sync live remaining time & status to parent Focus Mode bar
  useEffect(() => {
    onStatusChange?.({
      formattedTime: formatRemainingTime(timer.remainingSeconds),
      status: timer.status,
      phase: timer.phase,
    });
  }, [timer.remainingSeconds, timer.status, timer.phase, onStatusChange]);

  // Restore document title on unmount
  useEffect(() => {
    const savedTitle = originalTitleRef.current;
    return () => {
      if (typeof document !== 'undefined') {
        document.title = savedTitle;
      }
    };
  }, []);

  // Interval driver while running
  useEffect(() => {
    if (timer.status !== 'running') return;
    const intervalId = window.setInterval(() => {
      setTimer((prev) => tickPomodoro(prev, Date.now()));
    }, 250);
    return () => window.clearInterval(intervalId);
  }, [timer.status]);

  // Completion alert side effects (chime, haptic, browser notification, title cue)
  useEffect(() => {
    const prev = prevTimerRef.current;
    prevTimerRef.current = timer;

    if (didSessionJustComplete(prev, timer)) {
      setAlertDismissed(false);
      triggerHaptic('success');

      if (timer.soundEnabled) {
        playFocusCompletionChime();
      }

      if (typeof document !== 'undefined') {
        document.title =
          timer.phase === 'focus'
            ? `✓ Focus Complete (${timer.focusMinutes}m) · Mimi::you`
            : `✓ Break Complete · Mimi::you`;
      }

      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification(
            timer.phase === 'focus' ? 'Focus session complete' : 'Break complete',
            {
              body:
                timer.phase === 'focus'
                  ? `${timer.focusMinutes} minutes of uninterrupted focus finished.`
                  : 'Break finished. Ready to return to writing.',
            }
          );
        } catch {}
      }
    } else if (timer.status === 'running' && typeof document !== 'undefined') {
      document.title = `${formatRemainingTime(timer.remainingSeconds)} · Focus · Mimi::you`;
    } else if (timer.status === 'idle' && typeof document !== 'undefined') {
      document.title = originalTitleRef.current;
    }
  }, [timer]);

  const requestNotificationPermissionQuietly = useCallback(() => {
    try {
      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'default' &&
        typeof Notification.requestPermission === 'function'
      ) {
        Notification.requestPermission().catch(() => {});
      }
    } catch {}
  }, []);

  const handleSelectPreset = (minutes: number) => {
    triggerHaptic('selection');
    setAlertDismissed(false);
    setIsCustomOpen(false);
    setCustomError(null);
    setCustomInput(String(minutes));
    setTimer((prev) => setPomodoroFocusDuration(prev, minutes));
  };

  const handleApplyCustomMinutes = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseCustomMinutesInput(customInput);
    if (parsed === null) {
      setCustomError('Enter 1–180 minutes');
      return;
    }
    triggerHaptic('selection');
    setAlertDismissed(false);
    setCustomError(null);
    setIsCustomOpen(false);
    setCustomInput(String(parsed));
    setTimer((prev) => setPomodoroFocusDuration(prev, parsed));
  };

  const handlePrimaryToggle = () => {
    triggerHaptic('medium');
    setAlertDismissed(false);
    if (timer.status === 'running') {
      setTimer((prev) => pausePomodoro(prev, Date.now()));
    } else {
      requestNotificationPermissionQuietly();
      setTimer((prev) => startPomodoro(prev, Date.now()));
    }
  };

  const handleReset = () => {
    triggerHaptic('light');
    setAlertDismissed(false);
    setTimer((prev) => resetPomodoro(prev));
  };

  const handleStartBreak = () => {
    triggerHaptic('selection');
    setAlertDismissed(false);
    setTimer((prev) => switchPomodoroPhase(prev, 'break', true, Date.now()));
  };

  const handleStartNewFocus = () => {
    triggerHaptic('selection');
    setAlertDismissed(false);
    setTimer((prev) => switchPomodoroPhase(prev, 'focus', true, Date.now()));
  };

  const handleDismissAlert = () => {
    setAlertDismissed(true);
    setTimer((prev) => resetPomodoro(prev));
  };

  const formatted = formatRemainingTime(timer.remainingSeconds);
  const progressRatio = computeProgressRatio(timer);
  const isCompleted = timer.status === 'completed';
  const isRunning = timer.status === 'running';
  const isPaused = timer.status === 'paused';

  const statusText = isCompleted
    ? timer.phase === 'focus'
      ? 'Complete'
      : 'Break done'
    : isRunning
    ? timer.phase === 'focus'
      ? 'Active'
      : 'Resting'
    : isPaused
    ? 'Paused'
    : 'Ready';

  return (
    <section
      data-testid="focus-pomodoro-timer"
      aria-label="Focus Session Pomodoro Timer"
      className="w-full max-w-3xl mx-auto mb-3 sm:mb-4 px-2 sm:px-0"
    >
      <div
        className={`relative overflow-hidden rounded-2xl border transition-colors duration-200 bg-white/95 dark:bg-[#161514]/95 shadow-2xs ${
          isCompleted && !alertDismissed
            ? 'border-[#109E6C]'
            : 'border-nous-border'
        }`}
      >
        {/* Main Compact Timer Strip */}
        <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          {/* Left: Countdown & Quiet Phase Metadata */}
          <div className="flex items-baseline gap-3 min-w-0">
            <span
              data-testid="pomodoro-time-display"
              className={`font-mono tabular-nums text-xl sm:text-2xl font-medium tracking-tight leading-none ${
                isCompleted ? 'text-[#0D7A53] dark:text-emerald-300' : 'text-nous-text'
              }`}
            >
              {formatted}
            </span>
            <div className="flex items-center gap-1.5 text-xs text-nous-subtle font-sans whitespace-nowrap">
              <span className="font-medium text-nous-text">
                {timer.phase === 'focus' ? 'Focus' : 'Break'}
              </span>
              <span aria-hidden="true">·</span>
              <span data-testid="pomodoro-status-label">{statusText}</span>
              {timer.completedSessions > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {timer.completedSessions} {timer.completedSessions === 1 ? 'session' : 'sessions'}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Center: Segmented Duration Presets + Custom Toggle */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <div
              role="group"
              aria-label="Focus duration presets"
              className="inline-flex items-center p-0.5 rounded-xl bg-nous-surface dark:bg-stone-900/90 border border-nous-border"
            >
              {POMODORO_PRESET_MINUTES.map((mins) => {
                const isSelected =
                  timer.phase === 'focus' &&
                  timer.focusMinutes === mins &&
                  !isCustomOpen;
                return (
                  <button
                    key={mins}
                    type="button"
                    data-testid={`pomodoro-preset-${mins}`}
                    onClick={() => handleSelectPreset(mins)}
                    className={`px-2.5 h-8 rounded-lg font-mono text-xs tabular-nums transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'bg-white dark:bg-stone-800 text-nous-text font-semibold shadow-2xs border border-nous-border/70'
                        : 'text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    {mins}m
                  </button>
                );
              })}
              <button
                type="button"
                data-testid="pomodoro-custom-toggle"
                aria-expanded={isCustomOpen}
                onClick={() => {
                  setCustomInput(String(timer.focusMinutes));
                  setCustomError(null);
                  setIsCustomOpen((prev) => !prev);
                }}
                className={`px-2.5 h-8 rounded-lg font-sans text-xs transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${
                  isCustomOpen ||
                  (timer.phase === 'focus' &&
                    !(POMODORO_PRESET_MINUTES as readonly number[]).includes(timer.focusMinutes))
                    ? 'bg-white dark:bg-stone-800 text-nous-text font-medium shadow-2xs border border-nous-border/70'
                    : 'text-nous-subtle hover:text-nous-text'
                }`}
              >
                <SlidersHorizontal size={12} aria-hidden="true" />
                <span>Custom</span>
              </button>
            </div>
          </div>

          {/* Right: Transport & Sound Controls */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="pomodoro-primary-btn"
              onClick={handlePrimaryToggle}
              className={`h-10 px-4 rounded-xl font-sans text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isRunning
                  ? 'bg-[#109E6C] text-white hover:bg-[#0D7A53]'
                  : 'bg-[#141413] text-white hover:bg-stone-800 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-white'
              }`}
            >
              {isRunning ? (
                <>
                  <Pause size={13} aria-hidden="true" />
                  <span>Pause</span>
                </>
              ) : isPaused ? (
                <>
                  <Play size={13} aria-hidden="true" />
                  <span>Resume</span>
                </>
              ) : isCompleted ? (
                <>
                  <Play size={13} aria-hidden="true" />
                  <span>Restart</span>
                </>
              ) : (
                <>
                  <Play size={13} aria-hidden="true" />
                  <span>Start</span>
                </>
              )}
            </button>

            <button
              type="button"
              data-testid="pomodoro-reset-btn"
              onClick={handleReset}
              aria-label="Reset timer"
              title="Reset timer"
              className="w-10 h-10 rounded-xl border border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text hover:border-nous-text inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <RotateCcw size={14} aria-hidden="true" />
            </button>

            <button
              type="button"
              data-testid="pomodoro-sound-toggle"
              onClick={() =>
                setTimer((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
              }
              aria-label={
                timer.soundEnabled
                  ? 'Mute completion chime'
                  : 'Enable completion chime'
              }
              title={
                timer.soundEnabled ? 'Completion chime on' : 'Completion chime muted'
              }
              className="w-10 h-10 rounded-xl border border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text hover:border-nous-text inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              {timer.soundEnabled ? (
                <Bell size={14} aria-hidden="true" />
              ) : (
                <BellOff size={14} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Inline Custom Duration Drawer Row */}
        {isCustomOpen && (
          <form
            onSubmit={handleApplyCustomMinutes}
            className="px-4 py-2.5 border-t border-nous-border/70 bg-nous-surface/60 dark:bg-stone-900/50 flex flex-wrap items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2">
              <label
                htmlFor="pomodoro-custom-minutes"
                className="text-xs text-nous-subtle font-sans whitespace-nowrap"
              >
                Duration (minutes)
              </label>
              <input
                id="pomodoro-custom-minutes"
                data-testid="pomodoro-custom-input"
                type="number"
                min={1}
                max={180}
                value={customInput}
                onChange={(e) => {
                  setCustomInput(e.target.value);
                  if (customError) setCustomError(null);
                }}
                className="w-20 h-9 px-2.5 rounded-lg border border-nous-border bg-white dark:bg-stone-950 font-mono tabular-nums text-xs text-nous-text focus:border-[#109E6C] focus:outline-none"
              />
              {customError && (
                <span className="text-xs text-rose-600 dark:text-rose-400">
                  {customError}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="submit"
                data-testid="pomodoro-custom-apply"
                className="h-9 px-3 rounded-lg bg-[#141413] text-white dark:bg-stone-100 dark:text-stone-900 font-sans text-xs font-medium hover:opacity-90 transition-opacity cursor-pointer"
              >
                Set
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsCustomOpen(false);
                  setCustomError(null);
                }}
                className="h-9 px-2.5 rounded-lg border border-nous-border text-xs text-nous-subtle hover:text-nous-text transition-colors cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {/* Session Completion Alert Banner */}
        {isCompleted && !alertDismissed && (
          <div
            role="alert"
            aria-live="assertive"
            data-testid="pomodoro-complete-alert"
            className="px-4 py-3 border-t border-[#109E6C]/35 bg-[#E6F7F0]/80 dark:bg-emerald-950/60 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-6 h-6 rounded-full bg-[#109E6C] text-white flex items-center justify-center shrink-0">
                <Check size={13} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-medium text-[#0D7A53] dark:text-emerald-200 leading-snug">
                  {timer.phase === 'focus'
                    ? `Focus session complete — ${timer.focusMinutes} ${
                        timer.focusMinutes === 1 ? 'minute' : 'minutes'
                      } finished.`
                    : `Break complete — ready to return to writing.`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {timer.phase === 'focus' ? (
                <button
                  type="button"
                  data-testid="pomodoro-start-break-btn"
                  onClick={handleStartBreak}
                  className="h-9 px-3 rounded-lg bg-[#109E6C] text-white font-sans text-xs font-medium hover:bg-[#0D7A53] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Start 5m Break
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="pomodoro-start-focus-btn"
                  onClick={handleStartNewFocus}
                  className="h-9 px-3 rounded-lg bg-[#109E6C] text-white font-sans text-xs font-medium hover:bg-[#0D7A53] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Start {timer.focusMinutes}m Focus
                </button>
              )}
              <button
                type="button"
                data-testid="pomodoro-dismiss-alert-btn"
                onClick={handleDismissAlert}
                aria-label="Dismiss completion alert"
                className="h-9 px-2.5 rounded-lg border border-[#109E6C]/40 text-[#0D7A53] dark:text-emerald-200 hover:bg-white/60 dark:hover:bg-black/30 font-sans text-xs inline-flex items-center gap-1 transition-colors cursor-pointer"
              >
                <X size={12} aria-hidden="true" />
                <span>Dismiss</span>
              </button>
            </div>
          </div>
        )}

        {/* Compositor-Only Progress Track */}
        <div
          aria-hidden="true"
          className="h-[2px] w-full bg-nous-border/40 overflow-hidden"
        >
          <div
            className="h-full w-full origin-left bg-[#109E6C] transition-transform duration-300 ease-out"
            style={{ transform: `scaleX(${progressRatio})` }}
          />
        </div>
      </div>
    </section>
  );
};

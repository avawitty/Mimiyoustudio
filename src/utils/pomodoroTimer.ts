export type PomodoroPhase = 'focus' | 'break';

export type PomodoroStatus = 'idle' | 'running' | 'paused' | 'completed';

export const POMODORO_PRESET_MINUTES = [15, 25, 45, 60] as const;
export const DEFAULT_FOCUS_MINUTES = 25;
export const DEFAULT_BREAK_MINUTES = 5;
export const MIN_POMODORO_MINUTES = 1;
export const MAX_POMODORO_MINUTES = 180;

export interface PomodoroState {
  phase: PomodoroPhase;
  status: PomodoroStatus;
  focusMinutes: number;
  breakMinutes: number;
  totalSeconds: number;
  remainingSeconds: number;
  endTimeMs: number | null;
  completedSessions: number;
  soundEnabled: boolean;
}

export function clampPomodoroMinutes(rawMinutes: number): number | null {
  if (!Number.isFinite(rawMinutes) || Number.isNaN(rawMinutes)) {
    return null;
  }
  const rounded = Math.round(rawMinutes);
  if (rounded < MIN_POMODORO_MINUTES) return MIN_POMODORO_MINUTES;
  if (rounded > MAX_POMODORO_MINUTES) return MAX_POMODORO_MINUTES;
  return rounded;
}

export function parseCustomMinutesInput(rawInput: string): number | null {
  const trimmed = rawInput.trim();
  if (!trimmed || !/^\d+(\.\d+)?$/.test(trimmed)) {
    return null;
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return null;
  }
  return clampPomodoroMinutes(parsed);
}

export function createPomodoroState(
  focusMinutes: number = DEFAULT_FOCUS_MINUTES,
  breakMinutes: number = DEFAULT_BREAK_MINUTES
): PomodoroState {
  const safeFocus = clampPomodoroMinutes(focusMinutes) ?? DEFAULT_FOCUS_MINUTES;
  const safeBreak = clampPomodoroMinutes(breakMinutes) ?? DEFAULT_BREAK_MINUTES;
  const totalSeconds = safeFocus * 60;
  return {
    phase: 'focus',
    status: 'idle',
    focusMinutes: safeFocus,
    breakMinutes: safeBreak,
    totalSeconds,
    remainingSeconds: totalSeconds,
    endTimeMs: null,
    completedSessions: 0,
    soundEnabled: true,
  };
}

export function setPomodoroFocusDuration(
  state: PomodoroState,
  minutes: number
): PomodoroState {
  const safeMinutes = clampPomodoroMinutes(minutes);
  if (safeMinutes === null) return state;
  const totalSeconds = safeMinutes * 60;
  return {
    ...state,
    phase: 'focus',
    status: 'idle',
    focusMinutes: safeMinutes,
    totalSeconds,
    remainingSeconds: totalSeconds,
    endTimeMs: null,
  };
}

export function startPomodoro(
  state: PomodoroState,
  nowMs: number = Date.now()
): PomodoroState {
  if (state.status === 'running') {
    return state;
  }
  const baseSeconds =
    state.status === 'completed' || state.remainingSeconds <= 0
      ? state.totalSeconds
      : state.remainingSeconds;
  return {
    ...state,
    status: 'running',
    remainingSeconds: baseSeconds,
    endTimeMs: nowMs + baseSeconds * 1000,
  };
}

export function pausePomodoro(
  state: PomodoroState,
  nowMs: number = Date.now()
): PomodoroState {
  if (state.status !== 'running' || state.endTimeMs === null) {
    return state;
  }
  const remainingSeconds = Math.max(
    0,
    Math.ceil((state.endTimeMs - nowMs) / 1000)
  );
  if (remainingSeconds <= 0) {
    return {
      ...state,
      status: 'completed',
      remainingSeconds: 0,
      endTimeMs: null,
      completedSessions:
        state.phase === 'focus'
          ? state.completedSessions + 1
          : state.completedSessions,
    };
  }
  return {
    ...state,
    status: 'paused',
    remainingSeconds,
    endTimeMs: null,
  };
}

export function resetPomodoro(state: PomodoroState): PomodoroState {
  const durationMinutes =
    state.phase === 'focus' ? state.focusMinutes : state.breakMinutes;
  const totalSeconds = durationMinutes * 60;
  return {
    ...state,
    status: 'idle',
    totalSeconds,
    remainingSeconds: totalSeconds,
    endTimeMs: null,
  };
}

export function switchPomodoroPhase(
  state: PomodoroState,
  phase: PomodoroPhase,
  autoStart: boolean = false,
  nowMs: number = Date.now()
): PomodoroState {
  const minutes = phase === 'focus' ? state.focusMinutes : state.breakMinutes;
  const totalSeconds = minutes * 60;
  const next: PomodoroState = {
    ...state,
    phase,
    status: 'idle',
    totalSeconds,
    remainingSeconds: totalSeconds,
    endTimeMs: null,
  };
  return autoStart ? startPomodoro(next, nowMs) : next;
}

export function tickPomodoro(
  state: PomodoroState,
  nowMs: number = Date.now()
): PomodoroState {
  if (state.status !== 'running' || state.endTimeMs === null) {
    return state;
  }
  const remainingSeconds = Math.max(
    0,
    Math.ceil((state.endTimeMs - nowMs) / 1000)
  );
  if (remainingSeconds <= 0) {
    return {
      ...state,
      status: 'completed',
      remainingSeconds: 0,
      endTimeMs: null,
      completedSessions:
        state.phase === 'focus'
          ? state.completedSessions + 1
          : state.completedSessions,
    };
  }
  if (remainingSeconds === state.remainingSeconds) {
    return state;
  }
  return {
    ...state,
    remainingSeconds,
  };
}

export function formatRemainingTime(remainingSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(remainingSeconds));
  const mins = Math.floor(safeSeconds / 60);
  const secs = safeSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function computeProgressRatio(state: PomodoroState): number {
  if (state.totalSeconds <= 0) return 0;
  const elapsed = Math.max(0, state.totalSeconds - state.remainingSeconds);
  return Math.max(0, Math.min(1, elapsed / state.totalSeconds));
}

export function didSessionJustComplete(
  prevState: PomodoroState,
  nextState: PomodoroState
): boolean {
  return prevState.status !== 'completed' && nextState.status === 'completed';
}

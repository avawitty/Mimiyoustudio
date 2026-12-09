/**
 * Editorial Haptics Engine
 *
 * Provides subtle, understated, yet coherent tactile feedback across reading plates,
 * optical typography/margin instruments, spread turns, and archival ZIP export completion.
 *
 * Strictly respects:
 *  - User preference (`enabled`, persisted in localStorage)
 *  - System `prefers-reduced-motion` accessibility preference
 *  - Slider detent throttling so continuous scrubbing feels crisp, never buzzy
 *  - Graceful no-op on environments without `navigator.vibrate` while still emitting
 *    a lightweight custom event (`mimi:editorial-haptic`) for subtle micro-visual detents.
 */

export type EditorialHapticCue =
  | 'page_turn'
  | 'plate_settle'
  | 'margin_tick'
  | 'preset_select'
  | 'boundary_resist'
  | 'export_complete'
  | 'ui_detent';

export interface EditorialHapticEventDetail {
  cue: EditorialHapticCue;
  pattern: number | number[];
  vibrated: boolean;
  timestamp: number;
}

export const MIMI_EDITORIAL_HAPTIC_EVENT = 'mimi:editorial-haptic';
const HAPTICS_PREF_STORAGE_KEY = 'mimi_editorial_haptics_enabled_v1';

/**
 * Calibrated vibration signatures (ms): restrained, crisp, paper-weight pulses.
 */
export const EDITORIAL_HAPTIC_PATTERNS: Record<EditorialHapticCue, number | number[]> = {
  /** Soft single-leaf turn detent */
  page_turn: 9,
  /** Poised double-pulse as a plate settles into view or switches reading mode */
  plate_settle: [6, 26, 10],
  /** Ultra-brief mechanical tick while scrubbing optical scale or margin sliders */
  margin_tick: 5,
  /** Clean tactile confirmation when switching editorial presets */
  preset_select: [7, 20, 7],
  /** Restrained edge resistance when hitting first/last reading plate */
  boundary_resist: [14, 24, 14],
  /** Dignified triad when the archival ZIP bundle finishes compiling */
  export_complete: [10, 32, 14, 28, 10],
  /** Minimal button/control tap detent */
  ui_detent: 6,
};

let lastTickAt = 0;
const TICK_MIN_INTERVAL_MS = 68;

export function resetEditorialHapticThrottleForTests(): void {
  lastTickAt = 0;
}

export function isReducedMotionPreferred(): boolean {
  try {
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function'
    ) {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
  } catch {
    // ignore environments without matchMedia
  }
  return false;
}

export function loadEditorialHapticsPreference(defaultValue = true): boolean {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(HAPTICS_PREF_STORAGE_KEY);
      if (raw === 'false') return false;
      if (raw === 'true') return true;
    }
  } catch {
    // ignore storage errors
  }
  return defaultValue;
}

export function saveEditorialHapticsPreference(enabled: boolean): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(HAPTICS_PREF_STORAGE_KEY, enabled ? 'true' : 'false');
    }
  } catch {
    // ignore storage errors
  }
}

export function triggerEditorialHaptic(
  cue: EditorialHapticCue,
  options?: {
    enabled?: boolean;
    reducedMotion?: boolean;
    now?: number;
  }
): boolean {
  const enabled =
    typeof options?.enabled === 'boolean'
      ? options.enabled
      : loadEditorialHapticsPreference(true);
  if (!enabled) return false;

  const reducedMotion =
    typeof options?.reducedMotion === 'boolean'
      ? options.reducedMotion
      : isReducedMotionPreferred();
  if (reducedMotion) return false;

  const now = typeof options?.now === 'number' ? options.now : Date.now();
  if (cue === 'margin_tick') {
    if (now - lastTickAt < TICK_MIN_INTERVAL_MS) {
      return false;
    }
    lastTickAt = now;
  }

  const pattern = EDITORIAL_HAPTIC_PATTERNS[cue];
  let vibrated = false;

  try {
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.vibrate === 'function'
    ) {
      vibrated = Boolean(navigator.vibrate(pattern));
    }
  } catch {
    vibrated = false;
  }

  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      const detail: EditorialHapticEventDetail = {
        cue,
        pattern,
        vibrated,
        timestamp: now,
      };
      window.dispatchEvent(new CustomEvent(MIMI_EDITORIAL_HAPTIC_EVENT, { detail }));
    }
  } catch {
    // ignore dispatch errors in non-DOM contexts
  }

  return true;
}

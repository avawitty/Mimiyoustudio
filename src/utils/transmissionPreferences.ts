export interface TransmissionPreferences {
  dailyTransmission: boolean;
  marginalia: boolean;
  memos: boolean;
  missives: boolean;
  meows: boolean;
  purrs: boolean;
  doNotDisturb: boolean;
  updatedAt?: number;
}

export type TransmissionChannelKey = keyof Omit<TransmissionPreferences, 'updatedAt'>;

export interface TransmissionChannelMeta {
  key: TransmissionChannelKey;
  label: string;
  description: string;
  isSleepMode?: boolean;
}

export const TRANSMISSION_CHANNELS: readonly TransmissionChannelMeta[] = [
  {
    key: 'dailyTransmission',
    label: 'Daily Transmission',
    description: 'Your personalized creative dispatch.',
  },
  {
    key: 'marginalia',
    label: 'Marginalia',
    description: 'Observations from Asterism.',
  },
  {
    key: 'memos',
    label: 'Memos',
    description: 'Activity, reminders and production updates.',
  },
  {
    key: 'missives',
    label: 'Missives',
    description: 'Editorial correspondence delivered by email.',
  },
  {
    key: 'meows',
    label: 'Meows',
    description: 'Occasional audible notifications.',
  },
  {
    key: 'purrs',
    label: 'Purrs',
    description: 'Haptic feedback.',
  },
  {
    key: 'doNotDisturb',
    label: 'Do Not Disturb',
    description: 'Let Mimi sleep.',
    isSleepMode: true,
  },
] as const;

export const DEFAULT_TRANSMISSION_PREFERENCES: TransmissionPreferences = {
  dailyTransmission: true,
  marginalia: true,
  memos: true,
  missives: false,
  meows: false,
  purrs: true,
  doNotDisturb: false,
};

export const TRANSMISSIONS_CHANGED_EVENT = 'mimi:transmissions-changed';
const ACTIVE_TRANSMISSIONS_KEY = 'mimi_transmissions_active';

function storageKeyForUid(uid?: string): string {
  const clean = (uid || '').trim();
  return clean ? `mimi_transmissions_${clean}` : ACTIVE_TRANSMISSIONS_KEY;
}

export function normalizeTransmissionPreferences(
  raw?: Partial<TransmissionPreferences> | null
): TransmissionPreferences {
  return {
    dailyTransmission:
      typeof raw?.dailyTransmission === 'boolean'
        ? raw.dailyTransmission
        : DEFAULT_TRANSMISSION_PREFERENCES.dailyTransmission,
    marginalia:
      typeof raw?.marginalia === 'boolean'
        ? raw.marginalia
        : DEFAULT_TRANSMISSION_PREFERENCES.marginalia,
    memos:
      typeof raw?.memos === 'boolean' ? raw.memos : DEFAULT_TRANSMISSION_PREFERENCES.memos,
    missives:
      typeof raw?.missives === 'boolean'
        ? raw.missives
        : DEFAULT_TRANSMISSION_PREFERENCES.missives,
    meows:
      typeof raw?.meows === 'boolean' ? raw.meows : DEFAULT_TRANSMISSION_PREFERENCES.meows,
    purrs:
      typeof raw?.purrs === 'boolean' ? raw.purrs : DEFAULT_TRANSMISSION_PREFERENCES.purrs,
    doNotDisturb:
      typeof raw?.doNotDisturb === 'boolean'
        ? raw.doNotDisturb
        : DEFAULT_TRANSMISSION_PREFERENCES.doNotDisturb,
    ...(typeof raw?.updatedAt === 'number' ? { updatedAt: raw.updatedAt } : {}),
  };
}

export function loadTransmissionPreferences(uid?: string): TransmissionPreferences {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ...DEFAULT_TRANSMISSION_PREFERENCES };
  }
  try {
    const raw =
      (uid ? window.localStorage.getItem(storageKeyForUid(uid)) : null) ||
      window.localStorage.getItem(ACTIVE_TRANSMISSIONS_KEY);
    if (!raw) return { ...DEFAULT_TRANSMISSION_PREFERENCES };
    return normalizeTransmissionPreferences(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_TRANSMISSION_PREFERENCES };
  }
}

export function saveTransmissionPreferences(
  prefs: Partial<TransmissionPreferences>,
  uid?: string
): TransmissionPreferences {
  const normalized: TransmissionPreferences = {
    ...normalizeTransmissionPreferences(prefs),
    updatedAt: Date.now(),
  };
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const serialized = JSON.stringify(normalized);
      if (uid) {
        window.localStorage.setItem(storageKeyForUid(uid), serialized);
      }
      window.localStorage.setItem(ACTIVE_TRANSMISSIONS_KEY, serialized);
      window.dispatchEvent(
        new CustomEvent(TRANSMISSIONS_CHANGED_EVENT, {
          detail: { uid: uid || null, preferences: normalized },
        })
      );
    } catch {
      // Ignore quota/private-mode storage errors
    }
  }
  return normalized;
}

export function arePurrsEnabled(uid?: string): boolean {
  const prefs = loadTransmissionPreferences(uid);
  return !prefs.doNotDisturb && prefs.purrs;
}

export function areMeowsEnabled(uid?: string): boolean {
  const prefs = loadTransmissionPreferences(uid);
  return !prefs.doNotDisturb && prefs.meows;
}

export function isDailyTransmissionEnabled(uid?: string): boolean {
  const prefs = loadTransmissionPreferences(uid);
  return !prefs.doNotDisturb && prefs.dailyTransmission;
}

/**
 * Plays a brief, gentle soft chime cue when audible notifications ("Meows") are enabled.
 */
export function playMeowCue(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(840, now + 0.085);
    osc.frequency.exponentialRampToValueAtTime(540, now + 0.24);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.045, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.28);
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 400);
  } catch {
    // Ignore autoplay/WebAudio restrictions
  }
}

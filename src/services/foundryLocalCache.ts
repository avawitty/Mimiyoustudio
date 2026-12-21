import {
  createDefaultFoundryPreset,
  createStarterFoundryPresets,
  type FoundryMotifItem,
  type FoundryPlatePreset,
} from '../utils/foundryPlateEngine';

const FOUNDRY_PRESETS_CACHE_PREFIX = 'mimi_foundry_presets_v1_';
const FOUNDRY_MOTIFS_CACHE_PREFIX = 'mimi_foundry_motifs_v1_';

export function normalizeFoundryUid(uid?: string | null): string {
  const trimmed = typeof uid === 'string' ? uid.trim() : '';
  if (!trimmed || trimmed === 'guest' || trimmed === 'ghost_user') {
    return 'ghost_user';
  }
  return trimmed;
}

function cacheKey(prefix: string, uid?: string | null): string {
  return `${prefix}${normalizeFoundryUid(uid)}`;
}

function readLocalWithLegacyFallback(prefix: string, uid?: string | null): string | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  const primary = window.localStorage.getItem(cacheKey(prefix, uid));
  if (primary) return primary;
  const normalized = normalizeFoundryUid(uid);
  if (normalized === 'ghost_user') {
    const legacyGuest = window.localStorage.getItem(`${prefix}guest`);
    if (legacyGuest) return legacyGuest;
  }
  return null;
}

export function getLocalFoundryPresets(uid?: string | null): FoundryPlatePreset[] {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createStarterFoundryPresets();
  }
  try {
    const raw = readLocalWithLegacyFallback(FOUNDRY_PRESETS_CACHE_PREFIX, uid);
    if (!raw) return createStarterFoundryPresets();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return createStarterFoundryPresets();
    }
    return parsed.map((item) => createDefaultFoundryPreset(item));
  } catch {
    return createStarterFoundryPresets();
  }
}

export function saveLocalFoundryPresets(presets: FoundryPlatePreset[], uid?: string | null): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const normalizedUid = normalizeFoundryUid(uid);
    const serialized = JSON.stringify(presets);
    window.localStorage.setItem(`${FOUNDRY_PRESETS_CACHE_PREFIX}${normalizedUid}`, serialized);
    if (normalizedUid === 'ghost_user') {
      window.localStorage.setItem(`${FOUNDRY_PRESETS_CACHE_PREFIX}guest`, serialized);
    }
    window.dispatchEvent(new CustomEvent('mimi:foundry-updated', { detail: { uid: normalizedUid } }));
  } catch {
    // Non-fatal quota error
  }
}

export function getLocalFoundryMotifs(uid?: string | null): FoundryMotifItem[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = readLocalWithLegacyFallback(FOUNDRY_MOTIFS_CACHE_PREFIX, uid);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalFoundryMotifs(motifs: FoundryMotifItem[], uid?: string | null): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const normalizedUid = normalizeFoundryUid(uid);
    const serialized = JSON.stringify(motifs);
    window.localStorage.setItem(`${FOUNDRY_MOTIFS_CACHE_PREFIX}${normalizedUid}`, serialized);
    if (normalizedUid === 'ghost_user') {
      window.localStorage.setItem(`${FOUNDRY_MOTIFS_CACHE_PREFIX}guest`, serialized);
    }
    window.dispatchEvent(new CustomEvent('mimi:foundry-updated', { detail: { uid: normalizedUid } }));
  } catch {
    // Non-fatal quota error
  }
}

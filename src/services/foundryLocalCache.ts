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

const FOUNDRY_RECENTS_CACHE_PREFIX = 'mimi_foundry_recents_v1_';
const MAX_RECENT_FOUNDRY_CUSTOMIZATIONS = 12;

export interface FoundryRecentCustomization {
  id: string;
  sourcePresetId: string;
  name: string;
  savedAt: number;
  fingerprint: string;
  preset: FoundryPlatePreset;
}

function computePresetFingerprint(preset: FoundryPlatePreset): string {
  try {
    const copy = {
      name: preset.name,
      repertoire: preset.repertoire,
      composition: preset.composition,
      metadata: preset.metadata,
      imprint: preset.imprint,
      surface: preset.surface,
      hasLayers: Boolean(preset.customLayeredPlate),
      layersUpdatedAt: (preset.customLayeredPlate as any)?.updatedAt || null,
    };
    const str = JSON.stringify(copy);
    let h = 2166136261;
    for (let i = 0; i < str.length; i += 1) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h.toString(16).padStart(8, '0');
  } catch {
    return String(Date.now());
  }
}

export function getLocalRecentFoundryCustomizations(
  uid?: string | null
): FoundryRecentCustomization[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = readLocalWithLegacyFallback(FOUNDRY_RECENTS_CACHE_PREFIX, uid);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && item.id && item.preset)
      .map((item) => ({
        id: String(item.id),
        sourcePresetId: String(item.sourcePresetId || item.preset.id || 'default'),
        name: String(item.name || item.preset.name || 'Saved Plate'),
        savedAt: typeof item.savedAt === 'number' ? item.savedAt : Date.now(),
        fingerprint: String(item.fingerprint || ''),
        preset: createDefaultFoundryPreset(item.preset),
      }))
      .sort((a, b) => b.savedAt - a.savedAt)
      .slice(0, MAX_RECENT_FOUNDRY_CUSTOMIZATIONS);
  } catch {
    return [];
  }
}

export function saveLocalRecentFoundryCustomization(
  preset: FoundryPlatePreset,
  uid?: string | null
): FoundryRecentCustomization[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const normalizedUid = normalizeFoundryUid(uid);
    const snapshot = createDefaultFoundryPreset({
      ...preset,
      isDefault: false,
      updatedAt: Date.now(),
    });
    const fingerprint = computePresetFingerprint(snapshot);
    const existing = getLocalRecentFoundryCustomizations(uid);
    const deduped = existing.filter((item) => item.fingerprint !== fingerprint);
    const entry: FoundryRecentCustomization = {
      id: `recent_${fingerprint}_${Date.now().toString(36)}`,
      sourcePresetId: preset.id,
      name: preset.name || 'House Plate',
      savedAt: Date.now(),
      fingerprint,
      preset: snapshot,
    };
    const next = [entry, ...deduped].slice(0, MAX_RECENT_FOUNDRY_CUSTOMIZATIONS);
    const serialized = JSON.stringify(next);
    window.localStorage.setItem(`${FOUNDRY_RECENTS_CACHE_PREFIX}${normalizedUid}`, serialized);
    if (normalizedUid === 'ghost_user') {
      window.localStorage.setItem(`${FOUNDRY_RECENTS_CACHE_PREFIX}guest`, serialized);
    }
    window.dispatchEvent(new CustomEvent('mimi:foundry-updated', { detail: { uid: normalizedUid } }));
    return next;
  } catch {
    return getLocalRecentFoundryCustomizations(uid);
  }
}

export function removeLocalRecentFoundryCustomization(
  recentId: string,
  uid?: string | null
): FoundryRecentCustomization[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const normalizedUid = normalizeFoundryUid(uid);
    const next = getLocalRecentFoundryCustomizations(uid).filter((item) => item.id !== recentId);
    const serialized = JSON.stringify(next);
    window.localStorage.setItem(`${FOUNDRY_RECENTS_CACHE_PREFIX}${normalizedUid}`, serialized);
    if (normalizedUid === 'ghost_user') {
      window.localStorage.setItem(`${FOUNDRY_RECENTS_CACHE_PREFIX}guest`, serialized);
    }
    window.dispatchEvent(new CustomEvent('mimi:foundry-updated', { detail: { uid: normalizedUid } }));
    return next;
  } catch {
    return getLocalRecentFoundryCustomizations(uid);
  }
}


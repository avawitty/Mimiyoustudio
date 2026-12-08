import { workspaceRecords, saveWorkspaceRecord } from './workspaceRecords';
import { uploadMediaToStorage, isCloudUser } from './firebase';
import {
  BUILTIN_FOUNDRY_MOTIFS,
  createDefaultFoundryPreset,
  createStarterFoundryPresets,
  sanitizeSvgToDataUri,
  type FoundryMotifItem,
  type FoundryPlatePreset,
} from '../utils/foundryPlateEngine';

const FOUNDRY_PRESETS_CACHE_PREFIX = 'mimi_foundry_presets_v1_';
const FOUNDRY_MOTIFS_CACHE_PREFIX = 'mimi_foundry_motifs_v1_';
const FOUNDRY_ACTIVE_SESSION_KEY = 'mimi_foundry_session_preset_id_v1';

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

/**
 * Synchronously resolves the active Foundry plate preset for an account
 * (honoring an optional session-scoped Studio override when set).
 */
export function resolveActiveFoundryPresetSync(
  uid?: string | null,
  explicitPresetId?: string | null
): { preset: FoundryPlatePreset; customMotifs: FoundryMotifItem[] } {
  const presets = getLocalFoundryPresets(uid);
  const customMotifs = getLocalFoundryMotifs(uid);
  let targetId = explicitPresetId || null;
  if (!targetId && typeof window !== 'undefined' && window.sessionStorage) {
    targetId = window.sessionStorage.getItem(FOUNDRY_ACTIVE_SESSION_KEY);
  }
  const matched =
    (targetId ? presets.find((p) => p.id === targetId) : undefined) ||
    presets.find((p) => p.isDefault) ||
    presets[0] ||
    createDefaultFoundryPreset();
  return { preset: matched, customMotifs };
}

export function setStudioSessionFoundryPresetId(presetId: string | null): void {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    if (presetId) {
      window.sessionStorage.setItem(FOUNDRY_ACTIVE_SESSION_KEY, presetId);
    } else {
      window.sessionStorage.removeItem(FOUNDRY_ACTIVE_SESSION_KEY);
    }
    window.dispatchEvent(new CustomEvent('mimi:foundry-session-changed', { detail: { presetId } }));
  } catch {
    // Non-fatal
  }
}

export function getStudioSessionFoundryPresetId(): string | null {
  if (typeof window === 'undefined' || !window.sessionStorage) return null;
  try {
    return window.sessionStorage.getItem(FOUNDRY_ACTIVE_SESSION_KEY);
  } catch {
    return null;
  }
}

export async function fetchCompleteFoundryPresets(uid?: string | null): Promise<FoundryPlatePreset[]> {
  const local = getLocalFoundryPresets(uid);
  if (!uid || !isCloudUser(uid)) {
    return local;
  }
  try {
    const cloudList = await workspaceRecords.list<FoundryPlatePreset>(uid, 'foundryPlates', local);
    const normalized = (cloudList.length > 0 ? cloudList : createStarterFoundryPresets())
      .map((item) => createDefaultFoundryPreset(item))
      .sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || (b.updatedAt || 0) - (a.updatedAt || 0));
    if (!normalized.some((p) => p.isDefault) && normalized.length > 0) {
      normalized[0] = { ...normalized[0], isDefault: true };
    }
    saveLocalFoundryPresets(normalized, uid);
    return normalized;
  } catch {
    return local;
  }
}

export async function saveFoundryPresetForAccount(
  uid: string | null | undefined,
  preset: FoundryPlatePreset,
  options: { makeDefault?: boolean } = {}
): Promise<FoundryPlatePreset[]> {
  const current = getLocalFoundryPresets(uid);
  const now = Date.now();
  const nextPreset: FoundryPlatePreset = createDefaultFoundryPreset({
    ...preset,
    isDefault: options.makeDefault ? true : preset.isDefault,
    updatedAt: now,
  });

  let updatedList: FoundryPlatePreset[] = current.some((p) => p.id === nextPreset.id)
    ? current.map((p) =>
        p.id === nextPreset.id
          ? nextPreset
          : options.makeDefault
          ? { ...p, isDefault: false }
          : p
      )
    : [
        nextPreset,
        ...current.map((p) => (options.makeDefault ? { ...p, isDefault: false } : p)),
      ];

  if (!updatedList.some((p) => p.isDefault) && updatedList.length > 0) {
    updatedList = updatedList.map((p, idx) => (idx === 0 ? { ...p, isDefault: true } : p));
  }

  saveLocalFoundryPresets(updatedList, uid);

  if (uid && isCloudUser(uid)) {
    const toPersist = options.makeDefault
      ? updatedList
      : [nextPreset];
    await Promise.all(
      toPersist.map((item) =>
        saveWorkspaceRecord(uid, 'foundryPlates', item).catch(() => undefined)
      )
    );
  }

  return updatedList;
}

export async function deleteFoundryPresetForAccount(
  uid: string | null | undefined,
  presetId: string
): Promise<FoundryPlatePreset[]> {
  const current = getLocalFoundryPresets(uid);
  let remaining = current.filter((p) => p.id !== presetId);
  if (remaining.length === 0) {
    remaining = [createDefaultFoundryPreset()];
  } else if (!remaining.some((p) => p.isDefault)) {
    remaining[0] = { ...remaining[0], isDefault: true, updatedAt: Date.now() };
  }
  saveLocalFoundryPresets(remaining, uid);

  if (uid && isCloudUser(uid)) {
    await workspaceRecords.remove(uid, 'foundryPlates', presetId).catch(() => undefined);
    if (remaining[0]?.isDefault) {
      await saveWorkspaceRecord(uid, 'foundryPlates', remaining[0]).catch(() => undefined);
    }
  }
  return remaining;
}

export async function fetchCompleteFoundryMotifs(uid?: string | null): Promise<FoundryMotifItem[]> {
  const local = getLocalFoundryMotifs(uid);
  if (!uid || !isCloudUser(uid)) {
    return local;
  }
  try {
    const list = await workspaceRecords.list<FoundryMotifItem>(uid, 'foundryMotifs', local);
    const cleaned = list
      .filter((m) => m && m.id && m.svgInnerMarkup)
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    saveLocalFoundryMotifs(cleaned, uid);
    return cleaned;
  } catch {
    return local;
  }
}

export async function saveFoundryMotifForAccount(
  uid: string | null | undefined,
  motif: FoundryMotifItem
): Promise<FoundryMotifItem[]> {
  const current = getLocalFoundryMotifs(uid);
  const next = [motif, ...current.filter((m) => m.id !== motif.id)];
  saveLocalFoundryMotifs(next, uid);

  if (uid && isCloudUser(uid)) {
    await saveWorkspaceRecord(uid, 'foundryMotifs', motif).catch(() => undefined);
  }
  return next;
}

export async function deleteFoundryMotifForAccount(
  uid: string | null | undefined,
  motifId: string
): Promise<FoundryMotifItem[]> {
  if (BUILTIN_FOUNDRY_MOTIFS.some((b) => b.id === motifId)) {
    return getLocalFoundryMotifs(uid);
  }
  const current = getLocalFoundryMotifs(uid);
  const next = current.filter((m) => m.id !== motifId);
  saveLocalFoundryMotifs(next, uid);

  if (uid && isCloudUser(uid)) {
    await workspaceRecords.remove(uid, 'foundryMotifs', motifId).catch(() => undefined);
  }
  return next;
}

/**
 * Safely uploads an imprint logo (SVG, PNG, WEBP <= 2 MB) to Firebase Storage
 * for signed-in cloud accounts, or returns a sanitized SVG / compact data URI
 * for local/offline usage.
 */
export async function uploadFoundryImprintMark(
  uid: string | null | undefined,
  file: File,
  slot: 'primary' | 'secondary' | 'light' | 'dark'
): Promise<string> {
  const allowedTypes = ['image/svg+xml', 'image/png', 'image/webp'];
  const isSvg = file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg');
  if (!isSvg && !allowedTypes.includes(file.type)) {
    throw new Error('Imprint marks must be SVG, PNG, or WEBP files.');
  }
  if (file.size > 2 * 1024 * 1024) {
    throw new Error('Imprint marks must be 2 MB or smaller.');
  }

  if (isSvg) {
    const text = await file.text();
    const safeUri = sanitizeSvgToDataUri(text);
    if (!safeUri) {
      throw new Error('Could not parse a valid SVG vector mark from this file.');
    }
    return safeUri;
  }

  // Resize PNG/WEBP imprint marks to a compact, crisp self-contained data URI (<= 512px)
  // so they render reliably inside <img src="data:image/svg+xml..."> plates and high-res exports
  // without browser cross-origin SVG subresource blocking.
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected imprint mark file.'));
    reader.readAsDataURL(file);
  });

  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return rawDataUrl;
  }

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image decode failed'));
      el.src = rawDataUrl;
    });
    const maxDim = 512;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const w = Math.max(1, Math.round((img.naturalWidth || maxDim) * scale));
    const h = Math.max(1, Math.round((img.naturalHeight || maxDim) * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return rawDataUrl;
    ctx.drawImage(img, 0, 0, w, h);
    const compacted = canvas.toDataURL('image/png');
    if (uid && isCloudUser(uid)) {
      // Optionally mirror original asset to cloud specimens archive without blocking inline rendering
      void uploadMediaToStorage(uid, 'specimens', file, `foundry_imprint_${slot}_${Date.now()}`).catch(() => undefined);
    }
    return compacted.length < rawDataUrl.length ? compacted : rawDataUrl;
  } catch {
    return rawDataUrl;
  }
}

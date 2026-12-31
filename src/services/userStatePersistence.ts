import { openVaultDatabase, IDB_VAULT_STORES } from './idbVault';
import { safeStorageSet } from './localArchive';
import type { UserProfile, TailorCalibrationInput, TasteProfileVersion } from '../types';

export interface SavedState<T> {
  mutationId: string;
  changeId?: string;
  uid: string;
  createdAt: number;
  payload: T;
  revision: number;
  pending: boolean;
}

export interface TailorDraft {
  calibration: TailorCalibrationInput;
  brand: Record<string, string>;
  customFonts: Array<{ name: string; url: string; source: 'upload' | 'fetched' }>;
  manifestationUrl: string;
  versions: TasteProfileVersion[];
}

export class SaveConflictError extends Error {
  constructor() {
    super('A newer version was saved elsewhere. Your changes remain on this device; load the account version to resolve this conflict.');
    this.name = 'SaveConflictError';
  }
}

export function assertRevision(expected: number, actual: number) {
  if (expected !== actual) throw new SaveConflictError();
}

const stateKey = (uid: string, kind: string) => `mimi_user_state_v1_${uid}_${kind}`;
function assertSavedStateIdentity(state: SavedState<unknown> | null, uid: string, kind: string): void {
  if (state && (state.uid !== uid || state.mutationId !== stateKey(uid, kind))) {
    throw new Error('The saved account state has mismatched ownership. Preserve the archive and recover it before editing.');
  }
}

/** Uses the existing exportable vault outbox, including for drafts too large for localStorage. */
export async function readSavedState<T>(uid: string, kind: string): Promise<SavedState<T> | null> {
  const key = stateKey(uid, kind);
  let stored: SavedState<T> | null = null;
  const opened = await openVaultDatabase();
  if (opened.ok && opened.data) {
    const db = opened.data;
    try {
      const record = await new Promise<SavedState<T> | null>((resolve, reject) => {
        const tx = db.transaction(IDB_VAULT_STORES.SYNC_OUTBOX, 'readonly');
        const request = tx.objectStore(IDB_VAULT_STORES.SYNC_OUTBOX).get(key);
        tx.oncomplete = () => resolve(request.result || null);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error || new Error('Reading saved draft was interrupted.'));
      });
      assertSavedStateIdentity(record, uid, kind);
      stored = record;
    } finally { db.close(); }
  }
  try {
    const raw = localStorage.getItem(key);
    const fallback: SavedState<T> | null = raw ? JSON.parse(raw) : null;
    assertSavedStateIdentity(fallback, uid, kind);
    return fallback && (!stored || fallback.createdAt > stored.createdAt) ? fallback : stored;
  } catch (error) {
    if (stored) return stored;
    throw error;
  }
}

const localStateQueues = new Map<string, Promise<unknown>>();
const syncStateQueues = new Map<string, Promise<unknown>>();
function ordered<T>(queues: Map<string, Promise<unknown>>, key: string, operation: () => Promise<T>): Promise<T> {
  const next = (queues.get(key) || Promise.resolve()).catch(() => {}).then(operation);
  queues.set(key, next);
  return next;
}
export const queueSavedStateSync = <T>(uid: string, kind: string, operation: () => Promise<T>) =>
  ordered(syncStateQueues, stateKey(uid, kind), operation);

export function updateSavedState<T>(uid: string, kind: string, change: (previous: SavedState<T> | null) => SavedState<T>): Promise<SavedState<T>> {
  const key = stateKey(uid, kind);
  return ordered(localStateQueues, key, async () => {
    let fallback: SavedState<T> | null = null;
    try { fallback = JSON.parse(localStorage.getItem(key) || 'null'); } catch {}
    const opened = await openVaultDatabase();
    if (opened.ok && opened.data) {
      const db = opened.data;
      try {
        return await new Promise<SavedState<T>>((resolve, reject) => {
          const tx = db.transaction(IDB_VAULT_STORES.SYNC_OUTBOX, 'readwrite');
          const store = tx.objectStore(IDB_VAULT_STORES.SYNC_OUTBOX);
          const request = store.get(key);
          let result: SavedState<T>;
          let failure: unknown;
          request.onsuccess = () => {
            try {
              const stored = request.result || null;
              const previous = fallback && (!stored || fallback.createdAt > stored.createdAt) ? fallback : stored;
              assertSavedStateIdentity(previous, uid, kind);
              result = change(previous);
              assertSavedStateIdentity(result, uid, kind);
              store.put(result);
            }
            catch (error) { failure = error; tx.abort(); }
          };
          tx.oncomplete = () => resolve(result);
          tx.onerror = tx.onabort = () => reject(failure || tx.error || new Error('Saving the draft was interrupted.'));
        });
      } finally { db.close(); }
    }
    const raw = localStorage.getItem(key);
    const previous = raw ? JSON.parse(raw) : null;
    assertSavedStateIdentity(previous, uid, kind);
    const result = change(previous);
    assertSavedStateIdentity(result, uid, kind);
    const saved = safeStorageSet(key, JSON.stringify(result));
    if (!saved.ok) throw new Error('Could not save on this device. Keep this page open and free storage before retrying.');
    return result;
  });
}

export function writeSavedState<T>(uid: string, kind: string, payload: T, revision = 0, pending = true): Promise<SavedState<T>> {
  const snapshot = JSON.parse(JSON.stringify(payload));
  return updateSavedState(uid, kind, previous => ({
    mutationId: stateKey(uid, kind), uid, payload: snapshot, changeId: crypto.randomUUID(),
    revision: Math.max(previous?.revision || 0, revision), pending, createdAt: Date.now(),
  }));
}

export function acknowledgeSavedState<T>(uid: string, kind: string, sent: SavedState<T>, revision: number): Promise<SavedState<T>> {
  return updateSavedState(uid, kind, previous => {
    if (!previous) throw new Error('The local draft is unavailable.');
    if (previous.revision > revision) return previous;
    const matches = sent.changeId ? previous.changeId === sent.changeId : JSON.stringify(previous.payload) === JSON.stringify(sent.payload);
    return { ...previous, revision: Math.max(previous.revision, revision), pending: matches ? false : previous.pending };
  });
}

export function acceptRemoteSavedState<T>(uid: string, kind: string, payload: T, revision: number): Promise<SavedState<T>> {
  return updateSavedState(uid, kind, previous => previous && (previous.pending || previous.revision > revision) ? previous : ({
    mutationId: stateKey(uid, kind), uid, payload, revision, changeId: crypto.randomUUID(), pending: false, createdAt: Date.now(),
  }));
}

// Only user-editable identity/preferences belong in this client-written snapshot.
// Billing entitlements and authentication claims are deliberately excluded.
const profileFields = [
  'uid', 'handle', 'displayName', 'photoURL', 'processingMode', 'currentSeason', 'coreNeed',
  'createdAt', 'isSwan', 'discoverableByHandle', 'preferredLanguage', 'tasteProfile',
  'frequencyProfile', 'aestheticFrequency', 'celestialProfile', 'tasteReadingProfile', 'activeStyleDna',
] as const;

export function serializeProfile(profile: UserProfile): string {
  const data = Object.fromEntries(profileFields.filter(key => profile[key] !== undefined).map(key => [key, profile[key]]));
  const json = JSON.stringify(data);
  if (new TextEncoder().encode(json).length > 700_000) throw new Error('Profile is too large to sync. Your existing saved profile has been retained.');
  return json;
}

export function deserializeProfile(json: string, uid: string): UserProfile {
  const data = JSON.parse(json);
  if (data.uid !== uid || typeof data.handle !== 'string' || !data.handle.trim()) throw new Error('Saved profile is invalid.');
  return Object.fromEntries(profileFields.filter(key => data[key] !== undefined).map(key => [key, data[key]])) as unknown as UserProfile;
}

export function reconcileProfile(local: UserProfile | null, cloud: UserProfile): UserProfile {
  if (!local || local.uid !== cloud.uid) return cloud;
  // Legacy cloud records are a lossy projection (including 500-character text limits).
  // Preserve the complete same-account local record when first migrating to snapshots.
  if (!cloud.cloudRevision) return { ...cloud, ...local, cloudRevision: 0, syncStatus: 'local' };
  const merged = { ...local, ...cloud, tasteProfile: { ...local.tasteProfile, ...cloud.tasteProfile } };
  return local.syncStatus === 'local' || local.syncStatus === 'failed' ? local : merged;
}

import { openVaultDatabase, IDB_VAULT_STORES } from './idbVault';
import { safeStorageSet } from './localArchive';
import { recordKey, type DurableRecord, type RecordFamily, type RecordLocalStore } from './durableRecords';

function assertLocalIdentity(record: DurableRecord, uid: string, family: RecordFamily, id = record?.id): void {
  if (!record || record.uid !== uid || record.recordFamily !== family || record.id !== id || record.mutationId !== recordKey(uid, family, id)) {
    throw new Error('The saved record identity does not match this account. Preserve the archive and recover it before editing.');
  }
}

const MAX_HISTORY_PER_RECORD: Partial<Record<RecordFamily, number>> = {
  worktable: 1,
  wardrobeDrafts: 1,
};
const DEFAULT_MAX_HISTORY_PER_RECORD = 1;

function pruneHistoryKeysInStore(
  store: IDBObjectStore,
  historyPrefix: string,
  keepCount: number
): void {
  if (typeof IDBKeyRange === 'undefined') return;
  const range = IDBKeyRange.bound(historyPrefix, `${historyPrefix}\uffff`);
  const keys: IDBValidKey[] = [];
  const cursorReq =
    typeof store.openKeyCursor === 'function'
      ? store.openKeyCursor(range)
      : store.openCursor(range);
  cursorReq.onsuccess = () => {
    const cursor = cursorReq.result;
    if (cursor) {
      keys.push(cursor.primaryKey);
      cursor.continue();
      return;
    }
    if (keys.length <= keepCount) return;
    if (keepCount <= 0) {
      for (const k of keys) {
        try {
          store.delete(k);
        } catch {}
      }
      return;
    }
    const entries: { key: IDBValidKey; createdAt: number }[] = [];
    let pending = keys.length;
    for (const key of keys) {
      const getReq = store.get(key);
      getReq.onsuccess = () => {
        const val = getReq.result as DurableRecord | undefined;
        entries.push({ key, createdAt: val?.createdAt || 0 });
        pending -= 1;
        if (pending === 0) {
          entries.sort((a, b) => b.createdAt - a.createdAt);
          for (let i = keepCount; i < entries.length; i += 1) {
            try {
              store.delete(entries[i].key);
            } catch {}
          }
        }
      };
      getReq.onerror = () => {
        pending -= 1;
      };
    }
  };
}

/** Sweep accumulated :history: snapshots across SYNC_OUTBOX using key-only cursors so active records are never deserialized into RAM. */
export async function pruneLocalRecordHistory(maxPerRecord = DEFAULT_MAX_HISTORY_PER_RECORD): Promise<number> {
  const opened = await openVaultDatabase();
  if (!opened.ok || !opened.data) return 0;
  const db = opened.data;
  try {
    return await new Promise<number>((resolve) => {
      const tx = db.transaction(IDB_VAULT_STORES.SYNC_OUTBOX, 'readwrite');
      const store = tx.objectStore(IDB_VAULT_STORES.SYNC_OUTBOX);
      const groupedKeys = new Map<string, IDBValidKey[]>();
      let deletedCount = 0;
      const req =
        typeof store.openKeyCursor === 'function'
          ? store.openKeyCursor()
          : store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          const primaryKey = String(cursor.primaryKey || '');
          const idx = primaryKey.indexOf(':history:');
          if (idx > 0) {
            const baseKey = primaryKey.slice(0, idx);
            const list = groupedKeys.get(baseKey) || [];
            list.push(cursor.primaryKey);
            groupedKeys.set(baseKey, list);
          }
          cursor.continue();
          return;
        }
        groupedKeys.forEach((keys, baseKey) => {
          const limitForKey = baseKey.includes('_worktable_')
            ? Math.min(maxPerRecord, 1)
            : maxPerRecord;
          if (keys.length <= limitForKey) return;
          if (limitForKey <= 0) {
            for (const key of keys) {
              try {
                store.delete(key);
                deletedCount += 1;
              } catch {}
            }
            return;
          }
          const entries: { key: IDBValidKey; createdAt: number }[] = [];
          let remaining = keys.length;
          for (const key of keys) {
            const getReq = store.get(key);
            getReq.onsuccess = () => {
              const val = getReq.result as DurableRecord | undefined;
              entries.push({ key, createdAt: val?.createdAt || 0 });
              remaining -= 1;
              if (remaining === 0) {
                entries.sort((a, b) => b.createdAt - a.createdAt);
                for (let i = limitForKey; i < entries.length; i += 1) {
                  try {
                    store.delete(entries[i].key);
                    deletedCount += 1;
                  } catch {}
                }
              }
            };
            getReq.onerror = () => {
              remaining -= 1;
            };
          }
        });
      };
      tx.oncomplete = () => resolve(deletedCount);
      tx.onerror = tx.onabort = () => resolve(deletedCount);
    });
  } catch {
    return 0;
  } finally {
    db.close();
  }
}

let sharedVaultDb: IDBDatabase | null = null;
let sharedVaultDbPromise: Promise<IDBDatabase | null> | null = null;
let sharedVaultIdbFactory: IDBFactory | null = null;

async function acquireSharedVaultDb(): Promise<IDBDatabase | null> {
  const currentFactory = typeof indexedDB !== 'undefined' ? indexedDB : null;
  if (sharedVaultIdbFactory && currentFactory !== sharedVaultIdbFactory) {
    if (sharedVaultDb) {
      try {
        sharedVaultDb.close();
      } catch {}
    }
    sharedVaultDb = null;
    sharedVaultDbPromise = null;
    sharedVaultIdbFactory = null;
  }
  if (sharedVaultDb) {
    try {
      if (sharedVaultDb.objectStoreNames.contains(IDB_VAULT_STORES.SYNC_OUTBOX)) {
        return sharedVaultDb;
      }
    } catch {
      sharedVaultDb = null;
    }
  }
  if (sharedVaultDbPromise) return sharedVaultDbPromise;
  const openFactory = currentFactory;
  sharedVaultDbPromise = openVaultDatabase()
    .then((opened) => {
      if (!opened.ok || !opened.data) return null;
      const db = opened.data;
      if (typeof indexedDB !== 'undefined' && indexedDB !== openFactory) {
        try {
          db.close();
        } catch {}
        return null;
      }
      db.onversionchange = () => {
        try {
          db.close();
        } catch {}
        if (sharedVaultDb === db) sharedVaultDb = null;
      };
      db.onclose = () => {
        if (sharedVaultDb === db) sharedVaultDb = null;
      };
      sharedVaultDb = db;
      sharedVaultIdbFactory = openFactory;
      return db;
    })
    .catch(() => null)
    .finally(() => {
      sharedVaultDbPromise = null;
    });
  return sharedVaultDbPromise;
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => {
    if (sharedVaultDb) {
      try {
        sharedVaultDb.close();
      } catch {}
      sharedVaultDb = null;
    }
  });
}

/** Fast direct primary-key lookup for a single local record (e.g. worktable_active) without scanning the entire family. */
export async function getSingleLocalRecord(
  uid: string,
  family: RecordFamily,
  id: string
): Promise<DurableRecord | null> {
  const key = recordKey(uid, family, id);
  let found: DurableRecord | null = null;
  const db = await acquireSharedVaultDb();
  if (db) {
    try {
      const row = await new Promise<DurableRecord | null>((resolve) => {
        let done = false;
        const finish = (value: DurableRecord | null) => {
          if (done) return;
          done = true;
          clearTimeout(timer);
          resolve(value);
        };
        const timer = setTimeout(() => finish(null), 1500);
        try {
          const tx = db.transaction(IDB_VAULT_STORES.SYNC_OUTBOX, 'readonly');
          const store = tx.objectStore(IDB_VAULT_STORES.SYNC_OUTBOX);
          const req = store.get(key);
          req.onsuccess = () => finish((req.result as DurableRecord) || null);
          req.onerror = () => finish(null);
          tx.onabort = tx.onerror = () => finish(null);
        } catch {
          finish(null);
        }
      });
      if (row) {
        assertLocalIdentity(row, uid, family, id);
        found = row;
      }
    } catch {
      // Fall through to localStorage fallback
    }
  }
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed: DurableRecord = JSON.parse(raw);
      assertLocalIdentity(parsed, uid, family, id);
      if (!found || parsed.createdAt > found.createdAt) {
        found = parsed;
      }
    }
  } catch {
    // Ignore malformed localStorage fallback
  }
  return found;
}

/** Records and recovery history live inside the existing exportable vault outbox. */
export const recordLocalStore: RecordLocalStore = {
  get(uid, family, id) {
    return getSingleLocalRecord(uid, family, id);
  },
  async list(uid, family) {
    const prefix = recordKey(uid, family, '');
    const byId = new Map<string, DurableRecord>();
    const db = await acquireSharedVaultDb();
    if (db) {
      try {
        const rows = await new Promise<DurableRecord[]>((resolve, reject) => {
          const tx = db.transaction(IDB_VAULT_STORES.SYNC_OUTBOX, 'readonly');
          const store = tx.objectStore(IDB_VAULT_STORES.SYNC_OUTBOX);
          const rows: DurableRecord[] = [];
          // Inspect keys first: history and other collections can contain large media payloads.
          const range = typeof IDBKeyRange === 'undefined' ? undefined : IDBKeyRange.bound(prefix, `${prefix}\uffff`);
          const req = store.openKeyCursor(range);
          req.onsuccess = () => {
            const cursor = req.result;
            if (!cursor) return;
            if (String(cursor.primaryKey).startsWith(prefix) && !String(cursor.primaryKey).includes(':history:')) {
              const row = store.get(cursor.primaryKey);
              row.onsuccess = () => {
                if (row.result) rows.push(row.result);
              };
            }
            cursor.continue();
          };
          tx.oncomplete = () => resolve(rows);
          tx.onerror = tx.onabort = () => reject(tx.error || new Error('Could not read the local archive.'));
        });
        rows.forEach((r) => {
          try {
            assertLocalIdentity(r, uid, family);
            byId.set(r.id, r);
          } catch (err) {
            console.warn('[recordLocalStore] Skipping invalid IDB record:', err);
          }
        });
      } catch {
        // Reset potentially stale pooled connection on transaction failure
        if (sharedVaultDb === db) sharedVaultDb = null;
      }
    }
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key?.startsWith(prefix) || key.includes(':history:')) continue;
        try {
          const raw = localStorage.getItem(key);
          if (!raw) continue;
          const record: DurableRecord = JSON.parse(raw);
          assertLocalIdentity(record, uid, family);
          const current = byId.get(record.id);
          if (!current || record.createdAt > current.createdAt) byId.set(record.id, record);
        } catch (itemErr) {
          const msg = itemErr instanceof Error ? itemErr.message : String(itemErr || '');
          if (/identity/i.test(msg)) {
            throw itemErr;
          }
          console.warn(`[recordLocalStore] Skipping corrupted localStorage key ${key}:`, itemErr);
        }
      }
    } catch (error) { if (!byId.size) throw error; }
    return [...byId.values()];
  },
  async update(uid, family, id, change) {
    const key = recordKey(uid, family, id);
    let fallback: DurableRecord | null = null;
    try { fallback = JSON.parse(localStorage.getItem(key) || 'null'); } catch {}
    const maxHistory = MAX_HISTORY_PER_RECORD[family] ?? DEFAULT_MAX_HISTORY_PER_RECORD;
    const db = await acquireSharedVaultDb();
    if (db) {
      try {
        return await new Promise<DurableRecord>((resolve, reject) => {
          const tx = db.transaction(IDB_VAULT_STORES.SYNC_OUTBOX, 'readwrite');
          const store = tx.objectStore(IDB_VAULT_STORES.SYNC_OUTBOX);
          const request = store.get(key);
          let result: DurableRecord;
          let error: unknown;
          request.onsuccess = () => {
            const stored = request.result || null;
            const previous = fallback && (!stored || fallback.createdAt > stored.createdAt) ? fallback : stored;
            try {
              if (previous) assertLocalIdentity(previous, uid, family, id);
              result = change(previous);
              assertLocalIdentity(result, uid, family, id);
              const shouldArchiveHistory =
                maxHistory > 0 &&
                previous &&
                previous.changeId !== result.changeId &&
                (!previous.pending || previous.writerId !== result.writerId);
              if (shouldArchiveHistory) {
                store.put({ ...previous, mutationId: `${key}:history:${previous.changeId}` });
                pruneHistoryKeysInStore(store, `${key}:history:`, maxHistory);
              }
              store.put(result);
            } catch (caught) { error = caught; tx.abort(); }
          };
          tx.oncomplete = () => resolve(result);
          tx.onerror = tx.onabort = () => reject(error || tx.error || new Error('Local save was interrupted. Keep this page open and retry.'));
        });
      } catch (err) {
        if (err instanceof Error && /InvalidStateError|closing/i.test(err.name || err.message)) {
          if (sharedVaultDb === db) sharedVaultDb = null;
        }
        throw err;
      }
    }
    const raw = localStorage.getItem(key);
    let previous: DurableRecord | null = null;
    try { previous = raw ? JSON.parse(raw) : null; } catch { previous = null; }
    if (previous) assertLocalIdentity(previous, uid, family, id);
    const next = change(previous);
    assertLocalIdentity(next, uid, family, id);
    if (maxHistory > 0 && previous && raw && previous.changeId !== next.changeId && (!previous.pending || previous.writerId !== next.writerId)) {
      // Best-effort history preservation in localStorage without blocking the active save on quota
      safeStorageSet(`${key}:history:${previous.changeId}`, raw);
    }
    const result = safeStorageSet(key, JSON.stringify(next));
    if (!result.ok) throw new Error('Could not save on this device. Your previous save is retained.');
    return next;
  },
};

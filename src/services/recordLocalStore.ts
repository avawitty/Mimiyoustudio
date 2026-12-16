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
const DEFAULT_MAX_HISTORY_PER_RECORD = 2;

function pruneHistoryKeysInStore(
  store: IDBObjectStore,
  historyPrefix: string,
  keepCount: number
): void {
  if (typeof IDBKeyRange === 'undefined') return;
  const range = IDBKeyRange.bound(historyPrefix, `${historyPrefix}\uffff`);
  const entries: { key: IDBValidKey; createdAt: number }[] = [];
  const cursorReq = store.openCursor(range);
  cursorReq.onsuccess = () => {
    const cursor = cursorReq.result;
    if (cursor) {
      const val = cursor.value as DurableRecord | undefined;
      entries.push({ key: cursor.primaryKey, createdAt: val?.createdAt || 0 });
      cursor.continue();
      return;
    }
    if (entries.length <= keepCount) return;
    entries.sort((a, b) => b.createdAt - a.createdAt);
    for (let i = keepCount; i < entries.length; i += 1) {
      try {
        store.delete(entries[i].key);
      } catch {
        // Best-effort cleanup
      }
    }
  };
}

/** Sweep accumulated :history: snapshots across SYNC_OUTBOX so IndexedDB cannot grow without bound. */
export async function pruneLocalRecordHistory(maxPerRecord = DEFAULT_MAX_HISTORY_PER_RECORD): Promise<number> {
  const opened = await openVaultDatabase();
  if (!opened.ok || !opened.data) return 0;
  const db = opened.data;
  try {
    return await new Promise<number>((resolve) => {
      const tx = db.transaction(IDB_VAULT_STORES.SYNC_OUTBOX, 'readwrite');
      const store = tx.objectStore(IDB_VAULT_STORES.SYNC_OUTBOX);
      const grouped = new Map<string, { key: IDBValidKey; createdAt: number }[]>();
      let deletedCount = 0;
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          const primaryKey = String(cursor.primaryKey || '');
          const idx = primaryKey.indexOf(':history:');
          if (idx > 0) {
            const baseKey = primaryKey.slice(0, idx);
            const val = cursor.value as DurableRecord | undefined;
            const list = grouped.get(baseKey) || [];
            list.push({ key: cursor.primaryKey, createdAt: val?.createdAt || 0 });
            grouped.set(baseKey, list);
          }
          cursor.continue();
          return;
        }
        grouped.forEach((items, baseKey) => {
          const limitForKey = baseKey.includes('_worktable_')
            ? Math.min(maxPerRecord, 1)
            : maxPerRecord;
          if (items.length <= limitForKey) return;
          items.sort((a, b) => b.createdAt - a.createdAt);
          for (let i = limitForKey; i < items.length; i += 1) {
            try {
              store.delete(items[i].key);
              deletedCount += 1;
            } catch {
              // Ignore individual delete failures
            }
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

/** Records and recovery history live inside the existing exportable vault outbox. */
export const recordLocalStore: RecordLocalStore = {
  async list(uid, family) {
    const prefix = recordKey(uid, family, '');
    const byId = new Map<string, DurableRecord>();
    const opened = await openVaultDatabase();
    if (opened.ok && opened.data) {
      const db = opened.data;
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
      } finally { db.close(); }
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
    const opened = await openVaultDatabase();
    if (opened.ok && opened.data) {
      const db = opened.data;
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
      } finally { db.close(); }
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

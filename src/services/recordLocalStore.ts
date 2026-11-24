import { openVaultDatabase, IDB_VAULT_STORES } from './idbVault';
import { safeStorageSet } from './localArchive';
import { recordKey, type DurableRecord, type RecordFamily, type RecordLocalStore } from './durableRecords';

function assertLocalIdentity(record: DurableRecord, uid: string, family: RecordFamily, id = record?.id): void {
  if (!record || record.uid !== uid || record.recordFamily !== family || record.id !== id || record.mutationId !== recordKey(uid, family, id)) {
    throw new Error('The saved record identity does not match this account. Preserve the archive and recover it before editing.');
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
              row.onsuccess = () => rows.push(row.result);
            }
            cursor.continue();
          };
          tx.oncomplete = () => resolve(rows);
          tx.onerror = tx.onabort = () => reject(tx.error || new Error('Could not read the local archive.'));
        });
        rows.forEach(r => { assertLocalIdentity(r, uid, family); byId.set(r.id, r); });
      } finally { db.close(); }
    }
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key?.startsWith(prefix) || key.includes(':history:')) continue;
        const record: DurableRecord = JSON.parse(localStorage.getItem(key)!);
        assertLocalIdentity(record, uid, family);
        const current = byId.get(record.id);
        if (!current || record.createdAt > current.createdAt) byId.set(record.id, record);
      }
    } catch (error) { if (!byId.size) throw error; }
    return [...byId.values()];
  },
  async update(uid, family, id, change) {
    const key = recordKey(uid, family, id);
    let fallback: DurableRecord | null = null;
    try { fallback = JSON.parse(localStorage.getItem(key) || 'null'); } catch {}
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
              if (previous && previous.changeId !== result.changeId && (!previous.pending || previous.writerId !== result.writerId)) store.put({ ...previous, mutationId: `${key}:history:${previous.changeId}` });
              store.put(result);
            } catch (caught) { error = caught; tx.abort(); }
          };
          tx.oncomplete = () => resolve(result);
          tx.onerror = tx.onabort = () => reject(error || tx.error || new Error('Local save was interrupted. Keep this page open and retry.'));
        });
      } finally { db.close(); }
    }
    const raw = localStorage.getItem(key);
    const previous = raw ? JSON.parse(raw) : null;
    if (previous) assertLocalIdentity(previous, uid, family, id);
    const next = change(previous);
    assertLocalIdentity(next, uid, family, id);
    if (previous && previous.changeId !== next.changeId && (!previous.pending || previous.writerId !== next.writerId)) {
      const history = safeStorageSet(`${key}:history:${previous.changeId}`, raw!);
      if (!history.ok) throw new Error('Could not preserve the previous record. Free storage before retrying.');
    }
    const result = safeStorageSet(key, JSON.stringify(next));
    if (!result.ok) throw new Error('Could not save on this device. Your previous save is retained.');
    return next;
  },
};

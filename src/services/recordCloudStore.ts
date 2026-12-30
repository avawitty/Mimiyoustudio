import { collection, doc, documentId, getDoc, getDocs, limit, orderBy, query, runTransaction, serverTimestamp, startAfter } from 'firebase/firestore';
import { db, handleFirestoreError, isCloudUser, OperationType, uploadMediaToStorage } from './firebase';
import { RecordConflictError, recordKey, type DurableRecord, type RecordCloudStore } from './durableRecords';
import { encodeRecordPayload, decodeRecordPayload, offloadRecordInlineMedia } from './recordPayload';

const collectionFor = (uid: string, family: string) => collection(db, 'users', uid, 'records', family, 'items');
const CLOUD_READ_TIMEOUT_MS = 6000;
const isPermissionDenied = (err: unknown): boolean => {
  const msg = err instanceof Error ? err.message : String(err);
  const code = (err as { code?: string })?.code || '';
  return code === 'permission-denied' || /Missing or insufficient permissions/i.test(msg);
};
const withCloudReadTimeout = <T,>(promise: Promise<T>, label: string): Promise<T> =>
  new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`${label} timed out. Your local copy has been retained.`));
    }, CLOUD_READ_TIMEOUT_MS);
    promise
      .then((value) => {
        clearTimeout(timer);
        resolve(value);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
const fetchMediaBytes = async (url: string): Promise<Uint8Array> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CLOUD_READ_TIMEOUT_MS);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error('Could not load saved media. Your local copy has been retained.');
    return new Uint8Array(await response.arrayBuffer());
  } finally {
    clearTimeout(timer);
  }
};
const inFlightCloudLists = new Map<string, Promise<DurableRecord[]>>();

export const recordCloudStore: RecordCloudStore = {
  available(uid) { return isCloudUser(uid); },
  async get(uid, family, id) {
    const path = `users/${uid}/records/${family}/items/${id}`;
    try {
      const ref = doc(collectionFor(uid, family), id);
      const snapshot = await withCloudReadTimeout(getDoc(ref), 'Cloud draft read');
      if (!snapshot.exists()) return null;
      const data = snapshot.data();
      const payload = await decodeRecordPayload(data.payload, fetchMediaBytes);
      return {
        mutationId: recordKey(uid, family, snapshot.id),
        uid,
        recordFamily: family,
        id: snapshot.id,
        data: payload,
        revision: data.revision,
        changeId: data.changeId,
        writerId: 'cloud',
        pending: false,
        deleted: data.deleted,
        createdAt: data.updatedAt?.toMillis?.() || 0,
      };
    } catch (error) {
      if (isPermissionDenied(error)) {
        handleFirestoreError(error, OperationType.GET, path);
      }
      throw error;
    }
  },
  async list(uid, family, knownLocal) {
    const fetchKey = `${uid}:${family}`;
    const existingFetch = inFlightCloudLists.get(fetchKey);
    if (existingFetch) return existingFetch;
    const run = (async (): Promise<DurableRecord[]> => {
      const records: DurableRecord[] = [];
      const path = `users/${uid}/records/${family}/items`;
      const MAX_RECORD_PAGES = 10;
      let cursor: any = null;
      let pageCount = 0;
      try {
        do {
          const page = await withCloudReadTimeout(
            getDocs(
              query(collectionFor(uid, family), orderBy(documentId()), ...(cursor ? [startAfter(cursor)] : []), limit(100))
            ),
            'Cloud archive read'
          );
          for (const snapshot of page.docs) {
            const data = snapshot.data();
            const localMatch = knownLocal?.get(snapshot.id);
            if (
              localMatch &&
              !localMatch.pending &&
              localMatch.changeId === data.changeId &&
              localMatch.revision >= data.revision &&
              Boolean(localMatch.deleted) === Boolean(data.deleted)
            ) {
              records.push(localMatch);
              continue;
            }
            const payload = await decodeRecordPayload(data.payload, fetchMediaBytes);
            records.push({ mutationId: recordKey(uid, family, snapshot.id), uid, recordFamily: family, id: snapshot.id,
              data: payload, revision: data.revision, changeId: data.changeId, writerId: 'cloud', pending: false,
              deleted: data.deleted, createdAt: data.updatedAt?.toMillis?.() || 0 });
          }
          pageCount += 1;
          cursor = page.size === 100 && pageCount < MAX_RECORD_PAGES ? page.docs.at(-1) : null;
        } while (cursor);
        return records;
      } catch (error) {
        if (isPermissionDenied(error)) {
          handleFirestoreError(error, OperationType.LIST, path);
        }
        throw error;
      }
    })();
    inFlightCloudLists.set(fetchKey, run);
    try {
      return await run;
    } finally {
      if (inFlightCloudLists.get(fetchKey) === run) {
        inFlightCloudLists.delete(fetchKey);
      }
    }
  },
  async save(record) {
    if (!isCloudUser(record.uid)) throw new Error('Account sync is unavailable. This record is saved on your device.');
    const offloadedData = await offloadRecordInlineMedia(record.data, media =>
      uploadMediaToStorage(record.uid, 'specimens', media, undefined, { scope: 'private' })
    );
    const payload = await encodeRecordPayload(offloadedData, blob => uploadMediaToStorage(record.uid, 'exports', blob, `record_${crypto.randomUUID()}.json`));
    const path = `users/${record.uid}/records/${record.recordFamily}/items/${record.id}`;
    const ref = doc(collectionFor(record.uid, record.recordFamily), record.id);
    try {
      return await runTransaction(db, async tx => {
        const current = await tx.get(ref);
        const revision = current.exists() ? current.data().revision : 0;
        if (current.exists() && current.data().changeId === record.changeId) return revision;
        if (revision !== record.revision) throw new RecordConflictError();
        if (current.exists()) tx.set(doc(ref, 'history', String(revision)), current.data());
        tx.set(ref, { ownerId: record.uid, schemaVersion: 1, revision: revision + 1, changeId: record.changeId,
          deleted: record.deleted, payload, updatedAt: serverTimestamp() });
        return revision + 1;
      });
    } catch (error) {
      if (error instanceof RecordConflictError) throw error;
      if (isPermissionDenied(error)) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
      throw error;
    }
  },
};

import type { ZineAnnotation } from '../types';
import {
  cloudDocToZineAnnotation,
  isSafeStickyNoteId,
  mergeStickyNotes,
  sanitizeStickyNoteForCloud,
  sanitizeStickyNoteId,
  stripOversizedDataUrlsForLocalMirror,
} from '../utils/stickyNotesPocketLink';

export const ANNOTATIONS_STORAGE_KEY = 'mimi_zine_annotations_v2';
export const STICKY_NOTES_SUBCOLLECTION = 'sticky_notes';
export const MAX_STICKY_NOTES_CLOUD_QUERY = 200;

export interface SaveStickyNoteResult {
  annotation: ZineAnnotation;
  savedLocally: boolean;
  savedToCloud: boolean;
  warning?: string;
}

// In-memory durable cache so full media/notes survive even if localStorage is at quota
let memoryCache: ZineAnnotation[] | null = null;
let lastLocalStorageRaw: string | null | undefined = undefined;
let hydratedFromIdb = false;

function dispatchAnnotationsChanged(detail: {
  zineId?: string;
  annotation?: ZineAnnotation;
  annotationId?: string;
  action: 'create' | 'update' | 'delete' | 'sync';
}): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent('mimi:annotations-changed', { detail }));
  }
}

function readLocalStorageMirror(): ZineAnnotation[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(ANNOTATIONS_STORAGE_KEY);
    // Respect explicit localStorage.clear() (e.g., sign-out or tests)
    if (raw === null && lastLocalStorageRaw !== undefined && lastLocalStorageRaw !== null) {
      memoryCache = [];
    }
    lastLocalStorageRaw = raw;
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ZineAnnotation[]) : [];
  } catch {
    return [];
  }
}

function writeLocalStorageMirror(notes: ZineAnnotation[]): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    const serialized = JSON.stringify(notes);
    localStorage.setItem(ANNOTATIONS_STORAGE_KEY, serialized);
    lastLocalStorageRaw = serialized;
    return true;
  } catch {
    // QuotaExceededError fallback: strip oversized inline data URLs from localStorage mirror
    // while keeping full media intact in memoryCache & IndexedDB.
    try {
      const compact = stripOversizedDataUrlsForLocalMirror(notes);
      const serialized = JSON.stringify(compact);
      localStorage.setItem(ANNOTATIONS_STORAGE_KEY, serialized);
      lastLocalStorageRaw = serialized;
      return true;
    } catch {
      try {
        // Last resort mirror: keep most recent 60 compact text records in localStorage
        const minimal = stripOversizedDataUrlsForLocalMirror(notes.slice(0, 60), 0);
        const serialized = JSON.stringify(minimal);
        localStorage.setItem(ANNOTATIONS_STORAGE_KEY, serialized);
        lastLocalStorageRaw = serialized;
        return true;
      } catch {
        return false;
      }
    }
  }
}

const STICKY_NOTES_IDB_NAME = 'mimi_sticky_notes_idb_v1';
const STICKY_NOTES_IDB_STORE = 'notes_archive';

function openStickyNotesDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(STICKY_NOTES_IDB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STICKY_NOTES_IDB_STORE)) {
          db.createObjectStore(STICKY_NOTES_IDB_STORE);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readIdbNotes(): Promise<ZineAnnotation[]> {
  const db = await openStickyNotesDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STICKY_NOTES_IDB_STORE, 'readonly');
      const store = tx.objectStore(STICKY_NOTES_IDB_STORE);
      const req = store.get(ANNOTATIONS_STORAGE_KEY);
      req.onsuccess = () => {
        const result = req.result;
        resolve(Array.isArray(result) ? (result as ZineAnnotation[]) : []);
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

async function writeIdbNotes(notes: ZineAnnotation[]): Promise<boolean> {
  const db = await openStickyNotesDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STICKY_NOTES_IDB_STORE, 'readwrite');
      const store = tx.objectStore(STICKY_NOTES_IDB_STORE);
      store.put(notes, ANNOTATIONS_STORAGE_KEY);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

function isBrowserEnvironment(): boolean {
  return typeof window !== 'undefined';
}

/**
 * Synchronous read of all cached sticky notes (merging in-memory and localStorage mirror).
 * Backward-compatible with synchronous callers & unit tests.
 */
export function getAllStickyNotesSync(): ZineAnnotation[] {
  const fromStorage = readLocalStorageMirror();
  if (!memoryCache) {
    memoryCache = fromStorage;
    return [...memoryCache];
  }
  const merged = mergeStickyNotes(memoryCache, fromStorage);
  memoryCache = merged;
  return [...merged];
}

export function getAnnotationsForZineSync(zineId: string): ZineAnnotation[] {
  const cleanId = String(zineId || '').trim();
  if (!cleanId) return [];
  return getAllStickyNotesSync().filter((a) => a.zineId === cleanId);
}

/**
 * Hydrates sticky notes from IndexedDB first, then Firestore `/users/{uid}/sticky_notes` when signed in.
 */
export async function loadAllStickyNotes(explicitUid?: string | null): Promise<ZineAnnotation[]> {
  const localMirror = readLocalStorageMirror();
  const idbNotes = isBrowserEnvironment() ? await readIdbNotes() : [];
  hydratedFromIdb = true;

  let merged = mergeStickyNotes(memoryCache || [], mergeStickyNotes(idbNotes, localMirror));

  if (isBrowserEnvironment()) {
    try {
      const { auth, db, handleFirestoreError, OperationType } = await import('./firebase');
      const { collection, getDocs, limit, query } = await import('firebase/firestore');

      const currentUser = auth.currentUser;
      const targetUid =
        explicitUid && explicitUid !== 'local_user'
          ? explicitUid
          : currentUser && !currentUser.isAnonymous
          ? currentUser.uid
          : null;

      if (targetUid && currentUser && !currentUser.isAnonymous && currentUser.uid === targetUid) {
        const path = `users/${targetUid}/${STICKY_NOTES_SUBCOLLECTION}`;
        try {
          const snap = await getDocs(
            query(
              collection(db, 'users', targetUid, STICKY_NOTES_SUBCOLLECTION),
              limit(MAX_STICKY_NOTES_CLOUD_QUERY)
            )
          );
          const cloudNotes: ZineAnnotation[] = [];
          snap.forEach((docSnap) => {
            const parsed = cloudDocToZineAnnotation(
              docSnap.id,
              docSnap.data() as Record<string, unknown>
            );
            if (parsed) cloudNotes.push(parsed);
          });
          merged = mergeStickyNotes(cloudNotes, merged);
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.LIST, path);
          } catch (wrapped) {
            console.warn('[StickyNotes] Cloud fetch skipped; local store active:', wrapped);
          }
        }
      }
    } catch {
      // Non-fatal in offline/test environments
    }
  }

  memoryCache = merged;
  writeLocalStorageMirror(merged);
  if (isBrowserEnvironment()) {
    void writeIdbNotes(merged);
  }
  return [...merged];
}

export async function loadStickyNotesForZine(
  zineId: string,
  explicitUid?: string | null
): Promise<ZineAnnotation[]> {
  const cleanId = String(zineId || '').trim();
  if (!cleanId) return [];
  const all = await loadAllStickyNotes(explicitUid);
  return all.filter((a) => a.zineId === cleanId);
}

/**
 * Syncs a single sticky note to Firestore `/users/{uid}/sticky_notes/{noteId}` (uploading inline data: media to Storage first).
 */
async function persistStickyNoteToCloud(
  note: ZineAnnotation
): Promise<{ savedToCloud: boolean; updatedNote: ZineAnnotation; warning?: string }> {
  if (!isBrowserEnvironment()) {
    return { savedToCloud: false, updatedNote: note };
  }

  try {
    const {
      auth,
      db,
      handleFirestoreError,
      OperationType,
      uploadMediaToStorage,
    } = await import('./firebase');
    const { doc, serverTimestamp, setDoc } = await import('firebase/firestore');

    const currentUser = auth.currentUser;
    if (!currentUser || currentUser.isAnonymous) {
      return { savedToCloud: false, updatedNote: note };
    }
    if (currentUser.emailVerified === false) {
      return {
        savedToCloud: false,
        updatedNote: note,
        warning: 'Saved locally. Verify your email to sync sticky notes across devices.',
      };
    }

    const uid = currentUser.uid;
    let workingNote: ZineAnnotation = {
      ...note,
      authorUid: uid,
      updatedAt: Date.now(),
    };

    // Upload attached data: image to Firebase Storage so Firestore never stores raw base64 blobs
    if (workingNote.attachedImageUrl?.startsWith('data:')) {
      try {
        const uploadedUrl = await uploadMediaToStorage(
          uid,
          'specimens',
          workingNote.attachedImageUrl,
          `sticky_${workingNote.id}_img`
        );
        if (uploadedUrl && /^https?:\/\//.test(uploadedUrl)) {
          workingNote = { ...workingNote, attachedImageUrl: uploadedUrl };
        }
      } catch (uploadErr) {
        console.warn('[StickyNotes] Image upload skipped; retained locally:', uploadErr);
      }
    }

    // Upload recorded data: voice memo to Firebase Storage
    if (workingNote.voiceMemoUrl?.startsWith('data:')) {
      try {
        const uploadedAudio = await uploadMediaToStorage(
          uid,
          'echoes',
          workingNote.voiceMemoUrl,
          `sticky_${workingNote.id}_audio`
        );
        if (uploadedAudio && /^https?:\/\//.test(uploadedAudio)) {
          workingNote = { ...workingNote, voiceMemoUrl: uploadedAudio };
        }
      } catch (uploadErr) {
        console.warn('[StickyNotes] Voice memo upload skipped; retained locally:', uploadErr);
      }
    }

    const cloudDoc = sanitizeStickyNoteForCloud(workingNote, uid);
    const path = `users/${uid}/${STICKY_NOTES_SUBCOLLECTION}/${cloudDoc.id}`;
    try {
      await setDoc(doc(db, 'users', uid, STICKY_NOTES_SUBCOLLECTION, cloudDoc.id), {
        ...cloudDoc,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { savedToCloud: true, updatedNote: workingNote };
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, path);
      } catch (wrapped) {
        console.warn('[StickyNotes] Cloud write failed; note preserved locally:', wrapped);
      }
      return {
        savedToCloud: false,
        updatedNote: workingNote,
        warning: 'Saved locally on this device; cloud sync will retry when available.',
      };
    }
  } catch {
    return { savedToCloud: false, updatedNote: note };
  }
}

/**
 * Durable async creation of a sticky note: saves immediately to memory + IndexedDB + compact localStorage mirror,
 * then syncs to Firestore `/users/{uid}/sticky_notes/{noteId}` when authenticated.
 */
export async function saveStickyNote(
  annotation: Omit<ZineAnnotation, 'id' | 'timestamp'> & { id?: string; timestamp?: number }
): Promise<SaveStickyNoteResult> {
  const now = Date.now();
  const noteId = sanitizeStickyNoteId(annotation.id);
  const newNote: ZineAnnotation = {
    ...annotation,
    id: noteId,
    timestamp: annotation.timestamp || now,
    updatedAt: now,
  };

  // Ensure existing IDB records are loaded before writing so we never overwrite older notes
  const existingLocal = hydratedFromIdb
    ? getAllStickyNotesSync()
    : mergeStickyNotes(getAllStickyNotesSync(), isBrowserEnvironment() ? await readIdbNotes() : []);
  hydratedFromIdb = true;

  const updatedList = mergeStickyNotes([newNote], existingLocal);
  memoryCache = updatedList;

  const savedMirror = writeLocalStorageMirror(updatedList);
  const savedIdb = isBrowserEnvironment() ? await writeIdbNotes(updatedList) : false;
  const savedLocally = savedIdb || savedMirror || memoryCache !== null;

  dispatchAnnotationsChanged({
    zineId: newNote.zineId,
    annotation: newNote,
    annotationId: newNote.id,
    action: 'create',
  });

  const cloudResult = await persistStickyNoteToCloud(newNote);
  if (cloudResult.updatedNote !== newNote) {
    const refreshed = mergeStickyNotes([cloudResult.updatedNote], memoryCache || updatedList);
    memoryCache = refreshed;
    writeLocalStorageMirror(refreshed);
    if (isBrowserEnvironment()) {
      void writeIdbNotes(refreshed);
    }
    dispatchAnnotationsChanged({
      zineId: cloudResult.updatedNote.zineId,
      annotation: cloudResult.updatedNote,
      annotationId: cloudResult.updatedNote.id,
      action: 'update',
    });
  }

  return {
    annotation: cloudResult.updatedNote,
    savedLocally,
    savedToCloud: cloudResult.savedToCloud,
    warning: cloudResult.warning,
  };
}

/**
 * Synchronous wrapper kept for backward compatibility with existing callers & tests.
 * Persists immediately to memory + compact localStorage mirror, and triggers IndexedDB + Firestore sync in the background.
 */
export function addZineAnnotationSync(
  annotation: Omit<ZineAnnotation, 'id' | 'timestamp'>
): ZineAnnotation {
  const now = Date.now();
  const newNote: ZineAnnotation = {
    ...annotation,
    id: sanitizeStickyNoteId(),
    timestamp: now,
    updatedAt: now,
  };

  const existing = getAllStickyNotesSync();
  const updatedList = mergeStickyNotes([newNote], existing);
  memoryCache = updatedList;
  writeLocalStorageMirror(updatedList);

  dispatchAnnotationsChanged({
    zineId: newNote.zineId,
    annotation: newNote,
    annotationId: newNote.id,
    action: 'create',
  });

  if (isBrowserEnvironment()) {
    void (async () => {
      const idbExisting = await readIdbNotes();
      const merged = mergeStickyNotes([newNote], mergeStickyNotes(memoryCache || [], idbExisting));
      memoryCache = merged;
      await writeIdbNotes(merged);
      writeLocalStorageMirror(merged);
      const cloudRes = await persistStickyNoteToCloud(newNote);
      if (cloudRes.updatedNote !== newNote) {
        const synced = mergeStickyNotes([cloudRes.updatedNote], memoryCache || merged);
        memoryCache = synced;
        await writeIdbNotes(synced);
        writeLocalStorageMirror(synced);
        dispatchAnnotationsChanged({
          zineId: cloudRes.updatedNote.zineId,
          annotation: cloudRes.updatedNote,
          annotationId: cloudRes.updatedNote.id,
          action: 'update',
        });
      }
    })();
  }

  return newNote;
}

/**
 * Links an existing sticky note to a saved Pocket item ID and persists locally & to Firestore.
 */
export async function linkStickyNoteToPocketItem(
  annotationId: string,
  pocketItemId: string
): Promise<ZineAnnotation | null> {
  const cleanNoteId = String(annotationId || '').trim();
  const cleanPocketId = String(pocketItemId || '').trim();
  if (!cleanNoteId || !cleanPocketId) return null;

  const all = await loadAllStickyNotes();
  const target = all.find((n) => n.id === cleanNoteId);
  if (!target) return null;

  const updated: ZineAnnotation = {
    ...target,
    pocketItemId: cleanPocketId,
    updatedAt: Date.now(),
  };

  const nextList = mergeStickyNotes([updated], all);
  memoryCache = nextList;
  writeLocalStorageMirror(nextList);
  if (isBrowserEnvironment()) {
    await writeIdbNotes(nextList);
  }

  dispatchAnnotationsChanged({
    zineId: updated.zineId,
    annotation: updated,
    annotationId: updated.id,
    action: 'update',
  });

  if (isBrowserEnvironment() && isSafeStickyNoteId(cleanNoteId) && isSafeStickyNoteId(cleanPocketId)) {
    try {
      const { auth, db } = await import('./firebase');
      const { doc, serverTimestamp, updateDoc } = await import('firebase/firestore');
      const currentUser = auth.currentUser;
      if (currentUser && !currentUser.isAnonymous && currentUser.emailVerified !== false) {
        try {
          await updateDoc(
            doc(db, 'users', currentUser.uid, STICKY_NOTES_SUBCOLLECTION, cleanNoteId),
            {
              pocketItemId: cleanPocketId,
              updatedAt: serverTimestamp(),
            }
          );
          return updated;
        } catch {
          // Document may not yet exist in Firestore (e.g. created offline); create it now
          await persistStickyNoteToCloud(updated);
          return updated;
        }
      }
    } catch {
      // Non-fatal
    }
  }
  return updated;
}

/**
 * Deletes a sticky note from memory, IndexedDB, localStorage, and Firestore.
 */
export async function removeStickyNote(annotationId: string): Promise<void> {
  const cleanId = String(annotationId || '').trim();
  if (!cleanId) return;

  const existing = hydratedFromIdb
    ? getAllStickyNotesSync()
    : mergeStickyNotes(getAllStickyNotesSync(), isBrowserEnvironment() ? await readIdbNotes() : []);
  hydratedFromIdb = true;

  const target = existing.find((a) => a.id === cleanId);
  const filtered = existing.filter((a) => a.id !== cleanId);
  memoryCache = filtered;
  writeLocalStorageMirror(filtered);

  if (isBrowserEnvironment()) {
    await writeIdbNotes(filtered);
  }

  dispatchAnnotationsChanged({
    annotationId: cleanId,
    zineId: target?.zineId,
    action: 'delete',
  });

  if (isBrowserEnvironment() && isSafeStickyNoteId(cleanId)) {
    try {
      const { auth, db, handleFirestoreError, OperationType } = await import('./firebase');
      const { deleteDoc, doc } = await import('firebase/firestore');
      const currentUser = auth.currentUser;
      if (currentUser && !currentUser.isAnonymous && currentUser.emailVerified !== false) {
        const path = `users/${currentUser.uid}/${STICKY_NOTES_SUBCOLLECTION}/${cleanId}`;
        try {
          await deleteDoc(doc(db, 'users', currentUser.uid, STICKY_NOTES_SUBCOLLECTION, cleanId));
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.DELETE, path);
          } catch (wrapped) {
            console.warn('[StickyNotes] Cloud delete skipped:', wrapped);
          }
        }
      }
    } catch {
      // Non-fatal
    }
  }
}

/**
 * Synchronous deletion wrapper for backward compatibility.
 */
export function deleteZineAnnotationSync(annotationId: string): void {
  const cleanId = String(annotationId || '').trim();
  if (!cleanId) return;
  const existing = getAllStickyNotesSync();
  const target = existing.find((a) => a.id === cleanId);
  const filtered = existing.filter((a) => a.id !== cleanId);
  memoryCache = filtered;
  writeLocalStorageMirror(filtered);

  dispatchAnnotationsChanged({
    annotationId: cleanId,
    zineId: target?.zineId,
    action: 'delete',
  });

  if (isBrowserEnvironment()) {
    void removeStickyNote(cleanId);
  }
}

/**
 * Test-only reset helper for deterministic unit test isolation.
 */
export function resetStickyNotesMemoryCacheForTests(): void {
  memoryCache = null;
  lastLocalStorageRaw = undefined;
  hydratedFromIdb = false;
}

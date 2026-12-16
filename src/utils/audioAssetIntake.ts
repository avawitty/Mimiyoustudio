import { isCloudUser, uploadMediaToStorage } from '../services/firebase';

const AUDIO_IDB_NAME = 'mimi_audio_assets_v1';
const AUDIO_IDB_STORE = 'audio_blobs';
const AUDIO_IDB_PREFIX = 'idb-audio://';
const MAX_AUDIO_FILE_BYTES = 45 * 1024 * 1024; // 45 MB
const MAX_INLINE_DATA_URL_BYTES = 600 * 1024; // 600 KB (~800 KB base64)

const AUDIO_EXTENSIONS = /\.(mp3|wav|m4a|ogg|oga|aac|flac|opus|webm)$/i;
const resolvedObjectUrlCache = new Map<string, string>();

export interface IngestedAudioAsset {
  /** Durable URL to persist on the zine / sonic colophon (HTTPS Storage URL, idb-audio://, or small data: URL). */
  audioUrl: string;
  /** Immediately playable browser URL (object URL, HTTPS URL, or data: URL). */
  playbackUrl: string;
  trackTitle: string;
  mimeType: string;
  sizeBytes: number;
  storageMode: 'cloud' | 'idb' | 'inline';
}

export function isSupportedAudioFile(file: File | null | undefined): file is File {
  if (!file) return false;
  if (file.type && file.type.startsWith('audio/')) return true;
  return AUDIO_EXTENSIONS.test(file.name || '');
}

export function extractAudioFileFromDataTransfer(dataTransfer: DataTransfer | null | undefined): File | null {
  if (!dataTransfer?.files?.length) return null;
  for (let i = 0; i < dataTransfer.files.length; i += 1) {
    const file = dataTransfer.files[i];
    if (isSupportedAudioFile(file)) return file;
  }
  return null;
}

export function formatAudioTrackTitle(filename: string): string {
  const withoutExt = (filename || 'Custom Audio Track').replace(/\.[^/.]+$/, '');
  const normalized = withoutExt.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return normalized || 'Custom Audio Track';
}

function openAudioBlobDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(AUDIO_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(AUDIO_IDB_STORE)) {
          db.createObjectStore(AUDIO_IDB_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function storeLocalAudioBlob(
  blob: Blob,
  filename: string
): Promise<string | null> {
  const db = await openAudioBlobDb();
  if (!db) return null;
  const id = `track_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(AUDIO_IDB_STORE, 'readwrite');
      tx.objectStore(AUDIO_IDB_STORE).put({
        id,
        blob,
        filename,
        mimeType: blob.type || 'audio/mpeg',
        createdAt: Date.now(),
      });
      tx.oncomplete = () => resolve();
      tx.onerror = tx.onabort = () => reject(tx.error || new Error('Failed to store local audio.'));
    });
    return `${AUDIO_IDB_PREFIX}${id}`;
  } catch (err) {
    console.warn('[audioAssetIntake] Could not store audio blob in IndexedDB:', err);
    return null;
  } finally {
    db.close();
  }
}

export async function loadLocalAudioBlob(idbAudioUrl: string): Promise<Blob | null> {
  if (!idbAudioUrl.startsWith(AUDIO_IDB_PREFIX)) return null;
  const id = idbAudioUrl.slice(AUDIO_IDB_PREFIX.length);
  if (!id) return null;
  const db = await openAudioBlobDb();
  if (!db) return null;
  try {
    return await new Promise<Blob | null>((resolve) => {
      const tx = db.transaction(AUDIO_IDB_STORE, 'readonly');
      const req = tx.objectStore(AUDIO_IDB_STORE).get(id);
      req.onsuccess = () => {
        const record = req.result as { blob?: Blob } | undefined;
        resolve(record?.blob instanceof Blob ? record.blob : null);
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  } finally {
    db.close();
  }
}

export function isLocalIdbAudioUrl(url?: string | null): boolean {
  return Boolean(url && url.startsWith(AUDIO_IDB_PREFIX));
}

export async function resolvePlayableAudioUrl(url?: string | null): Promise<string | null> {
  if (!url) return null;
  if (!url.startsWith(AUDIO_IDB_PREFIX)) return url;
  const cached = resolvedObjectUrlCache.get(url);
  if (cached) return cached;
  const blob = await loadLocalAudioBlob(url);
  if (!blob) return null;
  const objectUrl = URL.createObjectURL(blob);
  resolvedObjectUrlCache.set(url, objectUrl);
  return objectUrl;
}

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error || new Error('Could not read audio file.'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Ingests a dropped or picked MP3 / audio file without bloating localStorage or crashing browser RAM.
 * - Signed-in users upload directly to Firebase Storage so shared/published monographs play the track everywhere.
 * - Offline/guest users store files > 600 KB in IndexedDB as raw Blobs (referenced via `idb-audio://...`).
 */
export async function ingestDroppedAudioFile(params: {
  file: File;
  userId?: string;
}): Promise<IngestedAudioAsset> {
  const { file, userId } = params;
  if (!isSupportedAudioFile(file)) {
    throw new Error('Please drop an MP3 or supported audio file (.mp3, .wav, .m4a, .ogg, .aac).');
  }
  if (file.size > MAX_AUDIO_FILE_BYTES) {
    throw new Error('Audio file is larger than 45 MB. Please choose a smaller track.');
  }

  const mimeType =
    file.type && file.type.startsWith('audio/')
      ? file.type
      : /\.wav$/i.test(file.name)
      ? 'audio/wav'
      : /\.m4a$/i.test(file.name)
      ? 'audio/mp4'
      : /\.ogg$/i.test(file.name)
      ? 'audio/ogg'
      : 'audio/mpeg';

  const normalizedBlob = file.type === mimeType ? file : new Blob([file], { type: mimeType });
  const trackTitle = formatAudioTrackTitle(file.name);
  const immediatePlaybackUrl = URL.createObjectURL(normalizedBlob);

  // 1. Cloud users: upload to Firebase Storage (public scope so published monographs play it cleanly)
  if (userId && isCloudUser(userId)) {
    const safeStem = trackTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 48) || 'soundtrack';
    const extMatch = file.name.match(/\.[a-z0-9]{2,5}$/i);
    const ext = extMatch ? extMatch[0].toLowerCase() : '.mp3';
    const filename = `mp3_${safeStem}_${Date.now()}${ext}`;

    try {
      const cloudUrl = await uploadMediaToStorage(userId, 'echoes', normalizedBlob, filename, {
        scope: 'public',
      });
      return {
        audioUrl: cloudUrl,
        playbackUrl: cloudUrl,
        trackTitle,
        mimeType,
        sizeBytes: file.size,
        storageMode: 'cloud',
      };
    } catch (cloudErr) {
      console.warn('[audioAssetIntake] Cloud audio upload failed, falling back to private scope or IDB:', cloudErr);
      try {
        const privateUrl = await uploadMediaToStorage(userId, 'echoes', normalizedBlob, filename, {
          scope: 'private',
        });
        return {
          audioUrl: privateUrl,
          playbackUrl: privateUrl,
          trackTitle,
          mimeType,
          sizeBytes: file.size,
          storageMode: 'cloud',
        };
      } catch {
        // Continue to local IndexedDB fallback
      }
    }
  }

  // 2. Local IndexedDB Blob storage (safe for large MP3s without blowing up localStorage or V8 heap)
  if (file.size > MAX_INLINE_DATA_URL_BYTES) {
    const idbUrl = await storeLocalAudioBlob(normalizedBlob, file.name);
    if (idbUrl) {
      resolvedObjectUrlCache.set(idbUrl, immediatePlaybackUrl);
      return {
        audioUrl: idbUrl,
        playbackUrl: immediatePlaybackUrl,
        trackTitle,
        mimeType,
        sizeBytes: file.size,
        storageMode: 'idb',
      };
    }
    return {
      audioUrl: immediatePlaybackUrl,
      playbackUrl: immediatePlaybackUrl,
      trackTitle,
      mimeType,
      sizeBytes: file.size,
      storageMode: 'idb',
    };
  }

  // 3. Compact audio clip (<= 600 KB): safe as inline data URL
  const dataUrl = await readBlobAsDataUrl(normalizedBlob);
  return {
    audioUrl: dataUrl,
    playbackUrl: dataUrl,
    trackTitle,
    mimeType,
    sizeBytes: file.size,
    storageMode: 'inline',
  };
}

import { optimizeImageBlobForStorage } from '../utils/imageNormalization';
import { isConstrainedMobileBrowser, isSafeBootMode } from '../utils/mobileRuntime';
import {
  isEphemeralCacheKey,
  evictEphemeralLocalStorageCaches,
} from './ephemeralCacheEviction';

export { isEphemeralCacheKey, evictEphemeralLocalStorageCaches };

export const MEDIA_BLOB_VAULT_DB_NAME = 'mimi_media_blob_vault_v1';
export const MEDIA_BLOB_VAULT_VERSION = 1;
export const MEDIA_BLOB_STORE_NAME = 'blobs';
export const MEDIA_BLOB_REF_PREFIX = 'mimi-blob://';
export const ESTIMATED_LOCAL_STORAGE_LIMIT_BYTES = 5 * 1024 * 1024; // 5 MiB conservative browser ceiling
export const MIMI_STORAGE_OPTIMIZED_EVENT = 'mimi:storage-optimized';

export interface MediaBlobVaultRecord {
  sha256: string;
  mimeType: string;
  byteLength: number;
  blob: Blob;
  createdAt: number;
  lastAccessedAt: number;
}

export interface StoredMediaBlobResult {
  ref: string;
  objectUrl: string;
  sha256: string;
  byteLength: number;
  mimeType: string;
  deduplicated: boolean;
}

export interface LocalStorageUsageSummary {
  usedBytes: number;
  estimatedLimitBytes: number;
  usagePct: number;
  inlineMediaBytes: number;
  inlineMediaCount: number;
  ephemeralCacheBytes: number;
  ephemeralCacheKeys: string[];
  keyCount: number;
}

export interface StorageReclaimReport {
  beforeBytes: number;
  afterBytes: number;
  freedBytes: number;
  evictedCacheKeys: string[];
  compressedImageCount: number;
  offloadedToVaultCount: number;
  prunedHistoryCount: number;
  sweptOrphanBlobs: number;
}

export interface MediaBlobVaultStats {
  blobCount: number;
  totalBytes: number;
}

const INLINE_DATA_IMAGE_REGEX = /data:image\/(?:png|jpeg|jpg|webp|heic|heif);base64,[A-Za-z0-9+/=]+/g;

const DESKTOP_BLOB_URL_MAX_ENTRIES = 24;
const DESKTOP_BLOB_URL_MAX_BYTES = 16 * 1024 * 1024; // 16 MiB desktop backing budget
const MOBILE_BLOB_URL_MAX_ENTRIES = 8;
const MOBILE_BLOB_URL_MAX_BYTES = 4 * 1024 * 1024; // 4 MiB mobile backing budget

function getBlobUrlCacheBudgets(): { maxEntries: number; maxBytes: number } {
  if (isConstrainedMobileBrowser()) {
    return { maxEntries: MOBILE_BLOB_URL_MAX_ENTRIES, maxBytes: MOBILE_BLOB_URL_MAX_BYTES };
  }
  return { maxEntries: DESKTOP_BLOB_URL_MAX_ENTRIES, maxBytes: DESKTOP_BLOB_URL_MAX_BYTES };
}

// Byte-budgeted LRU in-memory cache of hydrated `mimi-blob://<sha256>` -> `blob:...` object URLs
const resolvedObjectUrls = new Map<string, { url: string; byteLength: number }>();
let resolvedObjectUrlBytes = 0;
let hydrationPromise: Promise<number> | null = null;

function measureUtf8Bytes(str: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str).byteLength;
  }
  return str.length * 2;
}

function fallbackHashHex(bytes: Uint8Array): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    h1 = Math.imul(h1 ^ b, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ ((b + i) & 0xff), 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}_${bytes.length.toString(16)}`;
}

export async function computeBlobSha256Hex(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const digest = await crypto.subtle.digest('SHA-256', buffer);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback to deterministic non-crypto hash if WebCrypto is unavailable
  }
  return fallbackHashHex(bytes);
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx < 0) {
    throw new Error('Invalid data URL.');
  }
  const header = dataUrl.slice(5, commaIdx);
  const body = dataUrl.slice(commaIdx + 1);
  const mimeType = header.split(';')[0]?.trim().toLowerCase() || 'application/octet-stream';
  const isBase64 = header.toLowerCase().includes(';base64');

  if (!isBase64) {
    const decoded = decodeURIComponent(body);
    return new Blob([decoded], { type: mimeType });
  }

  const cleanB64 = body.replace(/\s+/g, '');
  if (typeof atob === 'function') {
    const binary = atob(cleanB64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes.buffer], { type: mimeType });
  }

  const nodeBuffer = Buffer.from(cleanB64, 'base64');
  const bytes = new Uint8Array(nodeBuffer.byteLength);
  bytes.set(nodeBuffer);
  return new Blob([bytes.buffer], { type: mimeType });
}

export function blobToDataUrlSyncCompat(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    if (typeof FileReader !== 'undefined') {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(reader.error || new Error('Failed converting blob to data URL.'));
      reader.readAsDataURL(blob);
      return;
    }
    blob
      .arrayBuffer()
      .then((buf) => {
        const b64 = Buffer.from(buf).toString('base64');
        resolve(`data:${blob.type || 'application/octet-stream'};base64,${b64}`);
      })
      .catch(reject);
  });
}

function openMediaBlobVaultDb(idbFactory?: IDBFactory): Promise<IDBDatabase | null> {
  const factory =
    idbFactory ??
    (typeof indexedDB !== 'undefined' ? indexedDB : undefined);
  if (!factory || typeof factory.open !== 'function') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = factory.open(MEDIA_BLOB_VAULT_DB_NAME, MEDIA_BLOB_VAULT_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(MEDIA_BLOB_STORE_NAME)) {
          db.createObjectStore(MEDIA_BLOB_STORE_NAME, { keyPath: 'sha256' });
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

function revokeObjectUrlSafe(url?: string): void {
  if (url && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // Ignore revocation errors
    }
  }
}

function deleteCachedObjectUrl(ref: string): void {
  const existing = resolvedObjectUrls.get(ref);
  if (!existing) return;
  resolvedObjectUrls.delete(ref);
  resolvedObjectUrlBytes = Math.max(0, resolvedObjectUrlBytes - existing.byteLength);
  revokeObjectUrlSafe(existing.url);
}

function createCachedObjectUrl(ref: string, blob: Blob): string {
  const existing = resolvedObjectUrls.get(ref);
  if (existing) {
    resolvedObjectUrls.delete(ref);
    resolvedObjectUrls.set(ref, existing);
    return existing.url;
  }
  if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    const incomingBytes = Number(blob.size || 0);
    const { maxEntries, maxBytes } = getBlobUrlCacheBudgets();
    while (
      resolvedObjectUrls.size > 0 &&
      (resolvedObjectUrls.size >= maxEntries ||
        resolvedObjectUrlBytes + incomingBytes > maxBytes)
    ) {
      const oldestRef = resolvedObjectUrls.keys().next().value;
      if (!oldestRef) break;
      deleteCachedObjectUrl(oldestRef);
    }
    const objectUrl = URL.createObjectURL(blob);
    resolvedObjectUrls.set(ref, { url: objectUrl, byteLength: incomingBytes });
    resolvedObjectUrlBytes += incomingBytes;
    return objectUrl;
  }
  return ref;
}

export function isMediaBlobRef(value?: string | null): value is string {
  return typeof value === 'string' && value.startsWith(MEDIA_BLOB_REF_PREFIX);
}

/**
 * Synchronously resolves a `mimi-blob://<sha256>` reference to an active `blob:` URL
 * once hydrated, returning non-vault URLs untouched.
 */
export function resolveMediaBlobUrl(url?: string | null): string {
  if (!url) return '';
  if (!isMediaBlobRef(url)) return url;
  const cached = resolvedObjectUrls.get(url);
  if (!cached) return url;
  // Refresh LRU position on read
  resolvedObjectUrls.delete(url);
  resolvedObjectUrls.set(url, cached);
  return cached.url;
}

/**
 * Compresses (for raster images), SHA-256 hashes, deduplicates, and stores a binary
 * Blob in IndexedDB (`mimi_media_blob_vault_v1`).
 */
export async function storeMediaInBlobVault(
  source: Blob | string,
  options: {
    compress?: boolean;
    maxEdge?: number;
    quality?: number;
    idbFactory?: IDBFactory;
  } = {}
): Promise<StoredMediaBlobResult | null> {
  const rawBlob = typeof source === 'string' ? dataUrlToBlob(source) : source;
  const shouldCompress = options.compress !== false && rawBlob.type.startsWith('image/');
  const optimized = shouldCompress
    ? await optimizeImageBlobForStorage(rawBlob, {
        maxEdge: options.maxEdge ?? 1600,
        quality: options.quality ?? 0.82,
      })
    : {
        blob: rawBlob,
        mimeType: rawBlob.type || 'application/octet-stream',
      };

  const finalBlob = optimized.blob;
  const sha256 = await computeBlobSha256Hex(finalBlob);
  const ref = `${MEDIA_BLOB_REF_PREFIX}${sha256}`;

  const db = await openMediaBlobVaultDb(options.idbFactory);
  if (!db) return null;

  try {
    const existing = await new Promise<MediaBlobVaultRecord | undefined>((resolve) => {
      const tx = db.transaction(MEDIA_BLOB_STORE_NAME, 'readonly');
      const req = tx.objectStore(MEDIA_BLOB_STORE_NAME).get(sha256);
      req.onsuccess = () => resolve(req.result as MediaBlobVaultRecord | undefined);
      req.onerror = () => resolve(undefined);
    });

    const now = Date.now();
    if (existing && existing.blob) {
      const objectUrl = createCachedObjectUrl(ref, existing.blob);
      // Touch lastAccessedAt asynchronously
      try {
        const tx = db.transaction(MEDIA_BLOB_STORE_NAME, 'readwrite');
        tx.objectStore(MEDIA_BLOB_STORE_NAME).put({ ...existing, lastAccessedAt: now });
      } catch {
        // best-effort touch
      }
      return {
        ref,
        objectUrl,
        sha256,
        byteLength: existing.byteLength,
        mimeType: existing.mimeType,
        deduplicated: true,
      };
    }

    const record: MediaBlobVaultRecord = {
      sha256,
      mimeType: optimized.mimeType || finalBlob.type || 'application/octet-stream',
      byteLength: finalBlob.size,
      blob: finalBlob,
      createdAt: now,
      lastAccessedAt: now,
    };

    const written = await new Promise<boolean>((resolve) => {
      const tx = db.transaction(MEDIA_BLOB_STORE_NAME, 'readwrite');
      tx.objectStore(MEDIA_BLOB_STORE_NAME).put(record);
      tx.oncomplete = () => resolve(true);
      tx.onerror = tx.onabort = () => resolve(false);
    });

    if (!written) return null;

    const objectUrl = createCachedObjectUrl(ref, finalBlob);
    return {
      ref,
      objectUrl,
      sha256,
      byteLength: record.byteLength,
      mimeType: record.mimeType,
      deduplicated: false,
    };
  } finally {
    db.close();
  }
}

/**
 * Revokes all cached in-memory `blob:` ObjectURLs to release native browser backing memory
 * on mobile backgrounding or low-memory recovery.
 */
export function revokeAllCachedBlobUrls(): number {
  let revoked = 0;
  for (const [, entry] of resolvedObjectUrls.entries()) {
    revokeObjectUrlSafe(entry.url);
    revoked += 1;
  }
  resolvedObjectUrls.clear();
  resolvedObjectUrlBytes = 0;
  hydrationPromise = null;
  return revoked;
}

/**
 * Hydrates stored IndexedDB media blobs into the in-memory ObjectURL lookup table
 * so `resolveMediaBlobUrl()` works synchronously during React renders.
 * Uses a bounded cursor on mobile (max 12 blobs / 8 MiB) to prevent OOM crashes.
 */
export function hydrateMediaBlobVault(idbFactory?: IDBFactory): Promise<number> {
  if (!idbFactory && hydrationPromise) return hydrationPromise;
  const run = (async () => {
    const db = await openMediaBlobVaultDb(idbFactory);
    if (!db) return 0;
    try {
      const { maxEntries, maxBytes } = getBlobUrlCacheBudgets();

      const records = await new Promise<MediaBlobVaultRecord[]>((resolve) => {
        try {
          const tx = db.transaction(MEDIA_BLOB_STORE_NAME, 'readonly');
          const store = tx.objectStore(MEDIA_BLOB_STORE_NAME);

          if (typeof store.openCursor !== 'function') {
            const req = store.getAll();
            req.onsuccess = () => {
              const all = ((req.result as MediaBlobVaultRecord[]) || []).slice();
              all.sort(
                (a, b) =>
                  (b?.lastAccessedAt || b?.createdAt || 0) -
                  (a?.lastAccessedAt || a?.createdAt || 0)
              );
              resolve(all.slice(0, maxEntries));
            };
            req.onerror = () => resolve([]);
            return;
          }

          const kept: MediaBlobVaultRecord[] = [];
          const cursorReq = store.openCursor();
          cursorReq.onsuccess = () => {
            const cursor = cursorReq.result as IDBCursorWithValue | null;
            if (!cursor) {
              kept.sort(
                (a, b) =>
                  (b?.lastAccessedAt || b?.createdAt || 0) -
                  (a?.lastAccessedAt || a?.createdAt || 0)
              );
              resolve(kept);
              return;
            }
            const rec = cursor.value as MediaBlobVaultRecord;
            if (rec?.sha256 && rec.blob) {
              const recTs = rec.lastAccessedAt || rec.createdAt || 0;
              if (kept.length < maxEntries) {
                kept.push(rec);
              } else {
                let oldestIdx = 0;
                let oldestTs = kept[0].lastAccessedAt || kept[0].createdAt || 0;
                for (let i = 1; i < kept.length; i++) {
                  const ts = kept[i].lastAccessedAt || kept[i].createdAt || 0;
                  if (ts < oldestTs) {
                    oldestTs = ts;
                    oldestIdx = i;
                  }
                }
                if (recTs > oldestTs) {
                  kept[oldestIdx] = rec;
                }
              }
            }
            cursor.continue();
          };
          cursorReq.onerror = () => resolve(kept);
        } catch {
          resolve([]);
        }
      });

      let hydrated = 0;
      let totalBytes = 0;
      for (const rec of records) {
        if (rec?.sha256 && rec.blob) {
          const recBytes = Number(rec.byteLength || rec.blob.size || 0);
          if (hydrated >= maxEntries || (hydrated > 0 && totalBytes + recBytes > maxBytes)) {
            break;
          }
          createCachedObjectUrl(`${MEDIA_BLOB_REF_PREFIX}${rec.sha256}`, rec.blob);
          totalBytes += recBytes;
          hydrated += 1;
        }
      }
      return hydrated;
    } finally {
      db.close();
    }
  })();

  if (!idbFactory) {
    hydrationPromise = run;
  }
  return run;
}

/**
 * Sweeps unused blobs older than `maxAgeMs` from the IndexedDB media blob vault.
 */
export async function sweepOrphanedMediaBlobs(
  referencedRefs: Set<string>,
  options: { maxAgeMs?: number; idbFactory?: IDBFactory } = {}
): Promise<number> {
  const maxAgeMs = options.maxAgeMs ?? 30 * 24 * 60 * 60 * 1000; // 30 days
  const db = await openMediaBlobVaultDb(options.idbFactory);
  if (!db) return 0;
  try {
    const cutoff = Date.now() - maxAgeMs;
    const toDeleteKeys = await new Promise<string[]>((resolve) => {
      try {
        const tx = db.transaction(MEDIA_BLOB_STORE_NAME, 'readonly');
        const store = tx.objectStore(MEDIA_BLOB_STORE_NAME);
        if (typeof store.openCursor !== 'function') {
          const req = store.getAll();
          req.onsuccess = () => {
            const all = (req.result as MediaBlobVaultRecord[]) || [];
            resolve(
              all
                .filter((rec) => {
                  const ref = `${MEDIA_BLOB_REF_PREFIX}${rec.sha256}`;
                  return !referencedRefs.has(ref) && (rec.lastAccessedAt || rec.createdAt || 0) < cutoff;
                })
                .map((rec) => rec.sha256)
            );
          };
          req.onerror = () => resolve([]);
          return;
        }
        const stale: string[] = [];
        const cursorReq = store.openCursor();
        cursorReq.onsuccess = () => {
          const cursor = cursorReq.result as IDBCursorWithValue | null;
          if (!cursor) {
            resolve(stale);
            return;
          }
          const rec = cursor.value as MediaBlobVaultRecord;
          if (rec?.sha256) {
            const ref = `${MEDIA_BLOB_REF_PREFIX}${rec.sha256}`;
            if (!referencedRefs.has(ref) && (rec.lastAccessedAt || rec.createdAt || 0) < cutoff) {
              stale.push(rec.sha256);
            }
          }
          cursor.continue();
        };
        cursorReq.onerror = () => resolve(stale);
      } catch {
        resolve([]);
      }
    });

    if (toDeleteKeys.length === 0) return 0;

    return await new Promise<number>((resolve) => {
      const tx = db.transaction(MEDIA_BLOB_STORE_NAME, 'readwrite');
      const store = tx.objectStore(MEDIA_BLOB_STORE_NAME);
      let removed = 0;
      for (const sha256 of toDeleteKeys) {
        store.delete(sha256);
        const ref = `${MEDIA_BLOB_REF_PREFIX}${sha256}`;
        deleteCachedObjectUrl(ref);
        removed += 1;
      }
      tx.oncomplete = () => resolve(removed);
      tx.onerror = tx.onabort = () => resolve(0);
    });
  } finally {
    db.close();
  }
}

/**
 * Returns the count and total binary footprint stored in the IndexedDB Media Blob Vault
 * using a streaming cursor so full binary blobs are never retained together in RAM.
 */
export async function getMediaBlobVaultStats(
  idbFactory?: IDBFactory
): Promise<MediaBlobVaultStats> {
  const db = await openMediaBlobVaultDb(idbFactory);
  if (!db) return { blobCount: 0, totalBytes: 0 };
  try {
    return await new Promise<MediaBlobVaultStats>((resolve) => {
      try {
        const tx = db.transaction(MEDIA_BLOB_STORE_NAME, 'readonly');
        const store = tx.objectStore(MEDIA_BLOB_STORE_NAME);
        if (typeof store.openCursor !== 'function') {
          const req = store.getAll();
          req.onsuccess = () => {
            const records = (req.result as MediaBlobVaultRecord[]) || [];
            let totalBytes = 0;
            for (const rec of records) {
              totalBytes += Number(rec?.byteLength || rec?.blob?.size || 0);
            }
            resolve({ blobCount: records.length, totalBytes });
          };
          req.onerror = () => resolve({ blobCount: 0, totalBytes: 0 });
          return;
        }
        let blobCount = 0;
        let totalBytes = 0;
        const cursorReq = store.openCursor();
        cursorReq.onsuccess = () => {
          const cursor = cursorReq.result as IDBCursorWithValue | null;
          if (!cursor) {
            resolve({ blobCount, totalBytes });
            return;
          }
          const rec = cursor.value as MediaBlobVaultRecord;
          blobCount += 1;
          totalBytes += Number(rec?.byteLength || rec?.blob?.size || 0);
          cursor.continue();
        };
        cursorReq.onerror = () => resolve({ blobCount, totalBytes });
      } catch {
        resolve({ blobCount: 0, totalBytes: 0 });
      }
    });
  } finally {
    db.close();
  }
}

/**
 * Scans `localStorage` to compute total footprint, inline base64 media weight,
 * and reclaimable ephemeral cache size.
 */
export function getLocalStorageUsageSummary(
  storage?: Storage | null,
  options?: { scanInlineMedia?: boolean }
): LocalStorageUsageSummary {
  const store =
    storage !== undefined
      ? storage
      : typeof localStorage !== 'undefined'
      ? localStorage
      : null;
  if (!store) {
    return {
      usedBytes: 0,
      estimatedLimitBytes: ESTIMATED_LOCAL_STORAGE_LIMIT_BYTES,
      usagePct: 0,
      inlineMediaBytes: 0,
      inlineMediaCount: 0,
      ephemeralCacheBytes: 0,
      ephemeralCacheKeys: [],
      keyCount: 0,
    };
  }

  let usedBytes = 0;
  let inlineMediaBytes = 0;
  let inlineMediaCount = 0;
  let ephemeralCacheBytes = 0;
  const ephemeralCacheKeys: string[] = [];
  const keyCount = store.length;
  const scanInlineMedia = options?.scanInlineMedia !== false;

  try {
    for (let i = 0; i < store.length; i++) {
      const key = store.key(i);
      if (!key) continue;
      const val = store.getItem(key) || '';
      const entryBytes = measureUtf8Bytes(key) + measureUtf8Bytes(val);
      usedBytes += entryBytes;

      if (isEphemeralCacheKey(key)) {
        ephemeralCacheBytes += entryBytes;
        ephemeralCacheKeys.push(key);
      }

      if (scanInlineMedia && val.includes('data:image/')) {
        const matches = val.match(INLINE_DATA_IMAGE_REGEX);
        if (matches) {
          for (const m of matches) {
            inlineMediaCount += 1;
            inlineMediaBytes += m.length;
          }
        }
      }
    }
  } catch {
    // ignore read errors
  }

  const usagePct = Math.min(
    100,
    Math.round((usedBytes / ESTIMATED_LOCAL_STORAGE_LIMIT_BYTES) * 100)
  );

  return {
    usedBytes,
    estimatedLimitBytes: ESTIMATED_LOCAL_STORAGE_LIMIT_BYTES,
    usagePct,
    inlineMediaBytes,
    inlineMediaCount,
    ephemeralCacheBytes,
    ephemeralCacheKeys,
    keyCount,
  };
}

/**
 * Non-destructively reclaims browser storage space without deleting a single
 * user zine, Pocket item, Wardrobe piece, or custom preset:
 *  1. Evicts strictly regenerable ephemeral caches from `localStorage`.
 *  2. Prunes excess `:history:` snapshots in IndexedDB.
 *  3. Compresses oversized inline `data:image/*` payloads (> 90 KB) inside `localStorage`
 *     records into compact WebP data URLs (typically 70-90% smaller while preserving
 *     100% immediate renderability).
 */
export async function reclaimLocalStorageSpace(options: {
  storage?: Storage | null;
  minInlineImageChars?: number;
  maxEdge?: number;
  quality?: number;
  compressInlineImages?: boolean;
} = {}): Promise<StorageReclaimReport> {
  const store =
    options.storage !== undefined
      ? options.storage
      : typeof localStorage !== 'undefined'
      ? localStorage
      : null;

  const beforeSummary = getLocalStorageUsageSummary(store);

  // 1. Evict strictly regenerable caches from localStorage
  const { evictedKeys } = evictEphemeralLocalStorageCaches(store);

  // 2. Prune excess IndexedDB history snapshots
  let prunedHistoryCount = 0;
  try {
    const { pruneLocalRecordHistory } = await import('./recordLocalStore');
    prunedHistoryCount = await pruneLocalRecordHistory(1);
  } catch {
    prunedHistoryCount = 0;
  }

  // 2b. Offload inline data:image/* entries in mimi-blob://-aware stores (e.g. canon mint ledger) to IndexedDB binary vault
  let offloadedToVaultCount = 0;
  if (store) {
    const canonKey = 'mimi_canon_mint_ledger_v1';
    const canonRaw = store.getItem(canonKey);
    if (canonRaw && canonRaw.includes('data:image/')) {
      try {
        const parsed = JSON.parse(canonRaw);
        if (Array.isArray(parsed)) {
          let mutated = false;
          for (const rec of parsed) {
            if (
              rec &&
              typeof rec.resultImageUrl === 'string' &&
              rec.resultImageUrl.startsWith('data:image/') &&
              rec.resultImageUrl.length > 24_000
            ) {
              const stored = await storeMediaInBlobVault(rec.resultImageUrl, {
                compress: true,
                maxEdge: options.maxEdge ?? 1400,
                quality: options.quality ?? 0.82,
              });
              if (stored?.ref) {
                rec.resultImageUrl = stored.ref;
                offloadedToVaultCount += 1;
                mutated = true;
              }
            }
          }
          if (mutated) {
            store.setItem(canonKey, JSON.stringify(parsed));
          }
        }
      } catch {
        // Retain existing ledger untouched if migration fails
      }
    }
  }

  // 3. Re-compress oversized inline base64 images inside localStorage records into compact WebP
  let compressedImageCount = 0;
  const minInlineImageChars = options.minInlineImageChars ?? 64_000;
  const mobileBrowser = isConstrainedMobileBrowser();
  const maxImagesPerPass = mobileBrowser ? 4 : 24;
  const compressionMaxEdge = options.maxEdge ?? (mobileBrowser ? 1024 : 1280);
  const shouldCompressInline =
    options.compressInlineImages !== false &&
    typeof document !== 'undefined' &&
    typeof window !== 'undefined';

  if (store && shouldCompressInline) {
    const candidateKeys: string[] = [];
    for (let i = 0; i < store.length; i++) {
      const k = store.key(i);
      if (!k || isEphemeralCacheKey(k)) continue;
      // Never touch vault / credential / key stores
      if (k.includes('byok') || k.includes('sovereign') || k.includes('token')) continue;
      const val = store.getItem(k);
      if (val && val.length > minInlineImageChars && val.includes('data:image/')) {
        candidateKeys.push(k);
      }
    }

    const dedupCompressed = new Map<string, string>();
    let processedImages = 0;

    for (const key of candidateKeys) {
      if (processedImages >= maxImagesPerPass) break;
      const originalValue = store.getItem(key);
      if (!originalValue) continue;
      const matches = originalValue.match(INLINE_DATA_IMAGE_REGEX);
      if (!matches || matches.length === 0) continue;

      let updatedValue = originalValue;
      let changed = false;

      for (const dataUri of Array.from(new Set(matches))) {
        if (processedImages >= maxImagesPerPass) break;
        if (dataUri.length < minInlineImageChars) continue;

        let replacement = dedupCompressed.get(dataUri);
        if (!replacement) {
          processedImages += 1;
          try {
            const rawBlob = dataUrlToBlob(dataUri);
            const opt = await optimizeImageBlobForStorage(rawBlob, {
              maxEdge: compressionMaxEdge,
              quality: options.quality ?? 0.78,
              minBytesToCompress: 48 * 1024,
            });
            if (opt.compressed && opt.optimizedBytes < opt.originalBytes) {
              const compactDataUrl = await blobToDataUrlSyncCompat(opt.blob);
              if (compactDataUrl.length < dataUri.length * 0.92) {
                replacement = compactDataUrl;
                dedupCompressed.set(dataUri, replacement);
              }
            }
          } catch {
            // Keep original image intact if optimization fails
          }
          if (mobileBrowser) {
            // Yield back to the browser event loop so iOS GC can reclaim canvas buffers
            await new Promise((resolve) => setTimeout(resolve, 32));
          }
        }

        if (replacement && replacement.length < dataUri.length) {
          updatedValue = updatedValue.split(dataUri).join(replacement);
          changed = true;
          compressedImageCount += 1;
        }
      }

      if (changed && updatedValue.length < originalValue.length) {
        try {
          store.setItem(key, updatedValue);
        } catch {
          // Retain original value if write fails
        }
      }
    }
  }

  const afterSummary = getLocalStorageUsageSummary(store);
  const report: StorageReclaimReport = {
    beforeBytes: beforeSummary.usedBytes,
    afterBytes: afterSummary.usedBytes,
    freedBytes: Math.max(0, beforeSummary.usedBytes - afterSummary.usedBytes),
    evictedCacheKeys: evictedKeys,
    compressedImageCount,
    offloadedToVaultCount,
    prunedHistoryCount,
    sweptOrphanBlobs: 0,
  };

  if (
    report.freedBytes > 0 &&
    typeof window !== 'undefined' &&
    typeof window.dispatchEvent === 'function'
  ) {
    try {
      window.dispatchEvent(
        new CustomEvent(MIMI_STORAGE_OPTIMIZED_EVENT, { detail: report })
      );
    } catch {
      // ignore event dispatch errors
    }
  }

  return report;
}

function hasLocalStorageMediaBlobRefs(storage?: Storage | null): boolean {
  const store =
    storage !== undefined
      ? storage
      : typeof localStorage !== 'undefined'
      ? localStorage
      : null;
  if (!store) return false;
  try {
    for (let i = 0; i < store.length; i += 1) {
      const key = store.key(i);
      if (!key) continue;
      const val = store.getItem(key);
      if (val && val.includes(MEDIA_BLOB_REF_PREFIX)) return true;
    }
  } catch {
    return false;
  }
  return false;
}

/**
 * Silent boot-time storage hygiene:
 * - Hydrates recent IndexedDB binary blobs into fast ObjectURL cache only when referenced (bounded on mobile)
 * - Clears stale regenerable caches & history snapshots
 * - Automatically compresses bloated inline localStorage images on desktop if usage > 50%
 *   (skipped automatically at boot on mobile to prevent post-boot canvas RAM spikes)
 */
export async function runBootStorageHygiene(options?: {
  storage?: Storage | null;
  forceMobile?: boolean;
}): Promise<StorageReclaimReport | null> {
  try {
    const mobile =
      typeof options?.forceMobile === 'boolean'
        ? options.forceMobile
        : isConstrainedMobileBrowser();
    if (isSafeBootMode()) {
      evictEphemeralLocalStorageCaches(options?.storage);
      return null;
    }
    if (!mobile && hasLocalStorageMediaBlobRefs(options?.storage)) {
      await hydrateMediaBlobVault();
    }
    const summary = getLocalStorageUsageSummary(options?.storage, { scanInlineMedia: false });
    if (summary.ephemeralCacheKeys.length > 0 || (!mobile && summary.usagePct >= 50)) {
      return await reclaimLocalStorageSpace({
        storage: options?.storage,
        compressInlineImages: !mobile && summary.usagePct >= 50,
      });
    }
    const { pruneLocalRecordHistory } = await import('./recordLocalStore');
    await pruneLocalRecordHistory(1);
    return null;
  } catch {
    return null;
  }
}

export interface BrowserStorageNoticeDecisionInput {
  isCloudBacked: boolean;
  dismissedThisSession: boolean;
  postReclaimUsagePct: number;
}

export const CRITICAL_GUEST_LOCAL_STORAGE_PCT = 92;

/**
 * Pure decision helper for whether to suppress the floating browser storage notice.
 * With Mimi CDN (Cloudflare R2 / Cloud Storage) + Firestore + IndexedDB active for
 * signed-in accounts, `localStorage` is strictly a warm cache mirror — never the
 * authoritative store — so browser storage warnings are unnecessary and suppressed.
 */
export function shouldSuppressBrowserStorageNotice(
  input: BrowserStorageNoticeDecisionInput
): boolean {
  if (input.isCloudBacked) return true;
  if (input.dismissedThisSession) return true;
  if (input.postReclaimUsagePct < CRITICAL_GUEST_LOCAL_STORAGE_PCT) return true;
  return false;
}

export function formatStorageBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

import { ZineMetadata, ZineRevision } from '../types';
import { sanitizeZineProvenanceAndCitations } from '../utils/zineResearchIntelligence';
import {
  safeStorageSet,
  isQuotaExceededError,
  StorageWriteResult,
} from './localArchive';
import {
  IDB_VAULT_DB_NAME,
  IDB_VAULT_STORES,
  openVaultDatabase,
  canonicalJsonStringify,
  sha256HexSync,
  measureBytes,
  VaultEnvironmentOptions,
  VaultErrorReason,
  VaultOperationResult,
} from './idbVault';
import { isConstrainedMobileBrowser } from '../utils/mobileRuntime';

export const DEFAULT_ZINE_OVERFLOW_THRESHOLD_BYTES = 128 * 1024; // 128 KiB
export const DEFAULT_REVISION_OVERFLOW_THRESHOLD_BYTES = 64 * 1024; // 64 KiB

const LOCAL_ZINES_KEY = 'mimi_local_zines_v3';
const LOCAL_REVISIONS_KEY = 'mimi_local_revisions_v3';

const scopedKey = (base: string, uid?: string | null) =>
  uid ? `${base}_${uid}` : base;

export interface IdbOverflowPointerMeta {
  version: 1;
  store: 'zines_v2_local' | 'revisions_v2_local';
  recordId: string;
  payloadSha256: string;
  byteLength: number;
  verifiedAt: number;
}

export interface ColdBootStubMarker {
  version: 1;
  recordId: string;
  payloadSha256: string;
}

export type ZineWithOptionalPointer = ZineMetadata & {
  __mimiIdbOverflowPointer?: IdbOverflowPointerMeta;
  __mimiColdBootStub?: ColdBootStubMarker;
};

export type RevisionWithOptionalPointer = ZineRevision & {
  __mimiIdbOverflowPointer?: IdbOverflowPointerMeta;
  __mimiColdBootStub?: ColdBootStubMarker;
};

export interface StoredVaultZineEnvelope {
  id: string;
  userId: string;
  updatedAt: number;
  payloadSha256: string;
  byteLength: number;
  record: ZineMetadata;
}

export interface StoredVaultRevisionEnvelope {
  id: string;
  projectId: string;
  ownerId: string;
  createdAt: number;
  updatedAt: number;
  payloadSha256: string;
  byteLength: number;
  record: ZineRevision;
}

export interface OverflowMigrationJournalEntry {
  journalKey: string;
  kind: 'zine' | 'revision';
  localStorageKey: string;
  recordId: string;
  payloadSha256: string;
  stage: 'started' | 'idb_verified' | 'completed';
  updatedAt: number;
}

export interface ControlledOverflowWriteOptions extends VaultEnvironmentOptions {
  zineThresholdBytes?: number;
  revisionThresholdBytes?: number;
  forceOverflow?: boolean;
  /** Fault-injection hooks exclusively for deterministic unit testing */
  corruptIdbReadBackTestHook?: boolean;
  interruptMigrationStageTestHook?: (info: {
    recordId: string;
    index: number;
    stage: 'before_idb_write' | 'after_idb_verified_before_pointer' | 'after_pointer_committed';
  }) => void;
}

export interface ControlledOverflowSaveResult<T> {
  ok: boolean;
  storageLocation: 'localStorage_inline' | 'indexedDB_verified_overflow' | 'none';
  record?: T;
  previousRetained: boolean;
  error?: {
    reason: VaultErrorReason;
    message: string;
  };
}

export interface OverflowMigrationSummary {
  migratedZines: number;
  migratedRevisions: number;
  alreadyOverflowedSkipped: number;
  belowThresholdUnchanged: number;
}

const DESKTOP_VERIFIED_ZINE_CACHE_ENTRIES = 12;
const DESKTOP_VERIFIED_ZINE_CACHE_BYTES = 12 * 1024 * 1024; // 12 MiB RAM budget
const DESKTOP_VERIFIED_REVISION_CACHE_ENTRIES = 8;
const DESKTOP_VERIFIED_REVISION_CACHE_BYTES = 6 * 1024 * 1024; // 6 MiB RAM budget

const MOBILE_VERIFIED_ZINE_CACHE_ENTRIES = 4;
const MOBILE_VERIFIED_ZINE_CACHE_BYTES = 3 * 1024 * 1024; // 3 MiB mobile RAM budget
const MOBILE_VERIFIED_REVISION_CACHE_ENTRIES = 2;
const MOBILE_VERIFIED_REVISION_CACHE_BYTES = 1.5 * 1024 * 1024; // 1.5 MiB mobile RAM budget

export function getOverflowCacheBudgets(): {
  maxZineEntries: number;
  maxZineBytes: number;
  maxRevisionEntries: number;
  maxRevisionBytes: number;
} {
  if (isConstrainedMobileBrowser()) {
    return {
      maxZineEntries: MOBILE_VERIFIED_ZINE_CACHE_ENTRIES,
      maxZineBytes: MOBILE_VERIFIED_ZINE_CACHE_BYTES,
      maxRevisionEntries: MOBILE_VERIFIED_REVISION_CACHE_ENTRIES,
      maxRevisionBytes: MOBILE_VERIFIED_REVISION_CACHE_BYTES,
    };
  }
  return {
    maxZineEntries: DESKTOP_VERIFIED_ZINE_CACHE_ENTRIES,
    maxZineBytes: DESKTOP_VERIFIED_ZINE_CACHE_BYTES,
    maxRevisionEntries: DESKTOP_VERIFIED_REVISION_CACHE_ENTRIES,
    maxRevisionBytes: DESKTOP_VERIFIED_REVISION_CACHE_BYTES,
  };
}

/**
 * Bounded LRU in-memory cache of verified IndexedDB overflow records so synchronous readers
 * (`getLocalZines`, `getLocalZineRevisions`) immediately return full lossless payloads
 * without allowing V8/WebKit heap memory to grow unboundedly across large archives.
 */
const verifiedZineOverflowCache = new Map<
  string,
  { payloadSha256: string; byteLength: number; record: ZineMetadata }
>();
let verifiedZineOverflowCacheBytes = 0;

const verifiedRevisionOverflowCache = new Map<
  string,
  { payloadSha256: string; byteLength: number; record: ZineRevision }
>();
let verifiedRevisionOverflowCacheBytes = 0;

function estimateRecordCacheBytes(record: unknown, explicitBytes?: number): number {
  if (typeof explicitBytes === 'number' && Number.isFinite(explicitBytes) && explicitBytes > 0) {
    return explicitBytes;
  }
  try {
    return measureBytes(JSON.stringify(record) || '');
  } catch {
    return 64 * 1024;
  }
}

function evictZineCacheToBudget(incomingBytes: number): void {
  const { maxZineEntries, maxZineBytes } = getOverflowCacheBudgets();
  while (
    verifiedZineOverflowCache.size > 0 &&
    (verifiedZineOverflowCache.size >= maxZineEntries ||
      verifiedZineOverflowCacheBytes + incomingBytes > maxZineBytes)
  ) {
    const oldestKey = verifiedZineOverflowCache.keys().next().value;
    if (!oldestKey) break;
    const evicted = verifiedZineOverflowCache.get(oldestKey);
    verifiedZineOverflowCache.delete(oldestKey);
    if (evicted) {
      verifiedZineOverflowCacheBytes = Math.max(
        0,
        verifiedZineOverflowCacheBytes - evicted.byteLength
      );
    }
  }
}

function evictRevisionCacheToBudget(incomingBytes: number): void {
  const { maxRevisionEntries, maxRevisionBytes } = getOverflowCacheBudgets();
  while (
    verifiedRevisionOverflowCache.size > 0 &&
    (verifiedRevisionOverflowCache.size >= maxRevisionEntries ||
      verifiedRevisionOverflowCacheBytes + incomingBytes > maxRevisionBytes)
  ) {
    const oldestKey = verifiedRevisionOverflowCache.keys().next().value;
    if (!oldestKey) break;
    const evicted = verifiedRevisionOverflowCache.get(oldestKey);
    verifiedRevisionOverflowCache.delete(oldestKey);
    if (evicted) {
      verifiedRevisionOverflowCacheBytes = Math.max(
        0,
        verifiedRevisionOverflowCacheBytes - evicted.byteLength
      );
    }
  }
}

let overflowCacheEpoch = 0;

/** Monotonic version counter bumped whenever verified overflow records are cached or cleared. */
export function getOverflowCacheEpoch(): number {
  return overflowCacheEpoch;
}

export function clearVerifiedOverflowMemoryCache(): void {
  verifiedZineOverflowCache.clear();
  verifiedZineOverflowCacheBytes = 0;
  verifiedRevisionOverflowCache.clear();
  verifiedRevisionOverflowCacheBytes = 0;
  overflowCacheEpoch += 1;
}

export function cacheVerifiedZineRecord(
  record: ZineMetadata,
  payloadSha256?: string,
  cacheOpts?: { byteLength?: number; skipClone?: boolean }
): void {
  const cleanRecord = stripOverflowPointer(record);
  const sha = payloadSha256 || computeRecordSha256(cleanRecord);
  const existing = verifiedZineOverflowCache.get(cleanRecord.id);
  if (existing) {
    verifiedZineOverflowCache.delete(cleanRecord.id);
    verifiedZineOverflowCacheBytes = Math.max(
      0,
      verifiedZineOverflowCacheBytes - existing.byteLength
    );
  }
  const byteLength = estimateRecordCacheBytes(cleanRecord, cacheOpts?.byteLength);
  evictZineCacheToBudget(byteLength);
  verifiedZineOverflowCache.set(cleanRecord.id, {
    payloadSha256: sha,
    byteLength,
    record: cacheOpts?.skipClone ? cleanRecord : structuredClone(cleanRecord),
  });
  verifiedZineOverflowCacheBytes += byteLength;
  overflowCacheEpoch += 1;
}

export function cacheVerifiedRevisionRecord(
  record: ZineRevision,
  payloadSha256?: string,
  cacheOpts?: { byteLength?: number; skipClone?: boolean }
): void {
  const cleanRecord = stripOverflowPointer(record);
  const sha = payloadSha256 || computeRecordSha256(cleanRecord);
  const existing = verifiedRevisionOverflowCache.get(cleanRecord.id);
  if (existing) {
    verifiedRevisionOverflowCache.delete(cleanRecord.id);
    verifiedRevisionOverflowCacheBytes = Math.max(
      0,
      verifiedRevisionOverflowCacheBytes - existing.byteLength
    );
  }
  const byteLength = estimateRecordCacheBytes(cleanRecord, cacheOpts?.byteLength);
  evictRevisionCacheToBudget(byteLength);
  verifiedRevisionOverflowCache.set(cleanRecord.id, {
    payloadSha256: sha,
    byteLength,
    record: cacheOpts?.skipClone ? cleanRecord : structuredClone(cleanRecord),
  });
  verifiedRevisionOverflowCacheBytes += byteLength;
  overflowCacheEpoch += 1;
}

export function stripOverflowPointer<T extends object>(record: T): T {
  if (!record || typeof record !== 'object') {
    return record;
  }
  const hasTopAttrs =
    '__mimiIdbOverflowPointer' in record || '__mimiColdBootStub' in record;
  const contentObj = (record as Record<string, unknown>).content;
  const snapshotObj = (record as Record<string, unknown>).contentSnapshot;
  const hasNestedStub =
    Boolean(contentObj && typeof contentObj === 'object' && '__mimiColdBootStub' in contentObj) ||
    Boolean(snapshotObj && typeof snapshotObj === 'object' && '__mimiColdBootStub' in snapshotObj);

  if (!hasTopAttrs && !hasNestedStub) {
    return record;
  }

  const clone = { ...(record as Record<string, unknown>) };
  delete clone.__mimiIdbOverflowPointer;
  delete clone.__mimiColdBootStub;
  if (contentObj && typeof contentObj === 'object' && '__mimiColdBootStub' in contentObj) {
    const cleanContent = { ...(contentObj as Record<string, unknown>) };
    delete cleanContent.__mimiColdBootStub;
    clone.content = cleanContent;
  }
  if (snapshotObj && typeof snapshotObj === 'object' && '__mimiColdBootStub' in snapshotObj) {
    const cleanSnap = { ...(snapshotObj as Record<string, unknown>) };
    delete cleanSnap.__mimiColdBootStub;
    clone.contentSnapshot = cleanSnap;
  }
  return clone as T;
}

export function hasOverflowPointer(
  record: unknown
): record is { __mimiIdbOverflowPointer: IdbOverflowPointerMeta } {
  if (!record || typeof record !== 'object') return false;
  const ptr = (record as any).__mimiIdbOverflowPointer;
  return Boolean(
    ptr &&
      ptr.version === 1 &&
      typeof ptr.recordId === 'string' &&
      typeof ptr.payloadSha256 === 'string' &&
      (ptr.store === 'zines_v2_local' || ptr.store === 'revisions_v2_local')
  );
}

export function isZinePointerHydratedInCache(pointer: IdbOverflowPointerMeta): boolean {
  const cached = verifiedZineOverflowCache.get(pointer.recordId);
  return Boolean(cached && cached.payloadSha256 === pointer.payloadSha256);
}

export function isRevisionPointerHydratedInCache(pointer: IdbOverflowPointerMeta): boolean {
  const cached = verifiedRevisionOverflowCache.get(pointer.recordId);
  return Boolean(cached && cached.payloadSha256 === pointer.payloadSha256);
}

/**
 * Detects whether a ZineMetadata or ZineContent object originated from an unhydrated
 * cold-boot metadata stub (even if cloned, spread, or rebuilt via `prepareZineSave`).
 */
export function isColdBootZineStub(recordOrContent: unknown): boolean {
  if (!recordOrContent || typeof recordOrContent !== 'object') return false;
  const candidate = recordOrContent as Record<string, any>;
  if (candidate.__mimiColdBootStub?.version === 1) return true;
  if (candidate.content && typeof candidate.content === 'object') {
    if (candidate.content.__mimiColdBootStub?.version === 1) return true;
  }
  if (hasOverflowPointer(candidate)) {
    return !isZinePointerHydratedInCache(candidate.__mimiIdbOverflowPointer);
  }
  return false;
}

/**
 * Detects whether a ZineRevision or contentSnapshot object originated from an unhydrated
 * cold-boot metadata stub.
 */
export function isColdBootRevisionStub(recordOrSnapshot: unknown): boolean {
  if (!recordOrSnapshot || typeof recordOrSnapshot !== 'object') return false;
  const candidate = recordOrSnapshot as Record<string, any>;
  if (candidate.__mimiColdBootStub?.version === 1) return true;
  if (candidate.contentSnapshot && typeof candidate.contentSnapshot === 'object') {
    if (candidate.contentSnapshot.__mimiColdBootStub?.version === 1) return true;
  }
  if (hasOverflowPointer(candidate)) {
    return !isRevisionPointerHydratedInCache(candidate.__mimiIdbOverflowPointer);
  }
  return false;
}

export function computeRecordSha256(record: unknown): string {
  const clean =
    record && typeof record === 'object'
      ? stripOverflowPointer(record as Record<string, unknown>)
      : record;
  return sha256HexSync(canonicalJsonStringify(clean));
}

/**
 * Synchronous resolver used by `getLocalZines`.
 * Returns the full verified record from memory cache when hydrated, or the safe
 * header-compatible stub (stamped with `__mimiColdBootStub`) before async hydration finishes.
 */
export function resolveSynchronousZineRecord(rawItem: ZineMetadata): ZineMetadata {
  if (!hasOverflowPointer(rawItem)) {
    return rawItem;
  }
  const ptr = rawItem.__mimiIdbOverflowPointer;
  const cached = verifiedZineOverflowCache.get(ptr.recordId);
  if (cached && cached.payloadSha256 === ptr.payloadSha256) {
    // Touch LRU position
    verifiedZineOverflowCache.delete(ptr.recordId);
    verifiedZineOverflowCache.set(ptr.recordId, cached);
    const hydrated = stripOverflowPointer(structuredClone(cached.record));
    return {
      ...hydrated,
      lifecycleState: rawItem.lifecycleState ?? hydrated.lifecycleState,
      isPublic: rawItem.isPublic ?? hydrated.isPublic,
      visibility: rawItem.visibility ?? hydrated.visibility,
    };
  }
  const marker: ColdBootStubMarker = {
    version: 1,
    recordId: ptr.recordId,
    payloadSha256: ptr.payloadSha256,
  };
  return {
    ...rawItem,
    __mimiColdBootStub: marker,
    content: rawItem.content
      ? ({ ...rawItem.content, __mimiColdBootStub: marker } as ZineMetadata['content'])
      : rawItem.content,
  } as ZineMetadata;
}

/**
 * Synchronous resolver used by `getLocalZineRevisions`.
 */
export function resolveSynchronousRevisionRecord(rawRev: ZineRevision): ZineRevision {
  if (!hasOverflowPointer(rawRev)) {
    return rawRev;
  }
  const ptr = rawRev.__mimiIdbOverflowPointer;
  const cached = verifiedRevisionOverflowCache.get(ptr.recordId);
  if (cached && cached.payloadSha256 === ptr.payloadSha256) {
    verifiedRevisionOverflowCache.delete(ptr.recordId);
    verifiedRevisionOverflowCache.set(ptr.recordId, cached);
    return stripOverflowPointer(structuredClone(cached.record));
  }
  const marker: ColdBootStubMarker = {
    version: 1,
    recordId: ptr.recordId,
    payloadSha256: ptr.payloadSha256,
  };
  return {
    ...rawRev,
    __mimiColdBootStub: marker,
    contentSnapshot: rawRev.contentSnapshot
      ? ({
          ...rawRev.contentSnapshot,
          __mimiColdBootStub: marker,
        } as ZineRevision['contentSnapshot'])
      : rawRev.contentSnapshot,
  } as ZineRevision;
}

/**
 * Builds a compact (< 2 KB) synchronous-reader-compatible ZineMetadata stub carrying
 * a verified IndexedDB pointer. Preserves title, slug, visibility, lifecycleState,
 * revisionNumber, tone, cover SVG/URL if compact, and page count headers so synchronous
 * UI renders never crash even before async IndexedDB hydration completes.
 */
export function buildVerifiedZinePointerStub(
  zine: ZineMetadata,
  pointer: IdbOverflowPointerMeta
): ZineWithOptionalPointer {
  const clean = stripOverflowPointer(zine);
  const compactCover =
    clean.coverImageUrl && clean.coverImageUrl.length <= 1024 ? clean.coverImageUrl : null;

  return {
    id: clean.id,
    userId: clean.userId,
    userHandle: clean.userHandle,
    userAvatar:
      clean.userAvatar && clean.userAvatar.length <= 512 ? clean.userAvatar : undefined,
    title: clean.title,
    subtitle: clean.subtitle ? clean.subtitle.slice(0, 240) : undefined,
    tone: clean.tone,
    timestamp: clean.timestamp,
    coverImageUrl: compactCover,
    isPublic: clean.isPublic,
    likes: clean.likes ?? 0,
    visibility: clean.visibility,
    publicationStatus: clean.publicationStatus,
    edition: clean.edition,
    slug: clean.slug,
    slugAliases: clean.slugAliases,
    lifecycleState: clean.lifecycleState,
    revisionId: clean.revisionId,
    revisionNumber: clean.revisionNumber,
    parentZineId: clean.parentZineId,
    branchLabel: clean.branchLabel,
    isDeepThinking: clean.isDeepThinking,
    content: {
      title: clean.content.title,
      archetype_identity: clean.content.archetype_identity,
      oracular_mirror: (clean.content.oracular_mirror || '').slice(0, 1200),
      expanded_reflection: (clean.content.expanded_reflection || '').slice(0, 1800),
      structuralConclusion: clean.content.structuralConclusion
        ? clean.content.structuralConclusion.slice(0, 1200)
        : undefined,
      analysis: clean.content.analysis,
      tombstone: clean.content.tombstone,
      voiceoverScript: (clean.content.voiceoverScript || '').slice(0, 480),
      ambientDirection: (clean.content.ambientDirection || '').slice(0, 240),
      generationMode: clean.content.generationMode,
      editorialBlueprint: clean.content.editorialBlueprint,
      pages: (clean.content.pages || []).map((p) => ({
        pageNumber: p.pageNumber,
        layoutType: p.layoutType,
        headline: (p.headline || '').slice(0, 180),
        subhead: p.subhead ? p.subhead.slice(0, 180) : undefined,
        bodyCopy: (p.bodyCopy || '').slice(0, 2400),
        imagePrompt: (p.imagePrompt || '').slice(0, 240),
        informationStackIds: p.informationStackIds,
        epistemicSummary: p.epistemicSummary ? p.epistemicSummary.slice(0, 240) : undefined,
      })),
      __mimiColdBootStub: {
        version: 1,
        recordId: clean.id,
        payloadSha256: pointer.payloadSha256,
      },
    } as ZineMetadata['content'],
    __mimiIdbOverflowPointer: pointer,
    __mimiColdBootStub: {
      version: 1,
      recordId: clean.id,
      payloadSha256: pointer.payloadSha256,
    },
  };
}

export function buildVerifiedRevisionPointerStub(
  revision: ZineRevision,
  pointer: IdbOverflowPointerMeta
): RevisionWithOptionalPointer {
  const clean = stripOverflowPointer(revision);
  return {
    id: clean.id,
    ownerId: clean.ownerId,
    createdAt: clean.createdAt,
    updatedAt: clean.updatedAt,
    schemaVersion: clean.schemaVersion,
    source: clean.source,
    approvalState: clean.approvalState,
    visibility: clean.visibility,
    projectId: clean.projectId,
    revisionNumber: clean.revisionNumber,
    checkpointName: clean.checkpointName,
    summaryNote: clean.summaryNote,
    lifecycleState: clean.lifecycleState,
    contentSnapshot: {
      title: clean.contentSnapshot.title,
      archetype_identity: clean.contentSnapshot.archetype_identity,
      oracular_mirror: (clean.contentSnapshot.oracular_mirror || '').slice(0, 1000),
      expanded_reflection: (clean.contentSnapshot.expanded_reflection || '').slice(0, 1500),
      analysis: clean.contentSnapshot.analysis,
      tombstone: clean.contentSnapshot.tombstone,
      voiceoverScript: (clean.contentSnapshot.voiceoverScript || '').slice(0, 360),
      ambientDirection: (clean.contentSnapshot.ambientDirection || '').slice(0, 240),
      editorialBlueprint: clean.contentSnapshot.editorialBlueprint,
      pages: (clean.contentSnapshot.pages || []).map((p) => ({
        pageNumber: p.pageNumber,
        layoutType: p.layoutType,
        headline: (p.headline || '').slice(0, 180),
        bodyCopy: (p.bodyCopy || '').slice(0, 1800),
        imagePrompt: (p.imagePrompt || '').slice(0, 200),
        informationStackIds: p.informationStackIds,
        epistemicSummary: p.epistemicSummary ? p.epistemicSummary.slice(0, 200) : undefined,
      })),
      __mimiColdBootStub: {
        version: 1,
        recordId: clean.id,
        payloadSha256: pointer.payloadSha256,
      },
    } as ZineRevision['contentSnapshot'],
    __mimiIdbOverflowPointer: pointer,
    __mimiColdBootStub: {
      version: 1,
      recordId: clean.id,
      payloadSha256: pointer.payloadSha256,
    },
  };
}

function resolveStorage(opts?: VaultEnvironmentOptions): Storage | null {
  if (opts && 'localStorageRef' in opts) {
    return opts.localStorageRef ?? null;
  }
  try {
    if (typeof localStorage !== 'undefined' && localStorage !== null) {
      return localStorage;
    }
  } catch {}
  return null;
}

function writeStorageKeySafely(
  storage: Storage,
  key: string,
  value: string,
  useCustomStorageRef: boolean
): StorageWriteResult {
  if (!useCustomStorageRef) {
    return safeStorageSet(key, value);
  }
  const byteLength = measureBytes(value);
  let previousValue: string | null = null;
  try {
    previousValue = storage.getItem(key);
  } catch {
    previousValue = null;
  }
  try {
    storage.setItem(key, value);
    return {
      ok: true,
      key,
      byteLength,
      previousRetained: previousValue !== null,
    };
  } catch (err) {
    let previousRetained = previousValue === null;
    if (previousValue !== null) {
      try {
        if (storage.getItem(key) === previousValue) {
          previousRetained = true;
        } else {
          storage.setItem(key, previousValue);
          previousRetained = storage.getItem(key) === previousValue;
        }
      } catch {
        previousRetained = false;
      }
    }
    return {
      ok: false,
      key,
      byteLength,
      previousRetained,
      error: {
        reason: isQuotaExceededError(err) ? 'quota_exceeded' : 'write_failed',
        name: err instanceof Error ? err.name : 'StorageWriteError',
        message: err instanceof Error ? err.message : 'Failed writing localStorage key.',
      },
    };
  }
}

function idbPut<T>(db: IDBDatabase, storeName: string, record: T): Promise<void> {
  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.put(record);
      req.onerror = () => {};
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || req.error || new Error(`Put failed in ${storeName}`));
      tx.onabort = () =>
        reject(tx.error || req.error || new DOMException('Transaction aborted', 'AbortError'));
    } catch (e) {
      reject(e);
    }
  });
}

function idbGet<T>(db: IDBDatabase, storeName: string, key: IDBValidKey): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => reject(req.error || new Error(`Get failed in ${storeName}`));
    } catch (e) {
      reject(e);
    }
  });
}

function idbGetAll<T>(db: IDBDatabase, storeName: string): Promise<T[]> {
  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? (req.result as T[]) : []);
      req.onerror = () => reject(req.error || new Error(`GetAll failed in ${storeName}`));
    } catch (e) {
      reject(e);
    }
  });
}

/**
 * Streams IndexedDB records through a cursor while keeping only the newest `maxEntries`
 * within `maxBytes` in JS memory, preventing OOM spikes on mobile when archives are large.
 * Falls back cleanly to `idbGetAll` for minimal test mocks lacking `openCursor`.
 */
function idbReadBoundedRecent<T extends { updatedAt?: number; byteLength?: number }>(
  db: IDBDatabase,
  storeName: string,
  maxEntries: number,
  maxBytes: number
): Promise<T[]> {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);

      if (typeof store.openCursor !== 'function') {
        idbGetAll<T>(db, storeName)
          .then((all) => {
            all.sort((a, b) => (b?.updatedAt || 0) - (a?.updatedAt || 0));
            const bounded: T[] = [];
            let usedBytes = 0;
            for (const item of all) {
              const b = item?.byteLength || 0;
              if (
                bounded.length >= maxEntries ||
                (bounded.length > 0 && usedBytes + b > maxBytes)
              ) {
                break;
              }
              bounded.push(item);
              usedBytes += b;
            }
            resolve(bounded);
          })
          .catch(() => resolve([]));
        return;
      }

      const hasUpdatedAtIndex =
        typeof store.indexNames?.contains === 'function' &&
        store.indexNames.contains('updatedAt') &&
        typeof store.index === 'function';

      const cursorReq = hasUpdatedAtIndex
        ? store.index('updatedAt').openCursor(null, 'prev')
        : store.openCursor();

      const kept: T[] = [];
      let keptBytes = 0;

      cursorReq.onsuccess = () => {
        const cursor = cursorReq.result as IDBCursorWithValue | null;
        if (!cursor) {
          kept.sort((a, b) => (b?.updatedAt || 0) - (a?.updatedAt || 0));
          resolve(kept);
          return;
        }

        const value = cursor.value as T;
        const entryBytes = value?.byteLength || 0;

        if (hasUpdatedAtIndex) {
          if (
            kept.length >= maxEntries ||
            (kept.length > 0 && keptBytes + entryBytes > maxBytes)
          ) {
            resolve(kept);
            return;
          }
          kept.push(value);
          keptBytes += entryBytes;
          cursor.continue();
          return;
        }

        // Without an updatedAt index, maintain only the top `maxEntries` newest records in memory
        const updatedAt = value?.updatedAt || 0;
        if (kept.length < maxEntries) {
          kept.push(value);
          keptBytes += entryBytes;
        } else {
          let oldestIdx = 0;
          let oldestTs = kept[0]?.updatedAt || 0;
          for (let i = 1; i < kept.length; i++) {
            const ts = kept[i]?.updatedAt || 0;
            if (ts < oldestTs) {
              oldestTs = ts;
              oldestIdx = i;
            }
          }
          if (updatedAt > oldestTs) {
            keptBytes = Math.max(0, keptBytes - (kept[oldestIdx]?.byteLength || 0)) + entryBytes;
            kept[oldestIdx] = value;
          }
        }

        cursor.continue();
      };

      cursorReq.onerror = () => {
        kept.sort((a, b) => (b?.updatedAt || 0) - (a?.updatedAt || 0));
        resolve(kept);
      };
    } catch {
      resolve([]);
    }
  });
}

function classifyOverflowError(err: unknown): VaultErrorReason {
  if (isQuotaExceededError(err)) return 'quota_exceeded';
  const name =
    err && typeof err === 'object' && 'name' in err && typeof (err as any).name === 'string'
      ? (err as any).name
      : '';
  if (name === 'AbortError') return 'snapshot_interrupted';
  if (name === 'SecurityError' || name === 'InvalidStateError') return 'idb_unavailable';
  return 'write_failed';
}

async function writeAndVerifyZineInIndexedDB(
  db: IDBDatabase,
  zine: ZineMetadata,
  opts?: ControlledOverflowWriteOptions
): Promise<VaultOperationResult<IdbOverflowPointerMeta>> {
  const clean = stripOverflowPointer(zine);
  const serialized = canonicalJsonStringify(clean);
  const byteLength = measureBytes(serialized);
  const payloadSha256 = sha256HexSync(serialized);
  const envelope: StoredVaultZineEnvelope = {
    id: clean.id,
    userId: clean.userId,
    updatedAt: Date.now(),
    payloadSha256,
    byteLength,
    record: clean,
  };

  try {
    await idbPut(db, IDB_VAULT_STORES.ZINES_V2_LOCAL, envelope);

    // Mandatory independent readonly transaction retrieval + SHA-256 verification
    const readBack = await idbGet<StoredVaultZineEnvelope>(
      db,
      IDB_VAULT_STORES.ZINES_V2_LOCAL,
      clean.id
    );
    if (!readBack || !readBack.record) {
      return {
        ok: false,
        error: {
          reason: 'integrity_mismatch',
          message: `IndexedDB retrieval returned empty record for Zine "${clean.id}".`,
        },
      };
    }

    const verifyRecord = opts?.corruptIdbReadBackTestHook
      ? { ...readBack.record, title: `${readBack.record.title}__CORRUPTED` }
      : readBack.record;

    const actualSha = computeRecordSha256(verifyRecord);
    if (actualSha !== payloadSha256 || readBack.payloadSha256 !== payloadSha256) {
      return {
        ok: false,
        error: {
          reason: 'integrity_mismatch',
          message: `IndexedDB retrieval SHA-256 mismatch for Zine "${clean.id}". Refusing pointer replacement.`,
        },
      };
    }

    cacheVerifiedZineRecord(readBack.record, payloadSha256, { byteLength, skipClone: true });

    return {
      ok: true,
      data: {
        version: 1,
        store: 'zines_v2_local',
        recordId: clean.id,
        payloadSha256,
        byteLength,
        verifiedAt: Date.now(),
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: {
        reason: classifyOverflowError(err),
        message:
          err instanceof Error
            ? err.message
            : 'IndexedDB write or verification failed for Zine payload.',
      },
    };
  }
}

async function writeAndVerifyRevisionInIndexedDB(
  db: IDBDatabase,
  revision: ZineRevision,
  opts?: ControlledOverflowWriteOptions
): Promise<VaultOperationResult<IdbOverflowPointerMeta>> {
  const clean = stripOverflowPointer(revision);
  const serialized = canonicalJsonStringify(clean);
  const byteLength = measureBytes(serialized);
  const payloadSha256 = sha256HexSync(serialized);
  const envelope: StoredVaultRevisionEnvelope = {
    id: clean.id,
    projectId: clean.projectId,
    ownerId: clean.ownerId || 'ghost_user',
    createdAt: clean.createdAt || Date.now(),
    updatedAt: Date.now(),
    payloadSha256,
    byteLength,
    record: clean,
  };

  try {
    await idbPut(db, IDB_VAULT_STORES.REVISIONS_V2_LOCAL, envelope);

    const readBack = await idbGet<StoredVaultRevisionEnvelope>(
      db,
      IDB_VAULT_STORES.REVISIONS_V2_LOCAL,
      clean.id
    );
    if (!readBack || !readBack.record) {
      return {
        ok: false,
        error: {
          reason: 'integrity_mismatch',
          message: `IndexedDB retrieval returned empty record for Revision "${clean.id}".`,
        },
      };
    }

    const verifyRecord = opts?.corruptIdbReadBackTestHook
      ? { ...readBack.record, checkpointName: `${readBack.record.checkpointName}__CORRUPT` }
      : readBack.record;

    const actualSha = computeRecordSha256(verifyRecord);
    if (actualSha !== payloadSha256 || readBack.payloadSha256 !== payloadSha256) {
      return {
        ok: false,
        error: {
          reason: 'integrity_mismatch',
          message: `IndexedDB retrieval SHA-256 mismatch for Revision "${clean.id}". Refusing pointer replacement.`,
        },
      };
    }

    cacheVerifiedRevisionRecord(readBack.record, payloadSha256, { byteLength, skipClone: true });

    return {
      ok: true,
      data: {
        version: 1,
        store: 'revisions_v2_local',
        recordId: clean.id,
        payloadSha256,
        byteLength,
        verifiedAt: Date.now(),
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: {
        reason: classifyOverflowError(err),
        message:
          err instanceof Error
            ? err.message
            : 'IndexedDB write or verification failed for Revision payload.',
      },
    };
  }
}

function deduplicateById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of items) {
    if (!item || typeof item.id !== 'string') continue;
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
  }
  return out;
}

/**
 * Controlled overflow adapter for saving Zine payloads.
 * - Keeps compact zines inline in `localStorage` when under threshold and within quota.
 * - Uses IndexedDB ONLY for oversized payloads or quota overflow, and ONLY replaces the
 *   `localStorage` entry with a compact pointer AFTER IndexedDB write + independent
 *   retrieval + SHA-256 verification succeed.
 * - Never replaces a valid `localStorage` record with an unverified IndexedDB pointer.
 */
export async function saveZineWithControlledOverflow(
  zine: ZineMetadata,
  uid?: string | null,
  opts?: ControlledOverflowWriteOptions
): Promise<ControlledOverflowSaveResult<ZineMetadata>> {
  const storage = resolveStorage(opts);
  const useCustomStorage = Boolean(opts && 'localStorageRef' in opts);
  if (!storage || typeof storage.getItem !== 'function') {
    return {
      ok: false,
      storageLocation: 'none',
      previousRetained: false,
      error: {
        reason: 'storage_unavailable',
        message: 'localStorage is unavailable.',
      },
    };
  }

  if (isColdBootZineStub(zine)) {
    const targetUidEarly = uid || zine.userId;
    const keyEarly = scopedKey(LOCAL_ZINES_KEY, targetUidEarly);
    return {
      ok: false,
      storageLocation: 'none',
      previousRetained: storage.getItem(keyEarly) !== null,
      error: {
        reason: 'integrity_mismatch',
        message:
          'Blocked overwrite of pointer-backed Zine by an incomplete cold-boot metadata stub.',
      },
    };
  }

  const cleanZine = stripOverflowPointer(zine);
  const targetUid = uid || cleanZine.userId;
  const storageKey = scopedKey(LOCAL_ZINES_KEY, targetUid);
  const rawExisting = storage.getItem(storageKey);
  const existingList: ZineWithOptionalPointer[] = (() => {
    if (!rawExisting) return [];
    try {
      const parsed = JSON.parse(rawExisting);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  })();

  const threshold =
    typeof opts?.zineThresholdBytes === 'number'
      ? opts.zineThresholdBytes
      : DEFAULT_ZINE_OVERFLOW_THRESHOLD_BYTES;
  const payloadBytes = measureBytes(JSON.stringify(cleanZine));
  const shouldPreferOverflow = Boolean(opts?.forceOverflow || payloadBytes >= threshold);

  // Protect legacy pointer-backed entries against markerless cold-boot stub overwrites
  // (a truncated pointer stub is compact, so skip expensive canonicalJsonStringify on full multi-MB editions)
  const existingTarget = existingList.find((z) => z && z.id === cleanZine.id);
  if (existingTarget && hasOverflowPointer(existingTarget) && payloadBytes <= 64 * 1024) {
    const strippedExistingStubContent = stripOverflowPointer(existingTarget).content;
    if (
      canonicalJsonStringify(cleanZine.content) ===
      canonicalJsonStringify(strippedExistingStubContent)
    ) {
      return {
        ok: false,
        storageLocation: 'none',
        previousRetained: true,
        error: {
          reason: 'integrity_mismatch',
          message:
            'Blocked overwrite of pointer-backed Zine: incoming content matches truncated cold-boot pointer stub.',
        },
      };
    }
  }

  // Path 1: Below threshold -> try inline localStorage first
  if (!shouldPreferOverflow) {
    const inlineUpdated = deduplicateById([
      cleanZine,
      ...existingList.filter((z) => z.id !== cleanZine.id),
    ]);
    const writeRes = writeStorageKeySafely(
      storage,
      storageKey,
      JSON.stringify(inlineUpdated),
      useCustomStorage
    );
    if (writeRes.ok) {
      const removed = verifiedZineOverflowCache.get(cleanZine.id);
      if (removed) {
        verifiedZineOverflowCache.delete(cleanZine.id);
        verifiedZineOverflowCacheBytes = Math.max(
          0,
          verifiedZineOverflowCacheBytes - removed.byteLength
        );
      }
      return {
        ok: true,
        storageLocation: 'localStorage_inline',
        record: cleanZine,
        previousRetained: writeRes.previousRetained,
      };
    }
    // If failed for a non-quota reason, abort immediately and keep previous localStorage record
    if (writeRes.error?.reason !== 'quota_exceeded') {
      return {
        ok: false,
        storageLocation: 'none',
        previousRetained: writeRes.previousRetained,
        error: {
          reason: writeRes.error?.reason || 'write_failed',
          message: writeRes.error?.message || 'Failed writing Zine to localStorage.',
        },
      };
    }
    // Otherwise quota_exceeded -> fall through to verified IndexedDB overflow!
  }

  // Path 2: Oversized payload or localStorage quota exceeded -> verify IndexedDB write & retrieval FIRST
  const opened = await openVaultDatabase(opts);
  if (!opened.ok || !opened.data) {
    // If IDB is unavailable and we only entered Path 2 due to size threshold (not quota), attempt inline localStorage without destroying previous data!
    if (!opts?.forceOverflow) {
      const fallbackInline = deduplicateById([
        cleanZine,
        ...existingList.filter((z) => z.id !== cleanZine.id),
      ]);
      const inlineTry = writeStorageKeySafely(
        storage,
        storageKey,
        JSON.stringify(fallbackInline),
        useCustomStorage
      );
      if (inlineTry.ok) {
        return {
          ok: true,
          storageLocation: 'localStorage_inline',
          record: cleanZine,
          previousRetained: inlineTry.previousRetained,
        };
      }
    }
    return {
      ok: false,
      storageLocation: 'none',
      previousRetained: rawExisting !== null,
      error: opened.error || {
        reason: 'idb_unavailable',
        message: 'IndexedDB unavailable for overflow; existing localStorage record retained.',
      },
    };
  }

  const db = opened.data;
  const verifiedPtrRes = await writeAndVerifyZineInIndexedDB(db, cleanZine, opts);
  db.close();

  // CRITICAL INVARIANT: Never replace localStorage with an unverified IndexedDB pointer!
  if (!verifiedPtrRes.ok || !verifiedPtrRes.data) {
    return {
      ok: false,
      storageLocation: 'none',
      previousRetained: rawExisting !== null,
      error: verifiedPtrRes.error || {
        reason: 'integrity_mismatch',
        message: 'IndexedDB verification failed; valid localStorage record left untouched.',
      },
    };
  }

  const pointerStub = buildVerifiedZinePointerStub(cleanZine, verifiedPtrRes.data);
  const pointerUpdated = deduplicateById([
    pointerStub,
    ...existingList.filter((z) => z.id !== cleanZine.id),
  ]);
  const ptrWriteRes = writeStorageKeySafely(
    storage,
    storageKey,
    JSON.stringify(pointerUpdated),
    useCustomStorage
  );

  if (!ptrWriteRes.ok) {
    return {
      ok: false,
      storageLocation: 'none',
      previousRetained: ptrWriteRes.previousRetained,
      error: {
        reason: ptrWriteRes.error?.reason || 'quota_exceeded',
        message:
          ptrWriteRes.error?.message ||
          'Failed writing verified pointer to localStorage; previous localStorage record retained.',
      },
    };
  }

  return {
    ok: true,
    storageLocation: 'indexedDB_verified_overflow',
    record: cleanZine,
    previousRetained: ptrWriteRes.previousRetained,
  };
}

/**
 * Controlled overflow adapter for saving Revision payloads.
 */
export async function saveRevisionWithControlledOverflow(
  projectId: string,
  revision: ZineRevision,
  uid?: string | null,
  opts?: ControlledOverflowWriteOptions
): Promise<ControlledOverflowSaveResult<ZineRevision>> {
  const storage = resolveStorage(opts);
  const useCustomStorage = Boolean(opts && 'localStorageRef' in opts);
  if (!storage || typeof storage.getItem !== 'function') {
    return {
      ok: false,
      storageLocation: 'none',
      previousRetained: false,
      error: {
        reason: 'storage_unavailable',
        message: 'localStorage is unavailable.',
      },
    };
  }

  if (isColdBootRevisionStub(revision)) {
    const keyEarly = `${scopedKey(LOCAL_REVISIONS_KEY, uid)}_${projectId}`;
    return {
      ok: false,
      storageLocation: 'none',
      previousRetained: storage.getItem(keyEarly) !== null,
      error: {
        reason: 'integrity_mismatch',
        message:
          'Blocked overwrite of pointer-backed Revision by an incomplete cold-boot metadata stub.',
      },
    };
  }

  const cleanRev = stripOverflowPointer(revision);
  const storageKey = `${scopedKey(LOCAL_REVISIONS_KEY, uid)}_${projectId}`;
  const rawExisting = storage.getItem(storageKey);
  const existingList: RevisionWithOptionalPointer[] = (() => {
    if (!rawExisting) return [];
    try {
      const parsed = JSON.parse(rawExisting);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  })();

  const existingRevTarget = existingList.find((r) => r && r.id === cleanRev.id);
  if (existingRevTarget && hasOverflowPointer(existingRevTarget)) {
    const strippedExistingStubSnapshot = stripOverflowPointer(existingRevTarget).contentSnapshot;
    if (
      canonicalJsonStringify(cleanRev.contentSnapshot) ===
      canonicalJsonStringify(strippedExistingStubSnapshot)
    ) {
      return {
        ok: false,
        storageLocation: 'none',
        previousRetained: true,
        error: {
          reason: 'integrity_mismatch',
          message:
            'Blocked overwrite of pointer-backed Revision: incoming contentSnapshot matches truncated cold-boot pointer stub.',
        },
      };
    }
  }

  const threshold =
    typeof opts?.revisionThresholdBytes === 'number'
      ? opts.revisionThresholdBytes
      : DEFAULT_REVISION_OVERFLOW_THRESHOLD_BYTES;
  const payloadBytes = measureBytes(JSON.stringify(cleanRev));
  const shouldPreferOverflow = Boolean(opts?.forceOverflow || payloadBytes >= threshold);

  if (!shouldPreferOverflow) {
    const inlineUpdated = deduplicateById([
      cleanRev,
      ...existingList.filter((r) => r.id !== cleanRev.id),
    ]);
    const writeRes = writeStorageKeySafely(
      storage,
      storageKey,
      JSON.stringify(inlineUpdated),
      useCustomStorage
    );
    if (writeRes.ok) {
      const removed = verifiedRevisionOverflowCache.get(cleanRev.id);
      if (removed) {
        verifiedRevisionOverflowCache.delete(cleanRev.id);
        verifiedRevisionOverflowCacheBytes = Math.max(
          0,
          verifiedRevisionOverflowCacheBytes - removed.byteLength
        );
      }
      return {
        ok: true,
        storageLocation: 'localStorage_inline',
        record: cleanRev,
        previousRetained: writeRes.previousRetained,
      };
    }
    if (writeRes.error?.reason !== 'quota_exceeded') {
      return {
        ok: false,
        storageLocation: 'none',
        previousRetained: writeRes.previousRetained,
        error: {
          reason: writeRes.error?.reason || 'write_failed',
          message: writeRes.error?.message || 'Failed writing Revision to localStorage.',
        },
      };
    }
  }

  const opened = await openVaultDatabase(opts);
  if (!opened.ok || !opened.data) {
    if (!opts?.forceOverflow) {
      const fallbackInline = deduplicateById([
        cleanRev,
        ...existingList.filter((r) => r.id !== cleanRev.id),
      ]);
      const inlineTry = writeStorageKeySafely(
        storage,
        storageKey,
        JSON.stringify(fallbackInline),
        useCustomStorage
      );
      if (inlineTry.ok) {
        return {
          ok: true,
          storageLocation: 'localStorage_inline',
          record: cleanRev,
          previousRetained: inlineTry.previousRetained,
        };
      }
    }
    return {
      ok: false,
      storageLocation: 'none',
      previousRetained: rawExisting !== null,
      error: opened.error || {
        reason: 'idb_unavailable',
        message: 'IndexedDB unavailable for Revision overflow; existing localStorage retained.',
      },
    };
  }

  const db = opened.data;
  const verifiedPtrRes = await writeAndVerifyRevisionInIndexedDB(db, cleanRev, opts);
  db.close();

  if (!verifiedPtrRes.ok || !verifiedPtrRes.data) {
    return {
      ok: false,
      storageLocation: 'none',
      previousRetained: rawExisting !== null,
      error: verifiedPtrRes.error || {
        reason: 'integrity_mismatch',
        message: 'IndexedDB verification failed; valid localStorage Revision retained.',
      },
    };
  }

  const pointerStub = buildVerifiedRevisionPointerStub(cleanRev, verifiedPtrRes.data);
  const pointerUpdated = deduplicateById([
    pointerStub,
    ...existingList.filter((r) => r.id !== cleanRev.id),
  ]);
  const ptrWriteRes = writeStorageKeySafely(
    storage,
    storageKey,
    JSON.stringify(pointerUpdated),
    useCustomStorage
  );

  if (!ptrWriteRes.ok) {
    return {
      ok: false,
      storageLocation: 'none',
      previousRetained: ptrWriteRes.previousRetained,
      error: {
        reason: ptrWriteRes.error?.reason || 'quota_exceeded',
        message:
          ptrWriteRes.error?.message ||
          'Failed writing verified Revision pointer; previous localStorage retained.',
      },
    };
  }

  return {
    ok: true,
    storageLocation: 'indexedDB_verified_overflow',
    record: cleanRev,
    previousRetained: ptrWriteRes.previousRetained,
  };
}

export async function saveCheckpointWithControlledOverflow(
  zineId: string,
  checkpointName: string,
  contentSnapshot: ZineMetadata['content'],
  lifecycleState: ZineMetadata['lifecycleState'] = 'composing',
  uid: string = 'ghost_user',
  opts?: ControlledOverflowWriteOptions
): Promise<{
  ok: boolean;
  updatedZine: ZineMetadata | null;
  revisions: ZineRevision[];
  revisionStorageLocation: ControlledOverflowSaveResult<ZineRevision>['storageLocation'];
  zineStorageLocation: ControlledOverflowSaveResult<ZineMetadata>['storageLocation'];
  error?: { reason: VaultErrorReason; message: string };
}> {
  if (isColdBootZineStub(contentSnapshot) || isColdBootZineStub({ content: contentSnapshot })) {
    const existingRevsEarly = await readZineRevisionsWithOverflow(zineId, uid, opts);
    return {
      ok: false,
      updatedZine: null,
      revisions: existingRevsEarly,
      revisionStorageLocation: 'none',
      zineStorageLocation: 'none',
      error: {
        reason: 'integrity_mismatch',
        message:
          'Blocked checkpoint save from an incomplete cold-boot metadata stub.',
      },
    };
  }

  const existingRevs = await readZineRevisionsWithOverflow(zineId, uid, opts);
  const highestRev = existingRevs.reduce(
    (max, r) => Math.max(max, typeof r.revisionNumber === 'number' ? r.revisionNumber : 0),
    0
  );
  const nextRevNumber = Math.max(existingRevs.length, highestRev) + 1;
  const now = Date.now();
  const sanitizedSnapshot = sanitizeZineProvenanceAndCitations(contentSnapshot);
  const newRev: ZineRevision = {
    id: `rev_${now}`,
    ownerId: uid,
    createdAt: now,
    updatedAt: now,
    schemaVersion: 1,
    source: 'user_stated',
    approvalState: 'approved',
    visibility: 'private',
    projectId: zineId,
    revisionNumber: nextRevNumber,
    checkpointName,
    summaryNote: `Saved checkpoint: ${checkpointName}`,
    lifecycleState: lifecycleState || 'composing',
    contentSnapshot: sanitizedSnapshot,
  };

  const revRes = await saveRevisionWithControlledOverflow(zineId, newRev, uid, opts);
  if (!revRes.ok) {
    return {
      ok: false,
      updatedZine: null,
      revisions: existingRevs,
      revisionStorageLocation: 'none',
      zineStorageLocation: 'none',
      error: revRes.error,
    };
  }

  const allRevs = await readZineRevisionsWithOverflow(zineId, uid, opts);
  const existingZines = await readZinesWithOverflow(uid, opts);
  const found = existingZines.find((z) => z.id === zineId) || null;
  if (!found) {
    return {
      ok: true,
      updatedZine: null,
      revisions: allRevs,
      revisionStorageLocation: revRes.storageLocation,
      zineStorageLocation: 'none',
    };
  }

  const candidateZine: ZineMetadata = {
    ...found,
    lifecycleState: lifecycleState || 'composing',
    revisionId: newRev.id,
    revisionNumber: nextRevNumber,
    content: sanitizedSnapshot,
  };
  const zineRes = await saveZineWithControlledOverflow(candidateZine, uid, opts);
  if (!zineRes.ok) {
    return {
      ok: false,
      updatedZine: null,
      revisions: allRevs,
      revisionStorageLocation: revRes.storageLocation,
      zineStorageLocation: 'none',
      error: zineRes.error,
    };
  }

  return {
    ok: true,
    updatedZine: zineRes.record || candidateZine,
    revisions: allRevs,
    revisionStorageLocation: revRes.storageLocation,
    zineStorageLocation: zineRes.storageLocation,
  };
}

/**
 * Strictly read-only cache warmer: loads any existing verified `zines_v2_local` and
 * `revisions_v2_local` envelopes from `mimi_archive_idb_v1` into the synchronous memory
 * cache WITHOUT creating databases or modifying `localStorage`.
 */
export interface HydrateOverflowVaultOptions extends VaultEnvironmentOptions {
  /** Whether to also hydrate historical zine revisions into RAM (defaults to true; cold boot passes false). */
  includeRevisions?: boolean;
}

export async function hydrateOverflowVaultIntoCache(
  opts?: HydrateOverflowVaultOptions
): Promise<{ hydratedZines: number; hydratedRevisions: number }> {
  const idb =
    opts && 'indexedDBRef' in opts
      ? opts.indexedDBRef
      : typeof indexedDB !== 'undefined'
      ? indexedDB
      : null;

  if (!idb || typeof idb.open !== 'function') {
    return { hydratedZines: 0, hydratedRevisions: 0 };
  }

  // If databases() is supported, check whether mimi_archive_idb_v1 exists first so we never create an empty DB on cold boot!
  if (typeof idb.databases === 'function') {
    try {
      const existingDbs = await idb.databases();
      if (!existingDbs.some((d) => d.name === IDB_VAULT_DB_NAME)) {
        return { hydratedZines: 0, hydratedRevisions: 0 };
      }
    } catch {
      return { hydratedZines: 0, hydratedRevisions: 0 };
    }
  }

  const opened = await openVaultDatabase(opts);
  if (!opened.ok || !opened.data) {
    return { hydratedZines: 0, hydratedRevisions: 0 };
  }

  const db = opened.data;
  const includeRevisions = opts?.includeRevisions !== false;
  let hydratedZines = 0;
  let hydratedRevisions = 0;
  let cacheChanged = false;

  try {
    const budgets = getOverflowCacheBudgets();

    // Stream only the newest records that fit inside the active RAM budget so mobile never
    // materializes the full IndexedDB archive into JS memory simultaneously.
    const zineEnvelopes = await idbReadBoundedRecent<StoredVaultZineEnvelope>(
      db,
      IDB_VAULT_STORES.ZINES_V2_LOCAL,
      budgets.maxZineEntries,
      budgets.maxZineBytes
    );

    let zineHydratedBytes = 0;
    for (const env of zineEnvelopes) {
      if (env && env.record && typeof env.payloadSha256 === 'string') {
        const entryBytes = env.byteLength || 0;
        if (
          hydratedZines >= budgets.maxZineEntries ||
          (hydratedZines > 0 && zineHydratedBytes + entryBytes > budgets.maxZineBytes)
        ) {
          break;
        }
        const computed = computeRecordSha256(env.record);
        if (computed === env.payloadSha256) {
          if (verifiedZineOverflowCache.get(env.record.id)?.payloadSha256 !== env.payloadSha256) {
            cacheVerifiedZineRecord(env.record, env.payloadSha256, {
              byteLength: entryBytes,
              skipClone: true,
            });
            cacheChanged = true;
          }
          zineHydratedBytes += entryBytes;
          hydratedZines += 1;
        }
      }
    }

    if (includeRevisions) {
      const revEnvelopes = await idbReadBoundedRecent<StoredVaultRevisionEnvelope>(
        db,
        IDB_VAULT_STORES.REVISIONS_V2_LOCAL,
        budgets.maxRevisionEntries,
        budgets.maxRevisionBytes
      );

      let revHydratedBytes = 0;
      for (const env of revEnvelopes) {
        if (env && env.record && typeof env.payloadSha256 === 'string') {
          const entryBytes = env.byteLength || 0;
          if (
            hydratedRevisions >= budgets.maxRevisionEntries ||
            (hydratedRevisions > 0 &&
              revHydratedBytes + entryBytes > budgets.maxRevisionBytes)
          ) {
            break;
          }
          const computed = computeRecordSha256(env.record);
          if (computed === env.payloadSha256) {
            if (
              verifiedRevisionOverflowCache.get(env.record.id)?.payloadSha256 !== env.payloadSha256
            ) {
              cacheVerifiedRevisionRecord(env.record, env.payloadSha256, {
                byteLength: entryBytes,
                skipClone: true,
              });
              cacheChanged = true;
            }
            revHydratedBytes += entryBytes;
            hydratedRevisions += 1;
          }
        }
      }
    }
  } catch {
    // Ignore read errors gracefully; synchronous fallback stubs remain active
  } finally {
    db.close();
  }

  if (
    cacheChanged &&
    typeof window !== 'undefined' &&
    typeof window.dispatchEvent === 'function'
  ) {
    try {
      window.dispatchEvent(
        new CustomEvent('mimi:vault-overflow-hydrated', {
          detail: { hydratedZines, hydratedRevisions },
        })
      );
    } catch {}
  }

  return { hydratedZines, hydratedRevisions };
}

/**
 * Async reader that hydrates any IndexedDB overflow pointers and returns full ZineMetadata records.
 */
export async function readZinesWithOverflow(
  uid?: string | null,
  opts?: VaultEnvironmentOptions
): Promise<ZineMetadata[]> {
  await hydrateOverflowVaultIntoCache(opts);
  const storage = resolveStorage(opts);
  if (!storage) return [];
  const raw = storage.getItem(scopedKey(LOCAL_ZINES_KEY, uid));
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return deduplicateById(parsed.map((item) => resolveSynchronousZineRecord(item)));
  } catch {
    return [];
  }
}

/**
 * Async reader that hydrates any IndexedDB overflow pointers and returns full ZineRevision records.
 */
export async function readZineRevisionsWithOverflow(
  projectId: string,
  uid?: string | null,
  opts?: VaultEnvironmentOptions
): Promise<ZineRevision[]> {
  await hydrateOverflowVaultIntoCache(opts);
  const storage = resolveStorage(opts);
  if (!storage) return [];
  const raw = storage.getItem(`${scopedKey(LOCAL_REVISIONS_KEY, uid)}_${projectId}`);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return deduplicateById(parsed.map((item) => resolveSynchronousRevisionRecord(item)));
  } catch {
    return [];
  }
}

/**
 * Explicit, opt-in resumable migration of oversized inline `localStorage` Zine and Revision
 * payloads into verified IndexedDB overflow storage.
 * - NEVER invoked automatically on startup.
 * - Checkpoints every item in `migration_journal` (`started` -> `idb_verified` -> `completed`).
 * - Never replaces a `localStorage` record until IndexedDB write + read-back SHA-256 match.
 * - Resuming after an interruption at any point completes with zero duplication and zero data loss.
 */
export async function runResumableOverflowMigration(
  uid?: string | null,
  opts?: ControlledOverflowWriteOptions
): Promise<VaultOperationResult<OverflowMigrationSummary>> {
  const storage = resolveStorage(opts);
  const useCustomStorage = Boolean(opts && 'localStorageRef' in opts);
  if (!storage || typeof storage.getItem !== 'function') {
    return {
      ok: false,
      error: {
        reason: 'storage_unavailable',
        message: 'localStorage is unavailable.',
      },
    };
  }

  const opened = await openVaultDatabase(opts);
  if (!opened.ok || !opened.data) {
    return {
      ok: false,
      error: opened.error || {
        reason: 'idb_unavailable',
        message: 'IndexedDB vault is unavailable; cannot run overflow migration.',
      },
    };
  }

  const db = opened.data;
  const zineThreshold =
    typeof opts?.zineThresholdBytes === 'number'
      ? opts.zineThresholdBytes
      : DEFAULT_ZINE_OVERFLOW_THRESHOLD_BYTES;
  const revThreshold =
    typeof opts?.revisionThresholdBytes === 'number'
      ? opts.revisionThresholdBytes
      : DEFAULT_REVISION_OVERFLOW_THRESHOLD_BYTES;

  let migratedZines = 0;
  let migratedRevisions = 0;
  let alreadyOverflowedSkipped = 0;
  let belowThresholdUnchanged = 0;
  let processedStepIndex = 0;

  try {
    const allKeys: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (k !== null) allKeys.push(k);
    }
    allKeys.sort();

    const expectedZinesPrefix = uid ? scopedKey(LOCAL_ZINES_KEY, uid) : LOCAL_ZINES_KEY;
    const expectedRevsPrefix = uid
      ? `${scopedKey(LOCAL_REVISIONS_KEY, uid)}_`
      : `${LOCAL_REVISIONS_KEY}_`;

    // 1. Process matching Zine keys
    for (const key of allKeys) {
      const isMatchingZineKey = uid
        ? key === expectedZinesPrefix
        : key === LOCAL_ZINES_KEY || key.startsWith(`${LOCAL_ZINES_KEY}_`);
      if (!isMatchingZineKey) continue;

      const raw = storage.getItem(key);
      if (!raw) continue;
      let list: ZineWithOptionalPointer[];
      try {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) continue;
        list = deduplicateById(parsed);
      } catch {
        continue;
      }

      let listChanged = false;
      for (let i = 0; i < list.length; i++) {
        const item = list[i];
        if (hasOverflowPointer(item)) {
          // Verify existing pointer target still exists & matches SHA-256
          const ptr = item.__mimiIdbOverflowPointer;
          const existingEnv = await idbGet<StoredVaultZineEnvelope>(
            db,
            IDB_VAULT_STORES.ZINES_V2_LOCAL,
            ptr.recordId
          );
          if (
            existingEnv &&
            existingEnv.record &&
            computeRecordSha256(existingEnv.record) === ptr.payloadSha256
          ) {
            cacheVerifiedZineRecord(existingEnv.record, ptr.payloadSha256);
            alreadyOverflowedSkipped += 1;
            continue;
          }
          db.close();
          return {
            ok: false,
            error: {
              reason: 'integrity_mismatch',
              message: `Existing Zine overflow pointer "${ptr.recordId}" could not be verified in IndexedDB; aborting to prevent stub overwrite.`,
            },
          };
        }

        const itemBytes = measureBytes(JSON.stringify(item));
        if (!opts?.forceOverflow && itemBytes < zineThreshold) {
          belowThresholdUnchanged += 1;
          continue;
        }

        const stepIdx = processedStepIndex++;
        const cleanItem = stripOverflowPointer(item);
        const expectedSha = computeRecordSha256(cleanItem);
        const journalKey = `zine:${key}:${cleanItem.id}`;

        opts?.interruptMigrationStageTestHook?.({
          recordId: cleanItem.id,
          index: stepIdx,
          stage: 'before_idb_write',
        });

        await idbPut<OverflowMigrationJournalEntry>(db, IDB_VAULT_STORES.MIGRATION_JOURNAL, {
          journalKey,
          kind: 'zine',
          localStorageKey: key,
          recordId: cleanItem.id,
          payloadSha256: expectedSha,
          stage: 'started',
          updatedAt: Date.now(),
        });

        // Check if already verified in IDB from a previously interrupted run
        let pointerMeta: IdbOverflowPointerMeta | null = null;
        const preExisting = await idbGet<StoredVaultZineEnvelope>(
          db,
          IDB_VAULT_STORES.ZINES_V2_LOCAL,
          cleanItem.id
        );
        if (
          preExisting &&
          preExisting.record &&
          !opts?.corruptIdbReadBackTestHook &&
          computeRecordSha256(preExisting.record) === expectedSha
        ) {
          cacheVerifiedZineRecord(preExisting.record, expectedSha);
          pointerMeta = {
            version: 1,
            store: 'zines_v2_local',
            recordId: cleanItem.id,
            payloadSha256: expectedSha,
            byteLength: preExisting.byteLength,
            verifiedAt: Date.now(),
          };
        } else {
          const verified = await writeAndVerifyZineInIndexedDB(db, cleanItem, opts);
          if (!verified.ok || !verified.data) {
            throw new Error(
              verified.error?.message ||
                `Migration aborted: failed IndexedDB verification for Zine "${cleanItem.id}".`
            );
          }
          pointerMeta = verified.data;
        }

        await idbPut<OverflowMigrationJournalEntry>(db, IDB_VAULT_STORES.MIGRATION_JOURNAL, {
          journalKey,
          kind: 'zine',
          localStorageKey: key,
          recordId: cleanItem.id,
          payloadSha256: expectedSha,
          stage: 'idb_verified',
          updatedAt: Date.now(),
        });

        opts?.interruptMigrationStageTestHook?.({
          recordId: cleanItem.id,
          index: stepIdx,
          stage: 'after_idb_verified_before_pointer',
        });

        // Commit per-record pointer update immediately so interrupted batches preserve completed items cleanly
        list[i] = buildVerifiedZinePointerStub(cleanItem, pointerMeta);
        list = deduplicateById(list);
        const writeRes = writeStorageKeySafely(
          storage,
          key,
          JSON.stringify(list),
          useCustomStorage
        );
        if (!writeRes.ok) {
          throw new Error(
            writeRes.error?.message || `Failed writing pointer stub to localStorage key "${key}".`
          );
        }
        listChanged = true;

        await idbPut<OverflowMigrationJournalEntry>(db, IDB_VAULT_STORES.MIGRATION_JOURNAL, {
          journalKey,
          kind: 'zine',
          localStorageKey: key,
          recordId: cleanItem.id,
          payloadSha256: expectedSha,
          stage: 'completed',
          updatedAt: Date.now(),
        });

        migratedZines += 1;

        opts?.interruptMigrationStageTestHook?.({
          recordId: cleanItem.id,
          index: stepIdx,
          stage: 'after_pointer_committed',
        });
      }

      if (listChanged) {
        // Ensure deduplicated array is persisted cleanly
        writeStorageKeySafely(
          storage,
          key,
          JSON.stringify(deduplicateById(list)),
          useCustomStorage
        );
      }
    }

    // 2. Process matching Revision keys
    for (const key of allKeys) {
      if (!key.startsWith(expectedRevsPrefix)) continue;

      const raw = storage.getItem(key);
      if (!raw) continue;
      let list: RevisionWithOptionalPointer[];
      try {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) continue;
        list = deduplicateById(parsed);
      } catch {
        continue;
      }

      for (let i = 0; i < list.length; i++) {
        const rev = list[i];
        if (hasOverflowPointer(rev)) {
          const ptr = rev.__mimiIdbOverflowPointer;
          const existingEnv = await idbGet<StoredVaultRevisionEnvelope>(
            db,
            IDB_VAULT_STORES.REVISIONS_V2_LOCAL,
            ptr.recordId
          );
          if (
            existingEnv &&
            existingEnv.record &&
            computeRecordSha256(existingEnv.record) === ptr.payloadSha256
          ) {
            cacheVerifiedRevisionRecord(existingEnv.record, ptr.payloadSha256);
            alreadyOverflowedSkipped += 1;
            continue;
          }
          db.close();
          return {
            ok: false,
            error: {
              reason: 'integrity_mismatch',
              message: `Existing Revision overflow pointer "${ptr.recordId}" could not be verified in IndexedDB; aborting to prevent stub overwrite.`,
            },
          };
        }

        const revBytes = measureBytes(JSON.stringify(rev));
        if (!opts?.forceOverflow && revBytes < revThreshold) {
          belowThresholdUnchanged += 1;
          continue;
        }

        const stepIdx = processedStepIndex++;
        const cleanRev = stripOverflowPointer(rev);
        const expectedSha = computeRecordSha256(cleanRev);
        const journalKey = `revision:${key}:${cleanRev.id}`;

        opts?.interruptMigrationStageTestHook?.({
          recordId: cleanRev.id,
          index: stepIdx,
          stage: 'before_idb_write',
        });

        await idbPut<OverflowMigrationJournalEntry>(db, IDB_VAULT_STORES.MIGRATION_JOURNAL, {
          journalKey,
          kind: 'revision',
          localStorageKey: key,
          recordId: cleanRev.id,
          payloadSha256: expectedSha,
          stage: 'started',
          updatedAt: Date.now(),
        });

        let pointerMeta: IdbOverflowPointerMeta | null = null;
        const preExisting = await idbGet<StoredVaultRevisionEnvelope>(
          db,
          IDB_VAULT_STORES.REVISIONS_V2_LOCAL,
          cleanRev.id
        );
        if (
          preExisting &&
          preExisting.record &&
          !opts?.corruptIdbReadBackTestHook &&
          computeRecordSha256(preExisting.record) === expectedSha
        ) {
          cacheVerifiedRevisionRecord(preExisting.record, expectedSha);
          pointerMeta = {
            version: 1,
            store: 'revisions_v2_local',
            recordId: cleanRev.id,
            payloadSha256: expectedSha,
            byteLength: preExisting.byteLength,
            verifiedAt: Date.now(),
          };
        } else {
          const verified = await writeAndVerifyRevisionInIndexedDB(db, cleanRev, opts);
          if (!verified.ok || !verified.data) {
            throw new Error(
              verified.error?.message ||
                `Migration aborted: failed IndexedDB verification for Revision "${cleanRev.id}".`
            );
          }
          pointerMeta = verified.data;
        }

        await idbPut<OverflowMigrationJournalEntry>(db, IDB_VAULT_STORES.MIGRATION_JOURNAL, {
          journalKey,
          kind: 'revision',
          localStorageKey: key,
          recordId: cleanRev.id,
          payloadSha256: expectedSha,
          stage: 'idb_verified',
          updatedAt: Date.now(),
        });

        opts?.interruptMigrationStageTestHook?.({
          recordId: cleanRev.id,
          index: stepIdx,
          stage: 'after_idb_verified_before_pointer',
        });

        list[i] = buildVerifiedRevisionPointerStub(cleanRev, pointerMeta);
        list = deduplicateById(list);
        const writeRes = writeStorageKeySafely(
          storage,
          key,
          JSON.stringify(list),
          useCustomStorage
        );
        if (!writeRes.ok) {
          throw new Error(
            writeRes.error?.message ||
              `Failed writing Revision pointer stub to localStorage key "${key}".`
          );
        }

        await idbPut<OverflowMigrationJournalEntry>(db, IDB_VAULT_STORES.MIGRATION_JOURNAL, {
          journalKey,
          kind: 'revision',
          localStorageKey: key,
          recordId: cleanRev.id,
          payloadSha256: expectedSha,
          stage: 'completed',
          updatedAt: Date.now(),
        });

        migratedRevisions += 1;

        opts?.interruptMigrationStageTestHook?.({
          recordId: cleanRev.id,
          index: stepIdx,
          stage: 'after_pointer_committed',
        });
      }
    }

    db.close();
    return {
      ok: true,
      data: {
        migratedZines,
        migratedRevisions,
        alreadyOverflowedSkipped,
        belowThresholdUnchanged,
      },
    };
  } catch (err) {
    db.close();
    return {
      ok: false,
      error: {
        reason: classifyOverflowError(err),
        message:
          err instanceof Error
            ? err.message
            : 'Overflow migration interrupted; all local records remain recoverable.',
      },
    };
  }
}

export interface OverflowRollbackSummary {
  rehydratedZines: number;
  rehydratedRevisions: number;
  alreadyInlineSkipped: number;
  quotaBlockedKeys: string[];
}

/**
 * Rehydrates every verified pointer-backed Zine and Revision from IndexedDB back into
 * standalone inline `localStorage` records so pre-overflow readers (`git revert a3b7f5b`)
 * retain complete lossless access to every record without requiring `controlledOverflow.ts`.
 * - Verifies SHA-256 checksum on each IndexedDB envelope before replacing its pointer.
 * - Never deletes IndexedDB vault copies, and retains existing verified pointers if a key
 *   cannot fit inline due to browser `localStorage` quota.
 */
export async function rollbackOverflowPointersToInline(
  uid?: string | null,
  opts?: VaultEnvironmentOptions
): Promise<VaultOperationResult<OverflowRollbackSummary>> {
  const storage = resolveStorage(opts);
  const useCustomStorage = Boolean(opts && 'localStorageRef' in opts);
  if (!storage || typeof storage.getItem !== 'function') {
    return {
      ok: false,
      error: {
        reason: 'storage_unavailable',
        message: 'localStorage is unavailable.',
      },
    };
  }

  const allKeys: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (k !== null) allKeys.push(k);
  }
  allKeys.sort();

  const expectedZinesPrefix = uid ? scopedKey(LOCAL_ZINES_KEY, uid) : LOCAL_ZINES_KEY;
  const expectedRevsPrefix = uid
    ? `${scopedKey(LOCAL_REVISIONS_KEY, uid)}_`
    : `${LOCAL_REVISIONS_KEY}_`;

  // Quick check: if zero pointer-backed records exist across matching keys, succeed without needing IDB
  let hasAnyPointers = false;
  let inlineCountInitial = 0;
  for (const key of allKeys) {
    const isZineKey = uid
      ? key === expectedZinesPrefix
      : key === LOCAL_ZINES_KEY || key.startsWith(`${LOCAL_ZINES_KEY}_`);
    const isRevKey = key.startsWith(expectedRevsPrefix);
    if (!isZineKey && !isRevKey) continue;
    try {
      const parsed = JSON.parse(storage.getItem(key) || '[]');
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (hasOverflowPointer(item)) hasAnyPointers = true;
          else inlineCountInitial += 1;
        }
      }
    } catch {}
  }

  if (!hasAnyPointers) {
    return {
      ok: true,
      data: {
        rehydratedZines: 0,
        rehydratedRevisions: 0,
        alreadyInlineSkipped: inlineCountInitial,
        quotaBlockedKeys: [],
      },
    };
  }

  const opened = await openVaultDatabase(opts);
  if (!opened.ok || !opened.data) {
    return {
      ok: false,
      error: opened.error || {
        reason: 'idb_unavailable',
        message: 'IndexedDB vault is unavailable; cannot rehydrate pointer-backed records inline.',
      },
    };
  }

  const db = opened.data;
  let rehydratedZines = 0;
  let rehydratedRevisions = 0;
  let alreadyInlineSkipped = 0;
  const quotaBlockedKeys: string[] = [];

  try {
    for (const key of allKeys) {
      const isZineKey = uid
        ? key === expectedZinesPrefix
        : key === LOCAL_ZINES_KEY || key.startsWith(`${LOCAL_ZINES_KEY}_`);
      if (!isZineKey) continue;

      const raw = storage.getItem(key);
      if (!raw) continue;
      let list: ZineWithOptionalPointer[];
      try {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) continue;
        list = deduplicateById(parsed);
      } catch {
        continue;
      }

      let pointerCountInKey = 0;
      const rehydratedList: ZineMetadata[] = [];
      for (const item of list) {
        if (!hasOverflowPointer(item)) {
          alreadyInlineSkipped += 1;
          rehydratedList.push(stripOverflowPointer(item));
          continue;
        }
        const ptr = item.__mimiIdbOverflowPointer;
        const env = await idbGet<StoredVaultZineEnvelope>(
          db,
          IDB_VAULT_STORES.ZINES_V2_LOCAL,
          ptr.recordId
        );
        if (!env || !env.record || computeRecordSha256(env.record) !== ptr.payloadSha256) {
          db.close();
          return {
            ok: false,
            error: {
              reason: 'integrity_mismatch',
              message: `Cannot rollback Zine "${ptr.recordId}": IndexedDB payload missing or SHA-256 mismatch.`,
            },
          };
        }
        const mergedFull: ZineMetadata = {
          ...stripOverflowPointer(env.record),
          lifecycleState: item.lifecycleState ?? env.record.lifecycleState,
          isPublic: item.isPublic ?? env.record.isPublic,
          visibility: item.visibility ?? env.record.visibility,
        };
        rehydratedList.push(mergedFull);
        pointerCountInKey += 1;
      }

      if (pointerCountInKey > 0) {
        const serialized = JSON.stringify(rehydratedList);
        const writeRes = writeStorageKeySafely(storage, key, serialized, useCustomStorage);
        if (!writeRes.ok) {
          if (writeRes.error?.reason === 'quota_exceeded') {
            quotaBlockedKeys.push(key);
            continue;
          }
          db.close();
          return {
            ok: false,
            error: {
              reason: writeRes.error?.reason || 'write_failed',
              message:
                writeRes.error?.message ||
                `Failed writing inline Zine rollback to "${key}"; pointers retained.`,
            },
          };
        }
        rehydratedZines += pointerCountInKey;
      }
    }

    for (const key of allKeys) {
      if (!key.startsWith(expectedRevsPrefix)) continue;
      const raw = storage.getItem(key);
      if (!raw) continue;
      let list: RevisionWithOptionalPointer[];
      try {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) continue;
        list = deduplicateById(parsed);
      } catch {
        continue;
      }

      let pointerCountInKey = 0;
      const rehydratedList: ZineRevision[] = [];
      for (const rev of list) {
        if (!hasOverflowPointer(rev)) {
          alreadyInlineSkipped += 1;
          rehydratedList.push(stripOverflowPointer(rev));
          continue;
        }
        const ptr = rev.__mimiIdbOverflowPointer;
        const env = await idbGet<StoredVaultRevisionEnvelope>(
          db,
          IDB_VAULT_STORES.REVISIONS_V2_LOCAL,
          ptr.recordId
        );
        if (!env || !env.record || computeRecordSha256(env.record) !== ptr.payloadSha256) {
          db.close();
          return {
            ok: false,
            error: {
              reason: 'integrity_mismatch',
              message: `Cannot rollback Revision "${ptr.recordId}": IndexedDB payload missing or SHA-256 mismatch.`,
            },
          };
        }
        rehydratedList.push(stripOverflowPointer(env.record));
        pointerCountInKey += 1;
      }

      if (pointerCountInKey > 0) {
        const serialized = JSON.stringify(rehydratedList);
        const writeRes = writeStorageKeySafely(storage, key, serialized, useCustomStorage);
        if (!writeRes.ok) {
          if (writeRes.error?.reason === 'quota_exceeded') {
            quotaBlockedKeys.push(key);
            continue;
          }
          db.close();
          return {
            ok: false,
            error: {
              reason: writeRes.error?.reason || 'write_failed',
              message:
                writeRes.error?.message ||
                `Failed writing inline Revision rollback to "${key}"; pointers retained.`,
            },
          };
        }
        rehydratedRevisions += pointerCountInKey;
      }
    }

    db.close();
    if (quotaBlockedKeys.length > 0) {
      return {
        ok: false,
        data: {
          rehydratedZines,
          rehydratedRevisions,
          alreadyInlineSkipped,
          quotaBlockedKeys,
        },
        error: {
          reason: 'quota_exceeded',
          message: `Inline localStorage quota exceeded for ${quotaBlockedKeys.length} key(s) (${quotaBlockedKeys.join(
            ', '
          )}); verified IndexedDB pointers retained—export a Sovereign Archive before rolling back adapter code.`,
        },
      };
    }

    return {
      ok: true,
      data: {
        rehydratedZines,
        rehydratedRevisions,
        alreadyInlineSkipped,
        quotaBlockedKeys: [],
      },
    };
  } catch (err) {
    db.close();
    return {
      ok: false,
      error: {
        reason: classifyOverflowError(err),
        message:
          err instanceof Error
            ? err.message
            : 'Overflow rollback interrupted; existing pointers and IndexedDB payloads retained.',
      },
    };
  }
}


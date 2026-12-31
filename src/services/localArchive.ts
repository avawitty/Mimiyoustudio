import { resolveZineFeaturedLinks } from '../utils/zineFeaturedLinks';
import { createForkedZineDraft } from '../utils/continuumBridge';
import { evictEphemeralLocalStorageCaches } from './ephemeralCacheEviction';
import { isConstrainedMobileBrowser } from '../utils/mobileRuntime';
import {
  Anchor,
  ApprovalState,
  ClinicalAuditReport,
  Echo,
  MirrorReading,
  PocketFolder,
  PocketItem,
  ProcessedAssetProvenance,
  ResearchFinding,
  SpecimenRecord,
  TasteDecision,
  TasteEdge,
  TasteEventRecord,
  TasteNode,
  TasteProfileVersion,
  TreatmentDerivativeRecord,
  TreatmentRecipe,
  UserProfile,
  ValidatedInquiryRecord,
  ZineContent,
  ZineLifecycleState,
  ZineMetadata,
  ZineRevision,
  PublicationEditionManifest,
  PublicationLedgerRecord,
  PublicationPlateItem,
  PublicationVisibility,
  ExportDistributionFormat,
  DollRecord,
  SpecimenPassport,
  AestheticDossierRecord,
  CustomChromaticTheme,
  DossierCurrentBuildSnapshot,
  DossierPortraitOption,
  DossierDriftAlert,
  DossierJsonLdSource,
  DossierProvenanceLinkItem,
  LoomBrandDoctrine,
  LoomCampaignRecord,
  TasteWeightBreakdown,
  WardrobeItem,
  WardrobeCapsule,
  EditReport,
  ZinePublication,
  WorktableDraft,
  ReferenceMediaItem,
  LinguisticSignatureRecord,
  FoundationalOverrideRecord,
  FieldGuidePromotionRecord,
  CollectionDefinition,
  PublicationStatus,
  StudioProtocolPreset,
  ToneTag,
} from '../types';
import { BUILTIN_PROTOCOL_PRESETS } from '../utils/studioInstrumentRegistry';
import foundationalZinesRaw from '../data/foundationalZines.json';
import { buildCoverCompositeMonograph } from '../utils/plateIntelligence';
import { sanitizeZineProvenanceAndCitations } from '../utils/zineResearchIntelligence';
import { synthesizeAccountDossierIntelligence } from '../utils/dossierIntelligence';
import { getLocalFoundryMotifs, getLocalFoundryPresets } from './foundryLocalCache';
import { renderFoundryPlateDataUri } from '../utils/foundryPlateEngine';
import { buildZineSlug } from '../utils/zineSlug';
export { buildZineSlug };
import { generateDefaultLinguisticSignature } from './idiolectService';
import {
  normalizeTreatmentNegative,
  toTreatmentNegativeStamp,
} from '../utils/treatmentCompiler';
import { resolveEditionSonicColophon } from './sonicSignatureService';
import {
  buildDefaultWardrobeItems,
  buildDefaultWardrobeCapsules,
} from '../utils/wardrobeIntelligence';
import {
  compileEditionContextColophon,
  stripPrivateColophonForPublicAperture,
} from '../utils/intellectualLineage';
import { projectPublicAperture } from '../utils/publicAperture';
import { getAuthorizedOperationRecords } from '../utils/editorialCheckpoint';
import {
  buildDefaultAnchors,
  buildDefaultMirrorReading,
  buildDefaultPocketFolders,
  buildDefaultResearchFindings,
  buildDefaultSpecimens,
  buildDefaultTasteGraph,
  buildDefaultTreatmentRecipes,
  buildDefaultSemioticTouchpoints,
  buildDefaultCelestialPlate,
  buildDefaultScreenwritePlate,
  buildDefaultConclusionPlate,
  createEditorialSvgDataUri,
  formulateUniqueZineTitle,
  normalizeEditorialSentenceCase,
  SEED_ZINES,
  stripEditorialContextBundle,
  preserveFullUserPrompt,
  toEditorialTitleCase,
} from '../utils/zineLogic';
import { computeCryptographicLedger, formatStarTag } from '../utils/starTagLedger';
import {
  MIMI_EXAMPLE_DOLL_ID,
  MIMI_EXAMPLE_DOLL_SAFETY_RULES,
  isMimiExampleAssetUrl,
  isMimiExampleDoll,
} from '../utils/dollSafety';
import { extractZineSemanticSignals } from '../utils/scryTelemetryAndVectors';
import {
  mergeTasteEvents,
  normalizeTasteEvent,
  tasteDecisionToTasteEvent,
} from '../utils/tasteLedger';
import {
  linkZineToInquiryRecord,
  mergeValidatedInquiries,
} from '../utils/inquiryLifecycle';
import {
  resolveSynchronousZineRecord,
  resolveSynchronousRevisionRecord,
  hasOverflowPointer,
  stripOverflowPointer,
  isColdBootZineStub,
  isColdBootRevisionStub,
  isZinePointerHydratedInCache,
  isRevisionPointerHydratedInCache,
  getOverflowCacheEpoch,
} from './controlledOverflow';

const LOCAL_ZINES_KEY = 'mimi_local_zines_v3';
const LOCAL_POCKET_KEY = 'mimi_local_pocket_v3';
const LOCAL_FOLDERS_KEY = 'mimi_local_folders_v3';
const LOCAL_ANCHORS_KEY = 'mimi_local_anchors_v3';
const LOCAL_TASTE_VERSIONS_KEY = 'mimi_local_taste_versions_v3';
const LOCAL_TASTE_GRAPH_KEY = 'mimi_local_taste_graph_v3';
const LOCAL_TASTE_DECISIONS_KEY = 'mimi_local_taste_decisions_v3';
const LOCAL_TASTE_EVENTS_KEY = 'mimi_local_taste_events_v1';
const LOCAL_VALIDATED_INQUIRIES_KEY = 'mimi_local_validated_inquiries_v1';
const LOCAL_SCRY_KEY = 'mimi_local_scry_v3';
const LOCAL_RECIPES_KEY = 'mimi_local_recipes_v3';
const LOCAL_REVISIONS_KEY = 'mimi_local_revisions_v3';
const LOCAL_MIRROR_KEY = 'mimi_local_mirror_v3';
const LOCAL_SPECIMENS_KEY = 'mimi_local_specimens_v3';
const LOCAL_PROFILE_KEY = 'mimi_local_profile_v3';
const LOCAL_ECHOES_KEY = 'mimi_local_echoes_v3';
const LOCAL_ACCOUNT_DEFAULT_TREATMENT_KEY = 'mimi_account_default_treatment_v1';
const LOCAL_ASSET_PROVENANCE_KEY = 'mimi_asset_provenance_v1';
const LOCAL_TREATMENT_DERIVATIVES_KEY = 'mimi_treatment_derivatives_v1';
export const LOCAL_WORKTABLE_DRAFTS_KEY = 'mimi_local_worktable_drafts_v1';

const scopedKey = (base: string, uid?: string | null) =>
  uid ? `${base}_${uid}` : base;

const DESKTOP_READ_MEMO_MAX_ENTRIES = 16;
const DESKTOP_READ_MEMO_MAX_BYTES = 4 * 1024 * 1024; // 4 MiB RAM budget
const MOBILE_READ_MEMO_MAX_ENTRIES = 6;
const MOBILE_READ_MEMO_MAX_BYTES = 1 * 1024 * 1024; // 1 MiB mobile RAM budget

function getReadMemoBudgets(): { maxEntries: number; maxBytes: number } {
  if (isConstrainedMobileBrowser()) {
    return {
      maxEntries: MOBILE_READ_MEMO_MAX_ENTRIES,
      maxBytes: MOBILE_READ_MEMO_MAX_BYTES,
    };
  }
  return {
    maxEntries: DESKTOP_READ_MEMO_MAX_ENTRIES,
    maxBytes: DESKTOP_READ_MEMO_MAX_BYTES,
  };
}

function computeRawMemoFingerprint(raw: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  const len = raw.length;
  const mixChar = (ch: number, idx: number) => {
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + idx;
    h2 = Math.imul(h2, 0x85ebca6b);
  };
  if (len <= 16_384) {
    for (let i = 0; i < len; i += 1) mixChar(raw.charCodeAt(i), i);
  } else {
    // Sample head, middle, tail, and evenly spaced interior points so we never retain raw multi-MB strings in RAM
    const headEnd = 2048;
    const midStart = Math.max(0, (len >> 1) - 1024);
    const tailStart = Math.max(0, len - 2048);
    for (let i = 0; i < headEnd; i += 1) mixChar(raw.charCodeAt(i), i);
    for (let i = midStart; i < midStart + 2048; i += 1) mixChar(raw.charCodeAt(i), i);
    for (let i = tailStart; i < len; i += 1) mixChar(raw.charCodeAt(i), i);
    const stride = Math.max(256, Math.floor(len / 512));
    for (let i = headEnd; i < tailStart; i += stride) {
      mixChar(raw.charCodeAt(i), i);
    }
  }
  return `${len}:${(h1 >>> 0).toString(16)}_${(h2 >>> 0).toString(16)}`;
}

// Byte-budgeted LRU read cache storing compact fingerprints (never raw multi-MB JSON strings).
const localReadMemoCache = new Map<
  string,
  { fingerprint: string; byteLength: number; epoch: number; value: unknown[] }
>();
let localReadMemoCacheBytes = 0;
let localOverflowMemoEpoch = 0;

function deleteReadMemoEntry(storageKey: string): void {
  const existing = localReadMemoCache.get(storageKey);
  if (!existing) return;
  localReadMemoCache.delete(storageKey);
  localReadMemoCacheBytes = Math.max(0, localReadMemoCacheBytes - existing.byteLength);
}

/** Releases all cached parsed localStorage archive lists from RAM (e.g., on mobile backgrounding or low-memory recovery). */
export function clearLocalReadMemoCache(): void {
  localReadMemoCache.clear();
  localReadMemoCacheBytes = 0;
}

if (typeof window !== 'undefined') {
  window.addEventListener('mimi:vault-overflow-hydrated', () => {
    localOverflowMemoEpoch += 1;
    clearLocalReadMemoCache();
  });
}

function readMemoizedList<T>(
  storageKey: string,
  raw: string,
  parseFn: (rawStr: string) => T[],
  useOverflowEpoch = false
): T[] {
  const epoch = useOverflowEpoch ? getOverflowCacheEpoch() : 0;
  const fingerprint = computeRawMemoFingerprint(raw);
  const cached = localReadMemoCache.get(storageKey);
  if (cached && cached.fingerprint === fingerprint && cached.epoch === epoch) {
    // Refresh LRU position on hit
    localReadMemoCache.delete(storageKey);
    localReadMemoCache.set(storageKey, cached);
    return [...(cached.value as T[])];
  }
  const parsed = parseFn(raw);
  const estimatedBytes = raw.length * 2;
  const { maxEntries, maxBytes } = getReadMemoBudgets();
  deleteReadMemoEntry(storageKey);
  // Skip pinning single entries larger than the entire memo cache budget
  if (estimatedBytes <= maxBytes) {
    while (
      localReadMemoCache.size > 0 &&
      (localReadMemoCache.size >= maxEntries ||
        localReadMemoCacheBytes + estimatedBytes > maxBytes)
    ) {
      const oldestKey = localReadMemoCache.keys().next().value;
      if (!oldestKey) break;
      deleteReadMemoEntry(oldestKey);
    }
    localReadMemoCache.set(storageKey, {
      fingerprint,
      byteLength: estimatedBytes,
      epoch,
      value: parsed,
    });
    localReadMemoCacheBytes += estimatedBytes;
  }
  return [...parsed];
}

export type LocalArchiveSyncDomain =
  | 'specimens'
  | 'dolls'
  | 'anchors'
  | 'dossier'
  | 'mirror'
  | 'scry'
  | 'taste'
  | 'darkroom_meta'
  | 'protocols'
  | 'refraction';

export const LOCAL_ARCHIVE_MUTATED_EVENT = 'mimi:local-archive-mutated';

let cloudHydrationMuteDepth = 0;

export function withCloudHydrationMuted<T>(fn: () => T): T {
  cloudHydrationMuteDepth += 1;
  try {
    return fn();
  } finally {
    cloudHydrationMuteDepth = Math.max(0, cloudHydrationMuteDepth - 1);
  }
}

export function emitLocalArchiveMutated(
  domain: LocalArchiveSyncDomain,
  uid?: string | null
): void {
  if (cloudHydrationMuteDepth > 0) return;
  if (!uid || uid.startsWith('ghost_')) return;
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(LOCAL_ARCHIVE_MUTATED_EVENT, {
      detail: { domain, uid, timestamp: Date.now() },
    })
  );
}

export type StorageFailureReason =
  | 'quota_exceeded'
  | 'storage_unavailable'
  | 'write_failed';

export interface StorageWriteResult {
  ok: boolean;
  key: string;
  byteLength: number;
  previousRetained: boolean;
  error?: {
    reason: StorageFailureReason;
    name: string;
    message: string;
  };
}

let lastStorageFailure: StorageWriteResult | null = null;

export const getLastStorageFailure = (): StorageWriteResult | null =>
  lastStorageFailure;

export const clearLastStorageFailure = (): void => {
  lastStorageFailure = null;
};

export function isQuotaExceededError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const candidate = err as { name?: unknown; code?: unknown; message?: unknown };
  const name = typeof candidate.name === 'string' ? candidate.name : '';
  const code = typeof candidate.code === 'number' ? candidate.code : 0;
  const message = typeof candidate.message === 'string' ? candidate.message : '';
  if (
    name === 'QuotaExceededError' ||
    name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    name === 'QUOTA_EXCEEDED_ERR' ||
    code === 22 ||
    code === 1014
  ) {
    return true;
  }
  return /quota.*exceeded|exceeded.*quota|not enough space/i.test(message);
}

function measureUtf8Bytes(value: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(value).byteLength;
  }
  return value.length * 2;
}

function emitStorageFailure(result: StorageWriteResult): StorageWriteResult {
  lastStorageFailure = result;
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(
        new CustomEvent('mimi:storage-write-failed', { detail: result })
      );
    } catch {}
  }
  return result;
}

export const safeStorageSet = (
  key: string,
  value: string
): StorageWriteResult => {
  const byteLength = measureUtf8Bytes(value);
  if (
    typeof localStorage === 'undefined' ||
    localStorage === null ||
    typeof localStorage.setItem !== 'function'
  ) {
    return emitStorageFailure({
      ok: false,
      key,
      byteLength,
      previousRetained: false,
      error: {
        reason: 'storage_unavailable',
        name: 'StorageUnavailableError',
        message: 'localStorage is not available in this environment.',
      },
    });
  }

  let hadPrevious = false;
  let previousValue: string | null = null;
  try {
    previousValue = localStorage.getItem(key);
    hadPrevious = previousValue !== null;
  } catch {
    hadPrevious = false;
    previousValue = null;
  }

  try {
    localStorage.setItem(key, value);
    deleteReadMemoEntry(key);
    return {
      ok: true,
      key,
      byteLength,
      previousRetained: hadPrevious,
    };
  } catch (e) {
    // Phase 1 auto-relief: on QuotaExceededError, evict strictly regenerable caches
    // (embeddings / stale :history: snapshots — NEVER user zines, Pocket, or Wardrobe) and retry once.
    if (isQuotaExceededError(e)) {
      const { freedBytes } = evictEphemeralLocalStorageCaches(localStorage);
      if (freedBytes > 0) {
        try {
          localStorage.setItem(key, value);
          deleteReadMemoEntry(key);
          return {
            ok: true,
            key,
            byteLength,
            previousRetained: hadPrevious,
          };
        } catch {
          // Fall through to standard preservation & failure reporting below
        }
      }
    }

    // Verify previous stored value was retained (and restore if a faulty storage engine clobbered it)
    let previousRetained = !hadPrevious;
    if (hadPrevious && previousValue !== null) {
      try {
        const afterFailure = localStorage.getItem(key);
        if (afterFailure === previousValue) {
          previousRetained = true;
        } else {
          localStorage.setItem(key, previousValue);
          previousRetained = localStorage.getItem(key) === previousValue;
        }
      } catch {
        previousRetained = false;
      }
    }

    const reason: StorageFailureReason = isQuotaExceededError(e)
      ? 'quota_exceeded'
      : 'write_failed';
    const errName =
      e && typeof e === 'object' && 'name' in e && typeof (e as any).name === 'string'
        ? (e as any).name
        : 'StorageWriteError';
    const errMessage =
      e instanceof Error
        ? e.message
        : typeof e === 'string'
        ? e
        : 'Failed to persist record in localStorage.';

    return emitStorageFailure({
      ok: false,
      key,
      byteLength,
      previousRetained,
      error: {
        reason,
        name: errName,
        message: errMessage,
      },
    });
  }
};

function sanitizeZineMetadata(z: ZineMetadata): ZineMetadata {
  if (!z || !z.content) return z;
  const rawTitle = (z.title || z.content.title || '').trim();
  const isBrandStylized =
    z.edition === 'foundational' ||
    /^(Mimi::you|Psyche (and|&) (the|The) Feed|Solitairia|Solitaria)\b/.test(rawTitle);

  const normalizedTitle = !rawTitle
    ? formulateUniqueZineTitle(
        z.content.seedPrompt || '',
        z.tone || 'Academic',
        z.timestamp || 0
      )
    : isBrandStylized
    ? rawTitle
    : toEditorialTitleCase(rawTitle);

  const normalizedContent: ZineContent = sanitizeZineProvenanceAndCitations({
    ...z.content,
    title: normalizedTitle,
    seedPrompt: preserveFullUserPrompt(z.content.seedPrompt || ''),
    oracular_mirror: normalizeEditorialSentenceCase(
      z.content.oracular_mirror || ''
    ),
    structuralConclusion: z.content.structuralConclusion
      ? normalizeEditorialSentenceCase(z.content.structuralConclusion)
      : z.content.structuralConclusion,
    pages: Array.isArray(z.content.pages)
      ? z.content.pages.map((p) => ({
          ...p,
          headline: toEditorialTitleCase(p.headline),
          bodyCopy: normalizeEditorialSentenceCase(p.bodyCopy),
        }))
      : [],
  });

  return {
    ...z,
    title: normalizedTitle,
    content: normalizedContent,
  };
}

function readRawZineStorageArray(uid?: string | null): ZineMetadata[] {
  try {
    const raw = localStorage.getItem(scopedKey(LOCAL_ZINES_KEY, uid));
    if (!raw) return SEED_ZINES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : SEED_ZINES;
  } catch {
    return SEED_ZINES;
  }
}

export const getLocalZines = (uid?: string | null): ZineMetadata[] => {
  try {
    const key = scopedKey(LOCAL_ZINES_KEY, uid);
    const raw = localStorage.getItem(key);
    if (!raw) {
      safeStorageSet(key, JSON.stringify(SEED_ZINES));
      return SEED_ZINES;
    }
    const resolvedList = readMemoizedList<ZineMetadata>(
      key,
      raw,
      (rawStr) => {
        const parsed = JSON.parse(rawStr);
        if (!Array.isArray(parsed) || parsed.length === 0) return SEED_ZINES;
        const seen = new Set<string>();
        const out: ZineMetadata[] = [];
        for (const item of parsed) {
          if (!item || typeof item.id !== 'string' || seen.has(item.id)) continue;
          seen.add(item.id);
          const resolved = resolveSynchronousZineRecord(item);
          out.push(sanitizeZineMetadata(resolved));
        }
        return out.length > 0 ? out : SEED_ZINES;
      },
      true
    );
    return resolvedList.length > 0 ? resolvedList : SEED_ZINES;
  } catch {
    return SEED_ZINES;
  }
};

export const saveZineLocally = (
  zine: ZineMetadata,
  uid?: string | null
): StorageWriteResult => {
  const targetUidForGuard = uid || zine?.userId;
  const targetKeyForGuard = scopedKey(LOCAL_ZINES_KEY, targetUidForGuard);

  // Stabilization Guard 1: Never allow an unhydrated cold-boot metadata stub to overwrite storage
  if (isColdBootZineStub(zine)) {
    return emitStorageFailure({
      ok: false,
      key: targetKeyForGuard,
      byteLength: measureUtf8Bytes(JSON.stringify(zine)),
      previousRetained: true,
      error: {
        reason: 'write_failed',
        name: 'UnhydratedOverflowStubError',
        message:
          'Refusing to overwrite Zine storage with an incomplete cold-boot metadata stub before IndexedDB hydration completes.',
      },
    });
  }

  const rawExisting = readRawZineStorageArray(targetUidForGuard);
  const existingRawMatch = rawExisting.find((z) => z && z.id === zine.id);
  if (existingRawMatch && hasOverflowPointer(existingRawMatch)) {
    // If existing stored record is pointer-backed and cache has NOT hydrated yet, block synchronous clobbering
    if (!isZinePointerHydratedInCache(existingRawMatch.__mimiIdbOverflowPointer)) {
      return emitStorageFailure({
        ok: false,
        key: targetKeyForGuard,
        byteLength: measureUtf8Bytes(JSON.stringify(zine)),
        previousRetained: true,
        error: {
          reason: 'write_failed',
          name: 'UnhydratedOverflowPointerGuardError',
          message:
            'Refusing synchronous overwrite of pointer-backed Zine before IndexedDB overflow cache hydration completes.',
        },
      });
    }
  }

  const cleanZine = sanitizeZineMetadata(stripOverflowPointer(zine));
  const targetUid = uid || cleanZine.userId;
  // Preserve compact overflow pointer stubs on untouched sibling records in localStorage
  const rawSiblingsSource =
    targetUid === targetUidForGuard ? rawExisting : readRawZineStorageArray(targetUid);
  const seen = new Set<string>([cleanZine.id]);
  const preservedSiblings = rawSiblingsSource.filter((z) => {
    if (!z || typeof z.id !== 'string' || seen.has(z.id)) return false;
    seen.add(z.id);
    return true;
  });
  const updated = [cleanZine, ...preservedSiblings];
  return safeStorageSet(scopedKey(LOCAL_ZINES_KEY, targetUid), JSON.stringify(updated));
};

export const updateLocalZineLifecycle = (
  zineId: string,
  nextState: ZineLifecycleState,
  uid?: string | null
): ZineMetadata | null => {
  const existing = getLocalZines(uid);
  const target = existing.find((z) => z.id === zineId);
  if (!target) return null;
  const updatedZine: ZineMetadata = {
    ...target,
    lifecycleState: nextState,
    timestamp: Date.now(),
  };
  const targetUid = uid || target.userId;
  const rawExisting = readRawZineStorageArray(targetUid);
  const updatedRawList = rawExisting.map((rawZ) => {
    if (rawZ.id !== zineId) return rawZ;
    if (hasOverflowPointer(rawZ)) {
      return {
        ...rawZ,
        lifecycleState: nextState,
        timestamp: updatedZine.timestamp,
      };
    }
    return stripOverflowPointer(updatedZine);
  });
  const writeResult = safeStorageSet(
    scopedKey(LOCAL_ZINES_KEY, targetUid),
    JSON.stringify(updatedRawList)
  );
  if (!writeResult.ok) return null;
  return updatedZine;
};

export const forkLocalZineIssue = (
  zineId: string,
  uid?: string | null
): ZineMetadata | null => {
  const existing = getLocalZines(uid);
  const parent = existing.find((z) => z.id === zineId);
  if (!parent || isColdBootZineStub(parent)) return null;
  const now = Date.now();
  const targetUid = uid || parent.userId;
  const forked: ZineMetadata = stripOverflowPointer(
    createForkedZineDraft(parent, {
      uid: targetUid,
      id: `zine_fork_${now}`,
      title: `${parent.title} (Fork)`,
    })
  );
  const rawExisting = readRawZineStorageArray(targetUid);
  const updated = [forked, ...rawExisting];
  const writeResult = safeStorageSet(
    scopedKey(LOCAL_ZINES_KEY, targetUid),
    JSON.stringify(updated)
  );
  if (!writeResult.ok) return null;
  return forked;
};

export const getLocalZineRevisions = (
  projectId: string,
  uid?: string | null
): ZineRevision[] => {
  try {
    const raw = localStorage.getItem(`${scopedKey(LOCAL_REVISIONS_KEY, uid)}_${projectId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const out: ZineRevision[] = [];
    for (const item of parsed) {
      if (!item || typeof item.id !== 'string' || seen.has(item.id)) continue;
      seen.add(item.id);
      out.push(resolveSynchronousRevisionRecord(item));
    }
    return out;
  } catch {
    return [];
  }
};

export const saveLocalZineRevisionWithResult = (
  projectId: string,
  revision: ZineRevision,
  uid?: string | null
): { revisions: ZineRevision[]; writeResult: StorageWriteResult } => {
  const key = `${scopedKey(LOCAL_REVISIONS_KEY, uid)}_${projectId}`;
  if (isColdBootRevisionStub(revision)) {
    const blocked = emitStorageFailure({
      ok: false,
      key,
      byteLength: measureUtf8Bytes(JSON.stringify(revision)),
      previousRetained: true,
      error: {
        reason: 'write_failed',
        name: 'UnhydratedOverflowStubError',
        message:
          'Refusing to overwrite Revision storage with an incomplete cold-boot metadata stub.',
      },
    });
    return {
      revisions: getLocalZineRevisions(projectId, uid),
      writeResult: blocked,
    };
  }

  const rawExisting: ZineRevision[] = (() => {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  })();

  const existingRawRev = rawExisting.find((r) => r && r.id === revision.id);
  if (existingRawRev && hasOverflowPointer(existingRawRev)) {
    if (!isRevisionPointerHydratedInCache(existingRawRev.__mimiIdbOverflowPointer)) {
      const blocked = emitStorageFailure({
        ok: false,
        key,
        byteLength: measureUtf8Bytes(JSON.stringify(revision)),
        previousRetained: true,
        error: {
          reason: 'write_failed',
          name: 'UnhydratedOverflowPointerGuardError',
          message:
            'Refusing synchronous overwrite of pointer-backed Revision before IndexedDB overflow cache hydration completes.',
        },
      });
      return {
        revisions: getLocalZineRevisions(projectId, uid),
        writeResult: blocked,
      };
    }
  }

  const cleanRev = stripOverflowPointer(revision);
  const seen = new Set<string>([cleanRev.id]);
  const preservedSiblings = rawExisting.filter((r) => {
    if (!r || typeof r.id !== 'string' || seen.has(r.id)) return false;
    seen.add(r.id);
    return true;
  });
  const updatedRaw = [cleanRev, ...preservedSiblings];
  const writeResult = safeStorageSet(key, JSON.stringify(updatedRaw));
  return {
    revisions: getLocalZineRevisions(projectId, uid),
    writeResult,
  };
};

export const saveLocalZineRevision = (
  projectId: string,
  revision: ZineRevision,
  uid?: string | null
 ): ZineRevision[] => {
  return saveLocalZineRevisionWithResult(projectId, revision, uid).revisions;
};

export const saveLocalZineRevisionCheckpoint = (
  zineId: string,
  checkpointName: string,
  contentSnapshot: ZineContent,
  lifecycleState: ZineLifecycleState = 'composing',
  uid: string = 'ghost_user'
): {
  updatedZine: ZineMetadata | null;
  revisions: ZineRevision[];
  writeResult: StorageWriteResult;
} => {
  if (isColdBootZineStub(contentSnapshot) || isColdBootZineStub({ content: contentSnapshot })) {
    const blocked = emitStorageFailure({
      ok: false,
      key: `${scopedKey(LOCAL_REVISIONS_KEY, uid)}_${zineId}`,
      byteLength: measureUtf8Bytes(JSON.stringify(contentSnapshot)),
      previousRetained: true,
      error: {
        reason: 'write_failed',
        name: 'UnhydratedOverflowStubError',
        message:
          'Refusing to save revision checkpoint from an incomplete cold-boot metadata stub.',
      },
    });
    return {
      updatedZine: null,
      revisions: getLocalZineRevisions(zineId, uid),
      writeResult: blocked,
    };
  }

  const existingRevs = getLocalZineRevisions(zineId, uid);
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
    lifecycleState,
    contentSnapshot: sanitizedSnapshot,
  };
  const { revisions, writeResult: revWriteResult } = saveLocalZineRevisionWithResult(
    zineId,
    newRev,
    uid
  );
  if (!revWriteResult.ok) {
    return {
      updatedZine: null,
      revisions,
      writeResult: revWriteResult,
    };
  }

  const zines = getLocalZines(uid);
  const found = zines.find((z) => z.id === zineId) || null;
  let updatedZine: ZineMetadata | null = null;
  let finalWriteResult: StorageWriteResult = revWriteResult;
  if (found) {
    const candidateZine: ZineMetadata = {
      ...found,
      lifecycleState,
      revisionId: newRev.id,
      revisionNumber: nextRevNumber,
      content: sanitizedSnapshot,
    };
    const zineWriteResult = saveZineLocally(candidateZine, uid);
    finalWriteResult = zineWriteResult;
    if (zineWriteResult.ok) {
      updatedZine = candidateZine;
    }
  }
  return { updatedZine, revisions, writeResult: finalWriteResult };
};

export const getLocalPocket = (uid?: string | null): PocketItem[] => {
  try {
    const key = scopedKey(LOCAL_POCKET_KEY, uid);
    const raw = localStorage.getItem(key);
    // Reading an empty account must not accession institution-authored demo specimens.
    // Preserve existing stored records; no automatic reassignment or cleanup migration.
    if (!raw) return [];
    return readMemoizedList<PocketItem>(key, raw, (rawStr) => {
      const parsed = JSON.parse(rawStr);
      return Array.isArray(parsed) ? parsed : [];
    });
  } catch {
    return [];
  }
};

const compactPocketForLocalStorage = (items: PocketItem[]): PocketItem[] =>
  items.map((item, idx) => {
    // Keep the most recent 8 items intact when possible; strip oversized inline data URLs on older cache copies
    const isOversizedDataUrl = (val?: string) =>
      typeof val === 'string' && val.startsWith('data:') && val.length > (idx < 8 ? 380_000 : 24_000);
    const c = item.content;
    if (!c) return item;
    if (
      !isOversizedDataUrl(c.imageUrl) &&
      !isOversizedDataUrl(c.videoUrl) &&
      !isOversizedDataUrl(c.audioUrl) &&
      !isOversizedDataUrl(c.fileUrl)
    ) {
      return item;
    }
    return {
      ...item,
      content: {
        ...c,
        ...(isOversizedDataUrl(c.imageUrl) ? { imageUrl: '' } : {}),
        ...(isOversizedDataUrl(c.videoUrl) ? { videoUrl: '' } : {}),
        ...(isOversizedDataUrl(c.audioUrl) ? { audioUrl: '' } : {}),
        ...(isOversizedDataUrl(c.fileUrl) ? { fileUrl: '' } : {}),
      },
    };
  });

export const savePocketItemLocally = (
  item: PocketItem,
  uid?: string | null
): StorageWriteResult => {
  const targetUid = uid || item.userId;
  const existing = getLocalPocket(targetUid);
  // Uncapped archive capacity with duplicate replacement; never prunes older items
  const updated = [item, ...existing.filter((i) => i.id !== item.id)];
  const key = scopedKey(LOCAL_POCKET_KEY, targetUid);
  const direct = safeStorageSet(key, JSON.stringify(updated));
  if (direct.ok) return direct;
  return safeStorageSet(key, JSON.stringify(compactPocketForLocalStorage(updated)));
};

export const updateLocalPocketItem = (
  uid: string,
  itemId: string,
  patch: Partial<PocketItem>
): PocketItem[] => {
  const existing = getLocalPocket(uid);
  const updated = existing.map((item) =>
    item.id === itemId ? { ...item, ...patch } : item
  );
  const key = scopedKey(LOCAL_POCKET_KEY, uid);
  let writeResult = safeStorageSet(key, JSON.stringify(updated));
  if (!writeResult.ok) {
    writeResult = safeStorageSet(key, JSON.stringify(compactPocketForLocalStorage(updated)));
  }
  return writeResult.ok ? updated : existing;
};

export const deletePocketItemLocally = (
  itemId: string,
  uid?: string | null
): StorageWriteResult => {
  const existing = getLocalPocket(uid);
  const updated = existing.filter((i) => i.id !== itemId);
  return safeStorageSet(scopedKey(LOCAL_POCKET_KEY, uid), JSON.stringify(updated));
};

export const getLocalPocketFolders = (uid: string = 'ghost_user'): PocketFolder[] => {
  try {
    const raw = localStorage.getItem(scopedKey(LOCAL_FOLDERS_KEY, uid));
    if (!raw) {
      const defaults = buildDefaultPocketFolders(uid);
      safeStorageSet(scopedKey(LOCAL_FOLDERS_KEY, uid), JSON.stringify(defaults));
      return defaults;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : buildDefaultPocketFolders(uid);
  } catch {
    return buildDefaultPocketFolders(uid);
  }
};

export const saveLocalPocketFolders = (folders: PocketFolder[], uid: string = 'ghost_user') => {
  safeStorageSet(scopedKey(LOCAL_FOLDERS_KEY, uid), JSON.stringify(folders));
};

export const saveLocalPocketFolder = (
  uid: string,
  folder: PocketFolder
): PocketFolder[] => {
  const existing = getLocalPocketFolders(uid);
  const updated = [...existing.filter((f) => f.id !== folder.id), folder];
  saveLocalPocketFolders(updated, uid);
  return updated;
};

export const renameLocalPocketFolder = (
  uid: string,
  folderId: string,
  newName: string
): PocketFolder[] => {
  const existing = getLocalPocketFolders(uid);
  const updated = existing.map((f) =>
    f.id === folderId ? { ...f, name: newName.trim(), updatedAt: Date.now() } : f
  );
  saveLocalPocketFolders(updated, uid);
  return updated;
};

export const updateLocalPocketFolder = (
  uid: string,
  folderId: string,
  patch: Partial<PocketFolder>
): PocketFolder[] => {
  const existing = getLocalPocketFolders(uid);
  const updated = existing.map((f) =>
    f.id === folderId ? { ...f, ...patch, updatedAt: Date.now() } : f
  );
  saveLocalPocketFolders(updated, uid);
  return updated;
};

/**
 * Deletes folder safely WITHOUT deleting any contained items.
 * All items residing inside the folder are returned to unfiled status (folderId: undefined),
 * and any nested child folders are reparented to the deleted folder's parent.
 */
export const deleteLocalPocketFolder = (
  uid: string,
  folderId: string
): { updatedFolders: PocketFolder[]; updatedItems: PocketItem[] } => {
  const existingFolders = getLocalPocketFolders(uid);
  const deletedTarget = existingFolders.find((f) => f.id === folderId);
  const updatedFolders = existingFolders
    .filter((f) => f.id !== folderId)
    .map((f) =>
      f.parentFolderId === folderId
        ? { ...f, parentFolderId: deletedTarget?.parentFolderId || null }
        : f
    );
  saveLocalPocketFolders(updatedFolders, uid);

  // Preserve all items by removing their folder association
  const existingItems = getLocalPocket(uid);
  const updatedItems = existingItems.map((item) =>
    item.folderId === folderId ? { ...item, folderId: undefined } : item
  );
  safeStorageSet(scopedKey(LOCAL_POCKET_KEY, uid), JSON.stringify(updatedItems));

  return { updatedFolders, updatedItems };
};

const LOCAL_REFRACTION_AUDIT_KEY = 'mimi_local_refraction_audit_v2';
const LOCAL_REFRACTION_LEDGER_KEY = 'mimi_local_refraction_ledger_v1';

export const getSavedRefractionAudit = (uid?: string | null): ClinicalAuditReport | null => {
  try {
    const raw = localStorage.getItem(scopedKey(LOCAL_REFRACTION_AUDIT_KEY, uid));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const saveRefractionAuditLocally = (
  audit: ClinicalAuditReport,
  uid?: string | null
): void => {
  safeStorageSet(scopedKey(LOCAL_REFRACTION_AUDIT_KEY, uid), JSON.stringify(audit));
  emitLocalArchiveMutated('refraction', uid);
};

export const getSavedRefractionReportsLedger = (
  uid?: string | null
): ClinicalAuditReport[] => {
  try {
    const raw = localStorage.getItem(scopedKey(LOCAL_REFRACTION_LEDGER_KEY, uid));
    if (!raw) {
      const current = getSavedRefractionAudit(uid);
      return current ? [current] : [];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const saveLocalRefractionReportsLedger = (
  reports: ClinicalAuditReport[],
  uid?: string | null
): void => {
  safeStorageSet(scopedKey(LOCAL_REFRACTION_LEDGER_KEY, uid), JSON.stringify(reports.slice(0, 30)));
  if (reports[0]) {
    safeStorageSet(scopedKey(LOCAL_REFRACTION_AUDIT_KEY, uid), JSON.stringify(reports[0]));
  }
  emitLocalArchiveMutated('refraction', uid);
};

export const saveRefractionReportToLedger = (
  report: ClinicalAuditReport,
  uid?: string | null
): ClinicalAuditReport[] => {
  const existing = getSavedRefractionReportsLedger(uid);
  const updated = [report, ...existing.filter((r) => r.id !== report.id)].slice(0, 30);
  safeStorageSet(scopedKey(LOCAL_REFRACTION_LEDGER_KEY, uid), JSON.stringify(updated));
  saveRefractionAuditLocally(report, uid);
  return updated;
};

export const deleteRefractionReportFromLedger = (
  reportId: string,
  uid?: string | null
): ClinicalAuditReport[] => {
  const existing = getSavedRefractionReportsLedger(uid);
  const updated = existing.filter((r) => r.id !== reportId);
  safeStorageSet(scopedKey(LOCAL_REFRACTION_LEDGER_KEY, uid), JSON.stringify(updated));
  emitLocalArchiveMutated('refraction', uid);
  return updated;
};

const hydrateAnchorLedger = (a: Anchor): Anchor => {
  const starTag = formatStarTag(a.starTag || a.label, a.id);
  const imageUrl =
    a.assetDataUrl ||
    a.imageUrl ||
    createEditorialSvgDataUri(
      a.label,
      `${starTag.toUpperCase()} // ${(a.anchorType || 'MARKER').toUpperCase()}`,
      '#F7F4EE',
      '#1C1917',
      '#109E6C'
    );
  const ledger = computeCryptographicLedger({
    id: a.id,
    starTag,
    title: a.label,
    category: a.anchorType,
    description: a.description,
    assetPayload: a.assetDataUrl || a.imageUrl || imageUrl,
    timestampMs: a.updatedAt || a.createdAt,
    isApproved: a.approvalState === 'approved' || a.approvalState === 'applied',
  });
  return {
    ...a,
    starTag,
    imageUrl,
    ledger,
  };
};

export const getLocalAnchors = (uid: string = 'ghost_user'): Anchor[] => {
  try {
    const key = scopedKey(LOCAL_ANCHORS_KEY, uid);
    const raw = localStorage.getItem(key);
    if (!raw) {
      const defaults = buildDefaultAnchors(uid);
      safeStorageSet(key, JSON.stringify(defaults));
      return defaults;
    }
    return readMemoizedList<Anchor>(key, raw, (rawStr) => {
      const parsed = JSON.parse(rawStr);
      const list: Anchor[] =
        Array.isArray(parsed) && parsed.length > 0 ? parsed : buildDefaultAnchors(uid);
      return list.map(hydrateAnchorLedger);
    });
  } catch {
    return buildDefaultAnchors(uid);
  }
};

export const saveLocalAnchors = (anchors: Anchor[], uid: string = 'ghost_user') => {
  safeStorageSet(scopedKey(LOCAL_ANCHORS_KEY, uid), JSON.stringify(anchors));
  emitLocalArchiveMutated('anchors', uid);
};

export const saveLocalAnchor = (uid: string, anchor: Anchor): Anchor[] => {
  const existing = getLocalAnchors(uid);
  const hydrated = hydrateAnchorLedger(anchor);
  const updated = [hydrated, ...existing.filter((a) => a.id !== anchor.id)];
  saveLocalAnchors(updated, uid);
  return updated;
};

export const updateLocalAnchor = (
  uid: string,
  anchorId: string,
  patch: Partial<Anchor>
): Anchor[] => {
  const existing = getLocalAnchors(uid);
  const updated = existing.map((a) =>
    a.id === anchorId
      ? hydrateAnchorLedger({ ...a, ...patch, updatedAt: Date.now() })
      : a
  );
  saveLocalAnchors(updated, uid);
  return updated;
};

export const updateLocalAnchorState = (
  uid: string,
  anchorId: string,
  approvalState: ApprovalState
): Anchor[] => {
  return updateLocalAnchor(uid, anchorId, { approvalState });
};

export const deleteLocalAnchor = (uid: string, anchorId: string): Anchor[] => {
  const existing = getLocalAnchors(uid);
  const updated = existing.filter((a) => a.id !== anchorId);
  saveLocalAnchors(updated, uid);
  return updated;
};

export const getLocalTasteVersions = (uid: string = 'ghost_user'): TasteProfileVersion[] => {
  try {
    const raw = localStorage.getItem(scopedKey(LOCAL_TASTE_VERSIONS_KEY, uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const saveLocalTasteVersions = (
  versions: TasteProfileVersion[],
  uid: string = 'ghost_user'
) => {
  const result = safeStorageSet(scopedKey(LOCAL_TASTE_VERSIONS_KEY, uid), JSON.stringify(versions));
  if (!result.ok) throw new Error('Could not save Tailor version history on this device.');
  emitLocalArchiveMutated('taste', uid);
};

export const LOCAL_ACTIVE_STUDIO_PALETTE_KEY = 'mimi_active_studio_palette_v1';

export const sanitizeStudioToneList = (raw: unknown, max: number = 9): string[] => {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
    if (result.length >= max) break;
  }
  return result;
};

export const readStoredActiveStudioPalette = (
  uid: string = 'ghost_user'
): string[] | null => {
  try {
    const raw =
      localStorage.getItem(scopedKey(LOCAL_ACTIVE_STUDIO_PALETTE_KEY, uid)) ||
      localStorage.getItem(LOCAL_ACTIVE_STUDIO_PALETTE_KEY) ||
      localStorage.getItem('mimi_active_studio_palette');
    if (raw) {
      const parsed = JSON.parse(raw);
      const clean = sanitizeStudioToneList(parsed, 9);
      if (clean.length > 0) {
        return clean;
      }
    }
  } catch {}
  return null;
};

export const getActiveStudioPalette = (uid: string = 'ghost_user'): string[] => {
  const stored = readStoredActiveStudioPalette(uid);
  if (stored && stored.length > 0) {
    return stored;
  }
  try {
    const localVersions = getLocalTasteVersions(uid);
    const localReg = sanitizeStudioToneList(
      localVersions[0]?.calibration?.narrativeRegister,
      9
    );
    if (localReg.length > 0) {
      return localReg;
    }
  } catch {}
  return ['Chic', 'Cryptic', 'Academic'];
};

export const saveActiveStudioPalette = (
  palette: string[],
  uid: string = 'ghost_user'
) => {
  try {
    const clean = sanitizeStudioToneList(palette, 9);
    const serialized = JSON.stringify(clean);
    safeStorageSet(scopedKey(LOCAL_ACTIVE_STUDIO_PALETTE_KEY, uid), serialized);
    safeStorageSet(LOCAL_ACTIVE_STUDIO_PALETTE_KEY, serialized);
    safeStorageSet('mimi_active_studio_palette', serialized);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('mimi_active_palette_changed', {
          detail: { uid, registers: clean },
        })
      );
      window.dispatchEvent(new Event('storage'));
    }
  } catch {}
};

export const getLocalTasteGraph = (
  uid: string = 'ghost_user'
): { nodes: TasteNode[]; edges: TasteEdge[] } => {
  try {
    const raw = localStorage.getItem(scopedKey(LOCAL_TASTE_GRAPH_KEY, uid));
    if (!raw) {
      const defaults = buildDefaultTasteGraph(uid);
      safeStorageSet(scopedKey(LOCAL_TASTE_GRAPH_KEY, uid), JSON.stringify(defaults));
      return defaults;
    }
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.nodes) && Array.isArray(parsed.edges)) {
      return parsed;
    }
    return buildDefaultTasteGraph(uid);
  } catch {
    return buildDefaultTasteGraph(uid);
  }
};

interface CloudTastePersistenceSinkRegistry {
  onTasteEvent: ((uid: string, event: TasteEventRecord) => void) | null;
  onTasteGraph: ((uid: string, graph: { nodes: TasteNode[]; edges: TasteEdge[] }) => void) | null;
  onValidatedInquiry: ((uid: string, record: ValidatedInquiryRecord) => void) | null;
  onDeleteValidatedInquiry: ((uid: string, inquiryId: string) => void) | null;
}

function getCloudTasteSinkRegistry(): CloudTastePersistenceSinkRegistry {
  const g = globalThis as Record<PropertyKey, unknown>;
  const key = Symbol.for('mimi.cloudTastePersistenceSinks');
  if (!g[key]) {
    g[key] = {
      onTasteEvent: null,
      onTasteGraph: null,
      onValidatedInquiry: null,
      onDeleteValidatedInquiry: null,
    } satisfies CloudTastePersistenceSinkRegistry;
  }
  return g[key] as CloudTastePersistenceSinkRegistry;
}

export function registerCloudTastePersistenceSinks(sinks: {
  onTasteEvent?: (uid: string, event: TasteEventRecord) => void;
  onTasteGraph?: (uid: string, graph: { nodes: TasteNode[]; edges: TasteEdge[] }) => void;
  onValidatedInquiry?: (uid: string, record: ValidatedInquiryRecord) => void;
  onDeleteValidatedInquiry?: (uid: string, inquiryId: string) => void;
}) {
  const registry = getCloudTasteSinkRegistry();
  if (sinks.onTasteEvent) registry.onTasteEvent = sinks.onTasteEvent;
  if (sinks.onTasteGraph) registry.onTasteGraph = sinks.onTasteGraph;
  if (sinks.onValidatedInquiry) registry.onValidatedInquiry = sinks.onValidatedInquiry;
  if (sinks.onDeleteValidatedInquiry) {
    registry.onDeleteValidatedInquiry = sinks.onDeleteValidatedInquiry;
  }
}

export const saveLocalTasteGraph = (
  graph: { nodes: TasteNode[]; edges: TasteEdge[] },
  uid: string = 'ghost_user',
  options?: { skipCloudSync?: boolean }
) => {
  safeStorageSet(scopedKey(LOCAL_TASTE_GRAPH_KEY, uid), JSON.stringify(graph));
  if (!options?.skipCloudSync) {
    emitLocalArchiveMutated('taste', uid);
  }
  const graphSink = getCloudTasteSinkRegistry().onTasteGraph;
  if (!options?.skipCloudSync && graphSink && uid && !uid.startsWith('ghost_')) {
    try {
      graphSink(uid, graph);
    } catch {
      // Non-fatal: local graph is already persisted
    }
  }
};

export const getLocalTasteEvents = (uid: string = 'ghost_user'): TasteEventRecord[] => {
  try {
    const raw = localStorage.getItem(scopedKey(LOCAL_TASTE_EVENTS_KEY, uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const saveLocalTasteEvents = (
  events: TasteEventRecord[],
  uid: string = 'ghost_user'
) => {
  safeStorageSet(
    scopedKey(LOCAL_TASTE_EVENTS_KEY, uid),
    JSON.stringify(events.slice(0, 150))
  );
  emitLocalArchiveMutated('taste', uid);
};

export const recordLocalTasteEvent = (
  eventInput: Partial<TasteEventRecord> & { label?: string; targetId?: string },
  uid: string = 'ghost_user',
  options?: { skipCloudSync?: boolean }
): TasteEventRecord => {
  const normalized = normalizeTasteEvent(eventInput, uid);
  const existing = getLocalTasteEvents(uid);
  const merged = mergeTasteEvents([normalized], existing, 150);
  saveLocalTasteEvents(merged, uid);
  const tasteEventSink = getCloudTasteSinkRegistry().onTasteEvent;
  if (!options?.skipCloudSync && tasteEventSink && uid && !uid.startsWith('ghost_')) {
    try {
      tasteEventSink(uid, normalized);
    } catch {
      // Non-fatal: local event is already persisted
    }
  }
  return normalized;
};

export const getLocalValidatedInquiries = (
  uid: string = 'ghost_user'
): ValidatedInquiryRecord[] => {
  try {
    const raw = localStorage.getItem(scopedKey(LOCAL_VALIDATED_INQUIRIES_KEY, uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const saveLocalValidatedInquiries = (
  records: ValidatedInquiryRecord[],
  uid: string = 'ghost_user'
) => {
  safeStorageSet(
    scopedKey(LOCAL_VALIDATED_INQUIRIES_KEY, uid),
    JSON.stringify(records.slice(0, 80))
  );
  emitLocalArchiveMutated('taste', uid);
};

export const upsertLocalValidatedInquiry = (
  record: ValidatedInquiryRecord,
  uid: string = 'ghost_user',
  options?: { skipCloudSync?: boolean }
): ValidatedInquiryRecord[] => {
  const existing = getLocalValidatedInquiries(uid);
  const merged = mergeValidatedInquiries([record], existing);
  saveLocalValidatedInquiries(merged, uid);
  const mergedRecord = merged.find((r) => r.id === record.id) || record;
  const validatedInquirySink = getCloudTasteSinkRegistry().onValidatedInquiry;
  if (
    !options?.skipCloudSync &&
    validatedInquirySink &&
    uid &&
    !uid.startsWith('ghost_')
  ) {
    try {
      validatedInquirySink(uid, mergedRecord);
    } catch {
      // Non-fatal: local knowledge record remains persisted
    }
  }
  return merged;
};

export const deleteLocalValidatedInquiry = (
  inquiryId: string,
  uid: string = 'ghost_user',
  options?: { skipCloudSync?: boolean }
): ValidatedInquiryRecord[] => {
  const next = getLocalValidatedInquiries(uid).filter((r) => r.id !== inquiryId);
  saveLocalValidatedInquiries(next, uid);
  const deleteInquirySink = getCloudTasteSinkRegistry().onDeleteValidatedInquiry;
  if (
    !options?.skipCloudSync &&
    deleteInquirySink &&
    uid &&
    !uid.startsWith('ghost_')
  ) {
    try {
      deleteInquirySink(uid, inquiryId);
    } catch {
      // Non-fatal
    }
  }
  return next;
};

export const linkZineToLocalValidatedInquiry = (
  inquiryId: string,
  zineId: string,
  uid: string = 'ghost_user'
): ValidatedInquiryRecord | null => {
  const existing = getLocalValidatedInquiries(uid);
  const target = existing.find((r) => r.id === inquiryId);
  if (!target) return null;
  const linked = linkZineToInquiryRecord(target, zineId);
  upsertLocalValidatedInquiry(linked, uid);
  return linked;
};

export const getLocalTasteDecisions = (uid: string = 'ghost_user'): TasteDecision[] => {
  try {
    const raw = localStorage.getItem(scopedKey(LOCAL_TASTE_DECISIONS_KEY, uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const saveLocalTasteDecisions = (
  decisions: TasteDecision[],
  uid: string = 'ghost_user'
) => {
  safeStorageSet(scopedKey(LOCAL_TASTE_DECISIONS_KEY, uid), JSON.stringify(decisions.slice(0, 100)));
  emitLocalArchiveMutated('taste', uid);
};

export const recordLocalTasteDecision = (
  decision: TasteDecision,
  uid: string = 'ghost_user'
) => {
  const existing = getLocalTasteDecisions(uid);
  const updated = [decision, ...existing.filter((d) => d.id !== decision.id)].slice(0, 100);
  saveLocalTasteDecisions(updated, uid);
  const canonicalEvent = tasteDecisionToTasteEvent(decision, uid);
  recordLocalTasteEvent(canonicalEvent, uid);
};

export const getLocalScryFindings = (uid: string = 'ghost_user'): ResearchFinding[] => {
  try {
    const raw = localStorage.getItem(scopedKey(LOCAL_SCRY_KEY, uid));
    if (!raw) {
      const defaults = buildDefaultResearchFindings(uid);
      safeStorageSet(scopedKey(LOCAL_SCRY_KEY, uid), JSON.stringify(defaults));
      return defaults;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : buildDefaultResearchFindings(uid);
  } catch {
    return buildDefaultResearchFindings(uid);
  }
};

export const saveLocalScryFindings = (
  findings: ResearchFinding[],
  uid: string = 'ghost_user'
) => {
  safeStorageSet(scopedKey(LOCAL_SCRY_KEY, uid), JSON.stringify(findings.slice(0, 30)));
  emitLocalArchiveMutated('scry', uid);
};

export const getLocalTreatmentRecipes = (uid: string = 'ghost_user'): TreatmentRecipe[] => {
  try {
    const raw = localStorage.getItem(scopedKey(LOCAL_RECIPES_KEY, uid));
    const defaults = buildDefaultTreatmentRecipes(uid).map((d, idx) =>
      normalizeTreatmentNegative(d, idx + 1)
    );
    if (!raw) {
      safeStorageSet(scopedKey(LOCAL_RECIPES_KEY, uid), JSON.stringify(defaults));
      return defaults;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return defaults;
    }
    const defaultById = new Map(defaults.map((d) => [d.id, d]));
    return parsed.map((r: TreatmentRecipe, idx: number) => {
      const seed = defaultById.get(r.id);
      if (!seed) return normalizeTreatmentNegative(r, idx + 6);
      return normalizeTreatmentNegative(
        {
          ...seed,
          ...r,
          catalogueCode: r.catalogueCode || seed.catalogueCode,
          negativeId: r.negativeId || seed.negativeId,
          sourceImageId: r.sourceImageId || seed.sourceImageId,
          sourceImageLabel: r.sourceImageLabel || seed.sourceImageLabel,
          sourceAnalysis: r.sourceAnalysis || seed.sourceAnalysis,
          editInstructions: r.editInstructions || seed.editInstructions,
          referenceThumbnailUrl: r.referenceThumbnailUrl || seed.referenceThumbnailUrl,
          palette: r.palette && r.palette.length > 0 ? r.palette : seed.palette,
          calibration: r.calibration || seed.calibration,
          editorialCommentary: r.editorialCommentary || seed.editorialCommentary,
        },
        idx + 1
      );
    });
  } catch {
    return buildDefaultTreatmentRecipes(uid).map((d, idx) =>
      normalizeTreatmentNegative(d, idx + 1)
    );
  }
};

const compactTreatmentForLocalCache = (
  recipe: TreatmentRecipe,
  maxInlineDataChars: number = 65_000
): TreatmentRecipe => {
  const trimDataUrl = (value: string | undefined): string | undefined =>
    typeof value === 'string' && value.startsWith('data:') && value.length > maxInlineDataChars
      ? undefined
      : value;
  return {
    ...recipe,
    referenceThumbnailUrl: trimDataUrl(recipe.referenceThumbnailUrl),
    previewUrl: trimDataUrl(recipe.previewUrl),
  };
};

const emitTreatmentsChanged = (uid: string, recipes: TreatmentRecipe[]) => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('mimi:treatments-changed', {
        detail: { uid, recipes },
      })
    );
  }
};

export const saveLocalTreatmentRecipes = (
  recipes: TreatmentRecipe[],
  uid: string = 'ghost_user'
) => {
  const key = scopedKey(LOCAL_RECIPES_KEY, uid);
  const fullJson = JSON.stringify(recipes);
  let existingRaw: string | null = null;
  try {
    existingRaw = localStorage.getItem(key);
  } catch {
    existingRaw = null;
  }
  if (fullJson.length <= 450_000) {
    if (existingRaw === fullJson) {
      return;
    }
    try {
      localStorage.setItem(key, fullJson);
      emitTreatmentsChanged(uid, recipes);
      return;
    } catch {
      // Fall through to compacted cache below if localStorage quota is tight
    }
  }
  const compacted = recipes.map((r) => compactTreatmentForLocalCache(r, 65_000));
  const compactedJson = JSON.stringify(compacted);
  if (existingRaw === compactedJson) {
    return;
  }
  const writeResult = safeStorageSet(key, compactedJson);
  if (!writeResult.ok) {
    // Secondary fallback for very tight quotas: drop inline data URLs from local cache only
    const minimal = recipes.map((r) => compactTreatmentForLocalCache(r, 0));
    const minimalJson = JSON.stringify(minimal);
    if (existingRaw !== minimalJson) {
      safeStorageSet(key, minimalJson);
    }
  }
  emitTreatmentsChanged(uid, recipes);
};

export const saveLocalTreatmentRecipe = (
  uid: string,
  recipe: TreatmentRecipe
): TreatmentRecipe[] => {
  const normalized: TreatmentRecipe = {
    ...recipe,
    ownerId: uid,
    createdAt: recipe.createdAt || Date.now(),
    updatedAt: recipe.updatedAt || Date.now(),
  };
  const existing = getLocalTreatmentRecipes(uid);
  const updated = [normalized, ...existing.filter((r) => r.id !== normalized.id)];
  saveLocalTreatmentRecipes(updated, uid);
  return updated;
};

export const getAccountDefaultTreatmentId = (uid: string = 'ghost_user'): string | null => {
  try {
    const val = localStorage.getItem(scopedKey(LOCAL_ACCOUNT_DEFAULT_TREATMENT_KEY, uid));
    return val ? val : null;
  } catch {
    return null;
  }
};

export const setAccountDefaultTreatmentId = (
  uid: string = 'ghost_user',
  treatmentId: string | null
): void => {
  try {
    const key = scopedKey(LOCAL_ACCOUNT_DEFAULT_TREATMENT_KEY, uid);
    if (!treatmentId) {
      localStorage.removeItem(key);
    } else {
      safeStorageSet(key, treatmentId);
    }
    const existing = getLocalTreatmentRecipes(uid);
    const updated = existing.map((r) => ({
      ...r,
      isAccountDefault: Boolean(treatmentId && r.id === treatmentId),
    }));
    saveLocalTreatmentRecipes(updated, uid);
  } catch {
    // Non-fatal
  }
};

export const getAccountDefaultTreatment = (
  uid: string = 'ghost_user',
  extraSets: TreatmentRecipe[] = []
): TreatmentRecipe | null => {
  const defaultId = getAccountDefaultTreatmentId(uid);
  const local = getLocalTreatmentRecipes(uid);
  const all = [...local, ...extraSets];
  if (defaultId) {
    const matched = all.find((r) => r.id === defaultId && r.status !== 'archived');
    if (matched) return matched;
  }
  return local.find((r) => r.isAccountDefault && r.status !== 'archived') || null;
};

const compactAssetRef = (ref: string): string => {
  if (!ref) return '';
  // Keep URLs or short data URIs intact; replace massive inline base64 strings > 80KB in provenance ledger with digest ref
  if (ref.startsWith('data:') && ref.length > 80_000) {
    return `${ref.slice(0, 64)}...[trimmed:${ref.length}chars]`;
  }
  return ref;
};

export const getLocalAssetProvenance = (
  uid: string = 'ghost_user'
): ProcessedAssetProvenance[] => {
  try {
    const raw = localStorage.getItem(scopedKey(LOCAL_ASSET_PROVENANCE_KEY, uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const saveLocalAssetProvenanceList = (
  records: ProcessedAssetProvenance[],
  uid: string = 'ghost_user'
): ProcessedAssetProvenance[] => {
  const updated = records.slice(0, 40).map((record) => ({
    ...record,
    originalAssetRef: compactAssetRef(record.originalAssetRef),
    outputAssetRef: record.outputAssetRef ? compactAssetRef(record.outputAssetRef) : undefined,
  }));
  safeStorageSet(scopedKey(LOCAL_ASSET_PROVENANCE_KEY, uid), JSON.stringify(updated));
  emitLocalArchiveMutated('darkroom_meta', uid);
  return updated;
};

export const saveLocalAssetProvenance = (
  uid: string = 'ghost_user',
  record: ProcessedAssetProvenance
): ProcessedAssetProvenance[] => {
  const existing = getLocalAssetProvenance(uid);
  return saveLocalAssetProvenanceList(
    [record, ...existing.filter((p) => p.id !== record.id)],
    uid
  );
};

export const buildDefaultTreatmentDerivatives = (
  uid: string = 'ghost_user'
): TreatmentDerivativeRecord[] => {
  const baseTs = 1763350000000;
  return [
    {
      derivativeId: 'deriv_seed_tn001_mineral',
      ownerId: uid,
      negativeId: 'neg_tn_001_monolith_haze',
      catalogueCode: 'TN-001',
      treatmentName: 'Monolith Haze',
      treatmentVersion: 1,
      sourceImageId: 'specimen_travertine_oculi_01',
      sourceImageLabel: 'Travertine Oculi Specimen',
      sourceImageUrl: '/assets/aistudio/7B0DD81F-C56F-4D4C-94A3-C977F977EE90_87cb24b3.jpeg',
      targetImageId: 'specimen_silver_mineral_ring_02',
      targetImageLabel: 'Silver Mineral Ring Specimen',
      targetImageUrl: '/assets/aistudio/239A82D9-7A63-4F79-AEDD-1A5E3818C7DA_763a7fa0.jpeg',
      outputImageUrl: '/assets/aistudio/239A82D9-7A63-4F79-AEDD-1A5E3818C7DA_763a7fa0.jpeg',
      compiledEditPrompt:
        'NANO BANANA IMAGE EDITING SPECIFICATION — "Monolith Haze" (TN-001 · v1): High-key volumetric fog, spectral cyan shadow tint, 48% silver-halide grain; preserve ring geometry.',
      intensity: 82,
      modelUsed: 'gemini-nano-banana-2.1',
      editionId: 'zine_seed_limestone_01',
      editionTitle: 'Limestone & Silence',
      plateNumber: 2,
      createdAt: baseTs - 7200000,
    },
    {
      derivativeId: 'deriv_seed_tn001_contact',
      ownerId: uid,
      negativeId: 'neg_tn_001_monolith_haze',
      catalogueCode: 'TN-001',
      treatmentName: 'Monolith Haze',
      treatmentVersion: 1,
      sourceImageId: 'specimen_travertine_oculi_01',
      sourceImageLabel: 'Travertine Oculi Specimen',
      sourceImageUrl: '/assets/aistudio/7B0DD81F-C56F-4D4C-94A3-C977F977EE90_87cb24b3.jpeg',
      targetImageId: 'specimen_ilford_contact_sheet_03',
      targetImageLabel: 'Ilford Contact Sheet Specimen',
      targetImageUrl: '/assets/aistudio/2A6574F9-9171-49F4-BC01-41C278CE406A_c2e1a422.jpeg',
      outputImageUrl: '/assets/aistudio/2A6574F9-9171-49F4-BC01-41C278CE406A_c2e1a422.jpeg',
      compiledEditPrompt:
        'NANO BANANA IMAGE EDITING SPECIFICATION — "Monolith Haze" (TN-001 · v1): High-key volumetric fog, spectral cyan shadow tint, 48% silver-halide grain; preserve contact sheet framing.',
      intensity: 76,
      modelUsed: 'gemini-nano-banana-2.1',
      editionId: 'zine_seed_solitaria_02',
      editionTitle: 'Solitaria Companion Folio',
      plateNumber: 3,
      createdAt: baseTs - 3600000,
    },
  ];
};

export const getLocalTreatmentDerivatives = (
  uid: string = 'ghost_user'
): TreatmentDerivativeRecord[] => {
  try {
    const raw = localStorage.getItem(scopedKey(LOCAL_TREATMENT_DERIVATIVES_KEY, uid));
    if (!raw) {
      const seeded = buildDefaultTreatmentDerivatives(uid);
      safeStorageSet(scopedKey(LOCAL_TREATMENT_DERIVATIVES_KEY, uid), JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : buildDefaultTreatmentDerivatives(uid);
  } catch {
    return buildDefaultTreatmentDerivatives(uid);
  }
};

export const saveLocalTreatmentDerivatives = (
  derivatives: TreatmentDerivativeRecord[],
  uid: string = 'ghost_user'
): TreatmentDerivativeRecord[] => {
  const updated = derivatives.slice(0, 60).map((derivative) => ({
    ...derivative,
    sourceImageUrl: derivative.sourceImageUrl ? compactAssetRef(derivative.sourceImageUrl) : undefined,
    targetImageUrl: compactAssetRef(derivative.targetImageUrl),
    outputImageUrl: compactAssetRef(derivative.outputImageUrl),
  }));
  safeStorageSet(scopedKey(LOCAL_TREATMENT_DERIVATIVES_KEY, uid), JSON.stringify(updated));
  emitLocalArchiveMutated('darkroom_meta', uid);
  return updated;
};

export const saveLocalTreatmentDerivative = (
  uid: string = 'ghost_user',
  derivative: TreatmentDerivativeRecord
): TreatmentDerivativeRecord[] => {
  const existing = getLocalTreatmentDerivatives(uid);
  return saveLocalTreatmentDerivatives(
    [derivative, ...existing.filter((d) => d.derivativeId !== derivative.derivativeId)],
    uid
  );
};

export const getLocalMirrorReadings = (uid: string = 'ghost_user'): MirrorReading[] => {
  try {
    const raw = localStorage.getItem(scopedKey(LOCAL_MIRROR_KEY, uid));
    if (!raw) {
      const initial = [buildDefaultMirrorReading(uid, true)];
      safeStorageSet(scopedKey(LOCAL_MIRROR_KEY, uid), JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : [buildDefaultMirrorReading(uid, true)];
  } catch {
    return [buildDefaultMirrorReading(uid, true)];
  }
};

export const saveLocalMirrorReadings = (
  readings: MirrorReading[],
  uid: string = 'ghost_user'
) => {
  safeStorageSet(scopedKey(LOCAL_MIRROR_KEY, uid), JSON.stringify(readings.slice(0, 20)));
  emitLocalArchiveMutated('mirror', uid);
};

export const saveLocalMirrorReading = (
  uid: string,
  reading: MirrorReading
): MirrorReading[] => {
  const existing = getLocalMirrorReadings(uid);
  const updated = [reading, ...existing.filter((r) => r.id !== reading.id)].slice(0, 20);
  saveLocalMirrorReadings(updated, uid);
  return updated;
};

const hydrateSpecimenLedger = (sp: SpecimenRecord): SpecimenRecord => {
  const normalizedTitle = sp.title || (sp as any).name || 'Untitled Specimen';
  const normalizedCategory = sp.category || 'Specimen';
  const starTag = formatStarTag(sp.starTag || normalizedTitle, sp.id);
  const assetPayload =
    sp.assetDataUrl || sp.imageUrl || sp.dataUrl || sp.previewSvgUrl;
  const ledger = computeCryptographicLedger({
    id: sp.id,
    starTag,
    title: normalizedTitle,
    category: normalizedCategory,
    description: sp.description,
    assetPayload,
    timestampMs: sp.updatedAt || sp.createdAt,
    isApproved: sp.approvalState !== 'rejected' && sp.approvalState !== 'proposed',
  });
  return {
    ...sp,
    title: normalizedTitle,
    name: (sp as any).name || normalizedTitle,
    category: normalizedCategory,
    starTag,
    ledger,
  } as SpecimenRecord;
};

export const getLocalSpecimens = (uid: string = 'ghost_user'): SpecimenRecord[] => {
  try {
    const key = scopedKey(LOCAL_SPECIMENS_KEY, uid);
    const raw = localStorage.getItem(key);
    if (!raw) {
      const defaults = buildDefaultSpecimens(uid);
      safeStorageSet(key, JSON.stringify(defaults));
      return defaults;
    }
    return readMemoizedList<SpecimenRecord>(key, raw, (rawStr) => {
      const parsed = JSON.parse(rawStr);
      const list: SpecimenRecord[] =
        Array.isArray(parsed) && parsed.length > 0
          ? parsed
          : buildDefaultSpecimens(uid);
      return list.map(hydrateSpecimenLedger);
    });
  } catch {
    return buildDefaultSpecimens(uid);
  }
};

export const saveLocalSpecimens = (
  specimens: SpecimenRecord[],
  uid: string = 'ghost_user'
) => {
  safeStorageSet(scopedKey(LOCAL_SPECIMENS_KEY, uid), JSON.stringify(specimens));
  emitLocalArchiveMutated('specimens', uid);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('mimi:specimens-updated', { detail: { uid } }));
  }
};

export const saveLocalSpecimen = (
  uid: string,
  specimen: SpecimenRecord
): SpecimenRecord[] => {
  const existing = getLocalSpecimens(uid);
  const hydrated = hydrateSpecimenLedger(specimen);
  const updated = [hydrated, ...existing.filter((s) => s.id !== specimen.id)];
  saveLocalSpecimens(updated, uid);
  return updated;
};

export const updateLocalSpecimen = (
  uid: string,
  specimenId: string,
  patch: Partial<SpecimenRecord>
): SpecimenRecord[] => {
  const existing = getLocalSpecimens(uid);
  const updated = existing.map((s) =>
    s.id === specimenId
      ? hydrateSpecimenLedger({ ...s, ...patch, updatedAt: Date.now() })
      : s
  );
  saveLocalSpecimens(updated, uid);
  return updated;
};

export const deleteLocalSpecimen = (
  uid: string,
  specimenId: string
): SpecimenRecord[] => {
  const existing = getLocalSpecimens(uid);
  const updated = existing.filter((s) => s.id !== specimenId);
  saveLocalSpecimens(updated, uid);
  return updated;
};

export const saveProfileLocally = (profile: UserProfile) => {
  const json = JSON.stringify(profile);
  const scoped = safeStorageSet(scopedKey(LOCAL_PROFILE_KEY, profile.uid), json);
  const active = safeStorageSet(LOCAL_PROFILE_KEY, json);
  if (!scoped.ok || !active.ok) throw new Error('Could not save your profile on this device. Keep this page open and free storage before retrying.');
};

export const getLocalProfile = (uid?: string): UserProfile | null => {
  try {
    const raw = (uid && localStorage.getItem(scopedKey(LOCAL_PROFILE_KEY, uid))) || localStorage.getItem(LOCAL_PROFILE_KEY);
    if (raw) {
      const profile = JSON.parse(raw);
      if (profile && typeof profile === 'object' && typeof profile.uid === 'string') {
        if (!uid || profile.uid === uid) return profile;
      }
    }
    if (!uid) {
      // Recover an existing local guest profile rather than minting a brand-new ghost UID
      // that would orphan previously saved local work when the active pointer is missing/corrupt.
      const prefix = `${LOCAL_PROFILE_KEY}_`;
      const candidates: { profile: UserProfile; hasZines: boolean; score: number }[] = [];
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (!key || !key.startsWith(prefix)) continue;
        const candidateUid = key.slice(prefix.length);
        if (!candidateUid.startsWith('ghost_')) continue;
        try {
          const parsed = JSON.parse(localStorage.getItem(key) || 'null');
          if (!parsed || typeof parsed.uid !== 'string') continue;
          const zinesRaw = localStorage.getItem(scopedKey(LOCAL_ZINES_KEY, parsed.uid));
          const hasZines = Boolean(zinesRaw && zinesRaw.length > 4);
          const score = Number(parsed.updatedAt || parsed.createdAt || 0);
          candidates.push({ profile: parsed, hasZines, score });
        } catch {
          // Skip malformed candidate entry
        }
      }
      if (candidates.length > 0) {
        candidates.sort((a, b) => Number(b.hasZines) - Number(a.hasZines) || b.score - a.score);
        return candidates[0].profile;
      }
    }
    return null;
  } catch {
    return null;
  }
};

export const getLocalEchoes = (zineId: string): Echo[] => {
  try {
    const raw = localStorage.getItem(`${LOCAL_ECHOES_KEY}_${zineId}`);
    if (raw) return JSON.parse(raw);
    if (zineId === 'zine_seed_limestone_01') {
      return [
        {
          id: 'echo_seed_1',
          userId: 'curator_soren',
          userHandle: 'soren_k',
          type: 'text',
          text: 'The silence between paragraphs holds the entire exhibition.',
          timestamp: Date.now() - 1000 * 60 * 45,
        },
      ];
    }
    return [];
  } catch {
    return [];
  }
};

export const saveEchoLocally = (zineId: string, echo: Echo) => {
  const existing = getLocalEchoes(zineId);
  const updated = [...existing, echo];
  safeStorageSet(`${LOCAL_ECHOES_KEY}_${zineId}`, JSON.stringify(updated));
};

const LOCAL_MANIFESTS_KEY = 'mimi_local_manifests_v2';
const LOCAL_LEDGER_KEY = 'mimi_local_ledger_v1';
const LOCAL_PUBLICATIONS_KEY = 'mimi_local_publications_v1';
export const LOCAL_FOUNDATIONAL_OVERRIDES_KEY = 'mimi_foundational_overrides_v1';
export const LOCAL_FIELD_GUIDE_PROMOTIONS_KEY = 'mimi_field_guide_promotions_v1';

export const FIELD_GUIDE_COLLECTION: CollectionDefinition = {
  id: 'field-guide',
  slug: 'field-guide',
  title: 'Field Guide',
  subtitle: 'Foundational Editions & Authored Worlds',
  description:
    'A permanent editorial index of foundational works, conceptual worlds, and artistic infrastructure inside Proscenium.',
  curatorialStatement:
    'These publications remain permanently accessible as foundational works—complete issues with their own structured plates, covers, audio motifs, and canonical URLs—extending the established staple architecture of The Velvet Gag.',
  featuredEditionId: 'edition_mimi_you_01',
  editionIds: [
    'edition_mimi_you_01',
    'edition_psyche_feed_01',
    'edition_solitairia_01',
  ],
  referenceStapleIds: ['zine_seed_velvet_gag_01'],
};

export function buildCanonicalZinePath(
  zineOrSlug: Pick<ZineMetadata, 'id' | 'title' | 'slug'> | string
): string {
  if (typeof zineOrSlug === 'string') {
    const clean = zineOrSlug.replace(/^\/?z\//, '').trim();
    return `/z/${clean}`;
  }
  const slug = buildZineSlug(zineOrSlug.title, zineOrSlug.id, zineOrSlug.slug);
  return `/z/${slug}`;
}

export function buildCanonicalZineUrl(
  zineOrSlug: Pick<ZineMetadata, 'id' | 'title' | 'slug'> | string,
  origin?: string
): string {
  const path = buildCanonicalZinePath(zineOrSlug);
  const base =
    origin ||
    (typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://www.mimi.you');
  return `${base.replace(/\/$/, '')}${path}`;
}

export const getFoundationalOverrides = (): Record<string, FoundationalOverrideRecord> => {
  try {
    const raw = localStorage.getItem(LOCAL_FOUNDATIONAL_OVERRIDES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

export const saveFoundationalOverride = (
  editionId: string,
  patch: Partial<FoundationalOverrideRecord>
): Record<string, FoundationalOverrideRecord> => {
  const existing = getFoundationalOverrides();
  const nextRecord: FoundationalOverrideRecord = {
    ...(existing[editionId] || { editionId }),
    ...patch,
    editionId,
    updatedAt: Date.now(),
  };
  const updated = {
    ...existing,
    [editionId]: nextRecord,
  };
  safeStorageSet(LOCAL_FOUNDATIONAL_OVERRIDES_KEY, JSON.stringify(updated));
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('mimi:foundational-overrides-changed', { detail: { editionId } })
    );
  }
  return updated;
};

export const resetFoundationalOverride = (
  editionId: string
): Record<string, FoundationalOverrideRecord> => {
  const existing = getFoundationalOverrides();
  const updated = { ...existing };
  delete updated[editionId];
  safeStorageSet(LOCAL_FOUNDATIONAL_OVERRIDES_KEY, JSON.stringify(updated));
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('mimi:foundational-overrides-changed', { detail: { editionId } })
    );
  }
  return updated;
};

const hydrateFoundationalZine = (
  seed: ZineMetadata,
  override?: FoundationalOverrideRecord
): ZineMetadata => {
  const mergedTitle = override?.title?.trim() || seed.title;
  const mergedSubtitle = override?.subtitle !== undefined ? override.subtitle : seed.subtitle;
  const mergedAbstract = override?.abstract !== undefined ? override.abstract : seed.abstract;
  const mergedThesis =
    override?.conceptualThesis !== undefined ? override.conceptualThesis : seed.conceptualThesis;
  const RETIRED_FOUNDATIONAL_COVERS = new Set([
    '/assets/editions/psyche-and-the-feed-cover.jpg',
    '/assets/editions/solitairia-cover.jpg',
  ]);
  const sanitizedOverrideCover =
    override?.coverImageUrl?.trim() &&
    !RETIRED_FOUNDATIONAL_COVERS.has(override.coverImageUrl.trim())
      ? override.coverImageUrl.trim()
      : undefined;
  const mergedCoverUrl =
    sanitizedOverrideCover || seed.coverImageUrl || seed.content?.coverMediaUrl;
  const mergedVisibility = override?.visibility || seed.visibility || 'public';
  const mergedLinks = override?.externalLinks || seed.externalLinks || [];
  const sunoLink = mergedLinks.find((l) => l.kind === 'audio' || /suno\.com/i.test(l.url));
  const canonicalShareUrl = `https://www.mimi.you/z/${buildZineSlug(
    mergedTitle,
    seed.id,
    seed.slug
  )}`;

  const mergedContent: ZineContent = {
    ...seed.content,
    title: mergedTitle,
    coverMediaUrl: mergedCoverUrl || seed.content.coverMediaUrl,
    oracular_mirror: override?.oracular_mirror ?? seed.content.oracular_mirror,
    expanded_reflection: override?.expanded_reflection ?? seed.content.expanded_reflection,
    structuralConclusion:
      override?.structuralConclusion ?? seed.content.structuralConclusion,
    coverComposite:
      seed.content.coverComposite ||
      buildCoverCompositeMonograph({
        title: mergedTitle,
        subtitle: mergedSubtitle || seed.content.tombstone?.accession_note,
        issueNumeral: seed.id.includes('psyche')
          ? '02'
          : seed.id.includes('solitairia')
          ? '03'
          : '01',
        handle: seed.userHandle || 'avawitty',
        coverMediaUrl: mergedCoverUrl || undefined,
        tone: seed.tone,
        audioTrackTitle: sunoLink
          ? `${mergedTitle} // @wittyworld on Suno`
          : `Mimi::you Score // ${mergedTitle}`,
        audioTrackSubtitle: mergedSubtitle || seed.abstract,
        streamUrl: sunoLink?.url || seed.content.soundtrackUrl || 'https://suno.com/@wittyworld',
        audioProvider: sunoLink ? 'suno' : 'lyria',
        shareUrl: canonicalShareUrl,
      }),
  };

  return {
    ...seed,
    title: mergedTitle,
    subtitle: mergedSubtitle,
    abstract: mergedAbstract,
    conceptualThesis: mergedThesis,
    authorCredit: override?.authorCredit ?? seed.authorCredit,
    coverImageUrl: mergedCoverUrl || seed.coverImageUrl,
    disciplines: override?.disciplines ?? seed.disciplines,
    featured: override?.featured ?? seed.featured,
    visibility: mergedVisibility,
    isPublic: mergedVisibility !== 'private',
    publicationStatus:
      mergedVisibility === 'private'
        ? PublicationStatus.PRIVATE
        : PublicationStatus.PROSCENIUM,
    externalLinks: mergedLinks,
    content: mergedContent,
  };
};

export const getFoundationalZines = (): ZineMetadata[] => {
  const seeds = (foundationalZinesRaw as unknown as ZineMetadata[]) || [];
  const overrides = getFoundationalOverrides();
  return seeds.map((seed) => hydrateFoundationalZine(seed, overrides[seed.id]));
};

export const getFieldGuidePromotions = (): Record<string, FieldGuidePromotionRecord> => {
  try {
    const raw = localStorage.getItem(LOCAL_FIELD_GUIDE_PROMOTIONS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

export const saveFieldGuidePromotionLocal = (
  record: FieldGuidePromotionRecord
): Record<string, FieldGuidePromotionRecord> => {
  const existing = getFieldGuidePromotions();
  const updated = {
    ...existing,
    [record.editionId]: record,
  };
  safeStorageSet(LOCAL_FIELD_GUIDE_PROMOTIONS_KEY, JSON.stringify(updated));
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('mimi:field-guide-promotions-changed', {
        detail: { editionId: record.editionId, action: 'promote' },
      })
    );
  }
  return updated;
};

export const removeFieldGuidePromotionLocal = (
  editionId: string
): Record<string, FieldGuidePromotionRecord> => {
  const existing = getFieldGuidePromotions();
  const updated = { ...existing };
  delete updated[editionId];
  safeStorageSet(LOCAL_FIELD_GUIDE_PROMOTIONS_KEY, JSON.stringify(updated));
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('mimi:field-guide-promotions-changed', {
        detail: { editionId, action: 'remove' },
      })
    );
  }
  return updated;
};

export const replaceFieldGuidePromotionsCache = (
  records: FieldGuidePromotionRecord[]
): Record<string, FieldGuidePromotionRecord> => {
  const nextMap: Record<string, FieldGuidePromotionRecord> = {};
  for (const record of records) {
    if (record && record.editionId && record.status === 'active') {
      nextMap[record.editionId] = record;
    }
  }
  safeStorageSet(LOCAL_FIELD_GUIDE_PROMOTIONS_KEY, JSON.stringify(nextMap));
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('mimi:field-guide-promotions-changed', {
        detail: { count: Object.keys(nextMap).length, action: 'sync' },
      })
    );
  }
  return nextMap;
};

export const buildZineFromFieldGuidePromotion = (
  promo: FieldGuidePromotionRecord,
  knownZines: ZineMetadata[] = []
): ZineMetadata => {
  const matched =
    knownZines.find((z) => z.id === promo.sourceZineId || z.id === promo.editionId) ||
    getLocalZines().find((z) => z.id === promo.sourceZineId || z.id === promo.editionId) ||
    SEED_ZINES.find((z) => z.id === promo.sourceZineId || z.id === promo.editionId) ||
    null;

  const baseTone = (promo.tone || matched?.tone || 'Chic') as ToneTag;
  const accessionNote = `FIELD GUIDE · PROMOTED BY @${promo.promotedByHandle.replace(/^@+/, '')}`;
  const coverUrl = promo.coverImageUrl || matched?.coverImageUrl || matched?.content?.coverMediaUrl;

  if (matched) {
    return {
      ...matched,
      title: promo.title || matched.title,
      subtitle: promo.subtitle ?? matched.subtitle,
      abstract: promo.abstract || matched.abstract || matched.content?.oracular_mirror || '',
      conceptualThesis:
        promo.curatorialNote || promo.conceptualThesis || matched.conceptualThesis,
      authorCredit: promo.authorCredit || matched.authorCredit || `@${promo.userHandle}`,
      coverImageUrl: coverUrl,
      slug: promo.slug || matched.slug,
      disciplines:
        promo.disciplines && promo.disciplines.length > 0
          ? promo.disciplines
          : matched.disciplines || [baseTone],
      featured: promo.featured,
      visibility: 'public',
      isPublic: true,
      publicationStatus: PublicationStatus.PROSCENIUM,
      collections: Array.from(new Set([...(matched.collections || []), 'field-guide'])),
      content: {
        ...matched.content,
        tombstone: {
          ...matched.content.tombstone,
          accession_note: accessionNote,
        },
      },
    };
  }

  return {
    id: promo.sourceZineId || promo.editionId,
    userId: promo.sourceOwnerId || 'system',
    userHandle: promo.userHandle.replace(/^@+/, '') || 'curator',
    title: promo.title,
    subtitle: promo.subtitle || undefined,
    abstract: promo.abstract || promo.oracularMirror || 'Curator-promoted Field Guide monograph.',
    conceptualThesis: promo.curatorialNote || promo.conceptualThesis || undefined,
    authorCredit: promo.authorCredit || `@${promo.userHandle.replace(/^@+/, '')}`,
    slug: promo.slug,
    tone: baseTone,
    visualAnchor: promo.disciplines?.[0] || 'Field Guide Selection',
    coverImageUrl: coverUrl,
    disciplines: promo.disciplines?.length ? promo.disciplines : [baseTone],
    featured: promo.featured,
    visibility: 'public',
    isPublic: true,
    publicationStatus: PublicationStatus.PROSCENIUM,
    collections: ['field-guide'],
    likes: 0,
    timestamp: promo.promotedAt || Date.now(),
    content: {
      title: promo.title,
      coverMediaUrl: coverUrl,
      oracular_mirror: promo.oracularMirror || promo.abstract || promo.title,
      expanded_reflection: promo.curatorialNote || promo.abstract || '',
      tombstone: {
        provenance_code: `FG-${(promo.editionId || '001').slice(-6).toUpperCase()}`,
        accession_note: accessionNote,
        curator_handle: `@${promo.userHandle.replace(/^@+/, '')}`,
      },
      pages: [],
    } as unknown as ZineContent,
  };
};

export const getFieldGuideCollection = (
  knownZines: ZineMetadata[] = []
): {
  collection: CollectionDefinition;
  editions: ZineMetadata[];
  stapleReference: ZineMetadata;
  promotedIds: string[];
  promotionsById: Record<string, FieldGuidePromotionRecord>;
} => {
  const foundational = getFoundationalZines();
  const foundationalIdSet = new Set(foundational.map((z) => z.id));
  const promotionsById = getFieldGuidePromotions();
  const activePromotions = Object.values(promotionsById)
    .filter((p) => p && p.status === 'active' && !foundationalIdSet.has(p.editionId))
    .sort((a, b) => {
      if (Boolean(b.featured) !== Boolean(a.featured)) return b.featured ? 1 : -1;
      return (b.promotedAt || 0) - (a.promotedAt || 0);
    });
  const promotedEditions = activePromotions.map((promo) =>
    buildZineFromFieldGuidePromotion(promo, knownZines)
  );
  const editions = [...foundational, ...promotedEditions];
  const stapleReference =
    SEED_ZINES.find((z) => z.id === 'zine_seed_velvet_gag_01') || SEED_ZINES[0];
  return {
    collection: {
      ...FIELD_GUIDE_COLLECTION,
      editionIds: editions.map((e) => e.id),
    },
    editions,
    stapleReference,
    promotedIds: activePromotions.map((p) => p.editionId),
    promotionsById,
  };
};

export const getProsceniumPublicZines = (uid?: string | null): ZineMetadata[] => {
  const foundational = getFoundationalZines().filter(
    (z) => z.visibility !== 'private' && z.isPublic !== false
  );
  const local = getLocalZines(uid);
  const candidates = [...foundational, ...local, ...SEED_ZINES];
  const deduped = new Map<string, ZineMetadata>();
  for (const z of candidates) {
    if (!z || !z.id) continue;
    const isPrivate =
      z.visibility === 'private' || z.publicationStatus === PublicationStatus.PRIVATE;
    if (isPrivate) continue;
    if (!deduped.has(z.id)) {
      deduped.set(z.id, z);
    }
  }
  return Array.from(deduped.values());
};

export const buildEditionManifestFromZine = (
  zine: ZineMetadata,
  visibility: PublicationVisibility = 'unlisted'
): PublicationEditionManifest => {
  const safeContent = zine.content
    ? sanitizeZineProvenanceAndCitations(zine.content)
    : zine.content;
  const plates: PublicationPlateItem[] = [];
  const coverImage =
    zine.coverImageUrl ||
    safeContent?.coverMediaUrl ||
    safeContent?.pages?.[0]?.originalMediaUrl ||
    createEditorialSvgDataUri(
      zine.title,
      `${zine.tone.toUpperCase()} EDITION`,
      '#FBF9F5',
      '#141413',
      '#109E6C'
    );

  const editionTreatmentStamp =
    safeContent?.treatmentNegative ||
    toTreatmentNegativeStamp(safeContent?.activeTreatment) ||
    null;

  // 1. Cover Plate
  plates.push({
    plateNumber: 1,
    plateCode: 'PLATE 01 // COVER',
    headline: zine.title,
    subhead: safeContent?.tombstone?.accession_note || `${zine.tone} Monograph`,
    bodyCopy:
      safeContent?.oracular_mirror ||
      safeContent?.expanded_reflection ||
      'Archival edition prepared in Mimi Studio.',
    imagePrompt:
      zine.coverImagePrompt ||
      safeContent?.coverImagePrompt ||
      `Archival monograph cover for ${zine.title}`,
    imageUrl: coverImage,
    layoutType: 'cover',
    treatmentNegative: editionTreatmentStamp,
  });

  // 2. Screenwrite Plate
  const screenwrite =
    safeContent?.screenwritePlate ||
    buildDefaultScreenwritePlate(zine.title, safeContent?.seedPrompt || '', zine.tone);
  const dialogueFormatted = (screenwrite.dialogue || [])
    .map((d) => `${d.character}: “${d.line}”`)
    .join(' ');
  plates.push({
    plateNumber: plates.length + 1,
    plateCode: `PLATE 0${plates.length + 1} // SCREENWRITE`,
    headline: screenwrite.sceneHeading,
    subhead: 'DRAMATIC PROSCENIUM SCRIPT',
    bodyCopy: `${screenwrite.action} ${dialogueFormatted}`.trim(),
    imagePrompt: screenwrite.visualPrompt || `35mm cinema still for ${zine.title}`,
    imageUrl:
      screenwrite.imageUrl ||
      createEditorialSvgDataUri(
        'SCREENWRITE',
        screenwrite.sceneHeading.slice(0, 26),
        '#18181B',
        '#FAF8F5',
        '#109E6C'
      ),
    layoutType: 'minimal-script',
  });

  // 3. Act Spreads (Pages)
  const pages = safeContent?.pages || [];
  pages.forEach((page, idx) => {
    const num = plates.length + 1;
    const resolvedImg =
      page.originalMediaUrl ||
      (page as any).imageUrl ||
      createEditorialSvgDataUri(
        page.headline || `ACT 0${idx + 1}`,
        page.subhead || zine.title,
        idx % 2 === 0 ? '#18181B' : '#F4F0EA',
        idx % 2 === 0 ? '#FAF8F5' : '#1C1917',
        '#109E6C'
      );
    const pageStamp =
      page.treatmentNegative ||
      toTreatmentNegativeStamp(page.imageTreatmentOverride || page.treatmentOverride || safeContent?.activeTreatment) ||
      safeContent?.treatmentNegative ||
      null;
    plates.push({
      plateNumber: num,
      plateCode: `PLATE 0${num} // ACT 0${idx + 1}`,
      headline: page.headline || `${zine.title} — Act ${idx + 1}`,
      subhead: page.subhead || `ARCHIVE SPREAD 0${idx + 1}`,
      bodyCopy:
        page.bodyCopy ||
        safeContent?.expanded_reflection ||
        safeContent?.oracular_mirror ||
        '',
      imagePrompt: page.imagePrompt || zine.coverImagePrompt || '',
      imageUrl: resolvedImg,
      layoutType: page.layoutType || 'editorial-spread',
      informationStackIds: page.informationStackIds,
      epistemicSummary: page.epistemicSummary,
      groundingCitations: page.groundingCitations,
      treatmentNegative: pageStamp,
      ...(page.customLayout ? { customLayout: page.customLayout } : {}),
    });
  });

  // 4. Semiotic Touchpoints Plate
  const semiotic =
    safeContent?.semioticTouchpoints ||
    buildDefaultSemioticTouchpoints(
      zine.title,
      zine.tone,
      safeContent?.seedPrompt || '',
      zine.id
    );
  const semioticNum = plates.length + 1;
  const semioticObjTitle = semiotic?.object?.title || zine.title || 'Editorial Object';
  const semioticLexTerm = semiotic?.lexicon?.term || 'Motif';
  const semioticLexDef = semiotic?.lexicon?.definition || '';
  const semioticField = semiotic?.inquiry?.fieldOrTopic || semioticObjTitle;
  const semioticQuestion = semiotic?.inquiry?.guidingQuestion || '';
  plates.push({
    plateNumber: semioticNum,
    plateCode: `PLATE 0${semioticNum} // SEMIOTICS`,
    headline: semioticField,
    subhead: `01 ${semioticObjTitle} · 02 ${semioticLexTerm}`,
    bodyCopy: `${semioticQuestion} [Lexicon — ${semioticLexTerm}: ${semioticLexDef}]`.trim(),
    imagePrompt: `Museum artifact study of ${semioticObjTitle}`,
    imageUrl:
      semiotic?.object?.imageUrl ||
      createEditorialSvgDataUri(
        semioticLexTerm.toUpperCase(),
        'SEMIOTIC TOUCHPOINTS',
        '#F7F4EE',
        '#1C1917',
        '#109E6C'
      ),
    layoutType: 'museum-label',
  });

  // 5. Celestial Calibration Plate (strictly when explicitly authorized & opted into publication)
  const celestial = safeContent?.celestialCalibration || buildDefaultCelestialPlate(null, zine.title);
  if (
    celestial &&
    celestial.isUserAuthorized === true &&
    celestial.enabled !== false &&
    celestial.includedInPublication === true &&
    Boolean(celestial.sunSign?.trim())
  ) {
    const celNum = plates.length + 1;
    const headlineParts = [`${celestial.sunSign} Sun`];
    if (celestial.moonSign) headlineParts.push(`${celestial.moonSign} Moon`);
    if (celestial.risingSign) headlineParts.push(`${celestial.risingSign} Rising`);
    const elementLabel = celestial.dominantElement
      ? `SYMBOLIC ELEMENT: ${celestial.dominantElement.toUpperCase()}`
      : 'ASTRONOMICAL & SYMBOLIC CALIBRATION';
    plates.push({
      plateNumber: celNum,
      plateCode: `PLATE 0${celNum} // CELESTIAL`,
      headline: headlineParts.join(' · '),
      subhead: elementLabel,
      bodyCopy:
        celestial.scryThemeCrossover ||
        celestial.calculatedDataSummary ||
        celestial.temperamentSummary ||
        `Authorized celestial calibration for ${celestial.sunSign} Sun.`,
      imagePrompt: `Celestial chromatic calibration chart for ${celestial.sunSign} Sun`,
      imageUrl: createEditorialSvgDataUri(
        `${celestial.sunSign.toUpperCase()} SOLAR`,
        celestial.dominantElement
          ? `CELESTIAL CALIBRATION // ${celestial.dominantElement.toUpperCase()}`
          : 'CELESTIAL CALIBRATION',
        celestial.elementalPaletteBias?.[0] || '#1C1917',
        '#FAF8F5',
        '#109E6C'
      ),
      layoutType: 'two-column-text',
    });
  }

  // 5b. Biosemiotics Plate (when present)
  if (safeContent?.biosemioticsPlate) {
    const bio = safeContent.biosemioticsPlate;
    const bioNum = plates.length + 1;
    plates.push({
      plateNumber: bioNum,
      plateCode: `PLATE 0${bioNum} // BIOSEMIOTICS`,
      headline: bio.organismAnalogy || 'Biosemiotics & Sign Process',
      subhead: `MORPHOLOGY: ${bio.morphologicalPrinciple || 'Systemic Sign Translation'}`,
      bodyCopy: `${bio.signClassification || ''} ${bio.editorialTranslation || ''} (Ethical Guardrail: ${bio.ethicalGuardrailNote || 'Descriptive biological analogy; non-diagnostic.'})`.trim(),
      imagePrompt: `Biosemiotic morphology diagram of ${bio.organismAnalogy}`,
      imageUrl:
        bio.imageUrl ||
        createEditorialSvgDataUri(
          'BIOSEMIOTIC SIGN DYNAMICS',
          (bio.organismAnalogy || 'BIOLOGICAL ANALOGY').slice(0, 26).toUpperCase(),
          '#04150D',
          '#FAF8F5',
          '#109E6C'
        ),
      layoutType: 'editorial-spread',
    });
  }

  // 6. Conclusion Plate
  const conclusion =
    safeContent?.conclusionPlate ||
    buildDefaultConclusionPlate(
      zine.title,
      safeContent?.structuralConclusion,
      safeContent?.provocation
    );
  const concNum = plates.length + 1;
  plates.push({
    plateNumber: concNum,
    plateCode: `PLATE 0${concNum} // CONCLUSION`,
    headline: conclusion.title,
    subhead: 'CLOSING EDITORIAL SYNTHESIS',
    bodyCopy: `${conclusion.centralQuestionRevisited} — ${conclusion.finalEditorialObservation}`,
    imagePrompt: conclusion.imagePrompt || `Closing colophon plate for ${zine.title}`,
    imageUrl:
      conclusion.imageUrl ||
      createEditorialSvgDataUri(
        'CLOSING SYNTHESIS',
        zine.title.slice(0, 24).toUpperCase(),
        '#FBF9F5',
        '#141413',
        '#109E6C'
      ),
    layoutType: 'editorial-spread',
  });

  const slug = buildZineSlug(zine.title, zine.id, zine.slug);
  const hostUrl =
    typeof window !== 'undefined'
      ? window.location.origin
      : 'https://www.mimi.you';
  const publishedUrl =
    visibility === 'unlisted'
      ? `${hostUrl}/s/shr_${zine.id}`
      : `${hostUrl}/z/${slug}`;

  return {
    schemaVersion: 3,
    editionId: zine.id,
    zineId: zine.id,
    slug,
    shareToken: `shr_${zine.id}`,
    revisionId: zine.revisionId || `rev_${Date.now()}`,
    revisionNumber: zine.revisionNumber || 1,
    title: zine.title,
    subtitle: zine.subtitle,
    description:
      zine.abstract ||
      safeContent?.oracular_mirror ||
      safeContent?.tombstone?.accession_note ||
      'Archival edition prepared in Mimi Studio.',
    authorHandle: zine.userHandle || 'subject_01',
    authorCredit: zine.authorCredit,
    tone: zine.tone,
    createdAt: zine.timestamp || Date.now(),
    publishedAt: Date.now(),
    visibility,
    publishedUrl,
    plates,
    provenanceCode: `MIMI-${zine.id.replace(/[^a-zA-Z0-9]/g, '').slice(-4).toUpperCase() || '0777'}`,
    tombstone: safeContent?.tombstone,
    edition: zine.edition,
    collections: zine.collections,
    featured: zine.featured,
    disciplines: zine.disciplines,
    abstract: zine.abstract,
    conceptualThesis: zine.conceptualThesis,
    publicationDate: zine.publicationDate,
    relatedPublicationIds: zine.relatedPublicationIds,
    externalLinks: resolveZineFeaturedLinks(zine),
    coverMediaUrl: coverImage,
    soundtrackUrl: safeContent?.soundtrackUrl,
    sonicSignature:
      safeContent?.sonicSignature !== undefined
        ? safeContent.sonicSignature
        : resolveEditionSonicColophon({
            userId: zine.userId || 'ghost_user',
            zineId: zine.id,
            editionCode: `MIMI-${zine.id.replace(/[^a-zA-Z0-9]/g, '').slice(-4).toUpperCase() || '0777'}`,
            soundtrackUrl: safeContent?.soundtrackUrl,
          }),
    treatmentNegative:
      safeContent?.treatmentNegative ||
      toTreatmentNegativeStamp(safeContent?.activeTreatment) ||
      null,
    culturalAtlas: safeContent?.culturalAtlas,
    researchIntelligence: safeContent?.researchIntelligence,
    editorialBlueprint:
      safeContent?.editorialBlueprint || safeContent?.researchIntelligence?.blueprint,
    ...(zine.editorialPresentation || safeContent?.editorialPresentation
      ? {
          editorialPresentation:
            zine.editorialPresentation || safeContent?.editorialPresentation,
        }
      : {}),
    ...(zine.validatedInquiryId ? { validatedInquiryId: zine.validatedInquiryId } : {}),
    contextColophon: (() => {
      const ownerKey = zine.userId || 'ghost_user';
      const inquiries = getLocalValidatedInquiries(ownerKey);
      const linkedInq =
        (zine.validatedInquiryId
          ? inquiries.find((inq) => inq.id === zine.validatedInquiryId)
          : undefined) ||
        inquiries.find((inq) => inq.linkedZineIds.includes(zine.id)) ||
        null;
      const aperture = projectPublicAperture(zine, { visibility });
      const fullColophon = compileEditionContextColophon({
        zine,
        linkedInquiry: linkedInq,
        apertureReport: aperture.apertureReport,
        operationReceipts: getAuthorizedOperationRecords(),
        visibility,
      });
      return visibility === 'public' || visibility === 'unlisted'
        ? stripPrivateColophonForPublicAperture(fullColophon)
        : fullColophon;
    })(),
    coverComposite:
      safeContent?.coverComposite ||
      buildCoverCompositeMonograph({
        title: zine.title,
        subtitle: zine.subtitle || safeContent?.tombstone?.accession_note,
        handle: zine.userHandle || 'studio_edition',
        coverMediaUrl: coverImage,
        intelligence: safeContent?.researchIntelligence,
        tone: zine.tone,
        streamUrl:
          zine.externalLinks?.find((l) => l.kind === 'audio' || /suno\.com/i.test(l.url))?.url ||
          safeContent?.soundtrackUrl,
        shareUrl: `https://www.mimi.you/z/${slug}`,
      }),
  };
};

export const getEditionManifest = (
  editionId: string
): PublicationEditionManifest | null => {
  try {
    const raw = localStorage.getItem(`${LOCAL_MANIFESTS_KEY}_${editionId}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const saveEditionManifest = (
  manifest: PublicationEditionManifest
): void => {
  try {
    localStorage.setItem(
      `${LOCAL_MANIFESTS_KEY}_${manifest.editionId}`,
      JSON.stringify(manifest)
    );
  } catch (e) {
    console.warn('Failed to save edition manifest:', e);
  }
};

export const getZinePublication = (zineId: string): ZinePublication | null => {
  try {
    const raw = localStorage.getItem(`${LOCAL_PUBLICATIONS_KEY}_${zineId}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const saveZinePublication = (pub: ZinePublication): ZinePublication => {
  try {
    localStorage.setItem(
      `${LOCAL_PUBLICATIONS_KEY}_${pub.zineId}`,
      JSON.stringify(pub)
    );
  } catch {}
  return pub;
};

export const getAllLocalZinesAcrossScopes = (): ZineMetadata[] => {
  const seen = new Set<string>();
  const out: ZineMetadata[] = [];
  const pushList = (list: ZineMetadata[]) => {
    for (const item of list) {
      if (item && typeof item.id === 'string' && !seen.has(item.id)) {
        seen.add(item.id);
        const resolved = resolveSynchronousZineRecord(item);
        out.push(sanitizeZineMetadata(resolved));
      }
    }
  };

  try {
    if (typeof localStorage !== 'undefined') {
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (!key || !key.startsWith(LOCAL_ZINES_KEY)) continue;
        try {
          const raw = localStorage.getItem(key);
          if (!raw) continue;
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            pushList(parsed);
          }
        } catch {
          // Ignore malformed bucket
        }
      }
    }
  } catch {
    // Ignore storage enumeration failure
  }

  pushList(getLocalZines());
  return out;
};

export const resolvePublishedZineBySlugOrToken = (
  slugOrToken: string
): { zine: ZineMetadata; publication?: ZinePublication } | null => {
  let clean = String(slugOrToken || '')
    .replace(/^\/?(z|s)\//, '')
    .replace(/^#zine\//, '')
    .trim();
  try {
    clean = decodeURIComponent(clean);
  } catch {
    // Keep raw token if malformed percent-encoding
  }
  if (!clean) return null;
  const cleanLower = clean.toLowerCase();

  const foundational = getFoundationalZines();
  const local = getAllLocalZinesAcrossScopes();
  const seen = new Set<string>();
  const allZines: ZineMetadata[] = [];
  for (const candidate of [...local, ...foundational, ...SEED_ZINES]) {
    if (candidate && candidate.id && !seen.has(candidate.id)) {
      seen.add(candidate.id);
      allZines.push(candidate);
    }
  }

  for (const z of allZines) {
    const slug = buildZineSlug(z.title, z.id, z.slug);
    const shareToken = `shr_${z.id}`;
    const pub = getZinePublication(z.id);
    const aliasMatch = Array.isArray(z.slugAliases)
      ? z.slugAliases.some((a) => String(a).toLowerCase() === cleanLower)
      : false;

    const matched =
      z.id === clean ||
      z.slug?.toLowerCase() === cleanLower ||
      slug.toLowerCase() === cleanLower ||
      aliasMatch ||
      shareToken === clean ||
      pub?.slug?.toLowerCase() === cleanLower ||
      pub?.shareToken === clean;

    if (matched) {
      // Publication record visibility is authoritative when present so publishing
      // a previously private draft immediately unlocks the share link.
      const isPrivate = pub
        ? pub.visibility === 'private'
        : z.visibility === 'private' || z.publicationStatus === PublicationStatus.PRIVATE;
      if (isPrivate) {
        return null;
      }
      return { zine: z, publication: pub || undefined };
    }
  }
  return null;
};

export const getLocalWorktableDrafts = (uid?: string | null): WorktableDraft[] => {
  const effectiveUid = uid || 'ghost_user';
  try {
    const raw = localStorage.getItem(scopedKey(LOCAL_WORKTABLE_DRAFTS_KEY, effectiveUid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const saveWorktableDraft = (
  draft: WorktableDraft,
  uid?: string | null
): WorktableDraft[] => {
  const effectiveUid = uid || draft.ownerId || 'ghost_user';
  try {
    const existing = getLocalWorktableDrafts(effectiveUid);
    const updated = [
      { ...draft, updatedAt: Date.now() },
      ...existing.filter((d) => d.id !== draft.id),
    ].slice(0, 20);
    safeStorageSet(scopedKey(LOCAL_WORKTABLE_DRAFTS_KEY, effectiveUid), JSON.stringify(updated));
    return updated;
  } catch {
    return [];
  }
};

export const deleteWorktableDraft = (
  draftId: string,
  uid?: string | null
): WorktableDraft[] => {
  const effectiveUid = uid || 'ghost_user';
  try {
    const existing = getLocalWorktableDrafts(effectiveUid);
    const updated = existing.filter((d) => d.id !== draftId);
    safeStorageSet(scopedKey(LOCAL_WORKTABLE_DRAFTS_KEY, effectiveUid), JSON.stringify(updated));
    return updated;
  } catch {
    return [];
  }
};

export const getWorktableDraftById = (
  draftId: string,
  uid?: string | null
): WorktableDraft | null => {
  const effectiveUid = uid || 'ghost_user';
  const existing = getLocalWorktableDrafts(effectiveUid);
  return existing.find((d) => d.id === draftId) || null;
};

export const getPublicationLedger = (
  editionId: string
): PublicationLedgerRecord[] => {
  try {
    const raw = localStorage.getItem(`${LOCAL_LEDGER_KEY}_${editionId}`);
    if (raw) return JSON.parse(raw);
  } catch {}
  return [
    {
      id: `led_${Date.now()}_1`,
      editionId,
      revisionNumber: 1,
      action: 'draft_composed',
      timestamp: Date.now() - 3600000,
      details: 'Four plates assembled and saved in curatorial studio',
      visibility: 'public',
    },
    {
      id: `led_${Date.now()}_2`,
      editionId,
      revisionNumber: 1,
      action: 'proof_reviewed',
      timestamp: Date.now() - 1800000,
      details: 'Text, images, and treatments approved in Press Proof Lightbox',
      visibility: 'public',
    },
  ];
};

export const recordLedgerAction = (
  editionId: string,
  action: PublicationLedgerRecord['action'],
  details: string,
  visibility: PublicationVisibility = 'public',
  format?: ExportDistributionFormat
): void => {
  try {
    const existing = getPublicationLedger(editionId);
    const newRecord: PublicationLedgerRecord = {
      id: `led_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      editionId,
      revisionNumber: 1,
      action,
      timestamp: Date.now(),
      details,
      visibility,
      format,
    };
    const updated = [...existing, newRecord];
    localStorage.setItem(
      `${LOCAL_LEDGER_KEY}_${editionId}`,
      JSON.stringify(updated)
    );
  } catch (e) {
    console.warn('Failed to record ledger action:', e);
  }
};

const LOCAL_DOLLS_KEY = 'mimi_local_dolls_v1';
const LOCAL_DELETED_DOLLS_KEY = 'mimi_deleted_dolls_v1';

export const SEED_DOLLS: DollRecord[] = [
  {
    id: MIMI_EXAMPLE_DOLL_ID,
    ownerId: 'ghost_user',
    createdAt: Date.now() - 86400000 * 7,
    updatedAt: Date.now() - 86400000 * 2,
    schemaVersion: 1,
    source: 'system_example',
    approvalState: 'approved',
    visibility: 'private',
    name: 'Mimi_001 Doll',
    aliases: ['Mimi_001', 'Mimi Doll', 'The Atelier Muse'],
    canonicalPortraitUrl: '/assets/aistudio/IMG_1857_42cc1508.jpeg',
    additionalReferences: [
      '/assets/aistudio/IMG_1857_42cc1508.jpeg',
    ],
    appearanceTraits: [
      'Sleek brown bob haircut',
      'Smooth porcelain skin',
      'Warm amber eyes',
      'Jointed porcelain doll neck',
      'Warm ivory strapless bustier',
      'Minimalist studio posture',
    ],
    narrativeDossier:
      'Optional example zine doll you can opt into including inside zines. It is not your account profile or personal identity, includes editorial depiction safety controls, and may be deleted at any time.',
    personalityAndVoiceNotes:
      'Editorial art-zine example mannequin for calm, respectful visual storytelling.',
    passport: {
      specimenId: 'spec_doll_001',
      canonicalTitle: 'Mimi_001 Example Zine Doll (Opt-In)',
      description:
        'Optional example reference doll for editorial zine compositions. Subject to depiction safety controls: no NSFW/explicit, violent, harassing, impersonating, or deceptive use. Safe to delete anytime.',
      assetType: 'doll',
      rightsStatus: 'opt_in_example_asset',
      creatorAttribution: 'Optional Example Asset · Mimi Studio',
      usagePermissions: {
        allowAnalysis: true,
        allowImageGeneration: true,
        allowPublication: true,
        allowLikenessUse: false,
        allowProfileAvatar: false,
        friendAccessMode: 'private_only',
      },
      createdAt: Date.now() - 86400000 * 7,
      approvedAttributes: [
        'Opt-in example zine doll',
        'Depiction safety controls active',
        'Deletable anytime',
      ],
    },
    identityConsistencyStrength: 95,
    negativeConstraints: [
      ...MIMI_EXAMPLE_DOLL_SAFETY_RULES,
      'No bright neon cyberpunk colors',
      'No casual sportswear',
    ],
  },
];

export const getDeletedDollIds = (uid?: string | null): string[] => {
  try {
    const key = scopedKey(LOCAL_DELETED_DOLLS_KEY, uid);
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? Array.from(new Set(parsed.filter((id): id is string => typeof id === 'string' && id.length > 0)))
        : [];
    }
    if (uid && uid.startsWith('ghost_') && uid !== 'ghost_user') {
      const legacyRaw = localStorage.getItem(scopedKey(LOCAL_DELETED_DOLLS_KEY, 'ghost_user'));
      if (legacyRaw) {
        const parsed = JSON.parse(legacyRaw);
        return Array.isArray(parsed)
          ? Array.from(new Set(parsed.filter((id): id is string => typeof id === 'string' && id.length > 0)))
          : [];
      }
    }
  } catch {}
  return [];
};

const saveDeletedDollIds = (ids: string[], uid?: string | null): void => {
  const unique = Array.from(new Set(ids.filter(Boolean)));
  safeStorageSet(scopedKey(LOCAL_DELETED_DOLLS_KEY, uid), JSON.stringify(unique));
};

export const DOLL_CABINET_UPDATED_EVENT = 'mimi:dolls-updated';

function compactDollForStorage(doll: DollRecord, aggressive = false): DollRecord {
  const canonical = doll.canonicalPortraitUrl || '';
  const distinctBase =
    !aggressive && doll.baseDollUrl && doll.baseDollUrl !== canonical
      ? doll.baseDollUrl
      : undefined;
  const dedupedRefs = Array.from(
    new Set(
      (doll.additionalReferences || []).filter(
        (ref) =>
          Boolean(ref) &&
          ref !== canonical &&
          ref !== distinctBase &&
          (!aggressive || !ref.startsWith('data:'))
      )
    )
  ).slice(0, aggressive ? 0 : 2);

  // Strip duplicate data URLs from characterMeta (rehydrated from canonicalPortraitUrl/baseDollUrl on read)
  const meta = doll.characterMeta
    ? {
        ...doll.characterMeta,
        baseImageUrl:
          doll.characterMeta.baseImageUrl?.startsWith('data:')
            ? ''
            : doll.characterMeta.baseImageUrl,
        codeImageUrl:
          doll.characterMeta.codeImageUrl?.startsWith('data:')
            ? ''
            : doll.characterMeta.codeImageUrl,
        profileImageUrl:
          doll.characterMeta.profileImageUrl?.startsWith('data:')
            ? ''
            : doll.characterMeta.profileImageUrl,
        userPhotoUrl:
          doll.characterMeta.userPhotoUrl &&
          !doll.characterMeta.userPhotoUrl.startsWith('data:') &&
          !aggressive
            ? doll.characterMeta.userPhotoUrl
            : undefined,
      }
    : undefined;

  return {
    ...doll,
    baseDollUrl: distinctBase,
    additionalReferences: dedupedRefs,
    characterMeta: meta,
  };
}

function hydrateDollFromStorage(doll: DollRecord): DollRecord {
  if (!doll.characterMeta) return doll;
  const canonical = doll.canonicalPortraitUrl || '';
  const base = doll.baseDollUrl || canonical;
  return {
    ...doll,
    characterMeta: {
      ...doll.characterMeta,
      baseImageUrl: doll.characterMeta.baseImageUrl || base,
      codeImageUrl: doll.characterMeta.codeImageUrl || canonical,
      profileImageUrl: doll.characterMeta.profileImageUrl || canonical,
    },
  };
}

export const getLocalDolls = (uid?: string | null): DollRecord[] => {
  const deletedSet = new Set(getDeletedDollIds(uid));
  const filterDeleted = (list: DollRecord[]) =>
    deletedSet.size > 0 ? list.filter((d) => d && !deletedSet.has(d.id)) : list;

  try {
    const key = scopedKey(LOCAL_DOLLS_KEY, uid);
    const raw = localStorage.getItem(key);
    if (raw) {
      const list = readMemoizedList<DollRecord>(key, raw, (rawStr) => {
        const parsed = JSON.parse(rawStr);
        return Array.isArray(parsed) ? parsed.map(hydrateDollFromStorage) : SEED_DOLLS;
      });
      return filterDeleted(list);
    }
    // Seamless fallback if a Ghost Mode user previously saved dolls under the generic ghost_user key
    if (uid && uid.startsWith('ghost_') && uid !== 'ghost_user') {
      const legacyKey = scopedKey(LOCAL_DOLLS_KEY, 'ghost_user');
      const legacyGhostRaw = localStorage.getItem(legacyKey);
      if (legacyGhostRaw) {
        const list = readMemoizedList<DollRecord>(legacyKey, legacyGhostRaw, (rawStr) => {
          const parsed = JSON.parse(rawStr);
          return Array.isArray(parsed) ? parsed.map(hydrateDollFromStorage) : SEED_DOLLS;
        });
        return filterDeleted(list);
      }
    }
  } catch {}
  return filterDeleted(SEED_DOLLS);
};

export const deleteLocalDoll = (
  dollId: string,
  uid?: string | null,
  options?: { emitEvent?: boolean; emitMutation?: boolean }
): DollRecord[] => {
  const current = getLocalDolls(uid);
  const next = current.filter((d) => d.id !== dollId);
  const deletedIds = getDeletedDollIds(uid);
  if (!deletedIds.includes(dollId)) {
    saveDeletedDollIds([...deletedIds, dollId], uid);
  }
  const key = scopedKey(LOCAL_DOLLS_KEY, uid);
  const serialized = JSON.stringify(next.map((d) => compactDollForStorage(d, false)));
  safeStorageSet(key, serialized);

  const shouldEmitEvent = options?.emitEvent !== false;
  const shouldEmitMutation = options?.emitMutation !== false;
  if (shouldEmitMutation) emitLocalArchiveMutated('dolls', uid);
  if (shouldEmitEvent && typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(DOLL_CABINET_UPDATED_EVENT, { detail: { uid, deletedDollId: dollId } })
    );
  }
  return next;
};

export const restoreMimiExampleDoll = (
  uid?: string | null,
  options?: { emitEvent?: boolean; emitMutation?: boolean }
): DollRecord[] => {
  const deletedIds = getDeletedDollIds(uid).filter((id) => id !== MIMI_EXAMPLE_DOLL_ID);
  saveDeletedDollIds(deletedIds, uid);
  const current = getLocalDolls(uid);
  const exampleDoll = {
    ...SEED_DOLLS[0],
    ownerId: uid || 'ghost_user',
    updatedAt: Date.now(),
  };
  const next = current.some((d) => d.id === MIMI_EXAMPLE_DOLL_ID)
    ? current
    : [...current, exampleDoll];
  return saveLocalDolls(next, uid, options);
};

export const saveLocalDollWithResult = (
  doll: DollRecord,
  uid?: string | null,
  options?: { emitEvent?: boolean; emitMutation?: boolean }
): { dolls: DollRecord[]; writeResult: StorageWriteResult } => {
  const existing = getLocalDolls(uid);
  const compactedNew = compactDollForStorage(doll, false);
  const updated = [compactedNew, ...existing.filter((d) => d.id !== doll.id)];
  const key = scopedKey(LOCAL_DOLLS_KEY, uid);
  const serialized = JSON.stringify(updated);
  const shouldEmitEvent = options?.emitEvent !== false;
  const shouldEmitMutation = options?.emitMutation !== false;

  let existingRaw: string | null = null;
  try {
    existingRaw = localStorage.getItem(key);
  } catch {
    existingRaw = null;
  }
  if (existingRaw === serialized) {
    return {
      dolls: updated,
      writeResult: {
        ok: true,
        key,
        byteLength: serialized.length,
        previousRetained: false,
      },
    };
  }

  let writeResult = safeStorageSet(key, serialized);

  // If browser storage quota is tight, compact duplicate image blobs on older entries and retry
  if (!writeResult.ok && writeResult.error?.reason === 'quota_exceeded') {
    const trimmed = [
      compactDollForStorage(doll, true),
      ...existing
        .filter((d) => d.id !== doll.id)
        .slice(0, 12)
        .map((d) => compactDollForStorage(d, true)),
    ];
    writeResult = safeStorageSet(key, JSON.stringify(trimmed));
    if (writeResult.ok) {
      if (shouldEmitMutation) emitLocalArchiveMutated('dolls', uid);
      if (shouldEmitEvent && typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent(DOLL_CABINET_UPDATED_EVENT, { detail: { uid, dollId: doll.id } })
        );
      }
      return { dolls: trimmed, writeResult };
    }
  }

  if (writeResult.ok) {
    if (shouldEmitMutation) emitLocalArchiveMutated('dolls', uid);
    if (shouldEmitEvent && typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(DOLL_CABINET_UPDATED_EVENT, { detail: { uid, dollId: doll.id } })
      );
    }
  }

  return { dolls: writeResult.ok ? updated : existing, writeResult };
};

export const saveLocalDolls = (
  dolls: DollRecord[],
  uid?: string | null,
  options?: { emitEvent?: boolean; emitMutation?: boolean }
): DollRecord[] => {
  const compacted = dolls.map((d) => compactDollForStorage(d, false));
  const key = scopedKey(LOCAL_DOLLS_KEY, uid);
  const serialized = JSON.stringify(compacted);
  const shouldEmitEvent = options?.emitEvent !== false;
  const shouldEmitMutation = options?.emitMutation !== false;

  let existingRaw: string | null = null;
  try {
    existingRaw = localStorage.getItem(key);
  } catch {
    existingRaw = null;
  }
  if (existingRaw === serialized) {
    return getLocalDolls(uid);
  }

  let writeResult = safeStorageSet(key, serialized);
  if (!writeResult.ok && writeResult.error?.reason === 'quota_exceeded') {
    const aggressive = dolls.slice(0, 12).map((d) => compactDollForStorage(d, true));
    const aggressiveJson = JSON.stringify(aggressive);
    if (existingRaw === aggressiveJson) {
      return getLocalDolls(uid);
    }
    writeResult = safeStorageSet(key, aggressiveJson);
  }
  if (writeResult.ok) {
    if (shouldEmitMutation) emitLocalArchiveMutated('dolls', uid);
    if (shouldEmitEvent && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(DOLL_CABINET_UPDATED_EVENT, { detail: { uid } }));
    }
  }
  return getLocalDolls(uid);
};

export const saveLocalDoll = (
  doll: DollRecord,
  uid?: string | null
): DollRecord[] => {
  return saveLocalDollWithResult(doll, uid).dolls;
};

export const getDollById = (
  id: string,
  uid?: string | null
): DollRecord | null => {
  const dolls = getLocalDolls(uid);
  return dolls.find((d) => d.id === id) || null;
};

// -------------------------------------------------------------
// THE AESTHETIC DOSSIER: LIVING TASTE IDENTITY SYSTEM (SPEC SEC 13)
// -------------------------------------------------------------
const LOCAL_DOSSIER_KEY = 'mimi_local_aesthetic_dossier_v1';
const LOCAL_DOSSIER_SNAPSHOTS_KEY = 'mimi_local_aesthetic_dossier_snapshots_v1';

export const buildDefaultAestheticDossier = (
  uid: string = 'ghost_user'
): AestheticDossierRecord => {
  return {
    id: `dossier_${uid}`,
    ownerId: uid,
    version: 1,
    versionLabel: 'v1.0 (Initial Calibration)',
    updatedAt: Date.now(),
    portraitUrl: '',
    portraitSource: 'monogram',
    statement:
      'An unhurried aesthetic synthesis balancing monastic architectural rationalism, tactile limestone/travertine materiality, and cinematic French Left-Bank melancholy.',
    dimensions: {
      formal: {
        palette: [
          { hex: '#1C1917', name: 'Noir Ink', role: 'Primary typography & boundary line' },
          { hex: '#F9F7F2', name: 'Travertine Paper', role: 'Background surface substrate' },
          { hex: '#109E6C', name: 'Verdigris Emerald', role: 'Sovereign accent & anchor indicator' },
          { hex: '#44403E', name: 'Charcoal Slate', role: 'Secondary body copy' },
          { hex: '#A8A29E', name: 'Raw Linen', role: 'Subtle framing & grid rules' },
          { hex: '#D8D3CA', name: 'Limestone Bone', role: 'Secondary panel fill' },
        ],
        textures: [
          'Honed Roman travertine',
          'Uncoated cotton rag 300gsm',
          'Frosted leaded glass',
          '35mm silver halide gelatin grain',
          'Raw washed linen',
        ],
        composition: {
          rule: 'Asymmetric 3:4 medium-format grid with generous architectural gutters',
          ratio: '60% visual plate / 40% indexical typography',
          typography: 'Editorial serif headlines paired with monospaced catalog accession codes',
        },
        contrast: 82,
        warmth: 58,
        saturation: 28,
      },
      atmospheric: {
        temperature: 'cool',
        tension: 65,
        theatricality: 48,
        softness: 38,
        keywords: [
          'Architectural quietude',
          'Subtle ceremonial tension',
          'Controlled melancholy',
          'Clinical intimacy',
          'Monastic poise',
        ],
      },
      cultural: {
        lineages: [
          {
            name: 'Italian Rationalism',
            attribution: 'Adalberto Libera & Carlo Scarpa',
            era: '1930s–1970s',
            whyItMatters: 'Disciplined planar stone joints, silent apertures, and tactile craft.',
          },
          {
            name: 'Left Bank Cinema',
            attribution: 'Chris Marker & Alain Resnais',
            era: '1960s',
            whyItMatters: 'Photo-roman stillness, poetic narrative voiceover, and memory architecture.',
          },
          {
            name: 'Swiss Grid Modernism',
            attribution: 'Josef Müller-Brockmann & Armin Hofmann',
            era: '1950s–1960s',
            whyItMatters: 'Mathematical typographic rigor that elevates image whitespace.',
          },
          {
            name: 'Mingei Craft Philosophy',
            attribution: 'Soetsu Yanagi',
            era: 'Early 20th c.',
            whyItMatters: 'Honesty of everyday materials, hand-finished paper, and impermanent beauty.',
          },
        ],
        cinemaMusicCitations: [
          'La Jetée (1962, Chris Marker)',
          'Hiroshima Mon Amour (1959, Alain Resnais)',
          'Brian Eno: Music for Airports',
          'Grouper: Ruins / The Man Who Died in His Boat',
          'Arvo Pärt: Tabula Rasa',
        ],
      },
      symbolic: {
        motifs: [
          {
            motif: 'Travertine threshold',
            significance: 'Demarcation between interior contemplation and public exhibition.',
            count: 14,
            status: 'approved',
          },
          {
            motif: 'Frosted leaded glass partition',
            significance: 'Controlled translucency, clinical distance, and veiled revelation.',
            count: 9,
            status: 'approved',
          },
          {
            motif: 'Silver gelatin test strip',
            significance: 'Process over finished spectacle; darkroom ritual and calibration.',
            count: 12,
            status: 'approved',
          },
          {
            motif: 'Black grosgrain ribbon bookmark',
            significance: 'Archival index, quiet page turn, and tactile bookmarking.',
            count: 6,
            status: 'exploring',
          },
        ],
        metaphors: [
          'The archive as a cathedral of quiet decisions',
          'Taste as an immune system protecting intuition from algorithmic erosion',
          'The zine as an architectural room constructed from folded paper',
        ],
      },
    },
    dialectics: [
      {
        id: 'dia_1',
        poleA: 'Monastic Austerity',
        poleB: 'Baroque Theatricality',
        balance: 42,
        notes:
          'Stripped ascetic surfaces and raw stone, punctuated by dramatic cinematic proscenium lighting and deep shadows.',
        status: 'active',
      },
      {
        id: 'dia_2',
        poleA: 'Clinical Forensic Precision',
        poleB: 'Romantic Melancholy',
        balance: 55,
        notes:
          'Rigid accession numbers, catalog stamps, and measured coordinates paired with tender, poetic diary entries.',
        status: 'active',
      },
      {
        id: 'dia_3',
        poleA: 'Tactile Physical Craft (Paper/Travertine)',
        poleB: 'Computational Intelligence',
        balance: 50,
        notes:
          'Material honesty and analog print fidelity orchestrated through real-time AI and high-precision spatial layouts.',
        status: 'emergent',
      },
    ],
    boundaries: [
      {
        id: 'bnd_1',
        category: 'strict_exclusion',
        rule: 'No glossy cyberpunk neon, oversaturated magenta, or electric cyan glows.',
        rationale: 'Erodes meditative architectural gravity and creates visual fatigue.',
        createdAt: Date.now() - 86400000 * 6,
      },
      {
        id: 'bnd_2',
        category: 'not_me',
        rule: 'Brutalist concrete architecture is fascinating to study, but NOT part of my personal creative identity.',
        rationale:
          'Crucial distinction: Mimi separates what I find interesting from what I identify with.',
        createdAt: Date.now() - 86400000 * 5,
      },
      {
        id: 'bnd_3',
        category: 'project_only',
        rule: 'Late-70s disco typography and metallic chrome foil permitted solely inside the Salon nocturnal companion issue.',
        rationale: 'Sandbox rule: keep project-specific experiments from polluting core identity DNA.',
        createdAt: Date.now() - 86400000 * 4,
      },
      {
        id: 'bnd_4',
        category: 'core_identity',
        rule: 'Quiet serif headlines set in classical Roman proportions with lowercase italic subheads.',
        rationale: 'Uncompromised signature typographic cadence across all editions.',
        createdAt: Date.now() - 86400000 * 3,
      },
    ],
    provenanceLinks: [
      {
        sourceId: 'specimen_travertine_01',
        title: 'Honed Roman Travertine Slab',
        type: 'specimen',
        intent: 'identity',
        note: 'Primary physical materiality reference for background textures.',
      },
      {
        sourceId: 'pocket_marker_still',
        title: 'La Jetée 35mm Frame Capture',
        type: 'pocket_item',
        intent: 'interest',
        note: 'Studied for photo-roman pacing and memory montage, without copying likeness.',
      },
      {
        sourceId: 'anchor_italian_rationalism',
        title: 'Italian Rationalist Facades',
        type: 'anchor',
        intent: 'project',
        note: 'Applied to Issue 01 Limestone spatial compositions.',
      },
      {
        sourceId: 'zine_limestone_seed',
        title: 'mimi.you Vol. 01: Limestone & Silence',
        type: 'zine',
        intent: 'identity',
        note: 'The benchmark publication establishing the tone and visual vocabulary.',
      },
    ],
    reusableDirectives: [
      {
        id: 'dir_1',
        title: 'Mimi Living Editorial System Prompt Block',
        medium: 'editorial',
        promptBlock:
          'STYLE DIRECTIVE: Architectural quietude, honed travertine backgrounds (#F9F7F2), noir ink typography (#1C1917), subtle verdigris accents (#109E6C). Medium-format 3:4 aspect ratio. Asymmetrical grid with generous gutters. Voice is chic, measured, museum-grade, avoiding hyperbole.',
      },
      {
        id: 'dir_2',
        title: 'Tactile Medium Format Photographic Treatment',
        medium: 'image',
        promptBlock:
          '35mm silver halide medium-format photograph, soft directional daylight through frosted glass, muted natural chromatic palette, subtle travertine texture, cinematic still from an archival art film, no artificial saturation.',
      },
      {
        id: 'dir_3',
        title: 'Architectural Exhibition Treatment',
        medium: 'spatial',
        promptBlock:
          'Museum gallery installation view, honed limestone plinth, recessed natural diffuse skylight, uncrowded exhibition space, quiet contemplative stillness, archival catalog layout.',
      },
    ],
    notes: 'Living dossier automatically synchronized with approved decisions across Mimi chambers.',
  };
};

export const getLocalDossier = (
  uid: string = 'ghost_user'
): AestheticDossierRecord => {
  try {
    const raw = localStorage.getItem(scopedKey(LOCAL_DOSSIER_KEY, uid));
    if (!raw) {
      const def = buildDefaultAestheticDossier(uid);
      safeStorageSet(scopedKey(LOCAL_DOSSIER_KEY, uid), JSON.stringify(def));
      return def;
    }
    const parsed = JSON.parse(raw);
    return parsed?.dimensions ? parsed : buildDefaultAestheticDossier(uid);
  } catch {
    return buildDefaultAestheticDossier(uid);
  }
};

export const saveLocalDossier = (
  dossier: AestheticDossierRecord,
  uid: string = 'ghost_user',
  options?: { preserveTimestamp?: boolean }
): AestheticDossierRecord => {
  const updated: AestheticDossierRecord = {
    ...dossier,
    updatedAt: options?.preserveTimestamp ? dossier.updatedAt || Date.now() : Date.now(),
  };
  safeStorageSet(scopedKey(LOCAL_DOSSIER_KEY, uid), JSON.stringify(updated));
  emitLocalArchiveMutated('dossier', uid);
  return updated;
};

export const getLocalDossierSnapshots = (
  uid: string = 'ghost_user'
): AestheticDossierRecord[] => {
  try {
    const raw = localStorage.getItem(scopedKey(LOCAL_DOSSIER_SNAPSHOTS_KEY, uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const saveLocalDossierSnapshots = (
  snapshots: AestheticDossierRecord[],
  uid: string = 'ghost_user'
): AestheticDossierRecord[] => {
  const trimmed = snapshots.slice(0, 15);
  safeStorageSet(scopedKey(LOCAL_DOSSIER_SNAPSHOTS_KEY, uid), JSON.stringify(trimmed));
  emitLocalArchiveMutated('dossier', uid);
  return trimmed;
};

export const saveLocalDossierSnapshot = (
  dossier: AestheticDossierRecord,
  uid: string = 'ghost_user',
  snapshotLabel?: string
): AestheticDossierRecord[] => {
  const existing = getLocalDossierSnapshots(uid);
  const nextVersion = existing.length + 2;
  const snapshot: AestheticDossierRecord = {
    ...dossier,
    version: nextVersion,
    versionLabel: snapshotLabel || `v${nextVersion}.0 (${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })})`,
    updatedAt: Date.now(),
  };
  return saveLocalDossierSnapshots([snapshot, ...existing], uid);
};

export function serializeReferencePayload(item: ReferenceMediaItem) {
  return {
    ...item,
    serializedAt: Date.now(),
  };
}

export function hydrateReferenceTokens(draftMedia: any[]): ReferenceMediaItem[] {
  if (!Array.isArray(draftMedia)) return [];
  return draftMedia.map((m) => ({
    id: m.id || `ref_${Date.now()}`,
    type: m.type || 'url_reference',
    url: m.url || '',
    title: m.title || 'Unverified Reference Placeholder',
    description: m.description,
    thumbnailUrl: m.thumbnailUrl,
    domain: m.domain || 'reference',
    dateAdded: m.dateAdded || new Date().toISOString(),
    provenanceKind:
      m.provenanceKind === 'verified' && m.verifiedRemote === true
        ? 'verified'
        : m.provenanceKind === 'url_derived'
        ? 'url_derived'
        : 'placeholder',
    metadataStatus: m.metadataStatus || 'placeholder_fallback',
    thumbnailStatus: m.thumbnailStatus || 'none_unverified',
    verifiedRemote: m.verifiedRemote === true,
    provenanceNote: m.provenanceNote,
  }));
}

// -------------------------------------------------------------
// ACCOUNT TASTE RECONCILIATION ENGINE (LIVE MULTI-CHAMBER SYNC)
// -------------------------------------------------------------

export const getLocalWardrobeItems = (uid?: string): WardrobeItem[] => {
  const defaults = buildDefaultWardrobeItems();
  try {
    const accountId = uid || getLocalProfile()?.uid;
    const raw = accountId ? localStorage.getItem(`mimi_collection_v1_${encodeURIComponent(accountId)}_wardrobe`) || (localStorage.getItem('mimi_legacy_owner_v1_wardrobe') === accountId ? localStorage.getItem('mimi_wardrobe_items') : null) : localStorage.getItem('mimi_wardrobe_items');
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : defaults;
  } catch {
    return defaults;
  }
};

export const saveWardrobeItemsLocally = (
  items: WardrobeItem[]
): StorageWriteResult => {
  return safeStorageSet('mimi_wardrobe_items', JSON.stringify(items));
};

export const getLocalWardrobeCapsules = (uid?: string): WardrobeCapsule[] => {
  const defaults = buildDefaultWardrobeCapsules();
  try {
    const accountId = uid || getLocalProfile()?.uid;
    const raw = accountId ? localStorage.getItem(`mimi_collection_v1_${encodeURIComponent(accountId)}_capsules`) || (localStorage.getItem('mimi_legacy_owner_v1_capsules') === accountId ? localStorage.getItem('mimi_wardrobe_capsules') : null) : localStorage.getItem('mimi_wardrobe_capsules');
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : defaults;
  } catch {
    return defaults;
  }
};

export const saveWardrobeCapsulesLocally = (
  capsules: WardrobeCapsule[]
): StorageWriteResult => {
  return safeStorageSet('mimi_wardrobe_capsules', JSON.stringify(capsules));
};

export const getLocalSavedEdits = (uid: string = 'ghost_user'): EditReport[] => {
  try {
    const raw =
      localStorage.getItem(`mimi_saved_edits_v1_${uid}`) ||
      (uid === 'ghost_user' ? localStorage.getItem('mimi_saved_edits_v1_ghost_user') : null);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export function computeNodeWeightBreakdown(
  node: TasteNode,
  edges: TasteEdge[],
  dossier?: AestheticDossierRecord | null
): TasteWeightBreakdown {
  const isRejected =
    node.nodeType === 'rejected_characteristic' || node.approvalState === 'rejected';
  const explicitApproval = isRejected
    ? 0
    : node.approvalState === 'applied'
    ? 40
    : node.approvalState === 'approved'
    ? 36
    : node.approvalState === 'proposed'
    ? 16
    : 24;

  const connectedCount = edges.filter(
    (e) => e.sourceNodeId === node.id || e.targetNodeId === node.id
  ).length;
  const crossChamberRecurrence = Math.min(
    35,
    12 + connectedCount * 6 + (node.source === 'user_stated' ? 5 : 0)
  );

  let dossierAlignment = 15;
  if (dossier) {
    const labelLower = (node.label || '').toLowerCase();
    const matchesMotif = dossier.dimensions.symbolic.motifs.some((m) =>
      labelLower.includes(m.motif.toLowerCase().slice(0, 6))
    );
    const matchesLineage = dossier.dimensions.cultural.lineages.some((l) =>
      labelLower.includes(l.name.toLowerCase().slice(0, 6))
    );
    const matchesTexture = dossier.dimensions.formal.textures.some((t) =>
      labelLower.includes(t.toLowerCase().slice(0, 6))
    );
    if (matchesMotif || matchesLineage || matchesTexture) {
      dossierAlignment = 24;
    } else if (node.semanticRing === 'core') {
      dossierAlignment = 25;
    } else if (node.semanticRing === 'artifacts') {
      dossierAlignment = 20;
    }
  }

  const total = isRejected
    ? 0
    : Math.min(100, explicitApproval + crossChamberRecurrence + dossierAlignment);

  return {
    explicitApproval,
    crossChamberRecurrence,
    dossierAlignment,
    total,
  };
}

export function reconcileAccountTasteGraph(
  uid: string = 'ghost_user',
  profile?: UserProfile | null
): { nodes: TasteNode[]; edges: TasteEdge[] } {
  const existing = getLocalTasteGraph(uid);
  const dossier = getLocalDossier(uid);
  const dolls = getLocalDolls(uid);
  const zines = getLocalZines(uid);
  const savedEdits = getLocalSavedEdits(uid);
  const garments = getLocalWardrobeItems(uid);
  const capsules = getLocalWardrobeCapsules(uid);
  const specimens = getLocalSpecimens(uid);
  const anchors = getLocalAnchors(uid);
  const scryFindings = getLocalScryFindings(uid);
  const recipes = getLocalTreatmentRecipes(uid);

  const now = Date.now();
  const nodeMap = new Map<string, TasteNode>();
  existing.nodes.forEach((n) => {
    const isRejected =
      n.nodeType === 'rejected_characteristic' || n.approvalState === 'rejected';
    const semanticRing = isRejected
      ? 'boundary'
      : n.semanticRing ||
        (n.nodeType === 'approved_style' || n.nodeType === 'archetype'
          ? 'core'
          : n.nodeType === 'zine' || n.nodeType === 'saved_asset' || n.nodeType === 'plate'
          ? 'artifacts'
          : 'references');
    nodeMap.set(n.id, { ...n, ownerId: uid, semanticRing });
  });

  const edgeMap = new Map<string, TasteEdge>();
  existing.edges.forEach((e) => edgeMap.set(e.id, { ...e, ownerId: uid }));

  const upsertAccountNode = (node: TasteNode) => {
    const prev = nodeMap.get(node.id);
    if (prev) {
      // Always honor explicit user approval/rejection decisions
      nodeMap.set(node.id, {
        ...node,
        ...prev,
        thumbnailUrl: prev.thumbnailUrl || node.thumbnailUrl,
        sourceChamber: prev.sourceChamber || node.sourceChamber,
        accessionCode: prev.accessionCode || node.accessionCode,
        semanticRing:
          prev.nodeType === 'rejected_characteristic' || prev.approvalState === 'rejected'
            ? 'boundary'
            : prev.semanticRing || node.semanticRing,
      });
    } else {
      nodeMap.set(node.id, node);
    }
  };

  const upsertAccountEdge = (edge: TasteEdge) => {
    const key = `${edge.sourceNodeId}__${edge.targetNodeId}__${edge.relation}`;
    const alreadyExists = Array.from(edgeMap.values()).some(
      (e) =>
        (e.sourceNodeId === edge.sourceNodeId &&
          e.targetNodeId === edge.targetNodeId) ||
        e.id === edge.id ||
        e.id === key
    );
    if (!alreadyExists) {
      edgeMap.set(edge.id || key, edge);
    }
  };

  const rootStyleId = 'node_style_porcelain';

  // 1. Identity Vault, Tailor Frequency & Celestial Profile -> Core Ring
  const primaryDoll = dolls[0];
  if (primaryDoll) {
    const dollNodeId = `node_identity_${primaryDoll.id}`;
    upsertAccountNode({
      id: dollNodeId,
      ownerId: uid,
      createdAt: primaryDoll.createdAt || now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'approved',
      visibility: 'private',
      nodeType: 'archetype',
      label: primaryDoll.name,
      subtitle: 'Identity Vault Sovereign Avatar',
      description:
        primaryDoll.narrativeDossier ||
        primaryDoll.appearanceTraits.slice(0, 4).join(' · '),
      colorHex: '#109E6C',
      provenanceNote: `Synced from Identity Vault (${primaryDoll.passport?.canonicalTitle || 'Passport 001'}).`,
      linkedEntityId: primaryDoll.id,
      thumbnailUrl: primaryDoll.canonicalPortraitUrl,
      sourceChamber: 'identity',
      accessionCode: primaryDoll.starTag || 'VAULT.001',
      semanticRing: 'core',
      weight: 10,
    });
    upsertAccountEdge({
      id: `edge_core_${dollNodeId}`,
      ownerId: uid,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      approvalState: 'approved',
      visibility: 'private',
      sourceNodeId: dollNodeId,
      targetNodeId: rootStyleId,
      relation: 'approved_by',
      rationale: 'Primary Identity Vault avatar anchors core aesthetic posture.',
    });
  }

  if (
    profile?.celestialProfile &&
    profile.celestialProfile.enabled === true &&
    profile.celestialProfile.isUserAuthorized !== false &&
    Boolean(profile.celestialProfile.sunSign?.trim())
  ) {
    const cel = profile.celestialProfile;
    const celNodeId = 'node_celestial_signature';
    const elementSuffix = cel.elementalBalance?.dominantElement
      ? ` · ${cel.elementalBalance.dominantElement} Correspondence`
      : '';
    upsertAccountNode({
      id: celNodeId,
      ownerId: uid,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'approved',
      visibility: 'private',
      nodeType: 'archetype',
      label: `${cel.sunSign} Sun${elementSuffix}`,
      subtitle: 'Celestial Calibration',
      description:
        cel.elementalBalance?.temperamentSummary ||
        `Symbolic correspondence calibrated for ${cel.sunSign} (${cel.influenceStrength || 'Subtle'} influence).`,
      colorHex: '#0D7A53',
      provenanceNote: 'Synced from UserProfile Celestial Calibration.',
      sourceChamber: 'tailor',
      accessionCode: `CEL.${cel.sunSign.slice(0, 3).toUpperCase()}`,
      semanticRing: 'core',
      weight: 8,
    });
    upsertAccountEdge({
      id: `edge_cel_${celNodeId}`,
      ownerId: uid,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      approvalState: 'approved',
      visibility: 'private',
      sourceNodeId: celNodeId,
      targetNodeId: rootStyleId,
      relation: 'influences',
      rationale: 'Celestial elemental bias modulates atmospheric temperature.',
    });
  }

  // 2. Published Zines, Continuum Issues & Saved Edits -> Artifacts Ring
  zines.slice(0, 4).forEach((z, idx) => {
    const zNodeId =
      z.id === 'zine_seed_velvet_gag_01'
        ? 'node_zine_velvet'
        : z.id === 'zine_seed_limestone_01'
        ? 'node_zine_static'
        : `node_zine_${z.id}`;
    const coverThumb =
      z.coverImageUrl ||
      z.content?.coverMediaUrl ||
      z.content?.pages?.[0]?.originalMediaUrl;
    upsertAccountNode({
      id: zNodeId,
      ownerId: uid,
      createdAt: z.timestamp || now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'applied',
      visibility: 'private',
      nodeType: 'zine',
      label: z.title,
      subtitle: `${z.tone} Edition · ${z.lifecycleState || 'published'}`,
      description:
        z.content?.oracular_mirror ||
        z.content?.structuralConclusion ||
        'Published Continuum monograph issue.',
      colorHex: '#141413',
      provenanceNote: `Published in Continuum & Stands (${z.content?.pages?.length || 3} spreads).`,
      linkedEntityId: z.id,
      thumbnailUrl: coverThumb,
      sourceChamber: 'zine',
      accessionCode: `ZINE.0${idx + 1}`,
      semanticRing: 'artifacts',
      weight: 9,
    });
    upsertAccountEdge({
      id: `edge_zine_style_${zNodeId}`,
      ownerId: uid,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      approvalState: 'approved',
      visibility: 'private',
      sourceNodeId: zNodeId,
      targetNodeId: rootStyleId,
      relation: 'derived_from',
      rationale: `Issue "${z.title}" applies approved editorial DNA.`,
    });

    // Reconcile structured Tombstone materials, Archetype Identity, and Semiotic Lexicon into Taste Graph
    const signals = extractZineSemanticSignals(z);
    const toSlug = (val: string) =>
      val
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 32);

    signals.materials.slice(0, 2).forEach((material) => {
      const slug = toSlug(material);
      if (!slug) return;
      const matNodeId = `node_tombstone_mat_${slug}`;
      upsertAccountNode({
        id: matNodeId,
        ownerId: uid,
        createdAt: z.timestamp || now,
        updatedAt: now,
        schemaVersion: 1,
        source: 'model_inferred',
        approvalState: 'approved',
        visibility: 'private',
        nodeType: 'color_material',
        label: material,
        subtitle: `Tombstone Material · ${signals.temporalRange || z.title}`,
        description: `Material lineage extracted from "${z.title}" tombstone${signals.source ? ` (${signals.source})` : ''}.`,
        colorHex: '#0D7A53',
        provenanceNote: `Extracted from Zine Tombstone (${z.title}).`,
        linkedEntityId: z.id,
        sourceChamber: 'zine',
        accessionCode: `MAT.${slug.slice(0, 4).toUpperCase()}`,
        semanticRing: 'references',
        weight: 6,
      });
      upsertAccountEdge({
        id: `edge_${zNodeId}_${matNodeId}`,
        ownerId: uid,
        createdAt: now,
        updatedAt: now,
        schemaVersion: 1,
        approvalState: 'approved',
        visibility: 'private',
        sourceNodeId: zNodeId,
        targetNodeId: matNodeId,
        relation: 'derived_from',
        rationale: `Issue "${z.title}" records "${material}" in its archival tombstone.`,
      });
    });

    if (signals.archetypeIdentity) {
      const archSlug = toSlug(signals.archetypeIdentity);
      if (archSlug) {
        const archNodeId = `node_archetype_${archSlug}`;
        upsertAccountNode({
          id: archNodeId,
          ownerId: uid,
          createdAt: z.timestamp || now,
          updatedAt: now,
          schemaVersion: 1,
          source: 'model_inferred',
          approvalState: 'approved',
          visibility: 'private',
          nodeType: 'archetype',
          label: signals.archetypeIdentity,
          subtitle: 'Zine Archetype Identity',
          description: `Archetype anchored in "${z.title}".`,
          colorHex: '#109E6C',
          provenanceNote: `Extracted from Zine Archetype Index (${z.title}).`,
          linkedEntityId: z.id,
          sourceChamber: 'zine',
          accessionCode: `ARCH.${archSlug.slice(0, 4).toUpperCase()}`,
          semanticRing: 'core',
          weight: 7,
        });
        upsertAccountEdge({
          id: `edge_${zNodeId}_${archNodeId}`,
          ownerId: uid,
          createdAt: now,
          updatedAt: now,
          schemaVersion: 1,
          approvalState: 'approved',
          visibility: 'private',
          sourceNodeId: zNodeId,
          targetNodeId: archNodeId,
          relation: 'supports',
          rationale: `Issue "${z.title}" expresses the "${signals.archetypeIdentity}" archetype.`,
        });
      }
    }

    const firstLexicon = signals.semioticLexiconTerms[0];
    if (firstLexicon && firstLexicon.length <= 42) {
      const lexSlug = toSlug(firstLexicon);
      if (lexSlug) {
        const lexNodeId = `node_lexicon_${lexSlug}`;
        upsertAccountNode({
          id: lexNodeId,
          ownerId: uid,
          createdAt: z.timestamp || now,
          updatedAt: now,
          schemaVersion: 1,
          source: 'model_inferred',
          approvalState: 'approved',
          visibility: 'private',
          nodeType: 'motif',
          label: firstLexicon,
          subtitle: 'Semiotic Lexicon Term',
          description: `Semiotic touchpoint term surfaced in "${z.title}".`,
          colorHex: '#6D3FA6',
          provenanceNote: `Extracted from Semiotic Touchpoints (${z.title}).`,
          linkedEntityId: z.id,
          sourceChamber: 'zine',
          accessionCode: `LEX.${lexSlug.slice(0, 4).toUpperCase()}`,
          semanticRing: 'references',
          weight: 6,
        });
        upsertAccountEdge({
          id: `edge_${zNodeId}_${lexNodeId}`,
          ownerId: uid,
          createdAt: now,
          updatedAt: now,
          schemaVersion: 1,
          approvalState: 'approved',
          visibility: 'private',
          sourceNodeId: zNodeId,
          targetNodeId: lexNodeId,
          relation: 'supports',
          rationale: `Issue "${z.title}" defines semiotic term "${firstLexicon}".`,
        });
      }
    }
  });

  savedEdits.slice(0, 3).forEach((edit, idx) => {
    const editNodeId = `node_edit_${edit.id}`;
    const thumb = edit.productMentions?.[0]?.imageUrl;
    upsertAccountNode({
      id: editNodeId,
      ownerId: uid,
      createdAt: Date.parse(edit.updatedAt) || now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'applied',
      visibility: 'private',
      nodeType: 'zine',
      label: edit.title,
      subtitle: `The Edit Monograph · v${edit.version}`,
      description: edit.editorialThesis,
      colorHex: '#109E6C',
      provenanceNote: `Saved in The Edit ledger (${edit.productMentions.length} pieces analyzed).`,
      linkedEntityId: edit.id,
      thumbnailUrl: thumb,
      sourceChamber: 'edit',
      accessionCode: `EDIT.0${idx + 1}`,
      semanticRing: 'artifacts',
      weight: 9,
    });
    upsertAccountEdge({
      id: `edge_edit_${editNodeId}`,
      ownerId: uid,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      approvalState: 'approved',
      visibility: 'private',
      sourceNodeId: editNodeId,
      targetNodeId: rootStyleId,
      relation: 'supports',
      rationale: 'Published Edit monograph synthesizes wardrobe and archive evidence.',
    });
  });

  // 3. Wardrobe Garments, Saved Looks & Pocket Specimens -> Artifacts Ring
  const prioritizedGarments = [...garments]
    .sort((a, b) => (b.wearCount || 0) - (a.wearCount || 0))
    .slice(0, 3);
  prioritizedGarments.forEach((g) => {
    const gNodeId = `node_wardrobe_${g.id}`;
    upsertAccountNode({
      id: gNodeId,
      ownerId: uid,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'approved',
      visibility: 'private',
      nodeType: 'saved_asset',
      label: `${g.brandOrMaker} — ${g.title}`,
      subtitle: `Wardrobe · ${g.category} (${g.wearCount || 0} wears)`,
      description: `${g.fiber || g.materials} · ${g.silhouette}. ${g.stylingNotes || g.provenance || ''}`.trim(),
      colorHex: '#0D7A53',
      provenanceNote: `Catalogued in Wardrobe (${g.starTag || g.id}).`,
      linkedEntityId: g.id,
      thumbnailUrl: g.imageUrl,
      sourceChamber: 'wardrobe',
      accessionCode: g.starTag || 'GARMENT',
      semanticRing: 'artifacts',
      weight: 8,
    });
    upsertAccountEdge({
      id: `edge_garment_${gNodeId}`,
      ownerId: uid,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      approvalState: 'approved',
      visibility: 'private',
      sourceNodeId: gNodeId,
      targetNodeId: 'node_mat_travertine',
      relation: 'resembles',
      rationale: `Tactile garment materiality (${g.fiber || g.materials}) reinforces material honesty.`,
    });
  });

  capsules.slice(0, 2).forEach((cap, idx) => {
    const cNodeId = `node_look_${cap.id}`;
    const firstGarment = garments.find((g) => cap.itemIds.includes(g.id));
    upsertAccountNode({
      id: cNodeId,
      ownerId: uid,
      createdAt: Date.parse(cap.createdAt) || now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'approved',
      visibility: 'private',
      nodeType: 'saved_asset',
      label: cap.title,
      subtitle: `Saved Look · ${cap.itemIds.length} Pieces`,
      description: `Curated outfit look around theme: ${cap.theme}.`,
      colorHex: '#109E6C',
      provenanceNote: `Saved in Wardrobe Look Composer (${cap.itemIds.length} linked garments).`,
      linkedEntityId: cap.id,
      thumbnailUrl: firstGarment?.imageUrl,
      sourceChamber: 'wardrobe',
      accessionCode: `LOOK.0${idx + 1}`,
      semanticRing: 'artifacts',
      weight: 8,
    });
    upsertAccountEdge({
      id: `edge_look_${cNodeId}`,
      ownerId: uid,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      approvalState: 'approved',
      visibility: 'private',
      sourceNodeId: cNodeId,
      targetNodeId: rootStyleId,
      relation: 'appears_in',
      rationale: 'Saved Wardrobe look embodies personal silhouette proportions.',
    });
  });

  specimens.slice(0, 3).forEach((sp) => {
    const spNodeId = `node_specimen_${sp.id}`;
    const thumb = sp.imageUrl || sp.dataUrl || sp.previewSvgUrl || sp.assetDataUrl;
    upsertAccountNode({
      id: spNodeId,
      ownerId: uid,
      createdAt: sp.createdAt || now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: sp.approvalState || 'approved',
      visibility: 'private',
      nodeType: 'saved_asset',
      label: sp.title,
      subtitle: `Specimen · ${sp.category}`,
      description: sp.description || sp.notes || 'Physical/digital reference specimen.',
      colorHex: '#109E6C',
      provenanceNote: `Archived in Pocket Specimen Cabinet (${sp.starTag || sp.code || sp.id}).`,
      linkedEntityId: sp.id,
      thumbnailUrl: thumb,
      sourceChamber: 'specimen',
      accessionCode: sp.starTag || sp.code || 'SPECIMEN',
      semanticRing: 'artifacts',
      weight: 8,
    });
    upsertAccountEdge({
      id: `edge_spec_${spNodeId}`,
      ownerId: uid,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      approvalState: 'approved',
      visibility: 'private',
      sourceNodeId: spNodeId,
      targetNodeId: rootStyleId,
      relation: 'references',
      rationale: 'Specimen passport registered as approved visual reference.',
    });
  });

  // 4. Approved Anchors, Scry Findings & Darkroom Recipes -> References Ring + Proposed Queue
  anchors
    .filter((a) => a.approvalState === 'approved' || a.approvalState === 'applied')
    .slice(0, 3)
    .forEach((anc) => {
      const aNodeId = `node_anchor_${anc.id}`;
      upsertAccountNode({
        id: aNodeId,
        ownerId: uid,
        createdAt: anc.createdAt || now,
        updatedAt: now,
        schemaVersion: 1,
        source: 'user_stated',
        approvalState: 'approved',
        visibility: 'private',
        nodeType: 'motif',
        label: anc.label,
        subtitle: `Approved Anchor · ${anc.anchorType}`,
        description: anc.description || 'Sovereign anchor marker.',
        colorHex: '#109E6C',
        provenanceNote: `Approved in Anchors Drawer (${anc.starTag || anc.id}).`,
        linkedEntityId: anc.id,
        thumbnailUrl: anc.imageUrl || anc.assetDataUrl,
        sourceChamber: 'anchor',
        accessionCode: anc.starTag || 'ANCHOR',
        semanticRing: 'references',
        weight: 8,
      });
      upsertAccountEdge({
        id: `edge_anc_${aNodeId}`,
        ownerId: uid,
        createdAt: now,
        updatedAt: now,
        schemaVersion: 1,
        approvalState: 'approved',
        visibility: 'private',
        sourceNodeId: aNodeId,
        targetNodeId: rootStyleId,
        relation: 'supports',
        rationale: 'Approved Anchor actively steers Studio generation.',
      });
    });

  recipes.slice(0, 2).forEach((rec, idx) => {
    const rNodeId = `node_recipe_${rec.id}`;
    upsertAccountNode({
      id: rNodeId,
      ownerId: uid,
      createdAt: rec.createdAt || now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'approved',
      visibility: 'private',
      nodeType: 'color_material',
      label: rec.name,
      subtitle: 'Darkroom Optical Recipe',
      description: rec.description,
      colorHex: '#52525B',
      provenanceNote: `Calibrated in Darkroom Lab (${rec.starTag || `RECIPE.0${idx + 1}`}).`,
      linkedEntityId: rec.id,
      thumbnailUrl: rec.previewUrl || rec.afterImageUrl || rec.imageUrl,
      sourceChamber: 'darkroom',
      accessionCode: rec.starTag || `DRK.0${idx + 1}`,
      semanticRing: 'references',
      weight: 8,
    });
    upsertAccountEdge({
      id: `edge_rec_${rNodeId}`,
      ownerId: uid,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      approvalState: 'approved',
      visibility: 'private',
      sourceNodeId: rNodeId,
      targetNodeId: 'node_motif_halide',
      relation: 'influences',
      rationale: 'Darkroom optical recipe governs plate contrast and grain.',
    });
  });

  // Scry findings: approved findings become verified nodes; unapproved proposedNodes enter Proposed Queue
  scryFindings.slice(0, 3).forEach((finding, idx) => {
    const fNodeId = `node_scry_${finding.id}`;
    const isApproved =
      finding.approvalState === 'approved' || finding.approvalState === 'applied';
    upsertAccountNode({
      id: fNodeId,
      ownerId: uid,
      createdAt: finding.createdAt || now,
      updatedAt: now,
      schemaVersion: 1,
      source: isApproved ? 'user_stated' : 'ai_inferred',
      approvalState: isApproved ? 'approved' : 'proposed',
      visibility: 'private',
      nodeType: 'cultural_reference',
      label: finding.title,
      subtitle: `Scry · ${finding.creatorOrEra}`,
      description: finding.whyItConnects || finding.retrievedEvidence,
      colorHex: isApproved ? '#109E6C' : '#D97706',
      provenanceNote: `Retrieved in Scry (${finding.mode}): ${finding.sourceTitle}.`,
      linkedEntityId: finding.id,
      thumbnailUrl: finding.visualPreviewUrl,
      sourceChamber: 'scry',
      accessionCode: `SCRY.0${idx + 1}`,
      semanticRing: 'references',
      weight: isApproved ? 8 : 6,
    });
    upsertAccountEdge({
      id: `edge_scry_${fNodeId}`,
      ownerId: uid,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      approvalState: isApproved ? 'approved' : 'proposed',
      visibility: 'private',
      sourceNodeId: fNodeId,
      targetNodeId: 'node_artist_scarpa',
      relation: finding.proposedRelation || 'references',
      rationale: finding.whyItConnects,
    });
  });

  const finalEdges = Array.from(edgeMap.values());
  const finalNodes = Array.from(nodeMap.values()).map((n) => {
    const breakdown = computeNodeWeightBreakdown(n, finalEdges, dossier);
    return {
      ...n,
      weightBreakdown: breakdown,
      weight:
        n.nodeType === 'rejected_characteristic' || n.approvalState === 'rejected'
          ? 2
          : Math.max(4, Math.round(breakdown.total / 10)),
    };
  });

  const updatedGraph = { nodes: finalNodes, edges: finalEdges };
  saveLocalTasteGraph(updatedGraph, uid, { skipCloudSync: true });
  return updatedGraph;
}

export function reconcileAccountAestheticDossier(
  uid: string = 'ghost_user',
  profile?: UserProfile | null,
  options?: {
    userEmail?: string | null;
    jsonLdSources?: DossierJsonLdSource[];
  }
): AestheticDossierRecord {
  const current = getLocalDossier(uid);
  const dolls = getLocalDolls(uid);
  const zines = getLocalZines(uid);
  const savedEdits = getLocalSavedEdits(uid);
  const garments = getLocalWardrobeItems(uid);
  const capsules = getLocalWardrobeCapsules(uid);
  const specimens = getLocalSpecimens(uid);
  const anchors = getLocalAnchors(uid);
  const scryFindings = getLocalScryFindings(uid);
  const recipes = getLocalTreatmentRecipes(uid);
  const linguisticSignature = getLocalLinguisticSignature(uid);
  const graph = reconcileAccountTasteGraph(uid, profile);

  // 1. Build Available Account Portraits (Profile Photo -> Latest Zine -> Monogram -> Custom User Doll)
  //    Never leak the optional Mimi_001 example zine doll or founder photo onto account dossiers.
  const customPrimaryDoll = dolls.find((d) => !isMimiExampleDoll(d)) || null;
  const latestZine = zines[0];
  const latestZineCover =
    latestZine?.coverImageUrl ||
    latestZine?.content?.coverMediaUrl ||
    latestZine?.content?.pages?.[0]?.originalMediaUrl;

  const handleLabel = profile?.handle || uid.slice(0, 10);
  const monogramSvg = createEditorialSvgDataUri(
    handleLabel.toUpperCase(),
    'SOVEREIGN ARCHIVE MONOGRAM // DOSSIER',
    '#1C1917',
    '#F9F7F2',
    '#109E6C'
  );

  const availablePortraits: DossierPortraitOption[] = [];

  if (profile?.photoURL && !isMimiExampleAssetUrl(profile.photoURL)) {
    availablePortraits.push({
      id: 'portrait_profile_photo',
      source: 'profile_photo',
      label: `@${profile.handle} Account Photo`,
      url: profile.photoURL,
      provenance: 'Authenticated User Profile Portrait',
    });
  }

  if (latestZineCover) {
    availablePortraits.push({
      id: 'portrait_latest_zine',
      source: 'latest_zine',
      label: `Issue Cover: ${latestZine.title}`,
      url: latestZineCover,
      provenance: `Continuum Issue · ${latestZine.tone}`,
    });
  }

  availablePortraits.push({
    id: 'portrait_monogram',
    source: 'monogram',
    label: `Monogram: @${handleLabel}`,
    url: monogramSvg,
    provenance: 'Indexical Typographic Seal',
  });

  if (customPrimaryDoll?.canonicalPortraitUrl) {
    availablePortraits.push({
      id: 'portrait_identity_vault',
      source: 'identity_vault',
      label: customPrimaryDoll.name,
      url: customPrimaryDoll.canonicalPortraitUrl,
      provenance: `Doll Cabinet · ${customPrimaryDoll.passport?.canonicalTitle || customPrimaryDoll.name}`,
    });
  }

  // Never keep legacy screenshots or the optional Mimi_001 example doll asset as an account dossier portrait
  const isInvalidAccountPortrait =
    !current.portraitUrl ||
    current.portraitUrl.includes('IMG_5018_0471846d') ||
    isMimiExampleAssetUrl(current.portraitUrl);
  const preferredSource =
    current.portraitSource === 'identity_vault' && !customPrimaryDoll
      ? availablePortraits[0].source
      : current.portraitSource || availablePortraits[0].source;
  const matchedOption =
    availablePortraits.find((p) => p.source === preferredSource) ||
    availablePortraits[0];
  const resolvedPortraitUrl = isInvalidAccountPortrait
    ? matchedOption.url
    : current.portraitUrl || matchedOption.url;

  // 2. Sync Multidimensional Coordinates with Profile Tailor Frequency when available
  const freq = profile?.frequencyProfile || profile?.aestheticFrequency;
  const syncedContrast =
    typeof freq?.restraint === 'number'
      ? freq.restraint
      : current.dimensions.formal.contrast;
  const syncedTension =
    typeof freq?.chiaroscuro === 'number'
      ? freq.chiaroscuro
      : current.dimensions.atmospheric.tension;
  const syncedWarmth =
    typeof freq?.granularity === 'number'
      ? freq.granularity
      : current.dimensions.formal.warmth;
  const syncedTheatricality =
    typeof freq?.temporalDrift === 'number'
      ? freq.temporalDrift
      : current.dimensions.atmospheric.theatricality;

  // 3. Build Live Account-Grounded Provenance Links (never include optional example doll Mimi_001)
  const liveProvenanceLinks: DossierProvenanceLinkItem[] = [];

  if (customPrimaryDoll) {
    liveProvenanceLinks.push({
      sourceId: customPrimaryDoll.id,
      title: customPrimaryDoll.name,
      type: 'identity',
      intent: 'identity',
      note: `Doll Cabinet character reference (${customPrimaryDoll.appearanceTraits.slice(0, 3).join(', ')}).`,
      thumbnailUrl: customPrimaryDoll.canonicalPortraitUrl,
      accessionCode: customPrimaryDoll.starTag || 'VAULT.001',
      sourceChamber: 'Identity Vault',
    });
  }

  zines.slice(0, 2).forEach((z, idx) => {
    liveProvenanceLinks.push({
      sourceId: z.id,
      title: z.title,
      type: 'zine',
      intent: 'identity',
      note:
        z.content?.oracular_mirror ||
        `Published ${z.tone} monograph issue in Continuum.`,
      thumbnailUrl:
        z.coverImageUrl ||
        z.content?.coverMediaUrl ||
        z.content?.pages?.[0]?.originalMediaUrl,
      accessionCode: `ZINE.0${idx + 1}`,
      sourceChamber: 'Studio & Continuum',
    });
  });

  savedEdits.slice(0, 2).forEach((ed, idx) => {
    liveProvenanceLinks.push({
      sourceId: ed.id,
      title: ed.title,
      type: 'edit',
      intent: 'project',
      note: ed.editorialThesis,
      thumbnailUrl: ed.productMentions?.[0]?.imageUrl,
      accessionCode: `EDIT.0${idx + 1}`,
      sourceChamber: 'The Edit (Chamber 10)',
    });
  });

  garments.slice(0, 2).forEach((g) => {
    liveProvenanceLinks.push({
      sourceId: g.id,
      title: `${g.brandOrMaker} — ${g.title}`,
      type: 'wardrobe',
      intent: 'identity',
      note: `${g.fiber || g.materials} · ${g.wearCount || 0} recorded wears.`,
      thumbnailUrl: g.imageUrl,
      accessionCode: g.starTag || 'WARDROBE',
      sourceChamber: 'The Wardrobe',
    });
  });

  specimens.slice(0, 2).forEach((sp) => {
    liveProvenanceLinks.push({
      sourceId: sp.id,
      title: sp.title,
      type: 'specimen',
      intent: 'interest',
      note: sp.description || sp.notes || 'Catalogued physical/digital specimen.',
      thumbnailUrl:
        sp.imageUrl || sp.dataUrl || sp.previewSvgUrl || sp.assetDataUrl,
      accessionCode: sp.starTag || sp.code || 'SPECIMEN',
      sourceChamber: 'Pocket Cabinet',
    });
  });

  anchors
    .filter((a) => a.approvalState === 'approved' || a.approvalState === 'applied')
    .slice(0, 2)
    .forEach((anc) => {
      liveProvenanceLinks.push({
        sourceId: anc.id,
        title: anc.label,
        type: 'anchor',
        intent: 'identity',
        note: anc.description || 'Approved directional anchor.',
        thumbnailUrl: anc.imageUrl || anc.assetDataUrl,
        accessionCode: anc.starTag || 'ANCHOR',
        sourceChamber: 'Anchors Drawer',
      });
    });

  // 3B. Collect Current-Build Signals (Tailor V2 Aura & Axis 10 Brand Likeness, Chromatic Themes, Foundry, Loom)
  const readStorageArray = <T,>(key: string): T[] => {
    if (typeof localStorage === 'undefined') return [];
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch {
      return [];
    }
  };

  const tasteVersions = getLocalTasteVersions(uid);
  const activeTailorCalibration = tasteVersions[0]?.calibration;

  const storedChromaticThemes = readStorageArray<CustomChromaticTheme>(
    `mimi_chromatic_themes_v1_${uid}`
  ).filter((t) => Boolean(t && typeof t.id === 'string'));
  const activeChromaticThemeId =
    activeTailorCalibration?.chromatics?.activeThemeRef?.themeId ||
    activeTailorCalibration?.brandIdentity?.chromaticThemeRef?.themeId ||
    null;

  const chromaticThemeSummaries = storedChromaticThemes.slice(0, 6).map((theme) => ({
    id: theme.id,
    name: theme.name,
    isActive: activeChromaticThemeId ? theme.id === activeChromaticThemeId : false,
    adherenceMode:
      theme.id === activeChromaticThemeId
        ? activeTailorCalibration?.chromatics?.activeThemeRef?.adherenceMode ||
          activeTailorCalibration?.brandIdentity?.chromaticThemeRef?.adherenceMode
        : undefined,
    swatches: [
      theme.roles?.background,
      theme.roles?.primary,
      theme.roles?.accent,
      theme.roles?.secondary,
      theme.roles?.neutral,
    ].filter((hex): hex is string => Boolean(hex && hex.trim())),
  }));

  const foundryPresets = getLocalFoundryPresets(uid);
  const foundryMotifs = getLocalFoundryMotifs(uid);
  const activeFoundryPreset =
    foundryPresets.find((p) => p.isDefault) || foundryPresets[0];
  const hasStoredFoundryPresets =
    typeof localStorage !== 'undefined' &&
    Boolean(localStorage.getItem(`mimi_foundry_presets_v1_${uid && uid.trim() ? uid.trim() : 'guest'}`));
  const foundryCustomized = hasStoredFoundryPresets || foundryMotifs.length > 0;

  const foundryPreviewUri = activeFoundryPreset
    ? renderFoundryPlateDataUri(activeFoundryPreset, {
        role: 'cover',
        title: activeFoundryPreset.name || 'Plate Identity',
        subtitle: activeFoundryPreset.imprint.houseName || 'Grounded Stand-In Plate',
        actMarker: 'FOUNDRY',
        plateNumber: 1,
        totalPlates: 4,
        accountHandle: handleLabel,
        motifCabinet: foundryMotifs,
      })
    : undefined;

  const storedLoomDoctrines = readStorageArray<LoomBrandDoctrine>(
    `mimi_loom_doctrines_v1_${uid}`
  );
  const storedLoomCampaigns = readStorageArray<LoomCampaignRecord>(
    `mimi_loom_campaigns_v1_${uid}`
  );
  const loomHasUserRecords =
    storedLoomDoctrines.length > 0 || storedLoomCampaigns.length > 0;
  const latestLoomCampaign = [...storedLoomCampaigns].sort(
    (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)
  )[0];
  const activeLoomDoctrine = [...storedLoomDoctrines].sort(
    (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)
  )[0];
  const totalLoomDeliverables = storedLoomCampaigns.reduce(
    (sum, c) => sum + (Array.isArray(c.assetManifest) ? c.assetManifest.length : 0),
    0
  );

  const ontology = activeTailorCalibration?.expressiveOntology;
  const aura = ontology?.aestheticAura;
  const hasTailorV2Signals = Boolean(
    aura?.ambientIdentity?.trim() ||
      aura?.emotionalAtmosphere?.trim() ||
      aura?.perceptualIntention?.trim() ||
      (aura?.conceptualAssociations && aura.conceptualAssociations.length > 0) ||
      (aura?.aestheticTensions && aura.aestheticTensions.length > 0) ||
      ontology?.sensoryLanguageWriteIn?.trim() ||
      ontology?.perceptualGrammarWriteIn?.trim() ||
      ontology?.narrativeIntelligenceWriteIn?.trim() ||
      (ontology?.statements && ontology.statements.length > 0) ||
      (ontology?.creativeLaws && ontology.creativeLaws.length > 0)
  );

  const brandId = activeTailorCalibration?.brandIdentity;
  const likeness = brandId?.likenessConditioning;
  const hasBrandLikenessSignals = Boolean(
    brandId?.brandName?.trim() ||
      brandId?.brandThesis?.trim() ||
      likeness?.culturalPositioning?.trim() ||
      likeness?.authorityPosture?.trim() ||
      likeness?.sensoryLanguage?.trim() ||
      likeness?.perceptualGrammar?.trim() ||
      likeness?.narrativeIntelligence?.trim() ||
      likeness?.brandAura?.ambientIdentity?.trim()
  );

  const currentBuildSnapshot: DossierCurrentBuildSnapshot = {
    capturedAt: Date.now(),
    ...(hasTailorV2Signals
      ? {
          tailorV2: {
            auraAmbientIdentity: aura?.ambientIdentity?.trim() || undefined,
            auraAtmosphere: aura?.emotionalAtmosphere?.trim() || undefined,
            auraPerceptualIntention: aura?.perceptualIntention?.trim() || undefined,
            auraTensions: aura?.aestheticTensions?.filter(Boolean),
            auraConceptualAssociations: aura?.conceptualAssociations?.filter(Boolean),
            whatBreaksAura: aura?.whatBreaksAura?.filter(Boolean),
            sensoryLanguage: ontology?.sensoryLanguageWriteIn?.trim() || undefined,
            perceptualGrammar: ontology?.perceptualGrammarWriteIn?.trim() || undefined,
            narrativeIntelligence: ontology?.narrativeIntelligenceWriteIn?.trim() || undefined,
            influencePreset: ontology?.influenceCalibration?.preset,
            creativeLawsCount: ontology?.creativeLaws?.length || 0,
            statementsCount: ontology?.statements?.length || 0,
          },
        }
      : {}),
    ...(hasBrandLikenessSignals
      ? {
          brandLikeness: {
            houseName: brandId?.brandName?.trim() || undefined,
            houseThesis: brandId?.brandThesis?.trim() || undefined,
            culturalPositioning: likeness?.culturalPositioning?.trim() || undefined,
            authorityPosture: likeness?.authorityPosture?.trim() || undefined,
            sensoryLanguage: likeness?.sensoryLanguage?.trim() || undefined,
            perceptualGrammar: likeness?.perceptualGrammar?.trim() || undefined,
            narrativeIntelligence: likeness?.narrativeIntelligence?.trim() || undefined,
            brandAuraAmbient: likeness?.brandAura?.ambientIdentity?.trim() || undefined,
            elasticityPreset: likeness?.elasticity?.preset,
            conditioningEnabled: Boolean(
              likeness &&
                (likeness.culturalPositioning?.trim() ||
                  likeness.authorityPosture?.trim() ||
                  likeness.sensoryLanguage?.trim() ||
                  likeness.perceptualGrammar?.trim() ||
                  likeness.narrativeIntelligence?.trim() ||
                  likeness.brandAura?.ambientIdentity?.trim())
            ),
            applyBrandKitAssets: Boolean(brandId?.applyBrandKitAssets),
          },
        }
      : {}),
    chromaticThemes: chromaticThemeSummaries,
    ...(activeFoundryPreset
      ? {
          foundry: {
            presetCount: foundryPresets.length,
            customMotifCount: foundryMotifs.length,
            activePresetId: activeFoundryPreset.id,
            activePresetName: activeFoundryPreset.name,
            archetype: activeFoundryPreset.repertoire.archetype,
            surfaceTreatment: activeFoundryPreset.surface.treatment,
            typographyStyle: activeFoundryPreset.composition.typographyStyle,
            houseName: activeFoundryPreset.imprint.houseName?.trim() || undefined,
            publicHandle: activeFoundryPreset.imprint.publicHandleOverride?.trim() || undefined,
            backgroundHex: activeFoundryPreset.surface.backgroundHex,
            inkHex: activeFoundryPreset.surface.inkHex,
            accentHex: activeFoundryPreset.surface.accentHex,
            isCustomized: foundryCustomized,
            previewSvgUri: foundryPreviewUri,
          },
        }
      : {}),
    loom: {
      doctrineCount: storedLoomDoctrines.length,
      campaignCount: storedLoomCampaigns.length,
      deliverableCount: totalLoomDeliverables,
      activeDoctrineName: activeLoomDoctrine?.brandName?.trim() || undefined,
      activeDoctrineThesis: activeLoomDoctrine?.dimensions?.brandThesis?.trim() || undefined,
      latestCampaignTitle: latestLoomCampaign?.name?.trim() || undefined,
      latestCampaignStatus: latestLoomCampaign?.status || undefined,
      hasUserAuthoredRecords: loomHasUserRecords,
    },
  };

  if (foundryCustomized && activeFoundryPreset) {
    liveProvenanceLinks.push({
      sourceId: `foundry_${activeFoundryPreset.id}`,
      title: `Foundry Plate — ${activeFoundryPreset.name}`,
      type: 'anchor',
      intent: 'identity',
      note: `${activeFoundryPreset.repertoire.archetype} archetype · ${activeFoundryPreset.surface.treatment.replace(/_/g, ' ')} stock · ${foundryMotifs.length} custom motifs.`,
      thumbnailUrl: foundryPreviewUri,
      accessionCode: 'FOUNDRY.01',
      sourceChamber: 'The Foundry',
    });
  }

  if (latestLoomCampaign) {
    liveProvenanceLinks.push({
      sourceId: `loom_${latestLoomCampaign.id}`,
      title: latestLoomCampaign.name,
      type: 'edit',
      intent: 'project',
      note: `${latestLoomCampaign.assetManifest?.length || 0} planned deliverables · ${activeLoomDoctrine?.brandName || 'Loom Strategy'}.`,
      accessionCode: 'LOOM.01',
      sourceChamber: 'The Loom',
    });
  }

  // Merge any custom provenance links the user added
  const seenSourceIds = new Set(liveProvenanceLinks.map((l) => l.sourceId));
  current.provenanceLinks.forEach((l) => {
    if (!seenSourceIds.has(l.sourceId)) {
      liveProvenanceLinks.push(l);
    }
  });

  // 4. Compute Account Coverage & Stylistic Drift Audit (Current Build Chambers)
  const tailorSignalCount =
    dolls.length +
    (profile?.celestialProfile?.isUserAuthorized ? 1 : 0) +
    (hasTailorV2Signals ? 1 : 0) +
    (hasBrandLikenessSignals ? 1 : 0);

  const chamberCounts: Record<string, number> = {
    'Identity & Tailor': tailorSignalCount,
    'Foundry Plates': (foundryCustomized ? foundryPresets.length : 0) + foundryMotifs.length,
    'The Loom': storedLoomDoctrines.length + storedLoomCampaigns.length,
    'Chromatic Themes': storedChromaticThemes.length,
    'Zines & Edits': zines.length + savedEdits.length,
    'Wardrobe & Looks': garments.length + capsules.length,
    'Specimens & Pocket': specimens.length,
    'Anchors & Scry': anchors.length + scryFindings.length,
    'Darkroom Recipes': recipes.length,
  };

  const chamberTotalSlots = Object.keys(chamberCounts).length;
  const populatedChamberCount = Object.values(chamberCounts).filter((c) => c > 0).length;
  const totalArtifactsAnalyzed = Object.values(chamberCounts).reduce(
    (sum, c) => sum + c,
    0
  );
  const coverageScore = Math.min(
    100,
    Math.round(
      (populatedChamberCount / Math.max(1, chamberTotalSlots)) * 75 +
        Math.min(25, totalArtifactsAnalyzed)
    )
  );

  const proposedCount = graph.nodes.filter(
    (n) => n.approvalState === 'proposed'
  ).length;

  // Sync active Tailor Custom Chromatic Theme palette & Aesthetic Aura keywords when present
  const activeCustomTheme =
    storedChromaticThemes.find((t) => t.id === activeChromaticThemeId) ||
    storedChromaticThemes[0];
  const syncedPalette =
    activeCustomTheme && activeCustomTheme.roles
      ? [
          { hex: activeCustomTheme.roles.background, name: `${activeCustomTheme.name} Ground`, role: 'ground' },
          { hex: activeCustomTheme.roles.primary, name: `${activeCustomTheme.name} Primary`, role: 'primary' },
          { hex: activeCustomTheme.roles.accent, name: `${activeCustomTheme.name} Accent`, role: 'accent' },
          { hex: activeCustomTheme.roles.secondary, name: `${activeCustomTheme.name} Secondary`, role: 'secondary' },
          { hex: activeCustomTheme.roles.neutral, name: `${activeCustomTheme.name} Neutral`, role: 'neutral' },
          { hex: activeCustomTheme.roles.foreground, name: `${activeCustomTheme.name} Ink`, role: 'ink' },
        ]
      : current.dimensions.formal.palette;

  const syncedAtmosphericKeywords = Array.from(
    new Set([
      ...(aura?.conceptualAssociations || []),
      ...(current.dimensions.atmospheric.keywords || []),
    ])
  ).slice(0, 12);

  const activeJsonLdSources = options?.jsonLdSources ?? current.jsonLdSources ?? [];
  const baseForIntelligence: AestheticDossierRecord = {
    ...current,
    dimensions: {
      ...current.dimensions,
      formal: {
        ...current.dimensions.formal,
        palette: syncedPalette,
        contrast: syncedContrast,
        warmth: syncedWarmth,
      },
      atmospheric: {
        ...current.dimensions.atmospheric,
        tension: syncedTension,
        theatricality: syncedTheatricality,
        keywords: syncedAtmosphericKeywords,
      },
    },
    jsonLdSources: activeJsonLdSources,
    currentBuildSnapshot,
  };

  const intelligence = synthesizeAccountDossierIntelligence({
    uid,
    profile,
    userEmail: options?.userEmail,
    dossier: baseForIntelligence,
    linguisticSignature,
    zines,
    savedEdits,
    garments,
    capsules,
    specimens,
    anchors,
    scryFindings,
    dolls,
    tasteGraph: graph,
    jsonLdSources: activeJsonLdSources,
    currentBuildSnapshot,
  });

  const reconciled: AestheticDossierRecord = {
    ...baseForIntelligence,
    ownerId: uid,
    statement: intelligence.mergedStatement,
    portraitUrl: resolvedPortraitUrl,
    portraitSource: matchedOption.source,
    availablePortraits,
    dimensions: {
      ...baseForIntelligence.dimensions,
      cultural: {
        ...baseForIntelligence.dimensions.cultural,
        lineages: intelligence.mergedLineages,
      },
      symbolic: {
        ...baseForIntelligence.dimensions.symbolic,
        motifs: intelligence.mergedMotifs,
      },
    },
    dialectics: intelligence.mergedDialectics,
    boundaries: intelligence.mergedBoundaries,
    provenanceLinks: liveProvenanceLinks,
    linguisticSignature,
    identitySummary: intelligence.identitySummary,
    emergentInferences: intelligence.emergentInferences,
    idiomaticSyntheses: intelligence.idiomaticSyntheses,
    jsonLdSources: activeJsonLdSources,
    currentBuildSnapshot,
    accountAudit: {
      lastReconciledAt: Date.now(),
      totalArtifactsAnalyzed,
      chamberCounts,
      coverageScore,
      proposedCount,
      driftAlerts: intelligence.driftAlerts,
    },
  };

  return saveLocalDossier(reconciled, uid);
}

export const LOCAL_IDIOLECT_SIGNATURE_KEY_PREFIX = 'mimi_idiolect_signature_';

export function getLocalLinguisticSignature(uid = 'subject_000a'): LinguisticSignatureRecord {
  if (typeof window === 'undefined') {
    return generateDefaultLinguisticSignature(uid);
  }
  try {
    const raw = localStorage.getItem(`${LOCAL_IDIOLECT_SIGNATURE_KEY_PREFIX}${uid}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.id && parsed.metrics && parsed.observations) {
        return parsed as LinguisticSignatureRecord;
      }
    }
  } catch (err) {
    console.warn('[Idiolect Archive] Failed to load cached linguistic signature:', err);
  }
  const fallback = generateDefaultLinguisticSignature(uid);
  try {
    localStorage.setItem(`${LOCAL_IDIOLECT_SIGNATURE_KEY_PREFIX}${uid}`, JSON.stringify(fallback));
  } catch {}
  return fallback;
}

export function saveLocalLinguisticSignature(
  signature: LinguisticSignatureRecord,
  uid = 'subject_000a'
): LinguisticSignatureRecord {
  if (typeof window === 'undefined') return signature;
  try {
    localStorage.setItem(`${LOCAL_IDIOLECT_SIGNATURE_KEY_PREFIX}${uid}`, JSON.stringify(signature));
    window.dispatchEvent(
      new CustomEvent('mimi_idiolect_signature_changed', {
        detail: { signature, uid },
      })
    );
  } catch (err) {
    console.error('[Idiolect Archive] Failed to persist linguistic signature:', err);
  }
  return signature;
}

export function deleteLocalLinguisticSignature(uid = 'subject_000a'): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(`${LOCAL_IDIOLECT_SIGNATURE_KEY_PREFIX}${uid}`);
    window.dispatchEvent(
      new CustomEvent('mimi_idiolect_signature_changed', {
        detail: { signature: null, uid },
      })
    );
  } catch (err) {
    console.error('[Idiolect Archive] Failed to delete linguistic signature:', err);
  }
}

export const LOCAL_PROTOCOL_PRESETS_KEY = 'mimi_studio_protocol_presets_v1';

export function getLocalProtocolPresets(uid: string = 'ghost_user'): StudioProtocolPreset[] {
  if (typeof window === 'undefined') return BUILTIN_PROTOCOL_PRESETS;
  try {
    const raw = localStorage.getItem(scopedKey(LOCAL_PROTOCOL_PRESETS_KEY, uid));
    const userPresets: StudioProtocolPreset[] = raw ? JSON.parse(raw) : [];
    const customOnly = Array.isArray(userPresets)
      ? userPresets.filter((p) => p && !p.isBuiltin)
      : [];
    return [...customOnly, ...BUILTIN_PROTOCOL_PRESETS];
  } catch {
    return BUILTIN_PROTOCOL_PRESETS;
  }
}

export function saveLocalProtocolPresets(
  presets: StudioProtocolPreset[],
  uid: string = 'ghost_user'
): StudioProtocolPreset[] {
  const customOnly = presets.filter((p) => p && !p.isBuiltin).slice(0, 20);
  safeStorageSet(scopedKey(LOCAL_PROTOCOL_PRESETS_KEY, uid), JSON.stringify(customOnly));
  emitLocalArchiveMutated('protocols', uid);
  return [...customOnly, ...BUILTIN_PROTOCOL_PRESETS];
}

export function saveLocalProtocolPreset(
  preset: StudioProtocolPreset,
  uid: string = 'ghost_user'
): StudioProtocolPreset[] {
  const existing = getLocalProtocolPresets(uid).filter((p) => !p.isBuiltin);
  const customPreset: StudioProtocolPreset = {
    ...preset,
    isBuiltin: false,
    updatedAt: Date.now(),
  };
  return saveLocalProtocolPresets([customPreset, ...existing.filter((p) => p.id !== preset.id)], uid);
}

export function deleteLocalProtocolPreset(
  presetId: string,
  uid: string = 'ghost_user'
): StudioProtocolPreset[] {
  const existing = getLocalProtocolPresets(uid).filter((p) => !p.isBuiltin && p.id !== presetId);
  return saveLocalProtocolPresets(existing, uid);
}



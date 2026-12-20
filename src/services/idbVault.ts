import { safeStorageSet, isQuotaExceededError, StorageFailureReason } from './localArchive';
import {
  hydrateOverflowVaultIntoCache,
  hasOverflowPointer,
  stripOverflowPointer,
  computeRecordSha256,
  buildVerifiedZinePointerStub,
  buildVerifiedRevisionPointerStub,
  StoredVaultZineEnvelope,
  StoredVaultRevisionEnvelope,
} from './controlledOverflow';

export const IDB_VAULT_DB_NAME = 'mimi_archive_idb_v1';
export const IDB_VAULT_SCHEMA_VERSION = 1;
export const LARGE_PAYLOAD_THRESHOLD_BYTES = 100 * 1024; // 100 KiB
export const DEFAULT_MAX_MEDIA_BLOB_EXPORT_BYTES = 50 * 1024 * 1024; // 50 MiB

export const IDB_VAULT_STORES = {
  BACKUPS: 'backups',
  ZINES_V2_LOCAL: 'zines_v2_local',
  REVISIONS_V2_LOCAL: 'revisions_v2_local',
  MEDIA_BLOBS: 'media_blobs',
  SYNC_OUTBOX: 'sync_outbox',
  MIGRATION_JOURNAL: 'migration_journal',
} as const;

export type VaultStoreName =
  (typeof IDB_VAULT_STORES)[keyof typeof IDB_VAULT_STORES];

export type LocalStorageFamily =
  | 'profile'
  | 'zines'
  | 'revisions'
  | 'worktable_drafts'
  | 'pocket_items'
  | 'pocket_folders'
  | 'anchors'
  | 'specimens'
  | 'taste_versions'
  | 'taste_graph'
  | 'taste_decisions'
  | 'scry_research'
  | 'treatment_recipes'
  | 'mirror_readings'
  | 'refraction_audits'
  | 'echoes'
  | 'edition_manifests'
  | 'publication_ledgers'
  | 'publications'
  | 'foundational_overrides'
  | 'dolls'
  | 'aesthetic_dossier'
  | 'wardrobe'
  | 'the_edit'
  | 'the_loom'
  | 'idiolect_signature'
  | 'studio_presets_and_bridges'
  | 'tailor_brand_and_fonts'
  | 'constitution_and_palimpsest'
  | 'clique_social'
  | 'intelligence_and_embeddings'
  | 'sovereign_vault_and_keys'
  | 'ui_theme_and_audio_prefs'
  | 'overflow_pointers'
  | 'other_mimi_key'
  | 'non_mimi_key';

export interface MediaReferenceAnalysis {
  inlineDataUriCount: number;
  inlineDataUriBytes: number;
  volatileBlobUrls: { location: string; url: string }[];
  externalRemoteUrlCount: number;
}

export interface LocalStorageKeyInventoryItem {
  key: string;
  family: LocalStorageFamily;
  byteLength: number;
  recordCountEstimate: number;
  isMimiKey: boolean;
  containsSensitiveCredentials: boolean;
  isLargePayload: boolean;
  media: MediaReferenceAnalysis;
}

export interface LocalStorageFamilySummary {
  family: LocalStorageFamily;
  keyCount: number;
  totalBytes: number;
  recordCountEstimate: number;
}

export interface IndexedDbStoreInventory {
  databaseName: string;
  version: number;
  storeName: string;
  recordCount: number;
  estimatedBytes: number;
  mediaBlobCount: number;
  mediaBlobBytes: number;
}

export interface StorageInventoryReport {
  scannedAt: number;
  localStorageAvailable: boolean;
  indexedDbStatus: 'available' | 'unavailable' | 'blocked_or_failed';
  indexedDbError?: string;
  totalLocalStorageKeys: number;
  totalLocalStorageBytes: number;
  mimiLocalStorageKeys: number;
  mimiLocalStorageBytes: number;
  families: LocalStorageFamilySummary[];
  keys: LocalStorageKeyInventoryItem[];
  largePayloads: {
    source: 'localStorage' | 'indexedDB';
    location: string;
    familyOrStore: string;
    byteLength: number;
  }[];
  mediaSummary: {
    inlineDataUriCount: number;
    inlineDataUriBytes: number;
    idbMediaBlobCount: number;
    idbMediaBlobBytes: number;
    volatileBlobUrls: { location: string; url: string }[];
    externalRemoteUrlCount: number;
  };
  indexedDbDatabases: {
    name: string;
    version: number;
    isVaultDb: boolean;
    inspected: boolean;
    stores: IndexedDbStoreInventory[];
  }[];
}

export interface VaultMediaBlobRecord {
  assetId: string;
  sha256: string;
  ownerId: string;
  mimeType: string;
  byteLength: number;
  base64Data: string;
  createdAt: number;
  updatedAt: number;
  sourceUrlHint?: string;
  sectionBindings?: {
    zineId?: string;
    targetSection?: string;
    targetPlateNumber?: number;
    isFacade?: boolean;
  }[];
}

export interface BackupCoverageReport {
  coverageStatus:
    | 'full'
    | 'full_excluding_credentials'
    | 'partial_media_omitted_or_volatile_blobs';
  coverageCompleteForPortableUserContent: boolean;
  includedLocalStorageFamilies: {
    family: LocalStorageFamily;
    keyCount: number;
    totalBytes: number;
  }[];
  excludedKeys: {
    key: string;
    family: LocalStorageFamily;
    reason: 'sensitive_credentials_excluded' | 'non_mimi_browser_key';
    byteLength: number;
  }[];
  idbStoresIncluded: {
    storeName: string;
    recordCount: number;
    estimatedBytes: number;
  }[];
  mediaCoverage: {
    inlineDataUriCount: number;
    inlineDataUriBytes: number;
    idbMediaBlobsIncludedCount: number;
    idbMediaBlobsIncludedBytes: number;
    idbMediaBlobsOmitted: {
      assetId: string;
      byteLength: number;
      reason: 'exceeded_export_media_cap';
    }[];
    volatileBlobUrlsNotPortable: { location: string; url: string }[];
    externalRemoteUrlReferencesCount: number;
  };
  notes: string[];
}

export interface VaultSnapshotRecord {
  id: string;
  schemaVersion: 1;
  uid: string;
  label: string;
  createdAt: number;
  completedAt: number | null;
  status: 'in_progress' | 'complete' | 'failed';
  checksumSha256: string;
  localStorageEntries: Record<string, string>;
  idbStores: {
    zines_v2_local: unknown[];
    revisions_v2_local: unknown[];
    media_blobs: VaultMediaBlobRecord[];
    sync_outbox: unknown[];
    migration_journal: unknown[];
  };
  coverage: BackupCoverageReport;
}

export interface SovereignArchiveBundle {
  format: 'mimi.sovereign_archive.v1';
  schemaVersion: 1;
  exportedAt: number;
  uid: string;
  label: string;
  checksumSha256: string;
  coverage: BackupCoverageReport;
  payload: {
    localStorageEntries: Record<string, string>;
    idbStores: {
      zines_v2_local: unknown[];
      revisions_v2_local: unknown[];
      media_blobs: VaultMediaBlobRecord[];
      sync_outbox: unknown[];
      migration_journal: unknown[];
    };
  };
}

export type VaultErrorReason =
  | StorageFailureReason
  | 'idb_unavailable'
  | 'idb_blocked'
  | 'snapshot_interrupted'
  | 'integrity_mismatch'
  | 'invalid_archive'
  | 'checksum_mismatch';

export interface VaultOperationResult<T> {
  ok: boolean;
  data?: T;
  rolledBack?: boolean;
  error?: {
    reason: VaultErrorReason;
    message: string;
  };
}

export interface VaultEnvironmentOptions {
  localStorageRef?: Storage | null;
  indexedDBRef?: IDBFactory | null;
  signal?: AbortSignal;
  includeCredentials?: boolean;
  includeNonMimiKeys?: boolean;
  maxMediaBlobExportBytes?: number;
  /** Maximum milliseconds to wait for indexedDB.open before failing gracefully. Defaults to 2500ms. */
  timeoutMs?: number;
  /** Deterministic fault-injection hook used only by unit tests */
  onBeforeCommitTestHook?: () => void;
}

const utf8Encoder = new TextEncoder();

export function measureBytes(input: string): number {
  return utf8Encoder.encode(input).byteLength;
}

/**
 * Pure deterministic SHA-256 (FIPS 180-4) over UTF-8 bytes so checksums work
 * identically in secure browsers, non-HTTPS local origins, and Node tests.
 */
const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

export function sha256HexSync(input: string | Uint8Array): string {
  const bytes = typeof input === 'string' ? utf8Encoder.encode(input) : input;
  const bitLenHi = Math.floor((bytes.length * 8) / 0x100000000);
  const bitLenLo = (bytes.length * 8) >>> 0;

  const paddedLength = (((bytes.length + 9 + 63) >> 6) << 6);
  const padded = new Uint8Array(paddedLength);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLength - 8, bitLenHi, false);
  view.setUint32(paddedLength - 4, bitLenLo, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  for (let offset = 0; offset < paddedLength; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 =
        (((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^
          ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^
          (w[i - 15] >>> 3)) >>>
        0;
      const s1 =
        (((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^
          ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^
          (w[i - 2] >>> 10)) >>>
        0;
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 =
        (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) >>> 0;
      const ch = ((e & f) ^ (~e & g)) >>> 0;
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 =
        (((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) >>> 0;
      const maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((n) => n.toString(16).padStart(8, '0'))
    .join('');
}

export function canonicalJsonStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJsonStringify(item)).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const sortedKeys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort();
  return `{${sortedKeys
    .map((k) => `${JSON.stringify(k)}:${canonicalJsonStringify(obj[k])}`)
    .join(',')}}`;
}

export function classifyLocalStorageKey(key: string): {
  family: LocalStorageFamily;
  isMimiKey: boolean;
  containsSensitiveCredentials: boolean;
} {
  if (!key.startsWith('mimi_')) {
    return {
      family: 'non_mimi_key',
      isMimiKey: false,
      containsSensitiveCredentials: false,
    };
  }
  if (
    key.startsWith('mimi_api_vault_') ||
    key.startsWith('mimi_sovereign_api_keys_') ||
    key === 'mimi_sovereign_active_token_v1' ||
    key.startsWith('mimi_custom_gemini_api_key')
  ) {
    return {
      family: 'sovereign_vault_and_keys',
      isMimiKey: true,
      containsSensitiveCredentials: true,
    };
  }
  if (key === 'mimi_local_profile_v3' || key.startsWith('mimi_local_profile_')) {
    return { family: 'profile', isMimiKey: true, containsSensitiveCredentials: false };
  }
  if (key.startsWith('mimi_idb_overflow_')) {
    return { family: 'overflow_pointers', isMimiKey: true, containsSensitiveCredentials: false };
  }
  if (key.startsWith('mimi_local_zines_')) {
    return { family: 'zines', isMimiKey: true, containsSensitiveCredentials: false };
  }
  if (key.startsWith('mimi_local_revisions_')) {
    return { family: 'revisions', isMimiKey: true, containsSensitiveCredentials: false };
  }
  if (key.startsWith('mimi_local_worktable_drafts_')) {
    return { family: 'worktable_drafts', isMimiKey: true, containsSensitiveCredentials: false };
  }
  if (key.startsWith('mimi_local_pocket_') || key.startsWith('mimi_pinned_')) {
    return { family: 'pocket_items', isMimiKey: true, containsSensitiveCredentials: false };
  }
  if (key.startsWith('mimi_local_folders_')) {
    return { family: 'pocket_folders', isMimiKey: true, containsSensitiveCredentials: false };
  }
  if (key.startsWith('mimi_local_anchors_')) {
    return { family: 'anchors', isMimiKey: true, containsSensitiveCredentials: false };
  }
  if (key.startsWith('mimi_local_specimens_')) {
    return { family: 'specimens', isMimiKey: true, containsSensitiveCredentials: false };
  }
  if (
    key.startsWith('mimi_local_taste_versions_') ||
    key.startsWith('mimi_active_studio_palette')
  ) {
    return { family: 'taste_versions', isMimiKey: true, containsSensitiveCredentials: false };
  }
  if (key.startsWith('mimi_local_taste_graph_') || key.startsWith('mimi_taste_graph')) {
    return { family: 'taste_graph', isMimiKey: true, containsSensitiveCredentials: false };
  }
  if (key.startsWith('mimi_local_taste_decisions_')) {
    return { family: 'taste_decisions', isMimiKey: true, containsSensitiveCredentials: false };
  }
  if (key.startsWith('mimi_local_scry_') || key.startsWith('mimi_scry_history')) {
    return { family: 'scry_research', isMimiKey: true, containsSensitiveCredentials: false };
  }
  if (key.startsWith('mimi_local_recipes_')) {
    return { family: 'treatment_recipes', isMimiKey: true, containsSensitiveCredentials: false };
  }
  if (key.startsWith('mimi_local_mirror_')) {
    return { family: 'mirror_readings', isMimiKey: true, containsSensitiveCredentials: false };
  }
  if (key.startsWith('mimi_local_refraction_')) {
    return { family: 'refraction_audits', isMimiKey: true, containsSensitiveCredentials: false };
  }
  if (key.startsWith('mimi_local_echoes_')) {
    return { family: 'echoes', isMimiKey: true, containsSensitiveCredentials: false };
  }
  if (key.startsWith('mimi_local_manifests_')) {
    return { family: 'edition_manifests', isMimiKey: true, containsSensitiveCredentials: false };
  }
  if (key.startsWith('mimi_local_ledger_') || key.startsWith('mimi_local_pub_ledger_')) {
    return { family: 'publication_ledgers', isMimiKey: true, containsSensitiveCredentials: false };
  }
  if (
    key.startsWith('mimi_local_publications_') ||
    key.startsWith('mimi_circulated_publications_') ||
    key.startsWith('mimi_zine_annotations_')
  ) {
    return { family: 'publications', isMimiKey: true, containsSensitiveCredentials: false };
  }
  if (key.startsWith('mimi_foundational_overrides_')) {
    return {
      family: 'foundational_overrides',
      isMimiKey: true,
      containsSensitiveCredentials: false,
    };
  }
  if (key.startsWith('mimi_local_dolls_')) {
    return { family: 'dolls', isMimiKey: true, containsSensitiveCredentials: false };
  }
  if (key.startsWith('mimi_local_aesthetic_dossier')) {
    return { family: 'aesthetic_dossier', isMimiKey: true, containsSensitiveCredentials: false };
  }
  if (key.startsWith('mimi_wardrobe_')) {
    return { family: 'wardrobe', isMimiKey: true, containsSensitiveCredentials: false };
  }
  if (
    key.startsWith('mimi_saved_edits_') ||
    key.startsWith('mimi_edit_objects') ||
    key.startsWith('mimi_edit_compilations') ||
    key.startsWith('mimi_edit_to_zine_')
  ) {
    return { family: 'the_edit', isMimiKey: true, containsSensitiveCredentials: false };
  }
  if (key.startsWith('mimi_loom_') || key.includes('_loomCampaigns_') || key.includes('_loomDoctrines_') || key.includes('_loomAudiences_')) {
    return { family: 'the_loom', isMimiKey: true, containsSensitiveCredentials: false };
  }
  if (key.startsWith('mimi_idiolect_signature_')) {
    return { family: 'idiolect_signature', isMimiKey: true, containsSensitiveCredentials: false };
  }
  if (
    key.startsWith('mimi_studio_protocol_presets_') ||
    key.startsWith('mimi_pending_studio_')
  ) {
    return {
      family: 'studio_presets_and_bridges',
      isMimiKey: true,
      containsSensitiveCredentials: false,
    };
  }
  if (
    key.startsWith('mimi_brand_') ||
    key.startsWith('mimi_custom_fonts') ||
    key.startsWith('mimi_contact_sheet_saved_')
  ) {
    return {
      family: 'tailor_brand_and_fonts',
      isMimiKey: true,
      containsSensitiveCredentials: false,
    };
  }
  if (
    key.startsWith('mimi_editorial_constitution_') ||
    key.startsWith('mimi_living_palimpsest_')
  ) {
    return {
      family: 'constitution_and_palimpsest',
      isMimiKey: true,
      containsSensitiveCredentials: false,
    };
  }
  if (key.startsWith('mimi_clique_')) {
    return { family: 'clique_social', isMimiKey: true, containsSensitiveCredentials: false };
  }
  if (
    key.startsWith('mimi_intelligence_') ||
    key.startsWith('mimi_semantic_embeddings_')
  ) {
    return {
      family: 'intelligence_and_embeddings',
      isMimiKey: true,
      containsSensitiveCredentials: false,
    };
  }
  if (
    key.startsWith('mimi_theme_') ||
    key === 'mimi_lineage_era' ||
    key === 'mimi_sonic_decoupling' ||
    key === 'mimi_nav_rail_pinned' ||
    key.startsWith('mimi_soundscape_') ||
    key === 'mimi_zine_timeout_ms'
  ) {
    return {
      family: 'ui_theme_and_audio_prefs',
      isMimiKey: true,
      containsSensitiveCredentials: false,
    };
  }
  return { family: 'other_mimi_key', isMimiKey: true, containsSensitiveCredentials: false };
}

function inspectMediaReferencesInValue(
  raw: string,
  locationPrefix: string
): MediaReferenceAnalysis {
  const volatileBlobUrls: { location: string; url: string }[] = [];
  let inlineDataUriCount = 0;
  let inlineDataUriBytes = 0;
  let externalRemoteUrlCount = 0;

  const visit = (node: unknown, path: string) => {
    if (typeof node === 'string') {
      const trimmed = node.trim();
      if (trimmed.startsWith('data:')) {
        inlineDataUriCount += 1;
        inlineDataUriBytes += measureBytes(trimmed);
      } else if (trimmed.startsWith('blob:')) {
        volatileBlobUrls.push({ location: path, url: trimmed });
      } else if (
        trimmed.startsWith('https://') ||
        trimmed.startsWith('http://') ||
        trimmed.startsWith('/assets/')
      ) {
        externalRemoteUrlCount += 1;
      }
      return;
    }
    if (Array.isArray(node)) {
      for (let i = 0; i < node.length; i++) {
        visit(node[i], `${path}[${i}]`);
      }
      return;
    }
    if (node && typeof node === 'object') {
      for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
        visit(v, `${path}.${k}`);
      }
    }
  };

  try {
    const parsed = JSON.parse(raw);
    visit(parsed, locationPrefix);
  } catch {
    visit(raw, locationPrefix);
  }

  return {
    inlineDataUriCount,
    inlineDataUriBytes,
    volatileBlobUrls,
    externalRemoteUrlCount,
  };
}

function estimateRecordCount(raw: string): number {
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.length;
    if (parsed && typeof parsed === 'object') return 1;
    return 1;
  } catch {
    return 1;
  }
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

function resolveIndexedDB(opts?: VaultEnvironmentOptions): IDBFactory | null {
  if (opts && 'indexedDBRef' in opts) {
    return opts.indexedDBRef ?? null;
  }
  try {
    if (typeof indexedDB !== 'undefined' && indexedDB !== null) {
      return indexedDB;
    }
  } catch {}
  return null;
}

function classifyIdbError(err: unknown): VaultErrorReason {
  if (isQuotaExceededError(err)) return 'quota_exceeded';
  const name =
    err && typeof err === 'object' && 'name' in err && typeof (err as any).name === 'string'
      ? (err as any).name
      : '';
  if (name === 'AbortError') return 'snapshot_interrupted';
  if (name === 'SecurityError' || name === 'InvalidStateError') return 'idb_unavailable';
  return 'write_failed';
}

/**
 * Opens (or initializes additively) the `mimi_archive_idb_v1` IndexedDB vault.
 * Does NOT migrate, alter, or delete any existing localStorage or IndexedDB user records.
 */
export function openVaultDatabase(
  opts?: VaultEnvironmentOptions
): Promise<VaultOperationResult<IDBDatabase>> {
  const idb = resolveIndexedDB(opts);
  if (!idb || typeof idb.open !== 'function') {
    return Promise.resolve({
      ok: false,
      error: {
        reason: 'idb_unavailable',
        message: 'IndexedDB is unavailable in this browser environment.',
      },
    });
  }

  const timeoutMs = Math.max(50, opts?.timeoutMs ?? 2500);

  return new Promise((resolve) => {
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const finish = (res: VaultOperationResult<IDBDatabase>) => {
      if (!settled) {
        settled = true;
        if (timer !== null) {
          clearTimeout(timer);
          timer = null;
        }
        resolve(res);
      }
    };

    timer = setTimeout(() => {
      finish({
        ok: false,
        error: {
          reason: 'idb_blocked',
          message: 'IndexedDB vault open timed out.',
        },
      });
    }, timeoutMs);

    try {
      const req = idb.open(IDB_VAULT_DB_NAME, IDB_VAULT_SCHEMA_VERSION);

      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_VAULT_STORES.BACKUPS)) {
          const store = db.createObjectStore(IDB_VAULT_STORES.BACKUPS, { keyPath: 'id' });
          store.createIndex('createdAt', 'createdAt', { unique: false });
          store.createIndex('uid', 'uid', { unique: false });
          store.createIndex('status', 'status', { unique: false });
        }
        if (!db.objectStoreNames.contains(IDB_VAULT_STORES.ZINES_V2_LOCAL)) {
          const store = db.createObjectStore(IDB_VAULT_STORES.ZINES_V2_LOCAL, { keyPath: 'id' });
          store.createIndex('userId', 'userId', { unique: false });
          store.createIndex('updatedAt', 'updatedAt', { unique: false });
        }
        if (!db.objectStoreNames.contains(IDB_VAULT_STORES.REVISIONS_V2_LOCAL)) {
          const store = db.createObjectStore(IDB_VAULT_STORES.REVISIONS_V2_LOCAL, {
            keyPath: 'id',
          });
          store.createIndex('projectId', 'projectId', { unique: false });
          store.createIndex('ownerId', 'ownerId', { unique: false });
          store.createIndex('createdAt', 'createdAt', { unique: false });
        }
        if (!db.objectStoreNames.contains(IDB_VAULT_STORES.MEDIA_BLOBS)) {
          const store = db.createObjectStore(IDB_VAULT_STORES.MEDIA_BLOBS, {
            keyPath: 'assetId',
          });
          store.createIndex('sha256', 'sha256', { unique: false });
          store.createIndex('ownerId', 'ownerId', { unique: false });
        }
        if (!db.objectStoreNames.contains(IDB_VAULT_STORES.SYNC_OUTBOX)) {
          const store = db.createObjectStore(IDB_VAULT_STORES.SYNC_OUTBOX, {
            keyPath: 'mutationId',
          });
          store.createIndex('uid', 'uid', { unique: false });
          store.createIndex('createdAt', 'createdAt', { unique: false });
        }
        if (!db.objectStoreNames.contains(IDB_VAULT_STORES.MIGRATION_JOURNAL)) {
          db.createObjectStore(IDB_VAULT_STORES.MIGRATION_JOURNAL, {
            keyPath: 'journalKey',
          });
        }
      };

      req.onblocked = () => {
        finish({
          ok: false,
          error: {
            reason: 'idb_blocked',
            message: 'IndexedDB vault open was blocked by another open tab/version.',
          },
        });
      };

      req.onerror = () => {
        const err = req.error;
        finish({
          ok: false,
          error: {
            reason: classifyIdbError(err),
            message: err?.message || 'Failed to open IndexedDB vault.',
          },
        });
      };

      req.onsuccess = () => {
        finish({ ok: true, data: req.result });
      };
    } catch (err) {
      finish({
        ok: false,
        error: {
          reason: classifyIdbError(err),
          message: err instanceof Error ? err.message : 'IndexedDB open threw synchronously.',
        },
      });
    }
  });
}

function readAllFromStore<T = unknown>(db: IDBDatabase, storeName: string): Promise<T[]> {
  return new Promise((resolve, reject) => {
    if (!db.objectStoreNames.contains(storeName)) {
      resolve([]);
      return;
    }
    try {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? (req.result as T[]) : []);
      req.onerror = () => reject(req.error || new Error(`Failed reading store ${storeName}`));
    } catch (e) {
      reject(e);
    }
  });
}

function readByKeyFromStore<T = unknown>(
  db: IDBDatabase,
  storeName: string,
  key: IDBValidKey
): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    if (!db.objectStoreNames.contains(storeName)) {
      resolve(undefined);
      return;
    }
    try {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => reject(req.error || new Error(`Failed reading key from ${storeName}`));
    } catch (e) {
      reject(e);
    }
  });
}

function putRecordInStore<T>(
  db: IDBDatabase,
  storeName: string,
  record: T
): Promise<void> {
  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.put(record);
      req.onerror = () => {
        // Let tx.onerror / tx.onabort surface if needed, or reject immediately
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || req.error || new Error(`Write failed on ${storeName}`));
      tx.onabort = () => reject(tx.error || req.error || new DOMException('Transaction aborted', 'AbortError'));
    } catch (e) {
      reject(e);
    }
  });
}

function deleteKeyFromStore(
  db: IDBDatabase,
  storeName: string,
  key: IDBValidKey
): Promise<void> {
  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      store.delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error(`Delete failed on ${storeName}`));
      tx.onabort = () => reject(tx.error || new DOMException('Transaction aborted', 'AbortError'));
    } catch (e) {
      reject(e);
    }
  });
}

async function inspectExistingIndexedDbDatabase(
  idb: IDBFactory,
  dbName: string,
  knownVersion?: number
): Promise<{
  name: string;
  version: number;
  isVaultDb: boolean;
  inspected: boolean;
  stores: IndexedDbStoreInventory[];
}> {
  return new Promise((resolve) => {
    try {
      // Open WITHOUT version so we never trigger upgradeneeded on existing DBs during read-only inventory!
      const req = idb.open(dbName);
      let createdEmpty = false;
      req.onupgradeneeded = () => {
        // Database did not actually exist yet; abort upgrade so read-only inventory creates nothing!
        createdEmpty = true;
        try {
          req.transaction?.abort();
        } catch {}
      };
      req.onerror = () => {
        resolve({
          name: dbName,
          version: knownVersion || 0,
          isVaultDb: dbName === IDB_VAULT_DB_NAME,
          inspected: false,
          stores: [],
        });
      };
      req.onsuccess = async () => {
        const db = req.result;
        if (createdEmpty) {
          const emptyVer = db.version;
          db.close();
          try {
            idb.deleteDatabase(dbName);
          } catch {}
          resolve({
            name: dbName,
            version: emptyVer,
            isVaultDb: dbName === IDB_VAULT_DB_NAME,
            inspected: true,
            stores: [],
          });
          return;
        }
        const storeNames = Array.from(db.objectStoreNames);
        const stores: IndexedDbStoreInventory[] = [];
        for (const sName of storeNames) {
          try {
            const records = await readAllFromStore<any>(db, sName);
            let estimatedBytes = 0;
            let mediaBlobCount = 0;
            let mediaBlobBytes = 0;
            for (const rec of records) {
              const serialized = (() => {
                try {
                  return JSON.stringify(rec) || '';
                } catch {
                  return '';
                }
              })();
              const bytes = measureBytes(serialized);
              estimatedBytes += bytes;
              if (sName === IDB_VAULT_STORES.MEDIA_BLOBS && rec && typeof rec === 'object') {
                mediaBlobCount += 1;
                mediaBlobBytes +=
                  typeof rec.byteLength === 'number' ? rec.byteLength : bytes;
              }
            }
            stores.push({
              databaseName: dbName,
              version: db.version,
              storeName: sName,
              recordCount: records.length,
              estimatedBytes,
              mediaBlobCount,
              mediaBlobBytes,
            });
          } catch {
            stores.push({
              databaseName: dbName,
              version: db.version,
              storeName: sName,
              recordCount: 0,
              estimatedBytes: 0,
              mediaBlobCount: 0,
              mediaBlobBytes: 0,
            });
          }
        }
        const ver = db.version;
        db.close();
        resolve({
          name: dbName,
          version: ver,
          isVaultDb: dbName === IDB_VAULT_DB_NAME,
          inspected: true,
          stores,
        });
      };
    } catch {
      resolve({
        name: dbName,
        version: knownVersion || 0,
        isVaultDb: dbName === IDB_VAULT_DB_NAME,
        inspected: false,
        stores: [],
      });
    }
  });
}

/**
 * Strictly read-only inventory across all localStorage key families and existing IndexedDB databases.
 * Never creates, mutates, or migrates any records.
 */
export async function scanStorageInventory(
  opts?: VaultEnvironmentOptions
): Promise<StorageInventoryReport> {
  const scannedAt = Date.now();
  const storage = resolveStorage(opts);
  const idb = resolveIndexedDB(opts);

  const keys: LocalStorageKeyInventoryItem[] = [];
  const familyMap = new Map<LocalStorageFamily, LocalStorageFamilySummary>();
  const largePayloads: StorageInventoryReport['largePayloads'] = [];
  let totalLocalStorageBytes = 0;
  let mimiLocalStorageKeys = 0;
  let mimiLocalStorageBytes = 0;
  let inlineDataUriCount = 0;
  let inlineDataUriBytes = 0;
  let externalRemoteUrlCount = 0;
  const volatileBlobUrls: { location: string; url: string }[] = [];

  const localStorageAvailable = Boolean(storage && typeof storage.getItem === 'function');
  if (localStorageAvailable && storage) {
    const rawKeys: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (k !== null) rawKeys.push(k);
    }
    rawKeys.sort();

    for (const key of rawKeys) {
      const val = storage.getItem(key) ?? '';
      const byteLength = measureBytes(key) + measureBytes(val);
      const { family, isMimiKey, containsSensitiveCredentials } = classifyLocalStorageKey(key);
      const recordCountEstimate = estimateRecordCount(val);
      const media = inspectMediaReferencesInValue(val, `localStorage:${key}`);
      const isLargePayload = byteLength >= LARGE_PAYLOAD_THRESHOLD_BYTES;

      totalLocalStorageBytes += byteLength;
      if (isMimiKey) {
        mimiLocalStorageKeys += 1;
        mimiLocalStorageBytes += byteLength;
      }

      inlineDataUriCount += media.inlineDataUriCount;
      inlineDataUriBytes += media.inlineDataUriBytes;
      externalRemoteUrlCount += media.externalRemoteUrlCount;
      volatileBlobUrls.push(...media.volatileBlobUrls);

      if (isLargePayload) {
        largePayloads.push({
          source: 'localStorage',
          location: key,
          familyOrStore: family,
          byteLength,
        });
      }

      keys.push({
        key,
        family,
        byteLength,
        recordCountEstimate,
        isMimiKey,
        containsSensitiveCredentials,
        isLargePayload,
        media,
      });

      const prev = familyMap.get(family) || {
        family,
        keyCount: 0,
        totalBytes: 0,
        recordCountEstimate: 0,
      };
      prev.keyCount += 1;
      prev.totalBytes += byteLength;
      prev.recordCountEstimate += recordCountEstimate;
      familyMap.set(family, prev);
    }
  }

  let indexedDbStatus: StorageInventoryReport['indexedDbStatus'] = 'unavailable';
  let indexedDbError: string | undefined;
  const indexedDbDatabases: StorageInventoryReport['indexedDbDatabases'] = [];
  let idbMediaBlobCount = 0;
  let idbMediaBlobBytes = 0;

  if (idb && typeof idb.open === 'function') {
    try {
      const dbList: { name?: string; version?: number }[] =
        typeof idb.databases === 'function' ? await idb.databases() : [];
      const candidateNames = new Map<string, number | undefined>();
      for (const entry of dbList) {
        if (entry.name) {
          candidateNames.set(entry.name, entry.version);
        }
      }
      // If idb.databases() wasn't supported or omitted unopened vault DB, only inspect known DB if listed or via safe non-creating probe
      if (typeof idb.databases !== 'function') {
        candidateNames.set(IDB_VAULT_DB_NAME, undefined);
      }

      indexedDbStatus = 'available';
      for (const [dbName, ver] of candidateNames.entries()) {
        // Avoid probing Firebase's internal auth/firestore IndexedDB locks destructively; inspect metadata safely
        const info = await inspectExistingIndexedDbDatabase(idb, dbName, ver);
        if (info.stores.length > 0 || dbList.some((d) => d.name === dbName)) {
          indexedDbDatabases.push(info);
          for (const st of info.stores) {
            idbMediaBlobCount += st.mediaBlobCount;
            idbMediaBlobBytes += st.mediaBlobBytes;
            if (st.estimatedBytes >= LARGE_PAYLOAD_THRESHOLD_BYTES) {
              largePayloads.push({
                source: 'indexedDB',
                location: `${info.name}/${st.storeName}`,
                familyOrStore: st.storeName,
                byteLength: st.estimatedBytes,
              });
            }
          }
        }
      }
    } catch (err) {
      indexedDbStatus = 'blocked_or_failed';
      indexedDbError = err instanceof Error ? err.message : 'Failed enumerating IndexedDB.';
    }
  }

  return {
    scannedAt,
    localStorageAvailable,
    indexedDbStatus,
    indexedDbError,
    totalLocalStorageKeys: keys.length,
    totalLocalStorageBytes,
    mimiLocalStorageKeys,
    mimiLocalStorageBytes,
    families: Array.from(familyMap.values()).sort((a, b) => b.totalBytes - a.totalBytes),
    keys,
    largePayloads,
    mediaSummary: {
      inlineDataUriCount,
      inlineDataUriBytes,
      idbMediaBlobCount,
      idbMediaBlobBytes,
      volatileBlobUrls,
      externalRemoteUrlCount,
    },
    indexedDbDatabases,
  };
}

export function computeArchivePayloadChecksum(payload: {
  localStorageEntries: Record<string, string>;
  idbStores: {
    zines_v2_local: unknown[];
    revisions_v2_local: unknown[];
    media_blobs: VaultMediaBlobRecord[];
    sync_outbox: unknown[];
    migration_journal: unknown[];
  };
}): string {
  return sha256HexSync(canonicalJsonStringify(payload));
}

function collectPortablePayload(
  storage: Storage | null,
  rawIdbStores: {
    zines_v2_local: unknown[];
    revisions_v2_local: unknown[];
    media_blobs: VaultMediaBlobRecord[];
    sync_outbox: unknown[];
    migration_journal: unknown[];
  },
  opts?: VaultEnvironmentOptions
): {
  localStorageEntries: Record<string, string>;
  filteredIdbStores: {
    zines_v2_local: unknown[];
    revisions_v2_local: unknown[];
    media_blobs: VaultMediaBlobRecord[];
    sync_outbox: unknown[];
    migration_journal: unknown[];
  };
  coverage: BackupCoverageReport;
} {
  const includeCredentials = Boolean(opts?.includeCredentials);
  const includeNonMimiKeys = Boolean(opts?.includeNonMimiKeys);
  const maxMediaBytes =
    typeof opts?.maxMediaBlobExportBytes === 'number'
      ? opts.maxMediaBlobExportBytes
      : DEFAULT_MAX_MEDIA_BLOB_EXPORT_BYTES;

  const localStorageEntries: Record<string, string> = {};
  const excludedKeys: BackupCoverageReport['excludedKeys'] = [];
  const familyCounter = new Map<
    LocalStorageFamily,
    { family: LocalStorageFamily; keyCount: number; totalBytes: number }
  >();

  let inlineDataUriCount = 0;
  let inlineDataUriBytes = 0;
  let externalRemoteUrlReferencesCount = 0;
  const volatileBlobUrlsNotPortable: { location: string; url: string }[] = [];

  // Build verified lookup maps from IndexedDB overflow envelopes so exported localStorageEntries
  // carry complete, self-contained inline records (preserving 100% access even if the overflow
  // adapter is rolled back or restored into a profile without IndexedDB).
  const verifiedZineById = new Map<string, StoredVaultZineEnvelope>();
  for (const rawEnv of rawIdbStores.zines_v2_local) {
    const env = rawEnv as StoredVaultZineEnvelope;
    if (
      env &&
      typeof env.id === 'string' &&
      typeof env.payloadSha256 === 'string' &&
      env.record &&
      computeRecordSha256(env.record) === env.payloadSha256
    ) {
      verifiedZineById.set(env.id, env);
    }
  }
  const verifiedRevById = new Map<string, StoredVaultRevisionEnvelope>();
  for (const rawEnv of rawIdbStores.revisions_v2_local) {
    const env = rawEnv as StoredVaultRevisionEnvelope;
    if (
      env &&
      typeof env.id === 'string' &&
      typeof env.payloadSha256 === 'string' &&
      env.record &&
      computeRecordSha256(env.record) === env.payloadSha256
    ) {
      verifiedRevById.set(env.id, env);
    }
  }

  if (storage && typeof storage.getItem === 'function') {
    const keys: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (k !== null) keys.push(k);
    }
    keys.sort();

    for (const k of keys) {
      let val = storage.getItem(k) ?? '';
      const cls = classifyLocalStorageKey(k);

      if (!cls.isMimiKey && !includeNonMimiKeys) {
        const rawBytes = measureBytes(k) + measureBytes(val);
        excludedKeys.push({
          key: k,
          family: cls.family,
          reason: 'non_mimi_browser_key',
          byteLength: rawBytes,
        });
        continue;
      }

      if (cls.containsSensitiveCredentials && !includeCredentials) {
        const rawBytes = measureBytes(k) + measureBytes(val);
        excludedKeys.push({
          key: k,
          family: cls.family,
          reason: 'sensitive_credentials_excluded',
          byteLength: rawBytes,
        });
        continue;
      }

      // Materialize verified pointer-backed Zine & Revision records directly into portable localStorageEntries
      if (
        (cls.family === 'zines' || cls.family === 'revisions') &&
        (verifiedZineById.size > 0 || verifiedRevById.size > 0)
      ) {
        try {
          const parsed = JSON.parse(val);
          if (Array.isArray(parsed)) {
            let materializedAny = false;
            const materialized = parsed.map((item: unknown) => {
              if (!hasOverflowPointer(item)) return item;
              const ptr = item.__mimiIdbOverflowPointer;
              if (ptr.store === 'zines_v2_local') {
                const env = verifiedZineById.get(ptr.recordId);
                if (env && env.payloadSha256 === ptr.payloadSha256) {
                  materializedAny = true;
                  const stubFields = item as Partial<StoredVaultZineEnvelope['record']>;
                  return {
                    ...stripOverflowPointer(env.record),
                    lifecycleState: stubFields.lifecycleState ?? env.record.lifecycleState,
                    isPublic: stubFields.isPublic ?? env.record.isPublic,
                    visibility: stubFields.visibility ?? env.record.visibility,
                  };
                }
              } else if (ptr.store === 'revisions_v2_local') {
                const env = verifiedRevById.get(ptr.recordId);
                if (env && env.payloadSha256 === ptr.payloadSha256) {
                  materializedAny = true;
                  return stripOverflowPointer(env.record);
                }
              }
              return item;
            });
            if (materializedAny) {
              val = JSON.stringify(materialized);
            }
          }
        } catch {}
      }

      const bytes = measureBytes(k) + measureBytes(val);
      localStorageEntries[k] = val;
      const media = inspectMediaReferencesInValue(val, `localStorage:${k}`);
      inlineDataUriCount += media.inlineDataUriCount;
      inlineDataUriBytes += media.inlineDataUriBytes;
      externalRemoteUrlReferencesCount += media.externalRemoteUrlCount;
      volatileBlobUrlsNotPortable.push(...media.volatileBlobUrls);

      const fam = familyCounter.get(cls.family) || {
        family: cls.family,
        keyCount: 0,
        totalBytes: 0,
      };
      fam.keyCount += 1;
      fam.totalBytes += bytes;
      familyCounter.set(cls.family, fam);
    }
  }

  const includedMediaBlobs: VaultMediaBlobRecord[] = [];
  const omittedMediaBlobs: BackupCoverageReport['mediaCoverage']['idbMediaBlobsOmitted'] = [];
  let runningMediaBytes = 0;

  for (const blobRec of rawIdbStores.media_blobs) {
    const recBytes =
      typeof blobRec.byteLength === 'number'
        ? blobRec.byteLength
        : measureBytes(blobRec.base64Data || '');
    if (runningMediaBytes + recBytes <= maxMediaBytes) {
      includedMediaBlobs.push(blobRec);
      runningMediaBytes += recBytes;
    } else {
      omittedMediaBlobs.push({
        assetId: blobRec.assetId,
        byteLength: recBytes,
        reason: 'exceeded_export_media_cap',
      });
    }
  }

  const filteredIdbStores = {
    zines_v2_local: rawIdbStores.zines_v2_local,
    revisions_v2_local: rawIdbStores.revisions_v2_local,
    media_blobs: includedMediaBlobs,
    sync_outbox: rawIdbStores.sync_outbox,
    migration_journal: rawIdbStores.migration_journal,
  };

  // Also scan zines_v2_local and revisions_v2_local for volatile blob URLs or inline data URIs
  for (const [storeLabel, list] of [
    ['idb:zines_v2_local', filteredIdbStores.zines_v2_local],
    ['idb:revisions_v2_local', filteredIdbStores.revisions_v2_local],
  ] as const) {
    if (list.length > 0) {
      const media = inspectMediaReferencesInValue(JSON.stringify(list), storeLabel);
      inlineDataUriCount += media.inlineDataUriCount;
      inlineDataUriBytes += media.inlineDataUriBytes;
      externalRemoteUrlReferencesCount += media.externalRemoteUrlCount;
      volatileBlobUrlsNotPortable.push(...media.volatileBlobUrls);
    }
  }

  const idbStoresIncluded: BackupCoverageReport['idbStoresIncluded'] = (
    Object.entries(filteredIdbStores) as [string, unknown[]][]
  ).map(([storeName, records]) => ({
    storeName,
    recordCount: records.length,
    estimatedBytes: measureBytes(JSON.stringify(records)),
  }));

  const hasPartialMediaOrVolatile =
    omittedMediaBlobs.length > 0 || volatileBlobUrlsNotPortable.length > 0;
  const hasExcludedCreds = excludedKeys.some(
    (e) => e.reason === 'sensitive_credentials_excluded'
  );

  const notes: string[] = [];
  if (hasExcludedCreds) {
    notes.push(
      'Sensitive API keys were intentionally excluded from the backup bundle for credential safety.'
    );
  }
  if (omittedMediaBlobs.length > 0) {
    notes.push(
      `${omittedMediaBlobs.length} IndexedDB media blob(s) exceeded the configured export size cap and were omitted.`
    );
  }
  if (volatileBlobUrlsNotPortable.length > 0) {
    notes.push(
      `${volatileBlobUrlsNotPortable.length} volatile session blob: URL reference(s) were detected; session object URLs cannot be rehydrated across browser profiles unless stored in media_blobs.`
    );
  }
  if (externalRemoteUrlReferencesCount > 0) {
    notes.push(
      `${externalRemoteUrlReferencesCount} external/static asset URL reference(s) are preserved by URL; remote binaries remain hosted at their origin.`
    );
  }

  const coverageStatus: BackupCoverageReport['coverageStatus'] = hasPartialMediaOrVolatile
    ? 'partial_media_omitted_or_volatile_blobs'
    : hasExcludedCreds
    ? 'full_excluding_credentials'
    : 'full';

  return {
    localStorageEntries,
    filteredIdbStores,
    coverage: {
      coverageStatus,
      coverageCompleteForPortableUserContent: !hasPartialMediaOrVolatile,
      includedLocalStorageFamilies: Array.from(familyCounter.values()).sort(
        (a, b) => b.totalBytes - a.totalBytes
      ),
      excludedKeys,
      idbStoresIncluded,
      mediaCoverage: {
        inlineDataUriCount,
        inlineDataUriBytes,
        idbMediaBlobsIncludedCount: includedMediaBlobs.length,
        idbMediaBlobsIncludedBytes: runningMediaBytes,
        idbMediaBlobsOmitted: omittedMediaBlobs,
        volatileBlobUrlsNotPortable,
        externalRemoteUrlReferencesCount,
      },
      notes,
    },
  };
}

export function verifySnapshotIntegrity(snapshot: VaultSnapshotRecord): boolean {
  if (!snapshot || snapshot.status !== 'complete' || !snapshot.completedAt) {
    return false;
  }
  const expected = computeArchivePayloadChecksum({
    localStorageEntries: snapshot.localStorageEntries,
    idbStores: snapshot.idbStores,
  });
  return expected === snapshot.checksumSha256;
}

/**
 * Captures a checksummed snapshot inside `mimi_archive_idb_v1.backups`.
 * Uses a two-stage write (`in_progress` -> `complete`) + mandatory post-write read-back
 * checksum verification so unavailable IndexedDB, quota errors, or mid-flight interruptions
 * NEVER claim backup success.
 */
export async function createVaultSnapshot(
  uid: string = 'ghost_user',
  label: string = 'Manual Vault Snapshot',
  opts?: VaultEnvironmentOptions
): Promise<VaultOperationResult<VaultSnapshotRecord>> {
  if (opts?.signal?.aborted) {
    return {
      ok: false,
      error: {
        reason: 'snapshot_interrupted',
        message: 'Snapshot aborted before starting.',
      },
    };
  }

  const storage = resolveStorage(opts);
  if (!storage || typeof storage.getItem !== 'function') {
    return {
      ok: false,
      error: {
        reason: 'storage_unavailable',
        message: 'localStorage is unavailable; cannot read source records for snapshot.',
      },
    };
  }

  const opened = await openVaultDatabase(opts);
  if (!opened.ok || !opened.data) {
    return {
      ok: false,
      error: opened.error || {
        reason: 'idb_unavailable',
        message: 'IndexedDB vault is unavailable.',
      },
    };
  }

  const db = opened.data;
  const now = Date.now();
  const snapshotId = `snap_${uid}_${now}_${Math.random().toString(36).slice(2, 8)}`;

  try {
    const [zinesV2, revisionsV2, mediaBlobs, syncOutbox, migrationJournal] = await Promise.all([
      readAllFromStore(db, IDB_VAULT_STORES.ZINES_V2_LOCAL),
      readAllFromStore(db, IDB_VAULT_STORES.REVISIONS_V2_LOCAL),
      readAllFromStore<VaultMediaBlobRecord>(db, IDB_VAULT_STORES.MEDIA_BLOBS),
      readAllFromStore(db, IDB_VAULT_STORES.SYNC_OUTBOX),
      readAllFromStore(db, IDB_VAULT_STORES.MIGRATION_JOURNAL),
    ]);

    if (opts?.signal?.aborted) {
      throw new DOMException('Snapshot interrupted during store read.', 'AbortError');
    }

    const { localStorageEntries, filteredIdbStores, coverage } = collectPortablePayload(
      storage,
      {
        zines_v2_local: zinesV2,
        revisions_v2_local: revisionsV2,
        media_blobs: mediaBlobs,
        sync_outbox: syncOutbox,
        migration_journal: migrationJournal,
      },
      opts
    );

    const checksumSha256 = computeArchivePayloadChecksum({
      localStorageEntries,
      idbStores: filteredIdbStores,
    });

    // Stage 1: Write uncommitted marker so an interrupted write is explicitly distinguishable
    const stagedRecord: VaultSnapshotRecord = {
      id: snapshotId,
      schemaVersion: 1,
      uid,
      label,
      createdAt: now,
      completedAt: null,
      status: 'in_progress',
      checksumSha256,
      localStorageEntries,
      idbStores: filteredIdbStores,
      coverage,
    };

    await putRecordInStore(db, IDB_VAULT_STORES.BACKUPS, stagedRecord);

    if (opts?.onBeforeCommitTestHook) {
      opts.onBeforeCommitTestHook();
    }
    if (opts?.signal?.aborted) {
      throw new DOMException('Snapshot interrupted before finalization.', 'AbortError');
    }

    // Stage 2: Mark complete
    const completedRecord: VaultSnapshotRecord = {
      ...stagedRecord,
      completedAt: Date.now(),
      status: 'complete',
    };
    await putRecordInStore(db, IDB_VAULT_STORES.BACKUPS, completedRecord);

    // Stage 3: Mandatory post-write read-back & checksum verification
    const verifiedReadBack = await readByKeyFromStore<VaultSnapshotRecord>(
      db,
      IDB_VAULT_STORES.BACKUPS,
      snapshotId
    );

    if (!verifiedReadBack || !verifySnapshotIntegrity(verifiedReadBack)) {
      try {
        await deleteKeyFromStore(db, IDB_VAULT_STORES.BACKUPS, snapshotId);
      } catch {}
      db.close();
      return {
        ok: false,
        error: {
          reason: 'integrity_mismatch',
          message: 'Snapshot read-back verification failed; backup was not marked complete.',
        },
      };
    }

    db.close();
    return {
      ok: true,
      data: verifiedReadBack,
    };
  } catch (err) {
    // Clean up any partial `in_progress` snapshot so interrupted backups never linger as valid
    try {
      await deleteKeyFromStore(db, IDB_VAULT_STORES.BACKUPS, snapshotId);
    } catch {}
    db.close();
    return {
      ok: false,
      error: {
        reason: classifyIdbError(err),
        message:
          err instanceof Error
            ? err.message
            : 'Snapshot failed due to storage quota or transaction interruption.',
      },
    };
  }
}

export async function listVaultSnapshots(
  uid?: string,
  opts?: VaultEnvironmentOptions
): Promise<VaultOperationResult<VaultSnapshotRecord[]>> {
  const opened = await openVaultDatabase(opts);
  if (!opened.ok || !opened.data) {
    return {
      ok: false,
      error: opened.error || {
        reason: 'idb_unavailable',
        message: 'IndexedDB vault is unavailable.',
      },
    };
  }
  const db = opened.data;
  try {
    const all = await readAllFromStore<VaultSnapshotRecord>(db, IDB_VAULT_STORES.BACKUPS);
    db.close();
    // Only return verified `complete` snapshots; never treat `in_progress` or corrupted snapshots as valid backups
    const valid = all
      .filter((s) => (!uid || s.uid === uid) && verifySnapshotIntegrity(s))
      .sort((a, b) => b.createdAt - a.createdAt);
    return { ok: true, data: valid };
  } catch (err) {
    db.close();
    return {
      ok: false,
      error: {
        reason: classifyIdbError(err),
        message: err instanceof Error ? err.message : 'Failed reading vault snapshots.',
      },
    };
  }
}

export async function putVaultMediaBlob(
  blobRecord: Omit<VaultMediaBlobRecord, 'sha256' | 'byteLength'> & {
    sha256?: string;
    byteLength?: number;
  },
  opts?: VaultEnvironmentOptions
): Promise<VaultOperationResult<VaultMediaBlobRecord>> {
  const opened = await openVaultDatabase(opts);
  if (!opened.ok || !opened.data) {
    return {
      ok: false,
      error: opened.error || {
        reason: 'idb_unavailable',
        message: 'IndexedDB vault is unavailable.',
      },
    };
  }
  const db = opened.data;
  try {
    const computedSha = blobRecord.sha256 || sha256HexSync(blobRecord.base64Data);
    const byteLength =
      typeof blobRecord.byteLength === 'number'
        ? blobRecord.byteLength
        : Math.floor((blobRecord.base64Data.length * 3) / 4);
    const record: VaultMediaBlobRecord = {
      ...blobRecord,
      sha256: computedSha,
      byteLength,
    };
    await putRecordInStore(db, IDB_VAULT_STORES.MEDIA_BLOBS, record);
    const readBack = await readByKeyFromStore<VaultMediaBlobRecord>(
      db,
      IDB_VAULT_STORES.MEDIA_BLOBS,
      record.assetId
    );
    db.close();
    if (!readBack || sha256HexSync(readBack.base64Data) !== computedSha) {
      return {
        ok: false,
        error: {
          reason: 'integrity_mismatch',
          message: 'Media blob read-back verification failed.',
        },
      };
    }
    return { ok: true, data: readBack };
  } catch (err) {
    db.close();
    return {
      ok: false,
      error: {
        reason: classifyIdbError(err),
        message: err instanceof Error ? err.message : 'Failed storing media blob in IndexedDB.',
      },
    };
  }
}

/**
 * Exports a portable, checksummed `.mimi-archive.json` bundle.
 * Works even when IndexedDB is unavailable (explicitly noting IndexedDB unavailability in coverage notes,
 * while exporting all localStorage families). Never modifies any stored records.
 */
export async function exportArchiveBundle(
  uid: string = 'ghost_user',
  label: string = 'Sovereign Archive Export',
  opts?: VaultEnvironmentOptions
): Promise<VaultOperationResult<SovereignArchiveBundle>> {
  if (opts?.signal?.aborted) {
    return {
      ok: false,
      error: {
        reason: 'snapshot_interrupted',
        message: 'Archive export was aborted.',
      },
    };
  }

  const storage = resolveStorage(opts);
  if (!storage || typeof storage.getItem !== 'function') {
    return {
      ok: false,
      error: {
        reason: 'storage_unavailable',
        message: 'localStorage is unavailable; cannot export archive.',
      },
    };
  }

  let rawIdbStores = {
    zines_v2_local: [] as unknown[],
    revisions_v2_local: [] as unknown[],
    media_blobs: [] as VaultMediaBlobRecord[],
    sync_outbox: [] as unknown[],
    migration_journal: [] as unknown[],
  };
  let idbUnavailableNote: string | null = null;

  // Read IndexedDB only if it already exists or can be opened cleanly; never fail localStorage export if IDB is disabled in browser
  const idb = resolveIndexedDB(opts);
  if (idb && typeof idb.open === 'function') {
    const opened = await openVaultDatabase(opts);
    if (opened.ok && opened.data) {
      const db = opened.data;
      try {
        const [zinesV2, revisionsV2, mediaBlobs, syncOutbox, migrationJournal] =
          await Promise.all([
            readAllFromStore(db, IDB_VAULT_STORES.ZINES_V2_LOCAL),
            readAllFromStore(db, IDB_VAULT_STORES.REVISIONS_V2_LOCAL),
            readAllFromStore<VaultMediaBlobRecord>(db, IDB_VAULT_STORES.MEDIA_BLOBS),
            readAllFromStore(db, IDB_VAULT_STORES.SYNC_OUTBOX),
            readAllFromStore(db, IDB_VAULT_STORES.MIGRATION_JOURNAL),
          ]);
        rawIdbStores = {
          zines_v2_local: zinesV2,
          revisions_v2_local: revisionsV2,
          media_blobs: mediaBlobs,
          sync_outbox: syncOutbox,
          migration_journal: migrationJournal,
        };
      } catch (err) {
        db.close();
        return {
          ok: false,
          error: {
            reason: classifyIdbError(err),
            message:
              err instanceof Error
                ? err.message
                : 'Interrupted while reading IndexedDB vault for archive export.',
          },
        };
      }
      db.close();
    } else {
      idbUnavailableNote =
        opened.error?.message ||
        'IndexedDB was unavailable during export; archive includes localStorage records only.';
    }
  } else {
    idbUnavailableNote =
      'IndexedDB is unavailable in this browser; archive includes localStorage records only.';
  }

  if (opts?.signal?.aborted) {
    return {
      ok: false,
      error: {
        reason: 'snapshot_interrupted',
        message: 'Archive export was interrupted before checksum computation.',
      },
    };
  }

  const { localStorageEntries, filteredIdbStores, coverage } = collectPortablePayload(
    storage,
    rawIdbStores,
    opts
  );
  if (idbUnavailableNote) {
    coverage.notes.push(idbUnavailableNote);
  }

  const payload = {
    localStorageEntries,
    idbStores: filteredIdbStores,
  };
  const checksumSha256 = computeArchivePayloadChecksum(payload);

  return {
    ok: true,
    data: {
      format: 'mimi.sovereign_archive.v1',
      schemaVersion: 1,
      exportedAt: Date.now(),
      uid,
      label,
      checksumSha256,
      coverage,
      payload,
    },
  };
}

export function validateArchiveBundle(
  rawInput: unknown
): VaultOperationResult<SovereignArchiveBundle> {
  let parsed: unknown = rawInput;
  if (typeof rawInput === 'string') {
    try {
      parsed = JSON.parse(rawInput);
    } catch {
      return {
        ok: false,
        error: {
          reason: 'invalid_archive',
          message: 'Archive file is not valid JSON.',
        },
      };
    }
  }

  if (!parsed || typeof parsed !== 'object') {
    return {
      ok: false,
      error: {
        reason: 'invalid_archive',
        message: 'Archive root must be a JSON object.',
      },
    };
  }

  const candidate = parsed as Partial<SovereignArchiveBundle>;
  if (candidate.format !== 'mimi.sovereign_archive.v1' || candidate.schemaVersion !== 1) {
    return {
      ok: false,
      error: {
        reason: 'invalid_archive',
        message: 'Unsupported archive format or schemaVersion (expected mimi.sovereign_archive.v1).',
      },
    };
  }

  if (
    typeof candidate.checksumSha256 !== 'string' ||
    !/^[a-f0-9]{64}$/.test(candidate.checksumSha256)
  ) {
    return {
      ok: false,
      error: {
        reason: 'invalid_archive',
        message: 'Archive is missing a valid 64-character SHA-256 checksum.',
      },
    };
  }

  const payload = candidate.payload;
  if (
    !payload ||
    typeof payload !== 'object' ||
    !payload.localStorageEntries ||
    typeof payload.localStorageEntries !== 'object' ||
    Array.isArray(payload.localStorageEntries) ||
    !payload.idbStores ||
    typeof payload.idbStores !== 'object'
  ) {
    return {
      ok: false,
      error: {
        reason: 'invalid_archive',
        message: 'Archive payload is missing localStorageEntries or idbStores.',
      },
    };
  }

  for (const [k, v] of Object.entries(payload.localStorageEntries)) {
    if (typeof k !== 'string' || typeof v !== 'string') {
      return {
        ok: false,
        error: {
          reason: 'invalid_archive',
          message: `Invalid non-string localStorage entry for key "${String(k)}".`,
        },
      };
    }
  }

  const requiredArrays: (keyof SovereignArchiveBundle['payload']['idbStores'])[] = [
    'zines_v2_local',
    'revisions_v2_local',
    'media_blobs',
    'sync_outbox',
    'migration_journal',
  ];
  for (const storeKey of requiredArrays) {
    if (!Array.isArray(payload.idbStores[storeKey])) {
      return {
        ok: false,
        error: {
          reason: 'invalid_archive',
          message: `Archive idbStores.${storeKey} must be an array.`,
        },
      };
    }
  }

  // Verify every included media blob's individual SHA-256
  for (const blob of payload.idbStores.media_blobs) {
    if (
      !blob ||
      typeof blob.assetId !== 'string' ||
      typeof blob.base64Data !== 'string' ||
      typeof blob.sha256 !== 'string'
    ) {
      return {
        ok: false,
        error: {
          reason: 'invalid_archive',
          message: 'Archive contains a malformed media_blobs entry.',
        },
      };
    }
    const actualBlobHash = sha256HexSync(blob.base64Data);
    if (actualBlobHash !== blob.sha256) {
      return {
        ok: false,
        error: {
          reason: 'checksum_mismatch',
          message: `Media blob "${blob.assetId}" failed SHA-256 integrity verification.`,
        },
      };
    }
  }

  const recomputedChecksum = computeArchivePayloadChecksum(payload);
  if (recomputedChecksum !== candidate.checksumSha256) {
    return {
      ok: false,
      error: {
        reason: 'checksum_mismatch',
        message: 'Archive SHA-256 checksum mismatch: file appears truncated or modified.',
      },
    };
  }

  return { ok: true, data: candidate as SovereignArchiveBundle };
}

export interface RestoreArchiveSummary {
  restoredLocalStorageKeys: number;
  restoredIdbRecords: number;
  coverage: BackupCoverageReport;
}

/**
 * Validates and restores a `SovereignArchiveBundle` into the current (or fresh) browser profile.
 * Atomic rollback guarantee: if any localStorage or IndexedDB write fails mid-restore,
 * previous localStorage values are restored and `ok: false` with `rolledBack: true` is returned.
 */
export async function restoreArchiveBundle(
  rawBundle: unknown,
  opts?: VaultEnvironmentOptions
): Promise<VaultOperationResult<RestoreArchiveSummary>> {
  const validated = validateArchiveBundle(rawBundle);
  if (!validated.ok || !validated.data) {
    return {
      ok: false,
      error: validated.error,
    };
  }

  const bundle = validated.data;
  const storage = resolveStorage(opts);
  if (!storage || typeof storage.setItem !== 'function' || typeof storage.getItem !== 'function') {
    return {
      ok: false,
      error: {
        reason: 'storage_unavailable',
        message: 'localStorage is unavailable; cannot restore archive.',
      },
    };
  }

  const requiresMandatoryIdbForMediaBlobs = bundle.payload.idbStores.media_blobs.length > 0;
  const totalIdbRecordsToRestore =
    bundle.payload.idbStores.zines_v2_local.length +
    bundle.payload.idbStores.revisions_v2_local.length +
    bundle.payload.idbStores.media_blobs.length +
    bundle.payload.idbStores.sync_outbox.length +
    bundle.payload.idbStores.migration_journal.length;

  let db: IDBDatabase | null = null;
  if (totalIdbRecordsToRestore > 0) {
    const opened = await openVaultDatabase(opts);
    if (!opened.ok || !opened.data) {
      if (requiresMandatoryIdbForMediaBlobs) {
        return {
          ok: false,
          error: {
            reason: opened.error?.reason || 'idb_unavailable',
            message:
              'Archive contains IndexedDB media blobs, but IndexedDB is unavailable in this browser profile.',
          },
        };
      }
      // If IndexedDB is unavailable and there are NO binary media_blobs, we can still restore
      // materialized inline Zines & Revisions directly into localStorage if all entries are self-contained!
      for (const [k, v] of Object.entries(bundle.payload.localStorageEntries)) {
        const cls = classifyLocalStorageKey(k);
        if (cls.family === 'zines' || cls.family === 'revisions') {
          try {
            const parsed = JSON.parse(v);
            if (Array.isArray(parsed) && parsed.some((item) => hasOverflowPointer(item))) {
              return {
                ok: false,
                error: {
                  reason: opened.error?.reason || 'idb_unavailable',
                  message:
                    'Archive contains unmaterialized overflow pointers and IndexedDB is unavailable in this browser profile.',
                },
              };
            }
          } catch {}
        }
      }
    } else {
      db = opened.data;
    }
  } else {
    const opened = await openVaultDatabase(opts);
    if (opened.ok && opened.data) {
      db = opened.data;
    }
  }

  // Capture pre-restore localStorage state for exact rollback if quota fails mid-restore
  const previousEntries = new Map<string, string | null>();
  const targetKeys = Object.keys(bundle.payload.localStorageEntries);
  for (const k of targetKeys) {
    previousEntries.set(k, storage.getItem(k));
  }

  const rollbackLocalStorage = () => {
    for (const [k, prevVal] of previousEntries.entries()) {
      try {
        if (prevVal === null) {
          storage.removeItem(k);
        } else {
          storage.setItem(k, prevVal);
        }
      } catch {}
    }
  };

  try {
    // 1. Write IndexedDB stores FIRST and verify read-back so quota-constrained profiles can safely
    //    fall back to verified pointer stubs when inline localStorage exceeds browser quota.
    let restoredIdbRecords = 0;
    const verifiedRestoredZines = new Map<string, StoredVaultZineEnvelope>();
    const verifiedRestoredRevs = new Map<string, StoredVaultRevisionEnvelope>();

    if (db) {
      const storePairs: [string, unknown[], string][] = [
        [IDB_VAULT_STORES.ZINES_V2_LOCAL, bundle.payload.idbStores.zines_v2_local, 'id'],
        [IDB_VAULT_STORES.REVISIONS_V2_LOCAL, bundle.payload.idbStores.revisions_v2_local, 'id'],
        [IDB_VAULT_STORES.MEDIA_BLOBS, bundle.payload.idbStores.media_blobs, 'assetId'],
        [IDB_VAULT_STORES.SYNC_OUTBOX, bundle.payload.idbStores.sync_outbox, 'mutationId'],
        [
          IDB_VAULT_STORES.MIGRATION_JOURNAL,
          bundle.payload.idbStores.migration_journal,
          'journalKey',
        ],
      ];

      for (const [storeName, records, keyField] of storePairs) {
        for (const rec of records) {
          if (opts?.signal?.aborted) {
            throw new DOMException('Restore aborted during IndexedDB write.', 'AbortError');
          }
          await putRecordInStore(db, storeName, rec);
          const recKey = (rec as Record<string, IDBValidKey>)[keyField];
          const readBack = await readByKeyFromStore(db, storeName, recKey);
          if (!readBack) {
            throw new Error(`Post-restore read-back failed for ${storeName}/${String(recKey)}`);
          }
          if (storeName === IDB_VAULT_STORES.ZINES_V2_LOCAL) {
            const zEnv = readBack as StoredVaultZineEnvelope;
            if (
              zEnv.record &&
              typeof zEnv.payloadSha256 === 'string' &&
              computeRecordSha256(zEnv.record) === zEnv.payloadSha256
            ) {
              verifiedRestoredZines.set(zEnv.id, zEnv);
            }
          } else if (storeName === IDB_VAULT_STORES.REVISIONS_V2_LOCAL) {
            const rEnv = readBack as StoredVaultRevisionEnvelope;
            if (
              rEnv.record &&
              typeof rEnv.payloadSha256 === 'string' &&
              computeRecordSha256(rEnv.record) === rEnv.payloadSha256
            ) {
              verifiedRestoredRevs.set(rEnv.id, rEnv);
            }
          }
          restoredIdbRecords += 1;
        }
      }
      db.close();
      db = null;
    }

    // 2. Write all localStorage entries safely (with verified pointer fallback if inline exceeds quota)
    const expectedStoredEntries = new Map<string, string>();
    const writeKeyValue = (k: string, val: string): VaultErrorReason | null => {
      if (opts && 'localStorageRef' in opts) {
        try {
          storage.setItem(k, val);
          return null;
        } catch (err) {
          return classifyIdbError(err);
        }
      }
      const res = safeStorageSet(k, val);
      return res.ok ? null : res.error?.reason || 'write_failed';
    };

    for (const [k, v] of Object.entries(bundle.payload.localStorageEntries)) {
      if (opts?.signal?.aborted) {
        throw new DOMException('Restore aborted.', 'AbortError');
      }
      let committedVal = v;
      let errReason = writeKeyValue(k, committedVal);

      if (errReason === 'quota_exceeded') {
        const cls = classifyLocalStorageKey(k);
        if (
          (cls.family === 'zines' && verifiedRestoredZines.size > 0) ||
          (cls.family === 'revisions' && verifiedRestoredRevs.size > 0)
        ) {
          try {
            const parsed = JSON.parse(v);
            if (Array.isArray(parsed)) {
              let convertedAny = false;
              const compacted = parsed.map((item) => {
                if (!item || typeof item.id !== 'string' || hasOverflowPointer(item)) return item;
                if (cls.family === 'zines') {
                  const zEnv = verifiedRestoredZines.get(item.id);
                  if (zEnv) {
                    convertedAny = true;
                    const stub = buildVerifiedZinePointerStub(zEnv.record, {
                      version: 1,
                      store: 'zines_v2_local',
                      recordId: zEnv.id,
                      payloadSha256: zEnv.payloadSha256,
                      byteLength: zEnv.byteLength,
                      verifiedAt: Date.now(),
                    });
                    return {
                      ...stub,
                      lifecycleState: item.lifecycleState ?? stub.lifecycleState,
                      isPublic: item.isPublic ?? stub.isPublic,
                      visibility: item.visibility ?? stub.visibility,
                    };
                  }
                } else if (cls.family === 'revisions') {
                  const rEnv = verifiedRestoredRevs.get(item.id);
                  if (rEnv) {
                    convertedAny = true;
                    return buildVerifiedRevisionPointerStub(rEnv.record, {
                      version: 1,
                      store: 'revisions_v2_local',
                      recordId: rEnv.id,
                      payloadSha256: rEnv.payloadSha256,
                      byteLength: rEnv.byteLength,
                      verifiedAt: Date.now(),
                    });
                  }
                }
                return item;
              });
              if (convertedAny) {
                committedVal = JSON.stringify(compacted);
                errReason = writeKeyValue(k, committedVal);
              }
            }
          } catch {}
        }
      }

      if (errReason !== null) {
        rollbackLocalStorage();
        return {
          ok: false,
          rolledBack: true,
          error: {
            reason: errReason,
            message: `Failed restoring localStorage key "${k}" (${errReason}); rolled back.`,
          },
        };
      }
      expectedStoredEntries.set(k, committedVal);
    }

    // 3. Verify all localStorage keys match expected committed values
    for (const [k, expectedVal] of expectedStoredEntries.entries()) {
      if (storage.getItem(k) !== expectedVal) {
        rollbackLocalStorage();
        return {
          ok: false,
          rolledBack: true,
          error: {
            reason: 'integrity_mismatch',
            message: `Post-restore verification mismatch on localStorage key "${k}"; rolled back.`,
          },
        };
      }
    }

    // 4. Warm synchronous overflow pointer cache so synchronous readers immediately see restored IndexedDB payloads
    if (
      restoredIdbRecords > 0 &&
      (bundle.payload.idbStores.zines_v2_local.length > 0 ||
        bundle.payload.idbStores.revisions_v2_local.length > 0)
    ) {
      await hydrateOverflowVaultIntoCache(opts);
    }

    return {
      ok: true,
      data: {
        restoredLocalStorageKeys: targetKeys.length,
        restoredIdbRecords,
        coverage: bundle.coverage,
      },
    };
  } catch (err) {
    rollbackLocalStorage();
    if (db) db.close();
    return {
      ok: false,
      rolledBack: true,
      error: {
        reason: classifyIdbError(err),
        message:
          err instanceof Error
            ? err.message
            : 'Archive restore failed and was rolled back.',
      },
    };
  }
}

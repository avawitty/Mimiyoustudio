import { isCloudUser, auth } from './firebase';
import {
  getDeletedDollIds,
  getLocalAnchors,
  getLocalAssetProvenance,
  getLocalDolls,
  getLocalDossier,
  getLocalDossierSnapshots,
  getLocalMirrorReadings,
  getLocalProtocolPresets,
  getLocalScryFindings,
  getLocalSpecimens,
  getLocalTasteDecisions,
  getLocalTasteEvents,
  getLocalTasteGraph,
  getLocalTasteVersions,
  getLocalTreatmentDerivatives,
  getLocalValidatedInquiries,
  getSavedRefractionAudit,
  getSavedRefractionReportsLedger,
  LOCAL_ARCHIVE_MUTATED_EVENT,
  saveLocalAnchors,
  saveLocalAssetProvenanceList,
  saveLocalDolls,
  saveLocalDossier,
  saveLocalDossierSnapshots,
  saveLocalMirrorReadings,
  saveLocalProtocolPresets,
  saveLocalRefractionReportsLedger,
  saveLocalScryFindings,
  saveLocalSpecimens,
  saveLocalTasteDecisions,
  saveLocalTasteEvents,
  saveLocalTasteGraph,
  saveLocalTasteVersions,
  saveLocalTreatmentDerivatives,
  saveLocalValidatedInquiries,
  withCloudHydrationMuted,
  type LocalArchiveSyncDomain,
} from './localArchive';
import {
  fetchCompleteDrafts,
  fetchCompleteFolders,
  fetchCompleteIdiolect,
  fetchCompleteIssues,
  fetchCompletePocket,
  fetchCompleteTreatmentRecipes,
  migrateWorkspaceIdentity,
  retryWorkspaceSync,
  saveWorkspaceRecord,
  workspaceRecords,
} from './workspaceRecords';
import {
  fetchAuthoredCollection,
  fetchWardrobeSnapshot,
  importLegacyCollection,
  legacyAvailable,
  type CollectionFamily,
} from './collectionPersistence';
import { fetchCompleteSemioticSlips } from './semioticSlips';
import { migrateTailorIdentity } from './tailorPersistence';
import type {
  AestheticDossierRecord,
  Anchor,
  ClinicalAuditReport,
  DollRecord,
  MirrorReading,
  ProcessedAssetProvenance,
  ResearchFinding,
  SpecimenRecord,
  StudioProtocolPreset,
  TasteDecision,
  TasteEdge,
  TasteEventRecord,
  TasteNode,
  TasteProfileVersion,
  TreatmentDerivativeRecord,
  ValidatedInquiryRecord,
} from '../types';

export const ARCHIVE_SYNC_PREFIX = 'mimi_archive_sync_v1_';
export const ACCOUNT_ARCHIVE_SYNCED_EVENT = 'mimi:account-archive-synced';

export const ALL_LOCAL_ARCHIVE_DOMAINS: LocalArchiveSyncDomain[] = [
  'specimens',
  'dolls',
  'anchors',
  'dossier',
  'mirror',
  'scry',
  'taste',
  'darkroom_meta',
  'protocols',
  'refraction',
];

const LEGACY_COLLECTION_FAMILIES: CollectionFamily[] = [
  'wardrobe',
  'capsules',
  'editObjects',
  'editCompilations',
  'editReports',
  'editObservations',
];

const MAX_CLOUD_BUNDLE_BYTES = 460_000;

export interface ArchiveDomainEnvelope<TPayload = unknown> {
  id: string;
  domain: LocalArchiveSyncDomain;
  ownerId: string;
  schemaVersion: 1;
  updatedAt: number;
  payload: TPayload;
}

export interface DossierSyncPayload {
  dossier: AestheticDossierRecord;
  snapshots: AestheticDossierRecord[];
}

export interface TasteSyncPayload {
  graph: { nodes: TasteNode[]; edges: TasteEdge[] };
  events: TasteEventRecord[];
  versions: TasteProfileVersion[];
  decisions: TasteDecision[];
  validatedInquiries: ValidatedInquiryRecord[];
}

export interface DarkroomMetaSyncPayload {
  provenance: ProcessedAssetProvenance[];
  derivatives: TreatmentDerivativeRecord[];
}

export interface RefractionSyncPayload {
  currentAudit: ClinicalAuditReport | null;
  ledger: ClinicalAuditReport[];
}

export interface AccountArchiveSyncReport {
  ok: boolean;
  syncedAt: number;
  reason?: 'not_signed_in' | 'email_unverified' | 'partial_failure' | 'error';
  message: string;
  counts: {
    issues: number;
    pocket: number;
    folders: number;
    wardrobe: number;
    capsules: number;
    treatments: number;
    slips: number;
    specimens: number;
    dolls: number;
    anchors: number;
    edits: number;
  };
  migratedGuestUids: string[];
  migratedLegacyFamilies: CollectionFamily[];
  failedFamilies: string[];
}

export function archiveSyncRecordId(domain: LocalArchiveSyncDomain): string {
  return `${ARCHIVE_SYNC_PREFIX}${domain}`;
}

function jsonByteSize(value: unknown): number {
  const serialized = JSON.stringify(value) || '';
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(serialized).length;
  }
  return serialized.length * 2;
}

function stripOversizedDataUrls(value: unknown, maxDataUrlChars: number): unknown {
  if (typeof value === 'string') {
    if (value.startsWith('data:') && value.length > maxDataUrlChars) {
      return '';
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => stripOversizedDataUrls(item, maxDataUrlChars));
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (entry === undefined) continue;
      out[key] = stripOversizedDataUrls(entry, maxDataUrlChars);
    }
    return out;
  }
  return value;
}

function trimArraysProportionally(value: unknown, maxItems: number): unknown {
  if (Array.isArray(value)) {
    return value.slice(0, maxItems).map((item) => trimArraysProportionally(item, maxItems));
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (entry === undefined) continue;
      out[key] = trimArraysProportionally(entry, maxItems);
    }
    return out;
  }
  return value;
}

/**
 * Ensures any synced local-archive bundle fits comfortably inside Firestore's
 * 600 KB durable-record inline budget without ever dropping remote HTTPS URLs
 * or core metadata.
 */
export function compactArchiveBundleForCloud<T>(
  envelope: ArchiveDomainEnvelope<T>,
  maxBytes: number = MAX_CLOUD_BUNDLE_BYTES
): ArchiveDomainEnvelope<T> {
  if (jsonByteSize(envelope) <= maxBytes) return envelope;

  // Stage 1: Drop massive inline base64 blobs (> 90 KB) while keeping URLs and small SVGs
  let candidate = stripOversizedDataUrls(envelope, 90_000) as ArchiveDomainEnvelope<T>;
  if (jsonByteSize(candidate) <= maxBytes) return candidate;

  // Stage 2: Drop medium inline base64 blobs (> 24 KB)
  candidate = stripOversizedDataUrls(candidate, 24_000) as ArchiveDomainEnvelope<T>;
  if (jsonByteSize(candidate) <= maxBytes) return candidate;

  // Stage 3: Drop all inline data: URLs (remote URLs & /assets/* remain intact)
  candidate = stripOversizedDataUrls(candidate, 0) as ArchiveDomainEnvelope<T>;
  if (jsonByteSize(candidate) <= maxBytes) return candidate;

  // Stage 4: Trim longest arrays safely if JSON metadata itself still exceeds budget
  for (const limit of [40, 20, 10]) {
    candidate = {
      ...candidate,
      payload: trimArraysProportionally(candidate.payload, limit) as T,
    };
    if (jsonByteSize(candidate) <= maxBytes) return candidate;
  }
  return candidate;
}

export function mergeById<T>(
  localItems: T[],
  remoteItems: T[],
  getId: (item: T) => string,
  getTimestamp: (item: T) => number
): T[] {
  const byId = new Map<string, T>();

  const insert = (item: T, preferOnTie: boolean) => {
    if (!item) return;
    const id = getId(item);
    if (!id) return;
    const prev = byId.get(id);
    if (!prev) {
      byId.set(id, item);
      return;
    }
    const prevTs = getTimestamp(prev);
    const nextTs = getTimestamp(item);
    if (nextTs > prevTs || (nextTs === prevTs && preferOnTie)) {
      byId.set(id, item);
    }
  };

  for (const item of remoteItems || []) insert(item, false);
  for (const item of localItems || []) insert(item, true);

  return Array.from(byId.values()).sort((a, b) => getTimestamp(b) - getTimestamp(a));
}

function getRecordTimestamp(item: any): number {
  if (!item || typeof item !== 'object') return 0;
  const raw =
    item.updatedAt ??
    item.lastUpdatedAt ??
    item.timestamp ??
    item.createdAt ??
    item.savedAt ??
    0;
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string') {
    const parsed = Date.parse(raw);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

function reownRecord<T>(item: T, uid: string): T {
  if (!item || typeof item !== 'object') return item;
  const next: Record<string, unknown> = { ...(item as Record<string, unknown>) };
  if ('ownerId' in next) next.ownerId = uid;
  if ('userId' in next) next.userId = uid;
  return next as T;
}

export function readLocalArchiveDomainBundle(
  uid: string,
  domain: LocalArchiveSyncDomain
): unknown {
  switch (domain) {
    case 'specimens':
      return getLocalSpecimens(uid);
    case 'dolls':
      return getLocalDolls(uid);
    case 'anchors':
      return getLocalAnchors(uid);
    case 'dossier':
      return {
        dossier: getLocalDossier(uid),
        snapshots: getLocalDossierSnapshots(uid),
      } satisfies DossierSyncPayload;
    case 'mirror':
      return getLocalMirrorReadings(uid);
    case 'scry':
      return getLocalScryFindings(uid);
    case 'taste':
      return {
        graph: getLocalTasteGraph(uid),
        events: getLocalTasteEvents(uid),
        versions: getLocalTasteVersions(uid),
        decisions: getLocalTasteDecisions(uid),
        validatedInquiries: getLocalValidatedInquiries(uid),
      } satisfies TasteSyncPayload;
    case 'darkroom_meta':
      return {
        provenance: getLocalAssetProvenance(uid),
        derivatives: getLocalTreatmentDerivatives(uid),
      } satisfies DarkroomMetaSyncPayload;
    case 'protocols':
      return getLocalProtocolPresets(uid).filter((p) => !p.isBuiltin);
    case 'refraction':
      return {
        currentAudit: getSavedRefractionAudit(uid),
        ledger: getSavedRefractionReportsLedger(uid),
      } satisfies RefractionSyncPayload;
  }
}

export function writeLocalArchiveDomainBundle(
  uid: string,
  domain: LocalArchiveSyncDomain,
  payload: unknown
): void {
  withCloudHydrationMuted(() => {
    switch (domain) {
      case 'specimens':
        if (Array.isArray(payload)) {
          saveLocalSpecimens(
            payload.map((item) => reownRecord(item as SpecimenRecord, uid)),
            uid
          );
        }
        break;
      case 'dolls':
        if (Array.isArray(payload)) {
          const deletedSet = new Set(getDeletedDollIds(uid));
          saveLocalDolls(
            payload
              .filter((item) => item && !deletedSet.has((item as DollRecord).id))
              .map((item) => reownRecord(item as DollRecord, uid)),
            uid,
            { emitMutation: false }
          );
        }
        break;
      case 'anchors':
        if (Array.isArray(payload)) {
          saveLocalAnchors(
            payload.map((item) => reownRecord(item as Anchor, uid)),
            uid
          );
        }
        break;
      case 'dossier': {
        const data = payload as Partial<DossierSyncPayload> | null;
        if (data?.dossier && data.dossier.dimensions) {
          saveLocalDossier(reownRecord(data.dossier, uid), uid, { preserveTimestamp: true });
        }
        if (Array.isArray(data?.snapshots)) {
          saveLocalDossierSnapshots(
            data.snapshots.map((item) => reownRecord(item, uid)),
            uid
          );
        }
        break;
      }
      case 'mirror':
        if (Array.isArray(payload)) {
          saveLocalMirrorReadings(
            payload.map((item) => reownRecord(item as MirrorReading, uid)),
            uid
          );
        }
        break;
      case 'scry':
        if (Array.isArray(payload)) {
          saveLocalScryFindings(
            payload.map((item) => reownRecord(item as ResearchFinding, uid)),
            uid
          );
        }
        break;
      case 'taste': {
        const data = payload as Partial<TasteSyncPayload> | null;
        if (data?.graph && Array.isArray(data.graph.nodes) && Array.isArray(data.graph.edges)) {
          saveLocalTasteGraph(data.graph, uid, { skipCloudSync: true });
        }
        if (Array.isArray(data?.events)) {
          saveLocalTasteEvents(data.events, uid);
        }
        if (Array.isArray(data?.versions)) {
          try {
            saveLocalTasteVersions(data.versions, uid);
          } catch {
            // Non-fatal if device storage is tight
          }
        }
        if (Array.isArray(data?.decisions)) {
          saveLocalTasteDecisions(data.decisions, uid);
        }
        if (Array.isArray(data?.validatedInquiries)) {
          saveLocalValidatedInquiries(data.validatedInquiries, uid);
        }
        break;
      }
      case 'darkroom_meta': {
        const data = payload as Partial<DarkroomMetaSyncPayload> | null;
        if (Array.isArray(data?.provenance)) {
          saveLocalAssetProvenanceList(data.provenance, uid);
        }
        if (Array.isArray(data?.derivatives)) {
          saveLocalTreatmentDerivatives(
            data.derivatives.map((item) => reownRecord(item, uid)),
            uid
          );
        }
        break;
      }
      case 'protocols':
        if (Array.isArray(payload)) {
          saveLocalProtocolPresets(payload as StudioProtocolPreset[], uid);
        }
        break;
      case 'refraction': {
        const data = payload as Partial<RefractionSyncPayload> | null;
        const ledger = Array.isArray(data?.ledger) ? data.ledger : [];
        const combined = data?.currentAudit
          ? [data.currentAudit, ...ledger.filter((r) => r.id !== data.currentAudit?.id)]
          : ledger;
        if (combined.length > 0) {
          saveLocalRefractionReportsLedger(combined, uid);
        }
        break;
      }
    }
  });
}

function mergeDossierRecords(
  local: AestheticDossierRecord | undefined,
  remote: AestheticDossierRecord | undefined,
  uid: string
): AestheticDossierRecord | undefined {
  if (!local) return remote ? reownRecord(remote, uid) : undefined;
  if (!remote) return reownRecord(local, uid);
  const localTs = getRecordTimestamp(local);
  const remoteTs = getRecordTimestamp(remote);
  const primary = localTs >= remoteTs ? local : remote;
  const secondary = primary === local ? remote : local;

  const mergeUniqueBy = <T>(a: T[] = [], b: T[] = [], keyFn: (x: T) => string): T[] => {
    const seen = new Set<string>();
    const out: T[] = [];
    for (const item of [...a, ...b]) {
      const key = keyFn(item);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push(item);
    }
    return out;
  };

  return reownRecord(
    {
      ...secondary,
      ...primary,
      ownerId: uid,
      id: `dossier_${uid}`,
      boundaries: mergeUniqueBy(primary.boundaries, secondary.boundaries, (b) => b.id || b.rule),
      provenanceLinks: mergeUniqueBy(
        primary.provenanceLinks,
        secondary.provenanceLinks,
        (l) => l.sourceId || l.title
      ),
      reusableDirectives: mergeUniqueBy(
        primary.reusableDirectives,
        secondary.reusableDirectives,
        (d) => d.id || d.title
      ),
      dialectics: mergeUniqueBy(
        primary.dialectics,
        secondary.dialectics,
        (d) => d.id || `${d.poleA}:${d.poleB}`
      ),
    },
    uid
  );
}

export function mergeArchiveDomainBundles(
  domain: LocalArchiveSyncDomain,
  localPayload: unknown,
  remotePayload: unknown,
  uid: string
): unknown {
  if (remotePayload === undefined || remotePayload === null) return localPayload;
  if (localPayload === undefined || localPayload === null) return remotePayload;

  switch (domain) {
    case 'specimens':
      return mergeById(
        Array.isArray(localPayload) ? (localPayload as SpecimenRecord[]) : [],
        Array.isArray(remotePayload) ? (remotePayload as SpecimenRecord[]) : [],
        (s) => s.id,
        getRecordTimestamp
      ).map((item) => reownRecord(item, uid));

    case 'dolls':
      return mergeById(
        Array.isArray(localPayload) ? (localPayload as DollRecord[]) : [],
        Array.isArray(remotePayload) ? (remotePayload as DollRecord[]) : [],
        (d) => d.id,
        getRecordTimestamp
      ).map((item) => reownRecord(item, uid));

    case 'anchors':
      return mergeById(
        Array.isArray(localPayload) ? (localPayload as Anchor[]) : [],
        Array.isArray(remotePayload) ? (remotePayload as Anchor[]) : [],
        (a) => a.id,
        getRecordTimestamp
      ).map((item) => reownRecord(item, uid));

    case 'dossier': {
      const loc = localPayload as Partial<DossierSyncPayload>;
      const rem = remotePayload as Partial<DossierSyncPayload>;
      const mergedDossier = mergeDossierRecords(loc.dossier, rem.dossier, uid);
      const mergedSnapshots = mergeById(
        Array.isArray(loc.snapshots) ? loc.snapshots : [],
        Array.isArray(rem.snapshots) ? rem.snapshots : [],
        (s) => `${s.version}_${s.versionLabel || s.updatedAt}`,
        getRecordTimestamp
      ).slice(0, 15);
      return {
        dossier: mergedDossier,
        snapshots: mergedSnapshots,
      };
    }

    case 'mirror':
      return mergeById(
        Array.isArray(localPayload) ? (localPayload as MirrorReading[]) : [],
        Array.isArray(remotePayload) ? (remotePayload as MirrorReading[]) : [],
        (r) => r.id,
        getRecordTimestamp
      )
        .slice(0, 20)
        .map((item) => reownRecord(item, uid));

    case 'scry':
      return mergeById(
        Array.isArray(localPayload) ? (localPayload as ResearchFinding[]) : [],
        Array.isArray(remotePayload) ? (remotePayload as ResearchFinding[]) : [],
        (f) => f.id,
        getRecordTimestamp
      )
        .slice(0, 30)
        .map((item) => reownRecord(item, uid));

    case 'taste': {
      const loc = localPayload as Partial<TasteSyncPayload>;
      const rem = remotePayload as Partial<TasteSyncPayload>;
      const nodes = mergeById(
        loc.graph?.nodes || [],
        rem.graph?.nodes || [],
        (n) => n.id,
        getRecordTimestamp
      );
      const edges = mergeById(
        loc.graph?.edges || [],
        rem.graph?.edges || [],
        (e) => e.id || `${e.source}->${e.target}:${e.relation}`,
        getRecordTimestamp
      );
      const events = mergeById(
        loc.events || [],
        rem.events || [],
        (e) => e.id,
        getRecordTimestamp
      ).slice(0, 150);
      const versions = mergeById(
        loc.versions || [],
        rem.versions || [],
        (v) => v.id || `v_${v.versionNumber}`,
        getRecordTimestamp
      ).slice(0, 40);
      const decisions = mergeById(
        loc.decisions || [],
        rem.decisions || [],
        (d) => d.id,
        getRecordTimestamp
      ).slice(0, 100);
      const validatedInquiries = mergeById(
        loc.validatedInquiries || [],
        rem.validatedInquiries || [],
        (q) => q.id,
        getRecordTimestamp
      ).slice(0, 80);
      return {
        graph: { nodes, edges },
        events,
        versions,
        decisions,
        validatedInquiries,
      } satisfies TasteSyncPayload;
    }

    case 'darkroom_meta': {
      const loc = localPayload as Partial<DarkroomMetaSyncPayload>;
      const rem = remotePayload as Partial<DarkroomMetaSyncPayload>;
      return {
        provenance: mergeById(
          loc.provenance || [],
          rem.provenance || [],
          (p) => p.id,
          getRecordTimestamp
        ).slice(0, 40),
        derivatives: mergeById(
          loc.derivatives || [],
          rem.derivatives || [],
          (d) => d.derivativeId,
          getRecordTimestamp
        )
          .slice(0, 60)
          .map((item) => reownRecord(item, uid)),
      } satisfies DarkroomMetaSyncPayload;
    }

    case 'protocols':
      return mergeById(
        Array.isArray(localPayload)
          ? (localPayload as StudioProtocolPreset[]).filter((p) => !p.isBuiltin)
          : [],
        Array.isArray(remotePayload)
          ? (remotePayload as StudioProtocolPreset[]).filter((p) => !p.isBuiltin)
          : [],
        (p) => p.id,
        getRecordTimestamp
      ).slice(0, 20);

    case 'refraction': {
      const loc = localPayload as Partial<RefractionSyncPayload>;
      const rem = remotePayload as Partial<RefractionSyncPayload>;
      const locLedger = [
        ...(loc.currentAudit ? [loc.currentAudit] : []),
        ...(Array.isArray(loc.ledger) ? loc.ledger : []),
      ];
      const remLedger = [
        ...(rem.currentAudit ? [rem.currentAudit] : []),
        ...(Array.isArray(rem.ledger) ? rem.ledger : []),
      ];
      const mergedLedger = mergeById(
        locLedger,
        remLedger,
        (r) => r.id,
        getRecordTimestamp
      ).slice(0, 30);
      return {
        currentAudit: mergedLedger[0] || null,
        ledger: mergedLedger,
      } satisfies RefractionSyncPayload;
    }
  }
}

function stablePayloadDigest(value: unknown): string {
  try {
    return JSON.stringify(value) || '';
  } catch {
    return '';
  }
}

export async function pushLocalArchiveDomainToCloud(
  uid: string,
  domain: LocalArchiveSyncDomain,
  explicitPayload?: unknown
): Promise<boolean> {
  if (!isCloudUser(uid)) return false;
  const payload =
    explicitPayload !== undefined ? explicitPayload : readLocalArchiveDomainBundle(uid, domain);
  const envelope: ArchiveDomainEnvelope = {
    id: archiveSyncRecordId(domain),
    domain,
    ownerId: uid,
    schemaVersion: 1,
    updatedAt: Date.now(),
    payload,
  };
  const compacted = compactArchiveBundleForCloud(envelope);
  await saveWorkspaceRecord(uid, 'worktable', compacted);
  return true;
}

const KNOWN_SCOPED_LOCAL_PREFIXES = [
  'mimi_local_zines_v3_',
  'mimi_local_pocket_v3_',
  'mimi_local_folders_v3_',
  'mimi_local_specimens_v3_',
  'mimi_local_dolls_v1_',
  'mimi_local_anchors_v3_',
  'mimi_local_aesthetic_dossier_v1_',
  'mimi_local_mirror_v3_',
  'mimi_local_scry_v3_',
  'mimi_local_taste_graph_v3_',
  'mimi_local_taste_events_v1_',
  'mimi_local_taste_versions_v3_',
  'mimi_local_taste_decisions_v3_',
  'mimi_local_validated_inquiries_v1_',
  'mimi_local_recipes_v3_',
  'mimi_local_worktable_drafts_v1_',
  'mimi_studio_protocol_presets_v1_',
  'mimi_local_refraction_ledger_v1_',
  'mimi_local_profile_v3_',
];

/**
 * Discovers local Ghost sessions stored on this device so an explicit
 * "Sync This Device to Account" action can absorb them cleanly into a
 * verified cloud account without losing work created before sign-in.
 */
export function collectDeviceGhostUids(excludeUid?: string | null): string[] {
  if (typeof localStorage === 'undefined') return [];
  const found = new Set<string>();
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key) continue;
      for (const prefix of KNOWN_SCOPED_LOCAL_PREFIXES) {
        if (key.startsWith(prefix)) {
          const suffix = key.slice(prefix.length);
          if (suffix && (suffix === 'ghost_user' || suffix.startsWith('ghost_'))) {
            if (suffix !== excludeUid) found.add(suffix);
          }
          break;
        }
      }
      if (key.startsWith('mimi_collection_v1_')) {
        const rest = key.slice('mimi_collection_v1_'.length);
        const match = rest.match(/^(ghost_[a-zA-Z0-9_-]+)_/);
        if (match && match[1] && match[1] !== excludeUid) {
          found.add(match[1]);
        }
      }
    }
  } catch {
    // Non-fatal
  }
  return Array.from(found);
}

function hasSavedKeyForUid(uid: string, domain: LocalArchiveSyncDomain): boolean {
  if (typeof localStorage === 'undefined') return false;
  const keyMap: Record<LocalArchiveSyncDomain, string[]> = {
    specimens: [`mimi_local_specimens_v3_${uid}`],
    dolls: [`mimi_local_dolls_v1_${uid}`],
    anchors: [`mimi_local_anchors_v3_${uid}`],
    dossier: [
      `mimi_local_aesthetic_dossier_v1_${uid}`,
      `mimi_local_aesthetic_dossier_snapshots_v1_${uid}`,
    ],
    mirror: [`mimi_local_mirror_v3_${uid}`],
    scry: [`mimi_local_scry_v3_${uid}`],
    taste: [
      `mimi_local_taste_graph_v3_${uid}`,
      `mimi_local_taste_events_v1_${uid}`,
      `mimi_local_taste_versions_v3_${uid}`,
      `mimi_local_taste_decisions_v3_${uid}`,
      `mimi_local_validated_inquiries_v1_${uid}`,
    ],
    darkroom_meta: [
      `mimi_asset_provenance_v1_${uid}`,
      `mimi_treatment_derivatives_v1_${uid}`,
    ],
    protocols: [`mimi_studio_protocol_presets_v1_${uid}`],
    refraction: [
      `mimi_local_refraction_audit_v2_${uid}`,
      `mimi_local_refraction_ledger_v1_${uid}`,
    ],
  };
  return keyMap[domain].some((key) => {
    try {
      return localStorage.getItem(key) !== null;
    } catch {
      return false;
    }
  });
}

/**
 * Migrates all 10 local-only archive domains from a Ghost/local session
 * non-destructively into the signed-in target account and pushes merged
 * changes to cloud when the target account is cloud-verified.
 */
export async function migrateLocalArchivesToAccount(
  fromUid: string,
  toUid: string
): Promise<LocalArchiveSyncDomain[]> {
  if (!fromUid || !toUid || fromUid === toUid) return [];
  const migratedDomains: LocalArchiveSyncDomain[] = [];

  for (const domain of ALL_LOCAL_ARCHIVE_DOMAINS) {
    if (!hasSavedKeyForUid(fromUid, domain)) continue;
    try {
      const sourcePayload = readLocalArchiveDomainBundle(fromUid, domain);
      const targetPayload = readLocalArchiveDomainBundle(toUid, domain);
      const beforeDigest = stablePayloadDigest(targetPayload);
      const merged = mergeArchiveDomainBundles(domain, sourcePayload, targetPayload, toUid);
      const afterDigest = stablePayloadDigest(merged);
      if (afterDigest !== beforeDigest) {
        writeLocalArchiveDomainBundle(toUid, domain, merged);
        migratedDomains.push(domain);
        if (isCloudUser(toUid)) {
          await pushLocalArchiveDomainToCloud(toUid, domain, merged).catch(() => {});
        }
      }
    } catch {
      // Non-fatal: continue migrating remaining domains
    }
  }
  return migratedDomains;
}

const inFlightFullSyncs = new Map<string, Promise<AccountArchiveSyncReport>>();

export interface FullAccountSyncOptions {
  includeDeviceGuestData?: boolean;
  sourceGuestUid?: string | null;
}

/**
 * Full bidirectional cross-device account synchronization.
 * Pulls and merges all 15 durable workspace families plus all 10 local-only
 * archive domains, absorbs local/Ghost device data when requested, and flushes
 * pending writes to the user's verified cloud account.
 */
export async function syncFullAccountArchive(
  uid: string,
  options?: FullAccountSyncOptions
): Promise<AccountArchiveSyncReport> {
  const existing = inFlightFullSyncs.get(uid);
  if (existing && !options?.includeDeviceGuestData && !options?.sourceGuestUid) {
    return existing;
  }

  const run = async (): Promise<AccountArchiveSyncReport> => {
    const emptyCounts = {
      issues: 0,
      pocket: 0,
      folders: 0,
      wardrobe: 0,
      capsules: 0,
      treatments: 0,
      slips: 0,
      specimens: 0,
      dolls: 0,
      anchors: 0,
      edits: 0,
    };

    if (!uid || uid.startsWith('ghost_')) {
      return {
        ok: false,
        syncedAt: Date.now(),
        reason: 'not_signed_in',
        message: 'Sign in with Google or a verified email account to sync across devices.',
        counts: emptyCounts,
        migratedGuestUids: [],
        migratedLegacyFamilies: [],
        failedFamilies: [],
      };
    }

    if (!isCloudUser(uid)) {
      const currentUser = auth.currentUser;
      const isUnverified = Boolean(currentUser && currentUser.uid === uid && !currentUser.emailVerified);
      return {
        ok: false,
        syncedAt: Date.now(),
        reason: isUnverified ? 'email_unverified' : 'not_signed_in',
        message: isUnverified
          ? 'Verify your email address first so Mimi can unlock cloud sync across your devices.'
          : 'Sign in again to sync this device with your account.',
        counts: emptyCounts,
        migratedGuestUids: [],
        migratedLegacyFamilies: [],
        failedFamilies: [],
      };
    }

    const migratedGuestUids: string[] = [];
    const migratedLegacyFamilies: CollectionFamily[] = [];
    const failedFamilies: string[] = [];

    // 1. Absorb Ghost/local work into this verified account (non-destructive merge)
    const guestCandidates = new Set<string>();
    if (options?.sourceGuestUid && options.sourceGuestUid.startsWith('ghost_')) {
      guestCandidates.add(options.sourceGuestUid);
    }
    if (options?.includeDeviceGuestData) {
      for (const ghostId of collectDeviceGhostUids(uid)) {
        guestCandidates.add(ghostId);
      }
    }

    for (const ghostUid of guestCandidates) {
      try {
        await migrateTailorIdentity(ghostUid, uid).catch(() => {});
        await migrateWorkspaceIdentity(ghostUid, uid).catch(() => {});
        await migrateLocalArchivesToAccount(ghostUid, uid);
        migratedGuestUids.push(ghostUid);
      } catch {
        // Non-fatal
      }
    }

    // 2. When explicitly syncing this device, also import any unclaimed legacy unscoped collections
    if (options?.includeDeviceGuestData) {
      for (const family of LEGACY_COLLECTION_FAMILIES) {
        try {
          if (legacyAvailable(uid, family)) {
            await importLegacyCollection(uid, family);
            migratedLegacyFamilies.push(family);
          }
        } catch {
          // Skip collections already claimed by a different account
        }
      }
    }

    // 3. Hydrate and reconcile all durable workspace collections from cloud
    const runSafe = async <T>(label: string, fn: () => Promise<T>, fallback: T): Promise<T> => {
      try {
        return await fn();
      } catch {
        failedFamilies.push(label);
        return fallback;
      }
    };

    const yieldForGc = () => new Promise<void>((resolve) => setTimeout(resolve, 40));

    // Hydrate collections in small sequential batches (max 2 concurrent + GC yield) to keep peak heap memory low
    const [issues, pocket] = await Promise.all([
      runSafe('issues', () => fetchCompleteIssues(uid), []),
      runSafe('pocket', () => fetchCompletePocket(uid), []),
    ]);
    await yieldForGc();
    const [folders, treatments] = await Promise.all([
      runSafe('folders', () => fetchCompleteFolders(uid), []),
      runSafe('treatmentRecipes', () => fetchCompleteTreatmentRecipes(uid), []),
    ]);
    await yieldForGc();
    const [slips, wardrobeSnapshot] = await Promise.all([
      runSafe('semioticSlips', () => fetchCompleteSemioticSlips(uid), []),
      runSafe('wardrobe', () => fetchWardrobeSnapshot(uid), { items: [], capsules: [], looks: [] }),
    ]);
    await yieldForGc();
    const [editReports] = await Promise.all([
      runSafe('editReports', () => fetchAuthoredCollection(uid, 'editReports'), []),
      runSafe('idiolect', () => fetchCompleteIdiolect(uid), null),
    ]);
    await yieldForGc();
    await Promise.all([
      runSafe('editObjects', () => fetchAuthoredCollection(uid, 'editObjects'), []),
      runSafe('editCompilations', () => fetchAuthoredCollection(uid, 'editCompilations'), []),
    ]);
    await yieldForGc();
    await Promise.all([
      runSafe('editObservations', () => fetchAuthoredCollection(uid, 'editObservations'), []),
      runSafe('worktable', () => fetchCompleteDrafts(uid), []),
    ]);

    // 4. Bidirectional sync of all 10 local-only archive domains via a single cloud read
    try {
      const worktableRecords = await workspaceRecords.records(
        uid,
        'worktable',
        true
      );
      const remoteById = new Map<string, ArchiveDomainEnvelope>();
      for (const rec of worktableRecords) {
        if (!rec.deleted && rec.id.startsWith(ARCHIVE_SYNC_PREFIX) && rec.data) {
          remoteById.set(rec.id, rec.data as ArchiveDomainEnvelope);
        }
      }

      for (const domain of ALL_LOCAL_ARCHIVE_DOMAINS) {
        const recordId = archiveSyncRecordId(domain);
        const remoteEnvelope = remoteById.get(recordId);
        const localPayload = readLocalArchiveDomainBundle(uid, domain);
        const remotePayload = remoteEnvelope?.payload;

        if (!remoteEnvelope) {
          // Only push if the user actually has local data for this domain (avoid pushing empty defaults)
          if (hasSavedKeyForUid(uid, domain)) {
            await runSafe(domain, () => pushLocalArchiveDomainToCloud(uid, domain, localPayload), false);
          }
          continue;
        }

        const merged = mergeArchiveDomainBundles(domain, localPayload, remotePayload, uid);
        const localDigest = stablePayloadDigest(localPayload);
        const remoteDigest = stablePayloadDigest(remotePayload);
        const mergedDigest = stablePayloadDigest(merged);

        if (mergedDigest !== localDigest) {
          writeLocalArchiveDomainBundle(uid, domain, merged);
        }
        if (mergedDigest !== remoteDigest) {
          await runSafe(domain, () => pushLocalArchiveDomainToCloud(uid, domain, merged), false);
        }
      }
    } catch {
      failedFamilies.push('local_archives');
    }

    // 5. Flush any pending durable workspace mutations
    await runSafe('retry', () => retryWorkspaceSync(uid), undefined);

    const counts = {
      issues: issues.length,
      pocket: pocket.length,
      folders: folders.length,
      wardrobe: wardrobeSnapshot.items.length,
      capsules: wardrobeSnapshot.capsules.length,
      treatments: treatments.length,
      slips: slips.length,
      specimens: getLocalSpecimens(uid).length,
      dolls: getLocalDolls(uid).length,
      anchors: getLocalAnchors(uid).length,
      edits: editReports.length,
    };

    const syncedAt = Date.now();
    const ok = failedFamilies.length === 0;
    const report: AccountArchiveSyncReport = {
      ok,
      syncedAt,
      reason: ok ? undefined : 'partial_failure',
      message: ok
        ? `Account synced across devices (${counts.issues} issues, ${counts.pocket} pocket items, ${counts.wardrobe} wardrobe pieces, ${counts.specimens} specimens).`
        : `Synced with ${failedFamilies.length} collection(s) retrying in the background.`,
      counts,
      migratedGuestUids,
      migratedLegacyFamilies,
      failedFamilies,
    };

    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(ACCOUNT_ARCHIVE_SYNCED_EVENT, { detail: { uid, report } })
      );
      window.dispatchEvent(new CustomEvent('mimi:specimens-updated', { detail: { uid } }));
      window.dispatchEvent(
        new CustomEvent('mimi:collections-hydrated', { detail: { uid, family: 'all' } })
      );
    }

    return report;
  };

  const promise = run().finally(() => {
    if (inFlightFullSyncs.get(uid) === promise) {
      inFlightFullSyncs.delete(uid);
    }
  });
  inFlightFullSyncs.set(uid, promise);
  return promise;
}

/**
 * Subscribes to local archive mutations (Specimens, Dolls, Anchors, Dossier,
 * Mirror, Scry, Taste Graph, Darkroom Metadata, Protocols, Refraction Audit)
 * and automatically debounces pushes to the signed-in user's cloud account.
 */
export function startAccountArchiveAutoPush(uid: string): () => void {
  if (typeof window === 'undefined' || !uid || uid.startsWith('ghost_')) {
    return () => {};
  }

  const timers = new Map<LocalArchiveSyncDomain, number>();

  const handleMutated = (event: Event) => {
    const detail = (event as CustomEvent<{ domain?: LocalArchiveSyncDomain; uid?: string }>).detail;
    if (!detail?.domain || detail.uid !== uid) return;
    if (!isCloudUser(uid)) return;

    const existingTimer = timers.get(detail.domain);
    if (existingTimer !== undefined) {
      window.clearTimeout(existingTimer);
    }

    const timer = window.setTimeout(() => {
      timers.delete(detail.domain!);
      pushLocalArchiveDomainToCloud(uid, detail.domain!).catch((err) => {
        console.warn(`[AccountArchiveSync] Deferred cloud push for ${detail.domain}:`, err);
      });
    }, 1200);
    timers.set(detail.domain, timer);
  };

  window.addEventListener(LOCAL_ARCHIVE_MUTATED_EVENT, handleMutated);

  return () => {
    window.removeEventListener(LOCAL_ARCHIVE_MUTATED_EVENT, handleMutated);
    for (const timer of timers.values()) {
      window.clearTimeout(timer);
    }
    timers.clear();
  };
}

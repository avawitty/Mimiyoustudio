import { DurableRecordRepository, fingerprintRecordData, type RecordFamily, type RecordSaveStatus, type RecordSaveOptions } from './durableRecords';
import { getSingleLocalRecord, recordLocalStore } from './recordLocalStore';
import { recordCloudStore } from './recordCloudStore';
import { preserveRecordMedia } from './recordPayload';
import { uploadMediaToStorage } from './firebase';
import { isConstrainedMobileBrowser } from '../utils/mobileRuntime';
import {
  getLocalPocket,
  getLocalPocketFolders,
  getLocalWorktableDrafts,
  getLocalZines,
  savePocketItemLocally,
  saveLocalPocketFolders,
  getLocalTreatmentRecipes,
  saveLocalTreatmentRecipes,
  setAccountDefaultTreatmentId,
  getLocalLinguisticSignature,
  saveLocalLinguisticSignature,
  DOLL_CABINET_UPDATED_EVENT,
  deleteLocalDoll,
  getDeletedDollIds,
  getLocalDolls,
  saveLocalDoll,
  saveLocalDollWithResult,
  saveLocalDolls,
} from './localArchive';
import { saveZineWithControlledOverflow, readZinesWithOverflow, readZineRevisionsWithOverflow } from './controlledOverflow';
import { normalizeDollRecordForPassport } from '../utils/dollPassport';
import type {
  DollRecord,
  LinguisticSignatureRecord,
  PocketItem,
  PocketFolder,
  TreatmentRecipe,
  WorktableDraft,
  ZineMetadata,
} from '../types';

const recordBroadcast = typeof window !== 'undefined' && typeof window.BroadcastChannel === 'function'
  ? new window.BroadcastChannel('mimi_private_records_v1') : null;
recordBroadcast?.addEventListener('message', event => {
  if (event.data && typeof event.data.uid === 'string') window.dispatchEvent(new CustomEvent('mimi:record-save-status', { detail: event.data }));
});

// Lazy adapters prevent TDZ ReferenceError when circular modules (e.g. localArchive -> foundryStore -> workspaceRecords) evaluate first.
const lazyLocalStore: import('./durableRecords').RecordLocalStore = {
  get: (uid, family, id) => getSingleLocalRecord(uid, family, id),
  list: (uid, family) => recordLocalStore.list(uid, family),
  update: (uid, family, id, change) => recordLocalStore.update(uid, family, id, change),
};
const lazyCloudStore: import('./durableRecords').RecordCloudStore = {
  available: (uid) => recordCloudStore.available(uid),
  get: (uid, family, id) =>
    typeof recordCloudStore.get === 'function'
      ? recordCloudStore.get(uid, family, id)
      : Promise.resolve(null),
  list: (uid, family, knownLocal) => recordCloudStore.list(uid, family, knownLocal),
  save: (record) => recordCloudStore.save(record),
};

export const workspaceRecords = new DurableRecordRepository(lazyLocalStore, lazyCloudStore, status => {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent<RecordSaveStatus>('mimi:record-save-status', { detail: status }));
  recordBroadcast?.postMessage(status);
}, preserveRecordMedia);
export const workspaceFamilies: RecordFamily[] = [
  'issues',
  'revisions',
  'worktable',
  'pocket',
  'folders',
  'wardrobe',
  'capsules',
  'wardrobeDrafts',
  'editObjects',
  'editCompilations',
  'editReports',
  'editObservations',
  'treatmentRecipes',
  'semioticSlips',
  'idiolect',
  'loomCampaigns',
  'loomDoctrines',
  'loomAudiences',
  'foundryPlates',
  'foundryMotifs',
  'dolls',
];
export async function retryWorkspaceSync(uid: string) {
  const BATCH_SIZE = isConstrainedMobileBrowser() ? 1 : 3;
  for (let i = 0; i < workspaceFamilies.length; i += BATCH_SIZE) {
    const batch = workspaceFamilies.slice(i, i + BATCH_SIZE);
    await Promise.all(batch.map(family => workspaceRecords.retry(uid, family)));
  }
}
export async function saveWorkspaceRecord<T extends { id: string }>(uid: string, family: RecordFamily, value: T, options?: RecordSaveOptions): Promise<T> {
  const prepared = recordCloudStore.available(uid)
    ? await preserveRecordMedia(value, media =>
        uploadMediaToStorage(uid, 'specimens', media, undefined, { scope: 'private' })
      )
    : await preserveRecordMedia(value);
  const saved = await workspaceRecords.save(uid, family, prepared, false, options);
  if (family === 'issues') await saveZineWithControlledOverflow(saved as unknown as ZineMetadata, uid);
  return saved;
}
export async function saveCompleteIssue(issue: ZineMetadata): Promise<ZineMetadata> {
  const saved = await saveWorkspaceRecord(issue.userId, 'issues', issue);
  return saved;
}
const inFlightIssueFetches = new Map<string, Promise<ZineMetadata[]>>();

export async function fetchCompleteIssues(uid: string, legacyCloud: ZineMetadata[] = []): Promise<ZineMetadata[]> {
  if (legacyCloud.length === 0) {
    const existing = inFlightIssueFetches.get(uid);
    if (existing) return existing;
  }
  const run = (async (): Promise<ZineMetadata[]> => {
    const local = await readZinesWithOverflow(uid);
    const localById = new Map(local.map(value => [value.id, value]));
    const combined = new Map(legacyCloud.map(value => [value.id, { ...value, __mimiLegacySummary: true } as ZineMetadata]));
    local.forEach(value => combined.set(value.id, value));
    const issues = await workspaceRecords.list<ZineMetadata>(uid, 'issues', [...combined.values()]);
    for (const issue of issues) {
      const prevLocal = localById.get(issue.id);
      if (prevLocal && fingerprintRecordData(prevLocal) === fingerprintRecordData(issue)) {
        continue;
      }
      await saveZineWithControlledOverflow(issue, uid);
    }
    return issues;
  })();
  if (legacyCloud.length === 0) {
    inFlightIssueFetches.set(uid, run);
  }
  try {
    return await run;
  } finally {
    if (inFlightIssueFetches.get(uid) === run) {
      inFlightIssueFetches.delete(uid);
    }
  }
}
export async function saveCompletePocketItem(uid: string, item: PocketItem): Promise<PocketItem> {
  const saved = await saveWorkspaceRecord(uid, 'pocket', item);
  savePocketItemLocally(saved, uid);
  return saved;
}
const inFlightFamilyFetches = new Map<string, Promise<unknown>>();
function dedupeFamilyFetch<T>(key: string, run: () => Promise<T>): Promise<T> {
  const existing = inFlightFamilyFetches.get(key);
  if (existing) return existing as Promise<T>;
  const promise = run().finally(() => {
    if (inFlightFamilyFetches.get(key) === promise) {
      inFlightFamilyFetches.delete(key);
    }
  });
  inFlightFamilyFetches.set(key, promise);
  return promise;
}
export async function fetchCompletePocket(uid: string, legacyCloud: PocketItem[] = []): Promise<PocketItem[]> {
  if (legacyCloud.length === 0) {
    return dedupeFamilyFetch(`pocket:${uid}`, async () => {
      const combined = new Map<string, PocketItem>();
      getLocalPocket(uid).forEach(item => combined.set(item.id, item));
      return (await workspaceRecords.list<PocketItem>(uid, 'pocket', [...combined.values()])).sort((a, b) => b.savedAt - a.savedAt);
    });
  }
  const combined = new Map(legacyCloud.map(item => [item.id, { ...item, __mimiLegacySummary: true } as PocketItem]));
  getLocalPocket(uid).forEach(item => combined.set(item.id, item));
  return (await workspaceRecords.list<PocketItem>(uid, 'pocket', [...combined.values()])).sort((a, b) => b.savedAt - a.savedAt);
}
export async function fetchCompleteFolders(uid: string): Promise<PocketFolder[]> {
  return dedupeFamilyFetch(`folders:${uid}`, async () => {
    const folders = await workspaceRecords.list<PocketFolder>(uid, 'folders', getLocalPocketFolders(uid));
    saveLocalPocketFolders(folders, uid);
    return folders;
  });
}
export async function saveCompleteFolder(uid: string, folder: PocketFolder): Promise<void> {
  await saveWorkspaceRecord(uid, 'folders', folder);
}
const pocketPatchQueues = new Map<string, Promise<unknown>>();
export function updateCompletePocket(uid: string, id: string, patch: Partial<PocketItem>): Promise<PocketItem[]> {
  const key = `${uid}:${id}`;
  const operation = (pocketPatchQueues.get(key) || Promise.resolve()).catch(() => {}).then(() => applyPocketPatch(uid, id, patch));
  pocketPatchQueues.set(key, operation);
  return operation;
}
async function applyPocketPatch(uid: string, id: string, patch: Partial<PocketItem>): Promise<PocketItem[]> {
  let items = (await workspaceRecords.records(uid, 'pocket', false)).filter(record => !record.deleted).map(record => record.data as PocketItem);
  if (!items.some(item => item.id === id)) items = await fetchCompletePocket(uid);
  const current = items.find(item => item.id === id);
  if (!current) throw new Error('This saved item could not be found. Refresh the collection before editing.');
  await saveCompletePocketItem(uid, { ...current, ...patch, id: current.id, userId: uid });
  return items.map(item => item.id === id ? { ...current, ...patch, id, userId: uid } : item);
}
export async function fetchCompleteDrafts(uid: string): Promise<WorktableDraft[]> {
  return dedupeFamilyFetch(`worktable:${uid}`, async () => {
    const records = await workspaceRecords.list<WorktableDraft>(uid, 'worktable', getLocalWorktableDrafts(uid));
    return records.filter(
      (item) =>
        item?.id !== 'mimi_destination_registry_v1' &&
        item?.id !== 'mimi_migration_wardrobe_curatorial_seed_v1' &&
        item?.id !== 'mimi_migration_wardrobe_curatorial_seed_v2' &&
        !item?.id?.startsWith('mimi_archive_sync_v1_') &&
        !item?.id?.startsWith('mimi_salon_storyboard_v1_') &&
        !item?.id?.startsWith('mimi_moodboard_v1_') &&
        !item?.id?.startsWith('mimi_omniloop_world_v1_')
    );
  });
}
export async function saveCompleteDraft(uid: string, draft: WorktableDraft): Promise<WorktableDraft[]> {
  await saveWorkspaceRecord(uid, 'worktable', draft);
  return fetchCompleteDrafts(uid);
}
export async function migrateWorkspaceIdentity(fromUid: string, toUid: string): Promise<void> {
  if (!fromUid.startsWith('ghost_') || fromUid === toUid) return;
  const sources = {
    issues: getLocalZines(fromUid),
    pocket: getLocalPocket(fromUid),
    folders: getLocalPocketFolders(fromUid),
    worktable: getLocalWorktableDrafts(fromUid),
    revisions: [],
    treatmentRecipes: getLocalTreatmentRecipes(fromUid),
    idiolect: [getLocalLinguisticSignature(fromUid)],
    dolls: getLocalDolls(fromUid)
      .filter((d) => d.id !== 'doll_001_mimi')
      .map((d) => normalizeDollRecordForPassport(d, fromUid)),
  };
  for (const family of workspaceFamilies) {
    const old = await workspaceRecords.list<any>(fromUid, family, sources[family as keyof typeof sources] || []);
    const target = new Set((await workspaceRecords.list<any>(toUid, family)).map(value => value.id));
    for (const data of old) {
      if (target.has(data.id)) continue;
      await saveWorkspaceRecord(toUid, family, { ...data, ...('userId' in data ? { userId: toUid } : {}), ...('ownerId' in data ? { ownerId: toUid } : {}) });
    }
  }
}

export async function fetchCompleteTreatmentRecipes(uid: string): Promise<TreatmentRecipe[]> {
  return dedupeFamilyFetch(`treatmentRecipes:${uid}`, async () => {
    const local = getLocalTreatmentRecipes(uid);
    let records: TreatmentRecipe[];
    try {
      records = await workspaceRecords.list<TreatmentRecipe>(uid, 'treatmentRecipes', local);
    } catch {
      records = local;
    }
    const byId = new Map<string, TreatmentRecipe>();
    for (const item of local) {
      if (item?.id) byId.set(item.id, item);
    }
    for (const item of records) {
      if (!item?.id) continue;
      const prev = byId.get(item.id);
      if (!prev || (item.updatedAt || item.createdAt || 0) >= (prev.updatedAt || prev.createdAt || 0)) {
        byId.set(item.id, item);
      }
    }
    const merged = Array.from(byId.values()).sort((a, b) => {
      const aCustom = a.id.startsWith('recipe_monolith_') || a.id.startsWith('recipe_velvet_') || a.id.startsWith('recipe_silver_') ? 0 : 1;
      const bCustom = b.id.startsWith('recipe_monolith_') || b.id.startsWith('recipe_velvet_') || b.id.startsWith('recipe_silver_') ? 0 : 1;
      if (aCustom !== bCustom) return bCustom - aCustom;
      return (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0);
    });
    saveLocalTreatmentRecipes(merged, uid);
    const defaultRecipe = merged.find((r) => r.isAccountDefault && r.status !== 'archived');
    if (defaultRecipe) {
      try {
        localStorage.setItem(`mimi_account_default_treatment_v1_${uid}`, defaultRecipe.id);
      } catch {}
    }
    return merged;
  });
}

export async function saveCompleteTreatmentRecipe(
  uid: string,
  recipe: TreatmentRecipe
): Promise<TreatmentRecipe[]> {
  const normalized: TreatmentRecipe = {
    ...recipe,
    ownerId: uid,
    updatedAt: Date.now(),
    createdAt: recipe.createdAt || Date.now(),
  };
  const saved = await saveWorkspaceRecord(uid, 'treatmentRecipes', normalized);
  const existing = getLocalTreatmentRecipes(uid);
  const updated = [saved, ...existing.filter((r) => r.id !== saved.id)];
  saveLocalTreatmentRecipes(updated, uid);
  return updated;
}

export async function saveCompleteTreatmentRecipes(
  uid: string,
  recipes: TreatmentRecipe[]
): Promise<TreatmentRecipe[]> {
  saveLocalTreatmentRecipes(recipes, uid);
  const persisted: TreatmentRecipe[] = [];
  for (const recipe of recipes) {
    if (!recipe?.id) continue;
    try {
      const saved = await saveWorkspaceRecord(uid, 'treatmentRecipes', {
        ...recipe,
        ownerId: uid,
        updatedAt: recipe.updatedAt || Date.now(),
      });
      persisted.push(saved);
    } catch {
      persisted.push(recipe);
    }
  }
  if (persisted.length > 0) {
    saveLocalTreatmentRecipes(persisted, uid);
  }
  return persisted.length > 0 ? persisted : recipes;
}

export async function saveAccountDefaultTreatment(
  uid: string,
  recipeId: string | null
): Promise<TreatmentRecipe[]> {
  setAccountDefaultTreatmentId(uid, recipeId);
  const current = getLocalTreatmentRecipes(uid);
  const updated = current.map((r) => ({
    ...r,
    isAccountDefault: Boolean(recipeId && r.id === recipeId),
    updatedAt: r.id === recipeId || r.isAccountDefault ? Date.now() : r.updatedAt,
  }));
  saveLocalTreatmentRecipes(updated, uid);
  const changed = updated.filter(
    (r) => r.id === recipeId || current.find((c) => c.id === r.id)?.isAccountDefault !== r.isAccountDefault
  );
  await Promise.all(
    changed.map((r) =>
      saveWorkspaceRecord(uid, 'treatmentRecipes', { ...r, ownerId: uid }).catch(() => r)
    )
  );
  return updated;
}

export async function fetchCompleteIdiolect(uid: string): Promise<LinguisticSignatureRecord> {
  const local = getLocalLinguisticSignature(uid);
  try {
    const records = await workspaceRecords.list<LinguisticSignatureRecord>(uid, 'idiolect', [
      { ...local, id: `idiolect_primary_${uid}` },
    ]);
    const latest = records
      .filter((r) => r && r.corpus && r.metrics)
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))[0];
    if (latest && (latest.updatedAt || 0) >= (local.updatedAt || 0)) {
      saveLocalLinguisticSignature(latest, uid);
      return latest;
    }
  } catch {
    // Keep local copy if offline
  }
  return local;
}

export async function saveCompleteIdiolect(
  uid: string,
  signature: LinguisticSignatureRecord
): Promise<LinguisticSignatureRecord> {
  const record: LinguisticSignatureRecord = {
    ...signature,
    id: `idiolect_primary_${uid}`,
    userId: uid,
    updatedAt: Date.now(),
  };
  saveLocalLinguisticSignature(record, uid);
  try {
    await saveWorkspaceRecord(uid, 'idiolect', record);
  } catch {
    // Local save already succeeded; queued for retry
  }
  return record;
}

export async function deleteCompleteFolder(uid: string, folderId: string) {
  const folders = await fetchCompleteFolders(uid);
  const items = await fetchCompletePocket(uid);
  const target = folders.find(folder => folder.id === folderId);
  for (const item of items.filter(item => item.folderId === folderId)) await saveCompletePocketItem(uid, { ...item, folderId: undefined });
  for (const child of folders.filter(folder => folder.parentFolderId === folderId)) await saveCompleteFolder(uid, { ...child, parentFolderId: target?.parentFolderId || null });
  await workspaceRecords.remove(uid, 'folders', folderId);
  return { updatedFolders: await fetchCompleteFolders(uid), updatedItems: await fetchCompletePocket(uid) };
}

export async function fetchCompleteRevisions(uid: string, issueId: string) {
  const legacy = await readZineRevisionsWithOverflow(issueId, uid);
  return (await workspaceRecords.list<import('../types').ZineRevision>(uid, 'revisions', legacy)).filter(revision => revision.projectId === issueId).sort((a, b) => b.revisionNumber - a.revisionNumber);
}
export async function saveCompleteCheckpoint(issue: ZineMetadata, label: string, content: import('../types').ZineContent, persistIssue: (issue: ZineMetadata) => Promise<ZineMetadata> = saveCompleteIssue) {
  const history = await fetchCompleteRevisions(issue.userId, issue.id);
  const now = Date.now();
  const revision: import('../types').ZineRevision = {
    id: `rev_${crypto.randomUUID()}`, ownerId: issue.userId, createdAt: now, updatedAt: now, schemaVersion: 1,
    source: 'user_stated', approvalState: 'approved', visibility: 'private', projectId: issue.id,
    revisionNumber: Math.max(issue.revisionNumber || 0, ...history.map(r => r.revisionNumber), 0) + 1,
    checkpointName: label, lifecycleState: issue.lifecycleState || 'composing', contentSnapshot: content,
  };
  await saveWorkspaceRecord(issue.userId, 'revisions', revision);
  const updated = await persistIssue({ ...issue, content, revisionNumber: revision.revisionNumber, revisionId: revision.id });
  return { updated, revisions: [revision, ...history] };
}

const inFlightDollFetches = new Map<string, Promise<DollRecord[]>>();

export async function fetchCompleteDolls(uid: string): Promise<DollRecord[]> {
  const existing = inFlightDollFetches.get(uid);
  if (existing) return existing;

  const run = (async (): Promise<DollRecord[]> => {
    const rawLocal = getLocalDolls(uid);
    const userLocal = rawLocal
      .filter((d) => d && d.id && d.id !== 'doll_001_mimi')
      .map((d) => normalizeDollRecordForPassport(d, uid));

    let durable: DollRecord[] = [];
    try {
      durable = (await workspaceRecords.list<DollRecord>(uid, 'dolls', userLocal)).map((d) =>
        normalizeDollRecordForPassport(d, uid)
      );
    } catch {
      durable = userLocal;
    }

    const byId = new Map<string, DollRecord>();
    for (const item of rawLocal) {
      if (!item?.id) continue;
      byId.set(item.id, normalizeDollRecordForPassport(item, uid));
    }
    for (const item of durable) {
      if (!item?.id) continue;
      const prev = byId.get(item.id);
      if (
        !prev ||
        (item.updatedAt || item.createdAt || 0) >= (prev.updatedAt || prev.createdAt || 0)
      ) {
        byId.set(item.id, item);
      }
    }

    const deletedSet = new Set(getDeletedDollIds(uid));
    const merged = Array.from(byId.values())
      .filter((d) => !deletedSet.has(d.id))
      .sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
    if (durable.length > 0) {
      // Cache hydration from a read must never re-emit DOLL_CABINET_UPDATED_EVENT or trigger a cloud push.
      saveLocalDolls(merged, uid, { emitEvent: false, emitMutation: false });
    }
    return merged;
  })();

  inFlightDollFetches.set(uid, run);
  try {
    return await run;
  } finally {
    if (inFlightDollFetches.get(uid) === run) {
      inFlightDollFetches.delete(uid);
    }
  }
}

export async function saveCompleteDoll(uid: string, doll: DollRecord): Promise<DollRecord[]> {
  const normalized = normalizeDollRecordForPassport(
    {
      ...doll,
      ownerId: uid,
      updatedAt: Date.now(),
      createdAt: doll.createdAt || Date.now(),
    },
    uid
  );

  // 1. Commit durably to IndexedDB + background Firestore sync FIRST (hundreds of MB quota;
  //    never blocked by browser localStorage's tiny ~5 MB cap).
  let durableCommitted = false;
  let durableError: unknown = null;
  try {
    await saveWorkspaceRecord(uid, 'dolls', normalized);
    durableCommitted = true;
  } catch (err) {
    durableError = err;
  }

  // 2. Best-effort mirror to localStorage fast cache without emitting a duplicate event.
  const localAttempt = saveLocalDollWithResult(normalized, uid, {
    emitEvent: false,
    emitMutation: false,
  });
  if (!durableCommitted && !localAttempt.writeResult.ok) {
    throw durableError instanceof Error
      ? durableError
      : new Error(
          `Could not save to Doll Cabinet (${localAttempt.writeResult.error?.reason || 'storage_full'}).`
        );
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(DOLL_CABINET_UPDATED_EVENT, {
        detail: { uid, dollId: normalized.id },
      })
    );
  }

  return [normalized, ...localAttempt.dolls.filter((d) => d.id !== normalized.id)].sort(
    (a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0)
  );
}

export async function deleteCompleteDoll(uid: string, dollId: string): Promise<DollRecord[]> {
  const remaining = deleteLocalDoll(dollId, uid, { emitEvent: false, emitMutation: true });
  try {
    await workspaceRecords.remove(uid, 'dolls', dollId);
  } catch {
    // Local deletion + tombstone already persisted; ignore if record only existed locally/as example.
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(DOLL_CABINET_UPDATED_EVENT, {
        detail: { uid, deletedDollId: dollId },
      })
    );
  }
  return remaining;
}

import { DurableRecordRepository, type RecordFamily, type RecordSaveStatus, type RecordSaveOptions } from './durableRecords';
import { recordLocalStore } from './recordLocalStore';
import { recordCloudStore } from './recordCloudStore';
import { preserveRecordMedia } from './recordPayload';
import { getLocalPocket, getLocalPocketFolders, getLocalWorktableDrafts, getLocalZines, savePocketItemLocally, saveLocalPocketFolders } from './localArchive';
import { saveZineWithControlledOverflow, readZinesWithOverflow } from './controlledOverflow';
import type { PocketItem, PocketFolder, WorktableDraft, ZineMetadata } from '../types';

const recordBroadcast = typeof window !== 'undefined' && typeof window.BroadcastChannel === 'function'
  ? new window.BroadcastChannel('mimi_private_records_v1') : null;
recordBroadcast?.addEventListener('message', event => {
  if (event.data && typeof event.data.uid === 'string') window.dispatchEvent(new CustomEvent('mimi:record-save-status', { detail: event.data }));
});

export const workspaceRecords = new DurableRecordRepository(recordLocalStore, recordCloudStore, status => {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent<RecordSaveStatus>('mimi:record-save-status', { detail: status }));
  recordBroadcast?.postMessage(status);
}, preserveRecordMedia);
export const workspaceFamilies: RecordFamily[] = ['issues', 'revisions', 'worktable', 'pocket', 'folders', 'wardrobe', 'capsules', 'wardrobeDrafts', 'editObjects', 'editCompilations', 'editReports', 'editObservations'];
export async function retryWorkspaceSync(uid: string) {
  await Promise.all(workspaceFamilies.map(family => workspaceRecords.retry(uid, family)));
}
export async function saveWorkspaceRecord<T extends { id: string }>(uid: string, family: RecordFamily, value: T, options?: RecordSaveOptions): Promise<T> {
  const saved = await workspaceRecords.save(uid, family, await preserveRecordMedia(value), false, options);
  if (family === 'issues') await saveZineWithControlledOverflow(saved as unknown as ZineMetadata, uid);
  return saved;
}
export async function saveCompleteIssue(issue: ZineMetadata): Promise<ZineMetadata> {
  const saved = await saveWorkspaceRecord(issue.userId, 'issues', issue);
  return saved;
}
export async function fetchCompleteIssues(uid: string, legacyCloud: ZineMetadata[] = []): Promise<ZineMetadata[]> {
  const local = await readZinesWithOverflow(uid);
  const combined = new Map(legacyCloud.map(value => [value.id, { ...value, __mimiLegacySummary: true } as ZineMetadata]));
  local.forEach(value => combined.set(value.id, value));
  const issues = await workspaceRecords.list<ZineMetadata>(uid, 'issues', [...combined.values()]);
  await Promise.all(issues.map(issue => saveZineWithControlledOverflow(issue, uid)));
  return issues;
}
export async function saveCompletePocketItem(uid: string, item: PocketItem): Promise<PocketItem> {
  const saved = await saveWorkspaceRecord(uid, 'pocket', item);
  savePocketItemLocally(saved, uid);
  return saved;
}
export async function fetchCompletePocket(uid: string, legacyCloud: PocketItem[] = []): Promise<PocketItem[]> {
  const combined = new Map(legacyCloud.map(item => [item.id, { ...item, __mimiLegacySummary: true } as PocketItem]));
  getLocalPocket(uid).forEach(item => combined.set(item.id, item));
  return (await workspaceRecords.list<PocketItem>(uid, 'pocket', [...combined.values()])).sort((a, b) => b.savedAt - a.savedAt);
}
export async function fetchCompleteFolders(uid: string): Promise<PocketFolder[]> {
  const folders = await workspaceRecords.list<PocketFolder>(uid, 'folders', getLocalPocketFolders(uid));
  saveLocalPocketFolders(folders, uid);
  return folders;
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
  const records = await workspaceRecords.list<WorktableDraft>(uid, 'worktable', getLocalWorktableDrafts(uid));
  return records.filter(
    (item) =>
      item?.id !== 'mimi_destination_registry_v1' &&
      item?.id !== 'mimi_migration_wardrobe_curatorial_seed_v1'
  );
}
export async function saveCompleteDraft(uid: string, draft: WorktableDraft): Promise<WorktableDraft[]> {
  await saveWorkspaceRecord(uid, 'worktable', draft);
  return fetchCompleteDrafts(uid);
}
export async function migrateWorkspaceIdentity(fromUid: string, toUid: string): Promise<void> {
  if (!fromUid.startsWith('ghost_') || fromUid === toUid) return;
  const sources = { issues: getLocalZines(fromUid), pocket: getLocalPocket(fromUid), folders: getLocalPocketFolders(fromUid), worktable: getLocalWorktableDrafts(fromUid), revisions: [] };
  for (const family of workspaceFamilies) {
    const old = await workspaceRecords.list<any>(fromUid, family, sources[family as keyof typeof sources] || []);
    const target = new Set((await workspaceRecords.list<any>(toUid, family)).map(value => value.id));
    for (const data of old) {
      if (target.has(data.id)) continue;
      await saveWorkspaceRecord(toUid, family, { ...data, ...('userId' in data ? { userId: toUid } : {}), ...('ownerId' in data ? { ownerId: toUid } : {}) });
    }
  }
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
  const { readZineRevisionsWithOverflow } = await import('./controlledOverflow');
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

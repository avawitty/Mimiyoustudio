import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory } from 'fake-indexeddb';
import { saveCompleteDraft, fetchCompleteDrafts, saveCompleteIssue, fetchCompleteIssues, saveCompleteCheckpoint, fetchCompleteRevisions, saveCompletePocketItem, saveCompleteFolder, deleteCompleteFolder, fetchCompletePocket, workspaceRecords } from './workspaceRecords';
import type { WorktableDraft, ZineMetadata, PocketItem, PocketFolder } from '../types';

beforeEach(() => {
  Object.defineProperty(globalThis, 'indexedDB', { value: new IDBFactory(), configurable: true });
  const data = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value); },
    removeItem: (key: string) => { data.delete(key); }, get length() { return data.size; }, key: (index: number) => [...data.keys()][index] || null,
  } });
});
const uid = 'ghost_records_integration';

test('Studio sessions retain prompt, actual media, source links, tasks and complete configuration', async () => {
  const draft = { id: 'session_1', ownerId: uid, title: 'Session', input: 'Authored prompt', mediaFiles: [{ type: 'image', url: 'data:image/png;base64,AAA', data: 'AAA', mimeType: 'image/png' }], referenceMediaItems: [{ id: 'r1', url: 'https://example.com', description: 'User note' }], tasks: [{ id: 't1', description: 'Authored task' }], studioConfig: { studio: { governance: { privacy: 'private', publishApprovalRequired: true }, intelligence: { lenses: [{ id: 'semiotic', weight: 0.8 }] } } }, createdAt: 1, updatedAt: 2 } as unknown as WorktableDraft;
  await saveCompleteDraft(uid, draft);
  assert.deepEqual((await fetchCompleteDrafts(uid)).find(value => value.id === draft.id), draft);
  assert.deepEqual(await fetchCompleteDrafts('ghost_other_account'), []);
});

test('complete issue checkpoints restore edited pages, layout, lineage and publication metadata', async () => {
  const issue = { id: 'issue_workspace', userId: uid, title: 'Authored issue', tone: 'Academic', lifecycleState: 'review', revisionNumber: 5, publicationStatus: 'private', content: { title: 'Authored issue', pages: [{ pageNumber: 1, headline: 'Full page', content: 'Long body '.repeat(1000), customLayout: { elements: [{ id: 'e1', x: 42 }] }, originalMediaUrl: 'data:image/png;base64,AAA' }] } } as unknown as ZineMetadata;
  await saveCompleteIssue(issue);
  const updated = { ...issue.content, title: 'Edited issue' };
  const result = await saveCompleteCheckpoint(issue, 'Approved edit', updated);
  assert.equal(result.updated.revisionNumber, 6);
  assert.deepEqual((await fetchCompleteRevisions(uid, issue.id))[0].contentSnapshot, updated);
  const restored = (await fetchCompleteIssues(uid)).find(value => value.id === issue.id)!;
  assert.equal(restored.publicationStatus, 'private');
  assert.deepEqual(restored.content.pages[0].customLayout, issue.content.pages[0].customLayout);
});

test('deleting a folder preserves Pocket content and reparents nested folders', async () => {
  const folder = { id: 'folder_parent', ownerId: uid, name: 'Parent', parentFolderId: null } as PocketFolder;
  const child = { id: 'folder_child', ownerId: uid, name: 'Child', parentFolderId: folder.id } as PocketFolder;
  const item = { id: 'pocket_in_folder', userId: uid, type: 'script', savedAt: 1, folderId: folder.id, content: { scriptBody: 'Full authored script', savedReport: { detail: 'complete report' } } } as unknown as PocketItem;
  await saveCompleteFolder(uid, folder); await saveCompleteFolder(uid, child); await saveCompletePocketItem(uid, item);
  const result = await deleteCompleteFolder(uid, folder.id);
  assert.equal(result.updatedFolders.find(value => value.id === child.id)?.parentFolderId, null);
  assert.equal(result.updatedItems.find(value => value.id === item.id)?.folderId, undefined);
  assert.deepEqual(result.updatedItems.find(value => value.id === item.id)?.content, item.content);
  await workspaceRecords.remove(uid, 'pocket', item.id);
  assert.equal((await fetchCompletePocket(uid)).some(value => value.id === item.id), false);
});

test('concurrent Pocket patches preserve independent contributions', async () => {
  const { updateCompletePocket } = await import('./workspaceRecords');
  const item = { id: 'concurrent-pocket', userId: uid, type: 'script', savedAt: 1, content: { scriptBody: 'All the original text' } } as unknown as PocketItem;
  await saveCompletePocketItem(uid, item);
  await Promise.all([
    updateCompletePocket(uid, item.id, { pinned: true }),
    updateCompletePocket(uid, item.id, { archived: true }),
    updateCompletePocket(uid, item.id, { folderId: 'new-folder' }),
  ]);
  const retained = (await fetchCompletePocket(uid)).find(value => value.id === item.id)!;
  assert.equal(retained.pinned, true); assert.equal(retained.archived, true); assert.equal(retained.folderId, 'new-folder');
  assert.deepEqual(retained.content, item.content);
});

test('checkpoint saves through the shared record writer update synchronous Stands and Studio readers', async () => {
  const { saveWorkspaceRecord } = await import('./workspaceRecords');
  const { getLocalZines } = await import('./localArchive');
  const issue = { id: 'checkpoint-mirror', userId: uid, title: 'Issue', tone: 'Academic', content: { title: 'Issue', pages: [] } } as unknown as ZineMetadata;
  await saveCompleteIssue(issue);
  await saveCompleteCheckpoint(issue, 'New contribution', { ...issue.content, pages: [{ pageNumber: 1, headline: 'Edited content' }] } as any, value => saveWorkspaceRecord(uid, 'issues', value));
  const cached = getLocalZines(uid).find(value => value.id === issue.id)!;
  assert.equal(cached.content.pages[0].headline, 'Edited Content'); assert.ok(cached.revisionId);
});

test('explicit Salon pins use existing Pocket durability and never enter a different owner archive', async () => {
  const { buildSalonPocketItem } = await import('../utils/salonArtifact');
  const item = buildSalonPocketItem('ghost_salon_owner', { title: 'Working critique', description: 'Complete pinned response' });
  await saveCompletePocketItem('ghost_salon_owner', item);
  const restored = await fetchCompletePocket('ghost_salon_owner');
  assert.equal(restored.find(value => value.id === item.id)?.content.scriptBody, 'Complete pinned response');
  assert.equal(restored.find(value => value.id === item.id)?.approvalState, 'proposed');
  assert.deepEqual(await fetchCompletePocket('ghost_unrelated_owner'), []);
});

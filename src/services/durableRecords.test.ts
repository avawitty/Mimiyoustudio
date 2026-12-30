import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory } from 'fake-indexeddb';
import { DurableRecordRepository, RecordConflictError, recordKey, type DurableRecord, type RecordLocalStore, type RecordCloudStore, type RecordSaveStatus } from './durableRecords';
import { recordLocalStore } from './recordLocalStore';
import { encodeRecordPayload, decodeRecordPayload, offloadRecordInlineMedia, isOffloadableDataMediaUrl, preserveRecordMedia } from './recordPayload';

function memoryStore(): RecordLocalStore {
  const data = new Map<string, DurableRecord>();
  return {
    async list(uid, family) { return [...data.values()].filter(record => record.uid === uid && record.recordFamily === family).map(record => structuredClone(record)); },
    async update(uid, family, id, update) {
      const key = recordKey(uid, family, id);
      const record = update(structuredClone(data.get(key) || null));
      data.set(key, structuredClone(record)); return structuredClone(record);
    },
  };
}
function cloudStore() {
  const data = new Map<string, DurableRecord>();
  let online = true;
  const cloud: RecordCloudStore = {
    available: () => online,
    async list(uid, family) { return [...data.values()].filter(record => record.uid === uid && record.recordFamily === family).map(record => structuredClone(record)); },
    async save(record) {
      const previous = data.get(record.mutationId);
      if (previous?.changeId === record.changeId) return previous.revision;
      if ((previous?.revision || 0) !== record.revision) throw new RecordConflictError();
      data.set(record.mutationId, { ...structuredClone(record), revision: record.revision + 1, pending: false });
      return record.revision + 1;
    },
  };
  return { cloud, data, offline: () => { online = false; }, online: () => { online = true; } };
}
const item = { id: 'item_1', content: { imageUrl: 'data:image/png;base64,AAA', scriptBody: 'Full script '.repeat(500), savedReport: { details: ['full', 'unabridged'] } }, folderId: 'custom', anchorIds: ['anchor_1'], pinned: true };

beforeEach(() => {
  Object.defineProperty(globalThis, 'indexedDB', { value: new IDBFactory(), configurable: true });
  const data = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value); },
    get length() { return data.size; }, key: (index: number) => [...data.keys()][index] || null,
  } });
});

test('complete Pocket records survive a fresh device with nested content and relationships intact', async () => {
  const { cloud } = cloudStore();
  const first = new DurableRecordRepository(memoryStore(), cloud);
  await first.save('alice', 'pocket', item); await first.retry('alice', 'pocket');
  const second = new DurableRecordRepository(memoryStore(), cloud);
  assert.deepEqual(await second.list('alice', 'pocket'), [item]);
  assert.deepEqual(await second.list('bob', 'pocket'), []);
});

test('large media snapshots round-trip losslessly across UTF-8 chunk boundaries and reject corrupt assets', async () => {
  const blobs = new Map<string, Uint8Array>();
  const data = { id: 'large', text: '🌷漢字'.repeat(900_000), media: item.content.imageUrl };
  const encoded = await encodeRecordPayload(data, async blob => {
    assert.ok(blob.size <= 4 * 1024 * 1024);
    const key = `asset_${blobs.size}`; blobs.set(key, new Uint8Array(await blob.arrayBuffer())); return key;
  });
  assert.ok(blobs.size > 1);
  assert.deepEqual(await decodeRecordPayload(encoded, async url => blobs.get(url)!), data);
  const first = [...blobs.values()][0]; first[0] ^= 1;
  await assert.rejects(decodeRecordPayload(encoded, async url => blobs.get(url)!), /verification failed/);
});

test('offline deletion cannot resurrect from a stale legacy cache and remains recoverable', async () => {
  const remote = cloudStore(); remote.offline();
  const local = memoryStore(); const repo = new DurableRecordRepository(local, remote.cloud);
  await repo.save('alice', 'pocket', item);
  await repo.remove('alice', 'pocket', item.id);
  assert.deepEqual(await repo.list('alice', 'pocket', [item]), []);
  remote.online(); await repo.retry('alice', 'pocket');
  const fresh = new DurableRecordRepository(memoryStore(), remote.cloud);
  assert.deepEqual(await fresh.list('alice', 'pocket', [item]), []);
  await fresh.restore('alice', 'pocket', item.id);
  assert.deepEqual(await fresh.list('alice', 'pocket'), [item]);
  await fresh.retry('alice', 'pocket');
});

test('independent edits to different records merge across devices without replacing a collection', async () => {
  const { cloud } = cloudStore();
  const a = new DurableRecordRepository(memoryStore(), cloud);
  const b = new DurableRecordRepository(memoryStore(), cloud);
  await a.save('alice', 'pocket', item); await b.save('alice', 'pocket', { ...item, id: 'item_2' });
  await Promise.all([a.retry('alice', 'pocket'), b.retry('alice', 'pocket')]);
  assert.equal((await a.list('alice', 'pocket')).length, 2);
});

test('stale same-record cloud writes retain pending local edits and expose a conflict', async () => {
  const { cloud } = cloudStore(); const statuses: RecordSaveStatus[] = [];
  const a = new DurableRecordRepository(memoryStore(), cloud);
  await a.save('alice', 'pocket', item); await a.retry('alice', 'pocket');
  const b = new DurableRecordRepository(memoryStore(), cloud, status => statuses.push(status));
  await b.list('alice', 'pocket');
  await a.save('alice', 'pocket', { ...item, pinned: false }); await a.retry('alice', 'pocket');
  await b.save('alice', 'pocket', { ...item, folderId: 'offline_work' }); await b.retry('alice', 'pocket');
  assert.ok(statuses.some(status => status.state === 'failed'));
  assert.equal((await b.records('alice', 'pocket'))[0].pending, true);
  await b.useAccountVersion('alice', 'pocket', item.id);
  assert.equal((await b.list<any>('alice', 'pocket'))[0].pinned, false);
});

test('another tab cannot replace an unseen pending local save', async () => {
  const local = memoryStore(); const remote = cloudStore(); remote.offline();
  const a = new DurableRecordRepository(local, remote.cloud);
  const b = new DurableRecordRepository(local, remote.cloud);
  await a.save('alice', 'pocket', item); await b.list('alice', 'pocket');
  await a.save('alice', 'pocket', { ...item, folderId: 'newest' });
  await assert.rejects(b.save('alice', 'pocket', { ...item, folderId: 'stale' }), /another tab/);
  assert.equal((await a.list<any>('alice', 'pocket'))[0].folderId, 'newest');
  await a.retry('alice', 'pocket');
});

test('new edits made during sync keep their payload and inherit the acknowledged base revision', async () => {
  const backend = cloudStore();
  let release: () => void = () => {}; let started: () => void = () => {};
  const began = new Promise<void>(resolve => { started = resolve; });
  const gate = new Promise<void>(resolve => { release = resolve; });
  const cloud = { ...backend.cloud, save: async (record: DurableRecord) => { started(); await gate; return backend.cloud.save(record); } };
  const repo = new DurableRecordRepository(memoryStore(), cloud);
  await repo.save('alice', 'pocket', item);
  const syncing = repo.retry('alice', 'pocket'); await began;
  await repo.save('alice', 'pocket', { ...item, folderId: 'latest' });
  release(); await syncing;
  let local = (await repo.records('alice', 'pocket'))[0];
  assert.equal(local.data.folderId, 'latest'); assert.equal(local.pending, true); assert.equal(local.revision, 1);
  await repo.retry('alice', 'pocket'); local = (await repo.records('alice', 'pocket'))[0];
  assert.equal(local.pending, false); assert.equal(local.revision, 2);
});

test('legacy collections and named drafts are not capped at 20 or 48 records', async () => {
  const remote = cloudStore(); remote.offline();
  const repo = new DurableRecordRepository(memoryStore(), remote.cloud);
  const legacy = Array.from({ length: 65 }, (_, i) => ({ id: `draft_${i}`, input: `Contribution ${i}` }));
  assert.equal((await repo.list('alice', 'worktable', legacy)).length, 65);
  await repo.retry('alice', 'worktable');
});

test('failed remote reads never initialize an apparently empty collection over saved account data', async () => {
  const remote = cloudStore();
  const repo = new DurableRecordRepository(memoryStore(), { ...remote.cloud, list: async () => { throw new Error('offline'); } });
  await assert.rejects(repo.list('alice', 'worktable'), /offline/);
});

test('verified IndexedDB storage survives reopening and preserves prior versions on explicit recovery', async () => {
  const remote = cloudStore(); const repo = new DurableRecordRepository(recordLocalStore, remote.cloud);
  await repo.save('alice', 'issues', { id: 'issue_1', content: { pages: [item.content] }, lifecycleState: 'review', revisionNumber: 7 });
  await repo.retry('alice', 'issues');
  const reopened = new DurableRecordRepository(recordLocalStore, remote.cloud);
  assert.equal((await reopened.list<any>('alice', 'issues'))[0].revisionNumber, 7);
  await reopened.remove('alice', 'issues', 'issue_1');
  await reopened.restore('alice', 'issues', 'issue_1');
  assert.equal((await reopened.list('alice', 'issues')).length, 1);
  await reopened.retry('alice', 'issues');
});

test('a delayed collection response cannot roll a confirmed local revision backward', async () => {
  const local = memoryStore(); const remote = cloudStore();
  const repo = new DurableRecordRepository(local, remote.cloud);
  await repo.save('monotonic-list', 'pocket', { id: 'one', title: 'original' });
  await repo.retry('monotonic-list', 'pocket');
  const read = remote.cloud.list;
  let started = false;
  let finish: () => void = () => {};
  remote.cloud.list = async (uid, family) => {
    const snapshot = await read(uid, family); started = true;
    await new Promise<void>(resolve => { finish = resolve; }); return snapshot;
  };
  const listing = repo.list<{ id: string; title: string }>('monotonic-list', 'pocket');
  while (!started) await new Promise(resolve => setTimeout(resolve, 1));
  await repo.save('monotonic-list', 'pocket', { id: 'one', title: 'new contribution' });
  await repo.retry('monotonic-list', 'pocket');
  finish();
  assert.equal((await listing)[0].title, 'new contribution');
  assert.equal((await repo.records('monotonic-list', 'pocket'))[0].revision, 2);
});

test('a delayed acknowledgement cannot reduce a revision confirmed by another repository', async () => {
  const local = memoryStore(); const remote = cloudStore();
  let finish: () => void = () => {};
  let sent = false;
  const originalSave = remote.cloud.save;
  const cloud = { ...remote.cloud, save: async (record: DurableRecord) => {
    const revision = await originalSave(record); sent = true;
    await new Promise<void>(resolve => { finish = resolve; }); return revision;
  } };
  const first = new DurableRecordRepository(local, cloud);
  await first.save('monotonic-ack', 'pocket', { id: 'one', title: 'first' });
  const sync = first.retry('monotonic-ack', 'pocket');
  while (!sent) await new Promise(resolve => setTimeout(resolve, 1));
  const second = new DurableRecordRepository(local, remote.cloud);
  // Simulates another tab confirming a later cloud save before the old ack arrives.
  await local.update('monotonic-ack', 'pocket', 'one', previous => ({ ...previous!, data: { id: 'one', title: 'latest' }, changeId: 'latest', revision: 2, pending: false }));
  finish(); await sync;
  const retained = (await second.records('monotonic-ack', 'pocket'))[0];
  assert.equal(retained.revision, 2); assert.equal(retained.data.title, 'latest'); assert.equal(retained.pending, false);
});

test('a complete legacy original upgrades an explicitly marked migrated cloud summary', async () => {
  const remote = cloudStore();
  const summary = { id: 'legacy', title: 'Original', __mimiLegacySummary: true, content: { prompt: 'truncated' } };
  const first = new DurableRecordRepository(memoryStore(), remote.cloud);
  await first.list('legacy-upgrade', 'pocket', [summary]); await first.retry('legacy-upgrade', 'pocket');
  const complete = { id: 'legacy', title: 'Original', content: { prompt: 'full original', scriptBody: 'My full script'.repeat(1000) } };
  const second = new DurableRecordRepository(memoryStore(), remote.cloud);
  assert.deepEqual(await second.list('legacy-upgrade', 'pocket', [complete]), [complete]);
  await second.retry('legacy-upgrade', 'pocket');
  const third = new DurableRecordRepository(memoryStore(), remote.cloud);
  assert.deepEqual(await third.list('legacy-upgrade', 'pocket'), [complete]);
});

test('publication sync confirmation requires the exact remotely acknowledged revision, not a local save', async () => {
  const remote = cloudStore(); const local = memoryStore(); const repo = new DurableRecordRepository(local, remote.cloud);
  remote.offline();
  await repo.save('alice', 'issues', { id: 'publication_source', text: 'Private source' });
  await assert.rejects(repo.confirmSynced('alice', 'issues', 'publication_source'), /unavailable/);
  assert.equal((await repo.records('alice', 'issues'))[0].pending, true);
  remote.online();
  const changeId = await repo.confirmSynced('alice', 'issues', 'publication_source');
  assert.equal(changeId, (await repo.records('alice', 'issues'))[0].changeId);
  assert.equal((await repo.records('alice', 'issues'))[0].pending, false);
  await assert.rejects(repo.confirmSynced('bob', 'issues', 'publication_source'), /unavailable/);
});

test('failed remote confirmation retains the complete pending record and cannot claim publication readiness', async () => {
  const local = memoryStore(); const statuses: RecordSaveStatus[] = [];
  const cloud: RecordCloudStore = { available: () => true, list: async () => [], save: async () => { throw new Error('Interrupted network'); } };
  const repo = new DurableRecordRepository(local, cloud, status => statuses.push(status));
  await repo.save('alice', 'pocket', item);
  await assert.rejects(repo.confirmSynced('alice', 'pocket', item.id), /not confirmed/);
  assert.deepEqual((await repo.records('alice', 'pocket'))[0].data, item);
  assert.equal((await repo.records('alice', 'pocket'))[0].pending, true);
  assert.ok(statuses.some(event => event.state === 'failed'));
});

test('foreign fallback record metadata is rejected and retained rather than reassigned to the active account', async () => {
  Object.defineProperty(globalThis, 'indexedDB', { value: undefined, configurable: true });
  const key = recordKey('alice', 'pocket', item.id);
  const foreign: DurableRecord = { mutationId: key, uid: 'bob', recordFamily: 'pocket', id: item.id, data: item, revision: 1, changeId: 'foreign', writerId: 'old', pending: false, deleted: false, createdAt: 1 };
  localStorage.setItem(key, JSON.stringify(foreign));
  await assert.rejects(recordLocalStore.list('alice', 'pocket'), /identity/);
  await assert.rejects(recordLocalStore.update('alice', 'pocket', item.id, previous => ({ ...previous!, uid: 'alice' })), /identity/);
  assert.equal(JSON.parse(localStorage.getItem(key)!).uid, 'bob');
});

test('publication confirmation cannot advance to a new unreviewed local revision between inspection and sync', async () => {
  const remote = cloudStore(); const repo = new DurableRecordRepository(memoryStore(), remote.cloud);
  await repo.save('alice', 'issues', { id: 'review-race', title: 'Reviewed' });
  const reviewed = (await repo.records('alice', 'issues'))[0];
  await repo.save('alice', 'issues', { id: 'review-race', title: 'New unseen edit' });
  await assert.rejects(repo.confirmSynced('alice', 'issues', 'review-race', reviewed.changeId), /reviewed revision changed/);
  assert.equal((await repo.records('alice', 'issues'))[0].data.title, 'New unseen edit');
});

test('offloadRecordInlineMedia uploads large inline media once, skips small/SVG data URIs, and retains data on failure', async () => {
  const largeJpeg = `data:image/jpeg;base64,${'A'.repeat(34_000)}`;
  const smallPng = 'data:image/png;base64,iVBORw0KGgo=';
  const largeSvg = `data:image/svg+xml;base64,${'B'.repeat(40_000)}`;
  assert.equal(isOffloadableDataMediaUrl(largeJpeg), true);
  assert.equal(isOffloadableDataMediaUrl(smallPng), false);
  assert.equal(isOffloadableDataMediaUrl(largeSvg), false);

  const calls: Array<Blob | string> = [];
  const source = {
    cover: largeJpeg,
    pages: [{ image: largeJpeg }, { image: smallPng }, { image: largeSvg }],
    remote: 'https://cdn.example.com/already-uploaded.webp',
  };
  const offloaded = await preserveRecordMedia(source, async (media) => {
    calls.push(media);
    return 'https://cdn.example.com/uploaded-1.webp';
  });
  assert.equal(calls.length, 1);
  assert.equal(offloaded.cover, 'https://cdn.example.com/uploaded-1.webp');
  assert.equal(offloaded.pages[0].image, 'https://cdn.example.com/uploaded-1.webp');
  assert.equal(offloaded.pages[1].image, smallPng);
  assert.equal(offloaded.pages[2].image, largeSvg);
  assert.equal(offloaded.remote, 'https://cdn.example.com/already-uploaded.webp');

  const retained = await offloadRecordInlineMedia(source, async () => {
    throw new Error('Offline');
  });
  assert.equal(retained.cover, largeJpeg);
  assert.equal(retained.pages[0].image, largeJpeg);
});


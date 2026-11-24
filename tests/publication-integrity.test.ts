import test from 'node:test';
import assert from 'node:assert/strict';
import { createMimiServer } from '../server';
import { createPublicationControl, PUBLICATION_CONTROLS } from '../src/services/publicationControl';
import { createSharedMemoryDistributedAiUsageBackend } from '../src/services/distributedAiUsageStore';
import { encodeRecordPayload } from '../src/services/recordPayload';
import { fixtureVerifier } from './publication-fixtures';

async function fixture() {
  const backend = createSharedMemoryDistributedAiUsageBackend();
  const source = { id: 'issue_owned', userId: 'alice', title: 'Quiet Interior', slug: 'quiet-interior', tone: 'Chic', content: { title: 'Quiet Interior', pages: [], privateNotes: 'never public', usedContextReceipt: { runId: 'private_run' } } };
  const save = async (changeId = 'source_1', value: any = source) => {
    await backend.runTransaction(async tx => tx.set('users/alice/records/issues/items', source.id,
      { ownerId: 'alice', changeId, deleted: false, payload: await encodeRecordPayload(value, async () => '') }));
  };
  await save();
  const input = { zine: { id: source.id, content: { privateNotes: 'injected client payload' } }, sourceChangeId: 'source_1', visibility: 'public', approvedForPublication: true };
  return { backend, source, save, input, control: createPublicationControl(backend) };
}

test('publication requires the exact canonical owner revision and explicit approval; never publishes request content', async () => {
  const f = await fixture();
  await assert.rejects(f.control.publish('bob', f.input), /sync/);
  await assert.rejects(f.control.publish('alice', { ...f.input, sourceChangeId: 'stale' }), /revision/);
  await assert.rejects(f.control.publish('alice', { ...f.input, approvedForPublication: false }), /approval/);
  const published = await f.control.publish('alice', f.input);
  assert.equal(published.zine!.title, 'Quiet Interior');
  assert.ok(!JSON.stringify(published).includes('never public'));
  assert.ok(!JSON.stringify(published).includes('private_run'));
  assert.ok(!JSON.stringify(published).includes('injected client payload'));
  assert.equal(published.publication.shareToken, undefined);
});

test('unlisted readers require random case-sensitive capabilities; rotation and revocation affect fresh server instances', async () => {
  const f = await fixture();
  const first = await f.control.publish('alice', { ...f.input, visibility: 'unlisted' });
  const token = first.publication.shareToken!;
  assert.match(token, /^shr_[A-Za-z0-9_-]{43}$/);
  const reader = createPublicationControl(f.backend);
  assert.equal(await reader.read('quiet-interior'), null);
  assert.equal(await reader.read('issue_owned'), null);
  assert.equal(await reader.read('shr_issue_owned'), null);
  assert.ok(await reader.read(token));
  const second = await f.control.publish('alice', { ...f.input, visibility: 'unlisted' });
  assert.notEqual(second.publication.shareToken, token);
  assert.equal(await reader.read(token), null);
  await f.control.publish('alice', { ...f.input, visibility: 'private' });
  assert.equal(await reader.read(second.publication.shareToken!), null);
  assert.equal(await reader.read('quiet-interior'), null);
});

test('source changes withdraw all projections; source deletion does not prevent revocation', async () => {
  const f = await fixture(); await f.control.publish('alice', f.input);
  assert.ok(await f.control.read('quiet-interior'));
  await f.save('source_2');
  assert.equal(await f.control.read('quiet-interior', true), null);
  await f.backend.runTransaction(tx => tx.delete('users/alice/records/issues/items', f.source.id));
  await f.control.publish('alice', { ...f.input, visibility: 'private' });
});

test('storage outage cannot return successful publication, and slugs cannot be stolen across accounts', async () => {
  const f = await fixture(); await f.control.publish('alice', f.input);
  await f.backend.runTransaction(async tx => tx.set('users/bob/records/issues/items', 'bob_issue', {
    ownerId: 'bob', changeId: 'bob_1', deleted: false,
    payload: await encodeRecordPayload({ ...f.source, id: 'bob_issue', userId: 'bob' }, async () => '') }));
  await assert.rejects(f.control.publish('bob', { ...f.input, zine: { id: 'bob_issue' }, sourceChangeId: 'bob_1' }), /belongs/);
  f.backend.setUnavailable(true);
  await assert.rejects(f.control.publish('alice', f.input));
  await assert.rejects(f.control.read('quiet-interior'));
});

test('canonical material grants must be owned, current and explicitly publishable; grant withdrawal closes readers', async () => {
  const f = await fixture();
  const materialIndex = [{ sourceType: 'wardrobe_item', sourceId: 'coat', sourceVersion: 1, publicationPermission: true, title: 'Coat', instrumentsInfluenced: [], pageNumbers: [] }];
  await f.save('source_1', { ...f.source, content: { ...f.source.content, materialIndex } });
  await assert.rejects(f.control.publish('alice', f.input), /sync/);
  const grant = { ownerId: 'alice', changeId: 'coat_1', deleted: false, payload: await encodeRecordPayload({ id: 'coat', version: 1, publicationAuthorized: true }, async () => '') };
  await f.backend.runTransaction(tx => tx.set('users/alice/records/wardrobe/items', 'coat', grant));
  await f.control.publish('alice', f.input);
  await f.backend.runTransaction(tx => tx.set('users/alice/records/wardrobe/items', 'coat', { ...grant, changeId: 'coat_2' }));
  assert.equal(await f.control.read('quiet-interior'), null);
});

test('HTTP mutation routes reject missing/unverified identity, unsupported shared audiences and unavailable Edit publication', async t => {
  const f = await fixture();
  const server = await createMimiServer({ publicationDistributedBackend: f.backend, publicationTokenVerifier: async header => {
    const result = await fixtureVerifier(header);
    if (result.ok && result.caller?.uid === 'unverified') result.caller.emailVerified = false;
    return result;
  }, commerceTokenVerifier: fixtureVerifier });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise<void>(resolve => server.close(() => resolve())));
  const address = server.address() as { port: number }; const base = `http://127.0.0.1:${address.port}`;
  const post = (route: string, body: any, auth = '') => fetch(base + route, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: auth }, body: JSON.stringify(body) });
  assert.equal((await post('/api/publications/publish', f.input)).status, 401);
  assert.equal((await post('/api/publications/publish', f.input, 'Bearer fixture:unverified')).status, 403);
  assert.equal((await post('/api/edit/publish', { report: { id: 'injected' } })).status, 401);
  assert.equal((await post('/api/edit/publish', { report: { id: 'injected' } }, 'Bearer fixture:alice')).status, 503);
  assert.equal((await post('/api/publications/publish', { ...f.input, visibility: 'clique' }, 'Bearer fixture:alice')).status, 400);
  assert.equal((await post('/api/publications/publish', f.input, 'Bearer fixture:alice')).status, 200);
  const read = await fetch(base + '/api/publications/quiet-interior');
  assert.equal(read.status, 200); assert.equal(read.headers.get('cache-control'), 'no-store');
  const semantic = await fetch(base + '/api/publications/quiet-interior/semantic.jsonld');
  assert.equal(semantic.headers.get('cache-control'), 'no-store');
});

test('unlisted capabilities are not stored in plaintext and stale source versions never reappear after republish/revoke', async () => {
  const f = await fixture();
  const published = await f.control.publish('alice', { ...f.input, visibility: 'unlisted' });
  const records = await f.backend.listCollection(PUBLICATION_CONTROLS);
  assert.ok(!JSON.stringify(records).includes(published.publication.shareToken!));
  assert.equal(await f.control.read(published.publication.shareToken!.toUpperCase()), null);
  await f.control.publish('alice', { ...f.input, visibility: 'private' });
  await f.control.publish('alice', { ...f.input, visibility: 'public' });
  assert.equal(await f.control.read(published.publication.shareToken!), null);
});

test('unsupported chunk sources and reserved institutional slugs fail closed without fetching URLs', async () => {
  const f = await fixture();
  const reserved = createPublicationControl(f.backend, new Set(['quiet-interior']));
  await assert.rejects(reserved.publish('alice', f.input), /Institutional/);
  await f.backend.runTransaction(tx => tx.set('users/alice/records/issues/items', f.source.id,
    { ownerId: 'alice', changeId: 'source_1', deleted: false, payload: JSON.stringify({ format: 1, chunks: [{ url: 'http://127.0.0.1/private' }], byteLength: 12 }) }));
  await assert.rejects(f.control.publish('alice', f.input), /large source/);
});

test('read-time withdrawal checks payload digests even when legacy code reuses a change identifier', async () => {
  const f = await fixture(); await f.control.publish('alice', f.input);
  await f.save('source_1', { ...f.source, title: 'Changed without rotating the legacy change ID' });
  assert.equal(await f.control.read('quiet-interior'), null);
});

test('an automatically generated publication slug agrees with the reader projection and resolves', async () => {
  const f = await fixture();
  await f.save('source_1', { ...f.source, slug: undefined });
  const result = await f.control.publish('alice', f.input);
  assert.equal(result.zine!.slug, result.publication.slug);
  assert.ok(await f.control.read(result.zine!.slug!));
});

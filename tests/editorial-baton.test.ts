import test from 'node:test';
import assert from 'node:assert/strict';
import { compilePocketBaton, validatePocketBatonDispatch } from '../src/utils/editorialBaton';

const image = 'data:image/png;base64,iVBORw0KGgo=';
const item: any = { id: 'pocket_one', userId: 'creator_a', savedAt: 123, type: 'image', content: { imageUrl: image } };
const binding: any = { id: 'binding_one', sourceObjectId: item.id, sourceType: 'specimen', objectName: 'Image', roles: ['aesthetic'], scope: 'zine', pocketSource: { ownerId: item.userId, savedAt: item.savedAt, contentDigest: await sha256(image) }, influenceStrength: 80, userInstruction: '' };
const compile = (bindings = [binding], items = [item], excludedSourceIds: string[] = []) => compilePocketBaton({ ownerId: 'creator_a', compositionId: 'draft_one', bindings, items, excludedSourceIds });

test('available Pocket bytes stay absent without explicit binding; empty text-only contract is valid', async () => {
  const result = await compile([]);
  assert.deepEqual(result.mediaFiles, []);
  assert.deepEqual(result.packet.grants, []);
  assert.deepEqual(validatePocketBatonDispatch(result.packet, [], 'creator_a'), []);
});

test('Pocket grant pins an owned snapshot; exclusion wins, and changed or foreign snapshots fail closed', async () => {
  const result = await compile();
  assert.equal(result.mediaFiles[0].data, 'iVBORw0KGgo=');
  assert.match(result.packet.selectedSourceVersionIds[0], /^pocket_one@123:sha256:[a-f0-9]{64}$/);
  assert.deepEqual(validatePocketBatonDispatch(result.packet, result.mediaFiles, 'creator_a'), result.packet.selectedSourceVersionIds);
  assert.equal((await compile([binding], [item], [item.id])).mediaFiles.length, 0);
  for (const bad of [{ ...item, userId: 'other' }, { ...item, savedAt: 124 }, { ...item, content: { imageUrl: 'data:image/png;base64,c3dhcHBlZA==' } }]) {
    await assert.rejects(compile([binding], [bad]), /Pocket context unavailable/);
  }
  await assert.rejects(compile([binding], [{ ...item, content: { imageUrl: 'blob:expired' } }]), /inline image/);
  await assert.rejects(compile([{ ...binding, influenceStrength: 0 }]), /Pocket context unavailable/);
});

test('endpoint refuses missing/revoked grants, duplicate, excluded, mismatched-owner and unmanifested media', async () => {
  const { packet, mediaFiles } = await compile();
  for (const bad of [
    { ...packet, grants: [] },
    { ...packet, grants: [{ ...packet.grants[0], permission: 'revoked' }] },
    { ...packet, excludedSourceIds: [item.id] },
    { ...packet, ownerId: 'other' },
    { ...packet, grants: [packet.grants[0], packet.grants[0]] },
  ]) assert.throws(() => validatePocketBatonDispatch(bad, mediaFiles, 'creator_a'), /Invalid Pocket Baton/);
  assert.throws(() => validatePocketBatonDispatch(undefined, mediaFiles, 'creator_a'), /Invalid Pocket Baton/);
  assert.throws(() => validatePocketBatonDispatch(packet, [{ ...mediaFiles[0], contextSourceVersionId: 'foreign@v1' }], 'creator_a'), /Invalid Pocket Baton/);
});

import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createPublicationFixtureServer as createMimiServer, publishFixture } from './publication-fixtures';
import { buildFallbackZine } from '../src/utils/zineLogic';
import { sha256 } from '../src/utils/editorialBaton';
import { prepareZineSave } from '../src/utils/zinePersistence';
import { saveZineLocally, getLocalZines } from '../src/services/localArchive';

test('Pocket selection reaches provider bytes and a private saved receipt; denied input never calls provider', async t => {
  const calls: any[] = [];
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mimi-baton-'));
  const server = await createMimiServer({
    serveFrontend: false,
    publicationStorePath: path.join(tmp, 'pub.json'),
    commerceStorePath: path.join(tmp, 'commerce.json'),
    aiUsageStorePath: path.join(tmp, 'ai-usage.json'),
    commerceTokenVerifier: async (authHeader?: string | null) =>
      authHeader === 'Bearer test_creator_a_token'
        ? {
            ok: true as const,
            caller: {
              uid: 'creator_a',
              email: 'creator_a@mimi.test',
              emailVerified: true,
              authMode: 'server_id_token_verified' as const,
              issuer: 'https://securetoken.google.com/mimiyou',
              audience: 'mimiyou',
              issuedAtSec: 1700000000,
              expiresAtSec: 1900000000,
              authTimeSec: 1700000000,
              rawToken: 'test_creator_a_token',
              customClaims: { admin: false, role: null },
            },
          }
        : { ok: false as const, error: { reason: 'missing_token' as const, message: 'Missing or invalid token.' } },
    aiClientOverride: { models: { generateContent: async (request: any) => {
      calls.push(request);
      return { text: JSON.stringify({ ...buildFallbackZine('Public editorial text', 'Chic', 'creator'), title: 'Authored issue' }) };
    } } },
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => { await new Promise<void>(r => server.close(() => r())); fs.rmSync(tmp, { recursive: true, force: true }); });
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const base = `http://127.0.0.1:${address.port}`;
  const { packet, mediaFiles } = await compile();
  const post = (p: any, files = mediaFiles) => fetch(`${base}/api/gemini/zine`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer test_creator_a_token' },
    body: JSON.stringify({ text: 'A study of print', mediaFiles: files, userProfile: { uid: 'creator_a' },
      options: { editorialBaton: p, liteMode: true } }),
  });
  for (const [p, files] of [
    [{ ...packet, grants: [] }, mediaFiles],
    [packet, [{ ...mediaFiles[0], data: 'c3dhcHBlZA==' }]],
    [{ ...packet, ownerId: 'foreign' }, mediaFiles],
  ] as any[]) {
    const denied = await post(p, files);
    assert.equal(denied.status, 400);
    assert.equal(calls.length, 0);
  }
  const response = await post(packet);
  assert.equal(response.status, 200, await response.clone().text());
  const content = await response.json();
  const composition = calls.find(call => Array.isArray(call.contents) && call.contents[0]?.parts?.some((part: any) => part.inlineData));
  assert.ok(composition);
  assert.equal(composition.contents[0].parts.filter((p: any) => p.inlineData).length, 1);
  assert.equal(composition.contents[0].parts.find((p: any) => p.inlineData).inlineData.data, mediaFiles[0].data);
  assert.deepEqual(content.usedContextReceipt.actuallyDispatchedSourceIds, packet.selectedSourceVersionIds);
  assert.equal(content.usedContextReceipt.inputManifestDigest, await sha256(JSON.stringify(composition.contents[0].parts)));
  const saved = prepareZineSave('creator_a', 'creator', undefined, content, 'Chic');
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const values = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  } });
  t.after(() => { if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor); else Reflect.deleteProperty(globalThis, 'localStorage'); });
  assert.equal(saveZineLocally(saved, 'creator_a').ok, true);
  const reloaded = getLocalZines('creator_a').find(zine => zine.id === saved.id)!;
  assert.ok(reloaded);
  assert.deepEqual(reloaded.content.usedContextReceipt, content.usedContextReceipt);
  assert.equal(JSON.stringify(content.usedContextReceipt).includes(mediaFiles[0].data!), false);
  // The new private packet and receipt never leave through existing publication routes.
  const publish = await publishFixture(`${base}/api/publications/publish`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ zine: saved, visibility: 'public' }) });
  const published = await publish.json();
  assert.equal(published.zine.content.usedContextReceipt, undefined);
  for (const suffix of ['', '?embed=true']) {
    const publicBody = await (await fetch(`${base}/api/publications/${published.publication.slug}${suffix}`)).text();
    assert.equal(publicBody.includes(packet.packetId), false);
    assert.equal(publicBody.includes(content.usedContextReceipt.runId), false);
  }
});

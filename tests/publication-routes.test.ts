import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createPublicationFixtureServer as createMimiServer, publishFixture } from './publication-fixtures';
import { buildFallbackZine } from '../src/utils/zineLogic';

test('Commit 4: /api/publications returns 404 on unknown/private slugs and durably retrieves published issues after server restart', async (t) => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mimi-pub-test-'));
  const storePath = path.join(tmpDir, 'publications.json');
  t.after(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  // 1. Start Server Instance #1
  const server1 = await createMimiServer({
    serveFrontend: false,
    publicationStorePath: storePath,
  });
  t.after(() => new Promise<void>(resolve => server1.close(() => resolve())));
  server1.listen(0, '127.0.0.1');
  await once(server1, 'listening');
  const addr1 = server1.address();
  assert.ok(addr1 && typeof addr1 !== 'string');
  const base1 = `http://127.0.0.1:${addr1.port}`;

  // Unknown slug must return 404 (no unrelated seed fallback)
  const missing1 = await fetch(`${base1}/api/publications/nonexistent-issue-xyz-404`);
  assert.equal(missing1.status, 404);
  const missingPayload = await missing1.json();
  assert.match(missingPayload.error, /not found/i);

  // Legitimate seed & foundational routes return 200
  const velvet = await fetch(`${base1}/api/publications/the-velvet-gag`);
  assert.equal(velvet.status, 200);
  const velvetData = await velvet.json();
  assert.equal(velvetData.zine.id, 'zine_seed_velvet_gag_01');

  const mimiYou = await fetch(`${base1}/api/publications/mimi-you`);
  assert.equal(mimiYou.status, 200);
  const mimiData = await mimiYou.json();
  assert.equal(mimiData.zine.id, 'edition_mimi_you_01');

  // Publish a new public issue + an unlisted issue + a private issue
  const publicContent = buildFallbackZine('Monastic Concrete Courtyard', 'Chic', 'avawitty');
  publicContent.title = 'Monastic Concrete Courtyard';
  const pubRes = await publishFixture(`${base1}/api/publications/publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      zine: {
        id: 'zine_durable_pub_001',
        userId: 'user_ava',
        userHandle: 'avawitty',
        timestamp: Date.now(),
        title: 'Monastic Concrete Courtyard',
        slug: 'monastic-concrete-courtyard',
        tone: 'Chic',
        likes: 0,
        isPublic: true,
        content: publicContent,
      },
      visibility: 'public',
      allowComments: true,
      allowDownload: true,
    }),
  });
  assert.equal(pubRes.status, 200);
  const pubRecord = await pubRes.json();
  assert.equal(pubRecord.publication.slug, 'monastic-concrete-courtyard');

  const unlistedRes = await publishFixture(`${base1}/api/publications/publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      zine: {
        id: 'zine_durable_unlisted_002',
        userId: 'user_ava',
        userHandle: 'avawitty',
        timestamp: Date.now(),
        title: 'Unlisted Brass Monograph',
        slug: 'unlisted-brass-monograph',
        tone: 'Cryptic',
        likes: 0,
        isPublic: false,
        content: publicContent,
      },
      visibility: 'unlisted',
    }),
  });
  assert.equal(unlistedRes.status, 200);

  const privateRes = await publishFixture(`${base1}/api/publications/publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      zine: {
        id: 'zine_durable_private_003',
        userId: 'user_ava',
        userHandle: 'avawitty',
        timestamp: Date.now(),
        title: 'Private Draft Issue',
        slug: 'private-draft-issue',
        tone: 'Minimalist',
        likes: 0,
        isPublic: false,
        content: publicContent,
      },
      visibility: 'private',
    }),
  });
  assert.equal(privateRes.status, 200);

  // Close Server Instance #1 cleanly to simulate full server restart
  await new Promise<void>((resolve) => server1.close(() => resolve()));

  // 2. Start Server Instance #2 backed by the same durable publicationStorePath
  const server2 = await createMimiServer({
    serveFrontend: false,
    publicationStorePath: storePath,
  });
  t.after(async () => {
    await new Promise<void>((resolve) => server2.close(() => resolve()));
  });
  server2.listen(0, '127.0.0.1');
  await once(server2, 'listening');
  const addr2 = server2.address();
  assert.ok(addr2 && typeof addr2 !== 'string');
  const base2 = `http://127.0.0.1:${addr2.port}`;

  // Retrieve published public issue by canonical slug after restart
  const afterRestartPublic = await fetch(`${base2}/api/publications/monastic-concrete-courtyard`);
  assert.equal(afterRestartPublic.status, 200);
  const afterPublicJson = await afterRestartPublic.json();
  assert.equal(afterPublicJson.zine.id, 'zine_durable_pub_001');
  assert.equal(afterPublicJson.zine.title, 'Monastic Concrete Courtyard');

  // Retrieve unlisted issue by shareToken after restart
  const afterRestartUnlisted = await fetch(`${base2}/api/publications/${(await unlistedRes.clone().json()).publication.shareToken}`);
  assert.equal(afterRestartUnlisted.status, 200);
  const afterUnlistedJson = await afterRestartUnlisted.json();
  assert.equal(afterUnlistedJson.zine.id, 'zine_durable_unlisted_002');

  // Private issue must NOT resolve publicly (404)
  const afterRestartPrivate = await fetch(`${base2}/api/publications/private-draft-issue`);
  assert.equal(afterRestartPrivate.status, 404);

  // Unknown slug must STILL return 404 after restart
  const missing2 = await fetch(`${base2}/api/publications/still-nonexistent-slug`);
  assert.equal(missing2.status, 404);
});

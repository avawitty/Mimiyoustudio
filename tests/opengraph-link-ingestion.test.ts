import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { createMimiServer } from '../server';

test('POST /api/scrape/opengraph extracts verified metadata, rejects dead pin.it homepages, and blocks private/loopback URLs', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mimi-og-test-'));
  const server = await createMimiServer({
    serveFrontend: false,
    commerceStorePath: path.join(dir, 'commerce.json'),
    aiUsageStorePath: path.join(dir, 'usage.json'),
    publicationStorePath: path.join(dir, 'pubs.json'),
    commerceTokenVerifier: async (authorizationHeader?: string | null) => {
      if (!authorizationHeader || !authorizationHeader.startsWith('Bearer ')) {
        return {
          ok: false,
          error: { reason: 'missing_token', message: 'Missing Bearer token.' },
        };
      }
      const token = authorizationHeader.slice('Bearer '.length).trim();
      if (token === 'valid_og_test_token') {
        return {
          ok: true,
          caller: {
            uid: 'og_test_uid',
            email: 'ava@mimi.you',
            emailVerified: true,
            authMode: 'server_id_token_verified',
            issuer: 'https://securetoken.google.com/mimiyou',
            audience: 'mimiyou',
            issuedAtSec: Math.floor(Date.now() / 1000) - 60,
            expiresAtSec: Math.floor(Date.now() / 1000) + 3540,
            authTimeSec: Math.floor(Date.now() / 1000) - 60,
            customClaims: { admin: false, role: null },
            rawToken: token,
          },
        };
      }
      return {
        ok: false,
        error: { reason: 'invalid_signature', message: 'Invalid Firebase ID token.' },
      };
    },
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  t.after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(dir, { recursive: true, force: true });
  });

  const { port } = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${port}`;

  const postScrape = async (url: string, auth = true) => {
    const res = await fetch(`${base}/api/scrape/opengraph`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(auth ? { Authorization: 'Bearer valid_og_test_token' } : {}),
      },
      body: JSON.stringify({ url }),
    });
    const body = await res.json();
    return { status: res.status, body };
  };

  // 1. Unauthenticated caller rejected with 401
  const unauth = await postScrape('https://pin.it/1woEz2RvL', false);
  assert.equal(unauth.status, 401);

  // 2. Private/loopback/metadata addresses blocked with 400
  for (const blockedUrl of [
    'http://127.0.0.1:3000/',
    'http://localhost:3000/',
    'http://169.254.169.254/latest/meta-data/',
    'http://10.0.0.1/secret',
    'file:///etc/passwd',
  ]) {
    const blocked = await postScrape(blockedUrl);
    assert.equal(blocked.status, 400, `Expected 400 for blocked URL ${blockedUrl}, got ${blocked.status}`);
  }

  // 3. Valid public Pinterest board shortlink resolves with decoded title, description, and raster image preview
  const liveBoard = await postScrape('https://pin.it/1woEz2RvL');
  assert.equal(liveBoard.status, 200, `Expected 200 for live pin.it board, got ${liveBoard.status}: ${JSON.stringify(liveBoard.body)}`);
  assert.equal(liveBoard.body.hasImage, true);
  assert.equal(liveBoard.body.domain, 'pinterest.com');
  assert.ok(String(liveBoard.body.title || '').length > 0, 'Expected non-empty title');
  assert.ok(!String(liveBoard.body.title || '').includes('&#x27;'), 'HTML entities must be decoded in title');
  assert.ok(
    String(liveBoard.body.imageUrl || '').startsWith('data:image/'),
    'Expected downloaded raster data URL preview'
  );
  assert.ok(String(liveBoard.body.base64Data || '').length > 1000, 'Expected substantial image payload');

  // 4. Dead/private/mistyped pin.it shortlink bouncing to Pinterest homepage returns actionable 422
  const deadPin = await postScrape('https://pin.it/5HXILtI0e');
  assert.equal(deadPin.status, 422, `Expected 422 for dead pin.it redirect, got ${deadPin.status}`);
  assert.match(String(deadPin.body.error || ''), /homepage/i);
});

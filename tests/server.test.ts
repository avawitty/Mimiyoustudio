import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { once } from 'node:events';
import { createMimiServer } from '../server';
import type { TokenVerificationResult } from '../src/services/firestoreV2AuthPoC';

const serverTestVerifier = async (authHeader?: string | null): Promise<TokenVerificationResult> => {
  if (!authHeader || authHeader !== 'Bearer valid_server_test_token') {
    return {
      ok: false,
      error: { reason: 'missing_token', message: 'Missing or invalid Bearer token.' },
    };
  }
  return {
    ok: true,
    caller: {
      uid: 'server_test_user_01',
      email: 'server-test@example.org',
      emailVerified: true,
      authMode: 'server_id_token_verified',
      issuer: 'https://securetoken.google.com/mimiyou',
      audience: 'mimiyou',
      issuedAtSec: 1700000000,
      expiresAtSec: 1900000000,
      authTimeSec: 1700000000,
      rawToken: 'valid_server_test_token',
      customClaims: { admin: false, role: null },
    },
  };
};

test('deployment entry serves health, structured API errors, and SPA routes', async (t) => {
  const previous = process.env.GEMINI_API_KEY;
  const previousMode = process.env.NODE_ENV;
  delete process.env.GEMINI_API_KEY;
  process.env.NODE_ENV = 'production';
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mimi-server-test-'));
  const server = await createMimiServer({
    serveFrontend: true,
    commerceTokenVerifier: serverTestVerifier,
    commerceStorePath: path.join(tmpDir, 'commerce.json'),
    aiUsageStorePath: path.join(tmpDir, 'ai-usage.json'),
  });
  t.after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tmpDir, { recursive: true, force: true });
    if (previous === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previous;
    if (previousMode === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousMode;
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const base = `http://127.0.0.1:${address.port}`;
  const health = await fetch(`${base}/api/health`);
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { status: 'ok', app: 'Mimi Zine', aiConfigured: false });

  // Unauthenticated AI route must return 401
  const unauthAi = await fetch(`${base}/api/gemini/zine`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
  });
  assert.equal(unauthAi.status, 401);

  // Authenticated AI route without GEMINI_API_KEY must return structured 503
  const ai = await fetch(`${base}/api/gemini/zine`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer valid_server_test_token',
    },
    body: '{}',
  });
  assert.equal(ai.status, 503);
  assert.match((await ai.json()).error, /not configured/);
  const missing = await fetch(`${base}/api/does-not-exist`);
  assert.equal(missing.status, 404);
  assert.match(missing.headers.get('content-type') || '', /json/);
  const studio = await fetch(`${base}/studio`);
  assert.equal(studio.status, 200);
  assert.match(await studio.text(), /<title>Mimi.*<\/title>/);
});


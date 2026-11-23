import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import os from 'node:os';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

test('built API entry starts with plain Node ESM and isolates provider keys from dotenv', (t) => {
  const entryUrl = pathToFileURL(path.resolve('api/server.ts')).href;
  const env: NodeJS.ProcessEnv = { ...process.env, NODE_ENV: 'production', VERCEL: '1', NODE_OPTIONS: '' };
  // Empty values stop dotenv's default non-overriding load from restoring local credentials.
  env.GEMINI_API_KEY = '';
  env.STRIPE_SECRET_KEY = '';
  env.STRIPE_WEBHOOK_SECRET = '';
  const cwd = mkdtempSync(path.join(os.tmpdir(), 'mimi-native-entry-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  writeFileSync(path.join(cwd, '.env'), 'GEMINI_API_KEY=AIzaSy' + 'A'.repeat(33) + '\n');
  const child = spawnSync(process.execPath, ['--input-type=module', '--eval', `
    const nativeFetch = globalThis.fetch;
    globalThis.fetch = (input, options) => {
      const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
      if (url.hostname !== '127.0.0.1') throw new Error('External network is forbidden in the native startup test.');
      return nativeFetch(input, options);
    };
    const { default: server } = await import(${JSON.stringify(entryUrl)});
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    try {
      const base = 'http://127.0.0.1:' + server.address().port;
      const health = await fetch(base + '/api/health');
      const missing = await fetch(base + '/api/does-not-exist');
      const offline = await fetch(base + '/api/gemini/zine', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
      });
      console.log(JSON.stringify({
        nativeEntry: true, healthStatus: health.status, health: await health.json(),
        missingStatus: missing.status, missingType: missing.headers.get('content-type'),
        offlineStatus: offline.status, offline: await offline.json(),
      }));
    } finally {
      await new Promise(resolve => server.close(resolve));
    }
  `], { env, cwd, encoding: 'utf8', timeout: 20_000 });
  assert.equal(child.error, undefined, child.error?.message);
  assert.equal(child.status, 0, child.stderr || child.stdout);
  const line = child.stdout.split('\n').find(line => line.startsWith('{"nativeEntry":'));
  assert.ok(line, child.stdout);
  const result = JSON.parse(line);
  assert.equal(result.healthStatus, 200);
  assert.deepEqual(result.health, { status: 'ok', app: 'Mimi Zine', aiConfigured: false });
  assert.equal(result.missingStatus, 404);
  assert.match(result.missingType, /json/);
  assert.equal(result.offlineStatus, 401);
  assert.match(result.offline.error, /token|auth/i);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
test('service worker never intercepts hosted publication, capability, embed or API reads with offline cache', () => {
  const handlers = new Map<string, (event: any) => void>();
  let cacheCalls = 0;
  vm.runInNewContext(source, { self: { location: { origin: 'https://example.com' }, addEventListener: (name: string, fn: any) => handlers.set(name, fn) }, URL,
    caches: { open: () => { cacheCalls++; } } });
  for (const path of ['/z/public-edition', '/s/shr_capability', '/embed/edit/token', '/api/publications/slug']) {
    let intercepted = false;
    handlers.get('fetch')!({ request: { method: 'GET', url: `https://example.com${path}`, mode: 'navigate' }, respondWith: () => { intercepted = true; } });
    assert.equal(intercepted, false, path);
  }
  assert.equal(cacheCalls, 0);
});

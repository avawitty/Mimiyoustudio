import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ensureCryptoRandomUuidPolyfill,
  generateSafeUuid,
  isConstrainedMobileBrowser,
  registerLowMemoryCleanup,
  releaseCanvasMemory,
  triggerLowMemoryCleanup,
} from '../src/utils/mobileRuntime';
import {
  clearVerifiedOverflowMemoryCache,
  getOverflowCacheBudgets,
} from '../src/services/controlledOverflow';
import {
  evictEphemeralLocalStorageCaches,
  runBootStorageHygiene,
} from '../src/services/mediaBlobVault';

function createMemoryStorage(initial: Record<string, string> = {}): Storage {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

test('isConstrainedMobileBrowser detects iOS, iPadOS desktop-mode, Android, and coarse touch devices', () => {
  assert.equal(
    isConstrainedMobileBrowser({
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
      innerWidth: 390,
    }),
    true
  );

  assert.equal(
    isConstrainedMobileBrowser({
      userAgent:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15',
      maxTouchPoints: 5,
      innerWidth: 1024,
    }),
    true
  );

  assert.equal(
    isConstrainedMobileBrowser({
      userAgent:
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
      innerWidth: 412,
    }),
    true
  );

  assert.equal(
    isConstrainedMobileBrowser({
      userAgent:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      maxTouchPoints: 0,
      innerWidth: 1440,
      deviceMemory: 16,
      matchMedia: () => ({ matches: false }),
    }),
    false
  );
});

test('releaseCanvasMemory zeroes canvas dimensions cleanly and ignores nullish inputs', () => {
  const mockCanvas = { width: 2400, height: 1800 };
  releaseCanvasMemory(mockCanvas);
  assert.equal(mockCanvas.width, 0);
  assert.equal(mockCanvas.height, 0);

  assert.doesNotThrow(() => releaseCanvasMemory(null));
  assert.doesNotThrow(() => releaseCanvasMemory(undefined));
});

test('ensureCryptoRandomUuidPolyfill installs valid RFC4122 v4 generator when randomUUID is missing', () => {
  const fakeCrypto: Partial<Crypto> = {};
  const installed = ensureCryptoRandomUuidPolyfill(fakeCrypto);
  assert.equal(installed, true);
  assert.equal(typeof fakeCrypto.randomUUID, 'function');
  const uuid = fakeCrypto.randomUUID!();
  assert.match(
    uuid,
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
  );

  const fallback = generateSafeUuid();
  assert.match(
    fallback,
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
  );
});

test('low-memory cleanup registry invokes and unregisters callbacks safely', () => {
  let called = 0;
  const unsubscribe = registerLowMemoryCleanup(() => {
    called += 1;
    clearVerifiedOverflowMemoryCache();
  });
  triggerLowMemoryCleanup();
  assert.equal(called, 1);
  unsubscribe();
  triggerLowMemoryCleanup();
  assert.equal(called, 1);
});

test('runBootStorageHygiene on mobile evicts ephemeral caches without triggering canvas inline image compression', async () => {
  const storage = createMemoryStorage({
    mimi_neural_cache_v1: 'x'.repeat(2048),
    mimi_user_archive_keep: JSON.stringify({
      title: 'Keep Me',
      img: `data:image/png;base64,${'A'.repeat(120_000)}`,
    }),
  });

  const report = await runBootStorageHygiene({
    storage,
    forceMobile: true,
  });

  assert.ok(report);
  assert.equal(report.compressedImageCount, 0);
  assert.ok(report.evictedCacheKeys.includes('mimi_neural_cache_v1'));
  assert.equal(storage.getItem('mimi_neural_cache_v1'), null);
  assert.ok(storage.getItem('mimi_user_archive_keep'));

  // Direct eviction helper remains idempotent
  const second = evictEphemeralLocalStorageCaches(storage);
  assert.equal(second.evictedKeys.length, 0);
});

test('controlledOverflow exposes bounded cache budgets and CSS eliminates mobile feTurbulence GPU crash triggers', () => {
  const budgets = getOverflowCacheBudgets();
  assert.ok(budgets.maxZineEntries > 0 && budgets.maxZineEntries <= 24);
  assert.ok(budgets.maxZineBytes > 0 && budgets.maxZineBytes <= 24 * 1024 * 1024);

  const cssPath = path.resolve(process.cwd(), 'src/index.css');
  const css = fs.readFileSync(cssPath, 'utf8');
  assert.equal(css.includes('feTurbulence'), false, 'feTurbulence SVG filter should be removed from cards');
  assert.equal(
    css.includes('@import url(\'https://fonts.googleapis.com'),
    false,
    'duplicate render-blocking Google Fonts @import should be removed from index.css'
  );
  assert.ok(
    css.includes('@media (max-width: 767px), (pointer: coarse)'),
    'mobile GPU safety media query should exist in index.css'
  );
});

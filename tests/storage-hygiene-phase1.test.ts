import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  isEphemeralCacheKey,
  evictEphemeralLocalStorageCaches,
} from '../src/services/ephemeralCacheEviction';
import {
  computeBlobSha256Hex,
  formatStorageBytes,
  getLocalStorageUsageSummary,
  isMediaBlobRef,
  reclaimLocalStorageSpace,
  shouldSuppressBrowserStorageNotice,
} from '../src/services/mediaBlobVault';
import { safeStorageSet } from '../src/services/localArchive';
import { optimizeImageBlobForStorage } from '../src/utils/imageNormalization';

class QuotaMemoryStorage implements Storage {
  private map = new Map<string, string>();
  public maxBytes: number;

  constructor(maxBytes = Number.POSITIVE_INFINITY) {
    this.maxBytes = maxBytes;
  }

  get length(): number {
    return this.map.size;
  }

  clear(): void {
    this.map.clear();
  }

  getItem(key: string): string | null {
    return this.map.has(key) ? this.map.get(key)! : null;
  }

  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }

  removeItem(key: string): void {
    this.map.delete(key);
  }

  totalBytes(): number {
    let total = 0;
    for (const [k, v] of this.map.entries()) {
      total += k.length + v.length;
    }
    return total;
  }

  setItem(key: string, value: string): void {
    const existing = this.map.get(key);
    const delta = (existing === undefined ? key.length : 0) + value.length - (existing?.length ?? 0);
    if (this.totalBytes() + delta > this.maxBytes) {
      const err = new Error('QuotaExceededError');
      err.name = 'QuotaExceededError';
      throw err;
    }
    this.map.set(key, value);
  }
}

test('isEphemeralCacheKey identifies strictly regenerable caches and protects all user records', () => {
  assert.equal(isEphemeralCacheKey('mimi_neural_embeddings_v1'), true);
  assert.equal(isEphemeralCacheKey('mimi_scry_cache_recent'), true);
  assert.equal(isEphemeralCacheKey('mimi_og_preview_cache_123'), true);
  assert.equal(isEphemeralCacheKey('mimi_records:history:zine:abc'), true);

  // User data must NEVER be classified as ephemeral
  assert.equal(isEphemeralCacheKey('mimi_local_zines'), false);
  assert.equal(isEphemeralCacheKey('mimi_local_pocket'), false);
  assert.equal(isEphemeralCacheKey('mimi_local_wardrobe'), false);
  assert.equal(isEphemeralCacheKey('mimi_byok_credentials'), false);
  assert.equal(isEphemeralCacheKey('mimi_custom_editorial_presets_v1'), false);
});

test('evictEphemeralLocalStorageCaches clears stale caches while preserving user zines, pocket, wardrobe, and credentials', () => {
  const storage = new QuotaMemoryStorage();
  storage.setItem('mimi_local_zines', JSON.stringify([{ id: 'z1', title: 'Keep Me' }]));
  storage.setItem('mimi_local_pocket', JSON.stringify([{ id: 'p1', label: 'Keep Pocket' }]));
  storage.setItem('mimi_local_wardrobe', JSON.stringify([{ id: 'w1', label: 'Keep Wardrobe' }]));
  storage.setItem('mimi_byok_secret', 'encrypted-key');
  storage.setItem('mimi_neural_embeddings_v1', 'x'.repeat(2048));
  storage.setItem('mimi_records:history:zine:1', 'y'.repeat(1024));
  storage.setItem('mimi_temp_preview_cover', 'z'.repeat(512));

  const result = evictEphemeralLocalStorageCaches(storage);
  assert.equal(result.evictedKeys.length, 3);
  assert.ok(result.freedBytes >= 3584);

  assert.equal(storage.getItem('mimi_neural_embeddings_v1'), null);
  assert.equal(storage.getItem('mimi_records:history:zine:1'), null);
  assert.equal(storage.getItem('mimi_temp_preview_cover'), null);

  // User data intact
  assert.ok(storage.getItem('mimi_local_zines')?.includes('Keep Me'));
  assert.ok(storage.getItem('mimi_local_pocket')?.includes('Keep Pocket'));
  assert.ok(storage.getItem('mimi_local_wardrobe')?.includes('Keep Wardrobe'));
  assert.equal(storage.getItem('mimi_byok_secret'), 'encrypted-key');
});

test('safeStorageSet auto-recovers from QuotaExceededError by evicting ephemeral caches first without deleting user records', () => {
  const originalLocalStorage = globalThis.localStorage;
  const storage = new QuotaMemoryStorage(1600);
  storage.setItem('mimi_local_zines', JSON.stringify([{ id: 'z1', title: 'Existing Zine' }]));
  storage.setItem('mimi_neural_embeddings_v1', 'e'.repeat(1200));

  Object.defineProperty(globalThis, 'localStorage', {
    value: storage,
    configurable: true,
    writable: true,
  });

  try {
    const newPayload = JSON.stringify([
      { id: 'z1', title: 'Existing Zine' },
      { id: 'z2', title: 'Newly Saved Zine', body: 'a'.repeat(500) },
    ]);
    const write = safeStorageSet('mimi_local_zines', newPayload);
    assert.equal(write.ok, true);
    assert.equal(storage.getItem('mimi_neural_embeddings_v1'), null);
    assert.equal(storage.getItem('mimi_local_zines'), newPayload);
  } finally {
    Object.defineProperty(globalThis, 'localStorage', {
      value: originalLocalStorage,
      configurable: true,
      writable: true,
    });
  }
});

test('getLocalStorageUsageSummary & reclaimLocalStorageSpace measure and free ephemeral storage accurately', async () => {
  const storage = new QuotaMemoryStorage();
  const fakeDataImg = `data:image/png;base64,${'A'.repeat(2000)}`;
  storage.setItem('mimi_local_pocket', JSON.stringify([{ id: 'p1', image: fakeDataImg }]));
  storage.setItem('mimi_neural_embeddings_v1', 'v'.repeat(4000));

  const summary = getLocalStorageUsageSummary(storage);
  assert.equal(summary.keyCount, 2);
  assert.equal(summary.inlineMediaCount, 1);
  assert.ok(summary.inlineMediaBytes >= 2000);
  assert.deepEqual(summary.ephemeralCacheKeys, ['mimi_neural_embeddings_v1']);
  assert.ok(summary.ephemeralCacheBytes >= 4000);

  const report = await reclaimLocalStorageSpace({
    storage,
    compressInlineImages: false,
  });
  assert.deepEqual(report.evictedCacheKeys, ['mimi_neural_embeddings_v1']);
  assert.ok(report.freedBytes >= 4000);
  assert.ok(report.afterBytes < report.beforeBytes);
  assert.ok(storage.getItem('mimi_local_pocket')?.includes(fakeDataImg));
});

test('computeBlobSha256Hex deduplicates identical blobs and differentiates distinct content', async () => {
  const blobA1 = new Blob(['mimi-editorial-plate-bytes'], { type: 'image/webp' });
  const blobA2 = new Blob(['mimi-editorial-plate-bytes'], { type: 'image/webp' });
  const blobB = new Blob(['different-editorial-plate'], { type: 'image/webp' });

  const hashA1 = await computeBlobSha256Hex(blobA1);
  const hashA2 = await computeBlobSha256Hex(blobA2);
  const hashB = await computeBlobSha256Hex(blobB);

  assert.equal(hashA1, hashA2);
  assert.notEqual(hashA1, hashB);
  assert.ok(hashA1.length >= 16);
  assert.equal(isMediaBlobRef(`mimi-blob://${hashA1}`), true);
  assert.equal(isMediaBlobRef('https://example.com/image.webp'), false);
  assert.equal(formatStorageBytes(512), '1 KB');
  assert.equal(formatStorageBytes(2 * 1024 * 1024), '2.00 MB');
});

test('optimizeImageBlobForStorage safely skips SVG, GIF, and non-image blobs without throwing', async () => {
  const svgBlob = new Blob(['<svg xmlns="http://www.w3.org/2000/svg"></svg>'], {
    type: 'image/svg+xml',
  });
  const gifBlob = new Blob(['GIF89a'], { type: 'image/gif' });
  const textBlob = new Blob(['hello'], { type: 'text/plain' });

  const svgRes = await optimizeImageBlobForStorage(svgBlob);
  assert.equal(svgRes.compressed, false);
  assert.equal(svgRes.mimeType, 'image/svg+xml');

  const gifRes = await optimizeImageBlobForStorage(gifBlob);
  assert.equal(gifRes.compressed, false);
  assert.equal(gifRes.mimeType, 'image/gif');

  const textRes = await optimizeImageBlobForStorage(textBlob);
  assert.equal(textRes.compressed, false);
});

test('Phase 1 storage hygiene is wired into App.tsx, main.tsx, and firebase.ts', () => {
  const root = process.cwd();
  const appSource = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');
  const mainSource = fs.readFileSync(path.join(root, 'src/main.tsx'), 'utf8');
  const firebaseSource = fs.readFileSync(path.join(root, 'src/services/firebase.ts'), 'utf8');

  assert.match(appSource, /StorageHygieneBanner/);
  assert.match(mainSource, /runBootStorageHygiene/);
  assert.match(firebaseSource, /optimizeImageBlobForStorage/);
});

test('shouldSuppressBrowserStorageNotice suppresses browser storage warnings when cloud/CDN storage is active', () => {
  // Signed-in cloud/CDN users never see the browser-storage-full memo, even at 100% localStorage
  assert.equal(
    shouldSuppressBrowserStorageNotice({
      isCloudBacked: true,
      dismissedThisSession: false,
      postReclaimUsagePct: 100,
    }),
    true
  );

  // Guest sessions that dropped below 92% after silent auto-reclaim also stay silent
  assert.equal(
    shouldSuppressBrowserStorageNotice({
      isCloudBacked: false,
      dismissedThisSession: false,
      postReclaimUsagePct: 85,
    }),
    true
  );

  // Dismissed guest sessions remain quiet for the rest of the session
  assert.equal(
    shouldSuppressBrowserStorageNotice({
      isCloudBacked: false,
      dismissedThisSession: true,
      postReclaimUsagePct: 99,
    }),
    true
  );

  // Only genuinely critical (>= 92%) device-only guest sessions show the fallback notice
  assert.equal(
    shouldSuppressBrowserStorageNotice({
      isCloudBacked: false,
      dismissedThisSession: false,
      postReclaimUsagePct: 95,
    }),
    false
  );
});

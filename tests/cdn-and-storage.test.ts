import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import sharp from 'sharp';
import {
  IMMUTABLE_CDN_CACHE_CONTROL,
  buildAwsSigV4PutRequest,
  clearCdnMediaCache,
  getStorageCdnStatus,
  isAllowedCdnRemoteHost,
  negotiateCdnFormat,
  renderCdnOptimizedMedia,
  resolveR2StorageConfig,
  uploadAssetToR2Cdn,
} from '../src/services/cdnStorageServer';
import {
  buildCdnSrcSet,
  getDirectFallbackMediaUrl,
  resolveCdnMediaUrl,
} from '../src/services/mediaCdn';

describe('Mimi Media CDN, Responsive Image Optimizer & Storage Architecture', () => {
  it('1. Compresses multi-megabyte onboarding PNG into compact WebP with ETag and LRU cache hit', async () => {
    clearCdnMediaCache();
    const assetPath = '/assets/aistudio/IMG_7525_64975a49.png';
    const first = await renderCdnOptimizedMedia({
      src: assetPath,
      width: 960,
      quality: 80,
      format: 'auto',
      acceptHeader: 'image/webp,image/png,*/*;q=0.8',
    });

    assert.equal(first.contentType, 'image/webp');
    assert.equal(first.cacheHit, false);
    assert.ok(first.width <= 960, 'Expected resized width <= 960px');
    assert.ok(
      first.optimizedBytes < first.sourceBytes * 0.2,
      `Expected >80% byte reduction (${first.sourceBytes} -> ${first.optimizedBytes})`
    );
    assert.match(first.etag, /^"mimi-cdn-[a-f0-9]{16}-webp-\d+x\d+"$/);

    const second = await renderCdnOptimizedMedia({
      src: assetPath,
      width: 960,
      quality: 80,
      format: 'auto',
      acceptHeader: 'image/webp,image/png,*/*;q=0.8',
    });
    assert.equal(second.cacheHit, true);
    assert.equal(second.etag, first.etag);
  });

  it('2. Blocks path traversal, non-allowlisted external hosts, and private/loopback URLs', async () => {
    await assert.rejects(
      () => renderCdnOptimizedMedia({ src: '/assets/../package.json', width: 400 }),
      /Unsupported|not found/i
    );

    await assert.rejects(
      () => renderCdnOptimizedMedia({ src: 'https://evil.example.com/payload.png', width: 400 }),
      /not on the Mimi CDN allowlist/i
    );

    await assert.rejects(
      () => renderCdnOptimizedMedia({ src: 'https://127.0.0.1/secret.png', width: 400 }),
      /not on the Mimi CDN allowlist|Private network/i
    );

    assert.equal(isAllowedCdnRemoteHost('firebasestorage.googleapis.com'), true);
    assert.equal(isAllowedCdnRemoteHost('mimiyou.firebasestorage.app'), true);
    assert.equal(isAllowedCdnRemoteHost('cdn.mimi.you'), true);
    assert.equal(
      isAllowedCdnRemoteHost('media.custom.example', {
        MEDIA_CDN_BASE_URL: 'https://media.custom.example',
      } as NodeJS.ProcessEnv),
      true
    );
    assert.equal(isAllowedCdnRemoteHost('localhost'), false);
    assert.equal(negotiateCdnFormat('auto', 'image/avif,image/webp,*/*'), 'avif');
    assert.equal(negotiateCdnFormat('auto', 'image/webp,*/*'), 'webp');
    assert.equal(negotiateCdnFormat('auto', 'text/html'), 'jpeg');
  });

  it('3. Signs AWS SigV4 PUT requests and uploads content-addressed WebP to Cloudflare R2 CDN', async () => {
    const env = {
      R2_BUCKET: 'mimi-cdn-prod',
      R2_ACCESS_KEY_ID: 'AKIA_TEST_KEY',
      R2_SECRET_ACCESS_KEY: 'SUPER_SECRET_TEST_KEY',
      CLOUDFLARE_ACCOUNT_ID: 'cfacc123456',
      MEDIA_CDN_BASE_URL: 'https://cdn.mimi.you',
    } as unknown as NodeJS.ProcessEnv;

    const config = resolveR2StorageConfig(env);
    assert.ok(config);
    assert.equal(config.endpoint, 'https://cfacc123456.r2.cloudflarestorage.com');

    const status = getStorageCdnStatus(env);
    assert.equal(status.provider, 'cloudflare_r2');
    assert.equal(status.r2Configured, true);
    assert.equal(status.cdnBaseUrl, 'https://cdn.mimi.you');

    // Generate a real 120x120 uncompressed PNG buffer to confirm Sharp WebP optimization + R2 upload
    const pngBuf = await sharp({
      create: {
        width: 120,
        height: 120,
        channels: 4,
        background: { r: 20, g: 20, b: 19, alpha: 1 },
      },
    })
      .png({ compressionLevel: 0 })
      .toBuffer();

    const sigPreview = buildAwsSigV4PutRequest({
      config,
      objectKey: 'public/uid_01/publications/sample.webp',
      body: pngBuf,
      contentType: 'image/webp',
      cacheControl: IMMUTABLE_CDN_CACHE_CONTROL,
      now: new Date('2026-12-18T12:00:00.000Z'),
    });
    assert.match(
      sigPreview.headers.Authorization,
      /^AWS4-HMAC-SHA256 Credential=AKIA_TEST_KEY\/20261218\/auto\/s3\/aws4_request, SignedHeaders=cache-control;content-type;host;x-amz-content-sha256;x-amz-date, Signature=[a-f0-9]{64}$/
    );

    let capturedUrl = '';
    let capturedHeaders: Record<string, string> = {};
    const mockFetch = (async (url: string | URL | Request, init?: RequestInit) => {
      capturedUrl = String(url);
      capturedHeaders = (init?.headers as Record<string, string>) || {};
      return new Response(null, { status: 200 });
    }) as typeof fetch;

    const uploaded = await uploadAssetToR2Cdn({
      uid: 'uid_curator_01',
      folder: 'publications',
      scope: 'public',
      bytes: pngBuf,
      contentType: 'image/png',
      config,
      fetchImpl: mockFetch,
    });

    assert.equal(uploaded.provider, 'cloudflare_r2');
    assert.equal(uploaded.contentType, 'image/webp');
    assert.equal(uploaded.optimized, true);
    assert.ok(uploaded.storedBytes < uploaded.originalBytes);
    assert.match(uploaded.objectKey, /^public\/uid_curator_01\/publications\/[a-f0-9]{32}\.webp$/);
    assert.equal(uploaded.cdnUrl, `https://cdn.mimi.you/${uploaded.objectKey}`);
    assert.ok(capturedUrl.startsWith('https://cfacc123456.r2.cloudflarestorage.com/mimi-cdn-prod/'));
    assert.equal(capturedHeaders['Cache-Control'], IMMUTABLE_CDN_CACHE_CONTROL);
  });

  it('4. Resolves responsive client CDN URLs and srcSets while keeping videos, SVGs, and data URLs safe', () => {
    const localImg = '/assets/aistudio/IMG_7525_64975a49.png';
    const resolvedLocal = resolveCdnMediaUrl(localImg, { width: 960, quality: 82 });
    assert.equal(
      resolvedLocal,
      `/api/media/cdn?src=${encodeURIComponent(localImg)}&w=960&q=82&fm=auto`
    );

    const srcSet = buildCdnSrcSet(localImg, [480, 960]);
    assert.ok(srcSet && srcSet.includes('w=480') && srcSet.includes('480w') && srcSet.includes('960w'));

    const firebaseImg =
      'https://firebasestorage.googleapis.com/v0/b/mimiyou.firebasestorage.app/o/public%2Fuid%2Fcovers%2Fabc.webp?alt=media';
    assert.ok(resolveCdnMediaUrl(firebaseImg, { width: 800 }).startsWith('/api/media/cdn?src='));

    // Video, SVG, and data URLs bypass the raster image optimizer
    const videoUrl = '/assets/aistudio/mimi-you-taste-is-infrastructure-extended-cut-02_87d21b0b.mp4';
    assert.equal(resolveCdnMediaUrl(videoUrl), videoUrl);
    assert.equal(
      resolveCdnMediaUrl(videoUrl, { cdnBaseUrl: 'https://cdn.mimi.you' }),
      `https://cdn.mimi.you${videoUrl}`
    );
    assert.equal(resolveCdnMediaUrl('data:image/png;base64,AAA'), 'data:image/png;base64,AAA');
    assert.equal(getDirectFallbackMediaUrl(localImg), localImg);
  });

  it('5. Enforces owner-scoped public storage rules and immutable CDN headers in Vercel & Firebase configs', () => {
    const storageRules = fs.readFileSync(path.resolve(process.cwd(), 'storage.rules'), 'utf8');
    assert.ok(
      storageRules.includes('match /public/{userId}/{allPaths=**}'),
      'storage.rules must scope public writes/deletes to owning userId'
    );
    assert.ok(
      storageRules.includes('allow delete: if isOwner(userId);'),
      'storage.rules must prevent cross-user deletion of public assets'
    );

    const vercelConfig = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), 'vercel.json'), 'utf8')
    );
    const hasImmutableAssetsRoute = (vercelConfig.routes || []).some(
      (r: any) =>
        r.src === '/assets/(.*)' &&
        String(r.headers?.['Cache-Control'] || '').includes('immutable')
    );
    assert.equal(hasImmutableAssetsRoute, true, 'vercel.json must set immutable CDN headers on /assets/*');

    const firebaseConfig = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), 'firebase.json'), 'utf8')
    );
    const hasFirebaseImmutableAssets = (firebaseConfig.hosting?.headers || []).some(
      (h: any) =>
        h.source === '/assets/**' &&
        (h.headers || []).some((hdr: any) => String(hdr.value || '').includes('immutable'))
    );
    assert.equal(hasFirebaseImmutableAssets, true, 'firebase.json must set immutable headers on /assets/**');
  });

  it('6. Derives Mimi Cloudflare R2 S3 endpoint and bucket from R2 Data Catalog URI & warehouse', () => {
    const resolved = resolveR2StorageConfig({
      R2_CATALOG_URI: 'https://catalog.cloudflarestorage.com/4ff2d6db6c70a42dacfb0f2e01702855/mimi',
      R2_WAREHOUSE: '4ff2d6db6c70a42dacfb0f2e01702855_mimi',
      R2_ACCESS_KEY_ID: 'TEST_R2_KEY',
      R2_SECRET_ACCESS_KEY: 'TEST_R2_SECRET',
      MEDIA_CDN_BASE_URL: 'https://cdn.mimi.you',
    });
    assert.ok(resolved);
    assert.equal(resolved!.bucket, 'mimi');
    assert.equal(
      resolved!.endpoint,
      'https://4ff2d6db6c70a42dacfb0f2e01702855.r2.cloudflarestorage.com'
    );
    assert.equal(resolved!.publicBaseUrl, 'https://cdn.mimi.you');
  });
});


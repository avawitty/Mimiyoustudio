import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import crypto from 'node:crypto';
import sharp from 'sharp';
import {
  createPublicationFixtureServer as createMimiServer,
  publishFixture,
} from './publication-fixtures';
import { buildFallbackZine } from '../src/utils/zineLogic';
import {
  clearEditorialShareCardCache,
  loadApprovedCoverBuffer,
} from '../src/services/editorialShareRenderer';
import {
  GLOBAL_FALLBACK_OG_IMAGE,
  resolveEditionShareMetadata,
} from '../src/utils/editorialShareCard';

function extractMeta(html: string, attrName: 'property' | 'name', attrValue: string): string | null {
  const escaped = attrValue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(
    `<meta\\s+${attrName}=["']${escaped}["'][^>]*content=["']([^"']*)["'][^>]*\\/?>`,
    'i'
  );
  const raw = html.match(re)?.[1] ?? null;
  return raw ? raw.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'") : null;
}

async function makeSolidCoverDataUri(
  hex: { r: number; g: number; b: number },
  width = 600,
  height = 800
): Promise<string> {
  const png = await sharp({
    create: {
      width,
      height,
      channels: 4,
      background: { r: hex.r, g: hex.g, b: hex.b, alpha: 1 },
    },
  })
    .png()
    .toBuffer();
  return `data:image/png;base64,${png.toString('base64')}`;
}

test('Editorial Share Cards: resolves distinct OG metadata & renders Portrait 3:4, Landscape 1200x630, and Native Cover PNGs', async (t) => {
  clearEditorialShareCardCache();
  const server = await createMimiServer({ serveFrontend: false });
  t.after(() => new Promise<void>((resolve) => server.close(() => resolve())));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const addr = server.address();
  assert.ok(addr && typeof addr !== 'string');
  const base = `http://127.0.0.1:${addr.port}`;

  // 1. Two different published editions produce two different OG previews
  const [mimiHtmlRes, psycheHtmlRes] = await Promise.all([
    fetch(`${base}/z/mimi-you`),
    fetch(`${base}/z/psyche-and-the-feed`),
  ]);
  assert.equal(mimiHtmlRes.status, 200);
  assert.equal(psycheHtmlRes.status, 200);

  const mimiHtml = await mimiHtmlRes.text();
  const psycheHtml = await psycheHtmlRes.text();

  const mimiOgTitle = extractMeta(mimiHtml, 'property', 'og:title');
  const psycheOgTitle = extractMeta(psycheHtml, 'property', 'og:title');
  const mimiOgDesc = extractMeta(mimiHtml, 'property', 'og:description');
  const psycheOgDesc = extractMeta(psycheHtml, 'property', 'og:description');
  const mimiOgImage = extractMeta(mimiHtml, 'property', 'og:image');
  const psycheOgImage = extractMeta(psycheHtml, 'property', 'og:image');
  const mimiOgUrl = extractMeta(mimiHtml, 'property', 'og:url');
  const mimiOgType = extractMeta(mimiHtml, 'property', 'og:type');
  const mimiTwitterCard = extractMeta(mimiHtml, 'name', 'twitter:card');
  const mimiTwitterImage = extractMeta(mimiHtml, 'name', 'twitter:image');

  assert.match(mimiOgTitle || '', /Mimi::you — Taste Is Infrastructure/i);
  assert.match(psycheOgTitle || '', /Psyche/i);
  assert.notEqual(mimiOgTitle, psycheOgTitle);
  assert.ok(mimiOgDesc && mimiOgDesc.length > 20);
  assert.ok(psycheOgDesc && psycheOgDesc.length > 20);
  assert.equal(mimiOgUrl, 'https://www.mimi.you/z/mimi-you');
  assert.equal(mimiOgType, 'article');
  assert.equal(mimiTwitterCard, 'summary_large_image');
  assert.equal(mimiTwitterImage, mimiOgImage);
  assert.ok(mimiOgImage?.includes('/api/publications/mimi-you/og-image?'));
  assert.ok(psycheOgImage?.includes('/api/publications/psyche-and-the-feed/og-image?'));
  assert.notEqual(mimiOgImage, psycheOgImage);

  // Fetch both rendered editorial 3:4 PNGs and confirm distinct bytes & exact 1200x1600 dimensions
  const [mimiImgRes, psycheImgRes] = await Promise.all([
    fetch(mimiOgImage!),
    fetch(psycheOgImage!),
  ]);
  assert.equal(mimiImgRes.status, 200);
  assert.equal(psycheImgRes.status, 200);
  assert.equal(mimiImgRes.headers.get('content-type'), 'image/png');
  assert.equal(mimiImgRes.headers.get('x-mimi-share-mode'), 'editorial');
  assert.equal(mimiImgRes.headers.get('x-mimi-share-aspect'), 'portrait');
  assert.match(mimiImgRes.headers.get('cache-control') || '', /immutable/i);

  const mimiBuf = Buffer.from(await mimiImgRes.arrayBuffer());
  const psycheBuf = Buffer.from(await psycheImgRes.arrayBuffer());
  const mimiMeta = await sharp(mimiBuf).metadata();
  const psycheMeta = await sharp(psycheBuf).metadata();
  assert.equal(mimiMeta.format, 'png');
  assert.equal(mimiMeta.width, 1200);
  assert.equal(mimiMeta.height, 1600);
  assert.equal(psycheMeta.width, 1200);
  assert.equal(psycheMeta.height, 1600);
  assert.notEqual(
    crypto.createHash('sha256').update(mimiBuf).digest('hex'),
    crypto.createHash('sha256').update(psycheBuf).digest('hex')
  );

  // Second request hits cache & supports ETag 304
  const etag = mimiImgRes.headers.get('etag');
  assert.ok(etag);
  const cachedRes = await fetch(mimiOgImage!, { headers: { 'If-None-Match': etag! } });
  assert.equal(cachedRes.status, 304);

  // 2. Landscape 1200x630 editorial composition
  const landscapeHtml = await (await fetch(`${base}/z/mimi-you?og_aspect=landscape`)).text();
  const landscapeUrl = extractMeta(landscapeHtml, 'property', 'og:image');
  assert.equal(extractMeta(landscapeHtml, 'property', 'og:image:width'), '1200');
  assert.equal(extractMeta(landscapeHtml, 'property', 'og:image:height'), '630');
  const landscapeImgRes = await fetch(landscapeUrl!);
  assert.equal(landscapeImgRes.status, 200);
  const landscapeMeta = await sharp(Buffer.from(await landscapeImgRes.arrayBuffer())).metadata();
  assert.equal(landscapeMeta.width, 1200);
  assert.equal(landscapeMeta.height, 630);

  // 3. Native cover mode preserves original artwork without editorial framing
  const nativeHtml = await (await fetch(`${base}/z/mimi-you?og_mode=native`)).text();
  const nativeUrl = extractMeta(nativeHtml, 'property', 'og:image');
  assert.ok(nativeUrl?.includes('mode=native'));
  const nativeImgRes = await fetch(nativeUrl!);
  assert.equal(nativeImgRes.status, 200);
  assert.equal(nativeImgRes.headers.get('x-mimi-share-mode'), 'native');
  const nativeBuf = Buffer.from(await nativeImgRes.arrayBuffer());
  const nativeMeta = await sharp(nativeBuf).metadata();
  assert.equal(nativeMeta.format, 'png');
  assert.ok((nativeMeta.width || 0) > 200 && (nativeMeta.height || 0) > 200);
  assert.notEqual(
    crypto.createHash('sha256').update(nativeBuf).digest('hex'),
    crypto.createHash('sha256').update(mimiBuf).digest('hex')
  );
});

test('Editorial Share Cards: enforces private/unlisted security, Public Aperture redaction, cover-revision cache busting, and global OG fallback', async (t) => {
  clearEditorialShareCardCache();
  const server = await createMimiServer({ serveFrontend: false });
  t.after(() => new Promise<void>((resolve) => server.close(() => resolve())));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const addr = server.address();
  assert.ok(addr && typeof addr !== 'string');
  const base = `http://127.0.0.1:${addr.port}`;

  const coverRed = await makeSolidCoverDataUri({ r: 143, g: 38, b: 61 }, 600, 800);
  const coverBlue = await makeSolidCoverDataUri({ r: 28, g: 64, b: 122 }, 600, 800);

  // A. Publish a public edition with Cover v1 + private fields that must NEVER leak
  const pubContentV1 = buildFallbackZine('Travertine Acoustic Pavilion', 'Chic', 'avawitty');
  pubContentV1.title = 'Travertine Acoustic Pavilion';
  pubContentV1.coverMediaUrl = coverRed;
  (pubContentV1 as any).privateNotes = 'TOP_SECRET_STUDIO_NOTE_DO_NOT_LEAK';

  const pubV1 = await publishFixture(`${base}/api/publications/publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      zine: {
        id: 'zine_share_rev_01',
        userId: 'user_ava',
        userHandle: 'avawitty',
        authorCredit: 'Ava Witty',
        ownerEmail: 'secret-owner@private.test',
        privateNotes: 'CONFIDENTIAL_PRIVATE_DRAFT_STRING',
        timestamp: Date.now(),
        title: 'Travertine Acoustic Pavilion',
        slug: 'travertine-acoustic-pavilion',
        abstract: 'Sculptural mineral interior study in warm Roman limestone.',
        coverImageUrl: coverRed,
        tone: 'Chic',
        likes: 0,
        isPublic: true,
        content: pubContentV1,
      },
      visibility: 'public',
    }),
  });
  assert.equal(pubV1.status, 200);

  const metaV1 = await (await fetch(`${base}/api/publications/travertine-acoustic-pavilion/share-meta`)).json();
  assert.equal(metaV1.title, 'Travertine Acoustic Pavilion');
  assert.equal(metaV1.creatorAttribution, 'Ava Witty');
  assert.equal(metaV1.hasApprovedCover, true);
  assert.ok(!JSON.stringify(metaV1).includes('TOP_SECRET_STUDIO_NOTE_DO_NOT_LEAK'));
  assert.ok(!JSON.stringify(metaV1).includes('secret-owner@private.test'));

  const imgV1Res = await fetch(metaV1.ogImageUrl);
  assert.equal(imgV1Res.status, 200);
  const imgV1Hash = crypto
    .createHash('sha256')
    .update(Buffer.from(await imgV1Res.arrayBuffer()))
    .digest('hex');

  // Revise cover artwork to Cover v2 -> coverVersion & generated image MUST update
  const pubContentV2 = { ...pubContentV1, coverMediaUrl: coverBlue };
  const pubV2 = await publishFixture(`${base}/api/publications/publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      zine: {
        id: 'zine_share_rev_01',
        userId: 'user_ava',
        userHandle: 'avawitty',
        authorCredit: 'Ava Witty',
        timestamp: Date.now(),
        title: 'Travertine Acoustic Pavilion',
        slug: 'travertine-acoustic-pavilion',
        abstract: 'Sculptural mineral interior study in warm Roman limestone.',
        coverImageUrl: coverBlue,
        tone: 'Chic',
        likes: 0,
        isPublic: true,
        content: pubContentV2,
      },
      visibility: 'public',
    }),
  });
  assert.equal(pubV2.status, 200);

  const metaV2 = await (await fetch(`${base}/api/publications/travertine-acoustic-pavilion/share-meta`)).json();
  assert.notEqual(metaV2.coverVersion, metaV1.coverVersion);
  assert.notEqual(metaV2.ogImageUrl, metaV1.ogImageUrl);

  const imgV2Res = await fetch(metaV2.ogImageUrl);
  assert.equal(imgV2Res.status, 200);
  const imgV2Hash = crypto
    .createHash('sha256')
    .update(Buffer.from(await imgV2Res.arrayBuffer()))
    .digest('hex');
  assert.notEqual(imgV2Hash, imgV1Hash);

  // B. Publish an unlisted edition -> accessible via capability token ONLY, noindex preserved, slug blocked
  const unlistedContent = buildFallbackZine('Secret Glass Archive', 'Cryptic', 'avawitty');
  unlistedContent.title = 'Secret Glass Archive';
  unlistedContent.coverMediaUrl = coverRed;
  const unlistedPub = await publishFixture(`${base}/api/publications/publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      zine: {
        id: 'zine_share_unlisted_02',
        userId: 'user_ava',
        userHandle: 'avawitty',
        timestamp: Date.now(),
        title: 'Secret Glass Archive',
        slug: 'secret-glass-archive',
        coverImageUrl: coverRed,
        tone: 'Cryptic',
        likes: 0,
        isPublic: false,
        content: unlistedContent,
      },
      visibility: 'unlisted',
    }),
  });
  assert.equal(unlistedPub.status, 200);
  const unlistedJson = await unlistedPub.json();
  const shareToken = unlistedJson.publication.shareToken as string;
  assert.ok(shareToken.startsWith('shr_'));

  // Requesting unlisted edition by slug MUST fail closed (404 + noindex, no leakage)
  const slugMetaFail = await fetch(`${base}/api/publications/secret-glass-archive/share-meta`);
  assert.equal(slugMetaFail.status, 404);
  const slugImgFail = await fetch(`${base}/api/publications/secret-glass-archive/og-image`);
  assert.equal(slugImgFail.status, 404);
  const slugHtmlRes = await fetch(`${base}/z/secret-glass-archive`);
  assert.equal(slugHtmlRes.status, 404);
  assert.equal(slugHtmlRes.headers.get('x-robots-tag'), 'noindex, nofollow, noarchive');
  const slugHtml = await slugHtmlRes.text();
  assert.ok(!slugHtml.includes('Secret Glass Archive'));
  assert.equal(extractMeta(slugHtml, 'property', 'og:image'), GLOBAL_FALLBACK_OG_IMAGE);

  // Requesting unlisted edition by valid capability token succeeds with social OG preview AND strict noindex, nofollow, noarchive
  const tokenHtmlRes = await fetch(`${base}/s/${shareToken}`);
  assert.equal(tokenHtmlRes.status, 200);
  assert.equal(tokenHtmlRes.headers.get('x-robots-tag'), 'noindex, nofollow, noarchive');
  const tokenHtml = await tokenHtmlRes.text();
  assert.match(extractMeta(tokenHtml, 'property', 'og:title') || '', /Secret Glass Archive/i);
  assert.equal(extractMeta(tokenHtml, 'name', 'robots'), 'noindex, nofollow, noarchive');
  const tokenOgImg = extractMeta(tokenHtml, 'property', 'og:image');
  assert.ok(tokenOgImg?.includes(`/api/publications/${shareToken}/og-image?`));
  const tokenImgRes = await fetch(tokenOgImg!);
  assert.equal(tokenImgRes.status, 200);
  assert.equal(tokenImgRes.headers.get('x-robots-tag'), 'noindex, nofollow, noarchive');

  // C. Private / unpublished edition never leaks metadata or OG image
  const privateContent = buildFallbackZine('Confidential Diary Draft', 'Minimalist', 'avawitty');
  privateContent.title = 'Confidential Diary Draft';
  privateContent.coverMediaUrl = coverBlue;
  await publishFixture(`${base}/api/publications/publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      zine: {
        id: 'zine_share_private_03',
        userId: 'user_ava',
        userHandle: 'avawitty',
        timestamp: Date.now(),
        title: 'Confidential Diary Draft',
        slug: 'confidential-diary-draft',
        coverImageUrl: coverBlue,
        tone: 'Minimalist',
        likes: 0,
        isPublic: false,
        content: privateContent,
      },
      visibility: 'private',
    }),
  });

  const privMetaRes = await fetch(`${base}/api/publications/confidential-diary-draft/share-meta`);
  assert.equal(privMetaRes.status, 404);
  const privImgRes = await fetch(`${base}/api/publications/confidential-diary-draft/og-image`);
  assert.equal(privImgRes.status, 404);
  const privHtml = await (await fetch(`${base}/z/confidential-diary-draft`)).text();
  assert.ok(!privHtml.includes('Confidential Diary Draft'));
  assert.equal(extractMeta(privHtml, 'property', 'og:image'), GLOBAL_FALLBACK_OG_IMAGE);

  // D. Edition with NO approved cover falls back cleanly to global Mimi OG image
  const noCoverContent = buildFallbackZine('Text Only Monograph', 'Academic', 'avawitty');
  noCoverContent.title = 'Text Only Monograph';
  delete (noCoverContent as any).coverMediaUrl;
  noCoverContent.pages = (noCoverContent.pages || []).map((p: any) => ({
    ...p,
    imageUrl: undefined,
    originalMediaUrl: undefined,
  }));
  const noCoverPub = await publishFixture(`${base}/api/publications/publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      zine: {
        id: 'zine_share_nocover_04',
        userId: 'user_ava',
        userHandle: 'avawitty',
        timestamp: Date.now(),
        title: 'Text Only Monograph',
        slug: 'text-only-monograph',
        tone: 'Academic',
        likes: 0,
        isPublic: true,
        content: noCoverContent,
      },
      visibility: 'public',
    }),
  });
  assert.equal(noCoverPub.status, 200);
  const noCoverHtml = await (await fetch(`${base}/z/text-only-monograph`)).text();
  assert.match(extractMeta(noCoverHtml, 'property', 'og:title') || '', /Text Only Monograph/i);
  assert.equal(extractMeta(noCoverHtml, 'property', 'og:image'), GLOBAL_FALLBACK_OG_IMAGE);

  const noCoverOgImgRes = await fetch(`${base}/api/publications/text-only-monograph/og-image`);
  assert.equal(noCoverOgImgRes.status, 200);
  assert.equal(noCoverOgImgRes.headers.get('x-mimi-share-fallback'), 'no-approved-cover');
  assert.equal(noCoverOgImgRes.headers.get('content-type'), 'image/png');

  // E. Host header injection guard: untrusted X-Forwarded-Host falls back to https://www.mimi.you
  const spoofedHtml = await (
    await fetch(`${base}/z/mimi-you`, {
      headers: { 'X-Forwarded-Host': 'evil-phishing.example' },
    })
  ).text();
  const spoofedOgImage = extractMeta(spoofedHtml, 'property', 'og:image') || '';
  assert.ok(spoofedOgImage.startsWith('https://www.mimi.you/api/publications/mimi-you/og-image'));
  assert.ok(!spoofedOgImage.includes('evil-phishing.example'));

  // F. SSRF & path traversal safeguards in cover loader
  await assert.rejects(async () => {
    await loadApprovedCoverBuffer('https://127.0.0.1/internal-secret.png');
  });
  assert.equal(await loadApprovedCoverBuffer('/assets/../../package.json'), null);

  // G. Direct unit guard: private visibility returns null in resolver
  assert.equal(
    resolveEditionShareMetadata({
      zine: { id: 'z1', title: 'Private', visibility: 'private' } as any,
      publication: { visibility: 'private', slug: 'priv' },
      routeKey: 'priv',
    }),
    null
  );
});

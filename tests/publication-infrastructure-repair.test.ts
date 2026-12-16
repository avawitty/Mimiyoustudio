import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { once } from 'node:events';
import { createMimiServer } from '../server';
import {
  createPublicationFixtureServer,
  publishFixture,
} from './publication-fixtures';
import {
  PublicationStoreError,
  classifyFirestoreErrorCode,
  isNetworkOrTransientFirestoreError,
  getOrCreateStableShareToken,
  isValidShareToken,
  normalizeSharedSlug,
} from '../src/services/sharedPublicationStore';
import { buildFallbackZine } from '../src/utils/zineLogic';

const ROOT = process.cwd();

test('Firestore rules & composite indexes enforce non-existent route lookup, non-enumerable unlisted tokens, and strict indexing bounds', () => {
  const rules = fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8');
  const indexes = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'firestore.indexes.json'), 'utf8')
  );
  const vercel = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));

  // 1. Authenticated publishers can probe non-existent route keys (`resource == null`) so first-time publish/share succeeds
  assert.match(
    rules,
    /resource == null\s*&&\s*isAccountPublisher\(\)\s*&&\s*\(isValidSlug\(routeKey\)\s*\|\|\s*isValidShareTokenKey\(routeKey\)\)/,
    'shared_publications allow get must permit authenticated publishers to check non-existent valid route keys'
  );

  // 2. Unlisted tokens are NEVER enumerable via `allow list`
  const sharedPubMatch = rules.match(/match \/shared_publications\/\{routeKey\}\s*\{[\s\S]*?match \/chunks\/\{chunkId\}/);
  assert.ok(sharedPubMatch, 'match /shared_publications/{routeKey} block must exist');
  const sharedPubHeader = sharedPubMatch[0];
  assert.match(
    sharedPubHeader,
    /allow list: if \(\s*resource\.data\.status == 'published'\s*&&\s*resource\.data\.visibility == 'public'\s*&&\s*resource\.data\.routeKind == 'slug'\s*\)/
  );
  assert.doesNotMatch(
    sharedPubHeader,
    /allow list:[\s\S]*?visibility == 'unlisted'[\s\S]*?allow create:/,
    'allow list must NEVER expose unlisted circulation tokens publicly'
  );

  // 3. allowSearchIndexing is strictly forbidden on non-public records in Firestore rules
  assert.match(
    rules,
    /\(data\.visibility == 'public' && data\.status == 'published'\)/
  );

  // 4. Composite indexes exist for Proscenium feed & owner route revocation
  const sharedIndexes = (indexes.indexes || []).filter(
    (idx: any) => idx.collectionGroup === 'shared_publications'
  );
  assert.ok(sharedIndexes.length >= 3, 'expected at least 3 composite indexes for shared_publications');
  assert.ok(
    sharedIndexes.some((idx: any) =>
      JSON.stringify(idx.fields.map((f: any) => `${f.fieldPath}:${f.order}`)) ===
      JSON.stringify(['status:ASCENDING', 'visibility:ASCENDING', 'routeKind:ASCENDING', 'publishedAtMs:DESCENDING'])
    ),
    'Proscenium public feed composite index must exist'
  );
  assert.ok(
    sharedIndexes.some((idx: any) =>
      JSON.stringify(idx.fields.map((f: any) => `${f.fieldPath}:${f.order}`)) ===
      JSON.stringify(['ownerId:ASCENDING', 'zineId:ASCENDING'])
    ),
    'Owner zineId revocation composite index must exist'
  );

  // 5. Vercel routes /sitemap.xml, /sitemap-N.xml, and /robots.txt to /api/server BEFORE filesystem handling
  const routes: Array<{ src?: string; dest?: string; handle?: string }> = vercel.routes || [];
  const fsIdx = routes.findIndex((r) => r.handle === 'filesystem');
  const sitemapIdx = routes.findIndex((r) => r.src === '/sitemap\\.xml' && r.dest === '/api/server');
  const pagedSitemapIdx = routes.findIndex((r) => r.src === '/sitemap-[0-9]+\\.xml' && r.dest === '/api/server');
  const robotsIdx = routes.findIndex((r) => r.src === '/robots\\.txt' && r.dest === '/api/server');
  assert.ok(fsIdx > 0, 'filesystem handler must exist in vercel.json');
  assert.ok(sitemapIdx >= 0 && sitemapIdx < fsIdx, '/sitemap.xml must route to /api/server before filesystem');
  assert.ok(pagedSitemapIdx >= 0 && pagedSitemapIdx < fsIdx, '/sitemap-[0-9]+.xml must route to /api/server before filesystem');
  assert.ok(robotsIdx >= 0 && robotsIdx < fsIdx, '/robots.txt must route to /api/server before filesystem');
});

test('sharedPublicationStore distinguishes permission, transient network, and conflict errors cleanly', () => {
  assert.equal(classifyFirestoreErrorCode({ code: 'firestore/permission-denied' }), 'permission-denied');
  assert.equal(classifyFirestoreErrorCode({ code: 'unavailable' }), 'unavailable');
  assert.equal(isNetworkOrTransientFirestoreError({ code: 'unavailable' }), true);
  assert.equal(isNetworkOrTransientFirestoreError({ code: 'deadline-exceeded' }), true);
  assert.equal(isNetworkOrTransientFirestoreError({ code: 'permission-denied' }), false);

  const conflictErr = new PublicationStoreError('SLUG_CONFLICT', 'Slug already used by another edition.');
  assert.equal(conflictErr.code, 'SLUG_CONFLICT');
  assert.equal(conflictErr.name, 'PublicationStoreError');

  const permErr = new PublicationStoreError('PERMISSION_DENIED', 'Rules denied request.', {
    firestoreCode: 'permission-denied',
  });
  assert.equal(permErr.code, 'PERMISSION_DENIED');
  assert.equal(permErr.firestoreCode, 'permission-denied');

  // Token stability, rotation, and slug normalization
  const t1 = getOrCreateStableShareToken('zine_infra_01');
  assert.equal(isValidShareToken(t1), true);
  assert.equal(getOrCreateStableShareToken('zine_infra_01', t1, false), t1);
  const t2 = getOrCreateStableShareToken('zine_infra_01', t1, true);
  assert.equal(isValidShareToken(t2), true);
  assert.notEqual(t1, t2);
  assert.match(normalizeSharedSlug('The Architecture of Desire', 'zine_infra_01'), /^the-architecture-of-desire/);
});

test('Public /z/:slug serves SSR semantic editorial HTML, JSON-LD, canonical, and XSS escaping; Unlisted /s/:token serves OG preview with strict noindex; Revoked returns 404', async (t) => {
  const server = await createPublicationFixtureServer({ serveFrontend: false });
  t.after(() => new Promise<void>((resolve) => server.close(() => resolve())));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const addr = server.address();
  assert.ok(addr && typeof addr !== 'string');
  const base = `http://127.0.0.1:${addr.port}`;

  // 1. Publish a public Proscenium edition including XSS characters to verify strict escaping
  const pubContent = buildFallbackZine('The Architecture of Desire', 'Editorial', 'avawitty');
  pubContent.title = 'The Architecture of Desire <script>alert("xss")</script>';
  pubContent.oracular_mirror = 'Spatial longing rendered in stone, light, and editorial print.';
  pubContent.expanded_reflection = 'An extended architectural essay on quiet monuments.';
  pubContent.pages = [
    {
      pageNumber: 1,
      layoutType: 'editorial-spread',
      headline: 'Plate I — Travertine Thresholds',
      bodyCopy: 'Sunlight cuts across honed stone corridors at dawn.',
      imageUrl: 'https://firebasestorage.googleapis.com/v0/b/mimiyou.firebasestorage.app/o/plate1.jpg',
    } as any,
  ];

  const pubRes = await publishFixture(`${base}/api/publications/publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      zine: {
        id: 'zine_arch_desire_01',
        userId: 'user_ava',
        userHandle: 'avawitty',
        authorCredit: 'Ava Witty',
        timestamp: Date.now(),
        title: pubContent.title,
        subtitle: 'A monograph on spatial restraint',
        slug: 'the-architecture-of-desire',
        abstract: 'Spatial longing rendered in stone, light, and editorial print.',
        tone: 'Editorial',
        likes: 0,
        isPublic: true,
        content: pubContent,
      },
      visibility: 'public',
    }),
  });
  assert.equal(pubRes.status, 200);

  const zRes = await fetch(`${base}/z/the-architecture-of-desire`);
  assert.equal(zRes.status, 200);
  assert.equal(zRes.headers.get('x-robots-tag'), 'index, follow, max-image-preview:large');
  const zHtml = await zRes.text();

  // Head metadata & JSON-LD checks
  assert.match(zHtml, /<meta name="robots" content="index, follow, max-image-preview:large" \/>/);
  assert.match(zHtml, /<link rel="canonical" href="https:\/\/www\.mimi\.you\/z\/the-architecture-of-desire" \/>/);
  assert.match(zHtml, /<script id="mimi-publication-schema" type="application\/ld\+json">/);
  const schemaMatch = zHtml.match(/<script id="mimi-publication-schema" type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(schemaMatch, 'JSON-LD script must exist in /z/:slug head');
  const parsedSchema = JSON.parse(schemaMatch[1]);
  assert.ok(parsedSchema['@graph'].some((n: any) => n['@type'] === 'PublicationIssue'));
  assert.ok(parsedSchema['@graph'].some((n: any) => n['@type'] === 'BreadcrumbList'));

  // Server-rendered semantic editorial HTML body inside #root
  assert.match(zHtml, /<main data-mimi-ssr-edition="true" data-mimi-slug="the-architecture-of-desire">/);
  assert.match(zHtml, /<h1 itemprop="headline">The Architecture of Desire &lt;script&gt;alert\("xss"\)&lt;\/script&gt;<\/h1>/);
  assert.match(zHtml, /Spatial longing rendered in stone, light, and editorial print\./);
  assert.match(zHtml, /Sunlight cuts across honed stone corridors at dawn\./);
  assert.match(zHtml, /href="\/explore"/);
  assert.equal(zHtml.includes('<script>alert("xss")</script>'), false, 'Raw script tags must NEVER appear unescaped');

  // 2. Publish an unlisted edition -> /s/:token returns 200 with OG tags, SSR semantic HTML, privacy-safe JSON-LD, and strict noindex/nofollow/noarchive
  const unlistedContent = buildFallbackZine('Studio Lookbook Preview', 'Chic', 'avawitty');
  const unlistedPub = await publishFixture(`${base}/api/publications/publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      zine: {
        id: 'zine_unlisted_lookbook_02',
        userId: 'user_ava',
        userHandle: 'avawitty',
        timestamp: Date.now(),
        title: 'Studio Lookbook Preview',
        slug: 'studio-lookbook-preview',
        tone: 'Chic',
        likes: 0,
        isPublic: false,
        content: unlistedContent,
      },
      visibility: 'unlisted',
    }),
  });
  assert.equal(unlistedPub.status, 200);
  const { publication: unlistedRecord } = await unlistedPub.json();
  const token = unlistedRecord.shareToken as string;
  assert.ok(token.startsWith('shr_'));

  const sRes = await fetch(`${base}/s/${token}`);
  assert.equal(sRes.status, 200);
  assert.equal(sRes.headers.get('x-robots-tag'), 'noindex, nofollow, noarchive');
  const sHtml = await sRes.text();
  assert.match(sHtml, /<meta property="og:title" content="Studio Lookbook Preview — Mimi::you" \/>/);
  assert.match(sHtml, /<meta name="robots" content="noindex, nofollow, noarchive" \/>/);
  assert.match(sHtml, /<main data-mimi-ssr-edition="true" data-mimi-slug="shr_/);
  assert.match(sHtml, /<h1 itemprop="headline">Studio Lookbook Preview<\/h1>/);
  const sSchemaMatch = sHtml.match(/<script id="mimi-publication-schema" type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(sSchemaMatch, 'Authorized /s/:token should include privacy-safe edition JSON-LD');
  const parsedUnlistedSchema = JSON.parse(sSchemaMatch[1]);
  const unlistedIssueNode = parsedUnlistedSchema['@graph'].find((n: any) => n['@type'] === 'PublicationIssue');
  assert.ok(unlistedIssueNode);
  assert.equal(unlistedIssueNode.headline, 'Studio Lookbook Preview');
  assert.ok(String(unlistedIssueNode.url).includes(`/s/${token}`));
  assert.equal(parsedUnlistedSchema['@graph'].some((n: any) => n['@type'] === 'Periodical'), false);
  assert.equal(sHtml.includes('rel="canonical"'), false);

  // Semantic JSON-LD API endpoint rejects unlisted tokens with 403 + noindex
  const unlistedJsonLdRes = await fetch(`${base}/api/publications/${token}/semantic.jsonld`);
  assert.equal(unlistedJsonLdRes.status, 403);
  assert.equal(unlistedJsonLdRes.headers.get('x-robots-tag'), 'noindex, nofollow, noarchive');

  // 3. Revoke back to private -> both /z/ and /s/ immediately return 404 + noindex, nofollow, noarchive
  const revokeRes = await publishFixture(`${base}/api/publications/publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      zine: {
        id: 'zine_unlisted_lookbook_02',
        userId: 'user_ava',
        userHandle: 'avawitty',
        timestamp: Date.now(),
        title: 'Studio Lookbook Preview',
        slug: 'studio-lookbook-preview',
        tone: 'Chic',
        likes: 0,
        isPublic: false,
        content: unlistedContent,
      },
      visibility: 'private',
    }),
  });
  assert.equal(revokeRes.status, 200);

  const revokedSRes = await fetch(`${base}/s/${token}`);
  assert.equal(revokedSRes.status, 404);
  assert.equal(revokedSRes.headers.get('x-robots-tag'), 'noindex, nofollow, noarchive');
  const revokedSHtml = await revokedSRes.text();
  assert.match(revokedSHtml, /<meta name="robots" content="noindex, nofollow, noarchive" \/>/);

  const missingZRes = await fetch(`${base}/z/non-existent-edition-slug-404`);
  assert.equal(missingZRes.status, 404);
  assert.equal(missingZRes.headers.get('x-robots-tag'), 'noindex, nofollow, noarchive');
});

test('Dynamic /sitemap.xml, /robots.txt, outage fallback cache, and sitemap index pagination strictly exclude /s/ unlisted links', async (t) => {
  let shouldFailFirestore = false;
  const mockRows = [
    {
      zineId: 'z_pub_1',
      routeKey: 'live-proscenium-folio',
      routeKind: 'slug' as const,
      visibility: 'public' as const,
      status: 'published',
      title: 'Live Proscenium Folio',
      coverImageUrl: 'https://firebasestorage.googleapis.com/v0/b/mimiyou.firebasestorage.app/o/cover1.jpg',
      updatedIso: '2026-12-10T10:00:00.000Z',
    },
    {
      zineId: 'z_unlisted_leak_attempt',
      routeKey: 'shr_secretunlistedtoken1234567890123456',
      routeKind: 'token' as const,
      visibility: 'unlisted' as const,
      status: 'published',
      title: 'Secret Unlisted Work',
      coverImageUrl: '',
      updatedIso: '2026-12-10T10:00:00.000Z',
    },
    {
      zineId: 'z_revoked_attempt',
      routeKey: 'revoked-public-folio',
      routeKind: 'slug' as const,
      visibility: 'public' as const,
      status: 'revoked',
      title: 'Revoked Folio',
      coverImageUrl: '',
      updatedIso: '2026-12-10T10:00:00.000Z',
    },
  ];

  const server = await createMimiServer({
    serveFrontend: false,
    sitemapPublicFetcher: async () => {
      if (shouldFailFirestore) {
        throw new Error('Simulated Firestore REST outage');
      }
      return mockRows;
    },
  });
  t.after(() => new Promise<void>((resolve) => server.close(() => resolve())));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const addr = server.address();
  assert.ok(addr && typeof addr !== 'string');
  const base = `http://127.0.0.1:${addr.port}`;

  // 1. /robots.txt omits Allow: /s/ and points to sitemap.xml
  const robotsRes = await fetch(`${base}/robots.txt`);
  assert.equal(robotsRes.status, 200);
  const robotsText = await robotsRes.text();
  assert.match(robotsText, /Allow: \//);
  assert.match(robotsText, /Disallow: \/api\//);
  assert.doesNotMatch(robotsText, /Allow: \/s\//);
  assert.match(robotsText, /Sitemap: .*\/sitemap\.xml/);

  // 2. /sitemap.xml includes all 14 static marketing routes + foundational editions + live public /z/ edition
  const sitemapRes = await fetch(`${base}/sitemap.xml`);
  assert.equal(sitemapRes.status, 200);
  assert.match(sitemapRes.headers.get('content-type') || '', /application\/xml/);
  const xml = await sitemapRes.text();
  assert.ok(xml.includes('/ai-zine-maker'), 'must include static marketing routes');
  assert.ok(xml.includes('/explore'), 'must include /explore');
  assert.ok(xml.includes('/z/mimi-you'), 'must include foundational public editions');
  assert.ok(xml.includes('/z/live-proscenium-folio'), 'must include live Firestore public edition');
  assert.ok(xml.includes('<lastmod>2026-12-10T10:00:00.000Z</lastmod>'), 'must include lastmod');
  assert.equal(xml.includes('/s/'), false, 'sitemap must NEVER contain /s/ unlisted links');
  assert.equal(xml.includes('revoked-public-folio'), false, 'sitemap must NEVER contain revoked editions');

  // 3. Outage resilience: transient Firestore failure preserves last-known-good cached live public entries
  shouldFailFirestore = true;
  const fallbackRes = await fetch(`${base}/sitemap.xml`);
  assert.equal(fallbackRes.status, 200);
  const fallbackXml = await fallbackRes.text();
  assert.ok(fallbackXml.includes('/z/live-proscenium-folio'), 'outage fallback must preserve cached public editions');
  assert.equal(fallbackXml.includes('/s/'), false);

  // 4. Sitemap pagination (<sitemapindex> -> /sitemap-1.xml, /sitemap-2.xml, 404 on out-of-range)
  const pagedServer = await createMimiServer({
    serveFrontend: false,
    sitemapMaxUrlsPerFile: 5,
    sitemapPublicFetcher: async () => [mockRows[0]],
  });
  t.after(() => new Promise<void>((resolve) => pagedServer.close(() => resolve())));
  pagedServer.listen(0, '127.0.0.1');
  await once(pagedServer, 'listening');
  const pagedAddr = pagedServer.address();
  assert.ok(pagedAddr && typeof pagedAddr !== 'string');
  const pagedBase = `http://127.0.0.1:${pagedAddr.port}`;

  const indexRes = await fetch(`${pagedBase}/sitemap.xml`);
  assert.equal(indexRes.status, 200);
  const indexXml = await indexRes.text();
  assert.match(indexXml, /<sitemapindex/);
  assert.match(indexXml, /\/sitemap-1\.xml/);
  assert.match(indexXml, /\/sitemap-2\.xml/);

  const page1Res = await fetch(`${pagedBase}/sitemap-1.xml`);
  assert.equal(page1Res.status, 200);
  const page1Xml = await page1Res.text();
  assert.match(page1Xml, /<urlset/);
  assert.equal((page1Xml.match(/<url>/g) || []).length, 5);

  const oobRes = await fetch(`${pagedBase}/sitemap-999.xml`);
  assert.equal(oobRes.status, 404);
});

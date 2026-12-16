import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getOrCreateStableShareToken,
  isValidShareToken,
  normalizeSharedSlug,
} from '../src/services/sharedPublicationStore';
import { createMimiServer } from '../server';
import { projectPublicAperture } from '../src/utils/publicAperture';

test('unlisted share tokens are high-entropy, stable across calls, and reject predictable IDs', () => {
  assert.equal(isValidShareToken('shr_zine_123'), false);
  assert.equal(isValidShareToken('shr_short'), false);
  assert.equal(isValidShareToken('not_a_token'), false);

  const tokenA = getOrCreateStableShareToken('zine_stability_01');
  assert.equal(isValidShareToken(tokenA), true);
  assert.match(tokenA, /^shr_[A-Za-z0-9_-]{32,96}$/);

  // Passing a valid existing token preserves it without rotating
  const kept = getOrCreateStableShareToken('zine_stability_01', tokenA, false);
  assert.equal(kept, tokenA);

  // Explicit rotation issues a fresh distinct token
  const rotated = getOrCreateStableShareToken('zine_stability_01', tokenA, true);
  assert.equal(isValidShareToken(rotated), true);
  assert.notEqual(rotated, tokenA);
});

test('normalizeSharedSlug produces Firestore-valid canonical slugs', () => {
  const slug = normalizeSharedSlug('The Quiet Travertine Monograph!', 'zine_99');
  assert.match(slug, /^[a-z0-9][a-z0-9-]{1,95}$/);
  assert.ok(slug.startsWith('the-quiet-travertine-monograph'));
  assert.match(normalizeSharedSlug('!!!', 'zine_abc12345'), /^[a-z0-9][a-z0-9-]{1,95}$/);
});

test('server resolves live unlisted /s/:token and public /z/:slug via Firestore REST fallback and respects Cloud Run origins', async (t) => {
  const originalFetch = globalThis.fetch;
  const unlistedToken = getOrCreateStableShareToken('zine_cloud_rest_test');
  const publicSlug = 'proscenium-live-monograph';

  const sampleZine = projectPublicAperture(
    {
      id: 'zine_cloud_rest_test',
      userId: 'curator_01',
      userHandle: 'ava_atelier',
      title: 'Proscenium Live Monograph',
      subtitle: 'Notes on permanent unlisted sharing',
      tone: 'Academic',
      slug: publicSlug,
      timestamp: Date.now(),
      likes: 0,
      visibility: 'public',
      isPublic: true,
      coverImageUrl: 'https://firebasestorage.googleapis.com/v0/b/mimiyou.firebasestorage.app/o/sample.jpg',
      privateNotes: 'NEVER_EXPOSED_IN_PUBLIC_PROJECTION',
      content: {
        title: 'Proscenium Live Monograph',
        oracular_mirror: 'Every edition travels cleanly across devices.',
        expanded_reflection: 'Full archival notes.',
        pages: [
          {
            pageNumber: 1,
            headline: 'Plate I',
            bodyCopy: 'Limestone light across the gallery.',
            layoutType: 'editorial_full',
          },
        ],
        voiceoverScript: '',
        ambientDirection: '',
      },
    } as any,
    { visibility: 'public' }
  ).zine;

  const mockFirestoreDocs: Record<string, any> = {
    [publicSlug]: {
      fields: {
        routeKey: { stringValue: publicSlug },
        routeKind: { stringValue: 'slug' },
        zineId: { stringValue: 'zine_cloud_rest_test' },
        ownerId: { stringValue: 'curator_01' },
        authorHandle: { stringValue: 'ava_atelier' },
        slug: { stringValue: publicSlug },
        visibility: { stringValue: 'public' },
        status: { stringValue: 'published' },
        title: { stringValue: 'Proscenium Live Monograph' },
        subtitle: { stringValue: 'Notes on permanent unlisted sharing' },
        tone: { stringValue: 'Academic' },
        coverImageUrl: { stringValue: 'https://firebasestorage.googleapis.com/v0/b/mimiyou.firebasestorage.app/o/sample.jpg' },
        allowComments: { booleanValue: true },
        allowDownloadPdf: { booleanValue: true },
        allowEmbed: { booleanValue: true },
        version: { integerValue: '2' },
        publishedAtMs: { integerValue: String(Date.now()) },
        payloadJson: { stringValue: JSON.stringify(sampleZine) },
      },
    },
    [unlistedToken]: {
      fields: {
        routeKey: { stringValue: unlistedToken },
        routeKind: { stringValue: 'token' },
        zineId: { stringValue: 'zine_cloud_rest_test' },
        ownerId: { stringValue: 'curator_01' },
        authorHandle: { stringValue: 'ava_atelier' },
        slug: { stringValue: publicSlug },
        visibility: { stringValue: 'unlisted' },
        status: { stringValue: 'published' },
        title: { stringValue: 'Proscenium Live Monograph' },
        subtitle: { stringValue: 'Notes on permanent unlisted sharing' },
        tone: { stringValue: 'Academic' },
        coverImageUrl: { stringValue: '' },
        allowComments: { booleanValue: true },
        allowDownloadPdf: { booleanValue: true },
        allowEmbed: { booleanValue: true },
        version: { integerValue: '2' },
        publishedAtMs: { integerValue: String(Date.now()) },
        payloadJson: { stringValue: JSON.stringify({ ...sampleZine, visibility: 'unlisted', isPublic: false }) },
      },
    },
    'revoked-edition': {
      fields: {
        routeKey: { stringValue: 'revoked-edition' },
        routeKind: { stringValue: 'slug' },
        zineId: { stringValue: 'zine_revoked' },
        ownerId: { stringValue: 'curator_01' },
        authorHandle: { stringValue: 'ava_atelier' },
        slug: { stringValue: 'revoked-edition' },
        visibility: { stringValue: 'private' },
        status: { stringValue: 'revoked' },
        title: { stringValue: 'Revoked Draft' },
        subtitle: { stringValue: '' },
        tone: { stringValue: 'Academic' },
        coverImageUrl: { stringValue: '' },
        allowComments: { booleanValue: false },
        allowDownloadPdf: { booleanValue: false },
        allowEmbed: { booleanValue: false },
        version: { integerValue: '3' },
        publishedAtMs: { integerValue: String(Date.now()) },
        payloadJson: { stringValue: JSON.stringify(sampleZine) },
      },
    },
  };

  let fetchedFirestoreKeys: string[] = [];
  globalThis.fetch = (async (input: any, init?: any) => {
    const url = typeof input === 'string' ? input : input?.url || '';
    if (url.startsWith('https://firestore.googleapis.com/v1/')) {
      const key = decodeURIComponent(url.split('/shared_publications/')[1] || '');
      fetchedFirestoreKeys.push(key);
      const doc = mockFirestoreDocs[key];
      if (!doc) {
        return new Response(JSON.stringify({ error: { code: 404 } }), { status: 404 });
      }
      return new Response(JSON.stringify(doc), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return originalFetch(input, init);
  }) as typeof fetch;

  t.after(() => {
    globalThis.fetch = originalFetch;
  });

  const server = await createMimiServer({ serveFrontend: false });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise<void>((resolve) => server.close(() => resolve())));

  const address = server.address() as { port: number };
  const base = `http://127.0.0.1:${address.port}`;

  // 1. Unlisted capability token resolves via /api/publications/:token without cookies
  const unlistedRes = await fetch(`${base}/api/publications/${unlistedToken}`);
  assert.equal(unlistedRes.status, 200);
  const unlistedBody = await unlistedRes.json();
  assert.equal(unlistedBody.publication.visibility, 'unlisted');
  assert.equal(unlistedBody.publication.livePath, `/s/${unlistedToken}`);
  assert.equal(unlistedBody.zine.title, 'Proscenium Live Monograph');
  assert.equal(JSON.stringify(unlistedBody).includes('NEVER_EXPOSED'), false);

  // 2. Live unlisted HTML route serves SSR semantic HTML, OG previews, and privacy-safe JSON-LD while strictly blocking search indexing (noindex, nofollow, noarchive)
  const unlistedHtmlRes = await fetch(`${base}/s/${unlistedToken}`, {
    headers: { 'x-forwarded-host': 'ais-pre-sample.us-east1.run.app', 'x-forwarded-proto': 'https' },
  });
  assert.equal(unlistedHtmlRes.status, 200);
  assert.equal(unlistedHtmlRes.headers.get('x-robots-tag'), 'noindex, nofollow, noarchive');
  const unlistedHtml = await unlistedHtmlRes.text();
  assert.ok(unlistedHtml.includes('Proscenium Live Monograph'));
  assert.ok(unlistedHtml.includes('content="noindex, nofollow, noarchive"'));
  assert.equal(unlistedHtml.includes('NEVER_EXPOSED'), false);
  assert.match(unlistedHtml, /<article itemscope itemtype="https:\/\/schema\.org\/Article" data-mimi-visibility="unlisted">/);
  const schemaMatch = unlistedHtml.match(/<script id="mimi-publication-schema" type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(schemaMatch, 'Authorized /s/:token route should emit privacy-safe JSON-LD');
  const parsedSchema = JSON.parse(schemaMatch[1]);
  assert.ok(parsedSchema['@graph'].some((n: any) => n['@type'] === 'PublicationIssue' && n.headline === 'Proscenium Live Monograph'));
  assert.equal(parsedSchema['@graph'].some((n: any) => n['@type'] === 'Periodical'), false);

  // 3. Public Proscenium slug resolves via /api/publications/:slug and /share-meta with Cloud Run preview host
  const publicRes = await fetch(`${base}/api/publications/${publicSlug}`);
  assert.equal(publicRes.status, 200);
  const publicBody = await publicRes.json();
  assert.equal(publicBody.publication.visibility, 'public');
  assert.equal(publicBody.publication.livePath, `/z/${publicSlug}`);

  const shareMetaRes = await fetch(`${base}/api/publications/${publicSlug}/share-meta`, {
    headers: { 'x-forwarded-host': 'ais-pre-sample.us-east1.run.app', 'x-forwarded-proto': 'https' },
  });
  assert.equal(shareMetaRes.status, 200);
  const shareMeta = await shareMetaRes.json();
  assert.ok(String(shareMeta.ogImageUrl).startsWith('https://ais-pre-sample.us-east1.run.app/'));

  // 4. Revoked/private document is strictly denied (404 + noindex, nofollow, noarchive takedown on /s/ HTML)
  const revokedRes = await fetch(`${base}/api/publications/revoked-edition`);
  assert.equal(revokedRes.status, 404);
  const revokedHtmlRes = await fetch(`${base}/s/shr_revokedtakedowntoken1234567890`);
  assert.equal(revokedHtmlRes.status, 404);
  assert.equal(revokedHtmlRes.headers.get('x-robots-tag'), 'noindex, nofollow, noarchive');

  // 5. Path traversal / malformed route keys never reach Firestore REST
  fetchedFirestoreKeys = [];
  const traversalRes = await fetch(`${base}/api/publications/..%2Fusers%2Fsecret`);
  assert.equal(traversalRes.status, 404);
  assert.equal(fetchedFirestoreKeys.length, 0);
});

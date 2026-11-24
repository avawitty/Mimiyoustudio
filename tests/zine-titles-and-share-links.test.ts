import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  resolveEditorialTitleStyle,
  splitEditorialDisplayTitle,
  EDITORIAL_TITLE_STYLE_OPTIONS,
} from '../src/components/EditorialZineMasthead';
import {
  resolvePublishedZineBySlugOrToken,
  saveZineLocally,
  saveZinePublication,
  buildZineSlug,
} from '../src/services/localArchive';
import { projectPublicAperture } from '../src/utils/publicAperture';
import { PublicationStatus, ZineMetadata } from '../src/types';
import { createPublicationFixtureServer as createMimiServer, publishFixture } from './publication-fixtures';

function makeLocalStorageMock() {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
    removeItem(key: string) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
  };
}

function makeSampleZine(overrides: Partial<ZineMetadata> = {}): ZineMetadata {
  return {
    id: 'zine_velvet_gag_01',
    userId: 'uid_firebase_creator_99',
    userHandle: 'subject_04a1',
    title: 'The Velvet Gag',
    subtitle: 'Notes on quiet performance',
    tone: 'Cryptic',
    timestamp: Date.now(),
    likes: 0,
    visibility: 'private',
    publicationStatus: PublicationStatus.PRIVATE,
    isPublic: false,
    content: {
      title: 'The Velvet Gag',
      editorialTitleStyle: 'avant-garde',
      tombstone: {
        title: 'The Velvet Gag',
        temporal_range: 'Autumn 2026',
        materials: 'Editorial Monograph',
        source: 'Studio Session',
        accession_note: 'ISSUE 09',
      },
      oracular_mirror: 'The audience is always in the room, even when the room appears empty.',
      expanded_reflection: 'A study of silence as staging.',
      pages: [
        {
          pageNumber: 1,
          layoutType: 'cover',
          headline: 'The Velvet Gag',
          bodyCopy: 'Opening plate.',
          imagePrompt: 'Minimal velvet curtain in dim room',
        },
      ],
      voiceoverScript: 'Opening transmission.',
      ambientDirection: 'Warm room tone',
    },
    ...overrides,
  };
}

test('EditorialZineMasthead resolves styles deterministically and splits leading articles', () => {
  assert.equal(EDITORIAL_TITLE_STYLE_OPTIONS.length, 4);
  assert.equal(resolveEditorialTitleStyle(undefined, 'Cryptic'), 'avant-garde');
  assert.equal(resolveEditorialTitleStyle(undefined, 'Academic'), 'broadsheet');
  assert.equal(resolveEditorialTitleStyle(undefined, '2014-Tumblr'), 'poster');
  assert.equal(resolveEditorialTitleStyle(undefined, 'Romantic'), 'masthead');
  assert.equal(resolveEditorialTitleStyle('broadsheet', 'Cryptic'), 'broadsheet');

  const split = splitEditorialDisplayTitle('the velvet gag');
  assert.equal(split.leadingArticle, 'The');
  assert.equal(split.primary, 'Velvet Gag');
  assert.equal(split.accentWord, 'Gag');
});

test('projectPublicAperture preserves editorialTitleStyle and slugAliases', () => {
  const sample = makeSampleZine({
    slug: 'velvet-rehearsal',
    slugAliases: ['the-velvet-gag'],
  });
  const { zine } = projectPublicAperture(sample, { visibility: 'public' });
  assert.equal(zine.content.editorialTitleStyle, 'avant-garde');
  assert.deepEqual(zine.slugAliases, ['the-velvet-gag']);
});

test('resolvePublishedZineBySlugOrToken finds zines across non-ghost UIDs and honors publication visibility over stale private draft flags', () => {
  const originalLocalStorage = (globalThis as any).localStorage;
  (globalThis as any).localStorage = makeLocalStorageMock();
  try {
    const zine = makeSampleZine({
      id: 'zine_nocturne_bone_99',
      title: 'Nocturne in Bone and Glass',
      visibility: 'private',
      publicationStatus: PublicationStatus.PRIVATE,
    });
    // Save under a non-ghost Firebase UID
    saveZineLocally(zine, 'uid_firebase_creator_99');

    // Before publishing, private draft must NOT resolve
    assert.equal(resolvePublishedZineBySlugOrToken('nocturne-in-bone-and-glass'), null);
    assert.equal(resolvePublishedZineBySlugOrToken('shr_zine_nocturne_bone_99'), null);

    // Publish as unlisted without mutating draft flags yet — publication record must unlock it
    const slug = buildZineSlug(zine.title, zine.id);
    saveZinePublication({
      id: `pub_${zine.id}`,
      zineId: zine.id,
      revisionId: 'rev_1',
      slug,
      visibility: 'unlisted',
      shareToken: `shr_${zine.id}`,
      publishedAt: new Date().toISOString(),
      allowComments: true,
      allowDownload: true,
    });

    const byToken = resolvePublishedZineBySlugOrToken(`shr_${zine.id}`);
    assert.ok(byToken, 'Unlisted share token should resolve across UID scopes');
    assert.equal(byToken?.zine.id, zine.id);
    assert.equal(byToken?.publication?.visibility, 'unlisted');

    const bySlug = resolvePublishedZineBySlugOrToken(`/z/${slug}`);
    assert.ok(bySlug, 'Slug should resolve once published');
    assert.equal(bySlug?.zine.id, zine.id);

    // Revoking publication to private must block access again
    saveZinePublication({
      id: `pub_${zine.id}`,
      zineId: zine.id,
      revisionId: 'rev_2',
      slug,
      visibility: 'private',
      shareToken: `shr_${zine.id}`,
      publishedAt: new Date().toISOString(),
      allowComments: false,
      allowDownload: false,
    });
    assert.equal(resolvePublishedZineBySlugOrToken(`shr_${zine.id}`), null);
    assert.equal(resolvePublishedZineBySlugOrToken(slug), null);
  } finally {
    (globalThis as any).localStorage = originalLocalStorage;
  }
});

test('Server publication API supports public /z/:slug, unlisted /s/:token, alias preservation on rename, and private revocation', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mimi-pub-test-'));
  const storePath = path.join(tmpDir, 'publications.json');
  const server = await createMimiServer({
    serveFrontend: false,
    publicationStorePath: storePath,
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    const sample = makeSampleZine();

    // 1. Publish as unlisted
    const pubUnlistedRes = await publishFixture(`${baseUrl}/api/publications/publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ zine: sample, visibility: 'unlisted' }),
    });
    assert.equal(pubUnlistedRes.status, 200);
    const unlistedJson = await pubUnlistedRes.json();
    assert.equal(unlistedJson.publication.visibility, 'unlisted');
    assert.equal(unlistedJson.publication.livePath, `/s/${unlistedJson.publication.shareToken}`);

    // 2. Fetch by shareToken
    const getTokenRes = await fetch(
      `${baseUrl}/api/publications/${encodeURIComponent(unlistedJson.publication.shareToken)}`
    );
    assert.equal(getTokenRes.status, 200);
    const tokenPayload = await getTokenRes.json();
    assert.equal(tokenPayload.zine.title, 'The Velvet Gag');
    assert.equal(tokenPayload.zine.content.editorialTitleStyle, 'avant-garde');

    // 3. Rename title & republish as public — both new slug AND old slug alias must resolve
    const renamedZine = {
      ...sample,
      title: 'The Quiet Curtain',
      slug: 'the-quiet-curtain',
      content: {
        ...sample.content,
        title: 'The Quiet Curtain',
        editorialTitleStyle: 'poster',
      },
    };
    const pubPublicRes = await publishFixture(`${baseUrl}/api/publications/publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ zine: renamedZine, visibility: 'public' }),
    });
    assert.equal(pubPublicRes.status, 200);
    const publicJson = await pubPublicRes.json();
    assert.equal(publicJson.publication.livePath, '/z/the-quiet-curtain');

    const byNewSlug = await fetch(`${baseUrl}/api/publications/the-quiet-curtain`);
    assert.equal(byNewSlug.status, 200);
    const newSlugData = await byNewSlug.json();
    assert.equal(newSlugData.zine.title, 'The Quiet Curtain');
    assert.equal(newSlugData.zine.content.editorialTitleStyle, 'poster');

    const byOldSlug = await fetch(
      `${baseUrl}/api/publications/${encodeURIComponent(unlistedJson.publication.slug)}`
    );
    assert.equal(byOldSlug.status, 200);
    const oldSlugData = await byOldSlug.json();
    assert.equal(oldSlugData.zine.title, 'The Quiet Curtain');

    // 4. Revoke to private -> 404
    const revokeRes = await publishFixture(`${baseUrl}/api/publications/publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ zine: renamedZine, visibility: 'private' }),
    });
    assert.equal(revokeRes.status, 200);

    const afterRevoke = await fetch(`${baseUrl}/api/publications/the-quiet-curtain`);
    assert.equal(afterRevoke.status, 404);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

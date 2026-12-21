import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  getFoundationalZines,
  getFieldGuideCollection,
  saveFoundationalOverride,
  resetFoundationalOverride,
  resolvePublishedZineBySlugOrToken,
  buildCanonicalZinePath,
  buildCanonicalZineUrl,
  LOCAL_FOUNDATIONAL_OVERRIDES_KEY,
} from '../services/localArchive';
import { SEED_ZINES } from './zineLogic';

if (typeof globalThis.localStorage === 'undefined') {
  const store = new Map<string, string>();
  globalThis.localStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    get length() {
      return store.size;
    },
  } as unknown as Storage;
}

function uppercaseRatio(text: string): number {
  const letters = text.replace(/[^a-zA-Z]/g, '');
  if (!letters.length) return 0;
  const upper = letters.replace(/[^A-Z]/g, '').length;
  return upper / letters.length;
}

test('Foundational editions load with curated Field Guide metadata, natural case, and verified media paths', () => {
  localStorage.removeItem(LOCAL_FOUNDATIONAL_OVERRIDES_KEY);

  const foundational = getFoundationalZines();
  assert.equal(foundational.length, 3, 'Expected 3 bundled foundational editions');

  const ids = foundational.map((z) => z.id);
  assert.deepEqual(ids, [
    'edition_mimi_you_01',
    'edition_psyche_feed_01',
    'edition_solitairia_01',
  ]);

  const collection = getFieldGuideCollection();
  assert.equal(collection.collection.id, 'field-guide');
  assert.equal(collection.stapleReference.id, 'zine_seed_velvet_gag_01');

  for (const ed of foundational) {
    assert.ok(ed.title && ed.title !== ed.title.toUpperCase(), `Title must not be ALL CAPS: ${ed.title}`);
    assert.ok(
      uppercaseRatio(ed.abstract || '') < 0.2,
      `Abstract uppercase ratio exceeded 20% for ${ed.id}`
    );
    assert.ok(
      uppercaseRatio(ed.content.expanded_reflection || '') < 0.2,
      `Expanded reflection uppercase ratio exceeded 20% for ${ed.id}`
    );
    assert.ok(ed.coverImageUrl?.startsWith('/assets/'), `Expected /assets/ cover for ${ed.id}`);

    const publicFile = path.resolve(process.cwd(), 'public', ed.coverImageUrl!.replace(/^\//, ''));
    assert.ok(fs.existsSync(publicFile), `Missing cover asset on disk: ${publicFile}`);

    for (const page of ed.content.pages || []) {
      if (page.originalMediaUrl?.startsWith('/assets/')) {
        const plateFile = path.resolve(process.cwd(), 'public', page.originalMediaUrl.replace(/^\//, ''));
        assert.ok(fs.existsSync(plateFile), `Missing plate asset on disk: ${plateFile}`);
      }
    }

    if (ed.content.screenwritePlate?.imageUrl?.startsWith('/assets/')) {
      const swFile = path.resolve(
        process.cwd(),
        'public',
        ed.content.screenwritePlate.imageUrl.replace(/^\//, '')
      );
      assert.ok(fs.existsSync(swFile), `Missing screenwrite asset on disk: ${swFile}`);
    }

    if (ed.content.conclusionPlate?.imageUrl?.startsWith('/assets/')) {
      const concFile = path.resolve(
        process.cwd(),
        'public',
        ed.content.conclusionPlate.imageUrl.replace(/^\//, '')
      );
      assert.ok(fs.existsSync(concFile), `Missing conclusion asset on disk: ${concFile}`);
    }
  }

  const mimi = foundational[0];
  const psyche = foundational[1];
  const solitairia = foundational[2];

  assert.equal(psyche.coverImageUrl, '/assets/editions/psyche-feed-plate-01-colorful.jpg');
  assert.equal(
    psyche.content.screenwritePlate?.imageUrl,
    '/assets/editions/psyche-feed-screenwrite-phones.jpg'
  );
  assert.equal(psyche.content.pages[0]?.originalMediaUrl, '/assets/editions/psyche-feed-plate-01-colorful.jpg');
  assert.equal(psyche.content.pages[2]?.originalMediaUrl, '/assets/editions/psyche-feed-cyber-mosaic.jpg');
  assert.equal(psyche.content.pages[3]?.originalMediaUrl, '/assets/editions/psyche-feed-cyber-simulation.jpg');
  for (const p of psyche.content.pages) {
    assert.ok(
      !p.originalMediaUrl?.includes('Mimi_you__Instagram_Post'),
      `Psyche and The Feed must not include Mimi::you graphic plates: ${p.originalMediaUrl}`
    );
  }

  assert.equal(solitairia.coverImageUrl, '/assets/editions/solitairia-screen-sanctuary.jpg');
  assert.equal(
    solitairia.content.screenwritePlate?.imageUrl,
    '/assets/editions/solitairia-screenwrite-chamber.jpg'
  );
  assert.deepEqual(
    solitairia.content.pages.map((p) => p.originalMediaUrl),
    [
      '/assets/editions/solitairia-screen-sanctuary.jpg',
      '/assets/editions/solitairia-light-wings.jpg',
      '/assets/editions/solitairia-tunnel-5385.jpg',
      '/assets/editions/solitairia-halo-crt.jpg',
    ]
  );
  for (const p of solitairia.content.pages) {
    assert.ok(
      !p.originalMediaUrl?.includes('Mimi_you__Instagram_Post'),
      `Solitairia must not include Mimi::you graphic plates: ${p.originalMediaUrl}`
    );
  }

  assert.ok(mimi.externalLinks?.some((l) => l.url === 'https://www.mimi.you'));
  assert.ok(
    psyche.externalLinks?.some((l) =>
      l.url.startsWith('https://youtube.com/@psycheandthefeed')
    )
  );
  assert.ok(
    psyche.authorCredit?.includes('with Ava and Ralph'),
    `Expected collaborative credit in authorCredit, got: ${psyche.authorCredit}`
  );
  assert.ok(solitairia.externalLinks?.some((l) => l.url === 'https://suno.com/@wittyworld'));
});

test('Canonical slugs and aliases resolve reliably and enforce strict 404 / privacy guards', () => {
  localStorage.removeItem(LOCAL_FOUNDATIONAL_OVERRIDES_KEY);

  assert.equal(resolvePublishedZineBySlugOrToken('mimi-you')?.zine.id, 'edition_mimi_you_01');
  assert.equal(
    resolvePublishedZineBySlugOrToken('psyche-and-the-feed')?.zine.id,
    'edition_psyche_feed_01'
  );
  assert.equal(resolvePublishedZineBySlugOrToken('solitairia')?.zine.id, 'edition_solitairia_01');
  assert.equal(resolvePublishedZineBySlugOrToken('solitaria')?.zine.id, 'edition_solitairia_01');
  assert.equal(
    resolvePublishedZineBySlugOrToken('the-velvet-gag')?.zine.id,
    'zine_seed_velvet_gag_01'
  );

  assert.equal(resolvePublishedZineBySlugOrToken('missing-foundational-slug-404'), null);

  saveFoundationalOverride('edition_solitairia_01', { visibility: 'private' });
  assert.equal(
    resolvePublishedZineBySlugOrToken('solitairia'),
    null,
    'Private visibility override must block public resolution'
  );
  resetFoundationalOverride('edition_solitairia_01');
  assert.equal(resolvePublishedZineBySlugOrToken('solitairia')?.zine.id, 'edition_solitairia_01');
});

test('Editor overrides merge non-destructively and reset restores bundled defaults', () => {
  localStorage.removeItem(LOCAL_FOUNDATIONAL_OVERRIDES_KEY);

  saveFoundationalOverride('edition_psyche_feed_01', {
    title: 'Psyche and The Feed — Director Cut',
    abstract: 'Revised director cut abstract.',
  });

  const updated = getFoundationalZines().find((z) => z.id === 'edition_psyche_feed_01');
  assert.equal(updated?.title, 'Psyche and The Feed — Director Cut');
  assert.equal(updated?.abstract, 'Revised director cut abstract.');

  resetFoundationalOverride('edition_psyche_feed_01');
  const restored = getFoundationalZines().find((z) => z.id === 'edition_psyche_feed_01');
  assert.equal(restored?.title, 'Psyche and The Feed');
});

test('Canonical path and URL builders produce clean /z/:slug routes and SEED_ZINES stays <= 3', () => {
  const [mimi, psyche, solitairia] = getFoundationalZines();
  assert.equal(buildCanonicalZinePath(mimi), '/z/mimi-you');
  assert.equal(buildCanonicalZinePath(psyche), '/z/psyche-and-the-feed');
  assert.equal(buildCanonicalZinePath(solitairia), '/z/solitairia');
  assert.equal(
    buildCanonicalZineUrl(mimi, 'https://www.mimi.you'),
    'https://www.mimi.you/z/mimi-you'
  );
  assert.ok(SEED_ZINES.length <= 3, 'SEED_ZINES baseline template cap must remain <= 3');
});

test('Admin-promoted Field Guide editions merge cleanly, sort by featured/recency, and remove cleanly', async () => {
  const {
    LOCAL_FIELD_GUIDE_PROMOTIONS_KEY,
    saveFieldGuidePromotionLocal,
    removeFieldGuidePromotionLocal,
  } = await import('../services/localArchive');

  localStorage.removeItem(LOCAL_FOUNDATIONAL_OVERRIDES_KEY);
  localStorage.removeItem(LOCAL_FIELD_GUIDE_PROMOTIONS_KEY);

  const baselineCount = getFieldGuideCollection().editions.length;
  assert.equal(baselineCount, 3);

  saveFieldGuidePromotionLocal({
    editionId: 'zine_community_01',
    sourceZineId: 'zine_community_01',
    sourceOwnerId: 'uid_creator_01',
    title: 'Obsidian Glass Almanac',
    subtitle: 'Community Study',
    abstract: 'A sharp monograph on refractive architecture.',
    userHandle: 'mimigawd',
    slug: 'obsidian-glass-almanac-01',
    tone: 'Chic',
    disciplines: ['Architecture', 'Visual Essay'],
    curatorialNote: 'Selected for Field Guide permanence.',
    featured: true,
    status: 'active',
    promotedByUid: 'uid_admin_01',
    promotedByHandle: 'mimigawd',
    promotedAt: 1700000000000,
    updatedAt: 1700000000000,
  });

  const withPromo = getFieldGuideCollection();
  assert.equal(withPromo.editions.length, 4);
  assert.deepEqual(withPromo.promotedIds, ['zine_community_01']);
  const promoted = withPromo.editions.find((e) => e.id === 'zine_community_01');
  assert.ok(promoted);
  assert.equal(promoted.title, 'Obsidian Glass Almanac');
  assert.equal(promoted.conceptualThesis, 'Selected for Field Guide permanence.');
  assert.ok(promoted.content.tombstone?.accession_note?.includes('@mimigawd'));

  removeFieldGuidePromotionLocal('zine_community_01');
  const afterRemove = getFieldGuideCollection();
  assert.equal(afterRemove.editions.length, 3);
  assert.deepEqual(afterRemove.promotedIds, []);
});


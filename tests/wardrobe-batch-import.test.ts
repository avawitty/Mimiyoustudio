import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applySharedDefaultsToDrafts,
  buildBatchCapsuleFromItems,
  buildBatchWardrobeItems,
  createBatchDraftFromImage,
  createBlankBatchDraft,
  deriveMetadataFromFilename,
  isSupportedImageFile,
  mergeUniqueTags,
  parseAestheticTagsInput,
  type BatchSharedDefaults,
} from '../src/utils/wardrobeBatchImport';

test('deriveMetadataFromFilename parses clean titles, categories, colors, and fibers', () => {
  const coat = deriveMetadataFromFilename('IMG_2026_lemaire-espresso-wool-overcoat_01.jpg');
  assert.equal(coat.category, 'Outerwear');
  assert.equal(coat.color, 'Espresso');
  assert.equal(coat.materials, 'Wool');
  assert.match(coat.title, /Lemaire Espresso Wool Overcoat/i);

  const boot = deriveMetadataFromFilename('black_leather_chelsea_boots.webp');
  assert.equal(boot.category, 'Footwear');
  assert.equal(boot.color, 'Black');
  assert.equal(boot.materials, 'Leather');

  const bag = deriveMetadataFromFilename('ivory-silk-clutch.png');
  assert.equal(bag.category, 'Objects & Accessories');
  assert.equal(bag.color, 'Ivory');
  assert.equal(bag.materials, 'Silk');
});

test('parseAestheticTagsInput and mergeUniqueTags normalize, strip prefixes, and deduplicate', () => {
  const parsed = parseAestheticTagsInput('#Minimalist, tailored; archival\n#minimalist,  daily   uniform ');
  assert.deepEqual(parsed, ['Minimalist', 'tailored', 'archival', 'daily uniform']);

  const merged = mergeUniqueTags(parsed, ['TAILORED', 'evening', 'natural fiber']);
  assert.deepEqual(merged, ['Minimalist', 'tailored', 'archival', 'daily uniform', 'evening', 'natural fiber']);
});

test('isSupportedImageFile validates file types and 25 MB size ceiling', () => {
  assert.equal(isSupportedImageFile({ name: 'coat.jpg', type: 'image/jpeg', size: 1024 }).ok, true);
  assert.equal(isSupportedImageFile({ name: 'notes.pdf', type: 'application/pdf', size: 1024 }).ok, false);
  assert.equal(
    isSupportedImageFile({ name: 'huge.png', type: 'image/png', size: 30 * 1024 * 1024 }).ok,
    false
  );
});

test('applySharedDefaultsToDrafts and buildBatchWardrobeItems hydrate sequential archival specimens and capsules', () => {
  const shared: BatchSharedDefaults = {
    category: 'Tailoring',
    status: 'owned',
    brandOrMaker: 'Studio Nous',
    season: 'AW 26',
    color: 'Charcoal',
    materials: 'Dry Wool',
    provenance: 'Paris Archive',
    sourceUrl: 'https://atelier-nous.example.com/archive/aw26',
    affiliateUrl: 'https://shopmy.us/collections/studio-nous-aw26',
    tags: ['archival', 'tailored'],
  };

  const d1 = createBatchDraftFromImage({
    fileName: 'charcoal-wool-blazer.jpg',
    dataUrl: 'data:image/jpeg;base64,AAAA',
    mimeType: 'image/jpeg',
    byteSize: 2048,
    defaults: shared,
  });
  const d2 = createBlankBatchDraft({ ...shared, sourceUrl: '', affiliateUrl: '', tags: ['minimalist'] }, 6);
  d2.selected = false;

  const updated = applySharedDefaultsToDrafts(
    [d1, d2],
    {
      ...shared,
      tags: ['autumn', 'archival'],
      brandOrMaker: 'Atelier Lemaire',
      sourceUrl: 'https://lemaire.example.com/collections/aw26',
      affiliateUrl: 'https://rstyle.me/+lemaire-aw26',
    },
    'selected',
    { brandOrMaker: true, sourceUrl: true, affiliateUrl: true, tags: true }
  );

  assert.equal(updated[0].brandOrMaker, 'Atelier Lemaire');
  assert.equal(updated[0].sourceUrl, 'https://lemaire.example.com/collections/aw26');
  assert.equal(updated[0].affiliateUrl, 'https://rstyle.me/+lemaire-aw26');
  assert.ok(updated[0].tags.includes('autumn'));
  assert.equal(updated[1].brandOrMaker, 'Studio Nous');
  assert.equal(updated[1].sourceUrl, '');
  assert.ok(!updated[1].tags.includes('autumn'));

  const built = buildBatchWardrobeItems({
    drafts: updated,
    existingCount: 5,
    ownerUid: 'uid_curator_1',
    sharedTags: ['batch-intake'],
    nowIso: '2026-12-04T09:00:00.000Z',
  });

  assert.equal(built.length, 2);
  assert.equal(built[0].specimenCode, 'WARDROBE / SPECIMEN 006');
  assert.equal(built[1].specimenCode, 'WARDROBE / SPECIMEN 007');
  assert.equal(built[0].placeholderStatus, 'user_evidence');
  assert.equal(built[1].placeholderStatus, 'omni_default');
  assert.equal(built[0].ownerId, 'uid_curator_1');
  assert.equal(built[0].sourceUrl, 'https://lemaire.example.com/collections/aw26');
  assert.equal(built[0].affiliateUrl, 'https://rstyle.me/+lemaire-aw26');
  assert.ok(built[0].aestheticTags?.includes('batch-intake'));
  assert.ok(built[0].aestheticTags?.includes('autumn'));
  assert.ok(built[0].ledger, 'Ledger should be hydrated for every batch item');

  const capsule = buildBatchCapsuleFromItems({
    title: 'Autumn Tailoring Batch',
    items: built,
    nowIso: '2026-12-04T09:00:00.000Z',
  });
  assert.equal(capsule.title, 'Autumn Tailoring Batch');
  assert.deepEqual(capsule.itemIds, [built[0].id, built[1].id]);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  TAILOR_CARD_NOTE_MAX_LENGTH,
  addQuickMetaTag,
  getCardQuickMeta,
  normalizeQuickNote,
  normalizeQuickTag,
  removeQuickMetaTag,
  setQuickMetaArchivedBatch,
  setQuickMetaNote,
  toggleQuickMetaArchived,
  toggleQuickMetaBookmark,
  toggleQuickMetaTag,
  type TailorCardQuickMetaMap,
} from './tailorCardBookmarks';

test('normalizeQuickTag trims, collapses spaces, caps length, and capitalizes lowercase tags', () => {
  assert.equal(normalizeQuickTag('  cinematic   noir '), 'Cinematic noir');
  assert.equal(normalizeQuickTag('Archival'), 'Archival');
  assert.equal(normalizeQuickTag('   '), '');
  assert.equal(normalizeQuickTag('x'.repeat(40)).length, 24);
});

test('toggleQuickMetaBookmark toggles and prunes empty entries cleanly', () => {
  const initial: TailorCardQuickMetaMap = {};
  const saved = toggleQuickMetaBookmark(initial, 'card-1', 100);
  assert.equal(getCardQuickMeta(saved, 'card-1').bookmarked, true);
  assert.equal(getCardQuickMeta(saved, 'card-1').updatedAt, 100);

  const unsaved = toggleQuickMetaBookmark(saved, 'card-1', 200);
  assert.equal('card-1' in unsaved, false);
  assert.equal(getCardQuickMeta(unsaved, 'card-1').bookmarked, false);
});

test('tag helpers deduplicate case-insensitively and preserve bookmark state', () => {
  let map: TailorCardQuickMetaMap = toggleQuickMetaBookmark({}, 'card-a', 10);
  map = addQuickMetaTag(map, 'card-a', 'minimal', 20);
  map = addQuickMetaTag(map, 'card-a', 'MINIMAL', 30);
  assert.deepEqual(getCardQuickMeta(map, 'card-a').tags, ['Minimal']);

  map = toggleQuickMetaTag(map, 'card-a', 'archival', 40);
  assert.deepEqual(getCardQuickMeta(map, 'card-a').tags, ['Minimal', 'Archival']);

  map = removeQuickMetaTag(map, 'card-a', 'minimal', 50);
  assert.deepEqual(getCardQuickMeta(map, 'card-a').tags, ['Archival']);
  assert.equal(getCardQuickMeta(map, 'card-a').bookmarked, true);

  map = toggleQuickMetaTag(map, 'card-a', 'archival', 60);
  assert.deepEqual(getCardQuickMeta(map, 'card-a').tags, []);
  assert.equal(getCardQuickMeta(map, 'card-a').bookmarked, true);
});

test('setQuickMetaNote normalizes, preserves tags/bookmarks, and prunes empty notes', () => {
  assert.equal(normalizeQuickNote('  First line\r\nSecond line  '), 'First line\nSecond line');
  assert.equal(
    normalizeQuickNote('a'.repeat(TAILOR_CARD_NOTE_MAX_LENGTH + 50)).length,
    TAILOR_CARD_NOTE_MAX_LENGTH
  );

  let map: TailorCardQuickMetaMap = setQuickMetaNote({}, 'card-n', '  Warm matte paper  ', 100);
  assert.equal(getCardQuickMeta(map, 'card-n').note, 'Warm matte paper');
  assert.equal(getCardQuickMeta(map, 'card-n').updatedAt, 100);

  map = toggleQuickMetaBookmark(map, 'card-n', 110);
  map = setQuickMetaNote(map, 'card-n', '   ', 120);
  assert.equal(getCardQuickMeta(map, 'card-n').note, '');
  assert.equal(getCardQuickMeta(map, 'card-n').bookmarked, true);

  map = toggleQuickMetaBookmark(map, 'card-n', 130);
  assert.equal('card-n' in map, false);
});

test('toggleQuickMetaArchived toggles, preserves other meta fields, and prunes empty entries', () => {
  let map: TailorCardQuickMetaMap = toggleQuickMetaArchived({}, 'card-arch', 100);
  assert.equal(getCardQuickMeta(map, 'card-arch').archived, true);
  assert.equal(getCardQuickMeta(map, 'card-arch').updatedAt, 100);

  map = addQuickMetaTag(map, 'card-arch', 'archival', 110);
  map = toggleQuickMetaBookmark(map, 'card-arch', 120);
  map = toggleQuickMetaArchived(map, 'card-arch', 130);
  assert.equal(getCardQuickMeta(map, 'card-arch').archived, false);
  assert.equal(getCardQuickMeta(map, 'card-arch').bookmarked, true);
  assert.deepEqual(getCardQuickMeta(map, 'card-arch').tags, ['Archival']);

  const solo = toggleQuickMetaArchived({}, 'card-solo', 200);
  const restored = toggleQuickMetaArchived(solo, 'card-solo', 210);
  assert.equal('card-solo' in restored, false);
});

test('setQuickMetaArchivedBatch archives and restores multiple cards cleanly', () => {
  let map: TailorCardQuickMetaMap = addQuickMetaTag({}, 'c1', 'minimal', 10);
  map = setQuickMetaArchivedBatch(map, ['c1', 'c2', '  '], true, 20);
  assert.equal(getCardQuickMeta(map, 'c1').archived, true);
  assert.equal(getCardQuickMeta(map, 'c2').archived, true);
  assert.deepEqual(getCardQuickMeta(map, 'c1').tags, ['Minimal']);

  // Restoring removes pure-archived c2 while preserving tagged c1
  map = setQuickMetaArchivedBatch(map, ['c1', 'c2'], false, 30);
  assert.equal(getCardQuickMeta(map, 'c1').archived, false);
  assert.deepEqual(getCardQuickMeta(map, 'c1').tags, ['Minimal']);
  assert.equal('c2' in map, false);
});



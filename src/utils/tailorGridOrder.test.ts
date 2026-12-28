import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCardOrder,
  hasCustomCardOrder,
  moveCardById,
  nudgeCardByOffset,
  parseSortTimestamp,
  sortCardIdsByDate,
  sortCardIdsByLabel,
  sortCardIdsByScore,
  sortCardIdsByTouchpoints,
} from './tailorGridOrder.ts';

test('applyCardOrder orders known items and appends new ones in default order', () => {
  const items = [
    { id: 'a', label: 'Archive' },
    { id: 'b', label: 'Brutalist' },
    { id: 'c', label: 'Chiaroscuro' },
    { id: 'd', label: 'Draft' },
  ];
  const ordered = applyCardOrder(items, (i) => i.id, ['c', 'a', 'missing']);
  assert.deepEqual(
    ordered.map((i) => i.id),
    ['c', 'a', 'b', 'd']
  );
});

test('moveCardById moves dragged card to target index without mutating input', () => {
  const initial = ['a', 'b', 'c', 'd'];
  const movedForward = moveCardById(initial, 'a', 'c');
  assert.deepEqual(movedForward, ['b', 'c', 'a', 'd']);
  assert.deepEqual(initial, ['a', 'b', 'c', 'd']);

  const movedBackward = moveCardById(initial, 'd', 'b');
  assert.deepEqual(movedBackward, ['a', 'd', 'b', 'c']);
  assert.equal(moveCardById(initial, 'b', 'b'), initial);
});

test('nudgeCardByOffset shifts items within bounds', () => {
  const initial = ['a', 'b', 'c'];
  assert.equal(nudgeCardByOffset(initial, 'a', -1), initial);
  assert.equal(nudgeCardByOffset(initial, 'c', 1), initial);
  assert.deepEqual(nudgeCardByOffset(initial, 'b', -1), ['b', 'a', 'c']);
  assert.deepEqual(nudgeCardByOffset(initial, 'b', 1), ['a', 'c', 'b']);
});

test('sortCardIdsByLabel sorts ascending and descending case-insensitively', () => {
  const items = [
    { id: '2', name: 'Velvet Noir' },
    { id: '1', name: 'archival linen' },
    { id: '3', name: 'Paper Grain 10' },
    { id: '4', name: 'Paper Grain 2' },
  ];
  assert.deepEqual(
    sortCardIdsByLabel(items, (i) => i.id, (i) => i.name, 'asc'),
    ['1', '4', '3', '2']
  );
  assert.deepEqual(
    sortCardIdsByLabel(items, (i) => i.id, (i) => i.name, 'desc'),
    ['2', '3', '4', '1']
  );
});

test('sortCardIdsByTouchpoints sorts by count with alphabetical tie-breaking', () => {
  const items = [
    { id: 'a', name: 'Zeta', count: 3 },
    { id: 'b', name: 'Beta', count: 5 },
    { id: 'c', name: 'Alpha', count: 3 },
    { id: 'd', name: 'Gamma', count: 0 },
  ];
  assert.deepEqual(
    sortCardIdsByTouchpoints(items, (i) => i.id, (i) => i.count, 'desc', (i) => i.name),
    ['b', 'c', 'a', 'd']
  );
  assert.deepEqual(
    sortCardIdsByTouchpoints(items, (i) => i.id, (i) => i.count, 'asc', (i) => i.name),
    ['d', 'c', 'a', 'b']
  );
});

test('sortCardIdsByDate parses epoch ms and ISO strings safely', () => {
  assert.equal(parseSortTimestamp(undefined), 0);
  assert.equal(parseSortTimestamp('not-a-date'), 0);
  assert.equal(parseSortTimestamp(1700000000000), 1700000000000);

  const items = [
    { id: 'old', name: 'Old', updatedAt: '2025-01-10T00:00:00.000Z' },
    { id: 'new', name: 'New', updatedAt: '2026-12-01T00:00:00.000Z' },
    { id: 'mid', name: 'Mid', updatedAt: Date.parse('2026-06-15T00:00:00.000Z') },
    { id: 'none', name: 'Undated', updatedAt: undefined },
  ];
  assert.deepEqual(
    sortCardIdsByDate(items, (i) => i.id, (i) => i.updatedAt, 'desc', (i) => i.name),
    ['new', 'mid', 'old', 'none']
  );
  assert.deepEqual(
    sortCardIdsByDate(items, (i) => i.id, (i) => i.updatedAt, 'asc', (i) => i.name),
    ['none', 'old', 'mid', 'new']
  );
});

test('sortCardIdsByScore sorts resonance match scores with alphabetical tie-breaking', () => {
  const items = [
    { id: 'a', name: 'Zeta', score: 82 },
    { id: 'b', name: 'Beta', score: 96 },
    { id: 'c', name: 'Alpha', score: 82 },
    { id: 'd', name: 'Unscored', score: Number.NaN },
  ];
  assert.deepEqual(
    sortCardIdsByScore(items, (i) => i.id, (i) => i.score, 'desc', (i) => i.name),
    ['b', 'c', 'a', 'd']
  );
  assert.deepEqual(
    sortCardIdsByScore(items, (i) => i.id, (i) => i.score, 'asc', (i) => i.name),
    ['d', 'c', 'a', 'b']
  );
});

test('hasCustomCardOrder detects when order diverges from default', () => {
  assert.equal(hasCustomCardOrder(['a', 'b'], ['a', 'b']), false);
  assert.equal(hasCustomCardOrder(['b', 'a'], ['a', 'b']), true);
});

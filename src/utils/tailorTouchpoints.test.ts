import test from 'node:test';
import assert from 'node:assert/strict';
import {
  collectCardTouchpoints,
  matchLinkedJournalTouchpoints,
} from './tailorTouchpoints.ts';

test('collectCardTouchpoints trims, flattens, and deduplicates case-insensitively', () => {
  const result = collectCardTouchpoints([
    '  Raw linen  ',
    null,
    undefined,
    '',
    ['cold light', 'RAW LINEN', 'Archival serif'],
    'Cold Light',
  ]);
  assert.deepEqual(result, ['Raw linen', 'cold light', 'Archival serif']);
});

test('matchLinkedJournalTouchpoints matches real journal entries against card attributes', () => {
  const journal = [
    { label: 'Honed travertine', sourceZineTitle: 'Autumn Monograph' },
    { label: 'Unbleached linen', sourceZineTitle: 'Paper Study' },
    { label: 'Honed travertine', sourceZineTitle: 'Autumn Monograph' },
    { label: 'hi', sourceZineTitle: 'Too Short Ignored' },
  ];
  assert.deepEqual(
    matchLinkedJournalTouchpoints(
      ['Architectural travertine plinth', 'unbleached linen margin'],
      journal
    ),
    ['Unbleached linen · Paper Study']
  );
  assert.deepEqual(
    matchLinkedJournalTouchpoints(
      ['Honed travertine walls', 'quiet light'],
      journal
    ),
    ['Honed travertine · Autumn Monograph']
  );
  assert.deepEqual(matchLinkedJournalTouchpoints(['velvet'], journal), []);
  assert.deepEqual(matchLinkedJournalTouchpoints(['linen'], []), []);
});

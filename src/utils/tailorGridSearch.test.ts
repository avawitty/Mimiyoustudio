import assert from 'node:assert/strict';
import test from 'node:test';
import { matchesTailorQuery, tokenizeTailorQuery } from './tailorGridSearch';

test('tokenizeTailorQuery splits trimmed lowercase keywords', () => {
  assert.deepEqual(tokenizeTailorQuery('  Scarpa   TRAVERTINE\t#109E6C '), [
    'scarpa',
    'travertine',
    '#109e6c',
  ]);
  assert.deepEqual(tokenizeTailorQuery('   '), []);
});

test('matchesTailorQuery performs case-insensitive AND matching across nested attribute lists', () => {
  const fields = [
    'P/04',
    'Honed Travertine Monograph',
    'approved',
    ['Carlo Scarpa', '35mm silver halide'],
    ['Uncoated cotton rag'],
    ['#1C1917', '#109E6C'],
    null,
    undefined,
  ];

  assert.equal(matchesTailorQuery('', fields), true);
  assert.equal(matchesTailorQuery('scarpa travertine', fields), true);
  assert.equal(matchesTailorQuery('p/04 #109e6c', fields), true);
  assert.equal(matchesTailorQuery('scarpa cyberpunk', fields), false);
});

test('matchesTailorQuery matches @handle queries against bare or prefixed handles', () => {
  const fields = [
    'avaawittkop',
    '@atelier_nord',
    'Monograph IV',
    ['#109E6C', 'uncoated rag'],
  ];

  assert.equal(matchesTailorQuery('@ava', fields), true);
  assert.equal(matchesTailorQuery('@atelier_nord', fields), true);
  assert.equal(matchesTailorQuery('atelier_nord', fields), true);
  assert.equal(matchesTailorQuery('@ava monograph', fields), true);
  assert.equal(matchesTailorQuery('@other', fields), false);
  assert.equal(matchesTailorQuery('@', fields), true);
  assert.equal(matchesTailorQuery('#109e6c', fields), true);
  assert.equal(matchesTailorQuery('#999999', fields), false);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { matchesPocketSearch, isPocketScopeSelected } from './pocketSearch';
import type { PocketItem } from '../types';

const item: PocketItem = { id: 'pocket_original_1', userId: 'owner', savedAt: 1, type: 'image',
  content: { zineTitle: 'Uncoated Paper', prompt: 'Graphite and Plum', imageUrl: 'private-image-url' } };

test('Pocket retrieval is local, case-insensitive and intersects all terms', () => {
  assert.ok(matchesPocketSearch(item, '  PAPER graphite  '));
  assert.ok(matchesPocketSearch(item, 'pocket_original_1'));
  assert.ok(matchesPocketSearch(item, ''));
  assert.equal(matchesPocketSearch(item, 'paper velvet'), false);
  assert.equal(matchesPocketSearch(item, 'private-image-url'), false);
});

test('Pocket retrieval searches authored script fields without rewriting canonical artifacts', () => {
  const script: PocketItem = { ...item, type: 'script', content: { scriptHeadline: 'Field Notes', scriptBody: 'Travertine study' } };
  const original = JSON.stringify(script);
  assert.ok(matchesPocketSearch(script, 'notes travertine'));
  assert.equal(JSON.stringify(script), original);
});

test('Select-all checks membership, not equal counts from unrelated folders', () => {
  assert.equal(isPocketScopeSelected(['a', 'b'], new Set(['c', 'd'])), false);
  assert.equal(isPocketScopeSelected(['a', 'b'], new Set(['a', 'b', 'c'])), true);
  assert.equal(isPocketScopeSelected([], new Set()), false);
});

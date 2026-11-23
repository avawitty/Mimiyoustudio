import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFallbackZine } from './zineLogic';
import { prepareZineSave } from './zinePersistence';

test('new issues are private and spread saves preserve issue and revision identity', () => {
  const content = buildFallbackZine('Rain on the gallery windows.', 'Chic');
  const original = prepareZineSave('ghost_ava', 'ava', undefined, content, 'Chic');
  assert.equal(original.isPublic, false);
  original.timestamp = 100;
  original.likes = 7;
  original.isPublic = true;
  original.revisionNumber = 3;
  const edited = prepareZineSave('ghost_ava', 'ava', undefined, { ...content, title: 'Revised issue' }, 'Chic', undefined, undefined, { existing: original });
  assert.equal(edited.id, original.id);
  assert.equal(edited.timestamp, 100);
  assert.equal(edited.likes, 7);
  assert.equal(edited.isPublic, true);
  assert.equal(edited.revisionNumber, 3);
  assert.equal(edited.revisionId, original.revisionId);
});

test('a different author cannot overwrite the original issue', () => {
  const content = buildFallbackZine('A note.', 'Chic');
  const existing = prepareZineSave('ghost_ava', 'ava', undefined, content, 'Chic');
  assert.throws(() => prepareZineSave('ghost_other', 'other', undefined, content, 'Chic', undefined, undefined, { existing }), /Only the author/);
});

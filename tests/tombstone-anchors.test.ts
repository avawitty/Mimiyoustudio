import test from 'node:test';
import assert from 'node:assert/strict';
import { buildArchetypeAnchorList } from '../src/utils/tombstoneAnchors';

test('buildArchetypeAnchorList deduplicates case-only variants and prefers mixed/title case', () => {
  const result = buildArchetypeAnchorList({
    archetypeIdentity: 'Ava & Ralph (Synthetic Interlocutors)',
    vibeIndex: ['cryptic', 'speculative', 'ai-fiction', 'with-ava-and-ralph'],
    recurringThemes: ['Algorithmic Mirror', 'Para-Social Script'],
    tone: 'Cryptic',
  });

  assert.equal(result.archetypeTitle, 'Ava & Ralph (Synthetic Interlocutors)');
  assert.deepEqual(result.anchors, [
    'Cryptic',
    'speculative',
    'ai-fiction',
    'with-ava-and-ralph',
    'Algorithmic Mirror',
    'Para-Social Script',
  ]);
  // Ensure no case-only duplicate of cryptic exists
  const crypticCount = result.anchors.filter((a) => a.toLowerCase() === 'cryptic').length;
  assert.equal(crypticCount, 1);
});

test('buildArchetypeAnchorList strips whitespace and excludes verbatim duplicate of archetypeTitle', () => {
  const result = buildArchetypeAnchorList({
    archetypeIdentity: '  Ava & Ralph (Synthetic Interlocutors)  ',
    boundAnchorLabels: ['  ', 'Ava & Ralph (Synthetic Interlocutors)', 'Obsidian Mirror'],
    boundSpecimenLabels: ['obsidian mirror', 'Travertine'],
  });

  assert.equal(result.archetypeTitle, 'Ava & Ralph (Synthetic Interlocutors)');
  assert.deepEqual(result.anchors, ['Obsidian Mirror', 'Travertine']);
});

test('buildArchetypeAnchorList falls back cleanly when metadata is empty', () => {
  const result = buildArchetypeAnchorList({});
  assert.equal(result.archetypeTitle, 'Editorial Monograph');
  assert.deepEqual(result.anchors, ['Minimalism']);
});

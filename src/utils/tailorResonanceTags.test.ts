import assert from 'node:assert/strict';
import test from 'node:test';
import {
  countResonanceTags,
  getHexSaturation,
  matchesResonanceTags,
  resolveResonanceTags,
  toggleResonanceTag,
} from './tailorResonanceTags';

test('getHexSaturation differentiates monochrome neutrals from vivid pigments', () => {
  assert.equal(getHexSaturation('#1C1917')! < 0.16, true);
  assert.equal(getHexSaturation('#FAF8F4')! < 0.4, true);
  assert.equal(getHexSaturation('#109E6C')! > 0.7, true);
  assert.equal(getHexSaturation('not-a-hex'), null);
});

test('resolveResonanceTags classifies text traits, explicit hints, and palette saturation', () => {
  const tags = resolveResonanceTags({
    texts: ['35mm archival monograph', 'Uncoated cotton rag with quiet spacing'],
    hexes: ['#109E6C', '#1C1917'],
  });
  assert.equal(tags.includes('cinematic'), true);
  assert.equal(tags.includes('archival'), true);
  assert.equal(tags.includes('minimal'), true);
  assert.equal(tags.includes('tactile'), true);
  assert.equal(tags.includes('chromatic'), true);
  assert.equal(tags.includes('monochrome'), false);

  const monoTags = resolveResonanceTags({
    texts: ['Restrained study'],
    hexes: ['#111111', '#888888', '#F2F2F2'],
    explicitTags: ['editorial'],
  });
  assert.equal(monoTags.includes('monochrome'), true);
  assert.equal(monoTags.includes('chromatic'), false);
  assert.equal(monoTags.includes('editorial'), true);
});

test('countResonanceTags preserves core trio and counts unique tags per card', () => {
  const items = [
    { tags: ['archival', 'minimal', 'archival'] as const },
    { tags: ['editorial', 'tactile'] as const },
  ];
  const counts = countResonanceTags(items, (i) => i.tags);
  const byId = new Map(counts.map((c) => [c.id, c.count]));
  assert.equal(byId.get('archival'), 1);
  assert.equal(byId.get('minimal'), 1);
  assert.equal(byId.get('cinematic'), 0);
  assert.equal(byId.get('editorial'), 1);
  assert.equal(byId.get('tactile'), 1);
  assert.equal(byId.has('experimental'), false);
});

test('matchesResonanceTags and toggleResonanceTag handle multi-select OR filtering', () => {
  assert.equal(matchesResonanceTags(['archival'], []), true);
  assert.equal(matchesResonanceTags(['archival', 'tactile'], ['cinematic', 'archival']), true);
  assert.equal(matchesResonanceTags(['editorial'], ['cinematic', 'minimal']), false);

  const added = toggleResonanceTag([], 'cinematic');
  assert.deepEqual(added, ['cinematic']);
  const both = toggleResonanceTag(added, 'archival');
  assert.deepEqual(both, ['cinematic', 'archival']);
  const removed = toggleResonanceTag(both, 'cinematic');
  assert.deepEqual(removed, ['archival']);
});

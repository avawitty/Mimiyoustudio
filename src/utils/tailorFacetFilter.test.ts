import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractFacetOptions,
  matchesSelectedFacets,
  normalizeFacetId,
  toggleFacetSelection,
} from './tailorFacetFilter.ts';

test('normalizeFacetId prefixes group and slugs label consistently', () => {
  assert.equal(normalizeFacetId('domain', 'Visual Reference'), 'domain:visual-reference');
  assert.equal(normalizeFacetId('lineage', '  Brutalist / Archival! '), 'lineage:brutalist-archival');
  assert.equal(normalizeFacetId('trait', 'High Contrast'), 'trait:high-contrast');
});

test('extractFacetOptions counts and ranks domains, lineages, and traits deduplicated per card', () => {
  const items = [
    { domains: ['Typography', 'typography', 'Color'], lineages: ['Swiss Grid'], traits: ['Minimal', 'minimal'] },
    { domains: ['Typography', 'Layout'], lineages: ['Swiss Grid', 'Wabi-Sabi'], traits: ['Minimal', 'Textured'] },
    { domains: ['Color'], lineages: ['Editorial'], traits: ['High Contrast'] },
  ];
  const options = extractFacetOptions(items, (i) => i);
  assert.deepEqual(
    options.map((o) => ({ id: o.id, count: o.count })),
    [
      { id: 'domain:color', count: 2 },
      { id: 'domain:typography', count: 2 },
      { id: 'domain:layout', count: 1 },
      { id: 'lineage:swiss-grid', count: 2 },
      { id: 'lineage:editorial', count: 1 },
      { id: 'lineage:wabi-sabi', count: 1 },
      { id: 'trait:minimal', count: 2 },
      { id: 'trait:high-contrast', count: 1 },
      { id: 'trait:textured', count: 1 },
    ]
  );
});

test('matchesSelectedFacets applies OR within group in any mode and strict intersection in all mode', () => {
  const card = {
    domains: ['Strict', 'Visual Reference'],
    lineages: ['Archival', 'Nordic'],
    traits: ['Minimal', 'High Contrast'],
  };
  assert.equal(matchesSelectedFacets(card, []), true);
  assert.equal(matchesSelectedFacets(card, ['domain:strict']), true);
  assert.equal(matchesSelectedFacets(card, ['domain:manual', 'domain:strict']), true);
  assert.equal(matchesSelectedFacets(card, ['domain:manual']), false);
  assert.equal(
    matchesSelectedFacets(card, ['domain:strict', 'lineage:nordic']),
    true
  );
  assert.equal(
    matchesSelectedFacets(card, ['domain:strict', 'lineage:baroque']),
    false
  );
  assert.equal(
    matchesSelectedFacets(card, ['trait:minimal', 'trait:soft-grain'], 'any'),
    true
  );
  assert.equal(
    matchesSelectedFacets(card, ['trait:minimal', 'trait:soft-grain'], 'all'),
    false
  );
  assert.equal(
    matchesSelectedFacets(card, ['trait:minimal', 'trait:high-contrast'], 'all'),
    true
  );
});

test('toggleFacetSelection adds and removes IDs without mutating input', () => {
  const initial = ['domain:strict'];
  const added = toggleFacetSelection(initial, 'lineage:nordic');
  assert.deepEqual(added, ['domain:strict', 'lineage:nordic']);
  assert.deepEqual(initial, ['domain:strict']);
  assert.deepEqual(toggleFacetSelection(added, 'domain:strict'), ['lineage:nordic']);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COLOPHON_ESSAY,
  COLOPHON_CHAMBERS,
  COLOPHON_PRACTICE_CYCLE,
  filterColophonChambers,
} from './colophonData';

test('COLOPHON_ESSAY preserves every paragraph verbatim and uses updated feline dedication', () => {
  assert.equal(COLOPHON_ESSAY.rawHeading, 'MIMI, IN SEVERAL SENSES');
  assert.equal(
    COLOPHON_ESSAY.subtitle,
    'An origin, a methodology, a small study in cultural transmission.'
  );
  assert.equal(COLOPHON_ESSAY.blocks.length, 17);

  const fullBody = COLOPHON_ESSAY.blocks.map((b) => b.text).join('\n\n');
  assert.ok(
    fullBody.includes(
      'In cultural theory, a meme describes an element of culture that circulates through imitation, adaptation, and transmission.'
    )
  );
  assert.ok(fullBody.includes('And .you introduces the individual into the equation.'));
  assert.ok(
    fullBody.includes(
      'Taste is neither arbitrary nor fixed. It can be observed, articulated, questioned, cultivated, and transformed.'
    )
  );
  assert.ok(
    fullBody.includes(
      'Here, a reference is not a verdict. A pattern is not a prescription. An interpretation is not automatically a fact.'
    )
  );
  assert.ok(fullBody.endsWith('Mimi, and you.'));

  // Updated closing line requested by user
  assert.equal(
    COLOPHON_ESSAY.dedication,
    'With all love and aesthetic guidance from my feline companions.'
  );
  assert.ok(!fullBody.includes('enduring debt of taste'));
  assert.ok(!COLOPHON_ESSAY.dedication.includes('enduring debt of taste'));
});

test('COLOPHON_CHAMBERS documents purpose, intention, and utilization steps for all core chambers', () => {
  assert.equal(COLOPHON_CHAMBERS.length, 15);
  const ids = new Set(COLOPHON_CHAMBERS.map((c) => c.id));
  for (const expectedId of [
    'studio',
    'scry',
    'archive',
    'tailor',
    'dossier',
    'graph',
    'darkroom',
    'mirror',
    'salon',
    'clique',
    'the_edit',
    'wardrobe',
    'profile',
    'shadow_memory',
    'the_loom',
  ] as const) {
    assert.ok(ids.has(expectedId), `Missing chamber guide for ${expectedId}`);
  }

  for (const chamber of COLOPHON_CHAMBERS) {
    assert.ok(chamber.purpose.length > 30, `${chamber.id} needs substantive purpose`);
    assert.ok(chamber.intention.length > 30, `${chamber.id} needs substantive intention`);
    assert.ok(chamber.howToUtilize.length >= 3, `${chamber.id} needs >= 3 utilization steps`);
    assert.ok(chamber.connectedTo.length >= 2, `${chamber.id} needs connected chamber links`);
  }

  assert.equal(COLOPHON_PRACTICE_CYCLE.length, 5);
});

test('filterColophonChambers filters deterministically by phase and search query', () => {
  const all = filterColophonChambers(COLOPHON_CHAMBERS, 'all', '');
  assert.equal(all.length, COLOPHON_CHAMBERS.length);

  const discoveryOnly = filterColophonChambers(COLOPHON_CHAMBERS, 'discovery', '');
  assert.ok(discoveryOnly.length >= 3);
  assert.ok(discoveryOnly.every((c) => c.phase === 'discovery'));

  const specimenSearch = filterColophonChambers(COLOPHON_CHAMBERS, 'all', '@');
  assert.ok(specimenSearch.some((c) => c.id === 'studio'));
  assert.ok(specimenSearch.some((c) => c.id === 'archive'));

  const combined = filterColophonChambers(COLOPHON_CHAMBERS, 'composition', 'cyanotype');
  assert.equal(combined.length, 1);
  assert.equal(combined[0].id, 'darkroom');

  const empty = filterColophonChambers(COLOPHON_CHAMBERS, 'all', 'xyznonexistentterm99');
  assert.equal(empty.length, 0);
});

test('COLOPHON_PATRONAGE_AND_KEY_GUIDE documents patronage, Proscenium single-issue spotlight, affiliate commentary separation, and Mimi Key provenance', async () => {
  const { COLOPHON_PATRONAGE_AND_KEY_GUIDE } = await import('./colophonData');
  assert.equal(COLOPHON_PATRONAGE_AND_KEY_GUIDE.notes.length, 3);
  const noteIds = COLOPHON_PATRONAGE_AND_KEY_GUIDE.notes.map((n) => n.id);
  assert.deepEqual(noteIds, ['patronage', 'proscenium-edit', 'mimi-key']);

  const serialized = JSON.stringify(COLOPHON_PATRONAGE_AND_KEY_GUIDE);
  assert.ok(serialized.includes('mimi_sov_'));
  assert.ok(serialized.includes('SHA-256'));
  assert.ok(serialized.includes('?mimi_ref='));
  assert.ok(serialized.includes('Highlighted Proscenium Edition'));
  assert.ok(!serialized.includes('AI Studio'));
  assert.ok(!serialized.includes('Gemini-4 Argon'));
});

test('COLOPHON_GENERATION_ACCESS_TIERS documents strictly capped guest previews, tiered continuity, and hashed IP safeguards', async () => {
  const { COLOPHON_GENERATION_ACCESS_TIERS } = await import('./colophonData');
  assert.equal(COLOPHON_GENERATION_ACCESS_TIERS.tiers.length, 4);
  assert.deepEqual(
    COLOPHON_GENERATION_ACCESS_TIERS.tiers.map((t) => t.id),
    ['guest-preview', 'baseline-account', 'paid-tiers', 'safeguards']
  );
  const serialized = JSON.stringify(COLOPHON_GENERATION_ACCESS_TIERS);
  assert.ok(serialized.includes('5 text-only previews'));
  assert.ok(serialized.includes('SHA-256'));
  assert.ok(serialized.includes('browser speech'));
  assert.ok(!serialized.includes('AI Studio'));
});



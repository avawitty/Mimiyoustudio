import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildClonedProfileName,
  buildProfileDnaPayload,
  slugifyProfileFilename,
} from './tailorProfileActions';

test('buildClonedProfileName appends (Copy) and increments to avoid collisions', () => {
  assert.equal(buildClonedProfileName('Editorial Noir', ['Editorial Noir']), 'Editorial Noir (Copy)');
  assert.equal(
    buildClonedProfileName('Editorial Noir', ['Editorial Noir', 'Editorial Noir (Copy)']),
    'Editorial Noir (Copy 2)'
  );
  assert.equal(
    buildClonedProfileName('Editorial Noir (Copy)', [
      'Editorial Noir',
      'Editorial Noir (Copy)',
      'Editorial Noir (Copy 2)',
    ]),
    'Editorial Noir (Copy 3)'
  );
});

test('slugifyProfileFilename produces safe lowercase kebab-case json filenames', () => {
  assert.equal(
    slugifyProfileFilename('P/04 · High-Contrast Monograph!'),
    'p-04-high-contrast-monograph-dna.json'
  );
  assert.equal(slugifyProfileFilename('   '), 'profile-dna.json');
});

test('buildProfileDnaPayload wraps profile data in the canonical DNA schema envelope', () => {
  const payload = buildProfileDnaPayload({
    profileType: 'chromatic_theme',
    id: 'ctheme_noir',
    name: 'Editorial Noir',
    summary: 'Warm archival contrast palette',
    attributes: { adherenceMode: 'strict', version: 2 },
    dna: { primary: '#1C1917', accent: '#109E6C' },
    exportedAt: '2026-12-27T18:00:00.000Z',
  });

  assert.deepEqual(payload, {
    schema: 'tailor.profile.dna.v1',
    exportedAt: '2026-12-27T18:00:00.000Z',
    profileType: 'chromatic_theme',
    id: 'ctheme_noir',
    name: 'Editorial Noir',
    summary: 'Warm archival contrast palette',
    attributes: { adherenceMode: 'strict', version: 2 },
    dna: { primary: '#1C1917', accent: '#109E6C' },
  });
});

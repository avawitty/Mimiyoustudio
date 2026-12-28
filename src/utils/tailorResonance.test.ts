import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampResonanceScore,
  scoreChromaticThemeResonance,
  scoreCustomEditorialPresetResonance,
  scoreEditorialLayoutPresetResonance,
  scoreInfluencePostureResonance,
  scoreProofVersionResonance,
} from './tailorResonance.ts';

test('clampResonanceScore clamps safely to 0-100 integers', () => {
  assert.equal(clampResonanceScore(Number.NaN), 0);
  assert.equal(clampResonanceScore(-15), 0);
  assert.equal(clampResonanceScore(142), 100);
  assert.equal(clampResonanceScore(87.6), 88);
});

test('scoreChromaticThemeResonance rewards active binding, review, notes, and palette match', () => {
  const high = scoreChromaticThemeResonance(
    {
      id: 't1',
      version: 2,
      creatorReviewed: true,
      tonalAtmosphere: 'Warm archival',
      chromaticRelationships: 'Analogous',
      contrastNotes: 'High contrast',
      saturationNotes: 'Muted',
      gradientDirection: '135deg',
      roles: { accent: '#109E6C' },
    },
    't1',
    ['#109e6c']
  );
  assert.equal(high, 100);

  const low = scoreChromaticThemeResonance(
    { id: 't2', version: 1, creatorReviewed: false },
    't1',
    []
  );
  assert.equal(low, 2);
});

test('scoreInfluencePostureResonance returns 100 on exact match and decreases with distance', () => {
  const base = {
    conceptualIdentityWeight: 80,
    expressiveConventionsWeight: 60,
    executionFidelityWeight: 70,
    expansionTolerance: 50,
    dissonanceDial: 30,
  };
  assert.equal(scoreInfluencePostureResonance(base, base), 100);
  assert.equal(
    scoreInfluencePostureResonance(
      { ...base, dissonanceDial: 80, executionFidelityWeight: 20 },
      base
    ),
    80
  );
});

test('editorial preset resonance scoring ranks exact matches highest', () => {
  assert.equal(
    scoreEditorialLayoutPresetResonance(
      'monograph',
      { spacing: 'generous', imageCadence: 'alternating', typography: 'serif-editorial' },
      { preset: 'monograph', spacing: 'generous', imageCadence: 'alternating', typography: 'serif-editorial' }
    ),
    100
  );
  assert.equal(
    scoreCustomEditorialPresetResonance(
      'c1',
      { preset: 'monograph', spacing: 'generous', imageCadence: 'alternating', typography: 'serif-editorial' },
      true,
      'c1',
      { preset: 'monograph', spacing: 'generous', imageCadence: 'alternating', typography: 'serif-editorial' }
    ),
    100
  );
});

test('scoreProofVersionResonance combines proof state, overlap, and journal touchpoints', () => {
  const score = scoreProofVersionResonance(
    {
      id: 'v1',
      proofState: 'approved',
      visualVocabulary: ['linen', 'grain'],
      materiality: ['paper'],
    },
    'v1',
    new Set(['linen', 'paper']),
    3
  );
  assert.equal(score, 94);
});

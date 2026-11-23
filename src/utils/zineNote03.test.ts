import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDefaultSemioticTouchpoints,
  buildDefaultCelestialPlate,
  buildFallbackZine,
  validateRevisionConcurrency,
} from './zineLogic.js';

test('Note 03 - Semiotic Touchpoints Plate produces Object, Lexicon, and Inquiry', () => {
  const plate = buildDefaultSemioticTouchpoints('THE VELVET GAG', 'Chic');
  assert.ok(plate.id);
  assert.equal(plate.subtitle, 'Three things to carry forward.');

  // Panel 01: Physical Object / Purchasable Item
  assert.ok(plate.object?.title || plate.object?.primaryObject);
  assert.ok(plate.object?.category || plate.object?.materialSubstrate);
  assert.ok(plate.object?.description || plate.object?.provocationNote);

  // Panel 02: Lexicon Addition
  assert.ok(plate.lexicon?.term || plate.lexicon?.termA);

  // Panel 03: Research Inquiry
  assert.ok(plate.inquiry?.fieldOrTopic || plate.inquiry?.interrogationQuestion);
});

test('Note 03 - Celestial Calibration Plate handles opt-in authorization and publication toggle', () => {
  const unconfigured = buildDefaultCelestialPlate(null);
  assert.equal(unconfigured.enabled, false);
  assert.equal(unconfigured.isUserAuthorized, false);
  assert.equal(unconfigured.includedInPublication, false);
  assert.equal(unconfigured.sunSign, '');

  const authorized = buildDefaultCelestialPlate(null, 'THE VELVET GAG', ['SilentCinema'], {
    isUserAuthorized: true,
    birthDate: '2000-01-01',
    birthTime: '12:00',
    utcOffsetMinutes: 0,
    latitude: 51.4769,
    longitude: 0,
  });
  assert.equal(authorized.enabled, true);
  assert.equal(authorized.isUserAuthorized, true);
  assert.equal(authorized.includedInPublication, false);
  assert.equal(authorized.sunSign, 'Capricorn');
  assert.equal(authorized.moonSign, 'Scorpio');
  assert.equal(authorized.risingSign, 'Aries');
  assert.equal(authorized.dominantElement, 'Earth');
  assert.ok((authorized.elementalPaletteBias || []).length > 0);
  assert.ok((authorized.materialAffinity || []).length > 0);
});

test('Note 03 - Artifact Box synthesizes hero cover, physical object, lexicon, and inquiry', () => {
  const fallback = buildFallbackZine('Silence behind the lens', 'Chic', 'subject_01');
  assert.ok(fallback.semioticTouchpoints);
  assert.ok(fallback.celestialCalibration);
  assert.ok(fallback.artifactBox);

  const box = fallback.artifactBox!;
  assert.ok(box.length >= 3);
  const types = box.map((b: any) => b.type);
  assert.ok(types.includes('object'));
  assert.ok(types.includes('lexicon'));
  assert.ok(types.includes('inquiry'));
});

test('Note 03 - Revision concurrency checkpoints validation', () => {
  const valid = validateRevisionConcurrency('rev_1', 'rev_1');
  assert.equal(valid.ok, true);

  const conflict = validateRevisionConcurrency('rev_1', 'rev_2');
  assert.equal(conflict.ok, false);
  assert.ok(conflict.conflictMessage);
});

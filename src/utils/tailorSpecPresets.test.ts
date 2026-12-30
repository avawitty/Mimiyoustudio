import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TAILOR_SPEC_PRESETS,
  applyTailorSpecPreset,
  doesTailorSpecPresetMatch,
} from './tailorSpecPresets';

test('applies a full preset across all three specification categories', () => {
  const base = TAILOR_SPEC_PRESETS[0].detailing;
  const target = TAILOR_SPEC_PRESETS[2];
  const next = applyTailorSpecPreset(base, target, 'all');
  assert.equal(doesTailorSpecPresetMatch(next, target, 'all'), true);
  assert.equal(doesTailorSpecPresetMatch(next, TAILOR_SPEC_PRESETS[0], 'all'), false);
});

test('scopes preset application to a single filtered category without overwriting others', () => {
  const base = TAILOR_SPEC_PRESETS[0].detailing;
  const target = TAILOR_SPEC_PRESETS[3];

  const materialOnly = applyTailorSpecPreset(base, target, 'material');
  assert.deepEqual(materialOnly.printFinishing, target.detailing.printFinishing);
  assert.deepEqual(materialOnly.opticalSignature, base.opticalSignature);
  assert.deepEqual(materialOnly.proseMechanics, base.proseMechanics);
  assert.equal(doesTailorSpecPresetMatch(materialOnly, target, 'material'), true);
  assert.equal(doesTailorSpecPresetMatch(materialOnly, TAILOR_SPEC_PRESETS[0], 'optical'), true);

  const proseOnly = applyTailorSpecPreset(base, target, 'prose');
  assert.deepEqual(proseOnly.proseMechanics, target.detailing.proseMechanics);
  assert.deepEqual(proseOnly.printFinishing, base.printFinishing);
});

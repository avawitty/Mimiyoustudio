import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AUDIO_AESTHETIC_PRESETS,
  getPairedAestheticForVoice,
  resolveAestheticPreset,
  VOICE_TO_AESTHETIC_MAP,
} from './audioAesthetics';

test('AUDIO_AESTHETIC_PRESETS defines four presets with origin badges and palette swatches', () => {
  assert.equal(AUDIO_AESTHETIC_PRESETS.length, 4);
  for (const preset of AUDIO_AESTHETIC_PRESETS) {
    assert.equal(preset.originBadges.length, 2, `${preset.id} should have 2 origin badges`);
    assert.equal(preset.paletteSwatches.length, 3, `${preset.id} should have 3 palette swatches`);
    assert.ok(preset.mood.trim().length > 0, `${preset.id} should include a mood description`);
  }
});

test('resolveAestheticPreset returns matching preset or falls back to emerald_amber', () => {
  assert.equal(resolveAestheticPreset('emerald_amber').id, 'emerald_amber');
  assert.equal(resolveAestheticPreset('noir_ivory').id, 'noir_ivory');
  assert.equal(resolveAestheticPreset('velvet_rose').id, 'velvet_rose');
  assert.equal(resolveAestheticPreset('cobalt_gold').id, 'cobalt_gold');
  assert.equal(resolveAestheticPreset('  noir_ivory  ').id, 'noir_ivory');
  assert.equal(resolveAestheticPreset('unknown_preset').id, 'emerald_amber');
  assert.equal(resolveAestheticPreset('').id, 'emerald_amber');
  assert.equal(resolveAestheticPreset(null).id, 'emerald_amber');
  assert.equal(resolveAestheticPreset(undefined).id, 'emerald_amber');
});

test('getPairedAestheticForVoice maps each voice profile to its paired preset', () => {
  assert.equal(getPairedAestheticForVoice('mimi_aoede'), 'emerald_amber');
  assert.equal(getPairedAestheticForVoice('archival_muse'), 'noir_ivory');
  assert.equal(getPairedAestheticForVoice('nocturne_voice'), 'velvet_rose');
  assert.deepEqual(VOICE_TO_AESTHETIC_MAP, {
    mimi_aoede: 'emerald_amber',
    archival_muse: 'noir_ivory',
    nocturne_voice: 'velvet_rose',
  });
});

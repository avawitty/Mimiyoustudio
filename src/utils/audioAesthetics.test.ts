import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACOUSTIC_EQ_CURVES,
  areAudioUiPreferencesEqual,
  AUDIO_AESTHETIC_PRESETS,
  buildAudioConfigExportJson,
  buildCustomAestheticCssVars,
  computeHarmonicEqMultipliers,
  DEFAULT_ACOUSTIC_EQ,
  DEFAULT_CUSTOM_AUDIO_PALETTE,
  filterAestheticPresets,
  getPairedAestheticForVoice,
  getPresetPaletteHexes,
  hexToRgba,
  isAcousticEqFlat,
  isValidHexColor,
  normalizeAcousticEq,
  normalizeCustomPalette,
  normalizeFavoritePresets,
  resolveAestheticPreset,
  sortPresetsByFavorites,
  toggleFavoritePresetList,
  VOICE_TO_AESTHETIC_MAP,
} from './audioAesthetics';

test('AUDIO_AESTHETIC_PRESETS defines four presets with origin badges and palette swatches', () => {
  assert.equal(AUDIO_AESTHETIC_PRESETS.length, 4);
  for (const preset of AUDIO_AESTHETIC_PRESETS) {
    assert.equal(preset.originBadges.length, 2, `${preset.id} should have 2 origin badges`);
    assert.equal(preset.paletteSwatches.length, 3, `${preset.id} should have 3 palette swatches`);
    assert.ok(preset.mood.trim().length > 0, `${preset.id} should include a mood description`);
    assert.ok(
      preset.acousticCharacter.trim().length > 0,
      `${preset.id} should include an acoustic character note`
    );
    assert.ok(
      preset.visualCharacter.trim().length > 0,
      `${preset.id} should include a visual character note`
    );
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

test('custom palette helpers validate hex colors, normalize defaults, and build CSS vars', () => {
  assert.equal(isValidHexColor('#0d7a53'), true);
  assert.equal(isValidHexColor('0d7a53'), false);
  assert.equal(isValidHexColor('#fff'), false);
  assert.equal(hexToRgba('#102030', 0.5), 'rgba(16, 32, 48, 0.5)');

  const normalized = normalizeCustomPalette({
    name: '  Midnight Jade  ',
    primary: '#112233',
    highlight: 'invalid',
    accent: '#aabbcc',
  });
  assert.deepEqual(normalized, {
    name: 'Midnight Jade',
    primary: '#112233',
    highlight: DEFAULT_CUSTOM_AUDIO_PALETTE.highlight,
    accent: '#AABBCC',
  });

  const resolved = resolveAestheticPreset('custom', normalized);
  assert.equal(resolved.id, 'custom');
  assert.equal(resolved.label, 'Midnight Jade');
  assert.deepEqual(resolved.paletteHexes, ['#112233', DEFAULT_CUSTOM_AUDIO_PALETTE.highlight, '#AABBCC']);

  const vars = buildCustomAestheticCssVars(normalized);
  assert.equal(vars['--ae-play-active-bg'], '#112233');
  assert.ok(vars['--ae-bar-grad'].includes('#112233'));
  assert.ok(vars['--swatch-glow-a'].startsWith('rgba('));
  assert.ok(vars['--swatch-glow-b'].startsWith('rgba('));
});

test('buildAudioConfigExportJson outputs valid JSON with palette colors and waveform config', () => {
  assert.deepEqual(getPresetPaletteHexes('cobalt_gold'), ['#1D4ED8', '#93C5FD', '#F59E0B']);

  const builtInJson = buildAudioConfigExportJson({
    aestheticPreset: 'velvet_rose',
    visualizerMode: 'rings',
    motionMode: 'live',
    linkVoiceToAesthetic: true,
  });
  const builtInParsed = JSON.parse(builtInJson);
  assert.equal(builtInParsed.schema, 'mimi.audio-aesthetic.v1');
  assert.equal(builtInParsed.preset.id, 'velvet_rose');
  assert.deepEqual(builtInParsed.preset.colors, {
    primary: '#6B2F50',
    highlight: '#E598B4',
    accent: '#FBCFE8',
  });
  assert.deepEqual(builtInParsed.waveform, {
    visualizerMode: 'rings',
    motionMode: 'live',
    linkVoiceToAesthetic: true,
  });

  const customJson = buildAudioConfigExportJson({
    aestheticPreset: 'custom',
    visualizerMode: 'waveform',
    motionMode: 'ambient',
    linkVoiceToAesthetic: false,
    customPalette: {
      name: 'Studio Teal',
      primary: '#0f766e',
      highlight: '#5eead4',
      accent: '#fbbf24',
    },
  });
  const customParsed = JSON.parse(customJson);
  assert.equal(customParsed.preset.id, 'custom');
  assert.equal(customParsed.preset.label, 'Studio Teal');
  assert.deepEqual(customParsed.preset.colors, {
    primary: '#0F766E',
    highlight: '#5EEAD4',
    accent: '#FBBF24',
  });
  assert.deepEqual(customParsed.waveform, {
    visualizerMode: 'waveform',
    motionMode: 'ambient',
    linkVoiceToAesthetic: false,
  });
});

test('filterAestheticPresets filters by label, mood, origin badges, and multi-token queries', () => {
  assert.equal(filterAestheticPresets(AUDIO_AESTHETIC_PRESETS, '').length, 4);
  assert.equal(filterAestheticPresets(AUDIO_AESTHETIC_PRESETS, '   ').length, 4);
  assert.deepEqual(
    filterAestheticPresets(AUDIO_AESTHETIC_PRESETS, 'brutalist').map((p) => p.id),
    ['noir_ivory']
  );
  assert.deepEqual(
    filterAestheticPresets(AUDIO_AESTHETIC_PRESETS, 'candlelit').map((p) => p.id),
    ['emerald_amber']
  );
  assert.deepEqual(
    filterAestheticPresets(AUDIO_AESTHETIC_PRESETS, 'broadcast gold').map((p) => p.id),
    ['cobalt_gold']
  );
  assert.deepEqual(
    filterAestheticPresets(AUDIO_AESTHETIC_PRESETS, 'plaster rose').map((p) => p.id),
    ['velvet_rose']
  );
  assert.deepEqual(
    filterAestheticPresets(AUDIO_AESTHETIC_PRESETS, 'hushed').map((p) => p.id),
    ['velvet_rose']
  );
  assert.equal(filterAestheticPresets(AUDIO_AESTHETIC_PRESETS, 'nonexistent-keyword').length, 0);
});

test('favorite preset helpers normalize, toggle, and pin favorites to the top', () => {
  assert.deepEqual(
    normalizeFavoritePresets(['velvet_rose', 'invalid', 'velvet_rose', 'cobalt_gold']),
    ['velvet_rose', 'cobalt_gold']
  );

  const afterFirstPin = toggleFavoritePresetList([], 'cobalt_gold');
  assert.deepEqual(afterFirstPin, ['cobalt_gold']);

  const afterSecondPin = toggleFavoritePresetList(afterFirstPin, 'velvet_rose');
  assert.deepEqual(afterSecondPin, ['velvet_rose', 'cobalt_gold']);

  const sorted = sortPresetsByFavorites(AUDIO_AESTHETIC_PRESETS, afterSecondPin);
  assert.deepEqual(
    sorted.map((p) => p.id),
    ['velvet_rose', 'cobalt_gold', 'emerald_amber', 'noir_ivory']
  );

  const afterUnpin = toggleFavoritePresetList(afterSecondPin, 'velvet_rose');
  assert.deepEqual(afterUnpin, ['cobalt_gold']);
});

test('areAudioUiPreferencesEqual detects equal clones and any changed field', () => {
  const base = {
    aestheticPreset: 'emerald_amber' as const,
    visualizerMode: 'waveform' as const,
    motionMode: 'live' as const,
    linkVoiceToAesthetic: false,
    customPalette: { ...DEFAULT_CUSTOM_AUDIO_PALETTE },
    favoritePresets: ['velvet_rose' as const],
    harmonicEq: { ...DEFAULT_ACOUSTIC_EQ },
  };
  assert.equal(areAudioUiPreferencesEqual(base, base), true);
  assert.equal(
    areAudioUiPreferencesEqual(base, {
      ...base,
      customPalette: { ...base.customPalette },
      favoritePresets: [...base.favoritePresets],
      harmonicEq: { ...base.harmonicEq },
    }),
    true
  );
  assert.equal(areAudioUiPreferencesEqual(base, { ...base, motionMode: 'ambient' }), false);
  assert.equal(
    areAudioUiPreferencesEqual(base, {
      ...base,
      customPalette: { ...base.customPalette, primary: '#111111' },
    }),
    false
  );
  assert.equal(
    areAudioUiPreferencesEqual(base, { ...base, favoritePresets: ['cobalt_gold'] }),
    false
  );
  assert.equal(
    areAudioUiPreferencesEqual(base, {
      ...base,
      harmonicEq: { ...base.harmonicEq, high: 4 },
    }),
    false
  );
});

test('acoustic harmonic EQ helpers clamp bounds, compute 7-band multipliers, and export JSON', () => {
  assert.equal(ACOUSTIC_EQ_CURVES.length, 4);
  assert.equal(isAcousticEqFlat({ low: 0, mid: 0, high: 0 }), true);
  assert.equal(isAcousticEqFlat({ low: 3, mid: 0, high: 0 }), false);

  assert.deepEqual(normalizeAcousticEq({ low: 25, mid: -19, high: 3.6 }), {
    low: 12,
    mid: -12,
    high: 4,
  });

  const flatMult = computeHarmonicEqMultipliers({ low: 0, mid: 0, high: 0 });
  assert.equal(flatMult.length, 7);
  for (const m of flatMult) assert.equal(m, 1);

  const warmMult = computeHarmonicEqMultipliers({ low: 8, mid: 0, high: -6 });
  assert.ok(warmMult[0] > 1.3 && warmMult[6] < 0.75);

  const exported = JSON.parse(
    buildAudioConfigExportJson({
      aestheticPreset: 'emerald_amber',
      visualizerMode: 'waveform',
      motionMode: 'live',
      linkVoiceToAesthetic: false,
      harmonicEq: { low: 4, mid: -2, high: 6 },
    })
  );
  assert.deepEqual(exported.waveform.harmonicEq, { low: 4, mid: -2, high: 6 });
});

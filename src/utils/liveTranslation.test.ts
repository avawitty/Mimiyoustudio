import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  chunkStringsForTranslation,
  computeGaplessSchedule,
  computeRmsLevel,
  float32ToPcm16Base64,
  getTranslationLanguage,
  isSupportedLanguageCode,
  normalizeLanguageCode,
  pcm16Base64ToFloat32,
  resampleFloat32Linear,
  shouldTranslateUiText,
  SUPPORTED_TRANSLATION_LANGUAGES,
} from './liveTranslation';

describe('liveTranslation utilities', () => {
  it('supports 20+ languages including RTL languages and aliases', () => {
    assert.ok(SUPPORTED_TRANSLATION_LANGUAGES.length >= 20);
    assert.equal(normalizeLanguageCode('ES'), 'es');
    assert.equal(normalizeLanguageCode('pt-BR'), 'pt');
    assert.equal(normalizeLanguageCode('jp'), 'ja');
    assert.equal(normalizeLanguageCode('kr'), 'ko');
    assert.equal(normalizeLanguageCode('zh-CN'), 'zh');
    assert.equal(normalizeLanguageCode('ar-SA'), 'ar');
    assert.equal(normalizeLanguageCode('invalid-xx'), null);
    assert.equal(isSupportedLanguageCode('fr'), true);
    assert.equal(isSupportedLanguageCode('klingon'), false);
    assert.equal(getTranslationLanguage('ar').rtl, true);
    assert.equal(getTranslationLanguage('he').rtl, true);
    assert.equal(getTranslationLanguage('fr').rtl, undefined);
  });

  it('round-trips Float32 -> PCM16 base64 -> Float32 accurately', () => {
    const input = new Float32Array([-1.0, -0.5, 0, 0.25, 0.5, 0.999]);
    const b64 = float32ToPcm16Base64(input);
    const decoded = pcm16Base64ToFloat32(b64);
    assert.equal(decoded.length, input.length);
    for (let i = 0; i < input.length; i++) {
      assert.ok(
        Math.abs(decoded[i] - input[i]) < 0.001,
        `sample ${i}: expected ~${input[i]}, got ${decoded[i]}`
      );
    }
  });

  it('computes gapless playback schedule and RMS audio level', () => {
    const first = computeGaplessSchedule(1.0, 0, 0.25, 0.015);
    assert.ok(Math.abs(first.startAt - 1.015) < 1e-6);
    assert.ok(Math.abs(first.nextStartTime - 1.265) < 1e-6);

    const second = computeGaplessSchedule(1.05, first.nextStartTime, 0.2, 0.015);
    assert.ok(Math.abs(second.startAt - 1.265) < 1e-6);
    assert.ok(Math.abs(second.nextStartTime - 1.465) < 1e-6);

    assert.equal(computeRmsLevel(new Float32Array(0)), 0);
    assert.equal(computeRmsLevel(new Float32Array([0, 0, 0])), 0);
    assert.ok(computeRmsLevel(new Float32Array([0.5, -0.5, 0.5, -0.5])) > 0.5);
  });

  it('resamples 48kHz audio down to 16kHz preserving approximate length', () => {
    const input48k = new Float32Array(4800).fill(0.25);
    const output16k = resampleFloat32Linear(input48k, 48000, 16000);
    assert.equal(output16k.length, 1600);
    assert.ok(Math.abs(output16k[800] - 0.25) < 1e-5);
  });

  it('filters non-translatable UI tokens and batches strings cleanly', () => {
    assert.equal(shouldTranslateUiText('Read Aloud'), true);
    assert.equal(shouldTranslateUiText('The Studio'), true);
    assert.equal(shouldTranslateUiText('Mimi::you'), false);
    assert.equal(shouldTranslateUiText('PDF'), false);
    assert.equal(shouldTranslateUiText('9:16'), false);
    assert.equal(shouldTranslateUiText('@curator'), false);
    assert.equal(shouldTranslateUiText('https://www.mimi.you/z/test'), false);
    assert.equal(shouldTranslateUiText('12345'), false);

    const batches = chunkStringsForTranslation(
      ['One', 'Two', 'Three', 'Four', 'Five'],
      2,
      100
    );
    assert.deepEqual(batches, [['One', 'Two'], ['Three', 'Four'], ['Five']]);
  });
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  composeManifestImageFilter,
  computeOracleWordSchedule,
  countRevealedOracleTokens,
  tokenizeOracleProse,
} from '../src/utils/oracleRevealHelpers.ts';

test('tokenizeOracleProse preserves exact punctuation and whitespace without losing characters', () => {
  const sample = 'A red cellophane fish curls gently — revealing what was already in your palm.';
  const tokens = tokenizeOracleProse(sample);
  const reconstructed = tokens.map((t) => `${t.text}${t.trailingWhitespace}`).join('');
  assert.equal(reconstructed, sample);
  assert.equal(tokens[0].text, 'A');
  assert.equal(tokens[tokens.length - 1].text, 'palm.');
});

test('computeOracleWordSchedule caps total duration for long passages and adds punctuation breath', () => {
  const shortSchedule = computeOracleWordSchedule('Light settles. Ink breathes.', {
    baseWordDelayMs: 30,
    maxDurationMs: 2000,
    initialDelayMs: 100,
  });
  assert.equal(shortSchedule.tokens.length, 4);
  const gapAfterSentence = shortSchedule.tokens[2].revealAtMs - shortSchedule.tokens[1].revealAtMs;
  const gapNormal = shortSchedule.tokens[1].revealAtMs - shortSchedule.tokens[0].revealAtMs;
  assert.ok(gapAfterSentence > gapNormal, 'Sentence boundary should pause longer than normal word gap');

  const longText = Array.from({ length: 180 }, (_, idx) => `word${idx}`).join(' ');
  const longSchedule = computeOracleWordSchedule(longText, {
    baseWordDelayMs: 34,
    maxDurationMs: 1800,
    initialDelayMs: 80,
  });
  assert.equal(longSchedule.tokens.length, 180);
  assert.ok(
    longSchedule.tokens[longSchedule.tokens.length - 1].revealAtMs <= 1805,
    'Long passages should compress cleanly within maxDurationMs'
  );
  assert.equal(countRevealedOracleTokens(longSchedule.tokens, 0), 0);
  assert.equal(countRevealedOracleTokens(longSchedule.tokens, 2500), 180);
});

test('composeManifestImageFilter transitions cleanly from latent emulsion to settled treatment filter', () => {
  const latent = composeManifestImageFilter('latent', 'contrast(1.1)');
  assert.ok(latent?.includes('blur(12px)'));
  assert.ok(latent?.includes('contrast(1.1)'));

  const manifesting = composeManifestImageFilter('manifesting', 'contrast(1.1)');
  assert.ok(manifesting?.includes('blur(1.5px)'));
  assert.ok(manifesting?.includes('contrast(1.1)'));

  const settledWithTreatment = composeManifestImageFilter('settled', 'contrast(1.1)');
  assert.equal(settledWithTreatment, 'contrast(1.1)');

  const settledPlain = composeManifestImageFilter('settled');
  assert.equal(settledPlain, undefined);
});

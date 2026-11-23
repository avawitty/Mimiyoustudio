import test from 'node:test';
import assert from 'node:assert/strict';
import {
  tokenizeWords,
  splitSentences,
  computeDeterministicStylometry,
  extractStructuralAnnotations,
  generateDefaultLinguisticSignature,
} from './idiolectService.ts';

test('tokenizeWords correctly strips punctuation and normalizes tokens', () => {
  const text = "Travertine carries an unhurried, almost geological silence—perhaps because light doesn't bounce.";
  const tokens = tokenizeWords(text);
  assert.ok(tokens.length > 0);
  assert.ok(tokens.includes('travertine'));
  assert.ok(tokens.includes('silence'));
  assert.ok(tokens.includes('perhaps'));
  assert.ok(tokens.includes("doesn't"));
});

test('splitSentences separates sentences by terminal punctuation', () => {
  const text = 'First sentence is clear. Second sentence has depth? Third sentence declares authority!';
  const sentences = splitSentences(text);
  assert.equal(sentences.length, 3);
});

test('computeDeterministicStylometry calculates valid lexical, syntactic, and hedging metrics', () => {
  const texts = [
    'Travertine carries an unhurried silence—perhaps because light does not bounce. We must consider the stone.',
    'It feels somewhat monastic; the paper friction is deliberate.',
  ];
  const metrics = computeDeterministicStylometry(texts);

  assert.ok(metrics.totalTokens > 0);
  assert.ok(metrics.uniqueTokens > 0);
  assert.ok(metrics.typeTokenRatio > 0 && metrics.typeTokenRatio <= 1.0);
  assert.ok(metrics.averageSentenceLength > 0);
  assert.ok(metrics.hedgingDensity >= 0);
  assert.ok(metrics.punctuationCadence.dashesPer1k >= 0);
  assert.ok(metrics.punctuationCadence.semicolonsPer1k >= 0);
});

test('extractStructuralAnnotations identifies hedges, pivots, and dashes', () => {
  const text = 'The object feels somewhat monastic—not because of asceticism, but deliberate slowness.';
  const annotations = extractStructuralAnnotations(text);

  assert.ok(annotations.some((a) => a.term.toLowerCase().includes('somewhat')));
  assert.ok(annotations.some((a) => a.annotationType === 'cadence'));
});

test('generateDefaultLinguisticSignature creates a complete evidence-linked record', () => {
  const sig = generateDefaultLinguisticSignature('test_user');
  assert.equal(sig.userId, 'test_user');
  assert.ok(sig.metrics.totalTokens > 0);
  assert.ok(sig.observations.length >= 3);
  assert.ok(sig.refractions.length >= 2);
  assert.ok(sig.observations[0].evidenceQuotes.length > 0);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  composeLiveDictationText,
  formatDictationTimer,
  normalizeAudioMimeType,
} from './useInlineDictation';

test('normalizeAudioMimeType strips codec suffixes for Gemini 3.5 Transcribe', () => {
  assert.equal(normalizeAudioMimeType('audio/webm;codecs=opus'), 'audio/webm');
  assert.equal(normalizeAudioMimeType('audio/mp4; codecs="mp4a.40.2"'), 'audio/mp4');
  assert.equal(normalizeAudioMimeType('AUDIO/WAV'), 'audio/wav');
  assert.equal(normalizeAudioMimeType(''), 'audio/webm');
  assert.equal(normalizeAudioMimeType(undefined), 'audio/webm');
});

test('composeLiveDictationText merges base Composition prose with live final and interim speech', () => {
  assert.equal(
    composeLiveDictationText('', 'brushed pewter lapels', 'catching rain'),
    'brushed pewter lapels catching rain'
  );
  assert.equal(
    composeLiveDictationText('Opening study:', 'raw linen drape', 'at dusk'),
    'Opening study: raw linen drape at dusk'
  );
  assert.equal(
    composeLiveDictationText('Paragraph one.\n', 'Paragraph two'),
    'Paragraph one. Paragraph two'
  );
  assert.equal(composeLiveDictationText('Existing notes', '', ''), 'Existing notes');
});

test('formatDictationTimer formats elapsed seconds as tabular MM:SS', () => {
  assert.equal(formatDictationTimer(0), '00:00');
  assert.equal(formatDictationTimer(7), '00:07');
  assert.equal(formatDictationTimer(65), '01:05');
  assert.equal(formatDictationTimer(-3), '00:00');
});

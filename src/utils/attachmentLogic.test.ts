import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getChamberAttachmentCategories,
  getMicStatusDisplay,
  sanitizeToneSelection,
} from './attachmentLogic';

test('getChamberAttachmentCategories prioritizes journal inputs correctly', () => {
  const journalOptions = getChamberAttachmentCategories('journal');
  assert.equal(journalOptions.length, 6);
  assert.equal(journalOptions[0].key, 'image');
  assert.equal(journalOptions[0].isPrimary, true);
  assert.equal(journalOptions[1].key, 'audio');
  assert.equal(journalOptions[1].isPrimary, true);
});

test('getChamberAttachmentCategories prioritizes darkroom visual references', () => {
  const darkroomOptions = getChamberAttachmentCategories('darkroom');
  assert.equal(darkroomOptions[0].key, 'image');
  assert.equal(darkroomOptions[1].key, 'library');
});

test('getMicStatusDisplay returns correct indicators for dictating and recording', () => {
  const dictating = getMicStatusDisplay('dictating');
  assert.equal(dictating.showStopControl, true);
  assert.equal(dictating.isRecordingOrDictating, true);

  const recording = getMicStatusDisplay('recording');
  assert.equal(recording.showStopControl, true);

  const idle = getMicStatusDisplay('idle');
  assert.equal(idle.showStopControl, false);
});

test('sanitizeToneSelection falls back if tone is unknown', () => {
  assert.equal(sanitizeToneSelection('CRYPTIC', ['CHIC', 'CRYPTIC']), 'CRYPTIC');
  assert.equal(sanitizeToneSelection('UNKNOWN', ['CHIC', 'CRYPTIC']), 'CHIC');
});

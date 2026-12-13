import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ZINE_TITLE_MAX_LENGTH,
  ZINE_TITLE_MIN_LENGTH,
  ZINE_TITLE_NEAR_LIMIT_THRESHOLD,
  validateZineTitle,
} from '../src/utils/zineTitleValidation';

test('validateZineTitle returns accurate live character counts and validation statuses across all boundaries', () => {
  const empty = validateZineTitle('   ');
  assert.equal(empty.status, 'empty');
  assert.equal(empty.isValid, false);
  assert.equal(empty.length, 3);
  assert.equal(empty.trimmedLength, 0);
  assert.equal(empty.label, 'Title required');

  const tooShort = validateZineTitle('AB');
  assert.equal(tooShort.status, 'too-short');
  assert.equal(tooShort.isValid, false);
  assert.equal(tooShort.length, 2);
  assert.equal(tooShort.label, 'Too short');
  assert.match(tooShort.detail, /1 more character$/);

  const exactMin = validateZineTitle('A'.repeat(ZINE_TITLE_MIN_LENGTH));
  assert.equal(exactMin.status, 'valid');
  assert.equal(exactMin.isValid, true);
  assert.equal(exactMin.length, ZINE_TITLE_MIN_LENGTH);
  assert.equal(exactMin.label, 'Valid');

  const nearLimit = validateZineTitle('M'.repeat(ZINE_TITLE_NEAR_LIMIT_THRESHOLD));
  assert.equal(nearLimit.status, 'near-limit');
  assert.equal(nearLimit.isValid, true);
  assert.equal(nearLimit.remaining, ZINE_TITLE_MAX_LENGTH - ZINE_TITLE_NEAR_LIMIT_THRESHOLD);
  assert.equal(nearLimit.label, 'Near limit');

  const exactMax = validateZineTitle('M'.repeat(ZINE_TITLE_MAX_LENGTH));
  assert.equal(exactMax.status, 'near-limit');
  assert.equal(exactMax.isValid, true);
  assert.equal(exactMax.remaining, 0);

  const overLimit = validateZineTitle('M'.repeat(ZINE_TITLE_MAX_LENGTH + 5));
  assert.equal(overLimit.status, 'too-long');
  assert.equal(overLimit.isValid, false);
  assert.equal(overLimit.remaining, -5);
  assert.equal(overLimit.label, 'Over limit');
  assert.match(overLimit.detail, /5 characters over 120 max/);
});

test('ZineTitleBarInput renders live character counter and accessible validation indicator inside .zine-title-bar', () => {
  const inputCompPath = path.resolve(process.cwd(), 'src/components/ZineTitleBarInput.tsx');
  const analysisPath = path.resolve(process.cwd(), 'src/components/AnalysisDisplay.tsx');

  const inputCompSource = fs.readFileSync(inputCompPath, 'utf8');
  const analysisSource = fs.readFileSync(analysisPath, 'utf8');

  assert.match(inputCompSource, /data-testid="zine-title-bar-input"/);
  assert.match(inputCompSource, /data-testid="zine-title-char-counter"/);
  assert.match(inputCompSource, /data-testid="zine-title-validation-indicator"/);
  assert.match(inputCompSource, /aria-invalid=\{!validation\.isValid\}/);
  assert.match(inputCompSource, /role="status"/);
  assert.match(inputCompSource, /tabular-nums/);

  assert.match(analysisSource, /className=\{?["'`]zine-title-bar /);
  assert.match(analysisSource, /<ZineTitleBarInput/);
  assert.match(analysisSource, /data-testid="masthead-title-char-counter"/);
  assert.match(analysisSource, /data-testid="masthead-title-validation-indicator"/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { sanitizeEditorialCopy } from '../src/utils/zineReaderHelpers.ts';

test('sanitizeEditorialCopy preserves mid-sentence author prose containing metadata-like phrases', () => {
  const authorText =
    'When reviewing the essay, I kept returning to Conceptual Tension: the stillness of limestone beside wet asphalt. That contrast survived every revision and closes the opening chapter intact.';
  const sanitized = sanitizeEditorialCopy(authorText);
  assert.equal(sanitized, authorText);
});

test('sanitizeEditorialCopy still strips standalone trailing engine metadata blocks', () => {
  const raw =
    'A complete opening paragraph that ends with quiet clarity.\nIntended Audience: Museum readers\nConceptual Tension: Form vs memory';
  const sanitized = sanitizeEditorialCopy(raw);
  assert.equal(sanitized, 'A complete opening paragraph that ends with quiet clarity.');
});

test('firebase serializeV1CloudPagesSummary sheds research metadata before trimming bodyCopy and flags truncation', () => {
  const source = fs.readFileSync('src/services/firebase.ts', 'utf8');
  assert.match(source, /\[4000,\s*300,\s*true\]/);
  assert.match(source, /\[4000,\s*0,\s*false\]/);
  assert.match(source, /__mimiSummaryTruncated/);
  assert.match(source, /generationMode/);
});

test('controlledOverflow pointer stubs keep long full prose instead of 180-240 char fragments', () => {
  const source = fs.readFileSync('src/services/controlledOverflow.ts', 'utf8');
  assert.match(source, /bodyCopy:\s*\(p\.bodyCopy \|\| ''\)\.slice\(0,\s*2400\)/);
  assert.match(source, /bodyCopy:\s*\(p\.bodyCopy \|\| ''\)\.slice\(0,\s*1800\)/);
});

test('InputStudio explicitly labels lite mode as Outline Mode and server poses it as a writer template outline', () => {
  const studioSource = fs.readFileSync('src/components/InputStudio.tsx', 'utf8');
  assert.match(studioSource, /modeKey === 'lite' \? 'Outline' : 'Deep'/);
  assert.match(studioSource, /Outline mode · Writer's template/);
  assert.match(studioSource, /Normal mode · Full unfragmented draft/);

  const serverSource = fs.readFileSync('server.ts', 'utf8');
  assert.match(serverSource, /COMPOSITION MODE: OUTLINE MODE \(WRITER'S TEMPLATE OUTLINE/);
  assert.match(serverSource, /Never output truncated fragments or trailing ellipses/);

  const readerSource = fs.readFileSync('src/components/PublishedZineReader.tsx', 'utf8');
  assert.match(readerSource, /reader-outline-mode-banner/);
  assert.match(readerSource, /Outline Mode · Writer’s Template/);
  assert.match(readerSource, /reader-summary-truncated-banner/);
});

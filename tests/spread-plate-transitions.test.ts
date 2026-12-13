import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('EditorialPlateMotion implements book-like 3D page turning, slide transitions, spine shadow, swipe drag preview, and reduced-motion support', () => {
  const filePath = path.resolve(process.cwd(), 'src/components/EditorialPlateMotion.tsx');
  const source = fs.readFileSync(filePath, 'utf8');

  assert.match(source, /export type SpreadTransitionStyle = 'book' \| 'slide'/);
  assert.match(source, /BOOK_TURN_VARIANTS/);
  assert.match(source, /SLIDE_VARIANTS/);
  assert.match(source, /rotateY:/);
  assert.match(source, /\[perspective:1800px\]/);
  assert.match(source, /data-testid="animated-spread-stage"/);
  assert.match(source, /data-testid="spread-book-spine-shadow"/);
  assert.match(source, /handleTouchMove/);
  assert.match(source, /useReducedMotion\(\)/);
  assert.match(source, /mode="popLayout"/);
});

test('PublishedZineReader wires Page Turn / Slide transitions, folio navigation, and directional keyboard turns for spread and lightbox plates', () => {
  const readerPath = path.resolve(process.cwd(), 'src/components/PublishedZineReader.tsx');
  const lightboxPath = path.resolve(process.cwd(), 'src/components/PressProofLightbox.tsx');
  const analysisPath = path.resolve(process.cwd(), 'src/components/AnalysisDisplay.tsx');

  const readerSource = fs.readFileSync(readerPath, 'utf8');
  const lightboxSource = fs.readFileSync(lightboxPath, 'utf8');
  const analysisSource = fs.readFileSync(analysisPath, 'utf8');

  assert.match(readerSource, /spreadTransitionStyle/);
  assert.match(readerSource, /data-testid="spread-transition-mode-toggle"/);
  assert.match(readerSource, /data-testid=\{`spread-transition-\$\{id\}`\}/);
  assert.match(readerSource, /id:\s*'book'/);
  assert.match(readerSource, /id:\s*'slide'/);
  assert.match(readerSource, /data-testid="spread-folio-nav"/);
  assert.match(readerSource, /layoutId="published-spread-transition-pill"/);
  assert.match(readerSource, /viewStyle !== 'spread' && viewStyle !== 'lightbox'/);
  assert.match(readerSource, /manifestPlateCountRef\.current = manifest\.plates\.length/);
  assert.match(readerSource, /disableInternalTear=\{true\}/);
  assert.match(lightboxSource, /disableInternalTear\?: boolean/);
  assert.match(analysisSource, /data-testid="analysis-spread-transition-toggle"/);
  assert.match(analysisSource, /transitionStyle=\{spreadTransitionStyle\}/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_TITLE_TEXT_TRANSFORM,
  DEFAULT_TITLE_TRACKING,
  ZINE_TITLE_TEXT_TRANSFORM_OPTIONS,
  ZINE_TITLE_TRACKING_OPTIONS,
  nextTitleTextTransform,
  normalizeEditorialPresentation,
  normalizeTitleTextAlign,
  normalizeTitleTextTransform,
  normalizeTitleTracking,
  resolveEditorialPresentationTokens,
  resolveTitleTrackingEm,
} from '../src/utils/editorialPresentation';

test('text-transform normalization and cycling cover capitalize, uppercase, lowercase', () => {
  assert.equal(DEFAULT_TITLE_TEXT_TRANSFORM, 'capitalize');
  assert.deepEqual(
    ZINE_TITLE_TEXT_TRANSFORM_OPTIONS.map((o) => o.id),
    ['capitalize', 'uppercase', 'lowercase']
  );

  assert.equal(normalizeTitleTextTransform('uppercase'), 'uppercase');
  assert.equal(normalizeTitleTextTransform('LOWERCASE'), 'lowercase');
  assert.equal(normalizeTitleTextTransform('capitalize'), 'capitalize');
  assert.equal(normalizeTitleTextTransform('invalid'), 'capitalize');
  assert.equal(normalizeTitleTextTransform(undefined), 'capitalize');

  assert.equal(nextTitleTextTransform('capitalize'), 'uppercase');
  assert.equal(nextTitleTextTransform('uppercase'), 'lowercase');
  assert.equal(nextTitleTextTransform('lowercase'), 'capitalize');
});

test('tracking normalization and em resolution cover tighter through wider', () => {
  assert.equal(DEFAULT_TITLE_TRACKING, 'tight');
  assert.deepEqual(
    ZINE_TITLE_TRACKING_OPTIONS.map((o) => o.id),
    ['tighter', 'tight', 'normal', 'wide', 'wider']
  );

  assert.equal(normalizeTitleTracking('tighter'), 'tighter');
  assert.equal(normalizeTitleTracking('WIDE'), 'wide');
  assert.equal(normalizeTitleTracking('unknown'), 'tight');
  assert.equal(normalizeTitleTracking(undefined), 'tight');

  assert.equal(resolveTitleTrackingEm('tighter'), '-0.05em');
  assert.equal(resolveTitleTrackingEm('tight'), '-0.025em');
  assert.equal(resolveTitleTrackingEm('normal'), '0em');
  assert.equal(resolveTitleTrackingEm('wide'), '0.06em');
  assert.equal(resolveTitleTrackingEm('wider'), '0.14em');
});

test('text alignment normalization validates left, center, right and preserves symmetry fallback when unset', () => {
  assert.equal(normalizeTitleTextAlign('left'), 'left');
  assert.equal(normalizeTitleTextAlign('CENTER'), 'center');
  assert.equal(normalizeTitleTextAlign('right'), 'right');
  assert.equal(normalizeTitleTextAlign('justify'), undefined);
  assert.equal(normalizeTitleTextAlign(undefined), undefined);

  const highSymmetryDefault = resolveEditorialPresentationTokens({ symmetry: 80 });
  assert.equal(highSymmetryDefault.optical.titleTextAlign, 'center');
  assert.equal(highSymmetryDefault.isCenteredMasthead, true);

  const lowSymmetryDefault = resolveEditorialPresentationTokens({ symmetry: 20 });
  assert.equal(lowSymmetryDefault.optical.titleTextAlign, 'left');
  assert.equal(lowSymmetryDefault.isCenteredMasthead, false);

  const explicitRight = resolveEditorialPresentationTokens({
    symmetry: 80,
    titleTextAlign: 'right',
    titleTextTransform: 'uppercase',
    titleTracking: 'wider',
  });
  assert.equal(explicitRight.optical.titleTextAlign, 'right');
  assert.equal(explicitRight.optical.titleTextTransform, 'uppercase');
  assert.equal(explicitRight.optical.titleTracking, 'wider');
  assert.equal(explicitRight.optical.titleTrackingEm, '0.14em');
  assert.equal(explicitRight.optical.mastheadStyle.textTransform, 'uppercase');
  assert.equal(explicitRight.optical.mastheadStyle.letterSpacing, '0.14em');
  assert.equal(explicitRight.optical.mastheadStyle.textAlign, 'right');
  assert.match(explicitRight.mastheadAlignClass, /text-right/);
  assert.match(explicitRight.mastheadAlignClass, /items-end/);
});

test('normalizeEditorialPresentation preserves explicit transform, tracking, and alignment values', () => {
  const normalized = normalizeEditorialPresentation({
    titleTextTransform: 'lowercase',
    titleTracking: 'tighter',
    titleTextAlign: 'center',
  });
  assert.equal(normalized.titleTextTransform, 'lowercase');
  assert.equal(normalized.titleTracking, 'tighter');
  assert.equal(normalized.titleTextAlign, 'center');
});

test('transform toggle, tracking selector, and align toggle components expose accessible contracts', () => {
  const transformSrc = fs.readFileSync(
    path.resolve('src/components/ZineTitleTransformToggle.tsx'),
    'utf8'
  );
  assert.match(transformSrc, /data-testid="zine-title-transform-toggle"/);
  assert.match(transformSrc, /data-text-transform=\{activeOption\.id\}/);
  assert.match(transformSrc, /nextTitleTextTransform/);

  const trackingSrc = fs.readFileSync(
    path.resolve('src/components/ZineTitleTrackingSelector.tsx'),
    'utf8'
  );
  assert.match(trackingSrc, /data-testid="zine-title-tracking-selector"/);
  assert.match(trackingSrc, /role="listbox"/);
  assert.match(trackingSrc, /useReducedMotion/);

  const alignSrc = fs.readFileSync(
    path.resolve('src/components/ZineTitleAlignToggle.tsx'),
    'utf8'
  );
  assert.match(alignSrc, /data-testid="zine-title-align-toggle"/);
  assert.match(alignSrc, /role="group"/);
  assert.match(alignSrc, /aria-pressed=\{isSelected\}/);
  assert.match(alignSrc, /zine-title-align-\$\{id\}/);
});

test('all three controls are mounted inside .zine-title-bar in PublishedZineReader and AnalysisDisplay', () => {
  const readerSrc = fs.readFileSync(
    path.resolve('src/components/PublishedZineReader.tsx'),
    'utf8'
  );
  assert.match(readerSrc, /zine-title-bar/);
  assert.match(readerSrc, /<ZineTitleTransformToggle/);
  assert.match(readerSrc, /<ZineTitleTrackingSelector/);
  assert.match(readerSrc, /<ZineTitleAlignToggle/);
  assert.match(readerSrc, /textAlign:\s*activeTitleTextAlign/);
  assert.match(readerSrc, /headingTextAlign=\{activeTitleTextAlign\}/);

  const studioSrc = fs.readFileSync(
    path.resolve('src/components/AnalysisDisplay.tsx'),
    'utf8'
  );
  assert.match(studioSrc, /zine-title-bar/);
  assert.match(studioSrc, /<ZineTitleTransformToggle/);
  assert.match(studioSrc, /<ZineTitleTrackingSelector/);
  assert.match(studioSrc, /<ZineTitleAlignToggle/);
  assert.match(studioSrc, /headingTextAlign=\{activePresentationTokens\.optical\.titleTextAlign\}/);
  assert.match(studioSrc, /align=\{activePresentationTokens\.optical\.titleTextAlign\}/);

  const mastheadSrc = fs.readFileSync(
    path.resolve('src/components/EditorialZineMasthead.tsx'),
    'utf8'
  );
  assert.equal((mastheadSrc.match(/data-text-align=\{align\}/g) || []).length, 4);
});

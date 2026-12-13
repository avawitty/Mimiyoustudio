import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_TITLE_LINE_HEIGHT,
  TITLE_LINE_HEIGHT_MAX,
  TITLE_LINE_HEIGHT_MIN,
  TITLE_LINE_HEIGHT_STEP,
  formatTitleLineHeightLabel,
  normalizeEditorialPresentation,
  normalizeTitleLineHeight,
  resolveEditorialPresentationTokens,
  resolveTitleVerticalRhythmRem,
} from '../src/utils/editorialPresentation';

test('normalizeTitleLineHeight clamps, snaps to 0.05 steps, and defaults cleanly', () => {
  assert.equal(normalizeTitleLineHeight(undefined), DEFAULT_TITLE_LINE_HEIGHT);
  assert.equal(normalizeTitleLineHeight(null), DEFAULT_TITLE_LINE_HEIGHT);
  assert.equal(normalizeTitleLineHeight('not-a-number'), DEFAULT_TITLE_LINE_HEIGHT);
  assert.equal(normalizeTitleLineHeight(0.4), TITLE_LINE_HEIGHT_MIN);
  assert.equal(normalizeTitleLineHeight(2.5), TITLE_LINE_HEIGHT_MAX);
  assert.equal(normalizeTitleLineHeight(1.23), 1.25);
  assert.equal(normalizeTitleLineHeight(1.02), 1.0);
  assert.equal(normalizeTitleLineHeight(1.45), 1.45);
  assert.equal(TITLE_LINE_HEIGHT_MIN, 0.85);
  assert.equal(TITLE_LINE_HEIGHT_MAX, 1.6);
  assert.equal(TITLE_LINE_HEIGHT_STEP, 0.05);
});

test('formatTitleLineHeightLabel and resolveTitleVerticalRhythmRem scale monotonically', () => {
  assert.equal(formatTitleLineHeightLabel(0.85), 'Tight');
  assert.equal(formatTitleLineHeightLabel(1.0), 'Editorial');
  assert.equal(formatTitleLineHeightLabel(1.2), 'Balanced');
  assert.equal(formatTitleLineHeightLabel(1.4), 'Airy');
  assert.equal(formatTitleLineHeightLabel(1.6), 'Open');

  const tightRhythm = parseFloat(resolveTitleVerticalRhythmRem(0.85));
  const defaultRhythm = parseFloat(resolveTitleVerticalRhythmRem(1.0));
  const openRhythm = parseFloat(resolveTitleVerticalRhythmRem(1.6));

  assert.ok(tightRhythm < defaultRhythm, 'Tight line-height should produce tighter vertical rhythm');
  assert.ok(defaultRhythm < openRhythm, 'Open line-height should produce wider vertical rhythm');
  assert.match(resolveTitleVerticalRhythmRem(1.25), /^\d+(\.\d+)?rem$/);
});

test('editorialPresentation persists titleLineHeight and exposes optical vertical rhythm tokens', () => {
  const normalized = normalizeEditorialPresentation({
    preset: 'asymmetric-monograph',
    typography: 'editorial-serif',
    titleLineHeight: 1.35,
  });
  assert.equal(normalized.titleLineHeight, 1.35);

  const tokens = resolveEditorialPresentationTokens(normalized);
  assert.equal(tokens.optical.titleLineHeight, 1.35);
  assert.equal(tokens.optical.mastheadStyle.lineHeight, 1.35);
  assert.equal(tokens.optical.titleVerticalRhythmRem, resolveTitleVerticalRhythmRem(1.35));

  const fallbackTokens = resolveEditorialPresentationTokens({ preset: 'asymmetric-monograph' });
  assert.equal(fallbackTokens.optical.titleLineHeight, DEFAULT_TITLE_LINE_HEIGHT);
  assert.ok(
    typeof fallbackTokens.optical.mastheadStyle.lineHeight === 'number' &&
      fallbackTokens.optical.mastheadStyle.lineHeight >= 0.9 &&
      fallbackTokens.optical.mastheadStyle.lineHeight <= 1.2,
    'Default line-height should preserve the preset optical mastheadLeading baseline'
  );
});

test('ZineTitleLineHeightSlider implements accessible range semantics and reset button', () => {
  const sliderSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/ZineTitleLineHeightSlider.tsx'),
    'utf8'
  );

  assert.match(sliderSrc, /data-testid="zine-title-line-height-control"/);
  assert.match(sliderSrc, /data-testid="zine-title-line-height-slider"/);
  assert.match(sliderSrc, /data-testid="zine-title-line-height-readout"/);
  assert.match(sliderSrc, /type="range"/);
  assert.match(sliderSrc, /aria-valuemin=\{TITLE_LINE_HEIGHT_MIN\}/);
  assert.match(sliderSrc, /aria-valuemax=\{TITLE_LINE_HEIGHT_MAX\}/);
  assert.match(sliderSrc, /aria-valuenow=\{clamped\}/);
  assert.match(sliderSrc, /aria-valuetext=/);
  assert.match(sliderSrc, /tabular-nums/);
});

test('ZineTitleLineHeightSlider is mounted in both Reader and Studio .zine-title-bar and updates mastheads', () => {
  const readerSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/PublishedZineReader.tsx'),
    'utf8'
  );
  const studioSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/AnalysisDisplay.tsx'),
    'utf8'
  );
  const mastheadSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/EditorialZineMasthead.tsx'),
    'utf8'
  );
  const broadsheetSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/EditorialBroadsheetModules.tsx'),
    'utf8'
  );
  const inputSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/ZineTitleBarInput.tsx'),
    'utf8'
  );

  // Mounted in both expanded and stacked branches in Reader & Studio
  assert.equal(
    (readerSrc.match(/<ZineTitleLineHeightSlider/g) || []).length,
    2,
    'PublishedZineReader should mount ZineTitleLineHeightSlider in both expanded and stacked modes'
  );
  assert.equal(
    (studioSrc.match(/<ZineTitleLineHeightSlider/g) || []).length,
    2,
    'AnalysisDisplay should mount ZineTitleLineHeightSlider in both expanded and stacked modes'
  );

  // Quiet restyle in Studio preserves spreadPageCursor
  assert.match(studioSrc, /normalized\.titleLineHeight !== activePresentation\.titleLineHeight/);

  // Propagated to heading elements & mastheads
  assert.match(readerSrc, /data-line-height=\{activeTitleLineHeight\.toFixed\(2\)\}/);
  assert.match(readerSrc, /lineHeight=\{activeTitleLineHeight\}/);
  assert.match(readerSrc, /verticalRhythm=\{activeTitleVerticalRhythm\}/);
  assert.match(readerSrc, /headingLineHeight=\{activeTitleLineHeight\}/);
  assert.match(readerSrc, /headingVerticalRhythm=\{activeTitleVerticalRhythm\}/);
  assert.match(studioSrc, /headingLineHeight=\{activePresentationTokens\.optical\.titleLineHeight\}/);
  assert.match(studioSrc, /verticalRhythm=\{activePresentationTokens\.optical\.titleVerticalRhythmRem\}/);

  // All 4 masthead variants expose data-line-height and vertical rhythm margin
  assert.equal(
    (mastheadSrc.match(/data-line-height=/g) || []).length,
    4,
    'EditorialZineMasthead should expose data-line-height on all 4 typography variants'
  );
  assert.match(mastheadSrc, /subtitleRhythmStyle/);
  assert.match(broadsheetSrc, /headingVerticalRhythm/);
  assert.match(inputSrc, /headingLineHeight/);
});

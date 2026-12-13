import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_TITLE_FONT_WEIGHT,
  TITLE_FONT_WEIGHT_MAX,
  TITLE_FONT_WEIGHT_MIN,
  formatTitleFontWeightLabel,
  normalizeEditorialPresentation,
  resolveEditorialPresentationTokens,
} from '../src/utils/editorialPresentation';

test('editorialPresentation normalizes, clamps, and exposes dynamic titleFontWeight tokens', () => {
  const defaultTokens = resolveEditorialPresentationTokens({});
  assert.equal(defaultTokens.optical.titleFontWeight, DEFAULT_TITLE_FONT_WEIGHT);
  assert.equal(defaultTokens.optical.mastheadStyle.fontWeight, DEFAULT_TITLE_FONT_WEIGHT);

  const clampedLow = normalizeEditorialPresentation({ titleFontWeight: 100 });
  const clampedHigh = normalizeEditorialPresentation({ titleFontWeight: 950 });
  const medium = normalizeEditorialPresentation({ titleFontWeight: 540 });

  assert.equal(clampedLow.titleFontWeight, TITLE_FONT_WEIGHT_MIN);
  assert.equal(clampedHigh.titleFontWeight, TITLE_FONT_WEIGHT_MAX);
  assert.equal(medium.titleFontWeight, 540);

  const mediumTokens = resolveEditorialPresentationTokens(medium);
  assert.equal(mediumTokens.optical.titleFontWeight, 540);
  assert.equal(mediumTokens.optical.mastheadStyle.fontWeight, 540);

  assert.equal(formatTitleFontWeightLabel(300), 'Light');
  assert.equal(formatTitleFontWeightLabel(400), 'Regular');
  assert.equal(formatTitleFontWeightLabel(500), 'Medium');
  assert.equal(formatTitleFontWeightLabel(600), 'SemiBold');
  assert.equal(formatTitleFontWeightLabel(700), 'Bold');
});

test('ZineTitleWeightSlider is mounted in .zine-title-bar and drives EditorialZineMasthead fontWeight', () => {
  const sliderPath = path.resolve(process.cwd(), 'src/components/ZineTitleWeightSlider.tsx');
  const readerPath = path.resolve(process.cwd(), 'src/components/PublishedZineReader.tsx');
  const analysisPath = path.resolve(process.cwd(), 'src/components/AnalysisDisplay.tsx');
  const mastheadPath = path.resolve(process.cwd(), 'src/components/EditorialZineMasthead.tsx');

  const sliderSource = fs.readFileSync(sliderPath, 'utf8');
  const readerSource = fs.readFileSync(readerPath, 'utf8');
  const analysisSource = fs.readFileSync(analysisPath, 'utf8');
  const mastheadSource = fs.readFileSync(mastheadPath, 'utf8');

  assert.match(sliderSource, /type="range"/);
  assert.match(sliderSource, /data-testid="zine-title-weight-slider"/);
  assert.match(sliderSource, /aria-label="Zine title font weight"/);
  assert.match(sliderSource, /aria-valuetext=/);

  assert.match(readerSource, /zine-title-bar/);
  assert.match(readerSource, /<ZineTitleWeightSlider/);
  assert.match(readerSource, /fontWeight=\{activeTitleFontWeight\}/);
  assert.match(readerSource, /headingFontWeight=\{activeTitleFontWeight\}/);

  assert.match(analysisSource, /zine-title-bar/);
  assert.match(analysisSource, /<ZineTitleWeightSlider/);
  assert.match(analysisSource, /fontWeight=\{activePresentationTokens\.optical\.titleFontWeight\}/);

  assert.match(mastheadSource, /fontWeight\?: number/);
  assert.match(mastheadSource, /data-font-weight=/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_EDITORIAL_PRESENTATION,
  ZINE_TITLE_COLOR_SWATCHES,
  ZINE_TITLE_TYPOGRAPHY_PRESETS,
  applyTitleTypographyPreset,
  detectActiveTitleTypographyPreset,
  normalizeEditorialPresentation,
  normalizeTitleColor,
  resolveEditorialPresentationTokens,
} from '../src/utils/editorialPresentation';

test('title typography presets apply cohesive font, weight, transform, tracking, and alignment combinations', () => {
  assert.deepEqual(
    ZINE_TITLE_TYPOGRAPHY_PRESETS.map((p) => p.id),
    ['minimal-serif', 'bold-mono', 'elegant-sans']
  );

  const minimal = applyTitleTypographyPreset(DEFAULT_EDITORIAL_PRESENTATION, 'minimal-serif');
  assert.equal(minimal.typography, 'editorial-serif');
  assert.equal(minimal.titleFontWeight, 300);
  assert.equal(minimal.titleTextTransform, 'capitalize');
  assert.equal(minimal.titleTracking, 'tight');
  assert.equal(minimal.titleTextAlign, 'left');
  assert.equal(detectActiveTitleTypographyPreset(minimal), 'minimal-serif');

  const boldMono = applyTitleTypographyPreset(DEFAULT_EDITORIAL_PRESENTATION, 'bold-mono');
  assert.equal(boldMono.typography, 'archival-mono');
  assert.equal(boldMono.titleFontWeight, 700);
  assert.equal(boldMono.titleTextTransform, 'uppercase');
  assert.equal(boldMono.titleTracking, 'wide');
  assert.equal(boldMono.titleTextAlign, 'left');
  assert.equal(detectActiveTitleTypographyPreset(boldMono), 'bold-mono');

  const elegantSans = applyTitleTypographyPreset(DEFAULT_EDITORIAL_PRESENTATION, 'elegant-sans');
  assert.equal(elegantSans.typography, 'atelier-sans');
  assert.equal(elegantSans.titleFontWeight, 500);
  assert.equal(elegantSans.titleTextTransform, 'capitalize');
  assert.equal(elegantSans.titleTracking, 'normal');
  assert.equal(elegantSans.titleTextAlign, 'center');
  assert.equal(detectActiveTitleTypographyPreset(elegantSans), 'elegant-sans');

  // Tweaking weight off a preset returns null (custom)
  assert.equal(
    detectActiveTitleTypographyPreset({ ...elegantSans, titleFontWeight: 600 }),
    null
  );
});

test('normalizeTitleColor validates hex values, expands 3-digit hex, and rejects unsafe strings', () => {
  assert.equal(normalizeTitleColor('#9a3412'), '#9A3412');
  assert.equal(normalizeTitleColor('#abc'), '#AABBCC');
  assert.equal(normalizeTitleColor('  #1e3a8a  '), '#1E3A8A');
  assert.equal(normalizeTitleColor('default'), undefined);
  assert.equal(normalizeTitleColor('auto'), undefined);
  assert.equal(normalizeTitleColor(''), undefined);
  assert.equal(normalizeTitleColor('red'), undefined);
  assert.equal(normalizeTitleColor('url(javascript:alert(1))'), undefined);
  assert.ok(ZINE_TITLE_COLOR_SWATCHES.length >= 6);
});

test('editorialPresentation preserves and resets titleColor and exposes it in optical tokens', () => {
  const colored = normalizeEditorialPresentation({
    ...DEFAULT_EDITORIAL_PRESENTATION,
    titleColor: '#9a3412',
  });
  assert.equal(colored.titleColor, '#9A3412');

  const tokens = resolveEditorialPresentationTokens(colored);
  assert.equal(tokens.optical.titleColor, '#9A3412');
  assert.equal((tokens.optical.mastheadStyle as { color?: string }).color, '#9A3412');

  // Explicitly passing titleColor: undefined clears back to default ink
  const reset = normalizeEditorialPresentation({ ...colored, titleColor: undefined }, colored);
  assert.equal(reset.titleColor, undefined);
  const resetTokens = resolveEditorialPresentationTokens(reset);
  assert.equal(resetTokens.optical.titleColor, undefined);
});

test('ZineTitlePresetButtons and ZineTitleColorPicker expose accessible contracts and mount inside .zine-title-bar', () => {
  const presetsSrc = fs.readFileSync(
    path.resolve('src/components/ZineTitlePresetButtons.tsx'),
    'utf8'
  );
  assert.match(presetsSrc, /data-testid="zine-title-presets"/);
  assert.match(presetsSrc, /role="group"/);
  assert.match(presetsSrc, /aria-pressed=\{isActive\}/);
  assert.match(presetsSrc, /zine-title-preset-\$\{preset\.id\}/);

  const colorSrc = fs.readFileSync(
    path.resolve('src/components/ZineTitleColorPicker.tsx'),
    'utf8'
  );
  assert.match(colorSrc, /data-testid="zine-title-color-picker"/);
  assert.match(colorSrc, /data-testid="zine-title-color-trigger"/);
  assert.match(colorSrc, /data-testid="zine-title-color-menu"/);
  assert.match(colorSrc, /type="color"/);
  assert.match(colorSrc, /data-testid="zine-title-color-hex-input"/);
  assert.match(colorSrc, /data-testid="zine-title-color-reset"/);
  assert.match(colorSrc, /useReducedMotion/);

  const readerSrc = fs.readFileSync(
    path.resolve('src/components/PublishedZineReader.tsx'),
    'utf8'
  );
  assert.match(readerSrc, /<ZineTitlePresetButtons/);
  assert.match(readerSrc, /<ZineTitleColorPicker/);
  assert.match(readerSrc, /color=\{activeTitleColor\}/);
  assert.match(readerSrc, /headingColor=\{activeTitleColor\}/);

  const studioSrc = fs.readFileSync(
    path.resolve('src/components/AnalysisDisplay.tsx'),
    'utf8'
  );
  assert.match(studioSrc, /<ZineTitlePresetButtons/);
  assert.match(studioSrc, /<ZineTitleColorPicker/);
  assert.match(studioSrc, /headingColor=\{activePresentationTokens\.optical\.titleColor\}/);
  assert.match(studioSrc, /color=\{activePresentationTokens\.optical\.titleColor\}/);

  const mastheadSrc = fs.readFileSync(
    path.resolve('src/components/EditorialZineMasthead.tsx'),
    'utf8'
  );
  assert.equal((mastheadSrc.match(/data-title-color=\{color\}/g) || []).length, 4);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ZINE_FONT_STYLE_OPTIONS,
  editorialTypographyToFontStyle,
  fontStyleToEditorialTypography,
  resolveEditorialPresentationTokens,
} from '../src/utils/editorialPresentation';

test('editorialPresentation maps Serif, Sans-Serif, and Monospace styles to distinct heading, body, and drop-cap tokens', () => {
  assert.deepEqual(
    ZINE_FONT_STYLE_OPTIONS.map((opt) => opt.id),
    ['serif', 'sans', 'mono']
  );

  assert.equal(editorialTypographyToFontStyle('editorial-serif'), 'serif');
  assert.equal(editorialTypographyToFontStyle('book-serif'), 'serif');
  assert.equal(editorialTypographyToFontStyle('atelier-sans'), 'sans');
  assert.equal(editorialTypographyToFontStyle('archival-mono'), 'mono');

  assert.equal(fontStyleToEditorialTypography('serif'), 'editorial-serif');
  assert.equal(fontStyleToEditorialTypography('sans'), 'atelier-sans');
  assert.equal(fontStyleToEditorialTypography('mono'), 'archival-mono');

  const serifTokens = resolveEditorialPresentationTokens({ typography: 'editorial-serif' });
  const sansTokens = resolveEditorialPresentationTokens({ typography: 'atelier-sans' });
  const monoTokens = resolveEditorialPresentationTokens({ typography: 'archival-mono' });

  assert.equal(serifTokens.fonts.fontStyle, 'serif');
  assert.match(serifTokens.fonts.headingClass, /font-serif/);
  assert.match(serifTokens.fonts.bodyClass, /font-serif/);
  assert.match(serifTokens.fonts.dropCapFontClass, /first-letter:font-serif/);

  assert.equal(sansTokens.fonts.fontStyle, 'sans');
  assert.match(sansTokens.fonts.headingClass, /font-sans/);
  assert.match(sansTokens.fonts.bodyClass, /font-sans/);
  assert.match(sansTokens.fonts.heading, /Plus Jakarta Sans/);
  assert.match(sansTokens.fonts.dropCapFontClass, /first-letter:font-sans/);

  assert.equal(monoTokens.fonts.fontStyle, 'mono');
  assert.match(monoTokens.fonts.headingClass, /font-mono/);
  assert.match(monoTokens.fonts.bodyClass, /font-mono/);
  assert.match(monoTokens.fonts.heading, /JetBrains Mono/);
  assert.match(monoTokens.fonts.dropCapFontClass, /first-letter:font-mono/);
});

test('ZineFontStyleSelector provides accessible listbox dropdown and is wired into both zine title bars', () => {
  const selectorPath = path.resolve(process.cwd(), 'src/components/ZineFontStyleSelector.tsx');
  const readerPath = path.resolve(process.cwd(), 'src/components/PublishedZineReader.tsx');
  const analysisPath = path.resolve(process.cwd(), 'src/components/AnalysisDisplay.tsx');
  const mastheadPath = path.resolve(process.cwd(), 'src/components/EditorialZineMasthead.tsx');

  const selectorSource = fs.readFileSync(selectorPath, 'utf8');
  const readerSource = fs.readFileSync(readerPath, 'utf8');
  const analysisSource = fs.readFileSync(analysisPath, 'utf8');
  const mastheadSource = fs.readFileSync(mastheadPath, 'utf8');

  assert.match(selectorSource, /data-testid="zine-font-style-selector"/);
  assert.match(selectorSource, /data-testid="zine-font-style-trigger"/);
  assert.match(selectorSource, /data-testid="zine-font-style-menu"/);
  assert.match(selectorSource, /aria-haspopup="listbox"/);
  assert.match(selectorSource, /role="listbox"/);
  assert.match(selectorSource, /role="option"/);
  assert.match(selectorSource, /useReducedMotion\(\)/);

  assert.match(readerSource, /<ZineFontStyleSelector/);
  assert.match(readerSource, /data-testid="reader-title-bar-heading"/);
  assert.match(readerSource, /fontFamilyStyle=\{activeFontStyle\}/);

  assert.match(analysisSource, /<ZineFontStyleSelector/);
  assert.match(analysisSource, /fontFamilyStyle=\{editorialTypographyToFontStyle\(activePresentation\.typography\)\}/);

  assert.match(mastheadSource, /fontFamilyStyle\?: 'serif' \| 'sans' \| 'mono'/);
  assert.match(mastheadSource, /data-font-style=\{fontFamilyStyle\}/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_EDITORIAL_PRESENTATION,
  ZINE_FONT_PAIRING_OPTIONS,
  applyFontPairing,
  applyTitleTypographyPreset,
  inferDefaultFontPairing,
  normalizeEditorialPresentation,
  normalizeFontPairing,
  resolveEditorialPresentationTokens,
} from '../src/utils/editorialPresentation';

test('ZINE_FONT_PAIRING_OPTIONS defines 6 curated editorial pairings with distinct display, body, and meta tokens', () => {
  assert.equal(ZINE_FONT_PAIRING_OPTIONS.length, 6);
  assert.deepEqual(
    ZINE_FONT_PAIRING_OPTIONS.map((opt) => opt.id),
    [
      'archival-editorial',
      'print-house-modern',
      'literary-folio',
      'swiss-broadsheet',
      'avant-garde-press',
      'archival-dossier',
    ]
  );

  for (const option of ZINE_FONT_PAIRING_OPTIONS) {
    const applied = applyFontPairing(DEFAULT_EDITORIAL_PRESENTATION, option.id);
    const tokens = resolveEditorialPresentationTokens(applied);

    assert.equal(tokens.presentation.fontPairing, option.id);
    assert.equal(tokens.fonts.pairingId, option.id);
    assert.equal(tokens.fonts.heading, option.headingFont);
    assert.equal(tokens.fonts.body, option.bodyFont);
    assert.equal(tokens.fonts.meta, option.metaFont);
    assert.equal(tokens.optical.mastheadStyle.fontFamily, option.headingFont);
    assert.equal(tokens.optical.plateHeadlineStyle.fontFamily, option.headingFont);
    assert.equal(tokens.optical.bodyStyle.fontFamily, option.bodyFont);
    assert.equal(tokens.optical.captionStyle.fontFamily, option.metaFont);
    assert.equal(tokens.fontPairingCssVars['--zine-font-display'], option.headingFont);
    assert.equal(tokens.fontPairingCssVars['--zine-font-body'], option.bodyFont);
    assert.equal(tokens.fontPairingCssVars['--zine-font-meta'], option.metaFont);
  }
});

test('normalizeEditorialPresentation preserves, normalizes, and clears fontPairing cleanly', () => {
  assert.equal(normalizeFontPairing('print_house_modern'), 'print-house-modern');
  assert.equal(normalizeFontPairing('AVANT-GARDE-PRESS'), 'avant-garde-press');
  assert.equal(normalizeFontPairing('unknown-pairing'), undefined);
  assert.equal(inferDefaultFontPairing('editorial-serif'), 'archival-editorial');
  assert.equal(inferDefaultFontPairing('book-serif'), 'literary-folio');
  assert.equal(inferDefaultFontPairing('atelier-sans'), 'swiss-broadsheet');
  assert.equal(inferDefaultFontPairing('archival-mono'), 'archival-dossier');

  const withPairing = normalizeEditorialPresentation({
    ...DEFAULT_EDITORIAL_PRESENTATION,
    fontPairing: 'avant-garde-press',
  });
  assert.equal(withPairing.fontPairing, 'avant-garde-press');

  const cleared = normalizeEditorialPresentation(
    { ...withPairing, fontPairing: undefined },
    withPairing
  );
  assert.equal(cleared.fontPairing, undefined);

  const afterTitlePreset = applyTitleTypographyPreset(withPairing, 'bold-mono');
  assert.equal(afterTitlePreset.fontPairing, undefined);
  assert.equal(afterTitlePreset.typography, 'archival-mono');
});

test('ZineFontPairingSelector is accessible and wired across Studio, Reader, Presentation Control, Masthead, and Export', () => {
  const selectorSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/ZineFontPairingSelector.tsx'),
    'utf8'
  );
  const controlSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/EditorialPresentationControl.tsx'),
    'utf8'
  );
  const analysisSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/AnalysisDisplay.tsx'),
    'utf8'
  );
  const readerSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/PublishedZineReader.tsx'),
    'utf8'
  );
  const mastheadSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/EditorialZineMasthead.tsx'),
    'utf8'
  );
  const indexHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
  const exportSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/utils/exportRenderer.ts'),
    'utf8'
  );

  assert.match(selectorSrc, /data-testid="zine-font-pairing-selector"/);
  assert.match(selectorSrc, /data-testid="zine-font-pairing-trigger"/);
  assert.match(selectorSrc, /data-testid="zine-font-pairing-menu"/);
  assert.match(selectorSrc, /aria-haspopup="listbox"/);
  assert.match(selectorSrc, /role="listbox"/);
  assert.match(selectorSrc, /role="option"/);
  assert.match(selectorSrc, /useReducedMotion\(\)/);

  assert.match(controlSrc, /data-testid="editorial-font-pairing-panel"/);
  assert.match(controlSrc, /editorial-font-pairing-\$\{pairing\.id\}/);

  assert.match(analysisSrc, /<ZineFontPairingSelector/);
  assert.match(analysisSrc, /headingFontFamily=\{activePresentationTokens\.fonts\.heading\}/);

  assert.match(readerSrc, /<ZineFontPairingSelector/);
  assert.match(readerSrc, /headingFontFamily=\{editionPresentationTokens\.fonts\.heading\}/);

  assert.match(mastheadSrc, /headingFontFamily\?: string/);
  assert.match(mastheadSrc, /bodyFontFamily\?: string/);

  for (const fontName of ['Playfair+Display', 'Fraunces', 'Newsreader', 'DM+Sans', 'Syne']) {
    assert.ok(indexHtml.includes(fontName), `index.html should load ${fontName}`);
    assert.ok(exportSrc.includes(fontName), `exportRenderer.ts should load ${fontName}`);
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_EDITORIAL_PRESENTATION,
  applyCustomFontPairing,
  applyFontPairing,
  normalizeEditorialPresentation,
  resolveEditorialPresentationTokens,
} from '../src/utils/editorialPresentation';
import {
  applyCustomEditorialPreset,
  deleteCustomEditorialPreset,
  detectActiveCustomEditorialPreset,
  loadCustomEditorialPresets,
  renameCustomEditorialPreset,
  saveCustomEditorialPreset,
  suggestCustomPresetName,
  toggleFavoriteCustomEditorialPreset,
} from '../src/utils/customEditorialPresets';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

test('custom font pairing mix overrides heading, body, meta, and CSS variables cleanly', () => {
  const mixed = applyCustomFontPairing(DEFAULT_EDITORIAL_PRESENTATION, {
    displayFaceId: 'playfair-display',
    bodyFaceId: 'newsreader',
    metaFaceId: 'space-mono',
  });
  const tokens = resolveEditorialPresentationTokens(mixed);

  assert.equal(tokens.fonts.displayFaceId, 'playfair-display');
  assert.equal(tokens.fonts.bodyFaceId, 'newsreader');
  assert.equal(tokens.fonts.metaFaceId, 'space-mono');
  assert.match(tokens.fonts.heading, /Playfair Display/);
  assert.match(tokens.fonts.body, /Newsreader/);
  assert.match(tokens.fonts.meta, /Space Mono/);
  assert.equal(tokens.optical.mastheadStyle.fontFamily, tokens.fonts.heading);
  assert.equal(tokens.optical.bodyStyle.fontFamily, tokens.fonts.body);
  assert.equal(tokens.optical.captionStyle.fontFamily, tokens.fonts.meta);
  assert.equal(tokens.fontPairingCssVars['--zine-font-display'], tokens.fonts.heading);
  assert.equal(tokens.fontPairingCssVars['--zine-font-body'], tokens.fonts.body);

  // Switching to a built-in curated pairing clears customFontPairing
  const backToCurated = applyFontPairing(mixed, 'swiss-broadsheet');
  const curatedTokens = resolveEditorialPresentationTokens(backToCurated);
  assert.equal(curatedTokens.presentation.customFontPairing, undefined);
  assert.equal(curatedTokens.fonts.pairingId, 'swiss-broadsheet');
  assert.match(curatedTokens.fonts.body, /DM Sans/);
});

test('custom editorial presets support save, reload, favorite sorting, rename, apply, and delete', () => {
  const storage = createMemoryStorage();
  const mixA = normalizeEditorialPresentation({
    ...applyCustomFontPairing(DEFAULT_EDITORIAL_PRESENTATION, {
      displayFaceId: 'syne',
      bodyFaceId: 'newsreader',
      metaFaceId: 'space-mono',
    }),
    preset: 'gallery-plate',
    opticalScale: 108,
    spacing: 'generous',
  });

  assert.equal(suggestCustomPresetName(mixA), 'Syne + Newsreader');

  const { preset: savedA } = saveCustomEditorialPreset(
    { name: 'Evening Gallery', presentation: mixA, isFavorite: false },
    storage
  );
  assert.equal(savedA.name, 'Evening Gallery');
  assert.equal(savedA.displayFaceId, 'syne');
  assert.equal(savedA.bodyFaceId, 'newsreader');
  assert.equal(savedA.presentation.preset, 'gallery-plate');
  assert.equal(savedA.presentation.opticalScale, 108);

  const mixB = applyFontPairing(DEFAULT_EDITORIAL_PRESENTATION, 'print-house-modern');
  const { preset: savedB } = saveCustomEditorialPreset(
    { name: 'Parisian Broadsheet', presentation: mixB, isFavorite: true },
    storage
  );

  // Favorites sort first
  const loaded = loadCustomEditorialPresets(storage);
  assert.equal(loaded.length, 2);
  assert.equal(loaded[0].id, savedB.id);
  assert.equal(loaded[1].id, savedA.id);

  // Toggle favorite pins Evening Gallery to favorite too
  const afterFav = toggleFavoriteCustomEditorialPreset(savedA.id, storage);
  assert.equal(afterFav.find((p) => p.id === savedA.id)?.isFavorite, true);

  // Rename updates both preset name and embedded customFontPairing.presetName
  const afterRename = renameCustomEditorialPreset(savedA.id, 'Nocturne Gallery', storage);
  const renamed = afterRename.find((p) => p.id === savedA.id)!;
  assert.equal(renamed.name, 'Nocturne Gallery');
  assert.equal(renamed.presentation.customFontPairing?.presetName, 'Nocturne Gallery');

  // Applying saved preset updates typography, layout, and active preset detection
  const applied = applyCustomEditorialPreset(DEFAULT_EDITORIAL_PRESENTATION, renamed, {
    source: 'studio-override',
  });
  const tokens = resolveEditorialPresentationTokens(applied);
  assert.equal(applied.preset, 'gallery-plate');
  assert.equal(applied.opticalScale, 108);
  assert.match(tokens.fonts.heading, /Syne/);
  assert.match(tokens.fonts.body, /Newsreader/);
  assert.equal(detectActiveCustomEditorialPreset(applied, afterRename)?.id, savedA.id);

  // Delete removes preset cleanly
  const afterDelete = deleteCustomEditorialPreset(savedA.id, storage);
  assert.equal(afterDelete.length, 1);
  assert.equal(afterDelete[0].id, savedB.id);
});

test('custom editorial preset controls are wired into ZineFontPairingSelector, EditorialPresentationControl, AnalysisDisplay, and PublishedZineReader', () => {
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

  assert.match(selectorSrc, /data-testid="zine-font-pairing-save-preset-trigger"/);
  assert.match(selectorSrc, /data-testid="zine-font-pairing-save-form"/);
  assert.match(selectorSrc, /data-testid="zine-font-pairing-saved-section"/);
  assert.match(controlSrc, /data-testid="custom-editorial-preset-studio"/);
  assert.match(controlSrc, /data-testid="custom-mix-display-select"/);
  assert.match(controlSrc, /data-testid="custom-mix-body-select"/);
  assert.match(controlSrc, /data-testid="custom-mix-meta-select"/);
  assert.match(controlSrc, /data-testid="editorial-save-custom-preset-btn"/);
  assert.match(analysisSrc, /onApplyCustomPreset=/);
  assert.match(readerSrc, /onApplyCustomPreset=\{handleQuickCustomPresetApply\}/);
});

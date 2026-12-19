import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyFoundryToZineContentStandInPlates,
  createDefaultFoundryPreset,
  hasCustomLayeredPlate,
  isStandInPlateUrl,
  renderFoundryPlateDataUri,
  renderFoundryPlateSvgString,
  restyleZineStandInPlatesWithFoundry,
  sanitizeCustomLayeredPlate,
  sanitizeEditableLayerPlateSvg,
} from '../src/utils/foundryPlateEngine.ts';
import {
  resolveActiveFoundryPresetSync,
  saveFoundryPresetForAccount,
  setStudioSessionFoundryPresetId,
} from '../src/services/foundryStore.ts';
import type { ZineContent, ZineMetadata } from '../src/types.ts';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
    removeItem(key: string) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
    get length() {
      return store.size;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
  };
}

const SAMPLE_LAYERED_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000">
  <defs>
    <linearGradient id="bgGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FAF8F5" />
      <stop offset="100%" stop-color="#EDE6DC" />
    </linearGradient>
  </defs>
  <g id="background"><rect width="800" height="1000" fill="url(#bgGrad)" /></g>
  <g id="arch_emblem"><circle cx="400" cy="460" r="180" fill="none" stroke="#141413" stroke-width="2" /></g>
  <g id="typography"><text x="400" y="760" text-anchor="middle" font-size="32" fill="#141413">ATELIER MONOGRAPH</text></g>
</svg>`;

const TINY_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

test('sanitizeEditableLayerPlateSvg strips unsafe elements/attrs while preserving vector layers', () => {
  const dirty = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000" onload="alert(1)">
    <script>window.pwned = true;</script>
    <foreignObject width="100" height="100"><div>bad</div></foreignObject>
    <defs><linearGradient id="g1"><stop offset="0%" stop-color="#111"/></linearGradient></defs>
    <g id="layer_one" onclick="evil()">
      <a href="javascript:alert(2)"><rect x="10" y="10" width="200" height="200" fill="url(#g1)"/></a>
      <image href="https://evil.example/tracker.png" width="10" height="10"/>
      <text x="50" y="80">CLEAN COPY</text>
    </g>
  </svg>`;

  const clean = sanitizeEditableLayerPlateSvg(dirty);
  assert.ok(clean.includes('<svg'), 'keeps root svg');
  assert.ok(clean.includes('<linearGradient id="g1">'), 'preserves defs gradients');
  assert.ok(clean.includes('id="layer_one"'), 'preserves layer ids');
  assert.ok(clean.includes('CLEAN COPY'), 'preserves editable text nodes');
  assert.ok(!clean.includes('<script'), 'strips script tags');
  assert.ok(!clean.includes('foreignObject'), 'strips foreignObject tags');
  assert.ok(!clean.includes('onload='), 'strips inline onload handler');
  assert.ok(!clean.includes('onclick='), 'strips inline onclick handler');
  assert.ok(!clean.includes('javascript:'), 'strips javascript href');
  assert.ok(!clean.includes('https://evil.example'), 'strips remote href');
});

test('renderFoundryPlateSvgString renders editable_svg, cutout_png, and decomposed_composite defaults', () => {
  const svgPreset = createDefaultFoundryPreset({
    id: 'foundry_layers_svg',
    name: 'Herbarium Layers',
    isDefault: true,
    customLayeredPlate: {
      kind: 'editable_svg',
      title: 'Herbarium Layers',
      svgMarkup: SAMPLE_LAYERED_SVG,
      overlayEditorialMeta: false,
      updatedAt: 1700000000000,
    },
  });

  assert.equal(hasCustomLayeredPlate(svgPreset), true);
  const svgWithoutOverlay = renderFoundryPlateSvgString(svgPreset, {
    role: 'cover',
    title: 'Monumental Custody',
    plateNumber: 1,
    totalPlates: 4,
  });
  assert.ok(svgWithoutOverlay.includes('data-mimi-foundry-plate="1"'));
  assert.ok(svgWithoutOverlay.includes('data-editable-layer-plate="1"'));
  assert.ok(svgWithoutOverlay.includes('data-editable-layer-kind="editable_svg"'));
  assert.ok(svgWithoutOverlay.includes('ATELIER MONOGRAPH'));
  assert.ok(!svgWithoutOverlay.includes('Monumental Custody'), 'omits dynamic title when overlayEditorialMeta is false');

  const svgWithOverlay = renderFoundryPlateSvgString(
    {
      ...svgPreset,
      customLayeredPlate: {
        ...svgPreset.customLayeredPlate!,
        overlayEditorialMeta: true,
      },
    },
    {
      role: 'interior',
      title: 'Monumental Custody',
      plateNumber: 2,
      totalPlates: 4,
      folio: 'PLATE 02 OF 04',
    }
  );
  assert.ok(svgWithOverlay.includes('ATELIER MONOGRAPH'));
  assert.ok(svgWithOverlay.includes('PLATE 02 OF 04'), 'renders editorial overlay folio when enabled');

  const cutoutPreset = createDefaultFoundryPreset({
    customLayeredPlate: {
      kind: 'cutout_png',
      title: 'Pewter Candlestick',
      rasterDataUrl: TINY_PNG_DATA_URL,
      overlayEditorialMeta: true,
      updatedAt: 1700000000001,
    },
  });
  const cutoutSvg = renderFoundryPlateSvgString(cutoutPreset, {
    role: 'interior',
    title: 'Cutout Study',
    plateNumber: 1,
  });
  assert.ok(cutoutSvg.includes('data-editable-layer-kind="cutout_png"'));
  assert.ok(cutoutSvg.includes(TINY_PNG_DATA_URL));

  const compositePreset = createDefaultFoundryPreset({
    customLayeredPlate: {
      kind: 'decomposed_composite',
      title: 'Layered Stack',
      rasterDataUrl: TINY_PNG_DATA_URL,
      overlayEditorialMeta: false,
      updatedAt: 1700000000002,
    },
  });
  const compositeSvg = renderFoundryPlateSvgString(compositePreset, {
    role: 'cover',
    title: 'Cover Stack',
  });
  assert.ok(compositeSvg.includes('data-editable-layer-kind="decomposed_composite"'));
  assert.ok(compositeSvg.includes(TINY_PNG_DATA_URL));

  assert.equal(sanitizeCustomLayeredPlate({ kind: 'editable_svg', svgMarkup: 'not svg', updatedAt: 1 }), undefined);
  assert.equal(
    sanitizeCustomLayeredPlate({ kind: 'cutout_png', rasterDataUrl: 'https://remote.example/a.png', updatedAt: 1 }),
    undefined
  );
});

test('editable-layer Archive Default integrates with stand-in plate detection, new Studio editions, and non-destructive archive restyling', () => {
  const layeredDefault = createDefaultFoundryPreset({
    id: 'foundry_layers_default',
    name: 'Atelier Vector Default',
    isDefault: true,
    customLayeredPlate: {
      kind: 'editable_svg',
      title: 'Atelier Vector Default',
      svgMarkup: SAMPLE_LAYERED_SVG,
      overlayEditorialMeta: false,
      updatedAt: 1700000000005,
    },
  });

  const dataUri = renderFoundryPlateDataUri(layeredDefault, { role: 'cover', title: 'Issue I' });
  assert.equal(isStandInPlateUrl(dataUri), true, 'editable-layer plate data URI stays recognized as a stand-in plate');

  const rawZineContent = {
    title: 'Quiet Architecture',
    oracular_mirror: 'Reading Rooms',
    coverMediaUrl: 'data:image/svg+xml;utf8,%3Csvg%3Eold%3C/svg%3E',
    pages: [
      {
        pageNumber: 1,
        headline: 'Plate 01',
        subhead: 'Stand-in SVG',
        bodyCopy: 'Limestone acoustics.',
        originalMediaUrl: 'data:image/svg+xml;utf8,%3Csvg%3Estandin%3C/svg%3E',
      },
      {
        pageNumber: 2,
        headline: 'Plate 02 (Developed Photo)',
        subhead: 'Developed raster',
        bodyCopy: 'Keep this developed image intact.',
        originalMediaUrl: 'https://cdn.example.com/developed-photo.jpg',
      },
    ],
  } as unknown as ZineContent;

  const styledContent = applyFoundryToZineContentStandInPlates(rawZineContent, layeredDefault);
  assert.ok(decodeURIComponent(styledContent.coverMediaUrl || '').includes('ATELIER MONOGRAPH'));
  assert.ok(decodeURIComponent(styledContent.pages[0].originalMediaUrl || '').includes('ATELIER MONOGRAPH'));
  assert.equal(
    styledContent.pages[1].originalMediaUrl,
    'https://cdn.example.com/developed-photo.jpg',
    'developed photo is never overwritten'
  );

  const savedIssue = {
    id: 'zine_1',
    title: 'Quiet Architecture',
    timestamp: Date.now(),
    coverImageUrl: 'data:image/svg+xml;utf8,%3Csvg%3Eold%3C/svg%3E',
    content: rawZineContent,
  } as unknown as ZineMetadata;

  const { updated, restyledCount } = restyleZineStandInPlatesWithFoundry(savedIssue, layeredDefault);
  assert.equal(restyledCount, 2, 'restyled cover + 1 undeveloped interior plate');
  assert.ok(decodeURIComponent(updated.coverImageUrl || '').includes('data-editable-layer-plate="1"'));
  assert.equal(updated.content.pages[1].originalMediaUrl, 'https://cdn.example.com/developed-photo.jpg');
});

test('saveFoundryPresetForAccount + resolveActiveFoundryPresetSync persists editable-layer preset as Archive Default', async () => {
  const prevWindow = (globalThis as any).window;
  const prevLocalStorage = (globalThis as any).localStorage;
  const prevSessionStorage = (globalThis as any).sessionStorage;

  const localStorage = createMemoryStorage();
  const sessionStorage = createMemoryStorage();
  (globalThis as any).localStorage = localStorage;
  (globalThis as any).sessionStorage = sessionStorage;
  (globalThis as any).window = {
    localStorage,
    sessionStorage,
    dispatchEvent() {
      return true;
    },
    addEventListener() {},
    removeEventListener() {},
  };

  try {
    const uid = 'test_curator_layers';
    const layeredPreset = createDefaultFoundryPreset({
      id: 'foundry_layers_saved',
      name: 'My Layered Archive Default',
      isDefault: true,
      customLayeredPlate: {
        kind: 'editable_svg',
        title: 'My Layered Archive Default',
        svgMarkup: SAMPLE_LAYERED_SVG,
        overlayEditorialMeta: true,
        updatedAt: Date.now(),
      },
    });

    await saveFoundryPresetForAccount(uid, layeredPreset, { makeDefault: true });
    setStudioSessionFoundryPresetId(null);

    const { preset: resolved } = resolveActiveFoundryPresetSync(uid);
    assert.equal(resolved.id, 'foundry_layers_saved');
    assert.equal(resolved.isDefault, true);
    assert.equal(hasCustomLayeredPlate(resolved), true);
    assert.equal(resolved.customLayeredPlate?.kind, 'editable_svg');
    assert.equal(resolved.customLayeredPlate?.overlayEditorialMeta, true);
    assert.ok(resolved.customLayeredPlate?.svgMarkup?.includes('ATELIER MONOGRAPH'));
  } finally {
    (globalThis as any).window = prevWindow;
    (globalThis as any).localStorage = prevLocalStorage;
    (globalThis as any).sessionStorage = prevSessionStorage;
  }
});

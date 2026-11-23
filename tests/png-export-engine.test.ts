import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PNG_MAGIC_BYTES,
  sanitizePngFilename,
  isValidPngSignature,
  formatByteSize,
  resolveDistributionStrategy,
  resolveExportDimensions,
  hasUnsupportedHtml2CanvasColor,
  replaceUnsupportedCssColors,
  createPngExportAsset,
  distributePngAssets,
  openPngExportConfigurator,
  updateActivePngExportRequest,
  subscribePngExportSheet,
  closePngExportSheet,
  type ExportLayoutConfig,
  type PngDistributionRequest,
  type PwaDistributionCapabilities,
} from '../src/utils/pngExportEngine';

test('sanitizePngFilename normalizes titles, strips non-png extensions, and enforces .png', () => {
  assert.equal(sanitizePngFilename('Psyche & The Feed: Plate 01.jpg'), 'psyche-the-feed-plate-01.png');
  assert.equal(sanitizePngFilename('treated-Look_02.webp'), 'treated-look_02.png');
  assert.equal(sanitizePngFilename('already-clean.png'), 'already-clean.png');
  assert.equal(sanitizePngFilename('   ***   ', 'mimi-plate'), 'mimi-plate.png');
});

test('isValidPngSignature validates the 8-byte PNG file header strictly', () => {
  assert.equal(isValidPngSignature(new Uint8Array(PNG_MAGIC_BYTES)), true);
  assert.equal(
    isValidPngSignature(new Uint8Array([...PNG_MAGIC_BYTES, 0x00, 0x00, 0x00, 0x0d])),
    true
  );
  // JPEG header (FF D8 FF) must fail
  assert.equal(isValidPngSignature(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46])), false);
  // Truncated bytes must fail
  assert.equal(isValidPngSignature(new Uint8Array([0x89, 0x50, 0x4e])), false);
  assert.equal(isValidPngSignature(null), false);
});

test('formatByteSize produces crisp archival size labels', () => {
  assert.equal(formatByteSize(0), '0 KB');
  assert.equal(formatByteSize(512), '512 B');
  assert.equal(formatByteSize(412 * 1024), '412 KB');
  assert.equal(formatByteSize(2.5 * 1024 * 1024), '2.50 MB');
});

test('resolveExportDimensions computes accurate pixel and print dimensions across paper sizes and orientations', () => {
  const a4Portrait = resolveExportDimensions({ format: 'plate-a4', paperSize: 'a4', orientation: 'portrait' });
  assert.equal(a4Portrait.width, 1240);
  assert.equal(a4Portrait.height, 1754);
  assert.equal(a4Portrait.mmWidth, 210);
  assert.equal(a4Portrait.mmHeight, 297);
  assert.equal(a4Portrait.pageSizeLabel, 'A4 · 210 × 297 mm');
  assert.equal(a4Portrait.formatTag, 'A4 PLATE');

  const a4Landscape = resolveExportDimensions({ format: 'plate-a4', paperSize: 'a4', orientation: 'landscape' });
  assert.equal(a4Landscape.width, 1754);
  assert.equal(a4Landscape.height, 1240);
  assert.equal(a4Landscape.mmWidth, 297);
  assert.equal(a4Landscape.mmHeight, 210);
  assert.equal(a4Landscape.pageSizeLabel, 'A4 Landscape · 297 × 210 mm');
  assert.equal(a4Landscape.formatTag, 'A4 LANDSCAPE');

  const letterPortrait = resolveExportDimensions({ format: 'plate-a4', paperSize: 'letter', orientation: 'portrait' });
  assert.equal(letterPortrait.width, 1275);
  assert.equal(letterPortrait.height, 1650);
  assert.equal(letterPortrait.mmWidth, 215.9);
  assert.equal(letterPortrait.mmHeight, 279.4);
  assert.equal(letterPortrait.pageSizeLabel, 'US Letter · 8.5 × 11 in');
  assert.equal(letterPortrait.formatTag, 'LETTER PLATE');

  const letterLandscape = resolveExportDimensions({ format: 'plate-a4', paperSize: 'letter', orientation: 'landscape' });
  assert.equal(letterLandscape.width, 1650);
  assert.equal(letterLandscape.height, 1275);
  assert.equal(letterLandscape.mmWidth, 279.4);
  assert.equal(letterLandscape.mmHeight, 215.9);
  assert.equal(letterLandscape.pageSizeLabel, 'US Letter Landscape · 11 × 8.5 in');
  assert.equal(letterLandscape.formatTag, 'LETTER LANDSCAPE');

  const storyPortrait = resolveExportDimensions({ format: '9:16', orientation: 'portrait' });
  assert.equal(storyPortrait.width, 1080);
  assert.equal(storyPortrait.height, 1920);
  assert.equal(storyPortrait.formatTag, '9:16 PORTRAIT');

  const storyLandscape = resolveExportDimensions({ format: '9:16', orientation: 'landscape' });
  assert.equal(storyLandscape.width, 1920);
  assert.equal(storyLandscape.height, 1080);
  assert.equal(storyLandscape.formatTag, '16:9 LANDSCAPE');
});

test('resolveDistributionStrategy routes PWA, iOS, mobile, and multi-plate exports to Distribution Sheet', () => {
  const desktopCaps: PwaDistributionCapabilities = {
    isStandalonePwa: false,
    isMobileOrTouch: false,
    isIOS: false,
    canShareFiles: false,
    canCopyPng: true,
  };
  const pwaCaps: PwaDistributionCapabilities = {
    isStandalonePwa: true,
    isMobileOrTouch: true,
    isIOS: true,
    canShareFiles: true,
    canCopyPng: true,
  };
  const mobileCaps: PwaDistributionCapabilities = {
    isStandalonePwa: false,
    isMobileOrTouch: true,
    isIOS: false,
    canShareFiles: true,
    canCopyPng: false,
  };

  assert.equal(resolveDistributionStrategy(desktopCaps, 1), 'download');
  assert.equal(resolveDistributionStrategy(desktopCaps, 1, { preferSheet: true }), 'sheet');
  assert.equal(resolveDistributionStrategy(desktopCaps, 4), 'download+sheet');
  assert.equal(resolveDistributionStrategy(pwaCaps, 1), 'sheet');
  assert.equal(resolveDistributionStrategy(pwaCaps, 5), 'sheet');
  assert.equal(resolveDistributionStrategy(mobileCaps, 1), 'sheet');
});

test('replaceUnsupportedCssColors neutralizes Tailwind v4 oklch/oklab/color-mix expressions including nested parens', () => {
  const rawRule =
    'border: 1px solid color-mix(in oklab, oklch(0.62 0.14 162) 40%, transparent); background: oklch(0.98 0.01 90);';

  assert.equal(hasUnsupportedHtml2CanvasColor(rawRule), true);
  const sanitized = replaceUnsupportedCssColors(rawRule, (expr) => {
    if (expr.startsWith('color-mix')) return 'rgba(16, 158, 108, 0.4)';
    if (expr.startsWith('oklch')) return 'rgb(250, 248, 245)';
    return 'rgb(20, 20, 19)';
  });

  assert.equal(hasUnsupportedHtml2CanvasColor(sanitized), false);
  assert.equal(
    sanitized,
    'border: 1px solid rgba(16, 158, 108, 0.4); background: rgb(250, 248, 245);'
  );
});

test('openPngExportConfigurator opens in setup mode, runs generator with chosen layout, and updates active request', async () => {
  const latest: { current: PngDistributionRequest | null } = { current: null };
  const receivedConfigs: ExportLayoutConfig[] = [];

  const unsub = subscribePngExportSheet((req) => {
    latest.current = req;
  });

  try {
    const outcome = openPngExportConfigurator({
      title: 'Plate 01 — Configurable PNG',
      subtitle: 'Choose paper size and orientation',
      formatMode: 'plate-a4',
      initialPaperSize: 'a4',
      initialOrientation: 'portrait',
      expectedCount: 1,
      generateAssets: async (config) => {
        receivedConfigs.push(config);
        const dims = resolveExportDimensions({
          format: 'plate-a4',
          paperSize: config.paperSize,
          orientation: config.orientation,
        });
        const rawBlob = new Blob([new Uint8Array([...PNG_MAGIC_BYTES, 1, 2, 3, 4])], {
          type: 'image/png',
        });
        const asset = await createPngExportAsset({
          blob: rawBlob,
          filename: `plate-01-${config.paperSize}-${config.orientation}.png`,
          width: dims.width,
          height: dims.height,
          label: 'Plate 01',
          formatTag: dims.formatTag,
        });
        return [asset];
      },
    });

    assert.equal(outcome.ok, true);
    assert.equal(outcome.sheetOpened, true);
    const initialReq = latest.current;
    assert.ok(initialReq);
    assert.equal(initialReq.assets.length, 0, 'Configurator should start with empty assets before generation');
    assert.deepEqual(initialReq.layoutConfig, { paperSize: 'a4', orientation: 'portrait' });
    assert.equal(initialReq.supportsPaperSize, true);
    assert.equal(initialReq.supportsOrientation, true);

    const chosen: ExportLayoutConfig = { paperSize: 'letter', orientation: 'landscape' };
    const assets = await initialReq.generateAssets!(chosen);
    updateActivePngExportRequest((curr) => ({
      ...curr,
      assets,
      layoutConfig: chosen,
    }));

    assert.deepEqual(receivedConfigs, [{ paperSize: 'letter', orientation: 'landscape' }]);
    const updatedReq = latest.current;
    assert.ok(updatedReq);
    assert.equal(updatedReq.assets.length, 1);
    assert.equal(updatedReq.assets[0].width, 1650);
    assert.equal(updatedReq.assets[0].height, 1275);
    assert.equal(updatedReq.assets[0].formatTag, 'LETTER LANDSCAPE');
    assert.deepEqual(updatedReq.layoutConfig, chosen);
  } finally {
    closePngExportSheet();
    assert.equal(latest.current, null);
    unsub();
  }
});

test('createPngExportAsset enforces image/png MIME and distributePngAssets notifies the global sheet bus', async () => {
  const rawBlob = new Blob([new Uint8Array([...PNG_MAGIC_BYTES, 1, 2, 3, 4])], {
    type: 'application/octet-stream',
  });
  const asset = await createPngExportAsset({
    blob: rawBlob,
    filename: 'Psyche & The Feed Plate 01.jpg',
    width: 1240,
    height: 1754,
    label: 'Plate 01 · Psyche and The Feed',
    formatTag: 'A4 PLATE',
  });

  assert.equal(asset.filename, 'psyche-the-feed-plate-01.png');
  assert.equal(asset.blob.type, 'image/png');
  assert.equal(asset.file.type, 'image/png');
  assert.equal(asset.width, 1240);
  assert.equal(asset.height, 1754);

  let observedTitle: string | null = null;
  const unsub = subscribePngExportSheet((req) => {
    observedTitle = req?.title || null;
  });

  try {
    const outcome = await distributePngAssets([asset], {
      title: 'Psyche and The Feed — Plate 01',
      preferSheet: true,
    });
    assert.equal(outcome.ok, true);
    assert.equal(outcome.count, 1);
    assert.equal(outcome.sheetOpened, true);
    assert.equal(observedTitle, 'Psyche and The Feed — Plate 01');
  } finally {
    closePngExportSheet();
    unsub();
  }
});

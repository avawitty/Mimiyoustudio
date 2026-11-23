import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatStarTag,
  computeCryptographicLedger,
  buildStarTagCatalog,
  extractStarTagsFromText,
  detectTrailingStarQuery,
  resolveStarTagsForScene,
} from './starTagLedger';

test('formatStarTag normalizes titles, specimen codes, and custom tags into *name-tag slugs', () => {
  assert.equal(formatStarTag('Honed Travertine'), '*honed-travertine');
  assert.equal(formatStarTag('*Imperial_Green'), '*imperial-green');
  assert.equal(formatStarTag('SPEC.00 // BRAND MARK'), '*brand-mark');
  assert.equal(
    formatStarTag('Mimi::you Outlined Editorial Wordmark (Cormorant Garamond Italic)'),
    '*mimi-you-outlined-editorial'
  );
  assert.equal(formatStarTag('   ', 'custom_fallback'), '*custom-fallback');
});

test('computeCryptographicLedger generates deterministic SHA-256 digests and asset status', () => {
  const ledgerA = computeCryptographicLedger({
    id: 'anc_travertine',
    starTag: '*honed-travertine',
    title: 'Honed Travertine',
    category: 'material',
    description: 'Porous architectural limestone',
    timestampMs: 1700000000000,
    isApproved: true,
  });

  const ledgerB = computeCryptographicLedger({
    id: 'anc_travertine',
    starTag: '*honed-travertine',
    title: 'Honed Travertine',
    category: 'material',
    description: 'Porous architectural limestone',
    timestampMs: 1700000000000,
    isApproved: true,
  });

  assert.equal(ledgerA.sha256.length, 64);
  assert.equal(ledgerA.sha256, ledgerB.sha256);
  assert.equal(ledgerA.ledgerId, ledgerB.ledgerId);
  assert.equal(ledgerA.status, 'VERIFIED_LEDGER');
  assert.equal(ledgerA.assetHash, 'UNBOUND');

  const withAsset = computeCryptographicLedger({
    id: 'anc_travertine',
    starTag: '*honed-travertine',
    title: 'Honed Travertine',
    category: 'material',
    description: 'Porous architectural limestone',
    assetPayload: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    timestampMs: 1700000000000,
    isApproved: true,
  });

  assert.equal(withAsset.status, 'ASSET_BOUND');
  assert.ok(withAsset.assetHash.startsWith('AST-'));
  assert.notEqual(withAsset.sha256, ledgerA.sha256);
});

test('extractStarTagsFromText and detectTrailingStarQuery parse *name-tag mentions accurately', () => {
  const prompt =
    'Compose a brutalist threshold scene with *honed-travertine and *imperial-green lighting, referencing *mimi-brand-mark.';
  const tags = extractStarTagsFromText(prompt);
  assert.deepEqual(tags, [
    '*honed-travertine',
    '*imperial-green',
    '*mimi-brand-mark',
  ]);

  assert.equal(detectTrailingStarQuery('Scene in *honed-tr'), 'honed-tr');
  assert.equal(detectTrailingStarQuery('Scene in *'), '');
  assert.equal(detectTrailingStarQuery('Scene without star trigger'), null);
});

test('buildStarTagCatalog and resolveStarTagsForScene enrich prompts and extract uploaded image assets', () => {
  const sampleBase64Png =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

  const catalog = buildStarTagCatalog({
    specimens: [
      {
        id: 'spec_03',
        title: 'Imperial Green Protocol',
        starTag: '*imperial-green',
        category: 'Chromatics',
        description: 'Restricts #109E6C strictly to verified states.',
        assetDataUrl: sampleBase64Png,
        mimeType: 'image/png',
        createdAt: 1700000000000,
        structuredSpec: { accentToken: '#109E6C' },
      },
    ],
    anchors: [
      {
        id: 'anc_01',
        anchorType: 'material',
        label: 'Honed Travertine',
        starTag: '*honed-travertine',
        description: 'Porous Roman limestone slab.',
        approvalState: 'approved',
      },
    ],
  });

  assert.equal(catalog.length, 2);
  assert.equal(catalog[0].starTag, '*imperial-green');
  assert.equal(catalog[1].starTag, '*honed-travertine');

  const resolved = resolveStarTagsForScene(
    'Render a gallery plinth using *honed-travertine and *imperial-green accents.',
    catalog
  );

  assert.equal(resolved.matchedItems.length, 2);
  assert.ok(resolved.enrichedPrompt.includes('SPECIMEN CABINET *imperial-green'));
  assert.ok(resolved.enrichedPrompt.includes('SEMANTIC MARKER *honed-travertine'));
  assert.equal(resolved.attachedMediaAssets.length, 1);
  assert.equal(resolved.attachedMediaAssets[0].starTag, '*imperial-green');
  assert.equal(resolved.attachedMediaAssets[0].mimeType, 'image/png');
});

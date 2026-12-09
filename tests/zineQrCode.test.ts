import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPrintableQrSheetHtml,
  buildZineQrSvgString,
  generateZineQrMatrix,
  resolvePrintableZinePublicUrl,
} from '../src/utils/zineQrCode';

test('resolvePrintableZinePublicUrl resolves canonical /z/{slug} URLs and blocks unsafe schemes', () => {
  const resolved = resolvePrintableZinePublicUrl(
    {
      id: 'zine_01',
      title: 'Velvet Archive',
      slug: 'velvet-archive',
    },
    { origin: 'https://www.mimi.you' }
  );

  assert.equal(resolved.url, 'https://www.mimi.you/z/velvet-archive');
  assert.equal(resolved.displayUrl, 'mimi.you/z/velvet-archive');
  assert.equal(resolved.slug, 'velvet-archive');

  const safeFallback = resolvePrintableZinePublicUrl(
    {
      id: 'zine_02',
      title: 'Nocturne Study',
      slug: 'nocturne-study',
      publishedUrl: 'javascript:alert(1)',
    },
    { origin: 'https://www.mimi.you' }
  );
  assert.equal(safeFallback.url, 'https://www.mimi.you/z/nocturne-study');
});

test('generateZineQrMatrix produces a valid ISO/IEC 18004 QR matrix with finder patterns', () => {
  const url = 'https://www.mimi.you/z/silver-halide-issue-01';
  const matrix = generateZineQrMatrix(url, 'H');

  assert.ok(matrix.size >= 25, `Expected QR size >= 25, got ${matrix.size}`);
  assert.equal(matrix.modules.length, matrix.size);
  assert.equal(matrix.modules[0].length, matrix.size);
  assert.ok(matrix.version >= 2);

  // Top-left 7x7 finder pattern outer corners and center 3x3 are dark
  assert.equal(matrix.modules[0][0], true);
  assert.equal(matrix.modules[0][6], true);
  assert.equal(matrix.modules[6][0], true);
  assert.equal(matrix.modules[3][3], true);
  // Top-right finder pattern corner
  assert.equal(matrix.modules[0][matrix.size - 1], true);
  // Bottom-left finder pattern corner
  assert.equal(matrix.modules[matrix.size - 1][0], true);
});

test('buildZineQrSvgString renders raw vector QR and framed placard with XML escaping', () => {
  const url = 'https://www.mimi.you/z/porcelain-echo';
  const rawSvg = buildZineQrSvgString(url, {
    finish: 'stark',
    errorCorrectionLevel: 'M',
    includeFrame: false,
  });
  assert.match(rawSvg, /^<svg[^>]+shape-rendering="crispEdges"/);
  assert.match(rawSvg, /<path d="M/);

  const framedSvg = buildZineQrSvgString(url, {
    finish: 'archival',
    includeFrame: true,
    title: 'Porcelain & <Glass>',
    authorHandle: '@mimi',
    issueLabel: 'NO. 04',
    displayUrl: 'mimi.you/z/porcelain-echo',
  });
  assert.ok(framedSvg.includes('Porcelain &amp; &lt;Glass&gt;'));
  assert.ok(!framedSvg.includes('<Glass>'));
  assert.ok(framedSvg.includes('mimi.you/z/porcelain-echo'));
});

test('buildPrintableQrSheetHtml generates 1-up, 4-up, and 9-up layouts with print page sizes and escaping', () => {
  const baseSpec = {
    url: 'https://www.mimi.you/z/brutalist-garden',
    displayUrl: 'mimi.you/z/brutalist-garden',
    slug: 'brutalist-garden',
    title: 'Brutalist <script>alert(1)</script> Garden',
    authorHandle: 'ava',
    issueLabel: 'NO. 09',
    paperSize: 'a4' as const,
    finish: 'stark' as const,
    errorCorrectionLevel: 'H' as const,
    includeCaption: true,
    includeCropMarks: true,
  };

  const singleHtml = buildPrintableQrSheetHtml({ ...baseSpec, layout: 'single' });
  assert.equal((singleHtml.match(/class="qr-card /g) || []).length, 1);
  assert.ok(singleHtml.includes('size: 210mm 297mm portrait;'));
  assert.ok(!singleHtml.includes('<script>alert(1)</script>'));
  assert.ok(singleHtml.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));

  const quadHtml = buildPrintableQrSheetHtml({
    ...baseSpec,
    layout: 'quad',
    paperSize: 'letter',
  });
  assert.equal((quadHtml.match(/class="qr-card /g) || []).length, 4);
  assert.ok(quadHtml.includes('size: 8.5in 11in portrait;'));

  const stickerHtml = buildPrintableQrSheetHtml({
    ...baseSpec,
    layout: 'stickers',
  });
  assert.equal((stickerHtml.match(/class="qr-card /g) || []).length, 9);
});

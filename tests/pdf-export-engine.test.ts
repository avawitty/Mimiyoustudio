import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateSync } from 'node:zlib';
import {
  closePdfExportSheet,
  compilePageImagesToPdfBlob,
  distributePdfAsset,
  getLastPdfDistributionRequest,
  isValidPdfSignature,
  openPdfExportConfigurator,
  PDF_MAGIC_BYTES,
  PDF_WATERMARK_TEXT,
  sanitizePdfFilename,
  subscribePdfExportSheet,
  updateActivePdfExportRequest,
  type PdfDistributionRequest,
  type PdfExportConfig,
} from '../src/utils/pdfExportEngine';
import { buildA4ArchivalMonographHtml } from '../src/utils/exportRenderer';
import type { PublicationEditionManifest } from '../src/types';

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const typeBytes = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBytes, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([len, typeBytes, data, crc]);
}

function buildValid1x1PngDataUrl(): string {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(1, 0); // width
  ihdr.writeUInt32BE(1, 4); // height
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  const rawScanline = Buffer.from([0x00, 0xfa, 0xf8, 0xf5]); // porcelain pixel
  const idat = deflateSync(rawScanline);
  const png = Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
  return `data:image/png;base64,${png.toString('base64')}`;
}

function parseFirstMediaBox(pdfAscii: string): { width: number; height: number } {
  const match = pdfAscii.match(/\/MediaBox\s*\[\s*0\s+0\s+([0-9.]+)\s+([0-9.]+)\s*\]/);
  assert.ok(match, 'PDF binary should contain a /MediaBox declaration');
  return {
    width: Number(match[1]),
    height: Number(match[2]),
  };
}

const ONE_BY_ONE_PNG_DATA_URL = buildValid1x1PngDataUrl();

test('sanitizePdfFilename normalizes titles and strips non-PDF extensions cleanly', () => {
  assert.equal(sanitizePdfFilename('Mimi::You — Taste Is Infrastructure.html'), 'mimi-you-taste-is-infrastructure.pdf');
  assert.equal(sanitizePdfFilename('  Archive Folio 01.pdf  '), 'archive-folio-01.pdf');
  assert.equal(sanitizePdfFilename('   '), 'mimi-zine-print.pdf');
});

test('isValidPdfSignature detects valid %PDF- magic bytes and rejects non-PDF payloads', () => {
  assert.equal(isValidPdfSignature(new Uint8Array(PDF_MAGIC_BYTES)), true);
  assert.equal(isValidPdfSignature(new TextEncoder().encode('%PDF-1.4\n...')), true);
  assert.equal(isValidPdfSignature(new TextEncoder().encode('<!DOCTYPE html>')), false);
  assert.equal(isValidPdfSignature(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d])), false);
  assert.equal(isValidPdfSignature(null), false);
});

test('compilePageImagesToPdfBlob produces a real multi-page A4 print-ready PDF binary', async () => {
  const result = compilePageImagesToPdfBlob(
    [
      { dataUrl: ONE_BY_ONE_PNG_DATA_URL, format: 'PNG' },
      { dataUrl: ONE_BY_ONE_PNG_DATA_URL, format: 'PNG' },
      { dataUrl: ONE_BY_ONE_PNG_DATA_URL, format: 'PNG' },
    ],
    {
      title: 'The Architecture of Restraint',
      author: 'avaawittkop',
      subject: 'Print-Ready Editorial Monograph',
      paperSize: 'a4',
    }
  );

  assert.equal(result.pageCount, 3);
  assert.equal(result.paperSize, 'a4');
  assert.equal(result.orientation, 'portrait');
  assert.equal(result.pageSizeLabel, 'A4 · 210 × 297 mm');
  assert.equal(result.blob.type, 'application/pdf');
  assert.ok(result.blob.size > 500, 'Compiled PDF blob should be non-trivial');

  const bytes = new Uint8Array(await result.blob.arrayBuffer());
  assert.equal(isValidPdfSignature(bytes), true);

  const ascii = new TextDecoder('latin1').decode(bytes);
  assert.match(ascii, /\/Count 3/, 'PDF page tree should declare 3 pages');
  assert.match(ascii, /Mimi Editorial Press/, 'PDF metadata should include creator stamp');
  const box = parseFirstMediaBox(ascii);
  assert.ok(box.height > box.width, 'A4 Portrait MediaBox should be taller than wide');
});

test('compilePageImagesToPdfBlob supports US Letter and Portrait/Landscape MediaBox geometry', async () => {
  const letterPortrait = compilePageImagesToPdfBlob(
    [{ dataUrl: ONE_BY_ONE_PNG_DATA_URL, format: 'PNG' }],
    { title: 'Letter Portrait', paperSize: 'letter', orientation: 'portrait' }
  );
  assert.equal(letterPortrait.paperSize, 'letter');
  assert.equal(letterPortrait.orientation, 'portrait');
  assert.equal(letterPortrait.pageSizeLabel, 'US Letter · 8.5 × 11 in');
  const letterPortraitBox = parseFirstMediaBox(
    new TextDecoder('latin1').decode(new Uint8Array(await letterPortrait.blob.arrayBuffer()))
  );
  assert.ok(Math.abs(letterPortraitBox.width - 612) < 2);
  assert.ok(Math.abs(letterPortraitBox.height - 792) < 2);

  const a4Landscape = compilePageImagesToPdfBlob(
    [
      { dataUrl: ONE_BY_ONE_PNG_DATA_URL, format: 'PNG' },
      { dataUrl: ONE_BY_ONE_PNG_DATA_URL, format: 'PNG' },
    ],
    { title: 'A4 Landscape Spread', paperSize: 'a4', orientation: 'landscape' }
  );
  assert.equal(a4Landscape.paperSize, 'a4');
  assert.equal(a4Landscape.orientation, 'landscape');
  assert.equal(a4Landscape.pageSizeLabel, 'A4 Landscape · 297 × 210 mm');
  const a4LandscapeBox = parseFirstMediaBox(
    new TextDecoder('latin1').decode(new Uint8Array(await a4Landscape.blob.arrayBuffer()))
  );
  assert.ok(a4LandscapeBox.width > a4LandscapeBox.height, 'A4 Landscape MediaBox should be wider than tall');
  assert.ok(Math.abs(a4LandscapeBox.width - 841.89) < 2);
  assert.ok(Math.abs(a4LandscapeBox.height - 595.28) < 2);

  const letterLandscape = compilePageImagesToPdfBlob(
    [{ dataUrl: ONE_BY_ONE_PNG_DATA_URL, format: 'PNG' }],
    { title: 'Letter Landscape Spread', paperSize: 'letter', orientation: 'landscape' }
  );
  assert.equal(letterLandscape.paperSize, 'letter');
  assert.equal(letterLandscape.orientation, 'landscape');
  assert.equal(letterLandscape.pageSizeLabel, 'US Letter Landscape · 11 × 8.5 in');
  const letterLandscapeBox = parseFirstMediaBox(
    new TextDecoder('latin1').decode(new Uint8Array(await letterLandscape.blob.arrayBuffer()))
  );
  assert.ok(Math.abs(letterLandscapeBox.width - 792) < 2);
  assert.ok(Math.abs(letterLandscapeBox.height - 612) < 2);
});

test('openPdfExportConfigurator opens in setup mode, runs generator with chosen config, and commits compiled asset', async () => {
  const latest: { current: PdfDistributionRequest | null } = { current: null };
  const receivedConfigs: PdfExportConfig[] = [];

  const unsubscribe = subscribePdfExportSheet((req) => {
    latest.current = req;
  });

  try {
    const outcome = openPdfExportConfigurator({
      title: 'Configurable Monograph',
      subtitle: 'Select paper size & orientation',
      initialPaperSize: 'a4',
      initialOrientation: 'portrait',
      expectedPageCount: 2,
      generatePdf: async (config) => {
        receivedConfigs.push(config);
        const compiled = compilePageImagesToPdfBlob(
          [
            { dataUrl: ONE_BY_ONE_PNG_DATA_URL, format: 'PNG' },
            { dataUrl: ONE_BY_ONE_PNG_DATA_URL, format: 'PNG' },
          ],
          {
            title: 'Configurable Monograph',
            paperSize: config.paperSize,
            orientation: config.orientation,
          }
        );
        return {
          id: 'pdf_cfg_built',
          filename: `mimi_configurable_${config.paperSize}_${config.orientation}.pdf`,
          blob: compiled.blob,
          file: compiled.blob as unknown as File,
          pageCount: compiled.pageCount,
          paperSize: compiled.paperSize,
          orientation: compiled.orientation,
          pageSizeLabel: compiled.pageSizeLabel,
          byteSize: compiled.blob.size,
          pages: [],
          title: 'Configurable Monograph',
        };
      },
    });

    assert.equal(outcome.ok, true);
    assert.equal(outcome.sheetOpened, true);
    const initialReq = latest.current;
    assert.ok(initialReq);
    assert.equal(initialReq.asset, null, 'Configurator should start with no compiled PDF asset');
    assert.equal(initialReq.paperSize, 'a4');
    assert.equal(initialReq.orientation, 'portrait');
    assert.equal(initialReq.expectedPageCount, 2);

    const chosen: PdfExportConfig = {
      paperSize: 'letter',
      orientation: 'landscape',
      watermark: true,
    };
    const generatedAsset = await initialReq.generatePdf!(chosen);
    updateActivePdfExportRequest((curr) => ({
      ...curr,
      asset: generatedAsset,
      paperSize: generatedAsset.paperSize,
      orientation: generatedAsset.orientation || chosen.orientation,
      watermark: Boolean(chosen.watermark),
    }));

    assert.deepEqual(receivedConfigs, [
      { paperSize: 'letter', orientation: 'landscape', watermark: true },
    ]);
    const updatedReq = latest.current;
    assert.ok(updatedReq);
    assert.ok(updatedReq.asset);
    assert.equal(updatedReq.paperSize, 'letter');
    assert.equal(updatedReq.orientation, 'landscape');
    assert.equal(updatedReq.watermark, true);
    assert.equal(updatedReq.asset.pageSizeLabel, 'US Letter Landscape · 11 × 8.5 in');
  } finally {
    closePdfExportSheet();
    assert.equal(latest.current, null);
    unsubscribe();
  }
});

test('compilePageImagesToPdfBlob embeds optional Mimi::you watermark metadata and vector layer when enabled', async () => {
  const clean = compilePageImagesToPdfBlob(
    [{ dataUrl: ONE_BY_ONE_PNG_DATA_URL, format: 'PNG' }],
    { title: 'Clean Monograph', paperSize: 'a4', orientation: 'portrait', watermark: false }
  );
  assert.equal(clean.watermarked, false);
  const cleanAscii = new TextDecoder('latin1').decode(new Uint8Array(await clean.blob.arrayBuffer()));
  assert.doesNotMatch(cleanAscii, /Intellectual Property Protected/);

  const protectedPdf = compilePageImagesToPdfBlob(
    [
      { dataUrl: ONE_BY_ONE_PNG_DATA_URL, format: 'PNG' },
      { dataUrl: ONE_BY_ONE_PNG_DATA_URL, format: 'PNG' },
    ],
    { title: 'Shared Monograph', paperSize: 'a4', orientation: 'portrait', watermark: true }
  );
  assert.equal(protectedPdf.watermarked, true);
  assert.equal(protectedPdf.pageCount, 2);
  const protectedBytes = new Uint8Array(await protectedPdf.blob.arrayBuffer());
  assert.equal(isValidPdfSignature(protectedBytes), true);
  const protectedAscii = new TextDecoder('latin1').decode(protectedBytes);
  assert.match(protectedAscii, new RegExp(PDF_WATERMARK_TEXT));
  assert.match(protectedAscii, /Intellectual Property Protected/);
});

test('buildA4ArchivalMonographHtml omits diagonal watermark overlays and embeds single-line archival footer imprint', () => {
  const manifest = {
    editionId: 'ed_wm_1',
    zineId: 'zine_wm_1',
    slug: 'watermark-test',
    title: 'Watermark Test Monograph',
    subtitle: 'Editorial Proof',
    abstract: 'Testing clean archival footer attribution without diagonal overlays.',
    tone: 'EDITORIAL',
    provenanceCode: 'NM-WM1',
    authorHandle: 'avaawittkop',
    visibility: 'private',
    publishedAt: Date.now(),
    plates: [],
  } as unknown as PublicationEditionManifest;

  const cleanHtml = buildA4ArchivalMonographHtml(manifest, null, { watermark: false });
  assert.equal(cleanHtml.includes('class="a4-watermark-layer"'), false);
  assert.equal(cleanHtml.includes('data-archival-imprint="standard"'), true);
  assert.match(
    cleanHtml,
    /MIMI::YOU \/\/ @AVAAWITTKOP \| NM-WM1 \| mimi\.you\/z\/watermark-test — PAGE 01 OF 06/
  );

  const protectedHtml = buildA4ArchivalMonographHtml(manifest, null, { watermark: true });
  assert.equal(protectedHtml.includes('class="a4-watermark-layer"'), false);
  assert.equal(protectedHtml.includes('data-archival-imprint="protected"'), true);
  assert.equal(protectedHtml.includes('PROTECTED ARCHIVAL IMPRINT'), true);
});

test('PdfExportSheet pub/sub distribution opens, updates subscribers, and closes cleanly', () => {
  const seenIds: Array<string | null> = [];
  const unsubscribe = subscribePdfExportSheet((req) => {
    seenIds.push(req ? req.id : null);
  });

  const compiled = compilePageImagesToPdfBlob(
    [{ dataUrl: ONE_BY_ONE_PNG_DATA_URL, format: 'PNG' }],
    { title: 'Test Monograph' }
  );

  const outcome = distributePdfAsset({
    id: 'pdf_test_1',
    filename: 'mimi-test-monograph.pdf',
    blob: compiled.blob,
    file: compiled.blob as unknown as File,
    pageCount: compiled.pageCount,
    paperSize: compiled.paperSize,
    pageSizeLabel: compiled.pageSizeLabel,
    byteSize: compiled.blob.size,
    pages: [],
    title: 'Test Monograph',
    subtitle: 'Print-Ready A4 · 1 Page',
  });

  assert.equal(outcome.ok, true);
  assert.equal(outcome.sheetOpened, true);
  assert.equal(outcome.pageCount, 1);
  assert.ok(getLastPdfDistributionRequest());
  assert.equal(seenIds.length, 2);
  assert.ok(seenIds[1]);

  closePdfExportSheet();
  assert.equal(seenIds[seenIds.length - 1], null);
  unsubscribe();
});

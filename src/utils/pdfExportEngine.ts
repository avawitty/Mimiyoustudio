import { jsPDF } from 'jspdf';
import { PublicationEditionManifest, PublicationPlateItem, ZineMetadata } from '../types';
import {
  buildA4ArchivalMonographHtml,
  normalizeExportSlug,
  printHtmlInHiddenIframe,
  resolveExportPlatesWithImages,
  wrapEditorialLines,
} from './exportRenderer';
import {
  canvasToPngBlob,
  detectPwaDistributionCapabilities,
  ExportLayoutConfig,
  ExportOrientation,
  ExportPaperSize,
  formatByteSize,
  loadCorsSafeImage,
  resolveExportDimensions,
} from './pngExportEngine';
import {
  isDocumentarySupportingSource,
  sanitizeZineProvenanceAndCitations,
} from './zineResearchIntelligence';
import { isPublishableCelestialPlate } from './celestialProvider';
import { normalizeEditorialSentenceCase, toEditorialTitleCase } from './zineLogic';
import {
  ArchivalFooterMeta,
  buildArchivalPrintPagesPlan,
  extractRawDebrisAndDirectives,
  formatArchivalPageFooter,
  sanitizeEditorialCopy,
  shouldRenderCelestialModule,
} from './zineReaderHelpers';
import {
  compileEditionContextColophon,
  stripPrivateColophonForPublicAperture,
} from './intellectualLineage';

export const PDF_MAGIC_BYTES = [0x25, 0x50, 0x44, 0x46, 0x2d] as const; // "%PDF-"
export const PDF_WATERMARK_TEXT = 'Mimi::you' as const;

export type PdfPaperSize = ExportPaperSize;
export type PdfOrientation = ExportOrientation;
export interface PdfExportConfig extends ExportLayoutConfig {
  watermark?: boolean;
}

export interface PdfPagePreview {
  pageNumber: number;
  label: string;
  subtitle?: string;
  previewBlob: Blob;
  width: number;
  height: number;
}

export interface PdfExportAsset {
  id: string;
  filename: string;
  blob: Blob;
  file: File;
  pageCount: number;
  paperSize: PdfPaperSize;
  orientation?: PdfOrientation;
  watermarked?: boolean;
  pageSizeLabel: string;
  byteSize: number;
  pages: PdfPagePreview[];
  title: string;
  subtitle?: string;
  shareText?: string;
  printHtml?: string;
}

export interface PdfDistributionRequest {
  id: string;
  title: string;
  subtitle?: string;
  shareText?: string;
  asset: PdfExportAsset | null;
  paperSize: PdfPaperSize;
  orientation: PdfOrientation;
  watermark?: boolean;
  expectedPageCount?: number;
  generatePdf?: (config: PdfExportConfig) => Promise<PdfExportAsset>;
  createdAt: number;
}

export interface PdfDistributionOutcome {
  ok: boolean;
  pageCount: number;
  sheetOpened: boolean;
  message: string;
  error?: string;
  asset?: PdfExportAsset;
}

type PdfSheetListener = (request: PdfDistributionRequest | null) => void;

const pdfSheetListeners = new Set<PdfSheetListener>();
let activePdfSheetRequest: PdfDistributionRequest | null = null;
let lastPdfDistributionRequest: PdfDistributionRequest | null = null;

/**
 * Pure helper: sanitize any arbitrary title/slug into a clean `.pdf` filename.
 */
export function sanitizePdfFilename(rawName: string, fallback = 'mimi-zine-print'): string {
  const withoutExt = String(rawName || '')
    .trim()
    .replace(/\.(?:pdf|html?|png|jpe?g|webp)$/i, '');

  const slug = withoutExt
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/[-_]{2,}/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '')
    .slice(0, 96);

  const base = slug || fallback.toLowerCase().replace(/[^a-z0-9_-]+/g, '-') || 'mimi-zine-print';
  return `${base}.pdf`;
}

/**
 * Pure helper: verify the 5-byte `%PDF-` signature header.
 */
export function isValidPdfSignature(bytes: Uint8Array | null | undefined): boolean {
  if (!bytes || bytes.byteLength < PDF_MAGIC_BYTES.length) return false;
  for (let i = 0; i < PDF_MAGIC_BYTES.length; i++) {
    if (bytes[i] !== PDF_MAGIC_BYTES[i]) return false;
  }
  return true;
}

/**
 * Detect whether the current browser / PWA supports Web Share API Level 2 for PDF files.
 */
export function detectPdfShareCapabilities() {
  const base = detectPwaDistributionCapabilities();
  let canSharePdfFile = false;
  try {
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      typeof File !== 'undefined'
    ) {
      const probe = new File([new Uint8Array(PDF_MAGIC_BYTES)], 'probe.pdf', {
        type: 'application/pdf',
      });
      canSharePdfFile = navigator.canShare({ files: [probe] });
    }
  } catch {
    canSharePdfFile = false;
  }
  return {
    ...base,
    canSharePdfFile,
  };
}

/**
 * Pure/isomorphic helper: compile an ordered list of rendered page images into a
 * genuine multi-page print-ready PDF binary Blob (A4 or US Letter, Portrait or Landscape)
 * with optional Mimi::you intellectual-property watermark protection.
 */
export function compilePageImagesToPdfBlob(
  pages: Array<{ dataUrl: string; format: 'JPEG' | 'PNG' }>,
  meta: {
    title: string;
    author?: string;
    subject?: string;
    paperSize?: PdfPaperSize;
    orientation?: PdfOrientation;
    watermark?: boolean;
    /** Set true when the caller already rasterized the watermark onto page canvases */
    watermarkRenderedOnCanvas?: boolean;
  }
): {
  blob: Blob;
  pageCount: number;
  pageSizeLabel: string;
  paperSize: PdfPaperSize;
  orientation: PdfOrientation;
  watermarked: boolean;
} {
  if (!pages.length) {
    throw new Error('Cannot compile a print-ready PDF with zero pages.');
  }

  const dims = resolveExportDimensions({
    format: 'plate-a4',
    paperSize: meta.paperSize,
    orientation: meta.orientation,
  });
  const { paperSize, orientation, mmWidth: pageWidthMm, mmHeight: pageHeightMm, pageSizeLabel } =
    dims;
  const watermarked = Boolean(meta.watermark);

  const pdf = new jsPDF({
    orientation,
    unit: 'mm',
    format: paperSize,
    compress: true,
  });

  pdf.setProperties({
    title: meta.title || 'Mimi Archival Monograph',
    subject: meta.subject || 'Print-Ready Editorial Monograph',
    author: meta.author ? `@${meta.author.replace(/^@+/, '')}` : 'Mimi Editorial Press',
    creator: 'Mimi Editorial Press',
    ...(watermarked
      ? { keywords: `${PDF_WATERMARK_TEXT}, Intellectual Property Protected, Share Copy` }
      : {}),
  });

  pages.forEach((page, index) => {
    if (index > 0) {
      pdf.addPage(paperSize, orientation);
    }
    pdf.addImage(page.dataUrl, page.format, 0, 0, pageWidthMm, pageHeightMm, undefined, 'FAST');
  });

  const arrayBuffer = pdf.output('arraybuffer');
  const blob = new Blob([arrayBuffer], { type: 'application/pdf' });

  return {
    blob,
    pageCount: pages.length,
    pageSizeLabel,
    paperSize,
    orientation,
    watermarked,
  };
}

/**
 * Preserved export hook: diagonal repeating watermarks have been intentionally replaced
 * by the single-line 8pt monospace archival footer pinned to the bottom margin of every page.
 */
export function drawPdfWatermarkOverlay(
  _canvas: HTMLCanvasElement,
  _options?: {
    text?: string;
    authorHandle?: string;
  }
): void {
  // Intentionally empty: zero diagonal overlays across editorial copy or plates.
  // Attribution and provenance are rendered cleanly in the single-line archival footer.
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  const iw = img.naturalWidth || img.width || dw;
  const ih = img.naturalHeight || img.height || dh;
  const targetRatio = dw / dh;
  const imgRatio = iw / ih;
  let sx = 0;
  let sy = 0;
  let sw = iw;
  let sh = ih;

  if (imgRatio > targetRatio) {
    sw = ih * targetRatio;
    sx = (iw - sw) / 2;
  } else {
    sh = iw / targetRatio;
    sy = (ih - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function createArchivalSheetCanvas(paperSize: PdfPaperSize = 'a4', orientation: PdfOrientation = 'portrait') {
  const dims = resolveExportDimensions({ format: 'plate-a4', paperSize, orientation });
  const { width, height } = dims;
  const isLandscape = orientation === 'landscape';
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Clean porcelain paper backdrop + inner archival sheet matching PngExportSheet aesthetic
  ctx.fillStyle = '#FAF8F5';
  ctx.fillRect(0, 0, width, height);

  const outerInset = isLandscape ? 48 : 58;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(outerInset, outerInset, width - outerInset * 2, height - outerInset * 2);
  ctx.strokeStyle = '#E5E0D8';
  ctx.lineWidth = 2;
  ctx.strokeRect(outerInset, outerInset, width - outerInset * 2, height - outerInset * 2);

  const pad = isLandscape ? 78 : 90;
  return { canvas, ctx, width, height, pad, innerW: width - pad * 2, isLandscape };
}

function drawArchivalHeaderAndFooter(params: {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  pad: number;
  innerW: number;
  leftTop: string;
  rightTop: string;
  footerMeta: ArchivalFooterMeta;
  pageNumber: number;
  totalPages: number;
}) {
  const { ctx, width, height, pad, innerW, leftTop, rightTop, footerMeta, pageNumber, totalPages } =
    params;

  ctx.save();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#6E6A63';
  ctx.font = '600 17px "JetBrains Mono", monospace';
  ctx.fillText(leftTop.toUpperCase().slice(0, 48), pad, pad + 20);

  const rightTopUpper = rightTop.toUpperCase().slice(0, 32);
  const rightTopW = ctx.measureText(rightTopUpper).width;
  ctx.fillStyle = '#0D7A53';
  ctx.fillText(rightTopUpper, pad + innerW - rightTopW, pad + 20);

  ctx.strokeStyle = '#E5E0D8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pad, pad + 42);
  ctx.lineTo(pad + innerW, pad + 42);
  ctx.stroke();

  // Single-line 8pt-equivalent monospace archival footer pinned to bottom margin
  const footY = height - pad - 4;
  ctx.strokeStyle = '#E5E0D8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(pad, footY - 30);
  ctx.lineTo(pad + innerW, footY - 30);
  ctx.stroke();

  const footerLine = formatArchivalPageFooter(footerMeta, pageNumber, totalPages);
  ctx.fillStyle = '#6E6A63';
  ctx.font = '500 15px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(footerLine, width / 2, footY, innerW);
  ctx.restore();
}

async function renderCoverManifestCanvas(params: {
  manifest: PublicationEditionManifest;
  zine?: ZineMetadata | null;
  coverImageUrl?: string | null;
  preloadedCoverImage?: HTMLImageElement | null;
  footerMeta: ArchivalFooterMeta;
  pageNumber: number;
  totalPages: number;
  issuedDate: string;
  paperSize: PdfPaperSize;
  orientation: PdfOrientation;
}): Promise<HTMLCanvasElement | null> {
  const sheet = createArchivalSheetCanvas(params.paperSize, params.orientation);
  if (!sheet) return null;
  const { canvas, ctx, width, height, pad, innerW, isLandscape } = sheet;

  const safeContent = params.zine?.content
    ? sanitizeZineProvenanceAndCitations(params.zine.content)
    : undefined;
  const titleText = toEditorialTitleCase(
    sanitizeEditorialCopy(params.manifest.title || params.zine?.title || 'Untitled Monograph')
  );
  const provenanceCode = (params.manifest.provenanceCode || 'NM-001').toUpperCase();
  const tone = (params.zine?.tone || params.manifest.tone || 'EDITORIAL').toUpperCase();

  drawArchivalHeaderAndFooter({
    ctx,
    width,
    height,
    pad,
    innerW,
    leftTop: `MIMI::YOU ARCHIVAL PRESS · ${tone}`,
    rightTop: provenanceCode,
    footerMeta: params.footerMeta,
    pageNumber: params.pageNumber,
    totalPages: params.totalPages,
  });

  const contentTop = pad + 78;
  const contentBottom = height - pad - 68;
  const pullQuote = normalizeEditorialSentenceCase(
    sanitizeEditorialCopy(safeContent?.oracular_mirror || params.manifest.subtitle || '')
  );
  const thesis = normalizeEditorialSentenceCase(
    sanitizeEditorialCopy(
      safeContent?.expanded_reflection || params.manifest.abstract || params.manifest.description || ''
    )
  );

  let cursorY = contentTop + 24;
  ctx.fillStyle = '#0D7A53';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillText(`COVER MANIFEST · ${params.issuedDate.toUpperCase()}`, pad, cursorY);
  cursorY += 58;

  const titleLines = wrapEditorialLines(titleText, isLandscape ? 36 : 22, 3);
  ctx.fillStyle = '#141413';
  ctx.font = `italic 400 ${isLandscape ? 60 : 72}px "Cormorant Garamond", Georgia, serif`;
  for (const line of titleLines) {
    ctx.fillText(line, pad, cursorY);
    cursorY += isLandscape ? 66 : 78;
  }

  cursorY += 18;
  if (pullQuote) {
    const qLines = wrapEditorialLines(`“${pullQuote}”`, isLandscape ? 72 : 52, 3);
    const blockH = qLines.length * 40;
    ctx.fillStyle = '#141413';
    ctx.fillRect(pad, cursorY - 22, 4, Math.max(36, blockH));
    ctx.fillStyle = '#2B2A28';
    ctx.font = 'italic 400 31px "Cormorant Garamond", Georgia, serif';
    for (const qLine of qLines) {
      ctx.fillText(qLine, pad + 24, cursorY);
      cursorY += 40;
    }
    cursorY += 28;
  }

  if (params.coverImageUrl && cursorY < contentBottom - 360) {
    const coverH = Math.min(isLandscape ? 360 : 540, Math.round((contentBottom - cursorY) * 0.56));
    if (coverH > 180) {
      const img =
        params.preloadedCoverImage !== undefined
          ? params.preloadedCoverImage
          : await loadCorsSafeImage(params.coverImageUrl);
      if (img) {
        ctx.fillStyle = '#141413';
        ctx.fillRect(pad, cursorY, innerW, coverH);
        drawCoverImage(ctx, img, pad, cursorY, innerW, coverH);
        ctx.strokeStyle = '#E5E0D8';
        ctx.lineWidth = 2;
        ctx.strokeRect(pad, cursorY, innerW, coverH);
        cursorY += coverH + 40;
      }
    }
  }

  if (thesis && cursorY < contentBottom - 80) {
    const maxLines = Math.max(2, Math.min(8, Math.floor((contentBottom - cursorY) / 36)));
    const tLines = wrapEditorialLines(thesis, isLandscape ? 78 : 60, maxLines);
    if (tLines.length > 0) {
      const boxH = tLines.length * 36 + 52;
      ctx.fillStyle = '#F6FAF8';
      ctx.fillRect(pad, cursorY - 12, innerW, boxH);
      ctx.fillStyle = '#109E6C';
      ctx.fillRect(pad, cursorY - 12, 6, boxH);

      ctx.fillStyle = '#0D7A53';
      ctx.font = '600 16px "JetBrains Mono", monospace';
      ctx.fillText('THE REFRACTION // EDITORIAL SYNTHESIS', pad + 26, cursorY + 18);

      ctx.fillStyle = '#262523';
      ctx.font = 'italic 400 26px "Cormorant Garamond", Georgia, serif';
      let ty = cursorY + 54;
      for (const line of tLines) {
        ctx.fillText(line, pad + 26, ty);
        ty += 36;
      }
    }
  }

  return canvas;
}

function renderOracularMirrorCanvas(params: {
  manifest: PublicationEditionManifest;
  zine?: ZineMetadata | null;
  footerMeta: ArchivalFooterMeta;
  pageNumber: number;
  totalPages: number;
  paperSize: PdfPaperSize;
  orientation: PdfOrientation;
}): HTMLCanvasElement | null {
  const sheet = createArchivalSheetCanvas(params.paperSize, params.orientation);
  if (!sheet) return null;
  const { canvas, ctx, width, height, pad, innerW, isLandscape } = sheet;

  const safeContent = params.zine?.content
    ? sanitizeZineProvenanceAndCitations(params.zine.content)
    : undefined;

  drawArchivalHeaderAndFooter({
    ctx,
    width,
    height,
    pad,
    innerW,
    leftTop: 'ORACULAR JUDGMENT & POETIC INTERPRETATION',
    rightTop: `PAGE ${String(params.pageNumber).padStart(2, '0')}`,
    footerMeta: params.footerMeta,
    pageNumber: params.pageNumber,
    totalPages: params.totalPages,
  });

  let cursorY = pad + 92;
  ctx.fillStyle = '#0D7A53';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillText('PRIMARY THESIS VERDICT', pad, cursorY);
  cursorY += 46;

  const verdict = normalizeEditorialSentenceCase(
    sanitizeEditorialCopy(
      safeContent?.oracular_mirror || params.manifest.conceptualThesis || params.manifest.title || ''
    )
  );
  const verdictLines = wrapEditorialLines(`“${verdict}”`, isLandscape ? 58 : 42, 6);
  const verdictBoxH = verdictLines.length * 48 + 56;
  ctx.fillStyle = '#FAF8F5';
  ctx.fillRect(pad, cursorY - 12, innerW, verdictBoxH);
  ctx.strokeStyle = '#E5E0D8';
  ctx.lineWidth = 2;
  ctx.strokeRect(pad, cursorY - 12, innerW, verdictBoxH);

  ctx.fillStyle = '#141413';
  ctx.font = 'italic 400 38px "Cormorant Garamond", Georgia, serif';
  let vy = cursorY + 42;
  for (const line of verdictLines) {
    ctx.fillText(line, pad + 32, vy);
    vy += 48;
  }
  cursorY += verdictBoxH + 44;

  const interpretation = normalizeEditorialSentenceCase(
    sanitizeEditorialCopy(
      safeContent?.expanded_reflection || params.manifest.abstract || ''
    )
  );
  if (interpretation) {
    ctx.fillStyle = '#6E6A63';
    ctx.font = '600 17px "JetBrains Mono", monospace';
    ctx.fillText('POETIC INTERPRETATION', pad, cursorY);
    cursorY += 38;

    const pLines = wrapEditorialLines(interpretation, isLandscape ? 78 : 58, 10);
    ctx.fillStyle = '#262523';
    ctx.font = '400 28px "Cormorant Garamond", Georgia, serif';
    for (const line of pLines) {
      if (cursorY > height - pad - 240) break;
      ctx.fillText(line, pad, cursorY);
      cursorY += 40;
    }
    cursorY += 30;
  }

  const mirror = safeContent?.mirrorSpecimenPlate;
  const mirrorText = normalizeEditorialSentenceCase(
    sanitizeEditorialCopy(
      mirror?.reflectiveInterpretation ||
        safeContent?.conclusionPlate?.centralQuestionRevisited ||
        ''
    )
  );
  if (mirrorText && cursorY < height - pad - 140) {
    const mLines = wrapEditorialLines(`“${mirrorText}”`, isLandscape ? 74 : 54, 5);
    const mBoxH = mLines.length * 36 + 86;
    ctx.fillStyle = '#FAF8F5';
    ctx.fillRect(pad, cursorY, innerW, mBoxH);
    ctx.strokeStyle = '#E5E0D8';
    ctx.lineWidth = 2;
    ctx.strokeRect(pad, cursorY, innerW, mBoxH);

    ctx.fillStyle = '#0D7A53';
    ctx.font = '600 16px "JetBrains Mono", monospace';
    ctx.fillText(
      `MIRROR / REFLECTION SYNTHESIS${mirror?.motifTitle ? ` · ${mirror.motifTitle.toUpperCase()}` : ''}`.slice(0, 60),
      pad + 26,
      cursorY + 34
    );

    ctx.fillStyle = '#262523';
    ctx.font = 'italic 400 27px "Cormorant Garamond", Georgia, serif';
    let my = cursorY + 74;
    for (const line of mLines) {
      ctx.fillText(line, pad + 26, my);
      my += 36;
    }
  }

  return canvas;
}

function renderCelestialBiosemioticCanvas(params: {
  manifest: PublicationEditionManifest;
  zine?: ZineMetadata | null;
  footerMeta: ArchivalFooterMeta;
  pageNumber: number;
  totalPages: number;
  paperSize: PdfPaperSize;
  orientation: PdfOrientation;
}): HTMLCanvasElement | null {
  const sheet = createArchivalSheetCanvas(params.paperSize, params.orientation);
  if (!sheet) return null;
  const { canvas, ctx, width, height, pad, innerW, isLandscape } = sheet;

  const safeContent = params.zine?.content
    ? sanitizeZineProvenanceAndCitations(params.zine.content)
    : undefined;
  const cel = safeContent?.celestialCalibration;
  const showCel = shouldRenderCelestialModule(cel, { forPublication: true });
  const bio = safeContent?.biosemioticsPlate;

  drawArchivalHeaderAndFooter({
    ctx,
    width,
    height,
    pad,
    innerW,
    leftTop: 'INTELLIGENCE CORRESPONDENCE',
    rightTop: `PAGE ${String(params.pageNumber).padStart(2, '0')}`,
    footerMeta: params.footerMeta,
    pageNumber: params.pageNumber,
    totalPages: params.totalPages,
  });

  let cursorY = pad + 92;

  if (showCel && cel) {
    const signs = [cel.sunSign, cel.moonSign, cel.risingSign].filter(Boolean).join(' / ');
    const celText = normalizeEditorialSentenceCase(
      sanitizeEditorialCopy(cel.scryThemeCrossover || cel.temperamentSummary || '')
    );
    const lines = wrapEditorialLines(`“${celText}”`, isLandscape ? 72 : 54, 6);
    const boxH = 136 + lines.length * 38;
    ctx.fillStyle = '#FCF9F9';
    ctx.fillRect(pad, cursorY, innerW, boxH);
    ctx.strokeStyle = '#E5D5D5';
    ctx.lineWidth = 2;
    ctx.strokeRect(pad, cursorY, innerW, boxH);

    ctx.fillStyle = '#991B1B';
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText(`CELESTIAL CALIBRATION · ${signs.toUpperCase()}`.slice(0, 64), pad + 28, cursorY + 40);

    if (cel.calculatedDataSummary) {
      ctx.fillStyle = '#6E6A63';
      ctx.font = '500 16px "JetBrains Mono", monospace';
      ctx.fillText(sanitizeEditorialCopy(cel.calculatedDataSummary).toUpperCase().slice(0, 68), pad + 28, cursorY + 74);
    }

    ctx.fillStyle = '#262523';
    ctx.font = 'italic 400 28px "Cormorant Garamond", Georgia, serif';
    let cy = cursorY + 118;
    for (const line of lines) {
      ctx.fillText(line, pad + 28, cy);
      cy += 38;
    }
    cursorY += boxH + 40;
  }

  if (bio) {
    const title = sanitizeEditorialCopy(
      bio.organismAnalogy || bio.concept || bio.title || 'Biosemiotic Correspondence'
    );
    const body = sanitizeEditorialCopy(
      [bio.signClassification, bio.biologicalDefinition, bio.editorialTranslation || bio.creativeApplication]
        .filter(Boolean)
        .join(' — ')
    );
    const lines = wrapEditorialLines(body, isLandscape ? 72 : 54, 8);
    const boxH = 132 + lines.length * 38;
    ctx.fillStyle = '#FAF8F5';
    ctx.fillRect(pad, cursorY, innerW, boxH);
    ctx.strokeStyle = '#E5E0D8';
    ctx.lineWidth = 2;
    ctx.strokeRect(pad, cursorY, innerW, boxH);

    ctx.fillStyle = '#0D7A53';
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText('BIOSEMIOTIC & SENSORY CORRESPONDENCE', pad + 28, cursorY + 40);

    ctx.fillStyle = '#141413';
    ctx.font = 'italic 500 34px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(title.slice(0, 56), pad + 28, cursorY + 86);

    ctx.fillStyle = '#262523';
    ctx.font = '400 27px "Cormorant Garamond", Georgia, serif';
    let by = cursorY + 128;
    for (const line of lines) {
      ctx.fillText(line, pad + 28, by);
      by += 38;
    }
  }

  return canvas;
}

async function renderVisualPlateCanvas(params: {
  plate: PublicationPlateItem;
  plateIndex: number;
  totalPlates: number;
  preloadedImage?: HTMLImageElement | null;
  footerMeta: ArchivalFooterMeta;
  pageNumber: number;
  totalPages: number;
  zineTitle: string;
  paperSize: PdfPaperSize;
  orientation: PdfOrientation;
}): Promise<HTMLCanvasElement | null> {
  const sheet = createArchivalSheetCanvas(params.paperSize, params.orientation);
  if (!sheet) return null;
  const { canvas, ctx, width, height, pad, innerW } = sheet;

  const numStr = String(params.plateIndex + 1).padStart(2, '0');
  const totalPlateStr = String(params.totalPlates).padStart(2, '0');
  const cleanHeadline = toEditorialTitleCase(
    sanitizeEditorialCopy(params.plate.headline || `Plate ${numStr}`)
  );

  drawArchivalHeaderAndFooter({
    ctx,
    width,
    height,
    pad,
    innerW,
    leftTop: `PLATE_${numStr} // VISUAL SPECIMEN`,
    rightTop: `${numStr} OF ${totalPlateStr}`,
    footerMeta: params.footerMeta,
    pageNumber: params.pageNumber,
    totalPages: params.totalPages,
  });

  // Generous archival margins around full-bleed plate frame (zero text collision)
  const frameTop = pad + 88;
  const frameBottom = height - pad - 116;
  const frameH = Math.max(420, frameBottom - frameTop);

  const img =
    params.preloadedImage !== undefined
      ? params.preloadedImage
      : params.plate.imageUrl
      ? await loadCorsSafeImage(params.plate.imageUrl)
      : null;

  if (img) {
    ctx.fillStyle = '#141413';
    ctx.fillRect(pad, frameTop, innerW, frameH);
    drawCoverImage(ctx, img, pad, frameTop, innerW, frameH);
  } else {
    ctx.fillStyle = '#FAF8F5';
    ctx.fillRect(pad, frameTop, innerW, frameH);
    ctx.fillStyle = '#0D7A53';
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`PLATE_${numStr} // ARCHIVAL SPECIMEN`, width / 2, frameTop + frameH / 2 - 42);
    ctx.fillStyle = '#141413';
    ctx.font = 'italic 400 48px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(cleanHeadline.slice(0, 42), width / 2, frameTop + frameH / 2 + 16);
    ctx.textAlign = 'left';
  }

  ctx.strokeStyle = '#E5E0D8';
  ctx.lineWidth = 2;
  ctx.strokeRect(pad, frameTop, innerW, frameH);

  // Clean figure caption below image
  ctx.fillStyle = '#6E6A63';
  ctx.font = '500 16px "JetBrains Mono", monospace';
  const caption = `FIG. ${numStr} — ${cleanHeadline.toUpperCase()}`.slice(0, 74);
  const capW = ctx.measureText(caption).width;
  ctx.fillText(caption, pad + innerW - capW, frameBottom + 34);

  return canvas;
}

function renderPlateCommentaryCanvas(params: {
  plate: PublicationPlateItem;
  plateIndex: number;
  totalPlates: number;
  footerMeta: ArchivalFooterMeta;
  pageNumber: number;
  totalPages: number;
  paperSize: PdfPaperSize;
  orientation: PdfOrientation;
}): HTMLCanvasElement | null {
  const sheet = createArchivalSheetCanvas(params.paperSize, params.orientation);
  if (!sheet) return null;
  const { canvas, ctx, width, height, pad, innerW, isLandscape } = sheet;

  const numStr = String(params.plateIndex + 1).padStart(2, '0');
  const totalPlateStr = String(params.totalPlates).padStart(2, '0');
  const cleanHeadline = toEditorialTitleCase(
    sanitizeEditorialCopy(params.plate.headline || `Plate ${numStr}`)
  );
  const cleanSubhead = sanitizeEditorialCopy(
    params.plate.subhead || params.plate.plateCode || `PLATE_${numStr}`
  );
  const cleanBody = normalizeEditorialSentenceCase(
    sanitizeEditorialCopy(params.plate.bodyCopy || '')
  );

  drawArchivalHeaderAndFooter({
    ctx,
    width,
    height,
    pad,
    innerW,
    leftTop: `PLATE_${numStr} // EDITORIAL COMMENTARY`,
    rightTop: `${numStr} OF ${totalPlateStr}`,
    footerMeta: params.footerMeta,
    pageNumber: params.pageNumber,
    totalPages: params.totalPages,
  });

  // Static block layout with generous vertical margin-bottom spacing (zero collisions)
  let cursorY = pad + 112;
  ctx.fillStyle = '#0D7A53';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillText(cleanSubhead.toUpperCase().slice(0, 64), pad, cursorY);
  cursorY += 56;

  const headlineLines = wrapEditorialLines(cleanHeadline, isLandscape ? 38 : 26, 4);
  ctx.fillStyle = '#141413';
  ctx.font = 'italic 400 58px "Cormorant Garamond", Georgia, serif';
  for (const line of headlineLines) {
    ctx.fillText(line, pad, cursorY);
    cursorY += 66;
  }

  // Explicit 24pt+ vertical separation below header
  cursorY += 28;
  ctx.strokeStyle = '#E5E0D8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pad, cursorY);
  ctx.lineTo(pad + 140, cursorY);
  ctx.stroke();
  cursorY += 48;

  const contentBottom = height - pad - 88;
  const maxLines = Math.max(6, Math.floor((contentBottom - cursorY) / 44));
  const bodyLines = wrapEditorialLines(cleanBody, isLandscape ? 74 : 54, maxLines);
  if (bodyLines.length > 0) {
    const blockH = bodyLines.length * 44;
    ctx.fillStyle = '#D8D3CA';
    ctx.fillRect(pad, cursorY - 24, 4, Math.max(40, blockH));

    ctx.fillStyle = '#262523';
    ctx.font = '400 32px "Cormorant Garamond", Georgia, serif';
    for (const bLine of bodyLines) {
      ctx.fillText(bLine, pad + 28, cursorY);
      cursorY += 44;
    }
  }

  return canvas;
}

function renderSemioticTouchpointsCanvas(params: {
  manifest: PublicationEditionManifest;
  zine?: ZineMetadata | null;
  footerMeta: ArchivalFooterMeta;
  pageNumber: number;
  totalPages: number;
  paperSize: PdfPaperSize;
  orientation: PdfOrientation;
}): HTMLCanvasElement | null {
  const sheet = createArchivalSheetCanvas(params.paperSize, params.orientation);
  if (!sheet) return null;
  const { canvas, ctx, width, height, pad, innerW, isLandscape } = sheet;

  const safeContent = params.zine?.content
    ? sanitizeZineProvenanceAndCitations(params.zine.content)
    : undefined;
  const semiotic = safeContent?.semioticTouchpoints;
  const discoveries = safeContent?.conclusionPlate?.keyDiscoveries || [];

  drawArchivalHeaderAndFooter({
    ctx,
    width,
    height,
    pad,
    innerW,
    leftTop: 'REFINED SEMIOTIC TOUCHPOINTS // FULL INDEX',
    rightTop: `PAGE ${String(params.pageNumber).padStart(2, '0')}`,
    footerMeta: params.footerMeta,
    pageNumber: params.pageNumber,
    totalPages: params.totalPages,
  });

  let cursorY = pad + 94;
  ctx.fillStyle = '#141413';
  ctx.font = 'italic 400 48px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('Refined Semiotic Touchpoints', pad, cursorY);
  cursorY += 54;

  const entries: Array<{ num: string; label: string; title: string; detail: string }> = [];
  if (semiotic?.object) {
    entries.push({
      num: '01',
      label: 'OBJECT OF INTEREST',
      title: sanitizeEditorialCopy(semiotic.object.title || 'Archival Specimen'),
      detail: sanitizeEditorialCopy(semiotic.object.description || ''),
    });
  }
  if (semiotic?.lexicon) {
    entries.push({
      num: '02',
      label: `LEXICON (${semiotic.lexicon.partOfSpeech || 'TERM'})`,
      title: sanitizeEditorialCopy(semiotic.lexicon.term || 'Key Term'),
      detail: sanitizeEditorialCopy(semiotic.lexicon.definition || ''),
    });
  }
  if (semiotic?.inquiry) {
    entries.push({
      num: '03',
      label: 'RELATIVE INQUIRY',
      title: sanitizeEditorialCopy(semiotic.inquiry.fieldOrTopic || 'Research Thread'),
      detail: sanitizeEditorialCopy(semiotic.inquiry.guidingQuestion || ''),
    });
  }
  discoveries.forEach((d, i) => {
    entries.push({
      num: String(entries.length + 1).padStart(2, '0'),
      label: `SEMIOTIC SIGNAL 0${i + 1}`,
      title: `Observation ${i + 1}`,
      detail: sanitizeEditorialCopy(d),
    });
  });

  const contentBottom = height - pad - 74;
  for (const entry of entries) {
    const detailLines = wrapEditorialLines(entry.detail, isLandscape ? 72 : 56, 4);
    const cardH = 92 + detailLines.length * 34;
    if (cursorY + cardH > contentBottom) break;

    ctx.fillStyle = '#FAF8F5';
    ctx.fillRect(pad, cursorY, innerW, cardH);
    ctx.strokeStyle = '#E5E0D8';
    ctx.lineWidth = 2;
    ctx.strokeRect(pad, cursorY, innerW, cardH);

    ctx.fillStyle = '#0D7A53';
    ctx.font = '600 16px "JetBrains Mono", monospace';
    ctx.fillText(`${entry.num} // ${entry.label}`, pad + 26, cursorY + 34);

    ctx.fillStyle = '#141413';
    ctx.font = 'italic 500 32px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(entry.title.slice(0, 56), pad + 26, cursorY + 72);

    ctx.fillStyle = '#3A3835';
    ctx.font = '400 25px "Cormorant Garamond", Georgia, serif';
    let dy = cursorY + 108;
    for (const line of detailLines) {
      ctx.fillText(line, pad + 26, dy);
      dy += 34;
    }

    cursorY += cardH + 22;
  }

  return canvas;
}

function renderTriplicateAndSpecCanvas(params: {
  manifest: PublicationEditionManifest;
  zine?: ZineMetadata | null;
  totalPlates: number;
  footerMeta: ArchivalFooterMeta;
  pageNumber: number;
  totalPages: number;
  paperSize: PdfPaperSize;
  orientation: PdfOrientation;
}): HTMLCanvasElement | null {
  const sheet = createArchivalSheetCanvas(params.paperSize, params.orientation);
  if (!sheet) return null;
  const { canvas, ctx, width, height, pad, innerW, isLandscape } = sheet;

  const safeContent = params.zine?.content
    ? sanitizeZineProvenanceAndCitations(params.zine.content)
    : undefined;
  const semiotic = safeContent?.semioticTouchpoints;
  const screenwrite = safeContent?.screenwritePlate;

  drawArchivalHeaderAndFooter({
    ctx,
    width,
    height,
    pad,
    innerW,
    leftTop: 'TRIPLICATE SLIP & PRODUCTION SPEC',
    rightTop: `PAGE ${String(params.pageNumber).padStart(2, '0')}`,
    footerMeta: params.footerMeta,
    pageNumber: params.pageNumber,
    totalPages: params.totalPages,
  });

  let cursorY = pad + 88;
  const slips = [
    {
      bg: '#FEF9E7',
      border: '#E8D58E',
      kicker: '01 // OBJECT OF INTEREST — THE EDIT / WARDROBE',
      title: sanitizeEditorialCopy(semiotic?.object?.title || 'Curated Archive Specimen'),
      body: sanitizeEditorialCopy(
        semiotic?.object?.description || 'Material anchor carried forward into The Edit & Wardrobe.'
      ),
    },
    {
      bg: '#FDF2F4',
      border: '#EBC3CB',
      kicker: '02 // LEXICON ADDITION',
      title: sanitizeEditorialCopy(semiotic?.lexicon?.term || 'Editorial Concept'),
      body: sanitizeEditorialCopy(
        semiotic?.lexicon?.definition || 'Conceptual term archived for lexicon reference.'
      ),
    },
    {
      bg: '#FFFFFF',
      border: '#D8D3CA',
      kicker: '03 // RELATIVE INQUIRY',
      title: sanitizeEditorialCopy(semiotic?.inquiry?.fieldOrTopic || 'Scry Research Vector'),
      body: sanitizeEditorialCopy(
        semiotic?.inquiry?.guidingQuestion || 'Core research inquiry queued for Scry.'
      ),
    },
  ];

  // Clean vertical stack (never a cramped 3-column grid)
  for (const slip of slips) {
    const bLines = wrapEditorialLines(slip.body, isLandscape ? 78 : 58, 2);
    const slipH = 84 + bLines.length * 30;
    ctx.fillStyle = slip.bg;
    ctx.fillRect(pad, cursorY, innerW, slipH);
    ctx.strokeStyle = slip.border;
    ctx.lineWidth = 2;
    ctx.strokeRect(pad, cursorY, innerW, slipH);

    ctx.fillStyle = '#524E48';
    ctx.font = '600 15px "JetBrains Mono", monospace';
    ctx.fillText(slip.kicker, pad + 24, cursorY + 30);

    ctx.fillStyle = '#141413';
    ctx.font = 'italic 500 30px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(slip.title.slice(0, 56), pad + 24, cursorY + 66);

    ctx.fillStyle = '#3A3835';
    ctx.font = '400 23px "Cormorant Garamond", Georgia, serif';
    let sy = cursorY + 98;
    for (const line of bLines) {
      ctx.fillText(line, pad + 24, sy);
      sy += 30;
    }
    cursorY += slipH + 18;
  }

  cursorY += 18;
  ctx.fillStyle = '#141413';
  ctx.font = '600 17px "JetBrains Mono", monospace';
  ctx.fillText('PRODUCTION SPEC // PHASE_01 — FINISHED_FORM', pad, cursorY);
  cursorY += 32;

  const phases = [
    {
      code: 'PHASE_01 // INCITING DEBRIS',
      detail:
        sanitizeEditorialCopy(screenwrite?.sceneHeading) ||
        sanitizeEditorialCopy(safeContent?.seedPrompt || params.manifest.title || '').slice(0, 140),
    },
    {
      code: 'PHASE_02 // STRUCTURAL PIVOT',
      detail:
        sanitizeEditorialCopy(screenwrite?.action) ||
        sanitizeEditorialCopy(safeContent?.expanded_reflection || '').slice(0, 140),
    },
    {
      code: 'FINISHED_FORM // ARCHIVAL MONOGRAPH',
      detail: `${toEditorialTitleCase(sanitizeEditorialCopy(params.manifest.title))} · ${params.totalPlates} plates sequenced for print.`,
    },
  ];

  const contentBottom = height - pad - 72;
  for (const ph of phases) {
    if (cursorY > contentBottom - 68) break;
    ctx.strokeStyle = '#E5E0D8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(pad, cursorY);
    ctx.lineTo(pad + innerW, cursorY);
    ctx.stroke();
    cursorY += 26;

    ctx.fillStyle = '#6E6A63';
    ctx.font = '600 15px "JetBrains Mono", monospace';
    ctx.fillText(ph.code, pad, cursorY);
    cursorY += 30;

    const pLines = wrapEditorialLines(ph.detail, isLandscape ? 82 : 64, 2);
    ctx.fillStyle = '#262523';
    ctx.font = '400 23px "Cormorant Garamond", Georgia, serif';
    for (const line of pLines) {
      ctx.fillText(line, pad, cursorY);
      cursorY += 30;
    }
    cursorY += 12;
  }

  return canvas;
}

function renderRawDebrisCanvas(params: {
  manifest: PublicationEditionManifest;
  zine?: ZineMetadata | null;
  footerMeta: ArchivalFooterMeta;
  pageNumber: number;
  totalPages: number;
  paperSize: PdfPaperSize;
  orientation: PdfOrientation;
}): HTMLCanvasElement | null {
  const sheet = createArchivalSheetCanvas(params.paperSize, params.orientation);
  if (!sheet) return null;
  const { canvas, ctx, width, height, pad, innerW, isLandscape } = sheet;

  const safeContent = params.zine?.content
    ? sanitizeZineProvenanceAndCitations(params.zine.content)
    : undefined;
  const payload = params.zine
    ? extractRawDebrisAndDirectives(params.zine)
    : {
        rawInput: sanitizeEditorialCopy(safeContent?.seedPrompt || params.manifest.abstract || ''),
        rawLogId: 'RAW_INPUT_LOG_0001',
        directives: [{ key: 'REGISTER', value: (params.manifest.tone || 'EDITORIAL').toUpperCase() }],
        provenanceNote: null,
      };

  drawArchivalHeaderAndFooter({
    ctx,
    width,
    height,
    pad,
    innerW,
    leftTop: '(( )) RAW DEBRIS (THE IMPULSE)',
    rightTop: payload.rawLogId,
    footerMeta: params.footerMeta,
    pageNumber: params.pageNumber,
    totalPages: params.totalPages,
  });

  let cursorY = pad + 96;
  ctx.fillStyle = '#141413';
  ctx.font = 'italic 400 46px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('(( )) Raw Debris (The Impulse)', pad, cursorY);
  cursorY += 46;

  const rawLines = wrapEditorialLines(`“${payload.rawInput}”`, isLandscape ? 74 : 56, 14);
  const boxH = 80 + rawLines.length * 36;
  ctx.fillStyle = '#FAF8F5';
  ctx.fillRect(pad, cursorY, innerW, boxH);
  ctx.strokeStyle = '#D8D3CA';
  ctx.lineWidth = 2;
  ctx.strokeRect(pad, cursorY, innerW, boxH);

  ctx.fillStyle = '#6E6A63';
  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.fillText(`RAW DEBRIS // USER INPUT · ${payload.rawLogId}`, pad + 26, cursorY + 34);

  ctx.fillStyle = '#262523';
  ctx.font = 'italic 400 26px "Cormorant Garamond", Georgia, serif';
  let ry = cursorY + 76;
  for (const line of rawLines) {
    ctx.fillText(line, pad + 26, ry);
    ry += 36;
  }
  cursorY += boxH + 40;

  // Compact monospace Editorial Directives
  ctx.fillStyle = '#6E6A63';
  ctx.font = '600 16px "JetBrains Mono", monospace';
  ctx.fillText('EDITORIAL DIRECTIVES', pad, cursorY);
  cursorY += 34;

  ctx.fillStyle = '#262523';
  ctx.font = '500 17px "JetBrains Mono", monospace';
  for (const dir of payload.directives) {
    if (cursorY > height - pad - 140) break;
    ctx.fillText(`${dir.key}: ${dir.value}`.slice(0, 72), pad, cursorY);
    cursorY += 28;
  }

  // Consolidated Documentary Provenance
  const intel = params.manifest.researchIntelligence || safeContent?.researchIntelligence;
  const docSources = (intel?.sources || []).filter(isDocumentarySupportingSource).slice(0, 4);
  if ((docSources.length > 0 || payload.provenanceNote) && cursorY < height - pad - 120) {
    cursorY += 20;
    ctx.fillStyle = '#6E6A63';
    ctx.font = '600 16px "JetBrains Mono", monospace';
    ctx.fillText('CONSOLIDATED COLOPHON & PROVENANCE', pad, cursorY);
    cursorY += 30;
    ctx.fillStyle = '#4A4742';
    ctx.font = '400 16px "JetBrains Mono", monospace';
    if (payload.provenanceNote) {
      ctx.fillText(payload.provenanceNote.slice(0, 76), pad, cursorY);
      cursorY += 26;
    }
    for (const src of docSources) {
      if (cursorY > height - pad - 78) break;
      ctx.fillText(`[${src.sourceId}] ${src.title}`.slice(0, 76), pad, cursorY);
      cursorY += 24;
    }
  }

  return canvas;
}

function renderProvocationCanvas(params: {
  manifest: PublicationEditionManifest;
  zine?: ZineMetadata | null;
  footerMeta: ArchivalFooterMeta;
  pageNumber: number;
  totalPages: number;
  paperSize: PdfPaperSize;
  orientation: PdfOrientation;
}): HTMLCanvasElement | null {
  const sheet = createArchivalSheetCanvas(params.paperSize, params.orientation);
  if (!sheet) return null;
  const { canvas, ctx, width, height, pad, innerW, isLandscape } = sheet;

  const safeContent = params.zine?.content
    ? sanitizeZineProvenanceAndCitations(params.zine.content)
    : undefined;
  const provocation = normalizeEditorialSentenceCase(
    sanitizeEditorialCopy(
      safeContent?.provocation ||
        safeContent?.conclusionPlate?.finalEditorialObservation ||
        'Carry the discipline of quiet observation forward.'
    )
  );
  const conclusion = normalizeEditorialSentenceCase(
    sanitizeEditorialCopy(safeContent?.structuralConclusion || '')
  );

  drawArchivalHeaderAndFooter({
    ctx,
    width,
    height,
    pad,
    innerW,
    leftTop: 'CLOSING STATEMENT',
    rightTop: `PAGE ${String(params.pageNumber).padStart(2, '0')}`,
    footerMeta: params.footerMeta,
    pageNumber: params.pageNumber,
    totalPages: params.totalPages,
  });

  const centerY = Math.round(height * 0.44);
  ctx.save();
  ctx.textAlign = 'center';

  ctx.fillStyle = '#0D7A53';
  ctx.font = '600 19px "JetBrains Mono", monospace';
  ctx.fillText('✦ MIMI’S PROVOCATION', width / 2, centerY - 90);

  const qLines = wrapEditorialLines(`“${provocation}”`, isLandscape ? 54 : 38, 6);
  ctx.fillStyle = '#141413';
  ctx.font = 'italic 400 44px "Cormorant Garamond", Georgia, serif';
  let qy = centerY - 24;
  for (const line of qLines) {
    ctx.fillText(line, width / 2, qy);
    qy += 56;
  }

  if (conclusion) {
    const cLines = wrapEditorialLines(conclusion, isLandscape ? 66 : 48, 4);
    ctx.fillStyle = '#524E48';
    ctx.font = '400 26px "Cormorant Garamond", Georgia, serif';
    let cy = qy + 34;
    for (const line of cLines) {
      ctx.fillText(line, width / 2, cy);
      cy += 36;
    }
  }

  ctx.restore();
  return canvas;
}

function renderContextColophonCanvas(params: {
  manifest: PublicationEditionManifest;
  zine?: ZineMetadata | null;
  footerMeta: ArchivalFooterMeta;
  pageNumber: number;
  totalPages: number;
  paperSize: PdfPaperSize;
  orientation: PdfOrientation;
}): HTMLCanvasElement | null {
  const sheet = createArchivalSheetCanvas(params.paperSize, params.orientation);
  if (!sheet) return null;
  const { canvas, ctx, width, height, pad, innerW, isLandscape } = sheet;

  // Warm archival paper tone for the closing Public Context Colophon
  ctx.fillStyle = '#FAF8F5';
  ctx.fillRect(0, 0, width, height);

  const safeContent = params.zine?.content
    ? sanitizeZineProvenanceAndCitations(params.zine.content)
    : undefined;
  const fallbackZine: ZineMetadata =
    params.zine ||
    ({
      id: params.manifest.editionId || 'edition_001',
      title: params.manifest.title || 'Untitled Monograph',
      slug: params.manifest.slug,
      revisionNumber: 1,
      visibility: 'public',
      isPublic: true,
      content: {
        title: params.manifest.title || 'Untitled Monograph',
        pages: [],
        referenceLedger: safeContent?.referenceLedger || [],
      },
    } as unknown as ZineMetadata);

  const publicColophon = params.manifest.contextColophon
    ? stripPrivateColophonForPublicAperture(params.manifest.contextColophon)
    : stripPrivateColophonForPublicAperture(
        compileEditionContextColophon({
          zine: fallbackZine,
          visibility: fallbackZine.visibility || 'public',
        })
      );
  const pub = publicColophon.publicLayer;

  drawArchivalHeaderAndFooter({
    ctx,
    width,
    height,
    pad,
    innerW,
    leftTop: 'EDITION / COLOPHON',
    rightTop: `PAGE ${String(params.pageNumber).padStart(2, '0')}`,
    footerMeta: params.footerMeta,
    pageNumber: params.pageNumber,
    totalPages: params.totalPages,
  });

  let cursorY = pad + 78;

  // Title & Edition Masthead
  ctx.fillStyle = '#0D7A53';
  ctx.font = '600 16px "JetBrains Mono", monospace';
  ctx.fillText('PUBLIC APERTURE CONTEXT COLOPHON', pad, cursorY);
  cursorY += 44;

  const titleStr = toEditorialTitleCase(
    sanitizeEditorialCopy(pub.editionTitle || params.manifest.title || 'Untitled Monograph')
  );
  const titleLines = wrapEditorialLines(titleStr, isLandscape ? 54 : 36, 2);
  ctx.fillStyle = '#141413';
  ctx.font = 'italic 400 44px "Cormorant Garamond", Georgia, serif';
  for (const line of titleLines) {
    ctx.fillText(line, pad, cursorY);
    cursorY += 50;
  }

  ctx.fillStyle = '#6E6A63';
  ctx.font = '500 15px "JetBrains Mono", monospace';
  const metaLine = [pub.editionLabel, pub.editionLineage, pub.publicationIdentity]
    .filter(Boolean)
    .join('  ·  ')
    .toUpperCase();
  ctx.fillText(metaLine.slice(0, isLandscape ? 96 : 74), pad, cursorY);
  cursorY += 22;

  ctx.strokeStyle = '#D8D3CA';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(pad, cursorY);
  ctx.lineTo(width - pad, cursorY);
  ctx.stroke();
  cursorY += 32;

  // Public-Facing Account Box
  const accountLines = wrapEditorialLines(pub.publicAccount, isLandscape ? 88 : 64, 4);
  const accountBoxH = 56 + accountLines.length * 32 + (pub.disclosedInquiryTitle ? 36 : 0);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(pad, cursorY, innerW, accountBoxH);
  ctx.strokeStyle = '#E5E0D8';
  ctx.lineWidth = 1.25;
  ctx.strokeRect(pad, cursorY, innerW, accountBoxH);
  ctx.fillStyle = '#0D7A53';
  ctx.fillRect(pad, cursorY, 4, accountBoxH);

  let ay = cursorY + 30;
  ctx.fillStyle = '#0D7A53';
  ctx.font = '600 14px "JetBrains Mono", monospace';
  ctx.fillText('PUBLIC-FACING ACCOUNT', pad + 24, ay);
  ay += 32;

  ctx.fillStyle = '#1F1E1C';
  ctx.font = '400 24px "Cormorant Garamond", Georgia, serif';
  for (const line of accountLines) {
    ctx.fillText(line, pad + 24, ay);
    ay += 31;
  }
  if (pub.disclosedInquiryTitle) {
    ay += 8;
    ctx.fillStyle = '#524E48';
    ctx.font = '500 14px "JetBrains Mono", monospace';
    ctx.fillText(
      `VALIDATED INQUIRY // ${pub.disclosedInquiryTitle.toUpperCase()}`.slice(0, 74),
      pad + 24,
      ay
    );
  }
  cursorY += accountBoxH + 28;

  // 6-Row Production Provenance Table
  const rows = pub.productionRows || [];
  const rowH = isLandscape ? 42 : 52;
  const tableBoxH = 74 + rows.length * rowH;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(pad, cursorY, innerW, tableBoxH);
  ctx.strokeStyle = '#E5E0D8';
  ctx.lineWidth = 1.25;
  ctx.strokeRect(pad, cursorY, innerW, tableBoxH);

  let ty = cursorY + 30;
  ctx.fillStyle = '#0D7A53';
  ctx.font = '600 14px "JetBrains Mono", monospace';
  ctx.fillText('PRODUCTION PROVENANCE', pad + 24, ty);
  ty += 28;

  const colRecordW = 190;
  ctx.fillStyle = '#78746D';
  ctx.font = '600 13px "JetBrains Mono", monospace';
  ctx.fillText('RECORD', pad + 24, ty);
  ctx.fillText('CONTRIBUTION', pad + 24 + colRecordW, ty);
  ty += 12;

  ctx.strokeStyle = '#E5E0D8';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad + 24, ty);
  ctx.lineTo(width - pad - 24, ty);
  ctx.stroke();

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const rowMidY = ty + rowH * 0.64;
    ctx.fillStyle = '#0D7A53';
    ctx.font = '600 15px "JetBrains Mono", monospace';
    ctx.fillText(row.record.toUpperCase(), pad + 24, rowMidY);

    ctx.fillStyle = '#262523';
    ctx.font = '400 22px "Cormorant Garamond", Georgia, serif';
    const maxChars = isLandscape ? 68 : 48;
    const contrib =
      row.contribution.length > maxChars
        ? `${row.contribution.slice(0, maxChars - 1)}…`
        : row.contribution;
    ctx.fillText(contrib, pad + 24 + colRecordW, rowMidY);

    ty += rowH;
    if (i < rows.length - 1) {
      ctx.strokeStyle = '#F0ECE5';
      ctx.beginPath();
      ctx.moveTo(pad + 24, ty);
      ctx.lineTo(width - pad - 24, ty);
      ctx.stroke();
    }
  }
  cursorY += tableBoxH + 28;

  // Approved References List (if space permits)
  const approvedRefs = (pub.approvedReferences || []).slice(0, isLandscape ? 3 : 6);
  if (approvedRefs.length > 0 && cursorY < height - pad - 130) {
    ctx.fillStyle = '#0D7A53';
    ctx.font = '600 14px "JetBrains Mono", monospace';
    ctx.fillText(`APPROVED ARCHIVAL REFERENCES (${approvedRefs.length})`, pad, cursorY);
    cursorY += 28;

    for (let i = 0; i < approvedRefs.length; i++) {
      if (cursorY > height - pad - 96) break;
      const ref = approvedRefs[i];
      ctx.fillStyle = '#0D7A53';
      ctx.font = '600 14px "JetBrains Mono", monospace';
      ctx.fillText(String(i + 1).padStart(2, '0'), pad, cursorY);

      ctx.fillStyle = '#141413';
      ctx.font = 'italic 400 21px "Cormorant Garamond", Georgia, serif';
      const refLabel = `${ref.title}${ref.attribution ? ` — ${ref.attribution}` : ''}`;
      ctx.fillText(refLabel.slice(0, isLandscape ? 82 : 60), pad + 38, cursorY);
      cursorY += 30;
    }
  }

  // Subtle Public Aperture Seal above archival footer
  const sealY = height - pad - 54;
  ctx.strokeStyle = '#E5E0D8';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad, sealY - 22);
  ctx.lineTo(width - pad, sealY - 22);
  ctx.stroke();

  ctx.fillStyle = '#6E6A63';
  ctx.font = '500 13px "JetBrains Mono", monospace';
  ctx.fillText('PUBLIC APERTURE VERIFIED · PRIVATE WORKSPACE NOTES WITHHELD', pad, sealY);

  return canvas;
}

/**
 * Renders the complete current Zine into a clean, print-ready multi-page archival PDF Blob + File
 * (12–16 pages per full issue) along with per-page visual preview blobs for the PdfExportSheet.
 */
export async function buildZinePrintReadyPdf(params: {
  manifest: PublicationEditionManifest;
  zine?: ZineMetadata | null;
  paperSize?: PdfPaperSize;
  orientation?: PdfOrientation;
  watermark?: boolean;
}): Promise<PdfExportAsset> {
  if (typeof document === 'undefined') {
    throw new Error('Print-ready PDF rendering requires a browser document context.');
  }

  if (document.fonts && document.fonts.ready) {
    await Promise.race([
      document.fonts.ready.catch(() => {}),
      new Promise<void>((resolve) => setTimeout(resolve, 1000)),
    ]);
  }

  const paperSize: PdfPaperSize = params.paperSize === 'letter' ? 'letter' : 'a4';
  const orientation: PdfOrientation =
    params.orientation === 'landscape' ? 'landscape' : 'portrait';
  const watermarkEnabled = Boolean(params.watermark);
  const authorHandle = params.zine?.userHandle || params.manifest.authorHandle || 'curator';

  const safeContent = params.zine?.content
    ? sanitizeZineProvenanceAndCitations(params.zine.content)
    : undefined;
  const allPlates = resolveExportPlatesWithImages(params.manifest, params.zine);
  const coverImageUrl =
    params.zine?.coverImageUrl ||
    safeContent?.coverMediaUrl ||
    params.manifest.coverMediaUrl ||
    allPlates.find((p) => Boolean(p.imageUrl))?.imageUrl ||
    null;

  const slug = normalizeExportSlug(
    params.manifest.slug || params.manifest.title || params.manifest.editionId
  );
  const issueId =
    params.manifest.provenanceCode ||
    safeContent?.tombstone?.accession_note ||
    `ISSUE_${(params.manifest.editionId || params.zine?.id || '001').slice(-6).toUpperCase()}`;

  const footerMeta: ArchivalFooterMeta = {
    handle: authorHandle,
    issueId,
    shortUrl: `mimi.you/z/${slug}`,
  };

  const pagePlan = buildArchivalPrintPagesPlan(
    params.manifest,
    params.zine,
    allPlates.map((p) => ({
      plateCode: p.plateCode,
      headline: sanitizeEditorialCopy(p.headline),
      subhead: sanitizeEditorialCopy(p.subhead),
      bodyCopy: sanitizeEditorialCopy(p.bodyCopy),
      imageUrl: p.imageUrl || undefined,
    }))
  );
  const totalPages = pagePlan.length;
  const issuedDate = new Date(
    params.zine?.timestamp || params.manifest.publishedAt || Date.now()
  ).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  // Preload all unique cover/plate artwork concurrently with a bounded 4s timeout
  // so multi-page PDF compilation never stalls sequentially on slow/unreachable remote URLs.
  const uniqueImageUrls = Array.from(
    new Set(
      [coverImageUrl, ...allPlates.map((p) => p.imageUrl || null)].filter(
        (u): u is string => Boolean(u && u.trim())
      )
    )
  );
  const imageCache = new Map<string, HTMLImageElement | null>();
  await Promise.all(
    uniqueImageUrls.map(async (url) => {
      const loaded = await Promise.race<HTMLImageElement | null>([
        loadCorsSafeImage(url).catch(() => null),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 4000)),
      ]);
      imageCache.set(url, loaded);
    })
  );

  const renderedImages: Array<{ dataUrl: string; format: 'JPEG' | 'PNG' }> = [];
  const pagePreviews: PdfPagePreview[] = [];

  const dataUrlToBlob = (dataUrl: string): Blob | null => {
    try {
      const [header, b64] = dataUrl.split(',');
      if (!b64) return null;
      const mimeMatch = header.match(/data:([^;]+)/i);
      const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i += 1) {
        bytes[i] = bin.charCodeAt(i);
      }
      return new Blob([bytes], { type: mime });
    } catch {
      return null;
    }
  };

  const pushCanvasPage = async (
    canvas: HTMLCanvasElement | null,
    pageNumber: number,
    label: string,
    subtitle?: string
  ) => {
    if (!canvas) return;
    const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.9);
    renderedImages.push({ dataUrl: jpegDataUrl, format: 'JPEG' });
    const previewBlob = dataUrlToBlob(jpegDataUrl) || (await canvasToPngBlob(canvas));
    if (previewBlob) {
      pagePreviews.push({
        pageNumber,
        label,
        subtitle,
        previewBlob,
        width: canvas.width,
        height: canvas.height,
      });
    }
  };

  for (const spec of pagePlan) {
    let canvas: HTMLCanvasElement | null = null;
    if (spec.kind === 'cover_manifest') {
      canvas = await renderCoverManifestCanvas({
        manifest: params.manifest,
        zine: params.zine,
        coverImageUrl,
        preloadedCoverImage: coverImageUrl ? (imageCache.get(coverImageUrl) ?? null) : null,
        footerMeta,
        pageNumber: spec.pageNumber,
        totalPages,
        issuedDate,
        paperSize,
        orientation,
      });
    } else if (spec.kind === 'oracular_mirror') {
      canvas = renderOracularMirrorCanvas({
        manifest: params.manifest,
        zine: params.zine,
        footerMeta,
        pageNumber: spec.pageNumber,
        totalPages,
        paperSize,
        orientation,
      });
    } else if (spec.kind === 'celestial_biosemiotic') {
      canvas = renderCelestialBiosemioticCanvas({
        manifest: params.manifest,
        zine: params.zine,
        footerMeta,
        pageNumber: spec.pageNumber,
        totalPages,
        paperSize,
        orientation,
      });
    } else if (spec.kind === 'visual_plate') {
      const plate = allPlates[spec.plateIndex ?? 0];
      if (plate) {
        canvas = await renderVisualPlateCanvas({
          plate,
          plateIndex: spec.plateIndex ?? 0,
          totalPlates: allPlates.length,
          preloadedImage: plate.imageUrl ? (imageCache.get(plate.imageUrl) ?? null) : null,
          footerMeta,
          pageNumber: spec.pageNumber,
          totalPages,
          zineTitle: params.manifest.title,
          paperSize,
          orientation,
        });
      }
    } else if (spec.kind === 'plate_commentary') {
      const plate = allPlates[spec.plateIndex ?? 0];
      if (plate) {
        canvas = renderPlateCommentaryCanvas({
          plate,
          plateIndex: spec.plateIndex ?? 0,
          totalPlates: allPlates.length,
          footerMeta,
          pageNumber: spec.pageNumber,
          totalPages,
          paperSize,
          orientation,
        });
      }
    } else if (spec.kind === 'semiotic_touchpoints') {
      canvas = renderSemioticTouchpointsCanvas({
        manifest: params.manifest,
        zine: params.zine,
        footerMeta,
        pageNumber: spec.pageNumber,
        totalPages,
        paperSize,
        orientation,
      });
    } else if (spec.kind === 'triplicate_and_spec') {
      canvas = renderTriplicateAndSpecCanvas({
        manifest: params.manifest,
        zine: params.zine,
        totalPlates: allPlates.length,
        footerMeta,
        pageNumber: spec.pageNumber,
        totalPages,
        paperSize,
        orientation,
      });
    } else if (spec.kind === 'raw_debris') {
      canvas = renderRawDebrisCanvas({
        manifest: params.manifest,
        zine: params.zine,
        footerMeta,
        pageNumber: spec.pageNumber,
        totalPages,
        paperSize,
        orientation,
      });
    } else if (spec.kind === 'provocation') {
      canvas = renderProvocationCanvas({
        manifest: params.manifest,
        zine: params.zine,
        footerMeta,
        pageNumber: spec.pageNumber,
        totalPages,
        paperSize,
        orientation,
      });
    } else if (spec.kind === 'context_colophon') {
      canvas = renderContextColophonCanvas({
        manifest: params.manifest,
        zine: params.zine,
        footerMeta,
        pageNumber: spec.pageNumber,
        totalPages,
        paperSize,
        orientation,
      });
    }

    await pushCanvasPage(canvas, spec.pageNumber, spec.title, spec.sectionCode);
  }

  const watermarkSuffix = watermarkEnabled ? '_imprint' : '';
  const filename = sanitizePdfFilename(
    `mimi_${slug}_print_${paperSize}_${orientation}${watermarkSuffix}`
  );

  const compiled = compilePageImagesToPdfBlob(renderedImages, {
    title: sanitizeEditorialCopy(params.manifest.title || params.zine?.title || 'Mimi Archival Monograph'),
    author: authorHandle,
    subject: `${params.manifest.tone || 'Editorial'} Archival Monograph (${renderedImages.length} Pages)`,
    paperSize,
    orientation,
    watermark: watermarkEnabled,
    watermarkRenderedOnCanvas: true,
  });

  const file =
    typeof File !== 'undefined'
      ? new File([compiled.blob], filename, {
          type: 'application/pdf',
          lastModified: Date.now(),
        })
      : (compiled.blob as unknown as File);

  const printHtml = buildA4ArchivalMonographHtml(params.manifest, params.zine, {
    paperSize,
    orientation,
    watermark: watermarkEnabled,
  });

  const watermarkSubtitleNote = watermarkEnabled ? ` · ${PDF_WATERMARK_TEXT} Watermark` : '';

  return {
    id: `pdf_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    filename,
    blob: compiled.blob,
    file,
    pageCount: compiled.pageCount,
    paperSize: compiled.paperSize,
    orientation: compiled.orientation,
    watermarked: compiled.watermarked,
    pageSizeLabel: compiled.pageSizeLabel,
    byteSize: compiled.blob.size,
    pages: pagePreviews,
    title: params.manifest.title || params.zine?.title || 'Untitled Monograph',
    subtitle: `Print-Ready ${compiled.pageSizeLabel}${watermarkSubtitleNote} (${compiled.pageCount} Pages · ${formatByteSize(compiled.blob.size)})`,
    shareText: `${params.manifest.title} — Print-Ready ${compiled.pageSizeLabel} PDF (${compiled.pageCount} pages)${watermarkSubtitleNote}`,
    printHtml,
  };
}

/**
 * Trigger a browser download for a verified `.pdf` binary Blob.
 */
export function triggerPdfBlobDownload(blob: Blob, filename: string): boolean {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return false;
  const cleanName = sanitizePdfFilename(filename);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = cleanName;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  try {
    a.click();
    return true;
  } catch {
    return false;
  } finally {
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 15_000);
  }
}

/**
 * Share a print-ready PDF via Web Share API Level 2 (native iOS/Android/PWA Share Sheet).
 */
export async function sharePdfAssetViaWebShare(
  asset: PdfExportAsset
): Promise<{ ok: boolean; cancelled?: boolean; reason?: string }> {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    return { ok: false, reason: 'Native sharing is not supported in this browser.' };
  }
  const files = [asset.file];
  try {
    if (typeof navigator.canShare === 'function' && !navigator.canShare({ files })) {
      return { ok: false, reason: 'This browser does not support PDF file sharing.' };
    }
    await navigator.share({
      title: asset.title,
      text: asset.shareText || `${asset.title} — Print-Ready PDF`,
      files,
    });
    return { ok: true };
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      return { ok: false, cancelled: true, reason: 'Share dismissed.' };
    }
    return { ok: false, reason: err?.message || 'Unable to open native share sheet.' };
  }
}

/**
 * Trigger direct hardware print using the compiled A4 Monograph HTML inside a hidden iframe.
 */
export function triggerDirectPrintFromPdfAsset(asset: PdfExportAsset): boolean {
  if (!asset.printHtml) return false;
  return printHtmlInHiddenIframe(asset.printHtml);
}

export function subscribePdfExportSheet(listener: PdfSheetListener): () => void {
  pdfSheetListeners.add(listener);
  listener(activePdfSheetRequest);
  return () => {
    pdfSheetListeners.delete(listener);
  };
}

export function openPdfExportSheet(request: PdfDistributionRequest): void {
  activePdfSheetRequest = request;
  lastPdfDistributionRequest = request;
  pdfSheetListeners.forEach((fn) => fn(activePdfSheetRequest));
}

export function closePdfExportSheet(): void {
  activePdfSheetRequest = null;
  pdfSheetListeners.forEach((fn) => fn(null));
}

export function updateActivePdfExportRequest(
  updater: (current: PdfDistributionRequest) => PdfDistributionRequest
): void {
  if (!activePdfSheetRequest) return;
  activePdfSheetRequest = updater(activePdfSheetRequest);
  lastPdfDistributionRequest = activePdfSheetRequest;
  pdfSheetListeners.forEach((fn) => fn(activePdfSheetRequest));
}

export function getLastPdfDistributionRequest(): PdfDistributionRequest | null {
  return lastPdfDistributionRequest;
}

/**
 * Open PdfExportSheet in pre-generation configuration mode so the user can choose
 * paper size (A4 / US Letter), orientation (Portrait / Landscape), and optional
 * Mimi::you watermark before generating.
 */
export function openPdfExportConfigurator(params: {
  title: string;
  subtitle?: string;
  shareText?: string;
  initialPaperSize?: PdfPaperSize;
  initialOrientation?: PdfOrientation;
  initialWatermark?: boolean;
  expectedPageCount?: number;
  generatePdf: (config: PdfExportConfig) => Promise<PdfExportAsset>;
}): PdfDistributionOutcome {
  const paperSize: PdfPaperSize = params.initialPaperSize === 'letter' ? 'letter' : 'a4';
  const orientation: PdfOrientation =
    params.initialOrientation === 'landscape' ? 'landscape' : 'portrait';
  const watermark = Boolean(params.initialWatermark);

  const request: PdfDistributionRequest = {
    id: `pdf_cfg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title: params.title,
    subtitle: params.subtitle,
    shareText: params.shareText,
    asset: null,
    paperSize,
    orientation,
    watermark,
    expectedPageCount: params.expectedPageCount,
    generatePdf: params.generatePdf,
    createdAt: Date.now(),
  };

  openPdfExportSheet(request);

  return {
    ok: true,
    pageCount: params.expectedPageCount || 0,
    sheetOpened: true,
    message: 'Choose paper size, orientation, and watermark in PDF Export Sheet to generate.',
  };
}

/**
 * Distribute a compiled print-ready PDF asset by opening the styled PdfExportSheet
 * (mirroring PngExportSheet's archival preview & PWA/desktop distribution workflow).
 */
export function distributePdfAsset(
  asset: PdfExportAsset,
  options?: {
    autoDownload?: boolean;
    generatePdf?: (config: PdfExportConfig) => Promise<PdfExportAsset>;
  }
): PdfDistributionOutcome {
  const request: PdfDistributionRequest = {
    id: `pdf_dist_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title: asset.title,
    subtitle: asset.subtitle,
    shareText: asset.shareText,
    asset,
    paperSize: asset.paperSize,
    orientation: asset.orientation || 'portrait',
    watermark: Boolean(asset.watermarked),
    expectedPageCount: asset.pageCount,
    generatePdf: options?.generatePdf,
    createdAt: Date.now(),
  };

  if (options?.autoDownload) {
    triggerPdfBlobDownload(asset.blob, asset.filename);
  }

  openPdfExportSheet(request);

  return {
    ok: true,
    pageCount: asset.pageCount,
    sheetOpened: true,
    message: `Print-ready PDF compiled (${asset.pageCount} pages · ${formatByteSize(asset.byteSize)}).`,
    asset,
  };
}

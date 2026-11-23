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

    if (watermarked && !meta.watermarkRenderedOnCanvas) {
      // Vector fallback watermark when compilePageImagesToPdfBlob is invoked directly without canvas stamping
      pdf.saveGraphicsState();
      try {
        const GStateCtor = (pdf as unknown as { GState?: new (opts: { opacity: number }) => unknown }).GState;
        if (GStateCtor) {
          (pdf as unknown as { setGState: (state: unknown) => void }).setGState(
            new GStateCtor({ opacity: 0.14 })
          );
        }
      } catch {
        // Proceed with muted gray ink when GState opacity is unavailable
      }
      pdf.setTextColor(96, 94, 88);
      pdf.setFont('times', 'italic');
      pdf.setFontSize(34);
      const stepX = pageWidthMm / 2;
      const stepY = pageHeightMm / 3;
      for (let row = 0; row < 3; row += 1) {
        for (let col = 0; col < 2; col += 1) {
          const cx = stepX * (col + 0.5);
          const cy = stepY * (row + 0.55);
          pdf.text(PDF_WATERMARK_TEXT, cx, cy, { align: 'center', angle: 28 });
        }
      }
      pdf.restoreGraphicsState();
    }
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
 * Stamps a refined, semi-transparent diagonal 'Mimi::you' intellectual-property watermark
 * across a rendered archival page canvas (readable over both light porcelain paper and dark photography).
 */
export function drawPdfWatermarkOverlay(
  canvas: HTMLCanvasElement,
  options?: {
    text?: string;
    authorHandle?: string;
  }
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const width = canvas.width;
  const height = canvas.height;
  const label = options?.text || PDF_WATERMARK_TEXT;
  const isLandscape = width > height;
  const fontSize = Math.round(Math.min(width, height) * 0.056);

  ctx.save();

  // Subtle repeating diagonal lattice across the sheet
  ctx.translate(width / 2, height / 2);
  ctx.rotate((-28 * Math.PI) / 180);

  ctx.font = `italic 500 ${fontSize}px "Cormorant Garamond", Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const spacingX = isLandscape ? Math.round(width * 0.34) : Math.round(width * 0.44);
  const spacingY = isLandscape ? Math.round(height * 0.34) : Math.round(height * 0.25);
  const span = Math.hypot(width, height);

  let rowIdx = 0;
  for (let y = -span * 0.65; y <= span * 0.65; y += spacingY) {
    const stagger = rowIdx % 2 === 1 ? spacingX * 0.5 : 0;
    for (let x = -span * 0.65; x <= span * 0.65; x += spacingX) {
      // Soft porcelain halo ensures visibility over dark full-bleed photography
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 2.5;
      ctx.strokeText(label, x + stagger, y);

      // Muted charcoal-ink core stays refined and legible over light paper
      ctx.fillStyle = 'rgba(20, 20, 19, 0.095)';
      ctx.fillText(label, x + stagger, y);
    }
    rowIdx += 1;
  }

  ctx.restore();

  // Discrete bottom-right archival IP protection stamp inside sheet frame
  ctx.save();
  const handle = options?.authorHandle ? ` · @${options.authorHandle.replace(/^@+/, '')}` : '';
  const stampText = `${label} · PROTECTED SHARE COPY${handle}`.toUpperCase();
  const pad = isLandscape ? 78 : 90;
  ctx.font = '600 13px "JetBrains Mono", monospace';
  ctx.fillStyle = 'rgba(13, 122, 83, 0.52)';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(stampText, width - pad, height - pad - 46);
  ctx.restore();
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
  leftBottom: string;
  rightBottom: string;
}) {
  const { ctx, height, pad, innerW, leftTop, rightTop, leftBottom, rightBottom } = params;

  ctx.fillStyle = '#6E6A63';
  ctx.font = '600 19px "JetBrains Mono", monospace';
  ctx.fillText(leftTop.toUpperCase().slice(0, 44), pad, pad + 20);

  const rightTopW = ctx.measureText(rightTop.toUpperCase()).width;
  ctx.fillStyle = '#0D7A53';
  ctx.fillText(rightTop.toUpperCase(), pad + innerW - rightTopW, pad + 20);

  ctx.strokeStyle = '#E5E0D8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pad, pad + 42);
  ctx.lineTo(pad + innerW, pad + 42);
  ctx.stroke();

  const footY = height - pad - 8;
  ctx.strokeStyle = '#E5E0D8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pad, footY - 34);
  ctx.lineTo(pad + innerW, footY - 34);
  ctx.stroke();

  ctx.fillStyle = '#6E6A63';
  ctx.font = '500 17px "JetBrains Mono", monospace';
  ctx.fillText(leftBottom.slice(0, 56), pad, footY);

  const rightBotW = ctx.measureText(rightBottom).width;
  ctx.fillStyle = '#0D7A53';
  ctx.fillText(rightBottom, pad + innerW - rightBotW, footY);
}

async function renderCoverAndSynthesisCanvas(params: {
  manifest: PublicationEditionManifest;
  zine?: ZineMetadata | null;
  coverImageUrl?: string | null;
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
    params.manifest.title || params.zine?.title || 'Untitled Monograph'
  );
  const handle = params.zine?.userHandle || params.manifest.authorHandle || 'subject_01';
  const provenanceCode = (params.manifest.provenanceCode || 'NM-001').toUpperCase();
  const tone = (params.zine?.tone || params.manifest.tone || 'EDITORIAL').toUpperCase();

  drawArchivalHeaderAndFooter({
    ctx,
    width,
    height,
    pad,
    innerW,
    leftTop: `MIMI EDITORIAL PRESS · ${tone}`,
    rightTop: provenanceCode,
    leftBottom: `MIMI::YOU · @${handle} · ${params.issuedDate}`,
    rightBottom: `PAGE 01 / ${String(params.totalPages).padStart(2, '0')}`,
  });

  const contentTop = pad + 78;
  const contentBottom = height - pad - 68;

  if (isLandscape) {
    // Landscape Two-Column Editorial Cover Spread
    const hasCover = Boolean(params.coverImageUrl);
    const gutter = 56;
    const leftW = hasCover ? Math.round(innerW * 0.47) : 0;
    const textX = hasCover ? pad + leftW + gutter : pad;
    const textW = hasCover ? innerW - leftW - gutter : innerW;

    if (hasCover && params.coverImageUrl) {
      const coverH = Math.max(420, contentBottom - contentTop);
      ctx.fillStyle = '#141413';
      ctx.fillRect(pad, contentTop, leftW, coverH);
      const img = await loadCorsSafeImage(params.coverImageUrl);
      if (img) {
        drawCoverImage(ctx, img, pad, contentTop, leftW, coverH);
      }
      ctx.strokeStyle = '#E5E0D8';
      ctx.lineWidth = 2;
      ctx.strokeRect(pad, contentTop, leftW, coverH);
    }

    let cursorY = contentTop + 26;
    ctx.fillStyle = '#0D7A53';
    ctx.font = '600 19px "JetBrains Mono", monospace';
    ctx.fillText(
      `ARCHIVAL FOLIO · REV ${params.manifest.revisionNumber || params.zine?.revisionNumber || 1}`,
      textX,
      cursorY
    );
    cursorY += 58;

    const titleLines = wrapEditorialLines(titleText, hasCover ? 20 : 34, 3);
    ctx.fillStyle = '#141413';
    ctx.font = 'italic 400 62px "Cormorant Garamond", Georgia, serif';
    for (const line of titleLines) {
      ctx.fillText(line, textX, cursorY);
      cursorY += 68;
    }

    const archetype = safeContent?.archetype_identity || params.manifest.subtitle || '';
    if (archetype) {
      cursorY += 6;
      ctx.fillStyle = '#6E6A63';
      ctx.font = '500 18px "JetBrains Mono", monospace';
      ctx.fillText(archetype.toUpperCase().slice(0, hasCover ? 38 : 64), textX, cursorY);
      cursorY += 42;
    } else {
      cursorY += 18;
    }

    const mirrorQuote = normalizeEditorialSentenceCase(
      safeContent?.oracular_mirror || params.manifest.description || ''
    );
    if (mirrorQuote) {
      const quoteLines = wrapEditorialLines(`“${mirrorQuote}”`, hasCover ? 36 : 62, 4);
      const boxHeight = quoteLines.length * 38 + 40;
      ctx.fillStyle = '#FAF8F5';
      ctx.fillRect(textX, cursorY, textW, boxHeight);
      ctx.strokeStyle = '#E5E0D8';
      ctx.lineWidth = 2;
      ctx.strokeRect(textX, cursorY, textW, boxHeight);

      ctx.fillStyle = '#141413';
      ctx.font = 'italic 500 29px "Cormorant Garamond", Georgia, serif';
      let qy = cursorY + 42;
      for (const qLine of quoteLines) {
        ctx.fillText(qLine, textX + 24, qy);
        qy += 38;
      }
      cursorY += boxHeight + 34;
    }

    const reflection = normalizeEditorialSentenceCase(
      safeContent?.expanded_reflection || params.manifest.abstract || ''
    );
    if (reflection && cursorY < contentBottom - 80) {
      const availableLines = Math.max(2, Math.min(8, Math.floor((contentBottom - cursorY) / 36)));
      const reflLines = wrapEditorialLines(reflection, hasCover ? 42 : 74, availableLines);
      if (reflLines.length > 0) {
        const blockH = reflLines.length * 36;
        ctx.fillStyle = '#109E6C';
        ctx.fillRect(textX, cursorY - 16, 5, Math.max(32, blockH));

        ctx.fillStyle = '#2B2A28';
        ctx.font = '400 26px "Cormorant Garamond", Georgia, serif';
        for (const rLine of reflLines) {
          ctx.fillText(rLine, textX + 24, cursorY + 8);
          cursorY += 36;
        }
      }
    }

    return canvas;
  }

  let cursorY = pad + 82;

  // Archival cover visual (if available)
  if (params.coverImageUrl) {
    const coverH = Math.round((contentBottom - contentTop) * 0.38);
    ctx.fillStyle = '#141413';
    ctx.fillRect(pad, cursorY, innerW, coverH);
    const img = await loadCorsSafeImage(params.coverImageUrl);
    if (img) {
      drawCoverImage(ctx, img, pad, cursorY, innerW, coverH);
    }
    ctx.strokeStyle = '#E5E0D8';
    ctx.lineWidth = 2;
    ctx.strokeRect(pad, cursorY, innerW, coverH);
    cursorY += coverH + 56;
  } else {
    cursorY += 36;
  }

  // Kicker
  ctx.fillStyle = '#0D7A53';
  ctx.font = '600 20px "JetBrains Mono", monospace';
  ctx.fillText(
    `ARCHIVAL FOLIO · REV ${params.manifest.revisionNumber || params.zine?.revisionNumber || 1}`,
    pad,
    cursorY
  );
  cursorY += 60;

  // Editorial Serif Display Title
  const titleLines = wrapEditorialLines(titleText, 24, 3);
  ctx.fillStyle = '#141413';
  ctx.font = 'italic 400 70px "Cormorant Garamond", Georgia, serif';
  for (const line of titleLines) {
    ctx.fillText(line, pad, cursorY);
    cursorY += 76;
  }

  // Archetype subtitle
  const archetype = safeContent?.archetype_identity || params.manifest.subtitle || '';
  if (archetype) {
    cursorY += 6;
    ctx.fillStyle = '#6E6A63';
    ctx.font = '500 20px "JetBrains Mono", monospace';
    ctx.fillText(archetype.toUpperCase().slice(0, 56), pad, cursorY);
    cursorY += 44;
  } else {
    cursorY += 20;
  }

  // Oracular Mirror Epigraph Card
  const mirrorQuote = normalizeEditorialSentenceCase(
    safeContent?.oracular_mirror || params.manifest.description || ''
  );
  if (mirrorQuote) {
    const quoteLines = wrapEditorialLines(`“${mirrorQuote}”`, 52, 4);
    const boxHeight = quoteLines.length * 40 + 42;
    ctx.fillStyle = '#FAF8F5';
    ctx.fillRect(pad, cursorY, innerW, boxHeight);
    ctx.strokeStyle = '#E5E0D8';
    ctx.lineWidth = 2;
    ctx.strokeRect(pad, cursorY, innerW, boxHeight);

    ctx.fillStyle = '#141413';
    ctx.font = 'italic 500 31px "Cormorant Garamond", Georgia, serif';
    let qy = cursorY + 44;
    for (const qLine of quoteLines) {
      ctx.fillText(qLine, pad + 28, qy);
      qy += 40;
    }
    cursorY += boxHeight + 38;
  }

  // Emerald-Ruled Expanded Reflection Synthesis
  const reflection = normalizeEditorialSentenceCase(
    safeContent?.expanded_reflection || params.manifest.abstract || ''
  );
  if (reflection && cursorY < contentBottom - 80) {
    const availableLines = Math.max(
      2,
      Math.min(9, Math.floor((contentBottom - cursorY) / 38))
    );
    const reflLines = wrapEditorialLines(reflection, 62, availableLines);
    if (reflLines.length > 0) {
      const blockH = reflLines.length * 38;
      ctx.fillStyle = '#109E6C';
      ctx.fillRect(pad, cursorY - 18, 5, Math.max(36, blockH));

      ctx.fillStyle = '#2B2A28';
      ctx.font = '400 28px "Cormorant Garamond", Georgia, serif';
      for (const rLine of reflLines) {
        ctx.fillText(rLine, pad + 26, cursorY + 8);
        cursorY += 38;
      }
    }
  }

  return canvas;
}

async function renderPrintPlateCanvas(params: {
  plate: PublicationPlateItem;
  plateIndex: number;
  totalPlates: number;
  pageNumber: number;
  totalPages: number;
  zineTitle: string;
  userHandle?: string;
  provenanceCode?: string;
  paperSize: PdfPaperSize;
  orientation: PdfOrientation;
}): Promise<HTMLCanvasElement | null> {
  const sheet = createArchivalSheetCanvas(params.paperSize, params.orientation);
  if (!sheet) return null;
  const { canvas, ctx, width, height, pad, innerW, isLandscape } = sheet;

  const numStr = String(params.plateIndex + 1).padStart(2, '0');
  const totalPlateStr = String(params.totalPlates).padStart(2, '0');
  const handle = params.userHandle || 'subject_01';

  drawArchivalHeaderAndFooter({
    ctx,
    width,
    height,
    pad,
    innerW,
    leftTop: toEditorialTitleCase(params.zineTitle),
    rightTop: `PLATE_${numStr} / ${totalPlateStr}`,
    leftBottom: `MIMI::YOU · @${handle} · ${(params.provenanceCode || 'NM-001').toUpperCase()}`,
    rightBottom: `PAGE ${String(params.pageNumber).padStart(2, '0')} / ${String(params.totalPages).padStart(2, '0')}`,
  });

  const contentTop = pad + 72;
  const contentBottom = height - pad - 68;

  if (isLandscape) {
    // Landscape Two-Column Plate Spread
    const gutter = 56;
    const leftW = Math.round(innerW * 0.54);
    const rightX = pad + leftW + gutter;
    const imgHeight = Math.max(420, contentBottom - contentTop);

    ctx.fillStyle = '#141413';
    ctx.fillRect(pad, contentTop, leftW, imgHeight);

    if (params.plate.imageUrl) {
      const img = await loadCorsSafeImage(params.plate.imageUrl);
      if (img) {
        drawCoverImage(ctx, img, pad, contentTop, leftW, imgHeight);
      }
    } else {
      ctx.fillStyle = '#E5E0D8';
      ctx.font = 'italic 40px "Cormorant Garamond", Georgia, serif';
      ctx.fillText(
        toEditorialTitleCase(params.plate.headline || `Plate ${numStr}`).slice(0, 28),
        pad + 40,
        contentTop + imgHeight / 2
      );
    }
    ctx.strokeStyle = '#E5E0D8';
    ctx.lineWidth = 2;
    ctx.strokeRect(pad, contentTop, leftW, imgHeight);

    let cursorY = contentTop + 26;
    ctx.fillStyle = '#0D7A53';
    ctx.font = '600 19px "JetBrains Mono", monospace';
    ctx.fillText(
      (params.plate.subhead || params.plate.plateCode || `PLATE_${numStr}`)
        .toUpperCase()
        .slice(0, 38),
      rightX,
      cursorY
    );
    cursorY += 52;

    const headlineText = toEditorialTitleCase(params.plate.headline || 'Untitled Plate');
    const headlineLines = wrapEditorialLines(headlineText, 24, 4);
    ctx.fillStyle = '#141413';
    ctx.font = 'italic 400 50px "Cormorant Garamond", Georgia, serif';
    for (const line of headlineLines) {
      ctx.fillText(line, rightX, cursorY);
      cursorY += 56;
    }

    cursorY += 18;

    const availableLines = Math.max(4, Math.min(12, Math.floor((contentBottom - cursorY) / 39)));
    const bodyLines = wrapEditorialLines(
      normalizeEditorialSentenceCase(params.plate.bodyCopy || ''),
      36,
      availableLines
    );
    if (bodyLines.length > 0) {
      const bodyBlockHeight = bodyLines.length * 39;
      ctx.fillStyle = '#109E6C';
      ctx.fillRect(rightX, cursorY - 22, 5, Math.max(36, bodyBlockHeight));

      ctx.fillStyle = '#2B2A28';
      ctx.font = 'italic 400 29px "Cormorant Garamond", Georgia, serif';
      for (const bLine of bodyLines) {
        ctx.fillText(bLine, rightX + 24, cursorY);
        cursorY += 39;
      }
    }

    return canvas;
  }

  // Portrait Artwork Frame
  const imgTop = contentTop;
  const imgHeight = Math.round((contentBottom - contentTop) * 0.54);
  ctx.fillStyle = '#141413';
  ctx.fillRect(pad, imgTop, innerW, imgHeight);

  if (params.plate.imageUrl) {
    const img = await loadCorsSafeImage(params.plate.imageUrl);
    if (img) {
      drawCoverImage(ctx, img, pad, imgTop, innerW, imgHeight);
    }
  } else {
    ctx.fillStyle = '#E5E0D8';
    ctx.font = 'italic 42px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(
      toEditorialTitleCase(params.plate.headline || `Plate ${numStr}`),
      pad + 44,
      imgTop + imgHeight / 2
    );
  }
  ctx.strokeStyle = '#E5E0D8';
  ctx.lineWidth = 2;
  ctx.strokeRect(pad, imgTop, innerW, imgHeight);

  // Kicker
  let cursorY = imgTop + imgHeight + 54;
  ctx.fillStyle = '#0D7A53';
  ctx.font = '600 20px "JetBrains Mono", monospace';
  ctx.fillText(
    (params.plate.subhead || params.plate.plateCode || `PLATE_${numStr}`).toUpperCase().slice(0, 62),
    pad,
    cursorY
  );
  cursorY += 52;

  // Headline
  const headlineText = toEditorialTitleCase(params.plate.headline || 'Untitled Plate');
  const headlineLines = wrapEditorialLines(headlineText, 34, 3);
  ctx.fillStyle = '#141413';
  ctx.font = 'italic 400 54px "Cormorant Garamond", Georgia, serif';
  for (const line of headlineLines) {
    ctx.fillText(line, pad, cursorY);
    cursorY += 60;
  }

  cursorY += 16;

  // Emerald-Ruled Commentary Body
  const availableLines = Math.max(
    3,
    Math.min(10, Math.floor((contentBottom - cursorY) / 40))
  );
  const bodyLines = wrapEditorialLines(
    normalizeEditorialSentenceCase(params.plate.bodyCopy || ''),
    58,
    availableLines
  );
  if (bodyLines.length > 0) {
    const bodyBlockHeight = bodyLines.length * 40;
    ctx.fillStyle = '#109E6C';
    ctx.fillRect(pad, cursorY - 22, 5, Math.max(36, bodyBlockHeight));

    ctx.fillStyle = '#2B2A28';
    ctx.font = 'italic 400 30px "Cormorant Garamond", Georgia, serif';
    for (const bLine of bodyLines) {
      ctx.fillText(bLine, pad + 26, cursorY);
      cursorY += 40;
    }
  }

  return canvas;
}

function renderColophonAndTouchpointsCanvas(params: {
  manifest: PublicationEditionManifest;
  zine?: ZineMetadata | null;
  pageNumber: number;
  totalPages: number;
  issuedDate: string;
  paperSize: PdfPaperSize;
  orientation: PdfOrientation;
}): HTMLCanvasElement | null {
  const sheet = createArchivalSheetCanvas(params.paperSize, params.orientation);
  if (!sheet) return null;
  const { canvas, ctx, width, height, pad, innerW, isLandscape } = sheet;

  const safeContent = params.zine?.content
    ? sanitizeZineProvenanceAndCitations(params.zine.content)
    : undefined;
  const handle = params.zine?.userHandle || params.manifest.authorHandle || 'subject_01';
  const slug = params.manifest.slug || params.manifest.zineId || params.manifest.editionId;

  drawArchivalHeaderAndFooter({
    ctx,
    width,
    height,
    pad,
    innerW,
    leftTop: 'SEMIOTIC INDEX & COLOPHON',
    rightTop: (params.manifest.provenanceCode || 'NM-001').toUpperCase(),
    leftBottom: `https://www.mimi.you/z/${slug}`,
    rightBottom: `PAGE ${String(params.pageNumber).padStart(2, '0')} / ${String(params.totalPages).padStart(2, '0')}`,
  });

  const editionSpecStamp = `${params.paperSize === 'letter' ? 'US LETTER' : 'A4'} ${params.orientation.toUpperCase()}`;

  if (isLandscape) {
    // Landscape Two-Column Semiotic Index & Colophon Spread
    const gutter = 52;
    const leftW = Math.round(innerW * 0.48);
    const rightX = pad + leftW + gutter;
    const rightW = innerW - leftW - gutter;
    let leftY = pad + 84;
    let rightY = pad + 84;

    const semiotic = safeContent?.semioticTouchpoints;
    if (semiotic) {
      ctx.fillStyle = '#0D7A53';
      ctx.font = '600 18px "JetBrains Mono", monospace';
      ctx.fillText('01 · SEMIOTIC TOUCHPOINTS', pad, leftY);
      leftY += 32;

      const entries = [
        {
          code: 'OBJECT',
          title: semiotic.object?.title || '',
          body: semiotic.object?.description || '',
        },
        {
          code: 'LEXICON',
          title: semiotic.lexicon?.term || '',
          body: semiotic.lexicon?.definition || '',
        },
        {
          code: 'INQUIRY',
          title: semiotic.inquiry?.fieldOrTopic || '',
          body: semiotic.inquiry?.guidingQuestion || '',
        },
      ].filter((e) => e.title || e.body);

      for (const entry of entries) {
        const bodyLines = wrapEditorialLines(entry.body, 40, 3);
        const cardH = 74 + bodyLines.length * 30;
        if (leftY + cardH > height - pad - 60) break;
        ctx.fillStyle = '#FAF8F5';
        ctx.fillRect(pad, leftY, leftW, cardH);
        ctx.strokeStyle = '#E5E0D8';
        ctx.lineWidth = 2;
        ctx.strokeRect(pad, leftY, leftW, cardH);

        ctx.fillStyle = '#0D7A53';
        ctx.font = '600 15px "JetBrains Mono", monospace';
        ctx.fillText(entry.code, pad + 20, leftY + 28);

        ctx.fillStyle = '#141413';
        ctx.font = 'italic 500 28px "Cormorant Garamond", Georgia, serif';
        ctx.fillText(entry.title.slice(0, 36), pad + 20, leftY + 60);

        ctx.fillStyle = '#4A4742';
        ctx.font = '400 22px "Cormorant Garamond", Georgia, serif';
        let by = leftY + 90;
        for (const line of bodyLines) {
          ctx.fillText(line, pad + 20, by);
          by += 30;
        }
        leftY += cardH + 18;
      }
    }

    if (isPublishableCelestialPlate(safeContent?.celestialCalibration)) {
      const cel = safeContent!.celestialCalibration!;
      const celLine = [cel.sunSign, cel.moonSign, cel.risingSign].filter(Boolean).join(' · ');
      const celBody = wrapEditorialLines(
        cel.scryThemeCrossover || cel.temperamentSummary || '',
        42,
        2
      );
      const cardH = 74 + celBody.length * 30;
      ctx.fillStyle = '#F3F6FA';
      ctx.fillRect(rightX, rightY, rightW, cardH);
      ctx.strokeStyle = '#D6DFEC';
      ctx.lineWidth = 2;
      ctx.strokeRect(rightX, rightY, rightW, cardH);

      ctx.fillStyle = '#2B4C7E';
      ctx.font = '600 16px "JetBrains Mono", monospace';
      ctx.fillText(`CELESTIAL · ${celLine.toUpperCase()}`.slice(0, 42), rightX + 20, rightY + 30);

      ctx.fillStyle = '#2B2A28';
      ctx.font = 'italic 400 23px "Cormorant Garamond", Georgia, serif';
      let cy = rightY + 66;
      for (const line of celBody) {
        ctx.fillText(line, rightX + 20, cy);
        cy += 30;
      }
      rightY += cardH + 26;
    }

    const provocation =
      safeContent?.provocation || safeContent?.conclusionPlate?.finalEditorialObservation || '';
    if (provocation && rightY < height - pad - 220) {
      ctx.fillStyle = '#0D7A53';
      ctx.font = '600 18px "JetBrains Mono", monospace';
      ctx.fillText('MIMI’S PROVOCATION', rightX, rightY);
      rightY += 32;

      const provLines = wrapEditorialLines(
        `“${normalizeEditorialSentenceCase(provocation)}”`,
        36,
        4
      );
      const blockH = provLines.length * 38;
      ctx.fillStyle = '#109E6C';
      ctx.fillRect(rightX, rightY - 20, 5, Math.max(32, blockH));

      ctx.fillStyle = '#141413';
      ctx.font = 'italic 500 29px "Cormorant Garamond", Georgia, serif';
      for (const line of provLines) {
        ctx.fillText(line, rightX + 22, rightY);
        rightY += 38;
      }
      rightY += 24;
    }

    const intel = params.manifest.researchIntelligence || safeContent?.researchIntelligence;
    const docSources = (intel?.sources || []).filter(isDocumentarySupportingSource).slice(0, 4);
    if (docSources.length > 0 && rightY < height - pad - 180) {
      ctx.fillStyle = '#6E6A63';
      ctx.font = '600 16px "JetBrains Mono", monospace';
      ctx.fillText('DOCUMENTARY SOURCE PROVENANCE', rightX, rightY);
      rightY += 28;

      ctx.fillStyle = '#2B2A28';
      ctx.font = '400 16px "JetBrains Mono", monospace';
      for (const src of docSources) {
        if (rightY > height - pad - 150) break;
        ctx.fillText(`[${src.sourceId}] ${src.title}`.slice(0, 50), rightX, rightY);
        rightY += 24;
      }
    }

    const colophonY = height - pad - 140;
    ctx.fillStyle = '#FAF8F5';
    ctx.fillRect(rightX, colophonY, rightW, 82);
    ctx.strokeStyle = '#E5E0D8';
    ctx.lineWidth = 2;
    ctx.strokeRect(rightX, colophonY, rightW, 82);

    ctx.fillStyle = '#141413';
    ctx.font = '600 16px "JetBrains Mono", monospace';
    ctx.fillText(
      `COLOPHON · @${handle.toUpperCase()} · ${params.issuedDate.toUpperCase()}`.slice(0, 46),
      rightX + 20,
      colophonY + 34
    );
    ctx.fillStyle = '#6E6A63';
    ctx.font = '400 15px "JetBrains Mono", monospace';
    ctx.fillText(
      `PRINT-READY ${editionSpecStamp} · MIMI::YOU`.slice(0, 48),
      rightX + 20,
      colophonY + 62
    );

    return canvas;
  }

  let cursorY = pad + 88;

  // Semiotic Touchpoints Section
  const semiotic = safeContent?.semioticTouchpoints;
  if (semiotic) {
    ctx.fillStyle = '#0D7A53';
    ctx.font = '600 19px "JetBrains Mono", monospace';
    ctx.fillText('01 · SEMIOTIC TOUCHPOINTS', pad, cursorY);
    cursorY += 36;

    const entries = [
      {
        code: 'OBJECT',
        title: semiotic.object?.title || '',
        body: semiotic.object?.description || '',
      },
      {
        code: 'LEXICON',
        title: semiotic.lexicon?.term || '',
        body: semiotic.lexicon?.definition || '',
      },
      {
        code: 'INQUIRY',
        title: semiotic.inquiry?.fieldOrTopic || '',
        body: semiotic.inquiry?.guidingQuestion || '',
      },
    ].filter((e) => e.title || e.body);

    for (const entry of entries) {
      const bodyLines = wrapEditorialLines(entry.body, 66, 3);
      const cardH = 82 + bodyLines.length * 32;
      ctx.fillStyle = '#FAF8F5';
      ctx.fillRect(pad, cursorY, innerW, cardH);
      ctx.strokeStyle = '#E5E0D8';
      ctx.lineWidth = 2;
      ctx.strokeRect(pad, cursorY, innerW, cardH);

      ctx.fillStyle = '#0D7A53';
      ctx.font = '600 16px "JetBrains Mono", monospace';
      ctx.fillText(entry.code, pad + 24, cursorY + 30);

      ctx.fillStyle = '#141413';
      ctx.font = 'italic 500 32px "Cormorant Garamond", Georgia, serif';
      ctx.fillText(entry.title.slice(0, 52), pad + 24, cursorY + 66);

      ctx.fillStyle = '#4A4742';
      ctx.font = '400 24px "Cormorant Garamond", Georgia, serif';
      let by = cursorY + 98;
      for (const line of bodyLines) {
        ctx.fillText(line, pad + 24, by);
        by += 32;
      }
      cursorY += cardH + 22;
    }
    cursorY += 16;
  }

  // Celestial Calibration (strictly if authorized for publication)
  if (isPublishableCelestialPlate(safeContent?.celestialCalibration)) {
    const cel = safeContent!.celestialCalibration!;
    const celLine = [cel.sunSign, cel.moonSign, cel.risingSign].filter(Boolean).join(' · ');
    const celBody = wrapEditorialLines(
      cel.scryThemeCrossover || cel.temperamentSummary || '',
      66,
      2
    );
    const cardH = 80 + celBody.length * 32;
    if (cursorY + cardH < height - pad - 240) {
      ctx.fillStyle = '#F3F6FA';
      ctx.fillRect(pad, cursorY, innerW, cardH);
      ctx.strokeStyle = '#D6DFEC';
      ctx.lineWidth = 2;
      ctx.strokeRect(pad, cursorY, innerW, cardH);

      ctx.fillStyle = '#2B4C7E';
      ctx.font = '600 17px "JetBrains Mono", monospace';
      ctx.fillText(`CELESTIAL CALIBRATION · ${celLine.toUpperCase()}`, pad + 24, cursorY + 34);

      ctx.fillStyle = '#2B2A28';
      ctx.font = 'italic 400 25px "Cormorant Garamond", Georgia, serif';
      let cy = cursorY + 72;
      for (const line of celBody) {
        ctx.fillText(line, pad + 24, cy);
        cy += 32;
      }
      cursorY += cardH + 28;
    }
  }

  // Mimi's Provocation / Structural Conclusion
  const provocation =
    safeContent?.provocation || safeContent?.conclusionPlate?.finalEditorialObservation || '';
  if (provocation && cursorY < height - pad - 220) {
    ctx.fillStyle = '#0D7A53';
    ctx.font = '600 19px "JetBrains Mono", monospace';
    ctx.fillText('MIMI’S PROVOCATION', pad, cursorY);
    cursorY += 36;

    const provLines = wrapEditorialLines(
      `“${normalizeEditorialSentenceCase(provocation)}”`,
      52,
      4
    );
    const blockH = provLines.length * 42;
    ctx.fillStyle = '#109E6C';
    ctx.fillRect(pad, cursorY - 22, 5, Math.max(36, blockH));

    ctx.fillStyle = '#141413';
    ctx.font = 'italic 500 33px "Cormorant Garamond", Georgia, serif';
    for (const line of provLines) {
      ctx.fillText(line, pad + 26, cursorY);
      cursorY += 42;
    }
    cursorY += 28;
  }

  // Documentary Source Provenance Ledger
  const intel = params.manifest.researchIntelligence || safeContent?.researchIntelligence;
  const docSources = (intel?.sources || []).filter(isDocumentarySupportingSource).slice(0, 4);
  if (docSources.length > 0 && cursorY < height - pad - 150) {
    ctx.fillStyle = '#6E6A63';
    ctx.font = '600 17px "JetBrains Mono", monospace';
    ctx.fillText('DOCUMENTARY SOURCE PROVENANCE', pad, cursorY);
    cursorY += 30;

    ctx.fillStyle = '#2B2A28';
    ctx.font = '400 18px "JetBrains Mono", monospace';
    for (const src of docSources) {
      if (cursorY > height - pad - 110) break;
      const line = `[${src.sourceId}] ${src.title}`.slice(0, 74);
      ctx.fillText(line, pad, cursorY);
      cursorY += 26;
    }
    cursorY += 20;
  }

  // Archival Colophon Stamp at bottom
  const colophonY = Math.max(cursorY + 12, height - pad - 130);
  ctx.fillStyle = '#FAF8F5';
  ctx.fillRect(pad, colophonY, innerW, 82);
  ctx.strokeStyle = '#E5E0D8';
  ctx.lineWidth = 2;
  ctx.strokeRect(pad, colophonY, innerW, 82);

  ctx.fillStyle = '#141413';
  ctx.font = '600 17px "JetBrains Mono", monospace';
  ctx.fillText(
    `COLOPHON · ISSUED BY @${handle.toUpperCase()} · ${params.issuedDate.toUpperCase()}`,
    pad + 22,
    colophonY + 34
  );
  ctx.fillStyle = '#6E6A63';
  ctx.font = '400 16px "JetBrains Mono", monospace';
  ctx.fillText(
    `PRINT-READY ${editionSpecStamp} EDITION · CORMORANT GARAMOND & JETBRAINS MONO · MIMI::YOU`,
    pad + 22,
    colophonY + 62
  );

  return canvas;
}

/**
 * Renders the complete current Zine into a clean, print-ready multi-page PDF Blob + File
 * along with per-page visual preview blobs for the PdfExportSheet.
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
    await document.fonts.ready.catch(() => {});
  }

  const paperSize: PdfPaperSize = params.paperSize === 'letter' ? 'letter' : 'a4';
  const orientation: PdfOrientation =
    params.orientation === 'landscape' ? 'landscape' : 'portrait';
  const watermarkEnabled = Boolean(params.watermark);
  const authorHandle = params.zine?.userHandle || params.manifest.authorHandle;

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

  const hasColophonPage = Boolean(
    safeContent?.semioticTouchpoints ||
      safeContent?.provocation ||
      safeContent?.structuralConclusion ||
      safeContent?.conclusionPlate ||
      isPublishableCelestialPlate(safeContent?.celestialCalibration) ||
      (params.manifest.researchIntelligence?.sources || []).some(isDocumentarySupportingSource)
  );

  const totalPages = 1 + allPlates.length + (hasColophonPage ? 1 : 0);
  const issuedDate = new Date(
    params.zine?.timestamp || params.manifest.publishedAt || Date.now()
  ).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const renderedImages: Array<{ dataUrl: string; format: 'JPEG' | 'PNG' }> = [];
  const pagePreviews: PdfPagePreview[] = [];

  const pushCanvasPage = async (
    canvas: HTMLCanvasElement | null,
    pageNumber: number,
    label: string,
    subtitle?: string
  ) => {
    if (!canvas) return;
    if (watermarkEnabled) {
      drawPdfWatermarkOverlay(canvas, {
        text: PDF_WATERMARK_TEXT,
        authorHandle,
      });
    }
    const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.93);
    renderedImages.push({ dataUrl: jpegDataUrl, format: 'JPEG' });
    const previewBlob =
      (await canvasToPngBlob(canvas)) ||
      (await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.88)
      ));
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

  // Page 01: Cover & Editorial Synthesis
  const coverCanvas = await renderCoverAndSynthesisCanvas({
    manifest: params.manifest,
    zine: params.zine,
    coverImageUrl,
    totalPages,
    issuedDate,
    paperSize,
    orientation,
  });
  await pushCanvasPage(coverCanvas, 1, 'Cover & Synthesis', params.manifest.title);

  // Pages 02..K: Plate Spreads
  for (let i = 0; i < allPlates.length; i += 1) {
    const plate = allPlates[i];
    const plateCanvas = await renderPrintPlateCanvas({
      plate,
      plateIndex: i,
      totalPlates: allPlates.length,
      pageNumber: i + 2,
      totalPages,
      zineTitle: params.manifest.title,
      userHandle: authorHandle,
      provenanceCode: params.manifest.provenanceCode,
      paperSize,
      orientation,
    });
    await pushCanvasPage(
      plateCanvas,
      i + 2,
      `Plate ${String(i + 1).padStart(2, '0')} · ${plate.headline || params.manifest.title}`,
      plate.subhead || plate.plateCode
    );
  }

  // Final Page: Semiotic Touchpoints, Provocation & Colophon
  if (hasColophonPage) {
    const colophonCanvas = renderColophonAndTouchpointsCanvas({
      manifest: params.manifest,
      zine: params.zine,
      pageNumber: totalPages,
      totalPages,
      issuedDate,
      paperSize,
      orientation,
    });
    await pushCanvasPage(colophonCanvas, totalPages, 'Semiotic Index & Colophon', 'Provenance Ledger');
  }

  const slug = normalizeExportSlug(
    params.manifest.slug || params.manifest.title || params.manifest.editionId
  );
  const watermarkSuffix = watermarkEnabled ? '_watermarked' : '';
  const filename = sanitizePdfFilename(
    `mimi_${slug}_print_${paperSize}_${orientation}${watermarkSuffix}`
  );

  const compiled = compilePageImagesToPdfBlob(renderedImages, {
    title: params.manifest.title || params.zine?.title || 'Mimi Archival Monograph',
    author: authorHandle,
    subject: `${params.manifest.tone || 'Editorial'} Archival Monograph (${renderedImages.length} Pages)${
      watermarkEnabled ? ` · ${PDF_WATERMARK_TEXT} Watermark` : ''
    }`,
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

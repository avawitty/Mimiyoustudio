import { jsPDF } from 'jspdf';
import { PublicationEditionManifest, PublicationPlateItem, ZineMetadata } from '../types';
import {
  buildA4ArchivalMonographHtml,
  normalizeExportSlug,
  printHtmlInHiddenIframe,
  resolveExportPlatesWithImages,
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
import { wrapCanvasText } from './socialShareCard9x16';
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
export type PdfTheme = 'alabaster' | 'obsidian' | 'parchment';
export type PdfLayoutPreset = 'monograph' | 'social-book';

export interface PdfExportConfig extends ExportLayoutConfig {
  watermark?: boolean;
  pdfTheme?: PdfTheme;
  layoutPreset?: PdfLayoutPreset;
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
  pdfTheme?: PdfTheme;
  layoutPreset?: PdfLayoutPreset;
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
  pdfTheme?: PdfTheme;
  layoutPreset?: PdfLayoutPreset;
  watermark?: boolean;
  expectedPageCount?: number;
  generatePdf?: (config: PdfExportConfig) => Promise<PdfExportAsset>;
  zine?: ZineMetadata | null;
  manifest?: PublicationEditionManifest | null;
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
    layoutPreset?: PdfLayoutPreset;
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
  layoutPreset: PdfLayoutPreset;
  watermarked: boolean;
} {
  if (!pages.length) {
    throw new Error('Cannot compile a print-ready PDF with zero pages.');
  }

  const layoutPreset: PdfLayoutPreset =
    meta.layoutPreset === 'social-book' ? 'social-book' : 'monograph';
  const isSocialBook = layoutPreset === 'social-book';

  const dims = isSocialBook
    ? resolveExportDimensions({ format: '4:5', orientation: 'portrait' })
    : resolveExportDimensions({
        format: 'plate-a4',
        paperSize: meta.paperSize,
        orientation: meta.orientation,
      });

  const paperSize = dims.paperSize;
  const orientation = isSocialBook ? 'portrait' : dims.orientation;
  const pageWidthMm = dims.mmWidth;
  const pageHeightMm = dims.mmHeight;
  const pageSizeLabel = isSocialBook
    ? '4:5 Social Reader · 160 × 200 mm'
    : dims.pageSizeLabel;
  const watermarked = Boolean(meta.watermark);

  const jsPdfFormat: PdfPaperSize | [number, number] = isSocialBook
    ? [pageWidthMm, pageHeightMm]
    : paperSize;

  const pdf = new jsPDF({
    orientation,
    unit: 'mm',
    format: jsPdfFormat,
    compress: true,
  });

  pdf.setProperties({
    title: meta.title || 'Mimi Archival Monograph',
    subject:
      meta.subject ||
      (isSocialBook ? 'Social Carousel Reader PDF' : 'Print-Ready Editorial Monograph'),
    author: meta.author ? `@${meta.author.replace(/^@+/, '')}` : 'Mimi Editorial Press',
    creator: 'Mimi Editorial Press',
    ...(watermarked
      ? { keywords: `${PDF_WATERMARK_TEXT}, Intellectual Property Protected, Share Copy` }
      : {}),
  });

  pages.forEach((page, index) => {
    if (index > 0) {
      pdf.addPage(jsPdfFormat, orientation);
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
    layoutPreset,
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

interface PdfPalette {
  outerPaper: string;
  sheetBg: string;
  bandBg: string;
  accentTintBg: string;
  crimsonBg: string;
  crimsonBorder: string;
  crimsonInk: string;
  ink: string;
  body: string;
  muted: string;
  accent: string;
  rule: string;
  subtleRule: string;
  slipYellowBg: string;
  slipYellowBorder: string;
  slipPinkBg: string;
  slipPinkBorder: string;
}

const PDF_THEME_PALETTES: Record<PdfTheme, PdfPalette> = {
  alabaster: {
    outerPaper: '#FAF8F5',
    sheetBg: '#FFFFFF',
    bandBg: '#FAF8F5',
    accentTintBg: '#F4F9F6',
    crimsonBg: '#FCF8F8',
    crimsonBorder: '#E7D5D5',
    crimsonInk: '#991B1B',
    ink: '#141413',
    body: '#292826',
    muted: '#6B6760',
    accent: '#0D7A53',
    rule: '#E3DED6',
    subtleRule: '#EFECE6',
    slipYellowBg: '#FDF9EC',
    slipYellowBorder: '#E9DBA4',
    slipPinkBg: '#FCF3F5',
    slipPinkBorder: '#ECCAD1',
  },
  obsidian: {
    outerPaper: '#0E0E0D',
    sheetBg: '#161614',
    bandBg: '#1E1E1B',
    accentTintBg: '#13221C',
    crimsonBg: '#241819',
    crimsonBorder: '#4A2B2E',
    crimsonInk: '#FCA5A5',
    ink: '#F7F4EE',
    body: '#DCD8D0',
    muted: '#9C988F',
    accent: '#34D399',
    rule: '#2C2B28',
    subtleRule: '#242320',
    slipYellowBg: '#232018',
    slipYellowBorder: '#473F28',
    slipPinkBg: '#241A1D',
    slipPinkBorder: '#4A2E36',
  },
  parchment: {
    outerPaper: '#ECE4D6',
    sheetBg: '#F7F2E8',
    bandBg: '#EFE8DA',
    accentTintBg: '#EBF2EC',
    crimsonBg: '#F4EAE8',
    crimsonBorder: '#DFC9C5',
    crimsonInk: '#991B1B',
    ink: '#1C1917',
    body: '#322E29',
    muted: '#6E665C',
    accent: '#0D7A53',
    rule: '#D9CFC0',
    subtleRule: '#E5DDD0',
    slipYellowBg: '#F5EED6',
    slipYellowBorder: '#DFCE97',
    slipPinkBg: '#F4E7EA',
    slipPinkBorder: '#E0C0C8',
  },
};

const PDF_BODY_FONT = '"Source Serif 4", Georgia, serif';
const PDF_DISPLAY_FONT = '"Cormorant Garamond", Georgia, serif';
const PDF_MONO_FONT = '"JetBrains Mono", monospace';

function createArchivalSheetCanvas(
  paperSize: PdfPaperSize = 'a4',
  orientation: PdfOrientation = 'portrait',
  pdfTheme: PdfTheme = 'alabaster',
  layoutPreset: PdfLayoutPreset = 'monograph'
) {
  const isSocialBook = layoutPreset === 'social-book';
  const dims = isSocialBook
    ? resolveExportDimensions({ format: '4:5', orientation: 'portrait' })
    : resolveExportDimensions({ format: 'plate-a4', paperSize, orientation });
  const { width, height } = dims;
  const isLandscape = !isSocialBook && orientation === 'landscape';
  const palette = PDF_THEME_PALETTES[pdfTheme] || PDF_THEME_PALETTES.alabaster;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = palette.outerPaper;
  ctx.fillRect(0, 0, width, height);

  const outerInset = isSocialBook ? 36 : isLandscape ? 46 : 54;
  ctx.fillStyle = palette.sheetBg;
  ctx.fillRect(outerInset, outerInset, width - outerInset * 2, height - outerInset * 2);
  ctx.strokeStyle = palette.rule;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(outerInset, outerInset, width - outerInset * 2, height - outerInset * 2);

  const pad = isSocialBook ? 72 : isLandscape ? 82 : 96;
  return {
    canvas,
    ctx,
    width,
    height,
    pad,
    innerW: width - pad * 2,
    isLandscape,
    isSocialBook,
    palette,
  };
}

function drawArchivalHeaderAndFooter(params: {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  pad: number;
  innerW: number;
  palette: PdfPalette;
  leftTop: string;
  rightTop: string;
  footerMeta: ArchivalFooterMeta;
  pageNumber: number;
  totalPages: number;
}) {
  const {
    ctx,
    width,
    height,
    pad,
    innerW,
    palette,
    leftTop,
    rightTop,
    footerMeta,
    pageNumber,
    totalPages,
  } = params;

  ctx.save();
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = palette.muted;
  ctx.font = `600 15px ${PDF_MONO_FONT}`;
  ctx.fillText(leftTop.toUpperCase().slice(0, 48), pad, pad + 16);

  const rightTopUpper = rightTop.toUpperCase().slice(0, 30);
  const rightTopW = ctx.measureText(rightTopUpper).width;
  ctx.fillStyle = palette.accent;
  ctx.fillText(rightTopUpper, pad + innerW - rightTopW, pad + 16);

  ctx.strokeStyle = palette.rule;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(pad, pad + 36);
  ctx.lineTo(pad + innerW, pad + 36);
  ctx.stroke();

  const footY = height - pad + 4;
  ctx.strokeStyle = palette.rule;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(pad, footY - 26);
  ctx.lineTo(pad + innerW, footY - 26);
  ctx.stroke();

  const footerLine = formatArchivalPageFooter(footerMeta, pageNumber, totalPages);
  ctx.fillStyle = palette.muted;
  ctx.font = `500 13.5px ${PDF_MONO_FONT}`;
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
  pdfTheme: PdfTheme;
  layoutPreset: PdfLayoutPreset;
}): Promise<HTMLCanvasElement | null> {
  const sheet = createArchivalSheetCanvas(
    params.paperSize,
    params.orientation,
    params.pdfTheme,
    params.layoutPreset
  );
  if (!sheet) return null;
  const { canvas, ctx, width, height, pad, innerW, isLandscape, isSocialBook, palette } = sheet;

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
    palette,
    leftTop: `MIMI::YOU ARCHIVAL PRESS · ${tone}`,
    rightTop: provenanceCode,
    footerMeta: params.footerMeta,
    pageNumber: params.pageNumber,
    totalPages: params.totalPages,
  });

  const contentTop = pad + 72;
  const contentBottom = height - pad - 56;
  const pullQuote = normalizeEditorialSentenceCase(
    sanitizeEditorialCopy(safeContent?.oracular_mirror || params.manifest.subtitle || '')
  );
  const thesis = normalizeEditorialSentenceCase(
    sanitizeEditorialCopy(
      safeContent?.expanded_reflection || params.manifest.abstract || params.manifest.description || ''
    )
  );

  let cursorY = contentTop + 18;
  ctx.fillStyle = palette.accent;
  ctx.font = `600 16px ${PDF_MONO_FONT}`;
  ctx.fillText(`COVER EDITION · ${params.issuedDate.toUpperCase()}`, pad, cursorY);
  cursorY += isSocialBook ? 54 : 62;

  const titleSize = isLandscape ? 58 : isSocialBook ? 56 : 70;
  ctx.fillStyle = palette.ink;
  ctx.font = `italic 400 ${titleSize}px ${PDF_DISPLAY_FONT}`;
  const titleLines = wrapCanvasText(ctx, titleText, innerW, 3);
  for (const line of titleLines) {
    ctx.fillText(line, pad, cursorY);
    cursorY += Math.round(titleSize * 1.12);
  }

  cursorY += 12;
  if (pullQuote) {
    const qSize = isSocialBook ? 27 : 31;
    ctx.font = `italic 400 ${qSize}px ${PDF_DISPLAY_FONT}`;
    const qLines = wrapCanvasText(ctx, `“${pullQuote}”`, innerW - 28, 3);
    const qLead = Math.round(qSize * 1.34);
    ctx.fillStyle = palette.accent;
    ctx.fillRect(pad, cursorY - 22, 2.5, Math.max(32, qLines.length * qLead));
    ctx.fillStyle = palette.body;
    for (const qLine of qLines) {
      ctx.fillText(qLine, pad + 24, cursorY);
      cursorY += qLead;
    }
    cursorY += 24;
  }

  if (params.coverImageUrl && cursorY < contentBottom - 260) {
    const coverH = Math.min(
      isLandscape ? 360 : isSocialBook ? 440 : 560,
      Math.round((contentBottom - cursorY) * (isSocialBook ? 0.58 : 0.56))
    );
    if (coverH > 160) {
      const img =
        params.preloadedCoverImage !== undefined
          ? params.preloadedCoverImage
          : await loadCorsSafeImage(params.coverImageUrl);
      if (img) {
        // Subtle gallery mat around cover artwork
        ctx.fillStyle = palette.bandBg;
        ctx.fillRect(pad, cursorY, innerW, coverH);
        drawCoverImage(ctx, img, pad + 10, cursorY + 10, innerW - 20, coverH - 20);
        ctx.strokeStyle = palette.rule;
        ctx.lineWidth = 1.25;
        ctx.strokeRect(pad, cursorY, innerW, coverH);
        cursorY += coverH + 34;
      }
    }
  }

  if (thesis && cursorY < contentBottom - 84) {
    const bodySize = isSocialBook ? 21 : 23;
    const bodyLead = Math.round(bodySize * 1.54);
    const maxLines = Math.max(2, Math.min(7, Math.floor((contentBottom - cursorY - 56) / bodyLead)));
    ctx.font = `400 ${bodySize}px ${PDF_BODY_FONT}`;
    const tLines = wrapCanvasText(ctx, thesis, innerW - 52, maxLines);
    if (tLines.length > 0) {
      const boxH = tLines.length * bodyLead + 60;
      ctx.fillStyle = palette.accentTintBg;
      ctx.fillRect(pad, cursorY - 10, innerW, boxH);
      ctx.strokeStyle = palette.rule;
      ctx.lineWidth = 1.25;
      ctx.strokeRect(pad, cursorY - 10, innerW, boxH);

      ctx.fillStyle = palette.accent;
      ctx.font = `600 14px ${PDF_MONO_FONT}`;
      ctx.fillText('EDITORIAL SYNTHESIS', pad + 26, cursorY + 22);

      ctx.fillStyle = palette.body;
      ctx.font = `400 ${bodySize}px ${PDF_BODY_FONT}`;
      let ty = cursorY + 58;
      for (const line of tLines) {
        ctx.fillText(line, pad + 26, ty);
        ty += bodyLead;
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
  pdfTheme: PdfTheme;
  layoutPreset: PdfLayoutPreset;
}): HTMLCanvasElement | null {
  const sheet = createArchivalSheetCanvas(
    params.paperSize,
    params.orientation,
    params.pdfTheme,
    params.layoutPreset
  );
  if (!sheet) return null;
  const { canvas, ctx, width, height, pad, innerW, isSocialBook, palette } = sheet;

  const safeContent = params.zine?.content
    ? sanitizeZineProvenanceAndCitations(params.zine.content)
    : undefined;

  drawArchivalHeaderAndFooter({
    ctx,
    width,
    height,
    pad,
    innerW,
    palette,
    leftTop: 'ORACULAR JUDGMENT & INTERPRETATION',
    rightTop: `PAGE ${String(params.pageNumber).padStart(2, '0')}`,
    footerMeta: params.footerMeta,
    pageNumber: params.pageNumber,
    totalPages: params.totalPages,
  });

  let cursorY = pad + 88;
  ctx.fillStyle = palette.accent;
  ctx.font = `600 15px ${PDF_MONO_FONT}`;
  ctx.fillText('PRIMARY THESIS VERDICT', pad, cursorY);
  cursorY += 42;

  const verdict = normalizeEditorialSentenceCase(
    sanitizeEditorialCopy(
      safeContent?.oracular_mirror || params.manifest.conceptualThesis || params.manifest.title || ''
    )
  );
  const verdictSize = isSocialBook ? 32 : 38;
  const verdictLead = Math.round(verdictSize * 1.32);
  ctx.font = `italic 400 ${verdictSize}px ${PDF_DISPLAY_FONT}`;
  const verdictLines = wrapCanvasText(ctx, `“${verdict}”`, innerW - 64, 5);
  const verdictBoxH = verdictLines.length * verdictLead + 56;

  ctx.fillStyle = palette.bandBg;
  ctx.fillRect(pad, cursorY - 10, innerW, verdictBoxH);
  ctx.strokeStyle = palette.rule;
  ctx.lineWidth = 1.25;
  ctx.strokeRect(pad, cursorY - 10, innerW, verdictBoxH);

  ctx.fillStyle = palette.ink;
  let vy = cursorY + 42;
  for (const line of verdictLines) {
    ctx.fillText(line, pad + 32, vy);
    vy += verdictLead;
  }
  cursorY += verdictBoxH + 46;

  const interpretation = normalizeEditorialSentenceCase(
    sanitizeEditorialCopy(safeContent?.expanded_reflection || params.manifest.abstract || '')
  );
  if (interpretation) {
    ctx.fillStyle = palette.muted;
    ctx.font = `600 15px ${PDF_MONO_FONT}`;
    ctx.fillText('EDITORIAL INTERPRETATION', pad, cursorY);
    cursorY += 40;

    const bodySize = isSocialBook ? 23 : 26;
    const bodyLead = Math.round(bodySize * 1.56);
    ctx.fillStyle = palette.body;
    ctx.font = `400 ${bodySize}px ${PDF_BODY_FONT}`;
    const maxBodyLines = Math.max(4, Math.floor((height - pad - 240 - cursorY) / bodyLead));
    const pLines = wrapCanvasText(ctx, interpretation, innerW, Math.min(11, maxBodyLines));
    for (const line of pLines) {
      ctx.fillText(line, pad, cursorY);
      cursorY += bodyLead;
    }
    cursorY += 32;
  }

  const mirror = safeContent?.mirrorSpecimenPlate;
  const mirrorText = normalizeEditorialSentenceCase(
    sanitizeEditorialCopy(
      mirror?.reflectiveInterpretation ||
        safeContent?.conclusionPlate?.centralQuestionRevisited ||
        ''
    )
  );
  if (mirrorText && cursorY < height - pad - 150) {
    const mSize = isSocialBook ? 22 : 25;
    const mLead = Math.round(mSize * 1.5);
    ctx.font = `italic 400 ${mSize}px ${PDF_BODY_FONT}`;
    const mLines = wrapCanvasText(ctx, `“${mirrorText}”`, innerW - 56, 4);
    const mBoxH = mLines.length * mLead + 82;

    ctx.fillStyle = palette.bandBg;
    ctx.fillRect(pad, cursorY, innerW, mBoxH);
    ctx.strokeStyle = palette.rule;
    ctx.lineWidth = 1.25;
    ctx.strokeRect(pad, cursorY, innerW, mBoxH);

    ctx.fillStyle = palette.accent;
    ctx.font = `600 14px ${PDF_MONO_FONT}`;
    ctx.fillText(
      `REFLECTION SYNTHESIS${mirror?.motifTitle ? ` · ${mirror.motifTitle.toUpperCase()}` : ''}`.slice(0, 62),
      pad + 28,
      cursorY + 34
    );

    ctx.fillStyle = palette.body;
    ctx.font = `italic 400 ${mSize}px ${PDF_BODY_FONT}`;
    let my = cursorY + 74;
    for (const line of mLines) {
      ctx.fillText(line, pad + 28, my);
      my += mLead;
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
  pdfTheme: PdfTheme;
  layoutPreset: PdfLayoutPreset;
}): HTMLCanvasElement | null {
  const sheet = createArchivalSheetCanvas(
    params.paperSize,
    params.orientation,
    params.pdfTheme,
    params.layoutPreset
  );
  if (!sheet) return null;
  const { canvas, ctx, width, height, pad, innerW, isSocialBook, palette } = sheet;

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
    palette,
    leftTop: 'INTELLIGENCE CORRESPONDENCE',
    rightTop: `PAGE ${String(params.pageNumber).padStart(2, '0')}`,
    footerMeta: params.footerMeta,
    pageNumber: params.pageNumber,
    totalPages: params.totalPages,
  });

  let cursorY = pad + 88;
  const bodySize = isSocialBook ? 22 : 24;
  const bodyLead = Math.round(bodySize * 1.54);

  if (showCel && cel) {
    const signs = [cel.sunSign, cel.moonSign, cel.risingSign].filter(Boolean).join(' / ');
    const celText = normalizeEditorialSentenceCase(
      sanitizeEditorialCopy(cel.scryThemeCrossover || cel.temperamentSummary || '')
    );
    ctx.font = `italic 400 ${bodySize}px ${PDF_BODY_FONT}`;
    const lines = wrapCanvasText(ctx, `“${celText}”`, innerW - 60, 6);
    const boxH = 132 + lines.length * bodyLead;

    ctx.fillStyle = palette.crimsonBg;
    ctx.fillRect(pad, cursorY, innerW, boxH);
    ctx.strokeStyle = palette.crimsonBorder;
    ctx.lineWidth = 1.25;
    ctx.strokeRect(pad, cursorY, innerW, boxH);

    ctx.fillStyle = palette.crimsonInk;
    ctx.font = `600 15px ${PDF_MONO_FONT}`;
    ctx.fillText(`CELESTIAL CALIBRATION · ${signs.toUpperCase()}`.slice(0, 64), pad + 30, cursorY + 38);

    if (cel.calculatedDataSummary) {
      ctx.fillStyle = palette.muted;
      ctx.font = `500 14px ${PDF_MONO_FONT}`;
      ctx.fillText(
        sanitizeEditorialCopy(cel.calculatedDataSummary).toUpperCase().slice(0, 68),
        pad + 30,
        cursorY + 70
      );
    }

    ctx.fillStyle = palette.body;
    ctx.font = `italic 400 ${bodySize}px ${PDF_BODY_FONT}`;
    let cy = cursorY + 114;
    for (const line of lines) {
      ctx.fillText(line, pad + 30, cy);
      cy += bodyLead;
    }
    cursorY += boxH + 38;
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
    ctx.font = `400 ${bodySize}px ${PDF_BODY_FONT}`;
    const lines = wrapCanvasText(ctx, body, innerW - 60, 8);
    const boxH = 132 + lines.length * bodyLead;

    ctx.fillStyle = palette.bandBg;
    ctx.fillRect(pad, cursorY, innerW, boxH);
    ctx.strokeStyle = palette.rule;
    ctx.lineWidth = 1.25;
    ctx.strokeRect(pad, cursorY, innerW, boxH);

    ctx.fillStyle = palette.accent;
    ctx.font = `600 15px ${PDF_MONO_FONT}`;
    ctx.fillText('BIOSEMIOTIC & SENSORY CORRESPONDENCE', pad + 30, cursorY + 38);

    ctx.fillStyle = palette.ink;
    ctx.font = `italic 500 34px ${PDF_DISPLAY_FONT}`;
    ctx.fillText(title.slice(0, 56), pad + 30, cursorY + 84);

    ctx.fillStyle = palette.body;
    ctx.font = `400 ${bodySize}px ${PDF_BODY_FONT}`;
    let by = cursorY + 126;
    for (const line of lines) {
      ctx.fillText(line, pad + 30, by);
      by += bodyLead;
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
  pdfTheme: PdfTheme;
  layoutPreset: PdfLayoutPreset;
}): Promise<HTMLCanvasElement | null> {
  const sheet = createArchivalSheetCanvas(
    params.paperSize,
    params.orientation,
    params.pdfTheme,
    params.layoutPreset
  );
  if (!sheet) return null;
  const { canvas, ctx, width, height, pad, innerW, palette } = sheet;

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
    palette,
    leftTop: `PLATE ${numStr} · VISUAL SPECIMEN`,
    rightTop: `${numStr} OF ${totalPlateStr}`,
    footerMeta: params.footerMeta,
    pageNumber: params.pageNumber,
    totalPages: params.totalPages,
  });

  const frameTop = pad + 78;
  const frameBottom = height - pad - 104;
  const frameH = Math.max(380, frameBottom - frameTop);

  const img =
    params.preloadedImage !== undefined
      ? params.preloadedImage
      : params.plate.imageUrl
      ? await loadCorsSafeImage(params.plate.imageUrl)
      : null;

  // Museum gallery mat frame
  ctx.fillStyle = palette.bandBg;
  ctx.fillRect(pad, frameTop, innerW, frameH);
  ctx.strokeStyle = palette.rule;
  ctx.lineWidth = 1.25;
  ctx.strokeRect(pad, frameTop, innerW, frameH);

  const matPad = 16;
  if (img) {
    drawCoverImage(ctx, img, pad + matPad, frameTop + matPad, innerW - matPad * 2, frameH - matPad * 2);
  } else {
    ctx.fillStyle = palette.accent;
    ctx.font = `600 16px ${PDF_MONO_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`PLATE ${numStr} · ARCHIVAL SPECIMEN`, width / 2, frameTop + frameH / 2 - 42);
    ctx.fillStyle = palette.ink;
    ctx.font = `italic 400 46px ${PDF_DISPLAY_FONT}`;
    ctx.fillText(cleanHeadline.slice(0, 42), width / 2, frameTop + frameH / 2 + 16);
    ctx.textAlign = 'left';
  }

  ctx.fillStyle = palette.muted;
  ctx.font = `500 14.5px ${PDF_MONO_FONT}`;
  const caption = `FIG. ${numStr} — ${cleanHeadline.toUpperCase()}`.slice(0, 74);
  const capW = ctx.measureText(caption).width;
  ctx.fillText(caption, pad + innerW - capW, frameBottom + 32);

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
  pdfTheme: PdfTheme;
  layoutPreset: PdfLayoutPreset;
}): HTMLCanvasElement | null {
  const sheet = createArchivalSheetCanvas(
    params.paperSize,
    params.orientation,
    params.pdfTheme,
    params.layoutPreset
  );
  if (!sheet) return null;
  const { canvas, ctx, width, height, pad, innerW, isSocialBook, palette } = sheet;

  const numStr = String(params.plateIndex + 1).padStart(2, '0');
  const totalPlateStr = String(params.totalPlates).padStart(2, '0');
  const cleanHeadline = toEditorialTitleCase(
    sanitizeEditorialCopy(params.plate.headline || `Plate ${numStr}`)
  );
  const cleanSubhead = sanitizeEditorialCopy(
    params.plate.subhead || params.plate.plateCode || `PLATE ${numStr}`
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
    palette,
    leftTop: `PLATE ${numStr} · EDITORIAL COMMENTARY`,
    rightTop: `${numStr} OF ${totalPlateStr}`,
    footerMeta: params.footerMeta,
    pageNumber: params.pageNumber,
    totalPages: params.totalPages,
  });

  let cursorY = pad + 104;
  ctx.fillStyle = palette.accent;
  ctx.font = `600 16px ${PDF_MONO_FONT}`;
  ctx.fillText(cleanSubhead.toUpperCase().slice(0, 64), pad, cursorY);
  cursorY += 54;

  const headlineSize = isSocialBook ? 48 : 56;
  ctx.fillStyle = palette.ink;
  ctx.font = `italic 400 ${headlineSize}px ${PDF_DISPLAY_FONT}`;
  const headlineLines = wrapCanvasText(ctx, cleanHeadline, innerW, 4);
  for (const line of headlineLines) {
    ctx.fillText(line, pad, cursorY);
    cursorY += Math.round(headlineSize * 1.15);
  }

  cursorY += 22;
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 1.75;
  ctx.beginPath();
  ctx.moveTo(pad, cursorY);
  ctx.lineTo(pad + 96, cursorY);
  ctx.stroke();
  cursorY += 48;

  // Comfortable reading measure & high-legibility upright Source Serif 4 body prose
  const contentBottom = height - pad - 74;
  const bodySize = isSocialBook ? 25 : 27;
  const bodyLead = Math.round(bodySize * 1.62);
  const maxLines = Math.max(6, Math.floor((contentBottom - cursorY) / bodyLead));
  ctx.fillStyle = palette.body;
  ctx.font = `400 ${bodySize}px ${PDF_BODY_FONT}`;
  const measureW = Math.min(innerW, 920);
  const bodyLines = wrapCanvasText(ctx, cleanBody, measureW, maxLines);
  for (const bLine of bodyLines) {
    ctx.fillText(bLine, pad, cursorY);
    cursorY += bodyLead;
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
  pdfTheme: PdfTheme;
  layoutPreset: PdfLayoutPreset;
}): HTMLCanvasElement | null {
  const sheet = createArchivalSheetCanvas(
    params.paperSize,
    params.orientation,
    params.pdfTheme,
    params.layoutPreset
  );
  if (!sheet) return null;
  const { canvas, ctx, width, height, pad, innerW, isSocialBook, palette } = sheet;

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
    palette,
    leftTop: 'REFINED SEMIOTIC TOUCHPOINTS',
    rightTop: `PAGE ${String(params.pageNumber).padStart(2, '0')}`,
    footerMeta: params.footerMeta,
    pageNumber: params.pageNumber,
    totalPages: params.totalPages,
  });

  let cursorY = pad + 90;
  ctx.fillStyle = palette.ink;
  ctx.font = `italic 400 ${isSocialBook ? 42 : 48}px ${PDF_DISPLAY_FONT}`;
  ctx.fillText('Refined Semiotic Touchpoints', pad, cursorY);
  cursorY += 46;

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

  const contentBottom = height - pad - 68;
  const detailSize = isSocialBook ? 21 : 22;
  const detailLead = Math.round(detailSize * 1.48);

  for (const entry of entries) {
    ctx.font = `400 ${detailSize}px ${PDF_BODY_FONT}`;
    const detailLines = wrapCanvasText(ctx, entry.detail, innerW - 56, 4);
    const cardH = 92 + detailLines.length * detailLead;
    if (cursorY + cardH > contentBottom) break;

    ctx.fillStyle = palette.bandBg;
    ctx.fillRect(pad, cursorY, innerW, cardH);
    ctx.strokeStyle = palette.rule;
    ctx.lineWidth = 1.25;
    ctx.strokeRect(pad, cursorY, innerW, cardH);

    ctx.fillStyle = palette.accent;
    ctx.font = `600 14px ${PDF_MONO_FONT}`;
    ctx.fillText(`${entry.num} · ${entry.label}`, pad + 28, cursorY + 34);

    ctx.fillStyle = palette.ink;
    ctx.font = `italic 500 30px ${PDF_DISPLAY_FONT}`;
    ctx.fillText(entry.title.slice(0, 56), pad + 28, cursorY + 72);

    ctx.fillStyle = palette.body;
    ctx.font = `400 ${detailSize}px ${PDF_BODY_FONT}`;
    let dy = cursorY + 108;
    for (const line of detailLines) {
      ctx.fillText(line, pad + 28, dy);
      dy += detailLead;
    }

    cursorY += cardH + 20;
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
  pdfTheme: PdfTheme;
  layoutPreset: PdfLayoutPreset;
}): HTMLCanvasElement | null {
  const sheet = createArchivalSheetCanvas(
    params.paperSize,
    params.orientation,
    params.pdfTheme,
    params.layoutPreset
  );
  if (!sheet) return null;
  const { canvas, ctx, width, height, pad, innerW, isSocialBook, palette } = sheet;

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
    palette,
    leftTop: 'TRIPLICATE SLIP & PRODUCTION SPEC',
    rightTop: `PAGE ${String(params.pageNumber).padStart(2, '0')}`,
    footerMeta: params.footerMeta,
    pageNumber: params.pageNumber,
    totalPages: params.totalPages,
  });

  let cursorY = pad + 84;
  const slips = [
    {
      bg: palette.slipYellowBg,
      border: palette.slipYellowBorder,
      kicker: '01 · OBJECT OF INTEREST — THE EDIT',
      title: sanitizeEditorialCopy(semiotic?.object?.title || 'Curated Archive Specimen'),
      body: sanitizeEditorialCopy(
        semiotic?.object?.description || 'Material anchor carried forward into The Edit & Wardrobe.'
      ),
    },
    {
      bg: palette.slipPinkBg,
      border: palette.slipPinkBorder,
      kicker: '02 · LEXICON ADDITION',
      title: sanitizeEditorialCopy(semiotic?.lexicon?.term || 'Editorial Concept'),
      body: sanitizeEditorialCopy(
        semiotic?.lexicon?.definition || 'Conceptual term archived for lexicon reference.'
      ),
    },
    {
      bg: palette.bandBg,
      border: palette.rule,
      kicker: '03 · RELATIVE INQUIRY',
      title: sanitizeEditorialCopy(semiotic?.inquiry?.fieldOrTopic || 'Scry Research Vector'),
      body: sanitizeEditorialCopy(
        semiotic?.inquiry?.guidingQuestion || 'Core research inquiry queued for Scry.'
      ),
    },
  ];

  const bodySize = isSocialBook ? 19.5 : 21;
  const bodyLead = Math.round(bodySize * 1.46);

  for (const slip of slips) {
    ctx.font = `400 ${bodySize}px ${PDF_BODY_FONT}`;
    const bLines = wrapCanvasText(ctx, slip.body, innerW - 52, 2);
    const slipH = 86 + bLines.length * bodyLead;

    ctx.fillStyle = slip.bg;
    ctx.fillRect(pad, cursorY, innerW, slipH);
    ctx.strokeStyle = slip.border;
    ctx.lineWidth = 1.25;
    ctx.strokeRect(pad, cursorY, innerW, slipH);

    ctx.fillStyle = palette.muted;
    ctx.font = `600 13.5px ${PDF_MONO_FONT}`;
    ctx.fillText(slip.kicker, pad + 26, cursorY + 30);

    ctx.fillStyle = palette.ink;
    ctx.font = `italic 500 29px ${PDF_DISPLAY_FONT}`;
    ctx.fillText(slip.title.slice(0, 56), pad + 26, cursorY + 66);

    ctx.fillStyle = palette.body;
    ctx.font = `400 ${bodySize}px ${PDF_BODY_FONT}`;
    let sy = cursorY + 98;
    for (const line of bLines) {
      ctx.fillText(line, pad + 26, sy);
      sy += bodyLead;
    }
    cursorY += slipH + 16;
  }

  cursorY += 16;
  ctx.fillStyle = palette.ink;
  ctx.font = `600 15px ${PDF_MONO_FONT}`;
  ctx.fillText('PRODUCTION SPECIFICATION · PHASE 01 — FINISHED FORM', pad, cursorY);
  cursorY += 28;

  const phases = [
    {
      code: 'PHASE 01 · INCITING DEBRIS',
      detail:
        sanitizeEditorialCopy(screenwrite?.sceneHeading) ||
        sanitizeEditorialCopy(safeContent?.seedPrompt || params.manifest.title || '').slice(0, 140),
    },
    {
      code: 'PHASE 02 · STRUCTURAL PIVOT',
      detail:
        sanitizeEditorialCopy(screenwrite?.action) ||
        sanitizeEditorialCopy(safeContent?.expanded_reflection || '').slice(0, 140),
    },
    {
      code: 'FINISHED FORM · ARCHIVAL MONOGRAPH',
      detail: `${toEditorialTitleCase(sanitizeEditorialCopy(params.manifest.title))} · ${params.totalPlates} plates sequenced for print.`,
    },
  ];

  const contentBottom = height - pad - 64;
  for (const ph of phases) {
    if (cursorY > contentBottom - 68) break;
    ctx.strokeStyle = palette.rule;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(pad, cursorY);
    ctx.lineTo(pad + innerW, cursorY);
    ctx.stroke();
    cursorY += 26;

    ctx.fillStyle = palette.muted;
    ctx.font = `600 13.5px ${PDF_MONO_FONT}`;
    ctx.fillText(ph.code, pad, cursorY);
    cursorY += 30;

    ctx.fillStyle = palette.body;
    ctx.font = `400 ${bodySize}px ${PDF_BODY_FONT}`;
    const pLines = wrapCanvasText(ctx, ph.detail, innerW, 2);
    for (const line of pLines) {
      ctx.fillText(line, pad, cursorY);
      cursorY += bodyLead;
    }
    cursorY += 10;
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
  pdfTheme: PdfTheme;
  layoutPreset: PdfLayoutPreset;
}): HTMLCanvasElement | null {
  const sheet = createArchivalSheetCanvas(
    params.paperSize,
    params.orientation,
    params.pdfTheme,
    params.layoutPreset
  );
  if (!sheet) return null;
  const { canvas, ctx, width, height, pad, innerW, isSocialBook, palette } = sheet;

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
    palette,
    leftTop: 'RAW DEBRIS (THE IMPULSE)',
    rightTop: payload.rawLogId,
    footerMeta: params.footerMeta,
    pageNumber: params.pageNumber,
    totalPages: params.totalPages,
  });

  let cursorY = pad + 90;
  ctx.fillStyle = palette.ink;
  ctx.font = `italic 400 ${isSocialBook ? 40 : 46}px ${PDF_DISPLAY_FONT}`;
  ctx.fillText('Raw Debris (The Impulse)', pad, cursorY);
  cursorY += 44;

  const rawSize = isSocialBook ? 21 : 23;
  const rawLead = Math.round(rawSize * 1.54);
  ctx.font = `italic 400 ${rawSize}px ${PDF_BODY_FONT}`;
  const rawLines = wrapCanvasText(ctx, `“${payload.rawInput}”`, innerW - 56, isSocialBook ? 9 : 13);
  const boxH = 82 + rawLines.length * rawLead;

  ctx.fillStyle = palette.bandBg;
  ctx.fillRect(pad, cursorY, innerW, boxH);
  ctx.strokeStyle = palette.rule;
  ctx.lineWidth = 1.25;
  ctx.strokeRect(pad, cursorY, innerW, boxH);

  ctx.fillStyle = palette.muted;
  ctx.font = `600 13.5px ${PDF_MONO_FONT}`;
  ctx.fillText(`ORIGIN TRANSCRIPT · ${payload.rawLogId}`, pad + 28, cursorY + 34);

  ctx.fillStyle = palette.body;
  ctx.font = `italic 400 ${rawSize}px ${PDF_BODY_FONT}`;
  let ry = cursorY + 74;
  for (const line of rawLines) {
    ctx.fillText(line, pad + 28, ry);
    ry += rawLead;
  }
  cursorY += boxH + 36;

  ctx.fillStyle = palette.muted;
  ctx.font = `600 14.5px ${PDF_MONO_FONT}`;
  ctx.fillText('EDITORIAL DIRECTIVES', pad, cursorY);
  cursorY += 32;

  ctx.fillStyle = palette.body;
  ctx.font = `500 15.5px ${PDF_MONO_FONT}`;
  for (const dir of payload.directives) {
    if (cursorY > height - pad - 140) break;
    ctx.fillText(`${dir.key}: ${dir.value}`.slice(0, 72), pad, cursorY);
    cursorY += 28;
  }

  const intel = params.manifest.researchIntelligence || safeContent?.researchIntelligence;
  const docSources = (intel?.sources || []).filter(isDocumentarySupportingSource).slice(0, 4);
  if ((docSources.length > 0 || payload.provenanceNote) && cursorY < height - pad - 110) {
    cursorY += 20;
    ctx.fillStyle = palette.muted;
    ctx.font = `600 14.5px ${PDF_MONO_FONT}`;
    ctx.fillText('CONSOLIDATED COLOPHON & PROVENANCE', pad, cursorY);
    cursorY += 28;
    ctx.fillStyle = palette.body;
    ctx.font = `400 15px ${PDF_MONO_FONT}`;
    if (payload.provenanceNote) {
      ctx.fillText(payload.provenanceNote.slice(0, 76), pad, cursorY);
      cursorY += 26;
    }
    for (const src of docSources) {
      if (cursorY > height - pad - 72) break;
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
  pdfTheme: PdfTheme;
  layoutPreset: PdfLayoutPreset;
}): HTMLCanvasElement | null {
  const sheet = createArchivalSheetCanvas(
    params.paperSize,
    params.orientation,
    params.pdfTheme,
    params.layoutPreset
  );
  if (!sheet) return null;
  const { canvas, ctx, width, height, pad, innerW, isSocialBook, palette } = sheet;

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
    palette,
    leftTop: 'CLOSING STATEMENT',
    rightTop: `PAGE ${String(params.pageNumber).padStart(2, '0')}`,
    footerMeta: params.footerMeta,
    pageNumber: params.pageNumber,
    totalPages: params.totalPages,
  });

  const centerY = Math.round(height * 0.42);
  ctx.save();
  ctx.textAlign = 'center';

  ctx.fillStyle = palette.accent;
  ctx.font = `600 16px ${PDF_MONO_FONT}`;
  ctx.fillText('✦ MIMI’S PROVOCATION', width / 2, centerY - 82);

  const qSize = isSocialBook ? 38 : 44;
  const qLead = Math.round(qSize * 1.28);
  ctx.fillStyle = palette.ink;
  ctx.font = `italic 400 ${qSize}px ${PDF_DISPLAY_FONT}`;
  const qLines = wrapCanvasText(ctx, `“${provocation}”`, innerW - 64, 6);
  let qy = centerY - 16;
  for (const line of qLines) {
    ctx.fillText(line, width / 2, qy);
    qy += qLead;
  }

  if (conclusion) {
    const cSize = isSocialBook ? 22 : 24;
    const cLead = Math.round(cSize * 1.54);
    ctx.fillStyle = palette.muted;
    ctx.font = `400 ${cSize}px ${PDF_BODY_FONT}`;
    const cLines = wrapCanvasText(ctx, conclusion, innerW - 96, 4);
    let cy = qy + 34;
    for (const line of cLines) {
      ctx.fillText(line, width / 2, cy);
      cy += cLead;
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
  pdfTheme: PdfTheme;
  layoutPreset: PdfLayoutPreset;
}): HTMLCanvasElement | null {
  const sheet = createArchivalSheetCanvas(
    params.paperSize,
    params.orientation,
    params.pdfTheme,
    params.layoutPreset
  );
  if (!sheet) return null;
  const { canvas, ctx, width, height, pad, innerW, isLandscape, isSocialBook, palette } = sheet;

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
    palette,
    leftTop: 'EDITION COLOPHON',
    rightTop: `PAGE ${String(params.pageNumber).padStart(2, '0')}`,
    footerMeta: params.footerMeta,
    pageNumber: params.pageNumber,
    totalPages: params.totalPages,
  });

  let cursorY = pad + 78;

  ctx.fillStyle = palette.accent;
  ctx.font = `600 14.5px ${PDF_MONO_FONT}`;
  ctx.fillText('PUBLIC APERTURE CONTEXT COLOPHON', pad, cursorY);
  cursorY += 42;

  const titleStr = toEditorialTitleCase(
    sanitizeEditorialCopy(pub.editionTitle || params.manifest.title || 'Untitled Monograph')
  );
  ctx.fillStyle = palette.ink;
  ctx.font = `italic 400 ${isSocialBook ? 38 : 44}px ${PDF_DISPLAY_FONT}`;
  const titleLines = wrapCanvasText(ctx, titleStr, innerW, 2);
  for (const line of titleLines) {
    ctx.fillText(line, pad, cursorY);
    cursorY += isSocialBook ? 44 : 50;
  }

  ctx.fillStyle = palette.muted;
  ctx.font = `500 14px ${PDF_MONO_FONT}`;
  const metaLine = [pub.editionLabel, pub.editionLineage, pub.publicationIdentity]
    .filter(Boolean)
    .join('  ·  ')
    .toUpperCase();
  ctx.fillText(metaLine.slice(0, isLandscape ? 96 : 70), pad, cursorY);
  cursorY += 22;

  ctx.strokeStyle = palette.rule;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(pad, cursorY);
  ctx.lineTo(width - pad, cursorY);
  ctx.stroke();
  cursorY += 28;

  // Public-Facing Account Card
  const accSize = isSocialBook ? 20 : 22;
  const accLead = Math.round(accSize * 1.48);
  ctx.font = `400 ${accSize}px ${PDF_BODY_FONT}`;
  const accountLines = wrapCanvasText(ctx, pub.publicAccount, innerW - 56, 4);
  const accountBoxH = 56 + accountLines.length * accLead + (pub.disclosedInquiryTitle ? 34 : 0);

  ctx.fillStyle = palette.bandBg;
  ctx.fillRect(pad, cursorY, innerW, accountBoxH);
  ctx.strokeStyle = palette.rule;
  ctx.lineWidth = 1.25;
  ctx.strokeRect(pad, cursorY, innerW, accountBoxH);

  let ay = cursorY + 30;
  ctx.fillStyle = palette.accent;
  ctx.font = `600 13.5px ${PDF_MONO_FONT}`;
  ctx.fillText('PUBLIC-FACING ACCOUNT', pad + 26, ay);
  ay += 32;

  ctx.fillStyle = palette.body;
  ctx.font = `400 ${accSize}px ${PDF_BODY_FONT}`;
  for (const line of accountLines) {
    ctx.fillText(line, pad + 26, ay);
    ay += accLead;
  }
  if (pub.disclosedInquiryTitle) {
    ay += 8;
    ctx.fillStyle = palette.muted;
    ctx.font = `500 13.5px ${PDF_MONO_FONT}`;
    ctx.fillText(
      `VALIDATED INQUIRY · ${pub.disclosedInquiryTitle.toUpperCase()}`.slice(0, 70),
      pad + 26,
      ay
    );
  }
  cursorY += accountBoxH + 24;

  // Production Provenance Table
  const rows = pub.productionRows || [];
  const rowH = isLandscape ? 42 : isSocialBook ? 44 : 50;
  const tableBoxH = 72 + rows.length * rowH;

  ctx.fillStyle = palette.bandBg;
  ctx.fillRect(pad, cursorY, innerW, tableBoxH);
  ctx.strokeStyle = palette.rule;
  ctx.lineWidth = 1.25;
  ctx.strokeRect(pad, cursorY, innerW, tableBoxH);

  let ty = cursorY + 30;
  ctx.fillStyle = palette.accent;
  ctx.font = `600 13.5px ${PDF_MONO_FONT}`;
  ctx.fillText('PRODUCTION PROVENANCE', pad + 26, ty);
  ty += 26;

  const colRecordW = isSocialBook ? 164 : 186;
  ctx.fillStyle = palette.muted;
  ctx.font = `600 12.5px ${PDF_MONO_FONT}`;
  ctx.fillText('RECORD', pad + 26, ty);
  ctx.fillText('CONTRIBUTION', pad + 26 + colRecordW, ty);
  ty += 12;

  ctx.strokeStyle = palette.rule;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad + 26, ty);
  ctx.lineTo(width - pad - 26, ty);
  ctx.stroke();

  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    const rowMidY = ty + rowH * 0.64;
    ctx.fillStyle = palette.accent;
    ctx.font = `600 13.5px ${PDF_MONO_FONT}`;
    ctx.fillText(row.record.toUpperCase(), pad + 26, rowMidY);

    ctx.fillStyle = palette.body;
    ctx.font = `400 19.5px ${PDF_BODY_FONT}`;
    const maxContribW = innerW - colRecordW - 56;
    const contribLines = wrapCanvasText(ctx, row.contribution, maxContribW, 1);
    ctx.fillText(contribLines[0] || '', pad + 26 + colRecordW, rowMidY);

    ty += rowH;
    if (i < rows.length - 1) {
      ctx.strokeStyle = palette.subtleRule;
      ctx.beginPath();
      ctx.moveTo(pad + 26, ty);
      ctx.lineTo(width - pad - 26, ty);
      ctx.stroke();
    }
  }
  cursorY += tableBoxH + 24;

  // Approved References List
  const approvedRefs = (pub.approvedReferences || []).slice(0, isLandscape || isSocialBook ? 3 : 6);
  if (approvedRefs.length > 0 && cursorY < height - pad - 120) {
    ctx.fillStyle = palette.accent;
    ctx.font = `600 13.5px ${PDF_MONO_FONT}`;
    ctx.fillText(`APPROVED ARCHIVAL REFERENCES (${approvedRefs.length})`, pad, cursorY);
    cursorY += 28;

    for (let i = 0; i < approvedRefs.length; i += 1) {
      if (cursorY > height - pad - 88) break;
      const ref = approvedRefs[i];
      ctx.fillStyle = palette.accent;
      ctx.font = `600 13.5px ${PDF_MONO_FONT}`;
      ctx.fillText(String(i + 1).padStart(2, '0'), pad, cursorY);

      ctx.fillStyle = palette.ink;
      ctx.font = `italic 400 20px ${PDF_BODY_FONT}`;
      const refLabel = `${ref.title}${ref.attribution ? ` — ${ref.attribution}` : ''}`;
      const refLines = wrapCanvasText(ctx, refLabel, innerW - 44, 1);
      ctx.fillText(refLines[0] || '', pad + 36, cursorY);
      cursorY += 28;
    }
  }

  // Public Aperture Seal
  const sealY = height - pad - 48;
  ctx.strokeStyle = palette.rule;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad, sealY - 22);
  ctx.lineTo(width - pad, sealY - 22);
  ctx.stroke();

  ctx.fillStyle = palette.muted;
  ctx.font = `500 12.5px ${PDF_MONO_FONT}`;
  ctx.fillText('PUBLIC APERTURE VERIFIED · PRIVATE WORKSPACE NOTES WITHHELD', pad, sealY);

  return canvas;
}

/**
 * Renders the complete current Zine into a clean, print-ready multi-page archival PDF Blob + File
 * (in Editorial Paper, Gallery Dark, or Warm Parchment, across A4 / US Letter or 4:5 Social Book)
 * along with per-page visual preview blobs for the PdfExportSheet.
 */
export async function buildZinePrintReadyPdf(params: {
  manifest: PublicationEditionManifest;
  zine?: ZineMetadata | null;
  paperSize?: PdfPaperSize;
  orientation?: PdfOrientation;
  pdfTheme?: PdfTheme;
  layoutPreset?: PdfLayoutPreset;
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
  const layoutPreset: PdfLayoutPreset =
    params.layoutPreset === 'social-book' ? 'social-book' : 'monograph';
  const orientation: PdfOrientation =
    layoutPreset === 'social-book'
      ? 'portrait'
      : params.orientation === 'landscape'
      ? 'landscape'
      : 'portrait';
  const pdfTheme: PdfTheme =
    params.pdfTheme === 'obsidian' || params.pdfTheme === 'parchment'
      ? params.pdfTheme
      : 'alabaster';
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
    const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.92);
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
        pdfTheme,
        layoutPreset,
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
        pdfTheme,
        layoutPreset,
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
        pdfTheme,
        layoutPreset,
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
          pdfTheme,
          layoutPreset,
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
          pdfTheme,
          layoutPreset,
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
        pdfTheme,
        layoutPreset,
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
        pdfTheme,
        layoutPreset,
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
        pdfTheme,
        layoutPreset,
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
        pdfTheme,
        layoutPreset,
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
        pdfTheme,
        layoutPreset,
      });
    }

    await pushCanvasPage(canvas, spec.pageNumber, spec.title, spec.sectionCode);
  }

  const watermarkSuffix = watermarkEnabled ? '_imprint' : '';
  const themeSuffix = pdfTheme !== 'alabaster' ? `_${pdfTheme}` : '';
  const layoutSuffix =
    layoutPreset === 'social-book' ? 'social_4x5' : `${paperSize}_${orientation}`;
  const filename = sanitizePdfFilename(
    `mimi_${slug}_${layoutSuffix}${themeSuffix}${watermarkSuffix}`
  );

  const compiled = compilePageImagesToPdfBlob(renderedImages, {
    title: sanitizeEditorialCopy(params.manifest.title || params.zine?.title || 'Mimi Archival Monograph'),
    author: authorHandle,
    subject: `${params.manifest.tone || 'Editorial'} Archival Monograph (${renderedImages.length} Pages)`,
    paperSize,
    orientation,
    layoutPreset,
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
    pdfTheme,
    layoutPreset: compiled.layoutPreset,
    watermarked: compiled.watermarked,
    pageSizeLabel: compiled.pageSizeLabel,
    byteSize: compiled.blob.size,
    pages: pagePreviews,
    title: params.manifest.title || params.zine?.title || 'Untitled Monograph',
    subtitle: `Print-Ready ${compiled.pageSizeLabel}${watermarkSubtitleNote} (${compiled.pageCount} Pages · ${formatByteSize(compiled.blob.size)})`,
    shareText: `${params.manifest.title} — ${compiled.pageSizeLabel} PDF (${compiled.pageCount} pages)${watermarkSubtitleNote}`,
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
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(new Event('mimi:pdf-export-sheet-open'));
    } catch {}
  }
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
  initialPdfTheme?: PdfTheme;
  initialLayoutPreset?: PdfLayoutPreset;
  initialWatermark?: boolean;
  expectedPageCount?: number;
  zine?: ZineMetadata | null;
  manifest?: PublicationEditionManifest | null;
  generatePdf: (config: PdfExportConfig) => Promise<PdfExportAsset>;
}): PdfDistributionOutcome {
  const paperSize: PdfPaperSize = params.initialPaperSize === 'letter' ? 'letter' : 'a4';
  const layoutPreset: PdfLayoutPreset =
    params.initialLayoutPreset === 'social-book' ? 'social-book' : 'monograph';
  const orientation: PdfOrientation =
    layoutPreset === 'social-book'
      ? 'portrait'
      : params.initialOrientation === 'landscape'
      ? 'landscape'
      : 'portrait';
  const pdfTheme: PdfTheme =
    params.initialPdfTheme === 'obsidian' || params.initialPdfTheme === 'parchment'
      ? params.initialPdfTheme
      : 'alabaster';
  const watermark = Boolean(params.initialWatermark);

  const request: PdfDistributionRequest = {
    id: `pdf_cfg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title: params.title,
    subtitle: params.subtitle,
    shareText: params.shareText,
    asset: null,
    paperSize,
    orientation,
    pdfTheme,
    layoutPreset,
    watermark,
    expectedPageCount: params.expectedPageCount,
    zine: params.zine ?? null,
    manifest: params.manifest ?? null,
    generatePdf: params.generatePdf,
    createdAt: Date.now(),
  };

  openPdfExportSheet(request);

  return {
    ok: true,
    pageCount: params.expectedPageCount || 0,
    sheetOpened: true,
    message: 'Opened Interactive Monograph Print Dialogue.',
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
    zine?: ZineMetadata | null;
    manifest?: PublicationEditionManifest | null;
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
    pdfTheme: asset.pdfTheme || 'alabaster',
    layoutPreset: asset.layoutPreset || 'monograph',
    watermark: Boolean(asset.watermarked),
    expectedPageCount: asset.pageCount,
    zine: options?.zine ?? null,
    manifest: options?.manifest ?? null,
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

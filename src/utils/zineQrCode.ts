import QRCode from 'qrcode';
import type { ZineMetadata } from '../types';
import { buildZineSlug, getZinePublication } from '../services/localArchive';

export type QrPrintLayout = 'single' | 'quad' | 'stickers';
export type QrPaperSize = 'letter' | 'a4';
export type QrPrintFinish = 'archival' | 'stark' | 'inverted';
export type QrErrorCorrectionLevel = 'M' | 'Q' | 'H';

export interface PrintableQrZineInput {
  id: string;
  title: string;
  slug?: string;
  subtitle?: string;
  authorHandle?: string;
  issueLabel?: string;
  visibility?: string;
  isPublic?: boolean;
  publishedUrl?: string;
}

export interface PrintableQrSpec {
  url: string;
  displayUrl: string;
  slug: string;
  title: string;
  subtitle?: string;
  authorHandle?: string;
  issueLabel?: string;
  layout: QrPrintLayout;
  paperSize: QrPaperSize;
  finish: QrPrintFinish;
  errorCorrectionLevel: QrErrorCorrectionLevel;
  includeCaption: boolean;
  includeCropMarks: boolean;
}

export interface QrMatrixResult {
  size: number;
  modules: boolean[][];
  version: number;
}

export const QR_FINISH_PALETTES: Record<
  QrPrintFinish,
  {
    label: string;
    description: string;
    bgHex: string;
    cardBgHex: string;
    inkHex: string;
    mutedHex: string;
    borderHex: string;
    accentHex: string;
  }
> = {
  stark: {
    label: 'Stark White',
    description: 'Pure black on bright white for maximum scanner contrast',
    bgHex: '#FFFFFF',
    cardBgHex: '#FFFFFF',
    inkHex: '#0A0A0A',
    mutedHex: '#57534E',
    borderHex: '#D6D3D1',
    accentHex: '#0D7A53',
  },
  archival: {
    label: 'Archival Paper',
    description: 'Deep charcoal ink on warm gallery alabaster stock',
    bgHex: '#FAF8F5',
    cardBgHex: '#FAF8F5',
    inkHex: '#141413',
    mutedHex: '#6E6A63',
    borderHex: '#D8D3CA',
    accentHex: '#0D7A53',
  },
  inverted: {
    label: 'Charcoal Plate',
    description: 'Bright white QR modules on matte obsidian card',
    bgHex: '#141413',
    cardBgHex: '#141413',
    inkHex: '#FAF8F5',
    mutedHex: '#A8A29E',
    borderHex: '#33312E',
    accentHex: '#34D399',
  },
};

export function escapeXmlHtml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizePublicSlug(rawSlug: string | undefined, title: string, id: string): string {
  const cleaned = String(rawSlug || '')
    .trim()
    .replace(/^\/+/, '')
    .replace(/^z\//i, '')
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
  if (cleaned.length >= 2) return cleaned.slice(0, 96);
  return buildZineSlug(title || 'untitled-zine', id || 'issue-01');
}

export function extractPrintableQrZineInput(
  zine: ZineMetadata,
  overrides?: {
    publishedUrl?: string;
    slug?: string;
    authorHandle?: string;
    issueLabel?: string;
  }
): PrintableQrZineInput {
  const existingPub =
    typeof window !== 'undefined' && zine.id ? getZinePublication(zine.id) : null;
  const issueNumeral = zine.content?.coverComposite?.issueNumeral;
  const issueLabel =
    overrides?.issueLabel ||
    (issueNumeral ? `NO. ${issueNumeral}` : `EDITION ${zine.revisionNumber || 1}`);

  return {
    id: zine.id,
    title: zine.title || 'Untitled Zine',
    slug: overrides?.slug || existingPub?.slug || zine.slug,
    subtitle: zine.subtitle || zine.content?.oracular_mirror || zine.abstract,
    authorHandle: overrides?.authorHandle || zine.userHandle || undefined,
    issueLabel,
    visibility: existingPub?.visibility || zine.visibility,
    isPublic: Boolean(
      zine.isPublic ||
        existingPub?.visibility === 'public' ||
        zine.visibility === 'public'
    ),
    publishedUrl: overrides?.publishedUrl,
  };
}

/**
 * Resolves the canonical public `/z/{slug}` URL for a zine, guaranteeing an
 * explicit `http://` or `https://` scheme suitable for physical QR printing.
 */
export function resolvePrintableZinePublicUrl(
  zine: PrintableQrZineInput,
  options: { origin?: string; publishedUrl?: string } = {}
): { url: string; displayUrl: string; slug: string } {
  const slug = sanitizePublicSlug(zine.slug, zine.title, zine.id);
  const explicit = (options.publishedUrl || zine.publishedUrl || '').trim();

  let resolvedUrl = '';
  if (explicit && /^https?:\/\//i.test(explicit)) {
    try {
      const parsed = new URL(explicit);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        resolvedUrl = parsed.toString();
      }
    } catch {
      // Fall back to canonical origin + /z/{slug}
    }
  }

  if (!resolvedUrl) {
    const rawOrigin =
      options.origin ||
      (typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://www.mimi.you');
    const origin = rawOrigin.replace(/\/+$/, '');
    resolvedUrl = `${origin}/z/${encodeURIComponent(slug)}`;
  }

  const displayUrl = resolvedUrl
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '');

  return {
    url: resolvedUrl,
    displayUrl,
    slug,
  };
}

/**
 * Generates a standards-compliant ISO/IEC 18004 QR code module matrix.
 */
export function generateZineQrMatrix(
  url: string,
  errorCorrectionLevel: QrErrorCorrectionLevel = 'H'
): QrMatrixResult {
  const qr = QRCode.create(url, { errorCorrectionLevel });
  const size = qr.modules.size;
  const modules: boolean[][] = Array.from({ length: size }, (_, row) =>
    Array.from({ length: size }, (_, col) => Boolean(qr.modules.get(row, col)))
  );
  return {
    size,
    modules,
    version: qr.version,
  };
}

/**
 * Builds a pure vector SVG for the QR code (crisp at any physical print DPI).
 * Optionally wraps the code inside an editorial gallery placard frame.
 */
export function buildZineQrSvgString(
  url: string,
  options: {
    errorCorrectionLevel?: QrErrorCorrectionLevel;
    finish?: QrPrintFinish;
    quietZoneModules?: number;
    includeFrame?: boolean;
    title?: string;
    subtitle?: string;
    authorHandle?: string;
    issueLabel?: string;
    displayUrl?: string;
  } = {}
): string {
  const ecc = options.errorCorrectionLevel || 'H';
  const finish = options.finish || 'stark';
  const palette = QR_FINISH_PALETTES[finish];
  const quiet = Math.max(2, options.quietZoneModules ?? 4);
  const { size, modules } = generateZineQrMatrix(url, ecc);
  const totalModules = size + quiet * 2;

  // Compact SVG path: draw all dark modules in a single crisp vector <path>
  const pathParts: string[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (modules[r][c]) {
        const x = c + quiet;
        const y = r + quiet;
        pathParts.push(`M${x},${y}h1v1h-1z`);
      }
    }
  }
  const modulesPath = pathParts.join('');

  if (!options.includeFrame) {
    return [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalModules} ${totalModules}" shape-rendering="crispEdges" role="img" aria-label="${escapeXmlHtml(`QR code for ${options.title || url}`)}">`,
      `<rect width="${totalModules}" height="${totalModules}" fill="${palette.bgHex}"/>`,
      `<path d="${modulesPath}" fill="${palette.inkHex}"/>`,
      `</svg>`,
    ].join('');
  }

  // Editorial museum placard SVG (1000 x 1300 viewBox)
  const cardW = 1000;
  const cardH = 1300;
  const qrBoxSize = 680;
  const qrX = (cardW - qrBoxSize) / 2;
  const qrY = 230;
  const scale = qrBoxSize / totalModules;
  const safeTitle = escapeXmlHtml((options.title || 'Untitled Zine').slice(0, 68));
  const safeMeta = escapeXmlHtml(
    [
      options.issueLabel ? options.issueLabel.trim() : '',
      options.authorHandle ? `@${options.authorHandle.replace(/^@/, '')}` : '',
      'Mimi::you',
    ]
      .filter(Boolean)
      .join('  ·  ')
  );
  const safeDisplayUrl = escapeXmlHtml(
    (options.displayUrl || url.replace(/^https?:\/\//i, '')).slice(0, 74)
  );

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${cardW} ${cardH}" role="img" aria-label="${escapeXmlHtml(`Printable QR placard for ${options.title || url}`)}">`,
    `<rect width="${cardW}" height="${cardH}" fill="${palette.cardBgHex}"/>`,
    `<rect x="44" y="44" width="${cardW - 88}" height="${cardH - 88}" fill="none" stroke="${palette.borderHex}" stroke-width="2"/>`,
    `<text x="${cardW / 2}" y="122" text-anchor="middle" fill="${palette.mutedHex}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="22" letter-spacing="4">${safeMeta}</text>`,
    `<text x="${cardW / 2}" y="182" text-anchor="middle" fill="${palette.inkHex}" font-family="Georgia, 'Times New Roman', serif" font-size="40" font-weight="500">${safeTitle}</text>`,
    `<rect x="${qrX}" y="${qrY}" width="${qrBoxSize}" height="${qrBoxSize}" fill="${palette.bgHex}" stroke="${palette.borderHex}" stroke-width="1.5"/>`,
    `<g transform="translate(${qrX}, ${qrY}) scale(${scale.toFixed(6)})" shape-rendering="crispEdges">`,
    `<path d="${modulesPath}" fill="${palette.inkHex}"/>`,
    `</g>`,
    `<line x1="160" y1="986" x2="840" y2="986" stroke="${palette.borderHex}" stroke-width="1.5"/>`,
    `<text x="${cardW / 2}" y="1052" text-anchor="middle" fill="${palette.inkHex}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="22" letter-spacing="3">SCAN TO READ PUBLIC EDITION</text>`,
    `<text x="${cardW / 2}" y="1108" text-anchor="middle" fill="${palette.mutedHex}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="21">${safeDisplayUrl}</text>`,
    `</svg>`,
  ].join('');
}

/**
 * Renders a high-resolution (1800px wide) 300-DPI-ready PNG placard via Canvas.
 */
export async function renderZineQrCardPngDataUrl(
  spec: Pick<
    PrintableQrSpec,
    | 'url'
    | 'displayUrl'
    | 'title'
    | 'authorHandle'
    | 'issueLabel'
    | 'finish'
    | 'errorCorrectionLevel'
    | 'includeCaption'
    | 'includeCropMarks'
  >
): Promise<string> {
  if (typeof document === 'undefined') {
    throw new Error('PNG rendering requires a browser canvas context.');
  }

  const palette = QR_FINISH_PALETTES[spec.finish];
  const { size, modules } = generateZineQrMatrix(spec.url, spec.errorCorrectionLevel);
  const quiet = 4;
  const totalModules = size + quiet * 2;

  const width = 1800;
  const height = spec.includeCaption ? 2280 : 1800;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to acquire 2D canvas context for QR code export.');
  }

  // Background
  ctx.fillStyle = palette.cardBgHex;
  ctx.fillRect(0, 0, width, height);

  // Subtle archival frame border
  const margin = 88;
  ctx.strokeStyle = palette.borderHex;
  ctx.lineWidth = 3;
  ctx.strokeRect(margin, margin, width - margin * 2, height - margin * 2);

  // Optional corner crop marks
  if (spec.includeCropMarks) {
    ctx.strokeStyle = palette.mutedHex;
    ctx.lineWidth = 2;
    const mark = 34;
    const offset = 28;
    const corners: Array<[number, number, number, number]> = [
      [offset, offset, 1, 1],
      [width - offset, offset, -1, 1],
      [offset, height - offset, 1, -1],
      [width - offset, height - offset, -1, -1],
    ];
    for (const [cx, cy, dx, dy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx, cy + dy * mark);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + dx * mark, cy);
      ctx.stroke();
    }
  }

  const qrAreaSize = spec.includeCaption ? 1240 : 1440;
  const qrOriginX = Math.round((width - qrAreaSize) / 2);
  const qrOriginY = spec.includeCaption ? 420 : Math.round((height - qrAreaSize) / 2);

  if (spec.includeCaption) {
    const metaLine = [
      spec.issueLabel || '',
      spec.authorHandle ? `@${spec.authorHandle.replace(/^@/, '')}` : '',
      'Mimi::you',
    ]
      .filter(Boolean)
      .join('  ·  ');

    ctx.fillStyle = palette.mutedHex;
    ctx.font = '500 34px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(metaLine.toUpperCase(), width / 2, 206);

    ctx.fillStyle = palette.inkHex;
    ctx.font = "500 66px Georgia, 'Times New Roman', serif";
    const trimmedTitle =
      spec.title.length > 40 ? `${spec.title.slice(0, 39).trimEnd()}…` : spec.title;
    ctx.fillText(trimmedTitle, width / 2, 314);
  }

  // Crisp integer-snapped QR module rendering
  ctx.fillStyle = palette.bgHex;
  ctx.fillRect(qrOriginX, qrOriginY, qrAreaSize, qrAreaSize);

  const cellPx = Math.floor(qrAreaSize / totalModules);
  const actualQrPx = cellPx * totalModules;
  const innerOffsetX = qrOriginX + Math.floor((qrAreaSize - actualQrPx) / 2);
  const innerOffsetY = qrOriginY + Math.floor((qrAreaSize - actualQrPx) / 2);

  ctx.fillStyle = palette.inkHex;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (modules[r][c]) {
        ctx.fillRect(
          innerOffsetX + (c + quiet) * cellPx,
          innerOffsetY + (r + quiet) * cellPx,
          cellPx,
          cellPx
        );
      }
    }
  }

  if (spec.includeCaption) {
    ctx.strokeStyle = palette.borderHex;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(280, 1785);
    ctx.lineTo(width - 280, 1785);
    ctx.stroke();

    ctx.fillStyle = palette.inkHex;
    ctx.font = '600 34px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SCAN TO OPEN PUBLIC EDITION', width / 2, 1890);

    ctx.fillStyle = palette.mutedHex;
    ctx.font = '400 32px ui-monospace, SFMono-Regular, Menlo, monospace';
    const trimmedUrl =
      spec.displayUrl.length > 54
        ? `${spec.displayUrl.slice(0, 53)}…`
        : spec.displayUrl;
    ctx.fillText(trimmedUrl, width / 2, 1968);
  }

  return canvas.toDataURL('image/png');
}

/**
 * Builds a complete, print-calibrated standalone HTML sheet containing crisp
 * vector SVG QR codes arranged in Single Placard, 4-Up Cards, or 9-Up Labels.
 */
export function buildPrintableQrSheetHtml(spec: PrintableQrSpec): string {
  const palette = QR_FINISH_PALETTES[spec.finish];
  const qrSvg = buildZineQrSvgString(spec.url, {
    errorCorrectionLevel: spec.errorCorrectionLevel,
    finish: spec.finish,
    quietZoneModules: 4,
    includeFrame: false,
    title: spec.title,
  });

  const pageCssSize = spec.paperSize === 'a4' ? '210mm 297mm' : '8.5in 11in';
  const cardCount = spec.layout === 'stickers' ? 9 : spec.layout === 'quad' ? 4 : 1;
  const metaText = [
    spec.issueLabel || '',
    spec.authorHandle ? `@${spec.authorHandle.replace(/^@/, '')}` : '',
    'Mimi::you',
  ]
    .filter(Boolean)
    .join(' · ');

  const safeTitle = escapeXmlHtml(spec.title || 'Untitled Zine');
  const safeMeta = escapeXmlHtml(metaText);
  const safeDisplayUrl = escapeXmlHtml(spec.displayUrl);

  const cropMarksHtml = spec.includeCropMarks
    ? `<span class="crop tl" aria-hidden="true"></span><span class="crop tr" aria-hidden="true"></span><span class="crop bl" aria-hidden="true"></span><span class="crop br" aria-hidden="true"></span>`
    : '';

  const singleCardHtml = `
    <article class="qr-card layout-${spec.layout}">
      ${cropMarksHtml}
      ${
        spec.includeCaption
          ? `<header class="card-head">
              <div class="card-meta">${safeMeta}</div>
              <h1 class="card-title">${safeTitle}</h1>
            </header>`
          : ''
      }
      <div class="qr-frame">${qrSvg}</div>
      ${
        spec.includeCaption
          ? `<footer class="card-foot">
              <div class="scan-cue">Scan to read public edition</div>
              <div class="card-url">${safeDisplayUrl}</div>
            </footer>`
          : ''
      }
    </article>
  `;

  const cardsHtml = Array.from({ length: cardCount }, () => singleCardHtml).join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Printable QR Code — ${safeTitle}</title>
  <style>
    @page {
      size: ${pageCssSize} portrait;
      margin: ${spec.layout === 'single' ? '14mm' : '10mm'};
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #FFFFFF;
      color: ${palette.inkHex};
      font-family: Georgia, 'Times New Roman', serif;
    }
    .sheet {
      width: 100%;
      min-height: 100vh;
      display: grid;
      align-content: center;
      justify-items: center;
      padding: 12px;
    }
    .sheet.grid-single {
      grid-template-columns: 1fr;
    }
    .sheet.grid-quad {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12mm;
    }
    .sheet.grid-stickers {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 6mm;
    }
    .qr-card {
      position: relative;
      width: 100%;
      background: ${palette.cardBgHex};
      color: ${palette.inkHex};
      border: 1px solid ${palette.borderHex};
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .qr-card.layout-single {
      max-width: 145mm;
      padding: 16mm 14mm;
      gap: 10mm;
    }
    .qr-card.layout-quad {
      padding: 8mm 7mm;
      gap: 5mm;
    }
    .qr-card.layout-stickers {
      padding: 4.5mm 4mm;
      gap: 2.5mm;
    }
    .card-head {
      width: 100%;
    }
    .card-meta {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      color: ${palette.mutedHex};
      text-transform: uppercase;
      letter-spacing: 0.16em;
      font-size: 9px;
      margin-bottom: 6px;
    }
    .layout-stickers .card-meta {
      font-size: 6.5px;
      margin-bottom: 2px;
      letter-spacing: 0.12em;
    }
    .card-title {
      margin: 0;
      font-weight: 500;
      line-height: 1.2;
      color: ${palette.inkHex};
      font-size: 24px;
      word-break: break-word;
    }
    .layout-quad .card-title {
      font-size: 15px;
    }
    .layout-stickers .card-title {
      font-size: 10px;
      display: -webkit-box;
      -webkit-line-clamp: 1;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .qr-frame {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .qr-frame svg {
      display: block;
      width: 100%;
      height: auto;
      border: 1px solid ${palette.borderHex};
    }
    .layout-single .qr-frame svg {
      max-width: 96mm;
    }
    .layout-quad .qr-frame svg {
      max-width: 54mm;
    }
    .layout-stickers .qr-frame svg {
      max-width: 38mm;
    }
    .card-foot {
      width: 100%;
      border-top: 1px solid ${palette.borderHex};
      padding-top: 8px;
    }
    .layout-stickers .card-foot {
      padding-top: 4px;
    }
    .scan-cue {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      text-transform: uppercase;
      letter-spacing: 0.16em;
      font-size: 9px;
      font-weight: 600;
      color: ${palette.inkHex};
      margin-bottom: 4px;
    }
    .layout-stickers .scan-cue {
      font-size: 6.5px;
      margin-bottom: 2px;
    }
    .card-url {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 9.5px;
      color: ${palette.mutedHex};
      word-break: break-all;
    }
    .layout-quad .card-url {
      font-size: 8px;
    }
    .layout-stickers .card-url {
      font-size: 6.5px;
    }
    .crop {
      position: absolute;
      width: 8px;
      height: 8px;
      border-color: ${palette.mutedHex};
      border-style: solid;
      border-width: 0;
      pointer-events: none;
    }
    .crop.tl { top: -5px; left: -5px; border-top-width: 1px; border-left-width: 1px; }
    .crop.tr { top: -5px; right: -5px; border-top-width: 1px; border-right-width: 1px; }
    .crop.bl { bottom: -5px; left: -5px; border-bottom-width: 1px; border-left-width: 1px; }
    .crop.br { bottom: -5px; right: -5px; border-bottom-width: 1px; border-right-width: 1px; }
    @media print {
      .sheet {
        min-height: auto;
        padding: 0;
      }
    }
  </style>
</head>
<body>
  <main class="sheet grid-${spec.layout}">
    ${cardsHtml}
  </main>
</body>
</html>`;
}

/**
 * Triggers a clean browser print dialog for the QR sheet using a hidden
 * same-origin iframe (avoids `window.open` popups blocked inside iframes).
 */
export function printZineQrSheet(spec: PrintableQrSpec): boolean {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return false;
  }

  try {
    const html = buildPrintableQrSheetHtml(spec);
    const iframe = document.createElement('iframe');
    iframe.setAttribute('aria-hidden', 'true');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.style.visibility = 'hidden';

    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      window.setTimeout(() => {
        if (iframe.parentNode) {
          iframe.parentNode.removeChild(iframe);
        }
      }, 1000);
    };

    iframe.onload = () => {
      try {
        const win = iframe.contentWindow;
        if (!win) {
          cleanup();
          return;
        }
        win.onafterprint = cleanup;
        win.focus();
        win.print();
        window.setTimeout(cleanup, 15000);
      } catch {
        cleanup();
      }
    };

    iframe.srcdoc = html;
    document.body.appendChild(iframe);
    return true;
  } catch {
    return false;
  }
}

export function downloadTextAsset(filename: string, content: string, mimeType: string): void {
  if (typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadDataUrlAsset(filename: string, dataUrl: string): void {
  if (typeof document === 'undefined') return;
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

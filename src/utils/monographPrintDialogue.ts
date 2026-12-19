// jszip is loaded dynamically on demand when exporting a monograph print package
import type { PublicationEditionManifest, ZineMetadata } from '../types';
import {
  escapeExportHtml,
  normalizeExportSlug,
  resolveExportPlatesWithImages,
} from './exportRenderer';
import { sanitizeZineProvenanceAndCitations } from './zineResearchIntelligence';
import { normalizeEditorialSentenceCase, toEditorialTitleCase } from './zineLogic';
import {
  formatArchivalPageFooter,
  sanitizeEditorialCopy,
} from './zineReaderHelpers';

export type MonographPaperSize = 'a4' | 'letter' | 'booklet';
export type MonographOrientation = 'portrait' | 'landscape';
export type MonographMarginPreset = 'compact' | 'editorial' | 'generous';
export type MonographTitleTransform = 'title' | 'uppercase';

export interface MonographFontPairing {
  id: string;
  label: string;
  summary: string;
  displayFont: string;
  bodyFont: string;
  monoFont: string;
  googleFontsUrl: string;
}

export interface MonographColorPalette {
  id: string;
  label: string;
  paperHex: string;
  surfaceHex: string;
  inkHex: string;
  bodyHex: string;
  mutedHex: string;
  accentHex: string;
  ruleHex: string;
}

export interface EditableMonographPlate {
  id: string;
  plateCode: string;
  headline: string;
  subhead: string;
  bodyCopy: string;
  imageUrl: string | null;
  included: boolean;
}

export interface EditableMonographDocument {
  title: string;
  subtitle: string;
  pullQuote: string;
  thesis: string;
  authorHandle: string;
  provenanceCode: string;
  issuedDate: string;
  slug: string;
  coverImageUrl: string | null;
  provocation: string;
  plates: EditableMonographPlate[];
}

export interface MonographPrintStyleConfig {
  paperSize: MonographPaperSize;
  orientation: MonographOrientation;
  marginPreset: MonographMarginPreset;
  fontPairingId: string;
  paletteId: string;
  paperHex: string;
  inkHex: string;
  accentHex: string;
  typeScale: number; // 0.9 - 1.2
  lineHeight: number; // 1.45 - 1.9
  titleTransform: MonographTitleTransform;
  includeCover: boolean;
  includeThesisSpread: boolean;
  includePlateCommentary: boolean;
  includeColophonFooter: boolean;
  watermark: boolean;
}

export const MONOGRAPH_FONT_PAIRINGS: MonographFontPairing[] = [
  {
    id: 'archival_editorial',
    label: 'Archival Editorial',
    summary: 'Cormorant Garamond · Source Serif 4 · JetBrains Mono',
    displayFont: "'Cormorant Garamond', Georgia, serif",
    bodyFont: "'Source Serif 4', Georgia, serif",
    monoFont: "'JetBrains Mono', ui-monospace, monospace",
    googleFontsUrl:
      'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500&family=JetBrains+Mono:wght@400;500;600&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,500;0,8..60,600;1,8..60,400&display=swap',
  },
  {
    id: 'print_house_modern',
    label: 'Print-House Modern',
    summary: 'Playfair Display · Plus Jakarta Sans · Space Mono',
    displayFont: "'Playfair Display', Georgia, serif",
    bodyFont: "'Plus Jakarta Sans', system-ui, sans-serif",
    monoFont: "'Space Mono', ui-monospace, monospace",
    googleFontsUrl:
      'https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,500;0,600;1,400;1,500&family=Plus+Jakarta+Sans:wght@400;500;600&family=Space+Mono:wght@400;700&display=swap',
  },
  {
    id: 'gallery_monograph',
    label: 'Gallery Monograph',
    summary: 'Fraunces · Lora · IBM Plex Mono',
    displayFont: "'Fraunces', Georgia, serif",
    bodyFont: "'Lora', Georgia, serif",
    monoFont: "'IBM Plex Mono', ui-monospace, monospace",
    googleFontsUrl:
      'https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,500;1,9..144,400&family=IBM+Plex+Mono:wght@400;500;600&family=Lora:ital,wght@0,400;0,500;1,400&display=swap',
  },
  {
    id: 'swiss_broadsheet',
    label: 'Swiss Broadsheet',
    summary: 'DM Sans · DM Sans · JetBrains Mono',
    displayFont: "'DM Sans', system-ui, sans-serif",
    bodyFont: "'DM Sans', system-ui, sans-serif",
    monoFont: "'JetBrains Mono', ui-monospace, monospace",
    googleFontsUrl:
      'https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,400&family=JetBrains+Mono:wght@400;500;600&display=swap',
  },
  {
    id: 'architectural_folio',
    label: 'Architectural Folio',
    summary: 'Bodoni Moda · Manrope · Space Mono',
    displayFont: "'Bodoni Moda', Georgia, serif",
    bodyFont: "'Manrope', system-ui, sans-serif",
    monoFont: "'Space Mono', ui-monospace, monospace",
    googleFontsUrl:
      'https://fonts.googleapis.com/css2?family=Bodoni+Moda:ital,opsz,wght@0,6..96,400;0,6..96,500;1,6..96,400&family=Manrope:wght@400;500;600&family=Space+Mono:wght@400;700&display=swap',
  },
];

export const MONOGRAPH_COLOR_PALETTES: MonographColorPalette[] = [
  {
    id: 'editorial_white',
    label: 'Editorial White',
    paperHex: '#FFFFFF',
    surfaceHex: '#F7F5F0',
    inkHex: '#141413',
    bodyHex: '#2A2927',
    mutedHex: '#6E6A63',
    accentHex: '#0D7A53',
    ruleHex: '#E4DFD7',
  },
  {
    id: 'archival_alabaster',
    label: 'Archival Alabaster',
    paperHex: '#FAF8F4',
    surfaceHex: '#F2EEE6',
    inkHex: '#181614',
    bodyHex: '#2E2B27',
    mutedHex: '#6D665E',
    accentHex: '#0D7A53',
    ruleHex: '#DDD6CA',
  },
  {
    id: 'warm_parchment',
    label: 'Warm Parchment',
    paperHex: '#F5EFE3',
    surfaceHex: '#ECE4D3',
    inkHex: '#231E18',
    bodyHex: '#3A3229',
    mutedHex: '#766A5B',
    accentHex: '#8A3B24',
    ruleHex: '#D8CCBA',
  },
  {
    id: 'gallery_slate',
    label: 'Gallery Slate',
    paperHex: '#F7F8FA',
    surfaceHex: '#ECEFF4',
    inkHex: '#111827',
    bodyHex: '#27303F',
    mutedHex: '#647084',
    accentHex: '#1E3A8A',
    ruleHex: '#D8DEE9',
  },
  {
    id: 'obsidian_folio',
    label: 'Obsidian Folio',
    paperHex: '#141312',
    surfaceHex: '#1E1D1B',
    inkHex: '#F7F4EE',
    bodyHex: '#DED9CF',
    mutedHex: '#9E988E',
    accentHex: '#34D399',
    ruleHex: '#2E2C28',
  },
];

export const DEFAULT_MONOGRAPH_PRINT_STYLE: MonographPrintStyleConfig = {
  paperSize: 'a4',
  orientation: 'portrait',
  marginPreset: 'editorial',
  fontPairingId: 'archival_editorial',
  paletteId: 'archival_alabaster',
  paperHex: '#FAF8F4',
  inkHex: '#181614',
  accentHex: '#0D7A53',
  typeScale: 1,
  lineHeight: 1.65,
  titleTransform: 'title',
  includeCover: true,
  includeThesisSpread: true,
  includePlateCommentary: true,
  includeColophonFooter: true,
  watermark: false,
};

function isDarkHex(hex: string): boolean {
  const clean = String(hex || '').replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return false;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b < 128;
}

export function extractEditableMonographDocument(
  manifest?: PublicationEditionManifest | null,
  zine?: ZineMetadata | null,
  fallbackTitle?: string
): EditableMonographDocument {
  const safeContent = zine?.content
    ? sanitizeZineProvenanceAndCitations(zine.content)
    : undefined;

  const title = toEditorialTitleCase(
    sanitizeEditorialCopy(
      manifest?.title || zine?.title || fallbackTitle || 'Untitled Monograph'
    )
  );
  const subtitle = sanitizeEditorialCopy(
    zine?.subtitle || manifest?.subtitle || safeContent?.archetype_identity || ''
  );
  const pullQuote = normalizeEditorialSentenceCase(
    sanitizeEditorialCopy(
      safeContent?.oracular_mirror || manifest?.conceptualThesis || subtitle || ''
    )
  );
  const thesis = normalizeEditorialSentenceCase(
    sanitizeEditorialCopy(
      safeContent?.expanded_reflection ||
        zine?.conceptualThesis ||
        zine?.abstract ||
        manifest?.abstract ||
        manifest?.description ||
        ''
    )
  );

  const authorHandle = (zine?.userHandle || manifest?.authorHandle || 'curator').replace(
    /^@+/,
    ''
  );
  const provenanceCode = (
    manifest?.provenanceCode ||
    safeContent?.tombstone?.accession_note ||
    `ED_${(zine?.id || manifest?.editionId || '001').slice(-6).toUpperCase()}`
  ).toUpperCase();
  const issuedDate = new Date(
    zine?.timestamp || manifest?.publishedAt || Date.now()
  ).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  const slug = normalizeExportSlug(
    manifest?.slug || zine?.slug || manifest?.title || zine?.title || fallbackTitle || 'monograph'
  );

  let plates: EditableMonographPlate[] = [];
  if (manifest) {
    const resolved = resolveExportPlatesWithImages(manifest, zine);
    plates = resolved.map((p, idx) => ({
      id: `plate_${idx}_${p.plateCode || idx}`,
      plateCode: p.plateCode || `PLATE ${String(idx + 1).padStart(2, '0')}`,
      headline: toEditorialTitleCase(
        sanitizeEditorialCopy(p.headline || `Plate ${String(idx + 1).padStart(2, '0')}`)
      ),
      subhead: sanitizeEditorialCopy(p.subhead || ''),
      bodyCopy: normalizeEditorialSentenceCase(sanitizeEditorialCopy(p.bodyCopy || '')),
      imageUrl: p.imageUrl || null,
      included: true,
    }));
  } else if (safeContent?.pages && safeContent.pages.length > 0) {
    plates = safeContent.pages.map((pg, idx) => ({
      id: pg.id || `plate_${idx + 1}`,
      plateCode: `PLATE ${String(pg.pageNumber || idx + 1).padStart(2, '0')}`,
      headline: toEditorialTitleCase(
        sanitizeEditorialCopy(pg.headline || `Plate ${String(idx + 1).padStart(2, '0')}`)
      ),
      subhead: sanitizeEditorialCopy(pg.subhead || ''),
      bodyCopy: normalizeEditorialSentenceCase(sanitizeEditorialCopy(pg.bodyCopy || '')),
      imageUrl: (pg as any).imageUrl || pg.originalMediaUrl || null,
      included: true,
    }));
  }

  const coverImageUrl =
    zine?.coverImageUrl ||
    safeContent?.coverMediaUrl ||
    manifest?.coverMediaUrl ||
    plates.find((p) => Boolean(p.imageUrl))?.imageUrl ||
    null;

  const provocation = sanitizeEditorialCopy(
    safeContent?.provocation ||
      safeContent?.conclusionPlate?.finalEditorialObservation ||
      ''
  );

  return {
    title,
    subtitle,
    pullQuote,
    thesis,
    authorHandle,
    provenanceCode,
    issuedDate,
    slug,
    coverImageUrl,
    provocation,
    plates,
  };
}

export function resolveMonographPageMetrics(config: MonographPrintStyleConfig): {
  pageCssSize: string;
  paperLabel: string;
  marginMm: number;
  sheetWidthPx: number;
  sheetMinHeightPx: number;
} {
  const marginMm =
    config.marginPreset === 'compact' ? 12 : config.marginPreset === 'generous' ? 24 : 18;

  if (config.paperSize === 'booklet') {
    const isLand = config.orientation === 'landscape';
    return {
      pageCssSize: isLand ? '8.5in 5.5in' : '5.5in 8.5in',
      paperLabel: isLand ? 'Zine Booklet · 8.5 × 5.5 in' : 'Zine Booklet · 5.5 × 8.5 in',
      marginMm: Math.min(marginMm, 16),
      sheetWidthPx: isLand ? 816 : 528,
      sheetMinHeightPx: isLand ? 528 : 816,
    };
  }
  if (config.paperSize === 'letter') {
    const isLand = config.orientation === 'landscape';
    return {
      pageCssSize: `letter ${config.orientation}`,
      paperLabel: isLand ? 'US Letter · Landscape' : 'US Letter · Portrait',
      marginMm,
      sheetWidthPx: isLand ? 1056 : 816,
      sheetMinHeightPx: isLand ? 816 : 1056,
    };
  }
  const isLand = config.orientation === 'landscape';
  return {
    pageCssSize: `A4 ${config.orientation}`,
    paperLabel: isLand ? 'A4 · Landscape' : 'A4 · Portrait',
    marginMm,
    sheetWidthPx: isLand ? 1122 : 794,
    sheetMinHeightPx: isLand ? 794 : 1122,
  };
}

export function countMonographPages(
  doc: EditableMonographDocument,
  config: MonographPrintStyleConfig
): number {
  let count = 0;
  if (config.includeCover) count += 1;
  if (config.includeThesisSpread && (doc.thesis || doc.pullQuote)) count += 1;
  count += doc.plates.filter((p) => p.included).length;
  if (doc.provocation) count += 1;
  return Math.max(1, count);
}

/**
 * Generates a 100% vector, print-calibrated, self-contained HTML Monograph document.
 * Every font, color, margin, and spacing token is driven by clean CSS custom properties
 * so the file prints directly to selectable-text vector PDF and remains editable anywhere.
 */
export function buildEditableMonographHtml(
  doc: EditableMonographDocument,
  config: MonographPrintStyleConfig
): string {
  const fontPairing =
    MONOGRAPH_FONT_PAIRINGS.find((f) => f.id === config.fontPairingId) ||
    MONOGRAPH_FONT_PAIRINGS[0];
  const palettePreset =
    MONOGRAPH_COLOR_PALETTES.find((p) => p.id === config.paletteId) ||
    MONOGRAPH_COLOR_PALETTES[1];

  const paperHex = config.paperHex || palettePreset.paperHex;
  const inkHex = config.inkHex || palettePreset.inkHex;
  const accentHex = config.accentHex || palettePreset.accentHex;
  const darkPaper = isDarkHex(paperHex);
  const surfaceHex = darkPaper
    ? 'rgba(255,255,255,0.045)'
    : palettePreset.paperHex.toLowerCase() === paperHex.toLowerCase()
      ? palettePreset.surfaceHex
      : 'rgba(20,20,19,0.035)';
  const bodyHex = darkPaper ? 'rgba(247,244,238,0.88)' : inkHex;
  const mutedHex = darkPaper ? 'rgba(247,244,238,0.58)' : 'rgba(24,22,20,0.58)';
  const ruleHex = darkPaper ? 'rgba(247,244,238,0.16)' : 'rgba(24,22,20,0.14)';

  const metrics = resolveMonographPageMetrics(config);
  const activePlates = doc.plates.filter((p) => p.included);
  const totalPages = countMonographPages(doc, config);
  const shortUrl = `mimi.you/z/${doc.slug}`;
  const footerMeta = {
    handle: doc.authorHandle,
    issueId: doc.provenanceCode,
    shortUrl,
  };

  const renderFooter = (pageNumber: number) => {
    if (!config.includeColophonFooter) return '';
    const line = formatArchivalPageFooter(footerMeta, pageNumber, totalPages);
    return `
      <footer class="sheet-footer">
        <span>${escapeExportHtml(line)}</span>
        ${config.watermark ? '<span class="imprint-stamp">MIMI::YOU ARCHIVAL IMPRINT</span>' : ''}
      </footer>`;
  };

  const pagesHtml: string[] = [];
  let pageCursor = 0;

  // Page 1: Cover Monograph Sheet
  if (config.includeCover) {
    pageCursor += 1;
    pagesHtml.push(`
    <section class="monograph-sheet sheet-cover" data-page="${pageCursor}">
      <header class="sheet-top">
        <div class="meta-row">
          <span>${escapeExportHtml(doc.provenanceCode)}</span>
          <span class="meta-rule"></span>
          <span>${escapeExportHtml(doc.issuedDate)}</span>
        </div>
        <h1 class="display-title">${escapeExportHtml(doc.title)}</h1>
        ${
          doc.subtitle
            ? `<p class="display-subtitle">${escapeExportHtml(doc.subtitle)}</p>`
            : ''
        }
      </header>

      ${
        doc.coverImageUrl
          ? `<figure class="cover-plate-frame">
              <img src="${escapeExportHtml(doc.coverImageUrl)}" alt="${escapeExportHtml(doc.title)}" />
            </figure>`
          : ''
      }

      ${
        doc.pullQuote
          ? `<blockquote class="cover-quote">&ldquo;${escapeExportHtml(doc.pullQuote)}&rdquo;</blockquote>`
          : ''
      }

      <div class="cover-colophon-row">
        <div>
          <span class="colophon-label">Edition</span>
          <span class="colophon-value">${escapeExportHtml(doc.provenanceCode)}</span>
        </div>
        <div>
          <span class="colophon-label">Curated By</span>
          <span class="colophon-value">@${escapeExportHtml(doc.authorHandle)}</span>
        </div>
        <div>
          <span class="colophon-label">Plates</span>
          <span class="colophon-value">${activePlates.length} Selected</span>
        </div>
      </div>

      ${renderFooter(pageCursor)}
    </section>`);
  }

  // Optional Page 2: Editorial Thesis & Synthesis Spread
  if (config.includeThesisSpread && (doc.thesis || doc.pullQuote)) {
    pageCursor += 1;
    pagesHtml.push(`
    <section class="monograph-sheet sheet-thesis" data-page="${pageCursor}">
      <header class="sheet-top">
        <div class="meta-row">
          <span>01 · Editorial Thesis</span>
          <span class="meta-rule"></span>
          <span>${escapeExportHtml(doc.title)}</span>
        </div>
        <h2 class="section-title">Thesis &amp; Curatorial Framing</h2>
      </header>

      ${
        doc.pullQuote
          ? `<blockquote class="editorial-pullquote">&ldquo;${escapeExportHtml(doc.pullQuote)}&rdquo;</blockquote>`
          : ''
      }

      ${
        doc.thesis
          ? `<div class="essay-column">
              ${doc.thesis
                .split(/\n{2,}/)
                .filter(Boolean)
                .map((para) => `<p class="body-prose">${escapeExportHtml(para)}</p>`)
                .join('')}
            </div>`
          : ''
      }

      ${renderFooter(pageCursor)}
    </section>`);
  }

  // Plate Pages
  activePlates.forEach((plate, index) => {
    pageCursor += 1;
    const plateIndexLabel = String(index + 1).padStart(2, '0');
    const isLandscape = config.orientation === 'landscape';
    const hasImage = Boolean(plate.imageUrl);
    const hasCommentary = Boolean(config.includePlateCommentary && plate.bodyCopy.trim());

    pagesHtml.push(`
    <section class="monograph-sheet sheet-plate ${isLandscape && hasImage && hasCommentary ? 'plate-split' : ''}" data-page="${pageCursor}">
      <header class="sheet-top">
        <div class="meta-row">
          <span>${escapeExportHtml(plate.plateCode || `PLATE ${plateIndexLabel}`)} · ${plateIndexLabel} OF ${String(activePlates.length).padStart(2, '0')}</span>
          <span class="meta-rule"></span>
          <span>${escapeExportHtml(plate.subhead || doc.title)}</span>
        </div>
        <h2 class="plate-title">${escapeExportHtml(plate.headline)}</h2>
      </header>

      <div class="plate-body-grid">
        ${
          hasImage
            ? `<figure class="plate-figure">
                <img src="${escapeExportHtml(plate.imageUrl!)}" alt="${escapeExportHtml(plate.headline)}" />
                <figcaption class="plate-caption">Fig. ${plateIndexLabel} — ${escapeExportHtml(plate.headline)}</figcaption>
              </figure>`
            : ''
        }
        ${
          hasCommentary
            ? `<div class="plate-commentary">
                ${plate.bodyCopy
                  .split(/\n{2,}/)
                  .filter(Boolean)
                  .map((para) => `<p class="body-prose">${escapeExportHtml(para)}</p>`)
                  .join('')}
              </div>`
            : ''
        }
      </div>

      ${renderFooter(pageCursor)}
    </section>`);
  });

  // Closing Provocation / Endpaper
  if (doc.provocation) {
    pageCursor += 1;
    pagesHtml.push(`
    <section class="monograph-sheet sheet-closing" data-page="${pageCursor}">
      <div class="closing-center">
        <div class="meta-row" style="justify-content:center; margin-bottom: 24px;">
          <span>Closing Note · ${escapeExportHtml(doc.provenanceCode)}</span>
        </div>
        <blockquote class="closing-quote">&ldquo;${escapeExportHtml(doc.provocation)}&rdquo;</blockquote>
        <div class="closing-credit">${escapeExportHtml(doc.title)} · @${escapeExportHtml(doc.authorHandle)} · ${escapeExportHtml(doc.issuedDate)}</div>
      </div>
      ${renderFooter(pageCursor)}
    </section>`);
  }

  const baseBodyPt = Number((11.5 * config.typeScale).toFixed(2));
  const titlePx = Math.round((config.paperSize === 'booklet' ? 32 : 44) * config.typeScale);
  const plateTitlePx = Math.round((config.paperSize === 'booklet' ? 22 : 28) * config.typeScale);
  const screenPadPx = Math.round(metrics.marginMm * 2.4);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeExportHtml(doc.title)} — Editable Monograph</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="${fontPairing.googleFontsUrl}" rel="stylesheet" />
  <style>
    /* Mimi::you Editable Monograph Design Tokens — Edit these variables directly anytime */
    :root {
      --paper: ${paperHex};
      --surface: ${surfaceHex};
      --ink: ${inkHex};
      --body: ${bodyHex};
      --muted: ${mutedHex};
      --accent: ${accentHex};
      --rule: ${ruleHex};
      --font-display: ${fontPairing.displayFont};
      --font-body: ${fontPairing.bodyFont};
      --font-mono: ${fontPairing.monoFont};
      --body-size: ${baseBodyPt}pt;
      --line-height: ${config.lineHeight};
      --title-size: ${titlePx}px;
      --plate-title-size: ${plateTitlePx}px;
      --title-transform: ${config.titleTransform === 'uppercase' ? 'uppercase' : 'none'};
    }

    @page {
      size: ${metrics.pageCssSize};
      margin: ${metrics.marginMm}mm;
    }

    *, *::before, *::after {
      box-sizing: border-box;
    }

    html, body {
      margin: 0;
      padding: 0;
      background: ${darkPaper ? '#0B0B0A' : '#E7E4DD'};
      color: var(--ink);
      font-family: var(--font-body);
      font-size: var(--body-size);
      line-height: var(--line-height);
      -webkit-font-smoothing: antialiased;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    .monograph-stack {
      padding: 28px 18px 48px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 28px;
    }

    .monograph-sheet {
      position: relative;
      width: 100%;
      max-width: ${metrics.sheetWidthPx}px;
      min-height: ${metrics.sheetMinHeightPx}px;
      padding: ${screenPadPx}px;
      background: var(--paper);
      color: var(--ink);
      border: 1px solid var(--rule);
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.14);
      display: flex;
      flex-direction: column;
      gap: 22px;
      break-after: page;
      page-break-after: always;
    }

    .monograph-sheet:last-of-type {
      break-after: auto;
      page-break-after: auto;
    }

    .sheet-top {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .meta-row {
      display: flex;
      align-items: center;
      gap: 12px;
      font-family: var(--font-mono);
      font-size: 9px;
      letter-spacing: 0.18em;
      text-transform: uppercase;
      color: var(--muted);
    }

    .meta-rule {
      flex: 1;
      height: 1px;
      background: var(--rule);
    }

    .display-title {
      margin: 4px 0 0;
      font-family: var(--font-display);
      font-size: var(--title-size);
      font-weight: 400;
      font-style: italic;
      line-height: 1.08;
      letter-spacing: -0.015em;
      text-transform: var(--title-transform);
      color: var(--ink);
      text-wrap: balance;
    }

    .display-subtitle {
      margin: 0;
      font-family: var(--font-mono);
      font-size: 10px;
      letter-spacing: 0.12em;
      color: var(--muted);
    }

    .section-title, .plate-title {
      margin: 0;
      font-family: var(--font-display);
      font-size: var(--plate-title-size);
      font-weight: 500;
      line-height: 1.18;
      text-transform: var(--title-transform);
      color: var(--ink);
      text-wrap: balance;
    }

    .cover-plate-frame {
      margin: 6px 0;
      padding: 10px;
      background: var(--surface);
      border: 1px solid var(--rule);
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      max-height: ${config.orientation === 'landscape' ? '340px' : '500px'};
    }

    .cover-plate-frame img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    .cover-quote, .editorial-pullquote {
      margin: 0;
      padding: 16px 0;
      border-top: 1px solid var(--rule);
      border-bottom: 1px solid var(--rule);
      font-family: var(--font-display);
      font-style: italic;
      font-size: calc(var(--body-size) * 1.48);
      line-height: 1.42;
      color: var(--ink);
    }

    .cover-colophon-row {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 16px;
      padding-top: 14px;
      border-top: 1px solid var(--rule);
    }

    .colophon-label {
      display: block;
      font-family: var(--font-mono);
      font-size: 8.5px;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: var(--accent);
      margin-bottom: 4px;
    }

    .colophon-value {
      display: block;
      font-family: var(--font-body);
      font-size: 11px;
      color: var(--body);
    }

    .essay-column {
      max-width: 66ch;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .body-prose {
      margin: 0;
      color: var(--body);
      font-family: var(--font-body);
      font-size: var(--body-size);
      line-height: var(--line-height);
    }

    .plate-body-grid {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 20px;
    }

    .plate-split .plate-body-grid {
      display: grid;
      grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
      gap: 28px;
      align-items: start;
    }

    .plate-figure {
      margin: 0;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .plate-figure img {
      width: 100%;
      max-height: ${config.orientation === 'landscape' ? '440px' : '540px'};
      object-fit: cover;
      display: block;
      border: 1px solid var(--rule);
      background: var(--surface);
    }

    .plate-caption {
      font-family: var(--font-display);
      font-style: italic;
      font-size: 11.5px;
      color: var(--muted);
    }

    .plate-commentary {
      display: flex;
      flex-direction: column;
      gap: 12px;
      max-width: 65ch;
    }

    .sheet-closing {
      justify-content: space-between;
    }

    .closing-center {
      margin: auto 0;
      text-align: center;
      padding: 40px 24px;
    }

    .closing-quote {
      margin: 0 auto 24px;
      max-width: 42ch;
      font-family: var(--font-display);
      font-style: italic;
      font-size: calc(var(--body-size) * 1.85);
      line-height: 1.35;
      color: var(--ink);
    }

    .closing-credit {
      font-family: var(--font-mono);
      font-size: 9.5px;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: var(--muted);
    }

    .sheet-footer {
      margin-top: auto;
      padding-top: 12px;
      border-top: 1px solid var(--rule);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      font-family: var(--font-mono);
      font-size: 8.5px;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: var(--muted);
    }

    .imprint-stamp {
      color: var(--accent);
      font-weight: 600;
    }

    @media print {
      html, body {
        background: var(--paper) !important;
      }
      .monograph-stack {
        padding: 0;
        gap: 0;
        display: block;
      }
      .monograph-sheet {
        max-width: none;
        width: 100%;
        min-height: calc(100vh - 2mm);
        margin: 0;
        padding: 0;
        border: none;
        box-shadow: none;
        background: var(--paper) !important;
      }
    }
  </style>
</head>
<body>
  <main class="monograph-stack">
    ${pagesHtml.join('\n')}
  </main>
</body>
</html>`;
}

/**
 * Loads the vector HTML monograph into a hidden same-origin iframe, waits for ALL
 * Google Fonts (`document.fonts.ready`) and images to finish loading, and triggers
 * the native browser Print / Save-as-PDF dialogue with true selectable typography.
 */
export async function printMonographHtmlWithFonts(html: string): Promise<boolean> {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return false;
  }

  return new Promise<boolean>((resolve) => {
    try {
      const existing = document.getElementById('mimi-monograph-print-frame');
      if (existing) existing.remove();

      const iframe = document.createElement('iframe');
      iframe.id = 'mimi-monograph-print-frame';
      iframe.setAttribute('aria-hidden', 'true');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      iframe.style.visibility = 'hidden';

      let triggered = false;
      const runPrint = async () => {
        if (triggered) return;
        triggered = true;
        try {
          const doc = iframe.contentDocument;
          const win = iframe.contentWindow;
          if (!doc || !win) {
            resolve(false);
            return;
          }

          // Wait for Google Fonts to finish loading (max 3.5s)
          const fontsReady =
            doc.fonts && typeof doc.fonts.ready?.then === 'function'
              ? doc.fonts.ready.catch(() => {})
              : Promise.resolve();

          // Wait for all plate images to decode (max 3.5s)
          const imgs = Array.from(doc.querySelectorAll('img'));
          const imgsReady = Promise.all(
            imgs.map(
              (img) =>
                new Promise<void>((res) => {
                  if (img.complete) {
                    res();
                    return;
                  }
                  img.addEventListener('load', () => res(), { once: true });
                  img.addEventListener('error', () => res(), { once: true });
                })
            )
          );

          await Promise.race([
            Promise.all([fontsReady, imgsReady]),
            new Promise<void>((res) => window.setTimeout(res, 3500)),
          ]);

          win.focus();
          win.print();
          resolve(true);
        } catch {
          resolve(false);
        }
      };

      iframe.onload = () => {
        void runPrint();
      };
      iframe.srcdoc = html;
      document.body.appendChild(iframe);
    } catch {
      resolve(false);
    }
  });
}

export function buildEditableManuscriptMarkdown(
  doc: EditableMonographDocument,
  config: MonographPrintStyleConfig
): string {
  const fontPairing =
    MONOGRAPH_FONT_PAIRINGS.find((f) => f.id === config.fontPairingId) ||
    MONOGRAPH_FONT_PAIRINGS[0];
  const lines: string[] = [
    `# ${doc.title}`,
    ...(doc.subtitle ? [`*${doc.subtitle}*`] : []),
    ``,
    `- Edition: ${doc.provenanceCode}`,
    `- Author: @${doc.authorHandle}`,
    `- Date: ${doc.issuedDate}`,
    `- Typography: ${fontPairing.label} (${fontPairing.summary})`,
    `- Paper / Ink / Accent: ${config.paperHex} / ${config.inkHex} / ${config.accentHex}`,
    ``,
    `---`,
    ``,
  ];

  if (doc.pullQuote) {
    lines.push(`> “${doc.pullQuote}”`, ``);
  }
  if (doc.thesis) {
    lines.push(`## Thesis`, ``, doc.thesis, ``, `---`, ``);
  }

  doc.plates
    .filter((p) => p.included)
    .forEach((plate, idx) => {
      lines.push(`## ${plate.plateCode || `Plate ${idx + 1}`}: ${plate.headline}`, ``);
      if (plate.subhead) lines.push(`*${plate.subhead}*`, ``);
      if (plate.bodyCopy) lines.push(plate.bodyCopy, ``);
      lines.push(`---`, ``);
    });

  if (doc.provocation) {
    lines.push(`## Closing Note`, ``, `> “${doc.provocation}”`, ``);
  }

  return lines.join('\n');
}

export async function buildEditableMonographPackageZip(
  doc: EditableMonographDocument,
  config: MonographPrintStyleConfig
): Promise<{
  zipBlob: Blob;
  filename: string;
  htmlString: string;
  markdownString: string;
  tokensJson: string;
}> {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  const htmlString = buildEditableMonographHtml(doc, config);
  const markdownString = buildEditableManuscriptMarkdown(doc, config);
  const fontPairing =
    MONOGRAPH_FONT_PAIRINGS.find((f) => f.id === config.fontPairingId) ||
    MONOGRAPH_FONT_PAIRINGS[0];

  const tokensJson = JSON.stringify(
    {
      title: doc.title,
      slug: doc.slug,
      paperSize: config.paperSize,
      orientation: config.orientation,
      marginPreset: config.marginPreset,
      typography: {
        pairing: fontPairing.label,
        displayFont: fontPairing.displayFont,
        bodyFont: fontPairing.bodyFont,
        monoFont: fontPairing.monoFont,
        typeScale: config.typeScale,
        lineHeight: config.lineHeight,
        googleFontsUrl: fontPairing.googleFontsUrl,
      },
      colors: {
        paperHex: config.paperHex,
        inkHex: config.inkHex,
        accentHex: config.accentHex,
      },
      platesCount: doc.plates.filter((p) => p.included).length,
    },
    null,
    2
  );

  zip.file(`${doc.slug}-monograph.html`, htmlString);
  zip.file(`${doc.slug}-manuscript.md`, markdownString);
  zip.file(`${doc.slug}-design-tokens.json`, tokensJson);

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  return {
    zipBlob,
    filename: `${doc.slug}-editable-monograph.zip`,
    htmlString,
    markdownString,
    tokensJson,
  };
}

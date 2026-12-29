import { jsPDF } from 'jspdf';
import {
  buildExportFilename,
  buildProfilesSummaryStats,
  parseHexToRgb,
  type TailorExportProfileRecord,
} from './tailorProfileExport';

const PAGE_W = 612; // US Letter width in pt
const PAGE_H = 792; // US Letter height in pt
const MARGIN_X = 44;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const TOP_Y = 48;
const BOTTOM_LIMIT = PAGE_H - 52;

const EMERALD: [number, number, number] = [13, 122, 83];
const EMERALD_SOFT: [number, number, number] = [230, 247, 240];
const PARCHMENT: [number, number, number] = [250, 248, 244];
const BORDER: [number, number, number] = [220, 214, 203];
const INK: [number, number, number] = [28, 25, 23];
const MUTED: [number, number, number] = [107, 98, 87];

/**
 * Normalizes punctuation outside standard PDF WinAnsi glyphs so built-in Type1
 * fonts render cleanly across Preview, Chrome, and Acrobat.
 */
function toPdfSafeText(value: string): string {
  return value
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/[\u00B7\u2022]/g, '-')
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, '');
}

/**
 * Renders an archival US-Letter PDF summary document for the given Tailor Chamber
 * profile cards using jsPDF with visual color swatches, resonance badges, and pagination.
 */
export function buildProfilesPdfDocument(
  records: ReadonlyArray<TailorExportProfileRecord>,
  collectionTitle: string,
  exportedAt: Date = new Date(),
  sortLabel?: string
): jsPDF {
  const doc = new jsPDF({ unit: 'pt', format: 'letter', orientation: 'portrait' });
  const stats = buildProfilesSummaryStats(records);
  const safeSortLabel = sortLabel
    ? toPdfSafeText(sortLabel.replace(/\u2192/g, '->'))
    : 'Default Order';
  let y = TOP_Y;

  const drawPageHeader = (isFirstPage: boolean) => {
    doc.setFillColor(...PARCHMENT);
    doc.rect(MARGIN_X, TOP_Y - 12, CONTENT_W, isFirstPage ? 66 : 36, 'F');
    doc.setDrawColor(...EMERALD);
    doc.setLineWidth(1.5);
    doc.line(MARGIN_X, TOP_Y - 12, MARGIN_X + CONTENT_W, TOP_Y - 12);

    doc.setTextColor(...EMERALD);
    doc.setFont('courier', 'bold');
    doc.setFontSize(8);
    doc.text('TAILOR CHAMBER - PROFILE ARCHIVE SUMMARY', MARGIN_X + 14, TOP_Y + 4);

    if (isFirstPage) {
      doc.setTextColor(...INK);
      doc.setFont('times', 'bold');
      doc.setFontSize(20);
      doc.text(toPdfSafeText(collectionTitle), MARGIN_X + 14, TOP_Y + 28);

      doc.setTextColor(...MUTED);
      doc.setFont('courier', 'normal');
      doc.setFontSize(7.5);
      const countLabel = `${records.length} ${records.length === 1 ? 'profile' : 'profiles'}`;
      doc.text(
        `Exported ${exportedAt.toISOString().replace('T', ' ').slice(0, 19)} UTC  |  ${countLabel}  |  Order: ${safeSortLabel}`,
        MARGIN_X + 14,
        TOP_Y + 44
      );
      y = TOP_Y + 66;
    } else {
      doc.setTextColor(...INK);
      doc.setFont('times', 'italic');
      doc.setFontSize(11);
      doc.text(toPdfSafeText(`${collectionTitle} (continued)`), MARGIN_X + 14, TOP_Y + 18);
      y = TOP_Y + 42;
    }
  };

  drawPageHeader(true);

  // Archive summary KPI strip on page 1
  if (records.length > 0) {
    const kpiItems: Array<{ label: string; value: string }> = [
      { label: 'PROFILES', value: String(stats.count) },
      { label: 'AVG RESONANCE', value: stats.avgResonance !== null ? `${stats.avgResonance}%` : '-' },
      { label: 'BOOKMARKED', value: String(stats.bookmarkedCount) },
      { label: 'ARCHIVED', value: String(stats.archivedCount) },
      { label: 'ANNOTATED', value: String(stats.annotatedCount) },
    ];
    const kpiGap = 8;
    const kpiW = (CONTENT_W - kpiGap * (kpiItems.length - 1)) / kpiItems.length;
    const kpiH = 34;

    kpiItems.forEach((item, idx) => {
      const kx = MARGIN_X + idx * (kpiW + kpiGap);
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(...BORDER);
      doc.setLineWidth(0.6);
      doc.roundedRect(kx, y, kpiW, kpiH, 4, 4, 'FD');

      doc.setTextColor(...MUTED);
      doc.setFont('courier', 'normal');
      doc.setFontSize(6.5);
      doc.text(item.label, kx + 8, y + 12);

      doc.setTextColor(...EMERALD);
      doc.setFont('courier', 'bold');
      doc.setFontSize(12);
      doc.text(item.value, kx + 8, y + 26);
    });

    y += kpiH + 16;
  } else {
    doc.setTextColor(...MUTED);
    doc.setFont('times', 'italic');
    doc.setFontSize(12);
    doc.text('No profiles matched the current selection.', MARGIN_X, y + 20);
  }

  for (let recordIdx = 0; recordIdx < records.length; recordIdx++) {
    const record = records[recordIdx];
    const rankLabel = `#${String(recordIdx + 1).padStart(2, '0')}`;
    const innerX = MARGIN_X + 16;
    const innerW = CONTENT_W - 28;

    doc.setFont('times', 'normal');
    doc.setFontSize(9.5);
    const summaryLines = record.summary
      ? (doc.splitTextToSize(toPdfSafeText(record.summary.trim()), innerW) as string[]).slice(0, 4)
      : [];

    const noteLines = record.note
      ? (doc.splitTextToSize(toPdfSafeText(`Note: ${record.note.trim()}`), innerW - 8) as string[]).slice(
          0,
          3
        )
      : [];

    const tagParts: string[] = [];
    if (record.resonanceTags?.length) tagParts.push(`Resonance: ${record.resonanceTags.join(', ')}`);
    if (record.customTags?.length) tagParts.push(`Tags: ${record.customTags.join(', ')}`);
    const tagLineText = tagParts.length > 0 ? toPdfSafeText(tagParts.join('  |  ')) : '';
    const tagLines = tagLineText ? (doc.splitTextToSize(tagLineText, innerW) as string[]).slice(0, 2) : [];

    const hasSwatches = Boolean(record.paletteHexes && record.paletteHexes.length > 0);
    const touchpointText =
      record.touchpoints && record.touchpoints.length > 0
        ? toPdfSafeText(`Touchpoints: ${record.touchpoints.join(', ')}`)
        : '';
    const touchpointLines = touchpointText
      ? (doc.splitTextToSize(touchpointText, innerW) as string[]).slice(0, 2)
      : [];

    let cardH = 44; // Title + meta row padding
    if (hasSwatches) cardH += 22;
    if (tagLines.length > 0) cardH += tagLines.length * 11 + 4;
    if (touchpointLines.length > 0) cardH += touchpointLines.length * 11 + 4;
    if (summaryLines.length > 0) cardH += summaryLines.length * 12 + 6;
    if (noteLines.length > 0) cardH += noteLines.length * 11 + 12;
    cardH += 10;

    if (y + cardH > BOTTOM_LIMIT) {
      doc.addPage();
      drawPageHeader(false);
    }

    // Card frame with emerald left accent stripe
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.75);
    doc.roundedRect(MARGIN_X, y, CONTENT_W, cardH, 6, 6, 'FD');

    doc.setFillColor(...EMERALD);
    doc.rect(MARGIN_X, y + 6, 3, cardH - 12, 'F');

    let cy = y + 20;

    // Title
    const hasScore =
      typeof record.resonanceScore === 'number' && Number.isFinite(record.resonanceScore);
    const titleMaxW = hasScore ? innerW - 64 : innerW;
    doc.setTextColor(...INK);
    doc.setFont('times', 'bold');
    doc.setFontSize(13);
    const titleLabel = record.bookmarked ? `* ${record.title}` : record.title;
    const clippedTitle = (doc.splitTextToSize(toPdfSafeText(titleLabel), titleMaxW) as string[])[0] || '';
    doc.text(clippedTitle, innerX, cy);

    // Resonance match badge
    if (hasScore) {
      const scoreText = `${Math.round(record.resonanceScore!)}%`;
      const pillW = 46;
      const pillX = MARGIN_X + CONTENT_W - pillW - 12;
      doc.setFillColor(...EMERALD_SOFT);
      doc.setDrawColor(...EMERALD);
      doc.setLineWidth(0.5);
      doc.roundedRect(pillX, cy - 11, pillW, 15, 7, 7, 'FD');
      doc.setTextColor(...EMERALD);
      doc.setFont('courier', 'bold');
      doc.setFontSize(8.5);
      doc.text(scoreText, pillX + pillW / 2, cy - 1, { align: 'center' });
    }

    // Meta line
    cy += 14;
    const updatedDateLabel = (() => {
      if (record.updatedAt === undefined || record.updatedAt === null || record.updatedAt === '') {
        return '';
      }
      const ms =
        typeof record.updatedAt === 'number'
          ? record.updatedAt
          : Date.parse(String(record.updatedAt));
      return Number.isFinite(ms) && ms > 0 ? new Date(ms).toISOString().slice(0, 10) : '';
    })();
    const metaItems = [
      rankLabel,
      record.kind,
      record.handleOrOwner,
      record.codeOrVersion,
      record.status ? record.status.toUpperCase() : '',
      record.archived ? 'ARCHIVED' : '',
      updatedDateLabel ? `Updated ${updatedDateLabel}` : '',
    ]
      .filter(Boolean)
      .join('  |  ');
    doc.setTextColor(...MUTED);
    doc.setFont('courier', 'normal');
    doc.setFontSize(7.5);
    doc.text(toPdfSafeText(metaItems), innerX, cy);

    // Palette color swatches
    if (hasSwatches) {
      cy += 9;
      let sx = innerX;
      for (const hex of (record.paletteHexes || []).slice(0, 7)) {
        const rgb = parseHexToRgb(hex);
        if (!rgb) continue;
        doc.setFillColor(rgb[0], rgb[1], rgb[2]);
        doc.setDrawColor(190, 184, 173);
        doc.setLineWidth(0.4);
        doc.roundedRect(sx, cy, 14, 10, 2, 2, 'FD');
        doc.setTextColor(...MUTED);
        doc.setFont('courier', 'normal');
        doc.setFontSize(6.5);
        doc.text(hex.toUpperCase(), sx + 17, cy + 7.5);
        sx += 62;
        if (sx + 56 > MARGIN_X + CONTENT_W - 12) break;
      }
      cy += 13;
    }

    // Tags
    if (tagLines.length > 0) {
      cy += 11;
      doc.setTextColor(...EMERALD);
      doc.setFont('courier', 'normal');
      doc.setFontSize(7.5);
      for (const line of tagLines) {
        doc.text(line, innerX, cy);
        cy += 11;
      }
      cy -= 7;
    }

    // Touchpoints
    if (touchpointLines.length > 0) {
      cy += 11;
      doc.setTextColor(...MUTED);
      doc.setFont('courier', 'normal');
      doc.setFontSize(7.5);
      for (const line of touchpointLines) {
        doc.text(line, innerX, cy);
        cy += 11;
      }
      cy -= 7;
    }

    // Summary quote
    if (summaryLines.length > 0) {
      cy += 13;
      doc.setTextColor(...INK);
      doc.setFont('times', 'normal');
      doc.setFontSize(9.5);
      for (const line of summaryLines) {
        doc.text(line, innerX, cy);
        cy += 12;
      }
      cy -= 6;
    }

    // Quick annotation note box
    if (noteLines.length > 0) {
      cy += 10;
      const boxH = noteLines.length * 11 + 6;
      doc.setFillColor(...PARCHMENT);
      doc.setDrawColor(...BORDER);
      doc.setLineWidth(0.4);
      doc.roundedRect(innerX, cy - 6, innerW, boxH, 3, 3, 'FD');
      doc.setTextColor(...MUTED);
      doc.setFont('times', 'italic');
      doc.setFontSize(8.5);
      for (let i = 0; i < noteLines.length; i++) {
        doc.text(noteLines[i], innerX + 6, cy + 4 + i * 11);
      }
    }

    y += cardH + 12;
  }

  // Running page footers
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.5);
    doc.line(MARGIN_X, PAGE_H - 36, MARGIN_X + CONTENT_W, PAGE_H - 36);
    doc.setTextColor(...MUTED);
    doc.setFont('courier', 'normal');
    doc.setFontSize(7.5);
    doc.text(toPdfSafeText(collectionTitle), MARGIN_X, PAGE_H - 22);
    doc.text(`Page ${p} of ${pageCount}`, MARGIN_X + CONTENT_W, PAGE_H - 22, {
      align: 'right',
    });
  }

  return doc;
}

/**
 * Generates and downloads a formatted archival PDF for the selected profile cards.
 */
export function downloadProfilesAsPdf(
  records: ReadonlyArray<TailorExportProfileRecord>,
  collectionTitle: string,
  collectionSlug: string,
  sortLabel?: string
): boolean {
  if (typeof document === 'undefined') return false;
  const doc = buildProfilesPdfDocument(records, collectionTitle, new Date(), sortLabel);
  const filename = buildExportFilename(collectionSlug, 'pdf', records.length);
  doc.save(filename);
  return true;
}

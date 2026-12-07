import { ZineMetadata } from '../types';
import { sanitizeZineProvenanceAndCitations } from './zineResearchIntelligence';
import { normalizeEditorialSentenceCase, toEditorialTitleCase } from './zineLogic';

export interface PocketZinePanel {
  pageNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  role: 'front_cover' | 'mirror' | 'spread' | 'colophon' | 'back_cover';
  kicker: string;
  title: string;
  body: string;
  footnote?: string;
  imageUrl?: string | null;
}

export type PocketZinePaperSize = 'letter' | 'a4';

export interface PocketZineImpositionLayout {
  /** Top row left-to-right (printed rotated 180deg so folding places them upright in order 2-3-4-5) */
  topRowRotated180: [PocketZinePanel, PocketZinePanel, PocketZinePanel, PocketZinePanel];
  /** Bottom row left-to-right (printed upright: 6, 7, 8 Back Cover, 1 Front Cover) */
  bottomRowUpright: [PocketZinePanel, PocketZinePanel, PocketZinePanel, PocketZinePanel];
  paperSize: PocketZinePaperSize;
}

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function truncateText(text: string, maxChars: number): string {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxChars) return clean;
  const sliced = clean.slice(0, maxChars).replace(/\s+\S*$/, '');
  return `${sliced}…`;
}

/**
 * Builds the 8 editorial panels of a classic 1-sheet folded mini-zine
 * in true physical imposition order:
 * - Top row (rotated 180°, L -> R): Pages 5, 4, 3, 2
 * - Bottom row (upright 0°, L -> R): Pages 6, 7, 8 (Back Cover), 1 (Front Cover)
 * Cutting the horizontal center slit across columns 2 and 3 (between 4/7 and 3/8)
 * folds into a right-side-up 8-page booklet reading 1 -> 2|3 -> 4|5 -> 6|7 -> 8.
 */
export function buildPocketZineImposition(
  zine: ZineMetadata,
  paperSize: 'letter' | 'a4' = 'letter'
): PocketZineImpositionLayout {
  const safeContent = sanitizeZineProvenanceAndCitations(zine.content);
  const pages = safeContent.pages || [];
  const issueNumeral = safeContent.coverComposite?.issueNumeral || '01';
  const title = toEditorialTitleCase(zine.title || 'Untitled Edition');
  const handle = zine.userHandle || 'subject_01';
  const coverImage =
    zine.coverImageUrl ||
    safeContent.coverMediaUrl ||
    pages[0]?.originalMediaUrl ||
    null;

  const mirrorText = normalizeEditorialSentenceCase(
    safeContent.oracular_mirror ||
      safeContent.provocation ||
      safeContent.expanded_reflection ||
      ''
  );

  const page1: PocketZinePanel = {
    pageNumber: 1,
    role: 'front_cover',
    kicker: `MIMI EDITION · NO. ${issueNumeral}`,
    title,
    body: truncateText(safeContent.provocation || safeContent.tombstone?.temporal_range || '', 130),
    footnote: `${zine.tone} · @${handle}`,
    imageUrl: coverImage,
  };

  const page2: PocketZinePanel = {
    pageNumber: 2,
    role: 'mirror',
    kicker: '02 // OPENING PREMISE',
    title: 'Oracular Mirror',
    body: truncateText(mirrorText || pages[0]?.bodyCopy || title, 310),
    footnote: safeContent.archetype_identity || 'Editorial Reading',
  };

  const buildSpreadPanel = (
    pageNumber: 3 | 4 | 5 | 6,
    sourceIdx: number,
    fallbackTitle: string,
    fallbackBody: string
  ): PocketZinePanel => {
    const src = pages[sourceIdx];
    if (src) {
      return {
        pageNumber,
        role: 'spread',
        kicker: `0${pageNumber} // ${src.subhead ? truncateText(src.subhead, 28) : `PLATE 0${sourceIdx + 1}`}`,
        title: truncateText(src.headline || fallbackTitle, 64),
        body: truncateText(src.bodyCopy || fallbackBody, src.originalMediaUrl ? 170 : 300),
        imageUrl: src.originalMediaUrl || null,
      };
    }
    return {
      pageNumber,
      role: 'spread',
      kicker: `0${pageNumber} // STUDY NOTES`,
      title: fallbackTitle,
      body: truncateText(fallbackBody, 300),
    };
  };

  const page3 = buildSpreadPanel(
    3,
    0,
    'First Movement',
    safeContent.expanded_reflection || mirrorText
  );
  const page4 = buildSpreadPanel(
    4,
    1,
    'Second Movement',
    safeContent.structuralConclusion || safeContent.expanded_reflection || ''
  );
  const page5 = buildSpreadPanel(
    5,
    2,
    'Third Movement',
    safeContent.expanded_reflection || safeContent.structuralConclusion || ''
  );

  const rawTouchpoints = safeContent.semioticTouchpoints?.touchpoints?.length
    ? safeContent.semioticTouchpoints.touchpoints
    : safeContent.semioticTouchpoints?.object
    ? [safeContent.semioticTouchpoints.object]
    : [];
  const touchpointsSummary = rawTouchpoints
    .slice(0, 3)
    .map((o) => {
      const label = o.title || o.name || o.category;
      const detail = o.description || o.signified || o.provocationNote || '';
      return detail ? `${label} — ${detail}` : label;
    })
    .join(' · ');

  const page6 = pages[3]
    ? buildSpreadPanel(6, 3, 'Fourth Movement', touchpointsSummary)
    : {
        pageNumber: 6 as const,
        role: 'spread' as const,
        kicker: '06 // SEMIOTIC INDEX',
        title: 'Material & Cultural Markers',
        body: truncateText(
          touchpointsSummary ||
            safeContent.expanded_reflection ||
            'Recorded motifs and material observations from this edition.',
          280
        ),
      };

  const page7: PocketZinePanel = {
    pageNumber: 7,
    role: 'colophon',
    kicker: '07 // SYNTHESIS',
    title: 'Closing Note',
    body: truncateText(
      safeContent.structuralConclusion ||
        safeContent.conclusionPlate?.finalEditorialObservation ||
        safeContent.conclusionPlate?.centralQuestionRevisited ||
        safeContent.expanded_reflection ||
        mirrorText,
      300
    ),
    footnote: safeContent.tombstone?.accession_note || `REV ${zine.revisionNumber || 1}`,
  };

  const slug = zine.slug || zine.id;
  const page8: PocketZinePanel = {
    pageNumber: 8,
    role: 'back_cover',
    kicker: 'MIMI ARCHIVAL PRESS',
    title: 'Colophon',
    body: `Set from "${title}". Issued by @${handle} · ${new Date(
      zine.timestamp || Date.now()
    ).toLocaleDateString()}. Fold lengthwise, fold into quarters, cut the center slit between panels 4/7 and 3/8, then fold into an 8-page pocket edition.`,
    footnote: `mimi.you/z/${slug.slice(0, 26)}`,
  };

  return {
    topRowRotated180: [page5, page4, page3, page2],
    bottomRowUpright: [page6, page7, page8, page1],
    paperSize,
  };
}

function renderPanelHtml(panel: PocketZinePanel, rotated: boolean): string {
  const isCover = panel.role === 'front_cover';
  const isBack = panel.role === 'back_cover';
  const imageMarkup = panel.imageUrl
    ? `<div class="panel-image-wrap"><img src="${escapeHtml(panel.imageUrl)}" alt="" /></div>`
    : '';

  return `
    <article class="panel ${rotated ? 'rotated' : ''} ${isCover ? 'is-cover' : ''} ${
      isBack ? 'is-back' : ''
    }">
      <div class="panel-inner">
        <div class="panel-kicker">${escapeHtml(panel.kicker)}</div>
        ${isCover ? `<h1 class="panel-cover-title">${escapeHtml(panel.title)}</h1>` : `<h2 class="panel-title">${escapeHtml(panel.title)}</h2>`}
        ${imageMarkup}
        <p class="panel-body">${escapeHtml(panel.body)}</p>
        <div class="panel-footer">
          <span>${escapeHtml(panel.footnote || '')}</span>
          <span class="page-num">${panel.pageNumber}</span>
        </div>
      </div>
    </article>
  `;
}

/**
 * Generates a complete, self-contained printable 1-sheet 8-page folded pocket zine HTML document.
 * Designed for 1-page Landscape printing on US Letter or A4 with subtle fold/cut guides.
 */
export function buildPocketZineSheetHtml(
  zine: ZineMetadata,
  paperSize: 'letter' | 'a4' = 'letter'
): string {
  const layout = buildPocketZineImposition(zine, paperSize);
  const title = toEditorialTitleCase(zine.title || 'Mimi Pocket Zine');
  const pageRule = paperSize === 'a4' ? 'A4 landscape' : 'letter landscape';
  const sheetWidth = paperSize === 'a4' ? '285mm' : '10.5in';
  const sheetHeight = paperSize === 'a4' ? '198mm' : '8in';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)} — 1-Sheet Folded Pocket Zine</title>
  <style>
    @page {
      size: ${pageRule};
      margin: 0.25in;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 20px;
      background: #efeae2;
      color: #181715;
      font-family: Georgia, "Times New Roman", serif;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 16px;
    }
    .screen-guide {
      width: 100%;
      max-width: ${sheetWidth};
      background: #ffffff;
      border: 1px solid #d6d0c4;
      border-radius: 12px;
      padding: 14px 18px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      font-size: 12px;
      color: #44403c;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .screen-guide strong { color: #181715; }
    .print-btn {
      background: #181715;
      color: #faf8f5;
      border: none;
      border-radius: 8px;
      padding: 8px 14px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .sheet {
      position: relative;
      width: ${sheetWidth};
      height: ${sheetHeight};
      background: #faf8f5;
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      grid-template-rows: repeat(2, 1fr);
      border: 1px dashed #c8c1b4;
      box-shadow: 0 12px 36px rgba(0, 0, 0, 0.08);
      overflow: hidden;
    }
    /* Center horizontal cut guide across columns 2 & 3 (25% -> 75%) */
    .cut-line {
      position: absolute;
      top: 50%;
      left: 25%;
      width: 50%;
      height: 0;
      border-top: 1.5px dashed #6b3f5e;
      z-index: 10;
      pointer-events: none;
    }
    .cut-label {
      position: absolute;
      top: -9px;
      left: 50%;
      transform: translateX(-50%);
      background: #faf8f5;
      padding: 0 6px;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 7.5px;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #6b3f5e;
    }
    .panel {
      position: relative;
      border-right: 0.5px dotted #d6d0c4;
      border-bottom: 0.5px dotted #d6d0c4;
      padding: 14px 13px;
      overflow: hidden;
      display: flex;
    }
    .panel:nth-child(4n) { border-right: none; }
    .panel:nth-child(n+5) { border-bottom: none; }
    .panel.rotated .panel-inner {
      transform: rotate(180deg);
    }
    .panel-inner {
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      gap: 6px;
      overflow: hidden;
    }
    .panel-kicker {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 7px;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #6b3f5e;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .panel-cover-title {
      margin: 2px 0 0;
      font-size: 16px;
      line-height: 1.15;
      font-weight: 400;
      font-style: italic;
      color: #141413;
    }
    .panel-title {
      margin: 0;
      font-size: 12.5px;
      line-height: 1.2;
      font-weight: 600;
      color: #141413;
    }
    .panel-image-wrap {
      width: 100%;
      height: 44%;
      min-height: 54px;
      border-radius: 3px;
      overflow: hidden;
      border: 0.5px solid #dfd9ce;
      background: #eee9e0;
      flex-shrink: 0;
    }
    .panel-image-wrap img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .panel-body {
      margin: 0;
      font-size: 8.5px;
      line-height: 1.48;
      color: #292524;
      flex: 1;
      overflow: hidden;
    }
    .is-cover .panel-body {
      font-style: italic;
      color: #57534e;
    }
    .is-back {
      background: #f4f0e8;
    }
    .panel-footer {
      margin-top: auto;
      padding-top: 5px;
      border-top: 0.5px solid #e2dcd0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 6.5px;
      letter-spacing: 0.08em;
      color: #78716c;
    }
    .page-num {
      font-weight: 700;
      color: #181715;
    }
    @media print {
      body {
        margin: 0;
        padding: 0;
        background: #ffffff;
      }
      .screen-guide { display: none !important; }
      .sheet {
        width: 100%;
        height: 100vh;
        box-shadow: none;
        border: none;
      }
    }
  </style>
</head>
<body>
  <div class="screen-guide">
    <div>
      <strong>1-Sheet 8-Page Pocket Zine (${paperSize.toUpperCase()} Landscape):</strong>
      Print at 100% scale (no fit-to-page margins). Fold lengthwise, fold into quarters, cut the plum dashed center slit between panels 4/7 &amp; 3/8, then fold into an 8-page booklet.
    </div>
    <button type="button" class="print-btn" onclick="window.print()">Print Sheet</button>
  </div>

  <main class="sheet" aria-label="8-page 1-sheet folded pocket zine imposition">
    <div class="cut-line" aria-hidden="true"><span class="cut-label">Cut Slit</span></div>
    ${layout.topRowRotated180.map((p) => renderPanelHtml(p, true)).join('')}
    ${layout.bottomRowUpright.map((p) => renderPanelHtml(p, false)).join('')}
  </main>
</body>
</html>`;
}

export function downloadPocketZineSheetHtml(
  zine: ZineMetadata,
  paperSize: 'letter' | 'a4' = 'letter'
): void {
  const html = buildPocketZineSheetHtml(zine, paperSize);
  const slug =
    (zine.slug || zine.title || 'mimi-zine')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'mimi-zine';
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${slug}-pocket-zine-${paperSize}.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Opens an offscreen print iframe (never window.open) so it works cleanly inside iframes.
 */
export function printPocketZineSheet(
  zine: ZineMetadata,
  paperSize: 'letter' | 'a4' = 'letter'
): boolean {
  if (typeof document === 'undefined') return false;
  const html = buildPocketZineSheetHtml(zine, paperSize);
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const frameDoc = iframe.contentWindow?.document;
  if (!frameDoc) {
    document.body.removeChild(iframe);
    return false;
  }

  frameDoc.open();
  frameDoc.write(html);
  frameDoc.close();

  const cleanup = () => {
    setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 1000);
  };

  setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      cleanup();
    }
  }, 250);

  return true;
}

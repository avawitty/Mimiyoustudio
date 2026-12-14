export type QuoteCardStockId = 'cotton_ivory' | 'archival_obsidian' | 'warm_newsprint' | 'forest_ink';
export type QuoteCardAspectId = '4:5' | '1:1' | '9:16';

export interface QuoteCardStockPreset {
  id: QuoteCardStockId;
  label: string;
  description: string;
  bg: string;
  fg: string;
  muted: string;
  accent: string;
  rule: string;
  frameBg: string;
}

export const QUOTE_CARD_STOCKS: QuoteCardStockPreset[] = [
  {
    id: 'cotton_ivory',
    label: 'Cotton Ivory',
    description: 'Uncoated warm monograph paper',
    bg: '#FAF7F1',
    fg: '#171413',
    muted: '#6E675F',
    accent: '#8B1E24',
    rule: '#DCD5C9',
    frameBg: '#F3EFE7',
  },
  {
    id: 'archival_obsidian',
    label: 'Archival Obsidian',
    description: 'Gallery dark with alabaster ink',
    bg: '#121111',
    fg: '#F7F4EE',
    muted: '#A8A29E',
    accent: '#D5A3C5',
    rule: '#2D2A29',
    frameBg: '#191817',
  },
  {
    id: 'warm_newsprint',
    label: 'Warm Newsprint',
    description: 'Broadsheet stone & bronze ink',
    bg: '#EFECE4',
    fg: '#1C1917',
    muted: '#57534E',
    accent: '#78350F',
    rule: '#CFC8BC',
    frameBg: '#E6E1D6',
  },
  {
    id: 'forest_ink',
    label: 'Forest Monograph',
    description: 'Deep botanical cloth & cream type',
    bg: '#10261E',
    fg: '#F5F2EB',
    muted: '#A7BFB4',
    accent: '#6EE7B7',
    rule: '#224538',
    frameBg: '#153127',
  },
];

export const QUOTE_CARD_ASPECTS: Array<{
  id: QuoteCardAspectId;
  label: string;
  width: number;
  height: number;
}> = [
  { id: '4:5', label: '4:5 Portrait', width: 1080, height: 1350 },
  { id: '1:1', label: '1:1 Square', width: 1080, height: 1080 },
  { id: '9:16', label: '9:16 Story', width: 1080, height: 1920 },
];

export interface QuoteCardRenderOptions {
  quote: string;
  editionTitle: string;
  editionCode?: string;
  authorHandle?: string;
  plateLabel?: string;
  stockId: QuoteCardStockId;
  aspectId: QuoteCardAspectId;
  coverImageUrl?: string | null;
  includeCoverBackdrop?: boolean;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
      }
      current = word;
      if (lines.length >= maxLines - 1) {
        break;
      }
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  // Ellipsize gracefully if truncated
  const consumedWords = lines.join(' ').split(' ').length;
  if (consumedWords < words.length && lines.length > 0) {
    let last = lines[lines.length - 1];
    while (last.length > 3 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1).trimEnd();
    }
    lines[lines.length - 1] = `${last}…`;
  }

  return lines;
}

async function loadImageSafe(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/**
 * Renders a high-resolution, print-grade typographic pull-quote card to a PNG data URL
 * and Blob, stamped with the edition's masthead, edition number, and author colophon.
 */
export async function renderQuoteCardToCanvas(
  canvas: HTMLCanvasElement,
  options: QuoteCardRenderOptions
): Promise<string> {
  const spec =
    QUOTE_CARD_ASPECTS.find((a) => a.id === options.aspectId) || QUOTE_CARD_ASPECTS[0];
  const stock =
    QUOTE_CARD_STOCKS.find((s) => s.id === options.stockId) || QUOTE_CARD_STOCKS[0];

  canvas.width = spec.width;
  canvas.height = spec.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const W = spec.width;
  const H = spec.height;
  const padX = Math.round(W * 0.085);
  const padY = Math.round(H * 0.075);

  // 1. Base Paper Stock Fill
  ctx.fillStyle = stock.bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle archival paper grain texture
  ctx.save();
  ctx.globalAlpha = 0.032;
  for (let i = 0; i < 1600; i += 1) {
    const gx = (i * 733) % W;
    const gy = (i * 1291) % H;
    ctx.fillStyle = i % 2 === 0 ? stock.fg : stock.muted;
    ctx.fillRect(gx, gy, 2, 2);
  }
  ctx.restore();

  // 2. Optional Cover Still Backdrop with Measured Contrast Scrim
  let hasBackdrop = false;
  if (options.includeCoverBackdrop && options.coverImageUrl) {
    const img = await loadImageSafe(options.coverImageUrl);
    if (img && img.naturalWidth > 0) {
      hasBackdrop = true;
      const scale = Math.max(W / img.naturalWidth, H / img.naturalHeight);
      const drawW = img.naturalWidth * scale;
      const drawH = img.naturalHeight * scale;
      const dx = (W - drawW) / 2;
      const dy = (H - drawH) / 2;
      ctx.save();
      ctx.globalAlpha = 0.34;
      ctx.drawImage(img, dx, dy, drawW, drawH);
      ctx.restore();

      const scrim = ctx.createLinearGradient(0, 0, 0, H);
      scrim.addColorStop(0, 'rgba(12, 11, 11, 0.78)');
      scrim.addColorStop(0.5, 'rgba(12, 11, 11, 0.68)');
      scrim.addColorStop(1, 'rgba(12, 11, 11, 0.88)');
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 0, W, H);
    }
  }

  const fg = hasBackdrop ? '#FAF7F1' : stock.fg;
  const muted = hasBackdrop ? 'rgba(250, 247, 241, 0.74)' : stock.muted;
  const accent = hasBackdrop ? '#E5C6DC' : stock.accent;
  const rule = hasBackdrop ? 'rgba(250, 247, 241, 0.22)' : stock.rule;

  // 3. Outer Editorial Hairline Frame
  const inset = Math.round(W * 0.042);
  ctx.strokeStyle = rule;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(inset, inset, W - inset * 2, H - inset * 2);

  // 4. Top Masthead Stamp
  const topY = padY + 26;
  ctx.fillStyle = fg;
  ctx.font = 'italic 600 30px Georgia, "Times New Roman", serif';
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillText('Mimi', padX, topY);

  const mastheadRight = [
    options.editionCode ? options.editionCode.toUpperCase() : 'ARCHIVE EDITION',
    options.plateLabel ? options.plateLabel.toUpperCase() : null,
  ]
    .filter(Boolean)
    .join('  ·  ');

  ctx.fillStyle = muted;
  ctx.font = '500 18px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'right';
  ctx.fillText(mastheadRight, W - padX, topY - 3);

  // Top hairline divider
  ctx.strokeStyle = rule;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(padX, topY + 24);
  ctx.lineTo(W - padX, topY + 24);
  ctx.stroke();

  // 5. Pull-Quote Centerpiece
  const cleanQuote = options.quote
    .replace(/^["“‘]+|["”’]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  const quoteMaxWidth = W - padX * 2;
  const charLen = cleanQuote.length;
  let fontSize = 54;
  if (charLen > 240) fontSize = 36;
  else if (charLen > 170) fontSize = 42;
  else if (charLen > 110) fontSize = 48;
  else if (charLen < 60) fontSize = 62;

  if (options.aspectId === '1:1') {
    fontSize = Math.round(fontSize * 0.92);
  }

  const lineHeight = Math.round(fontSize * 1.38);
  const maxLines = options.aspectId === '9:16' ? 12 : options.aspectId === '4:5' ? 9 : 7;

  ctx.font = `italic 400 ${fontSize}px Georgia, "Times New Roman", serif`;
  const wrappedLines = wrapTextLines(ctx, `“${cleanQuote}”`, quoteMaxWidth, maxLines);

  const blockHeight = wrappedLines.length * lineHeight;
  const availableTop = topY + 70;
  const availableBottom = H - padY - 135;
  const centerY = availableTop + (availableBottom - availableTop) / 2;
  const startY = Math.max(availableTop + 44, centerY - blockHeight / 2 + fontSize * 0.72);

  // Subtle decorative editorial quotation ornament above quote
  ctx.fillStyle = accent;
  ctx.font = 'italic 400 72px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'left';
  ctx.fillText('“', padX - 4, startY - fontSize * 0.85);

  // Quote Lines
  ctx.fillStyle = fg;
  ctx.font = `italic 400 ${fontSize}px Georgia, "Times New Roman", serif`;
  ctx.textAlign = 'left';
  wrappedLines.forEach((line, i) => {
    ctx.fillText(line, padX, startY + i * lineHeight);
  });

  // 6. Bottom Colophon Stamp
  const footerLineY = H - padY - 92;
  ctx.strokeStyle = rule;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(padX, footerLineY);
  ctx.lineTo(W - padX, footerLineY);
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.font = '600 16px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('EXCERPTED FROM', padX, footerLineY + 34);

  // Edition Title (wrapped single-line with ellipsis if long)
  ctx.fillStyle = fg;
  ctx.font = '500 28px Georgia, "Times New Roman", serif';
  const maxTitleWidth = W - padX * 2 - 180;
  let renderedTitle = options.editionTitle.trim() || 'Untitled Edition';
  while (renderedTitle.length > 6 && ctx.measureText(renderedTitle).width > maxTitleWidth) {
    renderedTitle = `${renderedTitle.slice(0, -2).trimEnd()}…`;
  }
  ctx.fillText(renderedTitle, padX, footerLineY + 70);

  // Author Handle / Colophon Mark on Bottom Right
  const handleStamp = options.authorHandle
    ? `@${options.authorHandle.replace(/^@/, '')}`
    : 'MIMI.YOU';
  ctx.fillStyle = muted;
  ctx.font = '500 18px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'right';
  ctx.fillText(handleStamp, W - padX, footerLineY + 70);

  return canvas.toDataURL('image/png');
}

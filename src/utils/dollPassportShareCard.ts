/**
 * Generates an optional, privacy-first 4:5 social Share Card PNG (1080×1350)
 * from a user's regenerated Doll Passport BJD plate.
 * Runs 100% client-side on Canvas so private base portraits never leave the browser.
 */

export interface DollPassportShareCardOptions {
  imageUrl: string;
  headline: string;
  editionTitle?: string;
  plateCode?: string;
  creatorHandle?: string;
  dollName?: string;
  dollTag?: string;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load plate image for share card.'));
    img.src = src;
  });
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

export async function renderDollPassportShareCardDataUrl(
  options: DollPassportShareCardOptions
): Promise<string> {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable.');
  }

  // Outer warm archival canvas
  ctx.fillStyle = '#F6F3EE';
  ctx.fillRect(0, 0, W, H);

  // Subtle corner paper wash
  const grad = ctx.createRadialGradient(W * 0.15, H * 0.08, 40, W * 0.5, H * 0.5, W * 0.9);
  grad.addColorStop(0, 'rgba(13, 122, 83, 0.06)');
  grad.addColorStop(1, 'rgba(246, 243, 238, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Main rounded white Passport card
  const cardX = 56;
  const cardY = 56;
  const cardW = W - 112;
  const cardH = H - 112;

  ctx.save();
  ctx.shadowColor = 'rgba(20, 20, 19, 0.08)';
  ctx.shadowBlur = 42;
  ctx.shadowOffsetY = 18;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 40);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 40);
  ctx.strokeStyle = '#E5E0D8';
  ctx.lineWidth = 2;
  ctx.stroke();

  const innerX = cardX + 52;
  const innerW = cardW - 104;

  // Top emerald passport badge
  const badgeY = cardY + 46;
  const badgeText = 'MIMI // DOLL PASSPORT';
  ctx.font = '600 18px ui-monospace, SFMono-Regular, Menlo, monospace';
  const badgeW = ctx.measureText(badgeText).width + 44;
  drawRoundedRect(ctx, innerX, badgeY, badgeW, 42, 21);
  ctx.fillStyle = '#0D7A53';
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, innerX + 22, badgeY + 21);

  // Right plate code
  const codeText = (options.plateCode || 'OMNI LOOP').toUpperCase();
  ctx.font = '500 18px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = '#6E6A63';
  const codeW = ctx.measureText(codeText).width;
  ctx.fillText(codeText, innerX + innerW - codeW, badgeY + 21);

  // Rounded image stage frame
  const imgX = innerX;
  const imgY = badgeY + 68;
  const imgW = innerW;
  const imgH = 820;

  drawRoundedRect(ctx, imgX, imgY, imgW, imgH, 28);
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#141413';
  ctx.fillRect(imgX, imgY, imgW, imgH);

  const img = await loadImageElement(options.imageUrl);
  const imgAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
  const boxAspect = imgW / imgH;
  let drawW = imgW;
  let drawH = imgH;
  let drawX = imgX;
  let drawY = imgY;

  if (imgAspect > boxAspect) {
    drawH = imgH;
    drawW = imgH * imgAspect;
    drawX = imgX - (drawW - imgW) / 2;
  } else {
    drawW = imgW;
    drawH = imgW / imgAspect;
    drawY = imgY - (drawH - imgH) * 0.18;
  }
  ctx.drawImage(img, drawX, drawY, drawW, drawH);
  ctx.restore();

  drawRoundedRect(ctx, imgX, imgY, imgW, imgH, 28);
  ctx.strokeStyle = '#E5E0D8';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Soft translucent "Private Cast" tag inside image corner
  const pillText = 'OMNI LOOP CAST';
  ctx.font = '600 16px ui-monospace, SFMono-Regular, Menlo, monospace';
  const pillW = ctx.measureText(pillText).width + 32;
  drawRoundedRect(ctx, imgX + 24, imgY + imgH - 58, pillW, 34, 17);
  ctx.fillStyle = 'rgba(20, 20, 19, 0.68)';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.textBaseline = 'middle';
  ctx.fillText(pillText, imgX + 40, imgY + imgH - 41);

  // Caption & typography section
  let cursorY = imgY + imgH + 46;

  if (options.editionTitle) {
    ctx.font = '600 18px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = '#0D7A53';
    ctx.textBaseline = 'top';
    ctx.fillText(options.editionTitle.toUpperCase().slice(0, 48), innerX, cursorY);
    cursorY += 34;
  }

  ctx.font = 'italic 44px Georgia, "Times New Roman", serif';
  ctx.fillStyle = '#141413';
  ctx.textBaseline = 'top';
  const headlineLines = wrapLines(ctx, options.headline, innerW, 2);
  for (const line of headlineLines) {
    ctx.fillText(line, innerX, cursorY);
    cursorY += 54;
  }

  // Divider line near footer
  const footerY = cardY + cardH - 86;
  ctx.beginPath();
  ctx.moveTo(innerX, footerY - 22);
  ctx.lineTo(innerX + innerW, footerY - 22);
  ctx.strokeStyle = '#ECE7DF';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Handle / Doll identity on left
  const cleanHandle = (options.creatorHandle || '').replace(/^@+/, '').trim();
  const displayIdentity = options.dollTag
    ? `${options.dollName || options.dollTag}${cleanHandle ? ` · @${cleanHandle}` : ''}`
    : cleanHandle
    ? `@${cleanHandle}`
    : options.dollName || 'Mimi Curator';

  ctx.font = '600 21px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = '#141413';
  ctx.textBaseline = 'middle';
  ctx.fillText(displayIdentity.slice(0, 34), innerX, footerY + 12);

  // Invite callout on right
  const inviteText = 'ADD ME ON MIMI';
  ctx.font = '600 18px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = '#0D7A53';
  const invW = ctx.measureText(inviteText).width;
  ctx.fillText(inviteText, innerX + innerW - invW, footerY + 12);

  return canvas.toDataURL('image/png');
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = /data:([^;]+);/.exec(header || '');
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const binary = atob(base64 || '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

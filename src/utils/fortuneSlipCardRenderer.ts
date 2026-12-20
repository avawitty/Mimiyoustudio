import {
  createPngExportAsset,
  distributePngAssets,
  sanitizePngFilename,
} from './pngExportEngine';
import type { FortuneCurlPosture } from './fortuneSlipEngine';

export type FortuneCardAspect = '9:16' | '4:5';

export interface FortuneSlipCardSpec {
  slipNumber: string;
  postureLabel: string;
  posture?: FortuneCurlPosture;
  temperament: string;
  omen: string;
  editorialSeed?: string;
  editionTitle?: string;
  materialNote?: string;
  swatches?: string[];
  shareUrl?: string;
}

export function resolveFortuneCardDimensions(aspect: FortuneCardAspect): {
  width: number;
  height: number;
  label: string;
} {
  if (aspect === '4:5') {
    return { width: 1080, height: 1350, label: '4:5 Feed Keepsake' };
  }
  return { width: 1080, height: 1920, label: '9:16 Story Keepsake' };
}

/**
 * Pure line-wrapping helper for canvas editorial typography.
 */
export function wrapCardLines(
  text: string,
  maxCharsPerLine: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines) {
    const joinedWords = lines.join(' ').split(/\s+/).length;
    if (joinedWords < words.length) {
      lines[maxLines - 1] = `${lines[maxLines - 1].replace(/[.,;:\s]+$/, '')}…`;
    }
  }
  return lines;
}

function drawCellophaneFishEmblem(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  scale: number,
  posture?: FortuneCurlPosture
) {
  ctx.save();
  ctx.translate(centerX, centerY);
  const rotation =
    posture === 'head_curl'
      ? -0.14
      : posture === 'tail_curl'
      ? 0.14
      : posture === 'both_curl'
      ? -0.09
      : posture === 'turn_over'
      ? 0.24
      : 0;
  ctx.rotate(rotation);
  ctx.scale(scale, scale);

  // Soft vermilion paper warmth shadow beneath the cellophane slip
  const halo = ctx.createRadialGradient(0, 4, 8, 0, 4, 145);
  halo.addColorStop(0, 'rgba(158, 42, 43, 0.20)');
  halo.addColorStop(0.55, 'rgba(158, 42, 43, 0.06)');
  halo.addColorStop(1, 'rgba(158, 42, 43, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 4, 145, 0, Math.PI * 2);
  ctx.fill();

  // Translucent red cellophane body (centered around 0,0)
  ctx.translate(-44, -22);
  ctx.beginPath();
  ctx.moveTo(15, 24.5);
  ctx.bezierCurveTo(23, 11.2, 43, 7.5, 62.5, 14.5);
  ctx.bezierCurveTo(70, 17.2, 76.2, 21, 80.5, 23.6);
  ctx.bezierCurveTo(74.2, 28.4, 66, 33.4, 54.5, 34.4);
  ctx.bezierCurveTo(40.5, 35.6, 29.8, 29.8, 22.8, 28.2);
  ctx.bezierCurveTo(18.6, 27.2, 16.5, 26, 15, 24.5);
  ctx.closePath();
  ctx.fillStyle = 'rgba(158, 42, 43, 0.22)';
  ctx.fill();
  ctx.strokeStyle = '#9E2A2B';
  ctx.lineWidth = 1.6;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Tail fin
  ctx.beginPath();
  ctx.moveTo(22.5, 26.8);
  ctx.lineTo(8, 16.8);
  ctx.lineTo(12.6, 24.6);
  ctx.lineTo(7.6, 33.2);
  ctx.lineTo(22.6, 27.6);
  ctx.fillStyle = 'rgba(158, 42, 43, 0.17)';
  ctx.fill();
  ctx.stroke();

  // Delicate cellophane curl ribs
  ctx.strokeStyle = 'rgba(158, 42, 43, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(36, 16.5);
  ctx.quadraticCurveTo(42, 22.5, 39.5, 29.5);
  ctx.moveTo(47, 14.8);
  ctx.quadraticCurveTo(53, 22.5, 49.5, 30.8);
  ctx.moveTo(57.5, 16.2);
  ctx.quadraticCurveTo(62, 22.8, 59.5, 29.6);
  ctx.stroke();

  // Eye
  ctx.fillStyle = '#9E2A2B';
  ctx.beginPath();
  ctx.arc(67.5, 21.5, 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Draws a subtle deterministic archival stamp grid (visual QR-inspired seal)
 * encoding the slip number & share URL without external network dependencies.
 */
function drawArchivalProvenanceSeal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  seedText: string
) {
  ctx.save();
  ctx.strokeStyle = 'rgba(158, 42, 43, 0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, size, size);

  const cells = 5;
  const pad = 10;
  const cellSize = (size - pad * 2) / cells;
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i += 1) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  ctx.fillStyle = '#9E2A2B';
  for (let r = 0; r < cells; r += 1) {
    for (let c = 0; c < cells; c += 1) {
      const isCornerAnchor =
        (r === 0 && c === 0) || (r === 0 && c === cells - 1) || (r === cells - 1 && c === 0);
      const bit = ((hash >>> ((r * cells + c) % 28)) & 1) === 1;
      if (isCornerAnchor || bit) {
        ctx.fillRect(
          x + pad + c * cellSize + 1.5,
          y + pad + r * cellSize + 1.5,
          cellSize - 3,
          cellSize - 3
        );
      }
    }
  }
  ctx.restore();
}

/**
 * Renders and downloads/shares a museum-grade red-cellophane Fortune Slip PNG keepsake card.
 */
export async function exportFortuneSlipCardPng(
  spec: FortuneSlipCardSpec,
  aspect: FortuneCardAspect = '9:16'
): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  const { width, height, label } = resolveFortuneCardDimensions(aspect);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  try {
    const isStory = aspect === '9:16';
    const margin = 64;
    const innerPad = 56;

    // 1. Warm archival cotton-rag background
    ctx.fillStyle = '#FAF7F1';
    ctx.fillRect(0, 0, width, height);

    // Subtle tonal paper warmth vignette
    const bgGrad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.34,
      80,
      width * 0.5,
      height * 0.5,
      height * 0.72
    );
    bgGrad.addColorStop(0, 'rgba(255, 253, 249, 0.92)');
    bgGrad.addColorStop(1, 'rgba(232, 224, 211, 0.42)');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // 2. Vermilion double-hairline omikuji border
    ctx.strokeStyle = 'rgba(158, 42, 43, 0.38)';
    ctx.lineWidth = 2;
    ctx.strokeRect(margin, margin, width - margin * 2, height - margin * 2);

    ctx.strokeStyle = 'rgba(23, 20, 19, 0.14)';
    ctx.lineWidth = 1;
    ctx.strokeRect(margin + 14, margin + 14, width - (margin + 14) * 2, height - (margin + 14) * 2);

    const contentLeft = margin + innerPad;
    const contentWidth = width - contentLeft * 2;

    // 3. Top Header Strip
    let cursorY = margin + 74;
    ctx.fillStyle = '#8B1E24';
    ctx.font = '600 22px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = 'left';
    ctx.fillText('ORACLE PROVENANCE · MIMI.FISH', contentLeft, cursorY);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#57534E';
    ctx.fillText(spec.slipNumber.toUpperCase(), width - contentLeft, cursorY);

    cursorY += 26;
    ctx.strokeStyle = 'rgba(23, 20, 19, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(contentLeft, cursorY);
    ctx.lineTo(width - contentLeft, cursorY);
    ctx.stroke();

    // 4. Centerpiece Red Cellophane Curling Fish Emblem
    const fishY = cursorY + (isStory ? 210 : 145);
    drawCellophaneFishEmblem(ctx, width / 2, fishY, isStory ? 3.2 : 2.65, spec.posture);

    // Posture & Temperament Caption
    cursorY = fishY + (isStory ? 150 : 112);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8B1E24';
    ctx.font = '600 21px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(
      `${spec.postureLabel.toUpperCase()}  ·  ${spec.temperament.toUpperCase()}`,
      width / 2,
      cursorY
    );

    if (spec.editionTitle) {
      cursorY += 42;
      ctx.fillStyle = '#57534E';
      ctx.font = 'italic 30px "Cormorant Garamond", Georgia, serif';
      ctx.fillText(spec.editionTitle.slice(0, 48), width / 2, cursorY);
    }

    // 5. Self-Written Omen Quote
    cursorY += isStory ? 96 : 64;
    ctx.fillStyle = '#171413';
    const omenFontSize = isStory ? 54 : 44;
    const omenLineHeight = isStory ? 72 : 58;
    ctx.font = `italic 400 ${omenFontSize}px "Cormorant Garamond", Georgia, serif`;
    const omenLines = wrapCardLines(`“${spec.omen}”`, isStory ? 32 : 34, isStory ? 6 : 5);
    for (const line of omenLines) {
      ctx.fillText(line, width / 2, cursorY);
      cursorY += omenLineHeight;
    }

    // 6. Optional Editorial Prompt Seed Box
    if (spec.editorialSeed) {
      cursorY += isStory ? 44 : 26;
      const boxTop = cursorY;
      const seedLines = wrapCardLines(spec.editorialSeed, 46, 3);
      const boxHeight = 84 + seedLines.length * 36;

      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.fillRect(contentLeft, boxTop, contentWidth, boxHeight);
      ctx.strokeStyle = 'rgba(23, 20, 19, 0.12)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(contentLeft, boxTop, contentWidth, boxHeight);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#8B1E24';
      ctx.font = '600 18px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillText('EDITION SEED', contentLeft + 28, boxTop + 38);

      ctx.fillStyle = '#292524';
      ctx.font = '400 25px "Plus Jakarta Sans", -apple-system, sans-serif';
      seedLines.forEach((line, idx) => {
        ctx.fillText(line, contentLeft + 28, boxTop + 76 + idx * 36);
      });
      cursorY = boxTop + boxHeight;
    }

    // Optional Chromatic Swatches Row (when exported from an Edition Reading)
    if (spec.swatches && spec.swatches.length > 0) {
      const swatchY = height - margin - 210;
      const count = Math.min(4, spec.swatches.length);
      const swatchW = 72;
      const gap = 16;
      const totalW = count * swatchW + (count - 1) * gap;
      const startX = (width - totalW) / 2;
      spec.swatches.slice(0, 4).forEach((hex, idx) => {
        ctx.fillStyle = hex;
        ctx.fillRect(startX + idx * (swatchW + gap), swatchY, swatchW, 24);
        ctx.strokeStyle = 'rgba(23, 20, 19, 0.18)';
        ctx.lineWidth = 1;
        ctx.strokeRect(startX + idx * (swatchW + gap), swatchY, swatchW, 24);
      });
    }

    // 7. Bottom Archival Colophon + Provenance Seal
    const footerY = height - margin - 132;
    ctx.strokeStyle = 'rgba(23, 20, 19, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(contentLeft, footerY);
    ctx.lineTo(width - contentLeft, footerY);
    ctx.stroke();

    const cleanUrl = (spec.shareUrl || 'mimi.you').replace(/^https?:\/\//i, '');
    ctx.textAlign = 'left';
    ctx.fillStyle = '#171413';
    ctx.font = '600 21px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(cleanUrl.slice(0, 40), contentLeft, footerY + 46);

    ctx.fillStyle = '#6E6A63';
    ctx.font = '400 18px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(
      (spec.materialNote || 'Uncoated cotton rag · vermilion seal ink').toUpperCase().slice(0, 46),
      contentLeft,
      footerY + 80
    );

    drawArchivalProvenanceSeal(
      ctx,
      width - contentLeft - 84,
      footerY + 18,
      84,
      `${spec.slipNumber}:${cleanUrl}:${spec.postureLabel}`
    );

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png', 1)
    );
    if (!blob) return false;

    const filename = sanitizePngFilename(
      `mimi-fortune-${spec.postureLabel}-${aspect.replace(':', 'x')}`,
      `mimi-fortune-slip-${Date.now()}`
    );

    const asset = await createPngExportAsset({
      blob,
      filename,
      width,
      height,
      label: `Fortune Slip · ${spec.postureLabel}`,
      subtitle: `${spec.slipNumber} · ${label}`,
      formatTag: `${aspect} PNG`,
    });

    await distributePngAssets([asset], {
      title: `Mimi Fortune Slip · ${spec.postureLabel}`,
      subtitle: `${spec.slipNumber} · ${spec.temperament}`,
      shareText: `${spec.slipNumber} — “${spec.omen}” (${cleanUrl})`,
      preferSheet: true,
    });

    return true;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

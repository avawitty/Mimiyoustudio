import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import { lookup as dnsLookup } from 'node:dns/promises';
import sharp from 'sharp';
import {
  SHARE_CARD_DIMENSIONS,
  type ResolvedEditionShareMetadata,
  type ShareCardAspect,
  type ShareCardRenderMode,
} from '../utils/editorialShareCard';

const MAX_COVER_BYTES = 10 * 1024 * 1024; // 10 MB hard cap
const FETCH_TIMEOUT_MS = 6000;
const MAX_REDIRECT_HOPS = 2;
const MAX_CACHE_ENTRIES = 20;
const MAX_CACHE_BYTES = 16 * 1024 * 1024; // 16 MB hard RAM cap for cached share cards

// Bound native libvips memory and worker threads to avoid container OOM spikes
try {
  sharp.cache({ memory: 24, files: 0, items: 16 });
  sharp.concurrency(2);
} catch {
  // Ignore if sharp configuration is unavailable in test mocks
}

export interface RenderedShareCard {
  buffer: Buffer;
  contentType: 'image/png';
  width: number;
  height: number;
  etag: string;
  mode: ShareCardRenderMode;
  aspect: ShareCardAspect;
  coverVersion: string;
  cacheHit: boolean;
}

const renderCache = new Map<string, Omit<RenderedShareCard, 'cacheHit'>>();
let renderCacheBytes = 0;
let cachedWordmarkInnerPath: string | null = null;

function getWordmarkPathSvg(publicDir: string): string {
  if (cachedWordmarkInnerPath !== null) return cachedWordmarkInnerPath;
  try {
    const svgPath = path.resolve(publicDir, 'mimi-wordmark-ink.svg');
    if (svgPath.startsWith(publicDir + path.sep) && fs.existsSync(svgPath)) {
      const raw = fs.readFileSync(svgPath, 'utf8');
      const pathMatch = raw.match(/<path\b[^>]*d="([^"]+)"[^>]*\/?>/i);
      if (pathMatch?.[1]) {
        cachedWordmarkInnerPath = pathMatch[1];
        return cachedWordmarkInnerPath;
      }
    }
  } catch {
    // Fall back to empty vector if wordmark file is unavailable
  }
  cachedWordmarkInnerPath = '';
  return cachedWordmarkInnerPath;
}

function escapeXml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapEditorialLines(text: string, maxCharsPerLine: number, maxLines: number): string[] {
  const words = String(text || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return ['Untitled Edition'];

  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (lines.length >= maxLines) {
        break;
      }
      current = word.length > maxCharsPerLine ? `${word.slice(0, maxCharsPerLine - 1)}…` : word;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  // If input had remaining words beyond maxLines, add clean ellipsis on final line
  const joinedWords = words.join(' ');
  const joinedLines = lines.join(' ');
  if (joinedLines.length < joinedWords.length && lines.length > 0) {
    const lastIdx = lines.length - 1;
    const trimmed = lines[lastIdx].replace(/[.,;:!?—-]+$/, '').trim();
    lines[lastIdx] = trimmed.endsWith('…') ? trimmed : `${trimmed.slice(0, maxCharsPerLine - 1)}…`;
  }

  return lines;
}

function isPrivateOrReservedIp(ip: string): boolean {
  const clean = ip.trim().toLowerCase();
  if (!clean) return true;

  // Handle IPv4-mapped IPv6 addresses like ::ffff:127.0.0.1
  if (clean.startsWith('::ffff:')) {
    return isPrivateOrReservedIp(clean.slice(7));
  }

  const version = net.isIP(clean);
  if (version === 4) {
    const parts = clean.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true; // Multicast & reserved
    return false;
  }

  if (version === 6) {
    if (clean === '::' || clean === '::1') return true;
    if (clean.startsWith('fc') || clean.startsWith('fd')) return true; // ULA
    if (clean.startsWith('fe8') || clean.startsWith('fe9') || clean.startsWith('fea') || clean.startsWith('feb')) {
      return true; // Link-local
    }
    if (clean.startsWith('ff')) return true; // Multicast
    return false;
  }

  return true;
}

async function assertSafeExternalUrl(rawUrl: string): Promise<URL> {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:') {
    throw new Error('Only HTTPS external cover URLs are permitted.');
  }
  const hostname = parsed.hostname.toLowerCase();
  if (
    !hostname ||
    hostname === 'localhost' ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    throw new Error('Disallowed cover image host.');
  }

  if (net.isIP(hostname)) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new Error('Private network IP addresses are not permitted.');
    }
    return parsed;
  }

  const records = await dnsLookup(hostname, { all: true });
  if (!records || records.length === 0) {
    throw new Error('Unable to resolve cover image host.');
  }
  for (const rec of records) {
    if (isPrivateOrReservedIp(rec.address)) {
      throw new Error('Cover host resolved to a private or reserved network address.');
    }
  }
  return parsed;
}

async function fetchSafeExternalImage(rawUrl: string): Promise<Buffer> {
  let currentUrl = rawUrl;
  for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop += 1) {
    const safeUrl = await assertSafeExternalUrl(currentUrl);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      const resp = await fetch(safeUrl.href, {
        method: 'GET',
        redirect: 'manual',
        headers: {
          Accept: 'image/png,image/jpeg,image/webp,image/svg+xml;q=0.8,*/*;q=0.5',
          'User-Agent': 'MimiEditorialShareRenderer/1.0 (+https://www.mimi.you)',
        },
        signal: controller.signal,
      });

      if (resp.status >= 300 && resp.status < 400) {
        const location = resp.headers.get('location');
        if (!location || hop === MAX_REDIRECT_HOPS) {
          throw new Error('Cover image redirect limit exceeded.');
        }
        currentUrl = new URL(location, safeUrl).href;
        continue;
      }

      if (!resp.ok) {
        throw new Error(`Cover image upstream returned HTTP ${resp.status}.`);
      }

      const contentType = (resp.headers.get('content-type') || '').toLowerCase();
      if (!contentType.startsWith('image/')) {
        throw new Error(`Unsupported cover content-type: ${contentType || 'unknown'}`);
      }

      const contentLength = Number(resp.headers.get('content-length') || 0);
      if (contentLength > MAX_COVER_BYTES) {
        throw new Error('Cover image exceeds maximum permitted byte size.');
      }

      const arrayBuffer = await resp.arrayBuffer();
      if (arrayBuffer.byteLength === 0 || arrayBuffer.byteLength > MAX_COVER_BYTES) {
        throw new Error('Cover image payload is empty or oversized.');
      }
      return Buffer.from(arrayBuffer);
    } finally {
      clearTimeout(timeout);
    }
  }
  throw new Error('Cover image fetch failed.');
}

/**
 * Loads the approved edition cover artwork from:
 * - inline base64 data:image/* URI
 * - local confined public/ asset path (/assets/* or /images/*)
 * - validated external HTTPS URL (with SSRF private-IP blocking)
 */
export async function loadApprovedCoverBuffer(
  coverUrl: string,
  publicDir: string = path.resolve(process.cwd(), 'public')
): Promise<Buffer | null> {
  const trimmed = String(coverUrl || '').trim();
  if (!trimmed) return null;

  // 1. Inline data:image/* base64 payload
  const dataMatch = trimmed.match(
    /^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,([A-Za-z0-9+/=\s]+)$/i
  );
  if (dataMatch) {
    const buf = Buffer.from(dataMatch[2].replace(/\s+/g, ''), 'base64');
    if (buf.byteLength === 0 || buf.byteLength > MAX_COVER_BYTES) return null;
    return buf;
  }

  // 2. Local project asset confined strictly inside public/ (or dist/ fallback)
  if (trimmed.startsWith('/assets/') || trimmed.startsWith('/images/')) {
    const cleanRel = trimmed.replace(/^\/+/, '');
    const resolvedPublic = path.resolve(publicDir, cleanRel);
    if (resolvedPublic.startsWith(publicDir + path.sep) && fs.existsSync(resolvedPublic)) {
      const stat = fs.statSync(resolvedPublic);
      if (stat.isFile() && stat.size > 0 && stat.size <= MAX_COVER_BYTES) {
        return fs.readFileSync(resolvedPublic);
      }
    }
    const distDir = path.resolve(process.cwd(), 'dist');
    const resolvedDist = path.resolve(distDir, cleanRel);
    if (resolvedDist.startsWith(distDir + path.sep) && fs.existsSync(resolvedDist)) {
      const stat = fs.statSync(resolvedDist);
      if (stat.isFile() && stat.size > 0 && stat.size <= MAX_COVER_BYTES) {
        return fs.readFileSync(resolvedDist);
      }
    }
    // Serverless fallback (e.g. Vercel Lambda where static public/assets live on edge CDN)
    if (process.env.VERCEL || process.env.NODE_ENV === 'production') {
      try {
        return await fetchSafeExternalImage(`https://www.mimi.you/${cleanRel}`);
      } catch {
        return null;
      }
    }
    return null;
  }

  // 3. External HTTPS cover artwork
  if (/^https:\/\//i.test(trimmed)) {
    return fetchSafeExternalImage(trimmed);
  }

  return null;
}

function setCachedRender(key: string, value: Omit<RenderedShareCard, 'cacheHit'>): void {
  const existing = renderCache.get(key);
  if (existing) {
    renderCache.delete(key);
    renderCacheBytes = Math.max(0, renderCacheBytes - (existing.buffer?.byteLength || 0));
  }
  const incomingBytes = value.buffer?.byteLength || 0;
  if (incomingBytes > MAX_CACHE_BYTES) {
    return;
  }
  while (
    renderCache.size > 0 &&
    (renderCache.size >= MAX_CACHE_ENTRIES || renderCacheBytes + incomingBytes > MAX_CACHE_BYTES)
  ) {
    const oldestKey = renderCache.keys().next().value;
    if (!oldestKey) break;
    const evicted = renderCache.get(oldestKey);
    renderCache.delete(oldestKey);
    if (evicted) {
      renderCacheBytes = Math.max(0, renderCacheBytes - (evicted.buffer?.byteLength || 0));
    }
  }
  renderCache.set(key, value);
  renderCacheBytes += incomingBytes;
}

export function clearEditorialShareCardCache(): void {
  renderCache.clear();
  renderCacheBytes = 0;
}

/**
 * Renders the Portrait 3:4 (1200×1600) Mimi Editorial Share Composition:
 * - Warm alabaster archival paper (#FAF8F5)
 * - Uncropped, framed approved edition cover artwork preserving original identity
 * - Editorial serif title, creator attribution, and authentic vector Mimi::you mark
 */
async function renderEditorialPortraitComposition(
  coverBuffer: Buffer,
  meta: ResolvedEditionShareMetadata,
  publicDir: string
): Promise<{ buffer: Buffer; width: number; height: number }> {
  const { width, height } = SHARE_CARD_DIMENSIONS.portrait; // 1200 x 1600
  const padX = 64;
  const frameX = padX;
  const frameY = 148;
  const frameW = width - padX * 2; // 1072
  const frameH = 1044;

  // Fit cover artwork cleanly inside the archival mat without cropping or distorting
  const innerMaxW = frameW - 44;
  const innerMaxH = frameH - 44;
  const resizedCover = await sharp(coverBuffer, { failOn: 'none' })
    .rotate()
    .resize(innerMaxW, innerMaxH, {
      fit: 'inside',
      withoutEnlargement: false,
    })
    .png()
    .toBuffer({ resolveWithObject: true });

  const coverW = resizedCover.info.width;
  const coverH = resizedCover.info.height;
  const coverLeft = Math.round(frameX + (frameW - coverW) / 2);
  const coverTop = Math.round(frameY + (frameH - coverH) / 2);

  const titleLines = wrapEditorialLines(meta.title, 26, 2);
  const titleFontSize = titleLines.length > 1 ? 52 : 60;
  const titleStartY = titleLines.length > 1 ? 1318 : 1344;
  const titleLineHeight = 64;

  const titleSvg = titleLines
    .map(
      (line, idx) =>
        `<text x="${padX}" y="${titleStartY + idx * titleLineHeight}" font-family="'Liberation Serif', 'DejaVu Serif', Georgia, serif" font-style="italic" font-size="${titleFontSize}" fill="#141413" letter-spacing="-0.4">${escapeXml(line)}</text>`
    )
    .join('\n');

  const creatorY = titleStartY + (titleLines.length - 1) * titleLineHeight + 52;
  const wordmarkPath = getWordmarkPathSvg(publicDir);

  // Authentic Mimi::you wordmark scaled crisply into bottom-right footer corner
  const wmScale = 1.15;
  const wmWidth = 114 * wmScale;
  const wmHeight = 71.38 * wmScale;
  const wmX = width - padX - wmWidth;
  const wmY = 1412;

  const svgOverlay = `
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" fill="#FAF8F5" />

  <!-- Outer archival border hairline -->
  <rect x="24" y="24" width="${width - 48}" height="${height - 48}" fill="none" stroke="#141413" stroke-opacity="0.10" stroke-width="1.5" />

  <!-- Top editorial running head -->
  <text x="${padX}" y="94" font-family="'JetBrains Mono', 'DejaVu Sans Mono', monospace" font-size="18" fill="#57544E" letter-spacing="3.2">${escapeXml(`MIMI STUDIO  ·  ${meta.editionLabel}`)}</text>
  <text x="${width - padX}" y="94" text-anchor="end" font-family="'JetBrains Mono', 'DejaVu Sans Mono', monospace" font-size="18" fill="#57544E" letter-spacing="2.4">mimi.you</text>
  <line x1="${padX}" y1="116" x2="${width - padX}" y2="116" stroke="#141413" stroke-opacity="0.22" stroke-width="1.5" />

  <!-- Archival gallery mat behind approved cover -->
  <rect x="${frameX}" y="${frameY}" width="${frameW}" height="${frameH}" fill="#F2EFE8" stroke="#141413" stroke-opacity="0.12" stroke-width="1.5" />

  <!-- Crisp tight hairline around the fitted cover plate -->
  <rect x="${coverLeft - 1}" y="${coverTop - 1}" width="${coverW + 2}" height="${coverH + 2}" fill="none" stroke="#141413" stroke-opacity="0.18" stroke-width="1.5" />

  <!-- Footer editorial typography plate -->
  <line x1="${padX}" y1="1232" x2="${width - padX}" y2="1232" stroke="#141413" stroke-opacity="0.22" stroke-width="1.5" />
  ${titleSvg}
  <text x="${padX}" y="${creatorY}" font-family="'JetBrains Mono', 'DejaVu Sans Mono', monospace" font-size="20" fill="#57544E" letter-spacing="2.4">${escapeXml(meta.creatorAttribution.toUpperCase())}</text>
  <text x="${padX}" y="1496" font-family="'JetBrains Mono', 'DejaVu Sans Mono', monospace" font-size="14.5" fill="#0D7A53" letter-spacing="1.8">${escapeXml(meta.provenanceLine || 'EDITION 001 · MIMI STUDIO')}</text>
  <text x="${padX}" y="1532" font-family="'JetBrains Mono', 'DejaVu Sans Mono', monospace" font-size="14" fill="#6E6B64" letter-spacing="2.2">MIMI STUDIO  ·  ARCHIVAL PROVENANCE</text>

  ${
    wordmarkPath
      ? `<g transform="translate(${wmX.toFixed(1)}, ${wmY.toFixed(1)}) scale(${wmScale})"><path fill="#141413" d="${wordmarkPath}" /></g>`
      : `<text x="${width - padX}" y="${wmY + 56}" text-anchor="end" font-family="'Liberation Serif', Georgia, serif" font-style="italic" font-size="42" fill="#141413">Mimi::you</text>`
  }
</svg>`.trim();

  const composed = await sharp(Buffer.from(svgOverlay))
    .composite([
      {
        input: resizedCover.data,
        left: coverLeft,
        top: coverTop,
      },
    ])
    .png({ compressionLevel: 8 })
    .toBuffer();

  return { buffer: composed, width, height };
}

/**
 * Renders the Landscape (1200×630) Mimi Editorial Share Composition for platforms
 * that prefer conventional 1.91:1 Open Graph dimensions.
 */
async function renderEditorialLandscapeComposition(
  coverBuffer: Buffer,
  meta: ResolvedEditionShareMetadata,
  publicDir: string
): Promise<{ buffer: Buffer; width: number; height: number }> {
  const { width, height } = SHARE_CARD_DIMENSIONS.landscape; // 1200 x 630
  const padX = 56;
  const frameX = 688;
  const frameY = 44;
  const frameW = 456;
  const frameH = 542;

  const innerMaxW = frameW - 32;
  const innerMaxH = frameH - 32;
  const resizedCover = await sharp(coverBuffer, { failOn: 'none' })
    .rotate()
    .resize(innerMaxW, innerMaxH, {
      fit: 'inside',
      withoutEnlargement: false,
    })
    .png()
    .toBuffer({ resolveWithObject: true });

  const coverW = resizedCover.info.width;
  const coverH = resizedCover.info.height;
  const coverLeft = Math.round(frameX + (frameW - coverW) / 2);
  const coverTop = Math.round(frameY + (frameH - coverH) / 2);

  const titleLines = wrapEditorialLines(meta.title, 22, 3);
  const titleFontSize = titleLines.length >= 3 ? 44 : 52;
  const titleLineHeight = titleLines.length >= 3 ? 54 : 62;
  const titleStartY = titleLines.length >= 3 ? 196 : 226;

  const titleSvg = titleLines
    .map(
      (line, idx) =>
        `<text x="${padX}" y="${titleStartY + idx * titleLineHeight}" font-family="'Liberation Serif', 'DejaVu Serif', Georgia, serif" font-style="italic" font-size="${titleFontSize}" fill="#141413" letter-spacing="-0.4">${escapeXml(line)}</text>`
    )
    .join('\n');

  const creatorY = titleStartY + (titleLines.length - 1) * titleLineHeight + 50;
  const wordmarkPath = getWordmarkPathSvg(publicDir);
  const wmScale = 0.78;
  const wmX = padX;
  const wmY = 514;

  const svgOverlay = `
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" fill="#FAF8F5" />
  <rect x="20" y="20" width="${width - 40}" height="${height - 40}" fill="none" stroke="#141413" stroke-opacity="0.10" stroke-width="1.5" />

  <!-- Left Editorial Column -->
  <text x="${padX}" y="82" font-family="'JetBrains Mono', 'DejaVu Sans Mono', monospace" font-size="14" fill="#57544E" letter-spacing="2.8">${escapeXml(`MIMI STUDIO  ·  ${meta.editionLabel}`)}</text>
  <line x1="${padX}" y1="102" x2="640" y2="102" stroke="#141413" stroke-opacity="0.22" stroke-width="1.5" />

  ${titleSvg}
  <text x="${padX}" y="${creatorY}" font-family="'JetBrains Mono', 'DejaVu Sans Mono', monospace" font-size="16" fill="#57544E" letter-spacing="2.0">${escapeXml(meta.creatorAttribution.toUpperCase())}</text>
  <text x="${padX}" y="472" font-family="'JetBrains Mono', 'DejaVu Sans Mono', monospace" font-size="11.5" fill="#0D7A53" letter-spacing="1.2">${escapeXml((meta.provenanceLine || 'EDITION 001 · MIMI STUDIO').slice(0, 74))}</text>

  <line x1="${padX}" y1="494" x2="640" y2="494" stroke="#141413" stroke-opacity="0.18" stroke-width="1.5" />
  ${
    wordmarkPath
      ? `<g transform="translate(${wmX}, ${wmY}) scale(${wmScale})"><path fill="#141413" d="${wordmarkPath}" /></g>`
      : `<text x="${padX}" y="556" font-family="'Liberation Serif', Georgia, serif" font-style="italic" font-size="34" fill="#141413">Mimi::you</text>`
  }
  <text x="640" y="554" text-anchor="end" font-family="'JetBrains Mono', 'DejaVu Sans Mono', monospace" font-size="15" fill="#6E6B64" letter-spacing="2.0">mimi.you</text>

  <!-- Right Archival Cover Mat -->
  <rect x="${frameX}" y="${frameY}" width="${frameW}" height="${frameH}" fill="#F2EFE8" stroke="#141413" stroke-opacity="0.12" stroke-width="1.5" />
  <rect x="${coverLeft - 1}" y="${coverTop - 1}" width="${coverW + 2}" height="${coverH + 2}" fill="none" stroke="#141413" stroke-opacity="0.18" stroke-width="1.5" />
</svg>`.trim();

  const composed = await sharp(Buffer.from(svgOverlay))
    .composite([
      {
        input: resizedCover.data,
        left: coverLeft,
        top: coverTop,
      },
    ])
    .png({ compressionLevel: 8 })
    .toBuffer();

  return { buffer: composed, width, height };
}

/**
 * Renders the 9:16 Vertical Story (1080×1920) Mimi Editorial Share Composition
 * for Instagram Stories, TikTok, Messages, and social sharing across mobile platforms.
 */
async function renderEditorialStoryComposition(
  coverBuffer: Buffer,
  meta: ResolvedEditionShareMetadata,
  publicDir: string
): Promise<{ buffer: Buffer; width: number; height: number }> {
  const { width, height } = SHARE_CARD_DIMENSIONS.story; // 1080 x 1920
  const padX = 64;
  const frameX = padX;
  const frameY = 176;
  const frameW = width - padX * 2; // 952
  const frameH = 1144;

  const innerMaxW = frameW - 44;
  const innerMaxH = frameH - 44;
  const resizedCover = await sharp(coverBuffer, { failOn: 'none' })
    .rotate()
    .resize(innerMaxW, innerMaxH, {
      fit: 'inside',
      withoutEnlargement: false,
    })
    .png()
    .toBuffer({ resolveWithObject: true });

  const coverW = resizedCover.info.width;
  const coverH = resizedCover.info.height;
  const coverLeft = Math.round(frameX + (frameW - coverW) / 2);
  const coverTop = Math.round(frameY + (frameH - coverH) / 2);

  const titleLines = wrapEditorialLines(meta.title, 22, 3);
  const titleFontSize = titleLines.length >= 3 ? 48 : titleLines.length === 2 ? 54 : 62;
  const titleLineHeight = titleLines.length >= 3 ? 58 : 66;
  const titleStartY = titleLines.length >= 3 ? 1446 : 1476;

  const titleSvg = titleLines
    .map(
      (line, idx) =>
        `<text x="${padX}" y="${titleStartY + idx * titleLineHeight}" font-family="'Liberation Serif', 'DejaVu Serif', Georgia, serif" font-style="italic" font-size="${titleFontSize}" fill="#141413" letter-spacing="-0.4">${escapeXml(line)}</text>`
    )
    .join('\n');

  const creatorY = titleStartY + (titleLines.length - 1) * titleLineHeight + 54;
  const wordmarkPath = getWordmarkPathSvg(publicDir);

  const wmScale = 1.05;
  const wmWidth = 114 * wmScale;
  const wmX = width - padX - wmWidth;
  const wmY = 1742;

  const svgOverlay = `
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" fill="#FAF8F5" />
  <rect x="24" y="24" width="${width - 48}" height="${height - 48}" fill="none" stroke="#141413" stroke-opacity="0.10" stroke-width="1.5" />

  <!-- Top running head -->
  <text x="${padX}" y="108" font-family="'JetBrains Mono', 'DejaVu Sans Mono', monospace" font-size="17" fill="#57544E" letter-spacing="3.0">${escapeXml(`MIMI STUDIO  ·  ${meta.editionLabel}`)}</text>
  <text x="${width - padX}" y="108" text-anchor="end" font-family="'JetBrains Mono', 'DejaVu Sans Mono', monospace" font-size="17" fill="#57544E" letter-spacing="2.2">9:16</text>
  <line x1="${padX}" y1="136" x2="${width - padX}" y2="136" stroke="#141413" stroke-opacity="0.22" stroke-width="1.5" />

  <!-- Archival gallery mat behind cover -->
  <rect x="${frameX}" y="${frameY}" width="${frameW}" height="${frameH}" fill="#F2EFE8" stroke="#141413" stroke-opacity="0.12" stroke-width="1.5" />
  <rect x="${coverLeft - 1}" y="${coverTop - 1}" width="${coverW + 2}" height="${coverH + 2}" fill="none" stroke="#141413" stroke-opacity="0.18" stroke-width="1.5" />

  <!-- Editorial title & provenance footer -->
  <line x1="${padX}" y1="1366" x2="${width - padX}" y2="1366" stroke="#141413" stroke-opacity="0.22" stroke-width="1.5" />
  ${titleSvg}
  <text x="${padX}" y="${creatorY}" font-family="'JetBrains Mono', 'DejaVu Sans Mono', monospace" font-size="19" fill="#57544E" letter-spacing="2.2">${escapeXml(meta.creatorAttribution.toUpperCase())}</text>

  <line x1="${padX}" y1="1712" x2="${width - padX}" y2="1712" stroke="#141413" stroke-opacity="0.14" stroke-width="1.5" />
  <text x="${padX}" y="1772" font-family="'JetBrains Mono', 'DejaVu Sans Mono', monospace" font-size="13.5" fill="#0D7A53" letter-spacing="1.3">${escapeXml((meta.provenanceLine || 'EDITION 001 · MIMI STUDIO').slice(0, 74))}</text>
  <text x="${padX}" y="1808" font-family="'JetBrains Mono', 'DejaVu Sans Mono', monospace" font-size="14" fill="#6E6B64" letter-spacing="2.0">${escapeXml(meta.canonicalUrl.replace(/^https?:\/\//i, '').slice(0, 48))}</text>

  ${
    wordmarkPath
      ? `<g transform="translate(${wmX.toFixed(1)}, ${wmY.toFixed(1)}) scale(${wmScale})"><path fill="#141413" d="${wordmarkPath}" /></g>`
      : `<text x="${width - padX}" y="1806" text-anchor="end" font-family="'Liberation Serif', Georgia, serif" font-style="italic" font-size="38" fill="#141413">Mimi::you</text>`
  }
</svg>`.trim();

  const composed = await sharp(Buffer.from(svgOverlay))
    .composite([
      {
        input: resizedCover.data,
        left: coverLeft,
        top: coverTop,
      },
    ])
    .png({ compressionLevel: 8 })
    .toBuffer();

  return { buffer: composed, width, height };
}

/**
 * Renders the Native Cover mode: preserves the actual approved edition cover artwork
 * cleanly without adding graphic overlays, frames, or text.
 */
async function renderNativeCover(
  coverBuffer: Buffer
): Promise<{ buffer: Buffer; width: number; height: number }> {
  const rendered = await sharp(coverBuffer, { failOn: 'none' })
    .rotate()
    .resize(1600, 1600, {
      fit: 'inside',
      withoutEnlargement: true,
    })
    .png({ compressionLevel: 8 })
    .toBuffer({ resolveWithObject: true });

  return {
    buffer: rendered.data,
    width: rendered.info.width,
    height: rendered.info.height,
  };
}

function escapeSvgText(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrapSvgLines(text: string, maxChars: number, maxLines: number): string[] {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      if (lines.length >= maxLines - 1) {
        current = word;
        break;
      }
      current = word;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines;
}

async function renderCalibrationShareCardComposition(
  meta: ResolvedEditionShareMetadata,
  aspect: ShareCardAspect
): Promise<{ buffer: Buffer; width: number; height: number }> {
  const { width, height } = SHARE_CARD_DIMENSIONS[aspect];
  const card = meta.calibrationCard;
  const ground = card.swatches[0]?.hex || '#FBF9F5';
  const surface = card.swatches[1]?.hex || '#EBE6DF';
  const ink = card.swatches[2]?.hex || '#1C1917';
  const accent = card.swatches[3]?.hex || '#6D3D2E';
  const isLandscape = aspect === 'landscape';
  const pad = isLandscape ? 64 : 84;
  const titleFontSize = isLandscape ? 58 : aspect === 'story' ? 84 : 74;
  const maxTitleChars = isLandscape ? 30 : 22;
  const titleLines = wrapSvgLines(meta.title, maxTitleChars, 3);
  const descLines = wrapSvgLines(meta.description, isLandscape ? 64 : 44, isLandscape ? 2 : 3);
  const svgFontFamily = card.cssStack.toLowerCase().includes('mono')
    ? 'monospace'
    : card.cssStack.toLowerCase().includes('sans')
    ? 'sans-serif'
    : 'Georgia, serif';

  const swatchGap = 18;
  const totalSwatchWidth = width - pad * 2;
  const swatchWidth = Math.floor((totalSwatchWidth - swatchGap * 3) / 4);
  const swatchHeight = isLandscape ? 110 : aspect === 'story' ? 210 : 185;
  const swatchTop = isLandscape ? height - pad - swatchHeight - 62 : height - pad - swatchHeight - 130;

  const swatchesSvg = card.swatches
    .slice(0, 4)
    .map((sw, idx) => {
      const x = pad + idx * (swatchWidth + swatchGap);
      return `
        <g>
          <rect x="${x}" y="${swatchTop}" width="${swatchWidth}" height="${swatchHeight}" rx="14" fill="${sw.hex}" stroke="${ink}" stroke-opacity="0.14" stroke-width="1.5" />
          <text x="${x}" y="${swatchTop + swatchHeight + 28}" font-family="monospace" font-size="${isLandscape ? 16 : 20}" fill="${ink}" letter-spacing="1">${escapeSvgText(sw.hex)}</text>
          <text x="${x}" y="${swatchTop + swatchHeight + 50}" font-family="sans-serif" font-size="${isLandscape ? 13 : 16}" fill="${ink}" fill-opacity="0.62">${escapeSvgText(sw.label)}</text>
        </g>
      `;
    })
    .join('\n');

  const titleStartY = isLandscape ? 168 : aspect === 'story' ? 390 : 300;
  const titleSvg = titleLines
    .map(
      (line, idx) =>
        `<text x="${pad}" y="${titleStartY + idx * (titleFontSize * 1.12)}" font-family="${svgFontFamily}" font-size="${titleFontSize}" font-weight="500" fill="${ink}">${escapeSvgText(line)}</text>`
    )
    .join('\n');

  const descStartY = titleStartY + titleLines.length * (titleFontSize * 1.12) + (isLandscape ? 24 : 38);
  const descSvg = descLines
    .map(
      (line, idx) =>
        `<text x="${pad}" y="${descStartY + idx * (isLandscape ? 28 : 38)}" font-family="sans-serif" font-size="${isLandscape ? 20 : 27}" fill="${ink}" fill-opacity="0.72">${escapeSvgText(line)}</text>`
    )
    .join('\n');

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      <rect width="${width}" height="${height}" fill="${ground}" />
      <rect x="${pad - 24}" y="${pad - 24}" width="${width - (pad - 24) * 2}" height="${height - (pad - 24) * 2}" rx="28" fill="${surface}" fill-opacity="0.32" stroke="${ink}" stroke-opacity="0.14" stroke-width="1.5" />
      <rect x="${pad}" y="${pad}" width="54" height="5" fill="${accent}" />
      <text x="${pad}" y="${pad + 34}" font-family="monospace" font-size="${isLandscape ? 15 : 19}" fill="${ink}" fill-opacity="0.65" letter-spacing="2.2">EDITORIAL CALIBRATION · 1 TYPE · 4 REGISTERS</text>
      <text x="${width - pad}" y="${pad + 34}" text-anchor="end" font-family="monospace" font-size="${isLandscape ? 15 : 19}" fill="${ink}" fill-opacity="0.65" letter-spacing="1.6">${escapeSvgText(meta.creatorAttribution.toUpperCase())}</text>
      ${titleSvg}
      ${descSvg}
      <text x="${pad}" y="${swatchTop - 22}" font-family="monospace" font-size="${isLandscape ? 14 : 18}" fill="${ink}" fill-opacity="0.58" letter-spacing="1.6">TYPE: ${escapeSvgText(card.primaryTypeface.toUpperCase())} · ${escapeSvgText(card.directionLabel.toUpperCase())}</text>
      ${swatchesSvg}
      ${card.citationLine ? `<text x="${pad}" y="${height - pad + 4}" font-family="monospace" font-size="${isLandscape ? 12 : 15}" fill="${ink}" fill-opacity="0.52">${escapeSvgText(card.citationLine)}</text>` : ''}
    </svg>
  `;

  const buffer = await sharp(Buffer.from(svg)).png({ quality: 92 }).toBuffer();
  return { buffer, width, height };
}

/**
 * Dynamic Editorial Share Card Renderer with deterministic cover-version caching.
 */
export async function renderEditorialShareCard(params: {
  meta: ResolvedEditionShareMetadata;
  mode?: ShareCardRenderMode;
  aspect?: ShareCardAspect;
  publicDir?: string;
}): Promise<RenderedShareCard | null> {
  const mode = params.mode || params.meta.renderMode;
  const aspect = params.aspect || params.meta.aspect;
  const publicDir = params.publicDir || path.resolve(process.cwd(), 'public');

  const cacheKey = `${params.meta.editionId}:${params.meta.coverVersion}:${mode}:${aspect}`;
  const cached = renderCache.get(cacheKey);
  if (cached) {
    renderCache.delete(cacheKey);
    renderCache.set(cacheKey, cached);
    return { ...cached, cacheHit: true };
  }

  let rendered: { buffer: Buffer; width: number; height: number };
  if (mode === 'calibration') {
    rendered = await renderCalibrationShareCardComposition(params.meta, aspect);
  } else {
    if (!params.meta.hasApprovedCover || !params.meta.approvedCoverUrl) {
      return null;
    }
    const coverBuffer = await loadApprovedCoverBuffer(params.meta.approvedCoverUrl, publicDir);
    if (!coverBuffer) {
      return null;
    }
    rendered =
      mode === 'native'
        ? await renderNativeCover(coverBuffer)
        : aspect === 'landscape'
        ? await renderEditorialLandscapeComposition(coverBuffer, params.meta, publicDir)
        : aspect === 'story'
        ? await renderEditorialStoryComposition(coverBuffer, params.meta, publicDir)
        : await renderEditorialPortraitComposition(coverBuffer, params.meta, publicDir);
  }

  const etag = `"mimi-og-${params.meta.coverVersion}-${mode}-${aspect}"`;
  const entry: Omit<RenderedShareCard, 'cacheHit'> = {
    buffer: rendered.buffer,
    contentType: 'image/png',
    width: rendered.width,
    height: rendered.height,
    etag,
    mode,
    aspect,
    coverVersion: params.meta.coverVersion,
  };
  setCachedRender(cacheKey, entry);
  return { ...entry, cacheHit: false };
}

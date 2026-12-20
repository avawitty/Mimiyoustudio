import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { lookup as dnsLookup } from 'node:dns/promises';
import sharp from 'sharp';
import {
  DEFAULT_MIMI_ORIGIN,
  DEFAULT_STAND_THEME,
  formatIssnSerial,
  isCustomDomainVerified,
  normalizeStandDomain,
  normalizeStandHandle,
  sanitizeHexColor,
  type PublicStandEditionSummary,
  type PublicStandSnapshot,
  type StandBrandLikenessTheme,
} from '../utils/standConfig';

const MAX_CACHE_ENTRIES = 24;
const MAX_CACHE_BYTES = 12 * 1024 * 1024;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 5000;

try {
  sharp.cache({ memory: 24, files: 0, items: 16 });
  sharp.concurrency(2);
} catch {
  // ignore in test mocks
}

export interface RenderedStandOgCard {
  buffer: Buffer;
  contentType: 'image/png';
  width: 1200;
  height: 630;
  etag: string;
  renderMs: number;
  cacheHit: boolean;
}

const ogCache = new Map<string, Omit<RenderedStandOgCard, 'cacheHit' | 'renderMs'>>();
let ogCacheBytes = 0;

export function escapeXmlText(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function escapeHtmlAttr(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function wrapLines(text: string, maxChars: number, maxLines: number): string[] {
  const words = String(text || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const cand = cur ? `${cur} ${w}` : w;
    if (cand.length <= maxChars) {
      cur = cand;
    } else {
      if (cur) lines.push(cur);
      if (lines.length >= maxLines) break;
      cur = w.length > maxChars ? `${w.slice(0, maxChars - 1)}…` : w;
    }
  }
  if (cur && lines.length < maxLines) {
    lines.push(cur);
  }
  const joinedWords = words.join(' ');
  const joinedLines = lines.join(' ');
  if (joinedLines.length < joinedWords.length && lines.length > 0) {
    const last = lines.length - 1;
    const trimmed = lines[last].replace(/[.,;:!?—-]+$/, '').trim();
    lines[last] = trimmed.endsWith('…') ? trimmed : `${trimmed.slice(0, maxChars - 1)}…`;
  }
  return lines;
}

function isPrivateOrReservedIp(ip: string): boolean {
  const clean = ip.trim().toLowerCase();
  if (!clean) return true;
  if (clean.startsWith('::ffff:')) return isPrivateOrReservedIp(clean.slice(7));
  const version = net.isIP(clean);
  if (version === 4) {
    const [a, b] = clean.split('.').map(Number);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  if (version === 6) {
    if (clean === '::1' || clean === '::' || clean.startsWith('fc') || clean.startsWith('fd') || clean.startsWith('fe80')) {
      return true;
    }
    return false;
  }
  return true;
}

const MAX_DATA_URL_IMAGE_BYTES = 2 * 1024 * 1024;
const RASTER_DATA_URL_RE = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\s]+)$/i;

export function decodeSafeRasterDataUrl(raw: string): Buffer | null {
  const match = RASTER_DATA_URL_RE.exec(String(raw || '').trim());
  if (!match) return null;
  const b64 = match[2].replace(/\s+/g, '');
  if (!b64) return null;
  const estimatedBytes = Math.floor((b64.length * 3) / 4);
  if (estimatedBytes <= 0 || estimatedBytes > MAX_DATA_URL_IMAGE_BYTES) return null;
  try {
    const buf = Buffer.from(b64, 'base64');
    if (buf.byteLength === 0 || buf.byteLength > MAX_DATA_URL_IMAGE_BYTES) return null;
    return buf;
  } catch {
    return null;
  }
}

async function fetchSafeCoverBuffer(
  rawUrl: string,
  publicDir: string
): Promise<Buffer | null> {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return null;

  // Uploaded raster image data URL (strictly PNG/JPEG/WebP, never SVG)
  if (trimmed.toLowerCase().startsWith('data:')) {
    return decodeSafeRasterDataUrl(trimmed);
  }

  // Local public asset path (strict path confinement)
  if (trimmed.startsWith('/')) {
    const rel = trimmed.replace(/^\/+/, '').split(/[?#]/)[0];
    const resolved = path.resolve(publicDir, rel);
    if (!resolved.startsWith(path.resolve(publicDir) + path.sep)) return null;
    if (!fs.existsSync(resolved)) return null;
    try {
      const buf = fs.readFileSync(resolved);
      if (buf.byteLength > 0 && buf.byteLength <= MAX_IMAGE_BYTES) return buf;
    } catch {
      return null;
    }
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
  const host = parsed.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) return null;

  try {
    const records = await dnsLookup(host, { all: true });
    if (!records.length || records.some((r) => isPrivateOrReservedIp(r.address))) {
      return null;
    }
  } catch {
    return null;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    let currentUrl = parsed;
    let resp: Response | null = null;
    const MAX_REDIRECTS = 2;

    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      const currentHost = currentUrl.hostname.toLowerCase();
      if (
        (currentUrl.protocol !== 'https:' && currentUrl.protocol !== 'http:') ||
        currentHost === 'localhost' ||
        currentHost.endsWith('.local') ||
        currentHost.endsWith('.internal')
      ) {
        return null;
      }
      if (hop > 0) {
        const hopRecords = await dnsLookup(currentHost, { all: true }).catch(() => []);
        if (!hopRecords.length || hopRecords.some((r) => isPrivateOrReservedIp(r.address))) {
          return null;
        }
      }

      resp = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          Accept: 'image/png,image/jpeg,image/webp,image/*;q=0.8',
          'User-Agent': 'MimiStandOgRenderer/1.0 (+https://www.mimi.you)',
        },
      });

      if (resp.status >= 300 && resp.status < 400) {
        const location = resp.headers.get('location');
        if (!location || hop === MAX_REDIRECTS) return null;
        try {
          currentUrl = new URL(location, currentUrl);
        } catch {
          return null;
        }
        continue;
      }
      break;
    }

    if (!resp || !resp.ok) return null;
    const ct = (resp.headers.get('content-type') || '').toLowerCase();
    if (!ct.startsWith('image/') || ct.includes('svg')) return null;
    const arr = await resp.arrayBuffer();
    if (arr.byteLength === 0 || arr.byteLength > MAX_IMAGE_BYTES) return null;
    return Buffer.from(arr);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function renderStandPrintHouseOgCard(params: {
  stand: PublicStandSnapshot;
  editions: PublicStandEditionSummary[];
  issue?: PublicStandEditionSummary | null;
  publicDir?: string;
}): Promise<RenderedStandOgCard> {
  const startedAt = Date.now();
  const { stand, editions, issue } = params;
  const publicDir = params.publicDir || path.resolve(process.cwd(), 'public');
  const theme: StandBrandLikenessTheme = {
    ...DEFAULT_STAND_THEME,
    ...(stand.resolvedTheme || {}),
  };

  const paperTint = sanitizeHexColor(theme.paperTint, DEFAULT_STAND_THEME.paperTint);
  const inkColor = sanitizeHexColor(theme.inkColor, DEFAULT_STAND_THEME.inkColor);
  const accentColor = sanitizeHexColor(theme.accentColor, DEFAULT_STAND_THEME.accentColor);
  const mutedInkColor = sanitizeHexColor(theme.mutedInkColor, DEFAULT_STAND_THEME.mutedInkColor);
  const borderColor = sanitizeHexColor(theme.borderColor, DEFAULT_STAND_THEME.borderColor);

  const handle = normalizeStandHandle(stand.handle || 'curator');
  const issnSerial = stand.issnSerial || formatIssnSerial(handle);
  const hasCustomDomain = isCustomDomainVerified(stand.customDomain);
  const displayDomain =
    hasCustomDomain && stand.customDomain?.domain
      ? normalizeStandDomain(stand.customDomain.domain)
      : `mimi.you/@${handle}`;

  const isCustomOg = !issue && stand.ogConfig?.mode === 'custom';
  const headline = issue
    ? issue.title
    : isCustomOg && stand.ogConfig.customTitle
    ? stand.ogConfig.customTitle
    : stand.publicationTitle || `@${handle} Stand`;

  const description = issue
    ? issue.editorsNote || issue.subtitle || stand.curatorStatement
    : isCustomOg && stand.ogConfig.customDescription
    ? stand.ogConfig.customDescription
    : stand.curatorStatement || 'Archival print-house editions & bound zine monographs.';

  const coverCandidate = issue
    ? issue.coverImageUrl
    : isCustomOg && stand.ogConfig.customImageUrl
    ? stand.ogConfig.customImageUrl
    : editions.find((e) => e.slug === stand.pinnedIssueSlug)?.coverImageUrl ||
      editions[0]?.coverImageUrl ||
      '';

  const isCustomFullBleed = Boolean(isCustomOg && stand.ogConfig.customImageUrl);

  const cacheKey = crypto
    .createHash('sha1')
    .update(
      JSON.stringify({
        paperTint,
        inkColor,
        accentColor,
        mutedInkColor,
        borderColor,
        fontPairing: theme.fontPairing,
        paperGrain: theme.paperGrain,
        issnSerial,
        displayDomain,
        headline,
        description,
        coverCandidate,
        isCustomFullBleed,
        editionCount: editions.length,
        issueNum: issue?.issueNumber || '',
      })
    )
    .digest('hex');

  const cached = ogCache.get(cacheKey);
  if (cached) {
    ogCache.delete(cacheKey);
    ogCache.set(cacheKey, cached);
    return {
      ...cached,
      renderMs: Date.now() - startedAt,
      cacheHit: true,
    };
  }

  const coverRaw = coverCandidate
    ? await fetchSafeCoverBuffer(coverCandidate, publicDir)
    : null;

  // When a user selects Custom OG Mode with an uploaded/custom image, serve a crisp full-bleed 1200x630 PNG
  if (isCustomFullBleed && coverRaw) {
    try {
      const fullBleedBuffer = await sharp(coverRaw)
        .rotate()
        .resize(1200, 630, { fit: 'cover', position: 'centre' })
        .png({ compressionLevel: 8 })
        .toBuffer();

      const etag = `"stand-og-${cacheKey.slice(0, 16)}"`;
      const entry: Omit<RenderedStandOgCard, 'cacheHit' | 'renderMs'> = {
        buffer: fullBleedBuffer,
        contentType: 'image/png',
        width: 1200,
        height: 630,
        etag,
      };
      ogCache.set(cacheKey, entry);
      ogCacheBytes += fullBleedBuffer.byteLength;
      while (ogCache.size > MAX_CACHE_ENTRIES || ogCacheBytes > MAX_CACHE_BYTES) {
        const oldestKey = ogCache.keys().next().value;
        if (!oldestKey) break;
        const old = ogCache.get(oldestKey);
        if (old) ogCacheBytes -= old.buffer.byteLength;
        ogCache.delete(oldestKey);
      }
      return {
        ...entry,
        renderMs: Date.now() - startedAt,
        cacheHit: false,
      };
    } catch {
      // Fall back to standard Print-House SVG card if custom image fails to decode
    }
  }

  let coverPng: Buffer | null = null;
  if (coverRaw) {
    try {
      coverPng = await sharp(coverRaw)
        .rotate()
        .resize(360, 468, { fit: 'cover', position: 'centre' })
        .png({ compressionLevel: 7 })
        .toBuffer();
    } catch {
      coverPng = null;
    }
  }

  const hasCover = Boolean(coverPng);
  const textMaxChars = hasCover ? 22 : 34;
  const titleLines = wrapLines(headline, textMaxChars, 3);
  const descLines = wrapLines(description, hasCover ? 48 : 74, 3);

  const serifFamily =
    theme.fontPairing === 'im_fell_ibm'
      ? "'IM Fell English', 'DejaVu Serif', Georgia, serif"
      : "'Cormorant Garamond', 'DejaVu Serif', Georgia, serif";
  const monoFamily = "'JetBrains Mono', 'DejaVu Sans Mono', monospace";

  const titleStartY = 205;
  const titleLineHeight = 64;
  const titleSvg = titleLines
    .map(
      (line, idx) =>
        `<text x="72" y="${titleStartY + idx * titleLineHeight}" font-family="${serifFamily}" font-size="56" font-style="italic" font-weight="400" fill="${inkColor}">${escapeXmlText(
          line
        )}</text>`
    )
    .join('\n');

  const descStartY = titleStartY + Math.max(1, titleLines.length) * titleLineHeight + 28;
  const descSvg = descLines
    .map(
      (line, idx) =>
        `<text x="72" y="${descStartY + idx * 30}" font-family="${serifFamily}" font-size="22" fill="${mutedInkColor}">${escapeXmlText(
          line
        )}</text>`
    )
    .join('\n');

  const grainOpacity = Math.max(0, Math.min(0.14, (theme.paperGrain ?? 0.28) * 0.24)).toFixed(3);
  const editionBadge = issue
    ? `${issue.issueNumber || 'EDITION'} · ${issue.plateCount} PLATES`
    : `${editions.length} ${editions.length === 1 ? 'BOUND EDITION' : 'BOUND EDITIONS'} · ARCHIVAL STAND`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <filter id="paperGrain" x="0%" y="0%" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.82" numOctaves="3" stitchTiles="stitch" />
      <feColorMatrix type="saturate" values="0" />
    </filter>
  </defs>

  <rect width="1200" height="630" fill="${paperTint}" />
  <rect width="1200" height="630" filter="url(#paperGrain)" opacity="${grainOpacity}" />

  <!-- Outer archival folio rule -->
  <rect x="28" y="28" width="1144" height="574" rx="6" fill="none" stroke="${borderColor}" stroke-width="1.5" />
  <line x1="72" y1="110" x2="${hasCover ? 738 : 1128}" y2="110" stroke="${borderColor}" stroke-width="1" />
  <line x1="72" y1="532" x2="${hasCover ? 738 : 1128}" y2="532" stroke="${borderColor}" stroke-width="1" />

  <!-- Top masthead colophon bar -->
  <circle cx="80" cy="76" r="5" fill="${accentColor}" />
  <text x="98" y="81" font-family="${monoFamily}" font-size="14" font-weight="700" letter-spacing="2.6" fill="${accentColor}">${escapeXmlText(
    issnSerial
  )}</text>
  <text x="${hasCover ? 738 : 1128}" y="81" text-anchor="end" font-family="${monoFamily}" font-size="13" letter-spacing="1.8" fill="${mutedInkColor}">${escapeXmlText(
    editionBadge
  )}</text>

  <!-- Main editorial title & curator statement -->
  ${titleSvg}
  ${descSvg}

  <!-- Bottom archival colophon footer -->
  <text x="72" y="568" font-family="${monoFamily}" font-size="15" font-weight="700" letter-spacing="1.8" fill="${inkColor}">${escapeXmlText(
    displayDomain
  )}</text>
  <text x="${hasCover ? 738 : 1128}" y="568" text-anchor="end" font-family="${monoFamily}" font-size="13" letter-spacing="2.0" fill="${mutedInkColor}">MIMI.YOU // PRINT HOUSE</text>

  ${
    hasCover
      ? `<rect x="786" y="76" width="368" height="476" rx="4" fill="${paperTint}" stroke="${borderColor}" stroke-width="1.5" />`
      : ''
  }
</svg>`;

  const baseBuffer = await sharp(Buffer.from(svg))
    .png({ compressionLevel: 8 })
    .toBuffer();

  const finalBuffer = coverPng
    ? await sharp(baseBuffer)
        .composite([{ input: coverPng, left: 790, top: 80 }])
        .png({ compressionLevel: 8 })
        .toBuffer()
    : baseBuffer;

  const etag = `"stand-og-${cacheKey.slice(0, 16)}"`;
  const entry: Omit<RenderedStandOgCard, 'cacheHit' | 'renderMs'> = {
    buffer: finalBuffer,
    contentType: 'image/png',
    width: 1200,
    height: 630,
    etag,
  };

  ogCache.set(cacheKey, entry);
  ogCacheBytes += finalBuffer.byteLength;
  while (ogCache.size > MAX_CACHE_ENTRIES || ogCacheBytes > MAX_CACHE_BYTES) {
    const oldestKey = ogCache.keys().next().value;
    if (!oldestKey) break;
    const old = ogCache.get(oldestKey);
    if (old) ogCacheBytes -= old.buffer.byteLength;
    ogCache.delete(oldestKey);
  }

  return {
    ...entry,
    renderMs: Date.now() - startedAt,
    cacheHit: false,
  };
}

export function buildStandRssXml(params: {
  stand: PublicStandSnapshot;
  editions: PublicStandEditionSummary[];
  canonicalStandUrl: string;
  assetOrigin?: string;
}): string {
  const { stand, editions, canonicalStandUrl } = params;
  const assetOrigin = (params.assetOrigin || DEFAULT_MIMI_ORIGIN).replace(/\/+$/, '');
  const cleanStandUrl = canonicalStandUrl.replace(/\/+$/, '');
  const feedSelfUrl = `${cleanStandUrl}/feed.xml`;
  const customActive = isCustomDomainVerified(stand.customDomain);
  const accentColor = sanitizeHexColor(
    stand.resolvedTheme?.accentColor,
    DEFAULT_STAND_THEME.accentColor
  );
  const paperTint = sanitizeHexColor(
    stand.resolvedTheme?.paperTint,
    DEFAULT_STAND_THEME.paperTint
  );

  const sorted = [...editions]
    .filter((e) => e.visibility === 'public')
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());

  const itemsXml = sorted
    .map((issue) => {
      const issueUrl = customActive
        ? `${cleanStandUrl}/${encodeURIComponent(issue.slug)}`
        : `${cleanStandUrl}/${encodeURIComponent(issue.slug)}`;
      const pubDate = Number.isNaN(new Date(issue.publishedAt).getTime())
        ? new Date().toUTCString()
        : new Date(issue.publishedAt).toUTCString();
      const rawCover = issue.coverImageUrl || '';
      const absoluteCover = rawCover.startsWith('http://') || rawCover.startsWith('https://')
        ? rawCover
        : rawCover.startsWith('/')
        ? `${assetOrigin}${rawCover}`
        : `${assetOrigin}/api/stand/${encodeURIComponent(stand.handle)}/og-image?issue=${encodeURIComponent(issue.slug)}`;
      const summary = issue.editorsNote || issue.subtitle || `${issue.title} — ${issue.plateCount} archival plates.`;
      const descriptionHtml = `${escapeXmlText(summary)} — <a href="${escapeXmlText(issueUrl)}">Read Full Edition on Stand ↗</a>`;

      const categoriesXml = issue.tags
        .slice(0, 5)
        .map((t) => `\n      <category>${escapeXmlText(t)}</category>`)
        .join('');

      return `    <item>
      <title>${escapeXmlText(issue.title)}</title>
      <link>${escapeXmlText(issueUrl)}</link>
      <guid isPermaLink="true">${escapeXmlText(issueUrl)}</guid>
      <pubDate>${escapeXmlText(pubDate)}</pubDate>
      <description>${escapeXmlText(descriptionHtml)}</description>
      <enclosure url="${escapeXmlText(absoluteCover)}" length="0" type="image/jpeg" />
      <media:content url="${escapeXmlText(absoluteCover)}" medium="image" />${categoriesXml}
    </item>`;
    })
    .join('\n');

  const lastBuildDate = sorted[0]?.publishedAt
    ? new Date(sorted[0].publishedAt).toUTCString()
    : new Date().toUTCString();

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/" xmlns:mimi="https://www.mimi.you/ns/stand">
  <channel>
    <title>${escapeXmlText(stand.publicationTitle || `@${stand.handle} Stand`)}</title>
    <link>${escapeXmlText(cleanStandUrl)}</link>
    <description>${escapeXmlText(stand.curatorStatement || 'Archival zine editions published via mimi.you.')}</description>
    <language>en-us</language>
    <lastBuildDate>${escapeXmlText(lastBuildDate)}</lastBuildDate>
    <generator>mimi.you Print-House Stand</generator>
    <atom:link href="${escapeXmlText(feedSelfUrl)}" rel="self" type="application/rss+xml" />
    <mimi:issn>${escapeXmlText(stand.issnSerial || formatIssnSerial(stand.handle))}</mimi:issn>
    <mimi:accentColor>${escapeXmlText(accentColor)}</mimi:accentColor>
    <mimi:paperTint>${escapeXmlText(paperTint)}</mimi:paperTint>
${itemsXml}
  </channel>
</rss>
`;
}

export interface StandJsonFeedItem {
  id: string;
  url: string;
  title: string;
  summary: string;
  content_html: string;
  image: string;
  date_published: string;
  tags: string[];
}

export interface StandJsonFeedDocument {
  version: string;
  title: string;
  home_page_url: string;
  feed_url: string;
  description: string;
  icon: string;
  authors: Array<{ name: string; url: string }>;
  _mimi_brand_likeness: Record<string, unknown>;
  items: StandJsonFeedItem[];
}

export function buildStandJsonFeed(params: {
  stand: PublicStandSnapshot;
  editions: PublicStandEditionSummary[];
  canonicalStandUrl: string;
  assetOrigin?: string;
}): StandJsonFeedDocument {
  const { stand, editions, canonicalStandUrl } = params;
  const assetOrigin = (params.assetOrigin || DEFAULT_MIMI_ORIGIN).replace(/\/+$/, '');
  const cleanStandUrl = canonicalStandUrl.replace(/\/+$/, '');

  const sorted = [...editions]
    .filter((e) => e.visibility === 'public')
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());

  return {
    version: 'https://jsonfeed.org/version/1.1',
    title: stand.publicationTitle || `@${stand.handle} Stand`,
    home_page_url: cleanStandUrl,
    feed_url: `${cleanStandUrl}/feed.json`,
    description: stand.curatorStatement || 'Archival zine editions published via mimi.you.',
    icon: `${assetOrigin}/api/stand/${encodeURIComponent(stand.handle)}/og-image`,
    authors: [
      {
        name: stand.publicationTitle || `@${stand.handle}`,
        url: cleanStandUrl,
      },
    ],
    _mimi_brand_likeness: {
      issn: stand.issnSerial || formatIssnSerial(stand.handle),
      paperTint: stand.resolvedTheme?.paperTint || DEFAULT_STAND_THEME.paperTint,
      inkColor: stand.resolvedTheme?.inkColor || DEFAULT_STAND_THEME.inkColor,
      accentColor: stand.resolvedTheme?.accentColor || DEFAULT_STAND_THEME.accentColor,
      fontPairing: stand.resolvedTheme?.fontPairing || DEFAULT_STAND_THEME.fontPairing,
      layoutMode: stand.layoutMode,
    },
    items: sorted.map((issue) => {
      const issueUrl = `${cleanStandUrl}/${encodeURIComponent(issue.slug)}`;
      const rawCover = issue.coverImageUrl || '';
      const absoluteCover = rawCover.startsWith('http://') || rawCover.startsWith('https://')
        ? rawCover
        : rawCover.startsWith('/')
        ? `${assetOrigin}${rawCover}`
        : `${assetOrigin}/api/stand/${encodeURIComponent(stand.handle)}/og-image?issue=${encodeURIComponent(issue.slug)}`;
      const summary = issue.editorsNote || issue.subtitle || `${issue.title} — ${issue.plateCount} plates.`;
      return {
        id: issueUrl,
        url: issueUrl,
        title: issue.title,
        summary,
        content_html: `<p>${escapeHtmlAttr(summary)}</p><p><a href="${escapeHtmlAttr(issueUrl)}">Read Full Edition on Stand ↗</a></p>`,
        image: absoluteCover,
        date_published: issue.publishedAt,
        tags: issue.tags,
      };
    }),
  };
}

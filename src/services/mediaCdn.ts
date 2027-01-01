import { MEDIA_BLOB_REF_PREFIX, resolveMediaBlobUrl } from './mediaBlobVault';

export interface CdnMediaTransformOptions {
  width?: number;
  quality?: number;
  format?: 'auto' | 'webp' | 'avif' | 'jpeg' | 'png';
  cdnBaseUrl?: string | null;
  disableOptimizer?: boolean;
}

const OPTIMIZABLE_LOCAL_EXT_RE = /\.(png|jpe?g|webp|avif)$/i;
const ALLOWLISTED_CDN_HOSTS = new Set([
  'firebasestorage.googleapis.com',
  'storage.googleapis.com',
  'mimi.you',
  'www.mimi.you',
]);

function sanitizeClientCdnBase(raw: string): string {
  const trimmed = raw.trim();
  const mdMatch = trimmed.match(/^\[[^\]]*\]\((https?:\/\/[^)\s]+)\)$/i);
  return (mdMatch ? mdMatch[1] : trimmed).trim().replace(/^<|>$/g, '').replace(/\/+$/, '');
}

function readConfiguredCdnBaseUrl(explicitBase?: string | null): string {
  if (typeof explicitBase === 'string') {
    return sanitizeClientCdnBase(explicitBase);
  }
  try {
    const envBase = (import.meta as any)?.env?.VITE_MEDIA_CDN_BASE_URL;
    if (typeof envBase === 'string' && envBase.trim()) {
      return sanitizeClientCdnBase(envBase);
    }
  } catch {
    // non-Vite Node runtime
  }
  return '';
}

export function isOptimizableCdnRemoteUrl(url: string, cdnBaseUrl?: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      ALLOWLISTED_CDN_HOSTS.has(host) ||
      host.endsWith('.firebasestorage.app') ||
      host.endsWith('.mimi.you') ||
      host.endsWith('.r2.dev')
    ) {
      return true;
    }
    if (cdnBaseUrl) {
      const configuredHost = new URL(cdnBaseUrl).hostname.toLowerCase();
      if (configuredHost === host) return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function isOptimizableLocalAssetPath(url: string): boolean {
  if (!url.startsWith('/assets/') && !url.startsWith('/images/')) return false;
  if (url.includes('..')) return false;
  const cleanPath = url.split('?')[0].split('#')[0];
  return OPTIMIZABLE_LOCAL_EXT_RE.test(cleanPath);
}

export function isDirectEdgeCdnUrl(url: string, cdnBaseUrl?: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (host === 'assets.mimi.you' || host.endsWith('.r2.dev') || host.endsWith('.r2.cloudflarestorage.com')) {
      return true;
    }
    if (cdnBaseUrl) {
      const configuredHost = new URL(cdnBaseUrl).hostname.toLowerCase();
      if (configuredHost === host) return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Resolves any Mimi media reference (IndexedDB `mimi-blob://`, local `/assets/*`,
 * Firebase Storage, or Cloudflare R2 CDN URL) into a fast, responsive, edge-cached
 * delivery URL while keeping SVGs, videos, data URIs, and blob URLs safe.
 */
export function resolveCdnMediaUrl(
  rawUrl?: string | null,
  options: CdnMediaTransformOptions = {}
): string {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';

  // 1. IndexedDB binary vault pointer -> active browser ObjectURL
  if (trimmed.startsWith(MEDIA_BLOB_REF_PREFIX)) {
    return resolveMediaBlobUrl(trimmed);
  }

  // 2. Pass through inline/ephemeral URLs or already-optimized CDN endpoints
  if (
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('/api/media/cdn') ||
    trimmed.includes('/api/media/cdn?')
  ) {
    return trimmed;
  }

  const cdnBase = readConfiguredCdnBaseUrl(options.cdnBaseUrl);

  // 3. Static local non-image assets (e.g. MP4 videos or SVGs) -> prefix with custom CDN if set
  if (trimmed.startsWith('/assets/') || trimmed.startsWith('/images/')) {
    if (options.disableOptimizer || !isOptimizableLocalAssetPath(trimmed)) {
      return cdnBase ? `${cdnBase}${trimmed}` : trimmed;
    }
    const width = Math.max(64, Math.min(2400, Math.round(options.width ?? 1200)));
    const quality = Math.max(40, Math.min(92, Math.round(options.quality ?? 82)));
    const fm = options.format || 'auto';
    const query = `src=${encodeURIComponent(trimmed)}&w=${width}&q=${quality}&fm=${fm}`;
    return `/api/media/cdn?${query}`;
  }

  // 4. Already-optimized Cloudflare R2 / Edge CDN URLs load straight from edge (zero Node proxy/Sharp RAM spike)
  if (/^https:\/\//i.test(trimmed) && isDirectEdgeCdnUrl(trimmed, cdnBase)) {
    return trimmed;
  }

  // 5. Allowlisted non-R2 Cloud Storage URLs -> route through responsive WebP/AVIF edge optimizer
  if (!options.disableOptimizer && /^https:\/\//i.test(trimmed)) {
    const cleanNoQuery = trimmed.split('?')[0].toLowerCase();
    // Skip video/audio/svg remote files from image optimizer
    if (/\.(mp4|webm|mov|mp3|wav|ogg|svg|pdf|json)$/i.test(cleanNoQuery)) {
      return trimmed;
    }
    if (isOptimizableCdnRemoteUrl(trimmed, cdnBase)) {
      const width = Math.max(64, Math.min(2400, Math.round(options.width ?? 1200)));
      const quality = Math.max(40, Math.min(92, Math.round(options.quality ?? 82)));
      const fm = options.format || 'auto';
      const query = `src=${encodeURIComponent(trimmed)}&w=${width}&q=${quality}&fm=${fm}`;
      return `/api/media/cdn?${query}`;
    }
  }

  return trimmed;
}

/**
 * Generates a responsive `srcSet` string for edge-cached images so mobile devices
 * download compact 480w/960w plates instead of full-resolution desktop masters.
 */
export function buildCdnSrcSet(
  rawUrl?: string | null,
  widths: number[] = [480, 960, 1440],
  options: Omit<CdnMediaTransformOptions, 'width'> = {}
): string | undefined {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return undefined;
  if (
    trimmed.startsWith(MEDIA_BLOB_REF_PREFIX) ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:')
  ) {
    return undefined;
  }
  const cdnBase = readConfiguredCdnBaseUrl(options.cdnBaseUrl);
  if (/^https:\/\//i.test(trimmed) && isDirectEdgeCdnUrl(trimmed, cdnBase)) {
    return undefined;
  }
  const eligible =
    isOptimizableLocalAssetPath(trimmed) ||
    (/^https:\/\//i.test(trimmed) && isOptimizableCdnRemoteUrl(trimmed, cdnBase));
  if (!eligible || options.disableOptimizer) {
    return undefined;
  }
  return widths
    .map((w) => `${resolveCdnMediaUrl(trimmed, { ...options, width: w })} ${w}w`)
    .join(', ');
}

/**
 * Returns the direct origin fallback URL if an edge-optimized image fails to load
 * (e.g., offline mode or direct asset fetch).
 */
export function getDirectFallbackMediaUrl(rawUrl?: string | null): string {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith(MEDIA_BLOB_REF_PREFIX)) {
    return resolveMediaBlobUrl(trimmed);
  }
  return trimmed;
}

/**
 * Resolves the best available still cover image URL from a ZineMetadata-like object,
 * checking top-level, content, mediaBindings, plate pages, candidates, and editorial plates.
 */
export function resolveZineCoverUrl(zine?: {
  coverImageUrl?: string | null;
  mediaBindings?: {
    coverPlateUrl?: string | null;
    specimenStillUrl?: string | null;
  } | null;
  content?: {
    coverMediaUrl?: string | null;
    pages?: Array<{
      originalMediaUrl?: string | null;
      imageCandidates?: Array<{ imageUrl?: string | null } | null> | null;
    } | null> | null;
    screenwritePlate?: { imageUrl?: string | null } | null;
    conclusionPlate?: { imageUrl?: string | null } | null;
  } | null;
} | null): string {
  if (!zine) return '';
  const isSafe = (val: unknown): val is string => {
    if (typeof val !== 'string') return false;
    const trimmed = val.trim();
    return Boolean(trimmed) && !/^javascript:/i.test(trimmed);
  };

  if (isSafe(zine.coverImageUrl)) return zine.coverImageUrl.trim();
  if (isSafe(zine.content?.coverMediaUrl)) return zine.content!.coverMediaUrl!.trim();
  if (isSafe(zine.mediaBindings?.coverPlateUrl)) return zine.mediaBindings!.coverPlateUrl!.trim();
  if (isSafe(zine.mediaBindings?.specimenStillUrl)) {
    return zine.mediaBindings!.specimenStillUrl!.trim();
  }

  const pages = zine.content?.pages;
  if (Array.isArray(pages)) {
    for (const page of pages) {
      if (isSafe(page?.originalMediaUrl)) return page!.originalMediaUrl!.trim();
    }
    for (const page of pages) {
      if (Array.isArray(page?.imageCandidates)) {
        for (const cand of page.imageCandidates) {
          if (isSafe(cand?.imageUrl)) return cand!.imageUrl!.trim();
        }
      }
    }
  }

  if (isSafe(zine.content?.screenwritePlate?.imageUrl)) {
    return zine.content!.screenwritePlate!.imageUrl!.trim();
  }
  if (isSafe(zine.content?.conclusionPlate?.imageUrl)) {
    return zine.content!.conclusionPlate!.imageUrl!.trim();
  }

  return '';
}


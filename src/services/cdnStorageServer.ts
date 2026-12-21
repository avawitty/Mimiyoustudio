import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { lookup as dnsLookup } from 'node:dns/promises';
import sharp from 'sharp';

export type CdnUploadFolder =
  | 'specimens'
  | 'covers'
  | 'portraits'
  | 'echoes'
  | 'exports'
  | 'publications';

export type CdnUploadScope = 'public' | 'private';

export interface R2StorageConfig {
  bucket: string;
  endpoint: string;
  accessKeyId: string;
  secretAccessKey: string;
  publicBaseUrl: string;
  region: string;
}

export interface StorageCdnStatus {
  provider: 'cloudflare_r2' | 'firebase_storage';
  r2Configured: boolean;
  r2Bucket: string | null;
  r2Endpoint: string | null;
  r2CatalogUri: string | null;
  r2Warehouse: string | null;
  cdnBaseUrl: string | null;
  edgeOptimizerPath: string;
  firebaseStorageBucket: string;
  immutableCacheControl: string;
  supportsAvif: boolean;
  supportsWebp: boolean;
}

export interface CdnOptimizedAsset {
  buffer: Buffer;
  contentType: string;
  width: number;
  height: number;
  etag: string;
  cacheHit: boolean;
  sourceBytes: number;
  optimizedBytes: number;
}

export interface R2UploadResult {
  url: string;
  cdnUrl: string;
  objectKey: string;
  sha256: string;
  contentType: string;
  originalBytes: number;
  storedBytes: number;
  optimized: boolean;
  provider: 'cloudflare_r2';
}

const VALID_UPLOAD_FOLDERS = new Set<CdnUploadFolder>([
  'specimens',
  'covers',
  'portraits',
  'echoes',
  'exports',
  'publications',
]);

const PERMITTED_UPLOAD_MIME_PREFIXES = ['image/', 'audio/', 'video/', 'text/'];
const PERMITTED_UPLOAD_EXACT_MIMES = new Set([
  'application/pdf',
  'application/json',
]);

const MIME_TO_EXT: Record<string, string> = {
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
  'audio/webm': 'webm',
  'audio/mpeg': 'mp3',
  'audio/wav': 'wav',
  'audio/ogg': 'ogg',
  'audio/mp4': 'm4a',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'application/pdf': 'pdf',
  'application/json': 'json',
  'text/plain': 'txt',
};

const MAX_CDN_SOURCE_BYTES = 20 * 1024 * 1024; // 20 MB source ceiling
const MAX_UPLOAD_BYTES = 16 * 1024 * 1024; // 16 MB API upload ceiling
const FETCH_TIMEOUT_MS = 8000;
const MAX_REDIRECT_HOPS = 2;

const MAX_CDN_CACHE_ENTRIES = 48;
const MAX_CDN_CACHE_BYTES = 24 * 1024 * 1024; // 24 MB bounded RAM cache

const cdnCache = new Map<string, Omit<CdnOptimizedAsset, 'cacheHit'>>();
let cdnCacheBytes = 0;

export const IMMUTABLE_CDN_CACHE_CONTROL = 'public, max-age=31536000, s-maxage=31536000, immutable';
export const PRIVATE_IMMUTABLE_CACHE_CONTROL = 'private, max-age=31536000, immutable';

// Keep libvips memory bounded for serverless & small container runtimes
try {
  sharp.cache({ memory: 24, files: 0, items: 16 });
  sharp.concurrency(2);
} catch {
  // ignore in mock test runtimes
}

function sha256Hex(input: Buffer | string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data, 'utf8').digest();
}

const DEFAULT_MIMI_R2_ACCOUNT_ID = '4ff2d6db6c70a42dacfb0f2e01702855';
const DEFAULT_MIMI_R2_BUCKET = 'mimi';
const DEFAULT_MIMI_R2_CATALOG_URI = `https://catalog.cloudflarestorage.com/${DEFAULT_MIMI_R2_ACCOUNT_ID}/${DEFAULT_MIMI_R2_BUCKET}`;
const DEFAULT_MIMI_R2_WAREHOUSE = `${DEFAULT_MIMI_R2_ACCOUNT_ID}_${DEFAULT_MIMI_R2_BUCKET}`;

function sanitizeEnvUrl(raw?: string | null): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  // Unwrap accidental Markdown links like "[https://assets.mimi.you](https://assets.mimi.you)"
  const mdMatch = trimmed.match(/^\[[^\]]*\]\((https?:\/\/[^)\s]+)\)$/i);
  const candidate = (mdMatch ? mdMatch[1] : trimmed).trim().replace(/^<|>$/g, '');
  return candidate.replace(/\/+$/, '');
}

export function parseR2CatalogHint(env: NodeJS.ProcessEnv = process.env): {
  accountId: string;
  bucket: string;
  catalogUri: string;
  warehouse: string;
} {
  const rawCatalogUri = sanitizeEnvUrl(env.R2_CATALOG_URI);
  const rawWarehouse = String(env.R2_WAREHOUSE || '').trim();
  let parsedAccountId = '';
  let parsedBucket = '';

  if (rawCatalogUri) {
    try {
      const parsed = new URL(rawCatalogUri);
      const segments = parsed.pathname.split('/').filter(Boolean);
      if (segments.length >= 2) {
        parsedAccountId = segments[0];
        parsedBucket = segments[1];
      }
    } catch {
      // Ignore malformed catalog URI
    }
  }

  if ((!parsedAccountId || !parsedBucket) && rawWarehouse.includes('_')) {
    const idx = rawWarehouse.indexOf('_');
    parsedAccountId = parsedAccountId || rawWarehouse.slice(0, idx).trim();
    parsedBucket = parsedBucket || rawWarehouse.slice(idx + 1).trim();
  }

  const accountId =
    String(env.CLOUDFLARE_ACCOUNT_ID || env.Cloudflare_Account_ID || '').trim() ||
    parsedAccountId ||
    DEFAULT_MIMI_R2_ACCOUNT_ID;
  const bucket = String(env.R2_BUCKET || '').trim() || parsedBucket || DEFAULT_MIMI_R2_BUCKET;

  return {
    accountId,
    bucket,
    catalogUri: rawCatalogUri || `https://catalog.cloudflarestorage.com/${accountId}/${bucket}`,
    warehouse: rawWarehouse || `${accountId}_${bucket}`,
  };
}

export function resolveR2StorageConfig(env: NodeJS.ProcessEnv = process.env): R2StorageConfig | null {
  const accessKeyId = String(env.R2_ACCESS_KEY_ID || '').trim();
  const secretAccessKey = String(env.R2_SECRET_ACCESS_KEY || '').trim();
  const publicBaseUrl = sanitizeEnvUrl(
    env.MEDIA_CDN_BASE_URL || env.R2_PUBLIC_BASE_URL || env.VITE_MEDIA_CDN_BASE_URL || ''
  );

  if (!accessKeyId || !secretAccessKey || !publicBaseUrl) {
    return null;
  }

  const hint = parseR2CatalogHint(env);
  const bucket = String(env.R2_BUCKET || '').trim() || hint.bucket;
  const rawEndpoint = sanitizeEnvUrl(env.R2_ENDPOINT);
  const endpoint =
    rawEndpoint || (hint.accountId ? `https://${hint.accountId}.r2.cloudflarestorage.com` : '');

  if (!bucket || !endpoint) {
    return null;
  }

  return {
    bucket,
    endpoint,
    accessKeyId,
    secretAccessKey,
    publicBaseUrl,
    region: String(env.R2_REGION || 'auto').trim() || 'auto',
  };
}

export function getStorageCdnStatus(
  env: NodeJS.ProcessEnv = process.env,
  firebaseStorageBucket = 'mimiyou.firebasestorage.app'
): StorageCdnStatus {
  const r2 = resolveR2StorageConfig(env);
  const hint = parseR2CatalogHint(env);
  const customCdnBase = sanitizeEnvUrl(
    env.MEDIA_CDN_BASE_URL || env.R2_PUBLIC_BASE_URL || env.VITE_MEDIA_CDN_BASE_URL || ''
  );

  return {
    provider: r2 ? 'cloudflare_r2' : 'firebase_storage',
    r2Configured: Boolean(r2),
    r2Bucket: r2?.bucket || hint.bucket || DEFAULT_MIMI_R2_BUCKET,
    r2Endpoint:
      r2?.endpoint ||
      (hint.accountId ? `https://${hint.accountId}.r2.cloudflarestorage.com` : null),
    r2CatalogUri: hint.catalogUri || DEFAULT_MIMI_R2_CATALOG_URI,
    r2Warehouse: hint.warehouse || DEFAULT_MIMI_R2_WAREHOUSE,
    cdnBaseUrl: r2?.publicBaseUrl || customCdnBase || null,
    edgeOptimizerPath: '/api/media/cdn',
    firebaseStorageBucket,
    immutableCacheControl: IMMUTABLE_CDN_CACHE_CONTROL,
    supportsAvif: true,
    supportsWebp: true,
  };
}

const PREWARM_ONBOARDING_ASSETS = [
  '/assets/aistudio/IMG_7525_64975a49.png',
  '/assets/aistudio/IMG_7473_f0973380.png',
  '/assets/aistudio/Screenshot_2025-11-27_at_12.26.29_PM_f8e92e27.png',
  '/assets/aistudio/Neutral_Modern_Quotes_Your_Story__1080_x_1080_px__-_4_90ee25c6.png',
  '/assets/aistudio/IMG_7937_dd06f2a1.png',
  '/assets/aistudio/IMG_5265_476ff8e0.JPG',
];

let prewarmStarted = false;

export async function prewarmLocalCdnAssets(publicDir: string): Promise<void> {
  if (prewarmStarted) return;
  prewarmStarted = true;
  for (const src of PREWARM_ONBOARDING_ASSETS) {
    try {
      await renderCdnOptimizedMedia({
        src,
        width: 640,
        quality: 82,
        acceptHeader: 'image/webp,*/*',
        publicDir,
      });
    } catch {
      // Non-fatal: ignore missing optional asset
    }
  }
}

function encodeRfc3986(value: string): string {
  return encodeURIComponent(value).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

function encodeS3Path(key: string): string {
  return key
    .split('/')
    .filter((seg) => seg.length > 0)
    .map((seg) => encodeRfc3986(seg))
    .join('/');
}

/**
 * Signs an S3 / Cloudflare R2 HTTP PUT request using AWS Signature Version 4.
 * Pure Node crypto implementation — zero external SDK dependencies.
 */
export function buildAwsSigV4PutRequest(params: {
  config: R2StorageConfig;
  objectKey: string;
  body: Buffer;
  contentType: string;
  cacheControl: string;
  now?: Date;
}): {
  url: string;
  headers: Record<string, string>;
  payloadHash: string;
} {
  const now = params.now || new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = sha256Hex(params.body);

  const endpointUrl = new URL(params.config.endpoint);
  const encodedBucket = encodeRfc3986(params.config.bucket);
  const encodedKey = encodeS3Path(params.objectKey);
  const canonicalUri = `/${encodedBucket}/${encodedKey}`;
  const fullUrl = `${endpointUrl.origin}${canonicalUri}`;

  const canonicalHeadersMap: Record<string, string> = {
    'cache-control': params.cacheControl,
    'content-type': params.contentType,
    host: endpointUrl.host,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
  };

  const sortedHeaderKeys = Object.keys(canonicalHeadersMap).sort();
  const canonicalHeaders = sortedHeaderKeys
    .map((k) => `${k}:${canonicalHeadersMap[k].trim()}\n`)
    .join('');
  const signedHeaders = sortedHeaderKeys.join(';');

  const canonicalRequest = [
    'PUT',
    canonicalUri,
    '',
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${params.config.region}/s3/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = hmacSha256(`AWS4${params.config.secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, params.config.region);
  const kService = hmacSha256(kRegion, 's3');
  const kSigning = hmacSha256(kService, 'aws4_request');
  const signature = crypto
    .createHmac('sha256', kSigning)
    .update(stringToSign, 'utf8')
    .digest('hex');

  const authorization = `AWS4-HMAC-SHA256 Credential=${params.config.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  return {
    url: fullUrl,
    payloadHash,
    headers: {
      Authorization: authorization,
      'Cache-Control': params.cacheControl,
      'Content-Type': params.contentType,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': amzDate,
    },
  };
}

export function isPermittedUploadMimeType(rawMime: string): boolean {
  const clean = String(rawMime || '')
    .split(';')[0]
    .trim()
    .toLowerCase();
  if (!clean) return false;
  if (PERMITTED_UPLOAD_EXACT_MIMES.has(clean)) return true;
  return PERMITTED_UPLOAD_MIME_PREFIXES.some((prefix) => clean.startsWith(prefix));
}

export function sanitizeUploadSegment(raw: string, fallback = 'asset'): string {
  const clean = String(raw || '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
  return clean || fallback;
}

export function normalizeUploadFolder(raw: unknown): CdnUploadFolder {
  const candidate = String(raw || '').trim().toLowerCase() as CdnUploadFolder;
  return VALID_UPLOAD_FOLDERS.has(candidate) ? candidate : 'specimens';
}

/**
 * Optimizes raster image uploads (PNG/JPEG/WebP -> crisp WebP <= 1800px),
 * computes a deterministic SHA-256 content-addressed object key, and uploads
 * to Cloudflare R2 / S3-compatible CDN storage with immutable cache headers.
 */
export async function uploadAssetToR2Cdn(params: {
  uid: string;
  folder: CdnUploadFolder;
  scope: CdnUploadScope;
  bytes: Buffer;
  contentType: string;
  filename?: string;
  config?: R2StorageConfig;
  fetchImpl?: typeof fetch;
}): Promise<R2UploadResult> {
  const config = params.config || resolveR2StorageConfig();
  if (!config) {
    throw new Error('Cloudflare R2 / CDN storage is not configured on this server.');
  }

  if (!params.bytes || params.bytes.byteLength === 0) {
    throw new Error('Upload payload is empty.');
  }
  if (params.bytes.byteLength > MAX_UPLOAD_BYTES) {
    throw new Error('Upload exceeds the 16 MB API transfer limit.');
  }

  const normalizedMime = String(params.contentType || '')
    .split(';')[0]
    .trim()
    .toLowerCase();
  if (!isPermittedUploadMimeType(normalizedMime)) {
    throw new Error(`Unsupported upload content type: ${normalizedMime || 'unknown'}`);
  }

  const originalBytes = params.bytes.byteLength;
  let finalBytes = params.bytes;
  let finalMime = normalizedMime;
  let optimized = false;

  // Transcode raster images (except SVG & GIF) to crisp WebP for 5-15x smaller storage & instant CDN delivery
  if (
    normalizedMime.startsWith('image/') &&
    normalizedMime !== 'image/svg+xml' &&
    normalizedMime !== 'image/gif'
  ) {
    try {
      const converted = await sharp(params.bytes, { failOn: 'none' })
        .rotate()
        .resize(1800, 1800, { fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 84, effort: 4 })
        .toBuffer();
      if (converted.byteLength > 0 && converted.byteLength < originalBytes) {
        finalBytes = converted;
        finalMime = 'image/webp';
        optimized = true;
      }
    } catch {
      // Retain original bytes if raster transcoding fails
    }
  }

  const sha256 = sha256Hex(finalBytes);
  const ext = MIME_TO_EXT[finalMime] || 'bin';
  const cleanUid = sanitizeUploadSegment(params.uid, 'curator');
  const scopePrefix = params.scope === 'public' || params.folder === 'publications' ? 'public' : 'users';
  const objectKey = `${scopePrefix}/${cleanUid}/${params.folder}/${sha256.slice(0, 32)}.${ext}`;
  const cacheControl =
    scopePrefix === 'public' ? IMMUTABLE_CDN_CACHE_CONTROL : PRIVATE_IMMUTABLE_CACHE_CONTROL;

  const signed = buildAwsSigV4PutRequest({
    config,
    objectKey,
    body: finalBytes,
    contentType: finalMime,
    cacheControl,
  });

  const doFetch = params.fetchImpl || fetch;
  const uploadController = new AbortController();
  const uploadTimer = setTimeout(() => uploadController.abort(), 15_000);
  let resp: Response;
  try {
    resp = await doFetch(signed.url, {
      method: 'PUT',
      headers: signed.headers,
      body: new Uint8Array(finalBytes),
      signal: uploadController.signal,
    });
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      throw new Error('R2 upload timed out after 15s.');
    }
    throw err;
  } finally {
    clearTimeout(uploadTimer);
  }

  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`R2 upload failed (HTTP ${resp.status}): ${errText.slice(0, 180)}`);
  }

  const cdnUrl = `${config.publicBaseUrl}/${objectKey}`;
  return {
    url: cdnUrl,
    cdnUrl,
    objectKey,
    sha256,
    contentType: finalMime,
    originalBytes,
    storedBytes: finalBytes.byteLength,
    optimized,
    provider: 'cloudflare_r2',
  };
}

function isPrivateOrReservedIp(ip: string): boolean {
  const clean = ip.trim().toLowerCase();
  if (!clean) return true;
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
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (version === 6) {
    if (clean === '::' || clean === '::1') return true;
    if (clean.startsWith('fc') || clean.startsWith('fd')) return true;
    if (
      clean.startsWith('fe8') ||
      clean.startsWith('fe9') ||
      clean.startsWith('fea') ||
      clean.startsWith('feb')
    ) {
      return true;
    }
    if (clean.startsWith('ff')) return true;
    return false;
  }
  return true;
}

export function isAllowedCdnRemoteHost(
  hostname: string,
  env: NodeJS.ProcessEnv = process.env
): boolean {
  const h = hostname.trim().toLowerCase();
  if (!h || h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal')) {
    return false;
  }
  if (
    h === 'firebasestorage.googleapis.com' ||
    h === 'storage.googleapis.com' ||
    h.endsWith('.firebasestorage.app') ||
    h === 'mimi.you' ||
    h === 'www.mimi.you' ||
    h.endsWith('.mimi.you') ||
    h.endsWith('.r2.dev')
  ) {
    return true;
  }

  const customCdn = String(
    env.MEDIA_CDN_BASE_URL || env.R2_PUBLIC_BASE_URL || env.VITE_MEDIA_CDN_BASE_URL || ''
  ).trim();
  if (customCdn) {
    try {
      const parsed = new URL(customCdn);
      if (parsed.hostname.toLowerCase() === h) {
        return true;
      }
    } catch {
      // ignore invalid env URL
    }
  }
  return false;
}

async function assertSafeCdnRemoteUrl(
  rawUrl: string,
  env: NodeJS.ProcessEnv = process.env
): Promise<URL> {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:') {
    throw new Error('Only HTTPS remote media URLs are permitted.');
  }
  const hostname = parsed.hostname.toLowerCase();
  if (!isAllowedCdnRemoteHost(hostname, env)) {
    throw new Error('Remote media host is not on the Mimi CDN allowlist.');
  }
  if (net.isIP(hostname)) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new Error('Private network IP addresses are not permitted.');
    }
    return parsed;
  }
  const records = await dnsLookup(hostname, { all: true });
  if (!records || records.length === 0) {
    throw new Error('Could not resolve remote media host.');
  }
  for (const rec of records) {
    if (isPrivateOrReservedIp(rec.address)) {
      throw new Error('Remote media host resolved to a restricted address.');
    }
  }
  return parsed;
}

async function fetchAllowlistedRemoteMedia(
  rawUrl: string,
  env: NodeJS.ProcessEnv = process.env
): Promise<{ buffer: Buffer; contentType: string }> {
  let currentUrl = rawUrl;
  for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop += 1) {
    const safeUrl = await assertSafeCdnRemoteUrl(currentUrl, env);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      const resp = await fetch(safeUrl.href, {
        method: 'GET',
        redirect: 'manual',
        headers: {
          Accept: 'image/avif,image/webp,image/png,image/jpeg,image/gif;q=0.8',
          'User-Agent': 'MimiMediaCDN/1.0 (+https://mimi.you)',
        },
        signal: controller.signal,
      });

      if (resp.status >= 300 && resp.status < 400) {
        const location = resp.headers.get('location');
        if (!location || hop === MAX_REDIRECT_HOPS) {
          throw new Error('Remote media redirect limit exceeded.');
        }
        currentUrl = new URL(location, safeUrl).href;
        continue;
      }

      if (!resp.ok) {
        throw new Error(`Upstream media returned HTTP ${resp.status}.`);
      }

      const contentType = (resp.headers.get('content-type') || '')
        .split(';')[0]
        .trim()
        .toLowerCase();
      if (
        !contentType.startsWith('image/') ||
        contentType === 'image/svg+xml'
      ) {
        throw new Error(`Unsupported CDN source media type: ${contentType || 'unknown'}`);
      }

      const contentLength = Number(resp.headers.get('content-length') || 0);
      if (contentLength > MAX_CDN_SOURCE_BYTES) {
        throw new Error('Source media exceeds CDN size ceiling.');
      }

      const ab = await resp.arrayBuffer();
      if (ab.byteLength === 0 || ab.byteLength > MAX_CDN_SOURCE_BYTES) {
        throw new Error('Source media payload is empty or oversized.');
      }
      return { buffer: Buffer.from(ab), contentType };
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error('Remote media fetch failed.');
}

function loadConfinedLocalAsset(
  srcPath: string,
  publicDir: string,
  distDir: string
): Buffer | null {
  const cleanRel = srcPath.replace(/^\/+/, '');
  if (!cleanRel || cleanRel.includes('..') || cleanRel.includes('\0')) {
    return null;
  }

  for (const baseDir of [publicDir, distDir]) {
    const resolvedBase = path.resolve(baseDir);
    const resolvedTarget = path.resolve(resolvedBase, cleanRel);
    if (!resolvedTarget.startsWith(resolvedBase + path.sep)) {
      continue;
    }
    if (fs.existsSync(resolvedTarget)) {
      const stat = fs.statSync(resolvedTarget);
      if (stat.isFile() && stat.size > 0 && stat.size <= MAX_CDN_SOURCE_BYTES) {
        return fs.readFileSync(resolvedTarget);
      }
    }
  }
  return null;
}

function setCachedCdnAsset(key: string, value: Omit<CdnOptimizedAsset, 'cacheHit'>): void {
  const existing = cdnCache.get(key);
  if (existing) {
    cdnCache.delete(key);
    cdnCacheBytes = Math.max(0, cdnCacheBytes - existing.buffer.byteLength);
  }
  const incomingBytes = value.buffer.byteLength;
  if (incomingBytes > MAX_CDN_CACHE_BYTES) return;

  while (
    cdnCache.size > 0 &&
    (cdnCache.size >= MAX_CDN_CACHE_ENTRIES || cdnCacheBytes + incomingBytes > MAX_CDN_CACHE_BYTES)
  ) {
    const oldestKey = cdnCache.keys().next().value;
    if (!oldestKey) break;
    const evicted = cdnCache.get(oldestKey);
    cdnCache.delete(oldestKey);
    if (evicted) {
      cdnCacheBytes = Math.max(0, cdnCacheBytes - evicted.buffer.byteLength);
    }
  }

  cdnCache.set(key, value);
  cdnCacheBytes += incomingBytes;
}

export function clearCdnMediaCache(): void {
  cdnCache.clear();
  cdnCacheBytes = 0;
}

export type CdnOutputFormat = 'webp' | 'avif' | 'jpeg' | 'png';

export function negotiateCdnFormat(
  requestedFormat: string | undefined,
  acceptHeader: string | undefined
): CdnOutputFormat {
  const req = String(requestedFormat || 'auto').trim().toLowerCase();
  if (req === 'avif') return 'avif';
  if (req === 'webp') return 'webp';
  if (req === 'jpeg' || req === 'jpg') return 'jpeg';
  if (req === 'png') return 'png';

  const accept = String(acceptHeader || '').toLowerCase();
  if (accept.includes('image/avif')) return 'avif';
  if (accept.includes('image/webp')) return 'webp';
  return 'jpeg';
}

export async function renderCdnOptimizedMedia(params: {
  src: string;
  width?: number;
  quality?: number;
  format?: string;
  acceptHeader?: string;
  publicDir?: string;
  distDir?: string;
  env?: NodeJS.ProcessEnv;
}): Promise<CdnOptimizedAsset> {
  const src = String(params.src || '').trim();
  if (!src || src.length > 2048) {
    throw new Error('Missing or invalid src parameter.');
  }

  const targetWidth = Math.max(64, Math.min(2400, Math.round(Number(params.width) || 1200)));
  const targetQuality = Math.max(40, Math.min(92, Math.round(Number(params.quality) || 82)));
  const format = negotiateCdnFormat(params.format, params.acceptHeader);

  const cacheKey = `${src}|w=${targetWidth}|q=${targetQuality}|fm=${format}`;
  const hit = cdnCache.get(cacheKey);
  if (hit) {
    // Refresh LRU order
    cdnCache.delete(cacheKey);
    cdnCache.set(cacheKey, hit);
    return { ...hit, cacheHit: true };
  }

  const publicDir = params.publicDir || path.resolve(process.cwd(), 'public');
  const distDir = params.distDir || path.resolve(process.cwd(), 'dist');
  const env = params.env || process.env;

  let sourceBuffer: Buffer | null = null;
  if (src.startsWith('/assets/') || src.startsWith('/images/')) {
    const ext = path.extname(src.split('?')[0]).toLowerCase();
    if (!['.png', '.jpg', '.jpeg', '.webp', '.avif', '.gif'].includes(ext)) {
      throw new Error('Unsupported local asset extension for CDN image optimizer.');
    }
    sourceBuffer = loadConfinedLocalAsset(src, publicDir, distDir);
    if (!sourceBuffer && (env.VERCEL || env.NODE_ENV === 'production')) {
      const cleanRel = src.replace(/^\/+/, '');
      const fallbackRemote = await fetchAllowlistedRemoteMedia(
        `https://www.mimi.you/${cleanRel}`,
        env
      );
      sourceBuffer = fallbackRemote.buffer;
    }
    if (!sourceBuffer) {
      throw new Error('Requested local media asset was not found.');
    }
  } else if (/^https:\/\//i.test(src)) {
    const remote = await fetchAllowlistedRemoteMedia(src, env);
    sourceBuffer = remote.buffer;
  } else {
    throw new Error('Only confined /assets/*, /images/*, or allowlisted HTTPS URLs are supported.');
  }

  const sourceBytes = sourceBuffer.byteLength;
  let pipeline = sharp(sourceBuffer, { failOn: 'none' })
    .rotate()
    .resize(targetWidth, targetWidth * 2, {
      fit: 'inside',
      withoutEnlargement: true,
    });

  let contentType = 'image/webp';
  if (format === 'avif') {
    pipeline = pipeline.avif({ quality: Math.max(40, targetQuality - 8), effort: 3 });
    contentType = 'image/avif';
  } else if (format === 'webp') {
    pipeline = pipeline.webp({ quality: targetQuality, effort: 4 });
    contentType = 'image/webp';
  } else if (format === 'png') {
    pipeline = pipeline.png({ compressionLevel: 8 });
    contentType = 'image/png';
  } else {
    pipeline = pipeline.jpeg({ quality: targetQuality, mozjpeg: true });
    contentType = 'image/jpeg';
  }

  const { data, info } = await pipeline.toBuffer({ resolveWithObject: true });
  const digest = sha256Hex(data).slice(0, 16);
  const etag = `"mimi-cdn-${digest}-${format}-${info.width}x${info.height}"`;

  const result: Omit<CdnOptimizedAsset, 'cacheHit'> = {
    buffer: data,
    contentType,
    width: info.width,
    height: info.height,
    etag,
    sourceBytes,
    optimizedBytes: data.byteLength,
  };

  setCachedCdnAsset(cacheKey, result);
  return { ...result, cacheHit: false };
}

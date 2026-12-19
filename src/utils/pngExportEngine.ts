// html2canvas is loaded dynamically on demand when capturing DOM plates

export const PNG_MAGIC_BYTES = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;

export type ExportPaperSize = 'a4' | 'letter';
export type ExportOrientation = 'portrait' | 'landscape';
export type ExportSocialAspect = '4:5' | '9:16' | '1:1' | '16:9';
export type ExportVisualTheme = 'alabaster' | 'obsidian' | 'fullbleed' | 'parchment';
export type ExportFormatMode = 'plate-a4' | '9:16' | '4:5' | '1:1' | '16:9';

export interface ExportLayoutConfig {
  paperSize: ExportPaperSize;
  orientation: ExportOrientation;
  socialAspect?: ExportSocialAspect;
  theme?: ExportVisualTheme;
}

export interface ResolvedExportDimensions {
  width: number;
  height: number;
  mmWidth: number;
  mmHeight: number;
  paperSize: ExportPaperSize;
  orientation: ExportOrientation;
  pageSizeLabel: string;
  formatTag: string;
}

/**
 * Pure helper: compute canonical print/export pixel and millimeter dimensions
 * for A4 / US Letter, Portrait / Landscape, and social aspect presets (4:5, 9:16, 1:1, 16:9).
 */
export function resolveExportDimensions(params: {
  format?: ExportFormatMode;
  paperSize?: ExportPaperSize;
  orientation?: ExportOrientation;
}): ResolvedExportDimensions {
  const paperSize: ExportPaperSize = params.paperSize === 'letter' ? 'letter' : 'a4';
  const orientation: ExportOrientation =
    params.orientation === 'landscape' ? 'landscape' : 'portrait';

  if (params.format === '4:5') {
    return {
      width: 1080,
      height: 1350,
      mmWidth: 160,
      mmHeight: 200,
      paperSize,
      orientation: 'portrait',
      pageSizeLabel: '4:5 Social Feed · 1080 × 1350 px',
      formatTag: '4:5 FEED',
    };
  }

  if (params.format === '1:1') {
    return {
      width: 1080,
      height: 1080,
      mmWidth: 180,
      mmHeight: 180,
      paperSize,
      orientation: 'portrait',
      pageSizeLabel: '1:1 Square Post · 1080 × 1080 px',
      formatTag: '1:1 SQUARE',
    };
  }

  if (params.format === '16:9') {
    return {
      width: 1920,
      height: 1080,
      mmWidth: 297,
      mmHeight: 210,
      paperSize,
      orientation: 'landscape',
      pageSizeLabel: '16:9 Landscape · 1920 × 1080 px',
      formatTag: '16:9 LANDSCAPE',
    };
  }

  const isStory = params.format === '9:16';

  if (isStory) {
    const isLandscape = orientation === 'landscape';
    return {
      width: isLandscape ? 1920 : 1080,
      height: isLandscape ? 1080 : 1920,
      mmWidth: isLandscape ? 297 : 210,
      mmHeight: isLandscape ? 210 : 297,
      paperSize,
      orientation,
      pageSizeLabel: isLandscape ? '16:9 Landscape · 1920 × 1080 px' : '9:16 Portrait · 1080 × 1920 px',
      formatTag: isLandscape ? '16:9 LANDSCAPE' : '9:16 PORTRAIT',
    };
  }

  const basePx = paperSize === 'letter' ? { w: 1275, h: 1650 } : { w: 1240, h: 1754 };
  const baseMm = paperSize === 'letter' ? { w: 215.9, h: 279.4 } : { w: 210, h: 297 };
  const isLandscape = orientation === 'landscape';

  const width = isLandscape ? basePx.h : basePx.w;
  const height = isLandscape ? basePx.w : basePx.h;
  const mmWidth = isLandscape ? baseMm.h : baseMm.w;
  const mmHeight = isLandscape ? baseMm.w : baseMm.h;

  const pageSizeLabel =
    paperSize === 'letter'
      ? isLandscape
        ? 'US Letter Landscape · 11 × 8.5 in'
        : 'US Letter · 8.5 × 11 in'
      : isLandscape
      ? 'A4 Landscape · 297 × 210 mm'
      : 'A4 · 210 × 297 mm';

  const formatTag =
    paperSize === 'letter'
      ? isLandscape
        ? 'LETTER LANDSCAPE'
        : 'LETTER PLATE'
      : isLandscape
      ? 'A4 LANDSCAPE'
      : 'A4 PLATE';

  return {
    width,
    height,
    mmWidth,
    mmHeight,
    paperSize,
    orientation,
    pageSizeLabel,
    formatTag,
  };
}

export interface PngExportAsset {
  id: string;
  filename: string;
  blob: Blob;
  file: File;
  width: number;
  height: number;
  byteSize: number;
  label: string;
  subtitle?: string;
  formatTag?: string;
}

export interface SocialSharePreviewContext {
  zineTitle: string;
  excerpt?: string;
  subtitle?: string;
  eyebrow?: string;
  creatorLine?: string;
  provenanceLine?: string;
  canonicalUrl?: string;
  coverImageUrl?: string | null;
}

export interface PngDistributionRequest {
  id: string;
  title: string;
  subtitle?: string;
  shareText?: string;
  captionText?: string;
  socialPreviewContext?: SocialSharePreviewContext;
  assets: PngExportAsset[];
  formatMode?: ExportFormatMode;
  layoutConfig?: ExportLayoutConfig;
  supportsPaperSize?: boolean;
  supportsOrientation?: boolean;
  supportsSocialPresets?: boolean;
  supportsThemes?: boolean;
  expectedCount?: number;
  generateAssets?: (config: ExportLayoutConfig) => Promise<PngExportAsset[]>;
  createdAt: number;
}

export interface PwaDistributionCapabilities {
  isStandalonePwa: boolean;
  isMobileOrTouch: boolean;
  isIOS: boolean;
  canShareFiles: boolean;
  canCopyPng: boolean;
}

export type PngDistributionMode =
  | 'download'
  | 'share'
  | 'sheet'
  | 'download+sheet'
  | 'failed';

export interface PngDistributionOutcome {
  ok: boolean;
  count: number;
  mode: PngDistributionMode;
  sheetOpened: boolean;
  message: string;
  error?: string;
  assets: PngExportAsset[];
}

type SheetListener = (request: PngDistributionRequest | null) => void;

const sheetListeners = new Set<SheetListener>();
let activeSheetRequest: PngDistributionRequest | null = null;
let lastExportedRequest: PngDistributionRequest | null = null;

/**
 * Pure helper: sanitize any arbitrary label or path into a clean `.png` filename.
 */
export function sanitizePngFilename(rawName: string, fallback = 'mimi-export'): string {
  const withoutExt = String(rawName || '')
    .trim()
    .replace(/\.(?:png|jpe?g|webp|gif|svg|avif|bmp|tiff?)$/i, '');

  const slug = withoutExt
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/[-_]{2,}/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '')
    .slice(0, 96);

  const base = slug || fallback.toLowerCase().replace(/[^a-z0-9_-]+/g, '-') || 'mimi-export';
  return `${base}.png`;
}

/**
 * Pure helper: verify the 8-byte PNG signature header (89 50 4E 47 0D 0A 1A 0A).
 */
export function isValidPngSignature(bytes: Uint8Array | null | undefined): boolean {
  if (!bytes || bytes.byteLength < PNG_MAGIC_BYTES.length) return false;
  for (let i = 0; i < PNG_MAGIC_BYTES.length; i++) {
    if (bytes[i] !== PNG_MAGIC_BYTES[i]) return false;
  }
  return true;
}

/**
 * Pure helper: human-readable file size badge for export sheets.
 */
export function formatByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

/**
 * Pure helper: decide how to distribute rendered PNG assets based on environment capabilities.
 */
export function resolveDistributionStrategy(
  caps: PwaDistributionCapabilities,
  assetCount: number,
  options?: { preferSheet?: boolean; autoDownloadDesktop?: boolean }
): 'sheet' | 'download+sheet' | 'download' {
  if (options?.preferSheet) return 'sheet';
  if (caps.isStandalonePwa || caps.isMobileOrTouch || caps.isIOS) {
    return 'sheet';
  }
  if (assetCount > 1) {
    return options?.autoDownloadDesktop === false ? 'sheet' : 'download+sheet';
  }
  return 'download';
}

/**
 * Pure helper: detect modern CSS color functions that html2canvas v1.4 cannot parse.
 */
const UNSUPPORTED_HTML2CANVAS_COLOR_FN = /\b(?:oklch|oklab|color-mix|lch|lab|color)\(/i;

export function hasUnsupportedHtml2CanvasColor(value: string): boolean {
  return Boolean(value && UNSUPPORTED_HTML2CANVAS_COLOR_FN.test(value));
}

/**
 * Pure helper: replace any unsupported CSS color function (oklch, oklab, color-mix, etc.)
 * inside a CSS value string using a pluggable color resolver (canvas 2D in browser, custom in tests).
 */
export function replaceUnsupportedCssColors(
  cssValue: string,
  resolveSingleColor: (expr: string) => string
): string {
  if (!hasUnsupportedHtml2CanvasColor(cssValue)) return cssValue;

  let out = '';
  let i = 0;
  const len = cssValue.length;

  while (i < len) {
    const slice = cssValue.slice(i);
    const match = slice.match(/^(?:oklch|oklab|color-mix|lch|lab|color)\(/i);
    if (!match) {
      out += cssValue[i];
      i += 1;
      continue;
    }

    // Balance parentheses to capture nested color-mix(..., oklch(...))
    let depth = 0;
    let j = i + match[0].length - 1;
    for (; j < len; j++) {
      if (cssValue[j] === '(') depth += 1;
      else if (cssValue[j] === ')') {
        depth -= 1;
        if (depth === 0) {
          j += 1;
          break;
        }
      }
    }
    const expr = cssValue.slice(i, j);
    const resolved = resolveSingleColor(expr);
    out += resolved || 'rgba(20, 20, 19, 1)';
    i = j;
  }

  return out;
}

/**
 * Detect standalone PWA, iOS/mobile touch context, Web Share Level 2 file sharing, and PNG clipboard support.
 */
export function detectPwaDistributionCapabilities(): PwaDistributionCapabilities {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      isStandalonePwa: false,
      isMobileOrTouch: false,
      isIOS: false,
      canShareFiles: false,
      canCopyPng: false,
    };
  }

  const ua = navigator.userAgent || '';
  const isIOS =
    /iPad|iPhone|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1);

  const isStandalonePwa = Boolean(
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
      window.matchMedia?.('(display-mode: fullscreen)')?.matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true
  );

  const isMobileOrTouch = Boolean(
    isIOS ||
      /Android|webOS|BlackBerry|IEMobile|Opera Mini/i.test(ua) ||
      (window.matchMedia?.('(pointer: coarse)')?.matches && window.innerWidth <= 1024)
  );

  let canShareFiles = false;
  try {
    if (typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && typeof File !== 'undefined') {
      const probe = new File([new Uint8Array(PNG_MAGIC_BYTES)], 'probe.png', { type: 'image/png' });
      canShareFiles = navigator.canShare({ files: [probe] });
    }
  } catch {
    canShareFiles = false;
  }

  const canCopyPng = Boolean(
    typeof navigator.clipboard?.write === 'function' && typeof ClipboardItem !== 'undefined'
  );

  return {
    isStandalonePwa,
    isMobileOrTouch,
    isIOS,
    canShareFiles,
    canCopyPng,
  };
}

/**
 * Build a same-origin CORS-safe proxy URL for remote HTTP(S) images so canvas export never taints.
 */
export function buildExportImageProxyUrl(src: string): string {
  const trimmed = String(src || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('data:') || trimmed.startsWith('blob:') || trimmed.startsWith('/')) {
    return trimmed;
  }
  if (typeof window !== 'undefined') {
    try {
      const parsed = new URL(trimmed, window.location.origin);
      if (parsed.origin === window.location.origin) {
        return parsed.toString();
      }
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return `/api/export/image-proxy?url=${encodeURIComponent(parsed.toString())}`;
      }
    } catch {
      return trimmed;
    }
  }
  return trimmed;
}

/**
 * Load an image into an HTMLImageElement strictly without tainting a 2D canvas.
 * External URLs are attempted with CORS first and seamlessly fall back to /api/export/image-proxy.
 */
export function loadCorsSafeImage(src: string): Promise<HTMLImageElement | null> {
  if (!src || typeof Image === 'undefined') return Promise.resolve(null);

  const trimmed = src.trim();
  if (!trimmed) return Promise.resolve(null);

  const isDataOrBlob = trimmed.startsWith('data:') || trimmed.startsWith('blob:');
  const isSameOrigin = (() => {
    if (trimmed.startsWith('/')) return true;
    if (typeof window === 'undefined') return false;
    try {
      return new URL(trimmed, window.location.origin).origin === window.location.origin;
    } catch {
      return false;
    }
  })();

  const loadWith = (url: string, withCors: boolean, timeoutMs = 12000) =>
    new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      let settled = false;
      const done = (val: HTMLImageElement | null) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(val);
      };
      const timer = setTimeout(() => done(null), timeoutMs);
      if (withCors) {
        img.crossOrigin = 'anonymous';
      }
      img.onload = () => {
        if (img.naturalWidth > 0 && img.naturalHeight > 0) done(img);
        else done(null);
      };
      img.onerror = () => done(null);
      img.src = url;
    });

  if (isDataOrBlob) {
    return loadWith(trimmed, false);
  }

  if (isSameOrigin) {
    return loadWith(trimmed, true).then((img) => img || loadWith(trimmed, false));
  }

  // External HTTP(S) image: try direct CORS first, then fallback to our SSRF-guarded same-origin proxy.
  // Never load an unproxied cross-origin image without CORS because it taints canvas.toBlob().
  return loadWith(trimmed, true, 8000).then((img) => {
    if (img) return img;
    const proxied = buildExportImageProxyUrl(trimmed);
    if (!proxied || proxied === trimmed) return null;
    return loadWith(proxied, true, 12000).then((proxiedImg) => proxiedImg || loadWith(proxied, false, 12000));
  });
}

/**
 * Convert a base64 data URL into a verified `image/png` Blob.
 */
function dataUrlToPngBlob(dataUrl: string): Blob | null {
  try {
    const parts = dataUrl.split(',');
    if (parts.length < 2) return null;
    const binary = atob(parts[1]);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    if (!isValidPngSignature(bytes)) return null;
    return new Blob([bytes], { type: 'image/png' });
  } catch {
    return null;
  }
}

/**
 * Encode an HTMLCanvasElement into a guaranteed valid `image/png` Blob (with toDataURL fallback).
 */
export async function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  if (!canvas || canvas.width <= 0 || canvas.height <= 0) return null;

  const viaToBlob = await new Promise<Blob | null>((resolve) => {
    try {
      canvas.toBlob(
        (blob) => {
          if (blob && blob.size > 0) {
            resolve(blob.type === 'image/png' ? blob : new Blob([blob], { type: 'image/png' }));
          } else {
            resolve(null);
          }
        },
        'image/png'
      );
    } catch {
      resolve(null);
    }
  });

  if (viaToBlob && viaToBlob.size > 0) {
    return viaToBlob;
  }

  try {
    const dataUrl = canvas.toDataURL('image/png');
    return dataUrlToPngBlob(dataUrl);
  } catch {
    return null;
  }
}

/**
 * Transcode any image URL / data URI / blob URL (JPEG, WebP, PNG, remote URL) into a genuine
 * `image/png` Blob, optionally baking an active CSS treatment filter (e.g. from Visualizer).
 */
export async function exportImageSourceAsPngBlob(
  src: string,
  options?: {
    filterCss?: string;
    backgroundColor?: string;
    maxDimension?: number;
  }
): Promise<{ blob: Blob; width: number; height: number } | null> {
  if (typeof document === 'undefined' || !src) return null;
  const img = await loadCorsSafeImage(src);
  if (!img) return null;

  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;
  if (!width || !height) return null;

  const maxDim = options?.maxDimension || 4096;
  if (width > maxDim || height > maxDim) {
    const ratio = Math.min(maxDim / width, maxDim / height);
    width = Math.max(1, Math.round(width * ratio));
    height = Math.max(1, Math.round(height * ratio));
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  if (options?.backgroundColor) {
    ctx.fillStyle = options.backgroundColor;
    ctx.fillRect(0, 0, width, height);
  }

  if (options?.filterCss && options.filterCss !== 'none') {
    try {
      ctx.filter = options.filterCss;
    } catch {
      // Ignore unsupported canvas filter syntax gracefully
    }
  }

  ctx.drawImage(img, 0, 0, width, height);
  ctx.filter = 'none';

  const blob = await canvasToPngBlob(canvas);
  if (!blob) return null;
  return { blob, width, height };
}

/**
 * Resolve any CSS color expression (including Tailwind v4 `oklch(...)` and `color-mix(...)`)
 * into a concrete `rgb(...)` or `rgba(...)` string using an offscreen 1×1 canvas pixel probe.
 */
function createBrowserColorResolver(): (expr: string) => string {
  const cache = new Map<string, string>();
  const canvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  if (canvas) {
    canvas.width = 1;
    canvas.height = 1;
  }
  const ctx = canvas?.getContext('2d', { willReadFrequently: true }) || null;

  return (expr: string): string => {
    const key = expr.trim();
    const cached = cache.get(key);
    if (cached) return cached;

    if (!ctx) return 'rgba(20, 20, 19, 1)';
    try {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = '#000000';
      ctx.fillStyle = key;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
      const alpha = Number((a / 255).toFixed(3));
      const resolved = alpha >= 0.999 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${alpha})`;
      cache.set(key, resolved);
      return resolved;
    } catch {
      return 'rgba(20, 20, 19, 1)';
    }
  };
}

const COLOR_STYLE_PROPERTIES = [
  'color',
  'background-color',
  'background-image',
  'border-top-color',
  'border-right-color',
  'border-bottom-color',
  'border-left-color',
  'outline-color',
  'text-decoration-color',
  'fill',
  'stroke',
  'box-shadow',
  'text-shadow',
] as const;

/**
 * Capture a DOM element to a crisp `image/png` Blob using `html2canvas` with a Tailwind v4
 * `oklch()` / `oklab()` / `color-mix()` sanitizer and CORS-safe image proxy rewrite.
 * Falls back cleanly to `fallbackRender` if html2canvas fails in any browser environment.
 */
export async function captureElementToPngBlob(
  element: HTMLElement | null,
  options?: {
    scale?: number;
    backgroundColor?: string;
    fallbackRender?: () => Promise<{ blob: Blob; width: number; height: number } | null>;
  }
): Promise<{ blob: Blob; width: number; height: number } | null> {
  const resolveColor = createBrowserColorResolver();

  if (element && typeof window !== 'undefined') {
    try {
      // Snapshot computed styles from live DOM before cloning so modern colors resolve faithfully
      const liveNodes = [element, ...Array.from(element.querySelectorAll<HTMLElement>('*'))];
      const computedSnapshots = liveNodes.map((node) => {
        const cs = window.getComputedStyle(node);
        const props: Record<string, string> = {};
        for (const prop of COLOR_STYLE_PROPERTIES) {
          const val = cs.getPropertyValue(prop);
          if (val && hasUnsupportedHtml2CanvasColor(val)) {
            props[prop] = replaceUnsupportedCssColors(val, resolveColor);
          } else if (val && (prop === 'color' || prop === 'background-color' || prop.endsWith('-color'))) {
            // Also resolve CSS colors directly to rgb/rgba to protect against inherited oklch vars
            props[prop] = hasUnsupportedHtml2CanvasColor(val)
              ? replaceUnsupportedCssColors(val, resolveColor)
              : val;
          }
        }
        return props;
      });

      const { default: html2canvas } = await import('html2canvas');
      const canvas = await html2canvas(element, {
        scale: options?.scale ?? 2,
        useCORS: true,
        allowTaint: false,
        backgroundColor: options?.backgroundColor ?? '#FAF8F5',
        logging: false,
        onclone: (clonedDoc, clonedEl) => {
          // 1. Rewrite any <style> tags containing oklch()/oklab()/color-mix() so html2canvas CSS parser won't throw
          const styleTags = Array.from(clonedDoc.querySelectorAll('style'));
          for (const tag of styleTags) {
            if (tag.textContent && hasUnsupportedHtml2CanvasColor(tag.textContent)) {
              tag.textContent = replaceUnsupportedCssColors(tag.textContent, resolveColor);
            }
          }

          // 2. Apply sanitized inline styles on cloned tree corresponding to live nodes
          const clonedNodes = [clonedEl, ...Array.from(clonedEl.querySelectorAll<HTMLElement>('*'))];
          const count = Math.min(clonedNodes.length, computedSnapshots.length);
          for (let i = 0; i < count; i++) {
            const node = clonedNodes[i];
            const snap = computedSnapshots[i];
            for (const [prop, value] of Object.entries(snap)) {
              if (value && !hasUnsupportedHtml2CanvasColor(value)) {
                node.style.setProperty(prop, value, 'important');
              }
            }
          }

          // 3. Rewrite external images inside cloned DOM to our CORS-safe same-origin proxy
          const imgs = Array.from(clonedEl.querySelectorAll('img'));
          for (const img of imgs) {
            const rawSrc = img.getAttribute('src') || '';
            if (rawSrc && /^https?:\/\//i.test(rawSrc)) {
              const proxied = buildExportImageProxyUrl(rawSrc);
              if (proxied && proxied !== rawSrc) {
                img.setAttribute('crossorigin', 'anonymous');
                img.setAttribute('src', proxied);
              }
            }
          }
        },
      });

      const blob = await canvasToPngBlob(canvas);
      if (blob && blob.size > 0) {
        return { blob, width: canvas.width, height: canvas.height };
      }
    } catch (err) {
      console.warn('[Mimi PNG Export] html2canvas capture fell back to archival renderer:', err);
    }
  }

  if (options?.fallbackRender) {
    try {
      return await options.fallbackRender();
    } catch (fallbackErr) {
      console.warn('[Mimi PNG Export] Fallback renderer failed:', fallbackErr);
    }
  }

  return null;
}

/**
 * Construct a verified `PngExportAsset` with a strict `image/png` Blob & `File`.
 */
export async function createPngExportAsset(params: {
  blob: Blob;
  filename: string;
  width: number;
  height: number;
  label: string;
  subtitle?: string;
  formatTag?: string;
}): Promise<PngExportAsset> {
  const filename = sanitizePngFilename(params.filename);
  const pngBlob =
    params.blob.type === 'image/png'
      ? params.blob
      : new Blob([params.blob], { type: 'image/png' });

  const file =
    typeof File !== 'undefined'
      ? new File([pngBlob], filename, { type: 'image/png', lastModified: Date.now() })
      : (pngBlob as unknown as File);

  return {
    id: `png_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    filename,
    blob: pngBlob,
    file,
    width: Math.max(1, Math.round(params.width)),
    height: Math.max(1, Math.round(params.height)),
    byteSize: pngBlob.size,
    label: params.label,
    subtitle: params.subtitle,
    formatTag: params.formatTag,
  };
}

/**
 * Trigger a browser download for a verified PNG Blob with a generous revoke window
 * so slow mobile/desktop download managers never lose the blob URL.
 */
export function triggerPngBlobDownload(blob: Blob, filename: string): boolean {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return false;
  const cleanName = sanitizePngFilename(filename);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = cleanName;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  try {
    a.click();
    return true;
  } catch {
    return false;
  } finally {
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 15_000);
  }
}

/**
 * Share one or more PNG assets via Web Share API Level 2 (native iOS/Android/PWA Share Sheet).
 */
export async function sharePngAssetsViaWebShare(
  assets: PngExportAsset[],
  meta: { title: string; text?: string }
): Promise<{ ok: boolean; cancelled?: boolean; reason?: string }> {
  if (!assets.length) return { ok: false, reason: 'No PNG assets to share.' };
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    return { ok: false, reason: 'Native sharing is not supported in this browser.' };
  }

  const files = assets.map((a) => a.file);
  const payload: ShareData = {
    title: meta.title,
    text: meta.text || `${meta.title} — Archival PNG Export`,
    files,
  };

  try {
    if (typeof navigator.canShare === 'function' && !navigator.canShare({ files })) {
      // Fallback: some browsers only allow sharing a single file at a time
      if (files.length > 1 && navigator.canShare({ files: [files[0]] })) {
        await navigator.share({
          title: meta.title,
          text: meta.text || assets[0].label,
          files: [files[0]],
        });
        return { ok: true };
      }
      return { ok: false, reason: 'This browser does not support file sharing.' };
    }

    await navigator.share(payload);
    return { ok: true };
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      return { ok: false, cancelled: true, reason: 'Share dismissed.' };
    }
    return { ok: false, reason: err?.message || 'Unable to open native share sheet.' };
  }
}

/**
 * Copy a single PNG asset directly to the system clipboard as `image/png`.
 */
export async function copyPngAssetToClipboard(
  asset: PngExportAsset
): Promise<{ ok: boolean; reason?: string }> {
  if (
    typeof navigator === 'undefined' ||
    typeof navigator.clipboard?.write !== 'function' ||
    typeof ClipboardItem === 'undefined'
  ) {
    return { ok: false, reason: 'Clipboard PNG copy is unavailable in this browser.' };
  }
  try {
    await navigator.clipboard.write([
      new ClipboardItem({ 'image/png': asset.blob }),
    ]);
    return { ok: true };
  } catch (err: any) {
    return { ok: false, reason: err?.message || 'Clipboard copy was blocked.' };
  }
}

export function subscribePngExportSheet(listener: SheetListener): () => void {
  sheetListeners.add(listener);
  listener(activeSheetRequest);
  return () => {
    sheetListeners.delete(listener);
  };
}

export function openPngExportSheet(request: PngDistributionRequest): void {
  activeSheetRequest = request;
  lastExportedRequest = request;
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(new Event('mimi:png-export-sheet-open'));
    } catch {}
  }
  sheetListeners.forEach((fn) => fn(activeSheetRequest));
}

export function closePngExportSheet(): void {
  activeSheetRequest = null;
  sheetListeners.forEach((fn) => fn(null));
}

export function updateActivePngExportRequest(
  updater: (current: PngDistributionRequest) => PngDistributionRequest
): void {
  if (!activeSheetRequest) return;
  activeSheetRequest = updater(activeSheetRequest);
  lastExportedRequest = activeSheetRequest;
  sheetListeners.forEach((fn) => fn(activeSheetRequest));
}

export function getLastPngDistributionRequest(): PngDistributionRequest | null {
  return lastExportedRequest;
}

/**
 * Open PngExportSheet in pre-generation configuration mode so the user can choose
 * paper size (A4 / US Letter) and orientation (Portrait / Landscape) before generating PNG assets.
 */
export function openPngExportConfigurator(params: {
  title: string;
  subtitle?: string;
  shareText?: string;
  captionText?: string;
  socialPreviewContext?: SocialSharePreviewContext;
  formatMode?: ExportFormatMode;
  initialPaperSize?: ExportPaperSize;
  initialOrientation?: ExportOrientation;
  initialSocialAspect?: ExportSocialAspect;
  initialTheme?: ExportVisualTheme;
  supportsPaperSize?: boolean;
  supportsOrientation?: boolean;
  supportsSocialPresets?: boolean;
  supportsThemes?: boolean;
  expectedCount?: number;
  generateAssets: (config: ExportLayoutConfig) => Promise<PngExportAsset[]>;
}): PngDistributionOutcome {
  const formatMode: ExportFormatMode = params.formatMode || 'plate-a4';
  const isSocialMode =
    formatMode === '9:16' ||
    formatMode === '4:5' ||
    formatMode === '1:1' ||
    formatMode === '16:9';
  const initialSocialAspect: ExportSocialAspect | undefined =
    params.initialSocialAspect ||
    (isSocialMode
      ? formatMode === '9:16' && params.initialOrientation === 'landscape'
        ? '16:9'
        : (formatMode as ExportSocialAspect)
      : undefined);

  const request: PngDistributionRequest = {
    id: `dist_cfg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title: params.title,
    subtitle: params.subtitle,
    shareText: params.shareText,
    captionText: params.captionText,
    socialPreviewContext: params.socialPreviewContext,
    assets: [],
    formatMode,
    layoutConfig: {
      paperSize: params.initialPaperSize === 'letter' ? 'letter' : 'a4',
      orientation:
        initialSocialAspect === '16:9' || params.initialOrientation === 'landscape'
          ? 'landscape'
          : 'portrait',
      ...(initialSocialAspect ? { socialAspect: initialSocialAspect } : {}),
      ...(params.initialTheme ? { theme: params.initialTheme } : {}),
    },
    supportsPaperSize: params.supportsPaperSize ?? !isSocialMode,
    supportsOrientation: params.supportsOrientation ?? true,
    supportsSocialPresets: params.supportsSocialPresets ?? isSocialMode,
    supportsThemes: params.supportsThemes ?? true,
    expectedCount: params.expectedCount ?? 1,
    generateAssets: params.generateAssets,
    createdAt: Date.now(),
  };

  openPngExportSheet(request);

  return {
    ok: true,
    count: params.expectedCount ?? 1,
    mode: 'sheet',
    sheetOpened: true,
    message: 'Choose layout and theme in PNG Export Sheet to generate.',
    assets: [],
  };
}

/**
 * Distribute one or more verified PNG assets seamlessly across Desktop, Mobile Safari, Android,
 * and installed Standalone PWAs.
 */
export async function distributePngAssets(
  assets: PngExportAsset[],
  options: {
    title: string;
    subtitle?: string;
    shareText?: string;
    captionText?: string;
    socialPreviewContext?: SocialSharePreviewContext;
    preferSheet?: boolean;
    autoDownloadDesktop?: boolean;
  }
): Promise<PngDistributionOutcome> {
  if (!assets.length) {
    return {
      ok: false,
      count: 0,
      mode: 'failed',
      sheetOpened: false,
      message: 'No PNG images could be rendered for export.',
      error: 'empty_assets',
      assets: [],
    };
  }

  const request: PngDistributionRequest = {
    id: `dist_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title: options.title,
    subtitle: options.subtitle,
    shareText: options.shareText,
    captionText: options.captionText,
    socialPreviewContext: options.socialPreviewContext,
    assets,
    createdAt: Date.now(),
  };
  lastExportedRequest = request;

  const caps = detectPwaDistributionCapabilities();
  const strategy = resolveDistributionStrategy(caps, assets.length, {
    preferSheet: options.preferSheet,
    autoDownloadDesktop: options.autoDownloadDesktop,
  });

  if (strategy === 'sheet') {
    openPngExportSheet(request);
    return {
      ok: true,
      count: assets.length,
      mode: 'sheet',
      sheetOpened: true,
      message:
        assets.length === 1
          ? `PNG ready (${assets[0].width}×${assets[0].height}) — Share, Copy, or Save.`
          : `${assets.length} PNG plates ready — Share All or Save individually.`,
      assets,
    };
  }

  if (strategy === 'download+sheet') {
    openPngExportSheet(request);
    return {
      ok: true,
      count: assets.length,
      mode: 'download+sheet',
      sheetOpened: true,
      message: `${assets.length} PNG plates compiled in distribution sheet — Download All or Share.`,
      assets,
    };
  }

  // Desktop single-file fast path: trigger crisp Blob download immediately AND keep sheet available
  const downloaded = triggerPngBlobDownload(assets[0].blob, assets[0].filename);
  if (!downloaded) {
    openPngExportSheet(request);
    return {
      ok: true,
      count: 1,
      mode: 'sheet',
      sheetOpened: true,
      message: 'Opened PNG distribution sheet to save or share.',
      assets,
    };
  }

  return {
    ok: true,
    count: 1,
    mode: 'download',
    sheetOpened: false,
    message: `Downloaded ${assets[0].filename} (${assets[0].width}×${assets[0].height} PNG · ${formatByteSize(assets[0].byteSize)}).`,
    assets,
  };
}

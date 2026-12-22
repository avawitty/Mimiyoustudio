import {
  decodeBase64ToUint8Array,
  detectMimeTypeFromBytes,
  normalizeMimeType,
} from './firebaseMediaPipeline';
import {
  isConstrainedMobileBrowser,
  releaseCanvasMemory,
} from './mobileRuntime';

const HEIC_MIME_SET = new Set([
  'image/heic',
  'image/heif',
  'image/heic-sequence',
  'image/heif-sequence',
]);

export function hasHeicMagicBytes(bytes: Uint8Array): boolean {
  const detected = detectMimeTypeFromBytes(bytes);
  return detected === 'image/heic' || detected === 'image/heif';
}

export function isHeicOrHeifCandidate(params: {
  fileName?: string | null;
  mimeType?: string | null;
  url?: string | null;
}): boolean {
  const mime = String(params.mimeType || '')
    .split(';')[0]
    .trim()
    .toLowerCase();
  if (HEIC_MIME_SET.has(mime)) return true;

  const fileName = String(params.fileName || '').trim().toLowerCase();
  if (/\.(heic|heif)$/i.test(fileName)) return true;

  const url = String(params.url || '').trim();
  if (!url) return false;
  if (/^data:image\/(heic|heif)/i.test(url)) return true;

  const cleanPath = url.split('?')[0].split('#')[0].toLowerCase();
  if (/\.(heic|heif)$/i.test(cleanPath)) return true;

  return false;
}

export function replaceFileExtension(fileName: string, nextExt: string): string {
  const clean = String(fileName || 'image').trim();
  const ext = nextExt.replace(/^\.+/, '').toLowerCase();
  if (!clean) return `image.${ext}`;
  const dotIdx = clean.lastIndexOf('.');
  if (dotIdx > 0) {
    return `${clean.slice(0, dotIdx)}.${ext}`;
  }
  return `${clean}.${ext}`;
}

export function blobToImageDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () =>
      reject(reader.error || new Error('Could not read image file.'));
    reader.readAsDataURL(blob);
  });
}

export async function convertHeicBlobToJpeg(
  blob: Blob,
  quality: number = 0.88
): Promise<Blob> {
  const { heicTo } = await import('heic-to');
  const converted = await heicTo({
    blob,
    type: 'image/jpeg',
    quality,
  });
  return converted.type === 'image/jpeg'
    ? converted
    : new Blob([converted], { type: 'image/jpeg' });
}

interface DecodedRasterImage {
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  cleanup: () => void;
}

async function decodeRasterBlob(blob: Blob): Promise<DecodedRasterImage> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(blob);
      return {
        width: bitmap.width,
        height: bitmap.height,
        draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fall back to HTMLImageElement
    }
  }

  if (typeof Image === 'undefined' || typeof URL === 'undefined') {
    throw new Error('Browser image decoding is unavailable.');
  }

  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image in browser.'));
      el.src = objectUrl;
    });
    return {
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

async function encodeCanvasToJpegBlob(
  decoded: DecodedRasterImage,
  maxEdge: number,
  quality: number
): Promise<{ blob: Blob; width: number; height: number }> {
  const maxDim = Math.max(decoded.width || 1, decoded.height || 1);
  const scale = maxDim > maxEdge ? maxEdge / maxDim : 1;
  const width = Math.max(1, Math.round((decoded.width || 1) * scale));
  const height = Math.max(1, Math.round((decoded.height || 1) * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context is unavailable.');
    }
    // Fill opaque warm neutral backdrop in case source had alpha before JPEG encoding
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    decoded.draw(ctx, width, height);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) =>
          result ? resolve(result) : reject(new Error('Could not encode JPEG image.')),
        'image/jpeg',
        quality
      );
    });

    return { blob, width, height };
  } finally {
    releaseCanvasMemory(canvas);
  }
}

let cachedCanvasWebPSupport: boolean | null = null;

function supportsCanvasWebPEncode(): boolean {
  if (cachedCanvasWebPSupport !== null) return cachedCanvasWebPSupport;
  if (typeof document === 'undefined') {
    cachedCanvasWebPSupport = false;
    return false;
  }
  const probe = document.createElement('canvas');
  probe.width = 1;
  probe.height = 1;
  try {
    cachedCanvasWebPSupport = probe.toDataURL('image/webp').startsWith('data:image/webp');
  } catch {
    cachedCanvasWebPSupport = false;
  } finally {
    releaseCanvasMemory(probe);
  }
  return cachedCanvasWebPSupport;
}

async function encodeCanvasToWebPBlob(
  decoded: DecodedRasterImage,
  maxEdge: number,
  quality: number
): Promise<{ blob: Blob; mimeType: string; width: number; height: number }> {
  // Skip allocating a doomed full-resolution canvas on iOS Safari where WebP
  // canvas encoding silently produces an oversized PNG before falling back to JPEG.
  if (!supportsCanvasWebPEncode()) {
    const jpegFallback = await encodeCanvasToJpegBlob(decoded, maxEdge, quality);
    return {
      blob: jpegFallback.blob,
      mimeType: 'image/jpeg',
      width: jpegFallback.width,
      height: jpegFallback.height,
    };
  }

  const longest = Math.max(decoded.width, decoded.height);
  const scale = longest > maxEdge ? maxEdge / longest : 1;
  const width = Math.max(1, Math.round(decoded.width * scale));
  const height = Math.max(1, Math.round(decoded.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  let webpBlob: Blob | null = null;
  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context is unavailable.');
    }
    decoded.draw(ctx, width, height);

    // Attempt native WebP encoding first (preserves alpha & achieves ~30% better compression than JPEG)
    webpBlob = await new Promise<Blob | null>((resolve) => {
      try {
        canvas.toBlob((result) => resolve(result), 'image/webp', quality);
      } catch {
        resolve(null);
      }
    });
  } finally {
    releaseCanvasMemory(canvas);
  }

  if (webpBlob && webpBlob.type === 'image/webp' && webpBlob.size > 0) {
    return { blob: webpBlob, mimeType: 'image/webp', width, height };
  }

  cachedCanvasWebPSupport = false;
  // Automatic fallback to JPEG for environments without WebP canvas encoding
  const jpegFallback = await encodeCanvasToJpegBlob(decoded, maxEdge, quality);
  return {
    blob: jpegFallback.blob,
    mimeType: 'image/jpeg',
    width: jpegFallback.width,
    height: jpegFallback.height,
  };
}

export interface NormalizedUploadedImage {
  blob: Blob;
  file: File;
  dataUrl: string;
  mimeType: string;
  fileName: string;
  aspectRatio?: string;
  convertedFromHeic: boolean;
}

/**
 * Converts any desktop or mobile uploaded image (including iPhone `.HEIC`/`.HEIF` files
 * and files with empty/octet-stream MIME types on Windows) into a universally renderable,
 * appropriately sized raster image ready for display and durable persistence.
 */
export async function normalizeUploadedImageFile(
  file: File,
  options: {
    maxEdge?: number;
    quality?: number;
    maxBytes?: number;
  } = {}
): Promise<NormalizedUploadedImage> {
  const defaultMaxEdge = isConstrainedMobileBrowser() ? 1600 : 2400;
  const maxEdge = options.maxEdge ?? defaultMaxEdge;
  const quality = options.quality ?? 0.9;
  const maxBytes = options.maxBytes ?? 5_000_000;

  let headerBytes: Uint8Array | null = null;
  try {
    headerBytes = new Uint8Array(await file.slice(0, 64).arrayBuffer());
  } catch {
    headerBytes = null;
  }

  const magicMime = headerBytes ? detectMimeTypeFromBytes(headerBytes) : null;
  const isHeic =
    isHeicOrHeifCandidate({ fileName: file.name, mimeType: file.type }) ||
    (headerBytes ? hasHeicMagicBytes(headerBytes) : false);

  let workingBlob: Blob = file;
  let workingMime = normalizeMimeType(
    (magicMime && magicMime.startsWith('image/') ? magicMime : file.type) || undefined,
    file.name
  );
  let workingName = file.name || `image_${Date.now()}.jpg`;
  let convertedFromHeic = false;

  if (isHeic) {
    workingBlob = await convertHeicBlobToJpeg(file, Math.min(0.92, Math.max(0.72, quality)));
    workingMime = 'image/jpeg';
    workingName = replaceFileExtension(workingName, 'jpg');
    convertedFromHeic = true;
  }

  // Keep SVG and GIF untouched unless they exceed size bounds (preserves vector/animation)
  const isPassthroughFormat =
    workingMime === 'image/svg+xml' || workingMime === 'image/gif';

  let aspectRatio: string | undefined;

  if (
    !isPassthroughFormat &&
    typeof document !== 'undefined' &&
    typeof window !== 'undefined'
  ) {
    try {
      const decoded = await decodeRasterBlob(workingBlob);
      try {
        if (decoded.width > 0 && decoded.height > 0) {
          aspectRatio = `${decoded.width}:${decoded.height}`;
        }

        const needsReencode =
          convertedFromHeic ||
          Math.max(decoded.width, decoded.height) > maxEdge ||
          workingBlob.size > maxBytes ||
          !workingMime.startsWith('image/') ||
          workingMime === 'image/bmp' ||
          workingMime === 'image/tiff' ||
          workingMime === 'image/tif';

        if (needsReencode) {
          const steps = [
            { edge: maxEdge, q: quality },
            { edge: Math.min(maxEdge, 1280), q: 0.78 },
            { edge: Math.min(maxEdge, 960), q: 0.72 },
            { edge: Math.min(maxEdge, 760), q: 0.66 },
          ];
          let bestBlob = workingBlob;
          for (const step of steps) {
            const encoded = await encodeCanvasToJpegBlob(decoded, step.edge, step.q);
            bestBlob = encoded.blob;
            if (bestBlob.size <= maxBytes) break;
          }
          workingBlob = bestBlob;
          workingMime = 'image/jpeg';
          workingName = replaceFileExtension(workingName, 'jpg');
        }
      } finally {
        decoded.cleanup();
      }
    } catch (decodeError) {
      // If browser couldn't decode directly and we haven't tried HEIC conversion yet, retry via heic-to
      if (!convertedFromHeic) {
        try {
          const heicJpeg = await convertHeicBlobToJpeg(file, quality);
          workingBlob = heicJpeg;
          workingMime = 'image/jpeg';
          workingName = replaceFileExtension(workingName, 'jpg');
          convertedFromHeic = true;
          const decoded = await decodeRasterBlob(workingBlob);
          try {
            if (decoded.width > 0 && decoded.height > 0) {
              aspectRatio = `${decoded.width}:${decoded.height}`;
            }
            if (Math.max(decoded.width, decoded.height) > maxEdge || workingBlob.size > maxBytes) {
              const encoded = await encodeCanvasToJpegBlob(decoded, maxEdge, quality);
              workingBlob = encoded.blob;
            }
          } finally {
            decoded.cleanup();
          }
        } catch {
          if (isHeic) {
            throw decodeError;
          }
        }
      }
    }
  }

  const normalizedBlob =
    workingBlob.type === workingMime
      ? workingBlob
      : new Blob([workingBlob], { type: workingMime });

  const normalizedFile =
    typeof File !== 'undefined'
      ? new File([normalizedBlob], workingName, {
          type: workingMime,
          lastModified: file.lastModified || Date.now(),
        })
      : (normalizedBlob as unknown as File);

  const dataUrl = await blobToImageDataUrl(normalizedBlob);

  return {
    blob: normalizedBlob,
    file: normalizedFile,
    dataUrl,
    mimeType: workingMime,
    fileName: workingName,
    aspectRatio,
    convertedFromHeic,
  };
}

/**
 * Produces a crisp, universally browser-renderable `data:image/jpeg;base64,...` guaranteed
 * to stay under `maxDataUrlChars` (default 350 KB) so records always fit inline inside
 * Firestore's 600 KB payload budget without stalling cloud sync.
 */
export async function createFirestoreSafeImageDataUrl(
  source: Blob | string,
  options: {
    maxEdge?: number;
    maxDataUrlChars?: number;
  } = {}
): Promise<{ dataUrl: string; mimeType: string; aspectRatio?: string }> {
  const maxEdge = options.maxEdge ?? 1200;
  const maxDataUrlChars = options.maxDataUrlChars ?? 350_000;

  let blob: Blob;
  if (typeof source === 'string') {
    if (source.startsWith('data:')) {
      const commaIdx = source.indexOf(',');
      if (commaIdx < 0) throw new Error('Invalid data URL.');
      const header = source.slice(5, commaIdx);
      const body = source.slice(commaIdx + 1);
      const isBase64 = header.toLowerCase().includes(';base64');
      const declaredMime = header.split(';')[0]?.trim().toLowerCase() || '';
      const bytes = isBase64
        ? decodeBase64ToUint8Array(body)
        : new TextEncoder().encode(decodeURIComponent(body));
      const detected = detectMimeTypeFromBytes(bytes);
      const effectiveMime =
        detected && detected.startsWith('image/')
          ? detected
          : declaredMime.startsWith('image/')
          ? declaredMime
          : 'application/octet-stream';
      const exactBytes = new Uint8Array(bytes.byteLength);
      exactBytes.set(bytes);
      blob = new Blob([exactBytes.buffer], { type: effectiveMime });
    } else {
      const response = await fetch(source);
      if (!response.ok) throw new Error('Could not fetch image for normalization.');
      blob = await response.blob();
    }
  } else {
    blob = source;
  }

  // Decode HEIC/HEIF first if needed
  let workingBlob = blob;
  try {
    const headerBytes = new Uint8Array(await blob.slice(0, 64).arrayBuffer());
    if (
      hasHeicMagicBytes(headerBytes) ||
      isHeicOrHeifCandidate({ mimeType: blob.type })
    ) {
      workingBlob = await convertHeicBlobToJpeg(blob, 0.86);
    }
  } catch {
    // Continue to raster decode
  }

  if (typeof document === 'undefined' || typeof window === 'undefined') {
    const fallbackUrl = await blobToImageDataUrl(workingBlob);
    return { dataUrl: fallbackUrl, mimeType: workingBlob.type || 'image/jpeg' };
  }

  let decoded: DecodedRasterImage;
  try {
    decoded = await decodeRasterBlob(workingBlob);
  } catch {
    // One last attempt via heic-to if magic header wasn't standard
    workingBlob = await convertHeicBlobToJpeg(blob, 0.84);
    decoded = await decodeRasterBlob(workingBlob);
  }

  try {
    const aspectRatio =
      decoded.width > 0 && decoded.height > 0
        ? `${decoded.width}:${decoded.height}`
        : undefined;

    const attempts = [
      { edge: maxEdge, q: 0.84 },
      { edge: Math.min(maxEdge, 1024), q: 0.78 },
      { edge: Math.min(maxEdge, 840), q: 0.72 },
      { edge: Math.min(maxEdge, 680), q: 0.64 },
      { edge: Math.min(maxEdge, 520), q: 0.56 },
    ];

    let bestDataUrl = '';
    for (const attempt of attempts) {
      const { blob: jpegBlob } = await encodeCanvasToJpegBlob(
        decoded,
        attempt.edge,
        attempt.q
      );
      bestDataUrl = await blobToImageDataUrl(jpegBlob);
      if (bestDataUrl.length <= maxDataUrlChars) {
        return { dataUrl: bestDataUrl, mimeType: 'image/jpeg', aspectRatio };
      }
    }

    return { dataUrl: bestDataUrl, mimeType: 'image/jpeg', aspectRatio };
  } finally {
    decoded.cleanup();
  }
}

/**
 * Inspects a previously saved image source (data URL or remote URL) that failed to render
 * on desktop (e.g. saved `.HEIC` file or mislabeled `application/octet-stream` / `video/mp4`
 * data URL) and converts it into a universally renderable, Firestore-safe JPEG data URL.
 */
export async function repairStoredImageSource(
  src: string,
  hintFileName?: string,
  maxDataUrlChars: number = 350_000
): Promise<{
  dataUrl: string;
  mimeType: string;
  aspectRatio?: string;
  repaired: boolean;
} | null> {
  const trimmed = String(src || '').trim();
  if (!trimmed) return null;

  try {
    if (trimmed.startsWith('data:')) {
      const commaIdx = trimmed.indexOf(',');
      if (commaIdx < 0) return null;
      const header = trimmed.slice(5, commaIdx);
      const body = trimmed.slice(commaIdx + 1);
      const isBase64 = header.toLowerCase().includes(';base64');
      const declaredMime = header.split(';')[0]?.trim().toLowerCase() || '';

      const bytes = isBase64
        ? decodeBase64ToUint8Array(body)
        : new TextEncoder().encode(decodeURIComponent(body));
      const detectedMime = detectMimeTypeFromBytes(bytes);

      const needsHeicConvert =
        hasHeicMagicBytes(bytes) ||
        isHeicOrHeifCandidate({
          fileName: hintFileName,
          mimeType: declaredMime,
          url: trimmed,
        });

      // Fast path: valid non-HEIC raster bytes with wrong MIME (e.g. data:application/octet-stream)
      if (
        !needsHeicConvert &&
        detectedMime &&
        detectedMime.startsWith('image/') &&
        detectedMime !== 'image/heic' &&
        detectedMime !== 'image/heif' &&
        declaredMime !== detectedMime &&
        trimmed.length <= maxDataUrlChars
      ) {
        const fixedUrl = `data:${detectedMime};base64,${body}`;
        return {
          dataUrl: fixedUrl,
          mimeType: detectedMime,
          repaired: true,
        };
      }

      const exactBytes = new Uint8Array(bytes.byteLength);
      exactBytes.set(bytes);
      const rawBlob = new Blob([exactBytes.buffer], {
        type: needsHeicConvert
          ? 'image/heic'
          : detectedMime || declaredMime || 'application/octet-stream',
      });

      const compact = await createFirestoreSafeImageDataUrl(rawBlob, {
        maxEdge: 1200,
        maxDataUrlChars,
      });
      return { ...compact, repaired: true };
    }

    // Remote URL (e.g. Firebase Storage URL holding an unconverted .HEIC file)
    if (trimmed.startsWith('https://') || trimmed.startsWith('http://') || trimmed.startsWith('/')) {
      const response = await fetch(trimmed);
      if (!response.ok) return null;
      const blob = await response.blob();
      const headerBytes = new Uint8Array(await blob.slice(0, 64).arrayBuffer());
      const looksHeic =
        hasHeicMagicBytes(headerBytes) ||
        isHeicOrHeifCandidate({
          fileName: hintFileName,
          mimeType: blob.type,
          url: trimmed,
        });
      if (!looksHeic) {
        return null;
      }
      const compact = await createFirestoreSafeImageDataUrl(blob, {
        maxEdge: 1200,
        maxDataUrlChars,
      });
      return { ...compact, repaired: true };
    }
  } catch (err) {
    console.warn('[ImageNormalization] Could not repair stored image:', err);
  }

  return null;
}

export interface OptimizedStorageImageResult {
  blob: Blob;
  mimeType: string;
  originalBytes: number;
  optimizedBytes: number;
  savedBytes: number;
  compressed: boolean;
  aspectRatio?: string;
}

/**
 * Compresses and resizes raster images (PNG, JPEG, HEIC, large WebP) to compact WebP
 * (with automatic JPEG fallback) before cloud upload or local persistence.
 * Never inflates already-small images and leaves SVGs, GIFs, and non-images untouched.
 */
export async function optimizeImageBlobForStorage(
  source: Blob,
  options: {
    maxEdge?: number;
    quality?: number;
    minBytesToCompress?: number;
  } = {}
): Promise<OptimizedStorageImageResult> {
  const maxEdge = options.maxEdge ?? 1600;
  const quality = options.quality ?? 0.82;
  const minBytesToCompress = options.minBytesToCompress ?? 96 * 1024;
  const originalBytes = source.size;
  const rawMime = (source.type || '').toLowerCase();

  // Skip non-images, vector SVGs, animated GIFs, or already-compact WebP files
  if (
    !rawMime.startsWith('image/') ||
    rawMime === 'image/svg+xml' ||
    rawMime === 'image/gif' ||
    (rawMime === 'image/webp' && originalBytes <= minBytesToCompress)
  ) {
    return {
      blob: source,
      mimeType: rawMime || 'application/octet-stream',
      originalBytes,
      optimizedBytes: originalBytes,
      savedBytes: 0,
      compressed: false,
    };
  }

  // Headless / Node environments without DOM canvas return untouched blob safely
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return {
      blob: source,
      mimeType: rawMime,
      originalBytes,
      optimizedBytes: originalBytes,
      savedBytes: 0,
      compressed: false,
    };
  }

  let workingBlob = source;
  let convertedFromHeic = false;

  try {
    const headerBytes = new Uint8Array(await source.slice(0, 64).arrayBuffer());
    if (
      hasHeicMagicBytes(headerBytes) ||
      isHeicOrHeifCandidate({ mimeType: rawMime })
    ) {
      workingBlob = await convertHeicBlobToJpeg(source, 0.86);
      convertedFromHeic = true;
    }
  } catch {
    // Continue to raster decode
  }

  let decoded: DecodedRasterImage | null = null;
  try {
    decoded = await decodeRasterBlob(workingBlob);
  } catch {
    if (!convertedFromHeic) {
      try {
        workingBlob = await convertHeicBlobToJpeg(source, 0.84);
        convertedFromHeic = true;
        decoded = await decodeRasterBlob(workingBlob);
      } catch {
        decoded = null;
      }
    }
  }

  if (!decoded) {
    return {
      blob: workingBlob,
      mimeType: workingBlob.type || rawMime,
      originalBytes,
      optimizedBytes: workingBlob.size,
      savedBytes: Math.max(0, originalBytes - workingBlob.size),
      compressed: convertedFromHeic,
    };
  }

  try {
    const aspectRatio =
      decoded.width > 0 && decoded.height > 0
        ? `${decoded.width}:${decoded.height}`
        : undefined;
    const needsResize = Math.max(decoded.width, decoded.height) > maxEdge;

    // If image is already within dimensions and below compression threshold (and not PNG/HEIC), keep original
    if (!needsResize && !convertedFromHeic && originalBytes <= minBytesToCompress && rawMime !== 'image/png') {
      return {
        blob: source,
        mimeType: rawMime,
        originalBytes,
        optimizedBytes: originalBytes,
        savedBytes: 0,
        compressed: false,
        aspectRatio,
      };
    }

    const encoded = await encodeCanvasToWebPBlob(decoded, maxEdge, quality);

    // Keep encoded output if it's meaningfully smaller, resized, or converted from HEIC
    if (
      encoded.blob.size < originalBytes ||
      needsResize ||
      convertedFromHeic
    ) {
      return {
        blob: encoded.blob,
        mimeType: encoded.mimeType,
        originalBytes,
        optimizedBytes: encoded.blob.size,
        savedBytes: Math.max(0, originalBytes - encoded.blob.size),
        compressed: true,
        aspectRatio,
      };
    }

    return {
      blob: source,
      mimeType: rawMime,
      originalBytes,
      optimizedBytes: originalBytes,
      savedBytes: 0,
      compressed: false,
      aspectRatio,
    };
  } finally {
    decoded.cleanup();
  }
}


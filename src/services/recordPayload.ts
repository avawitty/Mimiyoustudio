const INLINE_BYTES = 600_000;
const CHUNK_BYTES = 4 * 1024 * 1024;
const hash = async (bytes: Uint8Array) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes as BufferSource))).map(b => b.toString(16).padStart(2, '0')).join('');

/** Split large complete records into immutable, verified assets, never shortened summaries. */
export async function encodeRecordPayload(data: unknown, upload: (blob: Blob) => Promise<string>): Promise<string> {
  const json = JSON.stringify(data);
  const bytes = new TextEncoder().encode(json);
  if (bytes.length <= INLINE_BYTES) return `{"format":1,"data":${json}}`;
  const chunks: Array<{ url: string; sha256: string }> = [];
  for (let offset = 0; offset < bytes.length; offset += CHUNK_BYTES) {
    const chunk = bytes.slice(offset, offset + CHUNK_BYTES);
    chunks.push({ url: await upload(new Blob([chunk], { type: 'application/json' })), sha256: await hash(chunk) });
  }
  return JSON.stringify({ format: 1, chunks, byteLength: bytes.length });
}

export async function decodeRecordPayload(payload: string, download: (url: string) => Promise<Uint8Array>): Promise<any> {
  const envelope = JSON.parse(payload);
  if (envelope.format !== 1) throw new Error('Unsupported saved record format.');
  if ('data' in envelope) return envelope.data;
  if (!Array.isArray(envelope.chunks) || !Number.isSafeInteger(envelope.byteLength) || envelope.byteLength < 0) throw new Error('Saved record is incomplete.');
  const parts: Uint8Array[] = [];
  for (const chunk of envelope.chunks) {
    const bytes = await download(chunk.url);
    if (await hash(bytes) !== chunk.sha256) throw new Error('Saved media verification failed. The local copy has been retained.');
    parts.push(bytes);
  }
  if (parts.reduce((sum, part) => sum + part.length, 0) !== envelope.byteLength) throw new Error('Saved record is incomplete.');
  const bytes = new Uint8Array(envelope.byteLength);
  let offset = 0;
  parts.forEach(part => { bytes.set(part, offset); offset += part.length; });
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
}

export const MIN_INLINE_MEDIA_OFFLOAD_CHARS = 32_000;

const OFFLOADABLE_DATA_MEDIA_RE = /^data:(?:image\/(?!svg\+xml)|audio\/|video\/)/i;

/** Returns true for large non-SVG inline data URIs (raster images, audio, video) that belong in object storage. */
export function isOffloadableDataMediaUrl(
  value: string,
  minChars = MIN_INLINE_MEDIA_OFFLOAD_CHARS
): boolean {
  return value.length >= minChars && OFFLOADABLE_DATA_MEDIA_RE.test(value);
}

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error || new Error('Could not preserve attached media.'));
    reader.readAsDataURL(blob);
  });
}

function runWithDedupedCache(
  cache: Map<string, Promise<string>>,
  key: string,
  factory: () => Promise<string>
): Promise<string> {
  const existing = cache.get(key);
  if (existing) return existing;
  const promise = factory();
  cache.set(key, promise);
  return promise;
}

/**
 * Recursively offloads `blob:` URLs and large inline base64 media data URIs to durable
 * object storage URLs (copy-on-write, deduplicated per pass).
 * If uploading an asset fails (e.g., offline), safely retains/falls back to the local data URL
 * so user media is never lost.
 */
export async function offloadRecordInlineMedia<T>(
  value: T,
  upload: (media: Blob | string) => Promise<string>,
  options?: { minDataUrlChars?: number; cache?: Map<string, Promise<string>> }
): Promise<T> {
  const minDataUrlChars = options?.minDataUrlChars ?? MIN_INLINE_MEDIA_OFFLOAD_CHARS;
  const cache = options?.cache ?? new Map<string, Promise<string>>();

  if (typeof value === 'string') {
    if (value.startsWith('blob:')) {
      return (await runWithDedupedCache(cache, value, async () => {
        const response = await fetch(value);
        if (!response.ok) throw new Error('Could not preserve attached media. Keep this page open and retry.');
        const blob = await response.blob();
        try {
          const uploadedUrl = await upload(blob);
          if (uploadedUrl && !uploadedUrl.startsWith('blob:')) return uploadedUrl;
        } catch {
          // Fall back to inline data URL when offline or upload fails so media is never dropped
        }
        return await readBlobAsDataUrl(blob);
      })) as T;
    }
    if (isOffloadableDataMediaUrl(value, minDataUrlChars)) {
      return (await runWithDedupedCache(cache, value, async () => {
        try {
          const uploadedUrl = await upload(value);
          if (uploadedUrl && !uploadedUrl.startsWith('blob:')) return uploadedUrl;
        } catch {
          // Retain original inline data URL safely on transient upload failure
        }
        return value;
      })) as T;
    }
    return value;
  }
  if (Array.isArray(value)) {
    let changed = false;
    const next = new Array(value.length);
    for (let i = 0; i < value.length; i += 1) {
      const item = value[i];
      const preserved = await offloadRecordInlineMedia(item, upload, { minDataUrlChars, cache });
      if (preserved !== item) changed = true;
      next[i] = preserved;
    }
    return (changed ? next : value) as T;
  }
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record);
    let changed = false;
    const next: Record<string, unknown> = {};
    for (let i = 0; i < keys.length; i += 1) {
      const key = keys[i];
      const item = record[key];
      if (item === undefined) {
        changed = true;
        continue;
      }
      const preserved = await offloadRecordInlineMedia(item, upload, { minDataUrlChars, cache });
      if (preserved !== item) changed = true;
      next[key] = preserved;
    }
    return (changed ? next : value) as T;
  }
  return value;
}

/**
 * Materialize session-only media before a record can be called saved (copy-on-write to avoid multi-MB clones).
 * When an `upload` handler is provided (signed-in cloud users), offloads `blob:` and large inline media
 * directly to Storage/CDN URLs instead of converting them into base64 strings.
 */
export async function preserveRecordMedia<T>(
  value: T,
  upload?: (media: Blob | string) => Promise<string>
): Promise<T> {
  if (upload) {
    return offloadRecordInlineMedia(value, upload);
  }
  if (typeof value === 'string') {
    if (!value.startsWith('blob:')) return value;
    const response = await fetch(value);
    if (!response.ok) throw new Error('Could not preserve attached media. Keep this page open and retry.');
    const blob = await response.blob();
    return (await readBlobAsDataUrl(blob)) as T;
  }
  if (Array.isArray(value)) {
    let changed = false;
    const next = new Array(value.length);
    for (let i = 0; i < value.length; i += 1) {
      const item = value[i];
      const preserved = await preserveRecordMedia(item);
      if (preserved !== item) changed = true;
      next[i] = preserved;
    }
    return (changed ? next : value) as T;
  }
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record);
    let changed = false;
    const next: Record<string, unknown> = {};
    for (let i = 0; i < keys.length; i += 1) {
      const key = keys[i];
      const item = record[key];
      if (item === undefined) {
        changed = true;
        continue;
      }
      const preserved = await preserveRecordMedia(item);
      if (preserved !== item) changed = true;
      next[key] = preserved;
    }
    return (changed ? next : value) as T;
  }
  return value;
}

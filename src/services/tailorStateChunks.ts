export const MAX_TAILOR_INLINE_BYTES = 700_000;
export const MAX_TAILOR_CHUNK_BYTES = 600_000;
export const MAX_TAILOR_CHUNKS = 60;
export const TAILOR_CHUNK_BATCH_SIZE = 5;
export const FIRESTORE_CHUNKS_SCHEME = 'firestore-chunks://v1/';

const CHUNK_URL_RE = /^firestore-chunks:\/\/v1\/([A-Za-z0-9_-]{8,32})\/([1-9]|[1-5][0-9]|60)$/;
const UTF8_ENCODER = new TextEncoder();

export interface ParsedFirestoreChunksUrl {
  saveId: string;
  count: number;
}

export function createTailorChunkSaveId(): string {
  const raw =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now().toString(16)}${Math.random().toString(16).slice(2, 14)}`;
  return `c${raw.slice(0, 15)}`;
}

export function buildFirestoreChunksUrl(saveId: string, count: number): string {
  if (!/^[A-Za-z0-9_-]{8,32}$/.test(saveId)) {
    throw new Error('Invalid chunk save identifier.');
  }
  if (!Number.isInteger(count) || count < 1 || count > MAX_TAILOR_CHUNKS) {
    throw new Error(`Invalid chunk count: ${count}.`);
  }
  return `${FIRESTORE_CHUNKS_SCHEME}${saveId}/${count}`;
}

export function parseFirestoreChunksUrl(url: unknown): ParsedFirestoreChunksUrl | null {
  if (typeof url !== 'string') return null;
  const match = CHUNK_URL_RE.exec(url);
  if (!match) return null;
  return { saveId: match[1], count: Number(match[2]) };
}

export function tailorChunkDocId(saveId: string, index: number): string {
  return `${saveId}_${index}`;
}

/**
 * Splits a JSON string into UTF-16 surrogate-safe slices whose UTF-8 byte
 * length stays strictly within `maxChunkBytes` (default 600 KB), comfortably
 * under Firestore's 700,000-byte security rule cap and 1 MiB document limit.
 */
export function splitPayloadIntoFirestoreChunks(
  payload: string,
  maxChunkBytes: number = MAX_TAILOR_CHUNK_BYTES,
  maxChunks: number = MAX_TAILOR_CHUNKS
): string[] {
  if (!payload) {
    throw new Error('Cannot chunk an empty Tailor payload.');
  }

  const chunks: string[] = [];
  let offset = 0;

  while (offset < payload.length) {
    let end = Math.min(payload.length, offset + maxChunkBytes);

    // Avoid splitting a UTF-16 surrogate pair across chunk boundaries.
    if (end < payload.length) {
      const code = payload.charCodeAt(end - 1);
      if (code >= 0xd800 && code <= 0xdbff) {
        end -= 1;
      }
    }

    let slice = payload.slice(offset, end);
    let encodedBytes = UTF8_ENCODER.encode(slice).length;

    while (encodedBytes > maxChunkBytes && end > offset + 1) {
      // Shrink proportionally with a slight safety margin for multi-byte chars.
      const ratio = maxChunkBytes / encodedBytes;
      let nextEnd = offset + Math.max(1, Math.floor((end - offset) * ratio * 0.95));
      if (nextEnd >= end) {
        nextEnd = end - 1;
      }
      if (nextEnd > offset + 1) {
        const code = payload.charCodeAt(nextEnd - 1);
        if (code >= 0xd800 && code <= 0xdbff) {
          nextEnd -= 1;
        }
      }
      end = nextEnd;
      slice = payload.slice(offset, end);
      encodedBytes = UTF8_ENCODER.encode(slice).length;
    }

    chunks.push(slice);
    offset = end;

    if (chunks.length > maxChunks) {
      throw new Error(
        `This Tailor draft is too large for chunked cloud fallback (exceeds ${maxChunks} chunks). Your draft remains saved on this device.`
      );
    }
  }

  return chunks;
}

/**
 * Detects Firebase Storage permission/configuration errors where saving Tailor
 * state as owner-only chunked Firestore records is the safe zero-data-loss fallback.
 */
export function isStoragePermissionFallbackError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const record = error as { code?: unknown; message?: unknown };
  const code = typeof record.code === 'string' ? record.code.toLowerCase() : '';
  const message = typeof record.message === 'string' ? record.message.toLowerCase() : '';

  if (
    code === 'storage/unauthorized' ||
    code === 'storage/unauthenticated' ||
    code === 'storage/forbidden' ||
    code === 'storage/bucket-not-found' ||
    code === 'storage/project-not-found'
  ) {
    return true;
  }

  return (
    message.includes('storage/unauthorized') ||
    message.includes('storage/unauthenticated') ||
    message.includes('storage/bucket-not-found') ||
    message.includes('storage/project-not-found')
  );
}

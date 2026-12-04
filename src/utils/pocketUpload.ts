import type { PocketItem } from '../types';
import { addToPocket, blobToDataURL, uploadMediaToStorage } from '../services/firebase';
import { normalizeMimeType } from './firebaseMediaPipeline';
import {
  createFirestoreSafeImageDataUrl,
  hasHeicMagicBytes,
  normalizeUploadedImageFile,
} from './imageNormalization';

export type UploadedPocketKind = 'image' | 'video' | 'audio' | 'file';

export const POCKET_UPLOAD_ACCEPT =
  'image/*,.heic,.heif,video/*,audio/*,.pdf,.txt,.md,.markdown,.csv,.json,.doc,.docx,.rtf,.xls,.xlsx,.zip';

export const MAX_POCKET_STORAGE_BYTES = 24 * 1024 * 1024; // 24 MB (below 25 MB Storage rule cap)
export const MAX_POCKET_INLINE_FALLBACK_BYTES = 12 * 1024 * 1024; // 12 MB safe chunked/IDB cap

const IMAGE_EXTENSIONS = new Set([
  'png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'avif', 'heic', 'heif', 'bmp', 'tif', 'tiff',
]);
const VIDEO_EXTENSIONS = new Set([
  'mp4', 'm4v', 'mov', 'webm', 'ogv', 'mkv', 'avi',
]);
const AUDIO_EXTENSIONS = new Set([
  'mp3', 'wav', 'm4a', 'aac', 'flac', 'ogg', 'opus', 'aiff', 'aif',
]);
const TEXT_PREVIEW_EXTENSIONS = new Set([
  'txt', 'md', 'markdown', 'csv', 'json', 'yaml', 'yml', 'xml', 'html', 'htm', 'rtf', 'log',
]);

export function classifyUploadedPocketFile(
  fileName: string,
  rawMimeType?: string | null
): {
  kind: UploadedPocketKind;
  mimeType: string;
  extension: string;
} {
  const cleanName = String(fileName || 'untitled').trim();
  const ext = cleanName.includes('.') ? cleanName.split('.').pop()!.toLowerCase() : '';
  const cleanedRaw = String(rawMimeType || '').split(';')[0].trim().toLowerCase();

  // Distinguish video/webm vs audio/webm explicitly using declared MIME first
  let kind: UploadedPocketKind = 'file';
  if (cleanedRaw.startsWith('image/')) {
    kind = 'image';
  } else if (cleanedRaw.startsWith('video/')) {
    kind = 'video';
  } else if (cleanedRaw.startsWith('audio/')) {
    kind = 'audio';
  } else if (IMAGE_EXTENSIONS.has(ext)) {
    kind = 'image';
  } else if (VIDEO_EXTENSIONS.has(ext)) {
    kind = 'video';
  } else if (AUDIO_EXTENSIONS.has(ext)) {
    kind = 'audio';
  }

  let mimeType = normalizeMimeType(cleanedRaw || undefined, cleanName);
  // Prevent normalizeMimeType's image/png default from mislabeling arbitrary unknown files
  if (kind === 'file' && mimeType === 'image/png' && !IMAGE_EXTENSIONS.has(ext)) {
    mimeType = cleanedRaw || 'application/octet-stream';
  }
  if (kind === 'video' && mimeType === 'audio/webm') {
    mimeType = 'video/webm';
  }

  return {
    kind,
    mimeType,
    extension: ext || (mimeType.split('/')[1]?.replace('+xml', '') || 'file'),
  };
}

export function stripFileExtensionToTitle(fileName: string): string {
  const base = String(fileName || 'Untitled Upload').trim();
  const withoutExt = base.replace(/\.[^.]+$/, '').replace(/[_\-]+/g, ' ').trim();
  return withoutExt || base || 'Untitled Upload';
}

export function formatPocketFileSize(bytes?: number): string {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes < 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatMediaDuration(seconds?: number): string {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds <= 0) return '';
  const total = Math.round(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function isTextPreviewableFile(fileName: string, mimeType?: string): boolean {
  const cleanMime = String(mimeType || '').toLowerCase();
  if (cleanMime.startsWith('text/') || cleanMime === 'application/json') return true;
  const ext = fileName.includes('.') ? fileName.split('.').pop()!.toLowerCase() : '';
  return TEXT_PREVIEW_EXTENSIONS.has(ext);
}

async function readImageDimensions(file: Blob): Promise<string | undefined> {
  if (typeof window === 'undefined' || typeof URL === 'undefined') return undefined;
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    const cleanup = () => URL.revokeObjectURL(objectUrl);
    img.onload = () => {
      const w = img.naturalWidth || 0;
      const h = img.naturalHeight || 0;
      cleanup();
      if (w > 0 && h > 0) {
        resolve(`${w}:${h}`);
      } else {
        resolve(undefined);
      }
    };
    img.onerror = () => {
      cleanup();
      resolve(undefined);
    };
    img.src = objectUrl;
  });
}

async function extractVideoMetadataAndPoster(
  file: File
): Promise<{ duration?: number; aspectRatio?: string; posterDataUrl?: string }> {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return {};
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    let settled = false;
    const finish = (result: { duration?: number; aspectRatio?: string; posterDataUrl?: string }) => {
      if (settled) return;
      settled = true;
      URL.revokeObjectURL(objectUrl);
      resolve(result);
    };

    const timer = setTimeout(() => finish({}), 4000);

    video.onloadedmetadata = () => {
      const duration = Number.isFinite(video.duration) ? video.duration : undefined;
      const aspectRatio =
        video.videoWidth > 0 && video.videoHeight > 0
          ? `${video.videoWidth}:${video.videoHeight}`
          : undefined;
      try {
        video.currentTime = Math.min(0.4, (duration || 1) * 0.15);
      } catch {
        clearTimeout(timer);
        finish({ duration, aspectRatio });
      }
    };

    video.onseeked = () => {
      clearTimeout(timer);
      const duration = Number.isFinite(video.duration) ? video.duration : undefined;
      const aspectRatio =
        video.videoWidth > 0 && video.videoHeight > 0
          ? `${video.videoWidth}:${video.videoHeight}`
          : undefined;
      try {
        const maxDim = 480;
        const scale = Math.min(1, maxDim / Math.max(video.videoWidth || 1, video.videoHeight || 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round((video.videoWidth || 320) * scale));
        canvas.height = Math.max(1, Math.round((video.videoHeight || 180) * scale));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const posterDataUrl = canvas.toDataURL('image/jpeg', 0.78);
          finish({ duration, aspectRatio, posterDataUrl });
          return;
        }
      } catch {
        // Ignore canvas draw failures (e.g. codec restrictions)
      }
      finish({ duration, aspectRatio });
    };

    video.onerror = () => {
      clearTimeout(timer);
      finish({});
    };

    video.src = objectUrl;
  });
}

async function extractAudioDuration(file: File): Promise<number | undefined> {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return undefined;
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const audio = document.createElement('audio');
    audio.preload = 'metadata';
    const timer = setTimeout(() => {
      URL.revokeObjectURL(objectUrl);
      resolve(undefined);
    }, 3000);
    audio.onloadedmetadata = () => {
      clearTimeout(timer);
      const d = Number.isFinite(audio.duration) ? audio.duration : undefined;
      URL.revokeObjectURL(objectUrl);
      resolve(d);
    };
    audio.onerror = () => {
      clearTimeout(timer);
      URL.revokeObjectURL(objectUrl);
      resolve(undefined);
    };
    audio.src = objectUrl;
  });
}

export interface UploadFileToPocketParams {
  uid: string;
  file: File;
  folderId?: string;
  note?: string;
  tags?: string[];
}

export interface UploadFileToPocketResult {
  itemId: string;
  kind: UploadedPocketKind;
  title: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  storedVia: 'cloud_storage' | 'durable_record';
}

export async function uploadFileToPocket(
  params: UploadFileToPocketParams
): Promise<UploadFileToPocketResult> {
  const { uid, file, folderId, note, tags } = params;
  const initialClass = classifyUploadedPocketFile(file.name, file.type);
  let kind = initialClass.kind;
  let mimeType = initialClass.mimeType;
  let extension = initialClass.extension;

  // Detect HEIC/HEIF even when Windows desktop browsers omit extension or file.type
  if (kind === 'file') {
    try {
      const header = new Uint8Array(await file.slice(0, 64).arrayBuffer());
      if (hasHeicMagicBytes(header)) {
        kind = 'image';
        mimeType = 'image/heic';
        extension = 'heic';
      }
    } catch {
      // Ignore header inspection failure
    }
  }

  if (file.size > MAX_POCKET_STORAGE_BYTES) {
    throw new Error(
      `"${file.name}" (${formatPocketFileSize(file.size)}) exceeds the 24 MB upload limit.`
    );
  }

  const title = stripFileExtensionToTitle(file.name);
  let uploadBlob: Blob | File = file;
  let persistedFileName = file.name;
  let persistedFileSize = file.size;

  let mediaUrl = '';
  let storedVia: 'cloud_storage' | 'durable_record' = 'durable_record';
  let aspectRatio: string | undefined;
  let duration: number | undefined;
  let posterImageUrl: string | undefined;
  let textExcerpt: string | undefined;

  // Normalize desktop/mobile image uploads (transcode HEIC/HEIF -> JPEG, resize oversized camera photos)
  if (kind === 'image') {
    const normalized = await normalizeUploadedImageFile(file, {
      maxEdge: 1600,
      quality: 0.86,
      maxBytes: 1_800_000,
    });
    uploadBlob = normalized.blob;
    mimeType = normalized.mimeType;
    persistedFileName = normalized.fileName;
    persistedFileSize = normalized.blob.size;
    extension = normalized.mimeType.split('/')[1]?.replace('+xml', '') || 'jpg';
    if (extension === 'jpeg') extension = 'jpg';
    aspectRatio = normalized.aspectRatio || (await readImageDimensions(normalized.blob));
  } else if (kind === 'video') {
    const meta = await extractVideoMetadataAndPoster(file);
    duration = meta.duration;
    aspectRatio = meta.aspectRatio;
    if (meta.posterDataUrl) {
      try {
        posterImageUrl = await uploadMediaToStorage(
          uid,
          'specimens',
          meta.posterDataUrl,
          `pocket_poster_${Date.now()}.jpg`
        );
      } catch {
        posterImageUrl = meta.posterDataUrl;
      }
    }
  } else if (kind === 'audio') {
    duration = await extractAudioDuration(file);
  } else if (kind === 'file' && isTextPreviewableFile(file.name, mimeType)) {
    try {
      const rawText = await file.text();
      textExcerpt = rawText.replace(/\r\n/g, '\n').trim().slice(0, 2000);
    } catch {
      textExcerpt = undefined;
    }
  }

  const safeStem = `pocket_${kind}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.${extension}`;

  // Upload primary binary to Firebase Storage when permitted
  const canTryDirectStorage =
    mimeType.startsWith('image/') ||
    mimeType.startsWith('video/') ||
    mimeType.startsWith('audio/') ||
    mimeType === 'application/json' ||
    mimeType === 'application/pdf' ||
    mimeType.startsWith('text/');

  if (canTryDirectStorage) {
    try {
      const targetStorageFolder = kind === 'audio' ? 'echoes' : 'specimens';
      const uploaded = await uploadMediaToStorage(uid, targetStorageFolder, uploadBlob, safeStem);
      if (uploaded && uploaded.startsWith('https://')) {
        mediaUrl = uploaded;
        storedVia = 'cloud_storage';
      }
    } catch {
      mediaUrl = '';
    }
  }

  // Durable inline fallback when Cloud Storage is unavailable or in Guest mode
  if (!mediaUrl) {
    if (kind === 'image') {
      // Compact raster images to <= 350 KB JPEG so the full PocketItem fits inline inside
      // Firestore's 600 KB record threshold without stalling cloud sync ("Sync paused").
      if (mimeType === 'image/svg+xml' || mimeType === 'image/gif') {
        const rawUrl = await blobToDataURL(uploadBlob);
        if (rawUrl.length <= 420_000) {
          mediaUrl = rawUrl;
        } else {
          const compact = await createFirestoreSafeImageDataUrl(uploadBlob, {
            maxEdge: 1200,
            maxDataUrlChars: 350_000,
          });
          mediaUrl = compact.dataUrl;
          mimeType = compact.mimeType;
          aspectRatio = compact.aspectRatio || aspectRatio;
        }
      } else {
        const compact = await createFirestoreSafeImageDataUrl(uploadBlob, {
          maxEdge: 1200,
          maxDataUrlChars: 350_000,
        });
        mediaUrl = compact.dataUrl;
        mimeType = compact.mimeType;
        aspectRatio = compact.aspectRatio || aspectRatio;
        persistedFileSize = Math.round((mediaUrl.length * 3) / 4);
      }
      storedVia = 'durable_record';
    } else {
      if (file.size > MAX_POCKET_INLINE_FALLBACK_BYTES) {
        throw new Error(
          `Cloud Storage upload for "${file.name}" failed and file exceeds the 12 MB offline/chunked fallback limit.`
        );
      }
      mediaUrl = await blobToDataURL(uploadBlob);
      storedVia = 'durable_record';
    }
  }

  const normalizedTags = Array.from(
    new Set([
      ...(tags || []).map((t) => t.trim()).filter(Boolean),
      kind,
      extension.toUpperCase(),
    ])
  ).slice(0, 10);

  const content: PocketItem['content'] = {
    plateHeadline: title,
    fileName: persistedFileName,
    mimeType,
    fileSize: persistedFileSize,
    prompt: note?.trim() || undefined,
    aspectRatio,
    duration,
    textExcerpt,
    sourceChamber: 'pocket',
    tags: normalizedTags,
    ...(kind === 'image' ? { imageUrl: mediaUrl } : {}),
    ...(kind === 'video' ? { videoUrl: mediaUrl, posterImageUrl } : {}),
    ...(kind === 'audio' ? { audioUrl: mediaUrl } : {}),
    ...(kind === 'file' ? { fileUrl: mediaUrl } : {}),
  };

  const itemId = await addToPocket(uid, kind, content, {
    folderId,
    source: 'user_upload',
    approvalState: 'approved',
  });

  return {
    itemId,
    kind,
    title,
    fileName: persistedFileName,
    mimeType,
    fileSize: persistedFileSize,
    storedVia,
  };
}

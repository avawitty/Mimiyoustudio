import type { ZineContent, ZinePage } from '../types';

export interface DecodedMediaPayload {
  bytes: Uint8Array;
  mimeType: string;
  extension: string;
}

const MIME_TO_EXTENSION: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
  'image/avif': 'avif',
  'image/heic': 'heic',
  'image/heif': 'heif',
  'audio/webm': 'webm',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/ogg': 'ogg',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/aac': 'aac',
  'audio/flac': 'flac',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
  'video/ogg': 'ogv',
  'video/x-matroska': 'mkv',
  'application/pdf': 'pdf',
  'application/json': 'json',
  'text/plain': 'txt',
  'text/markdown': 'md',
  'text/csv': 'csv',
  'text/html': 'html',
  'application/rtf': 'rtf',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.ms-excel': 'xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'application/zip': 'zip',
  'application/octet-stream': 'bin',
};

const EXTENSION_TO_MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  avif: 'image/avif',
  heic: 'image/heic',
  heif: 'image/heif',
  webm: 'audio/webm',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  flac: 'audio/flac',
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  mov: 'video/quicktime',
  ogv: 'video/ogg',
  mkv: 'video/x-matroska',
  pdf: 'application/pdf',
  json: 'application/json',
  txt: 'text/plain',
  md: 'text/markdown',
  markdown: 'text/markdown',
  csv: 'text/csv',
  html: 'text/html',
  htm: 'text/html',
  rtf: 'application/rtf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  zip: 'application/zip',
};

/**
 * Inspects binary magic bytes to identify common image, audio, video, PDF, and JSON payloads
 * even when a Blob has an empty or generic `application/octet-stream` MIME type.
 */
export function detectMimeTypeFromBytes(bytes: Uint8Array): string | null {
  if (!bytes || bytes.length < 4) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }

  // GIF: GIF87a / GIF89a
  if (
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38
  ) {
    return 'image/gif';
  }

  // PDF: %PDF
  if (
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46
  ) {
    return 'application/pdf';
  }

  // RIFF container: WebP or WAV
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46
  ) {
    if (
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    ) {
      return 'image/webp';
    }
    if (
      bytes[8] === 0x57 &&
      bytes[9] === 0x41 &&
      bytes[10] === 0x56 &&
      bytes[11] === 0x45
    ) {
      return 'audio/wav';
    }
  }

  // ISO BMFF (HEIC / HEIF / AVIF / MP4 / QuickTime MOV): ....ftyp
  if (
    bytes.length >= 12 &&
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  ) {
    const majorBrand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
    const lowerMajor = majorBrand.toLowerCase();
    if (
      lowerMajor === 'heic' ||
      lowerMajor === 'heix' ||
      lowerMajor === 'hevc' ||
      lowerMajor === 'hevx'
    ) {
      return 'image/heic';
    }
    if (lowerMajor === 'mif1' || lowerMajor === 'msf1' || lowerMajor === 'heif') {
      // Inspect compatible brands (offset 16..min(bytes.length, 48)) to distinguish HEIC vs AVIF
      const boxLimit = Math.min(bytes.length, 48);
      for (let i = 16; i + 4 <= boxLimit; i += 4) {
        const compat = String.fromCharCode(
          bytes[i],
          bytes[i + 1],
          bytes[i + 2],
          bytes[i + 3]
        ).toLowerCase();
        if (compat === 'avif' || compat === 'avis') return 'image/avif';
        if (compat === 'heic' || compat === 'heix' || compat === 'hevc' || compat === 'hevx') {
          return 'image/heic';
        }
      }
      return 'image/heif';
    }
    if (lowerMajor === 'avif' || lowerMajor === 'avis') {
      return 'image/avif';
    }
    if (majorBrand === 'qt  ') return 'video/quicktime';
    if (majorBrand === 'M4A ') return 'audio/mp4';
    return 'video/mp4';
  }

  // MP3 with ID3 tag
  if (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) {
    return 'audio/mpeg';
  }

  // SVG / JSON text heuristics
  const prefix = new TextDecoder('utf-8', { fatal: false })
    .decode(bytes.subarray(0, Math.min(bytes.length, 64)))
    .trimStart();
  if (prefix.startsWith('<svg') || prefix.startsWith('<?xml')) {
    return 'image/svg+xml';
  }
  if (prefix.startsWith('{') || prefix.startsWith('[')) {
    return 'application/json';
  }

  return null;
}

const PERMITTED_DOCUMENT_MIMES = new Set<string>([
  'application/pdf',
  'application/json',
  'application/rtf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/zip',
]);

export function normalizeMimeType(rawMime?: string | null, filename?: string): string {
  const cleaned = String(rawMime || '')
    .split(';')[0]
    .trim()
    .toLowerCase();

  if (cleaned === 'image/jpg') return 'image/jpeg';
  if (
    cleaned &&
    cleaned !== 'application/octet-stream' &&
    cleaned !== 'binary/octet-stream' &&
    (cleaned.startsWith('image/') ||
      cleaned.startsWith('audio/') ||
      cleaned.startsWith('video/') ||
      cleaned.startsWith('text/') ||
      PERMITTED_DOCUMENT_MIMES.has(cleaned))
  ) {
    return cleaned;
  }

  if (filename) {
    const ext = filename.split('?')[0].split('.').pop()?.toLowerCase() || '';
    if (ext && EXTENSION_TO_MIME[ext]) {
      return EXTENSION_TO_MIME[ext];
    }
  }

  return cleaned || 'image/png';
}

export function extensionForMimeType(mimeType: string): string {
  const normalized = normalizeMimeType(mimeType);
  return MIME_TO_EXTENSION[normalized] || 'bin';
}

export function ensureFilenameMatchesMime(filename: string, mimeType: string): string {
  const safeBase = String(filename || `asset_${Date.now()}`)
    .replace(/[^a-zA-Z0-9._\-]/g, '_')
    .replace(/^\.+/, '');
  const ext = extensionForMimeType(mimeType);
  const dotIdx = safeBase.lastIndexOf('.');
  const stem = dotIdx > 0 ? safeBase.slice(0, dotIdx) : safeBase || `asset_${Date.now()}`;
  return `${stem}.${ext}`;
}

export function decodeBase64ToUint8Array(base64: string): Uint8Array {
  const cleaned = base64.replace(/\s+/g, '');
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(cleaned, 'base64'));
  }
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Decodes any `data:` URI (base64 or URL-encoded, e.g. `data:image/png;base64,...`,
 * `data:image/jpeg;base64,...`, `data:image/webp;base64,...`, `data:image/svg+xml;utf8,...`)
 * into raw bytes + canonical Storage-safe MIME type + extension.
 */
export function parseDataUrlToMediaPayload(
  dataUrl: string,
  fallbackFilename?: string
): DecodedMediaPayload {
  const commaIdx = dataUrl.indexOf(',');
  if (!dataUrl.startsWith('data:') || commaIdx < 0) {
    throw new Error('Invalid data URL payload.');
  }

  const header = dataUrl.slice(5, commaIdx);
  const body = dataUrl.slice(commaIdx + 1);
  const headerParts = header.split(';').map((part) => part.trim()).filter(Boolean);
  const isBase64 = headerParts.some((part) => part.toLowerCase() === 'base64');
  const declaredMime =
    headerParts[0] && headerParts[0].includes('/') ? headerParts[0] : '';

  const bytes = isBase64
    ? decodeBase64ToUint8Array(body)
    : new TextEncoder().encode(decodeURIComponent(body));

  const detectedMime = detectMimeTypeFromBytes(bytes);
  const mimeType = normalizeMimeType(
    declaredMime || detectedMime || undefined,
    fallbackFilename
  );

  return {
    bytes,
    mimeType,
    extension: extensionForMimeType(mimeType),
  };
}

export function isDurableMediaUrl(url?: string | null): url is string {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 2000) return false;
  if (trimmed.startsWith('data:') || trimmed.startsWith('blob:')) return false;
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/')
  );
}

export function isTransientOrInlineMediaUrl(url?: string | null): url is string {
  if (typeof url !== 'string') return false;
  return url.startsWith('data:') || url.startsWith('blob:') || url.startsWith('idb-audio://');
}

export type ZineMediaFolder = 'specimens' | 'covers' | 'portraits' | 'echoes' | 'exports';

export interface ZineMediaPersistenceDeps {
  uploadAsset: (
    url: string,
    folder: ZineMediaFolder,
    filename: string
  ) => Promise<string>;
  materializeBlobUrl?: (blobUrl: string) => Promise<string>;
}

/**
 * Walks every cover, page plate, image candidate, custom layout image element,
 * voice note, and source artifact in a Zine, uploading any `data:` or `blob:` media
 * to durable cloud storage (with deduplication and safe fallback so ephemeral `blob:`
 * URLs are never saved across sessions).
 */
export async function persistZineMediaGraph(params: {
  zineId: string;
  zine: ZineContent;
  coverUrl?: string;
  deps: ZineMediaPersistenceDeps;
}): Promise<{
  zine: ZineContent;
  coverUrl: string | undefined;
  uploadedCount: number;
  failedCount: number;
}> {
  const { zineId, deps } = params;
  const inflight = new Map<string, Promise<string>>();
  let uploadedCount = 0;
  let failedCount = 0;

  const isInlineSvgStandIn = (url: string): boolean => {
    return url.startsWith('data:image/svg+xml') && url.length <= 24_000;
  };

  const resolveMediaRef = async (
    rawUrl: string | undefined,
    folder: ZineMediaFolder,
    stem: string
  ): Promise<string | undefined> => {
    if (!rawUrl || !isTransientOrInlineMediaUrl(rawUrl)) return rawUrl;
    if (isInlineSvgStandIn(rawUrl)) return rawUrl;

    const cacheKey = rawUrl;
    const existing = inflight.get(cacheKey);
    if (existing) return existing;

    const promise = (async () => {
      try {
        let uploadInput = rawUrl;
        if (rawUrl.startsWith('idb-audio://')) {
          const { loadLocalAudioBlob } = await import('./audioAssetIntake');
          const blob = await loadLocalAudioBlob(rawUrl);
          if (!blob) return rawUrl;
          uploadInput = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(reader.error || new Error('Failed to read local audio blob'));
            reader.readAsDataURL(blob);
          });
        }
        const uploadedUrl: string = await deps.uploadAsset(uploadInput, folder, stem);
        if (isDurableMediaUrl(uploadedUrl)) {
          uploadedCount += 1;
          return uploadedUrl;
        }
        // If uploadAsset returned a non-blob data URL (e.g. guest mode), keep it
        const fallbackCandidate = String(uploadedUrl || '');
        if (fallbackCandidate && !fallbackCandidate.startsWith('blob:')) {
          return fallbackCandidate;
        }
      } catch {
        failedCount += 1;
      }

      // Never allow an ephemeral blob: URL to survive into persisted state
      if (rawUrl.startsWith('blob:') && deps.materializeBlobUrl) {
        try {
          const materialized = await deps.materializeBlobUrl(rawUrl);
          if (materialized && !materialized.startsWith('blob:')) {
            return materialized;
          }
        } catch {
          // Retain rawUrl only if browser blob fetch itself fails
        }
      }
      return rawUrl;
    })();

    inflight.set(cacheKey, promise);
    return promise;
  };

  const rawCoverCandidate =
    params.coverUrl ||
    params.zine.coverMediaUrl ||
    params.zine.coverComposite?.coverMediaUrl;

  const resolvedCover = await resolveMediaRef(
    rawCoverCandidate,
    'covers',
    `${zineId}_cover`
  );

  const resolvedPages: ZinePage[] = await Promise.all(
    (params.zine.pages || []).map(async (page, pageIdx) => {
      const pageTag = `${zineId}_p${page.pageNumber || pageIdx + 1}`;

      const originalMediaUrl = await resolveMediaRef(
        page.originalMediaUrl,
        'specimens',
        `${pageTag}_plate`
      );

      const voiceNoteUrl = await resolveMediaRef(
        page.voiceNoteUrl,
        'echoes',
        `${pageTag}_voice`
      );

      const imageCandidates = page.imageCandidates
        ? await Promise.all(
            page.imageCandidates.map(async (cand, candIdx) => {
              const persistedImageUrl =
                (await resolveMediaRef(
                  cand.imageUrl,
                  'specimens',
                  `${pageTag}_cand_${candIdx + 1}`
                )) || cand.imageUrl;
              const persistedSourceUrl = cand.sourceAssetUrl
                ? (await resolveMediaRef(
                    cand.sourceAssetUrl,
                    'specimens',
                    `${pageTag}_cand_src_${candIdx + 1}`
                  )) || cand.sourceAssetUrl
                : cand.sourceAssetUrl;
              return {
                ...cand,
                imageUrl: persistedImageUrl,
                ...(persistedSourceUrl !== undefined
                  ? { sourceAssetUrl: persistedSourceUrl }
                  : {}),
              };
            })
          )
        : page.imageCandidates;

      const voiceComments = page.voiceComments
        ? await Promise.all(
            page.voiceComments.map(async (vc, vcIdx) => ({
              ...vc,
              audioUrl:
                (await resolveMediaRef(
                  vc.audioUrl,
                  'echoes',
                  `${pageTag}_vcomment_${vcIdx + 1}`
                )) || vc.audioUrl,
            }))
          )
        : page.voiceComments;

      const customLayout = page.customLayout
        ? {
            ...page.customLayout,
            elements: await Promise.all(
              (page.customLayout.elements || []).map(async (el, elIdx) => {
                const nextVoiceNoteUrl = el.voiceNoteUrl
                  ? (await resolveMediaRef(
                      el.voiceNoteUrl,
                      'echoes',
                      `${pageTag}_el_voice_${elIdx + 1}`
                    )) || el.voiceNoteUrl
                  : el.voiceNoteUrl;
                if (
                  el.type === 'image' ||
                  isTransientOrInlineMediaUrl(el.content)
                ) {
                  const nextContent = await resolveMediaRef(
                    el.content,
                    'specimens',
                    `${pageTag}_el_${elIdx + 1}`
                  );
                  return {
                    ...el,
                    content: nextContent || el.content,
                    ...(nextVoiceNoteUrl !== undefined
                      ? { voiceNoteUrl: nextVoiceNoteUrl }
                      : {}),
                  };
                }
                return nextVoiceNoteUrl !== undefined
                  ? { ...el, voiceNoteUrl: nextVoiceNoteUrl }
                  : el;
              })
            ),
          }
        : page.customLayout;

      return {
        ...page,
        ...(originalMediaUrl !== undefined ? { originalMediaUrl } : {}),
        ...(voiceNoteUrl !== undefined ? { voiceNoteUrl } : {}),
        ...(imageCandidates !== undefined ? { imageCandidates } : {}),
        ...(voiceComments !== undefined ? { voiceComments } : {}),
        ...(customLayout !== undefined ? { customLayout } : {}),
      };
    })
  );

  const resolvedSourceArtifacts = params.zine.sourceArtifacts
    ? await Promise.all(
        params.zine.sourceArtifacts.map(async (art, idx) => ({
          ...art,
          url:
            (await resolveMediaRef(
              art.url,
              art.type === 'audio' ? 'echoes' : 'specimens',
              `${zineId}_artifact_${idx + 1}`
            )) || art.url,
        }))
      )
    : params.zine.sourceArtifacts;

  const resolvedSoundtrackUrl = await resolveMediaRef(
    params.zine.soundtrackUrl || params.zine.sonicSignature?.audioAssetUrl || undefined,
    'echoes',
    `${zineId}_soundtrack`
  );

  const resolvedSonicSignature = params.zine.sonicSignature
    ? {
        ...params.zine.sonicSignature,
        ...(resolvedSoundtrackUrl !== undefined
          ? { audioAssetUrl: resolvedSoundtrackUrl }
          : {}),
      }
    : params.zine.sonicSignature;

  const resolvedCoverComposite = params.zine.coverComposite
    ? {
        ...params.zine.coverComposite,
        coverMediaUrl:
          (await resolveMediaRef(
            params.zine.coverComposite.coverMediaUrl,
            'covers',
            `${zineId}_cover`
          )) ||
          resolvedCover ||
          params.zine.coverComposite.coverMediaUrl,
      }
    : params.zine.coverComposite;

  const finalCover =
    resolvedCover ||
    resolvedCoverComposite?.coverMediaUrl ||
    resolvedPages[0]?.originalMediaUrl ||
    undefined;

  const nextZine: ZineContent = {
    ...params.zine,
    pages: resolvedPages,
    ...(finalCover ? { coverMediaUrl: finalCover } : {}),
    ...(resolvedCoverComposite ? { coverComposite: resolvedCoverComposite } : {}),
    ...(resolvedSourceArtifacts ? { sourceArtifacts: resolvedSourceArtifacts } : {}),
    ...(resolvedSoundtrackUrl !== undefined ? { soundtrackUrl: resolvedSoundtrackUrl } : {}),
    ...(resolvedSonicSignature !== undefined ? { sonicSignature: resolvedSonicSignature } : {}),
  };

  return {
    zine: nextZine,
    coverUrl: finalCover,
    uploadedCount,
    failedCount,
  };
}

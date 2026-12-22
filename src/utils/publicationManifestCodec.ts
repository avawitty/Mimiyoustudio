import type { ZineMetadata } from '../types';

/**
 * Threshold above which a publication manifest automatically upgrades from
 * inline single-document JSON (`shared_publications/{routeKey}.payloadJson`)
 * to versioned chunked subcollection storage
 * (`shared_publications/{routeKey}/chunks/v{version}_c{index}`).
 *
 * Set conservatively at 500 KB UTF-8 bytes so inline parent documents always
 * stay well beneath Firestore's hard 1 MiB document ceiling even after field
 * overhead and multi-byte Unicode encoding.
 */
export const INLINE_PUBLICATION_MAX_BYTES = 500_000;

/**
 * Maximum character length per Firestore chunk document (`data` field).
 * Firestore rules permit up to 500,000 chars per chunk; 420,000 chars leaves
 * generous headroom for multi-byte UTF-8 characters and document metadata.
 */
export const PUBLICATION_CHUNK_MAX_CHARS = 420_000;

/**
 * Maximum chunks per publication version (32 * 420 KB ~= 13.4 MB of JSON),
 * supporting multi-spread editions with rich citations, layouts, and fallback
 * inline artwork without hitting Firestore's 1 MiB single-document ceiling.
 */
export const MAX_PUBLICATION_CHUNKS = 32;

export const PUBLICATION_ENVELOPE_VERSION = 2;

export const SHARED_CHUNK_ID_REGEX = /^v[0-9]{1,6}_c[0-9]{4}$/;

export interface PublicationManifestChunk {
  chunkId: string;
  chunkIndex: number;
  chunkCount: number;
  version: number;
  data: string;
  sha256: string;
}

export interface ChunkedPublicationEnvelopeV2 {
  __mimiPublicationEnvelope: typeof PUBLICATION_ENVELOPE_VERSION;
  storageMode: 'chunked';
  version: number;
  chunkCount: number;
  totalChars: number;
  byteLength: number;
  manifestSha256: string;
  preview: ZineMetadata;
}

export interface EncodedPublicationManifest {
  storageMode: 'inline' | 'chunked';
  zine: ZineMetadata;
  /** String written into `/shared_publications/{routeKey}.payloadJson`. */
  payloadJson: string;
  /** Non-empty only when `storageMode === 'chunked'`. */
  chunks: PublicationManifestChunk[];
  byteLength: number;
  manifestSha256: string;
}

export type ParsedPublicationPayload =
  | { kind: 'inline'; zine: ZineMetadata }
  | { kind: 'chunked'; envelope: ChunkedPublicationEnvelopeV2 };

export const FIRESTORE_CELESTIAL_PII_RULE_REGEX =
  /((birthDate|birthDateIso|birthTime|birthTime24h|birthLocation|birthPlaceLabel|utcOffset|utcOffsetMinutes|timezoneIana|inputSnapshot|coordinatesJson|ephemerisSnapshotJson|private_calibrations|localSiderealTimeDeg|julianDay)\s*["']?\s*[:=]|(latitude|longitude)\s*["']?\s*[:=]\s*-?[0-9]+(\.[0-9]+)?|-?[0-9]{1,2}\.[0-9]{3,}\s*,\s*-?[0-9]{1,3}\.[0-9]{3,})/i;

const CELESTIAL_PII_MARKER_PATTERN =
  /(birthDate|birthDateIso|birthTime|birthTime24h|birthLocation|birthPlaceLabel|utcOffset|utcOffsetMinutes|timezoneIana|inputSnapshot|coordinatesJson|ephemerisSnapshotJson|private_calibrations|localSiderealTimeDeg|julianDay)\s*["']?\s*[:=]|(latitude|longitude)\s*["']?\s*[:=]\s*-?[0-9]+(\.[0-9]+)?/gi;

const CELESTIAL_COORDINATE_PAIR_PATTERN =
  /(-?[0-9]{1,2}\.[0-9]{3,})\s*,\s*(-?[0-9]{1,3}\.[0-9]{3,})/g;

// Suffix-matched (no leading ^) so compound keys like `transitingSunLongitude` or
// `natalTargetLongitude` cannot match Firestore's unanchored `containsNoCelestialPiiMarkers`.
const CELESTIAL_PII_KEY_REGEX =
  /(birthDate|birthDateIso|birthTime|birthTime24h|birthLocation|birthPlaceLabel|utcOffset|utcOffsetMinutes|timezoneIana|inputSnapshot|coordinatesJson|ephemerisSnapshotJson|private_calibrations|localSiderealTimeDeg|julianDay|latitude|longitude)$/i;

export function buildPublicationChunkId(version: number, chunkIndex: number): string {
  const safeVersion = Math.max(1, Math.min(100_000, Math.floor(version)));
  const safeIndex = Math.max(0, Math.min(MAX_PUBLICATION_CHUNKS - 1, Math.floor(chunkIndex)));
  return `v${safeVersion}_c${String(safeIndex).padStart(4, '0')}`;
}

export function utf8ByteLength(value: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(value).byteLength;
  }
  return value.length * 2;
}

/**
 * Computes a lowercase 64-character SHA-256 hex digest using Web Crypto
 * (supported in both modern browsers and Node 18+/24).
 */
export async function sha256HexFromBytes(bytes: Uint8Array): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes as BufferSource);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  return sha256HexFromBytes(bytes);
}

export function scrubCelestialPiiMarkersFromObject<T>(value: T): T {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    // Raster image, audio, and video base64 data URLs never contain celestial PII
    // fields; skipping multi-MB regex scans avoids huge transient string allocations on iOS.
    if (/^data:(?:image\/(?!svg\+xml)|audio\/|video\/)/i.test(value)) {
      return value;
    }
    let cleaned = value.replace(CELESTIAL_PII_MARKER_PATTERN, '[redacted]');
    if (CELESTIAL_COORDINATE_PAIR_PATTERN.test(cleaned)) {
      CELESTIAL_COORDINATE_PAIR_PATTERN.lastIndex = 0;
      const isSvg = /^data:image\/svg\+xml/i.test(cleaned) || /<svg[\s>]/i.test(cleaned);
      cleaned = cleaned.replace(
        CELESTIAL_COORDINATE_PAIR_PATTERN,
        isSvg ? '$1 $2' : '[redacted]'
      );
    }
    return cleaned as unknown as T;
  }
  if (Array.isArray(value)) {
    return value.map(scrubCelestialPiiMarkersFromObject) as unknown as T;
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (CELESTIAL_PII_KEY_REGEX.test(k)) {
        continue;
      }
      out[k] = scrubCelestialPiiMarkersFromObject(v);
    }
    return out as T;
  }
  return value;
}

function sanitizePublicationUrl(val: unknown): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  if (!trimmed) return undefined;
  if (/^(blob|javascript):/i.test(trimmed)) return undefined;
  return trimmed;
}

/**
 * Non-destructive serialization optimizer for cloud publications:
 * - Strips ephemeral `blob:` / `javascript:` URLs and private internal telemetry
 *   (`editorialBaton`, `usedContextReceipt`).
 * - Deduplicates repeated inline data URLs across mirrored fields
 *   (`coverMediaUrl === coverImageUrl`, `page.imageUrl === page.originalMediaUrl`)
 *   so large editions don't pay twice for the same artwork bytes.
 * - Scrubs celestial PII markers so Firestore rules never reject an edition.
 * - Preserves ALL generated and selected cover, spread, screenwrite, and audio assets.
 */
export function optimizeProjectionForPublication(projected: ZineMetadata): ZineMetadata {
  const cloned = JSON.parse(JSON.stringify(projected)) as ZineMetadata;

  if (cloned.coverImageUrl) {
    cloned.coverImageUrl = sanitizePublicationUrl(cloned.coverImageUrl);
  }

  if (cloned.content) {
    if (cloned.content.coverMediaUrl) {
      const cleaned = sanitizePublicationUrl(cloned.content.coverMediaUrl);
      if (
        cleaned &&
        cleaned.startsWith('data:') &&
        cleaned === cloned.coverImageUrl
      ) {
        delete cloned.content.coverMediaUrl;
      } else {
        cloned.content.coverMediaUrl = cleaned;
      }
    }

    if (cloned.content.screenwritePlate?.imageUrl) {
      cloned.content.screenwritePlate = {
        ...cloned.content.screenwritePlate,
        imageUrl: sanitizePublicationUrl(cloned.content.screenwritePlate.imageUrl),
      };
    }

    if (cloned.content.semioticTouchpoints?.object?.imageUrl) {
      cloned.content.semioticTouchpoints = {
        ...cloned.content.semioticTouchpoints,
        object: {
          ...cloned.content.semioticTouchpoints.object,
          imageUrl: sanitizePublicationUrl(cloned.content.semioticTouchpoints.object.imageUrl),
        },
      };
    }

    if (cloned.content.conclusionPlate?.imageUrl) {
      cloned.content.conclusionPlate = {
        ...cloned.content.conclusionPlate,
        imageUrl: sanitizePublicationUrl(cloned.content.conclusionPlate.imageUrl),
      };
    }

    if (cloned.content.soundtrackUrl) {
      cloned.content.soundtrackUrl = sanitizePublicationUrl(cloned.content.soundtrackUrl);
    }

    if (cloned.content.sonicSignature?.audioAssetUrl) {
      cloned.content.sonicSignature = {
        ...cloned.content.sonicSignature,
        audioAssetUrl: sanitizePublicationUrl(cloned.content.sonicSignature.audioAssetUrl) || null,
      };
    }

    delete (cloned.content as any).editorialBaton;
    delete (cloned.content as any).usedContextReceipt;

    if (Array.isArray(cloned.content.pages)) {
      cloned.content.pages = cloned.content.pages.map((page: any) => {
        const nextPage = { ...page };
        if (nextPage.originalMediaUrl) {
          const cleaned = sanitizePublicationUrl(nextPage.originalMediaUrl);
          if (cleaned) nextPage.originalMediaUrl = cleaned;
          else delete nextPage.originalMediaUrl;
        }
        if (nextPage.imageUrl) {
          const cleaned = sanitizePublicationUrl(nextPage.imageUrl);
          if (cleaned && cleaned !== nextPage.originalMediaUrl) {
            nextPage.imageUrl = cleaned;
          } else {
            delete nextPage.imageUrl;
          }
        }
        if (nextPage.customLayout && Array.isArray(nextPage.customLayout.elements)) {
          nextPage.customLayout = {
            ...nextPage.customLayout,
            elements: nextPage.customLayout.elements.map((el: any) => {
              if (el && typeof el.src === 'string' && /^(blob|javascript):/i.test(el.src.trim())) {
                const { src: _omitted, ...rest } = el;
                return rest;
              }
              return el;
            }),
          };
        }
        return nextPage;
      });
    }
  }

  return scrubCelestialPiiMarkersFromObject(cloned);
}

/**
 * Restores fields deduplicated during `optimizeProjectionForPublication` so
 * readers and export pipelines always see synchronized cover & plate URLs.
 */
export function restoreOptimizedPublicationProjection(zine: ZineMetadata): ZineMetadata {
  if (!zine || typeof zine !== 'object') return zine;
  const restored: ZineMetadata = {
    ...zine,
    content: zine.content ? { ...zine.content } : zine.content,
  };

  if (restored.coverImageUrl && restored.content && !restored.content.coverMediaUrl) {
    restored.content.coverMediaUrl = restored.coverImageUrl;
  } else if (!restored.coverImageUrl && restored.content?.coverMediaUrl) {
    restored.coverImageUrl = restored.content.coverMediaUrl;
  }

  if (restored.content && Array.isArray(restored.content.pages)) {
    restored.content.pages = restored.content.pages.map((page: any) => {
      if (!page || typeof page !== 'object') return page;
      const primary = page.originalMediaUrl || page.imageUrl;
      if (primary && !page.originalMediaUrl) {
        return { ...page, originalMediaUrl: primary };
      }
      return page;
    });
  }

  return restored;
}

function safeRemoteOrSmallCover(url: unknown): string | undefined {
  if (typeof url !== 'string') return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  if (/^(blob|javascript):/i.test(trimmed)) return undefined;
  if (trimmed.startsWith('data:')) {
    // Keep only compact thumbnails inside the Proscenium card preview so parent docs stay tiny
    return trimmed.length <= 45_000 ? trimmed : undefined;
  }
  return trimmed.slice(0, 2000);
}

/**
 * Builds a compact ~2 KB preview projection embedded inside a V2 Chunked
 * Publication Envelope so Proscenium cover grids render instantly without
 * reading subcollection chunks until a reader opens the full edition.
 */
export function buildCompactProsceniumPreview(zine: ZineMetadata): ZineMetadata {
  const coverUrl =
    safeRemoteOrSmallCover(zine.coverImageUrl) ||
    safeRemoteOrSmallCover(zine.content?.coverMediaUrl) ||
    safeRemoteOrSmallCover(
      zine.content?.pages?.find((p: any) => p?.originalMediaUrl || p?.imageUrl)?.originalMediaUrl
    );

  const previewContent: any = {
    title: String(zine.content?.title || zine.title || 'Untitled Edition').slice(0, 240),
    oracular_mirror: String(zine.content?.oracular_mirror || '').slice(0, 500),
    expanded_reflection: String(zine.content?.expanded_reflection || '').slice(0, 600),
    coverMediaUrl: coverUrl,
    tombstone: zine.content?.tombstone
      ? {
          title: String(zine.content.tombstone.title || zine.title || '').slice(0, 200),
          temporal_range: String(zine.content.tombstone.temporal_range || '').slice(0, 120),
          materials: String(zine.content.tombstone.materials || '').slice(0, 240),
          source: String(zine.content.tombstone.source || '').slice(0, 120),
          accession_note: String(zine.content.tombstone.accession_note || '').slice(0, 180),
        }
      : undefined,
    pages: Array.isArray(zine.content?.pages)
      ? zine.content.pages.slice(0, 12).map((p: any, idx: number) => ({
          pageNumber: p?.pageNumber ?? idx + 1,
          headline: String(p?.headline || '').slice(0, 180),
          subhead: String(p?.subhead || '').slice(0, 180),
          bodyCopy: String(p?.bodyCopy || '').slice(0, 220),
          layoutType: p?.layoutType || 'editorial-spread',
          originalMediaUrl: safeRemoteOrSmallCover(p?.originalMediaUrl || p?.imageUrl),
        }))
      : [],
  };

  return scrubCelestialPiiMarkersFromObject({
    id: zine.id,
    slug: zine.slug,
    userId: zine.userId,
    userHandle: zine.userHandle,
    title: zine.title,
    subtitle: zine.subtitle,
    tone: zine.tone,
    timestamp: zine.timestamp,
    likes: typeof zine.likes === 'number' ? zine.likes : 0,
    visibility: zine.visibility,
    isPublic: zine.isPublic,
    coverImageUrl: coverUrl,
    content: previewContent,
  } as ZineMetadata);
}

/**
 * Encodes a reviewed Public Aperture projection for Firestore persistence:
 * - Fast path (`<= 500 KB` UTF-8): inline JSON in `payloadJson` (0 chunks, 1 read).
 * - Chunked path (`> 500 KB` UTF-8): splits the complete, un-truncated JSON into
 *   SHA-256 verified versioned chunks (`v{version}_c0000 .. v{version}_c{N-1}`)
 *   and stores a compact V2 envelope in the parent document's `payloadJson`.
 */
export async function encodePublicationManifest(
  projected: ZineMetadata,
  version: number,
  options: {
    inlineMaxBytes?: number;
    chunkMaxChars?: number;
    maxChunks?: number;
  } = {}
): Promise<EncodedPublicationManifest> {
  const inlineMaxBytes = options.inlineMaxBytes ?? INLINE_PUBLICATION_MAX_BYTES;
  const chunkMaxChars = Math.min(
    PUBLICATION_CHUNK_MAX_CHARS,
    Math.max(10_000, options.chunkMaxChars ?? PUBLICATION_CHUNK_MAX_CHARS)
  );
  const maxChunks = Math.min(MAX_PUBLICATION_CHUNKS, Math.max(1, options.maxChunks ?? MAX_PUBLICATION_CHUNKS));

  const optimized = optimizeProjectionForPublication(projected);
  const serialized = JSON.stringify(optimized);
  // Encode UTF-8 bytes once for both length measurement and SHA-256 hashing so
  // large manifests do not allocate duplicate multi-MB Uint8Arrays in mobile RAM.
  const serializedBytes = new TextEncoder().encode(serialized);
  const byteLength = serializedBytes.byteLength;
  const manifestSha256 = await sha256HexFromBytes(serializedBytes);

  if (byteLength <= inlineMaxBytes) {
    return {
      storageMode: 'inline',
      zine: restoreOptimizedPublicationProjection(optimized),
      payloadJson: serialized,
      chunks: [],
      byteLength,
      manifestSha256,
    };
  }

  const slices: string[] = [];
  for (let offset = 0; offset < serialized.length; offset += chunkMaxChars) {
    slices.push(serialized.slice(offset, offset + chunkMaxChars));
  }

  if (slices.length > maxChunks) {
    throw new Error(
      `This edition manifest (${(byteLength / (1024 * 1024)).toFixed(1)} MB) exceeds the ${maxChunks}-chunk cloud publication ceiling. Upload or compress the largest media attachments and retry.`
    );
  }

  // Hash chunks sequentially so only one chunk buffer is allocated in memory at a time.
  const chunks: PublicationManifestChunk[] = [];
  for (let chunkIndex = 0; chunkIndex < slices.length; chunkIndex++) {
    const data = slices[chunkIndex];
    chunks.push({
      chunkId: buildPublicationChunkId(version, chunkIndex),
      chunkIndex,
      chunkCount: slices.length,
      version,
      data,
      sha256: await sha256Hex(data),
    });
  }

  const envelope: ChunkedPublicationEnvelopeV2 = {
    __mimiPublicationEnvelope: PUBLICATION_ENVELOPE_VERSION,
    storageMode: 'chunked',
    version,
    chunkCount: chunks.length,
    totalChars: serialized.length,
    byteLength,
    manifestSha256,
    preview: buildCompactProsceniumPreview(optimized),
  };

  const envelopeJson = JSON.stringify(envelope);

  return {
    storageMode: 'chunked',
    zine: restoreOptimizedPublicationProjection(optimized),
    payloadJson: envelopeJson,
    chunks,
    byteLength,
    manifestSha256,
  };
}

export function isChunkedPublicationEnvelopeV2(value: unknown): value is ChunkedPublicationEnvelopeV2 {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return (
    candidate.__mimiPublicationEnvelope === PUBLICATION_ENVELOPE_VERSION &&
    candidate.storageMode === 'chunked' &&
    typeof candidate.version === 'number' &&
    Number.isInteger(candidate.version) &&
    candidate.version >= 1 &&
    typeof candidate.chunkCount === 'number' &&
    Number.isInteger(candidate.chunkCount) &&
    candidate.chunkCount >= 1 &&
    candidate.chunkCount <= MAX_PUBLICATION_CHUNKS &&
    typeof candidate.totalChars === 'number' &&
    candidate.totalChars > 0 &&
    typeof candidate.manifestSha256 === 'string' &&
    /^[a-f0-9]{64}$/.test(candidate.manifestSha256)
  );
}

export function parsePublicationPayloadJson(payloadJson: string): ParsedPublicationPayload {
  const parsed = JSON.parse(payloadJson);
  if (isChunkedPublicationEnvelopeV2(parsed)) {
    return { kind: 'chunked', envelope: parsed };
  }
  return {
    kind: 'inline',
    zine: restoreOptimizedPublicationProjection(parsed as ZineMetadata),
  };
}

/**
 * Reassembles and cryptographically verifies a V2 chunked publication manifest.
 */
export async function reassembleChunkedPublicationManifest(
  envelope: ChunkedPublicationEnvelopeV2,
  chunks: Array<{ chunkIndex: number; data: string; sha256?: string; version?: number }>
): Promise<ZineMetadata> {
  if (!Array.isArray(chunks) || chunks.length !== envelope.chunkCount) {
    throw new Error(
      `Incomplete chunked publication manifest: expected ${envelope.chunkCount} chunks, received ${chunks?.length ?? 0}.`
    );
  }

  const ordered = [...chunks].sort((a, b) => a.chunkIndex - b.chunkIndex);
  const parts: string[] = [];

  for (let expectedIdx = 0; expectedIdx < envelope.chunkCount; expectedIdx++) {
    const chunk = ordered[expectedIdx];
    if (!chunk || chunk.chunkIndex !== expectedIdx || typeof chunk.data !== 'string') {
      throw new Error(`Missing or out-of-order publication chunk at index ${expectedIdx}.`);
    }
    if (typeof chunk.version === 'number' && chunk.version !== envelope.version) {
      throw new Error(
        `Publication chunk version mismatch at index ${expectedIdx}: expected v${envelope.version}, got v${chunk.version}.`
      );
    }
    if (chunk.sha256) {
      const actualHash = await sha256Hex(chunk.data);
      if (actualHash !== chunk.sha256) {
        throw new Error(`Publication chunk ${expectedIdx} failed SHA-256 integrity verification.`);
      }
    }
    parts.push(chunk.data);
  }

  const combined = parts.join('');
  if (combined.length !== envelope.totalChars) {
    throw new Error(
      `Reassembled publication length mismatch: expected ${envelope.totalChars} chars, got ${combined.length}.`
    );
  }

  const combinedHash = await sha256Hex(combined);
  if (combinedHash !== envelope.manifestSha256) {
    throw new Error('Reassembled publication manifest failed SHA-256 integrity verification.');
  }

  const parsed = JSON.parse(combined) as ZineMetadata;
  return restoreOptimizedPublicationProjection(parsed);
}

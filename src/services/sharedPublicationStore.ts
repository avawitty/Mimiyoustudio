import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  uploadMediaToStorage,
} from './firebase';
import { buildZineSlug } from './localArchive';
import { projectPublicAperture } from '../utils/publicAperture';
import {
  buildPublicationChunkId,
  encodePublicationManifest,
  parsePublicationPayloadJson,
  reassembleChunkedPublicationManifest,
  type ChunkedPublicationEnvelopeV2,
  type PublicationManifestChunk,
} from '../utils/publicationManifestCodec';
import { extractDiscoveryKeywords } from '../utils/unlistedDiscoveryIndex';
import type { PublicationVisibility, ZineMetadata } from '../types';

export const SHARED_PUBLICATIONS_COLLECTION = 'shared_publications';
export const SHARED_PUBLICATION_CHUNKS_SUBCOLLECTION = 'chunks';
const STABLE_TOKENS_STORAGE_KEY = 'mimi_stable_share_tokens_v1';
const MAX_PAYLOAD_JSON_CHARS = 860_000;
const SHARE_TOKEN_REGEX = /^shr_[A-Za-z0-9_-]{24,96}$/;
const VALID_SLUG_REGEX = /^[a-z0-9][a-z0-9-]{1,95}$/;

export interface SharedPublicationRecord {
  routeKey: string;
  routeKind: 'slug' | 'token';
  zineId: string;
  ownerId: string;
  authorHandle: string;
  slug: string;
  visibility: 'public' | 'unlisted' | 'private';
  status: 'published' | 'revoked';
  title: string;
  subtitle: string;
  tone: string;
  coverImageUrl: string;
  allowComments: boolean;
  allowDownloadPdf: boolean;
  allowEmbed: boolean;
  allowSearchIndexing?: boolean;
  searchKeywords?: string[];
  version: number;
  payloadJson: string;
  publishedAtMs: number;
  createdAt?: any;
  updatedAt?: any;
}

export interface CloudPublishResult {
  zine: ZineMetadata | null;
  publication: {
    id: string;
    zineId: string;
    slug: string;
    visibility: 'public' | 'unlisted' | 'private';
    version: number;
    allowComments: boolean;
    allowDownloadPdf: boolean;
    allowEmbed: boolean;
    allowSearchIndexing: boolean;
    searchKeywords: string[];
    publishedAt: string;
    livePath: string | null;
    publicPath: string | null;
    unlistedPath: string | null;
    shareToken?: string;
    cloudBacked: boolean;
  };
}

export interface CloudReadResult {
  zine: ZineMetadata;
  publication: {
    id: string;
    zineId: string;
    slug: string;
    visibility: 'public' | 'unlisted';
    version: number;
    allowComments: boolean;
    allowDownloadPdf: boolean;
    allowEmbed: boolean;
    allowSearchIndexing: boolean;
    searchKeywords: string[];
    publishedAt: string;
    livePath: string;
    apertureMode: 'public' | 'embed';
    cloudBacked: boolean;
  };
  apertureReport: ReturnType<typeof projectPublicAperture>['apertureReport'];
}

export function isValidShareToken(value: unknown): value is string {
  return typeof value === 'string' && SHARE_TOKEN_REGEX.test(value.trim());
}

export function normalizeSharedSlug(title: string, zineId: string, explicitSlug?: string): string {
  let slug = buildZineSlug(title, zineId, explicitSlug)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 96)
    .replace(/-+$/g, '');

  if (slug.length < 2 || !VALID_SLUG_REGEX.test(slug)) {
    const suffix = String(zineId || 'ed')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '')
      .slice(-8) || '01';
    slug = `ed-${suffix}`.slice(0, 96);
  }
  return slug;
}

function generateCryptoShareToken(): string {
  const bytes = new Uint8Array(32);
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64url = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  return `shr_${base64url}`;
}

function readStableTokenMap(): Record<string, string> {
  if (typeof window === 'undefined' || !window.localStorage) return {};
  try {
    const raw = window.localStorage.getItem(STABLE_TOKENS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeStableTokenMap(map: Record<string, string>): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(STABLE_TOKENS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Non-fatal storage quota error
  }
}

export function getOrCreateStableShareToken(
  zineId: string,
  preferredToken?: string,
  forceRotate = false
): string {
  const cleanId = String(zineId || '').trim();
  const map = readStableTokenMap();
  if (!forceRotate) {
    if (isValidShareToken(preferredToken)) {
      if (cleanId && map[cleanId] !== preferredToken) {
        map[cleanId] = preferredToken.trim();
        writeStableTokenMap(map);
      }
      return preferredToken.trim();
    }
    if (cleanId && isValidShareToken(map[cleanId])) {
      return map[cleanId];
    }
  }
  const fresh = generateCryptoShareToken();
  if (cleanId) {
    map[cleanId] = fresh;
    writeStableTokenMap(map);
  }
  return fresh;
}

export function getStoredStableShareToken(zineId: string): string | undefined {
  const map = readStableTokenMap();
  const token = map[String(zineId || '').trim()];
  return isValidShareToken(token) ? token : undefined;
}

function sanitizeCoverUrlForCloud(url: unknown): string {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (/^(data|javascript|blob):/i.test(trimmed)) return '';
  return trimmed.slice(0, 2000);
}

function hashShortDataSignature(input: string): string {
  let hash = 2166136261;
  const step = Math.max(1, Math.floor(input.length / 256));
  for (let i = 0; i < input.length; i += step) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return `${input.length.toString(36)}_${hash.toString(36)}`;
}

async function compressDataUrlImageForCloud(
  dataUrl: string,
  maxDimension = 1080,
  targetMaxChars = 88_000
): Promise<string> {
  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    typeof Image === 'undefined' ||
    !dataUrl.startsWith('data:image/') ||
    dataUrl.startsWith('data:image/svg+xml')
  ) {
    return dataUrl;
  }

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const naturalW = img.naturalWidth || img.width || 800;
        const naturalH = img.naturalHeight || img.height || 800;
        const attempts = [
          { dim: maxDimension, quality: 0.8 },
          { dim: Math.min(maxDimension, 840), quality: 0.7 },
          { dim: Math.min(maxDimension, 640), quality: 0.6 },
          { dim: Math.min(maxDimension, 480), quality: 0.5 },
        ];
        let best = dataUrl;
        for (const attempt of attempts) {
          const scale = Math.min(1, attempt.dim / Math.max(naturalW, naturalH));
          const w = Math.max(1, Math.round(naturalW * scale));
          const h = Math.max(1, Math.round(naturalH * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) break;
          ctx.drawImage(img, 0, 0, w, h);
          const webp = canvas.toDataURL('image/webp', attempt.quality);
          const jpeg = canvas.toDataURL('image/jpeg', attempt.quality);
          const candidate =
            webp.startsWith('data:image/webp') && webp.length < jpeg.length ? webp : jpeg;
          if (candidate.length < best.length) {
            best = candidate;
          }
          if (best.length <= targetMaxChars) {
            break;
          }
        }
        resolve(best);
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

function isInlineRasterOrAudioDataUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed.startsWith('data:')) return false;
  if (trimmed.startsWith('data:image/svg+xml')) return false;
  return trimmed.startsWith('data:image/') || trimmed.startsWith('data:audio/');
}

/**
 * Hydrates inline base64 images & audio on an edition to durable Firebase Storage URLs
 * (with automatic browser JPEG/WebP compression fallback if Storage is unavailable)
 * so every generated or selected image stays crisp and viewable in Proscenium & unlisted shares
 * without tripping Firestore's document size ceiling.
 */
export async function hydrateEditionMediaForCloudPublication(
  zine: ZineMetadata,
  ownerId: string,
  cleanZineId: string
): Promise<ZineMetadata> {
  const cloned = JSON.parse(JSON.stringify(zine)) as ZineMetadata;
  const dedupedUploads = new Map<string, Promise<string>>();

  const resolveMediaUrl = (rawUrl: unknown, slotName: string): Promise<string | undefined> => {
    if (typeof rawUrl !== 'string') return Promise.resolve(undefined);
    const trimmed = rawUrl.trim();
    if (!trimmed) return Promise.resolve(undefined);
    if (!isInlineRasterOrAudioDataUrl(trimmed)) return Promise.resolve(trimmed);

    const existing = dedupedUploads.get(trimmed);
    if (existing) return existing;

    const task = (async () => {
      const isAudio = trimmed.startsWith('data:audio/');
      const sig = hashShortDataSignature(trimmed);
      const filename = `${cleanZineId}_${slotName}_${sig}`;
      try {
        const uploadedUrl = await uploadMediaToStorage(
          ownerId,
          'exports',
          trimmed,
          filename
        );
        if (uploadedUrl && /^https?:\/\//i.test(uploadedUrl)) {
          return uploadedUrl;
        }
      } catch {
        // Fall through to compact inline compression fallback when Storage is unavailable
      }
      if (!isAudio) {
        return compressDataUrlImageForCloud(trimmed, 1080, 90_000);
      }
      return trimmed;
    })();

    dedupedUploads.set(trimmed, task);
    return task;
  };

  const tasks: Array<Promise<void>> = [];

  if (cloned.coverImageUrl) {
    tasks.push(
      resolveMediaUrl(cloned.coverImageUrl, 'cover').then((u) => {
        if (u) cloned.coverImageUrl = u;
      })
    );
  }

  if (cloned.content) {
    if (cloned.content.coverMediaUrl) {
      tasks.push(
        resolveMediaUrl(cloned.content.coverMediaUrl, 'cover_media').then((u) => {
          if (u) cloned.content.coverMediaUrl = u;
        })
      );
    }
    if (cloned.content.screenwritePlate?.imageUrl) {
      tasks.push(
        resolveMediaUrl(cloned.content.screenwritePlate.imageUrl, 'screenwrite').then((u) => {
          if (u && cloned.content.screenwritePlate) {
            cloned.content.screenwritePlate.imageUrl = u;
          }
        })
      );
    }
    if (cloned.content.semioticTouchpoints?.object?.imageUrl) {
      tasks.push(
        resolveMediaUrl(cloned.content.semioticTouchpoints.object.imageUrl, 'semiotic_obj').then(
          (u) => {
            if (u && cloned.content.semioticTouchpoints?.object) {
              cloned.content.semioticTouchpoints.object.imageUrl = u;
            }
          }
        )
      );
    }
    if (cloned.content.conclusionPlate?.imageUrl) {
      tasks.push(
        resolveMediaUrl(cloned.content.conclusionPlate.imageUrl, 'conclusion').then((u) => {
          if (u && cloned.content.conclusionPlate) {
            cloned.content.conclusionPlate.imageUrl = u;
          }
        })
      );
    }
    if (cloned.content.soundtrackUrl) {
      tasks.push(
        resolveMediaUrl(cloned.content.soundtrackUrl, 'soundtrack').then((u) => {
          if (u) cloned.content.soundtrackUrl = u;
        })
      );
    }
    if (cloned.content.sonicSignature?.audioAssetUrl) {
      tasks.push(
        resolveMediaUrl(cloned.content.sonicSignature.audioAssetUrl, 'sonic_audio').then((u) => {
          if (u && cloned.content.sonicSignature) {
            cloned.content.sonicSignature.audioAssetUrl = u;
          }
        })
      );
    }
    if (Array.isArray(cloned.content.pages)) {
      cloned.content.pages.forEach((page: any, idx: number) => {
        if (page?.originalMediaUrl) {
          tasks.push(
            resolveMediaUrl(page.originalMediaUrl, `plate_${idx + 1}`).then((u) => {
              if (u) {
                page.originalMediaUrl = u;
                if (page.imageUrl && page.imageUrl.startsWith('data:')) {
                  page.imageUrl = u;
                }
              }
            })
          );
        } else if (page?.imageUrl) {
          tasks.push(
            resolveMediaUrl(page.imageUrl, `plate_${idx + 1}`).then((u) => {
              if (u) {
                page.imageUrl = u;
                page.originalMediaUrl = u;
              }
            })
          );
        }
        if (page?.customLayout && Array.isArray(page.customLayout.elements)) {
          page.customLayout.elements.forEach((el: any, elIdx: number) => {
            if (el && typeof el.src === 'string' && isInlineRasterOrAudioDataUrl(el.src)) {
              tasks.push(
                resolveMediaUrl(el.src, `plate_${idx + 1}_el_${elIdx}`).then((u) => {
                  if (u) el.src = u;
                })
              );
            }
          });
        }
      });
    }
  }

  await Promise.all(tasks);

  // Keep coverImageUrl and coverMediaUrl synchronized after hydration
  if (cloned.coverImageUrl && cloned.content && !cloned.content.coverMediaUrl) {
    cloned.content.coverMediaUrl = cloned.coverImageUrl;
  } else if (!cloned.coverImageUrl && cloned.content?.coverMediaUrl) {
    cloned.coverImageUrl = cloned.content.coverMediaUrl;
  }

  return cloned;
}

function stripUnsafeDataUrlsForPayload(
  projected: ZineMetadata,
  options: { maxInlineImageChars: number; maxInlineAudioChars: number }
): ZineMetadata {
  const cloned = JSON.parse(JSON.stringify(projected)) as ZineMetadata;

  const cleanImageUrl = (val: unknown): string | undefined => {
    if (typeof val !== 'string') return undefined;
    const trimmed = val.trim();
    if (!trimmed) return undefined;
    if (trimmed.startsWith('blob:') || /^javascript:/i.test(trimmed)) return undefined;
    if (trimmed.startsWith('data:') && trimmed.length > options.maxInlineImageChars) {
      return undefined;
    }
    return trimmed;
  };

  const cleanAudioUrl = (val: unknown): string | undefined => {
    if (typeof val !== 'string') return undefined;
    const trimmed = val.trim();
    if (!trimmed) return undefined;
    if (trimmed.startsWith('blob:') || /^javascript:/i.test(trimmed)) return undefined;
    if (trimmed.startsWith('data:') && trimmed.length > options.maxInlineAudioChars) {
      return undefined;
    }
    return trimmed;
  };

  if (cloned.coverImageUrl) {
    cloned.coverImageUrl = cleanImageUrl(cloned.coverImageUrl) || undefined;
  }
  if (cloned.content) {
    if (cloned.content.coverMediaUrl) {
      cloned.content.coverMediaUrl = cleanImageUrl(cloned.content.coverMediaUrl);
    }
    if (cloned.content.screenwritePlate?.imageUrl) {
      cloned.content.screenwritePlate = {
        ...cloned.content.screenwritePlate,
        imageUrl: cleanImageUrl(cloned.content.screenwritePlate.imageUrl),
      };
    }
    if (cloned.content.semioticTouchpoints?.object?.imageUrl) {
      cloned.content.semioticTouchpoints = {
        ...cloned.content.semioticTouchpoints,
        object: {
          ...cloned.content.semioticTouchpoints.object,
          imageUrl: cleanImageUrl(cloned.content.semioticTouchpoints.object.imageUrl),
        },
      };
    }
    if (cloned.content.conclusionPlate?.imageUrl) {
      cloned.content.conclusionPlate = {
        ...cloned.content.conclusionPlate,
        imageUrl: cleanImageUrl(cloned.content.conclusionPlate.imageUrl),
      };
    }
    if (cloned.content.soundtrackUrl) {
      cloned.content.soundtrackUrl = cleanAudioUrl(cloned.content.soundtrackUrl);
    }
    if (cloned.content.sonicSignature?.audioAssetUrl) {
      cloned.content.sonicSignature = {
        ...cloned.content.sonicSignature,
        audioAssetUrl: cleanAudioUrl(cloned.content.sonicSignature.audioAssetUrl) || null,
      };
    }
    delete (cloned.content as any).editorialBaton;
    delete (cloned.content as any).usedContextReceipt;
    if (Array.isArray(cloned.content.pages)) {
      cloned.content.pages = cloned.content.pages.map((page: any) => {
        const nextPage = { ...page };
        if (nextPage.originalMediaUrl) {
          const cleaned = cleanImageUrl(nextPage.originalMediaUrl);
          if (cleaned) nextPage.originalMediaUrl = cleaned;
          else delete nextPage.originalMediaUrl;
        }
        if (nextPage.imageUrl) {
          const cleaned = cleanImageUrl(nextPage.imageUrl);
          // Avoid duplicating identical base64 data URLs across both fields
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
              if (
                el &&
                typeof el.src === 'string' &&
                el.src.startsWith('data:') &&
                el.src.length > options.maxInlineImageChars
              ) {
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
  return cloned;
}

const CELESTIAL_PII_MARKER_PATTERN =
  /(birthDate|birthDateIso|birthTime|birthTime24h|birthLocation|birthPlaceLabel|utcOffset|utcOffsetMinutes|timezoneIana|inputSnapshot|coordinatesJson|ephemerisSnapshotJson|private_calibrations|localSiderealTimeDeg|julianDay)\s*["']?\s*[:=]|(latitude|longitude)\s*["']?\s*[:=]\s*-?[0-9]+(\.[0-9]+)?/gi;

function scrubCelestialPiiMarkersFromObject(value: any): any {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    return value.replace(CELESTIAL_PII_MARKER_PATTERN, '[redacted]');
  }
  if (Array.isArray(value)) {
    return value.map(scrubCelestialPiiMarkersFromObject);
  }
  if (typeof value === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value)) {
      if (
        /^(birthDate|birthDateIso|birthTime|birthTime24h|birthLocation|birthPlaceLabel|utcOffset|utcOffsetMinutes|timezoneIana|inputSnapshot|coordinatesJson|ephemerisSnapshotJson|private_calibrations|localSiderealTimeDeg|julianDay|latitude|longitude)$/i.test(
          k
        )
      ) {
        continue;
      }
      out[k] = scrubCelestialPiiMarkersFromObject(v);
    }
    return out;
  }
  return value;
}

export function serializeBoundedProjection(
  projected: ZineMetadata
): { zine: ZineMetadata; payloadJson: string } {
  const stripHeavyAuxiliaryMeta = (target: ZineMetadata): ZineMetadata => {
    if (!target.content) return target;
    const trimmedContent = { ...target.content } as any;
    delete trimmedContent.coverComposite;
    delete trimmedContent.researchIntelligence;
    delete trimmedContent.assetProvenance;
    delete trimmedContent.studioConfig;
    delete trimmedContent.sessionProvenance;
    if (Array.isArray(trimmedContent.pages)) {
      trimmedContent.pages = trimmedContent.pages.map((p: any) => {
        const { customLayout: _cl, ...rest } = p;
        return rest;
      });
    }
    // Deduplicate coverMediaUrl when identical to coverImageUrl and it is a large data URL
    if (
      typeof target.coverImageUrl === 'string' &&
      target.coverImageUrl.startsWith('data:') &&
      trimmedContent.coverMediaUrl === target.coverImageUrl
    ) {
      delete trimmedContent.coverMediaUrl;
    }
    return { ...target, content: trimmedContent };
  };

  // Pass 1: Keep all hydrated remote URLs and reasonably sized inline fallback images (up to 160 KB each)
  let candidate = scrubCelestialPiiMarkersFromObject(
    stripUnsafeDataUrlsForPayload(projected, {
      maxInlineImageChars: 160_000,
      maxInlineAudioChars: 240_000,
    })
  ) as ZineMetadata;
  let json = JSON.stringify(candidate);

  // Pass 2: Drop oversized inline audio data URLs first while keeping all visual spread plates intact
  if (json.length > MAX_PAYLOAD_JSON_CHARS) {
    candidate = scrubCelestialPiiMarkersFromObject(
      stripUnsafeDataUrlsForPayload(projected, {
        maxInlineImageChars: 140_000,
        maxInlineAudioChars: 0,
      })
    ) as ZineMetadata;
    json = JSON.stringify(candidate);
  }

  // Pass 3: Trim non-visual auxiliary metadata before ever tightening inline images
  if (json.length > MAX_PAYLOAD_JSON_CHARS) {
    candidate = stripHeavyAuxiliaryMeta(candidate);
    json = JSON.stringify(candidate);
  }

  // Pass 4: Tighter inline data URL cap if Storage was offline and many plates were inline base64
  if (json.length > MAX_PAYLOAD_JSON_CHARS) {
    candidate = stripHeavyAuxiliaryMeta(
      scrubCelestialPiiMarkersFromObject(
        stripUnsafeDataUrlsForPayload(projected, {
          maxInlineImageChars: 65_000,
          maxInlineAudioChars: 0,
        })
      ) as ZineMetadata
    );
    json = JSON.stringify(candidate);
  }

  // Pass 5: Final safeguard — drop inline base64 blobs only if still above the 860 KB Firestore cap
  if (json.length > MAX_PAYLOAD_JSON_CHARS) {
    candidate = stripHeavyAuxiliaryMeta(
      scrubCelestialPiiMarkersFromObject(
        stripUnsafeDataUrlsForPayload(projected, {
          maxInlineImageChars: 0,
          maxInlineAudioChars: 0,
        })
      ) as ZineMetadata
    );
    json = JSON.stringify(candidate);
  }

  if (json.length > MAX_PAYLOAD_JSON_CHARS) {
    throw new Error(
      'This edition is too large for a single cloud share record even after media optimization.'
    );
  }

  return { zine: candidate, payloadJson: json };
}

function sanitizeIdForFirestore(raw: string): string {
  return String(raw || '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .slice(0, 128) || 'zine_01';
}

async function writePublicationChunks(
  routeKey: string,
  ownerId: string,
  chunks: PublicationManifestChunk[]
): Promise<void> {
  const CONCURRENCY = 4;
  for (let i = 0; i < chunks.length; i += CONCURRENCY) {
    const batch = chunks.slice(i, i + CONCURRENCY);
    await Promise.all(
      batch.map(async (chunk) => {
        const chunkPath = `${SHARED_PUBLICATIONS_COLLECTION}/${routeKey}/${SHARED_PUBLICATION_CHUNKS_SUBCOLLECTION}/${chunk.chunkId}`;
        const chunkRef = doc(
          db,
          SHARED_PUBLICATIONS_COLLECTION,
          routeKey,
          SHARED_PUBLICATION_CHUNKS_SUBCOLLECTION,
          chunk.chunkId
        );
        try {
          await setDoc(chunkRef, {
            routeKey,
            ownerId,
            version: chunk.version,
            chunkIndex: chunk.chunkIndex,
            chunkCount: chunk.chunkCount,
            data: chunk.data,
            sha256: chunk.sha256,
            updatedAt: serverTimestamp(),
          });
        } catch (err: any) {
          if (err?.code === 'permission-denied') {
            handleFirestoreError(err, OperationType.WRITE, chunkPath);
          }
          throw err;
        }
      })
    );
  }
}

async function cleanupSupersededChunks(
  routeKey: string,
  previousEnvelope: ChunkedPublicationEnvelopeV2 | null
): Promise<void> {
  if (!previousEnvelope || previousEnvelope.chunkCount <= 0) return;
  const deletions: Array<Promise<void>> = [];
  for (let idx = 0; idx < previousEnvelope.chunkCount; idx++) {
    const chunkId = buildPublicationChunkId(previousEnvelope.version, idx);
    const chunkRef = doc(
      db,
      SHARED_PUBLICATIONS_COLLECTION,
      routeKey,
      SHARED_PUBLICATION_CHUNKS_SUBCOLLECTION,
      chunkId
    );
    deletions.push(deleteDoc(chunkRef).catch(() => undefined));
  }
  await Promise.all(deletions);
}

function tryExtractChunkedEnvelope(payloadJson: string | undefined): ChunkedPublicationEnvelopeV2 | null {
  if (!payloadJson) return null;
  try {
    const parsed = parsePublicationPayloadJson(payloadJson);
    return parsed.kind === 'chunked' ? parsed.envelope : null;
  } catch {
    return null;
  }
}

type RouteDocBaseFields = Omit<
  SharedPublicationRecord,
  'routeKey' | 'routeKind' | 'version' | 'payloadJson' | 'createdAt' | 'updatedAt'
>;

/**
 * Commits a publication route document using:
 * - Fast inline single-doc path when UTF-8 payload <= 500 KB (0 extra reads/writes).
 * - Two-phase, zero-tearing versioned chunked path when payload > 500 KB (up to ~13.4 MB):
 *   chunks are written under `/shared_publications/{routeKey}/chunks/v{version}_c{index}`
 *   and verified by SHA-256 before the parent document flips live.
 */
async function upsertRouteDoc(
  routeKey: string,
  routeKind: 'slug' | 'token',
  projectedZine: ZineMetadata,
  baseFields: RouteDocBaseFields,
  ownerId: string
): Promise<{ version: number; conflict: boolean; zine: ZineMetadata; storageMode: 'inline' | 'chunked'; chunkCount: number }> {
  const ref = doc(db, SHARED_PUBLICATIONS_COLLECTION, routeKey);
  const docPath = `${SHARED_PUBLICATIONS_COLLECTION}/${routeKey}`;
  let existingData: SharedPublicationRecord | null = null;
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      existingData = snap.data() as SharedPublicationRecord;
    }
  } catch {
    // If doc is private and owned by another user, getDoc throws permission-denied.
    return { version: 0, conflict: true, zine: projectedZine, storageMode: 'inline', chunkCount: 0 };
  }

  if (existingData && existingData.ownerId !== ownerId) {
    return { version: 0, conflict: true, zine: projectedZine, storageMode: 'inline', chunkCount: 0 };
  }

  const nextVersion = existingData ? Math.max(1, (existingData.version || 1) + 1) : 1;
  const previousEnvelope = existingData ? tryExtractChunkedEnvelope(existingData.payloadJson) : null;
  const encoded = await encodePublicationManifest(projectedZine, nextVersion);

  const finalizedFields: RouteDocBaseFields = {
    ...baseFields,
    title:
      String(encoded.zine.title || baseFields.title || 'Untitled Edition').trim().slice(0, 200) ||
      'Untitled Edition',
    subtitle: String(encoded.zine.subtitle || baseFields.subtitle || '').trim().slice(0, 240),
    tone: String(encoded.zine.tone || baseFields.tone || 'Academic').trim().slice(0, 60) || 'Academic',
  };

  if (encoded.storageMode === 'inline') {
    try {
      if (existingData) {
        await updateDoc(ref, {
          authorHandle: finalizedFields.authorHandle,
          slug: finalizedFields.slug,
          visibility: finalizedFields.visibility,
          status: finalizedFields.status,
          title: finalizedFields.title,
          subtitle: finalizedFields.subtitle,
          tone: finalizedFields.tone,
          coverImageUrl: finalizedFields.coverImageUrl,
          allowComments: finalizedFields.allowComments,
          allowDownloadPdf: finalizedFields.allowDownloadPdf,
          allowEmbed: finalizedFields.allowEmbed,
          allowSearchIndexing: Boolean(finalizedFields.allowSearchIndexing),
          searchKeywords: finalizedFields.searchKeywords || [],
          version: nextVersion,
          payloadJson: encoded.payloadJson,
          publishedAtMs: finalizedFields.publishedAtMs,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          routeKey,
          routeKind,
          ...finalizedFields,
          allowSearchIndexing: Boolean(finalizedFields.allowSearchIndexing),
          searchKeywords: finalizedFields.searchKeywords || [],
          version: nextVersion,
          payloadJson: encoded.payloadJson,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err: any) {
      if (err?.code === 'permission-denied') {
        handleFirestoreError(err, existingData ? OperationType.UPDATE : OperationType.CREATE, docPath);
      }
      throw err;
    }

    if (previousEnvelope) {
      void cleanupSupersededChunks(routeKey, previousEnvelope);
    }

    return {
      version: nextVersion,
      conflict: false,
      zine: encoded.zine,
      storageMode: 'inline',
      chunkCount: 0,
    };
  }

  // Chunked two-phase publish protocol (>500 KB manifest):
  // 1) Ensure parent document exists so chunk Master Gate validates `parent.ownerId == uid`.
  //    For brand-new publications, stage as private/revoked with allowSearchIndexing=false until 100% of chunks are committed.
  if (!existingData) {
    try {
      await setDoc(ref, {
        routeKey,
        routeKind,
        ...finalizedFields,
        visibility: 'private',
        status: 'revoked',
        allowSearchIndexing: false,
        searchKeywords: [],
        version: nextVersion,
        payloadJson: encoded.payloadJson,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err: any) {
      if (err?.code === 'permission-denied') {
        handleFirestoreError(err, OperationType.CREATE, docPath);
      }
      throw err;
    }
  }

  // 2) Upload all version-scoped chunks (`v{nextVersion}_c0000 .. cNNNN`).
  //    Active readers on an existing version continue reading their previous version without tearing.
  await writePublicationChunks(routeKey, ownerId, encoded.chunks);

  // 3) Atomically flip the parent document live with the new version & V2 envelope.
  try {
    await updateDoc(ref, {
      authorHandle: finalizedFields.authorHandle,
      slug: finalizedFields.slug,
      visibility: finalizedFields.visibility,
      status: finalizedFields.status,
      title: finalizedFields.title,
      subtitle: finalizedFields.subtitle,
      tone: finalizedFields.tone,
      coverImageUrl: finalizedFields.coverImageUrl,
      allowComments: finalizedFields.allowComments,
      allowDownloadPdf: finalizedFields.allowDownloadPdf,
      allowEmbed: finalizedFields.allowEmbed,
      allowSearchIndexing: Boolean(finalizedFields.allowSearchIndexing),
      searchKeywords: finalizedFields.searchKeywords || [],
      version: nextVersion,
      payloadJson: encoded.payloadJson,
      publishedAtMs: finalizedFields.publishedAtMs,
      updatedAt: serverTimestamp(),
    });
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      handleFirestoreError(err, OperationType.UPDATE, docPath);
    }
    throw err;
  }

  // 4) Best-effort garbage collection of superseded chunks from the previous version.
  if (previousEnvelope && previousEnvelope.version !== nextVersion) {
    void cleanupSupersededChunks(routeKey, previousEnvelope);
  }

  return {
    version: nextVersion,
    conflict: false,
    zine: encoded.zine,
    storageMode: 'chunked',
    chunkCount: encoded.chunks.length,
  };
}

async function revokeOwnedRouteDoc(routeKey: string, ownerId: string): Promise<void> {
  if (!routeKey) return;
  const ref = doc(db, SHARED_PUBLICATIONS_COLLECTION, routeKey);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const data = snap.data() as SharedPublicationRecord;
    if (data.ownerId !== ownerId) return;
    await updateDoc(ref, {
      visibility: 'private',
      status: 'revoked',
      allowEmbed: false,
      allowSearchIndexing: false,
      searchKeywords: [],
      version: Math.max(1, (data.version || 1) + 1),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Doc either doesn't exist or belongs to someone else; ignore safely.
  }
}

async function syncLegacyZinePublicFlag(
  zineId: string,
  ownerId: string,
  isPublic: boolean,
  coverImageUrl?: string
): Promise<void> {
  const cleanId = sanitizeIdForFirestore(zineId);
  try {
    const ref = doc(db, 'zines', cleanId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const data = snap.data();
    if (data?.userId !== ownerId) return;
    const updates: Record<string, any> = {
      isPublic,
      updatedAt: serverTimestamp(),
    };
    if (coverImageUrl && !coverImageUrl.startsWith('data:')) {
      updates.coverImageUrl = coverImageUrl.slice(0, 2000);
    }
    await updateDoc(ref, updates);
  } catch {
    // Non-fatal; /shared_publications is the authoritative source of truth.
  }
}

/**
 * Publishes or updates a zine directly in Firestore `/shared_publications/{routeKey}` so that:
 * - Unlisted links (`/s/{shareToken}`) are ALWAYS accessible across devices & outside visitors.
 * - Upgrading an edition from Unlisted to Public keeps the `/s/{shareToken}` link alive AND
 *   publishes `/z/{slug}` to the Proscenium stage.
 * - Setting visibility to Private immediately revokes both `/z/{slug}` and `/s/{shareToken}`.
 */
export async function publishSharedEditionToCloud(
  zine: ZineMetadata,
  visibility: PublicationVisibility,
  options: {
    allowComments?: boolean;
    allowDownload?: boolean;
    allowDownloadPdf?: boolean;
    allowEmbed?: boolean;
    allowSearchIndexing?: boolean;
    existingShareToken?: string;
    existingSlug?: string;
    rotateToken?: boolean;
  } = {}
): Promise<CloudPublishResult> {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.isAnonymous) {
    throw new Error('Sign in with your account before publishing or updating share links.');
  }
  const ownerId = currentUser.uid;
  if (zine.userId && zine.userId !== ownerId && zine.userId !== 'public_edition' && zine.userId !== 'local_user') {
    throw new Error('Sign in to the account that owns this edition before publishing or revoking it.');
  }

  if (visibility !== 'public' && visibility !== 'unlisted' && visibility !== 'private') {
    throw new Error('Only public, unlisted, and private visibility modes are supported.');
  }

  const cleanZineId = sanitizeIdForFirestore(zine.id);
  const initialSlug = normalizeSharedSlug(
    zine.title || zine.content?.title || 'edition',
    cleanZineId,
    options.existingSlug || zine.slug
  );
  const shareToken = getOrCreateStableShareToken(
    zine.id,
    options.existingShareToken,
    Boolean(options.rotateToken)
  );
  const nowMs = Date.now();
  const publishedAtIso = new Date(nowMs).toISOString();
  const allowComments = Boolean(options.allowComments);
  const allowDownloadPdf = Boolean(options.allowDownload || options.allowDownloadPdf);
  const allowEmbed = visibility === 'private' ? false : options.allowEmbed !== false;
  const allowSearchIndexing =
    visibility === 'private'
      ? false
      : visibility === 'public'
      ? true
      : options.allowSearchIndexing !== false;

  if (visibility === 'private') {
    await Promise.all([
      revokeOwnedRouteDoc(initialSlug, ownerId),
      revokeOwnedRouteDoc(shareToken, ownerId),
      syncLegacyZinePublicFlag(zine.id, ownerId, false),
    ]);

    return {
      zine: null,
      publication: {
        id: `pub_${cleanZineId}`,
        zineId: zine.id,
        slug: initialSlug,
        visibility: 'private',
        version: 1,
        allowComments: false,
        allowDownloadPdf: false,
        allowEmbed: false,
        allowSearchIndexing: false,
        searchKeywords: [],
        publishedAt: publishedAtIso,
        livePath: null,
        publicPath: null,
        unlistedPath: null,
        cloudBacked: true,
      },
    };
  }

  const hydratedZine = await hydrateEditionMediaForCloudPublication(zine, ownerId, cleanZineId);

  let resolvedSlug = initialSlug;
  const authorHandle = String(hydratedZine.userHandle || currentUser.displayName || 'curator')
    .trim()
    .slice(0, 60) || 'curator';
  const rawCover =
    hydratedZine.coverImageUrl ||
    hydratedZine.content?.coverMediaUrl ||
    hydratedZine.content?.pages?.find(
      (p: any) =>
        (p?.originalMediaUrl && !String(p.originalMediaUrl).startsWith('data:')) ||
        (p?.imageUrl && !String(p.imageUrl).startsWith('data:'))
    )?.originalMediaUrl ||
    hydratedZine.content?.screenwritePlate?.imageUrl ||
    '';
  const safeCoverUrl = sanitizeCoverUrlForCloud(rawCover);

  const buildProjectionAndBaseFields = (slugToUse: string) => {
    const projected = projectPublicAperture(
      { ...hydratedZine, slug: slugToUse, visibility, isPublic: visibility === 'public' },
      { visibility }
    ).zine;
    const searchKeywords = allowSearchIndexing ? extractDiscoveryKeywords(projected, 16) : [];
    const baseFields: RouteDocBaseFields = {
      zineId: cleanZineId,
      ownerId,
      authorHandle,
      slug: slugToUse,
      visibility,
      status: 'published',
      title: String(projected.title || hydratedZine.title || 'Untitled Edition').trim().slice(0, 200) || 'Untitled Edition',
      subtitle: String(projected.subtitle || hydratedZine.subtitle || '').trim().slice(0, 240),
      tone: String(projected.tone || hydratedZine.tone || 'Academic').trim().slice(0, 60) || 'Academic',
      coverImageUrl: safeCoverUrl,
      allowComments,
      allowDownloadPdf,
      allowEmbed,
      allowSearchIndexing,
      searchKeywords,
      publishedAtMs: nowMs,
    };
    return { projected, baseFields };
  };

  let version = 1;
  let finalProjectedZine: ZineMetadata;
  let finalKeywords: string[] = [];

  if (visibility === 'public') {
    // 1. Write public slug route (handling cross-user slug collisions deterministically)
    let { projected, baseFields } = buildProjectionAndBaseFields(resolvedSlug);
    let slugWrite = await upsertRouteDoc(resolvedSlug, 'slug', projected, baseFields, ownerId);
    if (slugWrite.conflict) {
      const disambiguated = normalizeSharedSlug(
        `${resolvedSlug}-${cleanZineId.slice(-5).toLowerCase()}`,
        cleanZineId
      );
      resolvedSlug = disambiguated;
      ({ projected, baseFields } = buildProjectionAndBaseFields(resolvedSlug));
      slugWrite = await upsertRouteDoc(resolvedSlug, 'slug', projected, baseFields, ownerId);
      if (slugWrite.conflict) {
        throw new Error('This publication URL slug is already claimed by another curator.');
      }
    }
    version = slugWrite.version;
    finalProjectedZine = slugWrite.zine;
    finalKeywords = baseFields.searchKeywords || [];

    // 2. ALSO keep the unlisted /s/{shareToken} route active so any previously shared unlisted links stay alive!
    await upsertRouteDoc(shareToken, 'token', projected, baseFields, ownerId);

    // 3. Mirror public visibility onto legacy zines/{id} if owned so comments & legacy Proscenium queries stay synced
    await syncLegacyZinePublicFlag(zine.id, ownerId, true, safeCoverUrl);
  } else {
    // visibility === 'unlisted'
    const { projected, baseFields } = buildProjectionAndBaseFields(resolvedSlug);
    let tokenWrite = await upsertRouteDoc(shareToken, 'token', projected, baseFields, ownerId);
    if (tokenWrite.conflict) {
      // Regenerate fresh token on astronomically unlikely collision
      const retryToken = getOrCreateStableShareToken(zine.id, undefined, true);
      tokenWrite = await upsertRouteDoc(retryToken, 'token', projected, baseFields, ownerId);
      if (tokenWrite.conflict) {
        throw new Error('Could not allocate an unlisted share link. Please try again.');
      }
    }
    version = tokenWrite.version;
    finalProjectedZine = tokenWrite.zine;
    finalKeywords = baseFields.searchKeywords || [];

    // If it was previously public on Proscenium, revoke the public slug route while keeping the unlisted token active
    await Promise.all([
      revokeOwnedRouteDoc(resolvedSlug, ownerId),
      syncLegacyZinePublicFlag(zine.id, ownerId, false),
    ]);
  }

  return {
    zine: finalProjectedZine,
    publication: {
      id: `pub_${cleanZineId}`,
      zineId: zine.id,
      slug: resolvedSlug,
      visibility,
      version,
      allowComments,
      allowDownloadPdf,
      allowEmbed,
      allowSearchIndexing,
      searchKeywords: finalKeywords,
      publishedAt: publishedAtIso,
      livePath: visibility === 'public' ? `/z/${resolvedSlug}` : `/s/${shareToken}`,
      publicPath: visibility === 'public' ? `/z/${resolvedSlug}` : null,
      unlistedPath: `/s/${shareToken}`,
      shareToken,
      cloudBacked: true,
    },
  };
}

async function fetchAndReassembleChunksFromCloud(
  routeKey: string,
  envelope: ChunkedPublicationEnvelopeV2
): Promise<ZineMetadata> {
  const CONCURRENCY = 6;
  const fetched: Array<{ chunkIndex: number; data: string; sha256?: string; version?: number }> = [];
  for (let start = 0; start < envelope.chunkCount; start += CONCURRENCY) {
    const indices: number[] = [];
    for (let i = start; i < Math.min(envelope.chunkCount, start + CONCURRENCY); i++) {
      indices.push(i);
    }
    const batchResults = await Promise.all(
      indices.map(async (idx) => {
        const chunkId = buildPublicationChunkId(envelope.version, idx);
        const snap = await getDoc(
          doc(
            db,
            SHARED_PUBLICATIONS_COLLECTION,
            routeKey,
            SHARED_PUBLICATION_CHUNKS_SUBCOLLECTION,
            chunkId
          )
        );
        if (!snap.exists()) {
          throw new Error(`Missing publication chunk ${chunkId}.`);
        }
        const raw = snap.data() as Record<string, any>;
        return {
          chunkIndex: typeof raw.chunkIndex === 'number' ? raw.chunkIndex : idx,
          data: String(raw.data || ''),
          sha256: typeof raw.sha256 === 'string' ? raw.sha256 : undefined,
          version: typeof raw.version === 'number' ? raw.version : undefined,
        };
      })
    );
    fetched.push(...batchResults);
  }
  return reassembleChunkedPublicationManifest(envelope, fetched);
}

/**
 * Fetches a single public slug (`/z/{slug}`) or unlisted capability token (`/s/{shareToken}`)
 * directly from Firestore `/shared_publications/{routeKey}` (transparently reassembling V2
 * chunked manifests when present). Works anonymously across devices.
 */
export async function fetchSharedPublicationFromCloud(
  slugOrToken: string,
  options: { embed?: boolean } = {}
): Promise<CloudReadResult | null> {
  const cleanKey = String(slugOrToken || '')
    .replace(/^\/?(z|s)\//, '')
    .replace(/^#zine\//, '')
    .split('?')[0]
    .trim();
  if (!cleanKey) return null;

  const isToken = cleanKey.startsWith('shr_');
  const lookupKey = isToken ? cleanKey : cleanKey.toLowerCase();

  try {
    const snap = await getDoc(doc(db, SHARED_PUBLICATIONS_COLLECTION, lookupKey));
    if (!snap.exists()) return null;
    const record = snap.data() as SharedPublicationRecord;
    if (record.status !== 'published' || record.visibility === 'private') {
      return null;
    }
    if (record.routeKind === 'slug' && record.visibility !== 'public') {
      return null;
    }
    if (options.embed && record.allowEmbed === false) {
      const err: any = new Error('External embeds have been disabled for this edition.');
      err.status = 403;
      err.code = 'EMBEDS_DISABLED';
      throw err;
    }

    const parsedPayload = parsePublicationPayloadJson(record.payloadJson);
    const parsedZine =
      parsedPayload.kind === 'chunked'
        ? await fetchAndReassembleChunksFromCloud(lookupKey, parsedPayload.envelope)
        : parsedPayload.zine;

    const effectiveVisibility: 'public' | 'unlisted' =
      record.visibility === 'unlisted' ? 'unlisted' : 'public';
    const { zine, apertureReport } = projectPublicAperture(
      {
        ...parsedZine,
        id: parsedZine.id || record.zineId,
        slug: record.slug,
        title: parsedZine.title || record.title,
        subtitle: parsedZine.subtitle || record.subtitle || undefined,
        userHandle: parsedZine.userHandle || record.authorHandle,
        coverImageUrl: parsedZine.coverImageUrl || record.coverImageUrl || undefined,
        visibility: effectiveVisibility,
        isPublic: effectiveVisibility === 'public',
      },
      { visibility: effectiveVisibility, embed: Boolean(options.embed) }
    );

    return {
      zine,
      publication: {
        id: `pub_${record.zineId}`,
        zineId: record.zineId,
        slug: record.slug,
        visibility: effectiveVisibility,
        version: record.version || 1,
        allowComments: Boolean(record.allowComments),
        allowDownloadPdf: Boolean(record.allowDownloadPdf),
        allowEmbed: record.allowEmbed !== false,
        allowSearchIndexing:
          effectiveVisibility === 'public' ? true : record.allowSearchIndexing !== false,
        searchKeywords: Array.isArray(record.searchKeywords) ? record.searchKeywords : [],
        publishedAt: new Date(record.publishedAtMs || Date.now()).toISOString(),
        livePath: record.routeKind === 'token' ? `/s/${lookupKey}` : `/z/${record.slug}`,
        apertureMode: options.embed ? 'embed' : 'public',
        cloudBacked: true,
      },
      apertureReport,
    };
  } catch (err: any) {
    if (err?.code === 'EMBEDS_DISABLED' || err?.status === 403) {
      throw err;
    }
    // Permission denied (e.g. revoked/private) or offline -> treat as unavailable
    return null;
  }
}

function hydrateSharedPublicationSummary(
  rec: SharedPublicationRecord,
  expectedVisibility: 'public' | 'unlisted',
  expectedRouteKind: 'slug' | 'token'
): { zine: ZineMetadata; publishedAtMs: number } | null {
  if (
    rec.status !== 'published' ||
    rec.visibility !== expectedVisibility ||
    rec.routeKind !== expectedRouteKind
  ) {
    return null;
  }
  if (expectedVisibility === 'unlisted' && rec.allowSearchIndexing !== true) {
    return null;
  }
  try {
    const parsedPayload = parsePublicationPayloadJson(rec.payloadJson);
    const sourceZine =
      parsedPayload.kind === 'chunked' ? parsedPayload.envelope.preview : parsedPayload.zine;
    const hydrated: ZineMetadata = {
      ...sourceZine,
      id: sourceZine.id || rec.zineId,
      slug: rec.slug,
      userId: rec.ownerId || sourceZine.userId || 'public_edition',
      userHandle: rec.authorHandle || sourceZine.userHandle || 'curator',
      title: rec.title || sourceZine.title || 'Untitled Edition',
      subtitle: rec.subtitle || sourceZine.subtitle || undefined,
      tone: (rec.tone || sourceZine.tone || 'Academic') as any,
      coverImageUrl: sourceZine.coverImageUrl || rec.coverImageUrl || undefined,
      timestamp: rec.publishedAtMs || sourceZine.timestamp || Date.now(),
      visibility: expectedVisibility,
      isPublic: expectedVisibility === 'public',
    };
    (hydrated as any).__cloudSharedRouteKey = rec.routeKey;
    (hydrated as any).__searchKeywords =
      Array.isArray(rec.searchKeywords) && rec.searchKeywords.length > 0
        ? rec.searchKeywords
        : extractDiscoveryKeywords(hydrated, 12);
    if (expectedRouteKind === 'token') {
      (hydrated as any).__unlistedRouteKey = rec.routeKey;
    }
    if (parsedPayload.kind === 'chunked') {
      (hydrated as any).__chunkedCloudRouteKey = rec.routeKey || rec.slug;
    }
    return { zine: hydrated, publishedAtMs: rec.publishedAtMs || 0 };
  } catch {
    return null;
  }
}

/**
 * Fetches live Public editions pushed to the Proscenium stage across all users & devices.
 * Chunked V2 editions return their compact Proscenium preview immediately without reading
 * subcollection chunks until the reader opens the edition (`hydrateSelectedSharedZineIfChunked`).
 */
export async function fetchPublicProsceniumEditionsFromCloud(
  maxCount = 60
): Promise<ZineMetadata[]> {
  try {
    const q = query(
      collection(db, SHARED_PUBLICATIONS_COLLECTION),
      where('status', '==', 'published'),
      where('visibility', '==', 'public'),
      where('routeKind', '==', 'slug'),
      limit(Math.max(1, Math.min(maxCount, 80)))
    );
    const snap = await getDocs(q);
    const items: Array<{ zine: ZineMetadata; publishedAtMs: number }> = [];

    for (const d of snap.docs) {
      const hydrated = hydrateSharedPublicationSummary(
        d.data() as SharedPublicationRecord,
        'public',
        'slug'
      );
      if (hydrated) items.push(hydrated);
    }

    items.sort((a, b) => b.publishedAtMs - a.publishedAtMs);
    return items.map((item) => item.zine);
  } catch (err) {
    console.warn('[SharedPublications] Proscenium cloud listing skipped:', err);
    return [];
  }
}

/**
 * Live Firestore subscription for Public Proscenium editions so new pushes, cover/plate updates,
 * and private takedowns propagate across open tabs and visitors in real time.
 */
export function subscribeToPublicProsceniumEditions(
  onData: (editions: ZineMetadata[]) => void,
  onError?: (error: Error) => void,
  maxCount = 60
): Unsubscribe {
  const q = query(
    collection(db, SHARED_PUBLICATIONS_COLLECTION),
    where('status', '==', 'published'),
    where('visibility', '==', 'public'),
    where('routeKind', '==', 'slug'),
    limit(Math.max(1, Math.min(maxCount, 80)))
  );

  return onSnapshot(
    q,
    (snap) => {
      const items: Array<{ zine: ZineMetadata; publishedAtMs: number }> = [];
      for (const d of snap.docs) {
        const hydrated = hydrateSharedPublicationSummary(
          d.data() as SharedPublicationRecord,
          'public',
          'slug'
        );
        if (hydrated) items.push(hydrated);
      }
      items.sort((a, b) => b.publishedAtMs - a.publishedAtMs);
      onData(items.map((item) => item.zine));
    },
    (err) => {
      console.warn('[SharedPublications] Live Proscenium listener error:', err);
      if (onError) {
        onError(err instanceof Error ? err : new Error(String(err)));
      }
    }
  );
}

/**
 * Fetches live searchable Unlisted editions (`/s/{token}`) for in-app discovery search (Model A).
 * Private/revoked editions are excluded by both query constraints and Firestore Security Rules.
 */
export async function fetchSearchableUnlistedEditionsFromCloud(
  maxCount = 60
): Promise<ZineMetadata[]> {
  try {
    const q = query(
      collection(db, SHARED_PUBLICATIONS_COLLECTION),
      where('status', '==', 'published'),
      where('visibility', '==', 'unlisted'),
      where('routeKind', '==', 'token'),
      where('allowSearchIndexing', '==', true),
      limit(Math.max(1, Math.min(maxCount, 80)))
    );
    const snap = await getDocs(q);
    const items: Array<{ zine: ZineMetadata; publishedAtMs: number }> = [];
    for (const d of snap.docs) {
      const hydrated = hydrateSharedPublicationSummary(
        d.data() as SharedPublicationRecord,
        'unlisted',
        'token'
      );
      if (hydrated) items.push(hydrated);
    }
    items.sort((a, b) => b.publishedAtMs - a.publishedAtMs);
    return items.map((item) => item.zine);
  } catch (err) {
    console.warn('[SharedPublications] Searchable unlisted listing skipped:', err);
    return [];
  }
}

/**
 * Live Firestore subscription for searchable Unlisted editions (`/s/{token}`) whose author
 * enabled `allowSearchIndexing: true`, keeping link-only unlisted editions strictly private from search.
 */
export function subscribeToSearchableUnlistedEditions(
  onData: (editions: ZineMetadata[]) => void,
  onError?: (error: Error) => void,
  maxCount = 60
): Unsubscribe {
  const q = query(
    collection(db, SHARED_PUBLICATIONS_COLLECTION),
    where('status', '==', 'published'),
    where('visibility', '==', 'unlisted'),
    where('routeKind', '==', 'token'),
    where('allowSearchIndexing', '==', true),
    limit(Math.max(1, Math.min(maxCount, 80)))
  );

  return onSnapshot(
    q,
    (snap) => {
      const items: Array<{ zine: ZineMetadata; publishedAtMs: number }> = [];
      for (const d of snap.docs) {
        const hydrated = hydrateSharedPublicationSummary(
          d.data() as SharedPublicationRecord,
          'unlisted',
          'token'
        );
        if (hydrated) items.push(hydrated);
      }
      items.sort((a, b) => b.publishedAtMs - a.publishedAtMs);
      onData(items.map((item) => item.zine));
    },
    (err) => {
      console.warn('[SharedPublications] Searchable unlisted listener error:', err);
      if (onError) {
        onError(err instanceof Error ? err : new Error(String(err)));
      }
    }
  );
}

/**
 * Hydrates a Proscenium preview stub backed by a V2 chunked cloud manifest into
 * the full edition with all spread plates and verified artwork when opened.
 */
export async function hydrateSelectedSharedZineIfChunked(
  zine: ZineMetadata
): Promise<ZineMetadata> {
  const routeKey = (zine as any)?.__chunkedCloudRouteKey;
  if (typeof routeKey !== 'string' || !routeKey.trim()) {
    return zine;
  }
  const full = await fetchSharedPublicationFromCloud(routeKey);
  return full?.zine || zine;
}

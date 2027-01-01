import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  auth,
  db,
  getUserProfile,
  handleFirestoreError,
  OperationType,
  uploadMediaToStorage,
} from './firebase';
import { buildZineSlug } from './localArchive';
import { normalizeStandHandle, type PublicStandEditionSummary } from '../utils/standConfig';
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
import { isConstrainedMobileBrowser } from '../utils/mobileRuntime';
import { resolveZineCoverUrl } from './mediaCdn';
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

export type PublicationStoreErrorCode =
  | 'AUTH_REQUIRED'
  | 'OWNERSHIP_MISMATCH'
  | 'PERMISSION_DENIED'
  | 'NETWORK_UNAVAILABLE'
  | 'SIZE_EXCEEDED'
  | 'SLUG_CONFLICT'
  | 'TOKEN_CONFLICT'
  | 'VERIFICATION_FAILED'
  | 'REVOCATION_FAILED'
  | 'VALIDATION_ERROR';

export class PublicationStoreError extends Error {
  code: PublicationStoreErrorCode;
  causeError?: unknown;
  firestoreCode?: string;

  constructor(code: PublicationStoreErrorCode, message: string, causeError?: unknown) {
    super(message);
    this.name = 'PublicationStoreError';
    this.code = code;
    this.causeError = causeError;
    if (causeError && typeof causeError === 'object' && typeof (causeError as any).firestoreCode === 'string') {
      this.firestoreCode = (causeError as any).firestoreCode;
    } else {
      const detected = classifyFirestoreErrorCode(causeError);
      if (detected) this.firestoreCode = detected;
    }
  }
}

export type PublicationProgressStage = 'preparing' | 'saving' | 'verifying' | 'revoking';

export function classifyFirestoreErrorCode(err: unknown): string {
  if (!err || typeof err !== 'object') return '';
  const code = (err as any).code;
  return typeof code === 'string' ? code.trim().toLowerCase().replace(/^firestore\//, '') : '';
}

export function isNetworkOrTransientFirestoreError(err: unknown): boolean {
  const code = classifyFirestoreErrorCode(err);
  if (
    code === 'unavailable' ||
    code === 'deadline-exceeded' ||
    code === 'aborted' ||
    code === 'cancelled' ||
    code === 'internal'
  ) {
    return true;
  }
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err || '').toLowerCase();
  return (
    msg.includes('offline') ||
    msg.includes('network') ||
    msg.includes('failed to fetch') ||
    msg.includes('could not reach cloud firestore')
  );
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

let cachedInlineWebPSupport: boolean | null = null;

function canEncodeInlineWebP(): boolean {
  if (cachedInlineWebPSupport !== null) return cachedInlineWebPSupport;
  if (typeof document === 'undefined') {
    cachedInlineWebPSupport = false;
    return false;
  }
  const probe = document.createElement('canvas');
  probe.width = 1;
  probe.height = 1;
  try {
    cachedInlineWebPSupport = probe.toDataURL('image/webp').startsWith('data:image/webp');
  } catch {
    cachedInlineWebPSupport = false;
  } finally {
    probe.width = 0;
    probe.height = 0;
  }
  return cachedInlineWebPSupport;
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
    const finish = (result: string) => {
      img.onload = null;
      img.onerror = null;
      img.src = '';
      resolve(result);
    };
    img.onload = () => {
      try {
        const naturalW = img.naturalWidth || img.width || 800;
        const naturalH = img.naturalHeight || img.height || 800;
        const supportsWebP = canEncodeInlineWebP();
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
          try {
            const ctx = canvas.getContext('2d');
            if (!ctx) break;
            ctx.drawImage(img, 0, 0, w, h);
            const jpeg = canvas.toDataURL('image/jpeg', attempt.quality);
            let candidate = jpeg;
            if (supportsWebP) {
              const webp = canvas.toDataURL('image/webp', attempt.quality);
              if (webp.startsWith('data:image/webp') && webp.length < jpeg.length) {
                candidate = webp;
              }
            }
            if (candidate.length < best.length) {
              best = candidate;
            }
            if (best.length <= targetMaxChars) {
              break;
            }
          } finally {
            canvas.width = 0;
            canvas.height = 0;
          }
        }
        finish(best);
      } catch {
        finish(dataUrl);
      }
    };
    img.onerror = () => finish(dataUrl);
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

function isHydratableLocalMediaUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('blob:') || trimmed.startsWith('idb-audio://')) return true;
  return isInlineRasterOrAudioDataUrl(trimmed);
}

const UPLOADED_MEDIA_URL_CACHE_MAX = 180;
const uploadedMediaUrlCache = new Map<string, string>();

function getCachedUploadedMediaUrl(cacheKey: string): string | undefined {
  const hit = uploadedMediaUrlCache.get(cacheKey);
  if (!hit) return undefined;
  // Refresh insertion order for lightweight LRU eviction
  uploadedMediaUrlCache.delete(cacheKey);
  uploadedMediaUrlCache.set(cacheKey, hit);
  return hit;
}

function setCachedUploadedMediaUrl(cacheKey: string, url: string): void {
  if (!/^https?:\/\//i.test(url)) return;
  if (uploadedMediaUrlCache.has(cacheKey)) {
    uploadedMediaUrlCache.delete(cacheKey);
  } else if (uploadedMediaUrlCache.size >= UPLOADED_MEDIA_URL_CACHE_MAX) {
    const oldestKey = uploadedMediaUrlCache.keys().next().value;
    if (oldestKey) uploadedMediaUrlCache.delete(oldestKey);
  }
  uploadedMediaUrlCache.set(cacheKey, url);
}

/**
 * Hydrates inline base64 images, blob: URLs, and audio on an edition to durable
 * publicly readable Firebase Storage URLs (`/public/{ownerId}/publications/...`),
 * with automatic browser JPEG/WebP compression fallback if Storage is unavailable,
 * so every generated or selected image stays crisp and viewable across devices.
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
    if (!isHydratableLocalMediaUrl(trimmed)) return Promise.resolve(trimmed);

    const existing = dedupedUploads.get(trimmed);
    if (existing) return existing;

    const isBlobUrl = trimmed.startsWith('blob:');
    const sig = hashShortDataSignature(trimmed);
    const cacheKey = isBlobUrl
      ? null
      : `${ownerId}:${trimmed.length}:${sig}:${trimmed.slice(-24)}`;
    if (cacheKey) {
      const cachedUrl = getCachedUploadedMediaUrl(cacheKey);
      if (cachedUrl) {
        return Promise.resolve(cachedUrl);
      }
    }

    const task = (async () => {
      const isIdbAudio = trimmed.startsWith('idb-audio://');
      const isAudio = isIdbAudio || trimmed.startsWith('data:audio/');
      const filename = `${cleanZineId}_${slotName}_${sig}`;
      let uploadPayload: string | Blob = trimmed;
      if (isIdbAudio) {
        const { loadLocalAudioBlob } = await import('../utils/audioAssetIntake');
        const blob = await loadLocalAudioBlob(trimmed);
        if (!blob) return '';
        uploadPayload = blob;
      }
      try {
        const uploadedUrl = await uploadMediaToStorage(
          ownerId,
          'publications',
          uploadPayload,
          filename,
          { scope: 'public' }
        );
        if (uploadedUrl && /^https?:\/\//i.test(uploadedUrl)) {
          if (cacheKey) setCachedUploadedMediaUrl(cacheKey, uploadedUrl);
          return uploadedUrl;
        }
      } catch {
        // Fallback to owner-scoped tokenized download URL if public bucket path is unavailable
        try {
          const fallbackUrl = await uploadMediaToStorage(
            ownerId,
            'exports',
            uploadPayload,
            filename
          );
          if (fallbackUrl && /^https?:\/\//i.test(fallbackUrl)) {
            if (cacheKey) setCachedUploadedMediaUrl(cacheKey, fallbackUrl);
            return fallbackUrl;
          }
        } catch {
          // Fall through to compact inline compression fallback when Storage is unavailable
        }
      }
      if (isBlobUrl || isIdbAudio) {
        return '';
      }
      if (!isAudio) {
        return compressDataUrlImageForCloud(trimmed, 1080, 90_000);
      }
      return trimmed;
    })();

    dedupedUploads.set(trimmed, task);
    return task;
  };

  // Queue lazy hydration factories so constrained mobile browsers (iOS Safari) process
  // one plate image/canvas at a time instead of decoding all 7+ plates simultaneously in GPU RAM.
  const taskFactories: Array<() => Promise<void>> = [];

  if (cloned.coverImageUrl) {
    const src = cloned.coverImageUrl;
    taskFactories.push(() =>
      resolveMediaUrl(src, 'cover').then((u) => {
        if (u) cloned.coverImageUrl = u;
      })
    );
  }

  if (cloned.content) {
    if (cloned.content.coverMediaUrl) {
      const src = cloned.content.coverMediaUrl;
      taskFactories.push(() =>
        resolveMediaUrl(src, 'cover_media').then((u) => {
          if (u) cloned.content.coverMediaUrl = u;
        })
      );
    }
    if (cloned.content.screenwritePlate?.imageUrl) {
      const src = cloned.content.screenwritePlate.imageUrl;
      taskFactories.push(() =>
        resolveMediaUrl(src, 'screenwrite').then((u) => {
          if (u && cloned.content.screenwritePlate) {
            cloned.content.screenwritePlate.imageUrl = u;
          }
        })
      );
    }
    if (cloned.content.semioticTouchpoints?.object?.imageUrl) {
      const src = cloned.content.semioticTouchpoints.object.imageUrl;
      taskFactories.push(() =>
        resolveMediaUrl(src, 'semiotic_obj').then((u) => {
          if (u && cloned.content.semioticTouchpoints?.object) {
            cloned.content.semioticTouchpoints.object.imageUrl = u;
          }
        })
      );
    }
    if (cloned.content.conclusionPlate?.imageUrl) {
      const src = cloned.content.conclusionPlate.imageUrl;
      taskFactories.push(() =>
        resolveMediaUrl(src, 'conclusion').then((u) => {
          if (u && cloned.content.conclusionPlate) {
            cloned.content.conclusionPlate.imageUrl = u;
          }
        })
      );
    }
    if (cloned.content.soundtrackUrl) {
      const src = cloned.content.soundtrackUrl;
      taskFactories.push(() =>
        resolveMediaUrl(src, 'soundtrack').then((u) => {
          if (u) cloned.content.soundtrackUrl = u;
        })
      );
    }
    if (cloned.content.sonicSignature?.audioAssetUrl) {
      const src = cloned.content.sonicSignature.audioAssetUrl;
      taskFactories.push(() =>
        resolveMediaUrl(src, 'sonic_audio').then((u) => {
          if (u && cloned.content.sonicSignature) {
            cloned.content.sonicSignature.audioAssetUrl = u;
          }
        })
      );
    }
    if (Array.isArray(cloned.content.pages)) {
      cloned.content.pages.forEach((page: any, idx: number) => {
        if (page?.originalMediaUrl) {
          const src = page.originalMediaUrl;
          taskFactories.push(() =>
            resolveMediaUrl(src, `plate_${idx + 1}`).then((u) => {
              if (u) {
                page.originalMediaUrl = u;
                if (page.imageUrl && page.imageUrl.startsWith('data:')) {
                  page.imageUrl = u;
                }
              }
            })
          );
        } else if (page?.imageUrl) {
          const src = page.imageUrl;
          taskFactories.push(() =>
            resolveMediaUrl(src, `plate_${idx + 1}`).then((u) => {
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
              const src = el.src;
              taskFactories.push(() =>
                resolveMediaUrl(src, `plate_${idx + 1}_el_${elIdx}`).then((u) => {
                  if (u) el.src = u;
                })
              );
            }
          });
        }
      });
    }
  }

  const constrainedMobile = isConstrainedMobileBrowser();
  const concurrency = constrainedMobile ? 1 : Math.min(3, Math.max(1, taskFactories.length));
  let taskCursor = 0;
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      while (taskCursor < taskFactories.length) {
        const runTask = taskFactories[taskCursor++];
        await runTask();
        if (constrainedMobile) {
          // Yield a frame between plates so WebKit can reclaim transient Blob/canvas memory.
          await new Promise<void>((r) => setTimeout(r, 0));
        }
      }
    })
  );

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
  if (cloned.mediaBindings) {
    cloned.mediaBindings = {
      ...cloned.mediaBindings,
      ...(cloned.mediaBindings.coverPlateUrl
        ? { coverPlateUrl: cleanImageUrl(cloned.mediaBindings.coverPlateUrl) }
        : {}),
      ...(cloned.mediaBindings.specimenStillUrl
        ? { specimenStillUrl: cleanImageUrl(cloned.mediaBindings.specimenStillUrl) }
        : {}),
      ...(cloned.mediaBindings.trailerOrAudioUrl
        ? { trailerOrAudioUrl: cleanAudioUrl(cloned.mediaBindings.trailerOrAudioUrl) }
        : {}),
    };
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
  // Batch up to 10 chunks per commit (~1.8 MiB max, well below Firestore's 10 MiB batch limit)
  const CHUNKS_PER_BATCH = 10;
  for (let i = 0; i < chunks.length; i += CHUNKS_PER_BATCH) {
    const slice = chunks.slice(i, i + CHUNKS_PER_BATCH);
    const batch = writeBatch(db);
    for (const chunk of slice) {
      const chunkRef = doc(
        db,
        SHARED_PUBLICATIONS_COLLECTION,
        routeKey,
        SHARED_PUBLICATION_CHUNKS_SUBCOLLECTION,
        chunk.chunkId
      );
      batch.set(chunkRef, {
        routeKey,
        ownerId,
        version: chunk.version,
        chunkIndex: chunk.chunkIndex,
        chunkCount: chunk.chunkCount,
        data: chunk.data,
        sha256: chunk.sha256,
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
    } catch (err: any) {
      if (err?.code === 'permission-denied') {
        handleFirestoreError(
          err,
          OperationType.WRITE,
          `${SHARED_PUBLICATIONS_COLLECTION}/${routeKey}/${SHARED_PUBLICATION_CHUNKS_SUBCOLLECTION}`
        );
      }
      throw err;
    }
  }
}

async function cleanupSupersededChunks(
  routeKey: string,
  previousEnvelope: ChunkedPublicationEnvelopeV2 | null
): Promise<void> {
  if (!previousEnvelope || previousEnvelope.chunkCount <= 0) return;
  const CHUNKS_PER_BATCH = 50;
  for (let start = 0; start < previousEnvelope.chunkCount; start += CHUNKS_PER_BATCH) {
    const end = Math.min(previousEnvelope.chunkCount, start + CHUNKS_PER_BATCH);
    const batch = writeBatch(db);
    for (let idx = start; idx < end; idx++) {
      const chunkId = buildPublicationChunkId(previousEnvelope.version, idx);
      const chunkRef = doc(
        db,
        SHARED_PUBLICATIONS_COLLECTION,
        routeKey,
        SHARED_PUBLICATION_CHUNKS_SUBCOLLECTION,
        chunkId
      );
      batch.delete(chunkRef);
    }
    try {
      await batch.commit();
    } catch {
      // Fallback to best-effort individual cleanup if any chunk was already removed
      const deletions: Array<Promise<void>> = [];
      for (let idx = start; idx < end; idx++) {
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
  }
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

type RouteUpsertConflictReason = 'foreign-owner' | 'same-account-other-zine' | 'foreign-private';

type RouteUpsertResult = {
  version: number;
  conflict: boolean;
  conflictReason?: RouteUpsertConflictReason;
  zine: ZineMetadata;
  storageMode: 'inline' | 'chunked';
  chunkCount: number;
};

/**
 * Probes whether the currently authenticated publisher can check a non-existent
 * route key in `/shared_publications`. Distinguishes a genuine per-route foreign
 * private record from a global Firestore permission/rules error.
 */
async function canProbeNewSharedPublicationRoute(routeKind: 'slug' | 'token'): Promise<boolean> {
  const randomProbeKey =
    routeKind === 'token'
      ? generateCryptoShareToken()
      : `mimi-probe-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  try {
    await getDoc(doc(db, SHARED_PUBLICATIONS_COLLECTION, randomProbeKey));
    return true;
  } catch (err) {
    if (classifyFirestoreErrorCode(err) === 'permission-denied') {
      return false;
    }
    throw err;
  }
}

function buildUpdatePayload(
  finalizedFields: RouteDocBaseFields,
  nextVersion: number,
  payloadJson: string
) {
  const effectiveAllowSearchIndexing =
    finalizedFields.visibility === 'public' && finalizedFields.status === 'published';
  return {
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
    allowSearchIndexing: effectiveAllowSearchIndexing,
    searchKeywords: effectiveAllowSearchIndexing ? finalizedFields.searchKeywords || [] : [],
    version: nextVersion,
    payloadJson,
    publishedAtMs: finalizedFields.publishedAtMs,
    updatedAt: serverTimestamp(),
  };
}

function buildCreatePayload(
  routeKey: string,
  routeKind: 'slug' | 'token',
  finalizedFields: RouteDocBaseFields,
  nextVersion: number,
  payloadJson: string
) {
  const effectiveAllowSearchIndexing =
    finalizedFields.visibility === 'public' && finalizedFields.status === 'published';
  return {
    routeKey,
    routeKind,
    ...finalizedFields,
    allowSearchIndexing: effectiveAllowSearchIndexing,
    searchKeywords: effectiveAllowSearchIndexing ? finalizedFields.searchKeywords || [] : [],
    version: nextVersion,
    payloadJson,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

/**
 * Commits a publication route document atomically using Firestore transactions:
 * - Prevents simultaneous route hijacking and accidental same-account slug overwrites
 *   (comparing both `ownerId` AND `zineId`).
 * - Distinguishes genuine route conflicts from permission, connectivity, and validation failures.
 * - Fast inline single-doc path when UTF-8 payload <= 500 KB.
 * - Two-phase, zero-tearing versioned chunked path when payload > 500 KB (up to ~13.4 MB).
 */
async function upsertRouteDoc(
  routeKey: string,
  routeKind: 'slug' | 'token',
  projectedZine: ZineMetadata,
  baseFields: RouteDocBaseFields,
  ownerId: string
): Promise<RouteUpsertResult> {
  const ref = doc(db, SHARED_PUBLICATIONS_COLLECTION, routeKey);
  const docPath = `${SHARED_PUBLICATIONS_COLLECTION}/${routeKey}`;

  // Encode once upfront (pure CPU) so the inline fast path commits in a single Firestore
  // transaction RTT without a redundant pre-check getDoc round-trip.
  const candidateVersion = 1;
  const encoded = await encodePublicationManifest(projectedZine, candidateVersion);

  const finalizedFields: RouteDocBaseFields = {
    ...baseFields,
    title:
      String(encoded.zine.title || baseFields.title || 'Untitled Edition').trim().slice(0, 200) ||
      'Untitled Edition',
    subtitle: String(encoded.zine.subtitle || baseFields.subtitle || '').trim().slice(0, 240),
    tone: String(encoded.zine.tone || baseFields.tone || 'Academic').trim().slice(0, 60) || 'Academic',
  };

  if (encoded.storageMode === 'inline') {
    let committedVersion = candidateVersion;
    let previousEnvelope: ChunkedPublicationEnvelopeV2 | null = null;
    let sawExistingDoc = false;
    try {
      const txResult = await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        if (snap.exists()) {
          sawExistingDoc = true;
          const existing = snap.data() as SharedPublicationRecord;
          if (existing.ownerId !== ownerId) {
            return { conflict: true as const, reason: 'foreign-owner' as const, version: 0, prevEnv: null };
          }
          if (existing.zineId !== finalizedFields.zineId) {
            return {
              conflict: true as const,
              reason: 'same-account-other-zine' as const,
              version: 0,
              prevEnv: null,
            };
          }
          const nextVersion = Math.max(1, (existing.version || 1) + 1);
          const prevEnv = tryExtractChunkedEnvelope(existing.payloadJson);
          tx.update(ref, buildUpdatePayload(finalizedFields, nextVersion, encoded.payloadJson));
          return { conflict: false as const, version: nextVersion, prevEnv };
        }

        tx.set(ref, buildCreatePayload(routeKey, routeKind, finalizedFields, 1, encoded.payloadJson));
        return { conflict: false as const, version: 1, prevEnv: null };
      });

      if (txResult.conflict) {
        return {
          version: 0,
          conflict: true,
          conflictReason: txResult.reason,
          zine: projectedZine,
          storageMode: 'inline',
          chunkCount: 0,
        };
      }
      committedVersion = txResult.version;
      previousEnvelope = txResult.prevEnv;
    } catch (err) {
      const code = classifyFirestoreErrorCode(err);
      if (code === 'permission-denied') {
        if (!sawExistingDoc) {
          const canProbe = await canProbeNewSharedPublicationRoute(routeKind).catch(() => false);
          if (canProbe) {
            return {
              version: 0,
              conflict: true,
              conflictReason: 'foreign-private',
              zine: projectedZine,
              storageMode: 'inline',
              chunkCount: 0,
            };
          }
        }
        handleFirestoreError(err, sawExistingDoc ? OperationType.UPDATE : OperationType.CREATE, docPath);
      }
      if (isNetworkOrTransientFirestoreError(err)) {
        throw new PublicationStoreError(
          'NETWORK_UNAVAILABLE',
          'Could not save publication to cloud storage. Check your connection and try again.',
          err
        );
      }
      throw new PublicationStoreError(
        'VALIDATION_ERROR',
        err instanceof Error ? err.message : 'Publication failed cloud validation.',
        err
      );
    }

    if (previousEnvelope) {
      void cleanupSupersededChunks(routeKey, previousEnvelope);
    }

    return {
      version: committedVersion,
      conflict: false,
      zine: encoded.zine,
      storageMode: 'inline',
      chunkCount: 0,
    };
  }

  // Chunked two-phase publish protocol (>500 KB manifest):
  // 1) Atomically claim or verify ownership of the parent document before writing chunks.
  let stagedVersion = candidateVersion;
  let previousEnvelope: ChunkedPublicationEnvelopeV2 | null = null;
  let sawExistingChunkedDoc = false;
  try {
    const stageResult = await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (snap.exists()) {
        sawExistingChunkedDoc = true;
        const existing = snap.data() as SharedPublicationRecord;
        if (existing.ownerId !== ownerId) {
          return { conflict: true as const, reason: 'foreign-owner' as const, version: 0, prevEnv: null };
        }
        if (existing.zineId !== finalizedFields.zineId) {
          return {
            conflict: true as const,
            reason: 'same-account-other-zine' as const,
            version: 0,
            prevEnv: null,
          };
        }
        const nextVersion = Math.max(candidateVersion, (existing.version || 1) + 1);
        return {
          conflict: false as const,
          version: nextVersion,
          prevEnv: tryExtractChunkedEnvelope(existing.payloadJson),
        };
      }

      // Stage new parent as private/revoked with allowSearchIndexing=false until 100% of chunks are committed.
      tx.set(ref, {
        routeKey,
        routeKind,
        ...finalizedFields,
        visibility: 'private',
        status: 'revoked',
        allowSearchIndexing: false,
        searchKeywords: [],
        version: 1,
        payloadJson: encoded.payloadJson,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { conflict: false as const, version: 1, prevEnv: null };
    });

    if (stageResult.conflict) {
      return {
        version: 0,
        conflict: true,
        conflictReason: stageResult.reason,
        zine: projectedZine,
        storageMode: 'chunked',
        chunkCount: 0,
      };
    }
    stagedVersion = stageResult.version;
    previousEnvelope = stageResult.prevEnv;
  } catch (err) {
    const code = classifyFirestoreErrorCode(err);
    if (code === 'permission-denied') {
      if (!sawExistingChunkedDoc) {
        const canProbe = await canProbeNewSharedPublicationRoute(routeKind).catch(() => false);
        if (canProbe) {
          return {
            version: 0,
            conflict: true,
            conflictReason: 'foreign-private',
            zine: projectedZine,
            storageMode: 'chunked',
            chunkCount: 0,
          };
        }
      }
      handleFirestoreError(err, sawExistingChunkedDoc ? OperationType.UPDATE : OperationType.CREATE, docPath);
    }
    if (isNetworkOrTransientFirestoreError(err)) {
      throw new PublicationStoreError(
        'NETWORK_UNAVAILABLE',
        'Could not stage chunked publication in cloud storage. Check your connection and try again.',
        err
      );
    }
    throw err;
  }

  // Re-encode chunks if concurrent update bumped the version number during staging
  const finalEncoded =
    stagedVersion === candidateVersion
      ? encoded
      : await encodePublicationManifest(projectedZine, stagedVersion);

  // 2) Upload all version-scoped chunks (`v{stagedVersion}_c0000 .. cNNNN`).
  await writePublicationChunks(routeKey, ownerId, finalEncoded.chunks);

  // 3) Atomically flip the parent document live with the new version & V2 envelope.
  try {
    await updateDoc(ref, buildUpdatePayload(finalizedFields, stagedVersion, finalEncoded.payloadJson));
  } catch (err) {
    const code = classifyFirestoreErrorCode(err);
    if (code === 'permission-denied') {
      handleFirestoreError(err, OperationType.UPDATE, docPath);
    }
    if (isNetworkOrTransientFirestoreError(err)) {
      throw new PublicationStoreError(
        'NETWORK_UNAVAILABLE',
        'Uploaded edition assets but lost connection before activating the live link. Please retry.',
        err
      );
    }
    throw err;
  }

  // 4) Best-effort garbage collection of superseded chunks from the previous version.
  if (previousEnvelope && previousEnvelope.version !== stagedVersion) {
    void cleanupSupersededChunks(routeKey, previousEnvelope);
  }

  return {
    version: stagedVersion,
    conflict: false,
    zine: finalEncoded.zine,
    storageMode: 'chunked',
    chunkCount: finalEncoded.chunks.length,
  };
}

/**
 * Revokes an owned route document in `/shared_publications/{routeKey}`.
 * Unlike legacy silent catches, real update/network failures throw `REVOCATION_FAILED`
 * so the UI never falsely claims a live route has been made private.
 */
export async function revokeOwnedRouteDoc(
  routeKey: string,
  ownerId: string,
  expectedZineId?: string
): Promise<{ revoked: boolean }> {
  const cleanKey = String(routeKey || '').trim();
  if (!cleanKey) return { revoked: false };

  const ref = doc(db, SHARED_PUBLICATIONS_COLLECTION, cleanKey);
  let snap;
  try {
    snap = await getDoc(ref);
  } catch (err) {
    const code = classifyFirestoreErrorCode(err);
    if (code === 'permission-denied') {
      // A foreign private/revoked doc produces permission-denied on get; confirm it's not a global outage.
      const canProbe = await canProbeNewSharedPublicationRoute(
        cleanKey.startsWith('shr_') ? 'token' : 'slug'
      ).catch(() => false);
      if (canProbe) {
        return { revoked: false };
      }
      throw new PublicationStoreError(
        'REVOCATION_FAILED',
        'Permission denied while revoking the publication route. Verify you are signed in to the owning account.',
        err
      );
    }
    if (isNetworkOrTransientFirestoreError(err)) {
      throw new PublicationStoreError(
        'REVOCATION_FAILED',
        'Could not reach cloud storage to revoke this publication. Check your connection and try again.',
        err
      );
    }
    throw new PublicationStoreError(
      'REVOCATION_FAILED',
      err instanceof Error ? err.message : 'Failed to inspect publication before revocation.',
      err
    );
  }

  if (!snap.exists()) return { revoked: false };
  const data = snap.data() as SharedPublicationRecord;
  if (data.ownerId !== ownerId) return { revoked: false };
  if (expectedZineId && data.zineId && data.zineId !== expectedZineId) {
    // Do not revoke a different edition belonging to the same account that happens to hold this slug
    return { revoked: false };
  }
  if (data.status === 'revoked' && data.visibility === 'private' && !data.allowSearchIndexing) {
    return { revoked: true };
  }

  try {
    await updateDoc(ref, {
      visibility: 'private',
      status: 'revoked',
      allowEmbed: false,
      allowSearchIndexing: false,
      searchKeywords: [],
      version: Math.max(1, (data.version || 1) + 1),
      updatedAt: serverTimestamp(),
    });
    return { revoked: true };
  } catch (err) {
    throw new PublicationStoreError(
      'REVOCATION_FAILED',
      err instanceof Error
        ? `Could not revoke live publication route (${cleanKey}): ${err.message}`
        : `Could not revoke live publication route (${cleanKey}).`,
      err
    );
  }
}

/**
 * Discovers any active routeKeys owned by `ownerId` for `cleanZineId` so transitions
 * to Private or Published -> Unlisted cleanly revoke every previously claimed slug or token.
 */
async function listOwnedRouteKeysForZine(
  ownerId: string,
  cleanZineId: string,
  routeKindFilter?: 'slug' | 'token'
): Promise<string[]> {
  try {
    const q = query(
      collection(db, SHARED_PUBLICATIONS_COLLECTION),
      where('ownerId', '==', ownerId),
      where('zineId', '==', cleanZineId),
      limit(20)
    );
    const snap = await getDocs(q);
    const keys: string[] = [];
    for (const d of snap.docs) {
      const rec = d.data() as SharedPublicationRecord;
      if (routeKindFilter && rec.routeKind !== routeKindFilter) continue;
      if (rec.status === 'published' && rec.routeKey) {
        keys.push(rec.routeKey);
      }
    }
    return keys;
  } catch {
    // If composite index (ownerId, zineId) is still building, caller still revokes explicit route keys.
    return [];
  }
}

async function verifyPublishedRouteReadable(
  routeKey: string,
  expectedVisibility: 'public' | 'unlisted',
  expectedZineId: string
): Promise<void> {
  try {
    const snap = await getDoc(doc(db, SHARED_PUBLICATIONS_COLLECTION, routeKey));
    if (!snap.exists()) {
      throw new PublicationStoreError(
        'VERIFICATION_FAILED',
        'Publication write completed, but the live route could not be verified. Please retry.'
      );
    }
    const rec = snap.data() as SharedPublicationRecord;
    if (
      rec.status !== 'published' ||
      rec.visibility !== expectedVisibility ||
      rec.zineId !== expectedZineId
    ) {
      throw new PublicationStoreError(
        'VERIFICATION_FAILED',
        'Live publication state did not match the requested visibility after saving. Please retry.'
      );
    }
  } catch (err) {
    if (err instanceof PublicationStoreError) throw err;
    throw new PublicationStoreError(
      'VERIFICATION_FAILED',
      err instanceof Error
        ? `Could not verify the live publication link: ${err.message}`
        : 'Could not verify the live publication link.',
      err
    );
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
 * - Unlisted links (`/s/{shareToken}`) are persistent, accessible without authentication,
 *   and strictly excluded from Proscenium, public discovery, search indexing, and sitemaps.
 * - Published editions (`/z/{slug}`) appear on Proscenium, are independently indexable,
 *   and keep an unlisted `/s/{shareToken}` route aligned when applicable.
 * - Setting visibility to Private immediately revokes all active `/z/{slug}` and `/s/{shareToken}`
 *   routes for the edition and verifies revocation succeeded.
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
    onProgress?: (stage: PublicationProgressStage) => void;
  } = {}
): Promise<CloudPublishResult> {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.isAnonymous) {
    throw new PublicationStoreError(
      'AUTH_REQUIRED',
      'Sign in with your account before publishing or creating share links.'
    );
  }
  const ownerId = currentUser.uid;
  if (
    zine.userId &&
    zine.userId !== ownerId &&
    zine.userId !== 'public_edition' &&
    zine.userId !== 'local_user'
  ) {
    throw new PublicationStoreError(
      'OWNERSHIP_MISMATCH',
      'Sign in to the account that owns this edition before publishing or revoking it.'
    );
  }

  if (visibility !== 'public' && visibility !== 'unlisted' && visibility !== 'private') {
    throw new PublicationStoreError(
      'VALIDATION_ERROR',
      'Only public, unlisted, and private visibility modes are supported.'
    );
  }

  const cleanZineId = sanitizeIdForFirestore(zine.id);
  const initialSlug = normalizeSharedSlug(
    zine.title || zine.content?.title || 'edition',
    cleanZineId,
    options.existingSlug || zine.slug
  );
  const previousStoredToken = getStoredStableShareToken(zine.id);
  const previousExplicitToken = isValidShareToken(options.existingShareToken)
    ? options.existingShareToken.trim()
    : undefined;

  let resolvedShareToken = getOrCreateStableShareToken(
    zine.id,
    previousExplicitToken,
    Boolean(options.rotateToken)
  );
  const nowMs = Date.now();
  const publishedAtIso = new Date(nowMs).toISOString();
  const allowComments = Boolean(options.allowComments);
  const allowDownloadPdf = Boolean(options.allowDownload || options.allowDownloadPdf);
  const allowEmbed = visibility === 'private' ? false : options.allowEmbed !== false;
  // Strict visibility invariant: ONLY published public Proscenium editions are search-indexable.
  const allowSearchIndexing = visibility === 'public';

  if (visibility === 'private') {
    options.onProgress?.('revoking');
    const discoveredOwnedKeys = await listOwnedRouteKeysForZine(ownerId, cleanZineId);
    const routeKeysToRevoke = new Set<string>(
      [
        initialSlug,
        options.existingSlug ? normalizeSharedSlug(options.existingSlug, cleanZineId, options.existingSlug) : '',
        zine.slug ? normalizeSharedSlug(zine.slug, cleanZineId, zine.slug) : '',
        previousExplicitToken || '',
        previousStoredToken || '',
        resolvedShareToken,
        ...discoveredOwnedKeys,
      ].filter(Boolean)
    );

    await Promise.all([
      ...Array.from(routeKeysToRevoke).map((key) =>
        revokeOwnedRouteDoc(key, ownerId, cleanZineId)
      ),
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

  options.onProgress?.('preparing');
  const hydratedZine = await hydrateEditionMediaForCloudPublication(zine, ownerId, cleanZineId);

  let resolvedSlug = initialSlug;
  const authorHandle = await resolveCanonicalAccountHandle(
    ownerId,
    String(hydratedZine.userHandle || currentUser.displayName || 'curator')
  );
  const canonicalZineForProjection: ZineMetadata = {
    ...hydratedZine,
    userHandle: authorHandle,
  };
  const rawCover =
    canonicalZineForProjection.coverImageUrl ||
    canonicalZineForProjection.content?.coverMediaUrl ||
    canonicalZineForProjection.content?.pages?.find(
      (p: any) =>
        (p?.originalMediaUrl && !String(p.originalMediaUrl).startsWith('data:')) ||
        (p?.imageUrl && !String(p.imageUrl).startsWith('data:'))
    )?.originalMediaUrl ||
    canonicalZineForProjection.content?.screenwritePlate?.imageUrl ||
    '';
  const safeCoverUrl = sanitizeCoverUrlForCloud(rawCover);

  const buildProjectionAndBaseFields = (
    slugToUse: string,
    targetVis: 'public' | 'unlisted' = visibility
  ) => {
    const isPublicRoute = targetVis === 'public';
    const projected = projectPublicAperture(
      {
        ...canonicalZineForProjection,
        slug: slugToUse,
        visibility: targetVis,
        isPublic: isPublicRoute,
      },
      { visibility: targetVis }
    ).zine;
    const searchKeywords = isPublicRoute ? extractDiscoveryKeywords(projected, 16) : [];
    const baseFields: RouteDocBaseFields = {
      zineId: cleanZineId,
      ownerId,
      authorHandle,
      slug: slugToUse,
      visibility: targetVis,
      status: 'published',
      title:
        String(projected.title || hydratedZine.title || 'Untitled Edition').trim().slice(0, 200) ||
        'Untitled Edition',
      subtitle: String(projected.subtitle || hydratedZine.subtitle || '').trim().slice(0, 240),
      tone: String(projected.tone || hydratedZine.tone || 'Academic').trim().slice(0, 60) || 'Academic',
      coverImageUrl: safeCoverUrl,
      allowComments,
      allowDownloadPdf,
      allowEmbed,
      allowSearchIndexing: isPublicRoute,
      searchKeywords,
      publishedAtMs: nowMs,
    };
    return { projected, baseFields };
  };

  let version = 1;
  let finalProjectedZine: ZineMetadata;
  let finalKeywords: string[] = [];

  options.onProgress?.('saving');

  // If creator explicitly requested token rotation, revoke previous token(s) cleanly.
  const tokensToRevokeAfterRotate = new Set<string>();
  if (options.rotateToken) {
    if (previousExplicitToken && previousExplicitToken !== resolvedShareToken) {
      tokensToRevokeAfterRotate.add(previousExplicitToken);
    }
    if (previousStoredToken && previousStoredToken !== resolvedShareToken) {
      tokensToRevokeAfterRotate.add(previousStoredToken);
    }
    const existingOwnedTokens = await listOwnedRouteKeysForZine(ownerId, cleanZineId, 'token');
    for (const tok of existingOwnedTokens) {
      if (tok !== resolvedShareToken) {
        tokensToRevokeAfterRotate.add(tok);
      }
    }
  }

  if (visibility === 'public') {
    // 1. Write public slug route (handling cross-user AND same-account different-edition collisions deterministically)
    let { projected, baseFields } = buildProjectionAndBaseFields(resolvedSlug, 'public');
    let slugWrite = await upsertRouteDoc(resolvedSlug, 'slug', projected, baseFields, ownerId);
    if (slugWrite.conflict) {
      const slugCandidates = [
        normalizeSharedSlug(`${resolvedSlug}-${cleanZineId.slice(-5).toLowerCase()}`, cleanZineId),
        normalizeSharedSlug(
          `${resolvedSlug}-${cleanZineId.slice(-4).toLowerCase()}-${Date.now().toString(36).slice(-4)}`,
          cleanZineId
        ),
      ];
      for (const candidate of slugCandidates) {
        resolvedSlug = candidate;
        ({ projected, baseFields } = buildProjectionAndBaseFields(resolvedSlug, 'public'));
        slugWrite = await upsertRouteDoc(resolvedSlug, 'slug', projected, baseFields, ownerId);
        if (!slugWrite.conflict) break;
      }
      if (slugWrite.conflict) {
        throw new PublicationStoreError(
          'SLUG_CONFLICT',
          'This publication URL slug is already in use. Rename the edition or adjust the slug and try again.'
        );
      }
    }
    version = slugWrite.version;
    finalProjectedZine = slugWrite.zine;
    finalKeywords = baseFields.searchKeywords || [];

    // 2. Keep companion /s/{shareToken} route active, revoke rotated tokens, and mirror legacy flag in parallel
    const companionTokenPayload = buildProjectionAndBaseFields(resolvedSlug, 'unlisted');
    const upsertCompanionToken = async () => {
      let tokenWrite = await upsertRouteDoc(
        resolvedShareToken,
        'token',
        companionTokenPayload.projected,
        companionTokenPayload.baseFields,
        ownerId
      );
      if (tokenWrite.conflict) {
        resolvedShareToken = getOrCreateStableShareToken(zine.id, undefined, true);
        tokenWrite = await upsertRouteDoc(
          resolvedShareToken,
          'token',
          companionTokenPayload.projected,
          companionTokenPayload.baseFields,
          ownerId
        );
        if (tokenWrite.conflict) {
          throw new PublicationStoreError(
            'TOKEN_CONFLICT',
            'Could not allocate a companion share token. Please try again.'
          );
        }
      }
    };

    const parallelPublicFollowups: Array<Promise<unknown>> = [
      upsertCompanionToken(),
      syncLegacyZinePublicFlag(zine.id, ownerId, true, safeCoverUrl),
    ];
    if (tokensToRevokeAfterRotate.size > 0) {
      parallelPublicFollowups.push(
        ...Array.from(tokensToRevokeAfterRotate).map((oldTok) =>
          revokeOwnedRouteDoc(oldTok, ownerId, cleanZineId)
        )
      );
    }
    await Promise.all(parallelPublicFollowups);

    // 3. Inline transactions are already server-confirmed; verify two-phase chunked writes explicitly
    if (slugWrite.storageMode === 'chunked') {
      options.onProgress?.('verifying');
      await verifyPublishedRouteReadable(resolvedSlug, 'public', cleanZineId);
    }
  } else {
    // visibility === 'unlisted'
    const { projected, baseFields } = buildProjectionAndBaseFields(resolvedSlug, 'unlisted');

    // Run public-slug lookup in parallel with the primary token write to avoid serial RTTs.
    const ownedSlugKeysPromise = listOwnedRouteKeysForZine(ownerId, cleanZineId, 'slug');

    let tokenWrite = await upsertRouteDoc(resolvedShareToken, 'token', projected, baseFields, ownerId);
    if (tokenWrite.conflict) {
      // Allocate fresh token and persist the exact winning token everywhere
      resolvedShareToken = getOrCreateStableShareToken(zine.id, undefined, true);
      tokenWrite = await upsertRouteDoc(resolvedShareToken, 'token', projected, baseFields, ownerId);
      if (tokenWrite.conflict) {
        throw new PublicationStoreError(
          'TOKEN_CONFLICT',
          'Could not allocate an unlisted share link. Please try again.'
        );
      }
    }
    version = tokenWrite.version;
    finalProjectedZine = tokenWrite.zine;
    finalKeywords = [];

    const ownedSlugKeys = await ownedSlugKeysPromise;
    const wasPreviouslyPublic =
      ownedSlugKeys.length > 0 ||
      Boolean(zine.isPublic || zine.visibility === 'public' || options.existingSlug);

    const unlistedFollowups: Array<Promise<unknown>> = [];
    if (tokensToRevokeAfterRotate.size > 0) {
      unlistedFollowups.push(
        ...Array.from(tokensToRevokeAfterRotate).map((oldTok) =>
          revokeOwnedRouteDoc(oldTok, ownerId, cleanZineId)
        )
      );
    }

    if (wasPreviouslyPublic) {
      const slugsToRevoke = new Set<string>(
        [
          ...ownedSlugKeys,
          options.existingSlug
            ? normalizeSharedSlug(options.existingSlug, cleanZineId, options.existingSlug)
            : '',
          zine.isPublic || zine.visibility === 'public' ? resolvedSlug : '',
          (zine.isPublic || zine.visibility === 'public') && zine.slug
            ? normalizeSharedSlug(zine.slug, cleanZineId, zine.slug)
            : '',
        ].filter(Boolean)
      );
      unlistedFollowups.push(
        ...Array.from(slugsToRevoke).map((slugKey) =>
          revokeOwnedRouteDoc(slugKey, ownerId, cleanZineId)
        ),
        syncLegacyZinePublicFlag(zine.id, ownerId, false)
      );
    } else {
      // Never published publicly; keep legacy flag tidy in the background without blocking link creation.
      void syncLegacyZinePublicFlag(zine.id, ownerId, false);
    }

    if (unlistedFollowups.length > 0) {
      await Promise.all(unlistedFollowups);
    }

    // Inline transactions are already server-confirmed; verify two-phase chunked writes explicitly.
    if (tokenWrite.storageMode === 'chunked') {
      options.onProgress?.('verifying');
      await verifyPublishedRouteReadable(resolvedShareToken, 'unlisted', cleanZineId);
    }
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
      livePath: visibility === 'public' ? `/z/${resolvedSlug}` : `/s/${resolvedShareToken}`,
      publicPath: visibility === 'public' ? `/z/${resolvedSlug}` : null,
      unlistedPath: `/s/${resolvedShareToken}`,
      shareToken: resolvedShareToken,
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
      record.routeKind === 'token' || record.visibility === 'unlisted' ? 'unlisted' : 'public';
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
        allowSearchIndexing: effectiveVisibility === 'public',
        searchKeywords:
          effectiveVisibility === 'public' && Array.isArray(record.searchKeywords)
            ? record.searchKeywords
            : [],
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
  rec: SharedPublicationRecord
): { zine: ZineMetadata; publishedAtMs: number } | null {
  if (
    rec.status !== 'published' ||
    rec.visibility !== 'public' ||
    rec.routeKind !== 'slug'
  ) {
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
      coverImageUrl: resolveZineCoverUrl(sourceZine) || rec.coverImageUrl || undefined,
      timestamp: rec.publishedAtMs || sourceZine.timestamp || Date.now(),
      visibility: 'public',
      isPublic: true,
    };
    (hydrated as any).__cloudSharedRouteKey = rec.routeKey;
    (hydrated as any).__searchKeywords =
      Array.isArray(rec.searchKeywords) && rec.searchKeywords.length > 0
        ? rec.searchKeywords
        : extractDiscoveryKeywords(hydrated, 12);
    if (parsedPayload.kind === 'chunked') {
      (hydrated as any).__chunkedCloudRouteKey = rec.routeKey || rec.slug;
    }
    return { zine: hydrated, publishedAtMs: rec.publishedAtMs || 0 };
  } catch {
    return null;
  }
}

function buildProsceniumPublicQuery(maxCount: number, withOrdering: boolean) {
  const capped = Math.max(1, Math.min(maxCount, 100));
  const col = collection(db, SHARED_PUBLICATIONS_COLLECTION);
  return withOrdering
    ? query(
        col,
        where('status', '==', 'published'),
        where('visibility', '==', 'public'),
        where('routeKind', '==', 'slug'),
        orderBy('publishedAtMs', 'desc'),
        limit(capped)
      )
    : query(
        col,
        where('status', '==', 'published'),
        where('visibility', '==', 'public'),
        where('routeKind', '==', 'slug'),
        limit(capped)
      );
}

/**
 * Fetches live Public editions pushed to the Proscenium stage across all users & devices.
 * Uses composite-indexed `publishedAtMs desc` ordering with automatic graceful fallback if
 * the composite index is still building.
 */
export async function fetchPublicProsceniumEditionsFromCloud(
  maxCount = 60
): Promise<ZineMetadata[]> {
  const hydrateSnapshot = (snap: { docs: Array<{ data: () => any }> }) => {
    const items: Array<{ zine: ZineMetadata; publishedAtMs: number }> = [];
    for (const d of snap.docs) {
      const hydrated = hydrateSharedPublicationSummary(d.data() as SharedPublicationRecord);
      if (hydrated) items.push(hydrated);
    }
    items.sort((a, b) => b.publishedAtMs - a.publishedAtMs);
    return items.map((item) => item.zine);
  };

  try {
    const snap = await getDocs(buildProsceniumPublicQuery(maxCount, true));
    return hydrateSnapshot(snap);
  } catch (err) {
    if (classifyFirestoreErrorCode(err) === 'failed-precondition') {
      try {
        const fallbackSnap = await getDocs(buildProsceniumPublicQuery(maxCount, false));
        return hydrateSnapshot(fallbackSnap);
      } catch (fallbackErr) {
        console.warn('[SharedPublications] Proscenium cloud fallback skipped:', fallbackErr);
        return [];
      }
    }
    console.warn('[SharedPublications] Proscenium cloud listing skipped:', err);
    return [];
  }
}

/**
 * Live Firestore subscription for Public Proscenium editions so new pushes, cover/plate updates,
 * and private takedowns propagate across open tabs and visitors in real time.
 * Falls back cleanly to unordered query if the composite index is still provisioning.
 */
export function subscribeToPublicProsceniumEditions(
  onData: (editions: ZineMetadata[]) => void,
  onError?: (error: Error) => void,
  maxCount = 60
): Unsubscribe {
  let activeUnsub: Unsubscribe | null = null;
  let disposed = false;

  const attach = (withOrdering: boolean) => {
    if (disposed) return;
    activeUnsub = onSnapshot(
      buildProsceniumPublicQuery(maxCount, withOrdering),
      (snap) => {
        const items: Array<{ zine: ZineMetadata; publishedAtMs: number }> = [];
        for (const d of snap.docs) {
          const hydrated = hydrateSharedPublicationSummary(d.data() as SharedPublicationRecord);
          if (hydrated) items.push(hydrated);
        }
        items.sort((a, b) => b.publishedAtMs - a.publishedAtMs);
        onData(items.map((item) => item.zine));
      },
      (err) => {
        if (withOrdering && classifyFirestoreErrorCode(err) === 'failed-precondition') {
          activeUnsub?.();
          attach(false);
          return;
        }
        console.warn('[SharedPublications] Live Proscenium listener error:', err);
        if (onError) {
          onError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    );
  };

  attach(true);

  return () => {
    disposed = true;
    activeUnsub?.();
  };
}

/**
 * Unlisted publications (`/s/{token}`) are strictly non-enumerable and excluded from
 * public discovery, Proscenium, search engines, and sitemaps.
 * Retained as a safe no-op export for backwards compatibility with any caller.
 */
export async function fetchSearchableUnlistedEditionsFromCloud(
  _maxCount = 60
): Promise<ZineMetadata[]> {
  return [];
}

/**
 * Unlisted publications (`/s/{token}`) are strictly non-enumerable.
 * Immediately delivers an empty array and returns a no-op unsubscribe.
 */
export function subscribeToSearchableUnlistedEditions(
  onData: (editions: ZineMetadata[]) => void,
  _onError?: (error: Error) => void,
  _maxCount = 60
): Unsubscribe {
  onData([]);
  return () => {};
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

/**
 * Resolves the canonical persistent username tied to the Firebase account so
 * published editions always carry the curator's current handle rather than stale draft metadata.
 */
export async function resolveCanonicalAccountHandle(
  ownerId: string,
  fallbackHandle?: string
): Promise<string> {
  try {
    const profile = await getUserProfile(ownerId);
    const fromProfile = normalizeStandHandle(String(profile?.handle || ''));
    if (fromProfile && fromProfile.length >= 3) {
      return fromProfile;
    }
  } catch {
    // Fall back to provided handle
  }

  const normalizedFallback = normalizeStandHandle(String(fallbackHandle || ''));
  if (normalizedFallback && normalizedFallback.length >= 2) {
    return normalizedFallback;
  }
  const cleanRaw = String(fallbackHandle || '').trim().replace(/^@+/, '').slice(0, 60);
  return cleanRaw || 'curator';
}

/**
 * Reconciles `authorHandle` across all owned `/shared_publications` documents so a
 * curator's persistent handle is reflected uniformly across Proscenium and their Public Stand.
 */
export async function syncOwnedPublicationHandles(
  ownerId: string,
  canonicalHandle: string
): Promise<{ updated: number; slugs: string[] }> {
  if (!db || !ownerId || !auth?.currentUser || auth.currentUser.uid !== ownerId) {
    return { updated: 0, slugs: [] };
  }
  const cleanHandle = normalizeStandHandle(canonicalHandle);
  if (!cleanHandle || cleanHandle.length < 3) {
    return { updated: 0, slugs: [] };
  }

  const slugs: string[] = [];
  let updated = 0;

  try {
    const snap = await getDocs(
      query(
        collection(db, SHARED_PUBLICATIONS_COLLECTION),
        where('ownerId', '==', ownerId),
        limit(200)
      )
    );

    for (const row of snap.docs) {
      const data = row.data() as Partial<SharedPublicationRecord>;
      const existingHandle = normalizeStandHandle(String(data.authorHandle || ''));
      if (data.slug) slugs.push(String(data.slug));
      if (existingHandle === cleanHandle && data.authorHandle === cleanHandle) {
        continue;
      }
      try {
        await updateDoc(doc(db, SHARED_PUBLICATIONS_COLLECTION, row.id), {
          authorHandle: cleanHandle,
          updatedAt: serverTimestamp(),
        });
        updated += 1;
      } catch (err) {
        console.warn('[SharedPublicationStore] Could not backfill authorHandle on', row.id, err);
      }
    }
  } catch (err) {
    console.warn('[SharedPublicationStore] syncOwnedPublicationHandles skipped:', err);
  }

  return { updated, slugs: Array.from(new Set(slugs)) };
}

function compactHandleForComparison(raw: string): string {
  return normalizeStandHandle(raw).replace(/[._-]/g, '');
}

/**
 * Fetches live public editions for a curator directly from Firestore `/shared_publications`,
 * matching both persistent `ownerId` and normalized handle variants.
 */
export async function listPublicEditionsForCurator(params: {
  ownerId?: string;
  handle?: string;
}): Promise<PublicStandEditionSummary[]> {
  if (!db) return [];
  const cleanHandle = normalizeStandHandle(params.handle || '');
  const compactTarget = compactHandleForComparison(cleanHandle);
  const ownerId = String(params.ownerId || '').trim();
  if (!cleanHandle && !ownerId) return [];

  const bySlug = new Map<string, PublicStandEditionSummary>();

  const collectRow = (docId: string, data: Partial<SharedPublicationRecord>) => {
    if (data.status !== 'published' || data.visibility !== 'public' || data.routeKind !== 'slug') {
      return;
    }
    const slug = String(data.routeKey || data.slug || docId).trim().toLowerCase();
    if (!slug || slug.startsWith('shr_')) return;

    const rowOwner = String(data.ownerId || '').trim();
    const rowHandle = normalizeStandHandle(String(data.authorHandle || ''));
    const compactRow = compactHandleForComparison(rowHandle);

    const matchesOwner = Boolean(ownerId && rowOwner && rowOwner === ownerId);
    const matchesHandle = Boolean(
      cleanHandle &&
        rowHandle &&
        (rowHandle === cleanHandle || (compactTarget.length >= 4 && compactRow === compactTarget))
    );
    if (!matchesOwner && !matchesHandle) return;

    const publishedAtMs = Number(data.publishedAtMs || Date.now());
    const cover = String(data.coverImageUrl || '').trim();
    if (!bySlug.has(slug)) {
      bySlug.set(slug, {
        id: String(data.zineId || slug),
        slug,
        title: String(data.title || 'Untitled Edition').trim(),
        subtitle: String(data.subtitle || '').trim(),
        issueNumber: `NO. ${String(bySlug.size + 1).padStart(2, '0')}`,
        publishedAt: new Date(
          Number.isFinite(publishedAtMs) && publishedAtMs > 0 ? publishedAtMs : Date.now()
        ).toISOString(),
        coverImageUrl: cover,
        plateCount: 6,
        specimenPlateUrls: cover ? [cover] : [],
        tags: Array.isArray(data.searchKeywords) ? data.searchKeywords.slice(0, 6) : [],
        editorsNote: String(data.subtitle || '').trim(),
        visibility: 'public',
      });
    }
  };

  try {
    // If signed in as this curator, query owned documents directly first (zero miss even with handle drift)
    if (ownerId && auth?.currentUser && auth.currentUser.uid === ownerId) {
      const ownedSnap = await getDocs(
        query(
          collection(db, SHARED_PUBLICATIONS_COLLECTION),
          where('ownerId', '==', ownerId),
          limit(200)
        )
      );
      ownedSnap.forEach((row) => collectRow(row.id, row.data() as Partial<SharedPublicationRecord>));
    }

    // Also query publicly listable Proscenium slug records
    const publicSnap = await getDocs(
      query(
        collection(db, SHARED_PUBLICATIONS_COLLECTION),
        where('status', '==', 'published'),
        where('visibility', '==', 'public'),
        where('routeKind', '==', 'slug'),
        limit(200)
      )
    );
    publicSnap.forEach((row) => collectRow(row.id, row.data() as Partial<SharedPublicationRecord>));
  } catch (err) {
    console.warn('[SharedPublicationStore] listPublicEditionsForCurator fallback:', err);
  }

  return Array.from(bySlug.values())
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
    .map((ed, idx) => ({
      ...ed,
      issueNumber: `NO. ${String(idx + 1).padStart(2, '0')}`,
    }));
}

/**
 * Allows an authenticated admin curator (permitted by firestore.rules `isAdmin()`)
 * to unpublish/revoke any live public `/shared_publications/{routeKey}` record
 * without deleting the author's private draft archive.
 */
export async function revokeSharedPublicationAsAdmin(
  zine: ZineMetadata
): Promise<{ revokedCount: number; routeKeys: string[] }> {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.isAnonymous) {
    throw new Error('Administrator sign-in is required to unpublish public editions.');
  }

  const candidateKeys = new Set<string>();
  const chunkedKey = (zine as { __chunkedCloudRouteKey?: unknown })?.__chunkedCloudRouteKey;
  if (typeof chunkedKey === 'string' && chunkedKey.trim()) {
    candidateKeys.add(chunkedKey.trim());
  }
  if (typeof zine.slug === 'string' && zine.slug.trim()) {
    candidateKeys.add(zine.slug.trim());
  }

  if (zine.id) {
    try {
      const snap = await getDocs(
        query(
          collection(db, SHARED_PUBLICATIONS_COLLECTION),
          where('zineId', '==', zine.id),
          limit(20)
        )
      );
      snap.forEach((row) => candidateKeys.add(row.id));
    } catch {
      // Fall back to direct routeKey checks below if query is unavailable.
    }
  }

  let revokedCount = 0;
  const revokedKeys: string[] = [];

  for (const routeKey of candidateKeys) {
    const ref = doc(db, SHARED_PUBLICATIONS_COLLECTION, routeKey);
    let snap;
    try {
      snap = await getDoc(ref);
    } catch {
      continue;
    }
    if (!snap.exists()) continue;
    const data = snap.data() as Partial<SharedPublicationRecord>;
    if (zine.id && data.zineId && data.zineId !== zine.id) {
      continue;
    }
    if (data.status === 'revoked' && data.visibility === 'private' && !data.allowSearchIndexing) {
      revokedKeys.push(routeKey);
      revokedCount += 1;
      continue;
    }
    await updateDoc(ref, {
      visibility: 'private',
      status: 'revoked',
      allowEmbed: false,
      allowSearchIndexing: false,
      searchKeywords: [],
      version: Math.max(1, (Number(data.version) || 1) + 1),
      updatedAt: serverTimestamp(),
    });
    revokedKeys.push(routeKey);
    revokedCount += 1;
  }

  return { revokedCount, routeKeys: revokedKeys };
}



import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from './firebase';
import { buildZineSlug } from './localArchive';
import { projectPublicAperture } from '../utils/publicAperture';
import type { PublicationVisibility, ZineMetadata } from '../types';

export const SHARED_PUBLICATIONS_COLLECTION = 'shared_publications';
const STABLE_TOKENS_STORAGE_KEY = 'mimi_stable_share_tokens_v1';
const MAX_PAYLOAD_JSON_CHARS = 600_000;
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

function stripUnsafeDataUrlsForPayload(projected: ZineMetadata, stripAllDataUrls: boolean): ZineMetadata {
  const cloned = JSON.parse(JSON.stringify(projected)) as ZineMetadata;
  const maxInlineLen = stripAllDataUrls ? 0 : 48_000;

  const cleanUrl = (val: unknown): string | undefined => {
    if (typeof val !== 'string') return undefined;
    const trimmed = val.trim();
    if (!trimmed) return undefined;
    if (trimmed.startsWith('blob:') || /^javascript:/i.test(trimmed)) return undefined;
    if (trimmed.startsWith('data:') && trimmed.length > maxInlineLen) return undefined;
    return trimmed;
  };

  if (cloned.coverImageUrl) {
    cloned.coverImageUrl = cleanUrl(cloned.coverImageUrl) || undefined;
  }
  if (cloned.content) {
    if (cloned.content.coverMediaUrl) {
      cloned.content.coverMediaUrl = cleanUrl(cloned.content.coverMediaUrl);
    }
    if (cloned.content.soundtrackUrl) {
      cloned.content.soundtrackUrl = cleanUrl(cloned.content.soundtrackUrl);
    }
    delete (cloned.content as any).editorialBaton;
    delete (cloned.content as any).usedContextReceipt;
    if (Array.isArray(cloned.content.pages)) {
      cloned.content.pages = cloned.content.pages.map((page: any) => {
        const nextPage = { ...page };
        if (nextPage.originalMediaUrl) {
          const cleaned = cleanUrl(nextPage.originalMediaUrl);
          if (cleaned) nextPage.originalMediaUrl = cleaned;
          else delete nextPage.originalMediaUrl;
        }
        if (nextPage.imageUrl) {
          const cleaned = cleanUrl(nextPage.imageUrl);
          if (cleaned) nextPage.imageUrl = cleaned;
          else delete nextPage.imageUrl;
        }
        if (nextPage.customLayout && Array.isArray(nextPage.customLayout.elements)) {
          nextPage.customLayout = {
            ...nextPage.customLayout,
            elements: nextPage.customLayout.elements.map((el: any) => {
              if (el && typeof el.src === 'string' && el.src.startsWith('data:') && el.src.length > maxInlineLen) {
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

function serializeBoundedProjection(projected: ZineMetadata): { zine: ZineMetadata; payloadJson: string } {
  let candidate = scrubCelestialPiiMarkersFromObject(
    stripUnsafeDataUrlsForPayload(projected, false)
  ) as ZineMetadata;
  let json = JSON.stringify(candidate);

  if (json.length > MAX_PAYLOAD_JSON_CHARS) {
    candidate = scrubCelestialPiiMarkersFromObject(
      stripUnsafeDataUrlsForPayload(projected, true)
    ) as ZineMetadata;
    json = JSON.stringify(candidate);
  }

  if (json.length > MAX_PAYLOAD_JSON_CHARS && candidate.content) {
    // Strip heavy optional layout metadata if still oversized
    const trimmedContent = { ...candidate.content } as any;
    delete trimmedContent.coverComposite;
    delete trimmedContent.researchIntelligence;
    if (Array.isArray(trimmedContent.pages)) {
      trimmedContent.pages = trimmedContent.pages.map((p: any) => {
        const { customLayout: _cl, ...rest } = p;
        return rest;
      });
    }
    candidate = { ...candidate, content: trimmedContent };
    json = JSON.stringify(candidate);
  }

  if (json.length > MAX_PAYLOAD_JSON_CHARS) {
    throw new Error('This edition exceeds the 600 KB cloud publication payload limit.');
  }

  return { zine: candidate, payloadJson: json };
}

function sanitizeIdForFirestore(raw: string): string {
  return String(raw || '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .slice(0, 128) || 'zine_01';
}

async function upsertRouteDoc(
  routeKey: string,
  routeKind: 'slug' | 'token',
  payload: Omit<SharedPublicationRecord, 'routeKey' | 'routeKind' | 'version' | 'createdAt' | 'updatedAt'>,
  ownerId: string
): Promise<{ version: number; conflict: boolean }> {
  const ref = doc(db, SHARED_PUBLICATIONS_COLLECTION, routeKey);
  let existingData: SharedPublicationRecord | null = null;
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      existingData = snap.data() as SharedPublicationRecord;
    }
  } catch {
    // If doc is private and owned by another user, getDoc throws permission-denied.
    return { version: 0, conflict: true };
  }

  if (existingData && existingData.ownerId !== ownerId) {
    return { version: 0, conflict: true };
  }

  if (existingData) {
    const nextVersion = Math.max(1, (existingData.version || 1) + 1);
    await updateDoc(ref, {
      authorHandle: payload.authorHandle,
      slug: payload.slug,
      visibility: payload.visibility,
      status: payload.status,
      title: payload.title,
      subtitle: payload.subtitle,
      tone: payload.tone,
      coverImageUrl: payload.coverImageUrl,
      allowComments: payload.allowComments,
      allowDownloadPdf: payload.allowDownloadPdf,
      allowEmbed: payload.allowEmbed,
      version: nextVersion,
      payloadJson: payload.payloadJson,
      publishedAtMs: payload.publishedAtMs,
      updatedAt: serverTimestamp(),
    });
    return { version: nextVersion, conflict: false };
  }

  await setDoc(ref, {
    routeKey,
    routeKind,
    ...payload,
    version: 1,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return { version: 1, conflict: false };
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
        publishedAt: publishedAtIso,
        livePath: null,
        publicPath: null,
        unlistedPath: null,
        cloudBacked: true,
      },
    };
  }

  let resolvedSlug = initialSlug;
  const authorHandle = String(zine.userHandle || currentUser.displayName || 'curator')
    .trim()
    .slice(0, 60) || 'curator';
  const rawCover =
    zine.coverImageUrl ||
    zine.content?.coverMediaUrl ||
    zine.content?.pages?.find((p: any) => p?.originalMediaUrl && !String(p.originalMediaUrl).startsWith('data:'))
      ?.originalMediaUrl ||
    '';
  const safeCoverUrl = sanitizeCoverUrlForCloud(rawCover);

  const buildPayloadForSlug = (slugToUse: string) => {
    const projected = projectPublicAperture(
      { ...zine, slug: slugToUse, visibility, isPublic: visibility === 'public' },
      { visibility }
    ).zine;
    const { zine: boundedZine, payloadJson } = serializeBoundedProjection(projected);
    const baseRecord: Omit<
      SharedPublicationRecord,
      'routeKey' | 'routeKind' | 'version' | 'createdAt' | 'updatedAt'
    > = {
      zineId: cleanZineId,
      ownerId,
      authorHandle,
      slug: slugToUse,
      visibility,
      status: 'published',
      title: String(boundedZine.title || zine.title || 'Untitled Edition').trim().slice(0, 200) || 'Untitled Edition',
      subtitle: String(boundedZine.subtitle || zine.subtitle || '').trim().slice(0, 240),
      tone: String(boundedZine.tone || zine.tone || 'Academic').trim().slice(0, 60) || 'Academic',
      coverImageUrl: safeCoverUrl,
      allowComments,
      allowDownloadPdf,
      allowEmbed,
      payloadJson,
      publishedAtMs: nowMs,
    };
    return { boundedZine, baseRecord };
  };

  let version = 1;
  let finalProjectedZine: ZineMetadata;

  if (visibility === 'public') {
    // 1. Write public slug route (handling cross-user slug collisions deterministically)
    let { boundedZine, baseRecord } = buildPayloadForSlug(resolvedSlug);
    let slugWrite = await upsertRouteDoc(resolvedSlug, 'slug', baseRecord, ownerId);
    if (slugWrite.conflict) {
      const disambiguated = normalizeSharedSlug(
        `${resolvedSlug}-${cleanZineId.slice(-5).toLowerCase()}`,
        cleanZineId
      );
      resolvedSlug = disambiguated;
      ({ boundedZine, baseRecord } = buildPayloadForSlug(resolvedSlug));
      slugWrite = await upsertRouteDoc(resolvedSlug, 'slug', baseRecord, ownerId);
      if (slugWrite.conflict) {
        throw new Error('This publication URL slug is already claimed by another curator.');
      }
    }
    version = slugWrite.version;
    finalProjectedZine = boundedZine;

    // 2. ALSO keep the unlisted /s/{shareToken} route active so any previously shared unlisted links stay alive!
    await upsertRouteDoc(shareToken, 'token', baseRecord, ownerId);

    // 3. Mirror public visibility onto legacy zines/{id} if owned so comments & legacy Proscenium queries stay synced
    await syncLegacyZinePublicFlag(zine.id, ownerId, true, safeCoverUrl);
  } else {
    // visibility === 'unlisted'
    const { boundedZine, baseRecord } = buildPayloadForSlug(resolvedSlug);
    const tokenWrite = await upsertRouteDoc(shareToken, 'token', baseRecord, ownerId);
    if (tokenWrite.conflict) {
      // Regenerate fresh token on astronomically unlikely collision
      const retryToken = getOrCreateStableShareToken(zine.id, undefined, true);
      const retryWrite = await upsertRouteDoc(retryToken, 'token', baseRecord, ownerId);
      if (retryWrite.conflict) {
        throw new Error('Could not allocate an unlisted share link. Please try again.');
      }
      version = retryWrite.version;
    } else {
      version = tokenWrite.version;
    }
    finalProjectedZine = boundedZine;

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
      publishedAt: publishedAtIso,
      livePath: visibility === 'public' ? `/z/${resolvedSlug}` : `/s/${shareToken}`,
      publicPath: visibility === 'public' ? `/z/${resolvedSlug}` : null,
      unlistedPath: `/s/${shareToken}`,
      shareToken,
      cloudBacked: true,
    },
  };
}

/**
 * Fetches a single public slug (`/z/{slug}`) or unlisted capability token (`/s/{shareToken}`)
 * directly from Firestore `/shared_publications/{routeKey}`. Works anonymously across devices.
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

    const parsedZine = JSON.parse(record.payloadJson) as ZineMetadata;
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

/**
 * Fetches live Public editions pushed to the Proscenium stage across all users & devices.
 * Unlisted token records are strictly excluded by both query and Firestore Security Rules.
 */
export async function fetchPublicProsceniumEditionsFromCloud(
  maxCount = 36
): Promise<ZineMetadata[]> {
  try {
    const q = query(
      collection(db, SHARED_PUBLICATIONS_COLLECTION),
      where('status', '==', 'published'),
      where('visibility', '==', 'public'),
      where('routeKind', '==', 'slug'),
      limit(Math.max(1, Math.min(maxCount, 60)))
    );
    const snap = await getDocs(q);
    const items: Array<{ zine: ZineMetadata; publishedAtMs: number }> = [];

    for (const d of snap.docs) {
      const rec = d.data() as SharedPublicationRecord;
      if (rec.status !== 'published' || rec.visibility !== 'public' || rec.routeKind !== 'slug') {
        continue;
      }
      try {
        const parsed = JSON.parse(rec.payloadJson) as ZineMetadata;
        const hydrated: ZineMetadata = {
          ...parsed,
          id: parsed.id || rec.zineId,
          slug: rec.slug,
          userId: rec.ownerId || parsed.userId || 'public_edition',
          userHandle: rec.authorHandle || parsed.userHandle || 'curator',
          title: rec.title || parsed.title || 'Untitled Edition',
          subtitle: rec.subtitle || parsed.subtitle || undefined,
          tone: (rec.tone || parsed.tone || 'Academic') as any,
          coverImageUrl: parsed.coverImageUrl || rec.coverImageUrl || undefined,
          timestamp: rec.publishedAtMs || parsed.timestamp || Date.now(),
          visibility: 'public',
          isPublic: true,
        };
        items.push({ zine: hydrated, publishedAtMs: rec.publishedAtMs || 0 });
      } catch {
        // Skip malformed legacy payload
      }
    }

    items.sort((a, b) => b.publishedAtMs - a.publishedAtMs);
    return items.map((item) => item.zine);
  } catch (err) {
    console.warn('[SharedPublications] Proscenium cloud listing skipped:', err);
    return [];
  }
}

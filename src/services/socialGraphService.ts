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
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, isCloudUser, OperationType } from './firebase';
import type { DigestItem, FriendDigest, FriendRequest, FriendUser } from './friendSystem';
import type { ZineMetadata } from '../types';
import { normalizeUsername, validateUsername } from '../utils/usernameValidation';

// ============================================================================
// TYPES & INTERFACES (Strictly synced with firebase-blueprint.json)
// ============================================================================

export interface PublicCuratorProfile {
  uid: string;
  handle: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
  paletteName: string;
  discoverable: boolean;
  publicZineCount: number;
  featuredZineTitle: string;
  featuredZineCoverUrl: string;
  createdAtMs: number;
  updatedAtMs: number;
  source?: 'firestore' | 'community_zines';
  zines?: ZineMetadata[];
}

export interface CuratorFollow {
  followerUid: string;
  targetUid: string;
  targetHandle: string;
  targetDisplayName: string;
  targetAvatarUrl: string;
  createdAtMs: number;
}

export interface BlockedCuratorRecord {
  blockerUid: string;
  blockedUid: string;
  blockedHandle: string;
  createdAtMs: number;
}

export interface DirectShareRecord {
  id: string;
  senderUid: string;
  senderHandle: string;
  senderDisplayName: string;
  senderAvatarUrl: string;
  recipientUid: string;
  recipientHandle: string;
  targetKind: 'zine' | 'digest';
  targetId: string;
  title: string;
  summary: string;
  coverUrl: string;
  shareUrl: string;
  audience: 'clique' | 'maison' | 'proscenium';
  note: string;
  read: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface HandleLookupResult {
  found: boolean;
  uid?: string;
  handle: string;
  displayName?: string;
  bio?: string;
  avatarUrl?: string;
  publicZineCount?: number;
  discoverable?: boolean;
  source: 'firestore' | 'community_zines' | 'not_found';
  error?: string;
}

// ============================================================================
// PURE DETERMINISTIC HELPERS (Unit-tested & synced with firestore.rules)
// ============================================================================

export function sanitizeSocialId(raw: string): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
  return cleaned || `id_${Date.now()}`;
}

export function buildFriendshipPairId(uidA: string, uidB: string): string {
  const a = sanitizeSocialId(uidA);
  const b = sanitizeSocialId(uidB);
  return a < b ? `${a}__${b}` : `${b}__${a}`;
}

export function normalizeHandleForLookup(raw: string): string {
  return normalizeUsername(String(raw || '').trim().replace(/^@+/, ''));
}

export function isValidBlueprintHandle(handle: string): boolean {
  return (
    typeof handle === 'string' &&
    handle.length >= 3 &&
    handle.length <= 30 &&
    /^[a-z][a-z0-9._-]{1,28}[a-z0-9]$/.test(handle) &&
    !/[._-]{2}/.test(handle)
  );
}

function clampString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function timestampToMs(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val && typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  if (val && typeof (val as { seconds?: number }).seconds === 'number') {
    return (val as { seconds: number }).seconds * 1000;
  }
  return Date.now();
}

export function isCloudSocialReady(uid?: string | null): boolean {
  return isCloudUser(uid);
}

/**
 * Merges Firestore `/public_curators` profiles with public community zine collections so
 * authenticated users can discover every real curator and follow their zine collection.
 */
export function buildDiscoverableCuratorCollections(params: {
  cloudCurators: PublicCuratorProfile[];
  communityZines: ZineMetadata[];
  viewerUid: string;
  blockedUids: ReadonlySet<string>;
}): PublicCuratorProfile[] {
  const { cloudCurators, communityZines, viewerUid, blockedUids } = params;
  const byUid = new Map<string, PublicCuratorProfile>();
  const uidByHandle = new Map<string, string>();

  // 1. Seed with real Firestore `/public_curators` profiles
  for (const curator of cloudCurators) {
    if (!curator.uid || curator.uid === viewerUid || blockedUids.has(curator.uid)) continue;
    if (!curator.discoverable) continue;
    byUid.set(curator.uid, { ...curator, zines: [] });
    if (curator.handle) {
      uidByHandle.set(normalizeHandleForLookup(curator.handle), curator.uid);
    }
  }

  // 2. Attach real public zines to their curator collection (excluding foundational house anthologies)
  for (const zine of communityZines) {
    if (!zine?.id) continue;
    if (zine.edition === 'foundational' || zine.edition === 'staple') continue;
    if (zine.isPublic === false || zine.visibility === 'private') continue;

    const normHandle = normalizeHandleForLookup(zine.userHandle || '');
    const rawUid = zine.userId?.trim() || (normHandle ? uidByHandle.get(normHandle) : '') || '';
    if (!rawUid || rawUid === viewerUid || blockedUids.has(rawUid)) continue;
    if (rawUid === 'system' || rawUid === 'mimi_foundational') continue;

    const existing = byUid.get(rawUid);
    const cover =
      zine.coverImageUrl ||
      zine.content?.coverMediaUrl ||
      zine.content?.pages?.[0]?.originalMediaUrl ||
      '';

    if (existing) {
      const zines = existing.zines || [];
      if (!zines.some((z) => z.id === zine.id)) {
        zines.push(zine);
      }
      existing.zines = zines;
      existing.publicZineCount = Math.max(existing.publicZineCount, zines.length);
      if (!existing.featuredZineTitle && zine.title) {
        existing.featuredZineTitle = zine.title.slice(0, 180);
      }
      if (!existing.featuredZineCoverUrl && cover) {
        existing.featuredZineCoverUrl = cover.slice(0, 2000);
      }
    } else if (normHandle) {
      byUid.set(rawUid, {
        uid: rawUid,
        handle: normHandle,
        displayName: zine.authorCredit?.trim() || `@${normHandle}`,
        bio: zine.abstract?.trim()?.slice(0, 200) || 'Independent curator publishing public zine editions.',
        avatarUrl: '',
        paletteName: zine.tone || 'Editorial',
        discoverable: true,
        publicZineCount: 1,
        featuredZineTitle: (zine.title || '').slice(0, 180),
        featuredZineCoverUrl: cover.slice(0, 2000),
        createdAtMs: zine.timestamp || Date.now(),
        updatedAtMs: zine.timestamp || Date.now(),
        source: 'community_zines',
        zines: [zine],
      });
      uidByHandle.set(normHandle, rawUid);
    }
  }

  return Array.from(byUid.values()).sort((a, b) => {
    if (b.publicZineCount !== a.publicZineCount) return b.publicZineCount - a.publicZineCount;
    return b.updatedAtMs - a.updatedAtMs;
  });
}

// ============================================================================
// LOCAL CACHE FALLBACK FOR FOLLOWS (Guest / Preview continuity only)
// ============================================================================

const LOCAL_FOLLOWS_KEY = 'mimi_curator_follows_v2';

export function getLocalFollows(uid: string): CuratorFollow[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(`${LOCAL_FOLLOWS_KEY}_${uid}`);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveLocalFollows(uid: string, follows: CuratorFollow[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(`${LOCAL_FOLLOWS_KEY}_${uid}`, JSON.stringify(follows));
  } catch {}
}

// ============================================================================
// 1. PUBLIC CURATOR PROFILE SYNC & REAL @HANDLE LOOKUP
// ============================================================================

export async function syncMyPublicCuratorProfile(params: {
  uid: string;
  handle: string;
  displayName?: string;
  bio?: string;
  avatarUrl?: string;
  paletteName?: string;
  discoverable?: boolean;
  publicZineCount?: number;
  featuredZineTitle?: string;
  featuredZineCoverUrl?: string;
}): Promise<boolean> {
  if (!isCloudSocialReady(params.uid)) return false;

  const cleanUid = sanitizeSocialId(params.uid);
  const normHandle = normalizeHandleForLookup(params.handle);
  if (!isValidBlueprintHandle(normHandle)) return false;

  const docPath = `public_curators/${cleanUid}`;
  const ref = doc(db, 'public_curators', cleanUid);

  try {
    const snap = await getDoc(ref);
    const existingData = snap.exists() ? snap.data() : null;

    const payload = {
      uid: cleanUid,
      handle: normHandle,
      displayName: clampString(params.displayName || `@${normHandle}`, 80) || `@${normHandle}`,
      bio: clampString(params.bio ?? existingData?.bio ?? '', 280),
      avatarUrl: clampString(params.avatarUrl ?? existingData?.avatarUrl ?? '', 2000),
      paletteName: clampString(params.paletteName ?? existingData?.paletteName ?? '', 80),
      discoverable:
        typeof params.discoverable === 'boolean'
          ? params.discoverable
          : typeof existingData?.discoverable === 'boolean'
          ? existingData.discoverable
          : true,
      publicZineCount: Math.max(
        0,
        Math.min(10000, Math.floor(params.publicZineCount ?? existingData?.publicZineCount ?? 0))
      ),
      featuredZineTitle: clampString(
        params.featuredZineTitle ?? existingData?.featuredZineTitle ?? '',
        180
      ),
      featuredZineCoverUrl: clampString(
        params.featuredZineCoverUrl ?? existingData?.featuredZineCoverUrl ?? '',
        2000
      ),
      createdAt: existingData?.createdAt ?? serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (snap.exists()) {
      await updateDoc(ref, {
        handle: payload.handle,
        displayName: payload.displayName,
        bio: payload.bio,
        avatarUrl: payload.avatarUrl,
        paletteName: payload.paletteName,
        discoverable: payload.discoverable,
        publicZineCount: payload.publicZineCount,
        featuredZineTitle: payload.featuredZineTitle,
        featuredZineCoverUrl: payload.featuredZineCoverUrl,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, payload);
    }
    return true;
  } catch (error) {
    console.warn(`[SocialGraph] syncMyPublicCuratorProfile(${docPath}) deferred:`, error);
    return false;
  }
}

export async function lookupCuratorByHandle(
  rawHandle: string,
  communityZines: ZineMetadata[] = []
): Promise<HandleLookupResult> {
  const norm = normalizeHandleForLookup(rawHandle);
  const validation = validateUsername(norm, { allowFounderReserved: true });
  if (!validation.valid) {
    return {
      found: false,
      handle: norm,
      source: 'not_found',
      error: validation.error || 'Enter a valid curator @handle (3–30 characters).',
    };
  }

  // 1. Live Firestore lookup via `/usernames/{handle}` (get allowed for any signed-in user)
  if (auth.currentUser) {
    const usernamePath = `usernames/${validation.normalized}`;
    try {
      const usernameSnap = await getDoc(doc(db, 'usernames', validation.normalized));
      if (usernameSnap.exists()) {
        const claimedUid = String(usernameSnap.data()?.uid || '').trim();
        if (claimedUid) {
          let displayName = `@${validation.normalized}`;
          let bio = '';
          let avatarUrl = '';
          let publicZineCount = 0;
          let discoverable = true;

          try {
            const curatorSnap = await getDoc(doc(db, 'public_curators', claimedUid));
            if (curatorSnap.exists()) {
              const c = curatorSnap.data();
              displayName = clampString(c.displayName, 80) || displayName;
              bio = clampString(c.bio, 280);
              avatarUrl = clampString(c.avatarUrl, 2000);
              publicZineCount = typeof c.publicZineCount === 'number' ? c.publicZineCount : 0;
              discoverable = Boolean(c.discoverable);
            }
          } catch {
            // Curator may have set discoverable: false; UID is still valid from /usernames
            discoverable = false;
          }

          return {
            found: true,
            uid: claimedUid,
            handle: validation.normalized,
            displayName,
            bio,
            avatarUrl,
            publicZineCount,
            discoverable,
            source: 'firestore',
          };
        }
      }
    } catch (error) {
      if (error instanceof Error && /permission|insufficient/i.test(error.message)) {
        handleFirestoreError(error, OperationType.GET, usernamePath);
      }
    }
  }

  // 2. Fallback check against loaded public community zines (read-only discovery)
  const matchingZines = communityZines.filter(
    (z) =>
      z.isPublic !== false &&
      normalizeHandleForLookup(z.userHandle || '') === validation.normalized &&
      z.userId &&
      !z.userId.startsWith('ghost_')
  );
  if (matchingZines.length > 0) {
    const first = matchingZines[0];
    return {
      found: true,
      uid: first.userId,
      handle: validation.normalized,
      displayName: first.authorCredit || `@${validation.normalized}`,
      publicZineCount: matchingZines.length,
      discoverable: true,
      source: 'community_zines',
    };
  }

  return {
    found: false,
    handle: validation.normalized,
    source: 'not_found',
    error: `No registered Mimi curator found for @${validation.normalized}.`,
  };
}

export function subscribeToDiscoverableCurators(
  onUpdate: (curators: PublicCuratorProfile[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  if (!auth.currentUser) {
    onUpdate([]);
    return () => {};
  }

  const path = 'public_curators';
  const q = query(collection(db, path), where('discoverable', '==', true), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list: PublicCuratorProfile[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          uid: String(data.uid || d.id),
          handle: String(data.handle || ''),
          displayName: String(data.displayName || `@${data.handle || 'curator'}`),
          bio: String(data.bio || ''),
          avatarUrl: String(data.avatarUrl || ''),
          paletteName: String(data.paletteName || ''),
          discoverable: Boolean(data.discoverable),
          publicZineCount: typeof data.publicZineCount === 'number' ? data.publicZineCount : 0,
          featuredZineTitle: String(data.featuredZineTitle || ''),
          featuredZineCoverUrl: String(data.featuredZineCoverUrl || ''),
          createdAtMs: timestampToMs(data.createdAt),
          updatedAtMs: timestampToMs(data.updatedAt),
          source: 'firestore',
        };
      });
      onUpdate(list);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Logged via handleFirestoreError; avoid crashing React render tree
      }
    }
  );
}

// ============================================================================
// 2. COLLECTION FOLLOWS (/users/{uid}/follows/{targetUid})
// ============================================================================

export function subscribeToMyFollows(
  uid: string,
  onUpdate: (follows: CuratorFollow[]) => void
): Unsubscribe {
  if (!isCloudSocialReady(uid)) {
    onUpdate(getLocalFollows(uid));
    return () => {};
  }

  const cleanUid = sanitizeSocialId(uid);
  const path = `users/${cleanUid}/follows`;
  const q = query(collection(db, path), where('followerUid', '==', cleanUid), limit(200));

  return onSnapshot(
    q,
    (snap) => {
      const list: CuratorFollow[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          followerUid: String(data.followerUid || cleanUid),
          targetUid: String(data.targetUid || d.id),
          targetHandle: String(data.targetHandle || ''),
          targetDisplayName: String(data.targetDisplayName || `@${data.targetHandle || 'curator'}`),
          targetAvatarUrl: String(data.targetAvatarUrl || ''),
          createdAtMs: timestampToMs(data.createdAt),
        };
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      saveLocalFollows(cleanUid, list);
      onUpdate(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {}
    }
  );
}

export async function followCuratorCollection(
  uid: string,
  target: {
    uid: string;
    handle: string;
    displayName: string;
    avatarUrl?: string;
  }
): Promise<CuratorFollow> {
  const cleanUid = sanitizeSocialId(uid);
  const cleanTargetUid = sanitizeSocialId(target.uid);
  if (cleanUid === cleanTargetUid) {
    throw new Error('You cannot follow your own collection.');
  }

  const record: CuratorFollow = {
    followerUid: cleanUid,
    targetUid: cleanTargetUid,
    targetHandle: clampString(normalizeHandleForLookup(target.handle) || target.handle, 40) || 'curator',
    targetDisplayName: clampString(target.displayName || `@${target.handle}`, 80) || 'Curator',
    targetAvatarUrl: clampString(target.avatarUrl || '', 2000),
    createdAtMs: Date.now(),
  };

  if (!isCloudSocialReady(uid)) {
    const current = getLocalFollows(uid);
    const updated = [record, ...current.filter((f) => f.targetUid !== cleanTargetUid)];
    saveLocalFollows(uid, updated);
    return record;
  }

  const path = `users/${cleanUid}/follows/${cleanTargetUid}`;
  try {
    await setDoc(doc(db, 'users', cleanUid, 'follows', cleanTargetUid), {
      followerUid: record.followerUid,
      targetUid: record.targetUid,
      targetHandle: record.targetHandle,
      targetDisplayName: record.targetDisplayName,
      targetAvatarUrl: record.targetAvatarUrl,
      createdAt: serverTimestamp(),
    });
    return record;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function unfollowCuratorCollection(uid: string, targetUid: string): Promise<void> {
  const cleanUid = sanitizeSocialId(uid);
  const cleanTargetUid = sanitizeSocialId(targetUid);

  if (!isCloudSocialReady(uid)) {
    const updated = getLocalFollows(uid).filter((f) => f.targetUid !== cleanTargetUid);
    saveLocalFollows(uid, updated);
    return;
  }

  const path = `users/${cleanUid}/follows/${cleanTargetUid}`;
  try {
    await deleteDoc(doc(db, 'users', cleanUid, 'follows', cleanTargetUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// 3. PERSISTENT FRIEND REQUESTS, MUTUAL FRIENDSHIPS & BLOCKING
// ============================================================================

export function subscribeToMyFriendships(
  uid: string,
  onUpdate: (friends: FriendUser[]) => void
): Unsubscribe {
  if (!isCloudSocialReady(uid)) {
    return () => {};
  }

  const cleanUid = sanitizeSocialId(uid);
  const path = 'friendships_v2';
  const q = query(
    collection(db, path),
    where('participants', 'array-contains', cleanUid),
    limit(200)
  );

  return onSnapshot(
    q,
    (snap) => {
      const list: FriendUser[] = snap.docs.map((d) => {
        const data = d.data();
        const isA = data.userA === cleanUid;
        return {
          uid: String(isA ? data.userB : data.userA),
          handle: String(isA ? data.handleB : data.handleA),
          displayName: String(isA ? data.displayNameB : data.displayNameA),
          avatarUrl: String((isA ? data.avatarUrlB : data.avatarUrlA) || '') || undefined,
          joinedDate: new Date(timestampToMs(data.createdAt)).toLocaleDateString(),
        };
      });
      onUpdate(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {}
    }
  );
}

export function subscribeToMyFriendRequests(
  uid: string,
  onUpdate: (requests: FriendRequest[]) => void
): Unsubscribe {
  if (!isCloudSocialReady(uid)) {
    return () => {};
  }

  const cleanUid = sanitizeSocialId(uid);
  const path = 'friend_requests_v2';
  const incomingMap = new Map<string, FriendRequest>();
  const outgoingMap = new Map<string, FriendRequest>();

  const emitMerged = () => {
    const merged = new Map<string, FriendRequest>();
    incomingMap.forEach((v, k) => merged.set(k, v));
    outgoingMap.forEach((v, k) => merged.set(k, v));
    const sorted = Array.from(merged.values()).sort((a, b) => b.createdAt - a.createdAt);
    onUpdate(sorted);
  };

  const mapDoc = (id: string, data: Record<string, any>): FriendRequest => ({
    id,
    fromUid: String(data.fromUid || ''),
    fromHandle: String(data.fromHandle || ''),
    fromDisplayName: String(data.fromDisplayName || `@${data.fromHandle || 'curator'}`),
    fromAvatarUrl: String(data.fromAvatarUrl || '') || undefined,
    toUid: String(data.toUid || ''),
    toHandle: String(data.toHandle || ''),
    status: (data.status === 'accepted' || data.status === 'declined' ? data.status : 'pending') as
      | 'pending'
      | 'accepted'
      | 'declined',
    createdAt: timestampToMs(data.createdAt),
  });

  const unsubIn = onSnapshot(
    query(collection(db, path), where('toUid', '==', cleanUid), limit(100)),
    (snap) => {
      incomingMap.clear();
      snap.docs.forEach((d) => {
        const data = d.data();
        if (data.status !== 'cancelled') {
          incomingMap.set(d.id, mapDoc(d.id, data));
        }
      });
      emitMerged();
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {}
    }
  );

  const unsubOut = onSnapshot(
    query(collection(db, path), where('fromUid', '==', cleanUid), limit(100)),
    (snap) => {
      outgoingMap.clear();
      snap.docs.forEach((d) => {
        const data = d.data();
        if (data.status !== 'cancelled') {
          outgoingMap.set(d.id, mapDoc(d.id, data));
        }
      });
      emitMerged();
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {}
    }
  );

  return () => {
    unsubIn();
    unsubOut();
  };
}

export function subscribeToMyBlocks(
  uid: string,
  onUpdate: (blocks: BlockedCuratorRecord[]) => void
): Unsubscribe {
  if (!isCloudSocialReady(uid)) {
    return () => {};
  }

  const cleanUid = sanitizeSocialId(uid);
  const path = `users/${cleanUid}/blocks`;
  const q = query(collection(db, path), where('blockerUid', '==', cleanUid), limit(200));

  return onSnapshot(
    q,
    (snap) => {
      const list: BlockedCuratorRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          blockerUid: String(data.blockerUid || cleanUid),
          blockedUid: String(data.blockedUid || d.id),
          blockedHandle: String(data.blockedHandle || ''),
          createdAtMs: timestampToMs(data.createdAt),
        };
      });
      onUpdate(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {}
    }
  );
}

export async function sendCloudFriendRequest(params: {
  fromUid: string;
  fromHandle: string;
  fromDisplayName: string;
  fromAvatarUrl?: string;
  targetHandle: string;
  targetUid?: string;
  targetDisplayName?: string;
  note?: string;
  communityZines?: ZineMetadata[];
}): Promise<{ ok: boolean; request?: FriendRequest; error?: string }> {
  if (!isCloudSocialReady(params.fromUid)) {
    return {
      ok: false,
      error: 'Sign in with a verified account to send cross-account friend invites.',
    };
  }

  const cleanFromUid = sanitizeSocialId(params.fromUid);
  let resolvedUid = params.targetUid ? sanitizeSocialId(params.targetUid) : '';
  let resolvedHandle = normalizeHandleForLookup(params.targetHandle);
  let resolvedDisplayName = params.targetDisplayName || (resolvedHandle ? `@${resolvedHandle}` : '');

  if (!resolvedUid) {
    const lookup = await lookupCuratorByHandle(params.targetHandle, params.communityZines || []);
    if (!lookup.found || !lookup.uid) {
      return {
        ok: false,
        error: lookup.error || `No Mimi curator account found for @${resolvedHandle}.`,
      };
    }
    resolvedUid = sanitizeSocialId(lookup.uid);
    resolvedHandle = lookup.handle;
    resolvedDisplayName = lookup.displayName || `@${lookup.handle}`;
  }

  if (resolvedUid === cleanFromUid) {
    return { ok: false, error: 'You cannot send a friend request to yourself.' };
  }

  // Check if already mutual friends
  const pairId = buildFriendshipPairId(cleanFromUid, resolvedUid);
  try {
    const existingFriend = await getDoc(doc(db, 'friendships_v2', pairId));
    if (existingFriend.exists()) {
      return { ok: false, error: `You are already connected as friends with @${resolvedHandle}.` };
    }
  } catch {
    // Non-existent friendship returns permission denied on get (since existing() is null); safe to proceed
  }

  const requestId = sanitizeSocialId(`req_${cleanFromUid.slice(0, 16)}_${resolvedUid.slice(0, 16)}_${Date.now().toString(36)}`);
  const path = `friend_requests_v2/${requestId}`;

  try {
    await setDoc(doc(db, 'friend_requests_v2', requestId), {
      id: requestId,
      fromUid: cleanFromUid,
      fromHandle: clampString(normalizeHandleForLookup(params.fromHandle) || params.fromHandle, 40) || 'curator',
      fromDisplayName: clampString(params.fromDisplayName || `@${params.fromHandle}`, 80) || 'Curator',
      fromAvatarUrl: clampString(params.fromAvatarUrl || '', 2000),
      toUid: resolvedUid,
      toHandle: clampString(resolvedHandle, 40) || 'curator',
      toDisplayName: clampString(resolvedDisplayName, 80) || `@${resolvedHandle}`,
      note: clampString(params.note || '', 240),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      ok: true,
      request: {
        id: requestId,
        fromUid: cleanFromUid,
        fromHandle: params.fromHandle,
        fromDisplayName: params.fromDisplayName,
        fromAvatarUrl: params.fromAvatarUrl,
        toUid: resolvedUid,
        toHandle: resolvedHandle,
        status: 'pending',
        createdAt: Date.now(),
      },
    };
  } catch (error: any) {
    if (error instanceof Error && /permission|insufficient/i.test(error.message)) {
      return {
        ok: false,
        error: `Unable to send invite to @${resolvedHandle}. They may have restricted invites or blocked this account.`,
      };
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function acceptCloudFriendRequest(params: {
  acceptorUid: string;
  acceptorHandle: string;
  acceptorDisplayName: string;
  acceptorAvatarUrl?: string;
  request: FriendRequest;
}): Promise<void> {
  if (!isCloudSocialReady(params.acceptorUid)) {
    throw new Error('Sign in with a verified account to accept friend invites.');
  }

  const acceptorUid = sanitizeSocialId(params.acceptorUid);
  const senderUid = sanitizeSocialId(params.request.fromUid);
  const reqId = sanitizeSocialId(params.request.id);
  const pairId = buildFriendshipPairId(acceptorUid, senderUid);

  const acceptorIsA = acceptorUid < senderUid;
  const userA = acceptorIsA ? acceptorUid : senderUid;
  const userB = acceptorIsA ? senderUid : acceptorUid;

  const acceptorHandle = clampString(normalizeHandleForLookup(params.acceptorHandle) || params.acceptorHandle, 40) || 'curator';
  const acceptorDisplay = clampString(params.acceptorDisplayName || `@${acceptorHandle}`, 80) || 'Curator';
  const acceptorAvatar = clampString(params.acceptorAvatarUrl || '', 2000);

  const senderHandle = clampString(normalizeHandleForLookup(params.request.fromHandle) || params.request.fromHandle, 40) || 'curator';
  const senderDisplay = clampString(params.request.fromDisplayName || `@${senderHandle}`, 80) || 'Curator';
  const senderAvatar = clampString(params.request.fromAvatarUrl || '', 2000);

  const batch = writeBatch(db);
  batch.update(doc(db, 'friend_requests_v2', reqId), {
    status: 'accepted',
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'friendships_v2', pairId), {
    pairId,
    userA,
    userB,
    participants: [userA, userB],
    handleA: acceptorIsA ? acceptorHandle : senderHandle,
    displayNameA: acceptorIsA ? acceptorDisplay : senderDisplay,
    avatarUrlA: acceptorIsA ? acceptorAvatar : senderAvatar,
    handleB: acceptorIsA ? senderHandle : acceptorHandle,
    displayNameB: acceptorIsA ? senderDisplay : acceptorDisplay,
    avatarUrlB: acceptorIsA ? senderAvatar : acceptorAvatar,
    sourceRequestId: reqId,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `friendships_v2/${pairId}`);
  }
}

export async function declineCloudFriendRequest(requestId: string): Promise<void> {
  const reqId = sanitizeSocialId(requestId);
  const path = `friend_requests_v2/${reqId}`;
  try {
    await updateDoc(doc(db, 'friend_requests_v2', reqId), {
      status: 'declined',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cancelCloudFriendRequest(requestId: string): Promise<void> {
  const reqId = sanitizeSocialId(requestId);
  const path = `friend_requests_v2/${reqId}`;
  try {
    await updateDoc(doc(db, 'friend_requests_v2', reqId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeCloudFriend(uid: string, targetUid: string): Promise<void> {
  if (!isCloudSocialReady(uid)) return;
  const pairId = buildFriendshipPairId(uid, targetUid);
  const path = `friendships_v2/${pairId}`;
  try {
    await deleteDoc(doc(db, 'friendships_v2', pairId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function blockCloudCurator(
  uid: string,
  targetUid: string,
  targetHandle = ''
): Promise<void> {
  if (!isCloudSocialReady(uid)) return;
  const cleanUid = sanitizeSocialId(uid);
  const cleanTargetUid = sanitizeSocialId(targetUid);
  if (cleanUid === cleanTargetUid) return;

  const blockPath = `users/${cleanUid}/blocks/${cleanTargetUid}`;
  try {
    // Batch the block creation and follow removal into one atomic round-trip
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', cleanUid, 'blocks', cleanTargetUid), {
      blockerUid: cleanUid,
      blockedUid: cleanTargetUid,
      blockedHandle: clampString(normalizeHandleForLookup(targetHandle), 40),
      createdAt: serverTimestamp(),
    });
    batch.delete(doc(db, 'users', cleanUid, 'follows', cleanTargetUid));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, blockPath);
  }

  // Sever mutual friendship if one exists (handled separately so missing doc doesn't reject the batch)
  const pairId = buildFriendshipPairId(cleanUid, cleanTargetUid);
  await deleteDoc(doc(db, 'friendships_v2', pairId)).catch(() => {});
}

export async function unblockCloudCurator(uid: string, targetUid: string): Promise<void> {
  if (!isCloudSocialReady(uid)) return;
  const cleanUid = sanitizeSocialId(uid);
  const cleanTargetUid = sanitizeSocialId(targetUid);
  const blockPath = `users/${cleanUid}/blocks/${cleanTargetUid}`;
  try {
    await deleteDoc(doc(db, 'users', cleanUid, 'blocks', cleanTargetUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, blockPath);
  }
}

// ============================================================================
// 4. CLOUD SOCIAL DIGESTS & ATOMIC RESONANCE (/social_digests_v2)
// ============================================================================

export function subscribeToSocialDigests(
  uid: string,
  onUpdate: (digests: FriendDigest[]) => void
): Unsubscribe {
  if (!auth.currentUser) {
    onUpdate([]);
    return () => {};
  }

  const cleanUid = sanitizeSocialId(uid);
  const path = 'social_digests_v2';
  const publicMap = new Map<string, FriendDigest>();
  const ownMap = new Map<string, FriendDigest>();

  const emitMerged = () => {
    const merged = new Map<string, FriendDigest>();
    publicMap.forEach((v, k) => merged.set(k, v));
    ownMap.forEach((v, k) => merged.set(k, v));
    const sorted = Array.from(merged.values()).sort((a, b) => b.createdAt - a.createdAt);
    onUpdate(sorted);
  };

  const mapDoc = (id: string, data: Record<string, any>): FriendDigest => ({
    id,
    authorUid: String(data.authorUid || ''),
    authorHandle: String(data.authorHandle || ''),
    authorDisplayName: String(data.authorDisplayName || `@${data.authorHandle || 'curator'}`),
    authorAvatarUrl: String(data.authorAvatarUrl || '') || undefined,
    title: String(data.title || 'Untitled Digest'),
    intro: String(data.intro || ''),
    coverUrl: String(data.coverUrl || '') || undefined,
    audience: (['private', 'clique', 'maison', 'proscenium'].includes(data.audience)
      ? data.audience
      : 'proscenium') as FriendDigest['audience'],
    items: Array.isArray(data.items) ? (data.items as DigestItem[]) : [],
    curatorialNote: String(data.curatorialNote || '') || undefined,
    createdAt: timestampToMs(data.createdAt),
    likes: typeof data.likes === 'number' ? data.likes : 0,
    commentsCount: typeof data.commentsCount === 'number' ? data.commentsCount : 0,
    tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
  });

  const unsubPub = onSnapshot(
    query(collection(db, path), where('audience', '==', 'proscenium'), limit(40)),
    (snap) => {
      publicMap.clear();
      snap.docs.forEach((d) => publicMap.set(d.id, mapDoc(d.id, d.data())));
      emitMerged();
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {}
    }
  );

  const unsubOwn = isCloudSocialReady(uid)
    ? onSnapshot(
        query(collection(db, path), where('authorUid', '==', cleanUid), limit(40)),
        (snap) => {
          ownMap.clear();
          snap.docs.forEach((d) => ownMap.set(d.id, mapDoc(d.id, d.data())));
          emitMerged();
        },
        (error) => {
          try {
            handleFirestoreError(error, OperationType.LIST, path);
          } catch {}
        }
      )
    : () => {};

  return () => {
    unsubPub();
    unsubOwn();
  };
}

export async function publishCloudSocialDigest(params: {
  digest: FriendDigest;
  connectedFriends?: FriendUser[];
}): Promise<{ cloudSaved: boolean; sharedWithFriendsCount: number }> {
  const { digest, connectedFriends = [] } = params;
  if (!isCloudSocialReady(digest.authorUid)) {
    return { cloudSaved: false, sharedWithFriendsCount: 0 };
  }

  const cleanUid = sanitizeSocialId(digest.authorUid);
  const digestId = sanitizeSocialId(digest.id);
  const path = `social_digests_v2/${digestId}`;

  const sanitizedTags = (digest.tags || [])
    .map((t) => clampString(t.replace(/^#+/, ''), 48))
    .filter(Boolean)
    .slice(0, 12);

  const sanitizedItems = (digest.items || []).slice(0, 16).map((item, idx) => ({
    id: sanitizeSocialId(item.id || `item_${idx}`),
    type: item.type || 'image',
    title: clampString(item.title || 'Specimen', 140),
    subtitle: clampString(item.subtitle || '', 140),
    imageUrl: clampString(item.imageUrl || '', 2000),
    note: clampString(item.note || '', 300),
  }));

  try {
    await setDoc(doc(db, 'social_digests_v2', digestId), {
      id: digestId,
      authorUid: cleanUid,
      authorHandle: clampString(normalizeHandleForLookup(digest.authorHandle) || digest.authorHandle, 40) || 'curator',
      authorDisplayName: clampString(digest.authorDisplayName || `@${digest.authorHandle}`, 80) || 'Curator',
      authorAvatarUrl: clampString(digest.authorAvatarUrl || '', 2000),
      title: clampString(digest.title, 180) || 'Untitled Digest',
      intro: clampString(digest.intro, 2000) || 'Curatorial dispatch.',
      coverUrl: clampString(digest.coverUrl || '', 2000),
      audience: digest.audience,
      curatorialNote: clampString(digest.curatorialNote || '', 600),
      tags: sanitizedTags,
      items: sanitizedItems,
      likes: 0,
      commentsCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  // Friend-gated fan-out: deliver friends-only ('clique' | 'maison') digests to connected friends via /direct_shares_v2
  let sharedCount = 0;
  if ((digest.audience === 'clique' || digest.audience === 'maison') && connectedFriends.length > 0) {
    const res = await sendDirectShareToFriends({
      sender: {
        uid: cleanUid,
        handle: digest.authorHandle,
        displayName: digest.authorDisplayName,
        avatarUrl: digest.authorAvatarUrl,
      },
      recipients: connectedFriends.slice(0, 25),
      targetKind: 'digest',
      targetId: digestId,
      title: digest.title,
      summary: digest.intro,
      coverUrl: digest.coverUrl || '',
      shareUrl: `${typeof window !== 'undefined' ? window.location.origin : ''}/#digest/${digestId}`,
      audience: digest.audience,
      note: digest.curatorialNote || 'Shared to your friends-only Proscenium circulation.',
    });
    sharedCount = res.sentCount;
  }

  return { cloudSaved: true, sharedWithFriendsCount: sharedCount };
}

export async function recordCloudDigestResonance(
  digestId: string,
  uid: string
): Promise<boolean> {
  if (!isCloudSocialReady(uid)) return false;

  const cleanDigestId = sanitizeSocialId(digestId);
  const cleanUid = sanitizeSocialId(uid);
  const digestRef = doc(db, 'social_digests_v2', cleanDigestId);
  const resonanceRef = doc(db, 'social_digests_v2', cleanDigestId, 'resonances', cleanUid);

  try {
    const [digestSnap, resonanceSnap] = await Promise.all([
      getDoc(digestRef),
      getDoc(resonanceRef),
    ]);
    if (!digestSnap.exists() || resonanceSnap.exists()) return false;

    const currentLikes = typeof digestSnap.data()?.likes === 'number' ? digestSnap.data().likes : 0;
    const batch = writeBatch(db);
    batch.set(resonanceRef, {
      uid: cleanUid,
      digestId: cleanDigestId,
      createdAt: serverTimestamp(),
    });
    batch.update(digestRef, {
      likes: currentLikes + 1,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return true;
  } catch (error) {
    console.warn('[SocialGraph] recordCloudDigestResonance skipped:', error);
    return false;
  }
}

// ============================================================================
// 5. DIRECT SHARING TO FRIENDS (/direct_shares_v2)
// ============================================================================

export function subscribeToDirectShares(
  uid: string,
  onUpdate: (shares: DirectShareRecord[]) => void
): Unsubscribe {
  if (!isCloudSocialReady(uid)) {
    onUpdate([]);
    return () => {};
  }

  const cleanUid = sanitizeSocialId(uid);
  const path = 'direct_shares_v2';
  const receivedMap = new Map<string, DirectShareRecord>();
  const sentMap = new Map<string, DirectShareRecord>();

  const emitMerged = () => {
    const merged = new Map<string, DirectShareRecord>();
    receivedMap.forEach((v, k) => merged.set(k, v));
    sentMap.forEach((v, k) => merged.set(k, v));
    const sorted = Array.from(merged.values()).sort((a, b) => b.createdAtMs - a.createdAtMs);
    onUpdate(sorted);
  };

  const mapDoc = (id: string, data: Record<string, any>): DirectShareRecord => ({
    id,
    senderUid: String(data.senderUid || ''),
    senderHandle: String(data.senderHandle || ''),
    senderDisplayName: String(data.senderDisplayName || `@${data.senderHandle || 'curator'}`),
    senderAvatarUrl: String(data.senderAvatarUrl || ''),
    recipientUid: String(data.recipientUid || ''),
    recipientHandle: String(data.recipientHandle || ''),
    targetKind: data.targetKind === 'digest' ? 'digest' : 'zine',
    targetId: String(data.targetId || ''),
    title: String(data.title || 'Shared Edition'),
    summary: String(data.summary || ''),
    coverUrl: String(data.coverUrl || ''),
    shareUrl: String(data.shareUrl || ''),
    audience: (['clique', 'maison', 'proscenium'].includes(data.audience)
      ? data.audience
      : 'clique') as DirectShareRecord['audience'],
    note: String(data.note || ''),
    read: Boolean(data.read),
    createdAtMs: timestampToMs(data.createdAt),
    updatedAtMs: timestampToMs(data.updatedAt),
  });

  const unsubRecv = onSnapshot(
    query(collection(db, path), where('recipientUid', '==', cleanUid), limit(50)),
    (snap) => {
      receivedMap.clear();
      snap.docs.forEach((d) => receivedMap.set(d.id, mapDoc(d.id, d.data())));
      emitMerged();
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {}
    }
  );

  const unsubSent = onSnapshot(
    query(collection(db, path), where('senderUid', '==', cleanUid), limit(50)),
    (snap) => {
      sentMap.clear();
      snap.docs.forEach((d) => sentMap.set(d.id, mapDoc(d.id, d.data())));
      emitMerged();
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {}
    }
  );

  return () => {
    unsubRecv();
    unsubSent();
  };
}

export async function sendDirectShareToFriends(params: {
  sender: {
    uid: string;
    handle: string;
    displayName: string;
    avatarUrl?: string;
  };
  recipients: FriendUser[];
  targetKind: 'zine' | 'digest';
  targetId: string;
  title: string;
  summary?: string;
  coverUrl?: string;
  shareUrl?: string;
  audience?: 'clique' | 'maison' | 'proscenium';
  note?: string;
}): Promise<{ sentCount: number; failedCount: number; error?: string }> {
  if (!isCloudSocialReady(params.sender.uid)) {
    return {
      sentCount: 0,
      failedCount: params.recipients.length,
      error: 'Sign in with a verified account to send direct shares to connected friends.',
    };
  }

  const senderUid = sanitizeSocialId(params.sender.uid);
  const senderHandle =
    clampString(normalizeHandleForLookup(params.sender.handle) || params.sender.handle, 40) || 'curator';
  const senderDisplayName = clampString(params.sender.displayName || `@${senderHandle}`, 80) || 'Curator';
  const senderAvatarUrl = clampString(params.sender.avatarUrl || '', 2000);
  const targetId = sanitizeSocialId(params.targetId);

  let sentCount = 0;
  let failedCount = 0;

  // Send per-recipient so one blocked or unfriended recipient doesn't abort valid shares
  for (const recipient of params.recipients.slice(0, 25)) {
    const recipientUid = sanitizeSocialId(recipient.uid);
    if (!recipientUid || recipientUid === senderUid) continue;

    const shareId = sanitizeSocialId(
      `sh_${senderUid.slice(0, 12)}_${recipientUid.slice(0, 12)}_${Date.now().toString(36)}_${Math.random()
        .toString(36)
        .slice(2, 6)}`
    );

    try {
      await setDoc(doc(db, 'direct_shares_v2', shareId), {
        id: shareId,
        senderUid,
        senderHandle,
        senderDisplayName,
        senderAvatarUrl,
        recipientUid,
        recipientHandle:
          clampString(normalizeHandleForLookup(recipient.handle) || recipient.handle, 40) || 'friend',
        targetKind: params.targetKind,
        targetId,
        title: clampString(params.title, 180) || 'Shared Edition',
        summary: clampString(params.summary || '', 1000),
        coverUrl: clampString(params.coverUrl || '', 2000),
        shareUrl: clampString(params.shareUrl || '', 2000),
        audience: params.audience || 'clique',
        note: clampString(params.note || '', 400),
        read: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      sentCount += 1;
    } catch {
      failedCount += 1;
    }
  }

  return {
    sentCount,
    failedCount,
    ...(sentCount === 0 && failedCount > 0
      ? { error: 'Could not deliver share. Confirm you are mutually connected as friends.' }
      : {}),
  };
}

export async function markDirectShareRead(shareId: string): Promise<void> {
  const cleanId = sanitizeSocialId(shareId);
  const path = `direct_shares_v2/${cleanId}`;
  try {
    await updateDoc(doc(db, 'direct_shares_v2', cleanId), {
      read: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteDirectShare(shareId: string): Promise<void> {
  const cleanId = sanitizeSocialId(shareId);
  const path = `direct_shares_v2/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'direct_shares_v2', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Fetches a friend's full SocialDigestV2Record via direct `get` (allowed by rules when mutual friends).
 */
export async function fetchFriendDigestById(digestId: string): Promise<FriendDigest | null> {
  const cleanId = sanitizeSocialId(digestId);
  try {
    const snap = await getDoc(doc(db, 'social_digests_v2', cleanId));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      id: snap.id,
      authorUid: String(data.authorUid || ''),
      authorHandle: String(data.authorHandle || ''),
      authorDisplayName: String(data.authorDisplayName || `@${data.authorHandle || 'curator'}`),
      authorAvatarUrl: String(data.authorAvatarUrl || '') || undefined,
      title: String(data.title || 'Untitled Digest'),
      intro: String(data.intro || ''),
      coverUrl: String(data.coverUrl || '') || undefined,
      audience: data.audience || 'clique',
      items: Array.isArray(data.items) ? data.items : [],
      curatorialNote: String(data.curatorialNote || '') || undefined,
      createdAt: timestampToMs(data.createdAt),
      likes: typeof data.likes === 'number' ? data.likes : 0,
      commentsCount: typeof data.commentsCount === 'number' ? data.commentsCount : 0,
      tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
    };
  } catch {
    return null;
  }
}

/**
 * Fetches all public zines authored by a specific curator UID for inspecting their collection.
 */
export async function fetchCuratorPublicZines(authorUid: string): Promise<ZineMetadata[]> {
  const cleanUid = sanitizeSocialId(authorUid);
  const path = 'zines';
  try {
    const q = query(
      collection(db, path),
      where('userId', '==', cleanUid),
      where('isPublic', '==', true),
      limit(24)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        userId: String(data.userId || cleanUid),
        title: String(data.title || 'Untitled Zine'),
        tone: data.tone || 'Editorial',
        userHandle: String(data.userHandle || 'curator'),
        content: data.content || { title: data.title || 'Untitled', pages: [] },
        timestamp: timestampToMs(data.createdAt),
        likes: typeof data.likes === 'number' ? data.likes : 0,
        isPublic: true,
        coverImageUrl: data.coverImageUrl || data.content?.coverMediaUrl,
        abstract: data.abstract,
        slug: data.slug,
        tags: Array.isArray(data.tags) ? data.tags : undefined,
      } as ZineMetadata;
    });
  } catch {
    return [];
  }
}

// ============================================================================
// 6. OFFICIAL HOUSE WELCOME CONNECTION (@mimigawd on new user signup)
// ============================================================================

export const HOUSE_WELCOME_HANDLE = 'mimigawd';
export const HOUSE_WELCOME_SOURCE_REQUEST_ID = 'house_welcome_mimigawd';

const LOCAL_HOUSE_WELCOME_PENDING_PREFIX = 'mimi_house_welcome_mimigawd_pending_v1_';
const LOCAL_HOUSE_WELCOME_DONE_PREFIX = 'mimi_house_welcome_mimigawd_v1_';

export type HouseWelcomeConnectionStatus =
  | 'connected'
  | 'already_connected'
  | 'already_completed'
  | 'skipped_self'
  | 'blocked'
  | 'unverified'
  | 'target_not_found'
  | 'error';

export function hasCompletedMimigawdWelcome(uid?: string | null): boolean {
  if (!uid || typeof localStorage === 'undefined') return false;
  try {
    return localStorage.getItem(`${LOCAL_HOUSE_WELCOME_DONE_PREFIX}${sanitizeSocialId(uid)}`) === '1';
  } catch {
    return false;
  }
}

export function markCompletedMimigawdWelcome(uid?: string | null): void {
  if (!uid || typeof localStorage === 'undefined') return;
  try {
    const cleanUid = sanitizeSocialId(uid);
    localStorage.setItem(`${LOCAL_HOUSE_WELCOME_DONE_PREFIX}${cleanUid}`, '1');
    localStorage.removeItem(`${LOCAL_HOUSE_WELCOME_PENDING_PREFIX}${cleanUid}`);
  } catch {
    // Ignore storage quota restrictions
  }
}

export function hasPendingMimigawdWelcome(uid?: string | null): boolean {
  if (!uid || typeof localStorage === 'undefined') return false;
  try {
    const cleanUid = sanitizeSocialId(uid);
    if (localStorage.getItem(`${LOCAL_HOUSE_WELCOME_DONE_PREFIX}${cleanUid}`) === '1') {
      return false;
    }
    return localStorage.getItem(`${LOCAL_HOUSE_WELCOME_PENDING_PREFIX}${cleanUid}`) === '1';
  } catch {
    return false;
  }
}

export function markPendingMimigawdWelcome(uid?: string | null): void {
  if (!uid || typeof localStorage === 'undefined') return;
  try {
    const cleanUid = sanitizeSocialId(uid);
    if (localStorage.getItem(`${LOCAL_HOUSE_WELCOME_DONE_PREFIX}${cleanUid}`) === '1') {
      return;
    }
    localStorage.setItem(`${LOCAL_HOUSE_WELCOME_PENDING_PREFIX}${cleanUid}`, '1');
  } catch {
    // Ignore storage quota restrictions
  }
}

export function clearPendingMimigawdWelcome(uid?: string | null): void {
  if (!uid || typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(`${LOCAL_HOUSE_WELCOME_PENDING_PREFIX}${sanitizeSocialId(uid)}`);
  } catch {
    // Ignore storage restrictions
  }
}

export interface HouseWelcomeFriendshipPayload {
  pairId: string;
  userA: string;
  userB: string;
  participants: [string, string];
  handleA: string;
  displayNameA: string;
  avatarUrlA: string;
  handleB: string;
  displayNameB: string;
  avatarUrlB: string;
  sourceRequestId: typeof HOUSE_WELCOME_SOURCE_REQUEST_ID;
}

export function buildHouseWelcomeFriendshipPayload(params: {
  newUserUid: string;
  newUserHandle: string;
  newUserDisplayName?: string;
  newUserAvatarUrl?: string;
  mimigawdUid: string;
  mimigawdDisplayName?: string;
  mimigawdAvatarUrl?: string;
}): HouseWelcomeFriendshipPayload {
  const newUid = sanitizeSocialId(params.newUserUid);
  const mimiUid = sanitizeSocialId(params.mimigawdUid);
  const pairId = buildFriendshipPairId(newUid, mimiUid);
  const newUserIsA = newUid < mimiUid;
  const userA = newUserIsA ? newUid : mimiUid;
  const userB = newUserIsA ? mimiUid : newUid;

  const newHandle =
    clampString(normalizeHandleForLookup(params.newUserHandle) || params.newUserHandle, 40) ||
    'curator';
  const newDisplay =
    clampString(params.newUserDisplayName || `@${newHandle}`, 80) || `@${newHandle}`;
  const newAvatar = clampString(params.newUserAvatarUrl || '', 2000);

  const mimiHandle = HOUSE_WELCOME_HANDLE;
  const mimiDisplay =
    clampString(params.mimigawdDisplayName || '@mimigawd', 80) || '@mimigawd';
  const mimiAvatar = clampString(params.mimigawdAvatarUrl || '', 2000);

  return {
    pairId,
    userA,
    userB,
    participants: [userA, userB],
    handleA: newUserIsA ? newHandle : mimiHandle,
    displayNameA: newUserIsA ? newDisplay : mimiDisplay,
    avatarUrlA: newUserIsA ? newAvatar : mimiAvatar,
    handleB: newUserIsA ? mimiHandle : newHandle,
    displayNameB: newUserIsA ? mimiDisplay : newDisplay,
    avatarUrlB: newUserIsA ? mimiAvatar : newAvatar,
    sourceRequestId: HOUSE_WELCOME_SOURCE_REQUEST_ID,
  };
}

const inFlightHouseWelcomeByUid = new Map<
  string,
  Promise<{ ok: boolean; status: HouseWelcomeConnectionStatus }>
>();

/**
 * Automatically connects a newly signed-up verified curator with @mimigawd once
 * (both mutual friendship in `friendships_v2` and collection follow in `users/{uid}/follows`).
 * Never re-adds @mimigawd if the user later unfriends, unfollows, or blocks @mimigawd.
 */
export async function ensureDefaultMimigawdConnection(params: {
  uid: string;
  handle: string;
  displayName?: string;
  avatarUrl?: string;
}): Promise<{ ok: boolean; status: HouseWelcomeConnectionStatus }> {
  if (!isCloudSocialReady(params.uid)) {
    return { ok: false, status: 'unverified' };
  }

  const cleanUid = sanitizeSocialId(params.uid);
  const activeAuth = auth.currentUser;
  if (!activeAuth || activeAuth.uid !== cleanUid || !activeAuth.emailVerified) {
    return { ok: false, status: 'unverified' };
  }

  if (hasCompletedMimigawdWelcome(cleanUid)) {
    clearPendingMimigawdWelcome(cleanUid);
    return { ok: true, status: 'already_completed' };
  }

  if (normalizeHandleForLookup(params.handle) === HOUSE_WELCOME_HANDLE) {
    markCompletedMimigawdWelcome(cleanUid);
    return { ok: true, status: 'skipped_self' };
  }

  const existingPromise = inFlightHouseWelcomeByUid.get(cleanUid);
  if (existingPromise) {
    return existingPromise;
  }

  const run = (async (): Promise<{ ok: boolean; status: HouseWelcomeConnectionStatus }> => {
    try {
      const lookup = await lookupCuratorByHandle(HOUSE_WELCOME_HANDLE);
      if (!lookup.found || !lookup.uid || lookup.source !== 'firestore') {
        return { ok: false, status: 'target_not_found' };
      }

      const mimigawdUid = sanitizeSocialId(lookup.uid);
      if (mimigawdUid === cleanUid) {
        markCompletedMimigawdWelcome(cleanUid);
        return { ok: true, status: 'skipped_self' };
      }

      // Respect user block if present
      try {
        const blockSnap = await getDoc(doc(db, 'users', cleanUid, 'blocks', mimigawdUid));
        if (blockSnap.exists()) {
          markCompletedMimigawdWelcome(cleanUid);
          return { ok: true, status: 'blocked' };
        }
      } catch {
        // Proceed if block check fails on missing doc
      }

      const payload = buildHouseWelcomeFriendshipPayload({
        newUserUid: cleanUid,
        newUserHandle: params.handle,
        newUserDisplayName: params.displayName,
        newUserAvatarUrl: params.avatarUrl,
        mimigawdUid,
        mimigawdDisplayName: lookup.displayName || '@mimigawd',
        mimigawdAvatarUrl: lookup.avatarUrl || '',
      });

      // Check if friendship already exists (missing doc throws permission-denied on get; safe to proceed)
      let alreadyFriends = false;
      try {
        const existingSnap = await getDoc(doc(db, 'friendships_v2', payload.pairId));
        if (existingSnap.exists()) {
          alreadyFriends = true;
        }
      } catch {
        alreadyFriends = false;
      }

      if (!alreadyFriends) {
        await setDoc(doc(db, 'friendships_v2', payload.pairId), {
          ...payload,
          createdAt: serverTimestamp(),
        });
      }

      // Also follow @mimigawd's zine collection (best-effort)
      await followCuratorCollection(cleanUid, {
        uid: mimigawdUid,
        handle: HOUSE_WELCOME_HANDLE,
        displayName: lookup.displayName || '@mimigawd',
        avatarUrl: lookup.avatarUrl || '',
      }).catch(() => {});

      markCompletedMimigawdWelcome(cleanUid);
      return {
        ok: true,
        status: alreadyFriends ? 'already_connected' : 'connected',
      };
    } catch {
      return { ok: false, status: 'error' };
    } finally {
      inFlightHouseWelcomeByUid.delete(cleanUid);
    }
  })();

  inFlightHouseWelcomeByUid.set(cleanUid, run);
  return run;
}


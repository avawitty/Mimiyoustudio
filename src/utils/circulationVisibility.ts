import type { AudiencePermission, ZineMetadata } from '../types';
import type { FriendDigest, FriendRequest, FriendUser } from '../services/friendSystem';
import type { CirculatedPublicationSnapshot } from '../services/publication';
import type { DirectShareRecord } from '../services/socialGraphService';
import { buildCanonicalZineUrl } from '../services/localArchive';

export type CanonicalProsceniumTab = 'field-guide' | 'stage' | 'circulation';
export type LegacyOrCanonicalProsceniumTab = CanonicalProsceniumTab | 'clique';

export type CirculationScopeFilter =
  | 'all'
  | 'following'
  | 'friends'
  | 'shared'
  | 'mine'
  | 'public'
  | 'private';

export type PeerRelationshipState =
  | 'self'
  | 'friend'
  | 'pending_incoming'
  | 'pending_outgoing'
  | 'blocked'
  | 'not_connected';

export interface CirculationVisibilityCheckParams {
  viewerUid: string;
  viewerHandle: string;
  authorUid?: string;
  authorHandle?: string;
  audience: AudiencePermission;
  friendUids: ReadonlySet<string>;
  friendHandles: ReadonlySet<string>;
  blockedUids?: ReadonlySet<string>;
  blockedHandles?: ReadonlySet<string>;
}

export interface UnifiedCirculationEntry {
  id: string;
  kind: 'edition' | 'digest';
  title: string;
  summary: string;
  curatorialNote?: string;
  authorUid: string;
  authorHandle: string;
  authorDisplayName: string;
  authorAvatarUrl?: string;
  audience: AudiencePermission;
  publishedAt: number;
  tags: string[];
  shareUrl: string;
  shareSlug?: string;
  allowAnnotations?: boolean;
  likes: number;
  plateOrItemCount: number;
  coverUrl?: string;
  isOwn: boolean;
  isFriendAuthor: boolean;
  isFollowedAuthor?: boolean;
  isDirectShare?: boolean;
  sourcePublication?: CirculatedPublicationSnapshot;
  sourceZine?: ZineMetadata;
  sourceDigest?: FriendDigest;
  sourceDirectShare?: DirectShareRecord;
}

export interface SearchedAuthorSummary {
  handle: string;
  displayName: string;
  uid?: string;
  relationship: PeerRelationshipState;
  pendingRequestId?: string;
  visibleCount: number;
  friendsOnlyHiddenCount: number;
}

export interface CirculationFeedResult {
  entries: UnifiedCirculationEntry[];
  counts: Record<CirculationScopeFilter, number>;
  searchedAuthor: SearchedAuthorSummary | null;
}

export function normalizeProsceniumTab(
  tab?: LegacyOrCanonicalProsceniumTab | string | null
): CanonicalProsceniumTab {
  if (tab === 'stage') return 'stage';
  if (tab === 'circulation' || tab === 'clique') return 'circulation';
  return 'field-guide';
}

export function normalizeCuratorHandle(raw?: string | null): string {
  if (!raw) return '';
  return raw.trim().replace(/^@+/, '').toLowerCase();
}

export function isViewerCirculationOwner(
  viewerUid: string,
  viewerHandle: string,
  authorUid?: string,
  authorHandle?: string
): boolean {
  const cleanViewerUid = (viewerUid || '').trim();
  const cleanAuthorUid = (authorUid || '').trim();
  if (cleanViewerUid && cleanAuthorUid && cleanViewerUid === cleanAuthorUid) {
    return true;
  }
  const normViewer = normalizeCuratorHandle(viewerHandle);
  const normAuthor = normalizeCuratorHandle(authorHandle);
  return Boolean(normViewer && normAuthor && normViewer === normAuthor);
}

export function canViewerSeeCirculation(params: CirculationVisibilityCheckParams): boolean {
  const {
    viewerUid,
    viewerHandle,
    authorUid,
    authorHandle,
    audience,
    friendUids,
    friendHandles,
    blockedUids,
    blockedHandles,
  } = params;

  const normAuthor = normalizeCuratorHandle(authorHandle);

  if (isViewerCirculationOwner(viewerUid, viewerHandle, authorUid, authorHandle)) {
    return true;
  }

  if (authorUid && blockedUids?.has(authorUid)) {
    return false;
  }
  if (normAuthor && blockedHandles?.has(normAuthor)) {
    return false;
  }

  if (audience === 'private') {
    return false;
  }

  if (audience === 'clique' || audience === 'maison') {
    const isConnectedByUid = Boolean(authorUid && friendUids.has(authorUid));
    const isConnectedByHandle = Boolean(normAuthor && friendHandles.has(normAuthor));
    return isConnectedByUid || isConnectedByHandle;
  }

  // 'proscenium' (public stage) is visible to both friends and non-friends
  return audience === 'proscenium';
}

function matchesSearchQuery(entry: UnifiedCirculationEntry, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  const cleanHandleQuery = q.replace(/^@+/, '');

  if (cleanHandleQuery && entry.authorHandle.toLowerCase().includes(cleanHandleQuery)) {
    return true;
  }
  if (entry.authorDisplayName.toLowerCase().includes(q)) {
    return true;
  }
  if (entry.title.toLowerCase().includes(q)) {
    return true;
  }
  if (entry.summary.toLowerCase().includes(q)) {
    return true;
  }
  if (entry.curatorialNote && entry.curatorialNote.toLowerCase().includes(q)) {
    return true;
  }
  if (
    entry.tags.some((t) => {
      const cleanTag = t.toLowerCase().replace(/^#+/, '');
      const cleanTagQuery = q.replace(/^#+/, '');
      return cleanTag.includes(cleanTagQuery);
    })
  ) {
    return true;
  }
  return false;
}

function matchesScopeFilter(entry: UnifiedCirculationEntry, scope: CirculationScopeFilter): boolean {
  switch (scope) {
    case 'following':
      return Boolean(entry.isFollowedAuthor || (entry.isFriendAuthor && !entry.isOwn));
    case 'shared':
      return Boolean(entry.isDirectShare);
    case 'mine':
      return entry.isOwn;
    case 'friends':
      return entry.isFriendAuthor && !entry.isOwn;
    case 'public':
      return entry.audience === 'proscenium';
    case 'private':
      return entry.isOwn && entry.audience === 'private';
    case 'all':
    default:
      return true;
  }
}

function inferZineAudience(zine: ZineMetadata): AudiencePermission {
  if (zine.audiencePermission) return zine.audiencePermission;
  if (zine.visibility === 'private') return 'private';
  if (zine.isPublic === false) return 'clique';
  return 'proscenium';
}

export interface BuildCirculationFeedInput {
  viewerUid: string;
  viewerHandle: string;
  viewerDisplayName?: string;
  myPublications: CirculatedPublicationSnapshot[];
  communityZines: ZineMetadata[];
  digests: FriendDigest[];
  friends: FriendUser[];
  friendRequests?: FriendRequest[];
  blockedUids?: string[];
  followedUids?: string[];
  followedHandles?: string[];
  directShares?: DirectShareRecord[];
  searchQuery?: string;
  scope?: CirculationScopeFilter;
}

export function buildAndFilterCirculationFeed(
  input: BuildCirculationFeedInput
): CirculationFeedResult {
  const {
    viewerUid,
    viewerHandle,
    viewerDisplayName,
    myPublications,
    communityZines,
    digests,
    friends,
    friendRequests = [],
    blockedUids = [],
    followedUids = [],
    followedHandles = [],
    directShares = [],
    searchQuery = '',
    scope = 'all',
  } = input;

  const friendUidSet = new Set<string>(friends.map((f) => f.uid).filter(Boolean));
  const friendHandleSet = new Set<string>(
    friends.map((f) => normalizeCuratorHandle(f.handle)).filter(Boolean)
  );
  const followedUidSet = new Set<string>(followedUids.filter(Boolean));
  const followedHandleSet = new Set<string>(
    followedHandles.map((h) => normalizeCuratorHandle(h)).filter(Boolean)
  );
  const blockedUidSet = new Set<string>(blockedUids.filter(Boolean));

  const friendByHandle = new Map<string, FriendUser>();
  for (const f of friends) {
    const h = normalizeCuratorHandle(f.handle);
    if (h) friendByHandle.set(h, f);
  }

  const rawCandidates: UnifiedCirculationEntry[] = [];
  const seenSourceZineIds = new Set<string>();

  // 1. Circulated publication snapshots (own or locally recorded)
  for (const pub of myPublications) {
    const normHandle = normalizeCuratorHandle(pub.authorHandle) || normalizeCuratorHandle(viewerHandle) || 'curator';
    const authorUid = pub.authorUid || viewerUid;
    const isOwn = isViewerCirculationOwner(viewerUid, viewerHandle, authorUid, normHandle);
    const matchedFriend = friendByHandle.get(normHandle);
    const isFriendAuthor =
      !isOwn && (friendUidSet.has(authorUid) || friendHandleSet.has(normHandle));

    if (pub.sourceZineId) {
      seenSourceZineIds.add(pub.sourceZineId);
    }

    rawCandidates.push({
      id: `pub:${pub.id}`,
      kind: 'edition',
      title: pub.title,
      summary:
        pub.contentSnapshot?.oracular_mirror ||
        pub.contentSnapshot?.expanded_reflection ||
        pub.contentSnapshot?.tombstone?.accession_note ||
        'Bound monograph circulated from Studio.',
      curatorialNote: pub.curatorialNote,
      authorUid,
      authorHandle: normHandle,
      authorDisplayName: isOwn
        ? viewerDisplayName || `@${normHandle}`
        : matchedFriend?.displayName || `@${normHandle}`,
      authorAvatarUrl: matchedFriend?.avatarUrl,
      audience: pub.audience,
      publishedAt: pub.publishedAt,
      tags: pub.tags || [],
      shareUrl: pub.publishedUrl,
      shareSlug: pub.shareSlug,
      allowAnnotations: pub.allowAnnotations,
      likes: 0,
      plateOrItemCount: pub.contentSnapshot?.pages?.length || 5,
      coverUrl:
        pub.contentSnapshot?.coverMediaUrl ||
        pub.contentSnapshot?.pages?.[0]?.originalMediaUrl,
      isOwn,
      isFriendAuthor,
      sourcePublication: pub,
    });
  }

  // 2. Peer & personal digests
  for (const digest of digests) {
    const normHandle = normalizeCuratorHandle(digest.authorHandle) || 'curator';
    const isOwn = isViewerCirculationOwner(
      viewerUid,
      viewerHandle,
      digest.authorUid,
      normHandle
    );
    const isFriendAuthor =
      !isOwn && (friendUidSet.has(digest.authorUid) || friendHandleSet.has(normHandle));
    const isFollowedAuthor =
      !isOwn && (followedUidSet.has(digest.authorUid) || followedHandleSet.has(normHandle));

    rawCandidates.push({
      id: `digest:${digest.id}`,
      kind: 'digest',
      title: digest.title,
      summary: digest.intro,
      curatorialNote: digest.curatorialNote,
      authorUid: digest.authorUid,
      authorHandle: normHandle,
      authorDisplayName: digest.authorDisplayName || `@${normHandle}`,
      authorAvatarUrl: digest.authorAvatarUrl,
      audience: digest.audience,
      publishedAt: digest.createdAt,
      tags: digest.tags || [],
      shareUrl: `${typeof window !== 'undefined' ? window.location.origin : ''}/#digest/${digest.id}`,
      likes: digest.likes || 0,
      plateOrItemCount: digest.items?.length || 0,
      coverUrl: digest.coverUrl || digest.items?.[0]?.imageUrl,
      isOwn,
      isFriendAuthor,
      isFollowedAuthor,
      sourceDigest: digest,
    });
  }

  // 3. Community / peer zine editions not already represented in myPublications
  for (const zine of communityZines) {
    if (!zine?.id || seenSourceZineIds.has(zine.id)) continue;
    // Skip foundational anthology monographs that belong to Field Guide
    if (zine.edition === 'foundational' || zine.edition === 'staple') continue;

    const normHandle = normalizeCuratorHandle(zine.userHandle) || 'curator';
    const authorUid = zine.userId || `user_${normHandle}`;
    const audience = inferZineAudience(zine);
    const isOwn = isViewerCirculationOwner(viewerUid, viewerHandle, authorUid, normHandle);
    const matchedFriend = friendByHandle.get(normHandle);
    const isFriendAuthor =
      !isOwn && (friendUidSet.has(authorUid) || friendHandleSet.has(normHandle));
    const isFollowedAuthor =
      !isOwn && (followedUidSet.has(authorUid) || followedHandleSet.has(normHandle));

    rawCandidates.push({
      id: `zine:${zine.id}`,
      kind: 'edition',
      title: zine.title,
      summary:
        zine.abstract ||
        zine.content?.oracular_mirror ||
        zine.content?.tombstone?.accession_note ||
        `${zine.tone || 'Editorial'} monograph`,
      authorUid,
      authorHandle: normHandle,
      authorDisplayName:
        zine.authorCredit ||
        (isOwn ? viewerDisplayName || `@${normHandle}` : matchedFriend?.displayName || `@${normHandle}`),
      authorAvatarUrl: matchedFriend?.avatarUrl,
      audience,
      publishedAt: zine.timestamp || Date.now(),
      tags: zine.tags || (zine.tone ? [zine.tone] : []),
      shareUrl: buildCanonicalZineUrl(zine),
      shareSlug: zine.slug,
      likes: zine.likes || 0,
      plateOrItemCount: zine.content?.pages?.length || 5,
      coverUrl: zine.coverImageUrl || zine.content?.pages?.[0]?.originalMediaUrl,
      isOwn,
      isFriendAuthor,
      isFollowedAuthor,
      sourceZine: zine,
    });
  }

  // 4. Direct friend shares & friend-gated circulation dispatches received from connected friends
  for (const share of directShares) {
    if (!share?.id) continue;
    // Only surface received shares in the circulation stream (sent shares are shown in share history)
    if (share.recipientUid !== viewerUid) continue;
    if (blockedUidSet.has(share.senderUid)) continue;

    const normHandle = normalizeCuratorHandle(share.senderHandle) || 'friend';
    const isFriendAuthor = friendUidSet.has(share.senderUid) || friendHandleSet.has(normHandle);
    const isFollowedAuthor = followedUidSet.has(share.senderUid) || followedHandleSet.has(normHandle);

    rawCandidates.push({
      id: `share:${share.id}`,
      kind: share.targetKind === 'digest' ? 'digest' : 'edition',
      title: share.title,
      summary: share.summary || 'Shared directly with you via Mimi Proscenium.',
      curatorialNote: share.note || undefined,
      authorUid: share.senderUid,
      authorHandle: normHandle,
      authorDisplayName: share.senderDisplayName || `@${normHandle}`,
      authorAvatarUrl: share.senderAvatarUrl || undefined,
      audience: share.audience,
      publishedAt: share.createdAtMs,
      tags: ['Direct Share', share.targetKind === 'digest' ? 'Digest' : 'Edition'],
      shareUrl: share.shareUrl || '',
      likes: 0,
      plateOrItemCount: 1,
      coverUrl: share.coverUrl || undefined,
      isOwn: false,
      isFriendAuthor: isFriendAuthor || true,
      isFollowedAuthor,
      isDirectShare: true,
      sourceDirectShare: share,
    });
  }

  // Partition into viewer-authorized entries vs friend-gated count for searched handle
  const visibleEntries: UnifiedCirculationEntry[] = [];
  const hiddenFriendsOnlyByHandle = new Map<string, { count: number; displayName: string; uid: string }>();
  const knownAuthorsByHandle = new Map<string, { displayName: string; uid: string }>();

  for (const f of friends) {
    const h = normalizeCuratorHandle(f.handle);
    if (h) knownAuthorsByHandle.set(h, { displayName: f.displayName, uid: f.uid });
  }
  for (const r of friendRequests) {
    if (r.status !== 'pending') continue;
    const fromH = normalizeCuratorHandle(r.fromHandle);
    if (fromH && !knownAuthorsByHandle.has(fromH)) {
      knownAuthorsByHandle.set(fromH, { displayName: r.fromDisplayName, uid: r.fromUid });
    }
    const toH = normalizeCuratorHandle(r.toHandle);
    if (toH && !knownAuthorsByHandle.has(toH)) {
      knownAuthorsByHandle.set(toH, { displayName: `@${toH}`, uid: r.toUid });
    }
  }

  for (const entry of rawCandidates) {
    if (entry.authorHandle && !knownAuthorsByHandle.has(entry.authorHandle)) {
      knownAuthorsByHandle.set(entry.authorHandle, {
        displayName: entry.authorDisplayName,
        uid: entry.authorUid,
      });
    }

    const canSee = canViewerSeeCirculation({
      viewerUid,
      viewerHandle,
      authorUid: entry.authorUid,
      authorHandle: entry.authorHandle,
      audience: entry.audience,
      friendUids: friendUidSet,
      friendHandles: friendHandleSet,
      blockedUids: blockedUidSet,
    });

    if (canSee) {
      visibleEntries.push(entry);
    } else if (
      (entry.audience === 'clique' || entry.audience === 'maison') &&
      !blockedUidSet.has(entry.authorUid)
    ) {
      const prev = hiddenFriendsOnlyByHandle.get(entry.authorHandle);
      hiddenFriendsOnlyByHandle.set(entry.authorHandle, {
        count: (prev?.count || 0) + 1,
        displayName: entry.authorDisplayName,
        uid: entry.authorUid,
      });
    }
  }

  // Sort visible entries newest first
  visibleEntries.sort((a, b) => b.publishedAt - a.publishedAt);

  // Compute scope counts on search-matched visible entries so tabs show accurate counts
  const searchMatchedVisible = visibleEntries.filter((entry) =>
    matchesSearchQuery(entry, searchQuery)
  );

  const counts: Record<CirculationScopeFilter, number> = {
    all: searchMatchedVisible.length,
    following: searchMatchedVisible.filter((e) => matchesScopeFilter(e, 'following')).length,
    friends: searchMatchedVisible.filter((e) => matchesScopeFilter(e, 'friends')).length,
    shared: searchMatchedVisible.filter((e) => matchesScopeFilter(e, 'shared')).length,
    mine: searchMatchedVisible.filter((e) => matchesScopeFilter(e, 'mine')).length,
    public: searchMatchedVisible.filter((e) => matchesScopeFilter(e, 'public')).length,
    private: searchMatchedVisible.filter((e) => matchesScopeFilter(e, 'private')).length,
  };

  const finalEntries = searchMatchedVisible.filter((entry) =>
    matchesScopeFilter(entry, scope)
  );

  // Determine searched author relationship summary when query targets a handle or specific user
  let searchedAuthor: SearchedAuthorSummary | null = null;
  const trimmedQuery = searchQuery.trim();
  if (trimmedQuery.length >= 2) {
    const explicitHandleQuery = trimmedQuery.startsWith('@');
    const candidateQuery = normalizeCuratorHandle(trimmedQuery);
    const normViewerHandle = normalizeCuratorHandle(viewerHandle);

    // Find exact or unique prefix/substring handle match among known authors, or explicit @handle
    let matchedHandle: string | null = null;
    if (knownAuthorsByHandle.has(candidateQuery)) {
      matchedHandle = candidateQuery;
    } else if (!trimmedQuery.includes(' ')) {
      for (const [h, info] of knownAuthorsByHandle.entries()) {
        if (
          h.includes(candidateQuery) ||
          info.displayName.toLowerCase().includes(trimmedQuery.toLowerCase())
        ) {
          matchedHandle = h;
          break;
        }
      }
      if (!matchedHandle && explicitHandleQuery && /^[a-z0-9_.-]{2,32}$/i.test(candidateQuery)) {
        matchedHandle = candidateQuery;
      }
    } else {
      for (const [h, info] of knownAuthorsByHandle.entries()) {
        if (info.displayName.toLowerCase() === trimmedQuery.toLowerCase()) {
          matchedHandle = h;
          break;
        }
      }
    }

    if (matchedHandle) {
      const meta = knownAuthorsByHandle.get(matchedHandle);
      const authorUid = meta?.uid;
      const displayName = meta?.displayName || `@${matchedHandle}`;

      let relationship: PeerRelationshipState = 'not_connected';
      let pendingRequestId: string | undefined;

      if (
        matchedHandle === normViewerHandle ||
        (authorUid && authorUid === viewerUid)
      ) {
        relationship = 'self';
      } else if (authorUid && blockedUidSet.has(authorUid)) {
        relationship = 'blocked';
      } else if (
        friendHandleSet.has(matchedHandle) ||
        (authorUid && friendUidSet.has(authorUid))
      ) {
        relationship = 'friend';
      } else {
        const incoming = friendRequests.find(
          (r) =>
            r.status === 'pending' &&
            normalizeCuratorHandle(r.fromHandle) === matchedHandle &&
            r.fromUid !== viewerUid
        );
        const outgoing = friendRequests.find(
          (r) =>
            r.status === 'pending' &&
            normalizeCuratorHandle(r.toHandle) === matchedHandle &&
            r.fromUid === viewerUid
        );
        if (incoming) {
          relationship = 'pending_incoming';
          pendingRequestId = incoming.id;
        } else if (outgoing) {
          relationship = 'pending_outgoing';
          pendingRequestId = outgoing.id;
        }
      }

      const visibleForAuthor = visibleEntries.filter(
        (e) => e.authorHandle === matchedHandle
      ).length;
      const hiddenCount = hiddenFriendsOnlyByHandle.get(matchedHandle)?.count || 0;

      searchedAuthor = {
        handle: matchedHandle,
        displayName,
        uid: authorUid,
        relationship,
        pendingRequestId,
        visibleCount: visibleForAuthor,
        friendsOnlyHiddenCount: relationship === 'friend' || relationship === 'self' ? 0 : hiddenCount,
      };
    }
  }

  return {
    entries: finalEntries,
    counts,
    searchedAuthor,
  };
}

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildDiscoverableCuratorCollections,
  buildFriendshipPairId,
  buildHouseWelcomeFriendshipPayload,
  HOUSE_WELCOME_HANDLE,
  HOUSE_WELCOME_SOURCE_REQUEST_ID,
  isValidBlueprintHandle,
  normalizeHandleForLookup,
  sanitizeSocialId,
  type DirectShareRecord,
  type PublicCuratorProfile,
} from '../src/services/socialGraphService';
import { buildAndFilterCirculationFeed } from '../src/utils/circulationVisibility';
import type { ZineMetadata } from '../src/types';
import type { FriendDigest, FriendUser } from '../src/services/friendSystem';

const makeZine = (overrides: Partial<ZineMetadata>): ZineMetadata => {
  const base: ZineMetadata = {
    id: overrides.id || 'z_default',
    userId: overrides.userId || 'uid_alpha',
    userHandle: overrides.userHandle || 'alpha_curator',
    title: overrides.title || 'Travertine Monograph',
    tone: overrides.tone || 'Editorial',
    timestamp: overrides.timestamp || 1730000000000,
    likes: overrides.likes || 3,
    isPublic: overrides.isPublic ?? true,
    visibility: overrides.visibility || 'public',
    abstract: overrides.abstract || 'An architectural essay on light.',
    tags: overrides.tags || ['Architecture', 'Light'],
    content: {
      pages: [],
      oracular_mirror: 'Silence holds the frame.',
    } as any,
  };
  return { ...base, ...overrides };
};

test('buildFriendshipPairId produces deterministic sorted canonical IDs', () => {
  const pairAB = buildFriendshipPairId('uid_zeta', 'uid_alpha');
  const pairBA = buildFriendshipPairId('uid_alpha', 'uid_zeta');
  assert.equal(pairAB, 'uid_alpha__uid_zeta');
  assert.equal(pairAB, pairBA);
  assert.equal(sanitizeSocialId('user/123:abc!'), 'user_123_abc_');
});

test('normalizeHandleForLookup and isValidBlueprintHandle enforce handle rules', () => {
  assert.equal(normalizeHandleForLookup('  @Clara_Vellum  '), 'clara_vellum');
  assert.equal(isValidBlueprintHandle('clara_vellum'), true);
  assert.equal(isValidBlueprintHandle('clara-vellum'), true);
  assert.equal(isValidBlueprintHandle('ab'), false);
  assert.equal(isValidBlueprintHandle('has spaces'), false);
  assert.equal(isValidBlueprintHandle('double--dash'), false);
  assert.equal(isValidBlueprintHandle('9leading_digit'), false);
});

test('buildDiscoverableCuratorCollections merges cloud curators + public zines and excludes self & blocked', () => {
  const cloudCurators: PublicCuratorProfile[] = [
    {
      uid: 'uid_self',
      handle: 'my_handle',
      displayName: 'Me',
      bio: '',
      avatarUrl: '',
      paletteName: '',
      discoverable: true,
      publicZineCount: 2,
      featuredZineTitle: '',
      featuredZineCoverUrl: '',
      createdAtMs: 100,
      updatedAtMs: 100,
    },
    {
      uid: 'uid_blocked',
      handle: 'blocked_user',
      displayName: 'Blocked',
      bio: '',
      avatarUrl: '',
      paletteName: '',
      discoverable: true,
      publicZineCount: 5,
      featuredZineTitle: '',
      featuredZineCoverUrl: '',
      createdAtMs: 200,
      updatedAtMs: 200,
    },
    {
      uid: 'uid_clara',
      handle: 'clara_vellum',
      displayName: 'Clara Vellum',
      bio: 'Archive of silver gelatin studies.',
      avatarUrl: '',
      paletteName: 'Travertine',
      discoverable: true,
      publicZineCount: 1,
      featuredZineTitle: '',
      featuredZineCoverUrl: '',
      createdAtMs: 300,
      updatedAtMs: 300,
    },
  ];

  const communityZines: ZineMetadata[] = [
    makeZine({ id: 'z1', userId: 'uid_clara', userHandle: 'clara_vellum' }),
    makeZine({ id: 'z2', userId: 'uid_clara', userHandle: 'clara_vellum' }),
    makeZine({ id: 'z3', userId: 'uid_marcus', userHandle: 'marcus_grain', authorCredit: 'Marcus Grain' }),
    makeZine({ id: 'z4', userId: 'uid_blocked', userHandle: 'blocked_user' }),
    makeZine({ id: 'z5', userId: 'uid_private', userHandle: 'private_only', isPublic: false, visibility: 'private' }),
  ];

  const result = buildDiscoverableCuratorCollections({
    cloudCurators,
    communityZines,
    viewerUid: 'uid_self',
    blockedUids: new Set(['uid_blocked']),
  });

  assert.equal(result.length, 2);
  assert.equal(result[0].uid, 'uid_clara');
  assert.equal(result[0].publicZineCount, 2);
  assert.equal(result[1].uid, 'uid_marcus');
  assert.equal(result[1].publicZineCount, 1);
});

test('buildAndFilterCirculationFeed supports following scope, direct shares inbox, and friend-gating', () => {
  const friend: FriendUser = {
    uid: 'uid_friend',
    handle: 'julian_monolith',
    displayName: 'Julian Monolith',
  };

  const zines: ZineMetadata[] = [
    makeZine({ id: 'z_followed', userId: 'uid_followed', userHandle: 'clara_vellum', title: 'Followed Edition' }),
    makeZine({ id: 'z_stranger', userId: 'uid_stranger', userHandle: 'stranger_one', title: 'Unfollowed Edition' }),
  ];

  const digests: FriendDigest[] = [
    {
      id: 'd_friend_only',
      authorUid: 'uid_friend',
      authorHandle: 'julian_monolith',
      authorDisplayName: 'Julian Monolith',
      title: 'Friends-Only Monolith Notes',
      intro: 'Private to mutual friends.',
      audience: 'clique',
      items: [],
      createdAt: 1730000100000,
      likes: 2,
      commentsCount: 0,
      tags: ['Monolith'],
    },
    {
      id: 'd_stranger_clique',
      authorUid: 'uid_stranger',
      authorHandle: 'stranger_one',
      authorDisplayName: 'Stranger One',
      title: 'Should Never Leak',
      intro: 'Friends-only from non-friend.',
      audience: 'clique',
      items: [],
      createdAt: 1730000200000,
      likes: 0,
      commentsCount: 0,
      tags: [],
    },
  ];

  const directShares: DirectShareRecord[] = [
    {
      id: 'share_1',
      senderUid: 'uid_friend',
      senderHandle: 'julian_monolith',
      senderDisplayName: 'Julian Monolith',
      senderAvatarUrl: '',
      recipientUid: 'uid_viewer',
      recipientHandle: 'viewer_one',
      targetKind: 'zine',
      targetId: 'z_followed',
      title: 'Shared Study Plate',
      summary: 'Thought you would appreciate this lighting study.',
      coverUrl: '',
      shareUrl: 'https://mimi.example/z/shared-study',
      audience: 'clique',
      note: 'Check page 3.',
      read: false,
      createdAtMs: 1730000300000,
      updatedAtMs: 1730000300000,
    },
  ];

  const followingRes = buildAndFilterCirculationFeed({
    viewerUid: 'uid_viewer',
    viewerHandle: 'viewer_one',
    myPublications: [],
    communityZines: zines,
    digests,
    friends: [friend],
    friendRequests: [],
    blockedUids: [],
    followedUids: ['uid_followed'],
    directShares,
    scope: 'following',
  });

  assert.equal(followingRes.entries.some((e) => e.title === 'Followed Edition' && e.isFollowedAuthor), true);
  assert.equal(followingRes.entries.some((e) => e.title === 'Unfollowed Edition'), false);
  assert.equal(followingRes.counts.shared, 1);

  const sharedRes = buildAndFilterCirculationFeed({
    viewerUid: 'uid_viewer',
    viewerHandle: 'viewer_one',
    myPublications: [],
    communityZines: zines,
    digests,
    friends: [friend],
    friendRequests: [],
    blockedUids: [],
    followedUids: ['uid_followed'],
    directShares,
    scope: 'shared',
  });

  assert.equal(sharedRes.entries.length, 1);
  assert.equal(sharedRes.entries[0].isDirectShare, true);
  assert.equal(sharedRes.entries[0].title, 'Shared Study Plate');

  const allRes = buildAndFilterCirculationFeed({
    viewerUid: 'uid_viewer',
    viewerHandle: 'viewer_one',
    myPublications: [],
    communityZines: zines,
    digests,
    friends: [friend],
    friendRequests: [],
    blockedUids: [],
    followedUids: ['uid_followed'],
    directShares,
    scope: 'all',
  });

  assert.equal(
    allRes.entries.some((e) => e.title === 'Should Never Leak'),
    false,
    'Non-friend friends-only digest must remain hidden'
  );
  assert.equal(
    allRes.entries.some((e) => e.title === 'Friends-Only Monolith Notes'),
    true,
    'Mutual friend friends-only digest must be visible'
  );
});

test('firestore.rules includes hardened social graph rules and invariants', () => {
  const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
  const rules = fs.readFileSync(rulesPath, 'utf8');

  const requiredSnippets = [
    'match /public_curators/{userId}',
    'match /users/{userId}/follows/{targetUid}',
    'match /users/{userId}/blocks/{blockedUid}',
    'match /friend_requests_v2/{requestId}',
    'match /friendships_v2/{pairId}',
    'match /social_digests_v2/{digestId}',
    'match /resonances/{userId}',
    'match /direct_shares_v2/{shareId}',
    'function isMutualFriend(',
    'function isValidBlockRecord(',
    'function isOfficialHouseWelcomeFriendship(',
    'house_welcome_mimigawd',
    'usernames/mimigawd',
    'blocks/$(request.auth.uid)',
    'getAfter(/databases/$(database)/documents/friend_requests_v2/',
    'existsAfter(/databases/$(database)/documents/social_digests_v2/',
    'existing().discoverable == true',
  ];

  for (const snippet of requiredSnippets) {
    assert.ok(rules.includes(snippet), `Missing security rule invariant: ${snippet}`);
  }
});

test('buildHouseWelcomeFriendshipPayload produces canonical sorted pair for @mimigawd signup auto-add', () => {
  const payloadA = buildHouseWelcomeFriendshipPayload({
    newUserUid: 'uid_aaa_new',
    newUserHandle: '@New_Curator',
    newUserDisplayName: 'New Curator',
    mimigawdUid: 'uid_zzz_mimi',
    mimigawdDisplayName: 'Mimigawd',
  });
  assert.equal(payloadA.pairId, 'uid_aaa_new__uid_zzz_mimi');
  assert.equal(payloadA.userA, 'uid_aaa_new');
  assert.equal(payloadA.userB, 'uid_zzz_mimi');
  assert.deepEqual(payloadA.participants, ['uid_aaa_new', 'uid_zzz_mimi']);
  assert.equal(payloadA.handleA, 'new_curator');
  assert.equal(payloadA.handleB, HOUSE_WELCOME_HANDLE);
  assert.equal(payloadA.sourceRequestId, HOUSE_WELCOME_SOURCE_REQUEST_ID);

  const payloadB = buildHouseWelcomeFriendshipPayload({
    newUserUid: 'uid_zzz_new',
    newUserHandle: 'late_curator',
    mimigawdUid: 'uid_aaa_mimi',
  });
  assert.equal(payloadB.pairId, 'uid_aaa_mimi__uid_zzz_new');
  assert.equal(payloadB.userA, 'uid_aaa_mimi');
  assert.equal(payloadB.userB, 'uid_zzz_new');
  assert.equal(payloadB.handleA, HOUSE_WELCOME_HANDLE);
  assert.equal(payloadB.handleB, 'late_curator');
  assert.equal(payloadB.sourceRequestId, HOUSE_WELCOME_SOURCE_REQUEST_ID);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeProsceniumTab,
  canViewerSeeCirculation,
  buildAndFilterCirculationFeed,
} from './circulationVisibility';
import type { FriendDigest, FriendRequest, FriendUser } from '../services/friendSystem';
import type { CirculatedPublicationSnapshot } from '../services/publication';
import { PublicationStatus } from '../types';

test('normalizeProsceniumTab folds legacy clique tab into unified circulation tab', () => {
  assert.equal(normalizeProsceniumTab('clique'), 'circulation');
  assert.equal(normalizeProsceniumTab('circulation'), 'circulation');
  assert.equal(normalizeProsceniumTab('stage'), 'stage');
  assert.equal(normalizeProsceniumTab('field-guide'), 'field-guide');
  assert.equal(normalizeProsceniumTab(undefined), 'field-guide');
});

test('canViewerSeeCirculation enforces owner, friend, non-friend, and block rules', () => {
  const friendUids = new Set(['peer_julian']);
  const friendHandles = new Set(['julian_monolith']);
  const blockedUids = new Set(['blocked_uid']);

  // 1. Owner sees all own audiences including private
  assert.equal(
    canViewerSeeCirculation({
      viewerUid: 'me_uid',
      viewerHandle: 'subject_01',
      authorUid: 'me_uid',
      authorHandle: 'subject_01',
      audience: 'private',
      friendUids,
      friendHandles,
      blockedUids,
    }),
    true
  );

  // 2. Connected friend: viewer sees clique + proscenium, but never friend's private
  assert.equal(
    canViewerSeeCirculation({
      viewerUid: 'me_uid',
      viewerHandle: 'subject_01',
      authorUid: 'peer_julian',
      authorHandle: 'julian_monolith',
      audience: 'clique',
      friendUids,
      friendHandles,
      blockedUids,
    }),
    true
  );
  assert.equal(
    canViewerSeeCirculation({
      viewerUid: 'me_uid',
      viewerHandle: 'subject_01',
      authorUid: 'peer_julian',
      authorHandle: 'julian_monolith',
      audience: 'private',
      friendUids,
      friendHandles,
      blockedUids,
    }),
    false
  );

  // 3. Non-friend: viewer sees ONLY proscenium, never clique or private
  assert.equal(
    canViewerSeeCirculation({
      viewerUid: 'me_uid',
      viewerHandle: 'subject_01',
      authorUid: 'peer_elena',
      authorHandle: 'elena_noir',
      audience: 'proscenium',
      friendUids,
      friendHandles,
      blockedUids,
    }),
    true
  );
  assert.equal(
    canViewerSeeCirculation({
      viewerUid: 'me_uid',
      viewerHandle: 'subject_01',
      authorUid: 'peer_elena',
      authorHandle: 'elena_noir',
      audience: 'clique',
      friendUids,
      friendHandles,
      blockedUids,
    }),
    false
  );

  // 4. Blocked user: hidden even when audience is proscenium
  assert.equal(
    canViewerSeeCirculation({
      viewerUid: 'me_uid',
      viewerHandle: 'subject_01',
      authorUid: 'blocked_uid',
      authorHandle: 'troll_handle',
      audience: 'proscenium',
      friendUids,
      friendHandles,
      blockedUids,
    }),
    false
  );
});

test('buildAndFilterCirculationFeed gates peer circulations by friendship and summarizes searched handles', () => {
  const friends: FriendUser[] = [
    {
      uid: 'peer_julian',
      handle: 'julian_monolith',
      displayName: 'Julian Vance',
    },
  ];

  const friendRequests: FriendRequest[] = [
    {
      id: 'req_elena_1',
      fromUid: 'peer_elena',
      fromHandle: 'elena_noir',
      fromDisplayName: 'Elena Rostova',
      toUid: 'me_uid',
      toHandle: 'subject_01',
      status: 'pending',
      createdAt: 1000,
    },
  ];

  const myPublications: CirculatedPublicationSnapshot[] = [
    {
      id: 'pub_own_priv',
      sourceZineId: 'z_own_1',
      sourceType: 'studio',
      title: 'Private Worktable Monograph',
      authorHandle: 'subject_01',
      authorUid: 'me_uid',
      audience: 'private',
      publicationStatus: PublicationStatus.PRIVATE,
      allowAnnotations: false,
      publishedAt: 5000,
      publishedUrl: 'https://mimi.you/s/priv',
      shareSlug: 's_priv',
      contentSnapshot: {
        title: 'Private Worktable Monograph',
        tombstone: {
          title: 'Private Worktable Monograph',
          temporal_range: '2026',
          materials: 'Digital Plate',
          source: 'Studio',
          accession_note: 'PRIVATE',
        },
        oracular_mirror: 'Internal study.',
        expanded_reflection: '',
        pages: [],
        voiceoverScript: '',
        ambientDirection: '',
      },
    },
  ];

  const digests: FriendDigest[] = [
    {
      id: 'd_julian_clique',
      authorUid: 'peer_julian',
      authorHandle: 'julian_monolith',
      authorDisplayName: 'Julian Vance',
      title: 'Spectral Cyan Field Notes',
      intro: 'Friends-only study on halide toning.',
      audience: 'clique',
      items: [],
      createdAt: 4000,
      likes: 12,
      commentsCount: 2,
      tags: ['CyanToning'],
    },
    {
      id: 'd_elena_public',
      authorUid: 'peer_elena',
      authorHandle: 'elena_noir',
      authorDisplayName: 'Elena Rostova',
      title: 'Public Archival Geometry',
      intro: 'Open exhibition notes on basalt columns.',
      audience: 'proscenium',
      items: [],
      createdAt: 3500,
      likes: 19,
      commentsCount: 4,
      tags: ['Basalt'],
    },
    {
      id: 'd_elena_clique',
      authorUid: 'peer_elena',
      authorHandle: 'elena_noir',
      authorDisplayName: 'Elena Rostova',
      title: 'Elena Friends-Only Ledger',
      intro: 'Unlisted studio notes reserved for connected peers.',
      audience: 'clique',
      items: [],
      createdAt: 3600,
      likes: 5,
      commentsCount: 1,
      tags: ['Atelier'],
    },
  ];

  // A. Searching non-friend @elena_noir shows ONLY public item and flags 1 hidden friends-only item
  const beforeAccept = buildAndFilterCirculationFeed({
    viewerUid: 'me_uid',
    viewerHandle: 'subject_01',
    myPublications,
    communityZines: [],
    digests,
    friends,
    friendRequests,
    searchQuery: '@elena_noir',
    scope: 'all',
  });

  assert.equal(beforeAccept.entries.length, 1);
  assert.equal(beforeAccept.entries[0].title, 'Public Archival Geometry');
  assert.ok(beforeAccept.searchedAuthor);
  assert.equal(beforeAccept.searchedAuthor.handle, 'elena_noir');
  assert.equal(beforeAccept.searchedAuthor.relationship, 'pending_incoming');
  assert.equal(beforeAccept.searchedAuthor.pendingRequestId, 'req_elena_1');
  assert.equal(beforeAccept.searchedAuthor.visibleCount, 1);
  assert.equal(beforeAccept.searchedAuthor.friendsOnlyHiddenCount, 1);

  // B. Once Elena becomes a friend, searching @elena_noir reveals BOTH her public and friends-only items
  const afterAccept = buildAndFilterCirculationFeed({
    viewerUid: 'me_uid',
    viewerHandle: 'subject_01',
    myPublications,
    communityZines: [],
    digests,
    friends: [
      ...friends,
      { uid: 'peer_elena', handle: 'elena_noir', displayName: 'Elena Rostova' },
    ],
    friendRequests: [],
    searchQuery: '@elena_noir',
    scope: 'all',
  });

  assert.equal(afterAccept.entries.length, 2);
  assert.ok(afterAccept.entries.some((e) => e.title === 'Elena Friends-Only Ledger'));
  assert.ok(afterAccept.entries.some((e) => e.title === 'Public Archival Geometry'));
  assert.equal(afterAccept.searchedAuthor?.relationship, 'friend');
  assert.equal(afterAccept.searchedAuthor?.friendsOnlyHiddenCount, 0);

  // C. Scope filtering ('mine' vs 'friends')
  const mineOnly = buildAndFilterCirculationFeed({
    viewerUid: 'me_uid',
    viewerHandle: 'subject_01',
    myPublications,
    communityZines: [],
    digests,
    friends,
    friendRequests,
    scope: 'mine',
  });
  assert.equal(mineOnly.entries.length, 1);
  assert.equal(mineOnly.entries[0].title, 'Private Worktable Monograph');
});

import { AudiencePermission, ZineMetadata } from '../types';

export interface FriendUser {
  uid: string;
  handle: string;
  displayName: string;
  avatarUrl?: string;
  bio?: string;
  isSwan?: boolean;
  isOnline?: boolean;
  mutualCount?: number;
  joinedDate?: string;
}

export interface FriendRequest {
  id: string;
  fromUid: string;
  fromHandle: string;
  fromDisplayName: string;
  fromAvatarUrl?: string;
  toUid: string;
  toHandle: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: number;
}

export interface DigestItem {
  id: string;
  type: 'zine' | 'image' | 'reference' | 'garment';
  title: string;
  subtitle?: string;
  imageUrl?: string;
  authorHandle?: string;
  note?: string;
  linkId?: string;
}

export interface FriendDigest {
  id: string;
  authorUid: string;
  authorHandle: string;
  authorDisplayName: string;
  authorAvatarUrl?: string;
  title: string;
  intro: string;
  coverUrl?: string;
  audience: 'private' | 'clique' | 'maison' | 'proscenium';
  items: DigestItem[];
  curatorialNote?: string;
  createdAt: number;
  likes: number;
  commentsCount: number;
  tags?: string[];
}

const FRIENDS_STORAGE_KEY = 'mimi_clique_friends_v2';
const REQUESTS_STORAGE_KEY = 'mimi_clique_requests_v2';
const BLOCKED_STORAGE_KEY = 'mimi_clique_blocked_v2';
const DIGESTS_STORAGE_KEY = 'mimi_clique_digests_v2';

const memoryFallback = new Map<string, string>();

const storageGet = (key: string): string | null => {
  try {
    if (typeof localStorage !== 'undefined' && localStorage.getItem) {
      return localStorage.getItem(key);
    }
  } catch {}
  return memoryFallback.get(key) ?? null;
};

const storageSet = (key: string, value: string): void => {
  try {
    if (typeof localStorage !== 'undefined' && localStorage.setItem) {
      localStorage.setItem(key, value);
      return;
    }
  } catch {}
  memoryFallback.set(key, value);
};

// Canonical initial peer curators for Mimi::you
export const SAMPLE_PEERS: FriendUser[] = [
  {
    uid: 'peer_nadia_scry',
    handle: 'nadia_scry',
    displayName: 'Nadia Thorne',
    avatarUrl: '/assets/editions/solitairia-cover.jpg',
    bio: 'Archivist of brutalist travertine & optic apertures. Contributing to Paris Monograph.',
    isSwan: true,
    isOnline: true,
    mutualCount: 14,
    joinedDate: 'Autumn 2025',
  },
  {
    uid: 'peer_julian_monolith',
    handle: 'julian_monolith',
    displayName: 'Julian Vance',
    avatarUrl: '/assets/editions/psyche-and-the-feed-cover.jpg',
    bio: 'Cyan-toning specialist & sound archivist. Creator of the Monolith Haze shader.',
    isSwan: true,
    isOnline: false,
    mutualCount: 8,
    joinedDate: 'Winter 2025',
  },
  {
    uid: 'peer_sylvia_dossier',
    handle: 'sylvia_dossier',
    displayName: 'Sylvia Chen',
    avatarUrl: '/assets/editions/solitairia-plate.jpg',
    bio: 'Living Wardrobe chronicler. Researching raw silk habotai wear ledgers & CPW metrics.',
    isSwan: false,
    isOnline: true,
    mutualCount: 19,
    joinedDate: 'Spring 2026',
  },
  {
    uid: 'peer_marcel_halide',
    handle: 'marcel_halide',
    displayName: 'Marcel Laurent',
    avatarUrl: '/assets/editions/psyche-and-the-feed-still.jpg',
    bio: 'Silver gelatin printing lab & typographic boundary studies.',
    isSwan: true,
    isOnline: false,
    mutualCount: 5,
    joinedDate: 'Summer 2025',
  },
];

export const PEER_CURATORS = SAMPLE_PEERS;

// Initial shared digests & circulations across connected peers and public stage curators
export const SAMPLE_DIGESTS: FriendDigest[] = [
  {
    id: 'digest_monolith_study',
    authorUid: 'peer_julian_monolith',
    authorHandle: 'julian_monolith',
    authorDisplayName: 'Julian Vance',
    authorAvatarUrl: '/assets/editions/psyche-and-the-feed-cover.jpg',
    title: 'Monolith Haze: Atmospheric Studies in Spectral Cyan',
    intro: 'Four specimens treated with high-key volumetric fog and cold cyan diffusion. The aperture remains strictly centered while peripheral lighting dissolves into halide silver.',
    coverUrl: '/assets/editions/psyche-and-the-feed-still.jpg',
    audience: 'clique',
    createdAt: Date.now() - 1000 * 60 * 60 * 4,
    likes: 27,
    commentsCount: 6,
    tags: ['Darkroom', 'CyanToning', 'Monolith', 'Brutalist'],
    items: [
      {
        id: 'item_1',
        type: 'image',
        title: 'Travertine Oculi with Spectral Aura',
        subtitle: 'Treatment: Monolith Haze v1.2',
        imageUrl: '/assets/editions/psyche-and-the-feed-still.jpg',
        note: 'Notice the sharp silhouette preserved against the backlight.',
      },
      {
        id: 'item_2',
        type: 'zine',
        title: 'Issue 08 · The Curated Mirror',
        subtitle: '12-Page Monograph',
        imageUrl: '/assets/editions/solitairia-cover.jpg',
        note: 'Published with Reader Margin enabled.',
      },
    ],
  },
  {
    id: 'digest_wardrobe_provenance',
    authorUid: 'peer_sylvia_dossier',
    authorHandle: 'sylvia_dossier',
    authorDisplayName: 'Sylvia Chen',
    authorAvatarUrl: '/assets/editions/solitairia-plate.jpg',
    title: 'Archive Silk & Travertine Form: SS26 Sourcing Notes',
    intro: 'Sharing my latest capsule wear records alongside historical habit references from the Kyoto Costume Institute archive. All items grounded with verified provenance.',
    coverUrl: '/assets/editions/solitairia-plate.jpg',
    audience: 'clique',
    createdAt: Date.now() - 1000 * 60 * 60 * 18,
    likes: 41,
    commentsCount: 9,
    tags: ['Wardrobe', 'Habotai', 'CPW', 'Provenance'],
    items: [
      {
        id: 'item_3',
        type: 'garment',
        title: 'Ruffle Archive Blouse in Alabaster',
        subtitle: '14 Wears Recorded · $38.50 CPW',
        imageUrl: '/assets/editions/solitairia-plate.jpg',
        note: 'Honed travertine photo dossier attached.',
      },
      {
        id: 'item_4',
        type: 'reference',
        title: 'Brion Sanctuary Oculus Geometry',
        subtitle: 'Historical Lineage Note',
        imageUrl: '/assets/editions/solitairia-cover.jpg',
        note: 'Primary architectural reference for the silhouette curves.',
      },
    ],
  },
  {
    id: 'digest_elena_public_basalt',
    authorUid: 'peer_elena_noir',
    authorHandle: 'elena_noir',
    authorDisplayName: 'Elena Rostova',
    authorAvatarUrl: '/assets/editions/solitairia-cover.jpg',
    title: 'Basalt & Vellum: Public Exhibition Notes on Civic Thresholds',
    intro: 'An open-stage dispatch surveying civic colonnades, uncoated rag paper stocks, and quiet museum wayfinding systems.',
    coverUrl: '/assets/editions/solitairia-cover.jpg',
    audience: 'proscenium',
    createdAt: Date.now() - 1000 * 60 * 60 * 26,
    likes: 33,
    commentsCount: 5,
    tags: ['Architecture', 'Vellum', 'Typography'],
    items: [
      {
        id: 'item_5',
        type: 'reference',
        title: 'Nordic Pavilion Light Louvers',
        subtitle: 'Architectural Field Study',
        imageUrl: '/assets/editions/solitairia-cover.jpg',
        note: 'Shadowless diffused northern illumination across raw concrete.',
      },
    ],
  },
  {
    id: 'digest_elena_friends_ledger',
    authorUid: 'peer_elena_noir',
    authorHandle: 'elena_noir',
    authorDisplayName: 'Elena Rostova',
    authorAvatarUrl: '/assets/editions/solitairia-cover.jpg',
    title: 'Nocturne Contact Sheet: Friends-Only Darkroom Ledger',
    intro: 'Working darkroom test strips, uncropped silver-gelatin margins, and private textile annotations shared strictly with connected peers.',
    coverUrl: '/assets/editions/psyche-and-the-feed-cover.jpg',
    audience: 'clique',
    createdAt: Date.now() - 1000 * 60 * 60 * 9,
    likes: 18,
    commentsCount: 4,
    tags: ['ContactSheet', 'FriendsOnly', 'SilverGelatin'],
    items: [
      {
        id: 'item_6',
        type: 'image',
        title: 'Test Strip IV · Split-Grade Exposure',
        subtitle: 'Friends-Only Studio Proof',
        imageUrl: '/assets/editions/psyche-and-the-feed-cover.jpg',
        note: 'Reserved for connected peer circulation.',
      },
    ],
  },
];

// Helper to get friends list
export const getFriendsList = (uid: string): FriendUser[] => {
  try {
    const raw = storageGet(`${FRIENDS_STORAGE_KEY}_${uid}`);
    if (raw) return JSON.parse(raw);
    // Initialize with default peer curators
    storageSet(`${FRIENDS_STORAGE_KEY}_${uid}`, JSON.stringify(SAMPLE_PEERS));
    return SAMPLE_PEERS;
  } catch {
    return SAMPLE_PEERS;
  }
};

// Add a friend
export const addFriend = (uid: string, friend: FriendUser): void => {
  try {
    const current = getFriendsList(uid);
    if (!current.some((f) => f.uid === friend.uid)) {
      const updated = [...current, friend];
      storageSet(`${FRIENDS_STORAGE_KEY}_${uid}`, JSON.stringify(updated));
    }
  } catch (err) {
    console.warn('Failed to add friend:', err);
  }
};

// Remove or unfriend
export const removeFriend = (uid: string, targetUid: string): void => {
  try {
    const current = getFriendsList(uid);
    const updated = current.filter((f) => f.uid !== targetUid);
    storageSet(`${FRIENDS_STORAGE_KEY}_${uid}`, JSON.stringify(updated));
  } catch (err) {
    console.warn('Failed to remove friend:', err);
  }
};

// Friend requests
export const getFriendRequests = (uid: string): FriendRequest[] => {
  try {
    const raw = storageGet(`${REQUESTS_STORAGE_KEY}_${uid}`);
    if (raw) return JSON.parse(raw);
    const initial: FriendRequest[] = [
      {
        id: 'req_elena_noir',
        fromUid: 'peer_elena_noir',
        fromHandle: 'elena_noir',
        fromDisplayName: 'Elena Rostova',
        fromAvatarUrl: '/assets/editions/solitairia-cover.jpg',
        toUid: uid,
        toHandle: 'subject_01',
        status: 'pending',
        createdAt: Date.now() - 1000 * 60 * 120,
      },
    ];
    storageSet(`${REQUESTS_STORAGE_KEY}_${uid}`, JSON.stringify(initial));
    return initial;
  } catch {
    return [];
  }
};

export const sendFriendRequest = (
  fromUid: string,
  fromHandle: string,
  fromDisplayName: string,
  toHandle: string
): FriendRequest => {
  const req: FriendRequest = {
    id: `req_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    fromUid,
    fromHandle,
    fromDisplayName,
    toUid: `user_${toHandle.replace('@', '')}`,
    toHandle: toHandle.replace('@', ''),
    status: 'pending',
    createdAt: Date.now(),
  };
  try {
    const current = getFriendRequests(fromUid);
    const updated = [req, ...current];
    storageSet(`${REQUESTS_STORAGE_KEY}_${fromUid}`, JSON.stringify(updated));
  } catch {}
  return req;
};

export const respondToFriendRequest = (
  uid: string,
  requestId: string,
  action: 'accepted' | 'declined'
): void => {
  try {
    const current = getFriendRequests(uid);
    const target = current.find((r) => r.id === requestId);
    if (target) {
      target.status = action;
      storageSet(`${REQUESTS_STORAGE_KEY}_${uid}`, JSON.stringify(current));
      if (action === 'accepted') {
        addFriend(uid, {
          uid: target.fromUid,
          handle: target.fromHandle,
          displayName: target.fromDisplayName,
          avatarUrl: target.fromAvatarUrl,
          joinedDate: 'Joined Recently',
          mutualCount: 1,
        });
      }
    }
  } catch (err) {
    console.warn('Failed to respond to friend request:', err);
  }
};

export const acceptFriendRequest = (uid: string, requestId: string): void => {
  respondToFriendRequest(uid, requestId, 'accepted');
};

export const declineFriendRequest = (uid: string, requestId: string): void => {
  respondToFriendRequest(uid, requestId, 'declined');
};

// Block / unblock
export const getBlockedUsers = (uid: string): string[] => {
  try {
    const raw = storageGet(`${BLOCKED_STORAGE_KEY}_${uid}`);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

export const toggleBlockUser = (uid: string, targetUid: string): boolean => {
  try {
    const current = getBlockedUsers(uid);
    const isBlocked = current.includes(targetUid);
    const updated = isBlocked ? current.filter((id) => id !== targetUid) : [...current, targetUid];
    storageSet(`${BLOCKED_STORAGE_KEY}_${uid}`, JSON.stringify(updated));
    if (!isBlocked) {
      removeFriend(uid, targetUid);
    }
    return !isBlocked;
  } catch {
    return false;
  }
};

export const getFriendList = getFriendsList;

export const isUserBlocked = (uid: string, targetUid: string): boolean => {
  return getBlockedUsers(uid).includes(targetUid);
};

export const blockUser = (uid: string, targetUid: string): void => {
  if (!isUserBlocked(uid, targetUid)) {
    toggleBlockUser(uid, targetUid);
  }
};

export const unblockUser = (uid: string, targetUid: string): void => {
  if (isUserBlocked(uid, targetUid)) {
    toggleBlockUser(uid, targetUid);
  }
};

// Friend Digests
export const getFriendDigests = (uid: string): FriendDigest[] => {
  try {
    const raw = storageGet(DIGESTS_STORAGE_KEY);
    const digests: FriendDigest[] = raw ? JSON.parse(raw) : SAMPLE_DIGESTS;
    const blocked = getBlockedUsers(uid);
    return digests.filter((d) => !blocked.includes(d.authorUid));
  } catch {
    return SAMPLE_DIGESTS;
  }
};

export const saveFriendDigest = (digest: FriendDigest): FriendDigest => {
  try {
    const raw = storageGet(DIGESTS_STORAGE_KEY);
    const current: FriendDigest[] = raw ? JSON.parse(raw) : SAMPLE_DIGESTS;
    const updated = [digest, ...current.filter((d) => d.id !== digest.id)];
    storageSet(DIGESTS_STORAGE_KEY, JSON.stringify(updated));
    return digest;
  } catch (err) {
    console.warn('Failed to save digest:', err);
    return digest;
  }
};

export const likeFriendDigest = (digestId: string): number => {
  try {
    const raw = storageGet(DIGESTS_STORAGE_KEY);
    const current: FriendDigest[] = raw ? JSON.parse(raw) : SAMPLE_DIGESTS;
    const item = current.find((d) => d.id === digestId);
    if (item) {
      item.likes = (item.likes || 0) + 1;
      storageSet(DIGESTS_STORAGE_KEY, JSON.stringify(current));
      return item.likes;
    }
  } catch {}
  return 0;
};

export const createFriendDigest = (
  uid: string,
  params: Omit<FriendDigest, 'id' | 'authorUid' | 'createdAt' | 'likes' | 'commentsCount'>
): FriendDigest => {
  const digest: FriendDigest = {
    ...params,
    id: `digest_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    authorUid: uid,
    createdAt: Date.now(),
    likes: 0,
    commentsCount: 0,
  };
  return saveFriendDigest(digest);
};

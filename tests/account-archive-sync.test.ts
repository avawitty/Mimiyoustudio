import test from 'node:test';
import assert from 'node:assert/strict';

// Minimal localStorage + window polyfill for Node unit tests
const storageMap = new Map<string, string>();
const dispatchedEvents: Array<{ type: string; detail: any }> = [];

(globalThis as any).localStorage = {
  get length() {
    return storageMap.size;
  },
  key(index: number) {
    return Array.from(storageMap.keys())[index] ?? null;
  },
  getItem(key: string) {
    return storageMap.has(key) ? storageMap.get(key)! : null;
  },
  setItem(key: string, value: string) {
    storageMap.set(key, String(value));
  },
  removeItem(key: string) {
    storageMap.delete(key);
  },
  clear() {
    storageMap.clear();
  },
};

(globalThis as any).CustomEvent = class CustomEvent<T = any> {
  type: string;
  detail: T;
  constructor(type: string, init?: { detail?: T }) {
    this.type = type;
    this.detail = init?.detail as T;
  }
};

(globalThis as any).window = {
  dispatchEvent(ev: { type: string; detail?: any }) {
    dispatchedEvents.push({ type: ev.type, detail: ev.detail });
    return true;
  },
  addEventListener() {},
  removeEventListener() {},
  setTimeout,
  clearTimeout,
};

import {
  ARCHIVE_SYNC_PREFIX,
  archiveSyncRecordId,
  collectDeviceGhostUids,
  compactArchiveBundleForCloud,
  mergeArchiveDomainBundles,
  migrateLocalArchivesToAccount,
  type ArchiveDomainEnvelope,
} from '../src/services/accountArchiveSync';
import {
  LOCAL_ARCHIVE_MUTATED_EVENT,
  getLocalAnchors,
  getLocalProtocolPresets,
  getLocalSpecimens,
  saveLocalAnchor,
  saveLocalProtocolPreset,
  saveLocalSpecimen,
  withCloudHydrationMuted,
} from '../src/services/localArchive';

test('archiveSyncRecordId uses reserved mimi_archive_sync_v1_ prefix', () => {
  const id = archiveSyncRecordId('specimens');
  assert.equal(id, `${ARCHIVE_SYNC_PREFIX}specimens`);
  assert.ok(id.startsWith('mimi_archive_sync_v1_'));
});

test('mergeArchiveDomainBundles preserves items from both desktop and phone without loss', () => {
  const desktopSpecimens = [
    {
      id: 'spec_desktop_1',
      ownerId: 'user_abc',
      title: 'Desktop Linen Swatch',
      category: 'Material',
      createdAt: 1000,
      updatedAt: 2000,
    },
    {
      id: 'spec_shared',
      ownerId: 'user_abc',
      title: 'Shared Specimen (Older Desktop Edit)',
      category: 'Material',
      createdAt: 1000,
      updatedAt: 2500,
    },
  ];
  const phoneSpecimens = [
    {
      id: 'spec_phone_1',
      ownerId: 'user_abc',
      title: 'Phone Street Texture',
      category: 'Reference',
      createdAt: 1500,
      updatedAt: 3000,
    },
    {
      id: 'spec_shared',
      ownerId: 'user_abc',
      title: 'Shared Specimen (Newer Phone Edit)',
      category: 'Material',
      createdAt: 1000,
      updatedAt: 4000,
    },
  ];

  const merged = mergeArchiveDomainBundles(
    'specimens',
    desktopSpecimens,
    phoneSpecimens,
    'user_abc'
  ) as any[];

  assert.equal(merged.length, 3);
  const byId = new Map(merged.map((item) => [item.id, item]));
  assert.equal(byId.get('spec_desktop_1')?.title, 'Desktop Linen Swatch');
  assert.equal(byId.get('spec_phone_1')?.title, 'Phone Street Texture');
  assert.equal(byId.get('spec_shared')?.title, 'Shared Specimen (Newer Phone Edit)');
});

test('compactArchiveBundleForCloud keeps oversized inline base64 payloads under Firestore limit while retaining URLs', () => {
  const hugeInline = `data:image/jpeg;base64,${'A'.repeat(300_000)}`;
  const envelope: ArchiveDomainEnvelope = {
    id: archiveSyncRecordId('specimens'),
    domain: 'specimens',
    ownerId: 'user_abc',
    schemaVersion: 1,
    updatedAt: Date.now(),
    payload: [
      {
        id: 'spec_heavy_1',
        title: 'Heavy Specimen 1',
        imageUrl: 'https://firebasestorage.googleapis.com/v0/b/mimi/o/spec1.jpg',
        assetDataUrl: hugeInline,
      },
      {
        id: 'spec_heavy_2',
        title: 'Heavy Specimen 2',
        imageUrl: 'https://firebasestorage.googleapis.com/v0/b/mimi/o/spec2.jpg',
        assetDataUrl: hugeInline,
      },
    ],
  };

  const compacted = compactArchiveBundleForCloud(envelope, 460_000);
  const bytes = new TextEncoder().encode(JSON.stringify(compacted)).length;
  assert.ok(bytes <= 460_000, `Expected compacted bundle <= 460KB, got ${bytes} bytes`);
  const items = compacted.payload as any[];
  assert.equal(items.length, 2);
  assert.equal(items[0].imageUrl, 'https://firebasestorage.googleapis.com/v0/b/mimi/o/spec1.jpg');
  assert.equal(items[0].assetDataUrl, '');
});

test('collectDeviceGhostUids discovers local ghost sessions and migrates local archives non-destructively into existing account', async () => {
  storageMap.clear();
  dispatchedEvents.length = 0;

  const ghostUid = 'ghost_phone_session_1';
  const accountUid = 'firebase_uid_verified_1';

  // User already has an account item on desktop
  saveLocalSpecimen(accountUid, {
    id: 'spec_existing_account',
    ownerId: accountUid,
    title: 'Existing Cloud Account Specimen',
    category: 'Material',
    createdAt: 5000,
    updatedAt: 5000,
  } as any);

  // User created local items on phone while in Ghost Mode
  saveLocalSpecimen(ghostUid, {
    id: 'spec_ghost_phone',
    ownerId: ghostUid,
    title: 'Ghost Phone Specimen',
    category: 'Garment',
    createdAt: 6000,
    updatedAt: 6000,
  } as any);

  saveLocalAnchor(ghostUid, {
    id: 'anchor_ghost_1',
    ownerId: ghostUid,
    label: 'Roman Travertine Reveal',
    anchorType: 'material',
    description: 'Ghost anchor note',
    approvalState: 'approved',
    createdAt: 6100,
    updatedAt: 6100,
  } as any);

  saveLocalProtocolPreset(
    {
      id: 'proto_ghost_custom',
      name: 'Nocturne Folio Grid',
      description: 'Custom layout preset',
      isBuiltin: false,
      createdAt: 6200,
      updatedAt: 6200,
    } as any,
    ghostUid
  );

  const discovered = collectDeviceGhostUids(accountUid);
  assert.ok(discovered.includes(ghostUid), `Expected ${ghostUid} in discovered ghost UIDs`);

  const migrated = await migrateLocalArchivesToAccount(ghostUid, accountUid);
  assert.ok(migrated.includes('specimens'));
  assert.ok(migrated.includes('anchors'));
  assert.ok(migrated.includes('protocols'));

  const targetSpecimens = getLocalSpecimens(accountUid);
  assert.ok(targetSpecimens.some((s) => s.id === 'spec_existing_account'));
  assert.ok(targetSpecimens.some((s) => s.id === 'spec_ghost_phone'));

  const targetAnchors = getLocalAnchors(accountUid);
  assert.ok(targetAnchors.some((a) => a.id === 'anchor_ghost_1'));

  const targetPresets = getLocalProtocolPresets(accountUid);
  assert.ok(targetPresets.some((p) => p.id === 'proto_ghost_custom'));
});

test('withCloudHydrationMuted suppresses local-archive mutation push events during cloud pulls', () => {
  dispatchedEvents.length = 0;

  withCloudHydrationMuted(() => {
    saveLocalSpecimen('firebase_uid_verified_2', {
      id: 'spec_from_cloud',
      ownerId: 'firebase_uid_verified_2',
      title: 'Pulled From Cloud',
      category: 'Reference',
      createdAt: 7000,
      updatedAt: 7000,
    } as any);
  });

  const mutedPushEvents = dispatchedEvents.filter((e) => e.type === LOCAL_ARCHIVE_MUTATED_EVENT);
  assert.equal(mutedPushEvents.length, 0);

  saveLocalSpecimen('firebase_uid_verified_2', {
    id: 'spec_local_edit',
    ownerId: 'firebase_uid_verified_2',
    title: 'Fresh User Edit',
    category: 'Reference',
    createdAt: 8000,
    updatedAt: 8000,
  } as any);

  const livePushEvents = dispatchedEvents.filter((e) => e.type === LOCAL_ARCHIVE_MUTATED_EVENT);
  assert.equal(livePushEvents.length, 1);
  assert.equal(livePushEvents[0].detail.domain, 'specimens');
  assert.equal(livePushEvents[0].detail.uid, 'firebase_uid_verified_2');
});

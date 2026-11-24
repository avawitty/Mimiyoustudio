import test from 'node:test';
import assert from 'node:assert/strict';
import type { MimiCharacter } from '../src/types';
import {
  buildDollRecordFromCharacter,
  saveMimiCharacterToCabinetWithResult,
} from '../src/services/characterPipeline';
import {
  DOLL_CABINET_UPDATED_EVENT,
  getLocalDolls,
  saveLocalDollWithResult,
} from '../src/services/localArchive';
import {
  canActorUseSpecimenLikeness,
  extractDollLikenessUsagePolicy,
} from '../src/utils/likenessUsage';

function installMockBrowserGlobals(options?: { maxBytesPerKey?: number }) {
  const store = new Map<string, string>();
  const dispatched: Array<{ type: string; detail?: unknown }> = [];

  const localStorageMock = {
    get length() {
      return store.size;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    setItem(key: string, value: string) {
      if (options?.maxBytesPerKey && value.length > options.maxBytesPerKey) {
        const err = new Error('QuotaExceededError');
        err.name = 'QuotaExceededError';
        throw err;
      }
      store.set(key, value);
    },
    removeItem(key: string) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
  };

  class MockCustomEvent {
    type: string;
    detail: unknown;
    constructor(type: string, init?: { detail?: unknown }) {
      this.type = type;
      this.detail = init?.detail;
    }
  }

  const windowMock = {
    localStorage: localStorageMock,
    dispatchEvent(evt: { type: string; detail?: unknown }) {
      dispatched.push(evt);
      return true;
    },
  };

  (globalThis as any).window = windowMock;
  (globalThis as any).localStorage = localStorageMock;
  (globalThis as any).CustomEvent = MockCustomEvent;

  return { store, dispatched };
}

function makeCharacter(overrides?: Partial<MimiCharacter>): MimiCharacter {
  return {
    id: 'doll_test_001',
    userId: 'ghost_f42c',
    displayName: 'Clara Voss',
    handle: 'clara_voss',
    baseImageUrl: 'data:image/jpeg;base64,' + 'A'.repeat(1200),
    codeImageUrl: 'data:image/jpeg;base64,' + 'A'.repeat(1200),
    profileImageUrl: 'data:image/jpeg;base64,' + 'A'.repeat(1200),
    userPhotoUrl: 'data:image/jpeg;base64,' + 'A'.repeat(1200),
    style: {
      finish: 'porcelain',
      clothingTone: 'ivory',
      simulationIntensity: 'subtle',
    },
    likenessUsage: {
      allowSelfGeneration: true,
      allowPublication: true,
      allowProfileAvatar: false,
      friendAccessMode: 'approved_friends',
      authorizedFriendHandles: ['julian', 'soren'],
    },
    likenessDescription: 'Dark bob hair, tortoiseshell frames, calm editorial poise',
    tier: 'ghost',
    characterVersion: 3,
    promptVersion: 'mimi_v3_confirmed_doll_likeness',
    createdAt: '2026-11-23T00:00:00.000Z',
    ...overrides,
  };
}

test('buildDollRecordFromCharacter creates a clean confirmed likeness without sculpt finish or micro-mosaic clutter', () => {
  const character = makeCharacter();
  const doll = buildDollRecordFromCharacter(character, 'ghost_f42c');

  assert.equal(doll.id, 'doll_test_001');
  assert.equal(doll.name, 'Clara Voss');
  assert.equal(doll.starTag, '*clara-voss');
  assert.equal(doll.visibility, 'clique');

  const combinedText = [
    doll.narrativeDossier,
    doll.passport.description,
    doll.passport.canonicalTitle,
    ...doll.appearanceTraits,
  ]
    .join(' ')
    .toLowerCase();

  assert.doesNotMatch(combinedText, /micro-mosaic|bodice|infinity stars|porcelain finish/);
  assert.ok(doll.appearanceTraits.includes('Dark bob hair'));

  const policy = extractDollLikenessUsagePolicy(doll);
  assert.equal(policy.allowProfileAvatar, false);
  assert.equal(policy.friendAccessMode, 'approved_friends');
  assert.deepEqual(policy.authorizedFriendHandles, ['julian', 'soren']);

  const allowedFriend = canActorUseSpecimenLikeness({
    ownerId: 'ghost_f42c',
    actorUid: 'friend_1',
    actorHandle: '@julian',
    policy,
    acceptedFriendHandles: ['julian'],
  });
  assert.equal(allowedFriend.allowed, true);

  const blockedStranger = canActorUseSpecimenLikeness({
    ownerId: 'ghost_f42c',
    actorUid: 'stranger_1',
    actorHandle: '@stranger',
    policy,
    acceptedFriendHandles: ['julian'],
  });
  assert.equal(blockedStranger.allowed, false);
});

test('saveMimiCharacterToCabinetWithResult persists to Doll Cabinet, deduplicates redundant images, and emits update event', () => {
  const { dispatched } = installMockBrowserGlobals();
  const character = makeCharacter();

  const { doll, dolls, writeResult } = saveMimiCharacterToCabinetWithResult(
    character,
    'ghost_f42c'
  );

  assert.equal(writeResult.ok, true);
  assert.ok(dolls.length >= 1);
  assert.equal(dolls[0].id, doll.id);

  // Deduplication keeps canonicalPortraitUrl and strips identical duplicate copies
  assert.ok(dolls[0].canonicalPortraitUrl?.startsWith('data:image/jpeg;base64,'));
  assert.equal(dolls[0].baseDollUrl, undefined);
  assert.deepEqual(dolls[0].additionalReferences, []);

  // Re-reading from Doll Cabinet returns the saved doll at the front of the list
  const loaded = getLocalDolls('ghost_f42c');
  assert.equal(loaded[0].id, doll.id);
  assert.equal(loaded[0].name, 'Clara Voss');
  assert.equal(loaded[0].starTag, '*clara-voss');

  // Emits live update event so Doll Cabinet refreshes immediately
  const updateEvt = dispatched.find((e) => e.type === DOLL_CABINET_UPDATED_EVENT);
  assert.ok(updateEvt, 'Expected DOLL_CABINET_UPDATED_EVENT to be dispatched');
});

test('getLocalDolls falls back to ghost_user bucket for ghost_* UIDs when specific bucket is empty', () => {
  installMockBrowserGlobals();
  const legacyGhostChar = makeCharacter({
    id: 'doll_legacy_ghost',
    displayName: 'Ghost Muse',
    handle: 'ghost_muse',
  });

  const { writeResult } = saveMimiCharacterToCabinetWithResult(
    legacyGhostChar,
    'ghost_user'
  );
  assert.equal(writeResult.ok, true);

  const fromSpecificGhostUid = getLocalDolls('ghost_abcd1234');
  assert.equal(fromSpecificGhostUid[0].id, 'doll_legacy_ghost');
  assert.equal(fromSpecificGhostUid[0].name, 'Ghost Muse');
});

test('saveLocalDollWithResult compacts gracefully on tight localStorage quota', () => {
  // Set quota tight enough to reject uncompacted alternate/userPhoto duplicates (6000+ chars each),
  // but large enough to succeed once aggressive compaction retains the primary confirmed likeness
  installMockBrowserGlobals({ maxBytesPerKey: 8000 });

  const base = buildDollRecordFromCharacter(
    makeCharacter({
      id: 'doll_quota_test',
      baseImageUrl: 'data:image/jpeg;base64,' + 'B'.repeat(6500),
      codeImageUrl: 'data:image/jpeg;base64,' + 'C'.repeat(1200),
      profileImageUrl: 'data:image/jpeg;base64,' + 'C'.repeat(1200),
      userPhotoUrl: 'data:image/jpeg;base64,' + 'B'.repeat(6500),
    }),
    'user_quota_1'
  );

  const { dolls, writeResult } = saveLocalDollWithResult(base, 'user_quota_1');
  assert.equal(writeResult.ok, true);
  assert.equal(dolls[0].id, 'doll_quota_test');
  assert.ok(dolls[0].canonicalPortraitUrl?.includes('C'.repeat(100)));
  assert.equal(dolls[0].baseDollUrl, undefined);
});

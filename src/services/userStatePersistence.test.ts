import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory } from 'fake-indexeddb';
import { readSavedState, writeSavedState, serializeProfile, deserializeProfile, reconcileProfile, assertRevision } from './userStatePersistence';
import { migrateTailorIdentity, chooseTailorState } from './tailorPersistence';
import { saveProfileLocally, getLocalProfile, saveLocalTasteVersions, getLocalTasteVersions } from './localArchive';
import type { TailorDraft } from './userStatePersistence';
import type { UserProfile, TasteProfileVersion } from '../types';

let storage: Map<string, string>;
beforeEach(() => {
  storage = new Map();
  Object.defineProperty(globalThis, 'indexedDB', { value: new IDBFactory(), configurable: true });
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => { storage.set(key, value); },
    removeItem: (key: string) => storage.delete(key),
  } });
});

const profile: UserProfile = {
  uid: 'alice', handle: 'alice', displayName: 'Alice', processingMode: 'movie',
  currentSeason: 'blooming', coreNeed: 'truth', createdAt: 10,
  photoURL: 'data:image/webp;base64,AAA', preferredLanguage: 'fr', discoverableByHandle: false,
  tasteProfile: { inspirations: 'x'.repeat(2000), keywords: 'linen', primary_palette: ['Porcelain', 'Ink'] },
  frequencyProfile: { version: 2, melancholy: 50, irony: 42, glamour: 68, grit: 55, esotericism: 86, updatedAt: 20 },
  celestialProfile: null,
};
const draft = {
  calibration: { visualVocabulary: ['scarpa'], materiality: ['linen'], creativeBoundaries: ['no neon'], commencerSlots: [{ slotIndex: 0, imageUrl: 'data:image/png;base64,AAA', visionNote: 'My reference' }] },
  brand: { brandName: 'Personal Studio', logoUrl: 'data:image/png;base64,BBB' },
  customFonts: [{ name: 'Own Font', url: 'data:font/woff2;base64,CCC', source: 'upload' }],
  manifestationUrl: 'https://example.com/portrait.webp', versions: [],
} as unknown as TailorDraft;

test('account serialization preserves every editable field and excludes entitlement claims', () => {
  const json = serializeProfile({ ...profile, tier: 'sovereign' as any, cloudRevision: 3 });
  assert.deepEqual(deserializeProfile(json, 'alice'), profile);
  assert.equal(JSON.parse(json).tier, undefined);
  assert.throws(() => deserializeProfile(json, 'bob'), /invalid/);
});

test('same-account pending edits survive login; another account never receives them', () => {
  const pending = { ...profile, displayName: 'New name', syncStatus: 'local' as const };
  assert.equal(reconcileProfile(pending, profile).displayName, 'New name');
  assert.equal(reconcileProfile(pending, { ...profile, uid: 'bob', displayName: 'Bob' }).displayName, 'Bob');
  assert.equal(reconcileProfile(profile, { ...profile, displayName: undefined }).preferredLanguage, 'fr');
});

test('local profile cache remains isolated across account switches', () => {
  saveProfileLocally(profile);
  saveProfileLocally({ ...profile, uid: 'bob', displayName: 'Bob' });
  assert.equal(getLocalProfile('alice')?.displayName, 'Alice');
  assert.equal(getLocalProfile('bob')?.displayName, 'Bob');
  assert.equal(getLocalProfile('charlie'), null);
});

test('complete Tailor draft, images, fonts and history survive reopening the vault', async () => {
  await writeSavedState('alice', 'tailor', draft, 4, true);
  assert.deepEqual((await readSavedState('alice', 'tailor'))?.payload, draft);
  assert.equal(await readSavedState('bob', 'tailor'), null);
  const local = await readSavedState<TailorDraft>('alice', 'tailor');
  assert.equal(chooseTailorState(local, { revision: 5, payload: JSON.stringify({ ...draft, brand: {} }) }), local);
});

test('guest migration retains original and never replaces an existing account draft', async () => {
  await writeSavedState('ghost_1', 'tailor', draft);
  const accountDraft = { ...draft, brand: { brandName: 'Existing Account' } };
  await writeSavedState('alice', 'tailor', accountDraft, 8, false);
  await migrateTailorIdentity('ghost_1', 'alice');
  assert.deepEqual((await readSavedState('alice', 'tailor'))?.payload, accountDraft);
  assert.deepEqual((await readSavedState('alice', 'tailor_import_ghost_1'))?.payload, draft);
  assert.deepEqual((await readSavedState('ghost_1', 'tailor'))?.payload, draft);
  await migrateTailorIdentity('ghost_1', 'bob');
  assert.deepEqual((await readSavedState('bob', 'tailor'))?.payload, draft);
});

test('version history is not silently truncated after twenty contributions', () => {
  const versions = Array.from({ length: 25 }, (_, i) => ({ id: `version_${i}` })) as TasteProfileVersion[];
  saveLocalTasteVersions(versions, 'alice');
  assert.equal(getLocalTasteVersions('alice').length, 25);
});

test('failed local writes reject instead of reporting success and retain prior data', async () => {
  Object.defineProperty(globalThis, 'indexedDB', { value: undefined, configurable: true });
  await writeSavedState('alice', 'tailor', draft);
  const previous = new Map(storage);
  localStorage.setItem = () => { throw new DOMException('Quota exceeded', 'QuotaExceededError'); };
  await assert.rejects(writeSavedState('alice', 'tailor', { ...draft, brand: {} }), /Could not save/);
  assert.deepEqual(storage, previous);
  assert.throws(() => saveProfileLocally(profile), /Could not save/);
});

test('stale cloud revisions are rejected rather than silently overwriting new contributions', () => {
  assert.doesNotThrow(() => assertRevision(4, 4));
  assert.throws(() => assertRevision(3, 4), /newer version/);
});

test('legacy guest versions and separately saved contact sheets migrate without losing source data', async () => {
  const version = { id: 'legacy_v1', ownerId: 'ghost_legacy', calibration: draft.calibration } as TasteProfileVersion;
  saveLocalTasteVersions([version], 'ghost_legacy');
  localStorage.setItem('mimi_contact_sheet_saved_ghost_legacy', JSON.stringify(draft.calibration.commencerSlots));
  await migrateTailorIdentity('ghost_legacy', 'alice');
  const migrated = await readSavedState<TailorDraft>('alice', 'tailor');
  assert.equal(migrated?.payload.versions[0].ownerId, 'alice');
  assert.deepEqual(migrated?.payload.calibration.commencerSlots, draft.calibration.commencerSlots);
  assert.equal(getLocalTasteVersions('ghost_legacy')[0].id, 'legacy_v1');
});

test('Tailor acknowledgements change metadata without replacing a newer draft or revision', async () => {
  const { acknowledgeSavedState, acceptRemoteSavedState } = await import('./userStatePersistence');
  const sent = await writeSavedState('ack-account', 'tailor', draft, 1, true);
  const latest = { ...draft, brand: { brandName: 'Later contribution' } };
  await writeSavedState('ack-account', 'tailor', latest, 3, false);
  const ack = await acknowledgeSavedState('ack-account', 'tailor', sent, 2);
  assert.deepEqual(ack.payload, latest); assert.equal(ack.revision, 3); assert.equal(ack.pending, false);
  const delayedRead = await acceptRemoteSavedState('ack-account', 'tailor', draft, 1);
  assert.deepEqual(delayedRead.payload, latest); assert.equal(delayedRead.revision, 3);
});

test('Tailor local writes retain their invocation order across mounted instances', async () => {
  const first = writeSavedState('ordered-tailor', 'tailor', draft, 4, true);
  const latest = { ...draft, brand: { brandName: 'Latest instance' } };
  const second = writeSavedState('ordered-tailor', 'tailor', latest, 0, true);
  await Promise.all([first, second]);
  const saved = await readSavedState<TailorDraft>('ordered-tailor', 'tailor');
  assert.deepEqual(saved?.payload, latest); assert.equal(saved?.revision, 4);
});

test('a mismatched account-state fallback is retained but cannot be loaded as another owner', async () => {
  Object.defineProperty(globalThis, 'indexedDB', { value: undefined, configurable: true });
  const key = 'mimi_user_state_v1_alice_tailor';
  storage.set(key, JSON.stringify({ mutationId: key, uid: 'bob', payload: draft, revision: 1, pending: true, createdAt: 1 }));
  await assert.rejects(readSavedState('alice', 'tailor'), /ownership/);
  await assert.rejects(writeSavedState('alice', 'tailor', draft), /ownership/);
  assert.equal(JSON.parse(storage.get(key)!).uid, 'bob');
});

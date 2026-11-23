import test, { beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { JSDOM } from 'jsdom';
import { IDBFactory } from 'fake-indexeddb';
import { renderHook, act, waitFor, cleanup } from '@testing-library/react';
import { useTailorPersistence } from '../hooks/useTailorPersistence';
import { readSavedState, writeSavedState, assertRevision, type TailorDraft } from './userStatePersistence';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost' });
Object.defineProperty(globalThis, 'window', { value: dom.window, configurable: true });
Object.defineProperty(globalThis, 'document', { value: dom.window.document, configurable: true });
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
Object.defineProperty(globalThis, 'localStorage', { value: dom.window.localStorage, configurable: true });
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
beforeEach(() => {
  Object.defineProperty(globalThis, 'indexedDB', { value: new IDBFactory(), configurable: true });
  localStorage.clear();
});
afterEach(cleanup);

const baseline = { calibration: { visualVocabulary: ['stone'], commencerSlots: [] }, brand: { brandName: 'My studio' }, customFonts: [], manifestationUrl: '', versions: [] } as unknown as TailorDraft;
function mount(cloud: Parameters<typeof useTailorPersistence>[3]) {
  return renderHook(() => {
    const [draft, setDraft] = React.useState(baseline);
    return { draft, setDraft, ...useTailorPersistence('alice', draft, setDraft, cloud) };
  });
}

test('opening a synced Tailor restores the draft without manufacturing unsaved changes', async () => {
  await writeSavedState('alice', 'tailor', baseline, 2, false);
  let saves = 0;
  const cloud = {
    load: async () => ({ revision: 2, payload: JSON.stringify(baseline) }),
    save: async () => { saves++; return 3; },
  };
  const hook = mount(cloud);
  await waitFor(() => assert.equal(hook.result.current.ready, true));
  assert.deepEqual(hook.result.current.draft, baseline);
  assert.equal((await readSavedState('alice', 'tailor'))?.pending, false);
  assert.equal(saves, 0);
});

test('navigating away before cloud debounce preserves the entire unfinished draft locally', async () => {
  const cloud = { load: async () => null, save: async () => 1 };
  const hook = mount(cloud);
  await waitFor(() => assert.equal(hook.result.current.ready, true));
  const edited = { ...baseline, brand: { brandName: 'Unapproved edit' } };
  act(() => hook.result.current.setDraft(edited));
  hook.unmount();
  await waitFor(async () => assert.deepEqual((await readSavedState('alice', 'tailor'))?.payload, edited));
});

test('a failed or conflicting cloud save retains pending edits and exposes failure', async () => {
  await writeSavedState('alice', 'tailor', baseline, 2, false);
  const cloud = {
    load: async () => ({ revision: 2, payload: JSON.stringify(baseline) }),
    save: async (_uid: string, _kind: string, _payload: string, revision: number) => { assertRevision(revision, 3); return 4; },
  };
  const hook = mount(cloud);
  await waitFor(() => assert.equal(hook.result.current.ready, true));
  const edited = { ...baseline, brand: { brandName: 'Offline work' } };
  act(() => hook.result.current.setDraft(edited));
  await act(async () => { await assert.rejects(hook.result.current.save(), /newer version/); });
  assert.match(hook.result.current.status, /Save needs attention/);
  const retained = await readSavedState<TailorDraft>('alice', 'tailor');
  assert.deepEqual(retained?.payload, edited);
  assert.equal(retained?.pending, true);
});

test('edits made during an in-flight save are retained and are not marked synced', async () => {
  await writeSavedState('alice', 'tailor', baseline, 2, false);
  let finish: (value: number) => void = () => {};
  const cloud = {
    load: async () => ({ revision: 2, payload: JSON.stringify(baseline) }),
    save: async () => new Promise<number>(resolve => { finish = resolve; }),
  };
  const hook = mount(cloud);
  await waitFor(() => assert.equal(hook.result.current.ready, true));
  let saving: Promise<void>;
  act(() => { saving = hook.result.current.save(); });
  await waitFor(() => assert.match(hook.result.current.status, /Syncing/));
  const edited = { ...baseline, brand: { brandName: 'Newer edit' } };
  act(() => hook.result.current.setDraft(edited));
  await act(async () => { finish(3); await saving!; });
  const retained = await readSavedState<TailorDraft>('alice', 'tailor');
  assert.deepEqual(retained?.payload, edited);
  assert.equal(retained?.pending, true);
});

test('an old Tailor instance finishing a save cannot overwrite the remounted instance contribution', async () => {
  await writeSavedState('alice', 'tailor', baseline, 1, false);
  let finish: (value: number) => void = () => {};
  let firstSent = false;
  let revision = 1;
  let payload = JSON.stringify(baseline);
  const received: string[] = [];
  const cloud = {
    load: async () => ({ revision, payload }),
    save: async (_uid: string, _kind: string, value: string, expected: number) => {
      assertRevision(expected, revision);
      revision++; payload = value; received.push(JSON.parse(value).brand.brandName);
      if (!firstSent) { firstSent = true; return new Promise<number>(resolve => { finish = resolve; }); }
      return revision;
    },
  };
  const old = mount(cloud);
  await waitFor(() => assert.equal(old.result.current.ready, true));
  act(() => old.result.current.setDraft({ ...baseline, brand: { brandName: 'Old contribution' } }));
  let saving: Promise<void>;
  act(() => { saving = old.result.current.save(); });
  await waitFor(() => assert.equal(firstSent, true));
  old.unmount();
  const current = mount(cloud);
  await waitFor(() => assert.equal(current.result.current.ready, true));
  act(() => current.result.current.setDraft({ ...baseline, brand: { brandName: 'Newest contribution' } }));
  await waitFor(async () => assert.equal((await readSavedState<TailorDraft>('alice', 'tailor'))?.payload.brand.brandName, 'Newest contribution'));
  let latestSave: Promise<void>;
  act(() => { latestSave = current.result.current.save(); });
  await act(async () => { finish(2); await saving!; await latestSave!; });
  const saved = await readSavedState<TailorDraft>('alice', 'tailor');
  assert.equal(saved?.payload.brand.brandName, 'Newest contribution');
  assert.equal(saved?.revision, 3); assert.equal(saved?.pending, false);
  assert.deepEqual(received, ['Old contribution', 'Newest contribution']);
});

test('reverting to the last synced Tailor value before debounce preserves the revert on navigation', async () => {
  await writeSavedState('alice', 'tailor', baseline, 2, false);
  const cloud = { load: async () => ({ revision: 2, payload: JSON.stringify(baseline) }), save: async () => 3 };
  const hook = mount(cloud);
  await waitFor(() => assert.equal(hook.result.current.ready, true));
  act(() => hook.result.current.setDraft({ ...baseline, brand: { brandName: 'Intermediate contribution' } }));
  await waitFor(async () => assert.equal((await readSavedState<TailorDraft>('alice', 'tailor'))?.payload.brand.brandName, 'Intermediate contribution'));
  act(() => hook.result.current.setDraft(baseline)); hook.unmount();
  await waitFor(async () => assert.deepEqual((await readSavedState<TailorDraft>('alice', 'tailor'))?.payload, baseline));
  const reopened = mount(cloud);
  await waitFor(() => assert.equal(reopened.result.current.ready, true));
  assert.deepEqual(reopened.result.current.draft, baseline);
});

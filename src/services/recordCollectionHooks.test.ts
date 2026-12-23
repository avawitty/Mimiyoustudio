import test, { beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { JSDOM } from 'jsdom';
import { IDBFactory } from 'fake-indexeddb';
import { renderHook, act, waitFor, cleanup } from '@testing-library/react';
import { useRecordCollection } from '../hooks/useRecordCollection';
import { useRecordDraft } from '../hooks/useRecordDraft';
import { fetchAuthoredCollection } from './collectionPersistence';
import { saveWorkspaceRecord, workspaceRecords } from './workspaceRecords';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost' });
Object.defineProperty(globalThis, 'window', { value: dom.window, configurable: true });
Object.defineProperty(globalThis, 'document', { value: dom.window.document, configurable: true });
Object.defineProperty(globalThis, 'CustomEvent', { value: dom.window.CustomEvent, configurable: true });
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
Object.defineProperty(globalThis, 'localStorage', { value: dom.window.localStorage, configurable: true });
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
beforeEach(() => { Object.defineProperty(globalThis, 'indexedDB', { value: new IDBFactory(), configurable: true }); localStorage.clear(); });
afterEach(cleanup);

test('collection hooks restore full authored records and persist changes without saving demo defaults on mount', async () => {
  const defaults = () => [{ id: 'demo', title: 'Demo reference' }];
  const hook = renderHook(() => useRecordCollection('ghost_hook_collection', 'wardrobe', defaults));
  await waitFor(() => assert.equal(hook.result.current.ready, true));
  assert.equal((await workspaceRecords.records('ghost_hook_collection', 'wardrobe')).length, 0);
  act(() => hook.result.current.setItems([{ id: 'personal', title: 'My coat' }]));
  await waitFor(async () => assert.equal((await fetchAuthoredCollection<any>('ghost_hook_collection', 'wardrobe'))[0]?.title, 'My coat'));
  hook.unmount();
  const reopened = renderHook(() => useRecordCollection('ghost_hook_collection', 'wardrobe', defaults));
  await waitFor(() => assert.equal(reopened.result.current.ready, true));
  assert.equal(reopened.result.current.items[0].title, 'My coat');
});

test('switching accounts in a mounted collection hook never copies the previous account items', async () => {
  await saveWorkspaceRecord('ghost_hook_a', 'wardrobe', { id: 'coat', title: 'A personal coat' });
  const hook = renderHook(({ uid }) => useRecordCollection<{ id: string; title: string }>(uid, 'wardrobe'), { initialProps: { uid: 'ghost_hook_a' } });
  await waitFor(() => assert.equal(hook.result.current.ready, true));
  act(() => hook.result.current.setItems([{ id: 'coat', title: 'A edited coat' }]));
  hook.rerender({ uid: 'ghost_hook_b' });
  await waitFor(() => assert.equal(hook.result.current.ready, true));
  assert.deepEqual(hook.result.current.items, []);
  assert.deepEqual(await fetchAuthoredCollection('ghost_hook_b', 'wardrobe'), []);
});

test('manual checkpoints and autosave share the same draft observation token and ordered save queue', async () => {
  const hook = renderHook(() => {
    const [draft, setDraft] = React.useState({ id: 'current', title: 'Original', thesis: 'Authored thesis' });
    return { draft, setDraft, ...useRecordDraft('ghost_hook_draft', 'editCompilations', draft, setDraft) };
  });
  await waitFor(() => assert.equal(hook.result.current.ready, true));
  const checkpoint = { ...hook.result.current.draft, title: 'Manual checkpoint' };
  await act(async () => { await hook.result.current.saveNow(checkpoint); hook.result.current.setDraft(checkpoint); });
  const edited = { ...checkpoint, thesis: 'Later contribution' };
  act(() => hook.result.current.setDraft(edited));
  await waitFor(async () => assert.equal((await workspaceRecords.records('ghost_hook_draft', 'editCompilations'))[0]?.data.thesis, 'Later contribution'));
  assert.equal(hook.result.current.error, '');
});

test('a stale manual Edit save rejects before replacing a completed compilation or report', async () => {
  const { saveEditCompilation } = await import('./collectionPersistence');
  const { buildDefaultCompilation } = await import('../utils/editIntelligenceDesk');
  const uid = 'ghost_stale_manual';
  const original = buildDefaultCompilation([]);
  const hook = renderHook(() => {
    const [draft, setDraft] = React.useState({ id: 'current_edit', compilation: original });
    return { ...useRecordDraft(uid, 'editCompilations', draft, setDraft) };
  });
  await waitFor(() => assert.equal(hook.result.current.ready, true));
  await waitFor(async () => assert.ok((await workspaceRecords.records(uid, 'editCompilations', false)).find(value => value.id === 'current_edit')));
  await saveWorkspaceRecord(uid, 'editCompilations', { id: 'current_edit', compilation: { ...original, title: 'Newer tab draft' } });
  await saveWorkspaceRecord(uid, 'editCompilations', { ...original, title: 'Newer tab compilation' });
  await saveWorkspaceRecord(uid, 'editReports', { id: 'latest-report', title: 'Newer tab report' });
  await assert.rejects(async () => {
    await hook.result.current.saveNow({ id: 'current_edit', compilation: original });
    await saveEditCompilation(uid, original, [], { id: 'latest-report', title: 'Stale report' } as any, true);
  }, /another tab/);
  assert.equal((await workspaceRecords.records(uid, 'editCompilations', false)).find(value => value.id === original.id)!.data.title, 'Newer tab compilation');
  assert.equal((await workspaceRecords.records(uid, 'editReports', false))[0].data.title, 'Newer tab report');
});

test('worktable_active conflict reports errorKind conflict, pauses loop on dismissError, and recovers via saveCurrentOverConflict', async () => {
  const uid = 'ghost_worktable_conflict';
  await saveWorkspaceRecord(uid, 'worktable', { id: 'worktable_active', input: 'Initial saved draft' });
  const hook = renderHook(() => {
    const [draft, setDraft] = React.useState({ id: 'worktable_active', input: '' });
    return { draft, setDraft, ...useRecordDraft(uid, 'worktable', draft, setDraft, true, undefined, 25) };
  });
  await waitFor(() => assert.equal(hook.result.current.ready, true));
  await waitFor(() => assert.equal(hook.result.current.draft.input, 'Initial saved draft'));

  // Simulate another tab updating worktable_active.
  await saveWorkspaceRecord(uid, 'worktable', { id: 'worktable_active', input: 'Other tab update' });

  act(() => hook.result.current.setDraft({ id: 'worktable_active', input: 'My current edits' }));
  await waitFor(() => assert.equal(hook.result.current.errorKind, 'conflict'));
  assert.match(hook.result.current.error, /another tab/);

  // Dismissing a conflict banner keeps user edits and stops autosave from immediately re-throwing.
  act(() => hook.result.current.dismissError());
  assert.equal(hook.result.current.error, '');
  assert.equal(hook.result.current.errorKind, null);
  await new Promise(resolve => setTimeout(resolve, 60));
  assert.equal(hook.result.current.error, '');
  assert.equal((await workspaceRecords.records(uid, 'worktable', false)).find(r => r.id === 'worktable_active')!.data.input, 'Other tab update');

  // Explicitly choosing Keep My Edits & Save syncs the latest changeId and commits current edits.
  await act(async () => {
    await hook.result.current.saveCurrentOverConflict();
  });
  assert.equal(hook.result.current.error, '');
  assert.equal(hook.result.current.errorKind, null);
  assert.equal((await workspaceRecords.records(uid, 'worktable', false)).find(r => r.id === 'worktable_active')!.data.input, 'My current edits');
});


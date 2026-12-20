import test, { beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { JSDOM } from 'jsdom';
import { IDBFactory } from 'fake-indexeddb';
import { renderHook, act, waitFor, cleanup } from '@testing-library/react';
import { openVaultDatabase } from '../src/services/idbVault';
import { useRecordDraft } from '../src/hooks/useRecordDraft';
import { workspaceRecords, saveWorkspaceRecord } from '../src/services/workspaceRecords';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost' });
Object.defineProperty(globalThis, 'window', { value: dom.window, configurable: true });
Object.defineProperty(globalThis, 'document', { value: dom.window.document, configurable: true });
Object.defineProperty(globalThis, 'CustomEvent', { value: dom.window.CustomEvent, configurable: true });
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
Object.defineProperty(globalThis, 'localStorage', { value: dom.window.localStorage, configurable: true });
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

beforeEach(() => {
  Object.defineProperty(globalThis, 'indexedDB', { value: new IDBFactory(), configurable: true });
  localStorage.clear();
});
afterEach(cleanup);

function collectTsxFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectTsxFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.tsx')) {
      results.push(full);
    }
  }
  return results;
}

test('no UI component wraps inputs in a blocking <fieldset disabled={...}> lock', () => {
  const root = process.cwd();
  const files = [
    path.join(root, 'src', 'App.tsx'),
    ...collectTsxFiles(path.join(root, 'src', 'components')),
  ];
  const violations: string[] = [];
  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    if (/<fieldset\b[^>]*\bdisabled\b/i.test(content)) {
      violations.push(path.relative(root, file));
    }
  }
  assert.deepEqual(
    violations,
    [],
    `Found blocking <fieldset disabled> wrapper(s) that can freeze all inputs on slow/failed hydration: ${violations.join(', ')}`
  );
});

test('openVaultDatabase recovers cleanly when IndexedDB hangs without firing callbacks', async () => {
  const hungIdb = {
    open: () => ({} as IDBOpenDBRequest),
  } as unknown as IDBFactory;

  const startedAt = Date.now();
  const result = await openVaultDatabase({ indexedDBRef: hungIdb, timeoutMs: 80 });
  const elapsedMs = Date.now() - startedAt;

  assert.equal(result.ok, false);
  assert.equal(result.error?.reason, 'idb_blocked');
  assert.ok(elapsedMs < 600, `Expected hung IndexedDB open to time out quickly, took ${elapsedMs}ms`);
});

test('useRecordDraft surfaces a non-blocking timeout error and allows immediate dismissal when hydration stalls', async () => {
  const originalList = workspaceRecords.list.bind(workspaceRecords);
  (workspaceRecords as any).list = () => new Promise(() => {});

  try {
    const hook = renderHook(() => {
      const [draft, setDraft] = React.useState({ id: 'stalled_draft', text: 'Fresh thought' });
      return {
        draft,
        setDraft,
        ...useRecordDraft('ghost_timeout_test', 'worktable', draft, setDraft, true, undefined, 50, 80),
      };
    });

    await waitFor(
      () => {
        assert.match(hook.result.current.error, /timed out/i);
      },
      { timeout: 1000 }
    );

    act(() => {
      hook.result.current.dismissError();
    });

    assert.equal(hook.result.current.error, '');
    assert.equal(hook.result.current.ready, true);
  } finally {
    (workspaceRecords as any).list = originalList;
  }
});

test('useRecordDraft never clobbers text the user typed while async draft hydration was in flight', async () => {
  const uid = 'ghost_live_typing_guard';
  await saveWorkspaceRecord(uid, 'worktable', { id: 'live_session', text: 'Old persisted text' });

  const originalList = workspaceRecords.list.bind(workspaceRecords);
  let releaseHydration!: () => void;
  const gate = new Promise<void>((resolve) => {
    releaseHydration = resolve;
  });

  (workspaceRecords as any).list = async (...args: [string, any]) => {
    await gate;
    return originalList(...args);
  };

  try {
    const hook = renderHook(() => {
      const [draft, setDraft] = React.useState({ id: 'live_session', text: '' });
      return {
        draft,
        setDraft,
        ...useRecordDraft(uid, 'worktable', draft, setDraft, true, undefined, 50, 2000),
      };
    });

    // User begins typing immediately before cloud/IDB hydration resolves
    act(() => {
      hook.result.current.setDraft({ id: 'live_session', text: 'User typed this immediately' });
    });

    // Now delayed hydration finishes
    releaseHydration();

    await waitFor(() => assert.equal(hook.result.current.ready, true));
    assert.equal(hook.result.current.draft.text, 'User typed this immediately');
  } finally {
    (workspaceRecords as any).list = originalList;
  }
});

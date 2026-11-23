import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { JSDOM } from 'jsdom';
import { renderHook, act, waitFor, cleanup } from '@testing-library/react';
import { useAutoSave } from '../hooks/useAutoSave';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost' });
Object.defineProperty(globalThis, 'window', { value: dom.window, configurable: true });
Object.defineProperty(globalThis, 'document', { value: dom.window.document, configurable: true });
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

test('autosave ignores equivalent object renders, awaits persistence, and does not loop on status updates', async () => {
  let calls = 0;
  let finish: () => void = () => {};
  const save = async () => { calls++; await new Promise<void>(resolve => { finish = resolve; }); };
  const hook = renderHook(({ text }) => useAutoSave({ text }, save, 10), { initialProps: { text: 'initial' } });
  hook.rerender({ text: 'initial' });
  await act(() => pause(30));
  assert.equal(calls, 0);
  hook.rerender({ text: 'edited' });
  await waitFor(() => assert.equal(hook.result.current, 'saving'));
  assert.equal(calls, 1);
  await act(async () => finish());
  await waitFor(() => assert.equal(hook.result.current, 'saved'));
  await act(() => pause(50));
  assert.equal(calls, 1);
  cleanup();
});

test('navigation before the debounce flushes the latest contribution', async () => {
  const saved: string[] = [];
  const hook = renderHook(({ text }) => useAutoSave({ text }, async val => { saved.push(val.text); }, 1000), { initialProps: { text: 'initial' } });
  hook.rerender({ text: 'latest edit' });
  hook.unmount();
  await pause(10);
  assert.deepEqual(saved, ['latest edit']);
  cleanup();
});

test('guest portrait files become durable data URLs rather than session-only blob URLs', async () => {
  Object.defineProperty(globalThis, 'FileReader', { value: dom.window.FileReader, configurable: true });
  const { uploadMediaToStorage } = await import('./firebase');
  const file = new dom.window.Blob(['portrait bytes'], { type: 'image/png' });
  const url = await uploadMediaToStorage('ghost_portrait', 'portraits', file as unknown as Blob);
  assert.match(url, /^data:image\/png;base64,/);
  assert.equal(Buffer.from(url.split(',')[1], 'base64').toString(), 'portrait bytes');
});

test('reverting to the original content during an in-flight save persists the revert afterward', async () => {
  const saved: string[] = [];
  let finish: () => void = () => {};
  const hook = renderHook(({ text }) => useAutoSave({ text }, async value => {
    saved.push(value.text);
    if (value.text === 'B') await new Promise<void>(resolve => { finish = resolve; });
  }, 10), { initialProps: { text: 'A' } });
  hook.rerender({ text: 'B' });
  await waitFor(() => assert.deepEqual(saved, ['B']));
  hook.rerender({ text: 'A' });
  await act(async () => finish());
  await waitFor(() => assert.deepEqual(saved, ['B', 'A']));
  await waitFor(() => assert.equal(hook.result.current, 'saved'));
  cleanup();
});

test('navigation during an in-flight save still flushes a revert to the original content', async () => {
  const saved: string[] = [];
  let finish: () => void = () => {};
  const hook = renderHook(({ text }) => useAutoSave({ text }, async value => {
    saved.push(value.text);
    if (value.text === 'B') await new Promise<void>(resolve => { finish = resolve; });
  }, 10), { initialProps: { text: 'A' } });
  hook.rerender({ text: 'B' });
  await waitFor(() => assert.deepEqual(saved, ['B']));
  hook.rerender({ text: 'A' }); hook.unmount(); finish();
  await waitFor(() => assert.deepEqual(saved, ['B', 'A']));
});

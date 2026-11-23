import test from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory } from 'fake-indexeddb';
import { JSDOM } from 'jsdom';
import { writeSavedState, type TailorDraft } from './userStatePersistence';
import { loadAccountTypography } from './accountTypography';

test('saved account typography restores uploaded font bytes and excludes another account or the old global font', async () => {
  const dom = new JSDOM('', { url: 'http://localhost' });
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: dom.window.localStorage });
  Object.defineProperty(globalThis, 'document', { configurable: true, value: dom.window.document });
  Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: new IDBFactory() });
  const installed = new Set();
  Object.defineProperty(document, 'fonts', { configurable: true, value: installed });
  const loaded: string[] = [];
  Object.defineProperty(globalThis, 'FontFace', { configurable: true, value: class {
    constructor(public name: string, public source: string) {}
    async load() { loaded.push(this.source); return this; }
  } });
  localStorage.setItem('mimi_brand_typography', 'Old global font');
  const draft = { brand: { brandTypography: 'My account font' }, customFonts: [{ name: 'My account font', source: 'upload', url: 'data:font/woff2;base64,QUJD' }] } as unknown as TailorDraft;
  await writeSavedState('typography-alice', 'tailor', draft);
  assert.equal(await loadAccountTypography('typography-alice'), 'My account font');
  assert.match(loaded[0], /data:font\/woff2;base64,QUJD/); assert.equal(installed.size, 1);
  assert.equal(await loadAccountTypography('typography-bob'), '');
});

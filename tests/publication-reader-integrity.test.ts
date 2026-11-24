import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { JSDOM } from 'jsdom';
import { render, cleanup, waitFor } from '@testing-library/react';
import { PublishedZineReader } from '../src/components/PublishedZineReader';
import { saveZineLocally } from '../src/services/localArchive';
import type { ZineMetadata } from '../src/types';

test('a withdrawn server edition never falls back to a stale locally published copy', async () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://example.com/z/withdrawn' });
  const names = ['window', 'document', 'navigator', 'localStorage'] as const;
  const previous = new Map(names.map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
  const originalFetch = globalThis.fetch;
  for (const name of names) Object.defineProperty(globalThis, name, { configurable: true, value: dom.window[name] });
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  try {
    saveZineLocally({ id: 'withdrawn', userId: 'ghost_reader_fixture', title: 'Stale private content must not render', slug: 'withdrawn', isPublic: true, visibility: 'public', content: { title: 'Stale private content must not render', pages: [] } } as unknown as ZineMetadata, 'ghost_reader_fixture');
    for (const status of [404, 503]) {
      globalThis.fetch = async () => new Response(JSON.stringify({ error: 'Not available' }), { status });
      const view = render(React.createElement(PublishedZineReader, { slugOrToken: 'withdrawn' }));
      await waitFor(() => assert.ok(view.queryByText('Unresolved Publication')));
      assert.ok(!view.container.textContent?.includes('Stale private content must not render'));
      if (status === 503) assert.ok(view.queryByText('PUBLICATION TEMPORARILY UNAVAILABLE'));
      else assert.ok(view.queryByText('404 · EDITION NOT FOUND OR PRIVATE'));
      view.unmount();
    }
  } finally {
    cleanup(); globalThis.fetch = originalFetch;
    for (const [name, descriptor] of previous) { if (descriptor) Object.defineProperty(globalThis, name, descriptor); else Reflect.deleteProperty(globalThis, name); }
    dom.window.close();
  }
});

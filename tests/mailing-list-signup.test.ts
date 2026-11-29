import test from 'node:test';
import assert from 'node:assert/strict';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import { MailingListSignup } from '../src/components/MailingListSignup';

test('visitor and account-holder signup requests are explicit, show subscription success or error, and never create accounts', async t => {
  const dom = new JSDOM('<!doctype html><div id="root"></div>', { url: 'https://mimi.you' });
  const previous = Object.fromEntries(['window', 'document', 'IS_REACT_ACT_ENVIRONMENT'].map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  Object.defineProperty(globalThis, 'window', { configurable: true, value: dom.window });
  Object.defineProperty(globalThis, 'document', { configurable: true, value: dom.window.document });
  Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { configurable: true, value: true });
  const originalFetch = globalThis.fetch;
  const requests: { url: string; body: any }[] = [];
  let fail = false;
  globalThis.fetch = (async (url, init) => {
    requests.push({ url: String(url), body: JSON.parse(String(init?.body)) });
    return fail ? Response.json({ error: 'Please try again later.' }, { status: 503 })
      : Response.json({ message: 'You’re on the list! Unsubscribe at any time.' }, { status: 200 });
  }) as typeof fetch;
  const root = createRoot(dom.window.document.getElementById('root')!);
  t.after(async () => {
    await act(() => root.unmount());
    globalThis.fetch = originalFetch;
    for (const [key, descriptor] of Object.entries(previous)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete (globalThis as any)[key];
    }
    dom.window.close();
  });
  await act(() => root.render(React.createElement(MailingListSignup, { email: 'member@example.com' })));
  const input = document.querySelector('input[type=email]') as HTMLInputElement;
  assert.equal(input.value, 'member@example.com');
  assert.equal(requests.length, 0, 'rendering an existing user never subscribes them');
  assert.match(document.body.textContent!, /No account or confirmation email needed/);
  await act(async () => { document.querySelector('form')!.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true })); });
  assert.deepEqual(requests, [{ url: '/api/mailing-list/subscribe', body: { email: 'member@example.com', consent: true, website: '' } }]);
  assert.match(document.querySelector('[role=status]')!.textContent!, /on the list/);
  fail = true;
  await act(async () => { document.querySelector('form')!.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true })); });
  assert.match(document.querySelector('[role=alert]')!.textContent!, /try again/);
  assert.equal((document.querySelector('button') as HTMLButtonElement).disabled, false);
  await act(() => root.render(React.createElement(MailingListSignup, { key: 'visitor' })));
  assert.equal((document.querySelector('input[type=email]') as HTMLInputElement).value, '');
});

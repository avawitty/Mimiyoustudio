import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import express from 'express';
import { createServer } from 'node:http';
import { createMailingListRouter } from '../src/services/mailingList';
import { createSharedMemoryDistributedAiUsageBackend } from '../src/services/distributedAiUsageStore';

async function fixture(t: any, options: { existing?: boolean; unsubscribed?: boolean; fail?: boolean; noKey?: boolean; backend?: ReturnType<typeof createSharedMemoryDistributedAiUsageBackend> } = {}) {
  const calls: { path: string; method: string; body: any }[] = [];
  let time = 1_800_000_000_000;
  const backend = options.backend || createSharedMemoryDistributedAiUsageBackend();
  const app = express();
  app.use('/api/mailing-list', createMailingListRouter({ backend, now: () => time,
    env: { RESEND: options.noKey ? '' : 'test-only-not-a-real-key', APP_ORIGIN: 'https://mimi.you', RESEND_SEGMENT_ID: 'segment-test' },
    fetchImpl: (async (url, init) => {
      const path = new URL(String(url)).pathname;
      const method = init?.method || 'GET';
      calls.push({ path, method, body: init?.body ? JSON.parse(String(init.body)) : null });
      if (options.fail) return Response.json({ message: 'private provider details' }, { status: 403 });
      if (method === 'GET') return options.existing
        ? Response.json({ id: 'existing', unsubscribed: !!options.unsubscribed })
        : Response.json({}, { status: 404 });
      return Response.json({ id: 'created' });
    }) as typeof fetch,
  }));
  const server = createServer(app);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise<void>(resolve => server.close(() => resolve())));
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const base = `http://127.0.0.1:${address.port}`;
  const subscribe = (body: unknown = { email: 'reader@example.com', consent: true }) => fetch(`${base}/api/mailing-list/subscribe`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  const link = () => calls.find(c => c.path === '/emails')!.body.text.match(/https:\/\/mimi.you([^\s]+)/)[1] as string;
  const confirm = (path = link()) => fetch(`${base}/api/mailing-list/confirm`, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ token: new URL(`https://mimi.you${path}`).searchParams.get('token')! }),
  });
  return { calls, backend, base, subscribe, link, confirm, advance: (ms: number) => { time += ms; } };
}

test('signup needs explicit consent and a valid address; honeypot does not send', async t => {
  const f = await fixture(t);
  for (const body of [{ email: 'a@b.com' }, { email: 'a@b.com', consent: 'true' }, { email: 'bad', consent: true }]) {
    assert.equal((await f.subscribe(body)).status, 400);
  }
  assert.equal((await f.subscribe({ email: 'a@b.com', consent: true, website: 'bot' })).status, 202);
  assert.equal(f.calls.length, 0);
});

test('double opt-in: send only confirmation, GET is inert, POST adds contact and segment once', async t => {
  const f = await fixture(t);
  const result = await f.subscribe({ email: ' Reader@Example.com ', consent: true });
  assert.equal(result.status, 202);
  assert.equal(f.calls.length, 1);
  assert.deepEqual(f.calls[0].body.to, ['reader@example.com']);
  assert.equal(f.calls[0].body.from, 'Mimi <hello@mimi.you>');
  const landing = await fetch(f.base + f.link());
  assert.equal(landing.status, 200);
  assert.equal(landing.headers.get('referrer-policy'), 'no-referrer');
  assert.match(await landing.text(), /Confirm my subscription/);
  assert.equal(f.calls.length, 1);
  assert.equal((await f.confirm()).status, 200);
  const create = f.calls.find(c => c.path === '/contacts');
  assert.deepEqual(create?.body, { email: 'reader@example.com', unsubscribed: false, segments: [{ id: 'segment-test' }] });
  const count = f.calls.length;
  assert.equal((await f.confirm()).status, 200);
  assert.equal(f.calls.length, count, 'replay never changes provider preferences');
  const records = await f.backend.listCollection<any>('mailing_list_consent');
  assert.equal(records[0].disclosure, 'mimi-updates-v1');
  assert.ok(records[0].confirmedAt);
});

test('invalid and expired tokens cannot subscribe', async t => {
  const f = await fixture(t);
  await f.subscribe();
  assert.equal((await fetch(`${f.base}/api/mailing-list/confirm?token=bad`)).status, 400);
  const forged = f.link().slice(0, -1) + (f.link().endsWith('a') ? 'b' : 'a');
  assert.equal((await f.confirm(forged)).status, 400);
  f.advance(86_400_001);
  assert.equal((await f.confirm()).status, 400);
  assert.equal(f.calls.length, 1);
});

test('existing unsubscribed contacts are never resubscribed', async t => {
  const f = await fixture(t, { existing: true, unsubscribed: true });
  await f.subscribe();
  const response = await f.confirm();
  assert.match(await response.text(), /preference is unchanged/);
  assert.equal(f.calls.filter(c => c.method !== 'GET' && c.path !== '/emails').length, 0);
});

test('existing subscribed contact joins the segment without overwriting preferences', async t => {
  const f = await fixture(t, { existing: true });
  await f.subscribe();
  assert.equal((await f.confirm()).status, 200);
  assert.ok(f.calls.find(c => c.path.endsWith('/segments/segment-test') && c.method === 'POST'));
  assert.equal(f.calls.some(c => c.method === 'PATCH'), false);
});

test('cooldowns and abuse limits are shared across instances, including forged forwarded headers', async t => {
  const backend = createSharedMemoryDistributedAiUsageBackend();
  const a = await fixture(t, { backend });
  const b = await fixture(t, { backend });
  await Promise.all([a.subscribe(), b.subscribe()]);
  assert.equal([...a.calls, ...b.calls].filter(c => c.path === '/emails').length, 1);
  for (let i = 0; i < 4; i++) assert.equal((await a.subscribe({ email: `a${i}@example.com`, consent: true })).status, 202);
  const limited = await fetch(`${b.base}/api/mailing-list/subscribe`, { method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': 'other-ip' },
    body: JSON.stringify({ email: 'sixth@example.com', consent: true }) });
  assert.equal(limited.status, 429);
});

test('provider failures are safe and never claim a retry email was sent', async t => {
  const f = await fixture(t, { fail: true });
  const response = await f.subscribe();
  assert.equal(response.status, 503);
  assert.doesNotMatch(await response.text(), /private provider|test-only/);
  assert.equal((await f.subscribe()).status, 503);
});

test('missing configuration fails closed without provider traffic', async t => {
  const f = await fixture(t, { noKey: true });
  assert.equal((await f.subscribe()).status, 503);
  assert.equal(f.calls.length, 0);
});

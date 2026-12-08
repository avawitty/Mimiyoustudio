import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { createPublicationFixtureServer } from './publication-fixtures';
import { COMMERCE_V2_COLLECTIONS, DISTRIBUTED_AI_COLLECTIONS, createSharedMemoryDistributedAiUsageBackend } from '../src/services/distributedAiUsageStore';
import { buildFounderPatronEntitlement } from '../src/services/stripeCommerceService';
import { GROQ_TEXT_MODEL } from '../src/server/managedTextProvider';

// Build a complete schema-valid provider fixture without coupling to the full editorial schema.
function fixtureValue(schema: any, key = ''): any {
  switch (String(schema.type).toLowerCase()) {
    case 'object': return Object.fromEntries(Object.entries(schema.properties || {}).map(([name, child]) => [name, fixtureValue(child, name)]));
    case 'array': return Array.from({ length: schema.minItems || 1 }, () => fixtureValue(schema.items, key));
    case 'number': case 'integer': return 1;
    case 'boolean': return false;
    default: return key === 'title' ? 'Wool and Stone' : 'Material proportion holds the editorial argument.';
  }
}

test('Managed baseline text uses Groq; premium keeps Gemini with 402 backup; BYOK remains isolated', async t => {
  const previousKey = process.env.GROQ_API_KEY;
  process.env.GROQ_API_KEY = 'fixture-only-not-a-real-key';
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mimi-groq-routing-'));
  const backend = createSharedMemoryDistributedAiUsageBackend();
  const usageBackend = createSharedMemoryDistributedAiUsageBackend();
  const now = new Date().toISOString();
  await backend.runTransaction(async tx => {
    await tx.set(COMMERCE_V2_COLLECTIONS.subscriptions, 'sub_patron', {
      subscriptionId: 'sub_patron', stripeSubscriptionId: 'sub_patron', uid: 'patron', tier: 'patron',
      status: 'active', stripeCustomerId: 'cus_patron', createdAt: now, updatedAt: now,
    });
    await tx.set(COMMERCE_V2_COLLECTIONS.userLedgers, 'patron', { uid: 'patron', subscriptionIds: ['sub_patron'], purchaseIds: [], placementIds: [], mimiKeyIds: [], updatedAt: now });
    await tx.set(COMMERCE_V2_COLLECTIONS.entitlements, 'patron', buildFounderPatronEntitlement('patron', now));
  });
  let failGemini = false;
  let researchHealthy = false;
  let groqStatus = 200;
  const geminiCalls: any[] = [];
  const groqCalls: any[] = [];
  const originalFetch = globalThis.fetch;
  t.mock.method(globalThis, 'fetch', async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
    if (!String(input).startsWith('https://api.groq.com/')) return originalFetch(input, init);
    const body = JSON.parse(String(init?.body));
    groqCalls.push(body);
    if (groqStatus !== 200) return Response.json({ error: { code: 'rate_limit_exceeded', message: 'private provider detail' } }, { status: groqStatus });
    const content = body.response_format?.json_schema ? JSON.stringify(fixtureValue(body.response_format.json_schema.schema)) : 'A measured editorial reply.';
    return Response.json({ choices: [{ finish_reason: 'stop', message: { content } }], usage: { prompt_tokens: 100, completion_tokens: 50, total_tokens: 150 } });
  });
  const server = await createPublicationFixtureServer({ serveFrontend: false,
    publicationStorePath: path.join(dir, 'publication.json'), commerceStorePath: path.join(dir, 'commerce.json'), aiUsageStorePath: path.join(dir, 'usage.json'),
    commerceDistributedBackend: backend, aiDistributedBackend: usageBackend,
    aiClientOverride: { models: { generateContent: async (request: any) => {
      geminiCalls.push(request);
      if (failGemini && !(researchHealthy && request.config?.responseSchema?.properties?.primarySubject)) throw Object.assign(new Error('Prepayment credits depleted'), { status: 402 });
      return { text: request.config?.responseSchema ? JSON.stringify(fixtureValue(request.config.responseSchema)) : 'Original Gemini answer.', usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 50 } };
    } } },
    commerceTokenVerifier: async header => {
      const uid = String(header || '').replace(/^Bearer /, '');
      if (!uid) return { ok: false, error: { reason: 'missing_token', message: 'Sign in' } };
      return { ok: true, caller: { uid, email: `${uid}@example.org`, emailVerified: true, authMode: 'server_id_token_verified',
        issuer: 'https://securetoken.google.com/mimiyou', audience: 'mimiyou', issuedAtSec: 1700000000, expiresAtSec: 1900000000, authTimeSec: 1700000000,
        rawToken: uid, customClaims: { admin: false, role: null } } };
    },
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    if (previousKey === undefined) delete process.env.GROQ_API_KEY; else process.env.GROQ_API_KEY = previousKey;
    await new Promise<void>(resolve => server.close(() => resolve()));
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const post = (route: string, uid: string, body: any, headers = {}) => fetch(`${base}${route}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(uid ? { Authorization: `Bearer ${uid}` } : {}), ...headers }, body: JSON.stringify(body) });

  const unauthorized = await post('/api/gemini/chat', '', { messages: [] });
  assert.equal(unauthorized.status, 401);
  assert.equal(groqCalls.length, 0);

  const baseline = await post('/api/gemini/zine', 'baseline', { text: 'Wool and stone', options: { compositionMode: 'standard', useSearch: false } });
  assert.equal(baseline.status, 200);
  const baselineBody = await baseline.json() as any;
  assert.equal(baselineBody.title, 'Wool and Stone');
  assert.equal(baselineBody.generationMode, 'ai');
  assert.equal(baselineBody.generationMetrics.modelUsed, GROQ_TEXT_MODEL);
  assert.equal(baselineBody.textRouting.reason, 'baseline');
  assert.equal(baseline.headers.get('x-mimi-text-provider'), 'groq');
  assert.equal(geminiCalls.length, 0, 'Baseline composition must not dispatch Gemini research or final text');
  assert.equal(groqCalls.length, 1, 'Do not consume Groq quota on auxiliary research');
  assert.ok(Buffer.byteLength(JSON.stringify(groqCalls[0]), 'utf8') <= 10_000, 'Actual assembled baseline payload fits the compact route guard');
  assert.equal(groqCalls[0].max_completion_tokens, 2400);
  assert.equal(baselineBody.textRouting.edition, 'compact');

  assert.ok(groqCalls[0].messages.some((m: any) => m.content.includes('Wool and stone')));

  const beforeDenied = groqCalls.length;
  const deniedDeep = await post('/api/gemini/zine', 'baseline', { text: 'Wool and stone', options: { compositionMode: 'deep' } });
  assert.equal(deniedDeep.status, 402, 'A second provider must not bypass platform tier entitlements');
  assert.equal(groqCalls.length, beforeDenied);

  const healthy = await post('/api/gemini/chat', 'patron', { messages: [{ role: 'user', text: 'Editorial direction' }], mode: 'deep' });
  assert.equal(healthy.status, 200);
  assert.equal(((await healthy.json()) as any).model, 'gemini-4-argon');
  assert.equal(groqCalls.length, 1);

  failGemini = true;
  const backup = await post('/api/gemini/zine', 'patron', { text: 'Wool and stone', options: { compositionMode: 'deep', useSearch: false } });
  assert.equal(backup.status, 200);
  const backupBody = await backup.json() as any;
  assert.equal(backupBody.generationMetrics.modelUsed, GROQ_TEXT_MODEL);
  assert.equal(backupBody.textRouting.fallback, true);
  assert.equal(backupBody.textRouting.reason, 'gemini_unavailable');
  assert.equal(backupBody.generationMode, 'ai');
  assert.equal(groqCalls.length, 2);
  assert.ok(geminiCalls.some(r => r.model === 'gemini-4-argon'));

  const salonBackup = await post('/api/gemini/chat', 'patron', { messages: [{ role: 'user', text: 'Make a brief argument.' }], mode: 'deep' });
  assert.equal(salonBackup.status, 200);
  assert.equal(((await salonBackup.json()) as any).model, GROQ_TEXT_MODEL);

  researchHealthy = true;
  const mixed = await post('/api/gemini/zine', 'patron', { text: 'Wool and stone', options: { compositionMode: 'standard', useSearch: false } });
  assert.equal(mixed.status, 200);
  assert.equal(((await mixed.json()) as any).generationMetrics.modelUsed, GROQ_TEXT_MODEL);
  const mixedLedger = await usageBackend.listCollection(DISTRIBUTED_AI_COLLECTIONS.ledger);
  assert.ok(mixedLedger.some((row: any) => row.provider === 'mixed' && row.actualCostMicros === 200 && row.promptTokens === 200), 'Reconcile Gemini research and Groq composition separately, preserving both usage totals');

  const spark = await post('/api/gemini/fast-spark', 'baseline', { text: 'Wool and stone' });
  assert.equal(spark.status, 200);
  assert.equal(((await spark.json()) as any).textRouting.reason, 'baseline');

  const callsBeforeByok = groqCalls.length;
  const byok = await post('/api/gemini/chat', 'patron', { fundingMode: 'byok', messages: [{ role: 'user', text: 'BYOK text' }] }, { 'x-gemini-api-key': 'fixture-byok-key-long-enough' });
  assert.ok(byok.status >= 400);
  assert.equal(groqCalls.length, callsBeforeByok, 'Never send BYOK content to a platform backup');

  groqStatus = 429;
  const callsBeforeQuota = groqCalls.length;
  const geminiBeforeQuota = geminiCalls.length;
  const exhausted = await post('/api/gemini/zine', 'baseline', { text: 'Wool and stone', options: { compositionMode: 'lite' } });
  assert.equal(exhausted.status, 429);
  const exhaustedBody = await exhausted.json() as any;
  assert.equal(exhaustedBody.code, 'GROQ_RATE_LIMITED');
  assert.doesNotMatch(JSON.stringify(exhaustedBody), /private provider detail/);
  assert.equal(groqCalls.length, callsBeforeQuota + 1);
  assert.equal(geminiCalls.length, geminiBeforeQuota);

  const beforePremiumQuota = groqCalls.length;
  const premiumQuota = await post('/api/gemini/chat', 'patron', { messages: [{ role: 'user', text: 'Brief editorial note' }], mode: 'deep' });
  assert.equal(premiumQuota.status, 429);
  assert.equal(((await premiumQuota.json()) as any).code, 'GROQ_RATE_LIMITED');
  assert.equal(groqCalls.length, beforePremiumQuota + 1, 'Do not loop across Gemini models after Groq quota is exhausted');

  groqStatus = 413;
  const beforeProviderLimit = groqCalls.length;
  const providerLimit = await post('/api/gemini/zine', 'baseline', { text: 'Wool and stone', options: { compositionMode: 'standard' } });
  assert.equal(providerLimit.status, 502, 'Provider 413 must not activate the browser upload retry');
  const providerLimitBody = await providerLimit.json() as any;
  assert.equal(providerLimitBody.code, 'GROQ_TOKEN_LIMIT');
  assert.doesNotMatch(JSON.stringify(providerLimitBody), /private provider detail/);
  assert.equal(groqCalls.length, beforeProviderLimit + 1);

  const ledger = await usageBackend.listCollection(DISTRIBUTED_AI_COLLECTIONS.ledger);
  assert.ok(ledger.some((row: any) => row.data?.model === GROQ_TEXT_MODEL || row.model === GROQ_TEXT_MODEL), 'Ledger records the actual backup model');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { createPublicationFixtureServer } from './publication-fixtures';
import { COMMERCE_V2_COLLECTIONS, DISTRIBUTED_AI_COLLECTIONS, createSharedMemoryDistributedAiUsageBackend } from '../src/services/distributedAiUsageStore';
import { buildFounderPatronEntitlement } from '../src/services/stripeCommerceService';
import { GATEWAY_BASELINE_MODEL } from '../src/server/gatewayManagedProvider';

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

test('Managed baseline text uses Gateway; premium keeps Gemini with 402 backup; BYOK remains isolated', async t => {
  const previousKey = process.env.VERCEL;
  process.env.VERCEL = '1';
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mimi-gateway-routing-'));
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
  let gatewayStatus = 200;
  const geminiCalls: any[] = [];
  const gatewayCalls: any[] = [];
  let speechCalls = 0;
  const originalFetch = globalThis.fetch;
  t.mock.method(globalThis, 'fetch', async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
    assert.ok(!String(input).startsWith('https://api.groq.com/'), 'Groq must never be contacted');
    if (!String(input).startsWith('https://ai-gateway.vercel.sh/')) return originalFetch(input, init);
    if (String(input).endsWith('/v1/models')) return Response.json({ data: [{ id: 'google/gemini-3-pro-image' }, { id: 'google/gemini-3.1-flash-image-preview' }] });
    const body = JSON.parse(String(init?.body));
    if (String(input).endsWith('/v1/embeddings')) {
      gatewayCalls.push(body);
      if (gatewayStatus !== 200) return Response.json({ error: { code: 'budget_exceeded' } }, { status: gatewayStatus });
      return Response.json({ model: 'google/gemini-embedding-2', data: body.input.map((_text: string, index: number) => ({
        index, embedding: Array.from({ length: 3072 }, (_, i) => i === index ? 1 : 0.01),
      })), usage: { prompt_tokens: 50, total_tokens: 50 } });
    }

    if (String(input).endsWith('/v4/ai/speech-model')) {
      speechCalls++;
      const audio = Buffer.alloc(46); audio.write('RIFF', 0); audio.write('WAVE', 8);
      return Response.json({ audio: audio.toString('base64') });
    }

    gatewayCalls.push(body);
    if (gatewayStatus !== 200) return Response.json({ error: { code: 'rate_limit_exceeded', message: 'private provider detail' } }, { status: gatewayStatus });
    if (body.modalities?.includes('image')) return Response.json({ choices: [{ finish_reason: 'stop', message: { images: [{ image_url: { url: 'data:image/png;base64,aGVsbG8=' } }] } }], usage: { prompt_tokens: 100, completion_tokens: 200 } });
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
    }, embedContent: async () => { throw { status: 402 }; } } },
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
    if (previousKey === undefined) delete process.env.VERCEL; else process.env.VERCEL = previousKey;
    await new Promise<void>(resolve => server.close(() => resolve()));
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const post = (route: string, uid: string, body: any, headers = {}) => fetch(`${base}${route}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-vercel-oidc-token': 'fixture-project-oidc', ...(uid ? { Authorization: `Bearer ${uid}` } : {}), ...headers }, body: JSON.stringify(body) });

  const unauthorized = await post('/api/gemini/chat', '', { messages: [] });
  assert.equal(unauthorized.status, 401);
  assert.equal(gatewayCalls.length, 0);

  const baseline = await post('/api/gemini/zine', 'baseline', { text: 'Wool and stone', options: { compositionMode: 'standard', useSearch: false } });
  assert.equal(baseline.status, 200);
  const baselineBody = await baseline.json() as any;
  assert.equal(baselineBody.title, 'Wool and Stone');
  assert.equal(baselineBody.generationMode, 'ai');
  assert.equal(baselineBody.generationMetrics.modelUsed, GATEWAY_BASELINE_MODEL);
  assert.equal(baselineBody.textRouting.reason, 'baseline');
  assert.equal(baseline.headers.get('x-mimi-text-provider'), 'vercel-ai-gateway');
  assert.equal(geminiCalls.length, 0, 'Baseline research and composition must not dispatch direct Gemini');
  assert.equal(gatewayCalls.length, 2, 'Baseline research and composition both use full Gateway requests');
  assert.equal(baselineBody.textRouting.edition, undefined);
  assert.ok(gatewayCalls[0].messages.some((m: any) => m.content.includes('Wool and stone')));

  const beforeDenied = gatewayCalls.length;
  const deniedDeep = await post('/api/gemini/zine', 'baseline', { text: 'Wool and stone', options: { compositionMode: 'deep' } });
  assert.equal(deniedDeep.status, 402, 'A second provider must not bypass platform tier entitlements');
  assert.equal(gatewayCalls.length, beforeDenied);

  const healthy = await post('/api/gemini/chat', 'patron', { messages: [{ role: 'user', text: 'Editorial direction' }], mode: 'deep' });
  assert.equal(healthy.status, 200);
  assert.equal(((await healthy.json()) as any).model, 'google/gemini-4-argon');
  assert.equal(gatewayCalls.length, 3);

  failGemini = true;
  const backup = await post('/api/gemini/zine', 'patron', { text: 'Wool and stone', options: { compositionMode: 'deep', useSearch: false } });
  assert.equal(backup.status, 200);
  const backupBody = await backup.json() as any;
  assert.equal(backupBody.generationMetrics.modelUsed, 'google/gemini-4-argon');
  assert.equal(backupBody.textRouting.fallback, false);
  assert.equal(backupBody.textRouting.reason, 'paid_gateway_primary');
  assert.equal(backupBody.generationMode, 'ai');
  assert.equal(gatewayCalls.length, 5);
  assert.equal(geminiCalls.length, 0, 'Paid managed requests skip direct Gemini');

  const salonBackup = await post('/api/gemini/chat', 'patron', { messages: [{ role: 'user', text: 'Make a brief argument.' }], mode: 'deep' });
  assert.equal(salonBackup.status, 200);
  assert.equal(((await salonBackup.json()) as any).model, 'google/gemini-4-argon');

  researchHealthy = true;
  const mixed = await post('/api/gemini/zine', 'patron', { text: 'Wool and stone', options: { compositionMode: 'standard', useSearch: false } });
  assert.equal(mixed.status, 200);
  assert.equal(((await mixed.json()) as any).generationMetrics.modelUsed, 'google/gemini-4-hydrogen');
  const mixedLedger = await usageBackend.listCollection(DISTRIBUTED_AI_COLLECTIONS.ledger);
  assert.ok(mixedLedger.some((row: any) => row.provider === 'vercel-ai-gateway' && row.actualCostMicros === 1050 && row.promptTokens === 200), 'Account both Gateway stages without direct Gemini dispatch');

  const spark = await post('/api/gemini/fast-spark', 'baseline', { text: 'Wool and stone' });
  assert.equal(spark.status, 200);
  assert.equal(((await spark.json()) as any).textRouting.reason, 'baseline');

  const callsBeforeByok = gatewayCalls.length;
  const byok = await post('/api/gemini/chat', 'patron', { fundingMode: 'byok', messages: [{ role: 'user', text: 'BYOK text' }] }, { 'x-gemini-api-key': 'fixture-byok-key-long-enough' });
  assert.ok(byok.status >= 400);
  assert.equal(gatewayCalls.length, callsBeforeByok, 'Never send BYOK content to a platform backup');

  gatewayStatus = 429;
  const callsBeforeQuota = gatewayCalls.length;
  const geminiBeforeQuota = geminiCalls.length;
  const exhausted = await post('/api/gemini/zine', 'baseline', { text: 'Wool and stone', options: { compositionMode: 'lite' } });
  assert.equal(exhausted.status, 429);
  const exhaustedBody = await exhausted.json() as any;
  assert.equal(exhaustedBody.code, 'GATEWAY_RATE_LIMITED');
  assert.doesNotMatch(JSON.stringify(exhaustedBody), /private provider detail/);
  assert.equal(gatewayCalls.length, callsBeforeQuota + 1);
  assert.equal(geminiCalls.length, geminiBeforeQuota);

  const beforePremiumQuota = gatewayCalls.length;
  const premiumQuota = await post('/api/gemini/chat', 'patron', { messages: [{ role: 'user', text: 'Brief editorial note' }], mode: 'deep' });
  assert.equal(premiumQuota.status, 429);
  assert.equal(((await premiumQuota.json()) as any).code, 'GATEWAY_RATE_LIMITED');
  assert.equal(gatewayCalls.length, beforePremiumQuota + 1, 'Do not loop across Gemini models after Gateway quota is exhausted');

  gatewayStatus = 413;
  const beforeProviderLimit = gatewayCalls.length;
  const providerLimit = await post('/api/gemini/zine', 'baseline', { text: 'Wool and stone', options: { compositionMode: 'standard' } });
  assert.equal(providerLimit.status, 502, 'Provider 413 must not activate the browser upload retry');
  const providerLimitBody = await providerLimit.json() as any;
  assert.equal(providerLimitBody.code, 'GATEWAY_INPUT_LIMIT');
  assert.doesNotMatch(JSON.stringify(providerLimitBody), /private provider detail/);
  assert.equal(gatewayCalls.length, beforeProviderLimit + 1);

  gatewayStatus = 200;
  const image = await post('/api/gemini/generate-image', 'patron', { prompt: 'Wool coat', aspectRatio: '3:4', studioQuality: true, size: '2K', translationMode: 'translation', referenceImages: [{ objectId: 'ref_wool', handle: '@wool', role: 'subject', imageInput: 'data:image/png;base64,aGVsbG8=', allowGeneration: true }] });
  assert.equal(image.status, 200);
  const imageBody = await image.json() as any;
  assert.equal(imageBody.model, 'google/gemini-3-pro-image');
  assert.equal(imageBody.imageUrl, 'data:image/png;base64,aGVsbG8=');
  assert.equal(imageBody.imageRouting.modality, 'image');
  assert.equal(image.headers.get('x-mimi-image-provider'), 'vercel-ai-gateway');
  assert.equal(image.headers.get('x-mimi-text-provider'), null);
  assert.deepEqual(imageBody.transmittedVisualRefIds, ['ref_wool']);
  assert.ok(gatewayCalls.at(-1).messages[0].content.some((part: any) => part.image_url?.url === 'data:image/png;base64,aGVsbG8='));

  const regenerated = await post('/api/zines/fixture_zine/plates/fixture_plate/regenerate-image', 'patron', { prompt: 'Wool coat', aspectRatio: '1:1' });
  assert.equal(regenerated.status, 200);
  const regeneratedBody = await regenerated.json() as any;
  assert.equal(regeneratedBody.model, 'google/gemini-3.1-flash-image-preview');
  assert.equal(regeneratedBody.imageRouting.modality, 'image');
  assert.equal(regeneratedBody.plateId, 'fixture_plate');

  const beforeByokImage = gatewayCalls.length;
  const byokImage = await post('/api/gemini/generate-image', 'patron', { prompt: 'Wool coat', fundingMode: 'byok' }, { 'x-gemini-api-key': 'fixture-byok-key-long-enough' });
  assert.ok(byokImage.status >= 400);
  assert.equal(gatewayCalls.length, beforeByokImage, 'BYOK image failures must not use Gateway funding');


  const baselineImage = await post('/api/gemini/generate-image', 'baseline', { prompt: 'Wool coat', aspectRatio: '3:4' });
  assert.equal(baselineImage.status, 200);
  assert.equal(((await baselineImage.json()) as any).model, 'google/gemini-3.1-flash-image-preview');

  gatewayStatus = 402;
  const callsBeforeImageBudget = gatewayCalls.length;
  const imageBudget = await post('/api/gemini/generate-image', 'patron', { prompt: 'Wool coat' });
  assert.equal(imageBudget.status, 502);
  assert.equal(((await imageBudget.json()) as any).code, 'GATEWAY_CREDITS_OR_BUDGET');
  assert.equal(gatewayCalls.length, callsBeforeImageBudget + 1, 'Image credit failures do not start another model or Cloudflare fallback');

  const callsBeforeMissingOidc = gatewayCalls.length;
  const missingOidc = await post('/api/gemini/chat', 'patron', { messages: [{ role: 'user', text: 'OIDC check' }] }, { 'x-vercel-oidc-token': '' });
  assert.equal(missingOidc.status, 503);
  assert.equal(((await missingOidc.json()) as any).code, 'GATEWAY_AUTH_MISSING');
  assert.equal(gatewayCalls.length, callsBeforeMissingOidc);

  const anonymousSpeech = await post('/api/read-aloud/tts', '', { text: 'Read this issue.' });
  assert.equal(anonymousSpeech.status, 401, 'Anonymous visitors use browser speech, never paid Gateway');
  assert.equal(speechCalls, 0);
  const speech = await post('/api/read-aloud/tts', 'patron', { text: 'Read this issue.', voiceName: 'Aoede', languageCode: 'en' });
  assert.equal(speech.status, 200);
  const speechBody = await speech.json() as any;
  assert.equal(speechBody.model, 'google/gemini-3.8-flash-lite-tts');
  assert.equal(speechBody.cached, false);
  assert.equal(speechCalls, 1);
  const speechAgain = await post('/api/read-aloud/tts', 'patron', { text: 'Read this issue.', voiceName: 'Aoede', languageCode: 'en' });
  assert.equal(speechAgain.status, 200);
  assert.equal(((await speechAgain.json()) as any).cached, true);
  assert.equal(speechCalls, 1);
  const beforeSpeechByok = speechCalls;
  const speechByok = await post('/api/read-aloud/tts', 'patron', { text: 'Read this issue.', fundingMode: 'byok' }, { 'x-gemini-api-key': 'fixture-byok-key-long-enough' });
  assert.ok(speechByok.status >= 400);
  assert.equal(speechCalls, beforeSpeechByok);

  gatewayStatus = 200;
  const vectors = await post('/api/gemini/embeddings', 'patron', { texts: ['Wool', 'Stone'] });
  assert.equal(vectors.status, 200);
  const vectorsBody = await vectors.json() as any;
  assert.equal(vectorsBody.model, 'gemini-embedding-2', 'Keep canonical model identity for existing client pooling/cache');
  assert.equal(vectorsBody.embeddingRouting.model, 'google/gemini-embedding-2');
  assert.equal(vectorsBody.nativeDimensions, 3072);
  assert.equal(vectorsBody.embeddingSpaceId, 'gemini-embedding-2:3072d');
  assert.equal(vectorsBody.embeddings[0].values.length, 3072);
  assert.equal(vectorsBody.embeddings[0].embeddingSpaceId, 'gemini-embedding-2:3072d');
  assert.equal(vectors.headers.get('x-mimi-embedding-provider'), 'vercel-ai-gateway');

  const match = await post('/api/gemini/semantic-match', 'patron', { query: 'Wool', candidates: [{ id: 'first', text: 'Stone' }, { id: 'second', text: 'Wool coat' }] });
  assert.equal(match.status, 200);
  const matchBody = await match.json() as any;
  assert.equal(matchBody.dimensions, 3072);
  assert.equal(matchBody.matches.length, 2);
  assert.equal(matchBody.embeddingRouting.provider, 'vercel-ai-gateway');

  const beforeMultimodal = gatewayCalls.length;
  const mediaMatch = await post('/api/gemini/semantic-match', 'patron', { query: { imageBase64: 'aGVsbG8=', imageMimeType: 'image/png' }, candidates: [{ id: 'first', text: 'Stone' }] });
  assert.equal(mediaMatch.status, 422);
  assert.equal(((await mediaMatch.json()) as any).code, 'GATEWAY_EMBEDDING_UNSUPPORTED');
  assert.equal(gatewayCalls.length, beforeMultimodal);

  const beforeEmbeddingByok = gatewayCalls.length;
  const embeddingByok = await post('/api/gemini/embeddings', 'patron', { texts: ['Wool'], fundingMode: 'byok' }, { 'x-gemini-api-key': 'fixture-byok-key-long-enough' });
  assert.ok(embeddingByok.status >= 400);
  assert.equal(gatewayCalls.length, beforeEmbeddingByok, 'User-funded embedding requests must not use Gateway backup');

  gatewayStatus = 402;
  const deterministic = await post('/api/gemini/embeddings', 'patron', { texts: ['Wool'] });
  assert.equal(deterministic.status, 200);
  const deterministicBody = await deterministic.json() as any;
  assert.equal(deterministicBody.fallback, true);
  assert.equal(deterministicBody.embeddingSpaceId, 'deterministic-local-hash:64d');
  assert.equal(deterministicBody.fallbackReason, 'GATEWAY_CREDITS_OR_BUDGET');
  assert.equal(deterministicBody.source, 'deterministic_local');

  const ledger = await usageBackend.listCollection(DISTRIBUTED_AI_COLLECTIONS.ledger);
  assert.ok(ledger.some((row: any) => row.data?.model === GATEWAY_BASELINE_MODEL || row.model === GATEWAY_BASELINE_MODEL), 'Ledger records the actual backup model');
});

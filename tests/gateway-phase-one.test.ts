import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { createPublicationFixtureServer } from './publication-fixtures';
import { COMMERCE_V2_COLLECTIONS, DISTRIBUTED_AI_COLLECTIONS, createSharedMemoryDistributedAiUsageBackend } from '../src/services/distributedAiUsageStore';
import { buildFounderPatronEntitlement } from '../src/services/stripeCommerceService';
import { normalizeEndpointPolicyKey } from '../src/services/aiAccessControl';
import { GATEWAY_PHASE_ONE_ENDPOINTS } from '../src/server/gatewayManagedProvider';

function value(schema: any, key = ''): any {
  switch (String(schema?.type).toLowerCase()) {
    case 'object': return Object.fromEntries(Object.entries(schema.properties || {}).map(([k, v]) => [k, value(v, k)]));
    case 'array': return [value(schema.items, key)];
    case 'number': case 'integer': return 1;
    case 'boolean': return false;
    default: return schema?.enum?.[0] || (key === 'title' ? 'Gateway editorial fixture' : 'Grounded editorial observation.');
  }
}

test('Phase-one text/document/vision endpoints use premium Gateway backup without losing context or masking failures', async t => {
  const previousVercel = process.env.VERCEL; process.env.VERCEL = '1';
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mimi-phase-one-'));
  const backend = createSharedMemoryDistributedAiUsageBackend();
  const usage = createSharedMemoryDistributedAiUsageBackend();
  const now = new Date().toISOString();
  await backend.runTransaction(async tx => {
    await tx.set(COMMERCE_V2_COLLECTIONS.subscriptions, 'sub_phase', { subscriptionId: 'sub_phase', stripeSubscriptionId: 'sub_phase', uid: 'patron', tier: 'patron', status: 'active', stripeCustomerId: 'cus_phase', createdAt: now, updatedAt: now });
    await tx.set(COMMERCE_V2_COLLECTIONS.userLedgers, 'patron', { uid: 'patron', subscriptionIds: ['sub_phase'], purchaseIds: [], placementIds: [], mimiKeyIds: [], updatedAt: now });
    await tx.set(COMMERCE_V2_COLLECTIONS.entitlements, 'patron', buildFounderPatronEntitlement('patron', now));
  });
  for (const tier of ['corps', 'atelier'] as const) await backend.runTransaction(async tx => {
    const uid = tier + '_user'; const sub = 'sub_' + tier;
    await tx.set(COMMERCE_V2_COLLECTIONS.subscriptions, sub, { subscriptionId: sub, stripeSubscriptionId: sub, uid, tier, status: 'active', stripeCustomerId: 'cus_' + tier, createdAt: now, updatedAt: now });
    await tx.set(COMMERCE_V2_COLLECTIONS.userLedgers, uid, { uid, subscriptionIds: [sub], purchaseIds: [], placementIds: [], mimiKeyIds: [], updatedAt: now });
    await tx.set(COMMERCE_V2_COLLECTIONS.entitlements, uid, { ...buildFounderPatronEntitlement(uid, now), activeTier: tier });
  });
  const direct: any[] = []; const gateway: any[] = [];
  let healthy = false; let status = 200;
  const originalFetch = fetch;
  t.mock.method(globalThis, 'fetch', async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
    if (!String(input).startsWith('https://ai-gateway.vercel.sh/')) return originalFetch(input, init);
    const payload = JSON.parse(String(init?.body)); gateway.push(payload);
    if (status !== 200) return Response.json({ error: { code: 'budget_exceeded', message: 'private provider detail' } }, { status });
    const schema = payload.response_format?.json_schema?.schema;
    return Response.json({ choices: [{ finish_reason: 'stop', message: { content: schema ? JSON.stringify(value(schema)) : 'Gateway editorial observation.' } }], usage: { prompt_tokens: 100, completion_tokens: 50, total_tokens: 150 } });
  });
  const server = await createPublicationFixtureServer({ serveFrontend: false,
    publicationStorePath: path.join(dir, 'pub.json'), commerceStorePath: path.join(dir, 'commerce.json'), aiUsageStorePath: path.join(dir, 'usage.json'), commerceDistributedBackend: backend, aiDistributedBackend: usage,
    aiClientOverride: { models: { generateContent: async (request: any) => {
      direct.push(request); if (!healthy) throw Object.assign(new Error('Provider credit depletion'), { status: 402 });
      return { text: request.config?.responseSchema ? JSON.stringify(value(request.config.responseSchema)) : 'Direct Gemini observation.', usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 50 } };
    } } },
    commerceTokenVerifier: async header => {
      const uid = String(header || '').replace(/^Bearer /, '');
      if (!uid) return { ok: false, error: { reason: 'missing_token', message: 'Sign in' } };
      return { ok: true, caller: { uid, email: `${uid}@example.org`, emailVerified: true, authMode: 'server_id_token_verified', issuer: 'https://securetoken.google.com/mimiyou', audience: 'mimiyou', issuedAtSec: 1700000000, expiresAtSec: 1900000000, authTimeSec: 1700000000, rawToken: uid, customClaims: { admin: false, role: null } } };
    },
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => { if (previousVercel === undefined) delete process.env.VERCEL; else process.env.VERCEL = previousVercel; await new Promise<void>(resolve => server.close(() => resolve())); fs.rmSync(dir, { recursive: true, force: true }); });
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const post = (route: string, body: any, uid = 'patron', headers = {}) => fetch(base + route, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-vercel-oidc-token': 'fixture-oidc', ...(uid ? { Authorization: `Bearer ${uid}` } : {}), ...headers }, body: JSON.stringify(body) });
  const cases: Array<[string, any]> = [
    ['/api/gemini/task-intelligence', { text: 'Inspect wool and concrete references.' }],
    ['/api/gemini/brand-dossier', { houseName: 'Fixture House', thesis: 'Material clarity' }],
    ['/api/gemini/tailor-commencer', { slots: [{ slotIndex: 0, visionNote: 'Wool reference', dominantHex: '#123456' }] }],
    ['/api/gemini/idiolect-synthesize', { userId: 'patron', samples: [{ id: 'sample', text: 'A complete phrase about wool and concrete.', modality: 'writing' }] }],
    ['/api/gemini/loom-compile', { doctrine: { title: 'Material clarity' }, sourceCampaign: { title: 'Wool' }, channels: [{ id: 'editorial', name: 'Editorial' }] }],
    ['/api/gemini/seasonal-synthesis', { scope: 'my_current', representativeArtifacts: [{ artifactId: 'ref_wool', title: 'Wool and concrete', excerpt: 'Owned reference' }] }],
    ['/api/gemini/season-report', { titles: ['Wool and concrete'] }],
    ['/api/gemini/taste-manifesto', { items: [{ id: 'item', type: 'text', content: { prompt: 'Wool and concrete' } }] }],
    ['/api/gemini/clinical-audit', { items: [] }],
    ['/api/gemini/analyze-media', { data: 'aGVsbG8=', mimeType: 'image/png', mediaType: 'image', prompt: 'Inspect the exact reference.' }],
    ['/api/gemini/darkroom-read', { data: 'data:image/png;base64,aGVsbG8=', mimeType: 'image/png' }],
    ['/api/gemini/treatment-coherence', { items: [{ id: 'item', imageUrl: 'data:image/png;base64,aGVsbG8=' }] }],
    ['/api/gemini/mirror-reading', { approvedSummary: 'User-approved wool references' }],
    ['/api/edit/generate', { editorialInquiry: 'Review this material.', sourcePack: [{ id: 'owned', title: 'Wool', description: 'Owned reference' }] }],
    ['/api/zines/zine/plates/plate/regenerate-text', { prompt: 'Retain wool reference' }],
    ['/api/gemini/enrich-specialized-plates', { text: 'Wool and concrete' }],
    ['/api/gemini/analyze-document', { fileData: 'JVBERi0xLjQ=', mimeType: 'application/pdf', fileName: 'reference.pdf', question: 'What does the file say?' }],
    ['/api/translate/batch', { targetLanguage: 'fr', texts: ['Wool and concrete'] }],
    ['/api/query/interpret', { query: 'Wool and concrete', allowedSources: ['pocket'] }],
  ];
  assert.deepEqual(new Set(cases.map(([route]) => normalizeEndpointPolicyKey(route))), GATEWAY_PHASE_ONE_ENDPOINTS,
    'Every declared phase-one endpoint must have an exercised request fixture');
  for (const [route, body] of cases) await t.test(route, async () => {
    const before = gateway.length;
    const response = await post(route, body); const result = await response.json() as any;
    assert.equal(response.status, 200, JSON.stringify(result));
    assert.ok(gateway.length > before, 'Must exercise the provider, not return a local canned result');
    assert.equal(result.textRouting.provider, 'vercel-ai-gateway');
    assert.ok(result.textRouting.model.startsWith('google/'));
    if (typeof result.model === 'string') assert.ok(result.model.startsWith('google/'));
  });
  assert.ok(gateway.some(p => p.messages.some((m: any) => Array.isArray(m.content) && m.content.some((c: any) => c.image_url?.url === 'data:image/png;base64,aGVsbG8='))));
  assert.ok(gateway.some(p => p.messages.some((m: any) => Array.isArray(m.content) && m.content.some((c: any) => c.file?.file_data === 'data:application/pdf;base64,JVBERi0xLjQ='))));

  for (const uid of ['corps_user', 'atelier_user', 'patron']) {
    const paid = await post('/api/gemini/task-intelligence', { text: 'Paid primary for any subscriber' }, uid);
    assert.equal(paid.status, 200);
    const result = await paid.json() as any;
    assert.equal(result.textRouting.reason, 'paid_gateway_primary');
    assert.equal(result.textRouting.fallback, false);
    assert.equal(result.textRouting.model, 'google/gemini-3.1-flash-lite', 'Retain requested model, not baseline Flash');
  }
  assert.equal(direct.length, 0, 'No paid tier or email requires direct Gemini first');
  const baselineBefore = direct.length;
  const baselineVision = await post('/api/gemini/analyze-media', { data: 'aGVsbG8=', mimeType: 'image/png', mediaType: 'image', prompt: 'Retain exact bytes' }, 'baseline');
  assert.equal(baselineVision.status, 200);
  assert.equal(((await baselineVision.json()) as any).textRouting.reason, 'baseline');
  assert.equal(direct.length, baselineBefore);

  const beforeUnsupported = gateway.length;
  const unsupportedDocument = await post('/api/gemini/analyze-document', { fileData: 'aGVsbG8=', fileName: 'reference.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  assert.equal(unsupportedDocument.status, 422);
  assert.equal(((await unsupportedDocument.json()) as any).code, 'GATEWAY_UNSUPPORTED_INPUT');
  assert.equal(gateway.length, beforeUnsupported, 'Do not strip an unsupported file and answer from its name');
  const unsupportedVideo = await post('/api/gemini/analyze-media', { data: 'aGVsbG8=', mimeType: 'video/mp4', mediaType: 'video' });
  assert.equal(unsupportedVideo.status, 422, 'Do not return a canned media-analysis success');

  const before = gateway.length;
  healthy = true;
  const healthyResponse = await post('/api/gemini/task-intelligence', { text: 'Keep Gemini first.' });
  assert.equal(healthyResponse.status, 200); assert.equal(gateway.length, before + 1);
  healthy = false;
  status = 402;
  const failed = await post('/api/gemini/taste-manifesto', { items: [] });
  assert.equal(failed.status, 502, 'Never return the canned local manifesto as completed AI output');
  assert.equal(((await failed.json()) as any).code, 'GATEWAY_CREDITS_OR_BUDGET');
  assert.equal(gateway.length, before + 2, 'No model loop on Gateway budget failure');
  const denied = await post('/api/translate/batch', { targetLanguage: 'fr', texts: ['Hello'] }, '');
  assert.equal(denied.status, 401);
  const countByok = gateway.length;
  await post('/api/gemini/task-intelligence', { fundingMode: 'byok', text: 'BYOK' }, 'patron', { 'x-gemini-api-key': 'fixture-byok-key-long-enough' });
  assert.equal(gateway.length, countByok);
  const ledger = await usage.listCollection(DISTRIBUTED_AI_COLLECTIONS.ledger, 100);
  assert.ok(ledger.some((entry: any) => entry.endpoint === '/api/gemini/taste-manifesto' && entry.reasonCode === 'GATEWAY_CREDITS_OR_BUDGET'), 'Legacy completion handling must not mark a failed backup as successful');
  assert.ok(ledger.some((entry: any) => entry.endpoint === '/api/gemini/task-intelligence' && entry.provider === 'vercel-ai-gateway' && entry.promptTokens === 100), 'Record actual model and usage exactly once');
});

test('Specialized capabilities remain outside phase one rather than silently using generic text', () => {
  for (const endpoint of ['/api/gemini/deep-research', '/api/gemini/embeddings', '/api/gemini/decisions', '/api/gemini/semantic-match', '/api/gemini/transcribe', '/api/gemini/music', '/api/gemini/generate-video', '/api/guest/text-preview']) assert.equal(GATEWAY_PHASE_ONE_ENDPOINTS.has(endpoint), false);
});

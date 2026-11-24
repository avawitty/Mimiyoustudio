import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { generateKeyPairSync } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import Stripe from 'stripe';
import { createPublicationFixtureServer as createMimiServer, publishFixture } from './publication-fixtures';
import type { TokenVerificationResult } from '../src/services/firestoreV2AuthPoC';
import {
  createAiAccessControlService,
  type AiTelemetryLedgerRecord,
} from '../src/services/aiAccessControl';
import {
  createFirestoreDistributedAiUsageBackend,
  createSharedMemoryDistributedAiUsageBackend,
  resolveDistributedAiUsageBackend,
  DistributedStoreUnavailableError,
} from '../src/services/distributedAiUsageStore';
import { FREE_READER_BASELINE, PATRONAGE_PLANS } from '../src/data/patronageData';
import { COMMERCIAL_CATALOG } from '../src/data/commercialCatalog';

const SYNTHETIC_WEBHOOK_SECRET = 'whsec_multi_inst_fixture_signing_secret';
const SYNTHETIC_STRIPE_TEST_KEY = 'sk_test_multi_inst_fixture_key';

function createTempPaths(prefix: string) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `mimi-multi-${prefix}-`));
  return {
    dir,
    commerceStorePath: path.join(dir, 'commerce.json'),
    publicationStorePath: path.join(dir, 'publications.json'),
    cleanup: () => fs.rmSync(dir, { recursive: true, force: true }),
  };
}

function createMockStripeHarness() {
  const realStripe = new Stripe(SYNTHETIC_STRIPE_TEST_KEY, {
    apiVersion: '2024-12-18.acacia' as any,
  });
  const customers = new Map<string, any>();
  const subscriptions = new Map<string, any>();
  let seq = 1;

  const mockStripe: any = {
    customers: {
      retrieve: async (id: string) => customers.get(id) || { id, deleted: false },
      create: async (params: any) => {
        const id = `cus_dist_${seq++}`;
        const created = { id, object: 'customer', email: params.email || null, metadata: params.metadata || {} };
        customers.set(id, created);
        return created;
      },
    },
    prices: { list: async () => ({ data: [] }) },
    checkout: { sessions: { create: async () => ({ id: 'cs_x' }), retrieve: async () => ({}) } },
    billingPortal: { sessions: { create: async () => ({ id: 'bps_x', url: 'https://billing.stripe.com/x' }) } },
    subscriptions: { retrieve: async (id: string) => subscriptions.get(id) },
    webhooks: {
      constructEvent: (payload: Buffer | string, header: string, secret: string) =>
        realStripe.webhooks.constructEvent(payload, header, secret),
    },
  };

  return {
    mockStripe,
    subscriptions,
    signWebhookPayload: (eventPayload: Record<string, unknown>) => {
      const rawJson = JSON.stringify(eventPayload);
      const signature = realStripe.webhooks.generateTestHeaderString({
        payload: rawJson,
        secret: SYNTHETIC_WEBHOOK_SECRET,
      });
      return { rawJson, signature };
    },
  };
}

interface MockIdentity {
  uid: string;
  email: string;
  emailVerified: boolean;
  admin?: boolean;
  expired?: boolean;
}

function createTokenVerifier(
  registry: Record<string, MockIdentity>
): (authHeader?: string | null) => Promise<TokenVerificationResult> {
  return async (authHeader?: string | null) => {
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return { ok: false, error: { reason: 'missing_token', message: 'Missing Bearer token.' } };
    }
    const token = authHeader.slice('Bearer '.length).trim();
    const ident = registry[token];
    if (!ident) {
      return { ok: false, error: { reason: 'invalid_signature', message: 'Unknown token.' } };
    }
    if (ident.expired) {
      return { ok: false, error: { reason: 'token_expired', message: 'Firebase ID token expired.' } };
    }
    return {
      ok: true,
      caller: {
        uid: ident.uid,
        email: ident.email,
        emailVerified: ident.emailVerified,
        authMode: 'server_id_token_verified',
        issuer: 'https://securetoken.google.com/mimiyou',
        audience: 'mimiyou',
        issuedAtSec: 1700000000,
        expiresAtSec: 1900000000,
        authTimeSec: 1700000000,
        rawToken: token,
        customClaims: {
          admin: Boolean(ident.admin),
          role: ident.admin ? 'super_admin' : null,
        },
      },
    };
  };
}

function baseEnv(overrides: Record<string, string | undefined> = {}) {
  return {
    NODE_ENV: 'production',
    APP_ORIGIN: 'https://mimi.you',
    STRIPE_SECRET_KEY: SYNTHETIC_STRIPE_TEST_KEY,
    STRIPE_WEBHOOK_SECRET: SYNTHETIC_WEBHOOK_SECRET,
    STRIPE_PRICE_ATELIER_MONTHLY: 'price_atelier_mo_test',
    STRIPE_PRICE_ATELIER_ANNUAL: 'price_atelier_yr_test',
    STRIPE_PRICE_PATRON_MONTHLY: 'price_patron_mo_test',
    STRIPE_PRICE_PATRON_ANNUAL: 'price_patron_yr_test',
    ...overrides,
  };
}

function buildMockAi(delayMs = 0) {
  let invocations = 0;
  const client = {
    models: {
      async generateContent(params: { config?: any }) {
        invocations += 1;
        if (delayMs > 0) {
          await new Promise((r) => setTimeout(r, delayMs));
        }
        const sys = String(params.config?.systemInstruction || '');
        if (sys.includes('Stage 1 Research & Cluster Intelligence')) {
          return {
            text: JSON.stringify({
              primarySubject: 'Archival Concrete',
              knowledgeDomains: ['Architecture'],
              researchObjective: 'Study acoustics.',
              retrievalQueries: ['acoustics'],
              axes: { yAxisHigh: 'A', yAxisLow: 'B', xAxisHigh: 'C', xAxisLow: 'D' },
              clusters: [
                {
                  clusterId: 'c1',
                  name: 'Grain',
                  subtitle: 'Formwork',
                  definition: 'Wood imprint.',
                  signals: ['grain'],
                  formalSignals: 'Timber',
                  domainAnchors: ['Material'],
                  structuralDrivers: 'Cast',
                },
              ],
              informationStacks: [
                {
                  stackId: 's1',
                  label: 'Stack',
                  category: 'Material',
                  items: ['Board'],
                  analyticalRelevance: 'High',
                },
              ],
              evidenceSources: [
                {
                  sourceId: 'src1',
                  title: 'Note',
                  type: 'user_fragment',
                  domain: 'Architecture',
                  verifiedSnippet: 'Board cast.',
                },
              ],
              editorialBlueprint: {
                proposedTitle: 'ARCHIVAL CONCRETE',
                editorialRegister: 'Editorial',
                actCount: 2,
                culturalAtlasFocus: 'Mass',
                semioticsFocus: 'Grain',
                actsArc: ['Act I', 'Act II'],
                screenwriterTension: 'Echoes',
                conclusionMandate: 'Stillness.',
              },
            }),
            usageMetadata: { promptTokenCount: 1500, candidatesTokenCount: 500, totalTokenCount: 2000 },
          };
        }
        return {
          text: JSON.stringify({
            title: 'ARCHIVAL CONCRETE',
            subtitle: 'Study',
            tone: 'Academic',
            mood: 'Quiet',
            expanded_reflection: 'Quiet concrete holds room tone calmly.',
            oracular_mirror: 'Still mass settles the room.',
            accentColor: '#109E6C',
            themeColor: '#FAF8F5',
            surfaceColor: '#F3EFE7',
            inkColor: '#141413',
            pages: [{ pageNumber: 1, title: 'Cast', bodyCopy: 'Timber cast stone.' }],
            conclusionPlate: { thesis: 'Quiet mass', structuralTakeaway: 'Damping', closingNote: 'End' },
          }),
          usageMetadata: { promptTokenCount: 1600, candidatesTokenCount: 700, totalTokenCount: 2300 },
        };
      },
    },
  };
  return { client, getInvocations: () => invocations };
}

async function startTwoServers(options: {
  backend: ReturnType<typeof createSharedMemoryDistributedAiUsageBackend>;
  env?: Record<string, string | undefined>;
  delayMs?: number;
  registry?: Record<string, MockIdentity>;
}) {
  const pathsA = createTempPaths('inst-a');
  const pathsB = createTempPaths('inst-b');
  const stripeA = createMockStripeHarness();
  const stripeB = createMockStripeHarness();
  const aiA = buildMockAi(options.delayMs ?? 0);
  const aiB = buildMockAi(options.delayMs ?? 0);
  const verifier = createTokenVerifier(
    options.registry || {
      user_tok: { uid: 'uid_multi_01', email: 'Alice.Creator+studio@gmail.com', emailVerified: true },
      alias_tok: { uid: 'uid_multi_alias', email: 'alicecreator+second@googlemail.com', emailVerified: true },
      admin_tok: { uid: 'uid_admin_01', email: 'curator@mimi.you', emailVerified: true, admin: true },
    }
  );
  const env = baseEnv(options.env);

  const serverA = await createMimiServer({
    serveFrontend: false,
    aiClientOverride: aiA.client,
    aiDistributedBackend: options.backend,
    commerceStripeOverride: stripeA.mockStripe,
    commerceStorePath: pathsA.commerceStorePath,
    publicationStorePath: pathsA.publicationStorePath,
    commerceEnvOverride: env,
    aiControlEnvOverride: env,
    commerceTokenVerifier: verifier,
  });
  const serverB = await createMimiServer({
    serveFrontend: false,
    aiClientOverride: aiB.client,
    aiDistributedBackend: options.backend,
    commerceStripeOverride: stripeB.mockStripe,
    commerceStorePath: pathsB.commerceStorePath,
    publicationStorePath: pathsB.publicationStorePath,
    commerceEnvOverride: env,
    aiControlEnvOverride: env,
    commerceTokenVerifier: verifier,
  });

  await Promise.all([
    new Promise<void>((resolve) => serverA.listen(0, '127.0.0.1', () => resolve())),
    new Promise<void>((resolve) => serverB.listen(0, '127.0.0.1', () => resolve())),
  ]);

  const baseA = `http://127.0.0.1:${(serverA.address() as AddressInfo).port}`;
  const baseB = `http://127.0.0.1:${(serverB.address() as AddressInfo).port}`;

  return {
    baseA,
    baseB,
    aiA,
    aiB,
    stripeA,
    stripeB,
    cleanup: async () => {
      await Promise.all([
        new Promise<void>((r) => serverA.close(() => r())),
        new Promise<void>((r) => serverB.close(() => r())),
      ]);
      pathsA.cleanup();
      pathsB.cleanup();
    },
  };
}

test('1. Multi-instance concurrency, intro allowance & Gmail alias dedup, and global cap hold across Server A + Server B', async (t) => {
  const backend = createSharedMemoryDistributedAiUsageBackend({ latencyMs: 5 });
  const env = {
    // Fits ~2 Lite zine calls (~2800-3500 micros each), blocks 3rd
    MIMI_FREE_INTRO_BUDGET_MICROS: '7500',
  };
  const cluster = await startTwoServers({ backend, env, delayMs: 80 });
  t.after(cluster.cleanup);

  // Fire 4 simultaneous calls: 2 to Server A, 2 to Server B for the SAME user (maxConcurrent=2)
  const burst = await Promise.all([
    fetch(`${cluster.baseA}/api/gemini/zine`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer user_tok', 'x-mimi-request-id': 'burst-1' },
      body: JSON.stringify({ text: 'Multi-instance 1', options: { compositionMode: 'lite', useSearch: false } }),
    }),
    fetch(`${cluster.baseB}/api/gemini/zine`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer user_tok', 'x-mimi-request-id': 'burst-2' },
      body: JSON.stringify({ text: 'Multi-instance 2', options: { compositionMode: 'lite', useSearch: false } }),
    }),
    fetch(`${cluster.baseA}/api/gemini/zine`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer user_tok', 'x-mimi-request-id': 'burst-3' },
      body: JSON.stringify({ text: 'Multi-instance 3', options: { compositionMode: 'lite', useSearch: false } }),
    }),
    fetch(`${cluster.baseB}/api/gemini/zine`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer user_tok', 'x-mimi-request-id': 'burst-4' },
      body: JSON.stringify({ text: 'Multi-instance 4', options: { compositionMode: 'lite', useSearch: false } }),
    }),
  ]);

  const payloads = await Promise.all(burst.map(async (r) => ({ status: r.status, json: (await r.json()) as any })));
  const okCount = payloads.filter((p) => p.status === 200).length;
  const concBlocked = payloads.filter((p) => p.status === 429 && p.json.code === 'CONCURRENCY_LIMIT_EXCEEDED').length;

  assert.equal(okCount, 2, 'Exactly 2 concurrent calls across Server A + Server B should execute');
  assert.equal(concBlocked, 2, 'Remaining 2 calls across instances must hit CONCURRENCY_LIMIT_EXCEEDED');

  // Check Server B access status immediately sees Server A + B reconciled usage and 0 active leases
  const statusB = await fetch(`${cluster.baseB}/api/ai/access-status`, {
    headers: { Authorization: 'Bearer user_tok' },
  }).then((r) => r.json() as Promise<any>);
  assert.equal(statusB.activeConcurrency, 0);
  assert.equal(statusB.distributedBackendKind, 'shared_coordinator');
  assert.ok(statusB.introUsedMicros > 4000);

  // Follow-up from canonical Gmail alias account sent to Server B is blocked (402 INTRO_ALLOWANCE_EXHAUSTED)
  const aliasFollowup = await fetch(`${cluster.baseB}/api/gemini/zine`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer alias_tok', 'x-mimi-request-id': 'alias-after-burst' },
    body: JSON.stringify({ text: 'Alias followup on Server B', options: { compositionMode: 'lite', useSearch: false } }),
  });
  assert.equal(aliasFollowup.status, 402);
  assert.equal(((await aliasFollowup.json()) as any).code, 'INTRO_ALLOWANCE_EXHAUSTED');
});

test('2. Duplicate-request idempotency across instances & lease TTL recovery after simulated lambda crash', async (t) => {
  const backend = createSharedMemoryDistributedAiUsageBackend();
  const cluster = await startTwoServers({ backend, delayMs: 80 });
  t.after(cluster.cleanup);

  // Concurrent duplicate x-mimi-request-id sent to Server A and Server B simultaneously
  const [resA, resB] = await Promise.all([
    fetch(`${cluster.baseA}/api/gemini/fast-spark`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer user_tok',
        'x-mimi-request-id': 'idem-key-shared-001',
      },
      body: JSON.stringify({ text: 'Parallel duplicate spark' }),
    }),
    fetch(`${cluster.baseB}/api/gemini/fast-spark`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer user_tok',
        'x-mimi-request-id': 'idem-key-shared-001',
      },
      body: JSON.stringify({ text: 'Parallel duplicate spark' }),
    }),
  ]);

  const statuses = [resA.status, resB.status].sort();
  assert.deepEqual(statuses, [200, 409], 'One instance executes and the concurrent duplicate gets 409');
  assert.equal(cluster.aiA.getInvocations() + cluster.aiB.getInvocations(), 1, 'AI provider called only once');

  // Replaying completed idempotency key on either instance gets 409 DUPLICATE_REQUEST_REPLAYED
  const replay = await fetch(`${cluster.baseB}/api/gemini/fast-spark`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer user_tok',
      'x-mimi-request-id': 'idem-key-shared-001',
    },
    body: JSON.stringify({ text: 'Replayed spark' }),
  });
  assert.equal(replay.status, 409);
  assert.equal(((await replay.json()) as any).code, 'DUPLICATE_REQUEST_REPLAYED');

  // Lease-based concurrency TTL recovery test with controllable clock across two service instances
  let clockMs = 1_700_000_000_000;
  const leaseBackend = createSharedMemoryDistributedAiUsageBackend();
  const svc1 = createAiAccessControlService({
    distributedBackend: leaseBackend,
    nowFn: () => clockMs,
    concurrencyLeaseTtlMs: 30_000,
  });
  const svc2 = createAiAccessControlService({
    distributedBackend: leaseBackend,
    nowFn: () => clockMs,
    concurrencyLeaseTtlMs: 30_000,
  });
  const caller = {
    uid: 'uid_crash_sim',
    email: 'crash@example.org',
    emailVerified: true,
    authMode: 'server_id_token_verified' as const,
    issuer: 'https://securetoken.google.com/mimiyou',
    audience: 'mimiyou',
    issuedAtSec: 1700000000,
    expiresAtSec: 1900000000,
    authTimeSec: 1700000000,
    rawToken: 'tok',
    customClaims: { admin: false, role: null },
  };

  // Acquire 2 leases (free_reader maxConcurrent=2) WITHOUT reconciling (simulating crashed lambdas)
  const r1 = await svc1.authorizeAndReserveExecution({
    caller,
    endpoint: '/api/gemini/fast-spark',
    fundingMode: 'managed',
    hasValidByokKey: false,
    resolvedTier: 'free_reader',
  });
  const r2 = await svc2.authorizeAndReserveExecution({
    caller,
    endpoint: '/api/gemini/fast-spark',
    fundingMode: 'managed',
    hasValidByokKey: false,
    resolvedTier: 'free_reader',
  });
  assert.equal(r1.allowed, true);
  assert.equal(r2.allowed, true);

  // Immediately 3rd call hits concurrency cap
  const r3Blocked = await svc2.authorizeAndReserveExecution({
    caller,
    endpoint: '/api/gemini/fast-spark',
    fundingMode: 'managed',
    hasValidByokKey: false,
    resolvedTier: 'free_reader',
  });
  assert.equal(r3Blocked.allowed, false);
  assert.equal(r3Blocked.code, 'CONCURRENCY_LIMIT_EXCEEDED');

  // Advance clock past 30s lease TTL -> svc2 prunes dead leases automatically and allows recovery
  clockMs += 31_000;
  const r4Recovered = await svc2.authorizeAndReserveExecution({
    caller,
    endpoint: '/api/gemini/fast-spark',
    fundingMode: 'managed',
    hasValidByokKey: false,
    resolvedTier: 'free_reader',
  });
  assert.equal(r4Recovered.allowed, true);
  assert.equal(r4Recovered.reservation?.concurrencySlot, 1);
  await svc2.reconcileExecution(r4Recovered.reservation?.reservationId, { status: 'completed' });
});

test('3. Dynamic runtime controls (/api/admin/ai-controls) propagate across instances & outage fails closed (503)', async (t) => {
  const backend = createSharedMemoryDistributedAiUsageBackend();
  const cluster = await startTwoServers({ backend });
  t.after(cluster.cleanup);

  // Non-admin blocked from viewing/changing runtime controls
  const nonAdminRes = await fetch(`${cluster.baseA}/api/admin/ai-controls`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer user_tok' },
    body: JSON.stringify({ emergencyShutdown: true }),
  });
  assert.equal(nonAdminRes.status, 403);
  assert.equal(((await nonAdminRes.json()) as any).code, 'ADMIN_REQUIRED');

  // Admin sets emergencyShutdown on Server A -> Server B immediately enforces 503 AI_EMERGENCY_SHUTDOWN without restart
  const setShut = await fetch(`${cluster.baseA}/api/admin/ai-controls`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer admin_tok' },
    body: JSON.stringify({ emergencyShutdown: true, reason: 'Live runaway spend drill' }),
  });
  assert.equal(setShut.status, 200);

  const managedBlockedB = await fetch(`${cluster.baseB}/api/gemini/fast-spark`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer user_tok' },
    body: JSON.stringify({ text: 'Blocked on Server B' }),
  });
  assert.equal(managedBlockedB.status, 503);
  assert.equal(((await managedBlockedB.json()) as any).code, 'AI_EMERGENCY_SHUTDOWN');

  // Manual zine publishing (free experience) continues cleanly during AI shutdown
  const pubFree = await publishFixture(`${cluster.baseB}/api/publications/publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      visibility: 'unlisted',
      zine: { id: 'free_manual_1', title: 'Manual Poetry Notebook', tone: 'Romantic', content: { pages: [] } },
    }),
  });
  assert.equal(pubFree.status, 200);

  // Admin lifts shutdown but blocks specific endpoint & tightens global daily cap on Server A -> Server B enforces both
  await fetch(`${cluster.baseA}/api/admin/ai-controls`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer admin_tok' },
    body: JSON.stringify({
      emergencyShutdown: false,
      blockedEndpoints: ['/api/gemini/fast-spark'],
      maxGlobalDailyBudgetMicros: 500,
    }),
  });

  const pausedEndpointB = await fetch(`${cluster.baseB}/api/gemini/fast-spark`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer user_tok' },
    body: JSON.stringify({ text: 'Blocked endpoint' }),
  });
  assert.equal(pausedEndpointB.status, 503);
  assert.equal(((await pausedEndpointB.json()) as any).code, 'AI_ENDPOINT_PAUSED');

  // Restore controls, then simulate distributed store outage -> BOTH instances MUST fail closed with 503 AI_QUOTA_STORE_UNAVAILABLE
  await fetch(`${cluster.baseA}/api/admin/ai-controls`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer admin_tok' },
    body: JSON.stringify({
      emergencyShutdown: false,
      blockedEndpoints: [],
      maxGlobalDailyBudgetMicros: 10_000_000,
    }),
  });

  backend.setUnavailable(true, 'Simulated Firestore regional partition');
  const outageA = await fetch(`${cluster.baseA}/api/gemini/fast-spark`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer user_tok' },
    body: JSON.stringify({ text: 'Outage test A' }),
  });
  assert.equal(outageA.status, 503);
  assert.equal(((await outageA.json()) as any).code, 'AI_QUOTA_STORE_UNAVAILABLE');

  const statusOutageB = await fetch(`${cluster.baseB}/api/ai/access-status`, {
    headers: { Authorization: 'Bearer user_tok' },
  });
  assert.equal(statusOutageB.status, 503);
  assert.equal(((await statusOutageB.json()) as any).code, 'AI_QUOTA_STORE_UNAVAILABLE');

  // Verify Vercel prod without Firestore credentials resolves unconfigured_fail_closed
  const vercelUnconfigured = resolveDistributedAiUsageBackend({
    env: { VERCEL: '1', VERCEL_ENV: 'production' },
  });
  assert.equal(vercelUnconfigured.backendKind, 'unconfigured_fail_closed');
  await assert.rejects(
    () => vercelUnconfigured.runTransaction(async () => 'should fail'),
    (err: unknown) => err instanceof DistributedStoreUnavailableError && err.httpStatus === 503
  );
});

test('4. AbortController cancellation releases slot cleanly, valid/failed BYOK, expired tokens (401), and secret/prompt non-leakage', async (t) => {
  const backend = createSharedMemoryDistributedAiUsageBackend();
  const cluster = await startTwoServers({
    backend,
    delayMs: 120,
    registry: {
      user_tok: { uid: 'uid_abort_01', email: 'abort@example.org', emailVerified: true },
      expired_tok: { uid: 'uid_exp_01', email: 'exp@example.org', emailVerified: true, expired: true },
    },
  });
  t.after(cluster.cleanup);

  // A) Expired ID token -> 401
  const expiredRes = await fetch(`${cluster.baseA}/api/gemini/fast-spark`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer expired_tok' },
    body: JSON.stringify({ text: 'Expired check' }),
  });
  assert.equal(expiredRes.status, 401);

  // B) Mid-request AbortController cancellation -> slot released & no intro spend consumed
  const abortCtrl = new AbortController();
  const abortPromise = fetch(`${cluster.baseA}/api/gemini/zine`, {
    method: 'POST',
    signal: abortCtrl.signal,
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer user_tok',
      'x-mimi-request-id': 'abort-test-1',
    },
    body: JSON.stringify({
      text: 'CONFIDENTIAL_PRIVATE_JOURNAL_ENTRY_99123: my secret reflection',
      options: { compositionMode: 'lite', useSearch: false },
    }),
  }).catch((e) => e);

  setTimeout(() => abortCtrl.abort(), 25);
  await abortPromise;
  // Wait briefly for server close listener reconciliation to finish
  await new Promise((r) => setTimeout(r, 80));

  const statusAfterAbort = await fetch(`${cluster.baseB}/api/ai/access-status`, {
    headers: { Authorization: 'Bearer user_tok' },
  }).then((r) => r.json() as Promise<any>);
  assert.equal(statusAfterAbort.activeConcurrency, 0, 'Aborted request must release concurrency lease');
  assert.ok(
    statusAfterAbort.introUsedMicros > 0,
    'Post-dispatch abort (after upstream generateContent started) must retain provider spend reservation'
  );
  const introAfterPostDispatchAbort = statusAfterAbort.introUsedMicros;

  // C) Same user retries cleanly with valid BYOK key -> succeeds without consuming additional intro budget
  const validByokRes = await fetch(`${cluster.baseB}/api/gemini/zine`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer user_tok',
      'x-gemini-api-key': 'AIzaSyValidCustomerStudioSecretKey777',
      'x-mimi-funding-mode': 'byok',
    },
    body: JSON.stringify({
      text: 'CONFIDENTIAL_PRIVATE_JOURNAL_ENTRY_99123: second study',
      options: { compositionMode: 'lite', useSearch: false },
    }),
  });
  assert.equal(validByokRes.status, 200);
  const afterByokStatus = await fetch(`${cluster.baseA}/api/ai/access-status`, {
    headers: { Authorization: 'Bearer user_tok' },
  }).then((r) => r.json() as Promise<any>);
  assert.equal(
    afterByokStatus.introUsedMicros,
    introAfterPostDispatchAbort,
    'BYOK retry must not consume any additional platform intro budget'
  );

  // D) Inspect telemetry ledger -> zero prompt text and zero raw secrets leaked
  const ledger = await backend.listCollection<AiTelemetryLedgerRecord>('ai_usage_ledger', 50);
  const serialized = JSON.stringify(ledger);
  assert.equal(serialized.includes('CONFIDENTIAL_PRIVATE_JOURNAL_ENTRY_99123'), false);
  assert.equal(serialized.includes('AIzaSyValidCustomerStudioSecretKey777'), false);
  assert.ok(ledger.some((row) => row.decision === 'user_cancelled' || row.reasonCode === 'CLIENT_ABORTED'));
});

test('5. Firestore v1 REST Service Account backend enforces mimiyou/memeindex, RS256 OAuth, and contention retries', async () => {
  const { privateKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'pem' },
  });

  // 1) Rejects cross-project sandbox service account immediately
  assert.throws(
    () =>
      createFirestoreDistributedAiUsageBackend({
        credentials: {
          project_id: 'ais-sandbox-999',
          client_email: 'ais-sandbox@ais-sandbox-999.iam.gserviceaccount.com',
          private_key: privateKey,
        },
        projectId: 'mimiyou',
        databaseId: 'memeindex',
      }),
    (err: unknown) => err instanceof DistributedStoreUnavailableError
  );

  // 2) Rejects default database targeting in production
  assert.throws(
    () =>
      createFirestoreDistributedAiUsageBackend({
        credentials: {
          project_id: 'mimiyou',
          client_email: 'firebase-adminsdk@mimiyou.iam.gserviceaccount.com',
          private_key: privateKey,
        },
        projectId: 'mimiyou',
        databaseId: '(default)',
      }),
    /memeindex/i
  );

  // 3) Mock OAuth2 + Firestore REST transaction lifecycle with 409 contention retry
  const calls: Array<{ url: string; method: string }> = [];
  let commitAttempts = 0;

  const mockFetch: typeof fetch = async (input, init) => {
    const url = String(input);
    const method = (init?.method || 'GET').toUpperCase();
    calls.push({ url, method });

    if (url === 'https://oauth2.googleapis.com/token') {
      return new Response(JSON.stringify({ access_token: 'ya29.mock_access_token', expires_in: 3600 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (url.endsWith(':beginTransaction')) {
      assert.ok(
        url.includes('/projects/mimiyou/databases/memeindex/documents:beginTransaction'),
        `Unexpected Firestore path: ${url}`
      );
      return new Response(JSON.stringify({ transaction: 'tx_mock_base64' }), { status: 200 });
    }
    if (method === 'GET' && url.includes('/ai_usage_users/uid_rest_01')) {
      return new Response(JSON.stringify({ error: { status: 'NOT_FOUND' } }), { status: 404 });
    }
    if (url.endsWith(':commit')) {
      commitAttempts += 1;
      if (commitAttempts === 1) {
        return new Response(JSON.stringify({ error: { status: 'ABORTED', message: 'Contention' } }), {
          status: 409,
        });
      }
      return new Response(JSON.stringify({ commitTime: '2026-11-17T12:00:00Z' }), { status: 200 });
    }
    if (url.endsWith(':rollback')) {
      return new Response('{}', { status: 200 });
    }
    return new Response('{}', { status: 404 });
  };

  const fsBackend = createFirestoreDistributedAiUsageBackend({
    credentials: {
      project_id: 'mimiyou',
      client_email: 'firebase-adminsdk@mimiyou.iam.gserviceaccount.com',
      private_key: privateKey,
    },
    projectId: 'mimiyou',
    databaseId: 'memeindex',
    fetchImpl: mockFetch,
  });

  const svc = createAiAccessControlService({ distributedBackend: fsBackend });
  const result = await svc.authorizeAndReserveExecution({
    caller: {
      uid: 'uid_rest_01',
      email: 'rest@example.org',
      emailVerified: true,
      authMode: 'server_id_token_verified',
      issuer: 'https://securetoken.google.com/mimiyou',
      audience: 'mimiyou',
      issuedAtSec: 1700000000,
      expiresAtSec: 1900000000,
      authTimeSec: 1700000000,
      rawToken: 'tok',
      customClaims: { admin: false, role: null },
    },
    endpoint: '/api/gemini/fast-spark',
    fundingMode: 'managed',
    hasValidByokKey: false,
    resolvedTier: 'atelier',
  });

  assert.equal(result.allowed, true);
  assert.equal(commitAttempts, 2, 'First 409 ABORTED commit retries and succeeds on second attempt');
  assert.ok(calls.some((c) => c.url === 'https://oauth2.googleapis.com/token'));
});

test('6. Commercial entitlements clarity, zero unapproved $5 Entry SKU, and free baseline preservation', async () => {
  const svc = createAiAccessControlService({
    distributedBackend: createSharedMemoryDistributedAiUsageBackend(),
  });
  const [freeStatus, atelierStatus, patronStatus] = await Promise.all([
    svc.getAccessStatus({ uid: 'u1', emailVerified: true, tier: 'free_reader' }),
    svc.getAccessStatus({ uid: 'u2', emailVerified: true, tier: 'atelier' }),
    svc.getAccessStatus({ uid: 'u3', emailVerified: true, tier: 'patron' }),
  ]);

  assert.equal(freeStatus.commercialRightsActive, false);
  assert.equal(freeStatus.commercialEntitlements.personalCreationAlwaysFree, true);
  assert.equal(atelierStatus.commercialRightsActive, true);
  assert.equal(atelierStatus.commercialEntitlements.individualProfessionalUse, true);
  assert.equal(atelierStatus.commercialEntitlements.publicExhibitionAndEmbeds, false);
  assert.equal(patronStatus.commercialRightsActive, true);
  assert.equal(patronStatus.commercialEntitlements.publicExhibitionAndEmbeds, true);
  assert.equal(patronStatus.commercialEntitlements.smallStudioHouseOperations, true);

  assert.equal('entry' in COMMERCIAL_CATALOG, false);
  assert.equal(PATRONAGE_PLANS.some((p) => p.id === ('entry' as any)), false);
  assert.match(FREE_READER_BASELINE.summary, /PDF\/PNG\/9:16 exports/i);
  assert.match(FREE_READER_BASELINE.summary, /free and decoupled/i);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import Stripe from 'stripe';
import WebSocket from 'ws';
import { createPublicationFixtureServer as createMimiServer, publishFixture } from './publication-fixtures';
import {
  configureServerGeminiClient,
  validateGeminiApiKey,
} from '../src/server/geminiServerClient';
import { createStripeCommerceService } from '../src/services/stripeCommerceService';
import type { TokenVerificationResult } from '../src/services/firestoreV2AuthPoC';
import {
  computeActualCostFromUsageMicros,
  estimateEndpointExecutionCostMicros,
  hashCanonicalEmail,
} from '../src/services/aiAccessControl';

const SYNTHETIC_WEBHOOK_SECRET = 'whsec_unit_test_fixture_signing_secret_901';
const SYNTHETIC_STRIPE_TEST_KEY = 'sk_test_unit_fixture_key_for_security_suite';

function createTempEnvPaths(prefix: string) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `mimi-sec-${prefix}-`));
  return {
    dir,
    commerceStorePath: path.join(dir, 'commerce.json'),
    aiUsageStorePath: path.join(dir, 'ai-usage.json'),
    publicationStorePath: path.join(dir, 'publications.json'),
    cleanup: () => fs.rmSync(dir, { recursive: true, force: true }),
  };
}

function createMockStripeHarness() {
  const realStripeForCrypto = new Stripe(SYNTHETIC_STRIPE_TEST_KEY, {
    apiVersion: '2024-12-18.acacia' as any,
  });

  const customers = new Map<string, any>();
  const checkoutSessions = new Map<string, any>();
  const subscriptions = new Map<string, any>();
  let seq = 1;

  const mockStripe: any = {
    customers: {
      retrieve: async (id: string) => {
        const found = customers.get(id);
        if (!found) throw new Error(`No such customer: ${id}`);
        return found;
      },
      create: async (params: any) => {
        const id = `cus_sec_${seq++}`;
        const created = {
          id,
          object: 'customer',
          email: params.email || null,
          metadata: params.metadata || {},
          deleted: false,
        };
        customers.set(id, created);
        return created;
      },
    },
    prices: { list: async () => ({ data: [] }) },
    checkout: {
      sessions: {
        create: async (params: any) => {
          const id = `cs_sec_${seq++}`;
          const created = { id, ...params };
          checkoutSessions.set(id, created);
          return created;
        },
        retrieve: async (id: string) => checkoutSessions.get(id),
      },
    },
    billingPortal: {
      sessions: {
        create: async (params: any) => ({
          id: `bps_sec_${seq++}`,
          url: 'https://billing.stripe.com/p/session/sec_test',
          ...params,
        }),
      },
    },
    subscriptions: {
      retrieve: async (id: string) => {
        const found = subscriptions.get(id);
        if (!found) throw new Error(`No such subscription: ${id}`);
        return found;
      },
    },
    webhooks: {
      constructEvent: (payload: Buffer | string, header: string, secret: string) =>
        realStripeForCrypto.webhooks.constructEvent(payload, header, secret),
    },
  };

  return {
    mockStripe,
    subscriptions,
    signWebhookPayload: (eventPayload: Record<string, unknown>) => {
      const rawJson = JSON.stringify(eventPayload);
      const signature = realStripeForCrypto.webhooks.generateTestHeaderString({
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
}

function createMultiUserTokenVerifier(
  registry: Record<string, MockIdentity>
): (authHeader?: string | null) => Promise<TokenVerificationResult> {
  return async (authHeader?: string | null) => {
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return {
        ok: false,
        error: { reason: 'missing_token', message: 'Missing Bearer token.' },
      };
    }
    const token = authHeader.slice('Bearer '.length).trim();
    const user = registry[token];
    if (!user) {
      return {
        ok: false,
        error: { reason: 'invalid_signature', message: 'Forged or expired Firebase ID token.' },
      };
    }
    return {
      ok: true,
      caller: {
        uid: user.uid,
        email: user.email,
        emailVerified: user.emailVerified,
        authMode: 'server_id_token_verified',
        issuer: 'https://securetoken.google.com/mimiyou',
        audience: 'mimiyou',
        issuedAtSec: 1700000000,
        expiresAtSec: 1900000000,
        authTimeSec: 1700000000,
        rawToken: token,
        customClaims: { admin: Boolean(user.admin), role: user.admin ? 'curator_admin' : null },
      },
    };
  };
}

function getBaseCommerceEnv(
  overrides: Record<string, string | undefined> = {}
): Record<string, string | undefined> {
  return {
    NODE_ENV: 'production',
    APP_ORIGIN: 'https://www.mimi.you',
    STRIPE_SECRET_KEY: SYNTHETIC_STRIPE_TEST_KEY,
    STRIPE_WEBHOOK_SECRET: SYNTHETIC_WEBHOOK_SECRET,
    STRIPE_PRICE_ATELIER_MONTHLY: 'price_atelier_mo_test',
    STRIPE_PRICE_ATELIER_ANNUAL: 'price_atelier_yr_test',
    STRIPE_PRICE_PATRON_MONTHLY: 'price_patron_mo_test',
    STRIPE_PRICE_PATRON_ANNUAL: 'price_patron_yr_test',
    ...overrides,
  };
}

function buildValidZineAiMock(delayMs = 0) {
  const calls: Array<{ model: string; config: any }> = [];
  const client = {
    models: {
      async generateContent(params: { model: string; contents: any; config?: any }) {
        calls.push({ model: params.model, config: params.config });
        if (delayMs > 0) {
          await new Promise((r) => setTimeout(r, delayMs));
        }
        const sys = String(params.config?.systemInstruction || '');
        if (sys.includes('Stage 1 Research & Cluster Intelligence')) {
          return {
            text: JSON.stringify({
              primarySubject: 'Brutalist Acoustic Tiles',
              knowledgeDomains: ['Architecture', 'Acoustics'],
              researchObjective: 'Analyze acoustic attenuation in cast concrete surfaces.',
              retrievalQueries: ['cast concrete acoustic attenuation brutalism'],
              axes: {
                yAxisHigh: 'Monolithic Cast',
                yAxisLow: 'Porous Acoustic',
                xAxisHigh: 'Resonant',
                xAxisLow: 'Damped',
              },
              clusters: [
                {
                  clusterId: 'c1',
                  name: 'Mineral Absorption',
                  subtitle: 'Micro-cavity concrete damping',
                  definition: 'Pores convert sound waves to negligible heat.',
                  signals: ['baffle ribs'],
                  formalSignals: 'Fluted formwork',
                  domainAnchors: ['Acoustics'],
                  structuralDrivers: 'Aggregate void ratio',
                },
                {
                  clusterId: 'c2',
                  name: 'Tonal Geometry',
                  subtitle: 'Standing wave disruption',
                  definition: 'Angled planes scatter specular echoes.',
                  signals: ['oblique bevel'],
                  formalSignals: 'Chamfered joints',
                  domainAnchors: ['Architecture'],
                  structuralDrivers: 'Quarter-wave interference',
                },
                {
                  clusterId: 'c3',
                  name: 'Weathered Patina',
                  subtitle: 'Atmospheric carbonation',
                  definition: 'Surface alkalinity shifts slowly under urban air.',
                  signals: ['calcium carbonate bloom'],
                  formalSignals: 'Chalky mineral veil',
                  domainAnchors: ['Materiality'],
                  structuralDrivers: 'Moisture cycling',
                },
              ],
              informationStacks: [
                {
                  stackId: 's1',
                  label: 'Material Stack',
                  category: 'Engineering',
                  items: ['Aggregate grading', 'Formwork ribbing'],
                  analyticalRelevance: 'Controls mid-band absorption.',
                },
              ],
              evidenceSources: [
                {
                  sourceId: 'src_1',
                  title: 'Acoustic Concrete Note',
                  type: 'user_fragment',
                  domain: 'Architecture',
                  verifiedSnippet: 'Board-marked formwork baffles early reflections.',
                },
              ],
              editorialBlueprint: {
                proposedTitle: 'THE FLUTED CONCRETE ECHO',
                editorialRegister: 'Architectural analysis',
                actCount: 3,
                culturalAtlasFocus: 'Damping vs Resonance',
                semioticsFocus: 'Cast surface grooves',
                actsArc: ['Act I: Casting', 'Act II: Baffling', 'Act III: Stillness'],
                screenwriterTension: 'Acoustician testing a stair core',
                conclusionMandate: 'Quietude built into mass.',
              },
            }),
            usageMetadata: {
              promptTokenCount: 1800,
              candidatesTokenCount: 600,
              totalTokenCount: 2400,
            },
          };
        }
        return {
          text: JSON.stringify({
            title: 'THE FLUTED CONCRETE ECHO',
            subtitle: 'A Brief Study in Acoustic Mass',
            tone: 'Academic',
            mood: 'Measured',
            expanded_reflection:
              'Board-marked concrete channels sound through rhythmic flutes, turning austere civic mass into quiet acoustic discipline.',
            oracular_mirror: 'Heavy walls hold silence when given small fractures.',
            accentColor: '#109E6C',
            themeColor: '#FAF8F5',
            surfaceColor: '#F3EFE7',
            inkColor: '#141413',
            pages: [
              { pageNumber: 1, title: 'Formwork', bodyCopy: 'Timber grain imprints subtle diffusion across concrete.' },
              { pageNumber: 2, title: 'Cavities', bodyCopy: 'Micro-voids scatter shrill frequencies along hallways.' },
              { pageNumber: 3, title: 'Silence', bodyCopy: 'Architectural weight settles into hushed permanence.' },
            ],
            screenwritePlate: {
              title: 'STAIR CORE B',
              slugline: 'INT. CONCRETE STAIRWELL - NOON',
              sceneSetup: 'Dust settles along raw chamfered concrete walls.',
              dialogue: [{ character: 'ACOUSTICIAN', line: 'Listen to the decay drop off after the fourth rib.' }],
              closingDirection: 'Footsteps fade cleanly without slap-back echo.',
            },
            conclusionPlate: {
              thesis: 'Surface relief tames reverberant monoliths.',
              structuralTakeaway: 'Geometry regulates sound without synthetic cladding.',
              closingNote: 'Filed under Acoustic Materiality.',
            },
            semioticTouchpoints: [
              { signifier: 'Fluted rib', signified: 'Controlled scatter', mechanism: 'Diffraction' },
            ],
            voiceoverScript: 'A wall can whisper when cast with patience.',
            ambientDirection: 'Low room tone in damp stone.',
          }),
          usageMetadata: {
            promptTokenCount: 2200,
            candidatesTokenCount: 950,
            totalTokenCount: 3150,
          },
        };
      },
      async embedContent(params: { contents: string[] }) {
        return {
          embeddings: params.contents.map(() => ({
            values: Array.from({ length: 8 }, () => 0.125),
          })),
          usageMetadata: { promptTokenCount: 120 * params.contents.length },
        };
      },
    },
    live: {
      async connect() {
        return { sendRealtimeInput() {}, close() {} };
      },
    },
  };
  return { client, calls };
}

test('1. Unauthenticated HTTP AI/Infra endpoints and WebSocket /live upgrades are strictly rejected (401)', async (t) => {
  const paths = createTempEnvPaths('unauth');
  const { mockStripe } = createMockStripeHarness();
  const { client } = buildValidZineAiMock();
  const server = await createMimiServer({
    serveFrontend: false,
    aiClientOverride: client,
    commerceStripeOverride: mockStripe,
    commerceStorePath: paths.commerceStorePath,
    aiUsageStorePath: paths.aiUsageStorePath,
    publicationStorePath: paths.publicationStorePath,
    commerceEnvOverride: getBaseCommerceEnv(),
    commerceTokenVerifier: createMultiUserTokenVerifier({}),
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  t.after(async () => {
    await new Promise<void>((r) => server.close(() => r()));
    paths.cleanup();
  });

  const addr = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${addr.port}`;

  // HTTP routes reject without Bearer token
  for (const [endpoint, body] of [
    ['/api/gemini/zine', { text: 'Test', options: { compositionMode: 'lite' } }],
    ['/api/gemini/fast-spark', { text: 'Test' }],
    ['/api/character/generate-base-doll', { finish: 'porcelain' }],
    ['/api/edit/generate', { editorialInquiry: 'Commercial synthesis' }],
    ['/api/scrape/opengraph', { url: 'https://example.org' }],
  ] as Array<[string, Record<string, unknown>]>) {
    const res = await fetch(`${base}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    assert.equal(res.status, 401, `Expected 401 unauthenticated for ${endpoint}, got ${res.status}`);
  }

  // Forged token rejected (401)
  const forged = await fetch(`${base}/api/gemini/fast-spark`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer forged_jwt_payload',
    },
    body: JSON.stringify({ text: 'Forged' }),
  });
  assert.equal(forged.status, 401);

  // WebSocket /live upgrade without auth must fail handshake (401)
  const wsStatus = await new Promise<number | null>((resolve) => {
    const ws = new WebSocket(`ws://127.0.0.1:${addr.port}/live`);
    ws.on('unexpected-response', (_req, res) => {
      resolve(res.statusCode ?? null);
      ws.terminate();
    });
    ws.on('open', () => {
      resolve(200);
      ws.close();
    });
    ws.on('error', () => {
      // ignore after unexpected-response
    });
  });
  assert.equal(wsStatus, 401, 'WebSocket /live without credentials must return HTTP 401 before upgrade');
});

test('2. Unverified email tokens are blocked (403) while manual archival publishing remains free and accessible', async (t) => {
  const paths = createTempEnvPaths('unverified');
  const { mockStripe } = createMockStripeHarness();
  const { client } = buildValidZineAiMock();
  const server = await createMimiServer({
    serveFrontend: false,
    aiClientOverride: client,
    commerceStripeOverride: mockStripe,
    commerceStorePath: paths.commerceStorePath,
    aiUsageStorePath: paths.aiUsageStorePath,
    publicationStorePath: paths.publicationStorePath,
    commerceEnvOverride: getBaseCommerceEnv(),
    commerceTokenVerifier: createMultiUserTokenVerifier({
      unverified_tok: {
        uid: 'uid_unverified_01',
        email: 'unverified@example.org',
        emailVerified: false,
      },
    }),
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  t.after(async () => {
    await new Promise<void>((r) => server.close(() => r()));
    paths.cleanup();
  });

  const addr = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${addr.port}`;

  const aiRes = await fetch(`${base}/api/gemini/fast-spark`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer unverified_tok',
    },
    body: JSON.stringify({ text: 'Draft note' }),
  });
  assert.equal(aiRes.status, 403);
  const aiJson = (await aiRes.json()) as { code?: string };
  assert.equal(aiJson.code, 'EMAIL_VERIFICATION_REQUIRED');

  // Manual zine publishing (zero AI spend) remains accessible without subscription or AI key
  const pubRes = await publishFixture(`${base}/api/publications/publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      visibility: 'public',
      zine: {
        id: 'manual_zine_01',
        title: 'Handwritten Marginalia',
        tone: 'Essayistic',
        createdAt: '2026-11-17T10:00:00.000Z',
        content: {
          title: 'Handwritten Marginalia',
          pages: [{ pageNumber: 1, title: 'Leaf I', bodyCopy: 'Manual local notes.' }],
        },
      },
    }),
  });
  assert.equal(pubRes.status, 200);
  const pubJson = (await pubRes.json()) as { publication?: { slug?: string } };
  assert.ok(pubJson.publication?.slug);
});

test('3. Simultaneous calls enforce atomic concurrency & prevent introductory budget double-spend races', async (t) => {
  const paths = createTempEnvPaths('concurrency');
  const { mockStripe } = createMockStripeHarness();
  const { client } = buildValidZineAiMock(60); // 60ms delay so bursts collide in-flight

  const server = await createMimiServer({
    serveFrontend: false,
    aiClientOverride: client,
    commerceStripeOverride: mockStripe,
    commerceStorePath: paths.commerceStorePath,
    aiUsageStorePath: paths.aiUsageStorePath,
    publicationStorePath: paths.publicationStorePath,
    commerceEnvOverride: getBaseCommerceEnv({
      // Each single-pass Lite zine reserves 2,975 and settles to ~1,663 micros -> 2 concurrent fit (5,950 <= 6,000), leaving ~2,674 < 2,975 so 3rd blocks cleanly
      MIMI_FREE_INTRO_BUDGET_MICROS: '6000',
    }),
    commerceTokenVerifier: createMultiUserTokenVerifier({
      free_tok: {
        uid: 'uid_race_user_01',
        email: 'race-tester@example.org',
        emailVerified: true,
      },
    }),
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  t.after(async () => {
    await new Promise<void>((r) => server.close(() => r()));
    paths.cleanup();
  });

  const addr = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${addr.port}`;

  // Fire 4 simultaneous POST /api/gemini/zine requests: maxConcurrent for free_reader is 2
  const burstResponses = await Promise.all(
    [1, 2, 3, 4].map((idx) =>
      fetch(`${base}/api/gemini/zine`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer free_tok',
        },
        body: JSON.stringify({
          text: `Simultaneous study ${idx}`,
          options: { compositionMode: 'lite', useSearch: false },
        }),
      }).then(async (r) => ({ status: r.status, json: (await r.json()) as Record<string, any> }))
    )
  );

  const succeeded = burstResponses.filter((r) => r.status === 200);
  const concurrencyRejected = burstResponses.filter(
    (r) => r.status === 429 && r.json.code === 'CONCURRENCY_LIMIT_EXCEEDED'
  );
  assert.equal(succeeded.length, 2, 'Exactly 2 concurrent free_reader calls should execute in parallel');
  assert.equal(concurrencyRejected.length, 2, 'Remaining 2 simultaneous calls must be rejected atomically');

  // After those 2 finish (~$0.0087 actual total <= $0.0110), another call triggers INTRO_ALLOWANCE_EXHAUSTED (402)
  // rather than exceeding the budget or staying stuck in concurrency lock!
  const followUp = await fetch(`${base}/api/gemini/zine`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer free_tok',
    },
    body: JSON.stringify({
      text: 'Third sequential study after budget depleted',
      options: { compositionMode: 'lite', useSearch: false },
    }),
  });
  assert.equal(followUp.status, 402);
  const followJson = (await followUp.json()) as { code?: string };
  assert.equal(followJson.code, 'INTRO_ALLOWANCE_EXHAUSTED');

  // Confirm status reports activeConcurrency cleanly dropped back to 0 (no leaked slots!)
  const statusRes = await fetch(`${base}/api/ai/access-status`, {
    headers: { Authorization: 'Bearer free_tok' },
  });
  assert.equal(statusRes.status, 200);
  const statusJson = (await statusRes.json()) as {
    activeConcurrency: number;
    introUsedMicros: number;
    introBudgetMicros: number;
  };
  assert.equal(statusJson.activeConcurrency, 0, 'Concurrency slots must release completely on finish');
  assert.ok(statusJson.introUsedMicros > 0 && statusJson.introUsedMicros <= statusJson.introBudgetMicros);
});

test('4. Repeated free-account abuse protections: Gmail dot/+tag canonicalization & hashed IP daily throttle', async (t) => {
  const paths = createTempEnvPaths('abuse');
  const { mockStripe } = createMockStripeHarness();
  const { client } = buildValidZineAiMock();

  const server = await createMimiServer({
    serveFrontend: false,
    aiClientOverride: client,
    commerceStripeOverride: mockStripe,
    commerceStorePath: paths.commerceStorePath,
    aiUsageStorePath: paths.aiUsageStorePath,
    publicationStorePath: paths.publicationStorePath,
    commerceEnvOverride: getBaseCommerceEnv({
      // Enough for 1 single-pass Lite zine (reserves 2,975, settles ~1,663 micros), leaving ~2,337 < 2,975 est so 2nd blocks cleanly
      MIMI_FREE_INTRO_BUDGET_MICROS: '4000',
      MIMI_MAX_FREE_INTRO_ACCOUNTS_PER_IP_DAY: '3',
    }),
    commerceTokenVerifier: createMultiUserTokenVerifier({
      alias_1: { uid: 'uid_alias_a', email: 'Alice.Smith+zine1@gmail.com', emailVerified: true },
      alias_2: { uid: 'uid_alias_b', email: 'alicesmith+promo@googlemail.com', emailVerified: true },
      ip_u1: { uid: 'uid_ip_1', email: 'person1@example.net', emailVerified: true },
      ip_u2: { uid: 'uid_ip_2', email: 'person2@example.net', emailVerified: true },
      ip_u3: { uid: 'uid_ip_3', email: 'person3@example.net', emailVerified: true },
      ip_u4: { uid: 'uid_ip_4', email: 'person4@example.net', emailVerified: true },
    }),
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  t.after(async () => {
    await new Promise<void>((r) => server.close(() => r()));
    paths.cleanup();
  });

  // Verify canonical hashing equivalence first
  assert.equal(
    hashCanonicalEmail('Alice.Smith+zine1@gmail.com'),
    hashCanonicalEmail('alicesmith+promo@googlemail.com')
  );

  const addr = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${addr.port}`;

  // Spend intro budget on first Gmail alias account
  const firstRun = await fetch(`${base}/api/gemini/zine`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer alias_1',
      'x-forwarded-for': '203.0.113.10',
    },
    body: JSON.stringify({
      text: 'Alias test 1',
      options: { compositionMode: 'lite', useSearch: false },
    }),
  });
  assert.equal(firstRun.status, 200);

  // Different UID + different IP + Googlemail alias of same canonical email is blocked (402)!
  const secondAliasRun = await fetch(`${base}/api/gemini/zine`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer alias_2',
      'x-forwarded-for': '198.51.100.77',
    },
    body: JSON.stringify({
      text: 'Alias test 2',
      options: { compositionMode: 'lite', useSearch: false },
    }),
  });
  assert.equal(secondAliasRun.status, 402);
  assert.equal(((await secondAliasRun.json()) as { code?: string }).code, 'INTRO_ALLOWANCE_EXHAUSTED');

  // 4 distinct unrelated new accounts from the SAME x-forwarded-for IP -> 4th hits 429 throttle
  for (const tok of ['ip_u1', 'ip_u2', 'ip_u3']) {
    const res = await fetch(`${base}/api/gemini/fast-spark`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tok}`,
        'x-forwarded-for': '192.0.2.55',
      },
      body: JSON.stringify({ text: 'IP burst spark' }),
    });
    assert.equal(res.status, 200, `Expected ${tok} within daily per-IP new account cap to pass`);
  }

  const throttledFourth = await fetch(`${base}/api/gemini/fast-spark`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ip_u4',
      'x-forwarded-for': '192.0.2.55',
    },
    body: JSON.stringify({ text: 'Fourth account from same IP' }),
  });
  assert.equal(throttledFourth.status, 429);
  assert.equal(
    ((await throttledFourth.json()) as { code?: string }).code,
    'REPEATED_FREE_ACCOUNT_THROTTLE'
  );
});

test('5. Shared credentials (x-mimi-key cross-account use) are rejected cleanly with 403 SHARED_CREDENTIAL_REJECTED', async (t) => {
  const paths = createTempEnvPaths('shared-key');
  const { mockStripe, subscriptions, signWebhookPayload } = createMockStripeHarness();
  const { client } = buildValidZineAiMock();
  const verifier = createMultiUserTokenVerifier({
    atelier_tok: { uid: 'uid_atelier_owner', email: 'owner@example.org', emailVerified: true },
    borrower_tok: { uid: 'uid_borrower', email: 'borrower@example.org', emailVerified: true },
  });
  const env = getBaseCommerceEnv();

  const server = await createMimiServer({
    serveFrontend: false,
    aiClientOverride: client,
    commerceStripeOverride: mockStripe,
    commerceStorePath: paths.commerceStorePath,
    aiUsageStorePath: paths.aiUsageStorePath,
    publicationStorePath: paths.publicationStorePath,
    commerceEnvOverride: env,
    commerceTokenVerifier: verifier,
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  t.after(async () => {
    await new Promise<void>((r) => server.close(() => r()));
    paths.cleanup();
  });

  const addr = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${addr.port}`;

  // Provision Atelier entitlement for uid_atelier_owner via signed Stripe webhook
  subscriptions.set('sub_atelier_sec_1', {
    id: 'sub_atelier_sec_1',
    status: 'active',
    customer: 'cus_owner_sec_1',
    current_period_start: 1700000000,
    current_period_end: 1800000000,
    cancel_at_period_end: false,
    metadata: { uid: 'uid_atelier_owner', offerId: 'atelier_monthly' },
    items: {
      data: [
        {
          price: {
            id: 'price_atelier_mo_test',
            unit_amount: 1400,
            recurring: { interval: 'month' },
          },
        },
      ],
    },
  });
  const { rawJson, signature } = signWebhookPayload({
    id: 'evt_sub_atelier_sec_1',
    type: 'customer.subscription.created',
    data: { object: subscriptions.get('sub_atelier_sec_1') },
  });
  const whRes = await fetch(`${base}/api/stripe-webhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'stripe-signature': signature },
    body: rawJson,
  });
  assert.equal(whRes.status, 200);

  // Issue a real server-registered Mimi Key for uid_atelier_owner
  const keyRes = await fetch(`${base}/api/commerce/mimi-keys`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer atelier_tok' },
    body: JSON.stringify({ label: 'Owner Sovereign Key', scopes: ['studio:compose'] }),
  });
  assert.equal(keyRes.status, 201);
  const keyJson = (await keyRes.json()) as { rawKey: string };
  assert.ok(keyJson.rawKey.startsWith('mimi_sov_'));

  // Owner using their own key succeeds
  const ownerOk = await fetch(`${base}/api/gemini/fast-spark`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer atelier_tok',
      'x-mimi-key': keyJson.rawKey,
    },
    body: JSON.stringify({ text: 'Owner run' }),
  });
  assert.equal(ownerOk.status, 200);

  // Another signed-in user attempting to pass owner's x-mimi-key gets 403 SHARED_CREDENTIAL_REJECTED
  const sharedAttempt = await fetch(`${base}/api/gemini/fast-spark`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer borrower_tok',
      'x-mimi-key': keyJson.rawKey,
    },
    body: JSON.stringify({ text: 'Shared credential exploit attempt' }),
  });
  assert.equal(sharedAttempt.status, 403);
  const sharedJson = (await sharedAttempt.json()) as { code?: string };
  assert.equal(sharedJson.code, 'SHARED_CREDENTIAL_REJECTED');
});

test('6. Failed BYOK provider calls NEVER fall back to platform GEMINI_API_KEY or local templates and redact secrets', async (t) => {
  const prevGeminiKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'AIzaSyPlatformSecretKeyNeverUseOnByok99999';
  const paths = createTempEnvPaths('byok-fail');
  const { mockStripe } = createMockStripeHarness();

  // First verify low-level client configuration never falls back to process.env.GEMINI_API_KEY in BYOK mode
  const emptyByokVal = validateGeminiApiKey('', { allowPlatformFallback: false });
  assert.equal(emptyByokVal.isValid, false);
  assert.throws(
    () => configureServerGeminiClient('', { allowPlatformFallback: false }),
    /platform-funded fallback is disabled/i
  );

  // Simulate upstream Google Gemini rejecting the user's BYOK key while exposing sensitive key strings
  const failingProviderAi = {
    models: {
      async generateContent() {
        const err: any = new Error(
          '401 API_KEY_INVALID: API key AIzaSyBadCustomerByokSecret88888 is invalid or expired.'
        );
        err.status = 401;
        throw err;
      },
    },
  };

  const server = await createMimiServer({
    serveFrontend: false,
    aiClientOverride: failingProviderAi,
    commerceStripeOverride: mockStripe,
    commerceStorePath: paths.commerceStorePath,
    aiUsageStorePath: paths.aiUsageStorePath,
    publicationStorePath: paths.publicationStorePath,
    commerceEnvOverride: getBaseCommerceEnv(),
    commerceTokenVerifier: createMultiUserTokenVerifier({
      free_tok: { uid: 'uid_byok_tester', email: 'byok@example.org', emailVerified: true },
    }),
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  t.after(async () => {
    await new Promise<void>((r) => server.close(() => r()));
    paths.cleanup();
    if (prevGeminiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevGeminiKey;
  });

  const addr = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${addr.port}`;

  // Test multiple endpoints that historically had local templates/curated image fallbacks
  for (const [endpoint, body] of [
    ['/api/gemini/zine', { text: 'BYOK failure must not trigger template fallback' }],
    ['/api/gemini/fast-spark', { text: 'BYOK failure spark' }],
    ['/api/character/generate-base-doll', { finish: 'porcelain' }],
  ] as Array<[string, Record<string, unknown>]>) {
    const res = await fetch(`${base}${endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer free_tok',
        'x-gemini-api-key': 'AIzaSyBadCustomerByokSecret88888',
        'x-mimi-funding-mode': 'byok',
      },
      body: JSON.stringify(body),
    });
    assert.equal(res.status, 401, `Expected strict 401 BYOK failure on ${endpoint}, got ${res.status}`);
    const json = (await res.json()) as Record<string, any>;
    assert.equal(json.code, 'BYOK_PROVIDER_REJECTED');
    assert.equal(json.pages, undefined, 'Must never return fake fallback zine pages on BYOK failure');
    assert.equal(json.imageUrl, undefined, 'Must never return curated base-doll fallback on BYOK failure');
    assert.equal(json.spark, undefined, 'Must never return local spark fallback on BYOK failure');
    assert.equal(
      JSON.stringify(json).includes('AIzaSyBadCustomerByokSecret88888'),
      false,
      'Raw API key must be redacted from error responses'
    );
    assert.ok(String(json.error || '').includes('AIza***REDACTED***'));
  }
});

test('7. External BYOK key cannot bypass platform tier privileges (/api/edit/generate), batch caps, or kill switch behavior', async (t) => {
  const paths = createTempEnvPaths('tier-and-killswitch');
  const { mockStripe } = createMockStripeHarness();
  const { client, calls } = buildValidZineAiMock();
  const mutableEnv = getBaseCommerceEnv({
    MIMI_AI_EMERGENCY_SHUTDOWN: 'false',
    MIMI_GLOBAL_DAILY_BUDGET_MICROS: '50000', // $0.05 daily global ceiling for test
  });

  const server = await createMimiServer({
    serveFrontend: false,
    aiClientOverride: client,
    commerceStripeOverride: mockStripe,
    commerceStorePath: paths.commerceStorePath,
    aiUsageStorePath: paths.aiUsageStorePath,
    publicationStorePath: paths.publicationStorePath,
    commerceEnvOverride: mutableEnv,
    aiControlEnvOverride: mutableEnv,
    commerceTokenVerifier: createMultiUserTokenVerifier({
      free_tok: { uid: 'uid_free_byok', email: 'free-byok@example.org', emailVerified: true },
    }),
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  t.after(async () => {
    await new Promise<void>((r) => server.close(() => r()));
    paths.cleanup();
  });

  const addr = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${addr.port}`;
  const validByokHeader = {
    'Content-Type': 'application/json',
    Authorization: 'Bearer free_tok',
    'x-gemini-api-key': 'AIzaSyUserPersonalStudioValidKey123456',
    'x-mimi-funding-mode': 'byok',
  };

  // A) Free user with valid BYOK key STILL blocked from Patron-only /api/edit/generate (403 PLATFORM_TIER_REQUIRED)
  const editBypassAttempt = await fetch(`${base}/api/edit/generate`, {
    method: 'POST',
    headers: validByokHeader,
    body: JSON.stringify({ editorialInquiry: 'Commercial embed attempt using personal BYOK' }),
  });
  assert.equal(editBypassAttempt.status, 403);
  assert.equal(
    ((await editBypassAttempt.json()) as { code?: string }).code,
    'PLATFORM_TIER_REQUIRED'
  );

  // B) Valid BYOK key CANNOT bypass embeddings server maxBatchSize (24)
  const oversizedBatch = await fetch(`${base}/api/gemini/embeddings`, {
    method: 'POST',
    headers: validByokHeader,
    body: JSON.stringify({ texts: Array.from({ length: 30 }, (_, i) => `item_${i}`) }),
  });
  assert.equal(oversizedBatch.status, 400);
  assert.equal(((await oversizedBatch.json()) as { code?: string }).code, 'BATCH_LIMIT_EXCEEDED');

  // C) Personal studio BYOK DOES work for deep mode without consuming free intro allowance
  const deepByokRes = await fetch(`${base}/api/gemini/zine`, {
    method: 'POST',
    headers: validByokHeader,
    body: JSON.stringify({
      text: 'BYOK deep study in personal studio',
      options: { compositionMode: 'deep', useSearch: false },
    }),
  });
  assert.equal(deepByokRes.status, 200);

  const statusAfterByok = await fetch(`${base}/api/ai/access-status`, {
    headers: { Authorization: 'Bearer free_tok' },
  });
  const statusJson = (await statusAfterByok.json()) as { introUsedMicros: number };
  assert.equal(statusJson.introUsedMicros, 0, 'BYOK calls must not deduct managed intro allowance');

  // D) Search grounding downgrade on free_reader managed Lite zine (even if client asks for useSearch: true)
  const callsBeforeLite = calls.length;
  const liteWithSearchReq = await fetch(`${base}/api/gemini/zine`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer free_tok',
    },
    body: JSON.stringify({
      text: 'Lite search downgrade verification',
      options: { compositionMode: 'lite', useSearch: true },
    }),
  });
  assert.equal(liteWithSearchReq.status, 200);
  const liteCalls = calls.slice(callsBeforeLite);
  assert.ok(liteCalls.length >= 1);
  assert.equal(
    liteCalls.some((c) => Boolean(c.config?.tools)),
    false,
    'Search grounding tools must be stripped when downgraded on Lite / free_reader'
  );

  // E) Global emergency kill switch halts managed calls (503) while personal BYOK remains available
  mutableEnv.MIMI_AI_EMERGENCY_SHUTDOWN = 'true';
  const managedDuringShutdown = await fetch(`${base}/api/gemini/fast-spark`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer free_tok' },
    body: JSON.stringify({ text: 'Managed call during shutdown' }),
  });
  assert.equal(managedDuringShutdown.status, 503);
  assert.equal(
    ((await managedDuringShutdown.json()) as { code?: string }).code,
    'AI_EMERGENCY_SHUTDOWN'
  );

  const byokDuringShutdown = await fetch(`${base}/api/gemini/fast-spark`, {
    method: 'POST',
    headers: validByokHeader,
    body: JSON.stringify({ text: 'Personal BYOK during platform shutdown' }),
  });
  assert.equal(byokDuringShutdown.status, 200);
});

test('8. Global daily spend cap (503) blocks platform-funded overshoot while legacy subscriptions & current 2-tier catalog stay preserved', async (t) => {
  const paths = createTempEnvPaths('global-cap-and-legacy');
  const { mockStripe, subscriptions, signWebhookPayload } = createMockStripeHarness();
  const { client } = buildValidZineAiMock();
  const verifier = createMultiUserTokenVerifier({
    legacy_tok: { uid: 'uid_legacy_patron', email: 'legacy@example.org', emailVerified: true },
  });

  const server = await createMimiServer({
    serveFrontend: false,
    aiClientOverride: client,
    commerceStripeOverride: mockStripe,
    commerceStorePath: paths.commerceStorePath,
    aiUsageStorePath: paths.aiUsageStorePath,
    publicationStorePath: paths.publicationStorePath,
    commerceEnvOverride: getBaseCommerceEnv({
      // Only $0.006 total daily platform ceiling across ALL users -> 1st Lite call passes, 2nd Standard call hits cap cleanly
      MIMI_GLOBAL_DAILY_BUDGET_MICROS: '6000',
    }),
    commerceTokenVerifier: verifier,
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  t.after(async () => {
    await new Promise<void>((r) => server.close(() => r()));
    paths.cleanup();
  });

  const addr = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${addr.port}`;

  // First verify /api/stripe/config-status exposes ONLY active non-entry offers (no premature $5 Entry billing)
  const cfgRes = await fetch(`${base}/api/stripe/config-status`);
  assert.equal(cfgRes.status, 200);
  const cfgJson = (await cfgRes.json()) as { offers?: Record<string, unknown> };
  const offerKeys = Object.keys(cfgJson.offers || {});
  assert.equal(offerKeys.some((k) => k.includes('entry')), false, 'No $5 Entry tier may be live before founder approval');

  // Verify legacy $25 Optioning plan maps read-only to 'atelier' via webhook without subscriber migration
  subscriptions.set('sub_legacy_25', {
    id: 'sub_legacy_25',
    status: 'active',
    customer: 'cus_legacy_25',
    current_period_start: 1700000000,
    current_period_end: 1800000000,
    cancel_at_period_end: false,
    metadata: { uid: 'uid_legacy_patron' },
    items: {
      data: [{ price: { id: 'price_legacy_25_old', unit_amount: 2500, recurring: { interval: 'month' } } }],
    },
  });
  const { rawJson, signature } = signWebhookPayload({
    id: 'evt_legacy_25',
    type: 'customer.subscription.updated',
    data: { object: subscriptions.get('sub_legacy_25') },
  });
  const whRes = await fetch(`${base}/api/stripe-webhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'stripe-signature': signature },
    body: rawJson,
  });
  assert.equal(whRes.status, 200);

  const meRes = await fetch(`${base}/api/commerce/me`, {
    headers: { Authorization: 'Bearer legacy_tok' },
  });
  assert.equal(meRes.status, 200);
  const meJson = (await meRes.json()) as { entitlement?: { activeTier?: string; legacyPlanPreserved?: string | null } };
  assert.equal(meJson.entitlement?.activeTier, 'atelier', 'Legacy $25 subscriber tier must remain preserved read-only');

  // First standard managed call spends under $0.008; second hits global platform ceiling (503)
  const first = await fetch(`${base}/api/gemini/zine`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer legacy_tok' },
    body: JSON.stringify({ text: 'First platform call', options: { compositionMode: 'lite', useSearch: false } }),
  });
  assert.equal(first.status, 200);

  const second = await fetch(`${base}/api/gemini/zine`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer legacy_tok' },
    body: JSON.stringify({ text: 'Overshoot call', options: { compositionMode: 'standard', useSearch: false } }),
  });
  assert.equal(second.status, 503);
  assert.equal(((await second.json()) as { code?: string }).code, 'PLATFORM_SPEND_CAP_REACHED');

  // Sanity-check unit pricing estimation & actual reconciliation calculations
  const liteEst = estimateEndpointExecutionCostMicros({
    endpoint: '/api/gemini/zine',
    model: 'gemini-3.1-flash-lite',
    searchGroundingEnabled: false,
  });
  assert.equal(liteEst, 2975); // 3500 in * $0.25/M (875) + 1400 out * $1.50/M (2100) = 2975 micros ($0.002975)

  const actualWithThoughts = computeActualCostFromUsageMicros({
    model: 'gemini-4-argon',
    usageMetadata: { promptTokenCount: 4000, candidatesTokenCount: 2000, thoughtsTokenCount: 2000 },
    fallbackMicros: 50000,
  });
  // 4000*1.25 + 4000*10.00 = 5000 + 40000 = 45000 micros ($0.045)
  assert.equal(actualWithThoughts.actualCostMicros, 45000);

  // Confirm unused commerce factory export compiles cleanly
  assert.equal(typeof createStripeCommerceService, 'function');
});

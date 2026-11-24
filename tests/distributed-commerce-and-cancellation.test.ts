import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import Stripe from 'stripe';
import { createMimiServer } from '../server';
import type { TokenVerificationResult } from '../src/services/firestoreV2AuthPoC';
import {
  createAiAccessControlService,
  GLOBAL_SHARD_DOC_IDS,
} from '../src/services/aiAccessControl';
import {
  createSharedMemoryDistributedAiUsageBackend,
  DISTRIBUTED_AI_COLLECTIONS,
} from '../src/services/distributedAiUsageStore';
import {
  COMMERCIAL_RIGHTS_SUMMARY,
  ORDERED_COMMERCIAL_OFFERS,
} from '../src/data/commercialCatalog';
import { PATRONAGE_PLANS } from '../src/data/patronageData';

const WEBHOOK_SECRET = 'whsec_phase2_dist_commerce_signing_secret';
const STRIPE_TEST_KEY = 'sk_test_phase2_dist_commerce_key';

function createMockStripe() {
  const realStripe = new Stripe(STRIPE_TEST_KEY, {
    apiVersion: '2024-12-18.acacia' as any,
  });
  const subscriptions = new Map<string, any>();

  const mockStripe: any = {
    customers: {
      retrieve: async (id: string) => ({ id, deleted: false }),
      create: async (params: any) => ({
        id: `cus_p2_${Math.random().toString(36).slice(2, 8)}`,
        object: 'customer',
        email: params.email || null,
        metadata: params.metadata || {},
      }),
    },
    prices: { list: async () => ({ data: [] }) },
    checkout: {
      sessions: {
        create: async () => ({ id: 'cs_test_p2', url: 'https://checkout.stripe.com/c/pay/cs_test_p2' }),
        retrieve: async () => ({}),
      },
    },
    billingPortal: {
      sessions: {
        create: async () => ({ id: 'bps_test_p2', url: 'https://billing.stripe.com/p/session/bps_test_p2' }),
      },
    },
    subscriptions: {
      retrieve: async (id: string) => subscriptions.get(id) || null,
    },
    webhooks: {
      constructEvent: (payload: Buffer | string, header: string, secret: string) =>
        realStripe.webhooks.constructEvent(payload, header, secret),
    },
  };

  return {
    mockStripe,
    subscriptions,
    signEvent: (eventObj: Record<string, unknown>) => {
      const rawJson = JSON.stringify(eventObj);
      const signature = realStripe.webhooks.generateTestHeaderString({
        payload: rawJson,
        secret: WEBHOOK_SECRET,
      });
      return { rawJson, signature };
    },
  };
}

function createVerifier(): (auth?: string | null) => Promise<TokenVerificationResult> {
  const users: Record<string, { uid: string; email: string; emailVerified: boolean; admin?: boolean }> = {
    tok_creator: { uid: 'uid_creator_p2', email: 'creator@mimi.you', emailVerified: true },
    tok_admin: { uid: 'uid_admin_p2', email: 'admin@mimi.you', emailVerified: true, admin: true },
  };
  return async (auth?: string | null) => {
    if (!auth || !auth.startsWith('Bearer ')) {
      return { ok: false, error: { reason: 'missing_token', message: 'Missing Bearer token.' } };
    }
    const raw = auth.slice('Bearer '.length).trim();
    const u = users[raw];
    if (!u) {
      return { ok: false, error: { reason: 'invalid_signature', message: 'Invalid token.' } };
    }
    return {
      ok: true,
      caller: {
        uid: u.uid,
        email: u.email,
        emailVerified: u.emailVerified,
        authMode: 'server_id_token_verified',
        issuer: 'https://securetoken.google.com/mimiyou',
        audience: 'mimiyou',
        issuedAtSec: 1700000000,
        expiresAtSec: 1900000000,
        authTimeSec: 1700000000,
        rawToken: raw,
        customClaims: { admin: Boolean(u.admin), role: u.admin ? 'super_admin' : null },
      },
    };
  };
}

function buildMockAi() {
  return {
    models: {
      async generateContent() {
        return {
          text: JSON.stringify({
            title: 'PHASE 2 MONOGRAPH',
            oracular_mirror: 'Distributed commerce holds steady.',
            pages: [{ pageNumber: 1, title: 'Plate I', bodyCopy: 'Verified.' }],
            observed: { palette: ['#141413', '#FAF8F5'], lighting: 'Soft', texture: ['Grain'] },
            editorialCommentary: 'Calm silver grain.',
          }),
          usageMetadata: { promptTokenCount: 900, candidatesTokenCount: 300, totalTokenCount: 1200 },
        };
      },
    },
  };
}

async function startSharedCommerceCluster(
  sharedBackend: ReturnType<typeof createSharedMemoryDistributedAiUsageBackend>
) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mimi-p2-cluster-'));
  const stripeHarness = createMockStripe();
  const verifier = createVerifier();
  const env = {
    NODE_ENV: 'production',
    APP_ORIGIN: 'https://mimi.you',
    STRIPE_SECRET_KEY: STRIPE_TEST_KEY,
    STRIPE_WEBHOOK_SECRET: WEBHOOK_SECRET,
    STRIPE_PRICE_ATELIER_MONTHLY: 'price_atelier_mo_p2',
    STRIPE_PRICE_ATELIER_ANNUAL: 'price_atelier_yr_p2',
    STRIPE_PRICE_PATRON_MONTHLY: 'price_patron_mo_p2',
    STRIPE_PRICE_PATRON_ANNUAL: 'price_patron_yr_p2',
    STRIPE_PRICE_SINGLE_SPOTLIGHT: 'price_spotlight_p2',
  };

  // Notice: NO commerceStorePath is passed — both Server A and Server B share ONLY distributedBackend!
  const serverA = await createMimiServer({
    serveFrontend: false,
    aiClientOverride: buildMockAi(),
    aiDistributedBackend: sharedBackend,
    commerceDistributedBackend: sharedBackend,
    commerceStripeOverride: stripeHarness.mockStripe,
    publicationStorePath: path.join(tmpDir, 'pub-a.json'),
    commerceEnvOverride: env,
    aiControlEnvOverride: env,
    commerceTokenVerifier: verifier,
  });

  const serverB = await createMimiServer({
    serveFrontend: false,
    aiClientOverride: buildMockAi(),
    aiDistributedBackend: sharedBackend,
    commerceDistributedBackend: sharedBackend,
    commerceStripeOverride: stripeHarness.mockStripe,
    publicationStorePath: path.join(tmpDir, 'pub-b.json'),
    commerceEnvOverride: env,
    aiControlEnvOverride: env,
    commerceTokenVerifier: verifier,
  });

  await Promise.all([
    new Promise<void>((r) => serverA.listen(0, '127.0.0.1', () => r())),
    new Promise<void>((r) => serverB.listen(0, '127.0.0.1', () => r())),
  ]);

  return {
    baseA: `http://127.0.0.1:${(serverA.address() as AddressInfo).port}`,
    baseB: `http://127.0.0.1:${(serverB.address() as AddressInfo).port}`,
    stripeHarness,
    cleanup: async () => {
      await Promise.all([
        new Promise<void>((r) => serverA.close(() => r())),
        new Promise<void>((r) => serverB.close(() => r())),
      ]);
      fs.rmSync(tmpDir, { recursive: true, force: true });
    },
  };
}

test('1. Distributed commerce persistence: webhook on Server A activates entitlement, duplicate & out-of-order events, and cancellation on Server B', async (t) => {
  const sharedBackend = createSharedMemoryDistributedAiUsageBackend({ latencyMs: 2 });
  const cluster = await startSharedCommerceCluster(sharedBackend);
  t.after(cluster.cleanup);

  const periodStartSec = Math.floor(Date.now() / 1000) - 60;
  const periodEndSec = Math.floor(Date.now() / 1000) + 30 * 86400;

  // Before subscription: Server B reports free_reader
  const beforeSnap = await fetch(`${cluster.baseB}/api/commerce/me`, {
    headers: { Authorization: 'Bearer tok_creator' },
  }).then((r) => r.json() as Promise<any>);
  assert.equal(beforeSnap.entitlement.activeTier, 'free_reader');

  // Seed mock subscription in Stripe & deliver signed customer.subscription.created webhook to Server A
  cluster.stripeHarness.subscriptions.set('sub_dist_01', {
    id: 'sub_dist_01',
    object: 'subscription',
    customer: 'cus_dist_creator',
    status: 'active',
    cancel_at_period_end: false,
    current_period_start: periodStartSec,
    current_period_end: periodEndSec,
    created: 1763400100,
    metadata: { uid: 'uid_creator_p2', offerId: 'atelier_monthly' },
    items: {
      data: [
        {
          price: {
            id: 'price_atelier_mo_p2',
            unit_amount: 1400,
            currency: 'usd',
            recurring: { interval: 'month' },
          },
        },
      ],
    },
  });

  const subCreatedEvt = {
    id: 'evt_sub_atelier_created_01',
    object: 'event',
    type: 'customer.subscription.created',
    created: 1763400100,
    livemode: false,
    data: { object: cluster.stripeHarness.subscriptions.get('sub_dist_01') },
  };
  const signed1 = cluster.stripeHarness.signEvent(subCreatedEvt);
  const whRes1 = await fetch(`${cluster.baseA}/api/stripe-webhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'stripe-signature': signed1.signature },
    body: signed1.rawJson,
  });
  assert.equal(whRes1.status, 200);

  // Immediately query Server B: entitlement is active ('atelier') without touching local filesystem!
  const afterSnapB = await fetch(`${cluster.baseB}/api/commerce/me`, {
    headers: { Authorization: 'Bearer tok_creator' },
  }).then((r) => r.json() as Promise<any>);
  assert.equal(afterSnapB.entitlement.activeTier, 'atelier');

  // Duplicate webhook replay sent to Server B is deduplicated idempotently
  const dupResB = await fetch(`${cluster.baseB}/api/stripe-webhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'stripe-signature': signed1.signature },
    body: signed1.rawJson,
  });
  assert.equal(dupResB.status, 200);
  const dupBodyB = (await dupResB.json()) as any;
  assert.equal(dupBodyB.duplicate, true);

  // Upgrade subscription to Patron (created = 1763400500) on Server A
  const patronSubObj = {
    ...cluster.stripeHarness.subscriptions.get('sub_dist_01'),
    metadata: { uid: 'uid_creator_p2', offerId: 'patron_monthly' },
    items: {
      data: [
        {
          price: {
            id: 'price_patron_mo_p2',
            unit_amount: 3800,
            currency: 'usd',
            recurring: { interval: 'month' },
          },
        },
      ],
    },
  };
  cluster.stripeHarness.subscriptions.set('sub_dist_01', patronSubObj);
  const upgradeEvt = cluster.stripeHarness.signEvent({
    id: 'evt_sub_patron_upgrade_02',
    object: 'event',
    type: 'customer.subscription.updated',
    created: 1763400500,
    livemode: false,
    data: { object: patronSubObj },
  });
  await fetch(`${cluster.baseA}/api/stripe-webhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'stripe-signature': upgradeEvt.signature },
    body: upgradeEvt.rawJson,
  });

  // Deliver an OLDER out-of-order webhook (created = 1763400200) to Server B trying to revert to past_due/atelier
  const staleEvt = cluster.stripeHarness.signEvent({
    id: 'evt_sub_stale_out_of_order_03',
    object: 'event',
    type: 'customer.subscription.updated',
    created: 1763400200,
    livemode: false,
    data: {
      object: {
        ...patronSubObj,
        status: 'past_due',
        metadata: { uid: 'uid_creator_p2', offerId: 'atelier_monthly' },
      },
    },
  });
  const staleRes = await fetch(`${cluster.baseB}/api/stripe-webhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'stripe-signature': staleEvt.signature },
    body: staleEvt.rawJson,
  });
  assert.equal(staleRes.status, 200);

  // Server A & B still see Patron active (stale event did NOT clobber newer state!)
  const postStaleSnap = await fetch(`${cluster.baseA}/api/commerce/me`, {
    headers: { Authorization: 'Bearer tok_creator' },
  }).then((r) => r.json() as Promise<any>);
  assert.equal(postStaleSnap.entitlement.activeTier, 'patron');
  assert.equal(postStaleSnap.entitlement.billingActionRequired, false);

  // Newer cancellation webhook (created = 1763400900) on Server A revokes subscription on Server B
  const canceledSubObj = {
    ...patronSubObj,
    status: 'canceled',
    canceled_at: 1763400900,
  };
  cluster.stripeHarness.subscriptions.set('sub_dist_01', canceledSubObj);
  const cancelEvt = cluster.stripeHarness.signEvent({
    id: 'evt_sub_deleted_04',
    object: 'event',
    type: 'customer.subscription.deleted',
    created: 1763400900,
    livemode: false,
    data: {
      object: canceledSubObj,
    },
  });
  await fetch(`${cluster.baseA}/api/stripe-webhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'stripe-signature': cancelEvt.signature },
    body: cancelEvt.rawJson,
  });

  const postCancelSnapB = await fetch(`${cluster.baseB}/api/commerce/me`, {
    headers: { Authorization: 'Bearer tok_creator' },
  }).then((r) => r.json() as Promise<any>);
  assert.equal(postCancelSnapB.entitlement.activeTier, 'free_reader');

  // Distributed store outage fails closed with 503 COMMERCE_STORE_UNAVAILABLE
  sharedBackend.setUnavailable(true, 'Simulated Firestore memeindex outage');
  const outageRes = await fetch(`${cluster.baseB}/api/commerce/me`, {
    headers: { Authorization: 'Bearer tok_creator' },
  });
  assert.equal(outageRes.status, 503);
  const outageJson = (await outageRes.json()) as any;
  assert.equal(outageJson.code, 'COMMERCE_STORE_UNAVAILABLE');
});

test('2. Pre-dispatch vs post-dispatch user_cancelled accounting & 8-shard global spend counters', async () => {
  const backend = createSharedMemoryDistributedAiUsageBackend();
  const svc = createAiAccessControlService({
    distributedBackend: backend,
    env: {
      MIMI_FREE_INTRO_BUDGET_MICROS: '150000',
      MIMI_FREE_DAILY_BUDGET_MICROS: '50000',
      MIMI_GLOBAL_DAILY_SPEND_CAP_MICROS: '25000',
    },
  });

  const caller = {
    uid: 'uid_cancel_test',
    email: 'cancel@mimi.you',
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

  // Case A: Cancelled BEFORE upstream provider dispatch -> full refund of estimatedCostMicros
  const authBefore = await svc.authorizeAndReserveExecution({
    caller,
    endpoint: '/api/gemini/zine',
    fundingMode: 'managed',
    hasValidByokKey: false,
    resolvedTier: 'free_reader',
    billingActionRequired: false,
    compositionMode: 'lite',
  });
  assert.equal(authBefore.allowed, true);

  // While in-flight, financialMeasures separates inFlightEstimatedReservedMicros from reconciled spend
  const inFlightStatus = await svc.getAccessStatus({
    uid: caller.uid,
    email: caller.email,
    emailVerified: true,
    tier: 'free_reader',
  });
  assert.ok(inFlightStatus.financialMeasures!.inFlightEstimatedReservedMicros > 0);
  assert.equal(inFlightStatus.financialMeasures!.reconciledDailyProviderCostMicros, 0);

  await svc.reconcileExecution(authBefore.reservation!.reservationId, {
    status: 'user_cancelled',
    providerDispatched: false,
    reasonCode: 'CLIENT_ABORTED_BEFORE_DISPATCH',
  });

  const afterPreDispatchCancel = await svc.getAccessStatus({
    uid: caller.uid,
    email: caller.email,
    emailVerified: true,
    tier: 'free_reader',
  });
  assert.equal(afterPreDispatchCancel.activeConcurrency, 0);
  assert.equal(afterPreDispatchCancel.introUsedMicros, 0, 'Pre-dispatch cancel must refund reserved intro budget');
  assert.equal(afterPreDispatchCancel.dailyUsedMicros, 0, 'Pre-dispatch cancel must refund reserved daily budget');

  // Case B: Cancelled AFTER upstream provider dispatch (no usageMetadata yet) -> retains estimatedCostMicros fallback!
  const authAfter = await svc.authorizeAndReserveExecution({
    caller,
    endpoint: '/api/gemini/zine',
    fundingMode: 'managed',
    hasValidByokKey: false,
    resolvedTier: 'free_reader',
    billingActionRequired: false,
    compositionMode: 'lite',
  });
  assert.equal(authAfter.allowed, true);
  const expectedFallbackMicros = authAfter.reservation!.estimatedCostMicros;

  await svc.reconcileExecution(authAfter.reservation!.reservationId, {
    status: 'user_cancelled',
    providerDispatched: true,
    reasonCode: 'CLIENT_ABORTED_AFTER_DISPATCH',
  });

  const afterPostDispatchCancel = await svc.getAccessStatus({
    uid: caller.uid,
    email: caller.email,
    emailVerified: true,
    tier: 'free_reader',
  });
  assert.equal(afterPostDispatchCancel.activeConcurrency, 0, 'Slot must release immediately');
  assert.equal(
    afterPostDispatchCancel.introUsedMicros,
    expectedFallbackMicros,
    'Post-dispatch cancel without usageMetadata must retain estimatedCostMicros fallback'
  );
  assert.equal(
    afterPostDispatchCancel.financialMeasures!.reconciledDailyProviderCostMicros,
    expectedFallbackMicros
  );

  // Verify global spend writes distributed into sharded docs (`periods_shard_0`..`periods_shard_7`)
  const shardDocs = await Promise.all(
    GLOBAL_SHARD_DOC_IDS.map((id) => backend.getDocument<any>(DISTRIBUTED_AI_COLLECTIONS.global, id))
  );
  const nonEmptyShards = shardDocs.filter(Boolean);
  assert.ok(nonEmptyShards.length >= 1, 'Global spend must write to periods_shard_N documents');
});

test('3. Commercial rights copy preserves 3-way legal distinction and activates The Corps ($5/mo, $47/yr)', () => {
  assert.match(COMMERCIAL_RIGHTS_SUMMARY.authorshipNote, /materials they write, photograph, upload, and curate/i);
  assert.match(COMMERCIAL_RIGHTS_SUMMARY.authorshipNote, /does not guarantee exclusive copyright protection for purely AI-generated material/i);
  assert.match(COMMERCIAL_RIGHTS_SUMMARY.organizationNote, /platform service permissions/i);

  const corpsPlan = PATRONAGE_PLANS.find((plan) => plan.id === 'corps');
  assert.ok(corpsPlan, 'The Corps ($5/mo) patronage plan must be active');
  assert.equal(corpsPlan.monthlyCents, 500);
  assert.equal(corpsPlan.annualCents, 4700);

  const corpsMonthlyOffer = ORDERED_COMMERCIAL_OFFERS.find((offer) => offer.offerId === 'corps_monthly');
  const corpsAnnualOffer = ORDERED_COMMERCIAL_OFFERS.find((offer) => offer.offerId === 'corps_annual');
  assert.ok(corpsMonthlyOffer, 'corps_monthly Stripe offer must be registered');
  assert.ok(corpsAnnualOffer, 'corps_annual Stripe offer must be registered');
  assert.equal(corpsMonthlyOffer.amountCents, 500);
  assert.equal(corpsAnnualOffer.amountCents, 4700);
  assert.equal(corpsMonthlyOffer.grantsRecurringTier, 'corps');
  assert.equal(corpsAnnualOffer.grantsRecurringTier, 'corps');
});

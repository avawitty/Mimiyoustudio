import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import type Stripe from 'stripe';
import {
  COMMERCIAL_CATALOG,
  KNOWN_LIVE_STRIPE_PRICE_GROUPS,
  MIMI_LIVE_STRIPE_PRICING_TABLE_ID,
  REQUIRED_STRIPE_WEBHOOK_EVENTS,
  findOfferByStripePriceId,
} from '../src/data/commercialCatalog';
import {
  createStripeCommerceService,
  detectStripePublishableKeyModeMismatch,
  isWebhookSigningSecretConfigured,
  resolveConfiguredStripeSecretKey,
  resolveConfiguredStripeWebhookSecret,
} from '../src/services/stripeCommerceService';

const FAKE_LIVE_WEBHOOK_SECRET = 'whsec_test_fixture_live_signing_secret_000001';
const FAKE_LIVE_RESTRICTED_KEY = 'rk_live_test_fixture_key_only_for_unit_tests_01';

function createTempStorePath(label: string) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `mimi-stripe-audit-${label}-`));
  return {
    storePath: path.join(dir, 'commerce.json'),
    cleanup: () => fs.rmSync(dir, { recursive: true, force: true }),
  };
}

function signWebhook(event: Record<string, unknown>, secret = FAKE_LIVE_WEBHOOK_SECRET) {
  const rawJson = JSON.stringify(event);
  const ts = Math.floor(Date.now() / 1000);
  const sig = crypto
    .createHmac('sha256', secret)
    .update(`${ts}.${rawJson}`, 'utf8')
    .digest('hex');
  return { rawJson, signature: `t=${ts},v1=${sig}` };
}

function createMockStripeForAudit(secret = FAKE_LIVE_WEBHOOK_SECRET) {
  const subscriptions = new Map<string, any>();
  const mockStripe = {
    prices: {
      list: async () => ({ data: [] }),
    },
    subscriptions: {
      retrieve: async (id: string) => subscriptions.get(id) || null,
    },
    webhooks: {
      constructEvent: (rawBody: Buffer | string, sigHeader: string, providedSecret: string) => {
        const rawStr = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody);
        const parts = Object.fromEntries(
          sigHeader.split(',').map((kv) => {
            const idx = kv.indexOf('=');
            return [kv.slice(0, idx), kv.slice(idx + 1)];
          })
        );
        const expected = crypto
          .createHmac('sha256', providedSecret)
          .update(`${parts.t}.${rawStr}`, 'utf8')
          .digest('hex');
        if (!parts.v1 || parts.v1 !== expected || providedSecret !== secret) {
          throw new Error('Invalid Stripe signature');
        }
        return JSON.parse(rawStr);
      },
    },
  } as unknown as Stripe;

  return { mockStripe, subscriptions };
}

test('Live Price IDs, Pricing Table reference, webhook secret validation, and live/test mode isolation', () => {
  assert.equal(MIMI_LIVE_STRIPE_PRICING_TABLE_ID, 'prctbl_1UoVSt9AUz0q2nVCVPQTEoLg');

  // Required production webhook events include all critical lifecycle + async + renewal events
  for (const evt of [
    'checkout.session.completed',
    'checkout.session.async_payment_succeeded',
    'checkout.session.async_payment_failed',
    'customer.subscription.updated',
    'customer.subscription.deleted',
    'customer.subscription.trial_will_end',
    'invoice.payment_succeeded',
    'invoice.payment_failed',
    'invoice.upcoming',
  ]) {
    assert.ok(
      (REQUIRED_STRIPE_WEBHOOK_EVENTS as readonly string[]).includes(evt),
      `Missing ${evt} in REQUIRED_STRIPE_WEBHOOK_EVENTS`
    );
  }

  // Webhook secret validator accepts whsec_... and strictly rejects rk_live_... API keys
  assert.equal(isWebhookSigningSecretConfigured(FAKE_LIVE_WEBHOOK_SECRET), true);
  assert.equal(isWebhookSigningSecretConfigured(FAKE_LIVE_RESTRICTED_KEY), false);

  // Publishable key mode mismatch blocks mixed live/test credentials
  assert.equal(
    detectStripePublishableKeyModeMismatch('live', {
      STRIPE_PUBLISHABLE_KEY: 'pk_test_51abc1234567890',
    }).mismatch,
    true
  );
  assert.equal(
    detectStripePublishableKeyModeMismatch('live', {
      STRIPE_PUBLISHABLE_KEY: 'pk_live_51abc1234567890',
    }).mismatch,
    false
  );

  // All 7 live Price IDs map cleanly in live mode and never leak into test mode
  assert.equal(Object.keys(KNOWN_LIVE_STRIPE_PRICE_GROUPS).length, 7);
  assert.equal(
    findOfferByStripePriceId('price_1UfF1E9AUz0q2nVCwijLz0t7', {}, undefined, undefined, {
      mode: 'live',
    })?.offerId,
    'spotlight_single_issue'
  );
  assert.equal(
    findOfferByStripePriceId('price_1UfF1A9AUz0q2nVCeVRVg8i8', {}, undefined, undefined, {
      mode: 'live',
      interval: 'month',
    })?.offerId,
    'patron_monthly'
  );
  assert.equal(
    findOfferByStripePriceId('price_1UfF1A9AUz0q2nVCgUMYvlv1', {}, undefined, undefined, {
      mode: 'live',
      interval: 'year',
    })?.offerId,
    'patron_annual'
  );
  assert.equal(
    findOfferByStripePriceId('price_1UfF189AUz0q2nVCjcroo9mN', {}, undefined, undefined, {
      mode: 'live',
      interval: 'month',
    })?.offerId,
    'atelier_monthly'
  );
  assert.equal(
    findOfferByStripePriceId('price_1UfF119AUz0q2nVCRLfFIZbk', {}, undefined, undefined, {
      mode: 'live',
      interval: 'month',
    })?.offerId,
    'corps_monthly'
  );

  // Live Price IDs do NOT match when running in test/sandbox mode
  assert.equal(
    findOfferByStripePriceId('price_1UfF1A9AUz0q2nVCeVRVg8i8', {}, undefined, undefined, {
      mode: 'test',
      interval: 'month',
    }),
    null
  );
});

test('Production webhook enforces livemode isolation, payment status gating, Billing Portal upgrades/downgrades, and invoice.upcoming', async () => {
  const tmp = createTempStorePath('lifecycle');
  const nowMs = Date.parse('2026-12-19T14:00:00Z');
  const nowSec = Math.floor(nowMs / 1000);
  const { mockStripe, subscriptions } = createMockStripeForAudit();

  const service = createStripeCommerceService({
    storePath: tmp.storePath,
    stripeClientOverride: mockStripe,
    nowFn: () => nowMs,
    logger: () => {},
    env: {
      NODE_ENV: 'production',
      APP_ORIGIN: 'https://mimi.you',
      STRIPE_SECRET_KEY: FAKE_LIVE_RESTRICTED_KEY,
      STRIPE_WEBHOOK_SECRET: FAKE_LIVE_WEBHOOK_SECRET,
    },
    tokenVerifier: async () => ({
      ok: true,
      caller: {
        uid: 'creator_live_01',
        email: 'creator@mimi.you',
        emailVerified: true,
        isAdmin: false,
        authMode: 'server_id_token_verified' as const,
        issuer: 'https://securetoken.google.com/mimiyou',
        audience: 'mimiyou',
        issuedAtSec: 1700000000,
        expiresAtSec: 1900000000,
        authTimeSec: 1700000000,
        rawToken: 'mock_jwt',
        customClaims: { admin: false, role: null },
      },
    }),
  });

  try {
    // 1. Sandbox event (livemode: false) is strictly rejected on a live server
    const sandboxEvent = {
      id: 'evt_sandbox_reject_01',
      type: 'checkout.session.completed',
      livemode: false,
      created: nowSec,
      data: { object: { id: 'cs_test_1', mode: 'subscription' } },
    };
    const signedSandbox = signWebhook(sandboxEvent);
    const sandboxRes = await service.processSignedStripeWebhook({
      rawBody: signedSandbox.rawJson,
      signatureHeader: signedSandbox.signature,
    });
    assert.equal(sandboxRes.httpStatus, 400);
    assert.equal(sandboxRes.body.code, 'LIVEMODE_MISMATCH');

    // 2. Unpaid async subscription checkout (Pricing Table — zero metadata.offerId, only client_reference_id + live priceId)
    //    must NOT grant paid access until payment settles!
    const subId = 'sub_live_pricing_table_01';
    subscriptions.set(subId, {
      id: subId,
      customer: 'cus_live_01',
      status: 'active',
      livemode: true,
      created: nowSec,
      current_period_start: nowSec,
      current_period_end: nowSec + 30 * 86400,
      cancel_at_period_end: false,
      canceled_at: null,
      trial_end: null,
      metadata: { uid: 'creator_live_01', offerId: 'corps_monthly' },
      items: {
        data: [
          {
            price: {
              id: 'price_1UfF119AUz0q2nVCRLfFIZbk',
              product: COMMERCIAL_CATALOG.corps_monthly.stripeProductId,
              recurring: { interval: 'month' },
              unit_amount: 500,
            },
          },
        ],
      },
    });

    const unpaidEvent = {
      id: 'evt_live_unpaid_01',
      type: 'checkout.session.completed',
      livemode: true,
      created: nowSec + 10,
      data: {
        object: {
          id: 'cs_live_unpaid_01',
          mode: 'subscription',
          customer: 'cus_live_01',
          client_reference_id: 'creator_live_01',
          subscription: subId,
          payment_status: 'unpaid',
          livemode: true,
          metadata: {},
        },
      },
    };
    const signedUnpaid = signWebhook(unpaidEvent);
    const unpaidRes = await service.processSignedStripeWebhook({
      rawBody: signedUnpaid.rawJson,
      signatureHeader: signedUnpaid.signature,
    });
    assert.equal(unpaidRes.httpStatus, 200);

    const snapBeforeSettlement = await service.getAuthenticatedUserCommerceSnapshot('Bearer tok');
    assert.equal(snapBeforeSettlement.entitlement.activeTier, 'free_reader');

    // 3. Async payment settlement activates The Corps tier
    const settledEvent = {
      id: 'evt_live_async_ok_02',
      type: 'checkout.session.async_payment_succeeded',
      livemode: true,
      created: nowSec + 20,
      data: {
        object: {
          id: 'cs_live_unpaid_01',
          mode: 'subscription',
          customer: 'cus_live_01',
          client_reference_id: 'creator_live_01',
          subscription: subId,
          payment_status: 'paid',
          livemode: true,
          metadata: {},
        },
      },
    };
    const signedSettled = signWebhook(settledEvent);
    assert.equal(
      (
        await service.processSignedStripeWebhook({
          rawBody: signedSettled.rawJson,
          signatureHeader: signedSettled.signature,
        })
      ).httpStatus,
      200
    );

    const snapCorps = await service.getAuthenticatedUserCommerceSnapshot('Bearer tok');
    assert.equal(snapCorps.entitlement.activeTier, 'corps');

    // 4. Billing Portal UPGRADE to Patron while stale metadata.offerId STILL says 'corps_monthly'
    subscriptions.set(subId, {
      ...subscriptions.get(subId),
      items: {
        data: [
          {
            price: {
              id: 'price_1UfF1A9AUz0q2nVCeVRVg8i8',
              product: COMMERCIAL_CATALOG.patron_monthly.stripeProductId,
              recurring: { interval: 'month' },
              unit_amount: 3800,
            },
          },
        ],
      },
    });
    const upgradeEvent = {
      id: 'evt_live_upgrade_03',
      type: 'customer.subscription.updated',
      livemode: true,
      created: nowSec + 30,
      data: { object: subscriptions.get(subId) },
    };
    const signedUpgrade = signWebhook(upgradeEvent);
    assert.equal(
      (
        await service.processSignedStripeWebhook({
          rawBody: signedUpgrade.rawJson,
          signatureHeader: signedUpgrade.signature,
        })
      ).httpStatus,
      200
    );

    const snapPatron = await service.getAuthenticatedUserCommerceSnapshot('Bearer tok');
    assert.equal(snapPatron.entitlement.activeTier, 'patron');
    assert.equal(snapPatron.subscriptions[0].offerId, 'patron_monthly');

    // 5. Billing Portal DOWNGRADE to Atelier Annual (still with stale metadata.offerId: 'corps_monthly')
    subscriptions.set(subId, {
      ...subscriptions.get(subId),
      items: {
        data: [
          {
            price: {
              id: 'price_1UfF189AUz0q2nVCUPMqDeM2',
              product: COMMERCIAL_CATALOG.atelier_annual.stripeProductId,
              recurring: { interval: 'year' },
              unit_amount: 13300,
            },
          },
        ],
      },
    });
    const downgradeEvent = {
      id: 'evt_live_downgrade_04',
      type: 'customer.subscription.updated',
      livemode: true,
      created: nowSec + 40,
      data: { object: subscriptions.get(subId) },
    };
    const signedDowngrade = signWebhook(downgradeEvent);
    assert.equal(
      (
        await service.processSignedStripeWebhook({
          rawBody: signedDowngrade.rawJson,
          signatureHeader: signedDowngrade.signature,
        })
      ).httpStatus,
      200
    );

    const snapAtelier = await service.getAuthenticatedUserCommerceSnapshot('Bearer tok');
    assert.equal(snapAtelier.entitlement.activeTier, 'atelier');
    assert.equal(snapAtelier.subscriptions[0].offerId, 'atelier_annual');

    // 6. Upcoming renewal invoice webhook processes cleanly & deduplicates replays
    const upcomingEvent = {
      id: 'evt_live_upcoming_05',
      type: 'invoice.upcoming',
      livemode: true,
      created: nowSec + 50,
      data: {
        object: {
          id: 'in_upcoming_01',
          customer: 'cus_live_01',
          subscription: subId,
          amount_due: 13300,
          currency: 'usd',
          next_payment_attempt: nowSec + 3 * 86400,
        },
      },
    };
    const signedUpcoming = signWebhook(upcomingEvent);
    const upRes1 = await service.processSignedStripeWebhook({
      rawBody: signedUpcoming.rawJson,
      signatureHeader: signedUpcoming.signature,
    });
    assert.equal(upRes1.httpStatus, 200);
    assert.equal(upRes1.body.status, 'processed');

    const upRes2 = await service.processSignedStripeWebhook({
      rawBody: signedUpcoming.rawJson,
      signatureHeader: signedUpcoming.signature,
    });
    assert.equal(upRes2.httpStatus, 200);
    assert.equal(upRes2.body.duplicate, true);
  } finally {
    tmp.cleanup();
  }
});

test('Live checkout cutover: live keys override leftover test keys, live checkout requires webhook secret, and known live prices auto-resolve', async () => {
  const FAKE_TEST_KEY = 'sk_test_fixture_sandbox_key_000001';
  const FAKE_LIVE_KEY = 'sk_live_fixture_production_key_000001';

  // 1. When both a test key and a live key exist in env, live key always wins
  assert.equal(
    resolveConfiguredStripeSecretKey({
      STRIPE_SECRET_KEY: FAKE_TEST_KEY,
      MIMIYOU_STRIPE_SECRET_KEY: FAKE_LIVE_KEY,
    }),
    FAKE_LIVE_KEY
  );
  assert.equal(
    resolveConfiguredStripeSecretKey({
      STRIPE_LIVE_SECRET_KEY: FAKE_LIVE_KEY,
      STRIPE_SECRET_KEY: FAKE_TEST_KEY,
    }),
    FAKE_LIVE_KEY
  );
  assert.equal(
    resolveConfiguredStripeWebhookSecret(
      {
        STRIPE_WEBHOOK_SECRET: 'whsec_test_sandbox_webhook_secret_000001',
        STRIPE_LIVE_WEBHOOK_SECRET: FAKE_LIVE_WEBHOOK_SECRET,
      },
      'live'
    ),
    FAKE_LIVE_WEBHOOK_SECRET
  );

  // 2. A matching pk_live_ key satisfies live mode even if a stale pk_test_ var remains
  assert.equal(
    detectStripePublishableKeyModeMismatch('live', {
      STRIPE_PUBLISHABLE_KEY: 'pk_test_stale_sandbox_0001',
      NEXT_PUBLIC_MIMIYOU_STRIPE_PUBLISHABLE_KEY: 'pk_live_real_prod_0001',
    }).mismatch,
    false
  );

  // 3. Live checkout fails closed if live webhook secret is missing
  const tmpMissingHook = createTempStorePath('live-missing-webhook');
  const { mockStripe } = createMockStripeForAudit();
  const mockTokenVerifier = async () => ({
    ok: true as const,
    caller: {
      uid: 'live_checkout_user_01',
      email: 'patron@mimi.you',
      emailVerified: true,
      isAdmin: false,
      authMode: 'server_id_token_verified' as const,
      issuer: 'https://securetoken.google.com/mimiyou',
      audience: 'mimiyou',
      issuedAtSec: 1700000000,
      expiresAtSec: 1900000000,
      authTimeSec: 1700000000,
      rawToken: 'mock_jwt',
      customClaims: { admin: false, role: null },
    },
  });

  try {
    const unreadyService = createStripeCommerceService({
      storePath: tmpMissingHook.storePath,
      stripeClientOverride: mockStripe,
      logger: () => {},
      env: {
        NODE_ENV: 'production',
        APP_ORIGIN: 'https://mimi.you',
        STRIPE_SECRET_KEY: FAKE_LIVE_KEY,
      },
      tokenVerifier: mockTokenVerifier,
    });
    await assert.rejects(
      () =>
        unreadyService.createAuthenticatedCheckoutSession({
          authorizationHeader: 'Bearer tok',
          body: { planId: 'corps', billingInterval: 'month' },
          requestOriginHeader: 'https://mimi.you',
        }),
      (err: any) => err?.code === 'STRIPE_WEBHOOK_NOT_CONFIGURED' && err?.httpStatus === 503
    );
  } finally {
    tmpMissingHook.cleanup();
  }

  // 4. Full live checkout auto-resolves known live Price IDs via prices.retrieve when prices.list is empty
  const tmpLiveReady = createTempStorePath('live-ready');
  const knownPriceMap: Record<string, any> = {
    price_1UfF119AUz0q2nVCRLfFIZbk: { id: 'price_1UfF119AUz0q2nVCRLfFIZbk', active: true, unit_amount: 500, recurring: { interval: 'month' } },
    price_1UfF119AUz0q2nVCaWoN00MA: { id: 'price_1UfF119AUz0q2nVCaWoN00MA', active: true, unit_amount: 4700, recurring: { interval: 'year' } },
    price_1UfF189AUz0q2nVCjcroo9mN: { id: 'price_1UfF189AUz0q2nVCjcroo9mN', active: true, unit_amount: 1400, recurring: { interval: 'month' } },
    price_1UfF189AUz0q2nVCUPMqDeM2: { id: 'price_1UfF189AUz0q2nVCUPMqDeM2', active: true, unit_amount: 13300, recurring: { interval: 'year' } },
    price_1UfF1A9AUz0q2nVCeVRVg8i8: { id: 'price_1UfF1A9AUz0q2nVCeVRVg8i8', active: true, unit_amount: 3800, recurring: { interval: 'month' } },
    price_1UfF1A9AUz0q2nVCgUMYvlv1: { id: 'price_1UfF1A9AUz0q2nVCgUMYvlv1', active: true, unit_amount: 36000, recurring: { interval: 'year' } },
  };
  let lastCreatedLineItems: any[] = [];
  const liveStripe = {
    prices: {
      list: async () => ({ data: [] }),
      retrieve: async (id: string) => knownPriceMap[id] || null,
    },
    customers: {
      create: async () => ({ id: 'cus_live_auto_01' }),
    },
    checkout: {
      sessions: {
        create: async (params: any) => {
          lastCreatedLineItems = params.line_items;
          return {
            id: 'cs_live_real_01',
            url: 'https://checkout.stripe.com/c/pay/cs_live_real_01',
            livemode: true,
          };
        },
      },
    },
  } as unknown as Stripe;

  try {
    const liveService = createStripeCommerceService({
      storePath: tmpLiveReady.storePath,
      stripeClientOverride: liveStripe,
      logger: () => {},
      env: {
        NODE_ENV: 'production',
        APP_ORIGIN: 'https://mimi.you',
        STRIPE_SECRET_KEY: FAKE_TEST_KEY,
        STRIPE_LIVE_SECRET_KEY: FAKE_LIVE_KEY,
        STRIPE_LIVE_WEBHOOK_SECRET: FAKE_LIVE_WEBHOOK_SECRET,
      },
      tokenVerifier: mockTokenVerifier,
    });

    const readiness = await liveService.inspectOperationalReadiness();
    assert.equal(readiness.mode, 'live');
    assert.equal(readiness.checkoutReady, true);
    assert.equal(readiness.customerStatusLabel, 'Live Checkout Open');

    const session = await liveService.createAuthenticatedCheckoutSession({
      authorizationHeader: 'Bearer tok',
      body: { planId: 'atelier', billingInterval: 'month' },
      requestOriginHeader: 'https://mimi.you',
    });
    assert.equal(session.sessionId, 'cs_live_real_01');
    assert.equal(lastCreatedLineItems[0]?.price, 'price_1UfF189AUz0q2nVCjcroo9mN');
  } finally {
    tmpLiveReady.cleanup();
  }
});

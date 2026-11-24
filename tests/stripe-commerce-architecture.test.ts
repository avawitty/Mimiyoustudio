import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import Stripe from 'stripe';
import { createMimiServer } from '../server';
import {
  COMMERCIAL_CATALOG,
  FEATURE_POLICIES,
  MIMI_LEGACY_PRESERVED_WEBHOOK_URL,
  MIMI_PRODUCTION_WEBHOOK_URL,
  resolveCatalogOffer,
} from '../src/data/commercialCatalog';
import type { TokenVerificationResult } from '../src/services/firestoreV2AuthPoC';

const SYNTHETIC_WEBHOOK_SECRET = 'whsec_unit_test_fixture_signing_secret_001';
const SYNTHETIC_STRIPE_TEST_KEY = 'sk_test_unit_fixture_key_for_commerce_suite';

function createTempPaths(prefix: string) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `mimi-commerce-${prefix}-`));
  return {
    dir,
    commerceStorePath: path.join(dir, 'commerce-state.json'),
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
  const portalSessions: any[] = [];
  let seq = 1;

  const mockStripe: any = {
    customers: {
      retrieve: async (id: string) => {
        const found = customers.get(id);
        if (!found) throw new Error(`No such customer: ${id}`);
        return found;
      },
      create: async (params: any) => {
        const id = `cus_mock_${seq++}`;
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
    prices: {
      list: async () => ({ data: [] }),
    },
    checkout: {
      sessions: {
        create: async (params: any) => {
          const id = `cs_test_${seq++}`;
          const created = {
            id,
            object: 'checkout.session',
            mode: params.mode,
            customer: params.customer,
            client_reference_id: params.client_reference_id,
            url: `https://checkout.stripe.com/c/pay/${id}`,
            payment_status: 'unpaid',
            status: 'open',
            livemode: false,
            line_items: params.line_items,
            success_url: params.success_url,
            cancel_url: params.cancel_url,
            metadata: params.metadata || {},
            subscription_data: params.subscription_data,
            payment_intent_data: params.payment_intent_data,
          };
          checkoutSessions.set(id, created);
          return created;
        },
        retrieve: async (id: string) => {
          const found = checkoutSessions.get(id);
          if (!found) throw new Error(`No such checkout.session: ${id}`);
          return found;
        },
      },
    },
    billingPortal: {
      sessions: {
        create: async (params: any) => {
          const portal = {
            id: `bps_mock_${seq++}`,
            customer: params.customer,
            return_url: params.return_url,
            url: `https://billing.stripe.com/p/session/test_${seq}`,
          };
          portalSessions.push(portal);
          return portal;
        },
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
      generateTestHeaderString: (opts: { payload: string; secret: string }) =>
        realStripeForCrypto.webhooks.generateTestHeaderString(opts),
    },
  };

  return {
    mockStripe,
    customers,
    checkoutSessions,
    subscriptions,
    portalSessions,
    signWebhookPayload: (eventPayload: Record<string, unknown>, secret = SYNTHETIC_WEBHOOK_SECRET) => {
      const rawJson = JSON.stringify(eventPayload);
      const signature = realStripeForCrypto.webhooks.generateTestHeaderString({
        payload: rawJson,
        secret,
      });
      return { rawJson, signature };
    },
  };
}

function createMockTokenVerifier(): (authHeader?: string | null) => Promise<TokenVerificationResult> {
  const baseCaller = {
    authMode: 'server_id_token_verified' as const,
    issuer: 'https://securetoken.google.com/mimiyou',
    audience: 'mimiyou',
    issuedAtSec: 1700000000,
    expiresAtSec: 1900000000,
    authTimeSec: 1700000000,
    rawToken: 'mock_jwt',
  };

  return async (authHeader?: string | null) => {
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return {
        ok: false,
        error: { reason: 'missing_token', message: 'Missing Bearer token.' },
      };
    }
    const token = authHeader.slice('Bearer '.length).trim();
    if (token === 'valid_alice_token') {
      return {
        ok: true,
        caller: {
          ...baseCaller,
          uid: 'alice_uid_01',
          email: 'alice@example.org',
          emailVerified: true,
          customClaims: { admin: false, role: null },
        },
      };
    }
    if (token === 'valid_bob_token') {
      return {
        ok: true,
        caller: {
          ...baseCaller,
          uid: 'bob_uid_02',
          email: 'bob@example.org',
          emailVerified: true,
          customClaims: { admin: false, role: null },
        },
      };
    }
    if (token === 'valid_curator_admin_token') {
      return {
        ok: true,
        caller: {
          ...baseCaller,
          uid: 'curator_admin_01',
          email: 'curator@example.org',
          emailVerified: true,
          customClaims: { admin: true, role: 'curator_admin' },
        },
      };
    }
    if (token === 'unverified_email_token') {
      return {
        ok: true,
        caller: {
          ...baseCaller,
          uid: 'unverified_uid',
          email: 'unverified@example.org',
          emailVerified: false,
          customClaims: { admin: false, role: null },
        },
      };
    }
    return {
      ok: false,
      error: { reason: 'invalid_signature', message: 'Invalid token.' },
    };
  };
}

const TEST_COMMERCE_ENV: Record<string, string | undefined> = {
  NODE_ENV: 'production',
  APP_ORIGIN: 'https://mimi.you',
  STRIPE_SECRET_KEY: SYNTHETIC_STRIPE_TEST_KEY,
  STRIPE_WEBHOOK_SECRET: SYNTHETIC_WEBHOOK_SECRET,
  STRIPE_TEST_PRICE_CORPS_MONTHLY: 'price_test_corps_monthly_500',
  STRIPE_TEST_PRICE_CORPS_ANNUAL: 'price_test_corps_annual_4700',
  STRIPE_TEST_PRICE_ATELIER_MONTHLY: 'price_test_atelier_monthly_1400',
  STRIPE_TEST_PRICE_ATELIER_ANNUAL: 'price_test_atelier_annual_13300',
  STRIPE_TEST_PRICE_PATRON_MONTHLY: 'price_test_patron_monthly_3800',
  STRIPE_TEST_PRICE_PATRON_ANNUAL: 'price_test_patron_annual_36000',
  STRIPE_TEST_PRICE_SPOTLIGHT_SINGLE: 'price_test_spotlight_single_2900',
};

test('Catalog & Webhook Constants — rejects legacy $19 sovereign tier, maps Stripe Product IDs, and preserves dual webhook URLs', () => {
  assert.equal(MIMI_PRODUCTION_WEBHOOK_URL, 'https://mimi.you/api/stripe-webhook');
  assert.equal(MIMI_LEGACY_PRESERVED_WEBHOOK_URL, 'https://mimizine.app/api/stripe-webhook');

  // Legacy hardcoded $19 sovereign plan is rejected
  assert.equal(resolveCatalogOffer({ planId: 'sovereign' }), null);
  assert.equal(resolveCatalogOffer({ offerId: 'sovereign' }), null);

  // Approved catalog prices, savings, and Vercel Stripe Sandbox Product IDs
  assert.equal(COMMERCIAL_CATALOG.corps_monthly.amountCents, 500);
  assert.equal(COMMERCIAL_CATALOG.corps_monthly.stripeProductId, 'prod_VgXtezoQrBPxRv');
  assert.equal(COMMERCIAL_CATALOG.corps_annual.amountCents, 4700);
  assert.equal(COMMERCIAL_CATALOG.corps_annual.advertisedSavingsPercent, 22);
  assert.equal(COMMERCIAL_CATALOG.corps_annual.stripeProductId, 'prod_VgXtezoQrBPxRv');
  assert.equal(COMMERCIAL_CATALOG.atelier_monthly.amountCents, 1400);
  assert.equal(COMMERCIAL_CATALOG.atelier_monthly.stripeProductId, 'prod_VgXyu2mXj0AuIq');
  assert.equal(COMMERCIAL_CATALOG.atelier_annual.amountCents, 13300);
  assert.equal(COMMERCIAL_CATALOG.atelier_annual.advertisedSavingsPercent, 21);
  assert.equal(COMMERCIAL_CATALOG.atelier_annual.stripeProductId, 'prod_VgXyu2mXj0AuIq');
  assert.equal(COMMERCIAL_CATALOG.patron_monthly.amountCents, 3800);
  assert.equal(COMMERCIAL_CATALOG.patron_monthly.stripeProductId, 'prod_VgY3XajY9AoYZ2');
  assert.equal(COMMERCIAL_CATALOG.patron_annual.amountCents, 36000);
  assert.equal(COMMERCIAL_CATALOG.patron_annual.advertisedSavingsPercent, 21);
  assert.equal(COMMERCIAL_CATALOG.patron_annual.stripeProductId, 'prod_VgY3XajY9AoYZ2');
  assert.equal(COMMERCIAL_CATALOG.spotlight_single_issue.amountCents, 2900);
  assert.equal(COMMERCIAL_CATALOG.spotlight_single_issue.stripeProductId, 'prod_VgY5fxYQIMKYR2');
  assert.equal(COMMERCIAL_CATALOG.spotlight_single_issue.grantsRecurringTier, null);
  assert.equal(COMMERCIAL_CATALOG.spotlight_single_issue.createsPublishingPlacement, true);
});

test('Trust Boundary & Checkout Creation — enforces Bearer auth, blocks userId & origin spoofing, and maps Stripe Price IDs', async () => {
  const tmp = createTempPaths('checkout');
  const stripeHarness = createMockStripeHarness();
  const httpServer = await createMimiServer({
    serveFrontend: false,
    publicationStorePath: tmp.publicationStorePath,
    commerceStorePath: tmp.commerceStorePath,
    commerceStripeOverride: stripeHarness.mockStripe,
    commerceTokenVerifier: createMockTokenVerifier(),
    commerceEnvOverride: TEST_COMMERCE_ENV,
  });

  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  const port = (httpServer.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Unauthenticated checkout is rejected with 401
    const unauthRes = await fetch(`${baseUrl}/api/stripe/create-checkout-session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: 'atelier', billingInterval: 'month' }),
    });
    assert.equal(unauthRes.status, 401);

    // 2. Spoofed userId in request body is rejected with 403
    const spoofRes = await fetch(`${baseUrl}/api/stripe/create-checkout-session`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer valid_alice_token',
      },
      body: JSON.stringify({
        userId: 'bob_uid_02',
        planId: 'atelier',
        billingInterval: 'month',
      }),
    });
    assert.equal(spoofRes.status, 403);
    const spoofData = await spoofRes.json();
    assert.equal(spoofData.code, 'USER_ID_SPOOF_REJECTED');

    // 3. Untrusted Origin header (open redirect attempt) is rejected with 400
    const untrustedOriginRes = await fetch(`${baseUrl}/api/stripe/create-checkout-session`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer valid_alice_token',
        Origin: 'https://evil-phishing.example',
      },
      body: JSON.stringify({ planId: 'atelier', billingInterval: 'month' }),
    });
    assert.equal(untrustedOriginRes.status, 400);
    const originErr = await untrustedOriginRes.json();
    assert.equal(originErr.code, 'UNTRUSTED_REDIRECT_ORIGIN');

    // 4. Legacy $19 sovereign planId is rejected with 400
    const legacyRes = await fetch(`${baseUrl}/api/stripe/create-checkout-session`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer valid_alice_token',
      },
      body: JSON.stringify({ planId: 'sovereign' }),
    });
    assert.equal(legacyRes.status, 400);

    // 5. Authenticated Atelier Annual, Patron Monthly, and Single-Issue Spotlight checkouts succeed with mapped Price IDs and trusted mimi.you redirect URLs
    const patronRes = await fetch(`${baseUrl}/api/stripe/create-checkout-session`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer valid_alice_token',
      },
      body: JSON.stringify({
        planId: 'patron',
        billingInterval: 'year',
        mimiKeyPrefix: 'mimi_sov_ab12cd34',
      }),
    });
    assert.equal(patronRes.status, 200);
    const patronJson = await patronRes.json();
    assert.equal(patronJson.offerId, 'patron_annual');
    assert.equal(patronJson.mode, 'subscription');

    const createdSession = stripeHarness.checkoutSessions.get(patronJson.sessionId);
    assert.equal(createdSession.line_items[0].price, 'price_test_patron_annual_36000');
    assert.equal(createdSession.metadata.uid, 'alice_uid_01');
    assert.ok(createdSession.success_url.startsWith('https://mimi.you/?stripe_success=true'));
    assert.ok(createdSession.cancel_url.startsWith('https://mimi.you/?stripe_cancel=true'));

    // 6. Customer Billing Portal enforces customer ownership
    const bobPortalRes = await fetch(`${baseUrl}/api/stripe/create-portal-session`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer valid_bob_token',
      },
      body: JSON.stringify({ stripeCustomerId: createdSession.customer }),
    });
    assert.equal(bobPortalRes.status, 403);

    const alicePortalRes = await fetch(`${baseUrl}/api/stripe/create-portal-session`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer valid_alice_token',
      },
      body: JSON.stringify({}),
    });
    assert.equal(alicePortalRes.status, 200);
    const alicePortalJson = await alicePortalRes.json();
    assert.ok(alicePortalJson.url.startsWith('https://billing.stripe.com/'));
  } finally {
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    tmp.cleanup();
  }
});

test('Webhook Raw-Body Verification, Idempotency, Subscription Lifecycle & Mimi Key Clamping', async () => {
  const tmp = createTempPaths('webhooks');
  const stripeHarness = createMockStripeHarness();
  let currentNow = Date.parse('2026-11-15T12:00:00Z');

  const httpServer = await createMimiServer({
    serveFrontend: false,
    publicationStorePath: tmp.publicationStorePath,
    commerceStorePath: tmp.commerceStorePath,
    commerceStripeOverride: stripeHarness.mockStripe,
    commerceTokenVerifier: createMockTokenVerifier(),
    commerceEnvOverride: TEST_COMMERCE_ENV,
    commerceNowFn: () => currentNow,
  });

  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  const port = (httpServer.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Reject tampered / invalid webhook signature (raw body preserved before express.json)
    const badRes = await fetch(`${baseUrl}/api/stripe-webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'stripe-signature': 't=1700000000,v1=deadbeef000000000000000000000000',
      },
      body: JSON.stringify({ id: 'evt_forged_1', type: 'checkout.session.completed' }),
    });
    assert.equal(badRes.status, 400);
    const badJson = await badRes.json();
    assert.equal(badJson.code, 'INVALID_WEBHOOK_SIGNATURE');

    // 2. Seed live Stripe subscription state on mock Stripe so reconciliation queries authoritative status
    const subId = 'sub_patron_alice_01';
    const cusId = 'cus_alice_01';
    stripeHarness.subscriptions.set(subId, {
      id: subId,
      object: 'subscription',
      customer: cusId,
      status: 'active',
      livemode: false,
      created: Math.floor(currentNow / 1000),
      current_period_start: Math.floor(currentNow / 1000),
      current_period_end: Math.floor(currentNow / 1000) + 30 * 86400,
      cancel_at_period_end: false,
      canceled_at: null,
      trial_end: null,
      latest_invoice: 'in_paid_01',
      metadata: {
        uid: 'alice_uid_01',
        offerId: 'patron_monthly',
      },
      items: {
        data: [
          {
            price: {
              id: 'price_test_patron_monthly_3800',
              unit_amount: 3800,
              recurring: { interval: 'month' },
            },
          },
        ],
      },
    });

    const completedEvent = {
      id: 'evt_sub_completed_01',
      object: 'event',
      type: 'checkout.session.completed',
      livemode: false,
      data: {
        object: {
          id: 'cs_sub_01',
          object: 'checkout.session',
          mode: 'subscription',
          customer: cusId,
          subscription: subId,
          payment_status: 'paid',
          metadata: {
            uid: 'alice_uid_01',
            offerId: 'patron_monthly',
          },
        },
      },
    };

    const signed1 = stripeHarness.signWebhookPayload(completedEvent);
    const okRes = await fetch(`${baseUrl}/api/stripe-webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'stripe-signature': signed1.signature,
      },
      body: signed1.rawJson,
    });
    assert.equal(okRes.status, 200);
    const okBody = await okRes.json();
    assert.equal(okBody.received, true);
    assert.equal(Boolean(okBody.duplicate), false);

    // 3. Duplicate delivery of same event.id is idempotently ignored
    const dupRes = await fetch(`${baseUrl}/api/stripe-webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'stripe-signature': signed1.signature,
      },
      body: signed1.rawJson,
    });
    assert.equal(dupRes.status, 200);
    const dupBody = await dupRes.json();
    assert.equal(dupBody.duplicate, true);

    // 4. Verify Alice's entitlement is now `patron` and issue a Patron-scoped Mimi Key
    const meActive = await (
      await fetch(`${baseUrl}/api/commerce/me`, {
        headers: { Authorization: 'Bearer valid_alice_token' },
      })
    ).json();
    assert.equal(meActive.entitlement.activeTier, 'patron');
    assert.equal(meActive.operationalState, 'entitlement_activated');
    assert.equal(
      meActive.entitlement.rateLimitPerMinute,
      FEATURE_POLICIES.patron.rateLimitPerMinute
    );

    const keyRes = await fetch(`${baseUrl}/api/commerce/mimi-keys`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer valid_alice_token',
      },
      body: JSON.stringify({
        label: 'Patron Syndication Key',
        scopes: ['studio:compose', 'edit:embed'],
      }),
    });
    assert.equal(keyRes.status, 201);
    const issuedKey = await keyRes.json();
    assert.ok(issuedKey.rawKey.startsWith('mimi_sov_'));
    assert.deepEqual(issuedKey.record.scopes, ['studio:compose', 'edit:embed']);

    // 5. Invoice payment failure transitions subscription to past_due & flags billing_action_required without granting unpaid privileges
    stripeHarness.subscriptions.set(subId, {
      ...stripeHarness.subscriptions.get(subId),
      status: 'past_due',
    });
    const failedInvoiceEvent = {
      id: 'evt_invoice_failed_01',
      object: 'event',
      type: 'invoice.payment_failed',
      livemode: false,
      data: {
        object: {
          id: 'in_failed_02',
          object: 'invoice',
          customer: cusId,
          subscription: subId,
          status: 'open',
        },
      },
    };
    const signedFail = stripeHarness.signWebhookPayload(failedInvoiceEvent);
    const failHookRes = await fetch(`${baseUrl}/api/stripe-webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'stripe-signature': signedFail.signature,
      },
      body: signedFail.rawJson,
    });
    assert.equal(failHookRes.status, 200);

    const mePastDue = await (
      await fetch(`${baseUrl}/api/commerce/me`, {
        headers: { Authorization: 'Bearer valid_alice_token' },
      })
    ).json();
    assert.equal(mePastDue.entitlement.activeTier, 'free_reader');
    assert.equal(mePastDue.entitlement.billingActionRequired, true);
    assert.equal(mePastDue.operationalState, 'billing_action_required');

    // Mimi Key validation blocks proxy usage while billing_action_required is active
    const blockedPing = await fetch(`${baseUrl}/api/gemini/embeddings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-mimi-key': issuedKey.rawKey,
      },
      body: JSON.stringify({ texts: ['test'] }),
    });
    assert.equal(blockedPing.status, 403);

    // 6. Subscription cancellation clears billingActionRequired and keeps tier at free_reader
    stripeHarness.subscriptions.set(subId, {
      ...stripeHarness.subscriptions.get(subId),
      status: 'canceled',
      canceled_at: Math.floor(currentNow / 1000),
    });
    const deletedEvent = {
      id: 'evt_sub_deleted_01',
      object: 'event',
      type: 'customer.subscription.deleted',
      livemode: false,
      data: {
        object: stripeHarness.subscriptions.get(subId),
      },
    };
    const signedDel = stripeHarness.signWebhookPayload(deletedEvent);
    await fetch(`${baseUrl}/api/stripe-webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'stripe-signature': signedDel.signature,
      },
      body: signedDel.rawJson,
    });

    const meCanceled = await (
      await fetch(`${baseUrl}/api/commerce/me`, {
        headers: { Authorization: 'Bearer valid_alice_token' },
      })
    ).json();
    assert.equal(meCanceled.entitlement.activeTier, 'free_reader');
    assert.equal(meCanceled.entitlement.billingActionRequired, false);
  } finally {
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    tmp.cleanup();
  }
});

test('Single-Issue Spotlight ($29) — decouples payment from subscription privileges, enforces curatorial state machine, 30-day completion, and refund revocation', async () => {
  const tmp = createTempPaths('spotlight');
  const stripeHarness = createMockStripeHarness();
  let currentNow = Date.parse('2026-11-15T15:00:00Z');

  const httpServer = await createMimiServer({
    serveFrontend: false,
    publicationStorePath: tmp.publicationStorePath,
    commerceStorePath: tmp.commerceStorePath,
    commerceStripeOverride: stripeHarness.mockStripe,
    commerceTokenVerifier: createMockTokenVerifier(),
    commerceEnvOverride: TEST_COMMERCE_ENV,
    commerceNowFn: () => currentNow,
  });

  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  const port = (httpServer.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. One-time Spotlight payment webhook arrives for Bob
    const spotlightPaidEvent = {
      id: 'evt_spotlight_paid_01',
      object: 'event',
      type: 'checkout.session.completed',
      livemode: false,
      data: {
        object: {
          id: 'cs_spotlight_bob_01',
          object: 'checkout.session',
          mode: 'payment',
          customer: 'cus_bob_01',
          payment_intent: 'pi_spotlight_bob_01',
          amount_total: 2900,
          currency: 'usd',
          payment_status: 'paid',
          metadata: {
            uid: 'bob_uid_02',
            offerId: 'spotlight_single_issue',
            mimiKeyPrefix: 'mimi_sov_99887766',
          },
        },
      },
    };

    const signed = stripeHarness.signWebhookPayload(spotlightPaidEvent);
    const hookRes = await fetch(`${baseUrl}/api/stripe-webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'stripe-signature': signed.signature,
      },
      body: signed.rawJson,
    });
    assert.equal(hookRes.status, 200);

    // 2. Verify Bob did NOT receive recurring Atelier/Patron membership AND placement is in `purchased` (not auto-published!)
    const bobSnap1 = await (
      await fetch(`${baseUrl}/api/commerce/me`, {
        headers: { Authorization: 'Bearer valid_bob_token' },
      })
    ).json();
    assert.equal(bobSnap1.entitlement.activeTier, 'free_reader');
    assert.equal(bobSnap1.operationalState, 'publishing_placement_pending');
    assert.equal(bobSnap1.publishingPlacements.length, 1);

    const placementId = bobSnap1.publishingPlacements[0].placementId;
    assert.equal(bobSnap1.publishingPlacements[0].status, 'purchased');

    // 3. Bob submits a bound monograph for curatorial review (`purchased` -> `pending_review`)
    const submitRes = await fetch(`${baseUrl}/api/commerce/placements/${placementId}/submit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer valid_bob_token',
      },
      body: JSON.stringify({
        zineId: 'zine_brutalist_ceramics_01',
        zineTitle: 'On Raw Porcelain & Thresholds',
        canonicalSlug: 'on-raw-porcelain',
      }),
    });
    assert.equal(submitRes.status, 200);
    const submitJson = await submitRes.json();
    assert.equal(submitJson.placement.status, 'pending_review');

    // 4. Buyer cannot self-approve their own placement (`403 CURATOR_ADMIN_REQUIRED`)
    const selfApproveRes = await fetch(
      `${baseUrl}/api/commerce/placements/${placementId}/transition`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid_bob_token',
        },
        body: JSON.stringify({ nextStatus: 'published' }),
      }
    );
    assert.equal(selfApproveRes.status, 403);

    // 5. Curator approves -> schedules -> publishes (`pending_review` -> `approved` -> `scheduled` -> `published`)
    for (const nextStatus of ['approved', 'scheduled', 'published'] as const) {
      const curRes = await fetch(`${baseUrl}/api/commerce/placements/${placementId}/transition`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid_curator_admin_token',
        },
        body: JSON.stringify({
          nextStatus,
          reviewNote: `Curator transition to ${nextStatus}`,
        }),
      });
      assert.equal(curRes.status, 200);
      const curJson = await curRes.json();
      assert.equal(curJson.placement.status, nextStatus);
    }

    // 6. Advance clock 31 days: placement automatically completes its 30-day Proscenium Stage run while preserving canonicalSlug
    currentNow += 31 * 24 * 60 * 60 * 1000;
    const bobAfter31d = await (
      await fetch(`${baseUrl}/api/commerce/me`, {
        headers: { Authorization: 'Bearer valid_bob_token' },
      })
    ).json();
    assert.equal(bobAfter31d.publishingPlacements[0].status, 'completed');
    assert.equal(bobAfter31d.publishingPlacements[0].canonicalSlug, 'on-raw-porcelain');

    // 7. Charge refund webhook marks purchase and placement as `refunded`
    const refundEvent = {
      id: 'evt_spotlight_refunded_01',
      object: 'event',
      type: 'charge.refunded',
      livemode: false,
      data: {
        object: {
          id: 'ch_spotlight_bob_01',
          object: 'charge',
          payment_intent: 'pi_spotlight_bob_01',
        },
      },
    };
    const signedRefund = stripeHarness.signWebhookPayload(refundEvent);
    const refRes = await fetch(`${baseUrl}/api/stripe-webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'stripe-signature': signedRefund.signature,
      },
      body: signedRefund.rawJson,
    });
    assert.equal(refRes.status, 200);

    const bobAfterRefund = await (
      await fetch(`${baseUrl}/api/commerce/me`, {
        headers: { Authorization: 'Bearer valid_bob_token' },
      })
    ).json();
    assert.equal(bobAfterRefund.purchases[0].status, 'refunded');
    assert.equal(bobAfterRefund.publishingPlacements[0].status, 'refunded');
  } finally {
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    tmp.cleanup();
  }
});

test('Public UI & API Separation of Concerns — hides webhook/account internals, gates admin diagnostics, and aligns readiness claims', async () => {
  // 1. Verify public UI and client data files contain zero infrastructure leaks and use "Mimi Key & Identity"
  const clientFiles = [
    'src/components/MembershipUpgradeModal.tsx',
    'src/components/SovereignBenefitsDisplay.tsx',
    'src/components/UserProfileView.tsx',
    'src/data/patronageData.ts',
    'src/data/colophonData.ts',
    'src/services/commerceClient.ts',
  ];
  for (const relPath of clientFiles) {
    const content = fs.readFileSync(path.join(process.cwd(), relPath), 'utf8');
    assert.equal(content.includes('acct_1T0fAo9AUz0q2nVC'), false, `Leaked account ID in ${relPath}`);
    assert.equal(content.includes('stripe-webhook'), false, `Leaked webhook URL in ${relPath}`);
    assert.equal(content.includes('mimizine.app'), false, `Leaked legacy webhook domain in ${relPath}`);
    assert.equal(content.includes('Mimi Key & Webhook'), false, `Stale tab label in ${relPath}`);
    assert.equal(content.includes('STRIPE_WEBHOOK_SECRET'), false, `Leaked env var instruction in ${relPath}`);
  }
  const modalSource = fs.readFileSync(
    path.join(process.cwd(), 'src/components/MembershipUpgradeModal.tsx'),
    'utf8'
  );
  assert.equal(modalSource.includes('02. Mimi Key &amp; Identity'), true);

  // 2. Unconfigured server honestly reports Checkout Offline without leaking infrastructure details
  const unconfTmp = createTempPaths('unconf');
  const unconfServer = await createMimiServer({
    serveFrontend: false,
    publicationStorePath: unconfTmp.publicationStorePath,
    commerceStorePath: unconfTmp.commerceStorePath,
    commerceStripeOverride: null,
    commerceTokenVerifier: createMockTokenVerifier(),
    commerceEnvOverride: {
      NODE_ENV: 'production',
      APP_ORIGIN: 'https://mimi.you',
      STRIPE_SECRET_KEY: '',
      STRIPE_WEBHOOK_SECRET: '',
    },
  });
  await new Promise<void>((resolve) => unconfServer.listen(0, '127.0.0.1', resolve));
  const unconfPort = (unconfServer.address() as AddressInfo).port;
  const unconfBase = `http://127.0.0.1:${unconfPort}`;

  try {
    const pubUnconfRes = await fetch(`${unconfBase}/api/stripe/config-status`);
    assert.equal(pubUnconfRes.status, 200);
    const pubUnconfText = await pubUnconfRes.text();
    const pubUnconfJson = JSON.parse(pubUnconfText);
    assert.equal(pubUnconfJson.checkoutReady, false);
    assert.equal(pubUnconfJson.customerStatusLabel, 'Checkout Offline');
    assert.equal('accountExpectedId' in pubUnconfJson, false);
    assert.equal('webhookEndpointUrl' in pubUnconfJson, false);
    assert.equal('missingPriceEnvVars' in pubUnconfJson, false);
    assert.equal(pubUnconfText.includes('acct_'), false);
    assert.equal(pubUnconfText.includes('stripe-webhook'), false);

    // Unconfigured 503 checkout error uses customer-safe copy without env var names
    const checkout503Res = await fetch(`${unconfBase}/api/stripe/create-checkout-session`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer valid_alice_token',
      },
      body: JSON.stringify({ planId: 'atelier', billingInterval: 'month' }),
    });
    assert.equal(checkout503Res.status, 503);
    const checkout503Text = await checkout503Res.text();
    assert.equal(checkout503Text.includes('STRIPE_SECRET_KEY'), false);
  } finally {
    await new Promise<void>((resolve) => unconfServer.close(() => resolve()));
    unconfTmp.cleanup();
  }

  // 3. Configured server gates /api/stripe/admin-diagnostics strictly to authenticated admins and never exposes secrets
  const confTmp = createTempPaths('admin-diag');
  const stripeHarness = createMockStripeHarness();
  const confServer = await createMimiServer({
    serveFrontend: false,
    publicationStorePath: confTmp.publicationStorePath,
    commerceStorePath: confTmp.commerceStorePath,
    commerceStripeOverride: stripeHarness.mockStripe,
    commerceTokenVerifier: createMockTokenVerifier(),
    commerceEnvOverride: TEST_COMMERCE_ENV,
  });
  await new Promise<void>((resolve) => confServer.listen(0, '127.0.0.1', resolve));
  const confPort = (confServer.address() as AddressInfo).port;
  const confBase = `http://127.0.0.1:${confPort}`;

  try {
    const pubConfJson = await (await fetch(`${confBase}/api/stripe/config-status`)).json();
    assert.equal(pubConfJson.checkoutReady, true);
    assert.equal(pubConfJson.customerStatusLabel, 'Available (Test Mode)');
    assert.equal('webhookEndpointUrl' in pubConfJson, false);

    const anonDiag = await fetch(`${confBase}/api/stripe/admin-diagnostics`);
    assert.equal(anonDiag.status, 401);

    const nonAdminDiag = await fetch(`${confBase}/api/stripe/admin-diagnostics`, {
      headers: { Authorization: 'Bearer valid_alice_token' },
    });
    assert.equal(nonAdminDiag.status, 403);

    const adminDiagRes = await fetch(`${confBase}/api/stripe/admin-diagnostics`, {
      headers: { Authorization: 'Bearer valid_curator_admin_token' },
    });
    assert.equal(adminDiagRes.status, 200);
    const adminDiagText = await adminDiagRes.text();
    const adminDiagJson = JSON.parse(adminDiagText);
    assert.equal(adminDiagJson.webhookEndpointUrl, 'https://mimi.you/api/stripe-webhook');
    assert.equal(adminDiagJson.legacyPreservedWebhookUrl, 'https://mimizine.app/api/stripe-webhook');
    assert.equal(adminDiagText.includes(SYNTHETIC_STRIPE_TEST_KEY), false);
    assert.equal(adminDiagText.includes(SYNTHETIC_WEBHOOK_SECRET), false);
  } finally {
    await new Promise<void>((resolve) => confServer.close(() => resolve()));
    confTmp.cleanup();
  }
});

test('Vercel-linked MIMIYOU_STRIPE_* env vars auto-resolve Product ID catalog prices and activate The Corps ($5/$47) entitlement via webhook', async () => {
  const tmp = createTempPaths('corps-vercel-sandbox');
  const stripeHarness = createMockStripeHarness();

  // Simulate Stripe Sandbox catalog prices linked to the 4 Product IDs without explicit STRIPE_TEST_PRICE_* env vars
  const sandboxPricesByProduct: Record<string, any[]> = {
    prod_VgXtezoQrBPxRv: [
      { id: 'price_sandbox_corps_mo', unit_amount: 500, recurring: { interval: 'month' }, product: 'prod_VgXtezoQrBPxRv' },
      { id: 'price_sandbox_corps_yr', unit_amount: 4700, recurring: { interval: 'year' }, product: 'prod_VgXtezoQrBPxRv' },
    ],
    prod_VgXyu2mXj0AuIq: [
      { id: 'price_sandbox_atelier_mo', unit_amount: 1400, recurring: { interval: 'month' }, product: 'prod_VgXyu2mXj0AuIq' },
      { id: 'price_sandbox_atelier_yr', unit_amount: 13300, recurring: { interval: 'year' }, product: 'prod_VgXyu2mXj0AuIq' },
    ],
    prod_VgY3XajY9AoYZ2: [
      { id: 'price_sandbox_patron_mo', unit_amount: 3800, recurring: { interval: 'month' }, product: 'prod_VgY3XajY9AoYZ2' },
      { id: 'price_sandbox_patron_yr', unit_amount: 36000, recurring: { interval: 'year' }, product: 'prod_VgY3XajY9AoYZ2' },
    ],
    prod_VgY5fxYQIMKYR2: [
      { id: 'price_sandbox_spotlight_once', unit_amount: 2900, recurring: null, product: 'prod_VgY5fxYQIMKYR2' },
    ],
  };

  stripeHarness.mockStripe.prices.list = async (params: any) => {
    if (params?.product && sandboxPricesByProduct[params.product]) {
      return { data: sandboxPricesByProduct[params.product] };
    }
    return { data: [] };
  };

  const httpServer = await createMimiServer({
    serveFrontend: false,
    publicationStorePath: tmp.publicationStorePath,
    commerceStorePath: tmp.commerceStorePath,
    commerceStripeOverride: stripeHarness.mockStripe,
    commerceTokenVerifier: createMockTokenVerifier(),
    commerceEnvOverride: {
      NODE_ENV: 'production',
      APP_ORIGIN: 'https://mimi.you',
      VERCEL_URL: 'mimiyou-preview.vercel.app',
      MIMIYOU_STRIPE_SECRET_KEY: SYNTHETIC_STRIPE_TEST_KEY,
      MIMIYOU_STRIPE_WEBHOOK_SECRET: SYNTHETIC_WEBHOOK_SECRET,
    },
  });

  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  const port = (httpServer.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Public config-status confirms Test Mode checkout is ready via automatic Product ID discovery
    const statusJson = await (await fetch(`${baseUrl}/api/stripe/config-status`)).json();
    assert.equal(statusJson.checkoutReady, true);
    assert.equal(statusJson.mode, 'test');

    // 2. Start The Corps ($5/mo) checkout from VERCEL_URL preview origin
    const checkoutRes = await fetch(`${baseUrl}/api/stripe/create-checkout-session`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer valid_alice_token',
        Origin: 'https://mimiyou-preview.vercel.app',
      },
      body: JSON.stringify({ planId: 'corps', billingInterval: 'month' }),
    });
    assert.equal(checkoutRes.status, 200);
    const checkoutJson = await checkoutRes.json();
    assert.equal(checkoutJson.offerId, 'corps_monthly');
    assert.equal(checkoutJson.mode, 'subscription');

    const createdSession = stripeHarness.checkoutSessions.get(checkoutJson.sessionId);
    assert.equal(createdSession.line_items[0].price, 'price_sandbox_corps_mo');
    assert.equal(createdSession.metadata.stripeProductId, 'prod_VgXtezoQrBPxRv');
    assert.ok(createdSession.success_url.startsWith('https://mimiyou-preview.vercel.app/?stripe_success=true'));

    // 3. Deliver signed customer.subscription.created webhook using only price.product (no offerId metadata)
    const nowUnix = Math.floor(Date.now() / 1000);
    const corpsSub = {
      id: 'sub_sandbox_corps_01',
      object: 'subscription',
      customer: createdSession.customer,
      status: 'active',
      created: nowUnix,
      current_period_start: nowUnix,
      current_period_end: nowUnix + 30 * 24 * 60 * 60,
      cancel_at_period_end: false,
      metadata: { uid: 'alice_uid_01' },
      items: {
        data: [
          {
            price: {
              id: 'price_sandbox_corps_mo',
              unit_amount: 500,
              recurring: { interval: 'month' },
              product: 'prod_VgXtezoQrBPxRv',
            },
          },
        ],
      },
    };
    stripeHarness.subscriptions.set(corpsSub.id, corpsSub);

    const signed = stripeHarness.signWebhookPayload({
      id: 'evt_corps_activated_01',
      object: 'event',
      type: 'customer.subscription.created',
      created: nowUnix,
      livemode: false,
      data: { object: corpsSub },
    });

    const hookRes = await fetch(`${baseUrl}/api/stripe-webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'stripe-signature': signed.signature,
      },
      body: signed.rawJson,
    });
    assert.equal(hookRes.status, 200);

    // 4. Verify Alice now holds authoritative `corps` entitlement with 🕷️ headline and cultural participant capabilities
    const aliceSnap = await (
      await fetch(`${baseUrl}/api/commerce/me`, {
        headers: { Authorization: 'Bearer valid_alice_token' },
      })
    ).json();
    assert.equal(aliceSnap.entitlement.activeTier, 'corps');
    assert.equal(aliceSnap.entitlement.rateLimitPerMinute, FEATURE_POLICIES.corps.rateLimitPerMinute);
    assert.ok(aliceSnap.entitlement.capabilities.includes('aesthetic_identity_calibration'));
    assert.ok(aliceSnap.entitlement.capabilities.includes('cultural_network_circulation'));
    assert.equal(aliceSnap.operationalState, 'entitlement_activated');
    assert.ok(aliceSnap.operationalHeadline.includes('🕷️'));
  } finally {
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    tmp.cleanup();
  }
});

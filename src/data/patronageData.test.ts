import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PATRONAGE_PLANS,
  MIMI_KEY_PILLARS,
  resolvePlanDisplayPricing,
  resolveStripeCheckoutSpec,
  buildMimiAttributionParam,
  isLiveOrTestStripeSecretConfigured,
} from './patronageData';

test('PATRONAGE_PLANS covers recurring subscriptions and one-time Highlighted Proscenium pass', () => {
  assert.equal(PATRONAGE_PLANS.length, 3);
  const ids = PATRONAGE_PLANS.map((p) => p.id);
  assert.deepEqual(ids, ['atelier', 'patron', 'spotlight']);

  const spotlight = PATRONAGE_PLANS.find((p) => p.id === 'spotlight');
  assert.ok(spotlight);
  assert.equal(spotlight.mode, 'payment');
  assert.equal(spotlight.oneTimeCents, 2900);
});

test('resolvePlanDisplayPricing computes monthly, annual, and one-time pricing accurately', () => {
  const atelier = PATRONAGE_PLANS.find((p) => p.id === 'atelier')!;
  const monthly = resolvePlanDisplayPricing(atelier, 'month');
  assert.equal(monthly.primaryPrice, '$14');
  assert.equal(monthly.unitAmountCents, 1400);

  const annual = resolvePlanDisplayPricing(atelier, 'year');
  assert.equal(annual.primaryPrice, '$11');
  assert.equal(annual.unitAmountCents, 13200);
  assert.ok(annual.billingSubtext.includes('$132 billed annually'));

  const spotlight = PATRONAGE_PLANS.find((p) => p.id === 'spotlight')!;
  const passPricing = resolvePlanDisplayPricing(spotlight, 'year');
  assert.equal(passPricing.primaryPrice, '$29');
  assert.equal(passPricing.cadenceLabel, 'one-time pass');
  assert.equal(passPricing.unitAmountCents, 2900);
});

test('resolveStripeCheckoutSpec enforces server-side pricing and rejects unknown plan IDs', () => {
  assert.equal(resolveStripeCheckoutSpec('invalid_plan', 'month'), null);

  const patronAnnual = resolveStripeCheckoutSpec('patron', 'year');
  assert.ok(patronAnnual);
  assert.equal(patronAnnual.mode, 'subscription');
  assert.equal(patronAnnual.unitAmount, 36000);
  assert.equal(patronAnnual.recurringInterval, 'year');

  const spotlight = resolveStripeCheckoutSpec('spotlight', 'month');
  assert.ok(spotlight);
  assert.equal(spotlight.mode, 'payment');
  assert.equal(spotlight.unitAmount, 2900);
  assert.equal(spotlight.recurringInterval, undefined);
});

test('buildMimiAttributionParam formats deterministic curator attribution parameters from mimi_sov_ prefixes', () => {
  const attr = buildMimiAttributionParam('mimi_sov_9f4a2c11', 'Celine_Archive');
  assert.equal(attr.refCode, 'celine_archive.9f4a2c11');
  assert.equal(attr.querySample, '?mimi_ref=celine_archive.9f4a2c11');

  const fallback = buildMimiAttributionParam('', '');
  assert.equal(fallback.refCode, 'curator.sov01');
  assert.equal(fallback.querySample, '?mimi_ref=curator.sov01');
});

test('isLiveOrTestStripeSecretConfigured rejects empty, placeholder, and mock keys cleanly', () => {
  assert.deepEqual(isLiveOrTestStripeSecretConfigured(''), {
    configured: false,
    mode: 'unconfigured',
  });
  assert.deepEqual(isLiveOrTestStripeSecretConfigured('sk_test_mock_secret_key_for_dev'), {
    configured: false,
    mode: 'unconfigured',
  });
  assert.deepEqual(isLiveOrTestStripeSecretConfigured('rk_live_...'), {
    configured: false,
    mode: 'unconfigured',
  });
  assert.deepEqual(isLiveOrTestStripeSecretConfigured('sk_test_51abc123XYZ'), {
    configured: true,
    mode: 'test',
  });
  assert.deepEqual(isLiveOrTestStripeSecretConfigured('sk_live_51abc123XYZ'), {
    configured: true,
    mode: 'live',
  });
});

test('MIMI_KEY_PILLARS documents provenance, server proxy, and affiliate commentary attribution without vendor leakage', () => {
  assert.equal(MIMI_KEY_PILLARS.length, 3);
  const combined = JSON.stringify(MIMI_KEY_PILLARS);
  assert.ok(combined.includes('SHA-256'));
  assert.ok(combined.includes('mimi_ref'));
  assert.ok(!combined.includes('AI Studio'));
  assert.ok(!combined.includes('Gemini-4 Argon'));
});

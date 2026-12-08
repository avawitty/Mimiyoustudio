import test from 'node:test';
import assert from 'node:assert/strict';
import { createAiAccessControlService, hasPersonalDollarExemption, resolveTierBudgetPolicy } from '../src/services/aiAccessControl';
import { createSharedMemoryDistributedAiUsageBackend, DISTRIBUTED_AI_COLLECTIONS } from '../src/services/distributedAiUsageStore';

const caller = { uid: 'fixture_owner', email: 'owner@example.org', emailVerified: true, authMode: 'server_id_token_verified' as const,
  issuer: 'https://securetoken.google.com/mimiyou', audience: 'mimiyou', issuedAtSec: 1700000000, expiresAtSec: 1900000000,
  authTimeSec: 1700000000, rawToken: 'fixture', customClaims: { admin: false, role: null } };
const allowlist = { MIMI_AI_PERSONAL_BUDGET_EXEMPT_EMAILS: 'owner@example.org' };

test('Approved paid defaults and exact verified-address exemption', () => {
  for (const [tier, daily, monthly] of [['corps', 500000, 2000000], ['atelier', 1000000, 4000000], ['patron', 2000000, 6000000]] as const) {
    assert.equal(resolveTierBudgetPolicy(tier, {}).dailyBudgetMicros, daily);
    assert.equal(resolveTierBudgetPolicy(tier, {}).monthlyBudgetMicros, monthly);
    assert.equal(hasPersonalDollarExemption(caller, tier, allowlist), true);
  }
  assert.equal(hasPersonalDollarExemption(caller, 'free_reader', allowlist), false);
  assert.equal(hasPersonalDollarExemption({ ...caller, emailVerified: false }, 'patron', allowlist), false);
  assert.equal(hasPersonalDollarExemption({ ...caller, email: 'other@example.org' }, 'patron', allowlist), false);
  assert.equal(hasPersonalDollarExemption({ ...caller, email: 'owner+alias@example.org' }, 'patron', allowlist), false);
  assert.equal(hasPersonalDollarExemption(caller, 'patron', {}), false);
});

test('Exemption bypasses only personal dollars; paid limits still block others and global/rate/concurrency guards remain', async () => {
  const backend = createSharedMemoryDistributedAiUsageBackend();
  const service = createAiAccessControlService({ distributedBackend: backend, env: { ...allowlist,
    MIMI_PATRON_DAILY_BUDGET_MICROS: '1', MIMI_PATRON_MONTHLY_BUDGET_MICROS: '1' } });
  const authorize = (who = caller) => service.authorizeAndReserveExecution({ caller: who, endpoint: '/api/gemini/fast-spark', fundingMode: 'managed',
    hasValidByokKey: false, resolvedTier: 'patron', billingActionRequired: false });
  assert.equal((await authorize({ ...caller, uid: 'other', email: 'other@example.org' })).code, 'DAILY_BUDGET_EXHAUSTED');
  const reservations = [];
  for (let i = 0; i < 5; i++) { const result = await authorize(); assert.equal(result.allowed, true); reservations.push(result.reservation!); }
  assert.equal((await authorize()).code, 'CONCURRENCY_LIMIT_EXCEEDED');
  for (const reservation of reservations) await service.reconcileExecution(reservation.reservationId, { status: 'failed_before_inference' });

  const capped = createAiAccessControlService({ distributedBackend: createSharedMemoryDistributedAiUsageBackend(), env: {
    ...allowlist, MIMI_GLOBAL_DAILY_BUDGET_MICROS: '1', MIMI_GLOBAL_MONTHLY_BUDGET_MICROS: '1' } });
  const rejected = await capped.authorizeAndReserveExecution({ caller, endpoint: '/api/gemini/fast-spark', fundingMode: 'managed', hasValidByokKey: false,
    resolvedTier: 'patron', billingActionRequired: false });
  assert.equal(rejected.code, 'PLATFORM_SPEND_CAP_REACHED');
});

test('Known pre-inference rejection refunds reservation; unknown provider failure and real usage stay charged', async () => {
  const backend = createSharedMemoryDistributedAiUsageBackend();
  const service = createAiAccessControlService({ distributedBackend: backend, env: {} });
  const authorize = () => service.authorizeAndReserveExecution({ caller, endpoint: '/api/gemini/fast-spark', fundingMode: 'managed', hasValidByokKey: false,
    resolvedTier: 'patron', billingActionRequired: false });
  const first = await authorize(); assert.equal(first.allowed, true);
  await service.reconcileExecution(first.reservation!.reservationId, { status: 'failed_provider', confirmedNoInference: true });
  const second = await authorize();
  await service.reconcileExecution(second.reservation!.reservationId, { status: 'failed_provider' });
  const third = await authorize();
  await service.reconcileExecution(third.reservation!.reservationId, { status: 'failed_provider', confirmedNoInference: true,
    usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 50 } });
  const ledger = await backend.listCollection<any>(DISTRIBUTED_AI_COLLECTIONS.ledger);
  const finalized = ledger.filter((row: any) => row.reasonCode === 'failed_provider');
  assert.equal(finalized.length, 3);
  assert.equal(finalized[0].actualCostMicros, 0);
  assert.ok(finalized[1].actualCostMicros > 0);
  assert.ok(finalized[2].actualCostMicros > 0);
});

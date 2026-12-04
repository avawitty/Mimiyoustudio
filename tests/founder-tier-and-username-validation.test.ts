import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  TIER_EMOJIS,
  getTierDisplayMeta,
  isPrivilegedCuratorSnapshot,
  resolveEffectivePlanTier,
} from '../src/utils/founderAndTierDiscernment';
import {
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
  USERNAME_PATTERN_SOURCE,
  coerceSafeFallbackUsername,
  normalizeUsername,
  validateUsername,
} from '../src/utils/usernameValidation';
import { FREE_READER_BASELINE, PATRONAGE_PLANS } from '../src/data/patronageData';
import {
  FOUNDER_PATRON_SOURCE_ID,
  createStripeCommerceService,
} from '../src/services/stripeCommerceService';
import { createSharedMemoryDistributedAiUsageBackend } from '../src/services/distributedAiUsageStore';

test('Client tier discernment relies exclusively on server-verified role flags, never hardcoded emails', () => {
  assert.equal(isPrivilegedCuratorSnapshot(null), false);
  assert.equal(isPrivilegedCuratorSnapshot({ isAdmin: false, isPrivilegedCurator: false }), false);
  assert.equal(isPrivilegedCuratorSnapshot({ isAdmin: true, isPrivilegedCurator: false }), true);
  assert.equal(isPrivilegedCuratorSnapshot({ isAdmin: false, isPrivilegedCurator: true }), true);

  assert.equal(
    resolveEffectivePlanTier('free_reader', { isAdminCurator: true }),
    'patron'
  );
  assert.equal(
    resolveEffectivePlanTier('free_reader', { isPrivilegedCurator: true }),
    'patron'
  );
  assert.equal(
    resolveEffectivePlanTier('free_reader', { isAdminCurator: false }),
    'free_reader'
  );
  assert.equal(resolveEffectivePlanTier('corps'), 'corps');
  assert.equal(resolveEffectivePlanTier('atelier'), 'atelier');
});

test('Tier discernment uses 🦢 for Patron, 👻 for Atelier & open baseline, and 🕷️ for The Corps consistently', () => {
  assert.equal(TIER_EMOJIS.highest, '🦢');
  assert.equal(TIER_EMOJIS.atelier, '👻');
  assert.equal(TIER_EMOJIS.corps, '🕷️');
  assert.equal(TIER_EMOJIS.entry, '👻');
  assert.equal(FREE_READER_BASELINE.tierEmoji, '👻');

  const corpsPlan = PATRONAGE_PLANS.find((p) => p.id === 'corps');
  assert.ok(corpsPlan);
  assert.equal(corpsPlan.tierEmoji, '🕷️');

  const atelierPlan = PATRONAGE_PLANS.find((p) => p.id === 'atelier');
  assert.ok(atelierPlan);
  assert.equal(atelierPlan.tierEmoji, '👻');

  const patronPlan = PATRONAGE_PLANS.find((p) => p.id === 'patron');
  assert.ok(patronPlan);
  assert.equal(patronPlan.tierEmoji, '🦢');

  const curatorMeta = getTierDisplayMeta('free_reader', { isPrivilegedCurator: true });
  assert.equal(curatorMeta.tier, 'patron');
  assert.equal(curatorMeta.emoji, '🦢');
  assert.equal(curatorMeta.isPrivilegedCurator, true);
  assert.ok(curatorMeta.badgeLabel.includes('🦢'));

  const corpsMeta = getTierDisplayMeta('corps');
  assert.equal(corpsMeta.tier, 'corps');
  assert.equal(corpsMeta.emoji, '🕷️');
  assert.ok(corpsMeta.badgeLabel.includes('🕷️'));

  const atelierMeta = getTierDisplayMeta('atelier');
  assert.equal(atelierMeta.tier, 'atelier');
  assert.equal(atelierMeta.emoji, '👻');
  assert.ok(atelierMeta.badgeLabel.includes('👻'));

  const readerMeta = getTierDisplayMeta('free_reader', { isGhost: false });
  assert.equal(readerMeta.emoji, '👻');
  assert.ok(readerMeta.badgeLabel.includes('👻'));

  const ghostMeta = getTierDisplayMeta('free_reader', { isGhost: true });
  assert.equal(ghostMeta.emoji, '👻');
  assert.ok(ghostMeta.badgeLabel.includes('👻'));
});

test('Stripe commerce service grants patron (🦢) & admin diagnostics strictly via server-managed roles/UIDs, rejecting email spoofing', async () => {
  const backend = createSharedMemoryDistributedAiUsageBackend();

  const service = createStripeCommerceService({
    distributedBackend: backend,
    env: {
      MIMI_FOUNDER_ADMIN_UIDS: 'uid_server_configured_curator',
    },
    tokenVerifier: async (rawAuth) => {
      if (rawAuth === 'Bearer claim_admin_token') {
        return {
          ok: true,
          caller: {
            authMode: 'server_id_token_verified',
            uid: 'uid_claim_admin',
            email: 'curator@example.com',
            emailVerified: true,
            issuer: 'https://securetoken.google.com/mimiyou',
            audience: 'mimiyou',
            issuedAtSec: 1,
            expiresAtSec: 9999999999,
            authTimeSec: 1,
            customClaims: { admin: true, role: 'admin' },
            rawToken: 'claim_admin_token',
          },
        };
      }
      if (rawAuth === 'Bearer env_uid_admin_token') {
        return {
          ok: true,
          caller: {
            authMode: 'server_id_token_verified',
            uid: 'uid_server_configured_curator',
            email: 'configured@example.com',
            emailVerified: true,
            issuer: 'https://securetoken.google.com/mimiyou',
            audience: 'mimiyou',
            issuedAtSec: 1,
            expiresAtSec: 9999999999,
            authTimeSec: 1,
            customClaims: { admin: false, role: null },
            rawToken: 'env_uid_admin_token',
          },
        };
      }
      if (rawAuth === 'Bearer legacy_email_only_token') {
        return {
          ok: true,
          caller: {
            authMode: 'server_id_token_verified',
            uid: 'uid_email_only_no_role',
            email: 'avaawittkop@gmail.com',
            emailVerified: true,
            issuer: 'https://securetoken.google.com/mimiyou',
            audience: 'mimiyou',
            issuedAtSec: 1,
            expiresAtSec: 9999999999,
            authTimeSec: 1,
            customClaims: { admin: false, role: null },
            rawToken: 'legacy_email_only_token',
          },
        };
      }
      return {
        ok: true,
        caller: {
          authMode: 'server_id_token_verified',
          uid: 'uid_regular_reader',
          email: 'reader@example.com',
          emailVerified: true,
          issuer: 'https://securetoken.google.com/mimiyou',
          audience: 'mimiyou',
          issuedAtSec: 1,
          expiresAtSec: 9999999999,
          authTimeSec: 1,
          customClaims: { admin: false, role: null },
          rawToken: 'regular',
        },
      };
    },
  });

  // 1. Server-verified custom claim admin gets highest tier (patron 🦢) + isAdmin=true + admin diagnostics
  const claimAdminSnap = await service.getAuthenticatedUserCommerceSnapshot('Bearer claim_admin_token');
  assert.equal(claimAdminSnap.isAdmin, true);
  assert.equal(claimAdminSnap.isPrivilegedCurator, true);
  assert.equal(claimAdminSnap.entitlement.activeTier, 'patron');
  assert.equal(claimAdminSnap.entitlement.sourceSubscriptionId, FOUNDER_PATRON_SOURCE_ID);
  assert.equal(claimAdminSnap.entitlement.rateLimitPerMinute, 120);
  assert.equal(claimAdminSnap.operationalState, 'entitlement_activated');
  assert.ok(claimAdminSnap.operationalHeadline.includes('🦢'));

  const claimAdminDiag = await service.inspectAdminStripeDiagnostics('Bearer claim_admin_token');
  assert.equal(claimAdminDiag.priceMappings.length, 7);

  // 2. Server-configured founder UID also gets patron 🦢 + isAdmin=true + admin diagnostics
  const envUidSnap = await service.getAuthenticatedUserCommerceSnapshot('Bearer env_uid_admin_token');
  assert.equal(envUidSnap.isAdmin, true);
  assert.equal(envUidSnap.isPrivilegedCurator, true);
  assert.equal(envUidSnap.entitlement.activeTier, 'patron');
  const envUidAiCtx = await service.resolveAiCallerContext({
    authorizationHeader: 'Bearer env_uid_admin_token',
  });
  assert.equal(envUidAiCtx.entitlement.activeTier, 'patron');
  const envUidDiag = await service.inspectAdminStripeDiagnostics('Bearer env_uid_admin_token');
  assert.equal(envUidDiag.priceMappings.length, 7);

  // 3. Hardcoded legacy email WITHOUT server-managed admin role stays free_reader 👻 and gets 403 on diagnostics
  const emailOnlySnap = await service.getAuthenticatedUserCommerceSnapshot('Bearer legacy_email_only_token');
  assert.equal(emailOnlySnap.isAdmin, false);
  assert.equal(emailOnlySnap.isPrivilegedCurator, false);
  assert.equal(emailOnlySnap.entitlement.activeTier, 'free_reader');
  await assert.rejects(
    () => service.inspectAdminStripeDiagnostics('Bearer legacy_email_only_token'),
    (err: any) => err?.httpStatus === 403 && err?.code === 'ADMIN_DIAGNOSTICS_FORBIDDEN'
  );

  // 4. Regular reader stays free_reader 👻
  const readerSnap = await service.getAuthenticatedUserCommerceSnapshot('Bearer regular');
  assert.equal(readerSnap.isAdmin, false);
  assert.equal(readerSnap.entitlement.activeTier, 'free_reader');
  assert.ok(readerSnap.operationalHeadline.includes('👻'));
});

test('Canonical username validation enforces length, characters, punctuation, and reserved words', () => {
  assert.equal(normalizeUsername('  @Ava_Wittkop  '), 'ava_wittkop');

  for (const good of ['subject_01', 'subject_11e2', 'alice_atelier', 'ava', 'm.v-09', 'a_b']) {
    const res = validateUsername(good);
    assert.equal(res.valid, true, `Expected "${good}" to be valid`);
  }

  assert.equal(validateUsername('ab').code, 'too_short');
  assert.equal(validateUsername('a'.repeat(USERNAME_MAX_LENGTH + 1)).code, 'too_long');
  assert.equal(USERNAME_MIN_LENGTH, 3);
  assert.equal(USERNAME_MAX_LENGTH, 30);

  assert.equal(validateUsername('1abc').code, 'invalid_start');
  assert.equal(validateUsername('_abc').code, 'invalid_start');
  assert.equal(validateUsername('abc_').code, 'invalid_end');
  assert.equal(validateUsername('abc.').code, 'invalid_end');
  assert.equal(validateUsername('bad handle').code, 'invalid_chars');
  assert.equal(validateUsername('bad$name').code, 'invalid_chars');
  assert.equal(validateUsername('bad..name').code, 'consecutive_punctuation');
  assert.equal(validateUsername('bad__name').code, 'consecutive_punctuation');
  assert.equal(validateUsername('bad._name').code, 'consecutive_punctuation');

  assert.equal(validateUsername('admin').code, 'reserved');
  assert.equal(validateUsername('mimi').code, 'reserved');
  assert.equal(validateUsername('mimi', { allowFounderReserved: true }).valid, true);

  assert.equal(validateUsername(coerceSafeFallbackUsername('!!!', '9f1a')).valid, true);
});

test('Firebase blueprint and firestore.rules stay strictly synchronized for username schema & server-managed admin guard', () => {
  const blueprint = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'firebase-blueprint.json'), 'utf8')
  );
  const rules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');

  assert.equal(blueprint.entities.UserProfile.properties.handle.minLength, USERNAME_MIN_LENGTH);
  assert.equal(blueprint.entities.UserProfile.properties.handle.maxLength, USERNAME_MAX_LENGTH);
  assert.equal(blueprint.entities.UserProfile.properties.handle.pattern, USERNAME_PATTERN_SOURCE);
  assert.ok(blueprint.entities.UsernameReservationRecord);
  assert.equal(
    blueprint.entities.UsernameReservationRecord.properties.handle.pattern,
    USERNAME_PATTERN_SOURCE
  );
  assert.ok(blueprint.firestore['/usernames/{handleKey}']);

  assert.ok(rules.includes(`handle.matches('${USERNAME_PATTERN_SOURCE}')`));
  assert.ok(rules.includes('function isFounderCurator()'));
  assert.ok(rules.includes('return isAdmin();'));
  assert.equal(
    rules.includes('avaawittkop@gmail.com'),
    false,
    'firestore.rules must never hardcode a founder email address'
  );
  assert.ok(rules.includes('match /usernames/{handleKey}'));
  assert.ok(rules.includes('allow create: if (isFounderCurator() || isAdmin())'));
  assert.ok(rules.includes('allow update: if (isFounderCurator() || isAdmin())'));
  assert.ok(rules.includes('allow delete: if (isFounderCurator() || isAdmin())'));
});

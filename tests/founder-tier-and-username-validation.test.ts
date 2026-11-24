import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  FOUNDER_CURATOR_EMAIL,
  TIER_EMOJIS,
  getTierDisplayMeta,
  isFounderCuratorEmail,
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

test('Founder curator verification enforces exact email and rejects unverified spoofing', () => {
  assert.equal(FOUNDER_CURATOR_EMAIL, 'avaawittkop@gmail.com');
  assert.equal(isFounderCuratorEmail('avaawittkop@gmail.com', true), true);
  assert.equal(isFounderCuratorEmail('  AvaAWittkop@Gmail.com ', true), true);
  assert.equal(isFounderCuratorEmail('avaawittkop@gmail.com', false), false);
  assert.equal(isFounderCuratorEmail('other@gmail.com', true), false);
  assert.equal(isFounderCuratorEmail('', true), false);
  assert.equal(isFounderCuratorEmail(null, true), false);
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

  const founderMeta = getTierDisplayMeta('free_reader', { isFounder: true });
  assert.equal(founderMeta.tier, 'patron');
  assert.equal(founderMeta.emoji, '🦢');
  assert.ok(founderMeta.badgeLabel.includes('🦢'));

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

  assert.equal(
    resolveEffectivePlanTier('free_reader', 'avaawittkop@gmail.com', true),
    'patron'
  );
  assert.equal(
    resolveEffectivePlanTier('free_reader', 'avaawittkop@gmail.com', false),
    'free_reader'
  );
  assert.equal(
    resolveEffectivePlanTier('free_reader', 'visitor@example.com', true),
    'free_reader'
  );
});

test('Stripe commerce service automatically grants highest-tier patron (🦢) discernment to verified avaawittkop@gmail.com', async () => {
  const backend = createSharedMemoryDistributedAiUsageBackend();

  const service = createStripeCommerceService({
    distributedBackend: backend,
    tokenVerifier: async (rawAuth) => {
      if (rawAuth === 'Bearer founder_verified') {
        return {
          ok: true,
          caller: {
            authMode: 'server_id_token_verified',
            uid: 'uid_founder_ava',
            email: 'avaawittkop@gmail.com',
            emailVerified: true,
            issuer: 'https://securetoken.google.com/mimiyou',
            audience: 'mimiyou',
            issuedAtSec: 1,
            expiresAtSec: 9999999999,
            authTimeSec: 1,
            customClaims: { admin: false, role: null },
            rawToken: 'founder_verified',
          },
        };
      }
      if (rawAuth === 'Bearer founder_unverified_spoof') {
        return {
          ok: true,
          caller: {
            authMode: 'server_id_token_verified',
            uid: 'uid_spoof',
            email: 'avaawittkop@gmail.com',
            emailVerified: false,
            issuer: 'https://securetoken.google.com/mimiyou',
            audience: 'mimiyou',
            issuedAtSec: 1,
            expiresAtSec: 9999999999,
            authTimeSec: 1,
            customClaims: { admin: false, role: null },
            rawToken: 'founder_unverified_spoof',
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

  // 1. Verified founder gets highest tier (patron 🦢) automatically
  const founderSnap = await service.getAuthenticatedUserCommerceSnapshot('Bearer founder_verified');
  assert.equal(founderSnap.entitlement.activeTier, 'patron');
  assert.equal(founderSnap.entitlement.sourceSubscriptionId, FOUNDER_PATRON_SOURCE_ID);
  assert.equal(founderSnap.entitlement.rateLimitPerMinute, 120);
  assert.equal(founderSnap.operationalState, 'entitlement_activated');
  assert.ok(founderSnap.operationalHeadline.includes('🦢'));

  // Founder AI caller context also receives patron tier
  const founderAiCtx = await service.resolveAiCallerContext({
    authorizationHeader: 'Bearer founder_verified',
  });
  assert.equal(founderAiCtx.entitlement.activeTier, 'patron');

  // 2. Unverified spoof email stays free_reader 👻
  const spoofSnap = await service.getAuthenticatedUserCommerceSnapshot(
    'Bearer founder_unverified_spoof'
  );
  assert.equal(spoofSnap.entitlement.activeTier, 'free_reader');
  assert.ok(spoofSnap.operationalHeadline.includes('👻'));

  // 3. Regular reader stays free_reader 👻
  const readerSnap = await service.getAuthenticatedUserCommerceSnapshot('Bearer regular');
  assert.equal(readerSnap.entitlement.activeTier, 'free_reader');
  assert.ok(readerSnap.operationalHeadline.includes('👻'));
});

test('Canonical username validation enforces length, characters, punctuation, and reserved words', () => {
  assert.equal(normalizeUsername('  @Ava_Wittkop  '), 'ava_wittkop');

  // Valid handles (including legacy defaults & realistic curator handles)
  for (const good of ['subject_01', 'subject_11e2', 'alice_atelier', 'ava', 'm.v-09', 'a_b']) {
    const res = validateUsername(good);
    assert.equal(res.valid, true, `Expected "${good}" to be valid`);
  }

  // Too short / too long
  assert.equal(validateUsername('ab').code, 'too_short');
  assert.equal(validateUsername('a'.repeat(USERNAME_MAX_LENGTH + 1)).code, 'too_long');
  assert.equal(USERNAME_MIN_LENGTH, 3);
  assert.equal(USERNAME_MAX_LENGTH, 30);

  // Start / end / charset / consecutive punctuation
  assert.equal(validateUsername('1abc').code, 'invalid_start');
  assert.equal(validateUsername('_abc').code, 'invalid_start');
  assert.equal(validateUsername('abc_').code, 'invalid_end');
  assert.equal(validateUsername('abc.').code, 'invalid_end');
  assert.equal(validateUsername('bad handle').code, 'invalid_chars');
  assert.equal(validateUsername('bad$name').code, 'invalid_chars');
  assert.equal(validateUsername('bad..name').code, 'consecutive_punctuation');
  assert.equal(validateUsername('bad__name').code, 'consecutive_punctuation');
  assert.equal(validateUsername('bad._name').code, 'consecutive_punctuation');

  // Reserved words blocked for normal users, allowed only with founder override
  assert.equal(validateUsername('admin').code, 'reserved');
  assert.equal(validateUsername('mimi').code, 'reserved');
  assert.equal(validateUsername('mimi', { allowFounderReserved: true }).valid, true);

  // Safe fallback coercion
  assert.equal(validateUsername(coerceSafeFallbackUsername('!!!', '9f1a')).valid, true);
});

test('Firebase blueprint and firestore.rules stay strictly synchronized for username schema & founder guard', () => {
  const blueprint = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'firebase-blueprint.json'), 'utf8')
  );
  const rules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');

  // Blueprint schema assertions
  assert.equal(blueprint.entities.UserProfile.properties.handle.minLength, USERNAME_MIN_LENGTH);
  assert.equal(blueprint.entities.UserProfile.properties.handle.maxLength, USERNAME_MAX_LENGTH);
  assert.equal(blueprint.entities.UserProfile.properties.handle.pattern, USERNAME_PATTERN_SOURCE);
  assert.ok(blueprint.entities.UsernameReservationRecord);
  assert.equal(
    blueprint.entities.UsernameReservationRecord.properties.handle.pattern,
    USERNAME_PATTERN_SOURCE
  );
  assert.ok(blueprint.firestore['/usernames/{handleKey}']);

  // Firestore rules assertions
  assert.ok(rules.includes(`handle.matches('${USERNAME_PATTERN_SOURCE}')`));
  assert.ok(rules.includes("function isFounderCurator()"));
  assert.ok(
    rules.includes("return isVerified() && request.auth.token.email == 'avaawittkop@gmail.com';")
  );
  assert.ok(rules.includes('match /usernames/{handleKey}'));
  assert.ok(rules.includes('allow create: if (isFounderCurator() || isAdmin())'));
  assert.ok(rules.includes('allow update: if (isFounderCurator() || isAdmin())'));
  assert.ok(rules.includes('allow delete: if (isFounderCurator() || isAdmin())'));
});

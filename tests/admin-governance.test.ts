import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  applyStageCurations,
  evaluateBackupReminder,
  getActiveGrantedTier,
  isTierGrantActive,
} from '../src/services/adminGovernance';
import { resolveEffectivePlanTier } from '../src/utils/founderAndTierDiscernment';
import type { CuratorTierGrantRecord, StageCurationRecord } from '../src/types';

describe('admin governance pure helpers', () => {
  it('activates only non-expired active tier grants and never downgrades paid or admin tiers', () => {
    const now = 1_750_000_000_000;
    const activeGrant: CuratorTierGrantRecord = {
      targetUid: 'u1',
      targetHandle: 'guest',
      tier: 'atelier',
      status: 'active',
      expiresAt: now + 60_000,
      reason: 'Press access',
      grantedByUid: 'admin1',
      grantedByHandle: 'Mimigawd',
      grantedAt: now - 10_000,
      updatedAt: now - 10_000,
    };
    assert.equal(isTierGrantActive(activeGrant, now), true);
    assert.equal(getActiveGrantedTier(activeGrant, now), 'atelier');
    assert.equal(resolveEffectivePlanTier('free_reader', { grantedTier: 'atelier' }), 'atelier');
    assert.equal(resolveEffectivePlanTier('patron', { grantedTier: 'corps' }), 'patron');
    assert.equal(resolveEffectivePlanTier('free_reader', { grantedTier: 'corps', isAdminCurator: true }), 'patron');

    const expiredGrant: CuratorTierGrantRecord = {
      ...activeGrant,
      expiresAt: now - 1,
    };
    assert.equal(isTierGrantActive(expiredGrant, now), false);
    assert.equal(getActiveGrantedTier(expiredGrant, now), null);

    const revokedGrant: CuratorTierGrantRecord = {
      ...activeGrant,
      status: 'revoked',
    };
    assert.equal(isTierGrantActive(revokedGrant, now), false);
  });

  it('orders spotlighted editions first and hides moderated editions from non-admins', () => {
    const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];
    const curations: Record<string, StageCurationRecord> = {
      c: {
        editionId: 'c',
        action: 'spotlight',
        curatorUid: 'admin1',
        curatorHandle: 'Mimigawd',
        updatedAt: 200,
      },
      b: {
        editionId: 'b',
        action: 'hidden',
        curatorUid: 'admin1',
        curatorHandle: 'Mimigawd',
        updatedAt: 150,
      },
      d: {
        editionId: 'd',
        action: 'spotlight',
        curatorUid: 'admin1',
        curatorHandle: 'Mimigawd',
        updatedAt: 300,
      },
    };

    const publicView = applyStageCurations(items, curations, false);
    assert.deepEqual(
      publicView.ordered.map((x) => x.id),
      ['d', 'c', 'a']
    );

    const adminView = applyStageCurations(items, curations, true);
    assert.deepEqual(
      adminView.ordered.map((x) => x.id),
      ['d', 'c', 'a', 'b']
    );
  });

  it('evaluates weekly backup reminder cadence accurately', () => {
    const now = 1_750_000_000_000;
    const day = 1000 * 60 * 60 * 24;
    assert.equal(evaluateBackupReminder(null, now).isDue, true);
    assert.equal(evaluateBackupReminder(now - 2 * day, now).isDue, false);
    assert.equal(evaluateBackupReminder(now - 7 * day, now).isDue, true);
  });

  it('keeps new governance collections in both firestore.rules and firebase-blueprint.json', () => {
    const rules = fs.readFileSync('firestore.rules', 'utf8');
    const blueprint = fs.readFileSync('firebase-blueprint.json', 'utf8');
    for (const col of ['stage_curations', 'curator_tier_grants', 'editorial_dispatches']) {
      assert.match(rules, new RegExp(`match /${col}/`));
      assert.match(blueprint, new RegExp(`"/${col}/`));
    }
    assert.doesNotMatch(rules, /avaawittkop@gmail\.com/i);
    assert.doesNotMatch(rules, /LyJ48MIFN9UT7YUpzB3TvPZYK7m1/);
    assert.match(rules, /allow list:\s*if isAdmin\(\) && resource\.data\.status in \['active', 'revoked'\];/);
    assert.match(rules, /allow list:\s*if resource\.data\.action in \['spotlight', 'hidden'\];/);
    assert.match(rules, /exists\(\/databases\/\$\(database\)\/documents\/admins\/\$\(request\.auth\.uid\)\)/);
  });
});

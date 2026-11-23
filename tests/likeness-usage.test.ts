import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_LIKENESS_USAGE_POLICY,
  normalizeLikenessUsagePolicy,
  describeLikenessUsageSummary,
  canActorUseSpecimenLikeness,
} from '../src/utils/likenessUsage';

test('normalizeLikenessUsagePolicy defaults to private_only with self generation enabled and profile avatar disabled', () => {
  const policy = normalizeLikenessUsagePolicy();
  assert.deepEqual(policy, DEFAULT_LIKENESS_USAGE_POLICY);
  assert.equal(policy.friendAccessMode, 'private_only');
  assert.equal(policy.allowProfileAvatar, false);
  assert.equal(policy.allowSelfGeneration, true);
  assert.doesNotMatch(describeLikenessUsageSummary(policy), /Profile Pic/i);
});

test('normalizeLikenessUsagePolicy deduplicates and normalizes @handles', () => {
  const policy = normalizeLikenessUsagePolicy({
    friendAccessMode: 'approved_friends',
    authorizedFriendHandles: ['@Margaux', 'margaux', '  @Sloane  ', ''],
  });
  assert.equal(policy.friendAccessMode, 'approved_friends');
  assert.deepEqual(policy.authorizedFriendHandles, ['margaux', 'sloane']);
  assert.match(describeLikenessUsageSummary(policy), /Friend Likeness \(Opt-In\)/);
});

test('canActorUseSpecimenLikeness enforces strict consent boundaries between owner, strangers, and approved friends', () => {
  const privatePolicy = normalizeLikenessUsagePolicy({
    allowSelfGeneration: true,
    friendAccessMode: 'private_only',
  });

  // Owner allowed
  assert.equal(
    canActorUseSpecimenLikeness({
      ownerId: 'uid_ava',
      actorUid: 'uid_ava',
      policy: privatePolicy,
    }).allowed,
    true
  );

  // Even a mutual friend is blocked when specimen is private_only
  assert.equal(
    canActorUseSpecimenLikeness({
      ownerId: 'uid_ava',
      actorUid: 'uid_friend',
      actorHandle: 'margaux',
      policy: privatePolicy,
      acceptedFriendIds: ['uid_friend'],
    }).allowed,
    false
  );

  const friendOptInPolicy = normalizeLikenessUsagePolicy({
    allowSelfGeneration: true,
    friendAccessMode: 'approved_friends',
    authorizedFriendHandles: ['margaux'],
  });

  // Stranger is blocked even under approved_friends
  assert.equal(
    canActorUseSpecimenLikeness({
      ownerId: 'uid_ava',
      actorUid: 'uid_stranger',
      actorHandle: 'margaux',
      policy: friendOptInPolicy,
      acceptedFriendIds: [],
    }).allowed,
    false
  );

  // Mutual friend not in handle allowlist is blocked
  assert.equal(
    canActorUseSpecimenLikeness({
      ownerId: 'uid_ava',
      actorUid: 'uid_other_friend',
      actorHandle: 'celine',
      policy: friendOptInPolicy,
      acceptedFriendIds: ['uid_other_friend'],
    }).allowed,
    false
  );

  // Mutual friend explicitly granted in allowlist is authorized
  assert.equal(
    canActorUseSpecimenLikeness({
      ownerId: 'uid_ava',
      actorUid: 'uid_friend',
      actorHandle: '@Margaux',
      policy: friendOptInPolicy,
      acceptedFriendIds: ['uid_friend'],
    }).allowed,
    true
  );
});

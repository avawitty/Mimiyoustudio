import {
  DollRecord,
  LikenessFriendAccessMode,
  LikenessUsagePolicy,
} from '../types';

export const DEFAULT_LIKENESS_USAGE_POLICY: LikenessUsagePolicy = {
  allowProfileAvatar: false,
  allowSelfGeneration: true,
  allowPublication: true,
  friendAccessMode: 'private_only',
  authorizedFriendHandles: [],
};

export function normalizeLikenessUsagePolicy(
  input?: Partial<LikenessUsagePolicy> | null
): LikenessUsagePolicy {
  const friendAccessMode: LikenessFriendAccessMode =
    input?.friendAccessMode === 'approved_friends' ? 'approved_friends' : 'private_only';

  const normalizedHandles = Array.isArray(input?.authorizedFriendHandles)
    ? Array.from(
        new Set(
          input.authorizedFriendHandles
            .map((h) => String(h || '').trim().replace(/^@+/, '').toLowerCase())
            .filter(Boolean)
        )
      )
    : [];

  return {
    allowProfileAvatar: input?.allowProfileAvatar ?? false,
    allowSelfGeneration: input?.allowSelfGeneration ?? true,
    allowPublication: input?.allowPublication ?? true,
    friendAccessMode,
    authorizedFriendHandles: normalizedHandles,
  };
}

export function extractDollLikenessUsagePolicy(
  doll?: DollRecord | null
): LikenessUsagePolicy {
  if (!doll) return { ...DEFAULT_LIKENESS_USAGE_POLICY };
  const fromCharacter = doll.characterMeta?.likenessUsage;
  const fromPassport = doll.passport?.usagePermissions;

  return normalizeLikenessUsagePolicy({
    allowProfileAvatar:
      fromCharacter?.allowProfileAvatar ?? fromPassport?.allowProfileAvatar ?? false,
    allowSelfGeneration:
      fromCharacter?.allowSelfGeneration ??
      fromPassport?.allowLikenessUse ??
      fromPassport?.allowImageGeneration ??
      true,
    allowPublication:
      fromCharacter?.allowPublication ?? fromPassport?.allowPublication ?? true,
    friendAccessMode:
      fromCharacter?.friendAccessMode ?? fromPassport?.friendAccessMode ?? 'private_only',
    authorizedFriendHandles:
      fromCharacter?.authorizedFriendHandles ?? fromPassport?.authorizedFriendHandles ?? [],
  });
}

export function describeLikenessUsageSummary(policy: LikenessUsagePolicy): string {
  const scopes: string[] = [];
  if (policy.allowSelfGeneration) scopes.push('Self Studio');
  if (policy.allowPublication) scopes.push('Zine Plates');
  const scopeText = scopes.length ? scopes.join(' · ') : 'Archive Reference Only';
  const sharingText =
    policy.friendAccessMode === 'approved_friends'
      ? 'Friend Likeness (Opt-In)'
      : 'Private Only';
  return `${scopeText} · ${sharingText}`;
}

/**
 * Pure permission evaluator for specimen likeness authorization.
 * Enforces:
 * 1. Owner always retains control over their own specimen when self-generation is enabled.
 * 2. External users can NEVER use a specimen unless friendAccessMode === 'approved_friends',
 *    a mutual friendship exists (`acceptedFriendIds` or `acceptedFriendHandles`), AND
 *    either no explicit handle allowlist is set or the actor's handle is explicitly granted.
 */
export function canActorUseSpecimenLikeness(params: {
  ownerId: string;
  actorUid: string;
  actorHandle?: string;
  policy: LikenessUsagePolicy;
  acceptedFriendIds?: string[];
  acceptedFriendHandles?: string[];
}): { allowed: boolean; reason: string } {
  const { ownerId, actorUid, policy } = params;
  const normalizedActorHandle = String(params.actorHandle || '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase();

  if (ownerId && actorUid && ownerId === actorUid) {
    if (!policy.allowSelfGeneration) {
      return {
        allowed: false,
        reason: 'Self likeness generation is paused on this specimen.',
      };
    }
    return { allowed: true, reason: 'Owner likeness anchor authorized.' };
  }

  if (policy.friendAccessMode !== 'approved_friends') {
    return {
      allowed: false,
      reason: 'Specimen likeness is set to Private Only.',
    };
  }

  const friendIds = new Set((params.acceptedFriendIds || []).filter(Boolean));
  const friendHandles = new Set(
    (params.acceptedFriendHandles || [])
      .map((h) => String(h || '').trim().replace(/^@+/, '').toLowerCase())
      .filter(Boolean)
  );

  const isMutualFriend =
    (Boolean(actorUid) && friendIds.has(actorUid)) ||
    (Boolean(normalizedActorHandle) && friendHandles.has(normalizedActorHandle));

  if (!isMutualFriend) {
    return {
      allowed: false,
      reason: 'Mutual friend connection is required before requesting likeness usage.',
    };
  }

  const allowlist = policy.authorizedFriendHandles || [];
  if (allowlist.length > 0 && !allowlist.includes(normalizedActorHandle)) {
    return {
      allowed: false,
      reason: 'This specimen is limited to specific authorized friend handles.',
    };
  }

  return {
    allowed: true,
    reason: 'Authorized via mutual friend likeness permission.',
  };
}

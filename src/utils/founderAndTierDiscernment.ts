import type { EntitlementTierId, UserCommerceSnapshot } from '../types/commerce';

export const TIER_EMOJIS = {
  highest: '🦢',
  atelier: '👻',
  corps: '🕷️',
  entry: '👻',
} as const;

export function normalizeAuthEmail(email?: string | null): string {
  return String(email || '').trim().toLowerCase();
}

/**
 * Returns true only when the server-verified commerce snapshot confirms an
 * administrator or privileged curator role (backed by server custom claims,
 * Firestore `/admins/{uid}`, or server-configured admin UIDs — never client emails).
 */
export function isPrivilegedCuratorSnapshot(
  snapshot?: Pick<UserCommerceSnapshot, 'isAdmin' | 'isPrivilegedCurator'> | null
): boolean {
  return Boolean(snapshot?.isAdmin || snapshot?.isPrivilegedCurator);
}

const TIER_RANK: Record<EntitlementTierId, number> = {
  free_reader: 0,
  corps: 1,
  atelier: 2,
  patron: 3,
};

/**
 * Resolves the effective plan tier for a user from server-verified entitlement,
 * active complimentary curator tier grants, and role flags. Client email strings
 * are never granted privileges.
 */
export function resolveEffectivePlanTier(
  baseTier: EntitlementTierId,
  options?: {
    isAdminCurator?: boolean;
    isPrivilegedCurator?: boolean;
    grantedTier?: 'corps' | 'atelier' | 'patron' | null;
  }
): EntitlementTierId {
  if (options?.isAdminCurator || options?.isPrivilegedCurator) {
    return 'patron';
  }
  if (
    options?.grantedTier &&
    TIER_RANK[options.grantedTier] > TIER_RANK[baseTier]
  ) {
    return options.grantedTier;
  }
  return baseTier;
}

export interface TierDisplayMeta {
  tier: EntitlementTierId;
  emoji: string;
  badgeLabel: string;
  shortLabel: string;
  tierName: string;
  isHighestTier: boolean;
  isEntryTier: boolean;
  isPrivilegedCurator: boolean;
}

export function getTierDisplayMeta(
  tier: EntitlementTierId,
  options?: {
    isGhost?: boolean;
    isPrivilegedCurator?: boolean;
  }
): TierDisplayMeta {
  const isPrivilegedCurator = Boolean(options?.isPrivilegedCurator);
  const effectiveTier: EntitlementTierId = isPrivilegedCurator ? 'patron' : tier;

  if (effectiveTier === 'patron') {
    return {
      tier: 'patron',
      emoji: TIER_EMOJIS.highest,
      badgeLabel: isPrivilegedCurator ? 'PATRON SWAN · CURATOR 🦢' : 'PATRON TIER 🦢',
      shortLabel: isPrivilegedCurator ? 'Proscenium Patron · Curator 🦢' : 'Proscenium Patron 🦢',
      tierName: 'Proscenium Patron & House 🦢',
      isHighestTier: true,
      isEntryTier: false,
      isPrivilegedCurator,
    };
  }

  if (effectiveTier === 'atelier') {
    return {
      tier: 'atelier',
      emoji: TIER_EMOJIS.atelier,
      badgeLabel: 'ATELIER TIER 👻',
      shortLabel: 'Atelier Member 👻',
      tierName: 'Atelier Membership 👻',
      isHighestTier: false,
      isEntryTier: false,
      isPrivilegedCurator: false,
    };
  }

  if (effectiveTier === 'corps') {
    return {
      tier: 'corps',
      emoji: TIER_EMOJIS.corps,
      badgeLabel: 'THE CORPS 🕷️',
      shortLabel: 'The Corps 🕷️',
      tierName: 'The Corps 🕷️',
      isHighestTier: false,
      isEntryTier: false,
      isPrivilegedCurator: false,
    };
  }

  const isGhost = Boolean(options?.isGhost);
  return {
    tier: 'free_reader',
    emoji: TIER_EMOJIS.entry,
    badgeLabel: isGhost ? 'GHOST ENTRY 👻' : 'READER TIER 👻',
    shortLabel: isGhost ? 'Ghost Entry · Local Atelier 👻' : 'Reader & Local Atelier 👻',
    tierName: 'Reader & Local Atelier 👻',
    isHighestTier: false,
    isEntryTier: true,
    isPrivilegedCurator: false,
  };
}

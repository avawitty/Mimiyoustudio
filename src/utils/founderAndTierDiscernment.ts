import type { EntitlementTierId } from '../types/commerce';

/**
 * Verified Founder / Chief Curator email granted:
 * 1. Exclusive write access to Foundational Folio overrides (UI + Firestore Rules)
 * 2. Automatic highest-tier ('patron' / Swan 🦢) plan discernment & entitlements
 */
export const FOUNDER_CURATOR_EMAIL = 'avaawittkop@gmail.com';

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
 * Strict founder curator verification.
 * Whenever `emailVerified` is provided, requires `emailVerified === true` to prevent
 * unverified-email spoofing.
 */
export function isFounderCuratorEmail(
  email?: string | null,
  emailVerified?: boolean | null
): boolean {
  if (emailVerified === false) return false;
  return normalizeAuthEmail(email) === FOUNDER_CURATOR_EMAIL;
}

/**
 * Resolves the effective plan tier for a user, granting automatic highest-tier ('patron')
 * discernment to the verified Founder Curator account.
 */
export function resolveEffectivePlanTier(
  baseTier: EntitlementTierId,
  email?: string | null,
  emailVerified?: boolean | null
): EntitlementTierId {
  if (isFounderCuratorEmail(email, emailVerified)) {
    return 'patron';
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
  isFounderGrant: boolean;
}

export function getTierDisplayMeta(
  tier: EntitlementTierId,
  options?: {
    isGhost?: boolean;
    isFounder?: boolean;
  }
): TierDisplayMeta {
  const isFounderGrant = Boolean(options?.isFounder);
  const effectiveTier: EntitlementTierId = isFounderGrant ? 'patron' : tier;

  if (effectiveTier === 'patron') {
    return {
      tier: 'patron',
      emoji: TIER_EMOJIS.highest,
      badgeLabel: isFounderGrant ? 'PATRON SWAN · FOUNDER 🦢' : 'PATRON TIER 🦢',
      shortLabel: isFounderGrant ? 'Proscenium Patron · Founder 🦢' : 'Proscenium Patron 🦢',
      tierName: 'Proscenium Patron & House 🦢',
      isHighestTier: true,
      isEntryTier: false,
      isFounderGrant,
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
      isFounderGrant: false,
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
      isFounderGrant: false,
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
    isFounderGrant: false,
  };
}

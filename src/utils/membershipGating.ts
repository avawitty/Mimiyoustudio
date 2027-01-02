import type { EntitlementTierId } from '../types/commerce';
import type { PatronagePlanId } from '../data/patronageData';

export interface MembershipReviewContext {
  source: 'save_plate_to_issue' | 'edit_republish_plate' | 'onboarding_hook';
  kicker: string;
  headline: string;
  description: string;
  previewImageUrl?: string;
  previewCaption?: string;
  recommendedPlanId: PatronagePlanId;
  primaryCtaLabel?: string;
  dismissLabel?: string;
}

export interface PassportIssueAccessInput {
  activeTier?: EntitlementTierId | null;
  isAdminCurator?: boolean;
  isPrivilegedCurator?: boolean;
  byokActive?: boolean;
}

/**
 * Determines whether the user can save redone Omni Loop Doll Passport plates
 * into a personal editable issue and republish under their own handle.
 *
 * Acquisition-friendly policy:
 * - Free readers can set up their Doll Passport, render Omni Loop hook plates,
 *   download them, and collect them privately.
 * - Unlocking The Corps ($5/mo), Atelier ($14/mo), Patron ($38/mo), staff access,
 *   or a self-funded BYOK key unlocks saving plates into editable issues &
 *   republishing under the user's own handle.
 */
export function canSaveAndRepublishPassportPlate(input: PassportIssueAccessInput): boolean {
  if (input.isAdminCurator || input.isPrivilegedCurator || input.byokActive) {
    return true;
  }
  return (
    input.activeTier === 'corps' ||
    input.activeTier === 'atelier' ||
    input.activeTier === 'patron'
  );
}

/**
 * Builds the contextual Membership Review payload shown at the exact moment a free
 * user tries to keep or republish a Doll Passport plate they just created.
 */
export function buildPassportSaveMembershipContext(params: {
  action: 'save_plate_to_issue' | 'edit_republish_plate' | 'onboarding_hook';
  plateTitle?: string;
  handle?: string;
  previewImageUrl?: string;
}): MembershipReviewContext {
  const cleanHandle = (params.handle || 'your-handle').replace(/^@+/, '').trim() || 'your-handle';
  const cleanPlate = (params.plateTitle || 'Omni Loop Plate').trim();
  const isRepublish = params.action === 'edit_republish_plate';

  return {
    source: params.action,
    kicker: isRepublish ? 'Republish Under Your Likeness' : 'Keep What You Just Made',
    headline: isRepublish
      ? `Edit and republish this plate under @${cleanHandle}`
      : `Save “${cleanPlate}” to your own issue`,
    description: isRepublish
      ? `Your private collectible stays safe in your Doll Passport. Join The Corps ($5/mo) to fork this edition, edit plates in Studio, and republish under @${cleanHandle} with full attribution—or upgrade to Atelier ($14/mo) for Deep Research and custom Darkroom recipes.`
      : `You already created a private collectible in your Doll Passport. Join The Corps ($5/mo) to bind this plate into an editable issue you can customize and republish under @${cleanHandle}—no cold commitment, cancel anytime.`,
    previewImageUrl: params.previewImageUrl,
    previewCaption: cleanPlate,
    recommendedPlanId: 'corps',
    dismissLabel: 'Keep collectible privately & browse free',
  };
}

/**
 * Dispatches the global patronage modal event with optional contextual framing
 * so the upgrade modal opens tailored to the exact plate the user just made.
 */
export function openContextualMembershipReview(
  context: MembershipReviewContext,
  tab: 'plans' | 'compare' | 'mimi-key' | 'byok' = 'plans'
): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent('mimi:open-patronage', {
      detail: { tab, context },
    })
  );
}

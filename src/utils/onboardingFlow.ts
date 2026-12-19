export type OnboardingStep = 'auth';

export const ONBOARDING_STEP_ORDER: readonly OnboardingStep[] = ['auth'] as const;

export const ONBOARDING_STEP_INDEX: Record<OnboardingStep, number> = {
  auth: 1,
};

export interface PostAuthRouteInput {
  authAction: 'google' | 'email_login' | 'email_signup' | 'ghost';
  hasExistingCloudProfile?: boolean;
  cloudRevision?: number;
  firebaseCreationTime?: string | null;
  firebaseLastSignInTime?: string | null;
  nowMs?: number;
}

/**
 * Sign-on modal is strictly an authentication entryway (Google, Email, or Ghost Mode).
 * Doll Passport setup lives in the Doll Chamber, and Refraction Bias lives in Profile.
 */
export function resolvePostAuthOnboardingAction(
  _input: PostAuthRouteInput
): 'close_returning' {
  return 'close_returning';
}

export function resolveInitialOnboardingStep(_isSignedInAccount: boolean): OnboardingStep {
  return 'auth';
}

export type OnboardingStep = 'auth' | 'identity' | 'calibration' | 'taste';

export const ONBOARDING_STEP_ORDER: readonly OnboardingStep[] = [
  'auth',
  'identity',
  'calibration',
  'taste',
] as const;

export const ONBOARDING_STEP_INDEX: Record<OnboardingStep, number> = {
  auth: 1,
  identity: 2,
  calibration: 3,
  taste: 4,
};

export interface PostAuthRouteInput {
  authAction: 'google' | 'email_login' | 'email_signup' | 'ghost';
  hasExistingCloudProfile: boolean;
  cloudRevision?: number;
  firebaseCreationTime?: string | null;
  firebaseLastSignInTime?: string | null;
  nowMs?: number;
}

/**
 * Determines whether a user who just completed Step 01 (Sign In & Access)
 * should enter the app immediately (returning user who already onboarded)
 * or continue to Step 02 (Doll Passport / Editorial Identity & Refraction Bias).
 */
export function resolvePostAuthOnboardingAction(
  input: PostAuthRouteInput
): 'close_returning' | 'continue_setup' {
  if (input.authAction === 'email_login') {
    // Explicit existing-account email sign-in always acts as a direct entryway
    return 'close_returning';
  }
  if (input.authAction === 'email_signup' || input.authAction === 'ghost') {
    return 'continue_setup';
  }

  // Google Sign-In can be either a returning account or a brand-new account
  if (input.hasExistingCloudProfile && (input.cloudRevision ?? 0) > 1) {
    return 'close_returning';
  }

  const now = input.nowMs ?? Date.now();
  const creationMs = input.firebaseCreationTime ? Date.parse(input.firebaseCreationTime) : NaN;
  const lastSignInMs = input.firebaseLastSignInTime ? Date.parse(input.firebaseLastSignInTime) : NaN;

  const isBrandNewFirebaseUser =
    Number.isFinite(creationMs) &&
    Number.isFinite(lastSignInMs) &&
    Math.abs(lastSignInMs - creationMs) < 5_000 &&
    now - creationMs < 60_000;

  if (!isBrandNewFirebaseUser && (input.hasExistingCloudProfile || Number.isFinite(creationMs))) {
    return 'close_returning';
  }

  return 'continue_setup';
}

export function resolveInitialOnboardingStep(isSignedInAccount: boolean): OnboardingStep {
  return isSignedInAccount ? 'identity' : 'auth';
}

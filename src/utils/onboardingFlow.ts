export type OnboardingStep = 'auth' | 'passport_setup' | 'omni_hook';

export const ONBOARDING_STEP_ORDER: readonly OnboardingStep[] = [
  'auth',
  'passport_setup',
  'omni_hook',
] as const;

export const ONBOARDING_STEP_INDEX: Record<OnboardingStep, number> = {
  auth: 1,
  passport_setup: 2,
  omni_hook: 3,
};

export interface PostAuthRouteInput {
  authAction: 'google' | 'email_login' | 'email_signup' | 'ghost';
  hasExistingDollPortrait?: boolean;
  isNewAccount?: boolean;
  hasExistingCloudProfile?: boolean;
  cloudRevision?: number;
  firebaseCreationTime?: string | null;
  firebaseLastSignInTime?: string | null;
  nowMs?: number;
}

/**
 * Checks whether Firebase Auth timestamps indicate a freshly created account
 * (within the last 2 minutes of first sign-in).
 */
export function isRecentlyCreatedAccount(
  creationTime?: string | null,
  lastSignInTime?: string | null
): boolean {
  if (!creationTime || !lastSignInTime) return false;
  const createdMs = Date.parse(creationTime);
  const lastSignInMs = Date.parse(lastSignInTime);
  if (!Number.isFinite(createdMs) || !Number.isFinite(lastSignInMs)) return false;
  return Math.abs(lastSignInMs - createdMs) <= 120_000;
}

/**
 * Routes new sign-ups straight into the 60-second Doll Passport Setup -> Omni Loop Hook
 * workflow without dropping them into the full editor or a cold pricing screen.
 * Returning users who already have a Doll Passport portrait close straight to the app.
 */
export function resolvePostAuthOnboardingAction(
  input: PostAuthRouteInput
): 'close_returning' | 'start_passport_setup' {
  if (input.authAction === 'ghost' || input.authAction === 'email_login') {
    return 'close_returning';
  }
  if (input.authAction === 'email_signup') {
    return 'start_passport_setup';
  }
  // Google sign-in: launch lightweight onboarding only for newly created accounts
  // or accounts that have not added a Doll Passport portrait yet.
  if (input.authAction === 'google') {
    const looksNew =
      Boolean(input.isNewAccount) ||
      isRecentlyCreatedAccount(input.firebaseCreationTime, input.firebaseLastSignInTime);
    if (looksNew || input.hasExistingDollPortrait === false) {
      return 'start_passport_setup';
    }
  }
  return 'close_returning';
}

export function resolveInitialOnboardingStep(_isSignedInAccount: boolean): OnboardingStep {
  return 'auth';
}

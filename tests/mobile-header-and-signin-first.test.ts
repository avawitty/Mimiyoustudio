import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ONBOARDING_STEP_INDEX,
  ONBOARDING_STEP_ORDER,
  resolveInitialOnboardingStep,
  resolvePostAuthOnboardingAction,
} from '../src/utils/onboardingFlow';

test('onboarding flow is streamlined to authentication-only entry without Doll Suite wizard steps', () => {
  assert.deepEqual(ONBOARDING_STEP_ORDER, ['auth']);
  assert.equal(ONBOARDING_STEP_INDEX.auth, 1);
  assert.equal(resolveInitialOnboardingStep(false), 'auth');
  assert.equal(resolveInitialOnboardingStep(true), 'auth');
});

test('Google, Email, Sign Up, and Ghost sign-in actions close modal directly into the app', () => {
  for (const authAction of ['email_login', 'email_signup', 'google', 'ghost'] as const) {
    assert.equal(
      resolvePostAuthOnboardingAction({ authAction }),
      'close_returning'
    );
  }
});

test('FolioHeader keeps unified mobile person icon that opens sign-in when logged out and profile when logged in', () => {
  const headerSource = fs.readFileSync(
    path.join(process.cwd(), 'src/components/FolioHeader.tsx'),
    'utf8'
  );

  assert.equal(headerSource.includes('data-testid="mobile-header-signin-btn"'), false);
  assert.equal(headerSource.includes('data-testid="mobile-header-identity-vault-btn"'), true);
  assert.match(
    headerSource,
    /if\s*\(isGhostEntry\)\s*\{\s*onOpenOnboarding\(\);\s*\}\s*else\s*\{\s*onResetAppState\(\);\s*onSelectView\('profile'\);\s*\}/
  );
  assert.match(
    headerSource,
    /aria-label=\{isGhostEntry \? 'Sign in or create account' : 'Open Identity Vault'\}/
  );
});

test('OnboardingModal opens only Email/Google/Ghost sign-in without Doll Suite or Calibration steps', () => {
  const modalSource = fs.readFileSync(
    path.join(process.cwd(), 'src/components/OnboardingModal.tsx'),
    'utf8'
  );

  assert.ok(modalSource.includes('onboarding-google-signin-btn'));
  assert.ok(modalSource.includes('onboarding-email-submit-btn'));
  assert.ok(modalSource.includes('onboarding-ghost-mode-btn'));
  assert.equal(modalSource.includes('BioFragmentMergeModal'), false);
  assert.equal(modalSource.includes('02. Editorial Identity'), false);
  assert.equal(modalSource.includes('03. Refraction Bias'), false);
  assert.equal(modalSource.includes('04. Aesthetic Signifiers'), false);
});

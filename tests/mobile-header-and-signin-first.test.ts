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

test('onboarding places Sign In (auth) before Doll Passport / Editorial Identity and Refraction Bias', () => {
  assert.deepEqual(ONBOARDING_STEP_ORDER, ['auth', 'identity', 'calibration', 'taste']);
  assert.equal(ONBOARDING_STEP_INDEX.auth, 1);
  assert.equal(ONBOARDING_STEP_INDEX.identity, 2);
  assert.equal(ONBOARDING_STEP_INDEX.calibration, 3);
  assert.equal(ONBOARDING_STEP_INDEX.taste, 4);
  assert.equal(resolveInitialOnboardingStep(false), 'auth');
  assert.equal(resolveInitialOnboardingStep(true), 'identity');
});

test('returning Google and Email users sign straight in without re-running Doll Passport or Refraction Bias', () => {
  assert.equal(
    resolvePostAuthOnboardingAction({
      authAction: 'email_login',
      hasExistingCloudProfile: false,
    }),
    'close_returning'
  );

  assert.equal(
    resolvePostAuthOnboardingAction({
      authAction: 'google',
      hasExistingCloudProfile: true,
      cloudRevision: 3,
      firebaseCreationTime: '2026-01-10T10:00:00.000Z',
      firebaseLastSignInTime: '2026-12-18T14:00:00.000Z',
      nowMs: Date.parse('2026-12-18T14:00:05.000Z'),
    }),
    'close_returning'
  );

  // Brand-new Google user continues to Doll Passport & Refraction Bias setup
  assert.equal(
    resolvePostAuthOnboardingAction({
      authAction: 'google',
      hasExistingCloudProfile: false,
      cloudRevision: 0,
      firebaseCreationTime: '2026-12-18T14:00:00.000Z',
      firebaseLastSignInTime: '2026-12-18T14:00:01.000Z',
      nowMs: Date.parse('2026-12-18T14:00:03.000Z'),
    }),
    'continue_setup'
  );

  // New Email signup and Ghost Mode continue to setup
  assert.equal(
    resolvePostAuthOnboardingAction({
      authAction: 'email_signup',
      hasExistingCloudProfile: false,
    }),
    'continue_setup'
  );
  assert.equal(
    resolvePostAuthOnboardingAction({
      authAction: 'ghost',
      hasExistingCloudProfile: false,
    }),
    'continue_setup'
  );
});

test('FolioHeader cleans up mobile header with unified person icon that opens login when logged out and profile when logged in', () => {
  const headerSource = fs.readFileSync(
    path.join(process.cwd(), 'src/components/FolioHeader.tsx'),
    'utf8'
  );

  // Separate mobile "Sign In" pill removed so mobile header stays uncluttered
  assert.equal(headerSource.includes('data-testid="mobile-header-signin-btn"'), false);

  // Unified mobile person button exists and branches on isGhostEntry -> onOpenOnboarding vs profile
  assert.equal(headerSource.includes('data-testid="mobile-header-identity-vault-btn"'), true);
  assert.match(
    headerSource,
    /if\s*\(isGhostEntry\)\s*\{\s*onOpenOnboarding\(\);\s*\}\s*else\s*\{\s*onResetAppState\(\);\s*onSelectView\('profile'\);\s*\}/
  );
  assert.match(headerSource, /aria-label=\{isGhostEntry \? 'Sign in or create account' : 'Open Identity Vault'\}/);
});

test('OnboardingModal renders Sign In step before Editorial Identity and Refraction Bias', () => {
  const modalSource = fs.readFileSync(
    path.join(process.cwd(), 'src/components/OnboardingModal.tsx'),
    'utf8'
  );

  const authPos = modalSource.indexOf('01. Sign In &amp; Entry');
  const identityPos = modalSource.indexOf('02. Editorial Identity');
  const calibrationPos = modalSource.indexOf('03. Refraction Bias');
  const tastePos = modalSource.indexOf('04. Aesthetic Signifiers');

  assert.ok(authPos > 0, 'Sign In step must exist');
  assert.ok(identityPos > authPos, 'Editorial Identity / Doll Passport must come after Sign In');
  assert.ok(calibrationPos > identityPos, 'Refraction Bias must come after Editorial Identity');
  assert.ok(tastePos > calibrationPos, 'Aesthetic Signifiers must be the final step');
});

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { formatFirebaseAuthError } from '../src/services/firebase';

test('formatFirebaseAuthError translates Firebase auth error codes into clear user guidance', () => {
  assert.match(
    formatFirebaseAuthError({ code: 'auth/operation-not-allowed' }),
    /Firebase Console/i
  );
  assert.match(
    formatFirebaseAuthError({ code: 'auth/invalid-credential' }),
    /Email or password is incorrect/i
  );
  assert.match(
    formatFirebaseAuthError({ code: 'auth/requires-recent-login' }),
    /current password|sign in again/i
  );
  assert.match(
    formatFirebaseAuthError({ code: 'auth/weak-password' }),
    /at least 8 characters/i
  );
  assert.match(
    formatFirebaseAuthError({ code: 'auth/email-already-in-use' }),
    /already exists/i
  );
});

test('IdentityShareModal removes hardcoded status claims and elevates Identity Vault & Sign-In access', () => {
  const modalSource = fs.readFileSync(
    path.join(process.cwd(), 'src/components/IdentityShareModal.tsx'),
    'utf8'
  );
  assert.equal(modalSource.includes('Unrestricted chamber accession across all 10 rooms'), false);
  assert.equal(modalSource.includes('PROPOSED EVENTUAL CANONICAL DOMAIN'), false);
  assert.equal(modalSource.includes('Open Identity Vault (Chamber 10)'), false);
  assert.equal(modalSource.includes('Open Identity Vault'), true);
  assert.equal(modalSource.includes('Sign In / Reset Password'), true);
});

test('FolioHeader provides direct Identity Vault access in both the top bar and Voice Engine card', () => {
  const headerSource = fs.readFileSync(
    path.join(process.cwd(), 'src/components/FolioHeader.tsx'),
    'utf8'
  );
  assert.equal(headerSource.includes('data-testid="header-identity-vault-btn"'), true);
  assert.equal(headerSource.includes('data-testid="mobile-header-identity-vault-btn"'), true);
  assert.equal(headerSource.includes('data-testid="drawer-identity-vault-btn"'), true);
  assert.equal(headerSource.includes("onSelectView('profile')"), true);
});

test('UserProfileView uses real archive counts, removes fabricated Scorpio fallback, and embeds AccountAccessPanel', () => {
  const vaultSource = fs.readFileSync(
    path.join(process.cwd(), 'src/components/UserProfileView.tsx'),
    'utf8'
  );
  assert.equal(vaultSource.includes("celestial?.sunSign || 'Scorpio'"), false);
  assert.equal(vaultSource.includes('totalZinesCount: 8'), false);
  assert.equal(vaultSource.includes('totalPocketItemsCount: 16'), false);
  assert.equal(vaultSource.includes('<AccountAccessPanel'), true);
});

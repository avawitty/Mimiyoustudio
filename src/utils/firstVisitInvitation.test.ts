import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldShowFirstVisitInvitation } from './firstVisitInvitation';

test('shouldShowFirstVisitInvitation opens cleanly for a first-time guest visitor on Studio root', () => {
  assert.equal(
    shouldShowFirstVisitInvitation({
      pathname: '/',
      search: '',
      hash: '',
      viewMode: 'studio',
      uid: 'ghost_abc123',
      alreadySeen: false,
      hasAuthoredZines: false,
      isOnboardingOpen: false,
      isSentinelOpen: false,
      hasRevealedZine: false,
    }),
    true
  );
});

test('shouldShowFirstVisitInvitation suppresses when ?autostart=1 or ?embed=true is set', () => {
  assert.equal(
    shouldShowFirstVisitInvitation({
      pathname: '/',
      search: '?autostart=1',
      viewMode: 'studio',
      uid: 'ghost_abc123',
    }),
    false
  );
  assert.equal(
    shouldShowFirstVisitInvitation({
      pathname: '/',
      search: '?embed=true',
      viewMode: 'studio',
      uid: 'ghost_abc123',
    }),
    false
  );
});

test('shouldShowFirstVisitInvitation suppresses on public publication, embed, colophon, and field-guide routes', () => {
  for (const path of ['/z/quiet-luxury', '/s/token123', '/embed/edit/foo', '/colophon', '/field-guide', '/proscenium']) {
    assert.equal(
      shouldShowFirstVisitInvitation({
        pathname: path,
        viewMode: 'studio',
        uid: 'ghost_abc123',
      }),
      false,
      `Expected suppression on ${path}`
    );
  }
  assert.equal(
    shouldShowFirstVisitInvitation({
      pathname: '/',
      hash: '#zine/issue-01',
      viewMode: 'studio',
      uid: 'ghost_abc123',
    }),
    false
  );
});

test('shouldShowFirstVisitInvitation suppresses for returning visitors, authored works, non-ghost accounts, or calibration open', () => {
  assert.equal(
    shouldShowFirstVisitInvitation({
      pathname: '/',
      viewMode: 'studio',
      uid: 'ghost_abc123',
      alreadySeen: true,
    }),
    false
  );
  assert.equal(
    shouldShowFirstVisitInvitation({
      pathname: '/',
      viewMode: 'studio',
      uid: 'ghost_abc123',
      hasAuthoredZines: true,
    }),
    false
  );
  assert.equal(
    shouldShowFirstVisitInvitation({
      pathname: '/',
      viewMode: 'studio',
      uid: 'firebase_uid_9912',
    }),
    false
  );
  assert.equal(
    shouldShowFirstVisitInvitation({
      pathname: '/',
      viewMode: 'studio',
      uid: 'ghost_abc123',
      isOnboardingOpen: true,
    }),
    false
  );
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { auth } from './firebase';
import { publishConfirmedEdition } from './publicationClient';
import type { ZineMetadata } from '../types';

test('account switching during bearer acquisition cannot revoke the previous account from the next account UI', async () => {
  const originalUser = auth.currentUser;
  const originalReady = auth.authStateReady;
  const originalFetch = globalThis.fetch;
  let networkRequests = 0;
  try {
    auth.authStateReady = async () => {};
    Object.defineProperty(auth, 'currentUser', { configurable: true, writable: true, value: {
      uid: 'owner_A', isAnonymous: false,
      getIdToken: async () => {
        Object.defineProperty(auth, 'currentUser', { configurable: true, writable: true, value: { uid: 'owner_B', isAnonymous: false } });
        return 'fixture-token-never-dispatched';
      },
    } });
    globalThis.fetch = async () => { networkRequests++; throw new Error('No publication request should be dispatched'); };
    await assert.rejects(publishConfirmedEdition({ id: 'shared_issue_id', userId: 'owner_A' } as ZineMetadata, 'private'), /account changed/);
    assert.equal(networkRequests, 0);
  } finally {
    Object.defineProperty(auth, 'currentUser', { configurable: true, writable: true, value: originalUser });
    auth.authStateReady = originalReady;
    globalThis.fetch = originalFetch;
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { createFirestoreDistributedAiUsageBackend } from './distributedAiUsageStore';

test('Firestore trusted adapter preserves canonical owner collection path segments on transaction reads', async () => {
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } });
  const urls: string[] = [];
  const backend = createFirestoreDistributedAiUsageBackend({ credentials: { project_id: 'mimiyou', client_email: 'fixture@mimiyou.iam.gserviceaccount.com', private_key: privateKey },
    fetchImpl: async input => {
      const url = String(input); urls.push(url);
      if (url.endsWith('/token')) return new Response(JSON.stringify({ access_token: 'fixture-access', expires_in: 3600 }));
      if (url.endsWith(':beginTransaction')) return new Response(JSON.stringify({ transaction: 'fixture-tx' }));
      if (url.endsWith(':rollback')) return new Response('{}');
      return new Response('{}', { status: 404 });
    } });
  await backend.runTransaction(tx => tx.get('users/alice/records/issues/items', 'issue_1'));
  assert.ok(urls.some(url => url.includes('/documents/users/alice/records/issues/items/issue_1?transaction=')));
  assert.ok(!urls.some(url => url.includes('users%2F')));
});

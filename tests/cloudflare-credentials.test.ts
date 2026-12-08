import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveCloudflareCredentials } from '../src/server/cloudflareCredentials';

// Deliberately fake fixture strings, never deployment credentials.
test('Cloudflare resolves existing deployment aliases and trims whitespace', () => {
  assert.deepEqual(resolveCloudflareCredentials({
    Cloudflare_Account_ID: ' fixture-account ',
    Workers_Ai_API: ' fixture-token ',
  }), { accountId: 'fixture-account', apiToken: 'fixture-token' });
});

test('Canonical Cloudflare names take precedence over aliases', () => {
  assert.deepEqual(resolveCloudflareCredentials({
    CLOUDFLARE_ACCOUNT_ID: ' canonical-account ',
    CLOUDFLARE_API_TOKEN: ' canonical-token ',
    Cloudflare_Account_ID: 'alias-account',
    Workers_Ai_API: 'alias-token',
  }), { accountId: 'canonical-account', apiToken: 'canonical-token' });
});

test('Blank canonical fields fall back individually to deployment aliases', () => {
  assert.deepEqual(resolveCloudflareCredentials({
    CLOUDFLARE_ACCOUNT_ID: ' ',
    CLOUDFLARE_API_TOKEN: ' canonical-token ',
    Cloudflare_Account_ID: ' alias-account ',
    Workers_Ai_API: 'alias-token',
  }), { accountId: 'alias-account', apiToken: 'canonical-token' });
});

test('Cloudflare remains disabled without both nonblank credential fields', () => {
  for (const env of [{}, { CLOUDFLARE_ACCOUNT_ID: 'account' },
    { Workers_Ai_API: 'token' }, { Cloudflare_Account_ID: ' ', Workers_Ai_API: 'token' }]) {
    assert.equal(resolveCloudflareCredentials(env), null);
  }
});

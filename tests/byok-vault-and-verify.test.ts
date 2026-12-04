import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import {
  clearByokSessionKey,
  getActiveByokRequestHeaders,
  getByokSessionState,
  hasActiveByokRouting,
  isByokOrQuotaError,
  maskGeminiApiKey,
  saveByokSessionKey,
  setByokFundingEnabled,
  validateGeminiByokFormat,
} from '../src/utils/byokVault';
import { sealByokKeyForUser } from '../src/server/byokEnvelopeCrypto';
import { readIsolatedGeminiByokKey } from '../src/services/geminiService';
import { LEGACY_GEMINI_BYOK_KEY } from '../src/utils/sovereignApiVault';
import { createPublicationFixtureServer as createMimiServer } from './publication-fixtures';
import type { TokenVerificationResult } from '../src/services/firestoreV2AuthPoC';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => {
      map.set(k, String(v));
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
    clear: () => {
      map.clear();
    },
    _map: map,
  };
}

test('byokVault masks keys, validates format, enforces volatile session storage, and supports pause/resume & wipe', () => {
  const prevSess = (globalThis as any).sessionStorage;
  const prevLocal = (globalThis as any).localStorage;
  const prevWindow = (globalThis as any).window;

  const mockSess = createMemoryStorage();
  const mockLocal = createMemoryStorage();
  (globalThis as any).sessionStorage = mockSess;
  (globalThis as any).localStorage = mockLocal;
  (globalThis as any).window = {
    sessionStorage: mockSess,
    localStorage: mockLocal,
    dispatchEvent: () => true,
  };

  try {
    // Format checks
    assert.equal(validateGeminiByokFormat('').ok, false);
    assert.equal(validateGeminiByokFormat('mimi_sov_abcdef1234567890').ok, false);
    assert.equal(validateGeminiByokFormat('YOUR_API_KEY').ok, false);
    assert.equal(validateGeminiByokFormat('AIzaSy with spaces 123456789').ok, false);
    assert.equal(validateGeminiByokFormat('AIzaSyValidTestKey1234567890abcd').ok, true);
    assert.equal(maskGeminiApiKey('AIzaSyValidTestKey1234567890abcd'), 'AIza…abcd');

    // Seed a legacy localStorage key to confirm saveByokSessionKey purges it
    mockLocal.setItem(LEGACY_GEMINI_BYOK_KEY, 'AIzaSyLegacyLocalKey000000000000');

    const saved = saveByokSessionKey('AIzaSySessionByokKey123456789999', {
      verified: true,
      verifiedAt: '2026-12-04T00:00:00.000Z',
      modelChecked: 'gemini-4-hydrogen',
      latencyMs: 142,
    });

    assert.equal(saved.hasKey, true);
    assert.equal(saved.enabled, true);
    assert.equal(saved.active, true);
    assert.equal(saved.verified, true);
    assert.equal(saved.maskedKey, 'AIza…9999');
    assert.equal(saved.storageScope, 'session');
    assert.equal(mockLocal.getItem(LEGACY_GEMINI_BYOK_KEY), null);
    assert.equal(readIsolatedGeminiByokKey(), 'AIzaSySessionByokKey123456789999');

    // Pause BYOK -> readIsolatedGeminiByokKey returns '' while session key remains stored
    const paused = setByokFundingEnabled(false);
    assert.equal(paused.hasKey, true);
    assert.equal(paused.enabled, false);
    assert.equal(paused.active, false);
    assert.equal(readIsolatedGeminiByokKey(), '');

    // Resume BYOK -> key is active again
    const resumed = setByokFundingEnabled(true);
    assert.equal(resumed.active, true);
    assert.equal(readIsolatedGeminiByokKey(), 'AIzaSySessionByokKey123456789999');

    // Clear / wipe -> everything removed
    const cleared = clearByokSessionKey();
    assert.equal(cleared.hasKey, false);
    assert.equal(cleared.active, false);
    assert.equal(getByokSessionState().hasKey, false);
    assert.equal(readIsolatedGeminiByokKey(), '');

    // Error classification helper
    assert.equal(isByokOrQuotaError('DEEP_MODE_REQUIRES_ATELIER_OR_BYOK', ''), true);
    assert.equal(isByokOrQuotaError('BYOK_PROVIDER_REJECTED', ''), true);
    assert.equal(isByokOrQuotaError('UNKNOWN', 'Network hiccup'), false);
  } finally {
    (globalThis as any).sessionStorage = prevSess;
    (globalThis as any).localStorage = prevLocal;
    (globalThis as any).window = prevWindow;
  }
});

test('POST /api/ai/byok/verify enforces auth, syntax validation, live verification, secret redaction, and rate limiting', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mimi-byok-verify-'));
  const verifyToken = async (authHeader?: string | null): Promise<TokenVerificationResult> => {
    if (authHeader === 'Bearer valid-user-token') {
      return {
        ok: true,
        caller: {
          uid: 'uid_byok_tester',
          email: 'tester@example.com',
          emailVerified: true,
          authMode: 'server_id_token_verified',
          issuer: 'https://securetoken.google.com/mimiyou',
          audience: 'mimiyou',
          issuedAtSec: 1700000000,
          expiresAtSec: 1900000000,
          authTimeSec: 1700000000,
          rawToken: 'valid-user-token',
          customClaims: { admin: false, role: null },
        },
      };
    }
    return {
      ok: false,
      error: { reason: 'missing_token', message: 'Missing Bearer token.' },
    };
  };

  let shouldRejectUpstream = false;
  const mockAiClient = {
    models: {
      async generateContent() {
        if (shouldRejectUpstream) {
          const err: any = new Error('API_KEY_INVALID for key AIzaSySecretShouldNeverLeak9999');
          err.status = 401;
          throw err;
        }
        return { text: 'OK' };
      },
    },
  };

  const httpServer = await createMimiServer({
    serveFrontend: false,
    publicationStorePath: path.join(dir, 'publications.json'),
    commerceStorePath: path.join(dir, 'commerce.json'),
    aiUsageStorePath: path.join(dir, 'ai-usage.json'),
    commerceEnvOverride: { NODE_ENV: 'production' },
    commerceTokenVerifier: verifyToken,
    aiClientOverride: mockAiClient,
  });

  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', () => resolve()));
  const { port } = httpServer.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Unauthenticated request -> 401
    const unauthRes = await fetch(`${baseUrl}/api/ai/byok/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-gemini-api-key': 'AIzaSyFakeValidLookingKey1234567890',
      },
      body: JSON.stringify({ fundingMode: 'byok' }),
    });
    assert.equal(unauthRes.status, 401);
    assert.equal(unauthRes.headers.get('cache-control'), 'no-store');

    // 2. Mimi Sovereign Key rejected -> 400 INVALID_BYOK_KEY
    const mimiKeyRes = await fetch(`${baseUrl}/api/ai/byok/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer valid-user-token',
        'x-gemini-api-key': 'mimi_sov_abcdef12345678901234567890',
      },
      body: JSON.stringify({ fundingMode: 'byok' }),
    });
    assert.equal(mimiKeyRes.status, 400);
    const mimiKeyBody = await mimiKeyRes.json();
    assert.equal(mimiKeyBody.code, 'INVALID_BYOK_KEY');

    // 3. Valid BYOK key succeeds -> 200 with masked key only (never raw key)
    const rawKey = 'AIzaSyTestLiveVerifyKey123456789999';
    const okRes = await fetch(`${baseUrl}/api/ai/byok/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer valid-user-token',
        'x-gemini-api-key': rawKey,
      },
      body: JSON.stringify({ fundingMode: 'byok' }),
    });
    assert.equal(okRes.status, 200);
    const okText = await okRes.text();
    assert.equal(okText.includes(rawKey), false, 'Response must never echo raw API key');
    const okBody = JSON.parse(okText);
    assert.equal(okBody.valid, true);
    assert.equal(okBody.maskedKey, 'AIza…9999');
    assert.equal(okBody.modelChecked, 'gemini-4-hydrogen');
    assert.ok(Array.isArray(okBody.unlockedWorkflows) && okBody.unlockedWorkflows.length > 0);

    // 4. Upstream provider rejection -> 401 BYOK_PROVIDER_REJECTED with secret redacted
    shouldRejectUpstream = true;
    const rejRes = await fetch(`${baseUrl}/api/ai/byok/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer valid-user-token',
        'x-gemini-api-key': 'AIzaSySecretShouldNeverLeak9999',
      },
      body: JSON.stringify({ fundingMode: 'byok' }),
    });
    assert.equal(rejRes.status, 401);
    const rejText = await rejRes.text();
    assert.equal(rejText.includes('AIzaSySecretShouldNeverLeak9999'), false);
    const rejBody = JSON.parse(rejText);
    assert.equal(rejBody.code, 'BYOK_PROVIDER_REJECTED');

    // 5. Rate limiter kicks in after 10 attempts within 60 seconds -> 429
    shouldRejectUpstream = false;
    let saw429 = false;
    for (let i = 0; i < 10; i++) {
      const r = await fetch(`${baseUrl}/api/ai/byok/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid-user-token',
          'x-gemini-api-key': rawKey,
        },
        body: JSON.stringify({ fundingMode: 'byok' }),
      });
      if (r.status === 429) {
        saw429 = true;
        break;
      }
    }
    assert.equal(saw429, true, 'Expected 429 RATE_LIMIT_EXCEEDED after 10 verification attempts');
  } finally {
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('getActiveByokRequestHeaders routes account-saved encrypted envelopes even when explicitRawKey is empty string', () => {
  const prevSess = (globalThis as any).sessionStorage;
  const prevLocal = (globalThis as any).localStorage;
  const prevWindow = (globalThis as any).window;

  const mockSess = createMemoryStorage();
  const mockLocal = createMemoryStorage();
  (globalThis as any).sessionStorage = mockSess;
  (globalThis as any).localStorage = mockLocal;
  (globalThis as any).window = {
    sessionStorage: mockSess,
    localStorage: mockLocal,
    dispatchEvent: () => true,
  };

  try {
    const sealed = sealByokKeyForUser('AIzaSyAccountSavedKey1234567890abcd', 'uid_account_saver', {
      secretOverride: 'test_byok_envelope_secret_min_32_bytes_value',
    });

    // Simulate an account-saved envelope in sessionStorage (raw key purged, only opaque envelope present)
    mockSess.setItem('mimi_byok_sealed_envelope', sealed.token);
    mockSess.setItem('mimi_byok_account_uid', 'uid_account_saver');
    mockSess.setItem('mimi_byok_enabled', 'true');
    mockSess.setItem(
      'mimi_byok_verification_meta',
      JSON.stringify({ verified: true, maskedKey: 'AIza…abcd' })
    );

    // Raw key reader intentionally returns '' when key is saved encrypted to account
    assert.equal(readIsolatedGeminiByokKey(), '');

    // Passing '' (as geminiService callers do) MUST still route via the sealed account envelope!
    const headersFromEmptyString = getActiveByokRequestHeaders(readIsolatedGeminiByokKey());
    assert.equal(headersFromEmptyString['x-mimi-funding-mode'], 'byok');
    assert.equal(headersFromEmptyString['x-mimi-byok-envelope'], sealed.token);
    assert.equal(headersFromEmptyString['x-gemini-api-key'], undefined);
    assert.equal(hasActiveByokRouting(''), true);

    // Explicit forceManaged override returns managed
    const forcedManaged = getActiveByokRequestHeaders('', { forceManaged: true });
    assert.deepEqual(forcedManaged, { 'x-mimi-funding-mode': 'managed' });
    assert.equal(hasActiveByokRouting('', { forceManaged: true }), false);

    // Pausing BYOK returns managed even with envelope present
    setByokFundingEnabled(false);
    assert.deepEqual(getActiveByokRequestHeaders(''), { 'x-mimi-funding-mode': 'managed' });
    assert.equal(hasActiveByokRouting(''), false);

    // Resuming BYOK restores envelope routing
    setByokFundingEnabled(true);
    const resumedHeaders = getActiveByokRequestHeaders('');
    assert.equal(resumedHeaders['x-mimi-funding-mode'], 'byok');
    assert.equal(resumedHeaders['x-mimi-byok-envelope'], sealed.token);

    clearByokSessionKey();
  } finally {
    (globalThis as any).sessionStorage = prevSess;
    (globalThis as any).localStorage = prevLocal;
    (globalThis as any).window = prevWindow;
  }
});

test('Account-saved BYOK envelope unlocks deep zine generation on free_reader, maps 429 cleanly, and falls back on verify 404', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mimi-byok-envelope-e2e-'));
  const verifyToken = async (authHeader?: string | null): Promise<TokenVerificationResult> => {
    if (authHeader === 'Bearer free-reader-token') {
      return {
        ok: true,
        caller: {
          uid: 'uid_free_byok_reader',
          email: 'reader@example.com',
          emailVerified: true,
          authMode: 'server_id_token_verified',
          issuer: 'https://securetoken.google.com/mimiyou',
          audience: 'mimiyou',
          issuedAtSec: 1700000000,
          expiresAtSec: 1900000000,
          authTimeSec: 1700000000,
          rawToken: 'free-reader-token',
          customClaims: { admin: false, role: null },
        },
      };
    }
    return {
      ok: false,
      error: { reason: 'missing_token', message: 'Missing Bearer token.' },
    };
  };

  let mockBehavior: 'verify_404_fallback' | 'zine_success' | 'rate_limit_429' = 'verify_404_fallback';
  const mockAiClient = {
    models: {
      async generateContent(args: any) {
        const model = String(args?.model || '');
        if (mockBehavior === 'verify_404_fallback') {
          if (model === 'gemini-4-hydrogen') {
            const err: any = new Error('models/gemini-4-hydrogen is not found for API version v1beta');
            err.status = 404;
            throw err;
          }
          return { text: 'OK' };
        }
        if (mockBehavior === 'rate_limit_429') {
          const err: any = new Error('RESOURCE_EXHAUSTED: Rate limit exceeded for requests per minute');
          err.status = 429;
          throw err;
        }
        return {
          text: JSON.stringify({
            title: 'Limestone Nocturne',
            archetype_identity: 'The Neo-Brutalist Archivist',
            oracular_mirror: 'Stone remembers light long after sunset.',
            expanded_reflection: 'An architectural study in quiet endurance.',
            tombstone: {
              edition: '01',
              date: '2026',
              medium: 'Archival Zine',
            },
            pages: [
              {
                pageNumber: 1,
                title: 'Opening Plate',
                content: 'Travertine geometry under pale morning glass.',
                layout: 'editorial',
              },
            ],
          }),
        };
      },
    },
  };

  const httpServer = await createMimiServer({
    serveFrontend: false,
    publicationStorePath: path.join(dir, 'publications.json'),
    commerceStorePath: path.join(dir, 'commerce.json'),
    aiUsageStorePath: path.join(dir, 'ai-usage.json'),
    commerceEnvOverride: { NODE_ENV: 'production' },
    commerceTokenVerifier: verifyToken,
    aiClientOverride: mockAiClient,
  });

  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', () => resolve()));
  const { port } = httpServer.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Verify + seal key even when gemini-4-hydrogen returns 404 -> falls back cleanly to gemini-3.1-flash-lite
    const verifyRes = await fetch(`${baseUrl}/api/ai/byok/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer free-reader-token',
        'x-gemini-api-key': 'AIzaSyFundedUserTestKey1234567890abcd',
      },
      body: JSON.stringify({ fundingMode: 'byok', sealForAccount: true }),
    });
    assert.equal(verifyRes.status, 200);
    const verifyBody = await verifyRes.json();
    assert.equal(verifyBody.valid, true);
    assert.equal(verifyBody.modelChecked, 'gemini-3.1-flash-lite');
    assert.ok(verifyBody.sealedEnvelope?.token, 'Expected server-sealed envelope token');

    const envelopeToken = verifyBody.sealedEnvelope.token as string;

    // 2. Call /api/gemini/zine in Deep Mode on a free_reader account using the sealed envelope -> MUST succeed (no funding/upgrade block!)
    mockBehavior = 'zine_success';
    const zineRes = await fetch(`${baseUrl}/api/gemini/zine`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer free-reader-token',
        'x-mimi-funding-mode': 'byok',
        'x-mimi-byok-envelope': envelopeToken,
      },
      body: JSON.stringify({
        fundingMode: 'byok',
        deepMode: true,
        tone: 'Archival',
        userContext: 'Limestone courtyard, raw linen, quiet winter sun.',
        items: [
          {
            id: 'item_1',
            type: 'note',
            content: 'Travertine plinth and brushed pewter vessel.',
            tags: ['stone', 'minimal'],
          },
        ],
      }),
    });
    assert.equal(zineRes.status, 200, `Expected 200 from BYOK sealed-envelope zine call, got ${zineRes.status}`);
    const zineBody = await zineRes.json();
    assert.equal(zineBody.title, 'Limestone Nocturne');

    // 3. Upstream 429 RESOURCE_EXHAUSTED under BYOK -> returns HTTP 429 (retryable: true), NOT 402 ("needs funding")
    mockBehavior = 'rate_limit_429';
    const rlRes = await fetch(`${baseUrl}/api/gemini/zine`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer free-reader-token',
        'x-mimi-funding-mode': 'byok',
        'x-mimi-byok-envelope': envelopeToken,
      },
      body: JSON.stringify({
        fundingMode: 'byok',
        deepMode: true,
        tone: 'Archival',
        userContext: 'Rate limit test.',
        items: [{ id: 'item_2', type: 'note', content: 'Velvet study.' }],
      }),
    });
    assert.equal(rlRes.status, 429);
    const rlBody = await rlRes.json();
    assert.equal(rlBody.code, 'BYOK_PROVIDER_REJECTED');
    assert.equal(rlBody.retryable, true);
  } finally {
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('BYOK Lite mode skips redundant Stage 1 LLM call, fails over on per-model 429 Free Tier quota to gemini-4-hydrogen on the SAME key, and formats actionable Free Tier errors + AQ. redaction', async () => {
  const { redactSecrets } = await import('../src/services/aiAccessControl');
  const { redactGeminiSecrets } = await import('../src/services/geminiService');

  assert.equal(
    redactSecrets('Key AQ.Ab8RN6SecretToken1234567890VDAG rejected'),
    'Key AQ.***REDACTED*** rejected'
  );
  assert.equal(
    redactGeminiSecrets('Key AQ.Ab8RN6SecretToken1234567890VDAG rejected'),
    'Key AQ.***REDACTED*** rejected'
  );
  assert.equal(
    isByokOrQuotaError(
      'AI_FAILED',
      'Quota exceeded for metric: generativelanguage.googleapis.com/generate_content_free_tier_input_token_count, limit: 250000'
    ),
    true
  );

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mimi-byok-failover-'));
  const verifyToken = async (authHeader?: string | null): Promise<TokenVerificationResult> => {
    if (authHeader === 'Bearer byok-lite-token') {
      return {
        ok: true,
        caller: {
          uid: 'uid_byok_lite',
          email: 'lite@example.com',
          emailVerified: true,
          authMode: 'server_id_token_verified',
          issuer: 'https://securetoken.google.com/mimiyou',
          audience: 'mimiyou',
          issuedAtSec: 1700000000,
          expiresAtSec: 1900000000,
          authTimeSec: 1700000000,
          rawToken: 'byok-lite-token',
          customClaims: { admin: false, role: null },
        },
      };
    }
    return {
      ok: false,
      error: { reason: 'missing_token', message: 'Missing Bearer token.' },
    };
  };

  let failAllModels = false;
  const calledModels: string[] = [];
  const mockAiClient = {
    models: {
      async generateContent(args: any) {
        const model = String(args?.model || '');
        calledModels.push(model);
        if (failAllModels || model === 'gemini-3.1-flash-lite') {
          const err: any = new Error(
            'You exceeded your current quota, please check your plan and billing details. * Quota exceeded for metric: generativelanguage.googleapis.com/generate_content_free_tier_input_token_count, limit: 250000, model: gemini-3.1-flash-lite, description: Generate content input tokens per minute limit exceeded on Free Tier. Please retry in 45.309327249s.'
          );
          err.status = 429;
          throw err;
        }
        return {
          text: JSON.stringify({
            title: 'Chalk & Basalt Dossier',
            archetype_identity: 'The Quiet Editor',
            oracular_mirror: 'Restraint clarifies every proportion.',
            expanded_reflection: 'A disciplined study in surface, margin, and pace.',
            tombstone: { edition: '01', date: '2026', medium: 'Archival Zine' },
            pages: [
              {
                pageNumber: 1,
                headline: 'Opening Study',
                bodyCopy: 'Muted mineral tones across daylight linen.',
              },
            ],
          }),
        };
      },
    },
  };

  const httpServer = await createMimiServer({
    serveFrontend: false,
    publicationStorePath: path.join(dir, 'publications.json'),
    commerceStorePath: path.join(dir, 'commerce.json'),
    aiUsageStorePath: path.join(dir, 'ai-usage.json'),
    commerceEnvOverride: { NODE_ENV: 'production' },
    commerceTokenVerifier: verifyToken,
    aiClientOverride: mockAiClient,
  });

  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', () => resolve()));
  const { port } = httpServer.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Lite mode with BYOK: skips redundant Stage 1 LLM call, hits 429 on gemini-3.1-flash-lite,
    //    and succeeds by failing over to gemini-4-hydrogen on the SAME BYOK key.
    const okRes = await fetch(`${baseUrl}/api/gemini/zine`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer byok-lite-token',
        'x-mimi-funding-mode': 'byok',
        'x-gemini-api-key': 'AQ.Ab8RN6TestUserKey1234567890VDAG',
      },
      body: JSON.stringify({
        text: 'Basalt courtyard study',
        tone: 'Archival',
        options: { compositionMode: 'lite', liteMode: true },
      }),
    });
    assert.equal(okRes.status, 200);
    const okBody = await okRes.json();
    assert.equal(okBody.title, 'Chalk & Basalt Dossier');
    assert.deepEqual(calledModels, ['gemini-3.1-flash-lite', 'gemini-4-hydrogen']);

    // 2. When ALL candidate models hit Free Tier 429, returns clean actionable 429 BYOK_PROVIDER_REJECTED
    failAllModels = true;
    const rlRes = await fetch(`${baseUrl}/api/gemini/zine`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer byok-lite-token',
        'x-mimi-funding-mode': 'byok',
        'x-gemini-api-key': 'AQ.Ab8RN6TestUserKey1234567890VDAG',
      },
      body: JSON.stringify({
        text: 'Basalt courtyard study',
        tone: 'Archival',
        options: { compositionMode: 'lite', liteMode: true },
      }),
    });
    assert.equal(rlRes.status, 429);
    const rlBody = await rlRes.json();
    assert.equal(rlBody.code, 'BYOK_PROVIDER_REJECTED');
    assert.equal(rlBody.retryable, true);
    assert.match(rlBody.error, /Free Tier rate limit/i);
    assert.match(rlBody.error, /~46s/i);
    assert.match(rlBody.error, /billing-enabled Google AI Studio project/i);
  } finally {
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    fs.rmSync(dir, { recursive: true, force: true });
  }
});


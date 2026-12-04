import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import {
  clearByokSessionKey,
  getByokSessionState,
  isByokOrQuotaError,
  maskGeminiApiKey,
  saveByokSessionKey,
  setByokFundingEnabled,
  validateGeminiByokFormat,
} from '../src/utils/byokVault';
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

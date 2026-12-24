import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateGeminiApiKey,
  isGeminiConfigured,
  configureServerGeminiClient,
} from '../server/geminiServerClient';
import { GoogleGenAI } from '@google/genai';

test('Gemini API Key Validation & SDK Configuration Utilities', async (t) => {
  const originalKey = process.env.GEMINI_API_KEY;

  t.afterEach(() => {
    if (originalKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalKey;
    }
  });

  await t.test('validates and sanitizes a valid custom key', () => {
    const rawKey = '   AIzaSyTestValidGeminiKey12345678   ';
    const result = validateGeminiApiKey(rawKey);

    assert.equal(result.isValid, true);
    assert.equal(result.key, 'AIzaSyTestValidGeminiKey12345678');
    assert.equal(result.error, undefined);
  });

  await t.test('validates key from environment variable when customKey is not provided', () => {
    process.env.GEMINI_API_KEY = 'AIzaSyTestEnvGeminiKey987654321';
    const result = validateGeminiApiKey();

    assert.equal(result.isValid, true);
    assert.equal(result.key, 'AIzaSyTestEnvGeminiKey987654321');
    assert.equal(isGeminiConfigured(), true);
  });

  await t.test('rejects Mimi identity keys as Gemini provider credentials', () => {
    const result = validateGeminiApiKey('mimi_sov_123456789012345678901234');
    assert.equal(result.isValid, false);
    assert.match(result.error || '', /invalid token/i);
    assert.equal(isGeminiConfigured('mimi_sov_123456789012345678901234'), false);
  });

  await t.test('detects missing key and returns structured error without throwing', () => {
    delete process.env.GEMINI_API_KEY;
    const result = validateGeminiApiKey('');

    assert.equal(result.isValid, false);
    assert.match(result.error || '', /GEMINI_API_KEY is not defined/);
    assert.equal(isGeminiConfigured(), false);
  });

  await t.test('rejects placeholder or corrupt tokens', () => {
    const placeholders = ['YOUR_API_KEY', 'undefined', 'NULL', 'placeholder', 'short', 'MOCK_KEY_123'];

    for (const ph of placeholders) {
      const result = validateGeminiApiKey(ph);
      assert.equal(result.isValid, false, `Should reject placeholder: ${ph}`);
      assert.match(result.error || '', /placeholder|invalid token/i);
    }
  });

  await t.test('configures server GoogleGenAI SDK client with valid key', () => {
    const client = configureServerGeminiClient('AIzaSyValidServerSdkKey9999');
    assert.ok(client instanceof GoogleGenAI);
  });

  await t.test('throws descriptive error when configuring SDK client with invalid key', () => {
    delete process.env.GEMINI_API_KEY;
    assert.throws(
      () => configureServerGeminiClient(''),
      /Failed to initialize Gemini SDK client/
    );
  });
});

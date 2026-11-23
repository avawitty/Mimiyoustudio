import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_ZINE_TIMEOUT_CONFIG,
  ZineGenerationError,
  formatGenerationFailureBanner,
  resolveGenerationMode,
  resolveZineTimeoutMs,
} from './generationConfig';

test('Commit 1: resolves mode-aware timeouts cleanly for lite, standard, and deep modes', () => {
  assert.equal(resolveGenerationMode({ liteMode: true }), 'lite');
  assert.equal(resolveGenerationMode({ deepThinking: true }), 'deep');
  assert.equal(resolveGenerationMode({ compositionMode: 'deep' }), 'deep');
  assert.equal(resolveGenerationMode({}), 'standard');

  const lite = resolveZineTimeoutMs({ liteMode: true });
  assert.equal(lite.mode, 'lite');
  assert.equal(lite.timeoutMs, DEFAULT_ZINE_TIMEOUT_CONFIG.liteMs);
  assert.equal(lite.source, 'mode_default');

  const standard = resolveZineTimeoutMs({});
  assert.equal(standard.mode, 'standard');
  assert.equal(standard.timeoutMs, DEFAULT_ZINE_TIMEOUT_CONFIG.standardMs);

  const deepWithMediaAndSearch = resolveZineTimeoutMs({
    deepThinking: true,
    hasMedia: true,
    useSearch: true,
  });
  assert.equal(deepWithMediaAndSearch.mode, 'deep');
  assert.equal(
    deepWithMediaAndSearch.timeoutMs,
    DEFAULT_ZINE_TIMEOUT_CONFIG.deepMs +
      DEFAULT_ZINE_TIMEOUT_CONFIG.mediaAddonMs +
      DEFAULT_ZINE_TIMEOUT_CONFIG.searchAddonMs
  );
  assert.ok(deepWithMediaAndSearch.timeoutMs > 10_000, 'Deep timeout must never be stuck at 10s');
});

test('Commit 1: supports configurable explicit timeout override and formats failure banners', () => {
  const overridden = resolveZineTimeoutMs({
    compositionMode: 'deep',
    timeoutMsOverride: 42_000,
  });
  assert.equal(overridden.timeoutMs, 42_000);
  assert.equal(overridden.source, 'explicit_override');

  const err = new ZineGenerationError('AI timed out in deep mode', {
    code: 'TIMEOUT',
    mode: 'deep',
    timeoutMs: 120_000,
    elapsedMs: 120_010,
    retryable: true,
  });
  const banner = formatGenerationFailureBanner(err, 'deep');
  assert.equal(banner.code, 'TIMEOUT');
  assert.equal(banner.mode, 'deep');
  assert.equal(banner.retryable, true);
  assert.equal(banner.timeoutMs, 120_000);

  const jsonErr = new ZineGenerationError('AI generation could not produce a valid issue. ({"error":{"code":429}})', {
    code: 'AI_FAILED',
    mode: 'standard',
    timeoutMs: 60_000,
    elapsedMs: 300,
    causeMessage: JSON.stringify({
      error: { code: 429, message: 'Monthly spending cap exceeded.', status: 'RESOURCE_EXHAUSTED' },
    }),
  });
  const jsonBanner = formatGenerationFailureBanner(jsonErr, 'standard');
  assert.ok(!jsonBanner.message.includes('{"error"'));
  assert.match(jsonBanner.message, /Monthly spending cap exceeded\. \(RESOURCE_EXHAUSTED\)/);
});

test('Commit 1: createZine rejects failed HTTP or aborted requests instead of masking with local-template', async () => {
  const { createZine, createExplicitFallbackDraft } = await import('../services/geminiService');
  const origFetch = globalThis.fetch;

  try {
    // 1. Server returns 502 AI_FAILED -> createZine must throw ZineGenerationError
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          error: 'AI generation could not produce a valid issue.',
          code: 'AI_FAILED',
          retryable: true,
          attemptedModels: ['gemini-4-argon'],
        }),
        { status: 502, headers: { 'Content-Type': 'application/json' } }
      )) as typeof fetch;

    await assert.rejects(
      () =>
        createZine('Midnight transit study', [], 'Cryptic', null, {
          compositionMode: 'deep',
        }),
      (err: any) =>
        err instanceof ZineGenerationError &&
        err.code === 'AI_FAILED' &&
        err.retryable === true &&
        err.mode === 'deep'
    );

    // 2. Client timeout aborts at overridden ceiling -> throws TIMEOUT ZineGenerationError
    globalThis.fetch = ((_url: any, init: any) =>
      new Promise((_resolve, reject) => {
        if (init?.signal) {
          init.signal.addEventListener('abort', () => {
            const abortErr = new Error('The operation was aborted');
            abortErr.name = 'AbortError';
            reject(abortErr);
          });
        }
      })) as typeof fetch;

    await assert.rejects(
      () =>
        createZine('Timeout check', [], 'Chic', null, {
          timeoutMsOverride: 25,
          compositionMode: 'lite',
        }),
      (err: any) =>
        err instanceof ZineGenerationError &&
        err.code === 'TIMEOUT' &&
        err.timeoutMs === 25 &&
        err.mode === 'lite'
    );

    // 3. Explicit fallback draft preserves seedPrompt, generationMode='local-template', and facade
    const draft = createExplicitFallbackDraft(
      'Travertine and espresso',
      [{ type: 'image', url: 'https://example.com/facade.jpg', isFacade: true }],
      'Minimalist',
      null,
      { fallbackReason: 'Manual fallback check' }
    );
    assert.equal(draft.generationMode, 'local-template');
    assert.equal(draft.coverMediaUrl, 'https://example.com/facade.jpg');
    assert.equal(draft.seedPrompt, 'Travertine and espresso');
  } finally {
    globalThis.fetch = origFetch;
  }
});

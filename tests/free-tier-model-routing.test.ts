import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { createPublicationFixtureServer as createMimiServer } from './publication-fixtures';
import {
  AI_ENDPOINT_POLICIES,
  MODEL_PRICING_MICROS,
  resolveTierBudgetPolicy,
} from '../src/services/aiAccessControl';
import {
  COMMERCE_V2_COLLECTIONS,
  createSharedMemoryDistributedAiUsageBackend,
} from '../src/services/distributedAiUsageStore';
import { buildFounderPatronEntitlement } from '../src/services/stripeCommerceService';

function createTempEnvPaths(prefix: string) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `mimi-tier-${prefix}-`));
  return {
    commerceStorePath: path.join(dir, 'commerce.json'),
    aiUsageStorePath: path.join(dir, 'ai-usage.json'),
    publicationStorePath: path.join(dir, 'publications.json'),
    cleanup: () => fs.rmSync(dir, { recursive: true, force: true }),
  };
}

test('Tier policies grant flagship access to all paid tiers while keeping baseline free-tier defaults valid', () => {
  for (const [endpoint, policy] of Object.entries(AI_ENDPOINT_POLICIES)) {
    assert.notEqual(
      policy.defaultModel,
      'gemini-3.8-flash',
      `Endpoint ${endpoint} must not default to invalid gemini-3.8-flash`
    );
  }
  assert.equal(resolveTierBudgetPolicy('free_reader').allowArgonDeepThink, false);
  assert.equal(resolveTierBudgetPolicy('corps').allowArgonDeepThink, true);
  assert.equal(resolveTierBudgetPolicy('atelier').allowArgonDeepThink, true);
  assert.equal(resolveTierBudgetPolicy('patron').allowArgonDeepThink, true);
  assert.equal(resolveTierBudgetPolicy('corps').allowSearchGrounding, true);
  assert.equal(MODEL_PRICING_MICROS['cloudflare/flux-1-schnell'].perImageMicros, 0);
});

test('Paid tiers unlock flagship Gemini 4 Argon & Nano Banana/Pro Image with automatic fallback to baseline free-tier models', async (t) => {
  const envPaths = createTempEnvPaths('tiered-routing');
  const nowIso = new Date().toISOString();

  // Seed real active subscriptions + user ledgers (corps + patron) in the commerce distributed backend
  const commerceBackend = createSharedMemoryDistributedAiUsageBackend();
  const paidPatron = buildFounderPatronEntitlement('user_paid_tok', nowIso);
  const paidCorps = {
    ...buildFounderPatronEntitlement('user_corps_tok', nowIso),
    uid: 'user_corps_tok',
    activeTier: 'corps' as const,
  };
  await commerceBackend.runTransaction(async (tx) => {
    await tx.set(COMMERCE_V2_COLLECTIONS.subscriptions, 'sub_test_patron', {
      subscriptionId: 'sub_test_patron',
      stripeSubscriptionId: 'sub_test_patron',
      uid: 'user_paid_tok',
      tier: 'patron',
      status: 'active',
      stripeCustomerId: 'cus_test_patron',
      createdAt: nowIso,
      updatedAt: nowIso,
    });
    await tx.set(COMMERCE_V2_COLLECTIONS.userLedgers, 'user_paid_tok', {
      uid: 'user_paid_tok',
      subscriptionIds: ['sub_test_patron'],
      purchaseIds: [],
      placementIds: [],
      mimiKeyIds: [],
      updatedAt: nowIso,
    });
    await tx.set(COMMERCE_V2_COLLECTIONS.entitlements, 'user_paid_tok', paidPatron);

    await tx.set(COMMERCE_V2_COLLECTIONS.subscriptions, 'sub_test_corps', {
      subscriptionId: 'sub_test_corps',
      stripeSubscriptionId: 'sub_test_corps',
      uid: 'user_corps_tok',
      tier: 'corps',
      status: 'active',
      stripeCustomerId: 'cus_test_corps',
      createdAt: nowIso,
      updatedAt: nowIso,
    });
    await tx.set(COMMERCE_V2_COLLECTIONS.userLedgers, 'user_corps_tok', {
      uid: 'user_corps_tok',
      subscriptionIds: ['sub_test_corps'],
      purchaseIds: [],
      placementIds: [],
      mimiKeyIds: [],
      updatedAt: nowIso,
    });
    await tx.set(COMMERCE_V2_COLLECTIONS.entitlements, 'user_corps_tok', paidCorps);
  });

  const recordedCalls: Array<{ model: string; config?: any }> = [];
  const failingModels = new Set<string>();

  const mockAi = {
    models: {
      generateContent: async (req: any) => {
        recordedCalls.push({ model: req.model, config: req.config });
        if (failingModels.has(req.model)) {
          throw new Error(`Simulated upstream outage on ${req.model}`);
        }
        if (
          req.model === 'gemini-3.1-flash-lite-image' ||
          req.model === 'gemini-nano-banana-2.1' ||
          req.model === 'gemini-3-pro-image'
        ) {
          return {
            candidates: [
              {
                content: {
                  parts: [
                    {
                      inlineData: {
                        mimeType: 'image/png',
                        data: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
                      },
                    },
                  ],
                },
              },
            ],
            usageMetadata: { promptTokenCount: 20, candidatesTokenCount: 10 },
          };
        }
        if (
          req.model === 'gemini-3.8-flash-tts' ||
          req.model === 'gemini-3.8-flash-lite-tts'
        ) {
          return {
            candidates: [
              {
                content: {
                  parts: [
                    {
                      inlineData: {
                        mimeType: 'audio/wav',
                        data: Buffer.from('RIFF\x24\x00\x00\x00WAVEfmt ').toString('base64'),
                      },
                    },
                  ],
                },
              },
            ],
            usageMetadata: { promptTokenCount: 15, candidatesTokenCount: 10 },
          };
        }
        if (req.config?.tools?.some((tool: any) => tool?.googleSearch)) {
          return {
            text: 'Grounded historical summary.',
            candidates: [
              {
                groundingMetadata: {
                  groundingChunks: [
                    { web: { title: 'Archival Reference', uri: 'https://example.org/archive' } },
                  ],
                },
              },
            ],
            usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 50 },
          };
        }
        return {
          text: JSON.stringify({
            title: 'Quiet Architecture',
            subtitle: 'Material Notes',
            oracular_mirror: 'Stone remembers every hand.',
            expanded_reflection: 'An essay on restrained material architecture.',
            structuralConclusion: 'Form holds what noise discards. Stillness clarifies proportion.',
            tombstone: {
              accession_note: 'ISSUE_ID // 12345678',
              materials: 'Cotton rag & travertine',
              origin: 'Studio',
            },
            pages: [
              {
                actNumber: 1,
                headline: 'First Movement',
                subhead: 'Limestone',
                bodyCopy: 'Balanced editorial copy examining structural proportion.',
                imagePrompt: 'Minimalist limestone gallery bathed in north light',
              },
            ],
            semioticTouchpoints: [],
            directAnswer: 'Direct grounded answer.',
            keyTakeaways: ['Point one', 'Point two', 'Point three'],
            findings: [
              {
                title: 'Carlo Scarpa — Brion Sanctuary',
                creatorOrEra: 'Carlo Scarpa, 1969–1978',
                category: 'Architecture',
                relevanceSummary: 'Demonstrates stepped concrete joints.',
                retrievedEvidence: 'Built in San Vito d’Altivole, Italy.',
                modelInterpretation: 'Useful anchor for tactile editorial margins.',
                whyItConnects: 'Directly illustrates architectural restraint.',
                sourceTitle: 'Archival Reference',
                sourceUri: 'https://example.org/archive',
              },
            ],
            directives: [
              {
                numberCode: '01',
                title: 'Frame the Reveal',
                category: 'Layout',
                directiveQuote: 'Let margin widths carry structural tension.',
              },
            ],
          }),
          usageMetadata: { promptTokenCount: 300, candidatesTokenCount: 200 },
        };
      },
    },
  };

  const server = await createMimiServer({
    serveFrontend: false,
    aiClientOverride: mockAi,
    commerceDistributedBackend: commerceBackend,
    commerceStorePath: envPaths.commerceStorePath,
    aiUsageStorePath: envPaths.aiUsageStorePath,
    publicationStorePath: envPaths.publicationStorePath,
    commerceTokenVerifier: async (authHeader?: string | null) => {
      const token = String(authHeader || '').replace(/^Bearer\s+/i, '').trim() || 'free_tok';
      return {
        ok: true,
        caller: {
          uid: `user_${token}`,
          email: `${token}@example.com`,
          emailVerified: true,
          authMode: 'server_id_token_verified' as const,
          issuer: 'https://securetoken.google.com/mimiyou',
          audience: 'mimiyou',
          issuedAtSec: 1700000000,
          expiresAtSec: 1900000000,
          authTimeSec: 1700000000,
          rawToken: token,
          customClaims: { admin: false, role: null },
        },
      };
    },
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${addr.port}`;

  const prevCfAcct = process.env.CLOUDFLARE_ACCOUNT_ID;
  const prevCfTok = process.env.CLOUDFLARE_API_TOKEN;
  delete process.env.CLOUDFLARE_ACCOUNT_ID;
  delete process.env.CLOUDFLARE_API_TOKEN;

  t.after(async () => {
    if (prevCfAcct !== undefined) process.env.CLOUDFLARE_ACCOUNT_ID = prevCfAcct;
    if (prevCfTok !== undefined) process.env.CLOUDFLARE_API_TOKEN = prevCfTok;
    await new Promise<void>((resolve) => server.close(() => resolve()));
    envPaths.cleanup();
  });

  // 1. Baseline tier (free_reader): Standard Zine -> gemini-4-hydrogen, Image -> gemini-3.1-flash-lite-image
  recordedCalls.length = 0;
  const freeZine = await fetch(`${base}/api/gemini/zine`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer free_tok' },
    body: JSON.stringify({
      text: 'Brutalist concrete and wool tailoring',
      options: { compositionMode: 'standard', useSearch: false },
    }),
  });
  assert.equal(freeZine.status, 200);
  assert.ok(recordedCalls.every((c) => c.model === 'gemini-4-hydrogen'));

  recordedCalls.length = 0;
  const freeImg = await fetch(`${base}/api/gemini/generate-image`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer free_img_tok' },
    body: JSON.stringify({ prompt: 'Monochrome wool coat', aspectRatio: '3:4' }),
  });
  assert.equal(freeImg.status, 200);
  assert.equal(((await freeImg.json()) as any).model, 'gemini-3.1-flash-lite-image');
  assert.equal(recordedCalls[0]?.config?.imageConfig?.imageSize, undefined);

  // 2. Paid tier (corps/patron): Deep Zine -> flagship gemini-4-argon (HIGH thinking)
  recordedCalls.length = 0;
  const paidDeepZine = await fetch(`${base}/api/gemini/zine`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer corps_tok' },
    body: JSON.stringify({
      text: 'Brutalist concrete and wool tailoring',
      options: { compositionMode: 'deep', useSearch: false },
    }),
  });
  assert.equal(paidDeepZine.status, 200);
  assert.ok(recordedCalls.some((c) => c.model === 'gemini-4-argon'));
  const argonCall = recordedCalls.find((c) => c.model === 'gemini-4-argon');
  assert.equal(argonCall?.config?.thinkingConfig?.thinkingLevel, 'HIGH');
  assert.equal(argonCall?.config?.temperature, undefined);

  // 3. Paid tier: Image generation -> flagship gemini-nano-banana-2.1 (and gemini-3-pro-image for Studio Quality)
  recordedCalls.length = 0;
  const paidImg = await fetch(`${base}/api/gemini/generate-image`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer paid_tok' },
    body: JSON.stringify({ prompt: 'Sculptural wool outerwear in limestone gallery', aspectRatio: '3:4' }),
  });
  assert.equal(paidImg.status, 200);
  assert.equal(((await paidImg.json()) as any).model, 'gemini-nano-banana-2.1');

  recordedCalls.length = 0;
  const paidStudioImg = await fetch(`${base}/api/gemini/generate-image`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer paid_tok' },
    body: JSON.stringify({ prompt: 'Editorial 2K studio plate', aspectRatio: '3:4', studioQuality: true, size: '2K' }),
  });
  assert.equal(paidStudioImg.status, 200);
  assert.equal(((await paidStudioImg.json()) as any).model, 'gemini-3-pro-image');

  // 4. Paid tier: Deep Chat -> flagship gemini-4-argon with googleSearch grounding
  recordedCalls.length = 0;
  const paidChat = await fetch(`${base}/api/gemini/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer paid_tok' },
    body: JSON.stringify({
      messages: [{ role: 'user', text: 'Analyze Japanese linen mill lineages.' }],
      mode: 'deep',
      useSearch: true,
    }),
  });
  assert.equal(paidChat.status, 200);
  assert.equal(recordedCalls[0]?.model, 'gemini-4-argon');
  assert.ok(recordedCalls[0]?.config?.tools?.some((tool: any) => Boolean(tool.googleSearch)));

  // 5. Paid tier automatic fallback -> when gemini-4-argon or gemini-nano-banana-2.1 fails, cleanly falls back to baseline stack
  failingModels.add('gemini-4-argon');
  recordedCalls.length = 0;
  const paidDeepFallback = await fetch(`${base}/api/gemini/zine`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer paid_tok' },
    body: JSON.stringify({
      text: 'Resilient material archive',
      options: { compositionMode: 'deep', useSearch: false },
    }),
  });
  assert.equal(paidDeepFallback.status, 200);
  assert.ok(recordedCalls.some((c) => c.model === 'gemini-4-argon'));
  assert.ok(recordedCalls.some((c) => c.model === 'gemini-4-hydrogen'));
  failingModels.delete('gemini-4-argon');

  failingModels.add('gemini-nano-banana-2.1');
  recordedCalls.length = 0;
  const paidImgFallback = await fetch(`${base}/api/gemini/generate-image`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer paid_tok' },
    body: JSON.stringify({ prompt: 'Fallback test plate', aspectRatio: '3:4' }),
  });
  assert.equal(paidImgFallback.status, 200);
  assert.equal(((await paidImgFallback.json()) as any).model, 'gemini-3.1-flash-lite-image');
  assert.equal(recordedCalls[0]?.model, 'gemini-nano-banana-2.1');
  assert.equal(recordedCalls[1]?.model, 'gemini-3.1-flash-lite-image');
  failingModels.delete('gemini-nano-banana-2.1');

  // 6. TTS: Baseline tier uses free-tier gemini-3.8-flash-lite-tts; paid tier uses gemini-3.8-flash-tts with lite fallback
  recordedCalls.length = 0;
  const freeTts = await fetch(`${base}/api/gemini/tts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer free_tok' },
    body: JSON.stringify({ text: 'A daily dispatch of signals.', voiceName: 'Mimi' }),
  });
  assert.equal(freeTts.status, 200);
  assert.equal(((await freeTts.json()) as any).model, 'gemini-3.8-flash-lite-tts');

  failingModels.add('gemini-3.8-flash-tts');
  recordedCalls.length = 0;
  const paidTtsFallback = await fetch(`${base}/api/gemini/tts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer paid_tok' },
    body: JSON.stringify({ text: 'A daily dispatch of signals.', voiceName: 'Mimi' }),
  });
  assert.equal(paidTtsFallback.status, 200);
  assert.equal(((await paidTtsFallback.json()) as any).model, 'gemini-3.8-flash-lite-tts');
  assert.equal(recordedCalls[0]?.model, 'gemini-3.8-flash-tts');
  assert.equal(recordedCalls[1]?.model, 'gemini-3.8-flash-lite-tts');
  failingModels.delete('gemini-3.8-flash-tts');
});

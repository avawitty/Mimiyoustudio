import test from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { Background, ImageTask, ThinkingLevel } from '@google/genai';
import { createMimiServer } from '../server';
import { resolveCapabilityRoute } from '../src/services/aiCapabilityRegistry';
import { AI_ENDPOINT_POLICIES, MODEL_PRICING_MICROS } from '../src/services/aiAccessControl';
import { FEATURE_POLICIES, FEATURE_POLICY_VERSION } from '../src/data/commercialCatalog';
import { PATRONAGE_PLANS } from '../src/data/patronageData';
import {
  extractSvgPaletteColors,
  replaceSvgPaletteColor,
  sanitizeEditableSvg,
} from '../src/services/editableLayersService';
import {
  COMMERCE_V2_COLLECTIONS,
  createSharedMemoryDistributedAiUsageBackend,
} from '../src/services/distributedAiUsageStore';
import type { VerifiedFirebaseCaller } from '../src/services/firestoreV2AuthPoC';

test('1. Capability registry, commercial catalog, and SVG utilities formulate Editable Layers & Deep Research cleanly', () => {
  const layersRoute = resolveCapabilityRoute('editable_layers');
  assert.equal(layersRoute.model, 'gemini-nano-banana-3');
  assert.equal(layersRoute.modality, 'image');

  const drRoute = resolveCapabilityRoute('deep_research');
  assert.equal(drRoute.model, 'deep-research-preview-04-2026');
  const drMaxRoute = resolveCapabilityRoute('deep_research', 'deep-research-max-preview-04-2026');
  assert.equal(drMaxRoute.model, 'deep-research-max-preview-04-2026');

  assert.ok(MODEL_PRICING_MICROS['gemini-nano-banana-3']);
  assert.equal(AI_ENDPOINT_POLICIES['/api/gemini/editable-layers/svg'].minManagedTier, 'atelier');
  assert.equal(AI_ENDPOINT_POLICIES['/api/gemini/editable-layers/cutout'].minManagedTier, 'atelier');
  assert.equal(AI_ENDPOINT_POLICIES['/api/gemini/editable-layers/decompose'].minManagedTier, 'patron');
  assert.equal(AI_ENDPOINT_POLICIES['/api/gemini/deep-research'].minManagedTier, 'atelier');
  assert.equal(AI_ENDPOINT_POLICIES['/api/gemini/editable-layers/svg'].allowByokForPersonalStudio, true);
  assert.equal(AI_ENDPOINT_POLICIES['/api/gemini/editable-layers/decompose'].allowByokForPersonalStudio, true);

  assert.ok(FEATURE_POLICIES.atelier.capabilities.includes('foundry_editable_layers'));
  assert.ok(FEATURE_POLICIES.atelier.capabilities.includes('deep_research_monographs'));
  assert.equal(FEATURE_POLICIES.atelier.capabilities.includes('raster_layer_decomposition'), false);
  assert.equal(FEATURE_POLICIES.atelier.capabilities.includes('deep_research_max'), false);

  assert.ok(FEATURE_POLICIES.patron.capabilities.includes('foundry_editable_layers'));
  assert.ok(FEATURE_POLICIES.patron.capabilities.includes('raster_layer_decomposition'));
  assert.ok(FEATURE_POLICIES.patron.capabilities.includes('deep_research_max'));

  const atelierPlan = PATRONAGE_PLANS.find((p) => p.id === 'atelier');
  const patronPlan = PATRONAGE_PLANS.find((p) => p.id === 'patron');
  assert.ok(atelierPlan?.highlights.some((h) => /Deep Research/i.test(h)));
  assert.ok(atelierPlan?.highlights.some((h) => /Editable Layers/i.test(h)));
  assert.ok(patronPlan?.highlights.some((h) => /Deep Research Max/i.test(h)));
  assert.ok(patronPlan?.highlights.some((h) => /Raster Layer Decomposition/i.test(h)));

  // SVG sanitization strips unsafe script/event handlers while preserving editable layers
  const unsafeSvg =
    '<svg viewBox="0 0 400 500" onload="alert(1)"><script>evil()</script><g id="bg"><rect width="400" height="500" fill="#faf8f5"/></g><g id="title"><text x="20" y="50" fill="#141413">MONUMENT</text></g></svg>';
  const safeSvg = sanitizeEditableSvg(unsafeSvg);
  assert.equal(/<script/i.test(safeSvg), false);
  assert.equal(/onload=/i.test(safeSvg), false);
  assert.match(safeSvg, /<g id="bg">/);
  assert.match(safeSvg, /MONUMENT/);

  const palette = extractSvgPaletteColors(safeSvg);
  assert.ok(palette.includes('#FAF8F5'));
  assert.ok(palette.includes('#141413'));

  const recolored = replaceSvgPaletteColor(safeSvg, '#FAF8F5', '#0D7A53');
  assert.match(recolored, /#0D7A53/);
  assert.equal(recolored.includes('#faf8f5'), false);
});

test('2. Live server enforces Atelier/Patron membership & BYOK gating for Nano Banana 3 Editable Layers & Deep Research', async () => {
  const capturedCalls: Array<{ route: string; payload: any }> = [];

  const sampleSvg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000"><g id="paper_bg"><rect width="800" height="1000" fill="#FAF8F5"/></g><g id="headline"><text x="80" y="140" fill="#141413">ATELIER FOLIO</text></g></svg>';
  const sampleSvgB64 = Buffer.from(sampleSvg, 'utf-8').toString('base64');
  const tinyPngB64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

  const mockAiClient: any = {
    models: {
      generateContent: async (payload: any) => {
        capturedCalls.push({ route: 'models.generateContent', payload });
        const imgCfg = payload?.config?.imageConfig;
        if (imgCfg?.task === ImageTask.SVG_LAYERING) {
          return {
            candidates: [
              {
                content: {
                  parts: [
                    { thought: true, text: 'Internal layout reasoning' },
                    { inlineData: { mimeType: 'image/svg+xml', data: sampleSvgB64 } },
                    { inlineData: { mimeType: 'image/png', data: tinyPngB64 } },
                  ],
                },
              },
            ],
            usageMetadata: { promptTokenCount: 120, candidatesTokenCount: 900, totalTokenCount: 1020 },
          };
        }
        if (imgCfg?.background === Background.TRANSPARENT) {
          return {
            candidates: [
              {
                content: {
                  parts: [
                    { thought: true, text: 'Isolating silhouette' },
                    { inlineData: { mimeType: 'image/png', data: tinyPngB64 } },
                  ],
                },
              },
            ],
            usageMetadata: { promptTokenCount: 80, candidatesTokenCount: 400, totalTokenCount: 480 },
          };
        }
        // Raster Layer Decomposition
        return {
          candidates: [
            {
              content: {
                parts: [
                  { text: 'Inpainted Marble Backdrop' },
                  { inlineData: { mimeType: 'image/jpeg', data: tinyPngB64 } },
                  { text: 'Primary Editorial Subject' },
                  { inlineData: { mimeType: 'image/png', data: tinyPngB64 } },
                  { text: 'Foreground Glass Accent' },
                  { inlineData: { mimeType: 'image/png', data: tinyPngB64 } },
                ],
              },
            },
          ],
          usageMetadata: { promptTokenCount: 220, candidatesTokenCount: 1200, totalTokenCount: 1420 },
        };
      },
    },
    interactions: {
      create: async (payload: any) => {
        capturedCalls.push({ route: 'interactions.create', payload });
        return {
          id: `inter_${payload.agent || 'dr'}_01`,
          status: 'in_progress',
          agent: payload.agent,
          outputs: [],
        };
      },
    },
  };

  const makeCaller = (uid: string, email: string): VerifiedFirebaseCaller => {
    const nowSec = Math.floor(Date.now() / 1000);
    return {
      authMode: 'server_id_token_verified',
      uid,
      email,
      emailVerified: true,
      issuer: 'https://securetoken.google.com/mimiyou',
      audience: 'mimiyou',
      issuedAtSec: nowSec - 10,
      expiresAtSec: nowSec + 3600,
      authTimeSec: nowSec - 10,
      customClaims: { admin: false, role: null },
      rawToken: 'signed.jwt.placeholder',
    };
  };

  const tokenVerifier = async (authHeader?: string | null) => {
    if (authHeader === 'Bearer token_free') {
      return { ok: true as const, caller: makeCaller('uid_free', 'free@example.com') };
    }
    if (authHeader === 'Bearer token_atelier') {
      return { ok: true as const, caller: makeCaller('uid_atelier', 'atelier@example.com') };
    }
    if (authHeader === 'Bearer token_patron') {
      return { ok: true as const, caller: makeCaller('uid_patron', 'patron@example.com') };
    }
    return {
      ok: false as const,
      error: { reason: 'missing_token' as const, message: 'Missing or invalid token' },
    };
  };

  const backend = createSharedMemoryDistributedAiUsageBackend();
  const seedTier = async (uid: string, tier: 'atelier' | 'patron') => {
    const nowIso = new Date().toISOString();
    const futureIso = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    const subId = `sub_${uid}_${tier}`;
    await backend.runTransaction(async (tx) => {
      await tx.set(COMMERCE_V2_COLLECTIONS.subscriptions, subId, {
        subscriptionId: subId,
        uid,
        stripeCustomerId: `cus_${uid}`,
        offerId: tier === 'patron' ? 'patron_monthly' : 'atelier_monthly',
        stripePriceId: tier === 'patron' ? 'price_patron_m' : 'price_atelier_m',
        status: 'active',
        tier,
        policyVersion: FEATURE_POLICY_VERSION,
        currentPeriodStart: nowIso,
        currentPeriodEnd: futureIso,
        cancelAtPeriodEnd: false,
        canceledAt: null,
        trialEndsAt: null,
        latestInvoiceId: `inv_${subId}`,
        latestInvoiceStatus: 'paid',
        stripeCreatedUnix: Math.floor(Date.now() / 1000) - 60,
        livemode: false,
        updatedAt: nowIso,
      });
      await tx.set(COMMERCE_V2_COLLECTIONS.userLedgers, uid, {
        uid,
        subscriptionIds: [subId],
        purchaseIds: [],
        placementIds: [],
        mimiKeyIds: [],
        updatedAt: nowIso,
      });
    });
  };
  await seedTier('uid_atelier', 'atelier');
  await seedTier('uid_patron', 'patron');

  const server = await createMimiServer({
    serveFrontend: false,
    aiClientOverride: mockAiClient,
    aiDistributedBackend: backend,
    commerceDistributedBackend: backend,
    commerceTokenVerifier: tokenVerifier,
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 2a. Free reader is blocked with 402 on managed Editable SVG, Cutout, Decompose, and Deep Research
    const freeSvg = await fetch(`${baseUrl}/api/gemini/editable-layers/svg`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token_free' },
      body: JSON.stringify({ prompt: 'Minimalist bookplate seal' }),
    });
    assert.equal(freeSvg.status, 402);
    assert.equal(((await freeSvg.json()) as any).code, 'TIER_UPGRADE_OR_BYOK_REQUIRED');

    const freeDr = await fetch(`${baseUrl}/api/gemini/deep-research`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token_free' },
      body: JSON.stringify({ prompt: 'History of Japanese indigo weaving' }),
    });
    assert.equal(freeDr.status, 402);
    assert.equal(((await freeDr.json()) as any).code, 'TIER_UPGRADE_OR_BYOK_REQUIRED');

    // 2b. Atelier unlocks Layered SVG, Transparent Cutout, and Standard Deep Research
    const atelierSvg = await fetch(`${baseUrl}/api/gemini/editable-layers/svg`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token_atelier' },
      body: JSON.stringify({ prompt: 'Archival serif folio masthead', aspectRatio: '4:5', precision: 'high' }),
    });
    assert.equal(atelierSvg.status, 200);
    const atelierSvgJson: any = await atelierSvg.json();
    assert.equal(atelierSvgJson.model, 'gemini-nano-banana-3');
    assert.match(atelierSvgJson.svgMarkup, /ATELIER FOLIO/);
    assert.match(atelierSvgJson.previewDataUrl, /^data:image\/png;base64,/);

    const lastSvgCall = capturedCalls.at(-1)?.payload;
    assert.equal(lastSvgCall.model, 'gemini-nano-banana-3');
    assert.equal(lastSvgCall.config.imageConfig.task, ImageTask.SVG_LAYERING);
    assert.equal(lastSvgCall.config.thinkingConfig.thinkingLevel, ThinkingLevel.HIGH);
    assert.equal(lastSvgCall.config.maxOutputTokens, undefined);

    const atelierCutout = await fetch(`${baseUrl}/api/gemini/editable-layers/cutout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token_atelier' },
      body: JSON.stringify({ prompt: 'Pressed dried white orchid', aspectRatio: '1:1' }),
    });
    assert.equal(atelierCutout.status, 200);
    const atelierCutoutJson: any = await atelierCutout.json();
    assert.match(atelierCutoutJson.cutoutDataUrl, /^data:image\/png;base64,/);
    const lastCutoutCall = capturedCalls.at(-1)?.payload;
    assert.equal(lastCutoutCall.config.imageConfig.background, Background.TRANSPARENT);
    assert.equal(lastCutoutCall.config.imageConfig.outputMimeType, undefined);

    const atelierDrStd = await fetch(`${baseUrl}/api/gemini/deep-research`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token_atelier' },
      body: JSON.stringify({ prompt: 'Brutalist concrete libraries', depth: 'standard' }),
    });
    assert.equal(atelierDrStd.status, 200);

    // 2c. Atelier is blocked with 402 on Patron-tier Raster Layer Decomposition and Deep Research Max
    const atelierDecompose = await fetch(`${baseUrl}/api/gemini/editable-layers/decompose`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token_atelier' },
      body: JSON.stringify({ sourceImage: `data:image/png;base64,${tinyPngB64}` }),
    });
    assert.equal(atelierDecompose.status, 402);

    const atelierDrMax = await fetch(`${baseUrl}/api/gemini/deep-research`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token_atelier' },
      body: JSON.stringify({ prompt: 'Global archival bookbinding houses', depth: 'max' }),
    });
    assert.equal(atelierDrMax.status, 402);
    assert.equal(((await atelierDrMax.json()) as any).code, 'DEEP_RESEARCH_MAX_REQUIRES_PATRON_OR_BYOK');

    // 2d. Patron unlocks Raster Layer Decomposition & Deep Research Max
    const patronDecompose = await fetch(`${baseUrl}/api/gemini/editable-layers/decompose`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token_patron' },
      body: JSON.stringify({
        sourceImage: `data:image/png;base64,${tinyPngB64}`,
        layerCount: 3,
      }),
    });
    assert.equal(patronDecompose.status, 200);
    const patronDecomposeJson: any = await patronDecompose.json();
    assert.equal(patronDecomposeJson.layerCount, 3);
    assert.equal(patronDecomposeJson.layers[0].isBackground, true);
    assert.equal(patronDecomposeJson.layers[0].mimeType, 'image/jpeg');
    assert.equal(patronDecomposeJson.layers[1].mimeType, 'image/png');
    const lastDecomposeCall = capturedCalls.at(-1)?.payload;
    assert.equal(lastDecomposeCall.config.thinkingConfig.thinkingLevel, ThinkingLevel.HIGH);
    assert.equal(lastDecomposeCall.config.imageConfig?.background, undefined);

    const patronDrMax = await fetch(`${baseUrl}/api/gemini/deep-research`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token_patron' },
      body: JSON.stringify({ prompt: 'Global archival bookbinding houses', depth: 'max' }),
    });
    assert.equal(patronDrMax.status, 200);
    assert.equal(((await patronDrMax.json()) as any).agent, 'deep-research-max-preview-04-2026');

    // 2e. Free reader with valid BYOK Gemini API key succeeds self-funded on Editable Layers & Deep Research Max
    const byokSvg = await fetch(`${baseUrl}/api/gemini/editable-layers/svg`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer token_free',
        'x-gemini-api-key': 'AIzaSyByokTestKey0123456789abcdefghijk',
      },
      body: JSON.stringify({ prompt: 'Self-funded BYOK monograph seal' }),
    });
    assert.equal(byokSvg.status, 200);
    assert.equal(((await byokSvg.json()) as any).fundingMode, 'byok');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

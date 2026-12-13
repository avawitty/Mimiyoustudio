import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { createPublicationFixtureServer as createMimiServer } from './publication-fixtures';
import {
  COMMERCE_V2_COLLECTIONS,
  createSharedMemoryDistributedAiUsageBackend,
} from '../src/services/distributedAiUsageStore';
import { buildFounderPatronEntitlement } from '../src/services/stripeCommerceService';

function createTempEnvPaths(prefix: string) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `mimi-grounding-${prefix}-`));
  return {
    commerceStorePath: path.join(dir, 'commerce.json'),
    aiUsageStorePath: path.join(dir, 'ai-usage.json'),
    publicationStorePath: path.join(dir, 'publications.json'),
    cleanup: () => fs.rmSync(dir, { recursive: true, force: true }),
  };
}

function buildMockZineJson(title = 'Grounded Brutalist Monograph') {
  return JSON.stringify({
    title,
    archetype_identity: 'Archival Field Study',
    coverImagePrompt: 'Sunlit concrete courtyard with shadow geometry, 35mm architectural photograph',
    provocation: 'What survives when concrete softens into civic memory?',
    tombstone: {
      accession_note: 'ISSUE_ID // 20260001',
      temporal_range: '2024–2026',
      material_composition: 'Board-formed concrete, weathered brass, archival rag paper',
    },
    oracular_mirror: 'Every facade remembers the weather that shaped it.',
    expanded_reflection: 'A real-time grounded examination of contemporary concrete architecture and civic reuse.',
    structuralConclusion: 'Material permanence invites iterative public care. Form endures when civic rituals evolve around it.',
    analysis: {
      visualPalette: ['#FBF9F5', '#1C1917', '#6E6A63', '#0D7A53', '#141413'],
      colorTheory: 'Limestone paper grounded against charcoal ink and oxidized copper.',
    },
    pages: [
      {
        pageNumber: 1,
        headline: 'Act I · Civic Mass',
        subhead: 'Concrete as weather instrument',
        bodyCopy: 'Contemporary civic architecture reframes raw concrete through acoustic softness and planted thresholds.',
        imagePrompt: 'Architectural interior concrete skylight casting warm shafts across travertine floor',
      },
      {
        pageNumber: 2,
        headline: 'Act II · Adaptive Reuse',
        subhead: 'Repairing twentieth-century shells',
        bodyCopy: 'Adaptive reuse studios preserve structural frames while re-tuning daylight and thermal mass.',
        imagePrompt: 'Detail of restored brutalist facade with timber window mullions and climbing greenery',
      },
      {
        pageNumber: 3,
        headline: 'Act III · Living Archive',
        subhead: 'Public memory in stone and timber',
        bodyCopy: 'What once read as austere now anchors neighborhood libraries, galleries, and acoustic halls.',
        imagePrompt: 'Evening view of a brutalist public library glowing softly with warm interior lamps',
      },
    ],
    semioticTouchpoints: {
      object: {
        title: 'Cast Aluminum Architectural Scale Ruler',
        makerOrSource: 'Studio Formwork',
        whyItMatters: 'Translates monumentality to desktop proportion.',
      },
      lexicon: {
        term: 'Béton brut',
        etymology: 'French for raw concrete',
        usage: 'Architectural finish preserving formwork grain.',
      },
      inquiry: {
        topic: 'Adaptive reuse of brutalist civic centers',
        question: 'How do contemporary architects soften raw concrete without erasing its structural honesty?',
        scryQuery: 'adaptive reuse brutalist architecture 2025 exhibition',
      },
    },
    screenwritePlate: {
      sceneTitle: 'Rain on Board-Formed Concrete',
      visualPrompt: 'Wide 35mm tracking shot of rain tracing vertical timber grain on a concrete wall',
      dialogueOrAction: 'Silence opens into footsteps echoing under a cantilevered roof.',
    },
    conclusionPlate: {
      synthesis: 'Grounded inquiry anchors formal aesthetics in living contemporary architecture.',
      openQuestions: ['Which brutalist landmarks are currently undergoing adaptive reuse?'],
    },
    voiceoverScript: 'Concrete holds the memory of the timber that cast it.',
    ambientDirection: 'Low rain on stone courtyard with distant cello harmonics.',
  });
}

test('Studio prompt bar defaults Google Search grounding ON for current cultural events & news with Live Pulse UI', () => {
  const inputStudioPath = path.resolve(process.cwd(), 'src/components/InputStudio.tsx');
  const contextPanelPath = path.resolve(process.cwd(), 'src/components/StudioContextPanel.tsx');
  const source = fs.readFileSync(inputStudioPath, 'utf8');
  const panelSource = fs.readFileSync(contextPanelPath, 'utf8');

  assert.match(source, /const \[useSearch, setUseSearch\] = useState\(true\)/);
  assert.match(source, /'cultural_news'/);
  assert.match(source, /from 'motion\/react'/);
  assert.match(source, /useReducedMotion\(\)/);
  assert.match(source, /data-testid="studio-toolbar-search-grounding-btn"/);
  assert.match(source, /data-testid="studio-search-grounding-switch-track"/);
  assert.match(source, /layoutId="studio-effort-mode-pill"/);
  assert.match(source, /aria-pressed=\{useSearch\}/);
  assert.match(source, /data-testid="studio-search-grounding-status"/);
  assert.match(source, /data-testid="studio-cultural-context-fetch-btn"/);
  assert.match(source, /data-testid="studio-cultural-context-panel"/);
  assert.match(source, /handleSetSearchGrounding/);
  assert.match(panelSource, /id: 'cultural_news'/);
  assert.match(panelSource, /useReducedMotion\(\)/);
});

test('POST /api/gemini/zine and /api/gemini/cultural-context execute Google Search grounding for current cultural events & news', async (t) => {
  const envPaths = createTempEnvPaths('zine-grounding');
  const nowIso = new Date().toISOString();
  const commerceBackend = createSharedMemoryDistributedAiUsageBackend();
  const paidPatron = buildFounderPatronEntitlement('user_grounding_patron', nowIso);

  await commerceBackend.runTransaction(async (tx) => {
    await tx.set(COMMERCE_V2_COLLECTIONS.subscriptions, 'sub_grounding_patron', {
      subscriptionId: 'sub_grounding_patron',
      stripeSubscriptionId: 'sub_grounding_patron',
      uid: 'user_grounding_patron',
      tier: 'patron',
      status: 'active',
      stripeCustomerId: 'cus_grounding_patron',
      createdAt: nowIso,
      updatedAt: nowIso,
    });
    await tx.set(COMMERCE_V2_COLLECTIONS.userLedgers, 'user_grounding_patron', {
      uid: 'user_grounding_patron',
      subscriptionIds: ['sub_grounding_patron'],
      purchaseIds: [],
      placementIds: [],
      mimiKeyIds: [],
      updatedAt: nowIso,
    });
    await tx.set(COMMERCE_V2_COLLECTIONS.entitlements, 'user_grounding_patron', paidPatron);
  });

  const recordedCalls: Array<{ model: string; config?: any; contents?: any }> = [];
  const mockAi = {
    models: {
      generateContent: async (req: any) => {
        recordedCalls.push({ model: req.model, config: req.config, contents: req.contents });
        const hasGoogleSearchTool = Array.isArray(req.config?.tools)
          && req.config.tools.some((tool: any) => Boolean(tool?.googleSearch));
        if (hasGoogleSearchTool) {
          const promptStr = typeof req.contents === 'string' ? req.contents : JSON.stringify(req.contents);
          const isBriefCall = /SUMMARY:/i.test(promptStr);
          return {
            text: isBriefCall
              ? `SUMMARY: Venice Architecture Biennale 2026 and London's Barbican renewal highlight living adaptive reuse of brutalist concrete civic spaces.\nHIGHLIGHTS:\n- Venice Architecture Biennale 2026 opens concrete stewardship pavilion\n- Barbican Centre renewal releases 2026 acoustic restoration timeline`
              : 'Verified 2026 architectural exhibitions highlight adaptive reuse of brutalist concrete civic halls in London and Zurich.',
            candidates: [
              {
                groundingMetadata: {
                  webSearchQueries: [
                    'Venice Architecture Biennale 2026 brutalist adaptive reuse',
                    'Barbican Centre renewal 2026',
                  ],
                  groundingChunks: [
                    {
                      web: {
                        title: 'Barbican Renewal Exhibition 2026',
                        uri: 'https://www.barbican.org.uk/renewal-2026',
                      },
                    },
                    {
                      web: {
                        title: 'Barbican Renewal Exhibition 2026 (Duplicate)',
                        uri: 'https://www.barbican.org.uk/renewal-2026',
                      },
                    },
                    {
                      web: {
                        title: 'ETH Zurich Concrete Adaptive Reuse',
                        uri: 'https://arch.ethz.ch/concrete-reuse',
                      },
                    },
                  ],
                },
              },
            ],
            usageMetadata: { promptTokenCount: 80, candidatesTokenCount: 45 },
          };
        }
        const promptStr = typeof req.contents === 'string' ? req.contents : JSON.stringify(req.contents);
        if (/Return strict JSON with keys "summary"/i.test(promptStr)) {
          return {
            text: JSON.stringify({
              summary: 'Contemporary architectural discourse reframes brutalist concrete around adaptive reuse and civic memory.',
              highlights: ['Adaptive reuse of post-war civic halls', 'Low-carbon concrete stewardship'],
            }),
            usageMetadata: { promptTokenCount: 90, candidatesTokenCount: 55 },
          };
        }
        return {
          text: buildMockZineJson('Adaptive Brutalism: Live Grounded Issue'),
          usageMetadata: { promptTokenCount: 240, candidatesTokenCount: 310 },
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
      const token = String(authHeader || '').replace(/^Bearer\s+/i, '').trim();
      if (token === 'tok_grounding_patron') {
        return {
          ok: true as const,
          caller: {
            uid: 'user_grounding_patron',
            email: 'patron@example.com',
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
      }
      return {
        ok: false as const,
        status: 401,
        error: {
          reason: 'invalid_signature' as const,
          message: 'Invalid token',
        },
      };
    },
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  t.after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    envPaths.cleanup();
  });

  // 1. Live Studio Cultural Events & News Pulse endpoint uses Google Search grounding
  const pulseResp = await fetch(`${baseUrl}/api/gemini/cultural-context`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer tok_grounding_patron',
    },
    body: JSON.stringify({
      query: 'brutalist civic architecture adaptive reuse',
      tone: 'Editorial',
    }),
  });
  assert.equal(pulseResp.status, 200);
  const pulseBody: any = await pulseResp.json();
  assert.equal(pulseBody.provider, 'google-search');
  assert.match(pulseBody.summary, /Venice Architecture Biennale/i);
  assert.equal(pulseBody.highlights.length, 2);
  assert.equal(pulseBody.sources.length, 2);
  assert.equal(pulseBody.sources[0].domain, 'barbican.org.uk');
  assert.equal(pulseBody.searchQueries?.length, 2);

  // 2. Explicit useSearch: true in Lite mode must invoke Google Search grounding with cultural events & news focus
  recordedCalls.length = 0;
  const groundedResp = await fetch(`${baseUrl}/api/gemini/zine`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer tok_grounding_patron',
    },
    body: JSON.stringify({
      text: 'Adaptive reuse of brutalist concrete civic halls',
      tone: 'Editorial',
      options: {
        useSearch: true,
        liteMode: true,
        compositionMode: 'lite',
        studioConfig: {
          studio: {
            grounding: {
              enabled: true,
              sources: ['cultural_news', 'web'],
              researchDepth: 'quick',
              requireCitations: true,
            },
          },
        },
      },
    }),
  });

  assert.equal(groundedResp.status, 200);
  const groundedBody: any = await groundedResp.json();
  const searchCallsOn = recordedCalls.filter(
    (c) => Array.isArray(c.config?.tools) && c.config.tools.some((tool: any) => Boolean(tool?.googleSearch))
  );
  assert.equal(searchCallsOn.length, 1, 'Expected Google Search grounding tool call when useSearch=true in Lite mode');
  assert.match(String(searchCallsOn[0].contents), /current cultural events/i);
  assert.equal(groundedBody.generationMetrics?.searchGroundingUsed, true);
  assert.equal(groundedBody.generationMetrics?.searchGroundingCount, 2, 'Duplicate grounding URLs should be deduplicated');
  assert.equal(groundedBody.generationMetrics?.groundingQueries?.length, 2);
  assert.ok(Array.isArray(groundedBody.referenceLedger), 'referenceLedger should be populated with grounded sources');
  assert.equal(groundedBody.referenceLedger.length, 2);
  assert.equal(groundedBody.referenceLedger[0].uri, 'https://www.barbican.org.uk/renewal-2026');
  assert.equal(groundedBody.referenceLedger[1].uri, 'https://arch.ethz.ch/concrete-reuse');

  // 3. useSearch: false in Lite mode must NOT invoke Google Search grounding
  recordedCalls.length = 0;
  const ungroundedResp = await fetch(`${baseUrl}/api/gemini/zine`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer tok_grounding_patron',
    },
    body: JSON.stringify({
      text: 'Adaptive reuse of brutalist concrete civic halls',
      tone: 'Editorial',
      options: {
        useSearch: false,
        liteMode: true,
        compositionMode: 'lite',
      },
    }),
  });

  assert.equal(ungroundedResp.status, 200);
  const ungroundedBody: any = await ungroundedResp.json();
  const searchCallsOff = recordedCalls.filter(
    (c) => Array.isArray(c.config?.tools) && c.config.tools.some((tool: any) => Boolean(tool?.googleSearch))
  );
  assert.equal(searchCallsOff.length, 0, 'Expected zero Google Search grounding calls when useSearch=false');
  assert.equal(ungroundedBody.generationMetrics?.searchGroundingUsed, false);
  assert.equal(ungroundedBody.generationMetrics?.searchGroundingCount, 0);

  // 4. Guest text preview with kind="cultural-context" and kind="zine" must never invoke paid Google Search tool
  recordedCalls.length = 0;
  const guestPulseResp = await fetch(`${baseUrl}/api/guest/text-preview`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      kind: 'cultural-context',
      query: 'Brutalist concrete architecture',
      tone: 'Editorial',
    }),
  });
  assert.equal(guestPulseResp.status, 200);
  const guestPulseBody: any = await guestPulseResp.json();
  assert.equal(guestPulseBody.provider, 'wikipedia-free');
  assert.ok(typeof guestPulseBody.summary === 'string' && guestPulseBody.summary.length > 10);

  const guestResp = await fetch(`${baseUrl}/api/guest/text-preview`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      kind: 'zine',
      text: 'Brutalist concrete architecture',
      tone: 'Editorial',
      useSearch: true,
    }),
  });
  assert.equal(guestResp.status, 200);
  const guestBody: any = await guestResp.json();
  const paidGuestSearchCalls = recordedCalls.filter(
    (c) => Array.isArray(c.config?.tools) && c.config.tools.some((tool: any) => Boolean(tool?.googleSearch))
  );
  assert.equal(paidGuestSearchCalls.length, 0, 'Guest preview must not trigger paid Google Search tool');
  assert.equal(guestBody.generationMetrics?.searchGroundingUsed, true);
});

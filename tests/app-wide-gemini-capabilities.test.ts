import test from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { createMimiServer } from '../server';
import {
  COMMERCE_V2_COLLECTIONS,
  createSharedMemoryDistributedAiUsageBackend,
} from '../src/services/distributedAiUsageStore';
import { FEATURE_POLICIES, FEATURE_POLICY_VERSION } from '../src/data/commercialCatalog';
import type { VerifiedFirebaseCaller } from '../src/services/firestoreV2AuthPoC';
import {
  extractDeepResearchSnapshot,
  rankByCosineSimilarity,
  resolveSupportedDocumentMimeType,
  SUPPORTED_DOCUMENT_MIME_TYPES,
  validateDecisionRequest,
} from '../src/services/geminiCapabilitiesServer';
import { resolveCapabilityRoute } from '../src/services/aiCapabilityRegistry';

test('1. Pure capability helpers validate DOCX/XLSX/PPTX/PDF MIME types, Decisions schemas, cosine ranking, and multi-step Deep Research output', () => {
  assert.equal(resolveSupportedDocumentMimeType('', 'report.pdf'), SUPPORTED_DOCUMENT_MIME_TYPES.pdf);
  assert.equal(resolveSupportedDocumentMimeType('', 'brief.docx'), SUPPORTED_DOCUMENT_MIME_TYPES.docx);
  assert.equal(resolveSupportedDocumentMimeType('', 'budget.xlsx'), SUPPORTED_DOCUMENT_MIME_TYPES.xlsx);
  assert.equal(resolveSupportedDocumentMimeType('', 'deck.pptx'), SUPPORTED_DOCUMENT_MIME_TYPES.pptx);
  assert.equal(resolveSupportedDocumentMimeType('application/zip', 'archive.zip'), null);

  assert.equal(resolveCapabilityRoute('calibrated_decisions').model, 'gemini-decision-1');
  assert.equal(resolveCapabilityRoute('document_analysis').model, 'gemini-4-hydrogen');
  assert.equal(resolveCapabilityRoute('deep_research').model, 'deep-research-preview-04-2026');
  assert.equal(resolveCapabilityRoute('semantic_embeddings').model, 'gemini-embedding-2');

  const validPreset = validateDecisionRequest({
    input: 'An editorial monograph on Carlo Scarpa concrete joints and Venetian tides.',
    preset: 'studio_inquiry_routing',
  });
  assert.equal(validPreset.ok, true);

  const invalidKey = validateDecisionRequest({
    input: 'Test draft',
    questions: { 'bad key with spaces': { type: 'noul', instructions: 'Valid?' } },
  });
  assert.equal(invalidKey.ok, false);

  const ranked = rankByCosineSimilarity({
    queryVector: [1, 0, 0],
    candidates: [
      { id: 'orthogonal', vector: [0, 1, 0], modalities: ['text'] },
      { id: 'exact', vector: [1, 0, 0], modalities: ['text', 'image'] },
      { id: 'partial', vector: [0.8, 0.6, 0], modalities: ['audio'] },
    ],
  });
  assert.deepEqual(
    ranked.map((r) => r.id),
    ['exact', 'partial', 'orthogonal']
  );
  assert.equal(ranked[0].matchPercent, 100);
  assert.equal(ranked[1].matchPercent, 80);

  // Verify Deep Research combines ALL model_output steps (never truncated to last step)
  const snapshot = extractDeepResearchSnapshot({
    id: 'int_dr_1',
    status: 'completed',
    output_text: 'ONLY_LAST_SECTION',
    steps: [
      {
        type: 'thought',
        signature: 'sig_1',
        summary: [{ type: 'text', text: 'Planning archival queries on Venetian modernism.' }],
      },
      {
        type: 'google_search_call',
        arguments: { queries: ['Carlo Scarpa Fondazione Querini Stampalia'] },
      },
      {
        type: 'google_search_result',
        result: [{ title: 'Querini Stampalia', url: 'https://www.querinistampalia.org/' }],
      },
      {
        type: 'model_output',
        content: [{ type: 'text', text: '# Part 1: Architectural Context' }],
      },
      {
        type: 'model_output',
        content: [{ type: 'text', text: '# Part 2: Material Synthesis [Archive](https://example.org/scarpa)' }],
      },
    ],
  });
  assert.match(snapshot.fullReportText, /Part 1: Architectural Context/);
  assert.match(snapshot.fullReportText, /Part 2: Material Synthesis/);
  assert.equal(snapshot.steps[0].detail, 'Planning archival queries on Venetian modernism.');
  assert.equal(snapshot.citations.length, 2);
});

test('2. Live server integration verifies Decisions API (gemini-decision-1), Document Analysis (gemini-4-hydrogen), Multimodal Match (gemini-embedding-2), and Deep Research (deep-research-preview-04-2026) with auth & owner isolation', async () => {
  const capturedCalls: Array<{ route: string; payload: any }> = [];

  const mockAiClient: any = {
    decisions: {
      create: async (payload: any) => {
        capturedCalls.push({ route: 'decisions.create', payload });
        return {
          answers: {
            recommended_format: {
              type: 'choice',
              choice: 'zine',
              probabilities: { zine: 0.88, essay: 0.12 },
              confidence: 0.88,
            },
            needs_deep_research: {
              type: 'noul',
              noul: 0.81,
              confidence: 0.81,
            },
            editorial_readiness: {
              type: 'score',
              score: 2.4,
              legend: { '0': 'Raw spark', '1': 'Working', '2': 'Developed', '3': 'Publication-ready' },
              probabilities: { '0': 0.02, '1': 0.08, '2': 0.4, '3': 0.5 },
              confidence: 0.5,
            },
          },
          usage: { total_input_tokens: 120, total_output_tokens: 0, total_tokens: 120 },
        };
      },
    },
    models: {
      generateContent: async (payload: any) => {
        capturedCalls.push({ route: 'models.generateContent', payload });
        const promptPart = payload.contents?.parts?.find((p: any) => typeof p.text === 'string')?.text || '';
        if (promptPart.includes('User question:')) {
          return {
            text: JSON.stringify({
              answer: 'The Q4 textile budget is $42,000 across three Italian mills.',
              citations: [{ location: 'Sheet 1, Row 12', excerpt: 'Q4 Total Textile Allocation: $42,000' }],
              confidence: 'high',
            }),
          };
        }
        return {
          text: JSON.stringify({
            title: 'Atelier Material Ledger',
            documentType: 'Spreadsheet',
            summary: 'Summarizes Q4 archival textile procurement across three mills.',
            keyPoints: ['Total allocation is $42,000', 'Biella wool accounts for 60%'],
            extractedData: [{ label: 'Q4 Budget', value: '$42,000', location: 'Sheet 1' }],
            entities: ['Biella Mill', 'Veneto Loom'],
            editorialAngles: ['Slow Provenance in Contemporary Wool'],
            suggestedQuestions: ['What is the Q4 textile budget?'],
          }),
        };
      },
      embedContent: async (payload: any) => {
        capturedCalls.push({ route: 'models.embedContent', payload });
        return {
          embeddings: [
            { values: [1, 0, 0, 0] }, // query
            { values: [0.1, 0.99, 0, 0] }, // cand 1
            { values: [0.98, 0.2, 0, 0] }, // cand 2 (best match)
          ],
        };
      },
    },
    interactions: {
      create: async (payload: any) => {
        capturedCalls.push({ route: 'interactions.create', payload });
        return {
          id: 'inter_dr_test_001',
          status: 'in_progress',
          steps: [
            {
              type: 'thought',
              signature: 'sig_plan',
              summary: [{ type: 'text', text: 'Investigating Japanese raw denim shuttle looms.' }],
            },
          ],
        };
      },
      get: async (id: string) => {
        capturedCalls.push({ route: 'interactions.get', payload: { id } });
        return {
          id,
          status: 'completed',
          steps: [
            {
              type: 'google_search_result',
              result: [{ title: 'Kojima Denim Guild', url: 'https://kojima.example.org/looms' }],
            },
            {
              type: 'model_output',
              content: [{ type: 'text', text: 'Section 1: Okayama shuttle loom heritage.' }],
            },
            {
              type: 'model_output',
              content: [{ type: 'text', text: 'Section 2: Contemporary indigo dyeing techniques.' }],
            },
          ],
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
    if (authHeader === 'Bearer token_user_a') {
      return { ok: true as const, caller: makeCaller('user_a', 'a@example.com') };
    }
    if (authHeader === 'Bearer token_user_b') {
      return { ok: true as const, caller: makeCaller('user_b', 'b@example.com') };
    }
    return {
      ok: false as const,
      error: { reason: 'missing_token' as const, message: 'Missing or invalid token' },
    };
  };

  const backend = createSharedMemoryDistributedAiUsageBackend();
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
    // 2a. Unauthenticated request blocked with 401 before upstream dispatch
    const unauthRes = await fetch(`${baseUrl}/api/gemini/decisions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ input: 'Test', preset: 'studio_inquiry_routing' }),
    });
    assert.equal(unauthRes.status, 401);

    // 2b. Calibrated Decisions (gemini-decision-1)
    const decRes = await fetch(`${baseUrl}/api/gemini/decisions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer token_user_a',
      },
      body: JSON.stringify({
        input: 'A multi-plate zine on raw linen and Venetian tidal light.',
        preset: 'studio_inquiry_routing',
      }),
    });
    assert.equal(decRes.status, 200);
    const decJson: any = await decRes.json();
    assert.equal(decJson.model, 'gemini-decision-1');
    assert.equal(decJson.totalOutputTokens, 0);
    assert.equal(decJson.answers.recommended_format.choice, 'zine');
    const decCall = capturedCalls.find((c) => c.route === 'decisions.create');
    assert.equal(decCall?.payload.model, 'gemini-decision-1');

    // 2c. Document Analysis (.xlsx summary + grounded Q&A via gemini-4-hydrogen)
    const fakeXlsxB64 = Buffer.from('PK\x03\x04mock-xlsx-payload').toString('base64');
    const docRes = await fetch(`${baseUrl}/api/gemini/analyze-document`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer token_user_a',
      },
      body: JSON.stringify({
        fileName: 'q4-textiles.xlsx',
        fileData: fakeXlsxB64,
      }),
    });
    assert.equal(docRes.status, 200);
    const docJson: any = await docRes.json();
    assert.equal(docJson.model, 'gemini-4-hydrogen');
    assert.equal(docJson.mimeType, SUPPORTED_DOCUMENT_MIME_TYPES.xlsx);
    assert.equal(docJson.analysis.title, 'Atelier Material Ledger');

    const qaRes = await fetch(`${baseUrl}/api/gemini/analyze-document`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer token_user_a',
      },
      body: JSON.stringify({
        fileName: 'q4-textiles.xlsx',
        fileData: fakeXlsxB64,
        question: 'What is the Q4 textile budget?',
      }),
    });
    assert.equal(qaRes.status, 200);
    const qaJson: any = await qaRes.json();
    assert.equal(qaJson.mode, 'qa');
    assert.match(qaJson.qa.answer, /\$42,000/);

    // 2d. Multimodal Smart Match (gemini-embedding-2)
    const matchRes = await fetch(`${baseUrl}/api/gemini/semantic-match`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer token_user_a',
      },
      body: JSON.stringify({
        query: {
          id: 'q',
          text: 'indigo selvedge denim',
          imageBase64: 'data:image/png;base64,iVBORw0KGgo=',
        },
        candidates: [
          { id: 'item_silk', text: 'ivory charmeuse gown' },
          { id: 'item_denim', text: 'raw okayama selvedge indigo jacket' },
        ],
      }),
    });
    assert.equal(matchRes.status, 200);
    const matchJson: any = await matchRes.json();
    assert.equal(matchJson.model, 'gemini-embedding-2');
    assert.equal(matchJson.matches[0].id, 'item_denim');
    assert.ok(matchJson.matches[0].matchPercent > matchJson.matches[1].matchPercent);

    // 2e. Deep Research requires Atelier membership (402 on free_reader) then succeeds with Atelier + owner isolation
    const drFreeBlocked = await fetch(`${baseUrl}/api/gemini/deep-research`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer token_user_a',
      },
      body: JSON.stringify({
        prompt: 'Trace Okayama shuttle-loom selvedge denim mills.',
        collaborativePlanning: false,
      }),
    });
    assert.equal(drFreeBlocked.status, 402);

    const nowIso = new Date().toISOString();
    const futureIso = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    await backend.runTransaction(async (tx) => {
      await tx.set(COMMERCE_V2_COLLECTIONS.subscriptions, 'sub_user_a_atelier', {
        subscriptionId: 'sub_user_a_atelier',
        uid: 'user_a',
        stripeCustomerId: 'cus_user_a',
        offerId: 'atelier_monthly',
        stripePriceId: 'price_atelier_m',
        status: 'active',
        tier: 'atelier',
        policyVersion: FEATURE_POLICY_VERSION,
        currentPeriodStart: nowIso,
        currentPeriodEnd: futureIso,
        cancelAtPeriodEnd: false,
        canceledAt: null,
        trialEndsAt: null,
        latestInvoiceId: 'inv_user_a',
        latestInvoiceStatus: 'paid',
        stripeCreatedUnix: Math.floor(Date.now() / 1000) - 60,
        livemode: false,
        updatedAt: nowIso,
      });
      await tx.set(COMMERCE_V2_COLLECTIONS.userLedgers, 'user_a', {
        uid: 'user_a',
        subscriptionIds: ['sub_user_a_atelier'],
        purchaseIds: [],
        placementIds: [],
        mimiKeyIds: [],
        updatedAt: nowIso,
      });
    });

    const drStart = await fetch(`${baseUrl}/api/gemini/deep-research`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer token_user_a',
      },
      body: JSON.stringify({
        prompt: 'Trace Okayama shuttle-loom selvedge denim mills.',
        collaborativePlanning: false,
      }),
    });
    assert.equal(drStart.status, 200);
    const drStartJson: any = await drStart.json();
    assert.equal(drStartJson.interactionId, 'inter_dr_test_001');
    assert.equal(drStartJson.agent, 'deep-research-preview-04-2026');

    const drPoll = await fetch(`${baseUrl}/api/gemini/deep-research/inter_dr_test_001`, {
      method: 'GET',
      headers: { Authorization: 'Bearer token_user_a' },
    });
    assert.equal(drPoll.status, 200);
    const drPollJson: any = await drPoll.json();
    assert.equal(drPollJson.status, 'completed');
    assert.match(drPollJson.fullReportText, /Section 1/);
    assert.match(drPollJson.fullReportText, /Section 2/);
    assert.equal(drPollJson.citations[0].uri, 'https://kojima.example.org/looms');

    // Follow-up grounded in the completed Deep Research interaction
    const drFollowUp = await fetch(`${baseUrl}/api/gemini/deep-research`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer token_user_a',
      },
      body: JSON.stringify({
        prompt: 'What are the key takeaways on shuttle looms?',
        previousInteractionId: 'inter_dr_test_001',
        followUp: true,
      }),
    });
    assert.equal(drFollowUp.status, 200);
    const drFollowUpJson: any = await drFollowUp.json();
    assert.equal(drFollowUpJson.agent, 'gemini-4-neon');
    assert.equal(drFollowUpJson.isFollowUp, true);
    const followUpCreateCall = capturedCalls
      .filter((c) => c.route === 'interactions.create')
      .at(-1);
    assert.equal(followUpCreateCall?.payload.model, 'gemini-4-neon');
    assert.equal(followUpCreateCall?.payload.previous_interaction_id, undefined);
    assert.match(String(followUpCreateCall?.payload.input || ''), /Okayama shuttle loom heritage/);

    // Cross-account polling must fail closed with 403
    const drCrossUser = await fetch(`${baseUrl}/api/gemini/deep-research/inter_dr_test_001`, {
      method: 'GET',
      headers: { Authorization: 'Bearer token_user_b' },
    });
    assert.equal(drCrossUser.status, 403);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

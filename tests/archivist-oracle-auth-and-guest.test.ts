import test from 'node:test';
import assert from 'node:assert/strict';
import {
  runArchivistOracleDialogue,
  synthesizeArchivistOracleVectors,
  analyzeDarkroomArtDirection,
} from '../src/services/geminiService';
import type { ArchivistOracleContextSnapshot } from '../src/types';

const SAMPLE_CONTEXT: ArchivistOracleContextSnapshot = {
  zineId: 'zine_porcelain_01',
  title: 'The First Manifestation — Reigning in Silence',
  tone: 'Editorial',
  activeSectionLabel: 'Cover & Full Issue',
  seedPrompt: 'Porcelain stillness and architectural cladding',
  oracularMirror: 'Before Mimi had a face, Mimi had a resemblance.',
  structuralConclusion: 'Where does restraint become refusal?',
  activePlate: {
    label: 'Plate 01',
    headline: 'Plate I · Porcelain Geometry',
    subhead: 'Tactile stillness',
    bodyExcerpt: 'Matte glazed bisque meets raw limestone.',
    imagePrompt: 'Minimal editorial photograph of glazed porcelain in side daylight.',
  },
  plateInventory: [
    {
      label: 'Plate 01',
      headline: 'Plate I · Porcelain Geometry',
      summary: 'Matte glazed bisque meets raw limestone.',
    },
  ],
  semioticTouchpoints: [
    {
      category: 'Object',
      title: 'Glazed Bisque Porcelain',
      note: 'Architectural shell with restrained matte luster.',
    },
  ],
  materialCues: ['Porcelain', 'Travertine'],
  referenceLinks: [],
  loadedSummaryChips: ['Cover & Full Issue', '1 Plate'],
};

test('runArchivistOracleDialogue routes unsigned visitors through /api/guest/text-preview without leaking Missing Firebase ID token', async (t) => {
  const originalFetch = globalThis.fetch;
  const calls: Array<{ url: string; body: any }> = [];

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    calls.push({ url, body });

    if (url === '/api/guest/text-preview') {
      return Response.json({
        mode: 'dialogue',
        model: 'gemini-3.1-flash-lite',
        data: {
          archivistReply: 'Plate I relies on porcelain stillness as a structural anchor.',
          oracleReply: 'Fracture that matte calm with specular glare.',
          userInvitation: 'Which material tension pulls you harder right now?',
          referencedMaterials: ['Plate I · Porcelain Geometry'],
          suggestedReplies: ['Push into specular glare', 'Keep the matte calm'],
        },
      });
    }
    return Response.json(
      { error: 'Missing Firebase ID token.', code: 'missing_token' },
      { status: 401 }
    );
  }) as typeof fetch;

  t.after(() => {
    globalThis.fetch = originalFetch;
  });

  const result = await runArchivistOracleDialogue({
    pageContext: SAMPLE_CONTEXT,
    history: [],
    userPrompt: '',
    addressTo: 'both',
  });

  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, '/api/guest/text-preview');
  assert.equal(calls[0].body.kind, 'archivist-oracle');
  assert.equal(calls[0].body.mode, 'dialogue');
  assert.match(result.archivistReply, /Plate I/);
  assert.match(result.oracleReply, /specular glare/);
});

test('synthesizeArchivistOracleVectors maps guest cap / 401 into actionable AUTH_REQUIRED error rather than raw Missing Firebase ID token', async (t) => {
  const originalFetch = globalThis.fetch;

  globalThis.fetch = (async () =>
    Response.json(
      {
        error: 'You’ve used today’s 5 signed-out text previews. Sign in (free) for your personal allowance.',
        code: 'GUEST_PREVIEW_CAP_REACHED',
      },
      { status: 429 }
    )) as typeof fetch;

  t.after(() => {
    globalThis.fetch = originalFetch;
  });

  await assert.rejects(
    () =>
      synthesizeArchivistOracleVectors({
        pageContext: SAMPLE_CONTEXT,
        history: [{ speaker: 'user', text: 'hi' }],
      }),
    (err: any) => {
      assert.equal(err.code, 'AUTH_REQUIRED');
      assert.doesNotMatch(err.message, /Missing Firebase ID token/i);
      assert.match(err.message, /Sign in/i);
      return true;
    }
  );
});

test('analyzeDarkroomArtDirection routes unsigned text-only briefs via /api/guest/text-preview and maps 401 image critique to AUTH_REQUIRED', async (t) => {
  const originalFetch = globalThis.fetch;
  const calls: Array<{ url: string; body: any }> = [];

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    calls.push({ url, body });

    if (url === '/api/guest/text-preview' && body.kind === 'darkroom-brief') {
      return Response.json({
        artDirectionSummary: 'Warm travertine minimalism with silver-gelatin falloff.',
        compositionDirection: 'Off-center architectural frame with generous upper margin.',
        materialsAndTexture: 'Raw travertine, fine 400-ISO silver grain.',
        lightingDirection: 'Low oblique north window light.',
        cameraAndFraming: '50mm medium format, eye-level.',
        moodAndAtmosphere: 'Quiet, austere, tactile.',
        suggestedPalette: ['#FBF9F5', '#141413', '#8B7D6B'],
      });
    }
    return Response.json(
      { error: 'Missing Firebase ID token.', code: 'missing_token' },
      { status: 401 }
    );
  }) as typeof fetch;

  t.after(() => {
    globalThis.fetch = originalFetch;
  });

  // 1. Text-only brief succeeds for unsigned visitor via guest text preview
  const briefRes = await analyzeDarkroomArtDirection({
    brief: 'Warm travertine gallery minimalism with oblique morning daylight',
  });
  assert.equal(calls[0].url, '/api/guest/text-preview');
  assert.equal(calls[0].body.kind, 'darkroom-brief');
  assert.match(briefRes.artDirectionSummary, /travertine/i);

  // 2. Image-backed vision request when signed out throws clean AUTH_REQUIRED (never raw token message)
  await assert.rejects(
    () =>
      analyzeDarkroomArtDirection({
        imageUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
        brief: 'Inspect lighting',
      }),
    (err: any) => {
      assert.equal(err.code, 'AUTH_REQUIRED');
      assert.doesNotMatch(err.message, /Missing Firebase ID token/i);
      assert.match(err.message, /Sign in with Google/i);
      return true;
    }
  );
});

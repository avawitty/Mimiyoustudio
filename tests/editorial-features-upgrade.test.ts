import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_NARRATIVE_VOICE_CALIBRATION,
  NARRATIVE_VOICE_PRESETS,
  buildNarrativeVoicePreview,
  compileNarrativeVoiceDirective,
  normalizeNarrativeVoice,
} from '../src/utils/narrativeVoiceCalibrator';
import {
  enrichSemioticTouchpointsWithGroundingLinks,
  sanitizeExternalGroundingUrl,
} from '../src/utils/semioticGrounding';
import {
  buildDefaultSemioticTouchpoints,
  buildFallbackZine,
  compileStyleDna,
  compileTailorGuidePromptBlocks,
} from '../src/utils/zineLogic';
import { DEFAULT_CALIBRATION } from '../src/utils/tailorDefaults';
import { createMimiServer } from '../server';
import { createSharedMemoryDistributedAiUsageBackend } from '../src/services/distributedAiUsageStore';
import type { VerifiedFirebaseCaller } from '../src/services/firestoreV2AuthPoC';

function makeCaller(overrides: Partial<VerifiedFirebaseCaller> = {}): VerifiedFirebaseCaller {
  const nowSec = Math.floor(Date.now() / 1000);
  return {
    authMode: 'server_id_token_verified',
    uid: 'user_editorial_test',
    email: 'editor@mimi.you',
    emailVerified: true,
    issuer: 'https://securetoken.google.com/mimiyou',
    audience: 'mimiyou',
    issuedAtSec: nowSec - 10,
    expiresAtSec: nowSec + 3600,
    authTimeSec: nowSec - 10,
    customClaims: { admin: false, role: null },
    rawToken: 'signed.jwt.placeholder',
    ...overrides,
  };
}

test('Narrative Voice Calibrator — clamps axes, builds distinct previews, and compiles into StyleDNA & Tailor prompt blocks', () => {
  const normalized = normalizeNarrativeVoice({
    perspective: 'first_person',
    cadence: 150,
    stance: -10,
    lexicalDensity: 75,
    rhetoricalHeat: 80,
    archetypePreset: 'custom',
  });
  assert.equal(normalized.cadence, 100);
  assert.equal(normalized.stance, 0);
  assert.equal(normalized.perspective, 'first_person');

  const archivistPreview = buildNarrativeVoicePreview(NARRATIVE_VOICE_PRESETS[0].values, ['Chic']);
  const criticPreview = buildNarrativeVoicePreview(NARRATIVE_VOICE_PRESETS[2].values, ['Cynical']);
  assert.notEqual(archivistPreview, criticPreview);
  assert.match(archivistPreview, /^We observe how/);
  assert.match(criticPreview, /^The record shows how/);

  const directive = compileNarrativeVoiceDirective(normalized, ['Chic', 'Cryptic']);
  assert.match(directive, /NARRATIVE VOICE CALIBRATION/);
  assert.match(directive, /first-person essayist/i);
  assert.match(directive, /Chic \/ Cryptic/);

  const dna = compileStyleDna({
    ...DEFAULT_CALIBRATION,
    narrativeVoice: normalized,
  });
  assert.equal(dna.narrativeVoice?.perspective, 'first_person');
  assert.match(dna.narrativeVoiceDirective || '', /NARRATIVE VOICE CALIBRATION/);

  const promptBlocks = compileTailorGuidePromptBlocks({
    enabled: true,
    applyToText: true,
    applyToImages: false,
    applyToSuggestions: false,
    applyBrandLikeness: false,
    calibration: {
      ...DEFAULT_CALIBRATION,
      narrativeVoice: normalized,
    },
    styleDna: dna,
  });
  assert.match(promptBlocks.textDirective, /NARRATIVE VOICE CALIBRATION/);
});

test('Semiotic Grounding — blocks unsafe URL schemes and attaches valid outside links to Item, Word, and Concept', () => {
  assert.equal(sanitizeExternalGroundingUrl('javascript:alert(1)'), undefined);
  assert.equal(sanitizeExternalGroundingUrl('data:text/html,<h1>x</h1>'), undefined);
  assert.equal(
    sanitizeExternalGroundingUrl('https://www.moma.org/collection/works/123'),
    'https://www.moma.org/collection/works/123'
  );

  const base = buildDefaultSemioticTouchpoints(
    'Brutalist Concrete Glass Pavilion',
    'Academic',
    'Raw concrete and acoustic glass in Kyoto'
  );
  // Every default touchpoint must carry safe external https links across all 3 slots
  assert.ok(base.object.sourceUri?.startsWith('https://'));
  assert.ok(base.lexicon.sourceUri?.startsWith('https://'));
  assert.ok(base.inquiry.sourceUri?.startsWith('https://'));

  // Enrich with verified grounding chunks and unsafe existing URL
  const enriched = enrichSemioticTouchpointsWithGroundingLinks(
    {
      ...base,
      object: {
        ...base.object,
        title: 'Noguchi Akari 1A Paper Lamp',
        sourceUri: 'javascript:evil()',
      },
      lexicon: {
        ...base.lexicon,
        term: 'Chiaroscuro',
        sourceUri: undefined,
      },
      inquiry: {
        ...base.inquiry,
        fieldOrTopic: 'Japanese Metabolism Architecture',
        sourceUri: undefined,
        searchGroundingSources: [],
      },
    },
    [
      {
        title: 'Isamu Noguchi Akari 1A Table Lamp — Noguchi Museum Shop',
        uri: 'https://shop.noguchi.org/products/akari-1a',
      },
      {
        title: 'Metabolism (architecture) — Wikipedia',
        uri: 'https://en.wikipedia.org/wiki/Metabolism_(architecture)',
      },
    ]
  );

  assert.equal(enriched.object.sourceUri, 'https://shop.noguchi.org/products/akari-1a');
  assert.match(enriched.lexicon.sourceUri || '', /^https:\/\/www\.etymonline\.com\//);
  assert.equal(
    enriched.inquiry.sourceUri,
    'https://en.wikipedia.org/wiki/Metabolism_(architecture)'
  );
  assert.ok((enriched.inquiry.searchGroundingSources?.length || 0) >= 1);
});

test('Fallback Zine — Biosemiotic & Obsidian Mirror are opt-in and Semiotic Touchpoints include outside links', () => {
  const defaultZine = buildFallbackZine('Late night neon rain on slate roof', 'Chic', 'tester');
  assert.equal(defaultZine.biosemioticsPlate, undefined);
  assert.equal(defaultZine.mirrorSpecimenPlate, undefined);
  assert.ok(defaultZine.semioticTouchpoints?.object.sourceUri?.startsWith('https://'));
  assert.ok(defaultZine.semioticTouchpoints?.lexicon.sourceUri?.startsWith('https://'));
  assert.ok(defaultZine.semioticTouchpoints?.inquiry.sourceUri?.startsWith('https://'));

  const optedInZine = buildFallbackZine('Late night neon rain on slate roof', 'Chic', 'tester', {
    biosemiotics: { enabled: true, mode: 'systems_analogy' },
    obsidianMirror: { enabled: true },
  });
  assert.ok(optedInZine.biosemioticsPlate);
  assert.equal(optedInZine.biosemioticsPlate?.mode, 'systems_analogy');
  assert.ok(optedInZine.mirrorSpecimenPlate);
});

test('Server /api/gemini/zine — automatic Celestial Calibration, opt-in Biosemiotics & Obsidian Mirror, enriched Semiotic Touchpoints links', async () => {
  const mockAiPayload = {
    title: 'Glass Acoustics In Winter Light',
    archetype_identity: 'The Archivist',
    structuralConclusion: 'Acoustic glass turns urban rain into a quiet interior instrument. Restraint amplifies every reflection.',
    tombstone: {
      accession_note: 'ISSUE_ID // TEST001',
      materials: 'Laminated acoustic glass, brushed steel',
      temporal_range: 'ca. 2026',
    },
    oracular_mirror: 'Silence has an index of refraction.',
    expanded_reflection: 'A study of architectural acoustics and winter daylight.',
    analysis: {
      visualPalette: ['#FAF8F5', '#141413', '#0D7A53', '#6E6A63', '#D8D3CA'],
      dominantMood: 'Measured & Luminous',
      aestheticTags: ['Acoustics', 'Glass', 'Winter'],
    },
    pages: [
      {
        pageNumber: 1,
        layoutType: 'editorial',
        headline: 'The Pane As Membrane',
        subhead: 'Act I',
        bodyCopy: 'Double glazing separates thermal climate from urban clamor.',
        imagePrompt: 'Minimalist glass facade in winter dusk',
      },
      {
        pageNumber: 2,
        layoutType: 'split-image-text',
        headline: 'Refracted Stillness',
        subhead: 'Act II',
        bodyCopy: 'Reflections layer street movement onto quiet interior plaster.',
        imagePrompt: 'Plaster wall with refracted light',
      },
    ],
    voiceoverScript: 'Silence has an index of refraction.',
    ambientDirection: 'Soft winter room tone.',
    semioticTouchpoints: {
      object: {
        title: 'Braun Dieter Rams Desk Clock',
        category: 'Industrial Object',
        provenanceOrPrice: 'c. 1971 · Matte polymer & glass',
        description: 'A quiet timepiece engineered for visual restraint.',
      },
      lexicon: {
        term: 'Diaphanous',
        partOfSpeech: 'adjective',
        etymologyOrCadence: 'Greek diaphanes (showing through)',
        definition: 'Light, delicate, and translucent enough to let form pass through.',
        contextualUsage: 'The curtain rendered afternoon traffic diaphanous.',
      },
      inquiry: {
        fieldOrTopic: 'Architectural Acoustics',
        guidingQuestion: 'How do transparent surfaces alter our perception of urban solitude?',
        suggestedScryQuery: 'architectural acoustics laminated glass modernism',
      },
    },
    screenwritePlate: {
      sceneHeading: 'INT. WINTER GALLERY - DUSK',
      setting: 'Empty plaster room overlooking rain.',
      action: 'Light shifts across laminated glass.',
      sensoryAtmosphere: 'Cool, still, resonant.',
      dialogue: [{ character: 'CURATOR', line: 'Notice what the glass refuses to admit.' }],
    },
    conclusionPlate: {
      title: 'Refractive Thresholds',
      centralQuestionRevisited: 'How do transparent surfaces alter urban solitude?',
      keyDiscoveries: ['Transparency separates visual access from acoustic intrusion.'],
      unresolvedTensions: ['Clarity versus thermal isolation.'],
      finalEditorialObservation: 'Stillness is built one millimeter of glass at a time.',
    },
    // Model returns both optional plates even when not requested; server MUST strip unless opted in!
    biosemioticsPlate: {
      mode: 'morphological',
      concept: 'Membrane Permeability',
      biologicalDefinition: 'Selective boundary filtering in living systems.',
      creativeApplication: 'Framing acoustic glass as a permeable architectural skin.',
      relationshipType: 'Morphological Vector',
    },
    mirrorSpecimenPlate: {
      title: 'Obsidian Mirror Study',
      motifTitle: 'Refracted Boundary',
      reflectiveInterpretation: 'The glass mirrors both viewer and storm.',
    },
  };

  const mockAiClient: any = {
    models: {
      generateContent: async () => ({
        text: JSON.stringify(mockAiPayload),
        usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 200, totalTokenCount: 300 },
      }),
    },
  };

  const caller = makeCaller();
  const backend = createSharedMemoryDistributedAiUsageBackend();
  const httpServer = await createMimiServer({
    serveFrontend: false,
    aiDistributedBackend: backend,
    commerceDistributedBackend: backend,
    aiClientOverride: mockAiClient,
    commerceTokenVerifier: async (authHeader?: string | null) => {
      if (authHeader === 'Bearer test.token') {
        return { ok: true, caller };
      }
      return {
        ok: false,
        error: { reason: 'missing_token', message: 'Missing or invalid token' },
      };
    },
  });

  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', () => resolve()));
  const address = httpServer.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    // 1. Default request (neither Biosemiotics nor Obsidian Mirror selected)
    const defaultRes = await fetch(`${baseUrl}/api/gemini/zine`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer test.token',
      },
      body: JSON.stringify({
        text: 'Acoustic glass in winter dusk',
        tone: 'Academic',
        options: {
          biosemiotics: { enabled: false, mode: 'morphological' },
          obsidianMirror: { enabled: false },
        },
      }),
    });
    assert.equal(defaultRes.status, 200);
    const defaultJson: any = await defaultRes.json();

    assert.equal(defaultJson.celestialCalibration?.enabled, true);
    assert.equal(defaultJson.celestialCalibration?.isUserAuthorized, true);
    assert.equal(defaultJson.celestialCalibration?.sourceKind, 'issue_creation_chart');
    assert.equal(defaultJson.celestialCalibration?.inputSnapshot, null);
    assert.equal(defaultJson.biosemioticsPlate, undefined);
    assert.equal(defaultJson.mirrorSpecimenPlate, undefined);
    assert.ok(defaultJson.semioticTouchpoints?.object?.sourceUri?.startsWith('https://'));
    assert.ok(defaultJson.semioticTouchpoints?.lexicon?.sourceUri?.startsWith('https://'));
    assert.ok(defaultJson.semioticTouchpoints?.inquiry?.sourceUri?.startsWith('https://'));

    // 2. Opt-in request (both Biosemiotics and Obsidian Mirror selected via Studio)
    const optInRes = await fetch(`${baseUrl}/api/gemini/zine`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer test.token',
      },
      body: JSON.stringify({
        text: 'Acoustic glass in winter dusk',
        tone: 'Academic',
        options: {
          biosemiotics: { enabled: true, mode: 'morphological' },
          obsidianMirror: { enabled: true },
        },
      }),
    });
    assert.equal(optInRes.status, 200);
    const optInJson: any = await optInRes.json();
    assert.ok(optInJson.biosemioticsPlate);
    assert.ok(optInJson.mirrorSpecimenPlate);
    assert.equal(optInJson.celestialCalibration?.sourceKind, 'issue_creation_chart');
  } finally {
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
  }
});

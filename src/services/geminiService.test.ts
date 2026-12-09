import test from 'node:test';
import assert from 'node:assert/strict';
import {
  compileBrandDossier,
  createZine,
  discoverWithScry,
  generateAmbientMusic,
  generateContemplativeMirrorReading,
  generateSemanticEmbeddings,
  extractTaskIntelligence,
  performDarkroomImageReading,
  performSonicDecoupling,
  transcribeAudioWithProvenance,
  ZineGenerationError,
} from './geminiService';

test('Brand dossier forwards only a configured Gemini key, never a Mimi identity key', async (t) => {
  const cases: Array<{ name: string; storedValue: unknown; expectedApiKey: string }> = [
    { name: 'valid Gemini key', storedValue: '  AIzaSyTestValidGeminiKey12345678  ', expectedApiKey: 'AIzaSyTestValidGeminiKey12345678' },
    { name: 'legacy Mimi identity key', storedValue: 'mimi_sov_123456789012345678901234', expectedApiKey: '' },
    { name: 'missing key', storedValue: null, expectedApiKey: '' },
    { name: 'malformed Mimi identity prefix', storedValue: 'mimi_sov_', expectedApiKey: '' },
    { name: 'malformed Mimi identity value', storedValue: '  mimi_sov_not-a-key  ', expectedApiKey: '' },
    { name: 'malformed stored value', storedValue: 42, expectedApiKey: '' },
  ];

  for (const scenario of cases) {
    await t.test(scenario.name, async (t) => {
      const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
      Object.defineProperty(globalThis, 'window', {
        configurable: true,
        value: { localStorage: { getItem: () => scenario.storedValue } },
      });
      t.after(() => {
        if (originalWindow) {
          Object.defineProperty(globalThis, 'window', originalWindow);
        } else {
          Reflect.deleteProperty(globalThis, 'window');
        }
      });

      let requestedUrl = '';
      let requestBody: Record<string, unknown> | undefined;
      t.mock.method(globalThis, 'fetch', async (url: RequestInfo | URL, init?: RequestInit) => {
        requestedUrl = String(url);
        requestBody = JSON.parse(String(init?.body));
        return Response.json({ compiledAt: 0 });
      });

      await compileBrandDossier({ houseName: 'Test House' });

      assert.equal(requestedUrl, '/api/gemini/brand-dossier');
      assert.equal(requestBody?.customApiKey, scenario.expectedApiKey);
    });
  }
});

test('Scry uses its structured endpoint and adds archive metadata to findings', async (t) => {
  let requestedUrl = '';
  t.mock.method(globalThis, 'fetch', async (url: string | URL | Request) => {
    requestedUrl = String(url);
    return Response.json({ findings: [{ title: 'Gallery reference', retrievedEvidence: 'A documented design.', modelInterpretation: 'A possible influence.' }], directives: [] });
  });
  const result = await discoverWithScry({ ownerId: 'ghost_test', query: 'Gallery', mode: 'Direct Search' });
  assert.equal(requestedUrl, '/api/gemini/scry-discover');
  assert.equal(result.findings[0].ownerId, 'ghost_test');
  assert.equal(result.findings[0].approvalState, 'proposed');
  assert.ok(result.findings[0].id.startsWith('scry_'));
  assert.equal(result.findings[0].retrievedEvidence, 'A documented design.');
});

test('Mirror adapts server tension poles to the shape rendered by the screen', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ recurringCreativeTension: {
    poleA: 'Quiet', poleB: 'Motion', description: 'A contrast', attributedTo: 'A reference',
  } }));
  const reading = await generateContemplativeMirrorReading({ ownerId: 'ghost_test', personalizationEnabled: false, recentTitles: [] });
  assert.deepEqual(reading.recurringCreativeTension.poles, ['Quiet', 'Motion']);
  assert.equal(reading.ownerId, 'ghost_test');
  assert.ok(reading.todaysMotif.title);
});

test('Task extraction consumes structured tasks and initializes completion state', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ tasks: [{ id: 'task_1', label: 'Review a spread', category: 'CURATION' }] }));
  const tasks = await extractTaskIntelligence('Gallery notes', 'Chic');
  assert.equal(tasks[0].completed, false);
  assert.equal(tasks[0].label, 'Review a spread');
});

test('Darkroom routes original media to the matching endpoint and rejects absent input', async (t) => {
  const routes: string[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string | URL | Request) => {
    routes.push(String(url));
    return Response.json({ transcript: 'A recording', tacticalManual: 'A production note', observedVisualFacts: {}, interpretiveHypotheses: {} });
  });
  const media = { type: 'image' as const, url: 'blob:test', data: 'aGVsbG8=', mimeType: 'image/png', name: 'specimen.png' };
  const reading = await performDarkroomImageReading(media, 'Observe');
  assert.ok(reading.observedVisualFacts);
  const sonic = await performSonicDecoupling({ ...media, type: 'audio' });
  assert.equal(sonic.sourceName, 'specimen.png');
  assert.deepEqual(routes, ['/api/gemini/darkroom-read', '/api/gemini/sonic-decouple']);
  await assert.rejects(performDarkroomImageReading(null), /Attach an image/);
});

test('createZine and generateAmbientMusic map 401 Missing Firebase ID token into actionable AUTH_REQUIRED errors', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ error: 'Missing Firebase ID token.', code: 'missing_token' }, { status: 401 })
  );

  await assert.rejects(
    createZine('A winter monograph on travertine', [], 'Chic', null, { liteMode: true }),
    (err: unknown) =>
      err instanceof ZineGenerationError &&
      err.code === 'AUTH_REQUIRED' &&
      err.statusCode === 401 &&
      /Sign in with Google/i.test(err.message)
  );

  await assert.rejects(
    generateAmbientMusic({ prompt: 'Felt piano at 62 BPM', durationType: 'clip' }),
    (err: unknown) =>
      err instanceof Error &&
      (err as Error & { code?: string }).code === 'AUTH_REQUIRED' &&
      /Sign in with Google/i.test(err.message)
  );

  await assert.rejects(
    transcribeAudioWithProvenance('aGVsbG8=', 'audio/webm', 'verbatim'),
    (err: unknown) =>
      err instanceof Error &&
      (err as Error & { code?: string }).code === 'AUTH_REQUIRED' &&
      /Voice memo recorded locally/i.test(err.message) &&
      !/Missing Firebase ID token/i.test(err.message)
  );

  const {
    translateVisualAssetWithProvider,
    generateEditorialVideo,
    generateZineImage,
  } = await import('./geminiService');

  await assert.rejects(
    translateVisualAssetWithProvider({
      prompt: 'Darkroom standalone study',
      aspectRatio: '3:4',
      translationMode: 'interpretation',
    }),
    (err: unknown) =>
      err instanceof Error &&
      (err as Error & { code?: string }).code === 'AUTH_REQUIRED' &&
      /Sign in with Google/i.test(err.message) &&
      !/Missing Firebase ID token/i.test(err.message)
  );

  await assert.rejects(
    generateEditorialVideo({
      prompt: 'Volumetric fog monolith',
      aspectRatio: '16:9',
    }),
    (err: unknown) =>
      err instanceof Error &&
      (err as Error & { code?: string }).code === 'AUTH_REQUIRED' &&
      /Sign in with Google/i.test(err.message) &&
      !/Missing Firebase ID token/i.test(err.message)
  );

  await assert.rejects(
    generateZineImage('Archival travertine plinth', '3:4', '1K', false),
    (err: unknown) =>
      err instanceof Error &&
      (err as Error & { code?: string }).code === 'AUTH_REQUIRED' &&
      /Sign in with Google/i.test(err.message) &&
      !/Missing Firebase ID token/i.test(err.message)
  );
});

test('generateSemanticEmbeddings never caches deterministic fallback responses as neural vectors', async (t) => {
  const prevStorage = (globalThis as any).localStorage;
  const store = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => store.set(k, String(v)),
    removeItem: (k: string) => store.delete(k),
    clear: () => store.clear(),
  };

  try {
    t.mock.method(globalThis, 'fetch', async () =>
      Response.json({
        embeddings: [{ text: 'Travertine threshold', values: [0.5, 0.5], source: 'deterministic_local' }],
        model: 'deterministic-local-64d',
        source: 'deterministic_local',
        fallback: true,
      })
    );

    const fallbackRes = await generateSemanticEmbeddings(['Travertine threshold']);
    assert.equal(fallbackRes.fromServer, false);
    assert.equal(fallbackRes.source, 'deterministic_local');
    assert.equal(store.get('mimi_semantic_embeddings_cache_v2'), undefined);

    t.mock.restoreAll();
    t.mock.method(globalThis, 'fetch', async () =>
      Response.json({
        embeddings: [
          {
            text: 'Travertine threshold',
            values: Array.from({ length: 128 }, (_, i) => (i % 2 === 0 ? 0.8 : 0.2)),
            source: 'gemini_neural',
          },
        ],
        model: 'gemini-embedding-2',
        source: 'gemini_neural',
        fallback: false,
      })
    );

    const neuralRes = await generateSemanticEmbeddings(['Travertine threshold']);
    assert.equal(neuralRes.fromServer, true);
    assert.equal(neuralRes.source, 'gemini_neural');
    assert.equal(neuralRes.neuralCount, 1);
    assert.ok(store.get('mimi_semantic_embeddings_cache_v2'));
  } finally {
    (globalThis as any).localStorage = prevStorage;
  }
});

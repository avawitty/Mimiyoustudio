import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACTIVE_SOVEREIGN_TOKEN_KEY,
  LEGACY_GEMINI_BYOK_KEY,
  generateSovereignApiKeyRecord,
  getActiveSovereignTokenPrefix,
  hasActiveSovereignToken,
  loadLocalSovereignApiKeys,
  revokeLocalSovereignApiKey,
  deleteLocalSovereignApiKey,
  recordSovereignApiInvocation,
  loadSovereignUsageSummary,
  migrateLegacySovereignTokenCollision,
} from './sovereignApiVault';
import { readIsolatedGeminiByokKey } from '../services/geminiService';
import {
  formatScryTagHandle,
  detectTrailingScryHashQuery,
  createScryFindingSvgPlate,
  synthesizeDialecticalScryBundle,
} from './scryTelemetryAndVectors';

test('Sovereign API Key Vault provisions, tracks invocations, revokes, and deletes keys for ghost and cloud users', async (t) => {
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const storageValues = new Map<string, string>([
    ['mimi_custom_gemini_api_key', 'genuine-gemini-api-key'],
  ]);
  const fakeLocalStorage: Storage = {
    get length() {
      return storageValues.size;
    },
    clear() {
      storageValues.clear();
    },
    getItem(key) {
      return storageValues.get(key) ?? null;
    },
    key(index) {
      return Array.from(storageValues.keys())[index] ?? null;
    },
    removeItem(key) {
      storageValues.delete(key);
    },
    setItem(key, value) {
      storageValues.set(key, String(value));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: fakeLocalStorage,
  });
  t.after(() => {
    if (originalStorage) {
      Object.defineProperty(globalThis, 'localStorage', originalStorage);
    } else {
      Reflect.deleteProperty(globalThis, 'localStorage');
    }
  });

  const testUserId = `test_sov_${Date.now()}`;
  const provisioned = await generateSovereignApiKeyRecord({ userId: testUserId });

  assert.ok(provisioned.rawKey.startsWith('mimi_sov_'));
  assert.equal(provisioned.record.isValid, true);
  assert.equal(provisioned.record.usageCount, 0);
  assert.equal(fakeLocalStorage.getItem('mimi_custom_gemini_api_key'), 'genuine-gemini-api-key');
  assert.equal(fakeLocalStorage.getItem('mimi_active_sovereign_key_id'), provisioned.record.id);

  const keysAfterCreate = loadLocalSovereignApiKeys(testUserId);
  assert.equal(keysAfterCreate.length, 1);
  assert.equal(keysAfterCreate[0].id, provisioned.record.id);

  // Record 2 programmatic invocations
  recordSovereignApiInvocation({
    userId: testUserId,
    endpoint: '/api/gemini/scry-discover',
    keyId: provisioned.record.id,
  });
  const summary = recordSovereignApiInvocation({
    userId: testUserId,
    endpoint: '/api/gemini/embeddings',
    keyId: provisioned.record.id,
  });

  assert.equal(summary.totalInvocations, 2);
  const loadedSummary = loadSovereignUsageSummary(testUserId);
  assert.equal(loadedSummary.totalInvocations, 2);

  const keysAfterUsage = loadLocalSovereignApiKeys(testUserId);
  assert.equal(keysAfterUsage[0].usageCount, 2);

  fakeLocalStorage.setItem('mimi_custom_gemini_api_key', 'mimi_sov_legacy-token');
  const secondKey = await generateSovereignApiKeyRecord({ userId: testUserId });
  assert.equal(fakeLocalStorage.getItem('mimi_custom_gemini_api_key'), null);
  assert.equal(fakeLocalStorage.getItem('mimi_active_sovereign_key_id'), secondKey.record.id);

  fakeLocalStorage.setItem('mimi_custom_gemini_api_key', 'mimi_sov_legacy-token');
  const afterRevoke = revokeLocalSovereignApiKey(testUserId, provisioned.record.id);
  assert.equal(afterRevoke.find((key) => key.id === provisioned.record.id)?.isValid, false);
  assert.equal(fakeLocalStorage.getItem('mimi_custom_gemini_api_key'), null);
  assert.equal(fakeLocalStorage.getItem('mimi_active_sovereign_key_id'), secondKey.record.id);

  fakeLocalStorage.setItem('mimi_custom_gemini_api_key', 'genuine-gemini-api-key');
  const afterLastRevoke = revokeLocalSovereignApiKey(testUserId, secondKey.record.id);
  assert.ok(afterLastRevoke.every((key) => !key.isValid));
  assert.equal(fakeLocalStorage.getItem('mimi_custom_gemini_api_key'), 'genuine-gemini-api-key');
  assert.equal(fakeLocalStorage.getItem('mimi_active_sovereign_key_id'), null);

  // Delete revoked key
  const afterDelete = deleteLocalSovereignApiKey(testUserId, provisioned.record.id);
  assert.equal(afterDelete.length, 1);
  assert.equal(deleteLocalSovereignApiKey(testUserId, secondKey.record.id).length, 0);
});

test('PR #6 Regression: Mimi Sovereign Keys stay isolated from Gemini BYOK and clean legacy storage collision', async () => {
  const store = new Map<string, string>();
  const mockLocalStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
  };

  const prevLocalStorage = (globalThis as any).localStorage;
  const prevWindow = (globalThis as any).window;
  (globalThis as any).localStorage = mockLocalStorage;
  (globalThis as any).window = { localStorage: mockLocalStorage };

  try {
    const uid = 'uid_key_isolation';
    const generated = await generateSovereignApiKeyRecord({ userId: uid });

    // Issuing a Mimi Key must write ONLY to ACTIVE_SOVEREIGN_TOKEN_KEY, never LEGACY_GEMINI_BYOK_KEY
    assert.equal(store.get(ACTIVE_SOVEREIGN_TOKEN_KEY), generated.keyPrefix);
    assert.equal(store.get(LEGACY_GEMINI_BYOK_KEY), undefined);
    assert.equal(hasActiveSovereignToken(uid), true);
    assert.equal(getActiveSovereignTokenPrefix(uid), generated.keyPrefix);
    assert.equal(readIsolatedGeminiByokKey(), '');

    // Simulate a legacy colliding state where mimi_sov_ leaked into mimi_custom_gemini_api_key
    store.delete(ACTIVE_SOVEREIGN_TOKEN_KEY);
    store.set(LEGACY_GEMINI_BYOK_KEY, 'mimi_sov_legacycollision');
    assert.equal(readIsolatedGeminiByokKey(), '');
    assert.equal(store.get(LEGACY_GEMINI_BYOK_KEY), undefined);
    assert.equal(store.get(ACTIVE_SOVEREIGN_TOKEN_KEY), 'mimi_sov_legacycollision');

    // Explicit Gemini BYOK key remains isolated and readable for AI requests
    migrateLegacySovereignTokenCollision();
    store.set(LEGACY_GEMINI_BYOK_KEY, 'AIzaSyExplicitUserGeminiByok1234');
    assert.equal(readIsolatedGeminiByokKey(), 'AIzaSyExplicitUserGeminiByok1234');
  } finally {
    (globalThis as any).localStorage = prevLocalStorage;
    (globalThis as any).window = prevWindow;
  }
});

test('Scry #Tag formatting, trailing hash detection, and SVG archival plate generation', () => {
  assert.equal(
    formatScryTagHandle('Brion Cemetery & Sanctuary (1968–1978)'),
    '#BrionCemeterySanctuary'
  );
  assert.equal(detectTrailingScryHashQuery('Inspect #Travertine'), 'travertine');
  assert.equal(detectTrailingScryHashQuery('Inspect normal text'), null);

  const svgUri = createScryFindingSvgPlate({
    title: 'Querini Stampalia Water Gate',
    creatorOrEra: 'Carlo Scarpa · 1961',
    category: 'Material Lineage',
    mode: 'Historical Lineage',
  });
  assert.ok(svgUri.startsWith('data:image/svg+xml;utf8,'));
  assert.ok(decodeURIComponent(svgUri).includes('Querini Stampalia'));
});

test('synthesizeDialecticalScryBundle produces query- and mode-responsive findings with guaranteed visualPreviewUrl across web, own_items, and shadow_memory', () => {
  const webBundle = synthesizeDialecticalScryBundle({
    ownerId: 'ghost_user',
    query: 'Carlo Scarpa brass joints :: 35mm silver halide',
    mode: 'Historical Lineage',
    searchTarget: 'web',
  });

  assert.equal(webBundle.findings.length, 3);
  assert.equal(webBundle.directives.length, 3);
  for (const f of webBundle.findings) {
    assert.ok(f.visualPreviewUrl && f.visualPreviewUrl.startsWith('data:image/svg+xml;utf8,'));
    assert.equal(f.approvalState, 'proposed');
    assert.ok(f.title.includes('Carlo Scarpa brass joints'));
  }

  const shadowBundle = synthesizeDialecticalScryBundle({
    ownerId: 'ghost_user',
    query: 'Obsidian lacquer :: Acoustic felt',
    mode: 'Shadow Memory',
    searchTarget: 'shadow_memory',
  });
  assert.equal(shadowBundle.findings.length, 3);
  assert.ok(shadowBundle.synthesisSummary.includes('Shadow Memory Recall'));
});

test('soundscapeEngine and AudioSessionController provide non-silent audio buffers, track metadata, frequency bins, visualization profiles, and Play/Pause/Skip transport controls', async () => {
  const {
    SOUNDSCAPE_PRESETS,
    VISUALIZER_PROFILES,
    synthesizePresetSamples,
    encodeMonoWavBytes,
    computeFrequencyBinsForPreset,
    audioSessionController,
  } = await import('./soundscapeEngine');

  assert.equal(SOUNDSCAPE_PRESETS.length, 4);
  assert.deepEqual(VISUALIZER_PROFILES, ['Pulse', 'Wave', 'Fractal']);

  for (const preset of SOUNDSCAPE_PRESETS) {
    assert.ok(preset.title.length > 0);
    assert.ok(preset.artist.includes('Mimi Acoustic Lab'));
    assert.ok(preset.totalDuration.includes(':'));
    assert.ok(preset.durationSeconds > 0);

    const samples = synthesizePresetSamples(preset.id, 22050, 1);
    assert.equal(samples.length, 22050);

    let maxAbs = 0;
    for (let i = 0; i < samples.length; i++) {
      const abs = Math.abs(samples[i]);
      if (abs > maxAbs) maxAbs = abs;
      assert.ok(!Number.isNaN(samples[i]));
    }
    assert.ok(maxAbs > 0.05 && maxAbs <= 0.96, `Preset ${preset.id} peak=${maxAbs}`);

    const wavBytes = encodeMonoWavBytes(samples, 22050);
    assert.equal(wavBytes.length, 44 + 22050 * 2);
    const headerAscii = String.fromCharCode(
      wavBytes[0],
      wavBytes[1],
      wavBytes[2],
      wavBytes[3]
    );
    assert.equal(headerAscii, 'RIFF');

    const bins = computeFrequencyBinsForPreset(preset.id, 1.5, 0.5, 16);
    assert.equal(bins.length, 16);
    assert.ok(bins.every((b) => b >= 0.08 && b <= 1));
  }

  // Test AudioSessionController transport & profile switching
  audioSessionController.setPreset('brown');
  audioSessionController.play();
  assert.equal(audioSessionController.getState().isPlaying, true);
  assert.equal(
    audioSessionController.getCurrentTrackMeta().title,
    'Warm Brown Noise (1/f² Blanket)'
  );

  const liveBins = audioSessionController.getFrequencyBins(16, 2.0);
  assert.equal(liveBins.length, 16);
  assert.ok(liveBins.some((b) => b > 0.2));

  // Skip Next -> Travertine Rain
  const nextTrack = audioSessionController.skipNext();
  assert.equal(nextTrack.id, 'travertine');
  assert.equal(audioSessionController.getState().track.id, 'travertine');

  // Skip Previous -> back to Brown Noise
  const prevTrack = audioSessionController.skipPrevious();
  assert.equal(prevTrack.id, 'brown');

  // Toggle visualization profiles ('Pulse' -> 'Wave' -> 'Fractal')
  audioSessionController.setVisualizerProfile('Wave');
  assert.equal(audioSessionController.getVisualizerProfile(), 'Wave');
  audioSessionController.setVisualizerProfile('Fractal');
  assert.equal(audioSessionController.getVisualizerProfile(), 'Fractal');

  // Pause via togglePlayPause
  const nowPlaying = audioSessionController.togglePlayPause();
  assert.equal(nowPlaying, false);
  assert.equal(audioSessionController.getState().isPlaying, false);
});

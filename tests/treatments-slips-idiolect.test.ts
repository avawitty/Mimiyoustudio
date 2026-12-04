import test from 'node:test';
import assert from 'node:assert/strict';
import type { SemioticTouchpointsPlate, TreatmentRecipe, ZineMetadata } from '../src/types';
import {
  buildSlipFromTouchpointPlate,
  findSavedSlipForTouchpoint,
  upsertSlipInList,
} from '../src/services/semioticSlips';
import {
  DEMO_BASELINE_SAMPLE_IDS,
  extractWritingSamplesFromZines,
  generateDefaultLinguisticSignature,
  mergeZineSamplesIntoLinguisticSignature,
} from '../src/services/idiolectService';
import {
  getLocalTreatmentRecipes,
  saveLocalTreatmentRecipe,
} from '../src/services/localArchive';

const samplePlate: SemioticTouchpointsPlate = {
  id: 'plate_test_01',
  zineId: 'zine_test_01',
  subtitle: 'Nocturnal Travertine Edition',
  object: {
    id: 'obj_01',
    title: 'Unlacquered Brass Reading Lamp',
    category: 'Design Object',
    description: 'Weighted architectural task lamp with warm patina and linen shade.',
    provenanceOrPrice: 'Milan, 1968 · ~$420',
    sourceUri: 'https://example.com/brass-lamp',
  },
  lexicon: {
    term: 'Chiaroscuro',
    partOfSpeech: 'noun',
    etymologyOrCadence: 'Italian: light-dark',
    definition: 'Deliberate interplay of strong directional light and deep shadow.',
    contextualUsage: 'Used to describe spatial contrast in limestone interiors.',
    sourceUri: 'https://example.com/chiaroscuro',
  },
  inquiry: {
    fieldOrTopic: 'Spatial Acoustics of Quiet Rooms',
    guidingQuestion: 'How do porous stone surfaces change the emotional tempo of speech?',
    suggestedScryQuery: 'porous stone acoustic dampening monastic architecture',
    sourceUri: 'https://example.com/acoustics',
  },
};

const makeZine = (id: string, title: string, prose: string, bodyCopy = ''): ZineMetadata =>
  ({
    id,
    userId: 'user_test_1',
    userHandle: 'archivist',
    title,
    tone: 'THE ARCHIVIST' as any,
    timestamp: Date.now() - 10_000,
    likes: 0,
    content: {
      title,
      tombstone: {
        curator: 'archivist',
        date: '2026-12-04',
        medium: 'Editorial Monograph',
        edition: '01',
      } as any,
      seedPrompt: prose,
      oracular_mirror: 'Quiet materials hold memory longer than glossy surfaces—perhaps because patina rewards patience.',
      expanded_reflection:
        'Although speed dominates modern feeds, deliberate observation restores texture and proportion to everyday objects.',
      pages: bodyCopy
        ? [
            {
              pageNumber: 1,
              layoutType: 'editorial-spread',
              bodyCopy,
              imagePrompt: 'Limestone corridor at dusk',
            },
          ]
        : [],
      voiceoverScript: '',
      ambientDirection: '',
    },
  }) as ZineMetadata;

test('Semiotic slips: builds, deduplicates, and matches Yellow, Pink, and White slips', () => {
  const yellow = buildSlipFromTouchpointPlate(samplePlate, 'yellow', {
    uid: 'user_test_1',
    zineId: 'zine_test_01',
    zineTitle: 'Nocturnal Travertine Edition',
  });
  const pink = buildSlipFromTouchpointPlate(samplePlate, 'pink', {
    uid: 'user_test_1',
    zineId: 'zine_test_01',
    zineTitle: 'Nocturnal Travertine Edition',
  });
  const white = buildSlipFromTouchpointPlate(samplePlate, 'white', {
    uid: 'user_test_1',
    zineId: 'zine_test_01',
    zineTitle: 'Nocturnal Travertine Edition',
  });

  assert.equal(yellow.slipColor, 'yellow');
  assert.equal(yellow.title, 'Unlacquered Brass Reading Lamp');
  assert.equal(pink.slipColor, 'pink');
  assert.equal(pink.title, 'Chiaroscuro');
  assert.equal(white.slipColor, 'white');
  assert.equal(white.title, 'Spatial Acoustics of Quiet Rooms');
  assert.equal(white.suggestedScryQuery, 'porous stone acoustic dampening monastic architecture');

  let list = upsertSlipInList([], yellow).list;
  list = upsertSlipInList(list, pink).list;
  list = upsertSlipInList(list, white).list;
  assert.equal(list.length, 3);

  // Upserting the same Yellow slip again deduplicates instead of creating a duplicate
  const dupAttempt = buildSlipFromTouchpointPlate(samplePlate, 'yellow', {
    uid: 'user_test_1',
    zineId: 'zine_test_01',
    zineTitle: 'Nocturnal Travertine Edition',
    personalNote: 'Check vintage lighting dealer next week',
  });
  const deduped = upsertSlipInList(list, dupAttempt);
  assert.equal(deduped.alreadyExisted, true);
  assert.equal(deduped.list.length, 3);
  assert.equal(deduped.slip.personalNote, 'Check vintage lighting dealer next week');

  assert.ok(
    findSavedSlipForTouchpoint(deduped.list, 'yellow', 'Unlacquered Brass Reading Lamp', 'zine_test_01')
  );
  assert.ok(findSavedSlipForTouchpoint(deduped.list, 'pink', 'Chiaroscuro', 'zine_test_01'));
  assert.ok(
    findSavedSlipForTouchpoint(deduped.list, 'white', 'Spatial Acoustics of Quiet Rooms', 'zine_test_01')
  );
});

test('Idiolect Zine extraction: pulls prose from user Zines, replaces demo samples, and preserves consent', () => {
  const zineA = makeZine(
    'zine_a',
    'Monolith & Cedar',
    'Cedar panels age slowly in winter light—whenever afternoon sun crosses the floor, the grain deepens rather than fades.',
    'Because uncoated cotton rag absorbs ink cleanly, every footnote feels tactile and permanent.'
  );
  const zineB = makeZine(
    'zine_b',
    'Night Transit Notes',
    'Subway windows turn into dark mirrors after midnight; riders edit their posture without noticing the reflection.'
  );
  const emptyZine = {
    ...makeZine('zine_empty', 'Empty Sketch', ''),
    content: {
      title: 'Empty Sketch',
      tombstone: {} as any,
      oracular_mirror: '',
      expanded_reflection: '',
      pages: [],
      voiceoverScript: '',
      ambientDirection: '',
    },
  } as ZineMetadata;

  const extracted = extractWritingSamplesFromZines([zineA, zineB, emptyZine]);
  assert.equal(extracted.length, 2);
  assert.equal(extracted[0].source, 'zine');
  assert.ok(extracted.every((s) => s.wordCount >= 10 && Boolean(s.zineId)));

  const baseline = generateDefaultLinguisticSignature('user_test_1');
  assert.ok(baseline.corpus.samples?.some((s) => DEMO_BASELINE_SAMPLE_IDS.has(s.id)));

  const merged = mergeZineSamplesIntoLinguisticSignature(baseline, [zineA, zineB], {
    replaceDemoSamples: true,
  });
  assert.equal(merged.importedCount, 2);
  assert.equal(merged.updatedCount, 0);
  assert.equal(
    merged.signature.corpus.samples?.some((s) => DEMO_BASELINE_SAMPLE_IDS.has(s.id)),
    false,
    'Hardcoded demo samples should be replaced once real Zine samples are imported'
  );
  assert.ok(merged.signature.metrics.totalTokens > 40);
  assert.ok(
    merged.signature.observations.some((o) => o.id === 'obs-synth-zine-corpus'),
    'Observations should reflect the imported Zine corpus'
  );

  // Toggle consent off on zine_a and re-import to verify consent preference is preserved
  const toggledSig = {
    ...merged.signature,
    corpus: {
      ...merged.signature.corpus,
      samples: (merged.signature.corpus.samples || []).map((s) =>
        s.zineId === 'zine_a' ? { ...s, consented: false } : s
      ),
    },
  };
  const reMerged = mergeZineSamplesIntoLinguisticSignature(toggledSig, [zineA, zineB]);
  const zineASample = reMerged.signature.corpus.samples?.find((s) => s.zineId === 'zine_a');
  assert.equal(zineASample?.consented, false);
  assert.equal(reMerged.updatedCount, 2);
  assert.equal(reMerged.signature.corpus.sampleCount, 1);
});

test('Darkroom treatment local cache persists and compacts oversized inline thumbnails safely', () => {
  const store = new Map<string, string>();
  const prevStorage = (globalThis as any).localStorage;
  (globalThis as any).localStorage = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
  };

  try {
    const hugeBase64 = `data:image/png;base64,${'A'.repeat(500_000)}`;
    const recipe: TreatmentRecipe = {
      id: 'treat_persist_test',
      name: 'Silver Halide Dusk',
      description: 'Warm tungsten shadow roll-off with fine 35mm grain.',
      parameters: { contrast: 14, grain: 22 },
      referenceThumbnailUrl: hugeBase64,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      ownerId: 'user_test_1',
    };

    saveLocalTreatmentRecipe('user_test_1', recipe);
    const loaded = getLocalTreatmentRecipes('user_test_1');
    const saved = loaded.find((r) => r.id === 'treat_persist_test');
    assert.ok(saved, 'Saved Darkroom treatment should be present in getLocalTreatmentRecipes');
    assert.equal(saved.name, 'Silver Halide Dusk');
    assert.equal(
      saved.referenceThumbnailUrl,
      undefined,
      'Oversized inline base64 thumbnails (>450KB payload) should be compacted out of localStorage cache to avoid quota loss'
    );
  } finally {
    if (prevStorage === undefined) {
      delete (globalThis as any).localStorage;
    } else {
      (globalThis as any).localStorage = prevStorage;
    }
  }
});

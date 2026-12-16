import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCompositeTasteVector,
  computeDeterministicSemanticVector,
  computeRecencyDecayWeight,
  cosineSimilarity,
  extractZineSemanticSignals,
} from './scryTelemetryAndVectors';
import {
  reconcileAccountTasteGraph,
  saveLocalTasteGraph,
  saveZineLocally,
} from '../services/localArchive';
import type { TasteDecision, ZineMetadata } from '../types';

function makeMockStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => store.clear(),
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    get length() {
      return store.size;
    },
  };
}

function createSampleZine(overrides: Partial<ZineMetadata> = {}): ZineMetadata {
  return {
    id: 'zine_p0_test_01',
    userId: 'test_p0_user',
    userHandle: '@test_p0',
    isPublic: false,
    likes: 0,
    title: 'Quiet Mineral Monograph',
    tone: 'Chic',
    timestamp: Date.now(),
    content: {
      title: 'Quiet Mineral Monograph',
      seedPrompt: 'Architectural study of quiet light',
      tone: 'Editorial',
      pages: [],
      tombstone: {
        title: 'Study No. 04',
        temporal_range: '1961–1978',
        materials: 'Roman travertine, cast concrete, raw linen',
        source: 'Venetian Rationalist Archive',
        accession_note: 'Verified provenance',
      },
      archetype_identity: 'Monastic Rationalist',
      semioticTouchpoints: {
        object: {
          title: 'Travertine Threshold Joint',
          category: 'Architecture',
          materialSubstrate: 'Limestone',
        },
        lexicon: {
          term: 'Shadow Reveal',
          definition: 'Recessed joint separating stone planes',
        },
        inquiry: {
          question: 'How does shadow divide stone?',
          suggestedScryQuery: 'Carlo Scarpa :: shadow reveal',
        },
      },
      analysis: {
        visualPalette: ['#F7F6F3', '#141413'],
        emotionalPalette: ['stillness'],
        recurringThemes: ['proportion'],
        centralMetaphor: 'Cut stone',
        vibeIndex: ['austere'],
      },
    } as any,
    ...overrides,
  };
}

test('extractZineSemanticSignals extracts tombstone materials, archetype, and semiotic touchpoints', () => {
  const zine = createSampleZine();
  const signals = extractZineSemanticSignals(zine);

  assert.equal(signals.hasTombstone, true);
  assert.deepEqual(signals.materials, ['Roman travertine', 'cast concrete', 'raw linen']);
  assert.equal(signals.temporalRange, '1961–1978');
  assert.equal(signals.archetypeIdentity, 'Monastic Rationalist');
  assert.ok(signals.semioticObjects.includes('Travertine Threshold Joint'));
  assert.ok(signals.semioticLexiconTerms.includes('Shadow Reveal'));
  assert.match(signals.semanticDocument, /Roman travertine/i);
  assert.match(signals.semanticDocument, /Monastic Rationalist/i);
  assert.match(signals.semanticDocument, /Shadow Reveal/i);
});

test('computeCompositeTasteVector incorporates tombstone/semiotic lineage and dimension provenance', () => {
  const richZine = createSampleZine();
  const bareZine = createSampleZine({
    id: 'zine_bare',
    content: {
      title: 'Quiet Mineral Monograph',
      seedPrompt: 'Architectural study of quiet light',
      tone: 'Editorial',
      pages: [],
      analysis: {
        visualPalette: [],
        emotionalPalette: [],
        recurringThemes: ['proportion'],
        centralMetaphor: 'Light',
        vibeIndex: ['austere'],
      },
    } as any,
  });

  const richSummary = computeCompositeTasteVector({
    zines: [richZine],
    pocket: [],
    anchors: [],
    scryFindings: [],
  });
  const bareSummary = computeCompositeTasteVector({
    zines: [bareZine],
    pocket: [],
    anchors: [],
    scryFindings: [],
  });

  const travertineVec = computeDeterministicSemanticVector('travertine limestone shadow joint');
  const richSim = cosineSimilarity(richSummary.centroidVector, travertineVec);
  const bareSim = cosineSimilarity(bareSummary.centroidVector, travertineVec);

  assert.ok(
    richSim > bareSim,
    `Expected tombstone-enriched zine (${richSim}) to align closer to travertine than bare zine (${bareSim})`
  );
  assert.deepEqual(richSummary.lineageSignalsCount, {
    tombstones: 1,
    archetypes: 1,
    touchpoints: 1,
    tasteDecisions: 0,
    linkedDefinitions: 1,
    savedHighlights: 0,
  });
  assert.ok(
    (richSummary.dimensionProvenance || []).some(
      (d) => d.label === 'Travertine & Limestone' && d.contributingFragments.includes('Quiet Mineral Monograph')
    )
  );
  assert.ok(
    !(richSummary.dimensionProvenance || []).some(
      (d) => d.label === 'Japanese Wabi-Sabi & Mono-ha'
    ),
    'Short ontology term "ma" must not false-match inside words like "material" or "Roman"'
  );
});

test('computeCompositeTasteVector applies positive and negative TasteDecisions with recency decay', () => {
  const now = 1_780_000_000_000;
  const recentTs = now - 2 * 24 * 60 * 60 * 1000;
  const oldTs = now - 120 * 24 * 60 * 60 * 1000;

  assert.ok(
    computeRecencyDecayWeight(recentTs, now) > computeRecencyDecayWeight(oldTs, now),
    'Recent decisions should carry higher recency multiplier than 120-day-old decisions'
  );

  const decisions: TasteDecision[] = [
    {
      id: 'dec_pos_recent',
      decision: 'approved',
      approvalState: 'approved',
      targetType: 'taste_node',
      targetId: 'node_scarpa',
      note: 'Approved Taste node: Carlo Scarpa Venetian travertine',
      createdAt: recentTs,
    },
    {
      id: 'dec_pos_old',
      decision: 'approved',
      approvalState: 'approved',
      targetType: 'taste_node',
      targetId: 'node_linen_old',
      note: 'Approved Taste node: Uncoated rag linen',
      createdAt: oldTs,
    },
    {
      id: 'dec_neg_chrome',
      decision: 'rejected',
      approvalState: 'rejected',
      targetType: 'taste_node',
      targetId: 'node_chrome_gloss',
      note: 'Rejected Taste node: Industrial chrome obsidian glass',
      createdAt: recentTs,
    },
  ];

  const withDecisions = computeCompositeTasteVector({
    zines: [createSampleZine()],
    pocket: [],
    anchors: [],
    scryFindings: [],
    tasteDecisions: decisions,
    nowMs: now,
  });

  const withoutNegative = computeCompositeTasteVector({
    zines: [createSampleZine()],
    pocket: [],
    anchors: [],
    scryFindings: [],
    tasteDecisions: decisions.filter((d) => d.approvalState === 'approved'),
    nowMs: now,
  });

  const recentAttractor = withDecisions.topAttractors.find((n) => n.id === 'dec_pos_recent');
  const oldAttractor = withDecisions.topAttractors.find((n) => n.id === 'dec_pos_old');
  const negRepulsor = withDecisions.topRepulsors.find((n) => n.id === 'dec_neg_chrome');

  assert.ok(recentAttractor && oldAttractor);
  assert.ok(recentAttractor.weight > oldAttractor.weight);
  assert.ok(negRepulsor && negRepulsor.sourceType === 'taste_decision_rejected');
  assert.equal(withDecisions.lineageSignalsCount?.tasteDecisions, 3);

  const chromeVec = computeDeterministicSemanticVector('industrial chrome obsidian glass');
  assert.ok(
    cosineSimilarity(withDecisions.centroidVector, chromeVec) <
      cosineSimilarity(withoutNegative.centroidVector, chromeVec),
    'Rejected TasteDecision should pull centroid away from rejected aesthetic'
  );
});

test('computeCompositeTasteVector reports truthful embedding provenance (neural vs deterministic fallback)', () => {
  const zine = createSampleZine();
  const localSummary = computeCompositeTasteVector({
    zines: [zine],
    pocket: [],
    anchors: [],
    scryFindings: [],
    hasNeuralEmbeddings: false,
  });
  assert.equal(localSummary.embeddingOrigin, 'deterministic_local');
  assert.match(localSummary.modelId, /deterministic local/i);
  assert.doesNotMatch(localSummary.modelId, /gemini-embedding-2-preview/i);

  const neuralSummary = computeCompositeTasteVector({
    zines: [zine],
    pocket: [],
    anchors: [],
    scryFindings: [],
    hasNeuralEmbeddings: true,
    customVectors: {
      [zine.title.toLowerCase()]: Array.from({ length: 64 }, (_, i) => (i === 0 ? 1 : 0)),
    },
  });
  assert.equal(neuralSummary.embeddingOrigin, 'gemini_neural');
  assert.equal(neuralSummary.modelId, 'gemini-embedding-2 (64d projection)');
  assert.ok((neuralSummary.neuralVectorCount || 0) >= 1);
});

test('reconcileAccountTasteGraph links tombstone materials, archetype, and semiotic lexicon while honoring user rejections', () => {
  const prevStorage = (globalThis as any).localStorage;
  (globalThis as any).localStorage = makeMockStorage();

  try {
    const uid = 'test_p0_lineage_user';
    const zine = createSampleZine();
    saveZineLocally(zine, uid);
    saveLocalTasteGraph(
      {
        nodes: [
          {
            id: 'node_tombstone_mat_roman_travertine',
            ownerId: uid,
            createdAt: Date.now(),
            updatedAt: Date.now(),
            schemaVersion: 1,
            source: 'user_stated',
            approvalState: 'rejected',
            visibility: 'private',
            nodeType: 'rejected_characteristic',
            label: 'Roman travertine',
            semanticRing: 'boundary',
          },
        ],
        edges: [],
      },
      uid
    );

    const graph = reconcileAccountTasteGraph(uid, null);
    const rejectedMat = graph.nodes.find((n) => n.id === 'node_tombstone_mat_roman_travertine');
    const concreteMat = graph.nodes.find((n) => n.id === 'node_tombstone_mat_cast_concrete');
    const archetypeNode = graph.nodes.find((n) => n.id === 'node_archetype_monastic_rationalist');
    const lexiconNode = graph.nodes.find((n) => n.id === 'node_lexicon_shadow_reveal');

    assert.ok(rejectedMat);
    assert.equal(rejectedMat.approvalState, 'rejected');
    assert.equal(rejectedMat.semanticRing, 'boundary');

    assert.ok(concreteMat && concreteMat.nodeType === 'color_material');
    assert.ok(archetypeNode && archetypeNode.nodeType === 'archetype');
    assert.ok(lexiconNode && lexiconNode.nodeType === 'motif');
    assert.ok(
      graph.edges.some((e) => e.targetNodeId === 'node_archetype_monastic_rationalist'),
      'Expected Taste Graph edge linking zine to archetype node'
    );
  } finally {
    (globalThis as any).localStorage = prevStorage;
  }
});

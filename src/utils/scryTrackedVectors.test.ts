import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildContextualInquiryQuery,
  computeExposureConcealmentSummary,
  enrichClustersWithLinkedDefinitions,
  extractTrackedZineDefinitionVectors,
  saveHighlightToScry,
  saveLinkedDefinitionToScry,
  scoreExposureVsConcealment,
} from './scryTrackedVectors';
import {
  computeCompositeTasteVector,
  extractScryKeywordTelemetry,
  synthesizeEmergentThemeClusters,
} from './scryTelemetryAndVectors';
import { getLocalScryFindings } from '../services/localArchive';
import type { ZineMetadata } from '../types';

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

function makeZineWithLinkedDefinitions(
  id: string,
  title: string,
  overrides: Partial<ZineMetadata> = {}
): ZineMetadata {
  return {
    id,
    userId: 'scry_vec_user',
    userHandle: '@scry_vec',
    isPublic: false,
    likes: 0,
    title,
    tone: 'Editorial',
    timestamp: Date.now(),
    referenceManifest: [
      {
        id: `ref_${id}`,
        title: 'Honed Travertine Coat',
        starTag: '*honed-travertine',
        sourceType: 'wardrobe',
        applicationTarget: 'both',
        conceptualBrief: 'Veiled monastic silhouette in matte limestone and recessed shadow.',
        materialNotes: 'Dry-hand wool and travertine mineral wash',
        visibility: { showInlineChip: true, showOutboundProductLink: false },
      } as any,
    ],
    content: {
      title,
      seedPrompt: 'Exposure vs concealment in architectural travertine',
      tone: 'Editorial',
      pages: [],
      semioticTouchpoints: {
        lexicon: {
          term: 'Shadow Reveal',
          definition:
            'A recessed nocturnal threshold concealing structural joints behind matte travertine.',
        },
        object: {
          title: 'Aperture Vitrine',
          category: 'Architecture',
          primaryObject: 'Glass Vitrine',
          materialSubstrate: 'Exposed transparent glass and specular sunlight flash',
        },
        inquiry: {
          question: 'Where does transparent exposure surrender to veiled concealment?',
          suggestedScryQuery: 'Shadow Reveal :: Aperture Vitrine',
        },
      },
      analysis: {
        visualPalette: ['#F7F6F3', '#141413'],
        emotionalPalette: ['stillness'],
        recurringThemes: ['Shadow Reveal', 'Exposure vs Concealment'],
        centralMetaphor: 'Threshold',
        vibeIndex: ['austere'],
      },
    } as any,
    ...overrides,
  };
}

test('scoreExposureVsConcealment classifies exposure, concealment, and balanced copy', () => {
  const exp = scoreExposureVsConcealment(
    'Unfiltered sunlight glare through transparent glass proscenium aperture vitrine.'
  );
  assert.equal(exp.pole, 'exposure');
  assert.ok(exp.score > 0.2);

  const con = scoreExposureVsConcealment(
    'Veiled nocturnal shadow vault with opaque draped obsidian restraint and hidden enclosure.'
  );
  assert.equal(con.pole, 'concealment');
  assert.ok(con.score < -0.2);

  const bal = scoreExposureVsConcealment('Architectural mineral ledger');
  assert.equal(bal.pole, 'balanced');
});

test('buildContextualInquiryQuery applies Exposure vs Concealment pole cleanly', () => {
  const expQuery = buildContextualInquiryQuery(['Travertine'], 'exposure');
  assert.deepEqual(expQuery.vectorInputs, ['Travertine', 'Exposure']);
  assert.equal(expQuery.queryString, 'Travertine :: Exposure');

  const conQuery = buildContextualInquiryQuery(['Travertine', 'Concealment'], 'concealment');
  assert.deepEqual(conQuery.vectorInputs, ['Travertine', 'Concealment']);

  const emptyBal = buildContextualInquiryQuery([], 'balanced');
  assert.equal(emptyBal.queryString, 'Exposure :: Concealment');
});

test('extractTrackedZineDefinitionVectors + saveHighlightToScry + saveLinkedDefinitionToScry feed Composite Taste Vector & Clusters', () => {
  const mockStorage = makeMockStorage();
  const prevStorage = (globalThis as any).localStorage;
  const prevWindow = (globalThis as any).window;
  (globalThis as any).localStorage = mockStorage;
  (globalThis as any).window = {
    localStorage: mockStorage,
    dispatchEvent: () => true,
  };

  try {
    const uid = 'scry_vec_user';
    const zineA = makeZineWithLinkedDefinitions('z_a', 'Folio I: Shadow & Glass');
    const zineB = makeZineWithLinkedDefinitions('z_b', 'Folio II: Concealed Limestone');

    // Save a highlighted passage via Save to Scry
    const hl1 = saveHighlightToScry({
      uid,
      excerpt: 'Concealed monastic shadow joints hold quiet tension against exposed glass apertures.',
      zineId: zineA.id,
      zineTitle: zineA.title,
    });
    assert.equal(hl1.alreadySaved, false);
    assert.equal(hl1.finding.savedKind, 'highlight');

    // Deduplicate identical highlight save
    const hlDup = saveHighlightToScry({
      uid,
      excerpt: 'Concealed monastic shadow joints hold quiet tension against exposed glass apertures.',
      zineId: zineA.id,
      zineTitle: zineA.title,
    });
    assert.equal(hlDup.alreadySaved, true);

    // Save a linked definition via Save to Scry
    const defSave = saveLinkedDefinitionToScry({
      uid,
      footnote: {
        id: 'fn_lex_1',
        index: 1,
        category: 'Lexicon',
        title: 'Shadow Reveal',
        body: 'A recessed nocturnal threshold concealing structural joints behind matte travertine.',
        matchTerms: ['Shadow Reveal'],
      },
      zineId: zineA.id,
      zineTitle: zineA.title,
    });
    assert.equal(defSave.alreadySaved, false);
    assert.equal(defSave.finding.savedKind, 'linked_definition');

    const storedFindings = getLocalScryFindings(uid);
    assert.equal(
      storedFindings.filter((f) => f.savedKind === 'highlight').length,
      1
    );
    assert.equal(
      storedFindings.filter((f) => f.savedKind === 'linked_definition').length,
      1
    );

    // Compute Composite Taste Vector Centroid
    const summary = computeCompositeTasteVector({
      zines: [zineA, zineB],
      pocket: [],
      anchors: [],
      scryFindings: storedFindings,
      queryInputs: ['Shadow Reveal', 'Exposure'],
      mode: 'Historical Lineage',
    });

    assert.ok((summary.lineageSignalsCount?.linkedDefinitions ?? 0) >= 3);
    assert.equal(summary.lineageSignalsCount?.savedHighlights, 1);
    assert.ok(summary.exposureConcealmentBalance);
    assert.ok(summary.topAttractors.some((n) => n.sourceType === 'scry_highlight' || n.sourceType === 'linked_definition'));

    // Extract Tracked Zine Vectors & Linked Definitions
    const tracked = extractTrackedZineDefinitionVectors({
      zines: [zineA, zineB],
      scryFindings: storedFindings,
      centroidVector: summary.centroidVector,
    });

    assert.ok(tracked.length >= 3);
    const shadowDef = tracked.find((t) => t.term === 'Shadow Reveal');
    assert.ok(shadowDef, 'Expected Shadow Reveal linked definition to be extracted');
    assert.equal(shadowDef.savedToScry, true);
    assert.ok(shadowDef.occurrenceCount >= 2, 'Expected multi-zine occurrence aggregation');

    const starTagDef = tracked.find((t) => t.term.startsWith('*honed-travertine'));
    assert.ok(starTagDef, 'Expected *star-tag specimen definition to be extracted');
    assert.equal(starTagDef.kind, 'StarTag');

    const highlightVec = tracked.find((t) => t.kind === 'Highlight');
    assert.ok(highlightVec, 'Expected saved Zine highlight vector to be present');
    assert.equal(highlightVec.savedToScry, true);

    const balance = computeExposureConcealmentSummary(tracked);
    assert.equal(
      balance.exposureCount + balance.concealmentCount + balance.balancedCount,
      tracked.length
    );

    // Enrich Emergent Zine Theme Clusters with real linked definitions
    const keywords = extractScryKeywordTelemetry({
      zines: [zineA, zineB],
      pocket: [],
      anchors: [],
      scryFindings: storedFindings,
      compositeVector: summary.centroidVector,
    });
    const baseClusters = synthesizeEmergentThemeClusters({
      keywords,
      zines: [zineA, zineB],
      pocket: [],
      compositeVector: summary.centroidVector,
    });
    const enrichedClusters = enrichClustersWithLinkedDefinitions(
      baseClusters,
      tracked,
      summary.centroidVector
    );

    assert.ok(enrichedClusters.length >= 1);
    assert.equal(enrichedClusters[0].id, 'cluster_tracked_linked_definitions');
    assert.ok((enrichedClusters[0].linkedDefinitions?.length ?? 0) >= 2);
  } finally {
    (globalThis as any).localStorage = prevStorage;
    (globalThis as any).window = prevWindow;
  }
});

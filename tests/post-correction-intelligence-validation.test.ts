import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  detectReferenceWriteupLeakage,
  detectUnjustifiedFashionDesignTerms,
  evaluateAndEnforceClaimProvenance,
  isDocumentarySupportingSource,
  normalizeAndValidateStage1Intelligence,
  sanitizeZineProvenanceAndCitations,
  synthesizeDeterministicResearchIntelligence,
} from '../src/utils/zineResearchIntelligence';
import {
  RESEARCH_TAXONOMY_METHODOLOGY,
  buildCuratedPlateNarrative,
  generateCulturalAtlasData,
} from '../src/utils/plateIntelligence';
import { buildFallbackZine } from '../src/utils/zineLogic';
import {
  buildFivePlateCarousel,
  enforceAccessionAndFacadeIntegrity,
} from '../src/utils/editorialIntelligence';
import {
  buildEditionManifestFromZine,
  getLocalZineRevisions,
  getLocalZines,
  saveLocalZineRevisionCheckpoint,
  saveZineLocally,
} from '../src/services/localArchive';
import {
  clearVerifiedOverflowMemoryCache,
  hasOverflowPointer,
  hydrateOverflowVaultIntoCache,
  isColdBootZineStub,
  saveCheckpointWithControlledOverflow,
  saveZineWithControlledOverflow,
} from '../src/services/controlledOverflow';
import {
  hydrateCloudZine,
  serializeV1CloudPagesSummary,
} from '../src/services/firebase';
import {
  buildVerifiedPublicationBundle,
  parseV2ReaderProjectionIntelligence,
  serializeZineIntelligenceForV2Projection,
} from '../src/services/firestoreV2AuthPoC';
import {
  buildSanitizedEditionManifestJson,
  buildSanitizedZineJsonManifest,
  buildZineMarkdownExport,
  buildZinePrintHtmlExport,
} from '../src/utils/exportUtils';
import {
  DEFAULT_ZINE_TIMEOUT_CONFIG,
  resolveZineTimeoutMs,
} from '../src/utils/generationConfig';
import { createPublicationFixtureServer as createMimiServer, publishFixture } from './publication-fixtures';
import type { ResearchSourceProvenance, ZineMetadata } from '../src/types';

function createMemoryStorage(maxBytes?: number) {
  const map = new Map<string, string>();
  const enc = new TextEncoder();
  const storage: Storage = {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(k: string) {
      return map.has(k) ? map.get(k)! : null;
    },
    key(i: number) {
      return Array.from(map.keys())[i] ?? null;
    },
    removeItem(k: string) {
      map.delete(k);
    },
    setItem(k: string, v: string) {
      if (typeof maxBytes === 'number') {
        let total = enc.encode(k).byteLength + enc.encode(v).byteLength;
        for (const [ek, ev] of map.entries()) {
          if (ek === k) continue;
          total += enc.encode(ek).byteLength + enc.encode(ev).byteLength;
        }
        if (total > maxBytes) {
          throw new DOMException('Quota exceeded', 'QuotaExceededError');
        }
      }
      map.set(k, String(v));
    },
  };
  return { storage, map };
}

function createMockIndexedDB() {
  const databases = new Map<
    string,
    { version: number; stores: Map<string, { keyPath: string; records: Map<IDBValidKey, any> }> }
  >();

  const factory: any = {
    async databases() {
      return Array.from(databases.entries()).map(([name, db]) => ({
        name,
        version: db.version,
      }));
    },
    deleteDatabase(name: string) {
      databases.delete(name);
      const req: any = { result: undefined, onsuccess: null, onerror: null };
      queueMicrotask(() => req.onsuccess?.({ target: req }));
      return req;
    },
    open(name: string, requestedVersion?: number) {
      const req: any = {
        result: null,
        error: null,
        transaction: null,
        onupgradeneeded: null,
        onsuccess: null,
        onerror: null,
        onblocked: null,
      };
      queueMicrotask(() => {
        const existed = databases.has(name);
        let dbRec = databases.get(name);
        const targetVer = requestedVersion ?? (dbRec ? dbRec.version : 1);
        const needsUpgrade =
          !existed || (requestedVersion !== undefined && targetVer > dbRec!.version);
        if (!dbRec) {
          dbRec = { version: targetVer, stores: new Map() };
          databases.set(name, dbRec);
        } else if (needsUpgrade) {
          dbRec.version = targetVer;
        }

        const handle: any = {
          name,
          version: dbRec!.version,
          objectStoreNames: {
            get length() {
              return dbRec!.stores.size;
            },
            contains(sName: string) {
              return dbRec!.stores.has(sName);
            },
            item(idx: number) {
              return Array.from(dbRec!.stores.keys())[idx] ?? null;
            },
            [Symbol.iterator]() {
              return dbRec!.stores.keys();
            },
          },
          createObjectStore(sName: string, opts?: { keyPath?: string }) {
            const meta = {
              keyPath: opts?.keyPath || 'id',
              records: new Map<IDBValidKey, any>(),
            };
            dbRec!.stores.set(sName, meta);
            return { createIndex() { return {}; } };
          },
          close() {},
          transaction(storeName: string) {
            const meta = dbRec!.stores.get(storeName);
            if (!meta) {
              throw new DOMException(`NotFoundError: ${storeName}`, 'NotFoundError');
            }
            const tx: any = {
              error: null,
              oncomplete: null,
              onerror: null,
              onabort: null,
              objectStore() {
                return {
                  getAll() {
                    const r: any = { result: null, onsuccess: null, onerror: null };
                    queueMicrotask(() => {
                      r.result = Array.from(meta.records.values()).map((x) =>
                        structuredClone(x)
                      );
                      r.onsuccess?.({ target: r });
                      tx.oncomplete?.();
                    });
                    return r;
                  },
                  get(key: IDBValidKey) {
                    const r: any = { result: undefined, onsuccess: null, onerror: null };
                    queueMicrotask(() => {
                      r.result = meta.records.has(key)
                        ? structuredClone(meta.records.get(key))
                        : undefined;
                      r.onsuccess?.({ target: r });
                      tx.oncomplete?.();
                    });
                    return r;
                  },
                  put(value: any) {
                    const r: any = { result: undefined, onsuccess: null, onerror: null };
                    queueMicrotask(() => {
                      const k = value[meta.keyPath];
                      meta.records.set(k, structuredClone(value));
                      r.result = k;
                      r.onsuccess?.({ target: r });
                      tx.oncomplete?.();
                    });
                    return r;
                  },
                  delete(key: IDBValidKey) {
                    const r: any = { result: undefined, onsuccess: null, onerror: null };
                    queueMicrotask(() => {
                      meta.records.delete(key);
                      r.onsuccess?.({ target: r });
                      tx.oncomplete?.();
                    });
                    return r;
                  },
                };
              },
            };
            return tx;
          },
        };

        req.result = handle;
        if (needsUpgrade && req.onupgradeneeded) {
          req.transaction = { abort() {} };
          req.onupgradeneeded({ target: req });
        }
        req.onsuccess?.({ target: req });
      });
      return req;
    },
  };

  return { factory, databases };
}

test('Workstream 1 — Claim-Level Provenance: distinguishes retrieval, verification, and claim support, flags overreach, preserves analytical/speculative categories, and strips unsupported sourceIds everywhere', async () => {
  const nowIso = new Date().toISOString();
  const retrievedSrc: ResearchSourceProvenance = {
    sourceId: 'src_ext_01',
    title: 'ETH Zürich Hydraulic Laboratory Bulletin on Grande Dixence',
    uri: 'https://ethz.ch/hydraulics/grande-dixence-1965',
    domain: 'ethz.ch',
    retrievedAt: nowIso,
    retrievalStatus: 'retrieved',
    verificationStatus: 'verified_external',
    verificationDetail: 'verified_grounding_uri',
    retrievalMethod: 'search_grounding',
  };
  const suppliedSrc: ResearchSourceProvenance = {
    sourceId: 'src_acc_01',
    title: 'Canton Valais Concession Dossier (User Uploaded PDF)',
    retrievedAt: nowIso,
    retrievalStatus: 'user_provided',
    verificationStatus: 'user_supplied',
    verificationDetail: 'user_supplied_reference_only',
    retrievalMethod: 'user_supplied_accession',
  };
  const contextualAnchor: ResearchSourceProvenance = {
    sourceId: 'src_anc_01',
    title: 'alpine_concrete',
    retrievedAt: nowIso,
    retrievalStatus: 'contextual_only',
    verificationStatus: 'studio_context',
    verificationDetail: 'contextual_tag_only',
    retrievalMethod: 'studio_anchor',
  };

  assert.equal(isDocumentarySupportingSource(retrievedSrc), true);
  assert.equal(isDocumentarySupportingSource(suppliedSrc), true);
  assert.equal(
    isDocumentarySupportingSource(contextualAnchor),
    false,
    'Contextual Studio anchor tags must NEVER qualify as documentary support'
  );

  const docMap = new Map<string, ResearchSourceProvenance>([
    [retrievedSrc.sourceId, retrievedSrc],
    [suppliedSrc.sourceId, suppliedSrc],
  ]);

  // 1a. Supported documented_fact backed by retrieved external source
  const validFact = evaluateAndEnforceClaimProvenance(
    {
      claimId: 'c1',
      statement: 'Grande Dixence completed its principal gravity dam stages in Canton Valais.',
      epistemicLevel: 'documented_fact',
      citationIds: ['src_ext_01', 'src_ghost_999', 'src_anc_01'],
    },
    docMap
  );
  assert.equal(validFact.epistemicLevel, 'documented_fact');
  assert.deepEqual(validFact.citationIds, ['src_ext_01']);
  assert.equal(validFact.supportStatus, 'supported');
  assert.equal(validFact.exceedsEvidence, false);

  // 1b. Unsupported documented_fact citing only studio_anchor + ghost ID -> downgraded to analytical_inference
  const downgradedFact = evaluateAndEnforceClaimProvenance(
    {
      claimId: 'c2',
      statement: 'Concrete aggregate expansion altered turbine gallery tolerances.',
      epistemicLevel: 'documented_fact',
      citationIds: ['src_anc_01', 'src_invented_42'],
    },
    docMap
  );
  assert.equal(downgradedFact.epistemicLevel, 'analytical_inference');
  assert.deepEqual(downgradedFact.citationIds, []);
  assert.equal(downgradedFact.supportStatus, 'unsupported_downgraded');
  assert.ok(downgradedFact.provenanceNote && downgradedFact.provenanceNote.length > 15);

  // 1c. Claim exceeding the evidence (unverified quantitative/archival overreach) -> flagged with exceedsEvidence: true
  const overreachClaim = evaluateAndEnforceClaimProvenance(
    {
      claimId: 'c3',
      statement:
        'Archival records confirm in Folio #4092 that 87.4% of spillways failed inspection.',
      epistemicLevel: 'documented_fact',
      citationIds: ['src_acc_01'], // Bare user-supplied title without external verification
    },
    docMap,
    'Alpine hydroelectric dam concrete durability'
  );
  assert.equal(overreachClaim.exceedsEvidence, true);
  assert.equal(overreachClaim.supportStatus, 'exceeds_evidence_flagged');
  assert.equal(
    overreachClaim.epistemicLevel,
    'analytical_inference',
    'Quantitative/archival overreach cited only to an unverified title must not stand as documented_fact'
  );

  // 1d. Preserve analytical_inference and speculative_interpretation as distinct categories
  const preservedInference = evaluateAndEnforceClaimProvenance(
    {
      claimId: 'c4',
      statement: 'Concession renewal timelines incentivize conservative structural retrofits.',
      epistemicLevel: 'analytical_inference',
      citationIds: [],
    },
    docMap
  );
  const preservedSpeculation = evaluateAndEnforceClaimProvenance(
    {
      claimId: 'c5',
      statement:
        'Over the next half-century, glacial retreat could invert seasonal reservoir storage rules.',
      epistemicLevel: 'speculative_interpretation',
      citationIds: [],
    },
    docMap
  );
  assert.equal(preservedInference.epistemicLevel, 'analytical_inference');
  assert.equal(preservedSpeculation.epistemicLevel, 'speculative_interpretation');
  assert.notEqual(preservedInference.epistemicLevel, preservedSpeculation.epistemicLevel);

  // 1e. End-to-end unsupported sourceId stripping across Reader/ZineContent, Exports, and Publication API
  const baseZine = buildFallbackZine(
    'Post-war Alpine hydroelectric dams and concrete aggregate aging in Switzerland',
    'Academic',
    'curator_valais',
    { compositionMode: 'standard' }
  );

  // Inject poisoned citations & unsupported sourceIds across every citation-bearing surface
  const poisonedZine: ZineMetadata = {
    id: 'zine_prov_poison_01',
    userId: 'user_valais_01',
    userHandle: 'curator_valais',
    title: baseZine.title,
    tone: 'Academic',
    coverImageUrl: null,
    timestamp: Date.now(),
    likes: 0,
    content: {
      ...baseZine,
      pages: baseZine.pages.map((p, idx) => ({
        ...p,
        groundingCitations: [
          ...(p.groundingCitations || []),
          {
            sourceId: `src_hallucinated_${idx}`,
            sourceTitle: 'Hallucinated Journal of Nonexistent Dams',
            citationText: 'Fabricated quote',
            pageOrUrl: 'https://fake-hallucinated-domain.invalid/paper',
            relation: 'supports' as const,
            epistemicLevel: 'documented_fact' as const,
            verificationStatus: 'unverified_context' as any,
          },
        ],
        groundingSources: [
          {
            title: 'Unverified Rogue Link',
            uri: 'https://rogue-unverified.invalid/doc',
          },
        ],
      })),
      mirrorSpecimenPlate: baseZine.mirrorSpecimenPlate
        ? {
            ...baseZine.mirrorSpecimenPlate,
            citationTrail: [
              ...(baseZine.mirrorSpecimenPlate.citationTrail || []),
              'Fabricated Source src_hallucinated_0 (https://rogue-unverified.invalid/doc)',
            ],
          }
        : undefined,
    },
  };

  const sanitizedReaderContent = sanitizeZineProvenanceAndCitations(poisonedZine.content);
  const serializedReader = JSON.stringify(sanitizedReaderContent);
  assert.equal(serializedReader.includes('src_hallucinated_'), false);
  assert.equal(serializedReader.includes('rogue-unverified.invalid'), false);
  assert.equal(serializedReader.includes('fake-hallucinated-domain.invalid'), false);

  const exportedMd = buildZineMarkdownExport(poisonedZine);
  const exportedJson = JSON.stringify(buildSanitizedZineJsonManifest(poisonedZine));
  const exportedHtml = buildZinePrintHtmlExport(poisonedZine);
  for (const artifact of [exportedMd, exportedJson, exportedHtml]) {
    assert.equal(artifact.includes('src_hallucinated_'), false);
    assert.equal(artifact.includes('rogue-unverified.invalid'), false);
  }
});

test('Workstream 2 — Adaptive Research Clusters & Zero Fashion/Design Contamination: handles ambiguous, narrow, interdisciplinary, and evidence-poor prompts', () => {
  assert.equal(RESEARCH_TAXONOMY_METHODOLOGY.clusterRequirements.minClusters, 1);
  assert.deepEqual(RESEARCH_TAXONOMY_METHODOLOGY.clusterRequirements.targetClusterRange, [3, 6]);

  // 2a. Ultra-terse ambiguous 1-word prompt -> 1 cluster, 0 self-looping relationships
  const singleWordAmbiguous = synthesizeDeterministicResearchIntelligence({
    rawText: 'threshold',
    tone: 'Academic',
  });
  assert.equal(singleWordAmbiguous.inquiryProfile, 'ambiguous');
  assert.equal(singleWordAmbiguous.evidenceDensity, 'evidence_poor');
  assert.equal(singleWordAmbiguous.clusters.length, 1);
  assert.equal(singleWordAmbiguous.relationships.length, 0);
  assert.equal(singleWordAmbiguous.blueprint.actCount, 2);

  // Verify curated narrative still builds 2 coherent Acts cleanly when clusters.length === 1
  const singleClusterNarrative = buildCuratedPlateNarrative({
    rawThought: 'threshold',
    tone: 'Academic',
    handle: 'subject_01',
    intelligence: singleWordAmbiguous,
  });
  assert.equal(singleClusterNarrative.pages.length, 2);

  // 2b. Deliberately evidence-poor inquiry -> 2 clusters, 1 non-self-looping relationship
  const evidencePoorPrompt =
    'The lost unrecorded 1911 wireless codebooks of Jan Mayen Arctic meteorological outposts with no surviving ledger';
  const evidencePoorIntel = synthesizeDeterministicResearchIntelligence({
    rawText: evidencePoorPrompt,
    tone: 'Academic',
  });
  assert.equal(evidencePoorIntel.inquiryProfile, 'evidence_poor');
  assert.equal(evidencePoorIntel.evidenceDensity, 'evidence_poor');
  assert.equal(evidencePoorIntel.clusters.length, 2);
  assert.equal(evidencePoorIntel.relationships.length, 1);
  assert.notEqual(
    evidencePoorIntel.relationships[0].fromClusterId,
    evidencePoorIntel.relationships[0].toClusterId
  );

  // 2c. Narrow technical prompt -> 2-3 clusters
  const narrowPrompt = '35mm nitrate splice cement chemistry';
  const narrowIntel = synthesizeDeterministicResearchIntelligence({
    rawText: narrowPrompt,
    tone: 'Academic',
  });
  assert.equal(narrowIntel.inquiryProfile, 'narrow');
  assert.ok(
    narrowIntel.clusters.length >= 2 && narrowIntel.clusters.length <= 3,
    `Expected 2-3 clusters for narrow prompt, got ${narrowIntel.clusters.length}`
  );

  // 2d. Interdisciplinary prompt -> 4-5 clusters
  const interdisciplinaryPrompt =
    'Post-war Alpine hydroelectric dam concrete aging intersected with sovereign bond fiscal clearing schedules and municipal water concessions';
  const interIntel = synthesizeDeterministicResearchIntelligence({
    rawText: interdisciplinaryPrompt,
    tone: 'Academic',
    externalGroundedSources: [
      {
        title: 'Swiss Federal Office of Energy — Dam Concessions',
        uri: 'https://bfe.admin.ch/hydropower-concessions',
        method: 'search_grounding',
      },
      {
        title: 'BIS Sovereign Bond Clearing Working Paper',
        uri: 'https://bis.org/publ/work990.htm',
        method: 'search_grounding',
      },
    ],
  });
  assert.equal(interIntel.inquiryProfile, 'interdisciplinary');
  assert.equal(interIntel.evidenceDensity, 'rich');
  assert.equal(interIntel.clusters.length, 5);
  assert.ok(interIntel.relationships.length >= 4);

  // 2e. Zero generic fashion, design, or aesthetic vocabulary injected into non-fashion prompts
  for (const [prompt, intel] of [
    ['threshold', singleWordAmbiguous],
    [evidencePoorPrompt, evidencePoorIntel],
    [narrowPrompt, narrowIntel],
    [interdisciplinaryPrompt, interIntel],
  ] as const) {
    const unjustified = detectUnjustifiedFashionDesignTerms(intel, prompt);
    assert.deepEqual(
      unjustified,
      [],
      `Unexpected fashion/design/aesthetic terms injected for "${prompt}": ${unjustified.join(', ')}`
    );
    assert.deepEqual(detectReferenceWriteupLeakage(intel, prompt), []);
  }

  // 2f. Stage 1 validator actively rescues model-injected fashion/aesthetic axes or sparse over-clustering
  const contaminatedStage1 = normalizeAndValidateStage1Intelligence(
    {
      knowledgeDomains: ['Fashion Trend Forecasting', 'Luxury Brand Strategy'],
      axes: {
        yAxisHigh: 'HIGH FASHION RUNWAY LUXURY',
        yAxisLow: 'STREETWEAR VIBE',
        xAxisHigh: 'AESTHETIC DESIGN',
        xAxisLow: 'CHIC STYLING',
      },
      clusters: [
        { name: 'Cluster A', subtitle: 'A', definition: 'Valid maritime telemetry note.' },
        { name: 'Cluster B', subtitle: 'B', definition: 'Valid Arctic barometer log.' },
        { name: 'Cluster C', subtitle: 'C', definition: 'Over-clustered padding 3.' },
        { name: 'Cluster D', subtitle: 'D', definition: 'Over-clustered padding 4.' },
        { name: 'Cluster E', subtitle: 'E', definition: 'Over-clustered padding 5.' },
      ],
    },
    { rawText: evidencePoorPrompt, tone: 'Academic' }
  );
  assert.ok(
    contaminatedStage1.clusters.length <= 3,
    `Expected sparse/evidence-poor cap <= 3 clusters, got ${contaminatedStage1.clusters.length}`
  );
  assert.deepEqual(
    detectUnjustifiedFashionDesignTerms(contaminatedStage1, evidencePoorPrompt),
    []
  );
});

test('Workstream 3 — Editorial Blueprint Durability across Local Save, IndexedDB Overflow, Cold-Boot Hydration, Revisions, Cloud V1, Cloud V2 PoC, Publication Projection, and Exports', async () => {
  const { storage } = createMemoryStorage(45_000); // Tight localStorage quota forcing controlled IndexedDB overflow for large payloads
  const { factory } = createMockIndexedDB();
  const prevLocalStorage = (globalThis as any).localStorage;
  const prevIndexedDB = (globalThis as any).indexedDB;
  (globalThis as any).localStorage = storage;
  (globalThis as any).indexedDB = factory;

  try {
    const inquiry =
      'Ottoman movable Arabic typefaces in 18th-century Constantinople: Ibrahim Müteferrika press, ligature matrices, and scribal guild authority';
    const groundedIntel = synthesizeDeterministicResearchIntelligence({
      rawText: inquiry,
      tone: 'Academic',
      compositionMode: 'deep',
      externalGroundedSources: [
        {
          title: 'Sabev — Waiting for Godot: The Formation of Ottoman Print Culture',
          uri: 'https://www.jstor.org/stable/ottoman-print-1727',
          method: 'search_grounding',
        },
      ],
      activeReferenceBindings: [
        {
          id: 'acc_muteferrika_01',
          title: '1729 Vankulu Lugati Colophon Transcription',
          role: 'primary_source',
          excerpt: '1729 Constantinople colophon transcription',
        },
      ],
    });

    const zineContent = buildFallbackZine(inquiry, 'Academic', 'archivist_ist', {
      compositionMode: 'deep',
      precomputedIntelligence: groundedIntel,
    });
    // Attach large SVG data URI to trigger controlled IndexedDB overflow deterministically
    const heavyPaddingSvg = `data:image/svg+xml;utf8,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg"><desc>${'M'.repeat(42_000)}</desc></svg>`
    )}`;
    zineContent.coverMediaUrl = heavyPaddingSvg;

    const uid = 'uid_durability_01';
    const originalZine: ZineMetadata = {
      id: 'zine_durability_ottoman_01',
      slug: 'ottoman-movable-type-durability',
      userId: uid,
      userHandle: 'archivist_ist',
      title: zineContent.title,
      tone: 'Academic',
      coverImageUrl: heavyPaddingSvg,
      timestamp: Date.now(),
      likes: 2,
      content: zineContent,
    };

    const assertIntelligenceIntact = (label: string, target: {
      researchIntelligence?: any;
      editorialBlueprint?: any;
      pages?: Array<{ epistemicSummary?: string; informationStackIds?: string[] }>;
    }) => {
      assert.ok(target.researchIntelligence, `[${label}] Missing researchIntelligence`);
      assert.ok(target.editorialBlueprint, `[${label}] Missing editorialBlueprint`);
      assert.equal(
        target.editorialBlueprint.actCount,
        groundedIntel.blueprint.actCount,
        `[${label}] Blueprint actCount mismatch`
      );
      assert.equal(
        target.researchIntelligence.informationStacks.length,
        groundedIntel.informationStacks.length,
        `[${label}] InformationStacks count mismatch`
      );
      assert.equal(
        target.researchIntelligence.sources.length,
        groundedIntel.sources.length,
        `[${label}] Source provenance count mismatch`
      );
      assert.equal(
        target.researchIntelligence.relationships.length,
        groundedIntel.relationships.length,
        `[${label}] Cluster relationships count mismatch`
      );
      if (target.pages && target.pages.length > 0) {
        for (const p of target.pages) {
          assert.ok(
            p.epistemicSummary && p.epistemicSummary.length > 10,
            `[${label}] Missing plate epistemicSummary`
          );
          assert.ok(
            Array.isArray(p.informationStackIds) && p.informationStackIds.length > 0,
            `[${label}] Missing plate informationStackIds`
          );
        }
      }
    };

    // 3.1 Local inline save (with generous storage)
    const { storage: roomyStorage } = createMemoryStorage();
    (globalThis as any).localStorage = roomyStorage;
    const inlineRes = saveZineLocally(originalZine, uid);
    assert.equal(inlineRes.ok, true);
    const loadedInline = getLocalZines(uid).find((z) => z.id === originalZine.id)!;
    assertIntelligenceIntact('Local Save', loadedInline.content);

    // 3.2 Controlled IndexedDB overflow + 3.3 Cold-boot hydration
    (globalThis as any).localStorage = storage;
    const overflowRes = await saveZineWithControlledOverflow(originalZine, uid, {
      localStorageRef: storage,
      indexedDBRef: factory,
    });
    assert.equal(overflowRes.ok, true);
    assert.equal(overflowRes.storageLocation, 'indexedDB_verified_overflow');

    const rawStoredList = JSON.parse(
      storage.getItem(`mimi_local_zines_v3_${uid}`) || '[]'
    );
    const pointerStub = rawStoredList.find((z: any) => z.id === originalZine.id);
    assert.equal(hasOverflowPointer(pointerStub), true);
    assert.equal(isColdBootZineStub(pointerStub), true);
    assert.ok(pointerStub.content.editorialBlueprint, 'Pointer stub preserves editorialBlueprint');

    // Simulate browser cold-boot by wiping in-memory cache, then hydrating from IndexedDB vault
    clearVerifiedOverflowMemoryCache();
    const hydration = await hydrateOverflowVaultIntoCache({
      localStorageRef: storage,
      indexedDBRef: factory,
    });
    assert.ok(hydration.hydratedZines >= 1);

    const coldBootHydrated = getLocalZines(uid).find((z) => z.id === originalZine.id)!;
    assert.equal(isColdBootZineStub(coldBootHydrated), false);
    assertIntelligenceIntact('Cold-Boot Hydration', coldBootHydrated.content);

    // 3.4 Revision checkpoints (both inline and overflow-backed)
    (globalThis as any).localStorage = roomyStorage;
    const inlineRev = saveLocalZineRevisionCheckpoint(
      originalZine.id,
      'Checkpoint Alpha',
      originalZine.content,
      'review',
      uid
    );
    assert.equal(inlineRev.writeResult.ok, true);
    const savedInlineRevs = getLocalZineRevisions(originalZine.id, uid);
    assertIntelligenceIntact('Inline Revision Checkpoint', savedInlineRevs[0].contentSnapshot);

    (globalThis as any).localStorage = storage;
    const overflowRev = await saveCheckpointWithControlledOverflow(
      originalZine.id,
      'Overflow Checkpoint Beta',
      originalZine.content,
      'finalized',
      uid,
      { localStorageRef: storage, indexedDBRef: factory }
    );
    assert.equal(overflowRev.ok, true);
    clearVerifiedOverflowMemoryCache();
    await hydrateOverflowVaultIntoCache({
      localStorageRef: storage,
      indexedDBRef: factory,
    });
    const hydratedRevs = getLocalZineRevisions(originalZine.id, uid);
    assertIntelligenceIntact(
      'Overflow Cold-Boot Revision Checkpoint',
      hydratedRevs[0].contentSnapshot
    );

    // 3.5 Cloud V1 serialization & hydration (<= 19,500 chars per deployed firestore.rules)
    const v1PagesSummary = serializeV1CloudPagesSummary(originalZine.content);
    assert.ok(
      v1PagesSummary.length <= 19_500,
      `V1 pagesSummary (${v1PagesSummary.length}) must fit within deployed 19,500-char Firestore rule`
    );
    const hydratedV1 = hydrateCloudZine({
      id: originalZine.id,
      userId: uid,
      userHandle: originalZine.userHandle,
      title: originalZine.title,
      tone: originalZine.tone,
      oracularMirror: originalZine.content.oracular_mirror,
      expandedReflection: originalZine.content.expanded_reflection,
      pagesSummary: v1PagesSummary,
    });
    assertIntelligenceIntact('Cloud V1 Serialization', hydratedV1.content);
    assert.ok(hydratedV1.content.culturalAtlas, 'Cloud V1 reconstructs CulturalAtlasData');

    // 3.6 Cloud V2 PoC serialization & validation (keeping V2 production writes disabled)
    const v2PlatesBodyJson = serializeZineIntelligenceForV2Projection(originalZine.content);
    const v2Validated = buildVerifiedPublicationBundle({
      caller: {
        uid,
        email: 'archivist@example.org',
        emailVerified: true,
        authMode: 'server_id_token_verified',
        issuer: 'https://securetoken.google.com/mimiyou',
        audience: 'mimiyou',
        issuedAtSec: Math.floor(Date.now() / 1000) - 60,
        expiresAtSec: Math.floor(Date.now() / 1000) + 3600,
        authTimeSec: Math.floor(Date.now() / 1000) - 60,
        customClaims: { admin: false, role: null },
        rawToken: 'verified.jwt.stub',
      },
      parentZine: {
        id: originalZine.id,
        ownerId: uid,
        celestialAuthorized: false,
      },
      privateCalibration: null,
      untrustedClientInput: {
        id: 'pub_ottoman_v2_01',
        revisionId: 'rev_ottoman_01',
        authorHandle: 'archivist_ist',
        slug: 'ottoman-movable-type-v2',
        visibility: 'public',
        title: originalZine.title,
        subtitle: '18th-Century Istanbul Typography',
        tone: 'Academic',
        coverAssetId: 'asset_cover_01',
        coverImageUrl: 'https://storage.googleapis.com/mimiyou/covers/ottoman.jpg',
        activeSurfaces: [
          'continuum',
          'cover',
          'poster_monograph',
          'cultural_atlas',
          'screenwriter',
          'act_1',
          'act_2',
          'act_3',
          'act_4',
          'semiotics',
          'carousel_plate',
          'conclusion',
        ],
        readerProjection: {
          oracularMirror: originalZine.content.oracular_mirror,
          expandedReflection: originalZine.content.expanded_reflection,
          conclusionThesis: originalZine.content.structuralConclusion || 'Closing synthesis.',
          platesBodyJson: v2PlatesBodyJson,
          celestial: { mode: 'omitted' },
        },
      },
    });
    assert.ok(v2Validated.publicProjectionRecord);
    const parsedV2 = parseV2ReaderProjectionIntelligence(
      v2Validated.publicProjectionRecord!.readerProjection.platesBodyJson
    );
    assertIntelligenceIntact('Cloud V2 PoC Projection', parsedV2);

    // 3.7 Publication projection (local EditionManifest + HTTP /api/publications/publish)
    const manifest = buildEditionManifestFromZine(originalZine, 'public');
    const actPlates = manifest.plates.filter((pl) => pl.plateCode.includes('// ACT'));
    assert.equal(actPlates.length, originalZine.content.pages.length);
    assertIntelligenceIntact('Publication EditionManifest', {
      researchIntelligence: manifest.researchIntelligence,
      editorialBlueprint: manifest.editorialBlueprint,
      pages: actPlates,
    });

    const httpServer = await createMimiServer({ serveFrontend: false });
    await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', () => resolve()));
    const addr = httpServer.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    try {
      const pubRes = await publishFixture(`http://127.0.0.1:${port}/api/publications/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          zine: { ...originalZine, coverImageUrl: null, content: { ...originalZine.content, coverMediaUrl: undefined } },
          visibility: 'public',
        }),
      });
      assert.equal(pubRes.status, 200);
      const pubData = (await pubRes.json()) as any;
      const getPubRes = await fetch(
        `http://127.0.0.1:${port}/api/publications/${pubData.publication.slug}`
      );
      assert.equal(getPubRes.status, 200);
      const getPubJson = (await getPubRes.json()) as any;
      assertIntelligenceIntact('Server Published Projection', getPubJson.zine.content);
    } finally {
      await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    }

    // 3.8 Markdown, JSON, and Print/PDF Exports
    const mdExport = buildZineMarkdownExport(originalZine, 'https://www.mimi.you/z/ottoman');
    assert.match(mdExport, /## Editorial Blueprint & Research Intelligence/);
    assert.match(mdExport, /## Evidence-Backed Information Stacks/);
    assert.match(mdExport, /## Conceptual Cluster Relationships/);
    assert.match(mdExport, /## Documentary Source Provenance/);
    assert.match(mdExport, /Epistemic Summary/);
    assert.match(mdExport, /jstor\.org\/stable\/ottoman-print-1727/);

    const jsonManifest = buildSanitizedZineJsonManifest(originalZine);
    assertIntelligenceIntact('JSON Zine Export', {
      researchIntelligence: jsonManifest.researchIntelligence,
      editorialBlueprint: jsonManifest.editorialBlueprint,
      pages: jsonManifest.content.pages,
    });

    const editionJson = buildSanitizedEditionManifestJson(manifest);
    assertIntelligenceIntact('JSON Edition Manifest Export', {
      researchIntelligence: editionJson.researchIntelligence,
      editorialBlueprint: editionJson.editorialBlueprint,
      pages: editionJson.plates.filter((pl) => pl.plateCode.includes('// ACT')),
    });

    const printHtml = buildZinePrintHtmlExport(originalZine);
    assert.match(printHtml, /Editorial Blueprint &amp; Epistemic Ledger/);
    assert.match(printHtml, /CLUSTER RELATIONSHIPS/);
    assert.match(printHtml, /DOCUMENTARY SOURCE PROVENANCE/);
    assert.match(printHtml, /jstor\.org\/stable\/ottoman-print-1727/);
  } finally {
    clearVerifiedOverflowMemoryCache();
    (globalThis as any).localStorage = prevLocalStorage;
    (globalThis as any).indexedDB = prevIndexedDB;
  }
});

test('Workstream 4 — 5-Subject Quality Review Matrix + Preserved Surfaces, Carousel, Celestial & Timeout Calibration', () => {
  const FIVE_SUBJECT_QUALITY_MATRIX = [
    {
      id: 'alpine_hydro',
      prompt:
        'Post-war Alpine hydroelectric dams, Alkali-Silica concrete aggregate aging, and municipal water-rights concessions in Switzerland',
      expectedDomain: /Infrastructure|Material|Ecology|Hydrology|Engineering/i,
    },
    {
      id: 'ottoman_type',
      prompt:
        'Ottoman movable Arabic typefaces in 18th-century Constantinople: Ibrahim Müteferrika press, ligature matrices, and scribal guild authority',
      expectedDomain: /Typography|Print|Book|Manuscript|Philology/i,
    },
    {
      id: 'slime_mold',
      prompt:
        'Physarum polycephalum slime-mold cytoplasmic shuttle streaming, spatial pathfinding, and bio-inspired transport networks',
      expectedDomain: /Biological|Ecological|Complex|Systems|Cybernetics/i,
    },
    {
      id: 'soviet_synth',
      prompt:
        'Late-Soviet photo-optic ANS synthesizers, microtonal drawn-sound scores, and Moscow experimental film soundtracks',
      expectedDomain: /Cinema|Acoustics|Media|Performance/i,
    },
    {
      id: 'jan_mayen_evidence_poor',
      prompt:
        'The lost unrecorded 1911 wireless codebooks of Jan Mayen Arctic meteorological outposts with no surviving ledger',
      expectedDomain: /Archival|Historiography|Cultural|Material|Media/i,
    },
  ];

  const generated = FIVE_SUBJECT_QUALITY_MATRIX.map((spec) => {
    const intel = synthesizeDeterministicResearchIntelligence({
      rawText: spec.prompt,
      tone: 'Academic',
      compositionMode: spec.id === 'jan_mayen_evidence_poor' ? 'lite' : 'deep',
    });
    const rawZine = buildFallbackZine(spec.prompt, 'Academic', 'reviewer_01', {
      compositionMode: spec.id === 'jan_mayen_evidence_poor' ? 'lite' : 'deep',
      precomputedIntelligence: intel,
    });
    const enforced = enforceAccessionAndFacadeIntegrity({
      zine: rawZine,
      accessions: [],
      touchpoints: [],
      commentary: [],
      position: {
        subject: intel.inquiryInterpretation.primarySubject,
        thesis: intel.editorialSynthesis,
        perspective: 'critical',
        intent: 'document',
        editorialDepth: 'essay',
      },
    });
    return { spec, intel, zine: enforced };
  });

  for (const { spec, intel, zine } of generated) {
    // 1. Domain relevance & zero reference/fashion contamination
    assert.match(intel.knowledgeDomains.join(' '), spec.expectedDomain);
    assert.deepEqual(detectReferenceWriteupLeakage(zine, spec.prompt), []);
    assert.deepEqual(detectUnjustifiedFashionDesignTerms(intel, spec.prompt), []);

    // 2. Adaptive cluster & Act bounds
    if (spec.id === 'jan_mayen_evidence_poor') {
      assert.equal(intel.evidenceDensity, 'evidence_poor');
      assert.equal(intel.clusters.length, 2);
      assert.equal(zine.pages.length, 2, 'Evidence-poor issue uses concise 2-Act arc without artificial padding');
    } else {
      assert.ok(intel.clusters.length >= 3 && intel.clusters.length <= 6);
      assert.equal(zine.pages.length, 4);
    }

    // 3. Instrument distinctiveness across Acts, Semiotics, Screenwriter, Conclusion, Atlas, Mirror
    assert.ok(zine.coverComposite, `[${spec.id}] Cover Composite Monograph present`);
    assert.ok(zine.culturalAtlas, `[${spec.id}] Cultural Atlas present`);
    assert.ok((zine.screenwritePlate?.dialogue?.length ?? 0) >= 2, `[${spec.id}] Screenwriter dialogue present`);
    assert.ok(zine.semioticTouchpoints?.lexicon.term, `[${spec.id}] Semiotics lexicon present`);
    assert.ok(zine.conclusionPlate?.centralQuestionRevisited, `[${spec.id}] Conclusion synthesis present`);
    assert.ok(zine.mirrorSpecimenPlate?.reflectiveInterpretation, `[${spec.id}] Mirror specimen present`);
    assert.notEqual(
      zine.pages[0].bodyCopy,
      zine.conclusionPlate?.finalEditorialObservation,
      `[${spec.id}] Act 1 and Conclusion must advance distinct roles rather than repeating text`
    );

    // 4. Independent Five-Plate Carousel (always 5 canonical roles even for 2-Act evidence-poor zine!)
    const carousel = buildFivePlateCarousel(zine);
    assert.equal(carousel.length, 5);
    assert.deepEqual(
      carousel.map((c) => c.carouselRole),
      [
        '01_threshold',
        '02_observation',
        '03_touchpoint',
        '04_interpretation',
        '05_conclusion',
      ]
    );

    // 5. Celestial opt-in privacy safeguard preserved by default
    assert.equal(zine.celestialCalibration?.isUserAuthorized, false);
    assert.equal(zine.celestialCalibration?.enabled, false);
    assert.equal(zine.celestialCalibration?.includedInPublication, false);
  }

  // Pairwise conceptual originality across all 5 subjects
  for (let i = 0; i < generated.length; i++) {
    for (let j = i + 1; j < generated.length; j++) {
      assert.notEqual(generated[i].zine.title, generated[j].zine.title);
      assert.notEqual(
        generated[i].intel.clusters[0].name,
        generated[j].intel.clusters[0].name
      );
      assert.notEqual(
        generated[i].zine.pages[0].bodyCopy,
        generated[j].zine.pages[0].bodyCopy
      );
    }
  }

  // 6. Empirical Gemini timeout calibration preserved intact
  assert.equal(DEFAULT_ZINE_TIMEOUT_CONFIG.liteMs, 30_000);
  assert.equal(DEFAULT_ZINE_TIMEOUT_CONFIG.standardMs, 75_000);
  assert.equal(DEFAULT_ZINE_TIMEOUT_CONFIG.deepMs, 180_000);
  assert.equal(DEFAULT_ZINE_TIMEOUT_CONFIG.searchAddonMs, 25_000);
  assert.equal(DEFAULT_ZINE_TIMEOUT_CONFIG.mediaAddonMs, 25_000);
  assert.equal(
    resolveZineTimeoutMs({ compositionMode: 'deep', useSearch: true }).timeoutMs,
    205_000
  );
  assert.equal(
    resolveZineTimeoutMs({ compositionMode: 'standard', hasMedia: true }).timeoutMs,
    100_000
  );
});

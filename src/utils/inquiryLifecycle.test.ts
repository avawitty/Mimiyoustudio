import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  assessOriginalThought,
  buildStudioSeedFromInquiry,
  createInquiryDraft,
  hydrateValidatedInquiryFromCloud,
  INQUIRY_BLUEPRINT_LIMITS,
  linkZineToInquiryRecord,
  matchSupportingContext,
  mergeInquiryQueries,
  mergeInquiryReceiptIds,
  mergeValidatedInquiries,
  reviseInquiryDraft,
  sanitizeValidatedInquiryForCloud,
  validateInquiryRecord,
} from './inquiryLifecycle';
import {
  attachReceiptToInquiryRecord,
  promoteScryResultToInquiry,
  toInquiryObject,
} from './intellectualLineage';
import type { TasteNode, WardrobeItem, ZineMetadata } from '../types';

const SAMPLE_CORPUS = {
  zines: [
    {
      id: 'zine_travertine_01',
      userId: 'user_1',
      userHandle: '@ava',
      title: 'Travertine Quietude & Dry-Hand Wool',
      tone: 'Editorial',
      timestamp: Date.now() - 86_400_000,
      likes: 0,
      abstract: 'Study of honed mineral stone joints paired with unlined charcoal tailoring.',
      tags: ['travertine', 'wool', 'architecture'],
      content: {
        title: 'Travertine Quietude & Dry-Hand Wool',
        oracular_mirror: 'Stone holds shadow longer than gloss.',
      } as any,
    } as ZineMetadata,
  ],
  pocketItems: [],
  wardrobeItems: [
    {
      id: 'ward_coat_01',
      title: 'Unlined Dry-Hand Wool Overcoat',
      category: 'Outerwear',
      brandOrMaker: 'Studio Atelier',
      status: 'owned',
      imageUrl: '',
      materials: 'Dry-hand virgin wool',
      silhouette: 'Structured tailored overcoat',
      color: 'Charcoal Limestone',
      wearCount: 12,
      stylingNotes: 'Pairs with raw travertine tones and matte tailoring.',
      createdAt: new Date(Date.now() - 86_400_000).toISOString(),
      updatedAt: new Date(Date.now() - 86_400_000).toISOString(),
    } as WardrobeItem,
  ],
  anchors: [],
  tasteGraphNodes: [
    {
      id: 'node_approved_mineral',
      label: 'Honed Travertine Surfaces',
      nodeType: 'material',
      source: 'user_stated',
      approvalState: 'approved',
      visibility: 'private',
      semanticRing: 'core',
      description: 'Matte architectural stone with dry mineral grain.',
    } as TasteNode,
    {
      id: 'node_excluded_gloss',
      label: 'High-Gloss Travertine Plastic',
      nodeType: 'material',
      source: 'user_stated',
      approvalState: 'rejected',
      visibility: 'private',
      semanticRing: 'boundary',
      description: 'Explicitly rejected synthetic sheen.',
    } as TasteNode,
  ],
  tailorPaletteName: 'Mineral Archive',
  tailorKeywords: ['travertine', 'charcoal', 'matte'],
};

test('assessOriginalThought detects intent and extracts aesthetic dimensions', () => {
  const material = assessOriginalThought(
    'How does raw travertine architecture converse with tailored wool silhouettes?'
  );
  assert.equal(material.intent, 'material_study');
  assert.ok(material.title.startsWith('How does raw travertine'));
  assert.ok(!material.title.startsWith('Es '));
  assert.ok(material.structuredAssessment.aestheticDimensions.includes('Mineral & Brutalist Materiality'));
  assert.ok(material.structuredAssessment.aestheticDimensions.includes('Tailored Sartorial Craft'));
  assert.ok(material.structuredAssessment.guidingQuestions.length >= 3);

  const retrieval = assessOriginalThought('Find the materials in my wardrobe that work with this palette');
  assert.equal(retrieval.intent, 'retrieval');

  const interpretation = assessOriginalThought('Why do these 35mm monochrome shadow photos feel related?');
  assert.equal(interpretation.intent, 'interpretation');
});

test('matchSupportingContext surfaces relevant archive items and strictly excludes rejected Taste Graph boundaries', () => {
  const thought = 'Travertine stone joints paired with dry-hand wool tailoring';
  const assessed = assessOriginalThought(thought);
  const matched = matchSupportingContext(thought, assessed.structuredAssessment, SAMPLE_CORPUS);

  assert.ok(matched.some((m) => m.sourceChamber === 'zine' && m.sourceId === 'zine_travertine_01'));
  assert.ok(matched.some((m) => m.sourceChamber === 'wardrobe' && m.sourceId === 'ward_coat_01'));
  assert.ok(matched.some((m) => m.sourceChamber === 'taste_graph' && m.sourceId === 'node_approved_mineral'));
  assert.equal(
    matched.some((m) => m.sourceId === 'node_excluded_gloss'),
    false,
    'Excluded / rejected boundary Taste Graph nodes must never be attached as supporting context'
  );
});

test('reviseInquiryDraft and validateInquiryRecord run the full User Review -> Validated Inquiry -> TasteEvent lifecycle', () => {
  const draft = createInquiryDraft({
    ownerId: 'user_123',
    originalThought: 'How does raw travertine architecture converse with tailored wool silhouettes?',
    corpus: SAMPLE_CORPUS,
  });

  assert.equal(draft.status, 'in_review');
  assert.equal(draft.revisionCount, 0);

  const revised = reviseInquiryDraft(draft, {
    newReviewNote: 'Focus specifically on dry-hand wool and matte shadow joints.',
    intent: 'editorial_synthesis',
  });
  assert.equal(revised.status, 'revised');
  assert.equal(revised.revisionCount, 1);
  assert.equal(revised.intent, 'editorial_synthesis');
  assert.ok(revised.proposal.summary.includes('dry-hand wool'));

  const { record, tasteEvent } = validateInquiryRecord(revised, 'user_123');
  assert.equal(record.status, 'validated');
  assert.equal(record.stage, 'validated_inquiry');
  assert.ok(record.validatedAt && record.validatedAt > 0);
  assert.equal(record.tasteEventId, tasteEvent.id);

  assert.equal(tasteEvent.gesture, 'calibrate');
  assert.equal(tasteEvent.origin, 'user_confirmed');
  assert.equal(tasteEvent.targetType, 'validated_inquiry');
  assert.equal(tasteEvent.targetId, record.id);
  assert.ok(tasteEvent.fragmentIds.length > 0);

  const linked = linkZineToInquiryRecord(record, 'zine_new_99');
  assert.equal(linked.stage, 'knowledge_record');
  assert.ok(linked.linkedZineIds.includes('zine_new_99'));

  const seed = buildStudioSeedFromInquiry(linked);
  assert.ok(seed.promptText.includes('Validated direction: Focus specifically on dry-hand wool'));
  assert.ok(seed.scrySeedQuery.includes('::'));
});

test('validateInquiryRecord rejects blank original thought', () => {
  const blankDraft = createInquiryDraft({
    ownerId: 'user_123',
    originalThought: '   ',
    corpus: SAMPLE_CORPUS,
  });
  assert.throws(
    () => validateInquiryRecord(blankDraft, 'user_123'),
    /Original thought is required/
  );
});

test('sanitizeValidatedInquiryForCloud enforces blueprint bounds and round-trips through hydrate & merge', () => {
  const draft = createInquiryDraft({
    ownerId: 'user_abc',
    originalThought: 'Travertine monograph '.repeat(120),
    corpus: SAMPLE_CORPUS,
  });
  const { record } = validateInquiryRecord(draft, 'user_abc');
  const cloudPayload = sanitizeValidatedInquiryForCloud(record, 'user_abc');

  assert.ok(cloudPayload.originalThought.length <= INQUIRY_BLUEPRINT_LIMITS.originalThoughtMaxLength);
  assert.ok(cloudPayload.title.length <= INQUIRY_BLUEPRINT_LIMITS.titleMaxLength);
  assert.equal(cloudPayload.ownerId, 'user_abc');
  assert.equal(cloudPayload.schemaVersion, 1);

  const hydrated = hydrateValidatedInquiryFromCloud(
    {
      ...cloudPayload,
      createdAt: { toMillis: () => 1700000000000 },
      updatedAt: { toMillis: () => 1700000500000 },
    },
    cloudPayload.id
  );
  assert.ok(hydrated);
  assert.equal(hydrated!.id, record.id);
  assert.equal(hydrated!.status, 'validated');

  const localWithZine = linkZineToInquiryRecord(
    { ...record, updatedAt: 1700000100000 },
    'zine_local_1'
  );
  const merged = mergeValidatedInquiries([localWithZine], [hydrated!]);
  assert.equal(merged.length, 1);
  assert.ok(merged[0].linkedZineIds.includes('zine_local_1'));
  assert.equal(merged[0].stage, 'knowledge_record');
});

test('origin, multi-query Scry history, and receiptIds sanitize, round-trip, and merge cleanly across devices', () => {
  const firstScry = promoteScryResultToInquiry({
    ownerId: 'user_sync_1',
    queryText: 'The Semiotics of Mineral Surfaces',
    mode: 'Visual Genealogy',
    directAnswer: 'Travertine and cast plaster carry weathered temporal memory.',
    findings: [
      {
        id: 'find_scarpa_01',
        title: 'Carlo Scarpa Brion Sanctuary Plaster',
        category: 'Architecture',
        creatorOrEra: '1970s Italy',
        whyItConnects: 'Stepped concrete and mineral joints.',
      } as any,
    ],
  });

  const extendedScry = promoteScryResultToInquiry({
    ownerId: 'user_sync_1',
    queryText: 'Dry-hand wool drape against honed limestone',
    mode: 'Counterpoint',
    findings: [
      {
        id: 'find_wool_02',
        title: 'Unlined Dry-Hand Wool Tailoring',
        category: 'Textile',
        creatorOrEra: 'Contemporary',
        whyItConnects: 'Matte textile counterpart to porous stone.',
      } as any,
    ],
    existingRecord: {
      ...firstScry,
      queries: firstScry.queries?.map((q) => ({ ...q, id: 'qry_scry_001', executedAt: 1700000100000 })),
    },
  });

  const withReceipts = attachReceiptToInquiryRecord(
    attachReceiptToInquiryRecord(extendedScry, 'op_compose_001'),
    'op_publish_002'
  );

  // Inject adversarial oversized/invalid entries to verify defensive cloud sanitization
  const dirtyRecord = {
    ...withReceipts,
    queries: [
      ...(withReceipts.queries || []),
      {
        id: '../bad id/../../attack',
        queryText: 'Q'.repeat(350),
        source: 'invalid_source' as any,
        mode: 'M'.repeat(120),
        executedAt: 999999999999999,
        resultCount: -15,
      },
      {
        id: 'qry_empty_dropped',
        queryText: '   ',
        source: 'scry' as const,
        executedAt: 1700000300000,
      },
    ],
    receiptIds: ['op_publish_002', 'op_compose_001', '../bad_receipt', 'op_publish_002'],
  };

  const payload = sanitizeValidatedInquiryForCloud(dirtyRecord, 'user_sync_1');

  // Exact 29 payload keys (+ createdAt & updatedAt = 31 Firestore keys)
  assert.equal(Object.keys(payload).length, 29);
  assert.equal(payload.origin, 'scry');
  assert.equal(payload.queries.length, 3, 'Blank queryText entry must be dropped, valid entries kept');
  for (const q of payload.queries) {
    assert.deepEqual(
      Object.keys(q).sort(),
      ['executedAt', 'id', 'mode', 'queryText', 'resultCount', 'source']
    );
    assert.match(q.id, /^[a-zA-Z0-9_-]{1,128}$/);
    assert.ok(q.queryText.length >= 1 && q.queryText.length <= INQUIRY_BLUEPRINT_LIMITS.queryTextMaxLength);
    assert.ok(['scry', 'studio', 'mimi_query'].includes(q.source));
    assert.ok(q.mode.length <= INQUIRY_BLUEPRINT_LIMITS.queryModeMaxLength);
    assert.ok(Number.isInteger(q.executedAt) && q.executedAt >= 0 && q.executedAt <= INQUIRY_BLUEPRINT_LIMITS.queryExecutedAtMax);
    assert.ok(Number.isInteger(q.resultCount) && q.resultCount >= 0 && q.resultCount <= INQUIRY_BLUEPRINT_LIMITS.queryResultCountMax);
  }
  assert.deepEqual(payload.receiptIds, ['op_publish_002', 'op_compose_001', 'bad_receipt']);

  // Round-trip hydration from Firestore snapshot shape
  const hydrated = hydrateValidatedInquiryFromCloud(
    {
      ...payload,
      createdAt: { toMillis: () => 1700000000000 },
      updatedAt: { toMillis: () => 1700000500000 },
    },
    payload.id
  );
  assert.ok(hydrated);
  assert.equal(hydrated!.origin, 'scry');
  assert.equal(hydrated!.queries?.length, 3);
  assert.equal(hydrated!.queries?.[0].mode, 'Visual Genealogy');
  assert.deepEqual(hydrated!.receiptIds, ['op_publish_002', 'op_compose_001', 'bad_receipt']);

  // Multi-device merge retains disjoint Scry queries and receipts from both devices
  const deviceALocal = {
    ...hydrated!,
    queries: [
      ...(hydrated!.queries || []).slice(0, 1),
      {
        id: 'qry_device_a_follow',
        queryText: 'Device A mineral patina follow-up',
        source: 'scry' as const,
        mode: 'Counterpoint',
        executedAt: 1700000600000,
        resultCount: 4,
      },
    ],
    receiptIds: ['op_device_a_99'],
    updatedAt: 1700000600000,
  };
  const deviceBCloud = {
    ...hydrated!,
    queries: [
      ...(hydrated!.queries || []).slice(0, 1),
      {
        id: 'qry_device_b_follow',
        queryText: 'Device B plaster light refraction',
        source: 'scry' as const,
        mode: 'Visual Genealogy',
        executedAt: 1700000700000,
        resultCount: 6,
      },
    ],
    receiptIds: ['op_device_b_88'],
    updatedAt: 1700000700000,
  };

  const merged = mergeValidatedInquiries([deviceALocal], [deviceBCloud]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].origin, 'scry');
  const mergedQueryIds = (merged[0].queries || []).map((q) => q.id);
  assert.ok(mergedQueryIds.includes('qry_device_a_follow'));
  assert.ok(mergedQueryIds.includes('qry_device_b_follow'));
  assert.ok(merged[0].receiptIds?.includes('op_device_a_99'));
  assert.ok(merged[0].receiptIds?.includes('op_device_b_88'));

  const projectedObj = toInquiryObject(merged[0]);
  assert.equal(projectedObj.origin, 'scry');
  assert.ok(projectedObj.queries.some((q) => q.id === 'qry_device_a_follow'));
  assert.ok(projectedObj.queries.some((q) => q.id === 'qry_device_b_follow'));
  assert.ok(projectedObj.receipt_ids.includes('op_device_a_99'));
  assert.ok(projectedObj.receipt_ids.includes('op_device_b_88'));
});

test('hydrateValidatedInquiryFromCloud gracefully backfills legacy 28-key Firestore documents without origin, queries, or receiptIds', () => {
  const legacyDoc = {
    id: 'inq_legacy_28',
    ownerId: 'user_legacy',
    title: 'Legacy Studio Inquiry',
    originalThought: 'Quiet stone rooms in late afternoon light',
    intent: 'editorial_synthesis',
    intentRationale: 'Synthesizes archival references.',
    stage: 'validated_inquiry',
    status: 'validated',
    coreThesis: 'Stone rooms hold muted light.',
    conceptualTension: 'Weight versus softness',
    scopeNote: 'Studio scope',
    guidingQuestions: ['How does shadow define form?'],
    aestheticDimensions: ['Soft Brutalism'],
    supportingContextIds: ['zine_1'],
    supportingContextSummary: ['zine:Stone Room — Matched'],
    proposalSummary: 'Compose a quiet monograph.',
    editorialAngle: 'Architectural essay',
    researchDirections: ['Study Scarpa'],
    suggestedNextAction: 'compose_zine',
    generationSource: 'deterministic_archive',
    userReviewNotes: [],
    revisionCount: 1,
    linkedZineIds: ['zine_1'],
    linkedScryQueries: ['Scarpa travertine shadow'],
    tasteEventId: 'evt_legacy_1',
    schemaVersion: 1,
    createdAt: { toMillis: () => 1690000000000 },
    updatedAt: { toMillis: () => 1690000100000 },
  };

  const hydrated = hydrateValidatedInquiryFromCloud(legacyDoc, legacyDoc.id);
  assert.ok(hydrated);
  assert.equal(hydrated!.origin, 'scry', 'Legacy doc with linkedScryQueries defaults origin to scry');
  assert.deepEqual(hydrated!.queries, []);
  assert.deepEqual(hydrated!.receiptIds, []);

  // Re-sanitizing legacy hydrated doc produces a complete 29-key (+ timestamps = 31) cloud payload
  const upgraded = sanitizeValidatedInquiryForCloud(hydrated!, 'user_legacy');
  assert.equal(upgraded.origin, 'scry');
  assert.deepEqual(upgraded.queries, []);
  assert.deepEqual(upgraded.receiptIds, []);
});

test('mergeInquiryQueries and mergeInquiryReceiptIds enforce blueprint caps keeping most recent Scry queries', () => {
  const manyQueries = Array.from({ length: 26 }, (_, i) => ({
    id: `qry_${i + 1}`,
    queryText: `Mineral study query ${i + 1}`,
    source: 'scry' as const,
    mode: 'Visual Genealogy',
    executedAt: 1700000000000 + i * 1000,
    resultCount: i,
  }));
  const mergedQueries = mergeInquiryQueries(manyQueries.slice(0, 15), manyQueries.slice(12));
  assert.equal(mergedQueries.length, INQUIRY_BLUEPRINT_LIMITS.queriesMaxCount);
  assert.equal(mergedQueries[0].id, 'qry_7', 'Oldest overflow queries trimmed first');
  assert.equal(mergedQueries[mergedQueries.length - 1].id, 'qry_26', 'Most recent query retained at tail');

  const manyReceipts = Array.from({ length: 30 }, (_, i) => `op_rcpt_${i + 1}`);
  const mergedReceipts = mergeInquiryReceiptIds(manyReceipts.slice(0, 15), manyReceipts.slice(10));
  assert.equal(mergedReceipts.length, INQUIRY_BLUEPRINT_LIMITS.receiptIdsMaxCount);
});

test('firestore.rules, DRAFT_firestore.rules, and firebase-blueprint.json stay strictly synchronized on ValidatedInquiryRecord', () => {
  const rootDir = process.cwd();
  const prodRules = fs.readFileSync(path.join(rootDir, 'firestore.rules'), 'utf8');
  const draftRules = fs.readFileSync(path.join(rootDir, 'DRAFT_firestore.rules'), 'utf8');
  const blueprint = JSON.parse(fs.readFileSync(path.join(rootDir, 'firebase-blueprint.json'), 'utf8'));

  assert.equal(prodRules, draftRules, 'firestore.rules and DRAFT_firestore.rules must remain synchronized');

  const entity = blueprint.entities.ValidatedInquiryRecord;
  assert.ok(entity, 'ValidatedInquiryRecord must exist in firebase-blueprint.json');
  assert.equal(entity.required.length, 31, 'ValidatedInquiryRecord must declare all 31 required keys');
  for (const key of ['origin', 'queries', 'receiptIds']) {
    assert.ok(entity.properties[key], `Blueprint property ${key} must be defined`);
    assert.ok(entity.required.includes(key), `Blueprint required must include ${key}`);
  }

  assert.ok(
    prodRules.includes('function isValidInquiryQueryEntry(entry)'),
    'firestore.rules must define isValidInquiryQueryEntry helper'
  );
  assert.ok(
    prodRules.includes("entry.keys().hasOnly(['id', 'queryText', 'source', 'mode', 'executedAt', 'resultCount'])"),
    'isValidInquiryQueryEntry must enforce strict 6-key allowlist'
  );
  assert.ok(
    prodRules.includes("data.origin in ['scry', 'studio', 'query', 'continuum', 'manual']"),
    'isValidValidatedInquiryRecord must validate origin enum'
  );
  assert.ok(
    prodRules.includes('data.queries is list && data.queries.size() <= 20'),
    'isValidValidatedInquiryRecord must bound queries list to <= 20'
  );
  assert.ok(
    prodRules.includes('data.receiptIds is list && data.receiptIds.size() <= 24'),
    'isValidValidatedInquiryRecord must bound receiptIds list to <= 24'
  );
  assert.ok(
    prodRules.includes("(!('origin' in existing()) || incoming().origin == existing().origin)"),
    'validated_inquiries update rule must keep origin immutable once set while allowing legacy backfill'
  );
});


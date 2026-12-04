import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatCanonicalRef,
  parseCanonicalRef,
  normalizeCanonicalRef,
  isCanonicalRef,
  withVersionRef,
  stripVersionFromRef,
} from './canonicalEntityRef';
import {
  createEpistemicRecord,
  ratifyEpistemicRecord,
  EpistemicContractError,
  applyRatificationToTasteEvent,
} from './epistemicContract';
import {
  buildCrossLedgerSemanticSpine,
  querySemanticSpine,
} from './tasteGraphSpine';
import { compileAuthorizedCrossChamberContext } from './universalReferenceCompiler';
import type { TasteEventRecord } from '../types';

test('P1 Canonical URN Reconciliation — normalizes legacy mimi: and urn:mimi: into single version-aware grammar', () => {
  const dossierRef = formatCanonicalRef({ entityType: 'dossier', id: 'dos_01', version: 3 });
  assert.equal(dossierRef, 'urn:mimi:knowledge:dossier:dos_01@v3');
  assert.equal(isCanonicalRef(dossierRef), true);
  assert.equal(stripVersionFromRef(dossierRef), 'urn:mimi:knowledge:dossier:dos_01');
  assert.equal(withVersionRef('mimi:dossier:dos_01', 4), 'urn:mimi:knowledge:dossier:dos_01@v4');

  // Legacy mimi: shorthands reconcile deterministically to urn:mimi:{ledger}:{entityType}:{id}
  assert.equal(normalizeCanonicalRef('mimi:edition:limestone-silence'), 'urn:mimi:edition:publication:limestone-silence');
  assert.equal(normalizeCanonicalRef('mimi:inquiry:inq_09@v2'), 'urn:mimi:knowledge:inquiry:inq_09@v2');
  assert.equal(normalizeCanonicalRef('urn:mimi:specimen:sp_glass_01'), 'urn:mimi:knowledge:specimen:sp_glass_01');

  const parsed = parseCanonicalRef('urn:mimi:edition:zine:zine_42@v5');
  assert.ok(parsed);
  assert.equal(parsed.ledger, 'edition');
  assert.equal(parsed.chamber, 'studio');
  assert.equal(parsed.version, '5');

  // Wrong ledger rejected
  assert.throws(() => formatCanonicalRef({ entityType: 'dossier', id: 'dos_01', ledger: 'edition' }));
});

test('P1 Epistemic Intelligence Contract — preserves model_generated origin on ratification and blocks subjective->fact upgrades', () => {
  const modelObs = createEpistemicRecord({
    epistemicOrigin: 'model_generated',
    claimKind: 'subjective_interpretation',
  });
  assert.equal(modelObs.epistemicOrigin, 'model_generated');
  assert.equal(modelObs.epistemicTier, 'model_generated');

  // Ratifying MUST preserve epistemicOrigin = 'model_generated' while recording ratification!
  const ratified = ratifyEpistemicRecord(modelObs, {
    receiptId: 'rcpt_ratify_01',
    ratifiedByUid: 'user_alice',
    ratifiedAtIso: '2026-12-03T12:00:00.000Z',
    rationale: 'Resonates with current limestone thesis.',
  });
  assert.equal(ratified.epistemicOrigin, 'model_generated');
  assert.equal(ratified.approvalState, 'approved');
  assert.equal(ratified.epistemicTier, 'user_ratified');
  assert.equal(ratified.claimKind, 'subjective_interpretation');
  assert.equal(ratified.ratificationReceipt?.receiptId, 'rcpt_ratify_01');

  // Negative: user approval CANNOT promote subjective_interpretation to factual_claim or verifiable_evidence
  assert.throws(
    () =>
      ratifyEpistemicRecord(
        modelObs,
        {
          receiptId: 'rcpt_bad',
          ratifiedByUid: 'user_alice',
          ratifiedAtIso: '2026-12-03T12:00:00.000Z',
        },
        { requestedClaimKind: 'factual_claim' }
      ),
    (err: any) => err instanceof EpistemicContractError && err.code === 'SUBJECTIVE_TO_FACT_PROMOTION_FORBIDDEN'
  );

  // Negative: verifiable_evidence without external sourceUri + sourceDigest rejected
  assert.throws(
    () =>
      createEpistemicRecord({
        epistemicOrigin: 'retrieved_evidence',
        claimKind: 'verifiable_evidence',
      }),
    (err: any) => err instanceof EpistemicContractError && err.code === 'EVIDENCE_SOURCE_URI_REQUIRED'
  );

  // Integrates with existing TasteEventRecord without parallel claim tables
  const baseEvent: TasteEventRecord = {
    id: 'te_01',
    ownerId: 'user_alice',
    gesture: 'calibrate',
    polarity: 'positive',
    origin: 'inferred_model',
    approvalState: 'proposed',
    targetType: 'dossier_motif',
    targetId: 'motif_01',
    label: 'Quarry restraint',
    note: 'Model suggested motif',
    sourceChamber: 'dossier',
    fragmentIds: [],
    dimensionTags: ['limestone'],
    weight: 1.2,
    schemaVersion: 1,
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
  };
  const ratifiedEvent = applyRatificationToTasteEvent(baseEvent, {
    receiptId: 'rcpt_ev_01',
    ratifiedByUid: 'user_alice',
    ratifiedAtIso: '2026-12-03T12:05:00.000Z',
  });
  assert.equal(ratifiedEvent.epistemicOrigin, 'model_generated');
  assert.equal(ratifiedEvent.approvalState, 'approved');
  assert.equal(ratifiedEvent.ratificationReceiptId, 'rcpt_ev_01');
});

test('P1 Cross-Ledger Taste Graph Spine & Authorized Compiler — connects all 9 chambers and enforces fail-closed authorization', () => {
  const spine = buildCrossLedgerSemanticSpine({
    ownerId: 'alice_uid',
    dossiers: [{ id: 'dos_1', version: 2, label: 'Mineral Minimalism Dossier' }],
    tailorDirectives: [
      { id: 'td_ratified', label: 'No neon palettes', ratified: true },
      { id: 'td_unratified', label: 'Unapproved model draft directive', epistemicOrigin: 'model_generated', ratified: false },
    ],
    idiolectTerms: [{ id: 'id_1', term: 'Aperture Silence', ratified: true }],
    inquiries: [{ id: 'inq_1', title: 'Brutalist Acoustics', stage: 'validated', receiptIds: ['rcpt_scry_1'] }],
    pocketItems: [{ id: 'pkt_1', title: 'Travertine Sample', kind: 'specimen' }],
    wardrobeGarments: [
      { id: 'g_private', label: 'Private Silk Coat', visibility: 'private', authorizationScope: 'owner_only' },
    ],
    editReports: [{ id: 'ed_1', title: 'Winter Silhouette Edit', garmentIds: ['g_private'] }],
    studioIssues: [
      { id: 'z_1', title: 'Issue One', revisionNumber: 1, visibility: 'public' },
      { id: 'z_2', title: 'Issue Two', revisionNumber: 2, parentIssueId: 'z_1', inquiryId: 'inq_1', visibility: 'private' },
    ],
    continuumThreads: [{ id: 'ct_1', title: 'Limestone Series', issueIds: ['z_1', 'z_2'] }],
    concordanceEntries: [
      {
        id: 'cc_1',
        label: 'Concordance Link to Travertine',
        sourceRef: 'urn:mimi:knowledge:specimen:pkt_1',
        publicationPermission: true,
      },
    ],
  });

  // Verifies all 9 chambers are connected on the single spine
  for (const chamber of ['dossier', 'tailor', 'idiolect', 'scry', 'pocket', 'wardrobe', 'studio', 'continuum', 'concordance'] as const) {
    assert.ok(spine.connectedChambers.includes(chamber), `Expected chamber "${chamber}" in semantic spine`);
  }

  // Negative Auth 1: Another user (bob_uid) querying Alice's spine receives ONLY public_aperture nodes (zero private records!)
  const bobQuery = querySemanticSpine(spine, {
    callerUid: 'bob_uid',
    allowedScopes: ['owner_only', 'studio_context', 'concordance_granted', 'public_aperture'],
  });
  assert.ok(bobQuery.nodes.every((n) => n.authorizationScope === 'public_aperture'));
  assert.ok(bobQuery.excludedByAuthorizationCount > 0);

  // Negative Auth 2: Semantic relevance NEVER overrides authorization or user reference removal (`excludedRefs`)
  const compiled = compileAuthorizedCrossChamberContext({
    callerUid: 'alice_uid',
    allowedScopes: ['studio_context', 'public_aperture'],
    references: [],
    library: {},
    spine,
    excludedRefs: ['urn:mimi:knowledge:idiolect_term:id_1'],
  });

  // Ratified Tailor directive is included; unratified model directive & user-excluded Idiolect term are excluded!
  assert.ok(compiled.ratifiedDirectives.some((d) => d.entityId === 'td_ratified'));
  assert.equal(compiled.ratifiedDirectives.some((d) => d.entityId === 'td_unratified'), false);
  assert.equal(compiled.ratifiedDirectives.some((d) => d.entityId === 'id_1'), false);
  // Prior editorial lineage (Issue Two -> Issue One) is resolved cleanly
  assert.ok(compiled.editorialLineage.some((e) => e.relation === 'continues_from'));
  assert.ok(compiled.preFlightReceipt.includedEntries.length > 0);
  assert.ok(compiled.preFlightReceipt.excludedByUserRefs.includes('urn:mimi:knowledge:idiolect_term:id_1'));
});

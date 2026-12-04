import test from 'node:test';
import assert from 'node:assert/strict';
import {
  attachReceiptToInquiryRecord,
  compileEditionContextColophon,
  compileTwoLedgersSnapshot,
  extractAuthorCuratedReferences,
  promoteScryResultToInquiry,
  setZineReferenceDisclosure,
  stripPrivateColophonForPublicAperture,
  toInquiryObject,
} from './intellectualLineage';
import { projectPublicAperture } from './publicAperture';
import type { ResearchFinding, TasteEventRecord, ZineMetadata } from '../types';
import type { AuthorizedOperationRecord } from './editorialCheckpoint';

const SAMPLE_FINDINGS: ResearchFinding[] = [
  {
    id: 'find_scarpa_01',
    createdAt: 1733000000000,
    mode: 'Historical Lineage',
    query: 'The Semiotics of Mineral Surfaces',
    title: 'Carlo Scarpa Stepped Travertine Reveals',
    category: 'Architecture',
    creatorOrEra: 'Mid-Century Venice',
    retrievedEvidence: 'Museo di Castelvecchio stone joint archive.',
    modelInterpretation: 'Layered mineral thresholds and brass reveal geometry.',
    whyItConnects: 'Echoes architectural tailoring proportions.',
    sourceTitle: 'Museo di Castelvecchio Archive',
    sourceUri: 'https://example.org/scarpa-travertine',
    tasteResonanceScore: 91,
  },
  {
    id: 'find_wool_02',
    createdAt: 1733000500000,
    mode: 'Visual Similarity',
    query: 'Dry-hand wool drape :: matte mineral grain',
    title: 'Unlined Dry-Hand Serge Wool',
    category: 'Textiles',
    creatorOrEra: 'Contemporary Tailoring',
    retrievedEvidence: 'Atelier swatch dossier #14.',
    modelInterpretation: 'Matte sculptural drape that echoes honed limestone.',
    whyItConnects: 'Translates stone reveal geometry into garment structure.',
    sourceTitle: 'Atelier Swatch Dossier #14',
    tasteResonanceScore: 84,
  },
];

test('promoteScryResultToInquiry creates a durable InquiryObject and retains multi-query history without duplication', () => {
  const created = promoteScryResultToInquiry({
    ownerId: 'user_ava',
    queryText: 'The Semiotics of Mineral Surfaces',
    mode: 'Historical Lineage',
    directAnswer: 'Honed travertine reveals create architectural pacing comparable to unlined wool tailoring.',
    findings: [SAMPLE_FINDINGS[0]],
  });

  const obj1 = toInquiryObject(created);
  assert.equal(obj1.origin, 'scry');
  assert.equal(obj1.status, 'active');
  assert.equal(obj1.queries.length, 1);
  assert.equal(obj1.evidence_ids.length, 1);
  assert.equal(obj1.evidence_ids[0], 'find_scarpa_01');

  // Extend the same Inquiry with a second transient query and new evidence
  const extended = promoteScryResultToInquiry({
    ownerId: 'user_ava',
    queryText: 'Dry-hand wool drape :: matte mineral grain',
    mode: 'Visual Similarity',
    findings: [SAMPLE_FINDINGS[0], SAMPLE_FINDINGS[1]],
    existingRecord: created,
  });

  const withReceipt = attachReceiptToInquiryRecord(extended, 'op_gen_001');
  const obj2 = toInquiryObject(withReceipt);

  assert.equal(obj2.id, obj1.id);
  assert.equal(obj2.queries.length, 2);
  assert.equal(obj2.evidence_ids.length, 2); // Deduplicated find_scarpa_01 + added find_wool_02
  assert.ok(obj2.receipt_ids.includes('op_gen_001'));
});

test('compileEditionContextColophon generates a 6-row production provenance table and Public Aperture strips all private layers', () => {
  const inquiry = promoteScryResultToInquiry({
    ownerId: 'user_ava',
    queryText: 'How raw travertine architecture governs textile silhouette',
    mode: 'Historical Lineage',
    findings: SAMPLE_FINDINGS,
  });
  inquiry.status = 'validated';

  const zine: ZineMetadata = {
    id: 'zine_material_001',
    slug: 'the-material-imagination',
    userId: 'user_ava',
    userHandle: 'ava',
    title: 'The Material Imagination',
    tone: 'Editorial',
    timestamp: 1733100000000,
    likes: 0,
    revisionNumber: 1,
    visibility: 'public',
    isPublic: true,
    validatedInquiryId: inquiry.id,
    relatedPublicationIds: ['zine_predecessor_000'],
    content: {
      title: 'The Material Imagination',
      tombstone: {
        title: 'The Material Imagination',
        temporal_range: '2026',
        materials: 'Honed travertine, unlined wool',
        source: 'Mimi Studio',
        accession_note: 'Edition 001',
      },
      oracular_mirror: 'Stone holds shadow longer than gloss.',
      expanded_reflection: 'Quiet structural joints across stone and cloth.',
      pages: [{ pageNumber: 1, headline: 'Plate I', bodyCopy: 'Limestone shadow study.' } as any],
      voiceoverScript: '',
      ambientDirection: '',
      referenceLedger: [
        {
          id: 'ref_public_01',
          title: 'Castelvecchio Restoration Monograph',
          uri: 'https://example.org/castelvecchio',
          url: 'https://example.org/castelvecchio',
          visibility: 'public',
          approvedForPublic: true,
        } as any,
        {
          id: 'ref_private_secret',
          title: 'Private Pocket Diary — ava@secret.example',
          uri: 'https://private.internal/diary',
          isPrivate: true,
          visibility: 'private',
        } as any,
      ],
      privateNotes: 'CONFIDENTIAL RAW PROMPT AND CREATOR THERAPY NOTE',
    } as any,
  };

  const receipts: AuthorizedOperationRecord[] = [
    {
      id: 'op_gen_material_01',
      scopeToken: 'chk_generate_1',
      actionType: 'generate',
      authorizedAt: '2026-12-02T10:00:00.000Z',
      subjectLabel: 'The Material Imagination',
      estimatedConsequence: 'Private Studio composition only',
      status: 'completed',
      actualResultSummary: 'Composed zine_material_001',
    },
  ];

  const aperture = projectPublicAperture(zine, { visibility: 'public' });
  const fullColophon = compileEditionContextColophon({
    zine,
    linkedInquiry: inquiry,
    apertureReport: aperture.apertureReport,
    operationReceipts: receipts,
    visibility: 'public',
  });

  // Author colophon has both public and private layers
  assert.equal(fullColophon.publicLayer.editionLabel, 'Edition 001 · Editorial publication');
  assert.equal(fullColophon.publicLayer.productionRows.length, 6);
  assert.deepEqual(
    fullColophon.publicLayer.productionRows.map((r) => r.record),
    ['Inquiry', 'Evidence', 'Tailor', 'Studio', 'Receipt', 'Approval']
  );
  assert.equal(fullColophon.publicLayer.approvedReferences.length, 1);
  assert.equal(fullColophon.publicLayer.approvedReferences[0].title, 'Castelvecchio Restoration Monograph');
  assert.ok(fullColophon.privateLayer);
  assert.ok(fullColophon.privateLayer!.inquiryIds.includes(inquiry.id));
  assert.ok(fullColophon.privateLayer!.receiptIds.includes('op_gen_material_01'));
  assert.ok(fullColophon.privateLayer!.withheldPrivateItemsCount >= 1);

  // Strip for Public Aperture and verify ZERO private leaks
  const publicOnly = stripPrivateColophonForPublicAperture(fullColophon);
  assert.equal(publicOnly.privateLayer, undefined);
  const serialized = JSON.stringify(publicOnly);
  assert.ok(!serialized.includes('CONFIDENTIAL RAW PROMPT'));
  assert.ok(!serialized.includes('ava@secret.example'));
  assert.ok(!serialized.includes('Private Pocket Diary'));
  assert.ok(!serialized.includes('op_gen_material_01'));
});

test('compileTwoLedgersSnapshot separates Knowledge Ledger from Edition Ledger and resolves canonical cross-links', () => {
  const inquiry = promoteScryResultToInquiry({
    ownerId: 'user_ava',
    queryText: 'Mineral surfaces and architectural tailoring',
    mode: 'Historical Lineage',
    findings: SAMPLE_FINDINGS,
  });
  inquiry.status = 'validated';
  inquiry.linkedZineIds = ['zine_ed_01'];

  const tasteEvents: TasteEventRecord[] = [
    {
      id: 'te_cal_01',
      ownerId: 'user_ava',
      schemaVersion: 1,
      gesture: 'calibrate',
      polarity: 'positive',
      origin: 'user_confirmed',
      approvalState: 'approved',
      targetType: 'validated_inquiry',
      targetId: inquiry.id,
      label: inquiry.title,
      note: 'Validated material study',
      sourceChamber: 'studio',
      fragmentIds: ['find_scarpa_01'],
      dimensionTags: ['Mineral & Brutalist Materiality'],
      weight: 1.0,
      createdAt: 1733100000000,
      updatedAt: 1733100000000,
    },
  ];

  const zines: ZineMetadata[] = [
    {
      id: 'zine_ed_01',
      userId: 'user_ava',
      userHandle: 'ava',
      title: 'Mineral Surfaces Issue I',
      tone: 'Editorial',
      timestamp: 1733200000000,
      likes: 0,
      revisionNumber: 1,
      visibility: 'public',
      isPublic: true,
      validatedInquiryId: inquiry.id,
      content: { title: 'Mineral Surfaces Issue I', pages: [] } as any,
    },
  ];

  const receipts: AuthorizedOperationRecord[] = [
    {
      id: 'op_rcpt_99',
      scopeToken: 'chk_publish_99',
      actionType: 'publish',
      authorizedAt: '2026-12-02T11:00:00.000Z',
      subjectLabel: 'Mineral Surfaces Issue I',
      estimatedConsequence: 'Public Aperture release',
      status: 'completed',
    },
  ];

  const snapshot = compileTwoLedgersSnapshot({
    inquiries: [inquiry],
    tasteEvents,
    scryFindings: SAMPLE_FINDINGS,
    zines,
    operationReceipts: receipts,
  });

  // Domains are strictly separated
  assert.ok(snapshot.knowledgeLedger.every((e) => e.domain === 'knowledge'));
  assert.ok(snapshot.editionLedger.every((e) => e.domain === 'edition'));
  assert.ok(snapshot.knowledgeLedger.some((e) => e.kind === 'inquiry' && e.inquiryId === inquiry.id));
  assert.ok(snapshot.knowledgeLedger.some((e) => e.kind === 'approval'));
  assert.ok(snapshot.editionLedger.some((e) => e.kind === 'edition' && e.editionId === 'zine_ed_01'));
  assert.ok(snapshot.editionLedger.some((e) => e.kind === 'receipt'));

  // Shared canonical lineage links connect them cleanly
  assert.equal(snapshot.linkedLineagePairs.length, 1);
  assert.equal(snapshot.linkedLineagePairs[0].inquiryId, inquiry.id);
  assert.equal(snapshot.linkedLineagePairs[0].editionId, 'zine_ed_01');
});

test('extractAuthorCuratedReferences and setZineReferenceDisclosure toggle public vs private dossier disclosure cleanly through Public Aperture', () => {
  const inquiry = promoteScryResultToInquiry({
    ownerId: 'user_ava',
    queryText: 'Architectural drapery and limestone reveals',
    mode: 'Historical Lineage',
    findings: [SAMPLE_FINDINGS[0]],
  });

  const baseZine: ZineMetadata = {
    id: 'zine_toggle_01',
    slug: 'tactile-monograph',
    userId: 'user_ava',
    userHandle: 'ava',
    title: 'Tactile Monograph',
    tone: 'Editorial',
    timestamp: 1733200000000,
    likes: 0,
    revisionNumber: 2,
    visibility: 'public',
    isPublic: true,
    validatedInquiryId: inquiry.id,
    externalLinks: [
      { label: 'Venice Biennale Catalogue', url: 'https://example.org/biennale', kind: 'archive' },
    ],
    content: {
      title: 'Tactile Monograph',
      tombstone: {
        title: 'Tactile Monograph',
        temporal_range: '2026',
        materials: 'Limestone, serge wool',
        source: 'Mimi Studio',
        accession_note: 'Edition 002',
      },
      oracular_mirror: 'Surface remembers pressure.',
      expanded_reflection: 'Notes on quiet structural joints.',
      pages: [],
      voiceoverScript: '',
      ambientDirection: '',
      referenceLedger: [
        {
          id: 'ref_ledger_pub',
          title: 'Scarpa Detail Plates',
          uri: 'https://example.org/scarpa-plates',
          domain: 'example.org',
          approvedForPublic: true,
          visibility: 'public',
        },
        {
          id: 'ref_ledger_priv',
          title: 'Private Pocket Field Note',
          uri: 'https://private.internal/field-note',
          approvedForPublic: false,
          visibility: 'private',
          isPrivate: true,
        },
      ],
    } as any,
  };

  // Initial extraction includes all 3 buckets: 2 ledger + 1 external link + 1 inquiry evidence (private by default)
  const initialRefs = extractAuthorCuratedReferences(baseZine, inquiry);
  assert.equal(initialRefs.length, 4);
  const pubLedgerRef = initialRefs.find((r) => r.id === 'ref_ledger_pub')!;
  const privLedgerRef = initialRefs.find((r) => r.id === 'ref_ledger_priv')!;
  const extRef = initialRefs.find((r) => r.bucket === 'externalLinks')!;
  const inqRef = initialRefs.find((r) => r.bucket === 'inquiryContext')!;

  assert.equal(pubLedgerRef.includedInPublicColophon, true);
  assert.equal(privLedgerRef.includedInPublicColophon, false);
  assert.equal(extRef.includedInPublicColophon, true);
  assert.equal(inqRef.includedInPublicColophon, false);

  // Initial Public Aperture discloses 2 items (ref_ledger_pub + Venice Biennale Catalogue)
  const ap0 = projectPublicAperture(baseZine, { visibility: 'public' });
  const col0 = compileEditionContextColophon({ zine: baseZine, linkedInquiry: inquiry, apertureReport: ap0.apertureReport });
  assert.equal(col0.publicLayer.approvedReferences.length, 2);

  // 1. Toggle Venice Biennale Catalogue OFF (Keep in private dossier)
  const afterHideExt = setZineReferenceDisclosure(baseZine, extRef, false);
  // Original zine must remain immutable
  assert.equal(baseZine.externalLinks![0].approvedForPublic, undefined);
  const ap1 = projectPublicAperture(afterHideExt, { visibility: 'public' });
  const col1 = compileEditionContextColophon({ zine: afterHideExt, linkedInquiry: inquiry, apertureReport: ap1.apertureReport });
  assert.equal(col1.publicLayer.approvedReferences.length, 1);
  assert.ok(!col1.publicLayer.approvedReferences.some((r) => r.title === 'Venice Biennale Catalogue'));
  assert.ok(ap1.apertureReport.withheldPrivateItemsCount > ap0.apertureReport.withheldPrivateItemsCount);

  // 2. Toggle Private Pocket Field Note ON (Include in public colophon) + promote Inquiry evidence ON
  const afterApprovePriv = setZineReferenceDisclosure(afterHideExt, privLedgerRef, true);
  const afterApproveInq = setZineReferenceDisclosure(afterApprovePriv, inqRef, true);
  const ap2 = projectPublicAperture(afterApproveInq, { visibility: 'public' });
  const col2 = compileEditionContextColophon({ zine: afterApproveInq, linkedInquiry: inquiry, apertureReport: ap2.apertureReport });
  assert.equal(col2.publicLayer.approvedReferences.length, 3);
  assert.ok(col2.publicLayer.approvedReferences.some((r) => r.title === 'Private Pocket Field Note'));
  assert.ok(col2.publicLayer.approvedReferences.some((r) => r.title === 'Carlo Scarpa Stepped Travertine Reveals'));
});

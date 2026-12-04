import type {
  ContextColophonPublicLayer,
  ContextColophonPublicReference,
  ContextColophonRow,
  EditionContextColophon,
  EditionLedgerEntry,
  InquiryObject,
  InquiryObjectStatus,
  InquiryOrigin,
  InquiryQueryEntry,
  InquirySupportingContextItem,
  KnowledgeLedgerEntry,
  PublicationLedgerRecord,
  PublicationVisibility,
  ResearchFinding,
  TasteEventRecord,
  TwoLedgersSnapshot,
  ValidatedInquiryRecord,
  ZineMetadata,
} from '../types';
import type { AuthorizedOperationRecord } from './editorialCheckpoint';
import type { PublicApertureReport } from './publicAperture';
import { createInquiryDraft, INQUIRY_INTENT_CATALOG } from './inquiryLifecycle';
import { sanitizeBlueprintId } from './tasteLedger';

// ============================================================================
// 01. THE INQUIRY OBJECT — DURABLE RESEARCH ARTIFACT PROJECTION & PROMOTION
// ============================================================================

function clampText(value: unknown, maxLen: number): string {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function mapReviewStatusToObjectStatus(
  status: ValidatedInquiryRecord['status']
): InquiryObjectStatus {
  if (status === 'archived') return 'archived';
  if (status === 'validated') return 'validated';
  return 'active';
}

/**
 * Projects a durable ValidatedInquiryRecord into the canonical addressable InquiryObject shape
 * while preserving full relational IDs (queries, evidence_ids, receipt_ids, edition_ids).
 */
export function toInquiryObject(record: ValidatedInquiryRecord): InquiryObject {
  const explicitQueries: InquiryQueryEntry[] = Array.isArray(record.queries)
    ? record.queries
    : [];
  const legacyQueries: InquiryQueryEntry[] = (record.linkedScryQueries || [])
    .filter((q) => !explicitQueries.some((eq) => eq.queryText.toLowerCase() === q.toLowerCase()))
    .map((q, idx) => ({
      id: sanitizeBlueprintId(`qry_${record.id}_${idx + 1}`, `qry_${idx + 1}`),
      queryText: clampText(q, 180),
      source: 'scry' as const,
      executedAt: record.updatedAt || record.createdAt || Date.now(),
    }));

  const evidenceIds = Array.from(
    new Set([
      ...(record.supportingContextIds || []),
      ...(record.supportingContext || [])
        .filter((c) => c.included)
        .map((c) => c.sourceId),
    ].filter(Boolean))
  );

  const receiptIds = Array.from(
    new Set([...(record.receiptIds || []), ...(record.tasteEventId ? [record.tasteEventId] : [])].filter(Boolean))
  );

  const editionIds = Array.from(new Set((record.linkedZineIds || []).filter(Boolean)));

  const origin: InquiryOrigin =
    record.origin ||
    (record.linkedScryQueries && record.linkedScryQueries.length > 0 ? 'scry' : 'studio');

  return {
    id: record.id,
    title: record.title,
    status: mapReviewStatusToObjectStatus(record.status),
    origin,
    queries: [...explicitQueries, ...legacyQueries],
    evidence_ids: evidenceIds,
    receipt_ids: receiptIds,
    edition_ids: editionIds,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

/**
 * Explicitly promotes a temporary Scry search + its returned evidence into a durable Inquiry Object.
 * Creators invoke this deliberately—Mimi never silently turns every transient search into a permanent record.
 */
export function promoteScryResultToInquiry(params: {
  ownerId: string;
  queryText: string;
  mode?: string;
  directAnswer?: string;
  findings: ResearchFinding[];
  existingRecord?: ValidatedInquiryRecord | null;
}): ValidatedInquiryRecord {
  const cleanQuery = clampText(params.queryText, 240);
  if (!cleanQuery) {
    throw new Error('A Scry query is required before promoting to a durable Inquiry.');
  }

  const now = Date.now();
  const queryEntry: InquiryQueryEntry = {
    id: sanitizeBlueprintId(`qry_scry_${now}`, `qry_${now}`),
    queryText: cleanQuery,
    source: 'scry',
    mode: params.mode ? clampText(params.mode, 64) : undefined,
    executedAt: now,
    resultCount: params.findings.length,
  };

  const scryEvidenceItems: InquirySupportingContextItem[] = params.findings
    .slice(0, 6)
    .map((finding, idx) => ({
      id: sanitizeBlueprintId(`ctx_scry_${finding.id || idx + 1}`, `ctx_scry_${idx + 1}`),
      sourceChamber: 'scry',
      sourceId: sanitizeBlueprintId(finding.id || `scry_finding_${idx + 1}`, `scry_${idx + 1}`),
      title: clampText(finding.title || 'Scry Research Evidence', 90),
      snippet: clampText(
        finding.retrievedEvidence ||
          finding.modelInterpretation ||
          finding.whyItConnects ||
          finding.creatorOrEra ||
          'Scry cultural discovery finding',
        140
      ),
      reason: `Promoted from Scry (${params.mode || 'Discovery'})`,
      relevanceScore: Number(
        Math.min(
          0.99,
          Math.max(0.55, (finding.tasteResonanceScore ?? finding.queryAlignmentScore ?? 78) / 100)
        ).toFixed(2)
      ),
      included: true,
    }));

  // Extend an existing active Inquiry without duplicating or overwriting its prior history
  if (params.existingRecord) {
    const existing = params.existingRecord;
    const existingContextBySource = new Map(
      existing.supportingContext.map((item) => [item.sourceId, item])
    );
    for (const item of scryEvidenceItems) {
      if (!existingContextBySource.has(item.sourceId)) {
        existingContextBySource.set(item.sourceId, item);
      }
    }
    const mergedContext = Array.from(existingContextBySource.values()).slice(0, 12);
    const mergedContextIds = mergedContext.filter((c) => c.included).map((c) => c.sourceId);
    const mergedQueries = [
      ...(existing.queries || []),
      queryEntry,
    ].slice(0, 20);
    const mergedScryStrings = Array.from(
      new Set([cleanQuery, ...(existing.linkedScryQueries || [])])
    ).slice(0, 12);

    return {
      ...existing,
      queries: mergedQueries,
      linkedScryQueries: mergedScryStrings,
      supportingContext: mergedContext,
      supportingContextIds: mergedContextIds,
      revisionCount: existing.revisionCount + 1,
      updatedAt: now,
    };
  }

  // Create a fresh durable Inquiry Object with origin = 'scry'
  const baseDraft = createInquiryDraft({
    ownerId: params.ownerId,
    originalThought: cleanQuery,
    corpus: {
      zines: [],
      pocketItems: [],
      wardrobeItems: [],
      anchors: [],
      tasteGraphNodes: [],
    },
  });

  const mergedContext = [...scryEvidenceItems, ...baseDraft.supportingContext].slice(0, 12);
  const includedIds = mergedContext.filter((c) => c.included).map((c) => c.sourceId);

  return {
    ...baseDraft,
    origin: 'scry',
    queries: [queryEntry],
    linkedScryQueries: [cleanQuery],
    supportingContext: mergedContext,
    supportingContextIds: includedIds,
    proposal: {
      ...baseDraft.proposal,
      summary: params.directAnswer
        ? clampText(params.directAnswer, 720)
        : baseDraft.proposal.summary,
    },
    stage: mergedContext.length > 0 ? 'context_attached' : 'intent_identified',
    status: 'in_review',
    updatedAt: now,
  };
}

/**
 * Attaches an authorized Studio/Publish receipt ID onto a durable Inquiry record.
 */
export function attachReceiptToInquiryRecord(
  record: ValidatedInquiryRecord,
  receiptId: string
): ValidatedInquiryRecord {
  const safeId = sanitizeBlueprintId(receiptId, '');
  if (!safeId) return record;
  const nextReceipts = Array.from(new Set([safeId, ...(record.receiptIds || [])])).slice(0, 24);
  return {
    ...record,
    receiptIds: nextReceipts,
    updatedAt: Date.now(),
  };
}

// ============================================================================
// 02. THE CONTEXT COLOPHON — TWO-LAYER PUBLICATION PROVENANCE
// ============================================================================

const SENSITIVE_PROVENANCE_PATTERNS = [
  /raw\s*prompt/i,
  /private\s*note/i,
  /api\s*key/i,
  /gemini_api_key/i,
  /@[a-z0-9._-]+\.[a-z]{2,}/i, // email addresses
];

function sanitizePublicColophonSentence(text: string, fallback: string): string {
  const clean = clampText(text, 320);
  if (!clean) return fallback;
  if (SENSITIVE_PROVENANCE_PATTERNS.some((re) => re.test(clean))) {
    return fallback;
  }
  return clean;
}

/**
 * Compiles a publication-level Context Colophon with two strict layers:
 * 1. publicLayer — Editorial account and 6-row Production Provenance table safe for Proscenium & public exports.
 * 2. privateLayer — Author-only workspace IDs (inquiries, queries, evidence, receipts, withheld counts)
 *    that MUST be stripped before public/unlisted/embed release.
 */
export function compileEditionContextColophon(params: {
  zine: ZineMetadata;
  linkedInquiry?: ValidatedInquiryRecord | null;
  apertureReport?: PublicApertureReport | null;
  operationReceipts?: AuthorizedOperationRecord[];
  visibility?: PublicationVisibility;
  discloseInquiryTitle?: boolean;
  compiledAt?: string;
}): EditionContextColophon {
  const { zine, linkedInquiry, apertureReport } = params;
  const compiledAt = params.compiledAt || new Date().toISOString();
  const visibility: PublicationVisibility =
    params.visibility || zine.visibility || (zine.isPublic ? 'public' : 'private');
  const revisionNumber = typeof zine.revisionNumber === 'number' ? zine.revisionNumber : 1;
  const editionNumberPadded = String(revisionNumber).padStart(3, '0');

  // Collect strictly public-approved references (never private Pocket or unapproved notes)
  const approvedReferences: ContextColophonPublicReference[] = [];
  const seenRefKeys = new Set<string>();

  if (apertureReport?.disclosedSources?.length) {
    for (const src of apertureReport.disclosedSources) {
      const key = `${src.title.toLowerCase()}|${(src.url || '').toLowerCase()}`;
      if (seenRefKeys.has(key)) continue;
      seenRefKeys.add(key);
      approvedReferences.push({
        id: src.id,
        title: clampText(src.title, 120),
        kind: src.kind,
        ...(src.url ? { url: src.url } : {}),
        ...(src.attribution ? { attribution: clampText(src.attribution, 80) } : {}),
      });
    }
  } else if (Array.isArray(zine.content?.referenceLedger)) {
    for (let i = 0; i < zine.content.referenceLedger.length; i++) {
      const ref: any = zine.content.referenceLedger[i];
      if (!ref || ref.isPrivate || ref.visibility === 'private' || ref.approvedForPublic === false) {
        continue;
      }
      const title = clampText(ref.title || ref.domain || '', 120);
      const url = ref.url || ref.uri;
      if (!title || !url) continue;
      const key = `${title.toLowerCase()}|${String(url).toLowerCase()}`;
      if (seenRefKeys.has(key)) continue;
      seenRefKeys.add(key);
      approvedReferences.push({
        id: String(ref.id || `ref_${i + 1}`),
        title,
        kind: 'reference',
        url: String(url),
        ...(ref.domain || ref.attribution
          ? { attribution: clampText(ref.domain || ref.attribution, 80) }
          : {}),
      });
    }
  }

  const predecessorEditionIds = Array.from(
    new Set(
      [
        ...(Array.isArray(zine.relatedPublicationIds) ? zine.relatedPublicationIds : []),
        ...(zine.parentZineId ? [zine.parentZineId] : []),
      ].filter(Boolean)
    )
  );

  // Match authorized operation receipts relevant to this edition
  const titleNeedle = (zine.title || '').toLowerCase().trim();
  const matchedReceipts = (params.operationReceipts || []).filter((op) => {
    if (!op) return false;
    const subj = (op.subjectLabel || '').toLowerCase();
    return (
      op.actionType === 'generate' ||
      op.actionType === 'publish'
    ) && (
      (titleNeedle && subj.includes(titleNeedle.slice(0, 18))) ||
      (zine.id && (op.actualResultSummary || '').includes(zine.id))
    );
  });

  const inquiryObj = linkedInquiry ? toInquiryObject(linkedInquiry) : null;
  const intentLabel = linkedInquiry
    ? INQUIRY_INTENT_CATALOG[linkedInquiry.intent]?.label || 'Research direction'
    : null;

  const hasTailorCalibration = Boolean(
    zine.content?.editorialPresentation ||
      zine.content?.treatmentNegative ||
      zine.content?.activeTreatment ||
      zine.content?.tombstone?.materials
  );

  const plateCount = Array.isArray(zine.content?.pages) ? zine.content.pages.length : 0;
  const authorApproved = Boolean(
    linkedInquiry?.status === 'validated' ||
      matchedReceipts.length > 0 ||
      visibility === 'public' ||
      visibility === 'unlisted'
  );

  // Build concise editorial Public-Facing Account (never a generic AI disclaimer, never private notes)
  const accountFragments: string[] = [];
  if (intentLabel) {
    accountFragments.push(`a creator-validated ${intentLabel.toLowerCase()} inquiry`);
  }
  if (approvedReferences.length > 0) {
    accountFragments.push(
      `${approvedReferences.length} approved archival reference${
        approvedReferences.length === 1 ? '' : 's'
      }`
    );
  } else if (zine.content?.tombstone?.materials) {
    accountFragments.push(
      `material studies (${clampText(zine.content.tombstone.materials, 72)})`
    );
  }
  if (hasTailorCalibration) {
    accountFragments.push('calibrated visual direction');
  }
  if (predecessorEditionIds.length > 0) {
    accountFragments.push(
      `continuity with ${predecessorEditionIds.length} prior Continuum edition${
        predecessorEditionIds.length === 1 ? '' : 's'
      }`
    );
  }

  const rawPublicAccount =
    accountFragments.length > 0
      ? `Developed through ${accountFragments.join(', ')}, and creator-approved editorial composition.`
      : 'Developed through selected archival references, material studies, and creator-approved editorial interpretations.';

  const publicAccount = sanitizePublicColophonSentence(
    rawPublicAccount,
    'Developed through selected archival references, material studies, and creator-approved editorial interpretations.'
  );

  const productionRows: ContextColophonRow[] = [
    {
      record: 'Inquiry',
      contribution: intentLabel
        ? `Research direction (${intentLabel})`
        : 'Research direction',
      referenceCount: inquiryObj ? 1 : 0,
      disclosed: Boolean(inquiryObj),
    },
    {
      record: 'Evidence',
      contribution:
        approvedReferences.length > 0
          ? `${approvedReferences.length} approved source reference${
              approvedReferences.length === 1 ? '' : 's'
            }`
          : 'Selected archival & material references',
      referenceCount: approvedReferences.length,
      disclosed: approvedReferences.length > 0,
    },
    {
      record: 'Tailor',
      contribution: zine.content?.treatmentNegative?.catalogueCode
        ? `Visual direction (${zine.content.treatmentNegative.catalogueCode})`
        : 'Visual direction & typographic cadence',
      referenceCount: hasTailorCalibration ? 1 : 0,
      disclosed: hasTailorCalibration,
    },
    {
      record: 'Studio',
      contribution:
        plateCount > 0
          ? `Editorial composition (${plateCount} sequenced plate${plateCount === 1 ? '' : 's'})`
          : 'Editorial composition',
      referenceCount: plateCount,
      disclosed: true,
    },
    {
      record: 'Receipt',
      contribution:
        matchedReceipts.length > 0
          ? `Generation & release context (${matchedReceipts.length} verified checkpoint${
              matchedReceipts.length === 1 ? '' : 's'
            })`
          : 'Generation context recorded at composition',
      referenceCount: matchedReceipts.length,
      disclosed: matchedReceipts.length > 0,
    },
    {
      record: 'Approval',
      contribution: authorApproved
        ? 'Creator authorization confirmed prior to release'
        : 'Author draft — pending release authorization',
      referenceCount: authorApproved ? 1 : 0,
      disclosed: authorApproved,
    },
  ];

  const publicLayer: ContextColophonPublicLayer = {
    editionTitle: clampText(zine.title || 'Untitled Edition', 140),
    editionLabel: `Edition ${editionNumberPadded} · Editorial publication`,
    publicationIdentity: zine.slug ? `/z/${zine.slug}` : zine.id,
    editionLineage:
      predecessorEditionIds.length > 0
        ? `Continues ${predecessorEditionIds.length} prior edition${
            predecessorEditionIds.length === 1 ? '' : 's'
          }`
        : `Original monograph · Rev ${revisionNumber}`,
    publicAccount,
    productionRows,
    approvedReferences,
    predecessorEditionIds,
    ...(params.discloseInquiryTitle && linkedInquiry?.status === 'validated'
      ? {
          disclosedInquiryTitle: sanitizePublicColophonSentence(
            linkedInquiry.title,
            'Creator-validated research inquiry'
          ),
        }
      : {}),
    compiledAt,
  };

  const privateLayer = {
    inquiryIds: Array.from(
      new Set([zine.validatedInquiryId, linkedInquiry?.id].filter(Boolean) as string[])
    ),
    queryIds: inquiryObj ? inquiryObj.queries.map((q) => q.id) : [],
    evidenceIds: inquiryObj ? inquiryObj.evidence_ids : [],
    receiptIds: Array.from(
      new Set([
        ...(inquiryObj?.receipt_ids || []),
        ...matchedReceipts.map((r) => r.id),
      ])
    ),
    withheldPrivateItemsCount: apertureReport?.withheldPrivateItemsCount || 0,
    redactedCategories: apertureReport?.redactedCategories || [],
    authorAuthorized: authorApproved,
    compiledAt,
  };

  return {
    schemaVersion: 1,
    editionId: zine.id,
    revisionNumber,
    visibility,
    publicLayer,
    privateLayer,
  };
}

/**
 * Privacy gate: strips the author-only privateLayer before any Context Colophon
 * crosses the Public Aperture boundary into Proscenium, embeds, or public JSON exports.
 */
export function stripPrivateColophonForPublicAperture(
  colophon: EditionContextColophon
): EditionContextColophon {
  return {
    schemaVersion: 1,
    editionId: colophon.editionId,
    revisionNumber: colophon.revisionNumber,
    visibility: colophon.visibility,
    publicLayer: {
      ...colophon.publicLayer,
      publicAccount: sanitizePublicColophonSentence(
        colophon.publicLayer.publicAccount,
        'Developed through selected archival references, material studies, and creator-approved editorial interpretations.'
      ),
      productionRows: colophon.publicLayer.productionRows.map((row) => ({ ...row })),
      approvedReferences: colophon.publicLayer.approvedReferences.map((ref) => ({ ...ref })),
      predecessorEditionIds: [...colophon.publicLayer.predecessorEditionIds],
    },
  };
}

// ============================================================================
// 03. THE TWO LEDGERS — KNOWLEDGE LEDGER VS. EDITION LEDGER
// ============================================================================

/**
 * Maps existing Inquiry, Evidence, Taste Approval, Edition, Receipt, and Export entities
 * into two logically distinct ledgers connected purely through canonical inquiry/edition IDs.
 * Zero duplicated storage collections.
 */
export function compileTwoLedgersSnapshot(params: {
  inquiries: ValidatedInquiryRecord[];
  tasteEvents: TasteEventRecord[];
  scryFindings?: ResearchFinding[];
  zines: ZineMetadata[];
  operationReceipts?: AuthorizedOperationRecord[];
  publicationLedger?: PublicationLedgerRecord[];
  compiledAt?: string;
}): TwoLedgersSnapshot {
  const compiledAt = params.compiledAt || new Date().toISOString();
  const zineById = new Map<string, ZineMetadata>();
  for (const z of params.zines || []) {
    if (z?.id) zineById.set(z.id, z);
  }

  const inquiryById = new Map<string, ValidatedInquiryRecord>();
  for (const inq of params.inquiries || []) {
    if (inq?.id) inquiryById.set(inq.id, inq);
  }

  // Build bidirectional inquiryId <-> editionId links across both directions
  const editionsByInquiry = new Map<string, Set<string>>();
  const inquiriesByEdition = new Map<string, Set<string>>();

  const registerLink = (inquiryId: string, editionId: string) => {
    if (!inquiryId || !editionId) return;
    if (!editionsByInquiry.has(inquiryId)) editionsByInquiry.set(inquiryId, new Set());
    editionsByInquiry.get(inquiryId)!.add(editionId);
    if (!inquiriesByEdition.has(editionId)) inquiriesByEdition.set(editionId, new Set());
    inquiriesByEdition.get(editionId)!.add(inquiryId);
  };

  for (const inq of params.inquiries || []) {
    for (const zId of inq.linkedZineIds || []) {
      registerLink(inq.id, zId);
    }
  }
  for (const z of params.zines || []) {
    if (z.validatedInquiryId) {
      registerLink(z.validatedInquiryId, z.id);
    }
  }

  // 1. KNOWLEDGE LEDGER (Inquiry · Evidence · Approval · Provenance)
  const knowledgeLedger: KnowledgeLedgerEntry[] = [];

  for (const inq of params.inquiries || []) {
    const obj = toInquiryObject(inq);
    const linkedEditions = Array.from(editionsByInquiry.get(inq.id) || []);
    knowledgeLedger.push({
      id: `kl_inq_${inq.id}`,
      domain: 'knowledge',
      kind: 'inquiry',
      title: inq.title,
      summary: clampText(
        `${INQUIRY_INTENT_CATALOG[inq.intent]?.label || inq.intent} · ${obj.queries.length} ${
          obj.queries.length === 1 ? 'query' : 'queries'
        } · ${obj.evidence_ids.length} evidence ref${obj.evidence_ids.length === 1 ? '' : 's'}`,
        180
      ),
      origin: obj.origin === 'scry' ? 'Scry Observatory' : 'Studio Inquiry',
      confidenceLabel:
        inq.status === 'validated'
          ? 'Creator validated'
          : inq.status === 'archived'
          ? 'Archived'
          : 'In review',
      timestamp: inq.updatedAt || inq.createdAt,
      inquiryId: inq.id,
      linkedEditionIds: linkedEditions,
    });
  }

  for (const evt of (params.tasteEvents || []).slice(0, 24)) {
    const linkedInqId = evt.targetType === 'validated_inquiry' ? evt.targetId : undefined;
    const linkedEditions = linkedInqId
      ? Array.from(editionsByInquiry.get(linkedInqId) || [])
      : evt.targetType === 'zine' && evt.targetId
      ? [evt.targetId]
      : [];
    knowledgeLedger.push({
      id: `kl_evt_${evt.id}`,
      domain: 'knowledge',
      kind: evt.origin === 'user_confirmed' || evt.approvalState === 'approved' ? 'approval' : 'provenance',
      title: clampText(evt.label || `${evt.gesture} signal`, 120),
      summary: clampText(
        evt.note || `${evt.gesture} (${evt.polarity}) recorded from ${evt.sourceChamber}`,
        180
      ),
      origin: `${evt.sourceChamber} · ${evt.gesture}`,
      confidenceLabel:
        evt.origin === 'user_confirmed' ? 'Explicit approval' : 'Archive provenance',
      timestamp: evt.updatedAt || evt.createdAt,
      inquiryId: linkedInqId,
      linkedEditionIds: linkedEditions,
    });
  }

  for (const finding of (params.scryFindings || []).slice(0, 10)) {
    const parentInq = (params.inquiries || []).find((inq) =>
      inq.supportingContextIds.includes(finding.id)
    );
    knowledgeLedger.push({
      id: `kl_ev_${finding.id}`,
      domain: 'knowledge',
      kind: 'evidence',
      title: clampText(finding.title, 120),
      summary: clampText(
        finding.retrievedEvidence ||
          finding.modelInterpretation ||
          finding.whyItConnects ||
          finding.creatorOrEra ||
          'Scry evidence',
        180
      ),
      origin: finding.category || 'Scry Evidence',
      confidenceLabel: finding.sourceUri ? 'Grounded source' : 'Archive finding',
      timestamp: finding.createdAt || Date.now(),
      inquiryId: parentInq?.id,
      linkedEditionIds: parentInq ? Array.from(editionsByInquiry.get(parentInq.id) || []) : [],
    });
  }

  knowledgeLedger.sort((a, b) => b.timestamp - a.timestamp);

  // 2. EDITION LEDGER (Studio · Plates · Editions · Receipts · Export)
  const editionLedger: EditionLedgerEntry[] = [];

  for (const z of params.zines || []) {
    const linkedInqs = Array.from(inquiriesByEdition.get(z.id) || []);
    const plateCount = Array.isArray(z.content?.pages) ? z.content.pages.length : 0;
    const visibility = z.visibility || (z.isPublic ? 'public' : 'private');
    editionLedger.push({
      id: `el_ed_${z.id}`,
      domain: 'edition',
      kind: (z.revisionNumber || 1) > 1 ? 'revision' : 'edition',
      title: clampText(z.title || 'Untitled Edition', 120),
      summary: clampText(
        `Rev ${z.revisionNumber || 1} · ${plateCount} plate${plateCount === 1 ? '' : 's'} · ${
          z.tone || 'Editorial'
        }`,
        180
      ),
      statusLabel:
        visibility === 'public'
          ? 'Public Proscenium'
          : visibility === 'unlisted'
          ? 'Unlisted Link'
          : 'Private Studio',
      timestamp: z.timestamp || Date.now(),
      editionId: z.id,
      linkedInquiryIds: linkedInqs,
      receiptIds: [],
    });
  }

  for (const op of (params.operationReceipts || []).slice(0, 20)) {
    const opTs = Date.parse(op.completedAt || op.authorizedAt) || Date.now();
    editionLedger.push({
      id: `el_rcpt_${op.id}`,
      domain: 'edition',
      kind: 'receipt',
      title: clampText(
        `${op.actionType === 'publish' ? 'Publication' : 'Composition'} Receipt · ${op.subjectLabel}`,
        120
      ),
      summary: clampText(op.actualResultSummary || op.estimatedConsequence, 180),
      statusLabel: op.status === 'completed' ? 'Verified receipt' : op.status,
      timestamp: opTs,
      linkedInquiryIds: [],
      receiptIds: [op.id],
    });
  }

  for (const pub of (params.publicationLedger || []).slice(0, 20)) {
    const linkedInqs = Array.from(inquiriesByEdition.get(pub.editionId) || []);
    editionLedger.push({
      id: `el_exp_${pub.id}`,
      domain: 'edition',
      kind: 'export',
      title: clampText(`${pub.action} · Rev ${pub.revisionNumber}`, 120),
      summary: clampText(pub.details, 180),
      statusLabel: pub.format ? `${pub.format.toUpperCase()} · ${pub.visibility}` : pub.visibility,
      timestamp: pub.timestamp || Date.now(),
      editionId: pub.editionId,
      linkedInquiryIds: linkedInqs,
      receiptIds: [],
    });
  }

  editionLedger.sort((a, b) => b.timestamp - a.timestamp);

  // Build canonical cross-ledger lineage pairs
  const linkedLineagePairs: TwoLedgersSnapshot['linkedLineagePairs'] = [];
  for (const [inquiryId, editionSet] of editionsByInquiry.entries()) {
    const inq = inquiryById.get(inquiryId);
    for (const editionId of editionSet) {
      const ed = zineById.get(editionId);
      if (inq && ed) {
        linkedLineagePairs.push({
          inquiryId,
          inquiryTitle: inq.title,
          editionId,
          editionTitle: ed.title,
        });
      }
    }
  }

  return {
    knowledgeLedger,
    editionLedger,
    linkedLineagePairs,
    compiledAt,
  };
}

import type {
  EpistemicClaimKind,
  EpistemicOrigin,
  EpistemicTier,
  TasteEventOrigin,
  TasteEventRecord,
} from '../types';

/**
 * Epistemic Intelligence Contract (Phase II)
 *
 * Enforces two core invariants across Taste Events, Taste Graph edges, and Context Receipts:
 * 1. Origin vs. Approval State separation:
 *    `epistemicOrigin` (`user_declared` | `retrieved_evidence` | `model_generated`) is immutable
 *    provenance. Ratification sets `approvalState: 'approved'` (giving derived `epistemicTier:
 *    'user_ratified'`) while NEVER erasing or mutating `epistemicOrigin`.
 * 2. Claim Kind epistemic boundary:
 *    `aesthetic_preference` and `subjective_interpretation` CANNOT be upgraded into
 *    `verifiable_evidence` or `factual_claim` merely through user ratification.
 *    `verifiable_evidence` requires explicit external `sourceUri` + `sourceDigest`.
 */

export class EpistemicContractError extends Error {
  public readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'EpistemicContractError';
    this.code = code;
  }
}

export type EpistemicApprovalState =
  | 'proposed'
  | 'approved'
  | 'rejected'
  | 'applied'
  | 'archived';

export interface EpistemicRatificationReceipt {
  receiptId: string;
  ratifiedByUid: string;
  ratifiedAtIso: string;
  rationale?: string;
}

export interface EpistemicProvenanceRecord {
  epistemicOrigin: EpistemicOrigin;
  claimKind: EpistemicClaimKind;
  approvalState: EpistemicApprovalState;
  epistemicTier: EpistemicTier;
  sourceUri?: string;
  sourceDigest?: string;
  ratificationReceipt?: EpistemicRatificationReceipt;
}

export function deriveEpistemicTier(
  epistemicOrigin: EpistemicOrigin,
  approvalState: EpistemicApprovalState
): EpistemicTier {
  if (approvalState === 'approved' || approvalState === 'applied') {
    return 'user_ratified';
  }
  return epistemicOrigin;
}

export function assertVerifiableEvidenceRequirements(input: {
  claimKind: EpistemicClaimKind;
  sourceUri?: string;
  sourceDigest?: string;
}): void {
  if (input.claimKind !== 'verifiable_evidence') return;
  const uri = (input.sourceUri || '').trim();
  const digest = (input.sourceDigest || '').trim();
  if (!uri || !/^https?:\/\/\S+$/i.test(uri)) {
    throw new EpistemicContractError(
      'EVIDENCE_SOURCE_URI_REQUIRED',
      'Claims marked as verifiable_evidence must include a valid external HTTP(S) sourceUri.'
    );
  }
  if (!digest || digest.length < 16) {
    throw new EpistemicContractError(
      'EVIDENCE_SOURCE_DIGEST_REQUIRED',
      'Claims marked as verifiable_evidence must include a verifiable sourceDigest.'
    );
  }
}

export function createEpistemicRecord(input: {
  epistemicOrigin: EpistemicOrigin;
  claimKind: EpistemicClaimKind;
  approvalState?: EpistemicApprovalState;
  sourceUri?: string;
  sourceDigest?: string;
  ratificationReceipt?: EpistemicRatificationReceipt;
}): EpistemicProvenanceRecord {
  assertVerifiableEvidenceRequirements({
    claimKind: input.claimKind,
    sourceUri: input.sourceUri,
    sourceDigest: input.sourceDigest,
  });

  if (
    input.epistemicOrigin === 'model_generated' &&
    input.claimKind === 'verifiable_evidence'
  ) {
    throw new EpistemicContractError(
      'MODEL_OUTPUT_NOT_VERIFIABLE_EVIDENCE',
      'Model-generated interpretations cannot originate as verifiable_evidence; use retrieved_evidence with an external source.'
    );
  }

  const approvalState: EpistemicApprovalState =
    input.approvalState ||
    (input.epistemicOrigin === 'user_declared' ? 'approved' : 'proposed');

  return {
    epistemicOrigin: input.epistemicOrigin,
    claimKind: input.claimKind,
    approvalState,
    epistemicTier: deriveEpistemicTier(input.epistemicOrigin, approvalState),
    ...(input.sourceUri ? { sourceUri: input.sourceUri.trim() } : {}),
    ...(input.sourceDigest ? { sourceDigest: input.sourceDigest.trim() } : {}),
    ...(input.ratificationReceipt ? { ratificationReceipt: input.ratificationReceipt } : {}),
  };
}

/**
 * Ratifies an epistemic record while strictly preserving its intellectual origin and
 * prohibiting silent promotion of subjective/aesthetic claims into objective facts.
 */
export function ratifyEpistemicRecord(
  record: EpistemicProvenanceRecord,
  receipt: EpistemicRatificationReceipt,
  options?: {
    requestedClaimKind?: EpistemicClaimKind;
    applyImmediately?: boolean;
  }
): EpistemicProvenanceRecord {
  if (!receipt.receiptId.trim() || !receipt.ratifiedByUid.trim()) {
    throw new EpistemicContractError(
      'INVALID_RATIFICATION_RECEIPT',
      'Ratification requires a non-empty receiptId and ratifiedByUid.'
    );
  }

  if (
    options?.requestedClaimKind &&
    options.requestedClaimKind !== record.claimKind
  ) {
    const isSubjective =
      record.claimKind === 'aesthetic_preference' ||
      record.claimKind === 'subjective_interpretation';
    const targetIsObjective =
      options.requestedClaimKind === 'factual_claim' ||
      options.requestedClaimKind === 'verifiable_evidence';

    if (isSubjective && targetIsObjective) {
      throw new EpistemicContractError(
        'SUBJECTIVE_TO_FACT_PROMOTION_FORBIDDEN',
        `User ratification cannot upgrade "${record.claimKind}" into "${options.requestedClaimKind}". Approval records resonance, not objective verification.`
      );
    }
  }

  const nextApprovalState: EpistemicApprovalState = options?.applyImmediately
    ? 'applied'
    : 'approved';

  return {
    ...record,
    // CRITICAL INVARIANT: ratification NEVER overwrites epistemicOrigin!
    epistemicOrigin: record.epistemicOrigin,
    claimKind: record.claimKind,
    approvalState: nextApprovalState,
    epistemicTier: deriveEpistemicTier(record.epistemicOrigin, nextApprovalState),
    ratificationReceipt: {
      receiptId: receipt.receiptId.trim(),
      ratifiedByUid: receipt.ratifiedByUid.trim(),
      ratifiedAtIso: receipt.ratifiedAtIso,
      ...(receipt.rationale ? { rationale: receipt.rationale.trim() } : {}),
    },
  };
}

export function mapLegacyTasteOriginToEpistemicOrigin(
  origin: TasteEventOrigin
): EpistemicOrigin {
  switch (origin) {
    case 'user_confirmed':
    case 'user_rejected':
      return 'user_declared';
    case 'archive_derived':
      return 'retrieved_evidence';
    case 'inferred_model':
    default:
      return 'model_generated';
  }
}

export function projectTasteEventEpistemicMetadata(
  event: TasteEventRecord
): EpistemicProvenanceRecord {
  const epistemicOrigin =
    event.epistemicOrigin || mapLegacyTasteOriginToEpistemicOrigin(event.origin);
  const claimKind: EpistemicClaimKind =
    event.claimKind ||
    (epistemicOrigin === 'retrieved_evidence'
      ? 'factual_claim'
      : epistemicOrigin === 'model_generated'
      ? 'subjective_interpretation'
      : 'aesthetic_preference');

  return {
    epistemicOrigin,
    claimKind,
    approvalState: event.approvalState,
    epistemicTier: deriveEpistemicTier(epistemicOrigin, event.approvalState),
    ...(event.sourceUri ? { sourceUri: event.sourceUri } : {}),
    ...(event.sourceDigest ? { sourceDigest: event.sourceDigest } : {}),
    ...(event.ratificationReceiptId
      ? {
          ratificationReceipt: {
            receiptId: event.ratificationReceiptId,
            ratifiedByUid: event.ownerId,
            ratifiedAtIso: new Date(event.updatedAt || event.createdAt || Date.now()).toISOString(),
          },
        }
      : {}),
  };
}

export function applyRatificationToTasteEvent(
  event: TasteEventRecord,
  receipt: EpistemicRatificationReceipt
): TasteEventRecord {
  const current = projectTasteEventEpistemicMetadata(event);
  const ratified = ratifyEpistemicRecord(current, receipt);
  return {
    ...event,
    approvalState: ratified.approvalState,
    epistemicOrigin: ratified.epistemicOrigin,
    claimKind: ratified.claimKind,
    ratificationReceiptId: receipt.receiptId.trim(),
    updatedAt: Date.parse(receipt.ratifiedAtIso) || Date.now(),
  };
}

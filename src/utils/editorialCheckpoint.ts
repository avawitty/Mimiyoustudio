import {
  BrandHouseGovernanceManifest,
  ContinuumBridgeLineage,
  InheritedEnclosureAttribution,
  PublicationVisibility,
} from '../types';
import { PublicApertureReport } from './publicAperture';
import { auditBrandEnclosureCompliance } from './brandEnclosureGovernance';

export type EditorialCheckpointAction = 'generate' | 'publish' | 'subscribe';

export interface CheckpointFactRow {
  label: string;
  value: string;
  emphasis?: 'neutral' | 'positive' | 'caution';
}

export interface CheckpointGatheredReference {
  id: string;
  assetId: string;
  assetTitle: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  kind: 'image' | 'video' | 'audio' | 'document';
  previewDataUrl?: string;
  destinationChannelNames?: string[];
}

export interface EditorialCheckpointSpec {
  actionType: EditorialCheckpointAction;
  kicker: string;
  title: string;
  summary: string;
  confirmLabel: string;
  cancelLabel: string;
  scopeToken: string;
  consequenceNotice: string;
  facts: CheckpointFactRow[];
  gatheredReferences?: CheckpointGatheredReference[];
  blockers: string[];
  warnings: string[];
  canProceed: boolean;
}

export type EditorialCheckpointInput =
  | {
      actionType: 'generate';
      premise: string;
      effortMode: string;
      outputType?: string;
      activeProofCode?: string | null;
      activeProofLabel?: string | null;
      aestheticCalibrationSummary?: string;
      idiolectSummary?: string;
      sonicDirectionSummary?: string;
      editorialLayoutSummary?: string;
      compositionalIntentSummary?: string;
      gatewayPostureSummary?: string;
      directiveConflicts?: Array<{ title: string; summary: string }>;
      manifestationTreatmentConflicts?: Array<{ title: string; summary: string }>;
      attachedAssetsSummary?: string;
      canonicalReferencesSummary?: string;
      inheritedEnclosureSummary?: string;
      dollConditioningSummary?: string;
      plateBindingsSummary?: string;
      brandGovernanceSummary?: string;
      gatheredReferences?: CheckpointGatheredReference[];
      userTagsSummary?: string;
      inferredAssociationsSummary?: string;
      useSearchGrounding: boolean;
      boundReferencesCount: number;
      fundingModeLabel: string;
      estimatedAllowanceLabel: string;
      blockers?: string[];
      warnings?: string[];
    }
  | {
      actionType: 'publish';
      zineTitle: string;
      visibility: PublicationVisibility;
      canonicalRoute: string;
      allowComments: boolean;
      allowDownload: boolean;
      apertureReport: PublicApertureReport;
      brandGovernance?: BrandHouseGovernanceManifest | null;
      inheritedEnclosureAttribution?: InheritedEnclosureAttribution | null;
      continuumBridge?: ContinuumBridgeLineage | null;
      outboundUrls?: string[];
      blockers?: string[];
      warnings?: string[];
    }
  | {
      actionType: 'subscribe';
      planName: string;
      priceDisplay: string;
      billingIntervalLabel: string;
      renewalTerms: string;
      accountEmailOrHandle?: string | null;
      checkoutReady: boolean;
      blockers?: string[];
      warnings?: string[];
    };

export interface AuthorizedOperationRecord {
  id: string;
  scopeToken: string;
  actionType: EditorialCheckpointAction;
  authorizedAt: string;
  subjectLabel: string;
  estimatedConsequence: string;
  status: 'authorized' | 'completed' | 'failed';
  actualResultSummary?: string;
  actualUsageCostUsd?: number | null;
  completedAt?: string;
}

const OPERATION_LEDGER_STORAGE_KEY = 'mimi_editorial_checkpoint_ledger_v1';

function createScopeToken(actionType: EditorialCheckpointAction): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `chk_${actionType}_${Date.now()}_${rand}`;
}

/**
 * Compiles an action-specific Editorial Checkpoint specification.
 * Each of the three consequential actions ('generate', 'publish', 'subscribe')
 * exposes ONLY its own relevant consequences—never mixing payment details into
 * publication preflight or publication visibility into subscription checkout.
 */
export function buildEditorialCheckpoint(
  input: EditorialCheckpointInput
): EditorialCheckpointSpec {
  const scopeToken = createScopeToken(input.actionType);
  const blockers = [...(input.blockers || [])];
  const warnings = [...(input.warnings || [])];

  if (input.actionType === 'generate') {
    const trimmedPremise = input.premise.trim();
    const cleanProofLabel = input.activeProofLabel?.trim() || '';
    const proofText = input.activeProofCode
      ? cleanProofLabel
        ? cleanProofLabel.startsWith(input.activeProofCode)
          ? cleanProofLabel
          : `${input.activeProofCode} · ${cleanProofLabel}`
        : input.activeProofCode
      : 'None (neutral composition)';

    const calibrationValue = input.aestheticCalibrationSummary
      ? input.activeProofCode
        ? `${input.aestheticCalibrationSummary} (${proofText})`
        : input.aestheticCalibrationSummary
      : proofText;

    const facts: CheckpointFactRow[] = [
      {
        label: 'Prompt & Premise',
        value: trimmedPremise
          ? trimmedPremise.slice(0, 140) + (trimmedPremise.length > 140 ? '…' : '')
          : 'Staged visual references',
      },
      {
        label: 'Aesthetic Calibration',
        value: calibrationValue,
        emphasis:
          input.activeProofCode ||
          (input.aestheticCalibrationSummary &&
            !input.aestheticCalibrationSummary.toLowerCase().includes('neither') &&
            !input.aestheticCalibrationSummary.toLowerCase().includes('raw'))
            ? 'positive'
            : 'neutral',
      },
    ];

    if (input.idiolectSummary) {
      facts.push({
        label: 'Idiolect (Account Dossier)',
        value: input.idiolectSummary,
        emphasis: 'positive',
      });
    }

    if (input.compositionalIntentSummary) {
      facts.push({
        label: 'Intent & Form',
        value: input.compositionalIntentSummary,
        emphasis:
          input.directiveConflicts && input.directiveConflicts.length > 0
            ? 'caution'
            : input.compositionalIntentSummary.startsWith('Adaptive')
            ? 'neutral'
            : 'positive',
      });
    }

    if (input.gatewayPostureSummary) {
      facts.push({
        label: 'Epistemic & Structural Spec',
        value: input.gatewayPostureSummary,
      });
    }

    if (input.directiveConflicts && input.directiveConflicts.length > 0) {
      facts.push({
        label: 'Directive Tension',
        value: `${input.directiveConflicts.length} conflict${
          input.directiveConflicts.length === 1 ? '' : 's'
        } surfaced (${input.directiveConflicts.map((c) => c.title).join(' · ')})`,
        emphasis: 'caution',
      });
      for (const conflict of input.directiveConflicts) {
        const formatted = `${conflict.title}: ${conflict.summary}`;
        if (!warnings.includes(formatted)) {
          warnings.push(formatted);
        }
      }
    }

    if (
      input.manifestationTreatmentConflicts &&
      input.manifestationTreatmentConflicts.length > 0
    ) {
      facts.push({
        label: 'Conditioning vs. Treatment',
        value: `${input.manifestationTreatmentConflicts.length} double-treatment caution${
          input.manifestationTreatmentConflicts.length === 1 ? '' : 's'
        } (already-treated manifestation paired with active Darkroom treatment)`,
        emphasis: 'caution',
      });
      for (const conflict of input.manifestationTreatmentConflicts) {
        const formatted = `${conflict.title}: ${conflict.summary}`;
        if (!warnings.includes(formatted)) {
          warnings.push(formatted);
        }
      }
    }

    if (input.sonicDirectionSummary) {
      facts.push({
        label: 'Lyria / Sonic Direction',
        value: input.sonicDirectionSummary,
      });
    }

    if (input.editorialLayoutSummary) {
      facts.push({
        label: 'Editorial Layout',
        value: input.editorialLayoutSummary,
      });
    }

    facts.push({
      label: 'Generation Scope',
      value: `${input.effortMode} · ${input.outputType || 'Zine'} · ${
        input.useSearchGrounding ? 'Web grounding on' : 'No web search'
      }`,
    });

    if (input.attachedAssetsSummary) {
      facts.push({
        label: 'Attached Material Assets',
        value: input.attachedAssetsSummary,
      });
    }

    if (input.inheritedEnclosureSummary) {
      facts.push({
        label: 'Inherited Enclosure',
        value: input.inheritedEnclosureSummary,
        emphasis: 'positive',
      });
    }

    if (input.dollConditioningSummary) {
      facts.push({
        label: 'Doll Passport Conditioning',
        value: input.dollConditioningSummary,
        emphasis: input.dollConditioningSummary.toLowerCase().includes('verified')
          ? 'positive'
          : 'caution',
      });
    }

    if (input.plateBindingsSummary) {
      facts.push({
        label: 'Pre-Gen Plate Bindings',
        value: input.plateBindingsSummary,
      });
    }

    if (input.brandGovernanceSummary) {
      facts.push({
        label: 'Brand Governance & Rights',
        value: input.brandGovernanceSummary,
        emphasis: input.brandGovernanceSummary.toLowerCase().includes('private studio draft only')
          ? 'caution'
          : 'positive',
      });
    }

    facts.push({
      label: 'Bound References & Permissions',
      value: input.canonicalReferencesSummary
        ? `${input.canonicalReferencesSummary} · Private composition only (not a publication grant)`
        : `${input.boundReferencesCount} staged reference${
            input.boundReferencesCount === 1 ? '' : 's'
          } · Private composition only (not a publication grant)`,
    });

    if (input.userTagsSummary) {
      facts.push({
        label: 'User Semantic Tags (#)',
        value: input.userTagsSummary,
      });
    }

    if (input.inferredAssociationsSummary) {
      facts.push({
        label: 'Inferred Associations',
        value: input.inferredAssociationsSummary,
      });
    }

    facts.push({
      label: 'Allowance & Funding',
      value: `${input.fundingModeLabel} · ${input.estimatedAllowanceLabel}`,
      emphasis: 'caution',
    });

    return {
      actionType: 'generate',
      kicker: 'Stage 02 · Editorial Checkpoint · Compose',
      title: 'Compose — Editorial Review Checkpoint',
      summary:
        'Review your assembled composition context, active Aesthetic Calibration, sonic & layout direction, and bound references before generating.',
      confirmLabel: 'Compose Edition',
      cancelLabel: 'Return to Worktable',
      scopeToken,
      consequenceNotice:
        'Compose initiates private Studio generation only and does not publish or circulate externally. Bound references remain scoped to this single private draft.',
      facts,
      ...(input.gatheredReferences && input.gatheredReferences.length > 0
        ? { gatheredReferences: input.gatheredReferences }
        : {}),
      blockers,
      warnings,
      canProceed: blockers.length === 0,
    };
  }

  if (input.actionType === 'publish') {
    const isExternal = input.visibility === 'public' || input.visibility === 'unlisted';
    const visibilityLabels: Record<PublicationVisibility, string> = {
      public: 'Public — Listed in Proscenium & embeddable',
      unlisted: 'Unlisted — Accessible via direct token link',
      shared: 'Shared — Accessible via direct share link',
      clique: 'Clique — Restricted to invited circle',
      private: 'Private — Author workspace only',
    };

    const governanceAudit =
      input.brandGovernance || input.inheritedEnclosureAttribution
        ? auditBrandEnclosureCompliance({
            governance: input.brandGovernance,
            inheritedAttribution: input.inheritedEnclosureAttribution,
            targetVisibility: input.visibility,
            outboundUrls: input.outboundUrls,
            hasPrivateDollConditioning:
              input.apertureReport.redactedCategories.includes(
                'private_doll_conditioning_sources'
              ),
          })
        : null;

    if (governanceAudit) {
      for (const b of governanceAudit.blockers) {
        if (!blockers.includes(b)) blockers.push(b);
      }
      for (const w of governanceAudit.warnings) {
        if (!warnings.includes(w)) warnings.push(w);
      }
    }

    const publishFacts: CheckpointFactRow[] = [
      {
        label: 'Edition',
        value: input.zineTitle || 'Untitled Edition',
      },
      {
        label: 'Target Visibility',
        value: visibilityLabels[input.visibility] || input.visibility,
        emphasis: isExternal ? 'caution' : 'positive',
      },
      {
        label: 'Canonical Route',
        value: input.canonicalRoute,
      },
      {
        label: 'Public Aperture Boundary',
        value: `${input.apertureReport.publicPlatesCount} public plates · ${input.apertureReport.disclosedSourcesCount} disclosed sources · ${input.apertureReport.withheldPrivateItemsCount} private items withheld`,
        emphasis: 'positive',
      },
      {
        label: 'Reader Permissions',
        value: `${input.allowComments ? 'Annotations open' : 'Annotations off'} · ${
          input.allowDownload ? 'PDF download enabled' : 'PDF download disabled'
        }`,
      },
    ];

    if (governanceAudit) {
      publishFacts.push({
        label: 'Commercial & Sponsorship Disclosure',
        value: governanceAudit.disclosedCommercialSummary,
        emphasis:
          governanceAudit.overallStatus === 'blocked'
            ? 'caution'
            : governanceAudit.overallStatus === 'advisory'
            ? 'caution'
            : 'positive',
      });
    }

    if (input.inheritedEnclosureAttribution) {
      const isForkedAttribution = input.inheritedEnclosureAttribution.mode === 'fork_edition';
      const isBlockedPrivateOnly =
        !isForkedAttribution &&
        input.inheritedEnclosureAttribution.allowPublicDerivatives === false;
      publishFacts.push({
        label: isForkedAttribution ? 'Forked Work Attribution' : 'Source Attribution Carryover',
        value: `${input.inheritedEnclosureAttribution.sourceEditionTitle} (${input.inheritedEnclosureAttribution.enclosureUrn}) · ${
          isForkedAttribution
            ? 'Republishable as attributed Forked Work'
            : isBlockedPrivateOnly
            ? 'Private draft only'
            : 'Attributed public release permitted'
        }`,
        emphasis: isBlockedPrivateOnly ? 'caution' : 'positive',
      });
    } else if (input.continuumBridge && input.continuumBridge.parentTitle) {
      publishFacts.push({
        label:
          input.continuumBridge.kind === 'bridged_fork'
            ? 'Forked Work Lineage'
            : 'Continuum Bridge Lineage',
        value: `Forked from "${input.continuumBridge.parentTitle}"${
          input.continuumBridge.parentHandle ? ` by @${input.continuumBridge.parentHandle}` : ''
        } · Attributed republication permitted`,
        emphasis: 'positive',
      });
    }

    const isForkedWorkRelease = Boolean(
      input.continuumBridge?.kind === 'bridged_fork' ||
        input.inheritedEnclosureAttribution?.mode === 'fork_edition'
    );

    return {
      actionType: 'publish',
      kicker: isForkedWorkRelease
        ? 'Editorial Checkpoint · Forked Work Republication'
        : 'Editorial Checkpoint · Public Aperture Release',
      title: isExternal
        ? isForkedWorkRelease
          ? 'Confirm Forked Work Republication'
          : 'Confirm External Publication'
        : 'Confirm Visibility Change',
      summary: isForkedWorkRelease
        ? 'Verify visibility, immutable source attribution, and Public Aperture redactions before republishing this Forked Work.'
        : 'Verify target visibility, disclosed references, commercial governance, and Public Aperture redactions before releasing this edition.',
      confirmLabel: isExternal
        ? isForkedWorkRelease
          ? 'Republish Forked Work'
          : 'Release Through Public Aperture'
        : 'Save Visibility',
      cancelLabel: 'Keep Editing',
      scopeToken,
      consequenceNotice: isExternal
        ? isForkedWorkRelease
          ? 'Publishes this Forked Work with visible attribution linking back to the original edition; private Pocket notes, Doll Passport conditioning portraits, Tailor directives, and provider settings remain withheld.'
          : 'Exposes only Public Aperture fields, mandatory sponsorship disclosures, and approved sources; private Pocket notes, Doll Passport conditioning portraits, Tailor directives, and provider settings remain withheld.'
        : 'Revokes or restricts external reader access for this edition.',
      facts: publishFacts,
      blockers,
      warnings,
      canProceed: blockers.length === 0,
    };
  }

  // 'subscribe'
  if (!input.accountEmailOrHandle) {
    blockers.push('Sign in with a verified account before opening Stripe Checkout.');
  }
  if (!input.checkoutReady) {
    warnings.push(
      'Online Stripe checkout is currently offline in this environment; confirming will report live readiness without charging you.'
    );
  }

  return {
    actionType: 'subscribe',
    kicker: 'Editorial Checkpoint · Financial Commitment',
    title: `Review ${input.planName}`,
    summary:
      'Confirm the exact price, billing cadence, and terms before leaving Mimi for Stripe Checkout.',
    confirmLabel: `Proceed to Checkout (${input.priceDisplay})`,
    cancelLabel: 'Cancel',
    scopeToken,
    consequenceNotice:
      'Opens Stripe Checkout for this single selected offer. Approving here does not authorize any other plan or automated charge.',
    facts: [
      {
        label: 'Selected Offer',
        value: input.planName,
      },
      {
        label: 'Exact Price',
        value: `${input.priceDisplay} · ${input.billingIntervalLabel}`,
        emphasis: 'caution',
      },
      {
        label: 'Billing Terms',
        value: input.renewalTerms,
      },
      {
        label: 'Account Binding',
        value: input.accountEmailOrHandle || 'Sign-in required before checkout',
        emphasis: input.accountEmailOrHandle ? 'positive' : 'caution',
      },
    ],
    blockers,
    warnings,
    canProceed: blockers.length === 0,
  };
}

export function getAuthorizedOperationRecords(): AuthorizedOperationRecord[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(OPERATION_LEDGER_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function recordAuthorizedOperation(params: {
  spec: EditorialCheckpointSpec;
  subjectLabel: string;
}): AuthorizedOperationRecord {
  const record: AuthorizedOperationRecord = {
    id: `op_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    scopeToken: params.spec.scopeToken,
    actionType: params.spec.actionType,
    authorizedAt: new Date().toISOString(),
    subjectLabel: params.subjectLabel,
    estimatedConsequence: params.spec.consequenceNotice,
    status: 'authorized',
  };

  if (typeof localStorage !== 'undefined') {
    try {
      const existing = getAuthorizedOperationRecords();
      const next = [record, ...existing].slice(0, 40);
      localStorage.setItem(OPERATION_LEDGER_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors in restricted frames
    }
  }

  return record;
}

export function reconcileOperationResult(
  operationId: string,
  outcome: {
    status: 'completed' | 'failed';
    actualResultSummary: string;
    actualUsageCostUsd?: number | null;
  }
): AuthorizedOperationRecord | null {
  const existing = getAuthorizedOperationRecords();
  let updatedRecord: AuthorizedOperationRecord | null = null;
  const next = existing.map((rec) => {
    if (rec.id !== operationId) return rec;
    updatedRecord = {
      ...rec,
      status: outcome.status,
      actualResultSummary: outcome.actualResultSummary,
      actualUsageCostUsd: outcome.actualUsageCostUsd ?? null,
      completedAt: new Date().toISOString(),
    };
    return updatedRecord;
  });

  if (typeof localStorage !== 'undefined' && updatedRecord) {
    try {
      localStorage.setItem(OPERATION_LEDGER_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }

  return updatedRecord;
}

/**
 * Verifies that a checkpoint authorization record applies strictly to its own
 * action type and scope token (never authorizing unrelated operations).
 */
export function isOperationAuthorizedForAction(
  record: AuthorizedOperationRecord | null | undefined,
  expectedActionType: EditorialCheckpointAction,
  expectedScopeToken: string
): boolean {
  if (!record) return false;
  return (
    record.actionType === expectedActionType &&
    record.scopeToken === expectedScopeToken
  );
}

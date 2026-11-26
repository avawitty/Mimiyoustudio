import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DOSSIER_FOLIO_CHAPTERS,
  describeDossierEpistemicSummary,
  describeTailorProofLifecycle,
  type DossierTabId,
} from '../src/utils/interiorContinuity';

const ROOT = process.cwd();

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

const VALID_DOSSIER_TABS = new Set<DossierTabId>([
  'bento',
  'audit',
  'formal',
  'atmospheric',
  'cultural',
  'symbolic',
  'dialectics',
  'boundaries',
  'provenance',
  'idiolect',
  'jsonld',
  'lexicon',
]);

test('DOSSIER_FOLIO_CHAPTERS defines the 7 Folio reading roles mapped to existing tabs', () => {
  assert.equal(DOSSIER_FOLIO_CHAPTERS.length, 7);

  const expectedRoles = [
    'Signature',
    'Aesthetic Grammar',
    'Linguistic Signature',
    'Idiomatic & Dialectical Synthesis',
    'Cultural Lineage',
    'Emergent Inferences',
    'Provenance & Versions',
  ];
  assert.deepEqual(
    DOSSIER_FOLIO_CHAPTERS.map((chapter) => chapter.role),
    expectedRoles
  );

  const coveredTabs = new Set<DossierTabId>();
  for (const chapter of DOSSIER_FOLIO_CHAPTERS) {
    assert.ok(
      VALID_DOSSIER_TABS.has(chapter.primaryTab),
      `Primary tab ${chapter.primaryTab} must exist in AestheticDossier`
    );
    assert.ok(
      chapter.relatedTabs.includes(chapter.primaryTab),
      `Chapter ${chapter.index} relatedTabs must include its primaryTab`
    );
    for (const tab of chapter.relatedTabs) {
      assert.ok(VALID_DOSSIER_TABS.has(tab), `Related tab ${tab} must be valid`);
      coveredTabs.add(tab);
    }
  }

  // Every existing AestheticDossier tab must remain reachable through the Folio outline
  assert.equal(coveredTabs.size, VALID_DOSSIER_TABS.size);
});

test('describeDossierEpistemicSummary separates device-local storage, counts, and non-publication boundary', () => {
  const guest = describeDossierEpistemicSummary({
    approvedSignals: 4,
    proposedSignals: 3,
    excludedSignals: 1,
    authoredBoundaries: 2,
    snapshotCount: 1,
    isSignedInCloudAccount: false,
  });

  assert.match(guest.storageLabel, /Guest workspace/i);
  assert.match(guest.storageLabel, /not cloud synced/i);
  assert.equal(guest.approvedSignals, 4);
  assert.equal(guest.proposedSignals, 3);
  assert.equal(guest.excludedSignals, 1);
  assert.equal(guest.authoredBoundaries, 2);
  assert.equal(guest.snapshotCount, 1);
  assert.match(guest.permissionNotice, /never grants public publication rights/i);

  const signedIn = describeDossierEpistemicSummary({
    approvedSignals: 6,
    proposedSignals: 0,
    excludedSignals: 2,
    authoredBoundaries: 3,
    snapshotCount: 2,
    isSignedInCloudAccount: true,
  });
  assert.match(signedIn.storageLabel, /Saved on this device/i);
  assert.match(signedIn.storageLabel, /Reconciled from local workspace records/i);
});

test('describeTailorProofLifecycle distinguishes draft, historical_review, anchored, and approved states', () => {
  const svgUri = 'data:image/svg+xml;charset=utf-8,%3Csvg%3E%3C/svg%3E';
  const rasterUri = 'https://example.com/plate.png';

  const draft = describeTailorProofLifecycle({
    effectiveProofState: 'draft',
    activeProofCode: null,
    loadedHistoricalProofCode: null,
    manifestationUrl: svgUri,
  });
  assert.equal(draft.stateKind, 'draft');
  assert.match(draft.badgeLabel, /Draft/i);
  assert.equal(draft.previewKind, 'illustrative_deterministic');
  assert.match(draft.previewLabel, /Illustrative preview/i);
  assert.match(draft.previewNotice, /not a prediction of an actual AI response/i);

  const historical = describeTailorProofLifecycle({
    effectiveProofState: 'draft',
    activeProofCode: null,
    loadedHistoricalProofCode: 'P/02',
    manifestationUrl: svgUri,
  });
  assert.equal(historical.stateKind, 'historical_review');
  assert.match(historical.badgeLabel, /Historical P\/02/i);
  assert.match(historical.badgeLabel, /Loaded as Draft/i);
  assert.match(historical.detailLabel, /never silently re-approved/i);
  assert.match(historical.downstreamScopeLabel, /Not active in Studio/i);

  const anchored = describeTailorProofLifecycle({
    effectiveProofState: 'anchored',
    activeProofCode: 'P/03',
    loadedHistoricalProofCode: null,
    manifestationUrl: rasterUri,
  });
  assert.equal(anchored.stateKind, 'anchored');
  assert.match(anchored.badgeLabel, /P\/03 Anchored/i);
  assert.equal(anchored.previewKind, 'generated_plate');
  assert.match(anchored.previewLabel, /Generated plate/i);

  const approved = describeTailorProofLifecycle({
    effectiveProofState: 'approved',
    activeProofCode: 'P/04',
    loadedHistoricalProofCode: null,
    manifestationUrl: rasterUri,
  });
  assert.equal(approved.stateKind, 'approved');
  assert.match(approved.badgeLabel, /P\/04 Approved/i);
  assert.match(approved.detailLabel, /invalidates this approval/i);
  assert.match(approved.downstreamScopeLabel, /not a publication grant/i);
});

test('AestheticDossier preserves Folio outline, epistemic state bar, mobile section nav, and modal accessibility', () => {
  const dossierSource = readRepoFile('src/components/AestheticDossier.tsx');
  const jsonLdModalSource = readRepoFile('src/components/DossierJsonLdModal.tsx');

  assert.ok(dossierSource.includes('data-testid="dossier-folio-status"'));
  assert.ok(dossierSource.includes('data-testid="dossier-folio-outline"'));
  assert.ok(dossierSource.includes('data-testid="dossier-mobile-section-select"'));
  assert.ok(dossierSource.includes('data-testid="dossier-section-tablist"'));
  assert.ok(dossierSource.includes('role="tablist"'));
  assert.ok(dossierSource.includes('role="dialog"'));
  assert.ok(dossierSource.includes('aria-modal="true"'));
  assert.ok(dossierSource.includes("e.key === 'Escape'") || dossierSource.includes("event.key !== 'Escape'"));
  assert.ok(dossierSource.includes('Technical Interoperability Instrument'));
  assert.ok(dossierSource.includes('Private composition directive · Not a publication grant'));

  assert.ok(jsonLdModalSource.includes("event.key === 'Escape'"));
  assert.ok(jsonLdModalSource.includes('min-h-[44px] min-w-[44px]'));
});

test('TailorChamber enforces historical rollback non-reapproval, Chamber 02 Folio labeling, and illustrative preview honesty', () => {
  const tailorSource = readRepoFile('src/components/TailorChamber.tsx');

  // Verify handleRollbackVersion never silently re-approves loaded historical proofs
  const rollbackStart = tailorSource.indexOf('const handleRollbackVersion = (ver: TasteProfileVersion) => {');
  assert.ok(rollbackStart !== -1, 'handleRollbackVersion must exist');
  const rollbackBlock = tailorSource.slice(rollbackStart, rollbackStart + 1100);
  assert.ok(
    !rollbackBlock.includes('setApprovalStatus(loadedState)'),
    'handleRollbackVersion must never silently restore approved status from historical version'
  );
  assert.ok(
    rollbackBlock.includes("setApprovalStatus('draft')"),
    'handleRollbackVersion must load historical proofs into editable draft state'
  );
  assert.ok(
    rollbackBlock.includes('approvedCalibration.current = null'),
    'handleRollbackVersion must clear approvedCalibration so Apply requires explicit re-approval'
  );

  // Verify Slice II Folio markers & existing test IDs remain intact
  assert.ok(tailorSource.includes('CHAMBER 02 · FOLIO'));
  assert.ok(tailorSource.includes('data-testid="tailor-axis-nav"'));
  assert.ok(tailorSource.includes('data-testid="tailor-persistence-bar"'));
  assert.ok(tailorSource.includes('data-testid="tailor-illustrative-preview"'));
  assert.ok(tailorSource.includes('data-testid="tailor-mobile-bar-toggle"'));
  assert.ok(tailorSource.includes('data-testid="tailor-proof-status-bar"'));
  assert.ok(tailorSource.includes('data-testid="tailor-approve-dna-btn"'));
  assert.ok(tailorSource.includes('data-testid="tailor-proof-archive"'));
  assert.ok(tailorSource.includes('aria-modal="true"'));
  assert.ok(tailorSource.includes("event.key !== 'Escape'"));
});

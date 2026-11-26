import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  describeScryFindingEvidence,
  describeTasteGraphNodeSummary,
} from '../src/utils/interiorContinuity';
import type { ResearchFinding, TasteNode } from '../src/types';

const ROOT = process.cwd();

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function makeFinding(overrides: Partial<ResearchFinding> = {}): ResearchFinding {
  return {
    id: 'find_1',
    ownerId: 'u_1',
    createdAt: 1,
    updatedAt: 1,
    schemaVersion: 1,
    source: 'ai_inferred',
    approvalState: 'proposed',
    visibility: 'private',
    query: 'Travertine :: 35mm',
    mode: 'Historical Lineage',
    title: 'Carlo Scarpa Brion Sanctuary',
    creatorOrEra: 'Carlo Scarpa, 1969–1978',
    category: 'Architecture',
    retrievedEvidence: 'Stepped concrete and travertine shadow joints.',
    modelInterpretation: 'Suggests austere rhythmic framing.',
    sourceTitle: 'Archival Reference',
    sourceUri: 'https://example.com/scarpa',
    whyItConnects: '',
    ...overrides,
  };
}

function makeTasteNode(overrides: Partial<TasteNode> = {}): TasteNode {
  return {
    id: 'node_1',
    ownerId: 'u_1',
    createdAt: 1,
    updatedAt: 1,
    schemaVersion: 1,
    source: 'ai_inferred',
    approvalState: 'proposed',
    visibility: 'private',
    nodeType: 'cultural_reference',
    label: 'Travertine Shadow Joint',
    subtitle: 'Cultural Reference',
    description: 'Architectural joint motif.',
    colorHex: '#109E6C',
    provenanceNote: 'Surfaced from Scry query.',
    weight: 6,
    ...overrides,
  };
}

test('describeScryFindingEvidence separates retrieval methods, evidence status, undocumented relationships, and similarity heuristics', () => {
  const grounded = describeScryFindingEvidence(
    makeFinding({
      grounded: true,
      whyItConnects: 'Matches your travertine architectural study.',
    }),
    'live_grounded'
  );
  assert.equal(grounded.originKind, 'external_grounded');
  assert.match(grounded.retrievalMethodLabel, /External retrieval/i);
  assert.match(grounded.evidencePanelTitle, /Grounded External Evidence/i);
  assert.equal(grounded.hasDocumentedRelationship, true);
  assert.match(grounded.relationshipExplanation, /travertine/i);
  assert.match(grounded.similarityNotice, /not verified research/i);
  assert.equal(grounded.bindActionLabel, 'Approve & Bind #Tag');

  const shadow = describeScryFindingEvidence(
    makeFinding({
      grounded: false,
      mode: 'Shadow Memory',
      sourceChamber: 'Shadow Memory',
      sourceUri: '#shadow-1',
    }),
    'shadow_memory'
  );
  assert.equal(shadow.originKind, 'shadow_memory');
  assert.match(shadow.retrievalMethodLabel, /Shadow Memory/i);
  assert.equal(shadow.hasDocumentedRelationship, false);
  assert.match(shadow.relationshipExplanation, /Relationship basis not documented/i);

  const ownArchive = describeScryFindingEvidence(
    makeFinding({
      grounded: false,
      sourceChamber: 'Pocket Cabinet',
      sourceUri: '#pocket-42',
      approvalState: 'approved',
    }),
    'own_archive'
  );
  assert.equal(ownArchive.originKind, 'own_archive');
  assert.match(ownArchive.retrievalMethodLabel, /Local archive match/i);
  assert.equal(ownArchive.approvalStateKind, 'approved');
  assert.equal(ownArchive.bindActionLabel, 'Bind #Tag');

  const fallback = describeScryFindingEvidence(
    makeFinding({
      grounded: false,
      sourceTitle: 'Deterministic Local Index',
      sourceUri: '#local',
    }),
    'local_fallback'
  );
  assert.equal(fallback.originKind, 'deterministic_fallback');
  assert.match(fallback.retrievalMethodLabel, /Deterministic classification/i);
  assert.match(fallback.evidenceStatusLabel, /Not verified research/i);

  const synthesis = describeScryFindingEvidence(
    makeFinding({
      grounded: false,
      sourceTitle: 'Model Synthesis',
      sourceUri: 'https://example.com/unverified',
    }),
    'live_model'
  );
  assert.equal(synthesis.originKind, 'generated_synthesis');
  assert.match(synthesis.retrievalMethodLabel, /Generated interpretation/i);
  assert.match(synthesis.evidencePanelTitle, /Unverified Synthesis/i);
});

test('describeTasteGraphNodeSummary keeps approved, proposed, and excluded states distinct with honest storage copy', () => {
  const proposed = describeTasteGraphNodeSummary({
    node: makeTasteNode({ approvalState: 'proposed' }),
    connectedEdgeCount: 2,
    isSignedInCloudAccount: false,
  });
  assert.equal(proposed.approvalKind, 'proposed');
  assert.equal(proposed.ledgerStatusLabel, 'Proposed');
  assert.match(proposed.downstreamEffectLabel, /never steers Studio generation/i);
  assert.match(proposed.persistenceLabel, /Guest workspace graph/i);

  const approved = describeTasteGraphNodeSummary({
    node: makeTasteNode({ approvalState: 'approved' }),
    connectedEdgeCount: 1,
    isSignedInCloudAccount: true,
  });
  assert.equal(approved.approvalKind, 'approved');
  assert.equal(approved.ledgerStatusLabel, 'Approved');
  assert.match(approved.downstreamEffectLabel, /never grants publication rights/i);
  assert.match(approved.persistenceLabel, /Saved on this device/i);

  const excluded = describeTasteGraphNodeSummary({
    node: makeTasteNode({
      approvalState: 'rejected',
      nodeType: 'rejected_characteristic',
    }),
    connectedEdgeCount: 0,
    isSignedInCloudAccount: true,
  });
  assert.equal(excluded.approvalKind, 'excluded');
  assert.equal(excluded.ledgerStatusLabel, 'Excluded');
  assert.match(excluded.downstreamEffectLabel, /Quarantined boundary/i);
});

test('ScryChamber enforces Observatory provenance badges, contextual evidence toggle, and offline archive fallback', () => {
  const scrySource = readRepoFile('src/components/ScryChamber.tsx');

  assert.ok(scrySource.includes('CHAMBER 03 · OBSERVATORY'));
  assert.ok(scrySource.includes('data-testid="scry-observatory-status"'));
  assert.ok(scrySource.includes('data-testid="scry-finding-card"'));
  assert.ok(scrySource.includes('data-testid="scry-inspect-evidence-btn"'));
  assert.ok(scrySource.includes('data-testid="scry-evidence-inspector"'));
  assert.ok(scrySource.includes('Similarity heuristic · Not verified research'));
  assert.ok(scrySource.includes('Search Own Archive'));
  assert.ok(scrySource.includes('Try Shadow Memory'));
  assert.ok(
    !scrySource.includes('Verified Evidence & Facts'),
    'ScryChamber must not label ungrounded findings as Verified Evidence & Facts'
  );
  assert.ok(
    !scrySource.includes('Verified Source Provenance'),
    'ScryChamber must not label unapproved directives as Verified Source Provenance'
  );
});

test('TasteGraphChamber enforces Observatory accessibility, non-WebGL Ledger badges, and Section 04 inspector hierarchy', () => {
  const graphSource = readRepoFile('src/components/TasteGraphChamber.tsx');
  const mioSource = readRepoFile('src/components/MioApprovalGatewayModal.tsx');

  assert.ok(graphSource.includes('CHAMBER 04 · OBSERVATORY'));
  assert.ok(graphSource.includes('data-testid="taste-graph-view-switcher"'));
  assert.ok(graphSource.includes('data-testid="taste-graph-observatory-status"'));
  assert.ok(graphSource.includes('data-testid="taste-graph-ledger"'));
  assert.ok(graphSource.includes('data-testid="taste-graph-inspector"'));
  assert.ok(graphSource.includes('data-testid="taste-graph-relationship-editor"'));
  assert.ok(graphSource.includes('aria-label="Source Node"'));
  assert.ok(graphSource.includes('aria-label="Relationship Type"'));
  assert.ok(graphSource.includes('aria-label="Target Node"'));
  assert.ok(graphSource.includes('tabIndex={0}'));
  assert.ok(graphSource.includes('role="button"'));

  // Verify Section 04 inspector hierarchy: Identity/Approval -> Relationships -> Evidence -> Actions
  const inspectorIdx = graphSource.indexOf('data-testid="taste-graph-inspector"');
  const relationshipsIdx = graphSource.indexOf('data-testid="taste-graph-relationship-editor"');
  const evidenceIdx = graphSource.indexOf('ARTIFACT PROVENANCE RECEIPT');
  const actionsIdx = graphSource.indexOf('05. Supported Actions');
  assert.ok(inspectorIdx > 0 && relationshipsIdx > inspectorIdx);
  assert.ok(evidenceIdx > relationshipsIdx, 'Relationships should precede Evidence in inspector');
  assert.ok(actionsIdx > evidenceIdx, 'Evidence should precede Supported Actions in inspector');

  // Verify MIO Gateway modal accessibility
  assert.ok(mioSource.includes("event.key === 'Escape'"));
  assert.ok(mioSource.includes('role="tablist"'));
  assert.ok(mioSource.includes('min-h-[44px] min-w-[44px]'));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  describeEditObjectFacets,
  describePocketArtifact,
  describeStudioContinuity,
  getStudioStageDescriptors,
} from '../src/utils/interiorContinuity';
import { buildEditorialCheckpoint } from '../src/utils/editorialCheckpoint';
import type { MaterialReference, PocketItem, ReferenceBinding } from '../src/types';
import type { EditObject } from '../src/utils/editIntelligenceDesk';

const ROOT = process.cwd();
const readSource = (relPath: string) =>
  fs.readFileSync(path.join(ROOT, relPath), 'utf8');

test('describePocketArtifact distinguishes personal uploads, external references, generated records, and missing media honestly', () => {
  const personalUpload: PocketItem = {
    id: 'pkt_upload_1',
    userId: 'user_slice_1',
    type: 'image',
    savedAt: 1700000000000,
    content: {
      imageUrl: 'data:image/png;base64,iVBORw0KGgo=',
      prompt: 'Raw linen cuff study in north light',
    },
  };
  const personalDesc = describePocketArtifact(personalUpload);
  assert.equal(personalDesc.provenanceCategory, 'personal');
  assert.equal(personalDesc.originLabel, 'Personal Upload');
  assert.equal(personalDesc.hasMedia, true);
  assert.match(personalDesc.mediaStatusLabel, /Device-local image data/);
  assert.match(personalDesc.permissionNotice, /does not grant publication rights/i);

  const externalRef: PocketItem = {
    id: 'pkt_ext_1',
    userId: 'user_slice_1',
    type: 'image',
    savedAt: 1700000000001,
    content: {
      imageUrl: 'https://archive.example.org/specimen.jpg',
      prompt: 'External architectural facade study',
    },
  };
  const externalDesc = describePocketArtifact(externalRef);
  assert.equal(externalDesc.provenanceCategory, 'external_reference');
  assert.equal(externalDesc.originLabel, 'External Reference');
  assert.match(externalDesc.mediaStatusLabel, /External image reference/);

  const missingMedia: PocketItem = {
    id: 'pkt_missing_1',
    userId: 'user_slice_1',
    type: 'image',
    savedAt: 1700000000002,
    content: {
      prompt: 'Lost camera roll specimen',
    },
  };
  const missingDesc = describePocketArtifact(missingMedia);
  assert.equal(missingDesc.hasMedia, false);
  assert.match(missingDesc.mediaStatusLabel, /Missing media file/i);
  assert.match(missingDesc.mediaStatusLabel, /no substitute artwork/i);

  const savedEdition: PocketItem = {
    id: 'pkt_zine_1',
    userId: 'user_slice_1',
    type: 'zine_card',
    savedAt: 1700000000003,
    content: {
      zineId: 'zine_abc',
      zineTitle: 'Nocturne in Wool',
      zineArchetype: 'VOGUE_NOIR',
    },
  };
  const zineDesc = describePocketArtifact(savedEdition);
  assert.equal(zineDesc.artifactTypeLabel, 'Editorial Edition');
  assert.equal(zineDesc.originLabel, 'The Studio');
  assert.equal(zineDesc.provenanceCategory, 'generated_interpretation');
  assert.equal(zineDesc.canReopenEdition, true);
  assert.equal(zineDesc.canCirculateEdition, true);
});

test('describeEditObjectFacets keeps identity, origin, ownership, commercial offer, verification, and permission distinct', () => {
  const ownedWithOffer: EditObject = {
    id: 'dossier_coat_01',
    kind: 'product',
    title: 'Double-Faced Melton Coat',
    sourceIds: ['wardrobe_coat_01'],
    collectionIds: ['col_wardrobe'],
    mediaIds: ['media_coat_01'],
    category: 'Outerwear',
    brandOrMaker: 'Atelier Lemaire',
    materials: '100% Virgin Wool',
    attributes: { wearCount: 18 },
    semioticTags: ['*tailored-gravity'],
    ownershipStatus: 'owned',
    evidenceIds: ['ev_1', 'ev_2'],
    evidenceRecords: [
      { id: 'ev_1', kind: 'verified_fact', claim: '18 logged wears' },
      { id: 'ev_2', kind: 'source_citation', claim: 'Label fiber composition verified' },
    ],
    commerceOfferIds: ['offer_1'],
    commerceOffers: [
      {
        id: 'offer_1',
        merchantName: 'Atelier Direct',
        merchantUrl: 'https://merchant.example.com/coat',
        price: 1280,
        currency: 'USD',
        availability: 'in_stock',
        isVerifiedUrl: true,
      },
    ],
    verificationStatus: 'verified',
    provenance: {
      uploader: 'Owner',
      collection: 'Live Wardrobe',
      captureDate: '2026-10-01',
      sourcePermissions: 'Private workspace record',
      sourceEcosystemKind: 'wardrobe',
    },
  };

  const facets = describeEditObjectFacets(ownedWithOffer);
  assert.equal(facets.canonicalId, 'dossier_coat_01');
  assert.equal(facets.originLabel, 'Wardrobe Cabinet');
  assert.equal(facets.ownershipLabel, 'Acquired · Owned');
  assert.equal(facets.hasCommercialOffer, true);
  assert.equal(facets.commercialLabel, 'Atelier Direct · $1280');
  assert.equal(facets.verificationLabel, 'Verified');
  assert.equal(facets.evidenceSummary, '2 logged evidence claims');
  assert.match(facets.permissionLabel, /does not publish/i);

  const referenceWithoutOffer: EditObject = {
    ...ownedWithOffer,
    id: 'dossier_ref_02',
    ownershipStatus: 'reference',
    commerceOffers: [],
    evidenceRecords: [],
    verificationStatus: 'unverified',
    provenance: {
      ...ownedWithOffer.provenance,
      sourceEcosystemKind: 'pocket',
    },
  };

  const refFacets = describeEditObjectFacets(referenceWithoutOffer);
  assert.equal(refFacets.originLabel, 'The Pocket');
  assert.equal(refFacets.ownershipLabel, 'Referential · Study');
  assert.equal(refFacets.hasCommercialOffer, false);
  assert.equal(refFacets.commercialLabel, 'No outbound merchant link');
  assert.equal(refFacets.verificationLabel, 'Unverified');
  assert.equal(refFacets.evidenceSummary, 'No logged evidence claims');
});

test('describeStudioContinuity and getStudioStageDescriptors expose truthful cross-chamber lineage and stages', () => {
  const pocketBinding: ReferenceBinding = {
    id: 'bind_pocket_1',
    sourceType: 'specimen',
    sourceObjectId: 'pkt_upload_1',
    objectName: 'Linen Cuff Study',
    roles: ['aesthetic', 'citation'],
    scope: 'zine',
    influenceStrength: 0.7,
    userInstruction: 'Material lighting reference',
    pocketSource: {
      ownerId: 'user_slice_1',
      savedAt: 1700000000000,
      contentDigest: 'sha256_demo',
    },
  };
  const editRef: MaterialReference = {
    referenceId: 'ref_edit_1',
    sourceType: 'edit',
    sourceId: 'edit_autumn_01',
    sourceVersion: 3,
    displayLabel: 'Autumn Monochrome Monograph',
    intent: 'thesis',
    fidelity: 'interpretive',
    includeImages: true,
    includeMetadata: true,
    includeCommentary: false,
    publicationPermission: false,
  };

  const entries = describeStudioContinuity({
    referenceBindings: [pocketBinding],
    materialReferences: [editRef],
    missingMaterialReasons: [
      { sourceId: 'wardrobe_deleted_9', reason: 'Canonical Wardrobe record was removed' },
    ],
    rawModeActive: false,
  });

  assert.equal(entries.length, 3);
  assert.equal(entries[0].originChamber, 'The Pocket');
  assert.equal(entries[0].canonicalId, 'pkt_upload_1');
  assert.match(entries[0].operationLabel, /aesthetic, citation/);
  assert.match(entries[0].permissionLabel, /Not a publication grant/);

  assert.equal(entries[1].originChamber, 'The Edit');
  assert.equal(entries[1].canonicalId, 'edit_autumn_01');
  assert.equal(entries[1].versionLabel, 'v3');
  assert.match(entries[1].permissionLabel, /Not a publication grant/);

  assert.equal(entries[2].missing, true);
  assert.equal(entries[2].canonicalId, 'wardrobe_deleted_9');

  const rawEntries = describeStudioContinuity({
    referenceBindings: [pocketBinding],
    materialReferences: [],
    rawModeActive: true,
  });
  assert.equal(rawEntries[0].operationLabel, 'Paused (Raw Mode)');

  const stagesCheckpoint = getStudioStageDescriptors({
    hasInputOrMedia: true,
    isCheckpointOpen: true,
    isThinking: false,
  });
  assert.deepEqual(
    stagesCheckpoint.map((s) => `${s.index}:${s.status}`),
    ['01:ready', '02:active', '03:upcoming']
  );

  const stagesProof = getStudioStageDescriptors({
    hasInputOrMedia: true,
    isCheckpointOpen: false,
    isThinking: true,
  });
  assert.deepEqual(
    stagesProof.map((s) => `${s.index}:${s.status}`),
    ['01:ready', '02:ready', '03:active']
  );
});

test('buildEditorialCheckpoint makes Studio Stage 02 release scope and reference permissions explicit', () => {
  const checkpoint = buildEditorialCheckpoint({
    actionType: 'generate',
    premise: 'Study in charcoal worsted wool',
    effortMode: 'Standard',
    outputType: 'Editorial Zine',
    activeProofCode: 'P-01',
    activeProofLabel: 'P-01 · Charcoal Editorial',
    useSearchGrounding: false,
    boundReferencesCount: 2,
    fundingModeLabel: 'Workspace Allowance',
    estimatedAllowanceLabel: 'Standard credit tier',
  });

  assert.match(checkpoint.kicker, /Stage 02 · Editorial Checkpoint/);
  assert.equal(checkpoint.confirmLabel, 'Compose & Lift Edition');
  assert.equal(checkpoint.cancelLabel, 'Return to Worktable');
  assert.ok(
    checkpoint.facts.some(
      (f) =>
        f.label === 'Bound References & Permissions' &&
        /not a publication grant/i.test(f.value)
    )
  );
});

test('Vertical Slice I components satisfy truthfulness, accessibility, and non-fabrication source contracts', () => {
  const pocketSrc = readSource('src/components/Pocket.tsx');
  assert.doesNotMatch(pocketSrc, /\bwindow\.alert\(/);
  assert.doesNotMatch(pocketSrc, /\bwindow\.confirm\(/);
  assert.doesNotMatch(pocketSrc, /createEditorialSvgDataUri/);
  assert.match(pocketSrc, /data-testid="pocket-artifact-inspector"/);
  assert.match(pocketSrc, /data-testid="pocket-empty-state"/);

  const studioSrc = readSource('src/components/InputStudio.tsx');
  assert.match(studioSrc, /data-testid="studio-operational-sequence"/);
  assert.match(studioSrc, /data-testid="studio-continuity-ledger"/);
  assert.match(studioSrc, /data-testid="studio-mobile-desk-summary"/);
  assert.match(studioSrc, /data-testid="studio-quick-access-strip"/);
  assert.match(studioSrc, /data-testid="studio-generate-submit-btn"/);

  const editSrc = readSource('src/components/TheEditChamber.tsx');
  assert.match(editSrc, /data-testid="edit-persistence-bar"/);
  assert.match(editSrc, /data-testid="edit-stage-tablist"/);
  assert.match(editSrc, /data-testid="edit-active-dossiers"/);
  assert.match(editSrc, /data-testid="edit-circulation-gate"/);
  assert.doesNotMatch(editSrc, /Embed Code Generator/);
  assert.doesNotMatch(editSrc, /Generate responsive iframe embeds/);

  const embedSrc = readSource('src/components/EmbedPreviewModal.tsx');
  assert.match(embedSrc, /LOCAL PREVIEW ONLY · HOSTED EMBED UNAVAILABLE/);
  assert.match(embedSrc, /aria-modal="true"/);

  const archiveSrc = readSource('src/components/ArchiveView.tsx');
  assert.match(archiveSrc, /data-testid="atelier-top-icon-bar"/);
  assert.match(archiveSrc, /aria-current=/);
});

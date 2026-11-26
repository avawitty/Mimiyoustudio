import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  describeWardrobeObjectDimensions,
  describeIdentityVaultCustody,
  describeProsceniumExhibitionScope,
  describeColophonCapability,
} from '../src/utils/interiorContinuity.ts';
import { CHAMBER_ARCHITECTURE } from '../src/data/chamberArchitecture.ts';

function readSource(relPath: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8');
}

test('describeWardrobeObjectDimensions separates ownership, origin, demo status, wear, version, and permissions', () => {
  const acquiredPersonal = describeWardrobeObjectDimensions({
    status: 'owned',
    isDemoRecord: false,
    wearCount: 1,
    version: 3,
    publicationAuthorized: false,
    visibility: 'private',
    provenance: 'Acquired in Antwerp archival showroom',
  });

  assert.equal(acquiredPersonal.ownershipLabel, 'Acquired');
  assert.equal(acquiredPersonal.originLabel, 'Documented Personal / Maker Archive');
  assert.equal(acquiredPersonal.isDemonstrationRecord, false);
  assert.equal(acquiredPersonal.demonstrationNotice, null);
  assert.equal(acquiredPersonal.wearSummaryLabel, '1 logged wear');
  assert.equal(acquiredPersonal.canonicalVersionLabel, 'Canonical v3');
  assert.match(acquiredPersonal.permissionLabel, /Private archive record/i);

  const prospectiveExternal = describeWardrobeObjectDimensions({
    status: 'considering',
    isDemoRecord: false,
    wearCount: 0,
    version: 1,
    publicationAuthorized: true,
    visibility: 'public',
    sourceUrl: 'https://example.com/garment',
  });

  assert.equal(prospectiveExternal.ownershipLabel, 'Prospective');
  assert.equal(prospectiveExternal.originLabel, 'External Reference / Linked Origin');
  assert.equal(prospectiveExternal.wearSummaryLabel, '0 logged wears');
  assert.match(prospectiveExternal.permissionLabel, /Publication authorized/i);

  const demoReference = describeWardrobeObjectDimensions({
    status: 'borrowed',
    isDemoRecord: true,
    wearCount: 4,
    version: 2,
    publicationAuthorized: false,
  });

  assert.equal(demoReference.ownershipLabel, 'Referential');
  assert.equal(demoReference.originLabel, 'Demonstrative Specimen · Non-Evidence');
  assert.equal(demoReference.isDemonstrationRecord, true);
  assert.ok(demoReference.demonstrationNotice);
  assert.match(demoReference.demonstrationNotice, /Demonstration record/i);

  const conceptual = describeWardrobeObjectDimensions({
    status: 'archived',
    scope: 'editorial_project',
  });
  assert.equal(conceptual.ownershipLabel, 'Conceptual');
  assert.equal(conceptual.originLabel, 'Personal Archive Record');
  assert.equal(conceptual.canonicalVersionLabel, 'Canonical v1');
});

test('describeIdentityVaultCustody distinguishes guest local storage, confirmed sync, failed sync, and public/private boundaries', () => {
  const guest = describeIdentityVaultCustody({
    isSignedInCloudAccount: false,
    syncStatus: 'local',
  });
  assert.equal(guest.accountModeLabel, 'Guest Device Session');
  assert.match(guest.storageHeadline, /Device-local preservation only/i);
  assert.match(guest.publicFieldsSummary, /@handle/);
  assert.match(guest.privateFieldsSummary, /Mimi Keys/i);

  const synced = describeIdentityVaultCustody({
    isSignedInCloudAccount: true,
    syncStatus: 'synced',
  });
  assert.equal(synced.accountModeLabel, 'Signed-In Cloud Account');
  assert.match(synced.storageHeadline, /Account-confirmed profile sync active/i);
  assert.match(synced.syncScopeExplanation, /Data & Portability/i);

  const failed = describeIdentityVaultCustody({
    isSignedInCloudAccount: true,
    syncStatus: 'failed',
  });
  assert.match(failed.storageHeadline, /Saved on this device/i);
  assert.match(failed.storageHeadline, /Cloud confirmation failed/i);

  const pending = describeIdentityVaultCustody({
    isSignedInCloudAccount: true,
    syncStatus: 'local',
  });
  assert.match(pending.storageHeadline, /Awaiting cloud confirmation/i);
});

test('describeProsceniumExhibitionScope articulates hierarchy, evidence separation, and access boundaries across tabs', () => {
  const fieldGuide = describeProsceniumExhibitionScope('field-guide');
  assert.match(fieldGuide.hierarchyLabel, /Curated Institutional Collection/i);
  assert.match(fieldGuide.accessBoundary, /Private workspace drafts/i);

  const stage = describeProsceniumExhibitionScope('stage');
  assert.match(stage.hierarchyLabel, /Exhibition Lead → Curatorial Narrative → Selected Works/);
  assert.match(stage.evidenceBoundary, /Seasonal Intelligence separates/i);
  assert.match(stage.accessBoundary, /authorized public works only/i);

  const circulation = describeProsceniumExhibitionScope('circulation');
  assert.match(circulation.hierarchyLabel, /Authorized Circulation/i);
  assert.match(circulation.evidenceBoundary, /server-validated publication controls/i);
  assert.match(circulation.accessBoundary, /blocked audience-sharing/i);
});

test('describeColophonCapability maps all 14 canonical chambers with honest capability tags and boundary notes', () => {
  const chamberIds = Object.keys(CHAMBER_ARCHITECTURE);
  assert.equal(chamberIds.length, 14);

  for (const id of chamberIds) {
    const desc = describeColophonCapability(id);
    assert.equal(desc.chamberId, id);
    assert.ok(desc.tags.length >= 1, `Expected at least one capability tag for ${id}`);
    assert.ok(desc.auditedNote.length > 20, `Expected non-empty audited note for ${id}`);
  }

  const colophon = describeColophonCapability('colophon');
  assert.deepEqual(colophon.tags, ['Available locally']);

  const wardrobe = describeColophonCapability('wardrobe');
  assert.deepEqual(wardrobe.tags, ['Available locally']);

  const archive = describeColophonCapability('archive');
  assert.deepEqual(archive.tags, ['Available locally']);

  const edit = describeColophonCapability('the_edit');
  assert.ok(edit.tags.includes('Available locally'));
  assert.ok(edit.tags.includes('Unavailable pending implementation'));
  assert.match(edit.auditedNote, /direct hosted Edit publication/i);

  const salon = describeColophonCapability('salon');
  assert.ok(salon.tags.includes('Provider-dependent'));
  assert.ok(salon.tags.includes('Unavailable pending implementation'));
  assert.match(salon.auditedNote, /session-only/i);

  const proscenium = describeColophonCapability('clique');
  assert.ok(proscenium.tags.includes('Network-dependent'));

  const identity = describeColophonCapability('profile');
  assert.ok(identity.tags.includes('Network-dependent'));
});

test('WardrobeChamber source contract enforces Chamber 11 Cabinet framing, object dimensions, accessible buttons, and collection return', () => {
  const src = readSource('src/components/WardrobeChamber.tsx');
  assert.ok(src.includes('CHAMBER 11 · CABINET'));
  assert.ok(!src.includes('Chamber Audit & Visual Defaults'));
  assert.ok(src.includes('id="wardrobe-collection-surface"'));
  assert.ok(src.includes('Back to Collection'));
  assert.ok(src.includes('data-testid="wardrobe-object-dimensions"'));
  assert.ok(src.includes('describeWardrobeObjectDimensions'));
  assert.ok(src.includes('role="tablist"'));
  assert.ok(src.includes('role="tab"'));
  assert.ok(src.includes('aria-selected='));
  assert.ok(src.includes('aria-pressed='));
});

test('UserProfileView source contract enforces Chamber 12 Identity Vault framing, custody ledger, export discoverability, and AccountAccessPanel', () => {
  const src = readSource('src/components/UserProfileView.tsx');
  assert.ok(src.includes('CHAMBER 12 · INTERIOR · IDENTITY VAULT'));
  assert.ok(src.includes('Account Sync Confirmed'));
  assert.ok(src.includes('Archive Export &amp; Keys'));
  assert.ok(src.includes('data-testid="identity-vault-custody-ledger"'));
  assert.ok(src.includes('describeIdentityVaultCustody'));
  assert.ok(src.includes('<AccountAccessPanel'));
  assert.ok(src.includes('role="tablist"'));
  assert.ok(src.includes('role="tab"'));
  assert.ok(src.includes('aria-selected='));
});

test('ProsceniumView source contract enforces Chamber 09 Institution framing, exhibition scope banner, and accessible tabs/filters', () => {
  const src = readSource('src/components/ProsceniumView.tsx');
  assert.ok(src.includes('CHAMBER 09 · INSTITUTION · THE PROSCENIUM'));
  assert.ok(src.includes('data-testid="proscenium-scope-banner"'));
  assert.ok(src.includes('describeProsceniumExhibitionScope'));
  assert.ok(src.includes('role="tablist"'));
  assert.ok(src.includes('role="tab"'));
  assert.ok(src.includes('aria-selected='));
  assert.ok(src.includes('aria-pressed='));
});

test('ColophonChamber source contract enforces Chamber 13 Institution framing, per-chamber audited capability tags, and readiness disclaimer', () => {
  const src = readSource('src/components/ColophonChamber.tsx');
  assert.ok(src.includes('CHAMBER 13 · INSTITUTION'));
  assert.ok(src.includes('colophon-capability-'));
  assert.ok(src.includes('describeColophonCapability'));
  assert.ok(src.includes('static descriptions are not proof of live backend readiness'));
  assert.ok(src.includes('<ChamberInstruments'));
});

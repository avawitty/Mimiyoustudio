import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import express from 'express';
import { createSharedMemoryDistributedAiUsageBackend } from '../src/services/distributedAiUsageStore';
import {
  allocateIntegerMinorUnits,
  buildPublicCertificateSvg,
  buildPublicEditionJsonLd,
  createMimiMintService,
  CURRENT_MINT_TERMS_VERSION,
  scanComponentDependenciesAndSanitize,
} from '../src/services/mimiMintService';
import { registerMimiMintPilotRoutes } from '../src/server/mintPilotRoutes';

function makeFreshHarness(nowIso = '2026-12-15T12:00:00.000Z') {
  const backend = createSharedMemoryDistributedAiUsageBackend();
  const service = createMimiMintService({
    backend,
    signingSecret: 'test-only-signing-secret-do-not-use-in-prod',
    defaultOrigin: 'https://mimi.you',
    nowFn: () => new Date(nowIso),
    flags: {
      pilotEnabled: true,
      livePayoutsEnabled: false,
      poolFundingShareBps: 2000,
      defaultDirectSplitCreatorBps: 7000,
    },
  });
  return { backend, service };
}

test('Scenario 1 — Publish and discover: free issuance, $0 opening earnings, Studio deep-link, and zero private leakage', async () => {
  const { service } = makeFreshHarness();
  const { edition, publicView } = await service.ensureOrchidCameoPilotFixture();

  // Issuance is free with zero opening earnings
  assert.equal(edition.editionLabel, 'Orchid Cameo No. 001');
  assert.equal(edition.slug, 'orchid-cameo-001');
  assert.equal(edition.activeComponentId, 'oval-frame');
  assert.equal(edition.activeComponentRevision, 'v2');
  assert.equal(edition.issuancePriceMinor, 0);
  assert.equal(edition.openingEarningsMinor, 0);
  assert.equal(service.flags.livePayoutsEnabled, false);
  assert.equal(publicView.useInStudioPath.includes('mintEdition='), true);
  assert.equal(publicView.useInStudioPath.includes('componentRev=v2'), true);

  // Verify JSON-LD export, Certificate SVG, and public allowlist view omit all private data
  const jsonLd = buildPublicEditionJsonLd(publicView, 'https://mimi.you');
  const certSvg = buildPublicCertificateSvg(publicView, 'https://mimi.you');
  const serializedPublic = JSON.stringify({ publicView, jsonLd, certSvg });

  const forbiddenPrivateSubstrings = [
    'private://doll-passport/orchid-001/private-portrait.png',
    'private://doll-passport/orchid-001/master-layered.psd',
    'doll_passport_orchid_001',
    'Prefers warm alabaster paper grounds',
    'private taste fixture',
    'creator_orchid_studio',
    'earnedMinor',
    'payoutMinor',
    'bankPayout',
    'buyerEmail',
  ];
  for (const secret of forbiddenPrivateSubstrings) {
    assert.equal(
      serializedPublic.includes(secret),
      false,
      `Public surface leaked forbidden private substring: "${secret}"`
    );
  }

  // Opening creator statement has $0.00 opening earnings
  const openingStatement = await service.getCreatorStatement('creator_orchid_studio');
  assert.equal(openingStatement.totals.earnedMinor, 0);
  assert.equal(openingStatement.totals.availableMinor, 0);
  assert.equal(openingStatement.totals.transferredMinor, 0);
  assert.equal(openingStatement.totals.bankPayoutConfirmedMinor, 0);
  assert.equal(openingStatement.livePayoutsEnabled, false);

  // Cache invalidates immediately on grant scope update
  const cachedBefore = await service.getPublicEdition('orchid-cameo-001');
  assert.equal(cachedBefore?.subscriberIncluded, true);
  await service.updateOrRevokeGrantScope({
    editionId: edition.editionId,
    creatorUid: 'creator_orchid_studio',
    scope: 'subscriberComposition',
    enabled: false,
    reason: 'Temporary creator hold',
  });
  const afterRevoke = await service.getPublicEdition('orchid-cameo-001');
  assert.equal(afterRevoke?.subscriberIncluded, false);
});

test('Scenario 2 — Subscribe and export: dedup per edition/revision, format switches & retries = 0, self-use excluded, second edition qualifies', async () => {
  const { service } = makeFreshHarness('2026-12-10T10:00:00.000Z');
  const { edition: orchid } = await service.ensureOrchidCameoPilotFixture();

  // Issue a second distinct edition by another creator
  const second = await service.proposeMintEdition({
    creatorUid: 'creator_atelier_b',
    creatorHandle: 'atelier_b',
    creatorDisplayName: 'Atelier B',
    editionId: 'ed_botanical-border-002',
    slug: 'botanical-border-002',
    editionLabel: 'Botanical Border 002',
    title: 'Botanical Border 002',
    description: 'Clean hairline vector border.',
    tags: ['border'],
    componentId: 'hairline-border',
    componentRevision: 'v1',
    componentLabel: 'Hairline border',
    componentType: 'border',
    assetKind: 'specimen_component',
    svgMarkup:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="4" y="4" width="92" height="92" fill="none" stroke="#111"/></svg>',
    contributors: [
      {
        contributorId: 'creator_atelier_b',
        displayName: 'Atelier B',
        handle: 'atelier_b',
        role: 'Creator',
        shareBps: 10000,
      },
    ],
    authorityEvidence: {
      rightsHolderId: 'creator_atelier_b',
      rightsHolderName: 'Atelier B',
      authorityKind: 'original_creator',
      subjectReleaseDocumented: false,
      photographerReleaseDocumented: false,
      attestedAtIso: '2026-12-10T10:00:00.000Z',
    },
    requestedScopes: { publicPreview: true, subscriberComposition: true },
    approvedProviders: ['mimi-foundry-renderer'],
    acceptedTermsVersion: CURRENT_MINT_TERMS_VERSION,
    privateSource: {
      sourceKind: 'upload',
      sourceRecordId: 'upload_b_002',
      ownerUid: 'creator_atelier_b',
    },
  });
  assert.equal(second.status, 'issued');

  // Discovery views/clicks/abandoned selections earn $0
  await service.recordDiscoveryEvent({ editionId: orchid.editionId, eventKind: 'embed_view' });
  await service.recordDiscoveryEvent({ editionId: orchid.editionId, eventKind: 'embed_click' });
  await service.recordDiscoveryEvent({ editionId: orchid.editionId, eventKind: 'selection_abandoned' });

  // Subscriber places Orchid frame TWICE in one Foundry plate revision -> 1 qualifying unit
  const firstExport = await service.recordFoundryExportReceipt({
    workspaceId: 'ws_sub_01',
    designId: 'design_plate_01',
    materialRevisionId: 'rev_1',
    exporterUid: 'subscriber_01',
    exporterPlanTier: 'atelier',
    exportFormat: 'png',
    manifestItems: [
      {
        editionId: orchid.editionId,
        componentId: 'oval-frame',
        componentRevision: 'v2',
        placementCount: 2,
        approvedByteDigest: orchid.components[0].approvedByteDigest,
      },
      {
        editionId: orchid.editionId,
        componentId: 'oval-frame',
        componentRevision: 'v2',
        placementCount: 1,
        approvedByteDigest: orchid.components[0].approvedByteDigest,
      },
    ],
  });
  assert.equal(firstExport.receipts.length, 1);
  assert.equal(firstExport.receipts[0].qualifyingUnits, 1);
  assert.equal(firstExport.receipts[0].placementCountOnExport, 3);

  // Format changes (png -> webp -> svg) and retry add ZERO new units
  const webpRetry = await service.recordFoundryExportReceipt({
    workspaceId: 'ws_sub_01',
    designId: 'design_plate_01',
    materialRevisionId: 'rev_1',
    exporterUid: 'subscriber_01',
    exporterPlanTier: 'atelier',
    exportFormat: 'webp',
    manifestItems: [
      {
        editionId: orchid.editionId,
        componentId: 'oval-frame',
        componentRevision: 'v2',
        placementCount: 1,
        approvedByteDigest: orchid.components[0].approvedByteDigest,
      },
    ],
  });
  assert.equal(webpRetry.receipts[0].qualifyingUnits, 1);
  assert.equal(webpRetry.receipts[0].duplicateCountIgnored, 1);

  const svgRetry = await service.recordFoundryExportReceipt({
    workspaceId: 'ws_sub_01',
    designId: 'design_plate_01',
    materialRevisionId: 'rev_1',
    exporterUid: 'subscriber_01',
    exporterPlanTier: 'atelier',
    exportFormat: 'svg',
    manifestItems: [
      {
        editionId: orchid.editionId,
        componentId: 'oval-frame',
        componentRevision: 'v2',
        placementCount: 1,
        approvedByteDigest: orchid.components[0].approvedByteDigest,
      },
    ],
  });
  assert.equal(svgRetry.receipts[0].duplicateCountIgnored, 2);

  // Second distinct eligible edition in the same export earns its own 1 unit
  const multiEditionExport = await service.recordFoundryExportReceipt({
    workspaceId: 'ws_sub_01',
    designId: 'design_plate_01',
    materialRevisionId: 'rev_1',
    exporterUid: 'subscriber_01',
    exporterPlanTier: 'atelier',
    exportFormat: 'png',
    manifestItems: [
      {
        editionId: orchid.editionId,
        componentId: 'oval-frame',
        componentRevision: 'v2',
        placementCount: 1,
        approvedByteDigest: orchid.components[0].approvedByteDigest,
      },
      {
        editionId: 'ed_botanical-border-002',
        componentId: 'hairline-border',
        componentRevision: 'v1',
        placementCount: 1,
        approvedByteDigest: second.edition!.components[0].approvedByteDigest,
      },
    ],
  });
  const secondRcpt = multiEditionExport.receipts.find((r) => r.editionId === 'ed_botanical-border-002');
  assert.equal(secondRcpt?.qualifyingUnits, 1);

  // Creator self-use is excluded (0 qualifying units)
  const selfUse = await service.recordFoundryExportReceipt({
    workspaceId: 'ws_creator',
    designId: 'design_self',
    materialRevisionId: 'rev_1',
    exporterUid: 'creator_orchid_studio',
    exporterPlanTier: 'atelier',
    exportFormat: 'png',
    manifestItems: [
      {
        editionId: orchid.editionId,
        componentId: 'oval-frame',
        componentRevision: 'v2',
        placementCount: 1,
        approvedByteDigest: orchid.components[0].approvedByteDigest,
      },
    ],
  });
  assert.equal(selfUse.receipts[0].fundingRoute, 'excluded_self_use');
  assert.equal(selfUse.receipts[0].qualifyingUnits, 0);

  // Ineligible free tier is excluded
  const freeTier = await service.recordFoundryExportReceipt({
    workspaceId: 'ws_free',
    designId: 'design_free',
    materialRevisionId: 'rev_1',
    exporterUid: 'free_user_01',
    exporterPlanTier: 'free',
    exportFormat: 'png',
    manifestItems: [
      {
        editionId: orchid.editionId,
        componentId: 'oval-frame',
        componentRevision: 'v2',
        placementCount: 1,
        approvedByteDigest: orchid.components[0].approvedByteDigest,
      },
    ],
  });
  assert.equal(freeTier.receipts[0].fundingRoute, 'excluded_ineligible');
  assert.equal(freeTier.receipts[0].qualifyingUnits, 0);

  const statement = await service.getCreatorStatement('creator_orchid_studio');
  assert.equal(statement.discoverySummary.embedViews, 1);
  assert.equal(statement.discoverySummary.embedClicks, 1);
  assert.equal(statement.discoverySummary.abandonedSelections, 1);
  assert.equal(statement.totals.earnedMinor, 0);
});

test('Scenario 3 — Close the pool: $300 / 1,000 units with 40 for Orchid = exactly $12.00; concurrent closes, deterministic rounding, carry-forward, and linked adjustment', async () => {
  const { service } = makeFreshHarness('2026-12-20T00:00:00.000Z');
  const { edition: orchid } = await service.ensureOrchidCameoPilotFixture();

  // Issue a second edition to hold the remaining 960 qualifying units
  const other = await service.proposeMintEdition({
    creatorUid: 'creator_other_pool',
    creatorHandle: 'other_pool',
    creatorDisplayName: 'Other Pool Studio',
    editionId: 'ed_other-pool-960',
    slug: 'other-pool-960',
    editionLabel: 'Other Pool Plate',
    title: 'Other Pool Plate',
    description: 'Clean frame for pool test.',
    tags: ['frame'],
    componentId: 'rect-frame',
    componentRevision: 'v1',
    componentLabel: 'Rect frame',
    componentType: 'frame',
    assetKind: 'specimen_component',
    svgMarkup:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" fill="none" stroke="#111"/></svg>',
    contributors: [
      {
        contributorId: 'creator_other_pool',
        displayName: 'Other Pool Studio',
        handle: 'other_pool',
        role: 'Creator',
        shareBps: 10000,
      },
    ],
    authorityEvidence: {
      rightsHolderId: 'creator_other_pool',
      rightsHolderName: 'Other Pool Studio',
      authorityKind: 'original_creator',
      subjectReleaseDocumented: false,
      photographerReleaseDocumented: false,
      attestedAtIso: '2026-12-20T00:00:00.000Z',
    },
    requestedScopes: { publicPreview: true, subscriberComposition: true },
    approvedProviders: ['mimi-foundry-renderer'],
    acceptedTermsVersion: CURRENT_MINT_TERMS_VERSION,
    privateSource: {
      sourceKind: 'upload',
      sourceRecordId: 'upload_other_960',
      ownerUid: 'creator_other_pool',
    },
  });
  assert.equal(other.status, 'issued');

  // Record 40 unique revisions for Orchid and 960 unique revisions for Other = 1,000 total units
  for (let i = 1; i <= 40; i++) {
    await service.recordFoundryExportReceipt({
      workspaceId: `ws_sub_${i}`,
      designId: `design_orchid_${i}`,
      materialRevisionId: `rev_${i}`,
      exporterUid: `subscriber_${i}`,
      exporterPlanTier: 'atelier',
      exportFormat: 'png',
      recordedAtIso: '2026-12-10T12:00:00.000Z',
      manifestItems: [
        {
          editionId: orchid.editionId,
          componentId: 'oval-frame',
          componentRevision: 'v2',
          placementCount: 1,
          approvedByteDigest: orchid.components[0].approvedByteDigest,
        },
      ],
    });
  }
  for (let i = 1; i <= 960; i++) {
    await service.recordFoundryExportReceipt({
      workspaceId: `ws_pool_other_${i}`,
      designId: `design_other_${i}`,
      materialRevisionId: `rev_${i}`,
      exporterUid: `subscriber_other_${i}`,
      exporterPlanTier: 'atelier',
      exportFormat: 'png',
      recordedAtIso: '2026-12-10T12:00:00.000Z',
      manifestItems: [
        {
          editionId: 'ed_other-pool-960',
          componentId: 'rect-frame',
          componentRevision: 'v1',
          placementCount: 1,
          approvedByteDigest: other.edition!.components[0].approvedByteDigest,
        },
      ],
    });
  }

  // Configure $300.00 (30000 minor units) December 2026 pool
  await service.configureMonthlyPool({
    periodKey: '2026-12',
    fundedMinor: 30000,
    fundingSourceLabel: 'December 2026 Eligible Subscription Pool (Sandbox)',
  });

  // Fire 5 CONCURRENT close calls -> exactly one closes, rest return alreadyClosed: true
  const closeResults = await Promise.all([
    service.closeMonthlyPoolPeriod({ periodKey: '2026-12' }),
    service.closeMonthlyPoolPeriod({ periodKey: '2026-12' }),
    service.closeMonthlyPoolPeriod({ periodKey: '2026-12' }),
    service.closeMonthlyPoolPeriod({ periodKey: '2026-12' }),
    service.closeMonthlyPoolPeriod({ periodKey: '2026-12' }),
  ]);

  const winners = closeResults.filter((r) => !r.alreadyClosed);
  assert.equal(winners.length, 1);
  assert.equal(winners[0].pool.totalEligibleUnits, 1000);
  const orchidRow = winners[0].pool.allocations.find((a) => a.editionId === orchid.editionId);
  assert.equal(orchidRow?.editionUnits, 40);
  assert.equal(orchidRow?.contributorEarnedMinor, 1200); // Exactly $12.00

  const otherRow = winners[0].pool.allocations.find((a) => a.editionId === 'ed_other-pool-960');
  assert.equal(otherRow?.contributorEarnedMinor, 28800); // Exactly $288.00

  // Verify creator statement reconciles to $12.00
  const orchidStatement = await service.getCreatorStatement('creator_orchid_studio');
  assert.equal(orchidStatement.totals.earnedMinor, 1200);
  assert.equal(orchidStatement.totals.availableMinor, 1200);

  // Record a linked post-close adjustment (+$1.50) without mutating frozen close snapshot
  const adj = await service.recordPoolAdjustment({
    periodKey: '2026-12',
    editionId: orchid.editionId,
    contributorId: 'creator_orchid_studio',
    deltaMinor: 150,
    reason: 'Late-arriving December verification receipt',
  });
  assert.equal(adj.deltaMinor, 150);
  const adjustedStatement = await service.getCreatorStatement('creator_orchid_studio');
  assert.equal(adjustedStatement.totals.adjustedMinor, 150);
  assert.equal(adjustedStatement.totals.combinedNetMinor, 1350);

  // Empty period carries funded balance forward EXACTLY ONCE
  await service.configureMonthlyPool({
    periodKey: '2027-01',
    fundedMinor: 5000,
    fundingSourceLabel: 'Empty January 2027 Pool',
  });
  const [emptyCloseA, emptyCloseB] = await Promise.all([
    service.closeMonthlyPoolPeriod({ periodKey: '2027-01' }),
    service.closeMonthlyPoolPeriod({ periodKey: '2027-01' }),
  ]);
  assert.equal([emptyCloseA, emptyCloseB].filter((r) => !r.alreadyClosed).length, 1);
  const allPools = await service.listAllPools();
  const febPool = allPools.find((p) => p.periodKey === '2027-02');
  assert.equal(febPool?.carriedForwardInMinor, 5000);
  assert.equal(febPool?.effectiveFundedMinor, 5000);

  // Deterministic largest-remainder rounding with tied IDs
  const rounded = allocateIntegerMinorUnits(100, [
    { id: 'c', weight: 1 },
    { id: 'a', weight: 1 },
    { id: 'b', weight: 1 },
  ]);
  assert.equal(rounded.get('a'), 34); // Lexicographical tie-break awards remainder to 'a'
  assert.equal(rounded.get('b'), 33);
  assert.equal(rounded.get('c'), 33);
  assert.equal((rounded.get('a') || 0) + (rounded.get('b') || 0) + (rounded.get('c') || 0), 100);
});

test('Scenario 4 — Buy a limited license: $10 (70/30 split -> $7 creator / $3 Mimi), 0 pool units for paid use, route isolation, idempotent webhooks, refund & transfer states', async () => {
  const { service } = makeFreshHarness('2026-12-15T12:00:00.000Z');
  const { edition: orchid } = await service.ensureOrchidCameoPilotFixture();

  // Issue a second eligible edition to verify route exclusivity doesn't poison other editions
  const companion = await service.proposeMintEdition({
    creatorUid: 'creator_companion',
    creatorHandle: 'companion',
    creatorDisplayName: 'Companion Studio',
    editionId: 'ed_companion-motif-003',
    slug: 'companion-motif-003',
    editionLabel: 'Companion Motif 003',
    title: 'Companion Motif 003',
    description: 'Vector motif for multi-edition export test.',
    tags: ['motif'],
    componentId: 'corner-motif',
    componentRevision: 'v1',
    componentLabel: 'Corner motif',
    componentType: 'motif',
    assetKind: 'specimen_component',
    svgMarkup:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><circle cx="40" cy="40" r="24" fill="none" stroke="#111"/></svg>',
    contributors: [
      {
        contributorId: 'creator_companion',
        displayName: 'Companion Studio',
        handle: 'companion',
        role: 'Creator',
        shareBps: 10000,
      },
    ],
    authorityEvidence: {
      rightsHolderId: 'creator_companion',
      rightsHolderName: 'Companion Studio',
      authorityKind: 'original_creator',
      subjectReleaseDocumented: false,
      photographerReleaseDocumented: false,
      attestedAtIso: '2026-12-15T12:00:00.000Z',
    },
    requestedScopes: { publicPreview: true, subscriberComposition: true },
    approvedProviders: ['mimi-foundry-renderer'],
    acceptedTermsVersion: CURRENT_MINT_TERMS_VERSION,
    privateSource: {
      sourceKind: 'upload',
      sourceRecordId: 'upload_companion_003',
      ownerUid: 'creator_companion',
    },
  });
  assert.equal(companion.status, 'issued');

  const order = await service.createDirectLicenseOrder({
    editionId: orchid.editionId,
    componentRevision: 'v2',
    buyerUid: 'buyer_maison_solis',
    buyerOrganization: 'Maison Solis',
    commercialScope: 'One completed internal concept-board generation using oval-frame v2',
    projectName: 'AW26 Concept Board',
    approvedProvider: 'gemini-managed',
    grossMinor: 1000, // $10.00
    creatorShareBps: 7000, // 70% creator ($7.00), 30% Mimi ($3.00)
    acceptedTermsVersion: CURRENT_MINT_TERMS_VERSION,
  });
  assert.equal(order.creatorMinor, 700);
  assert.equal(order.platformMinor, 300);
  assert.equal(order.entitlementStatus, 'pending');

  // Settle webhook and replay it identically -> deduplicated cleanly
  const wh1 = await service.processDirectLicenseWebhook({
    webhookEventId: 'evt_sandbox_settle_001',
    orderId: order.orderId,
    eventType: 'payment_intent.succeeded',
    verifiedSignature: true,
  });
  assert.equal(wh1.order.fundingStatus, 'settled');
  assert.equal(wh1.order.entitlementStatus, 'pending'); // Still awaits contracted deliverable

  const whReplay = await service.processDirectLicenseWebhook({
    webhookEventId: 'evt_sandbox_settle_001',
    orderId: order.orderId,
    eventType: 'payment_intent.succeeded',
    verifiedSignature: true,
  });
  assert.equal(whReplay.duplicateWebhookIgnored, true);

  // Fulfill contracted deliverable -> transitions to payable (`earned`) with 0 pool units for Orchid
  const fulfilled = await service.recordDirectLicenseUseCompletion({
    orderId: order.orderId,
    runId: 'run_concept_board_001',
    provider: 'gemini-managed',
    resultRef: 'artifact://concept-board/aw26-001.png',
  });
  assert.equal(fulfilled.entitlementStatus, 'payable');
  assert.equal(fulfilled.settlementState, 'earned');

  // Verify direct license receipt for Orchid has 0 qualifying pool units
  const allReceipts = await service.listAllReceipts();
  const directReceipt = allReceipts.find((r) => r.editionId === orchid.editionId);
  assert.equal(directReceipt?.fundingRoute, 'direct_license');
  assert.equal(directReceipt?.qualifyingUnits, 0);

  // Same export with BOTH direct-licensed Orchid and eligible Companion leaves Companion pool-eligible
  const mixedExport = await service.recordFoundryExportReceipt({
    workspaceId: 'ws_buyer_mixed',
    designId: 'design_mixed_01',
    materialRevisionId: 'rev_mixed_1',
    exporterUid: 'buyer_maison_solis',
    exporterPlanTier: 'atelier',
    exportFormat: 'png',
    manifestItems: [
      {
        editionId: orchid.editionId,
        componentId: 'oval-frame',
        componentRevision: 'v2',
        placementCount: 1,
        approvedByteDigest: orchid.components[0].approvedByteDigest,
        directLicenseOrderId: order.orderId,
      },
      {
        editionId: 'ed_companion-motif-003',
        componentId: 'corner-motif',
        componentRevision: 'v1',
        placementCount: 1,
        approvedByteDigest: companion.edition!.components[0].approvedByteDigest,
      },
    ],
  });
  const orchidMixed = mixedExport.receipts.find((r) => r.editionId === orchid.editionId);
  const compMixed = mixedExport.receipts.find((r) => r.editionId === 'ed_companion-motif-003');
  assert.equal(orchidMixed?.qualifyingUnits, 0);
  assert.equal(compMixed?.qualifyingUnits, 1);

  // Statement distinguishes earned / available / transferred / bankPayoutConfirmed
  const beforeTransfer = await service.getCreatorStatement('creator_orchid_studio');
  assert.equal(beforeTransfer.totals.earnedMinor, 700);
  assert.equal(beforeTransfer.totals.availableMinor, 700);
  assert.equal(beforeTransfer.totals.transferredMinor, 0);
  assert.equal(beforeTransfer.totals.bankPayoutConfirmedMinor, 0);

  // Process transfer worker twice (idempotent)
  await service.processTransferOutboxWorker({ simulateOutcome: 'transferred' });
  await service.processTransferOutboxWorker({ simulateOutcome: 'transferred' });
  const afterTransfer = await service.getCreatorStatement('creator_orchid_studio');
  assert.equal(afterTransfer.totals.earnedMinor, 700);
  assert.equal(afterTransfer.totals.availableMinor, 0);
  assert.equal(afterTransfer.totals.transferredMinor, 700);
  assert.equal(afterTransfer.totals.bankPayoutConfirmedMinor, 0);

  // Confirm simulated bank payout
  await service.processTransferOutboxWorker({ simulateOutcome: 'bank_payout_confirmed' });
  const afterBank = await service.getCreatorStatement('creator_orchid_studio');
  assert.equal(afterBank.totals.bankPayoutConfirmedMinor, 700);

  // Verify ledger stays strictly balanced on every single entry
  const ledger = await service.listAllLedgerEntries();
  for (const entry of ledger) {
    const debits = entry.lines.reduce((s, l) => s + l.debitMinor, 0);
    const credits = entry.lines.reduce((s, l) => s + l.creditMinor, 0);
    assert.equal(debits, credits, `Ledger entry ${entry.entryId} unbalanced: ${debits} != ${credits}`);
  }

  // Refund reconciliation reverses payable status and ledger balance
  const order2 = await service.createDirectLicenseOrder({
    editionId: orchid.editionId,
    componentRevision: 'v2',
    buyerUid: 'buyer_refund_test',
    buyerOrganization: 'Refund Test Org',
    commercialScope: 'Concept board refund test',
    projectName: 'Refunded Project',
    approvedProvider: 'gemini-managed',
    grossMinor: 1000,
    creatorShareBps: 7000,
    acceptedTermsVersion: CURRENT_MINT_TERMS_VERSION,
  });
  await service.processDirectLicenseWebhook({
    webhookEventId: 'evt_refund_settle_002',
    orderId: order2.orderId,
    eventType: 'payment_intent.succeeded',
    verifiedSignature: true,
  });
  await service.recordDirectLicenseUseCompletion({
    orderId: order2.orderId,
    runId: 'run_refund_002',
    provider: 'gemini-managed',
    resultRef: 'artifact://concept-board/refund-002.png',
  });
  const refunded = await service.reconcileDirectLicenseRefund({
    orderId: order2.orderId,
    reason: 'Buyer cancelled duplicate project',
  });
  assert.equal(refunded.fundingStatus, 'refunded');
  assert.equal(refunded.entitlementStatus, 'reversed');
});

test('Scenario 5 — Enforce consent: block private portrait, unapproved provider, hidden/mask/clip/raster SVG dependencies, and audienceResearch withdrawal', async () => {
  const { service } = makeFreshHarness();
  const { edition: orchid } = await service.ensureOrchidCameoPilotFixture();

  // 1. Private portrait transmission blocked before dispatch
  const portraitCheck = await service.evaluateMintRightsPreflight({
    editionId: orchid.editionId,
    componentRevision: 'v2',
    requestedScope: 'subscriberComposition',
    actorUid: 'subscriber_01',
    attemptedAssetRef: 'private://doll-passport/orchid-001/private-portrait.png',
  });
  assert.equal(portraitCheck.allowed, false);
  assert.equal(portraitCheck.code, 'PRIVATE_ASSET_TRANSMISSION_BLOCKED');

  // 2. Unapproved AI provider blocked before dispatch
  const badProvider = await service.evaluateMintRightsPreflight({
    editionId: orchid.editionId,
    componentRevision: 'v2',
    requestedScope: 'subscriberComposition',
    actorUid: 'subscriber_01',
    provider: 'unapproved-third-party-ai',
  });
  assert.equal(badProvider.allowed, false);
  assert.equal(badProvider.code, 'UNAPPROVED_AI_PROVIDER');

  // 3. Brand Likeness requires separate subject and photographer release evidence
  const likenessDefaultOff = await service.evaluateMintRightsPreflight({
    editionId: orchid.editionId,
    componentRevision: 'v2',
    requestedScope: 'brandLikeness',
    actorUid: 'brand_buyer_01',
  });
  assert.equal(likenessDefaultOff.allowed, false);

  // 4. SVG dependency scan detects hidden group, mask, clipPath, symbol/use, and private raster ref
  const dirtySvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
    <defs>
      <mask id="m1"><rect width="200" height="200" fill="white"/></mask>
      <clipPath id="c1"><circle cx="100" cy="100" r="80"/></clipPath>
      <symbol id="s1"><circle cx="10" cy="10" r="5"/></symbol>
    </defs>
    <g style="display:none"><image href="private://doll-passport/orchid-001/private-portrait.png"/></g>
    <use href="#s1"/>
    <ellipse cx="100" cy="100" rx="70" ry="90" fill="none" stroke="#111"/>
  </svg>`;
  const scan = scanComponentDependenciesAndSanitize({
    svgMarkup: dirtySvg,
    privateAssetRefs: ['private://doll-passport/orchid-001/private-portrait.png'],
  });
  assert.equal(scan.passed, false);
  assert.equal(scan.hasPrivatePixelDependency, true);
  assert.equal(scan.requiresIsolatedApproval, true);
  const findingKinds = new Set(scan.findings.map((f) => f.kind));
  assert.equal(findingKinds.has('hidden_group'), true);
  assert.equal(findingKinds.has('mask'), true);
  assert.equal(findingKinds.has('clip_path'), true);
  assert.equal(findingKinds.has('symbol_use'), true);
  assert.equal(findingKinds.has('private_raster'), true);
  assert.equal(Boolean(scan.sanitizedSvgMarkup), true);

  // Proposing the dirty SVG returns requires_isolated_approval instead of publishing raw pixels
  const proposal = await service.proposeMintEdition({
    creatorUid: 'creator_orchid_studio',
    creatorHandle: 'orchid_studio',
    creatorDisplayName: 'Orchid Studio',
    editionLabel: 'Dirty Frame Test',
    title: 'Dirty Frame Test',
    description: 'Should halt for isolated preview approval.',
    tags: ['test'],
    componentId: 'dirty-frame',
    componentRevision: 'v1',
    componentLabel: 'Dirty Frame',
    componentType: 'frame',
    assetKind: 'doll_passport_component',
    svgMarkup: dirtySvg,
    contributors: [
      {
        contributorId: 'creator_orchid_studio',
        displayName: 'Orchid Studio',
        handle: 'orchid_studio',
        role: 'Creator',
        shareBps: 10000,
      },
    ],
    authorityEvidence: {
      rightsHolderId: 'creator_orchid_studio',
      rightsHolderName: 'Orchid Studio',
      authorityKind: 'original_creator',
      subjectReleaseDocumented: false,
      photographerReleaseDocumented: false,
      attestedAtIso: '2026-12-15T12:00:00.000Z',
    },
    requestedScopes: { publicPreview: true, subscriberComposition: true },
    approvedProviders: ['mimi-foundry-renderer'],
    acceptedTermsVersion: CURRENT_MINT_TERMS_VERSION,
    privateSource: {
      sourceKind: 'doll_passport',
      sourceRecordId: 'doll_dirty_01',
      privatePortraitRef: 'private://doll-passport/orchid-001/private-portrait.png',
      ownerUid: 'creator_orchid_studio',
    },
  });
  assert.equal(proposal.status, 'requires_isolated_approval');
  assert.equal(Boolean(proposal.isolatedPreviewDataUri), true);

  // 5. Withdrawing audienceResearch blocks future research export while keeping historical accounting intact
  await service.updateOrRevokeGrantScope({
    editionId: orchid.editionId,
    creatorUid: 'creator_orchid_studio',
    scope: 'audienceResearch',
    enabled: true,
    reason: 'Temporary research opt-in',
  });
  await service.recordTasteObservation({
    creatorUid: 'creator_orchid_studio',
    editionId: orchid.editionId,
    observation: 'Temporary research opt-in sample',
    source: 'Dossier',
    origin: 'asserted_by_creator',
    explanation: 'Research opt-in test',
    creatorAction: 'accepted',
    purpose: 'audienceResearch',
    audience: 'creator_private_only',
    grantVersion: 2,
  });
  await service.updateOrRevokeGrantScope({
    editionId: orchid.editionId,
    creatorUid: 'creator_orchid_studio',
    scope: 'audienceResearch',
    enabled: false,
    reason: 'Creator withdrew research consent',
  });
  const researchCheck = await service.evaluateMintRightsPreflight({
    editionId: orchid.editionId,
    componentRevision: 'v2',
    requestedScope: 'audienceResearch',
    actorUid: 'research_consumer_01',
  });
  assert.equal(researchCheck.allowed, false);
});

test('Scenario 6 — Show evidence: all 6 observable states tracked distinctly and resemblance score earns $0', async () => {
  const { service } = makeFreshHarness();
  const { edition: orchid } = await service.ensureOrchidCameoPilotFixture();

  const states = [
    'selected',
    'dispatchedApprovedPayload',
    'providerAcknowledged',
    'generationCompleted',
    'componentPlaced',
    'exportSucceeded',
  ] as const;

  for (const state of states) {
    const ev = await service.recordEvidenceEvent({
      runId: 'run_evidence_trace_01',
      editionId: orchid.editionId,
      actorUid: 'subscriber_ev_01',
      workspaceId: 'ws_ev_01',
      state,
      provider: 'gemini-managed',
      resemblanceScore: state === 'generationCompleted' ? 0.94 : undefined,
    });
    assert.equal(ev.earnedMinor, 0);
  }

  const statement = await service.getCreatorStatement('creator_orchid_studio');
  const seenStates = new Set(statement.evidenceTimeline.map((e) => e.state));
  for (const state of states) {
    assert.equal(seenStates.has(state), true, `Missing evidence state in Dossier: ${state}`);
  }
  assert.equal(statement.totals.earnedMinor, 0);
});

test('HTTP Integration — Public allowlist, JSON-LD, Certificate SVG, auth/owner scoping, and live pilot flow', async () => {
  const app = express();
  app.use(express.json());
  const backend = createSharedMemoryDistributedAiUsageBackend();

  registerMimiMintPilotRoutes(app, {
    backend,
    authenticateCaller: async () => {
      throw new Error('Not configured in unit test');
    },
    resolveRequestAssetOrigin: () => 'http://127.0.0.1:0',
    env: {
      MIMI_MINT_PILOT_ENABLED: 'true',
      MIMI_MINT_SANDBOX_MODE: 'true',
      MIMI_MINT_RECEIPT_SECRET: 'http-test-secret',
    },
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}`;

  try {
    // Public config & allowlisted edition endpoints
    const cfgRes = await fetch(`${baseUrl}/api/mint/config`);
    assert.equal(cfgRes.status, 200);
    const cfg = (await cfgRes.json()) as { flags: { livePayoutsEnabled: boolean } };
    assert.equal(cfg.flags.livePayoutsEnabled, false);

    const edRes = await fetch(`${baseUrl}/api/mint/editions/orchid-cameo-001`);
    assert.equal(edRes.status, 200);
    const edBody = await edRes.text();
    assert.equal(edBody.includes('Orchid Cameo No. 001'), true);
    assert.equal(edBody.includes('private-portrait.png'), false);

    const ldRes = await fetch(`${baseUrl}/api/mint/editions/orchid-cameo-001/export.jsonld`);
    assert.equal(ldRes.status, 200);
    assert.equal((ldRes.headers.get('content-type') || '').includes('ld+json'), true);

    const certRes = await fetch(`${baseUrl}/api/mint/editions/orchid-cameo-001/certificate.svg`);
    assert.equal(certRes.status, 200);
    const certText = await certRes.text();
    assert.equal(certText.includes('<svg'), true);
    assert.equal(certText.includes('private-portrait.png'), false);

    // Unauthenticated access to private creator statement returns 401
    const unauthStmt = await fetch(`${baseUrl}/api/mint/statement?creatorUid=creator_orchid_studio`);
    assert.equal(unauthStmt.status, 401);

    // Another creator cannot read Orchid Studio's private statement (403)
    const wrongOwnerStmt = await fetch(`${baseUrl}/api/mint/statement?creatorUid=creator_orchid_studio`, {
      headers: { 'x-mimi-sandbox-actor': 'sandbox_other_user' },
    });
    assert.equal(wrongOwnerStmt.status, 403);

    // Owner can read their statement (200)
    const ownerStmt = await fetch(`${baseUrl}/api/mint/statement?creatorUid=creator_orchid_studio`, {
      headers: { 'x-mimi-sandbox-actor': 'creator_orchid_studio' },
    });
    assert.equal(ownerStmt.status, 200);
    const stmtJson = (await ownerStmt.json()) as { statement: { totals: { earnedMinor: number } } };
    assert.equal(stmtJson.statement.totals.earnedMinor, 0);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('Scenario 8 — Embedded SVG provenance, reviewState gating, character appearances, settable pricing owner isolation, and Stripe 503 safeguard', async () => {
  const { service, backend } = makeFreshHarness('2026-12-20T10:00:00.000Z');
  await service.ensureOrchidCameoPilotFixture();

  // 1. Submit a Character Mint in pending_review -> hidden from public list until published
  const proposedChar = await service.proposeMintEdition({
    creatorUid: 'creator_celeste',
    creatorHandle: 'celeste_atelier',
    creatorDisplayName: 'Celeste Atelier',
    editionId: 'ed_celeste-doll-001',
    slug: 'celeste-doll-001',
    editionLabel: 'Celeste Doll No. 001',
    title: 'Celeste Doll No. 001',
    description: 'Original porcelain doll character available for editorial guest appearances.',
    tags: ['character', 'dolls'],
    componentId: 'celeste-doll',
    componentRevision: 'v1',
    componentLabel: 'Celeste Doll',
    componentType: 'dolls',
    assetKind: 'doll_passport_component',
    mintKind: 'character',
    category: 'dolls',
    reviewState: 'pending_review',
    directLicensePriceMinor: 4500,
    characterIdentity: {
      dollId: 'doll_celeste_001',
      characterName: 'Celeste Doll No. 001',
      canonicalTraits: ['Emerald brooch', 'Silk ribbon'],
      restrictedRepresentations: ['Editorial muse character'],
      adaptationPermissions: {
        restyle: false,
        wardrobe: true,
        environment: true,
        differentMedium: false,
        stories: true,
        collaborations: false,
        dialogue: false,
        retainSpecifiedTraits: true,
        aiAssistedGeneration: false,
        publishedEditorials: true,
        commercialCampaigns: false,
        animation: false,
        creditRequired: true,
        linkToOriginal: true,
        includeInAppearanceHistory: true,
      },
      appearanceCount: 0,
      authorizedAppearances: [],
      humanLikenessSeparateRelease: false,
    },
    svgMarkup:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><circle cx="100" cy="80" r="36" fill="none" stroke="#141413"/></svg>',
    contributors: [
      {
        contributorId: 'creator_celeste',
        displayName: 'Celeste Atelier',
        handle: 'celeste_atelier',
        role: 'Originator',
        shareBps: 10000,
      },
    ],
    authorityEvidence: {
      rightsHolderId: 'creator_celeste',
      rightsHolderName: 'Celeste Atelier',
      authorityKind: 'original_creator',
      subjectReleaseDocumented: false,
      photographerReleaseDocumented: false,
      attestedAtIso: '2026-12-20T10:00:00.000Z',
    },
    requestedScopes: {
      publicPreview: true,
      subscriberComposition: true,
      directCommercialUse: true,
    },
    approvedProviders: ['mimi-foundry-renderer'],
    acceptedTermsVersion: CURRENT_MINT_TERMS_VERSION,
    privateSource: {
      sourceKind: 'doll_passport',
      sourceRecordId: 'doll_celeste_001',
      ownerUid: 'creator_celeste',
    },
  });

  assert.equal(proposedChar.status, 'issued');
  assert.equal(proposedChar.publicView?.assetUrn?.startsWith('mimi:character:'), true);

  // Pending review MUST NOT show up in public catalog yet
  const publicBeforePublish = await service.listPublicEditions();
  assert.equal(
    publicBeforePublish.some((e) => e.editionId === 'ed_celeste-doll-001'),
    false
  );

  // Owner publishes to circulation -> now visible publicly
  const published = await service.updateEditionReviewState({
    editionId: 'ed_celeste-doll-001',
    actorUid: 'creator_celeste',
    reviewState: 'in_circulation',
  });
  assert.equal(published.reviewState, 'in_circulation');

  const publicAfterPublish = await service.listPublicEditions();
  assert.equal(
    publicAfterPublish.some((e) => e.editionId === 'ed_celeste-doll-001'),
    true
  );

  // Record an authorized appearance
  const appearance = await service.recordAuthorizedAppearance({
    editionId: 'ed_celeste-doll-001',
    title: 'Orchidelirium — Plate XVII',
    interpreterHandle: 'orchid_studio',
    interpreterDisplayName: 'Orchid Studio',
    roleSummary: 'Guest appearance and art direction',
    publicationPath: '/p/orchidelirium',
  });
  assert.equal(appearance.title, 'Orchidelirium — Plate XVII');

  // Verify embedded SVG provenance manifest
  const provSvg = await service.getEditionProvenanceSvg('celeste-doll-001', 'https://mimi.you');
  assert.ok(provSvg);
  assert.equal(provSvg!.svg.includes('id="mimi-provenance-manifest"'), true);
  assert.equal(provSvg!.svg.includes('mimi:character:celeste-doll-001'), true);
  assert.equal(provSvg!.svg.includes('c2pa.ingredient.v3'), true);

  // HTTP route checks (with STRIPE_SECRET_KEY explicitly absent)
  const app = express();
  app.use(express.json());
  registerMimiMintPilotRoutes(app, {
    backend,
    mintServiceOverride: service,
    authenticateCaller: async () => {
      throw new Error('No token');
    },
    resolveRequestAssetOrigin: () => 'http://127.0.0.1:3000',
    env: {
      MIMI_MINT_PILOT_ENABLED: 'true',
      MIMI_MINT_SANDBOX_MODE: 'true',
      STRIPE_SECRET_KEY: '',
      STRIPE_LIVE_SECRET_KEY: '',
      MIMIYOU_STRIPE_SECRET_KEY: '',
    },
  });
  const server = app.listen(0);
  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Failed to bind ephemeral HTTP test port.');
  }
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    // 1. Config exposes stripeConfigured: false
    const cfgRes = await fetch(`${baseUrl}/api/mint/config`);
    const cfgJson = (await cfgRes.json()) as { stripeConfigured: boolean; stripeMode: string };
    assert.equal(cfgJson.stripeConfigured, false);
    assert.equal(cfgJson.stripeMode, 'unconfigured');

    // 2. Provenance SVG endpoint returns image/svg+xml with manifest
    const svgRes = await fetch(`${baseUrl}/api/mint/editions/celeste-doll-001/asset.svg`);
    assert.equal(svgRes.status, 200);
    assert.equal((svgRes.headers.get('content-type') || '').includes('image/svg+xml'), true);
    const svgBody = await svgRes.text();
    assert.equal(svgBody.includes('mimi-provenance-manifest'), true);

    // 3. Lineage endpoint returns character identity & authorized appearance
    const linRes = await fetch(`${baseUrl}/api/mint/editions/celeste-doll-001/lineage`);
    assert.equal(linRes.status, 200);
    const linJson = (await linRes.json()) as {
      assetUrn: string;
      characterIdentity: { authorizedAppearances: Array<{ title: string }> };
    };
    assert.equal(linJson.assetUrn.startsWith('mimi:character:'), true);
    assert.equal(linJson.characterIdentity.authorizedAppearances[0]?.title, 'Orchidelirium — Plate XVII');

    // 4. Non-owner CANNOT update creator's license price (403)
    const badPriceOwner = await fetch(`${baseUrl}/api/mint/editions/ed_celeste-doll-001/pricing`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-mimi-sandbox-actor': 'sandbox_intruder',
      },
      body: JSON.stringify({ priceMinor: 100 }),
    });
    assert.equal(badPriceOwner.status, 403);

    // 5. Owner can update license price (200)
    const okPriceOwner = await fetch(`${baseUrl}/api/mint/editions/ed_orchid-cameo-001/pricing`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-mimi-sandbox-actor': 'creator_orchid_studio',
      },
      body: JSON.stringify({ priceMinor: 3500 }),
    });
    assert.equal(okPriceOwner.status, 200);
    const updatedJson = (await okPriceOwner.json()) as {
      edition: { directLicensePriceMinor: number };
    };
    assert.equal(updatedJson.edition.directLicensePriceMinor, 3500);

    // 6. Direct pricing validation rejects invalid price (< 100 cents)
    const invalidPriceRes = await fetch(`${baseUrl}/api/mint/editions/ed_orchid-cameo-001/pricing`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-mimi-sandbox-actor': 'creator_orchid_studio',
      },
      body: JSON.stringify({ priceMinor: 25 }),
    });
    assert.equal(invalidPriceRes.status, 400);

    // 7. Stripe checkout returns 503 STRIPE_NOT_CONFIGURED when key is unset (no fake checkout!)
    const checkoutRes = await fetch(`${baseUrl}/api/mint/stripe/checkout`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-mimi-sandbox-actor': 'sandbox_buyer',
      },
      body: JSON.stringify({
        editionId: 'ed_celeste-doll-001',
        grossMinor: 1, // ignored server-side
      }),
    });
    assert.equal(checkoutRes.status, 503);
    const checkoutJson = (await checkoutRes.json()) as { code: string };
    assert.equal(checkoutJson.code, 'STRIPE_NOT_CONFIGURED');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

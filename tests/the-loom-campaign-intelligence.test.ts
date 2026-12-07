import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildDefaultAudienceMatrix,
  buildDefaultMimiBrandDoctrine,
  buildDefaultSeedCampaign,
  buildLoomLiftCheckpointSpec,
  buildLoomPackage,
  canDispatchAssetForProduction,
  compileLoomStageDirection,
  compileLoomStageDossiers,
  computeContextualStage1Seed,
  createCustomChannelProfile,
  createNewLoomCampaignDraft,
  DEFAULT_LOOM_CHANNELS,
  exportIntegratedCampaignBriefMarkdown,
  exportLoomCampaignJsonLd,
  exportPlatformDossierMarkdown,
  exportProductionManifestMarkdown,
  gatherLoomManifestReferences,
  getLoomCampaignProgressSummary,
  hydrateLoomCampaignStageState,
  LOOM_CHANNEL_PRESETS,
  markLoomDownstreamStale,
  partitionChannelsByRole,
  partitionDossiersByRole,
  recompileLoomCampaign,
  regenerateSinglePlatformDossier,
  syncDoctrineWithAxis10AndTailor,
} from '../src/utils/loomIntelligenceEngine';
import { parseCanonicalRef } from '../src/utils/canonicalEntityRef';

test('P0: Brand Doctrine initializes with Mimi 8-dimension calibration and inherits Axis 10 & Personal Tailor DNA', () => {
  const doctrine = buildDefaultMimiBrandDoctrine('author_01');
  assert.equal(doctrine.dimensions.brandThesis, 'Mimi turns taste into infrastructure.');
  assert.equal(
    doctrine.dimensions.accessibleProposition,
    'Turn your inspiration into creative direction.'
  );
  assert.equal(
    doctrine.dimensions.visualPromise,
    'From references to something entirely your own.'
  );
  assert.equal(
    doctrine.dimensions.contentPhilosophy,
    'Demonstrate rather than merely announce.'
  );
  assert.equal(
    doctrine.dimensions.editorialPhilosophy,
    'Intellectual without being inaccessible.'
  );
  assert.equal(
    doctrine.dimensions.communityPhilosophy,
    'Invite participation rather than passive admiration.'
  );

  const parsedRef = parseCanonicalRef(doctrine.canonicalRef);
  assert.ok(parsedRef);
  assert.equal(parsedRef.entityType, 'brand_doctrine');
  assert.equal(parsedRef.ledger, 'knowledge');

  const synced = syncDoctrineWithAxis10AndTailor({
    doctrine,
    brandIdentity: {
      brandName: 'Maison Verre',
      brandThesis: 'Architectural clarity for living publications.',
      houseRules: 'Avoid clickbait and hyperbole; monochrome specimen plates.',
      primarySwatch: '#171413',
      accentSwatch: '#F7F4EE',
    } as any,
    tailorCalibration: {
      visualVocabulary: ['Brutalist travertine', 'Ilford HP5 silver gelatin'],
      materiality: ['Uncoated cotton rag'],
      creativeBoundaries: ['neon vaporwave', 'stock corporate illustrations'],
    } as any,
    applyPersonalTailor: true,
    overwriteThesisFromAxis10: true,
  });

  assert.equal(synced.brandName, 'Maison Verre');
  assert.ok(synced.dimensions.brandThesis.includes('Architectural clarity'));
  assert.ok(synced.dimensions.brandBoundaries.includes('clickbait'));
  assert.ok(synced.tailorConditioningSummary?.includes('Brutalist travertine'));
});

test('P0-P1: Seed Campaign resolves @Concordance tokens into canonical URNs and generates 4 Creative Approaches', () => {
  const doctrine = buildDefaultMimiBrandDoctrine('author_01');
  const audiences = buildDefaultAudienceMatrix('author_01');
  const campaign = buildDefaultSeedCampaign({
    uid: 'author_01',
    doctrine,
    audiences,
  });

  assert.equal(campaign.name, 'Taste is a language.');
  assert.equal(campaign.sourceCampaign.originMode, 'ideate');
  assert.equal(campaign.creativeApproaches.length, 4);
  assert.deepEqual(
    campaign.creativeApproaches.map((a) => a.code),
    ['A', 'B', 'C', 'D']
  );

  assert.equal(campaign.sourceCampaign.resolvedConcordanceBindings.length, 4);
  for (const binding of campaign.sourceCampaign.resolvedConcordanceBindings) {
    assert.match(binding.canonicalRef, /^urn:mimi:/);
  }
});

test('P2: Generalized Platform & Stakeholder Engine translates across Social Platforms, Cross-Functional Business Associates, and Custom Contexts', () => {
  const doctrine = buildDefaultMimiBrandDoctrine('author_01');
  const audiences = buildDefaultAudienceMatrix('author_01');
  const baseCampaign = buildDefaultSeedCampaign({
    uid: 'author_01',
    doctrine,
    audiences,
  });

  const xfnPreset = LOOM_CHANNEL_PRESETS.find((p) => p.id === 'preset_cross_functional');
  assert.ok(xfnPreset);

  const customBoardChannel = createCustomChannelProfile({
    name: 'Advisory Board & Strategic Partners',
    category: 'cross_functional_stakeholder',
    nativeFormats: ['Quarterly Thesis Memo', '3-Minute Product Proof Walkthrough'],
    narrativeMechanics:
      'Leads with thesis clarity, demonstrates product differentiation, and states measurable milestones.',
    evaluationCriteria: ['Partner alignment sign-off', 'Follow-on pilot introductions'],
  });

  const xfnCampaign = recompileLoomCampaign({
    campaign: {
      ...baseCampaign,
      customChannels: [customBoardChannel],
      sourceCampaign: {
        ...baseCampaign.sourceCampaign,
        distributionMode: 'cross_functional_internal',
        selectedChannelIds: [...xfnPreset.channelIds, customBoardChannel.id],
      },
    },
    doctrine,
    allAudiences: audiences,
    forceRecompileAllDossiers: true,
  });

  assert.equal(xfnCampaign.platformDossiers.length, 4);
  const channelNames = xfnCampaign.platformDossiers.map((d) => d.channelName);
  assert.ok(channelNames.some((n) => n.includes('Executive')));
  assert.ok(channelNames.some((n) => n.includes('Product')));
  assert.ok(channelNames.some((n) => n.includes('Commercial')));
  assert.ok(channelNames.includes('Advisory Board & Strategic Partners'));

  const hooks = new Set(xfnCampaign.platformDossiers.map((d) => d.proposedOpeningHook));
  assert.ok(hooks.size >= 3, 'Each stakeholder dossier must have a context-specific opening hook');
});

test('P2: Per-platform regeneration updates ONLY the target dossier while preserving unrelated approved dossiers', () => {
  const doctrine = buildDefaultMimiBrandDoctrine('author_01');
  const audiences = buildDefaultAudienceMatrix('author_01');
  const seed = buildDefaultSeedCampaign({
    uid: 'author_01',
    doctrine,
    audiences,
  });

  const approvedInstagramHook = 'Locked Curatorial Cover Hook — Do Not Overwrite';
  const withApprovedIg = {
    ...seed,
    platformDossiers: seed.platformDossiers.map((d) =>
      d.channelId === 'instagram'
        ? { ...d, status: 'approved' as const, proposedOpeningHook: approvedInstagramHook }
        : d
    ),
  };

  const afterSingleRegen = regenerateSinglePlatformDossier({
    campaign: withApprovedIg,
    targetChannelId: 'tiktok',
    doctrine,
    allAudiences: audiences,
    overrideHook: 'New 9:16 TikTok Cold Open Hook',
  });

  const igAfter = afterSingleRegen.platformDossiers.find((d) => d.channelId === 'instagram');
  const ttAfter = afterSingleRegen.platformDossiers.find((d) => d.channelId === 'tiktok');
  assert.ok(igAfter);
  assert.ok(ttAfter);
  assert.equal(igAfter.status, 'approved');
  assert.equal(igAfter.proposedOpeningHook, approvedInstagramHook);
  assert.equal(ttAfter.proposedOpeningHook, 'New 9:16 TikTok Cold Open Hook');
});

test('P3: Asset Manifest deduplicates shared master assets across multiple platform derivatives', () => {
  const doctrine = buildDefaultMimiBrandDoctrine('author_01');
  const audiences = buildDefaultAudienceMatrix('author_01');
  const campaign = buildDefaultSeedCampaign({
    uid: 'author_01',
    doctrine,
    audiences,
  });

  const walkthroughMasters = campaign.assetManifest.filter(
    (m) => m.masterKey === 'master_product_walkthrough_capture'
  );
  assert.equal(
    walkthroughMasters.length,
    1,
    'Shared product walkthrough must be deduplicated into exactly 1 Master Asset'
  );
  assert.equal(walkthroughMasters[0].isSharedMaster, true);
  assert.ok(walkthroughMasters[0].derivativeChannelIds.length >= 3);
  assert.ok(walkthroughMasters[0].derivativeChannelIds.includes('instagram'));
  assert.ok(walkthroughMasters[0].derivativeChannelIds.includes('tiktok'));

  const contactSheetMasters = campaign.assetManifest.filter(
    (m) => m.masterKey === 'master_campaign_contact_sheet'
  );
  assert.equal(contactSheetMasters.length, 1);
  assert.equal(contactSheetMasters[0].isSharedMaster, true);
});

test('P4-P5: Lift checkpoint, Markdown exports, and canonical JSON-LD (@type: mimi:Campaign) reconcile cleanly', () => {
  const doctrine = buildDefaultMimiBrandDoctrine('author_01');
  const audiences = buildDefaultAudienceMatrix('author_01');
  const campaign = buildDefaultSeedCampaign({
    uid: 'author_01',
    doctrine,
    audiences,
  });

  const liftSpec = buildLoomLiftCheckpointSpec(campaign, doctrine);
  assert.equal(liftSpec.canProceed, true);
  assert.equal(liftSpec.blockers.length, 0);

  const jsonLd = exportLoomCampaignJsonLd(campaign, audiences);
  assert.equal(jsonLd['@type'], 'mimi:Campaign');
  assert.equal(jsonLd['@context'].mimi, 'https://www.mimi.you/ns/');
  assert.match(jsonLd['@id'], /^urn:mimi:edition:campaign:/);
  assert.equal(jsonLd.brandDoctrineRef, doctrine.canonicalRef);

  const briefMd = exportIntegratedCampaignBriefMarkdown(campaign, doctrine, audiences);
  assert.ok(briefMd.includes('# THE LOOM — Integrated Campaign Build Brief'));
  assert.ok(briefMd.includes('Mimi turns taste into infrastructure.'));

  const dossierMd = exportPlatformDossierMarkdown(
    campaign.platformDossiers[0],
    campaign.name,
    campaign.canonicalRef
  );
  assert.ok(dossierMd.includes('Verified Platform Requirements'));
  assert.ok(dossierMd.includes('Experimental Recommendations'));

  const manifestMd = exportProductionManifestMarkdown(campaign);
  assert.ok(manifestMd.includes('Shared Master Asset'));
});

test('Firestore rules allowlist loomCampaigns, loomDoctrines, and loomAudiences under owner-scoped durable records', () => {
  const rulesText = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
  assert.ok(rulesText.includes("'loomCampaigns'"));
  assert.ok(rulesText.includes("'loomDoctrines'"));
  assert.ok(rulesText.includes("'loomAudiences'"));
});

test('Consolidation: New campaign starts cleanly at Stage 1 without auto-compiling Stages 2-4 or injecting unauthorized chamber records', () => {
  const doctrine = buildDefaultMimiBrandDoctrine('author_01');
  const audiences = buildDefaultAudienceMatrix('author_01');

  const unconditioned = createNewLoomCampaignDraft({
    uid: 'author_01',
    doctrine,
    audiences,
    calibrationMode: 'unconditioned',
    contextualSeedingEnabled: true,
  });

  assert.equal(unconditioned.stageState?.currentStage, 'originate');
  assert.equal(unconditioned.creativeApproaches.length, 0);
  assert.equal(unconditioned.platformDossiers.length, 0);
  assert.equal(unconditioned.assetManifest.length, 0);
  assert.equal(unconditioned.sourceCampaign.concordanceTokens.length, 0);
  assert.equal(unconditioned.sourceCampaign.sourceEditionId, null);
  assert.equal(unconditioned.sourceCampaign.intention, '');
  assert.equal(Object.keys(unconditioned.stageState?.fieldProvenance || {}).length, 0);

  const dualSeeded = createNewLoomCampaignDraft({
    uid: 'author_01',
    doctrine,
    audiences,
    calibrationMode: 'dual_calibration',
    contextualSeedingEnabled: true,
    tailorCalibration: {
      visualVocabulary: ['Warm archival linen', 'Monochrome contact sheet'],
      brandIdentity: {
        brandName: 'Maison Verre',
        brandThesis: 'Clarity over noise.',
        typographySystem: 'Cormorant + DM Sans',
      },
    } as any,
  });

  assert.equal(dualSeeded.stageState?.currentStage, 'originate');
  assert.equal(dualSeeded.creativeApproaches.length, 0, 'Must never auto-compile Stage 2');
  assert.equal(dualSeeded.platformDossiers.length, 0, 'Must never auto-compile Stage 3');
  assert.equal(dualSeeded.assetManifest.length, 0, 'Must never auto-compile Stage 4');
  assert.equal(dualSeeded.sourceCampaign.concordanceTokens.length, 0, 'Must never silently inject chamber records');
  assert.ok(dualSeeded.sourceCampaign.intention.includes('Maison Verre'));
  assert.equal(dualSeeded.stageState?.fieldProvenance?.visualDirection?.source, 'dual_calibration');
  assert.equal(dualSeeded.stageState?.fieldProvenance?.audiences?.source, 'audience_matrix');
});

test('Consolidation: Contextual seeding respects Unconditioned, Personal Tailor, Brand Likeness, and Dual Calibration independently', () => {
  const doctrine = buildDefaultMimiBrandDoctrine('author_01');
  const audiences = buildDefaultAudienceMatrix('author_01');
  const tailor = {
    visualVocabulary: ['Ilford HP5 grain'],
    materiality: ['Cotton rag'],
    brandIdentity: {
      brandName: 'Atelier Nord',
      brandThesis: 'Precision editorial craft.',
    },
  } as any;

  const disabled = computeContextualStage1Seed({
    doctrine,
    audiences,
    calibrationMode: 'dual_calibration',
    contextualSeedingEnabled: false,
    tailorCalibration: tailor,
  });
  assert.equal(disabled.intention, '');

  const personal = computeContextualStage1Seed({
    doctrine,
    audiences,
    calibrationMode: 'personal_tailor',
    contextualSeedingEnabled: true,
    tailorCalibration: tailor,
  });
  assert.equal(personal.fieldProvenance.visualDirection?.source, 'personal_tailor');
  assert.ok(personal.visualDirection.includes('Ilford HP5 grain'));

  const brand = computeContextualStage1Seed({
    doctrine,
    audiences,
    calibrationMode: 'brand_likeness',
    contextualSeedingEnabled: true,
    tailorCalibration: tailor,
  });
  assert.equal(brand.fieldProvenance.visualDirection?.source, 'brand_likeness');
  assert.ok(brand.intention.includes('Atelier Nord'));

  const dual = computeContextualStage1Seed({
    doctrine,
    audiences,
    calibrationMode: 'dual_calibration',
    contextualSeedingEnabled: true,
    tailorCalibration: tailor,
  });
  assert.equal(dual.fieldProvenance.visualDirection?.source, 'dual_calibration');
  assert.ok(dual.visualDirection.includes('Precision editorial craft.'));
  assert.ok(dual.visualDirection.includes('Ilford HP5 grain'));
});

test('Consolidation: Existing legacy campaign records hydrate seamlessly without a parallel schema and detect Doctrine version drift', () => {
  const doctrine = buildDefaultMimiBrandDoctrine('author_01');
  const audiences = buildDefaultAudienceMatrix('author_01');
  const legacySeed = buildDefaultSeedCampaign({
    uid: 'author_01',
    doctrine,
    audiences,
  });
  // Simulate pre-refactor persisted record without stageState
  const legacyWithoutStageState = { ...legacySeed, stageState: undefined };

  const hydrated = hydrateLoomCampaignStageState(legacyWithoutStageState, doctrine);
  assert.equal(hydrated.currentStage, 'package');
  assert.equal(hydrated.packageMode, 'draft');
  assert.equal(hydrated.directionStale, false);

  const summary = getLoomCampaignProgressSummary(legacyWithoutStageState, doctrine);
  assert.equal(summary.completedSegments, 4);
  assert.equal(summary.statusLabel, 'Reference campaign');

  // Bump doctrine version -> selective staleness without mutating stored outputs
  const v2Doctrine = { ...doctrine, version: 2, versionLabel: 'v2.0' };
  const drifted = hydrateLoomCampaignStageState(
    { ...legacySeed, stageState: hydrated },
    v2Doctrine
  );
  assert.equal(drifted.directionStale, true);
  assert.equal(drifted.dossiersStale, true);
  assert.equal(drifted.packageStale, true);
  assert.ok(drifted.staleReason?.includes('v2.0'));
});

test('Consolidation: 4-Stage selective compilation, stale invalidation, and Lift governance for Draft vs Approved Build Packages', () => {
  const doctrine = buildDefaultMimiBrandDoctrine('author_01');
  const audiences = buildDefaultAudienceMatrix('author_01');

  let camp = createNewLoomCampaignDraft({
    uid: 'author_01',
    doctrine,
    audiences,
    calibrationMode: 'brand_likeness',
    contextualSeedingEnabled: true,
  });
  camp = {
    ...camp,
    sourceCampaign: {
      ...camp.sourceCampaign,
      selectedChannelIds: ['instagram', 'x_twitter', 'xfn_product_design'],
    },
  };

  // Stage 1 -> Stage 2
  camp = compileLoomStageDirection({
    campaign: camp,
    doctrine,
    allAudiences: audiences,
  });
  assert.equal(camp.stageState?.currentStage, 'direction');
  assert.ok(camp.sourceCampaign.canonicalThesis.length > 10);
  assert.equal(camp.creativeApproaches.length, 4);
  assert.equal(camp.platformDossiers.length, 0);

  // Stage 2 -> Stage 3
  camp = compileLoomStageDossiers({
    campaign: camp,
    doctrine,
    allAudiences: audiences,
  });
  assert.equal(camp.stageState?.currentStage, 'dossiers');
  assert.equal(camp.platformDossiers.length, 3);

  // Semantic separation check: 2 distribution platforms, 1 contributing associate
  const split = partitionDossiersByRole(camp.platformDossiers);
  assert.equal(split.platformDossiers.length, 2);
  assert.equal(split.associateDossiers.length, 1);
  assert.equal(split.associateDossiers[0].channelId, 'xfn_product_design');

  // Approve Instagram dossier to verify preservation across selective recompile
  const lockedHook = 'Locked Editorial Cover Hook';
  camp = {
    ...camp,
    platformDossiers: camp.platformDossiers.map((d) =>
      d.channelId === 'instagram'
        ? { ...d, status: 'approved' as const, proposedOpeningHook: lockedHook }
        : d
    ),
  };

  // Stage 3 -> Stage 4 Provisional Draft Build Package (exploration allowed, dispatch gated)
  camp = buildLoomPackage({
    campaign: camp,
    doctrine,
    mode: 'draft',
  });
  assert.equal(camp.stageState?.packageMode, 'draft');
  assert.ok(camp.assetManifest.length > 0);
  const draftGate = canDispatchAssetForProduction(camp, doctrine);
  assert.equal(draftGate.allowed, false);

  // Lift Approval -> Approved Production Package (revision incremented, dispatch authorized)
  camp = buildLoomPackage({
    campaign: camp,
    doctrine,
    mode: 'approved',
    liftScopeToken: 'chk_test_lift_01',
  });
  assert.equal(camp.stageState?.packageMode, 'approved');
  assert.equal(camp.status, 'approved');
  assert.equal(camp.revision, 2);
  assert.equal(camp.revisionHistory[0].approvedViaLift, true);
  assert.equal(canDispatchAssetForProduction(camp, doctrine).allowed, true);

  // Upstream edit marks downstream stale WITHOUT overwriting approved Instagram dossier or revision history
  const staleCamp = markLoomDownstreamStale(
    {
      ...camp,
      sourceCampaign: {
        ...camp.sourceCampaign,
        intention: 'Updated upstream campaign intention',
      },
    },
    'originate',
    'Updated upstream campaign intention',
    doctrine
  );
  assert.equal(staleCamp.stageState?.directionStale, true);
  assert.equal(staleCamp.stageState?.dossiersStale, true);
  assert.equal(staleCamp.stageState?.packageStale, true);
  assert.equal(canDispatchAssetForProduction(staleCamp, doctrine).allowed, false);
  assert.equal(
    staleCamp.platformDossiers.find((d) => d.channelId === 'instagram')?.proposedOpeningHook,
    lockedHook
  );

  // Selective recompile of dossiers still preserves the approved Instagram dossier
  const recompiledDossiers = compileLoomStageDossiers({
    campaign: staleCamp,
    doctrine,
    allAudiences: audiences,
    forceRecompileApproved: false,
  });
  assert.equal(
    recompiledDossiers.platformDossiers.find((d) => d.channelId === 'instagram')
      ?.proposedOpeningHook,
    lockedHook
  );
});

test('Consolidation: Semantic separation cleanly partitions default channels into distribution platforms vs contributing associates', () => {
  const { platforms, associates } = partitionChannelsByRole(DEFAULT_LOOM_CHANNELS);
  assert.ok(platforms.some((p) => p.id === 'instagram'));
  assert.ok(platforms.some((p) => p.id === 'x_twitter'));
  assert.ok(platforms.some((p) => p.id === 'editorial_newsletter'));
  assert.ok(associates.some((a) => a.id === 'xfn_exec_brief'));
  assert.ok(associates.some((a) => a.id === 'xfn_product_design'));
  assert.ok(associates.some((a) => a.id === 'xfn_commercial_gtm'));
  assert.equal(
    platforms.some((p) => p.category === 'cross_functional_stakeholder'),
    false
  );
});

test('Asset Manifest: Per-asset uploaded references survive manifest recompilation and are automatically gathered by Lift review', () => {
  const doctrine = buildDefaultMimiBrandDoctrine('author_01');
  const audiences = buildDefaultAudienceMatrix('author_01');
  const seed = buildDefaultSeedCampaign({
    uid: 'author_01',
    doctrine,
    audiences,
  });

  const targetAsset = seed.assetManifest[0];
  assert.ok(targetAsset);

  const withUploadedRefs = {
    ...seed,
    assetManifest: seed.assetManifest.map((item, idx) =>
      idx === 0
        ? {
            ...item,
            references: [
              {
                id: 'asset_ref_01',
                fileName: 'hero-plate-proof.jpg',
                mimeType: 'image/jpeg',
                sizeBytes: 48200,
                kind: 'image' as const,
                previewDataUrl: 'data:image/jpeg;base64,/9j/4AAQ',
                uploadedAt: Date.now(),
              },
              {
                id: 'asset_ref_02',
                fileName: 'cut-sheet-notes.pdf',
                mimeType: 'application/pdf',
                sizeBytes: 120400,
                kind: 'document' as const,
                uploadedAt: Date.now(),
              },
            ],
          }
        : item
    ),
  };

  // Recompiling draft package must preserve attached references by masterKey
  const rebuiltDraft = buildLoomPackage({
    campaign: withUploadedRefs,
    doctrine,
    mode: 'draft',
  });
  const preservedAsset = rebuiltDraft.assetManifest.find(
    (m) => m.masterKey === targetAsset.masterKey
  );
  assert.ok(preservedAsset);
  assert.equal(preservedAsset.references?.length, 2);

  // Lift gathers all uploaded manifest references automatically
  const gathered = gatherLoomManifestReferences(rebuiltDraft);
  assert.equal(gathered.length, 2);
  assert.equal(gathered[0].assetTitle, targetAsset.title);
  assert.equal(gathered[0].fileName, 'hero-plate-proof.jpg');

  const liftSpec = buildLoomLiftCheckpointSpec(rebuiltDraft, doctrine);
  assert.equal(liftSpec.gatheredReferences.length, 2);
  const refsFact = liftSpec.facts.find((f) => f.label === 'Gathered Asset References');
  assert.ok(refsFact);
  assert.match(refsFact.value, /2 references gathered across 1 asset/);
  assert.match(refsFact.value, /hero-plate-proof\.jpg/);

  // Sealing via Lift snapshots attached reference summary in Continuum history
  const sealed = buildLoomPackage({
    campaign: rebuiltDraft,
    doctrine,
    mode: 'approved',
    liftScopeToken: liftSpec.scopeToken,
  });
  assert.equal(sealed.revisionHistory[0].attachedReferenceCount, 2);
  assert.ok(
    sealed.revisionHistory[0].attachedReferenceSummary?.some((line) =>
      line.includes('hero-plate-proof.jpg')
    )
  );

  // Markdown manifest export surfaces attached reference filenames
  const manifestMd = exportProductionManifestMarkdown(sealed);
  assert.match(
    manifestMd,
    /\*\*Attached References \(2\)\*\*: hero-plate-proof\.jpg, cut-sheet-notes\.pdf/
  );
});

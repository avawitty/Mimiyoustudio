import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { projectPublicAperture } from '../src/utils/publicAperture';
import {
  buildCanonicalUrn,
  parseCanonicalRef,
} from '../src/utils/canonicalEntityRef';
import {
  getActivePassportStamps,
  getApprovedManifestations,
  interpolateDollCastingPrompt,
  normalizeDollRecordForPassport,
  registerDollManifestationAndStamp,
  revokeDollManifestation,
  selectActiveManifestation,
} from '../src/utils/dollPassport';
import {
  compileUniversalReferences,
  createUniversalReference,
  detectManifestationTreatmentConflicts,
  filterConcordanceManifestForPublicExport,
} from '../src/utils/universalReferenceCompiler';
import { buildEditorialCheckpoint } from '../src/utils/editorialCheckpoint';
import { createStarterFoundryPresets } from '../src/utils/foundryPlateEngine';
import {
  getCuratedCollectionEditions,
  getCuratedCollections,
  getCuratedCollectibleEditObjects,
  getCuratedEditionBySlug,
  getCuratedTreatmentPackById,
  getCuratedTreatmentRecipes,
} from '../src/data/editorialCollections';
import {
  buildBrandSpaceCommissionBrief,
  buildCollectionSuiteEnclosure,
  buildEnclosedInstrumentsSummary,
  buildEnclosureHandoffPayload,
  buildMonographEnclosureManifest,
  resolveEditionPublicationStatus,
  resolveReaderFourActions,
  resolveSemioticObjectDestination,
} from '../src/utils/monographEnclosure';
import { enrichSemioticTouchpointsWithGroundingLinks } from '../src/utils/semioticGrounding';
import type { DollRecord, ZineMetadata } from '../src/types';

function makeLegacyDoll(): DollRecord {
  return {
    id: 'doll_legacy_anya',
    createdAt: 1700000000000,
    name: 'Anya Legacy',
    starTag: '*AnyaLegacy',
    canonicalPortraitUrl: 'https://example.com/anya-canonical.png',
    baseDollUrl: 'https://example.com/anya-base.png',
    appearanceTraits: ['porcelain bisque', 'silver hair'],
    passport: {
      specimenCode: 'SPEC-001',
      originNote: 'Archive sculpt',
      materialClass: 'resin',
      eraTag: 'contemporary',
    } as any,
    characterMeta: {
      id: 'doll_legacy_anya',
      displayName: 'Anya Legacy',
      handle: 'anyalegacy',
      profileImageUrl: 'https://example.com/anya-canonical.png',
      baseImageUrl: 'https://example.com/anya-base.png',
      codeImageUrl: 'https://example.com/anya-canonical.png',
      userPhotoUrl: 'https://private.example.com/raw-selfie.jpg',
    } as any,
  };
}

describe('Generalized Mimi Capabilities & Omni Loop v1 Editorial Drafts', () => {
  it('1. Public Aperture strips private Doll conditioning fields while preserving safe collectible objects and craft vocabulary', () => {
    const draft = getCuratedEditionBySlug('omni-loop-001-origin-fragment', {
      includeDrafts: true,
    });
    assert.ok(draft, 'Expected draft edition 001 to exist in editorial review mode');

    const polluted: any = {
      ...draft,
      userPhotoUrl: 'https://private.example.com/raw-likeness.jpg',
      privateDollAnchors: [{ id: 'anchor_1', url: 'https://private.example.com/face.png' }],
      content: {
        ...draft.content,
        rawLikenessPhoto: 'data:image/png;base64,PRIVATE_RAW_BYTES',
        pages: (draft.content?.pages || []).map((p, idx) =>
          idx === 0
            ? {
                ...p,
                sourceAssetRef: {
                  objectId: 'doll_legacy_anya',
                  sourceCollection: 'dolls',
                  mediaUrl: 'https://private.example.com/raw-selfie.jpg',
                },
                userPhotoUrl: 'https://private.example.com/raw-selfie.jpg',
              }
            : p
        ),
        concordanceManifest: [
          {
            concordanceCode: 'DL / 001',
            referenceId: 'ref_doll_private',
            sourceType: 'doll_subject',
            sourceId: 'doll_legacy_anya',
            sourceVersion: 1,
            chamberLabel: 'Doll Passport',
            title: 'Anya Legacy',
            aliasToken: '@AnyaLegacy',
            intent: 'character',
            fidelity: 'strict',
            authorizedFields: ['images'],
            instrumentsInfluenced: ['acts'],
            attributionState: 'included_in_model_request',
            publicationPermission: false,
            snapshotSummary: 'Private doll subject',
            sourceAssetRef: 'https://private.example.com/raw-selfie.jpg',
          },
          {
            concordanceCode: 'TN / 001',
            referenceId: 'ref_tn_public',
            sourceType: 'darkroom_treatment',
            sourceId: 'omni_biopraxis_origin',
            sourceVersion: 1,
            chamberLabel: 'Darkroom',
            title: 'Biopraxis / Origin',
            aliasToken: '@BiopraxisOrigin',
            intent: 'styling',
            fidelity: 'interpretive',
            authorizedFields: ['directives'],
            instrumentsInfluenced: ['darkroom'],
            attributionState: 'included_in_model_request',
            publicationPermission: true,
            snapshotSummary: 'Biopraxis / Origin',
            sourceAssetRef: 'https://private.example.com/should-be-stripped.jpg',
          },
        ],
      },
    } as ZineMetadata;

    const projected = projectPublicAperture(polluted, { visibility: 'public' });
    const out: any = projected.zine;

    assert.equal(out.userPhotoUrl, undefined);
    assert.equal(out.privateDollAnchors, undefined);
    assert.equal(out.content.rawLikenessPhoto, undefined);
    assert.equal(out.content.pages[0].sourceAssetRef, undefined);
    assert.equal(out.content.pages[0].userPhotoUrl, undefined);
    assert.ok(
      projected.apertureReport.redactedCategories.includes('private_doll_conditioning_sources'),
      'Expected private_doll_conditioning_sources to be logged as redacted'
    );
    assert.ok(
      Array.isArray(out.content.embeddedCollectibleObjects) &&
        out.content.embeddedCollectibleObjects.length >= 2,
      'Expected safe embeddedCollectibleObjects to survive Public Aperture'
    );
    assert.ok(
      Array.isArray(out.content.craftVocabulary) && out.content.craftVocabulary.length >= 4,
      'Expected safe craftVocabulary to survive Public Aperture'
    );

    const filteredManifest = filterConcordanceManifestForPublicExport(
      polluted.content.concordanceManifest
    );
    assert.equal(filteredManifest.publicEntries.length, 1);
    assert.equal(filteredManifest.publicEntries[0].sourceType, 'darkroom_treatment');
    assert.equal((filteredManifest.publicEntries[0] as any).sourceAssetRef, undefined);
  });

  it('2. Doll Passport safely migrates legacy DollRecords, registers idempotent stamps, revokes non-destructively, and never alters account avatar', () => {
    const legacy = makeLegacyDoll();
    const migrated = normalizeDollRecordForPassport(legacy, 'uid_creator_1');

    assert.equal(migrated.ownerId, 'uid_creator_1');
    assert.equal(migrated.canonicalPortraitUrl, legacy.canonicalPortraitUrl);
    assert.equal(migrated.characterMeta?.likenessUsage?.allowProfileAvatar, false);
    assert.deepEqual(migrated.manifestations, []);
    assert.deepEqual(migrated.stamps, []);

    const first = registerDollManifestationAndStamp(migrated, {
      label: 'Biopraxis / Origin Study',
      role: 'origin_sculpt',
      derivativeAssetUrl: 'https://example.com/anya-biopraxis.png',
      sourceAssetRef: 'https://private.example.com/raw-selfie.jpg',
      recipeId: 'omni_biopraxis_origin',
      recipeName: 'Biopraxis / Origin',
      editionSlug: 'omni-loop-001-origin-fragment',
      setAsActive: true,
    });

    assert.equal(getApprovedManifestations(first.doll).length, 1);
    assert.equal(getActivePassportStamps(first.doll).length, 1);
    assert.equal(first.doll.activeManifestationId, first.manifestation.id);
    assert.equal(first.doll.characterMeta?.likenessUsage?.allowProfileAvatar, false);
    assert.match(first.stamp.provenanceNote, /Artifact provenance only/i);

    // Retry with identical derivative + recipe must be idempotent (no duplicate stamps)
    const retry = registerDollManifestationAndStamp(first.doll, {
      label: 'Biopraxis / Origin Study',
      derivativeAssetUrl: 'https://example.com/anya-biopraxis.png',
      sourceAssetRef: 'https://private.example.com/raw-selfie.jpg',
      recipeId: 'omni_biopraxis_origin',
      recipeName: 'Biopraxis / Origin',
    });
    assert.equal(getApprovedManifestations(retry.doll).length, 1);
    assert.equal(getActivePassportStamps(retry.doll).length, 1);

    // Selecting null reverts to canonical portrait safely
    const reverted = selectActiveManifestation(retry.doll, null);
    assert.equal(reverted.activeManifestationId, undefined);

    // Revoking manifestation marks removed & revokedAt without touching canonical portrait
    const revoked = revokeDollManifestation(retry.doll, first.manifestation.id);
    assert.equal(getApprovedManifestations(revoked).length, 0);
    assert.equal(getActivePassportStamps(revoked).length, 0);
    assert.equal(revoked.canonicalPortraitUrl, legacy.canonicalPortraitUrl);
    assert.ok(revoked.stamps?.[0]?.revokedAt);
  });

  it('3. Canonical URNs support treatment_recipe, treatment_pack, doll_subject, and doll_manifestation', () => {
    const types = [
      'treatment_recipe',
      'treatment_pack',
      'doll_subject',
      'doll_manifestation',
    ] as const;

    for (const entityType of types) {
      const urn = buildCanonicalUrn({ entityType, entityId: 'sample_01', version: 2 });
      const parsed = parseCanonicalRef(urn);
      assert.ok(parsed, `Failed to parse URN ${urn}`);
      assert.equal(parsed.entityType, entityType);
      assert.equal(parsed.id, 'sample_01');
      assert.equal(parsed.version, '2');
    }
  });

  it('4. Concordance separates visual conditioning from active treatment, warns on double-treatment, and keeps neutral prompts free of house lore', () => {
    const recipes = getCuratedTreatmentRecipes();
    const biopraxis = recipes.find((r) => r.id === 'omni_biopraxis_origin')!;
    const haute = recipes.find((r) => r.id === 'omni_haute_simulation')!;

    const { doll, manifestation } = registerDollManifestationAndStamp(makeLegacyDoll(), {
      label: 'Porcelain Sculpt',
      derivativeAssetUrl: 'https://example.com/anya-biopraxis.png',
      sourceAssetRef: 'private_source_ref',
      recipeId: biopraxis.id,
      recipeName: biopraxis.name,
    });

    // Neutral prompt with zero Omni Loop references must inject zero Omni Loop lore
    const neutralContext = compileUniversalReferences({
      references: [],
      promptText: 'Architectural travertine courtyard in Lisbon afternoon sun',
      library: { dolls: [doll], treatments: recipes },
    });
    assert.equal(neutralContext.resolved.length, 0);
    assert.equal(neutralContext.promptBlock, '');

    // Bound manifestation + active Darkroom treatment triggers explicit double-treatment caution
    const manifRef = createUniversalReference({
      sourceType: 'doll_manifestation',
      sourceId: `${doll.id}::${manifestation.id}`,
      sourceVersion: 1,
      displayLabel: `${doll.name} · ${manifestation.label}`,
      aliasToken: '@AnyaPorcelain',
      intent: 'feature',
      fidelity: 'literal',
      authorizedFields: ['metadata', 'images', 'directives'],
      publicationPermission: false,
      bindingRole: 'manifestation_reference',
      appliedRecipeUrn: manifestation.recipeUrn,
    });

    const compiled = compileUniversalReferences({
      references: [manifRef],
      promptText: 'Studio portrait study',
      library: { dolls: [doll], treatments: recipes },
    });
    assert.equal(compiled.resolved.length, 1);
    assert.equal(compiled.manifest[0].bindingRole, 'manifestation_reference');
    assert.match(compiled.promptBlock, /Visual Conditioning Reference/i);

    const conflicts = detectManifestationTreatmentConflicts({
      references: [manifRef],
      activeTreatment: haute,
      dolls: [doll],
    });
    assert.equal(conflicts.length, 1);
    assert.match(conflicts[0].summary, /second treatment pass/i);

    const checkpoint = buildEditorialCheckpoint({
      actionType: 'generate',
      premise: 'Editorial studio portrait',
      effortMode: 'Standard',
      useSearchGrounding: false,
      boundReferencesCount: 1,
      fundingModeLabel: 'Included allowance',
      estimatedAllowanceLabel: '1 edition',
      manifestationTreatmentConflicts: conflicts,
    });
    assert.ok(
      checkpoint.warnings.some((w) => w.includes('Already-Treated Manifestation')),
      'Expected EditorialCheckpoint to surface double-treatment warning'
    );
  });

  it('5. Foundry includes reusable Bifocal Ivory & Bifocal Obsidian presets with scoped lavender accent', () => {
    const presets = createStarterFoundryPresets();
    const ivory = presets.find((p) => p.id === 'foundry_bifocal_ivory');
    const obsidian = presets.find((p) => p.id === 'foundry_bifocal_obsidian');

    assert.ok(ivory, 'Expected foundry_bifocal_ivory starter preset');
    assert.ok(obsidian, 'Expected foundry_bifocal_obsidian starter preset');
    assert.equal(ivory.surface.backgroundHex, '#FAF8F5');
    assert.equal(obsidian.surface.backgroundHex, '#0F1011');
    assert.equal(obsidian.surface.accentHex, '#B79CED');
  });

  it('6. Omni Loop Cult v1 editions remain strictly unpublished drafts with clean Darkroom recipes and versioned Edit objects', () => {
    // Public getters must NOT expose unpublished draft collections or editions
    assert.equal(getCuratedCollections().length, 0);
    assert.equal(getCuratedEditionBySlug('omni-loop-001-origin-fragment'), undefined);

    // Editorial review getters expose the 3 drafts explicitly marked private / unpublished
    const allCollections = getCuratedCollections({ includeDrafts: true });
    assert.equal(allCollections.length, 1);
    assert.equal(allCollections[0].publicationState, 'draft');

    const drafts = getCuratedCollectionEditions(allCollections[0].id, { includeDrafts: true });
    assert.equal(drafts.length, 3);
    for (const draft of drafts) {
      assert.equal(draft.isPublic, false);
      assert.equal(draft.visibility, 'private');
      const serialized = JSON.stringify(draft);
      assert.doesNotMatch(serialized, /Alexander McQueen|Vogue|Chanel/i);
    }

    const pack = getCuratedTreatmentPackById('omni_loop_house_pack');
    assert.ok(pack);
    assert.equal(pack.memberRecipeIds.length, 3);

    const recipes = getCuratedTreatmentRecipes();
    assert.equal(recipes.length, 3);
    for (const recipe of recipes) {
      assert.ok(recipe.machineEditSpec?.compiledPrompt);
      assert.ok(recipe.calibration);
    }

    const editObjects = getCuratedCollectibleEditObjects();
    assert.equal(editObjects.length, 4);
    for (const obj of editObjects) {
      assert.ok(obj.actionTarget?.canonicalUrn.startsWith('urn:mimi:'));
    }
  });

  it('7. Fiction-first Omni Loop trilogy preserves slugs, carries Studio Field Guides, 5-row Bifocal table, 10-term lexicon, and custom Semiotic Touchpoints through Public Aperture', () => {
    const ep1 = getCuratedEditionBySlug('omni-loop-001-origin-fragment', { includeDrafts: true });
    const ep2 = getCuratedEditionBySlug('omni-loop-002-supermodel-cult', { includeDrafts: true });
    const ep3 = getCuratedEditionBySlug('omni-loop-003-the-interior', { includeDrafts: true });

    assert.ok(ep1 && ep2 && ep3, 'Expected all three Omni Loop slugs to resolve');
    assert.equal(ep1.content.episodeCode, 'EPISODE 001 · MIMI-IGIN');
    assert.equal(ep2.content.episodeCode, 'EPISODE 002 · MIMI-AUTE');
    assert.equal(ep3.content.episodeCode, 'EPISODE 003 · MIMI-MENT');

    assert.equal(ep1.coverImageUrl, '/assets/omni-loop/shell-001-origin.jpg');
    assert.equal(ep2.coverImageUrl, '/assets/omni-loop/shell-002-ensemble.jpg');
    assert.equal(ep3.coverImageUrl, '/assets/omni-loop/shell-003-interior.jpg');

    // Studio Field Guides + contextual actions
    assert.equal(ep1.content.studioFieldGuide?.actionKind, 'open_doll_passport');
    assert.equal(ep1.content.studioFieldGuide?.actionLabel, 'Open Doll Passport');
    assert.equal(ep2.content.studioFieldGuide?.actionKind, 'open_edit_plates');
    assert.equal(ep2.content.studioFieldGuide?.actionLabel, 'Open Edit Plates');
    assert.ok(ep2.content.studioFieldGuide?.exampleDirectionBody);
    assert.equal(ep3.content.studioFieldGuide?.actionKind, 'review_edition');
    assert.equal(ep3.content.studioFieldGuide?.actionLabel, 'Review your edition');

    // Custom Semiotic Touchpoints replacing default fallbacks
    assert.equal(ep1.content.semioticTouchpoints?.object.title, 'Biopraxis / Origin treatment');
    assert.equal(ep1.content.semioticTouchpoints?.lexicon.term, 'Biofragment Merge');
    assert.equal(ep1.content.semioticTouchpoints?.inquiry.fieldOrTopic, 'Doll-making and the authored double');

    assert.equal(ep2.content.semioticTouchpoints?.object.title, 'Haute Simulation treatment');
    assert.equal(ep2.content.semioticTouchpoints?.lexicon.term, 'Supermodelism');
    assert.equal(ep2.content.semioticTouchpoints?.inquiry.fieldOrTopic, 'Fashion photography and performed identity');

    assert.equal(ep3.content.semioticTouchpoints?.object.title, 'Bifocal Obsidian plate');
    assert.equal(ep3.content.semioticTouchpoints?.lexicon.term, 'Editorial sovereignty');
    assert.equal(ep3.content.semioticTouchpoints?.inquiry.fieldOrTopic, 'The private archive and public self');

    // 5-row Bifocal comparison table on Episode 003
    assert.equal(ep3.content.bifocalComparisonTable?.rows.length, 5);
    assert.deepEqual(
      ep3.content.bifocalComparisonTable?.rows.map((r) => r.dimension),
      ['Material', 'Light', 'Atmosphere', 'Function', 'Foundry direction']
    );

    // 10-term alternating exterior/interior craft lexicon across the trilogy
    const allVocab = [
      ...(ep1.content.craftVocabulary || []),
      ...(ep2.content.craftVocabulary || []),
      ...(ep3.content.craftVocabulary || []),
    ];
    assert.equal(allVocab.length, 10);
    assert.deepEqual(
      allVocab.map((v) => v.term),
      [
        'Sculpt',
        'Faceup',
        'Resin',
        'Wig',
        'Ball joint',
        'Wardrobe',
        'Casting',
        'Matte sealant',
        'Display cabinet',
        'Mold',
      ]
    );

    // Public Aperture preserves field guide, Bifocal table, provocation & touchpoints
    const projected3 = projectPublicAperture(ep3, { visibility: 'public' }).zine;
    assert.equal(projected3.content.studioFieldGuide?.actionKind, 'review_edition');
    assert.equal(projected3.content.bifocalComparisonTable?.rows.length, 5);
    assert.equal(projected3.content.semioticTouchpoints?.lexicon.term, 'Editorial sovereignty');
    assert.ok(projected3.content.provocation?.includes('no obligation to show it'));
  });

  it('8. Broadsheet ticker, accession frontispiece, speculative continuum dispatches, motifs (🕷️👻🦢 & blooming/burning/frozen/rotting), and Doll Passport casting plate interpolate cleanly and survive Public Aperture', () => {
    const ep1 = getCuratedEditionBySlug('omni-loop-001-origin-fragment', { includeDrafts: true })!;
    const ep2 = getCuratedEditionBySlug('omni-loop-002-supermodel-cult', { includeDrafts: true })!;
    const ep3 = getCuratedEditionBySlug('omni-loop-003-the-interior', { includeDrafts: true })!;

    for (const [idx, ep] of [ep1, ep2, ep3].entries()) {
      assert.ok(ep.content.dispatchRibbon && ep.content.dispatchRibbon.headlines.length >= 2);
      assert.ok(ep.content.archiveFrontispiece?.accessionCode.includes(`ACC_#OL_00${idx + 1}`));
      assert.ok((ep.content.archiveFrontispiece?.vibeIndex?.length || 0) >= 3);
      assert.equal(ep.content.archiveFrontispiece?.paletteSwatches?.length, 4);
      assert.equal(ep.content.continuumDispatches?.length, 2);
      assert.ok(ep.content.dollCastingPlate?.promptTemplate.includes('{{DOLL_TAG}}'));

      const projected = projectPublicAperture(ep, { visibility: 'public' }).zine;
      assert.deepEqual(projected.content.dispatchRibbon, ep.content.dispatchRibbon);
      assert.deepEqual(projected.content.archiveFrontispiece, ep.content.archiveFrontispiece);
      assert.deepEqual(projected.content.continuumDispatches, ep.content.continuumDispatches);
      assert.deepEqual(projected.content.dollCastingPlate, ep.content.dollCastingPlate);
    }

    // Confirm authentic Mimi motifs (🕷️, 👻, 🦢 + blooming/burning/frozen/rotting) appear across the trilogy
    const fullTrilogyText = JSON.stringify([ep1, ep2, ep3]);
    assert.ok(fullTrilogyText.includes('🕷️'), 'Expected spider corps motif 🕷️');
    assert.ok(fullTrilogyText.includes('👻'), 'Expected ghost mode motif 👻');
    assert.ok(fullTrilogyText.includes('🦢'), 'Expected swan patron motif 🦢');
    assert.match(fullTrilogyText, /blooming/i);
    assert.match(fullTrilogyText, /burning/i);
    assert.match(fullTrilogyText, /frozen/i);
    assert.match(fullTrilogyText, /rotting/i);

    // Test Doll Passport casting prompt interpolation: custom tag, canonical Doll, and approved manifestation
    const template = ep1.content.dollCastingPlate!.promptTemplate;
    const customResult = interpolateDollCastingPrompt(template, {
      customTag: 'Ava',
      defaultPlaceholder: '*Mimi',
    });
    assert.equal(customResult.resolvedTag, '*Ava');
    assert.equal(customResult.resolvedName, 'Ava');
    assert.ok(customResult.prompt.includes('*Ava'));
    assert.ok(!customResult.prompt.includes('{{DOLL_TAG}}'));

    const { doll, manifestation } = registerDollManifestationAndStamp(makeLegacyDoll(), {
      label: 'Biopraxis / Origin Study',
      derivativeAssetUrl: 'https://example.com/anya-biopraxis.png',
      sourceAssetRef: 'private_ref',
      recipeId: 'omni_biopraxis_origin',
      recipeName: 'Biopraxis / Origin',
    });

    const canonicalResult = interpolateDollCastingPrompt(template, { doll });
    assert.equal(canonicalResult.resolvedTag, '*AnyaLegacy');
    assert.equal(canonicalResult.resolvedName, 'Anya Legacy');
    assert.ok(canonicalResult.prompt.includes('*AnyaLegacy'));

    const manifResult = interpolateDollCastingPrompt(template, {
      doll,
      manifestationId: manifestation.id,
    });
    assert.equal(manifResult.resolvedTag, '*AnyaLegacy');
    assert.equal(manifResult.resolvedName, 'Anya Legacy (Biopraxis / Origin Study)');
    assert.ok(manifResult.prompt.includes('Anya Legacy (Biopraxis / Origin Study)'));
  });

  it('9. Monograph Threshold emblems, consistent Preview Edition status, native Semiotic chamber routing, and Brand Space colophon work cleanly and survive Public Aperture', () => {
    const ep1 = getCuratedEditionBySlug('omni-loop-001-origin-fragment', { includeDrafts: true })!;
    const ep2 = getCuratedEditionBySlug('omni-loop-002-supermodel-cult', { includeDrafts: true })!;
    const ep3 = getCuratedEditionBySlug('omni-loop-003-the-interior', { includeDrafts: true })!;

    // 1. Publication status clarity: preview editions resolve consistently across header & threshold
    const previewStatus = resolveEditionPublicationStatus({
      rawZine: ep1,
      effectiveVisibility: 'private',
    });
    assert.equal(previewStatus.statusKey, 'preview_edition');
    assert.equal(previewStatus.headerLabel, 'PROSCENIUM · PREVIEW EDITION');
    assert.equal(previewStatus.badgeLabel, 'PREVIEW EDITION');
    assert.ok(previewStatus.noticeText?.includes('Curated preview edition'));

    // Private draft without preview classification resolves as PRIVATE DRAFT
    const privateDraftStatus = resolveEditionPublicationStatus({
      rawZine: {
        ...ep1,
        content: { ...ep1.content, previewClassification: undefined },
      },
      effectiveVisibility: 'private',
    });
    assert.equal(privateDraftStatus.statusKey, 'private_draft');
    assert.equal(privateDraftStatus.headerLabel, 'PROSCENIUM · PRIVATE DRAFT');

    // 2. Enclosed instruments summary builds clean padded line
    const summary1 = buildEnclosedInstrumentsSummary(ep1, 8);
    assert.equal(summary1.castingScenesCount, 1);
    assert.equal(summary1.platesCount, 8);
    assert.ok(summary1.formattedLine.includes('01 Casting scene'));
    assert.ok(summary1.formattedLine.includes('08 Editorial plates'));

    // 3. Native Semiotic chamber links suppress generic Google search fallback
    for (const [ep, expectedChamber] of [
      [ep1, 'darkroom'],
      [ep2, 'darkroom'],
      [ep3, 'foundry'],
    ] as const) {
      const enriched = enrichSemioticTouchpointsWithGroundingLinks(ep.content.semioticTouchpoints!);
      assert.equal(
        enriched.object.sourceUri,
        undefined,
        `Expected native Mimi instrument on ${ep.slug} NOT to fall back to a Google search URL`
      );
      const dest = resolveSemioticObjectDestination(enriched.object, enriched.object.sourceUri);
      assert.equal(dest.kind, 'native_mimi');
      if (dest.kind === 'native_mimi') {
        assert.equal(dest.instrument.chamber, expectedChamber);
      }
    }

    // 4. Functional Treatment Emblems and Brand Space Colophon survive Public Aperture
    assert.equal(ep1.content.editorialEmblem?.symbolKey, 'biopraxis_origin');
    assert.equal(ep2.content.editorialEmblem?.symbolKey, 'haute_simulation');
    assert.equal(ep3.content.editorialEmblem?.symbolKey, 'biofragment_merge');
    assert.equal(ep1.content.issueFraction, '001 / 003');
    assert.equal(ep2.content.issueFraction, '002 / 003');
    assert.equal(ep3.content.issueFraction, '003 / 003');

    const projected1 = projectPublicAperture(ep1, { visibility: 'public' }).zine;
    assert.equal(projected1.content.editorialEmblem?.code, 'TN-OL-01');
    assert.equal(projected1.content.brandSpaceColophon?.permissions.length, 3);
    assert.equal(projected1.content.publisherHeader, 'OMNI LOOP HOUSE PRESS');
    assert.equal(projected1.content.issueFraction, '001 / 003');

    // 5. Brand Space Commission Brief generator formats cleanly
    const brief = buildBrandSpaceCommissionBrief({
      houseName: 'Atelier Solstice',
      seasonOrRelease: 'AW 2026',
      modules: ['Signature Monograph', 'Darkroom Treatment Pack'],
      permissionPosture: 'full_composable',
      notes: 'Custom porcelain monogram emblem',
    });
    assert.match(brief, /Atelier Solstice/);
    assert.match(brief, /AW 2026/);
    assert.match(brief, /Viewable · Collectible · Composable/);
    assert.match(brief, /Custom porcelain monogram emblem/);
  });

  it('10. Versioned MonographEnclosureManifest, suite enclosure aggregation, four-action vocabulary, and Studio handoff payloads work cleanly and survive Public Aperture', () => {
    const collections = getCuratedCollections({ includeDrafts: true });
    const dollSuite = collections.find((c) => c.slug === 'omni-loop-cult')!;
    assert.ok(dollSuite, 'Expected omni-loop-cult Doll Suite collection');
    assert.equal(dollSuite.previewClassification, 'preview_edition');
    assert.equal(dollSuite.emblemSymbolKey, 'house_press_aperture');

    const editions = getCuratedCollectionEditions(dollSuite.id, { includeDrafts: true });
    assert.equal(editions.length, 3);
    const ep1 = editions[0];

    // 1. Edition enclosure manifest + Public Aperture survival
    const enc1 = buildMonographEnclosureManifest(ep1);
    assert.equal(enc1.urn, 'urn:mimi:enclosure:omni-loop-001-origin-fragment@v1');
    assert.equal(enc1.permissions.viewable, true);
    assert.equal(enc1.permissions.collectible, true);
    assert.equal(enc1.permissions.composable, true);
    assert.equal(enc1.permissions.forkable, true);
    assert.ok(enc1.treatmentRecipeIds.includes('omni_biopraxis_origin'));
    assert.ok((enc1.wardrobeCues?.length || 0) >= 1);

    const projected1 = projectPublicAperture(ep1, { visibility: 'public' }).zine;
    assert.equal(projected1.content.enclosure?.urn, enc1.urn);
    assert.equal(projected1.content.enclosure?.permissions.forkable, true);

    // 2. Suite-level complete enclosure aggregates all 3 treatments, 3 casting scenes, and 2 Foundry presets
    const recipes = getCuratedTreatmentRecipes();
    const suiteEnc = buildCollectionSuiteEnclosure({
      collection: dollSuite,
      editions,
      packRecipes: recipes,
    });
    assert.equal(suiteEnc.urn, 'urn:mimi:enclosure:suite:omni-loop-cult@v2');
    assert.equal(suiteEnc.treatmentRecipeIds.length, 3);
    assert.equal(suiteEnc.castingSceneIds?.length, 3);
    assert.equal(suiteEnc.foundryPresetIds?.length, 2);

    // 3. Four-action vocabulary honors permission locks cleanly
    const actionsEnabled = resolveReaderFourActions({
      enclosure: enc1,
      isSavedToPocket: true,
      isInstrumentsAcquired: false,
    });
    assert.deepEqual(
      actionsEnabled.map((a) => a.kind),
      ['collect', 'acquire_instruments', 'reinterpret', 'fork_edition']
    );
    assert.equal(actionsEnabled[0].isCompleted, true);
    assert.equal(actionsEnabled[3].enabled, true);

    const readOnlyEnc = {
      ...enc1,
      permissions: { ...enc1.permissions, forkable: false },
    };
    const actionsLocked = resolveReaderFourActions({ enclosure: readOnlyEnc });
    assert.equal(actionsLocked[3].enabled, false);
    assert.ok(actionsLocked[3].disabledReason?.includes('read-only'));

    // 4. Reinterpret & Fork Edition handoff payloads retain immutable attribution and plate outline
    const reinterpretPayload = buildEnclosureHandoffPayload({
      mode: 'reinterpret',
      zine: ep1,
      enclosure: enc1,
    });
    assert.equal(reinterpretPayload.mode, 'reinterpret');
    assert.equal(reinterpretPayload.enclosureUrn, enc1.urn);
    assert.ok(reinterpretPayload.attributionNote.includes('The Biofragment Merge'));

    const forkPayload = buildEnclosureHandoffPayload({
      mode: 'fork_edition',
      zine: ep1,
      enclosure: enc1,
    });
    assert.equal(forkPayload.mode, 'fork_edition');
    assert.equal(forkPayload.forkedDraftTitle, 'The Biofragment Merge (Private Fork)');
    assert.ok((forkPayload.plateOutline?.length || 0) >= 3);
  });
});




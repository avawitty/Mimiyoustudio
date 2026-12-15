import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import type { ZineMetadata, TailorCalibrationInput } from '../src/types';
import {
  applyEditorialPreset,
  derivePresentationFromTailorCalibration,
  normalizeEditorialPresentation,
  resolveEditorialPresentationTokens,
} from '../src/utils/editorialPresentation';
import { buildA4ArchivalMonographHtml } from '../src/utils/exportRenderer';
import { buildEditionManifestFromZine } from '../src/services/localArchive';
import { projectPublicAperture } from '../src/utils/publicAperture';
import {
  CANONICAL_MIMI_ORIGIN,
  CANONICAL_SITE_IDS,
  buildEditReportJsonLd,
  buildPublicPublicationJsonLd,
  buildPublicationScriptTag,
  evaluateSemanticEditionEligibility,
  serializeJsonLdForScript,
} from '../src/utils/semanticGraph';
import { buildSemanticEditionJsonLdExport } from '../src/utils/exportUtils';
import {
  applyEvidenceDecision,
  buildEditionRegisterEntry,
  compileContinuityBuildBrief,
  mapMioToEvidenceEntry,
  recordEditionRegisterEntry,
  recordExposureEvent,
  revokeExposureForEdition,
} from '../src/utils/crossChamberContinuity';
import {
  TWELVE_CREATIVE_INSTRUMENTS,
  auditEditionInstruments,
  regenerateSingleInstrument,
  resolveSafeInstrumentFallbacks,
} from '../src/utils/creativeInstruments';
import { mimiIntelligenceService } from '../src/services/mimiIntelligenceService';
import { createPublicationFixtureServer as createMimiServer, publishFixture } from './publication-fixtures';

function makeSampleZine(overrides: Partial<ZineMetadata> = {}): ZineMetadata {
  const base: ZineMetadata = {
    id: 'zine_nov20_001',
    userId: 'creator_01',
    userHandle: 'atelier_muse',
    title: 'Porcelain & Shadow: Quiet Luxury Notes',
    subtitle: 'Architectural restraint in contemporary monograph craft',
    tone: 'Chic',
    timestamp: Date.parse('2026-11-20T12:00:00.000Z'),
    likes: 12,
    isPublic: true,
    visibility: 'public',
    slug: 'porcelain-and-shadow',
    revisionNumber: 3,
    publicationDate: '2026-11-20T12:00:00.000Z',
    authorCredit: 'Ava W.',
    tags: ['monograph', 'porcelain', 'architecture', 'private_draft_secret'],
    disciplines: ['editorial design', 'visual culture'],
    coverImageUrl: 'https://www.mimi.you/assets/sample-cover.jpg',
    editorialPresentation: applyEditorialPreset('asymmetric-monograph', {
      source: 'tailor-default',
    }),
    content: {
      title: 'Porcelain & Shadow: Quiet Luxury Notes',
      oracular_mirror: 'Restraint is not emptiness; it is deliberate proportion.',
      expanded_reflection:
        'A quiet study of tactile paperspace, asymmetric plates, and editorial cadence.',
      archetype_identity: 'The Archival Monographist',
      tombstone: {
        title: 'Porcelain & Shadow',
        accession_note: 'LOG_NOV20',
        materials: 'Unbleached linen, porcelain matte stock',
        temporal_range: 'Contemporary Continuum',
        source: 'Mimi Editorial Atelier',
      },
      voiceoverScript: 'A quiet study of proportion, linen, and shadow.',
      ambientDirection: 'Minimalist chamber felt piano at 64 BPM.',
      seedPrompt: 'PRIVATE_SEED_PROMPT_SHOULD_NEVER_LEAK',
      provocation: 'What happens when a publication refuses to hurry the eye?',
      structuralConclusion: 'Proportion outlasts noise.',
      editorialPresentation: applyEditorialPreset('asymmetric-monograph', {
        source: 'tailor-default',
      }),
      editorialBlueprint: {
        editorialRegister: 'Asymmetric archival monograph',
        actCount: 2,
        activeInstruments: {
          cover: { status: 'active', rationale: 'Primary cover facade' },
          editorialActs: { status: 'active', rationale: 'Two-act literary pacing' },
          semiotics: { status: 'active', rationale: 'Material lexicon plate' },
        },
        instrumentBriefs: {
          culturalAtlasFocus: 'Tactile minimalism and spatial rhythm',
          semioticsFocus: 'Paperspace and linen materiality',
          actsArc: ['Act I: Linen & Margin', 'Act II: Limestone Counterpoint'],
          screenwriterTension: 'Archive calm versus digital velocity',
          conclusionMandate: 'Proportion outlasts noise.',
        },
      } as any,
      pages: [
        {
          pageNumber: 1,
          headline: 'Act I: Unbleached Linen & Margin',
          subhead: 'Tactile Proportions',
          bodyCopy:
            'Approved literary prose paragraph one.\n\nApproved literary prose paragraph two with untouched cadence.',
          imagePrompt: 'Soft daylight across unbleached linen paper and limestone.',
          layoutType: 'split-image-text',
          customLayout: {
            backgroundColor: '#FAF8F5',
            elements: [
              {
                id: 'el_manual_1',
                type: 'text',
                content: 'Manual plate annotation',
                style: {
                  top: 18,
                  left: 12,
                  width: 34,
                  height: 12,
                  zIndex: 4,
                },
              },
            ],
          },
        },
        {
          pageNumber: 2,
          headline: 'Act II: Limestone Counterpoint',
          subhead: 'Spatial Rhythm',
          bodyCopy: 'Second act approved essay examining silence between photographic plates.',
          imagePrompt: 'Limestone gallery corridor in late afternoon shadow.',
          layoutType: 'editorial-spread',
        },
      ],
      semioticTouchpoints: {
        object: {
          title: 'Unbleached Linen Folio',
          category: 'Material Artifact',
          aestheticFunction: 'Grounds visual pacing across spreads',
        },
        lexicon: {
          term: 'Paperspace',
          etymology: 'Editorial typography',
          definition: 'Intentional unprinted margin around plate and text.',
          whyItMatters: 'Anchors calm rhythm across spreads.',
        },
        inquiry: {
          fieldOrTopic: 'Archival Typography',
          guidingQuestion: 'How does margin proportion regulate reader tempo?',
        },
      } as any,
      screenwritePlate: {
        id: 'scr_1',
        sceneHeading: 'INT. LIMESTONE ARCHIVE - MORNING',
        sensoryAtmosphere: 'Cool chalk dust and quiet paper rustle',
        actions: ['She lays Plate I left of center.'],
        dialogue: [],
      } as any,
      conclusionPlate: {
        id: 'conc_1',
        title: 'On Durable Calm',
        centralQuestionRevisited: 'Why does deliberate white space hold attention longer?',
        keyDiscoveries: ['Asymmetry creates active visual repose.'],
        unresolvedTensions: ['Digital scrolling versus paginated spreads.'],
        finalEditorialObservation: 'A durable layout lets the work breathe.',
      },
    },
  };

  return {
    ...base,
    ...overrides,
    content: {
      ...base.content,
      ...(overrides.content || {}),
    },
  };
}

// ============================================================================
// MIMI-01: Adaptive Editorial Layout Restoration
// ============================================================================
test('MIMI-01: Tailor calibration derives and propagates EditorialPresentation without mutating semantic copy', () => {
  const tailorCal: TailorCalibrationInput = {
    culturalLineage: ['Swiss monograph', 'Quiet luxury'],
    materiality: ['unbleached linen', 'travertine'],
    narrativeRegister: ['Measured literary essay'],
    chromatics: {
      palette: ['#FAF8F5', '#1C1917', '#109E6C'],
      temperature: 'warm',
      contrast: 'restrained',
    } as any,
    composition: {
      typography: 'Archival Book Serif',
      spacing: 'Balanced',
      symmetry: 78,
      imageToTextRatio: 56,
      imageCadence: 'paired-spread',
      layoutPreset: 'balanced-folio',
      readingMode: 'spread',
    },
    visualVocabulary: ['travertine', 'porcelain'],
    creativeBoundaries: ['no neon glow'],
  };

  const derived = derivePresentationFromTailorCalibration(tailorCal);
  assert.equal(derived.preset, 'balanced-folio');
  assert.equal(derived.typography, 'book-serif');
  assert.equal(derived.spacing, 'balanced');
  assert.equal(derived.symmetry, 78);
  assert.equal(derived.imageToTextRatio, 56);
  assert.equal(derived.imageCadence, 'paired-spread');
  assert.equal(derived.readingMode, 'spread');

  // Non-destructive restyling preserves approved copy & manual customLayout
  const original = makeSampleZine({ editorialPresentation: derived });
  const restyledPresentation = applyEditorialPreset('dossier-broadsheet', {
    source: 'reader-restyle',
    preserveReadingMode: 'spread',
  });
  const restyled: ZineMetadata = {
    ...original,
    editorialPresentation: restyledPresentation,
    content: {
      ...original.content,
      editorialPresentation: restyledPresentation,
    },
  };

  assert.equal(restyled.content.pages[0].bodyCopy, original.content.pages[0].bodyCopy);
  assert.deepEqual(restyled.content.pages[0].customLayout, original.content.pages[0].customLayout);
  assert.equal(restyled.editorialPresentation?.preset, 'dossier-broadsheet');
  assert.equal(restyled.editorialPresentation?.readingMode, 'spread');

  // Manifest & Public Aperture preserve editorialPresentation, editorialBlueprint, and customLayout
  const manifest = buildEditionManifestFromZine(restyled, 'public');
  assert.equal(manifest.editorialPresentation?.preset, 'dossier-broadsheet');
  const actOnePlate = manifest.plates.find((p) =>
    (p.headline || '').includes('Act I: Unbleached Linen')
  );
  assert.ok(actOnePlate, 'Act I plate must exist in manifest');
  assert.deepEqual(actOnePlate?.customLayout, original.content.pages[0].customLayout);

  const projected = projectPublicAperture(restyled, { visibility: 'public' });
  assert.equal(projected.zine.editorialPresentation?.preset, 'dossier-broadsheet');
  assert.ok(projected.zine.content.editorialBlueprint, 'editorialBlueprint must survive public aperture');
  assert.deepEqual(
    projected.zine.content.pages[0].customLayout,
    original.content.pages[0].customLayout
  );
  assert.equal(projected.zine.content.seedPrompt, undefined, 'private seedPrompt must be stripped');
});

test('MIMI-01: Print-ready A4 HTML export honors EditorialPresentation tokens and omits interactive chrome', () => {
  const zine = makeSampleZine({
    editorialPresentation: normalizeEditorialPresentation({
      preset: 'balanced-folio',
      typography: 'atelier-sans',
      spacing: 'compact',
      symmetry: 80,
      imageCadence: 'paired-spread',
      imageToTextRatio: 55,
      readingMode: 'scroll',
    }),
  });
  const tokens = resolveEditorialPresentationTokens(zine.editorialPresentation);
  assert.equal(tokens.isCenteredMasthead, true);
  assert.equal(tokens.spacing.printPaddingMm, '12mm');

  const manifest = buildEditionManifestFromZine(zine, 'public');
  const html = buildA4ArchivalMonographHtml(manifest);
  assert.match(html, /@media print/);
  assert.match(html, /button,\s*nav,\s*\.no-print\s*\{\s*display:\s*none\s*!important;/);
  assert.match(html, /\.a4-sheet:last-of-type\s*\{\s*break-after:\s*auto;\s*page-break-after:\s*auto;/);
  assert.match(html, /min-height:\s*auto;/);
  assert.match(html, /padding:\s*12mm;/);
  assert.match(html, /text-align:\s*center;/);
  assert.ok(!html.includes('PRIVATE_SEED_PROMPT_SHOULD_NEVER_LEAK'));
});

// ============================================================================
// MIMI-02 & MIMI-03: Canonical Site + Publication Semantic Graph & Export (.jsonld)
// ============================================================================
test('MIMI-02 & MIMI-03: Canonical PublicationIssue JSON-LD uses single builder and enforces strict privacy gating', () => {
  const zine = makeSampleZine();
  const manifest = buildEditionManifestFromZine(zine, 'public');

  const graph = buildPublicPublicationJsonLd({
    zine,
    manifest,
    visibility: 'public',
    isPersisted: true,
    slug: 'porcelain-and-shadow',
  });

  assert.equal(graph['@context'], 'https://schema.org');
  const issue = graph['@graph'][0];
  assert.equal(issue['@type'], 'PublicationIssue');
  assert.equal(issue['@id'], 'https://www.mimi.you/z/porcelain-and-shadow#publication');
  assert.equal(issue.url, 'https://www.mimi.you/z/porcelain-and-shadow');
  assert.deepEqual(issue.isPartOf, { '@id': CANONICAL_SITE_IDS.periodical });
  assert.deepEqual(issue.publisher, { '@id': CANONICAL_SITE_IDS.organization });
  assert.deepEqual(issue.sdPublisher, { '@id': CANONICAL_SITE_IDS.application });
  assert.equal(issue.version, 'rev-3');
  assert.equal(issue.issueNumber, '3');

  // No private keyword leakage
  const serialized = JSON.stringify(graph);
  assert.ok(!serialized.includes('PRIVATE_SEED_PROMPT_SHOULD_NEVER_LEAK'));
  assert.ok(!serialized.includes('private_draft_secret'));

  // Export Chamber Semantic Edition (.jsonld) produces identical graph via the same canonical builder
  const exportedGraph = buildSemanticEditionJsonLdExport({
    manifest,
    zine,
    isPersisted: true,
  });
  assert.deepEqual(exportedGraph, graph);

  // Strict privacy & persistence rejections (private, clique, draft, empty are blocked; Model A allows persisted unlisted /s/ links)
  for (const vis of ['private', 'clique', 'draft', ''] as const) {
    const check = evaluateSemanticEditionEligibility({
      visibility: vis,
      slug: 'porcelain-and-shadow',
      isPersisted: true,
      title: zine.title,
    });
    assert.equal(check.eligible, false, `visibility "${vis}" must be rejected`);
  }

  // Unpersisted public draft must also be rejected
  assert.throws(
    () =>
      buildPublicPublicationJsonLd({
        zine,
        manifest,
        visibility: 'public',
        isPersisted: false,
      }),
    /persisted/i
  );

  // Unlisted /s/shr_ token URLs are strictly excluded from search indexing & JSON-LD
  const unlistedCheck = evaluateSemanticEditionEligibility({
    visibility: 'unlisted',
    slug: 'porcelain-and-shadow',
    isPersisted: true,
    publishedUrl: 'https://www.mimi.you/s/shr_secret123',
    title: zine.title,
  });
  assert.equal(unlistedCheck.eligible, false);

  // XSS-safe script serialization
  const xssZine = makeSampleZine({
    title: 'Safe </script><script>alert(1)</script> Monograph',
  });
  const xssGraph = buildPublicPublicationJsonLd({
    zine: xssZine,
    visibility: 'public',
    isPersisted: true,
    slug: 'safe-monograph',
  });
  const tag = buildPublicationScriptTag(xssGraph);
  assert.ok(!tag.includes('</script><script>'));
  assert.match(tag, /id="mimi-publication-schema"/);

  // EmbedPreviewModal reuses canonical semanticGraph builder (no duplicate generator)
  const embedSrc = fs.readFileSync(
    path.resolve('src/components/EmbedPreviewModal.tsx'),
    'utf8'
  );
  assert.match(embedSrc, /buildEditReportJsonLd/);
  const editReview = buildEditReportJsonLd({
    id: 'rep_1',
    title: 'Porcelain Study',
    subtitle: 'Objects of restraint',
    editorialThesis: 'Quiet craft persists.',
    embedToken: 'porcelain-study',
    createdAt: Date.now(),
    productMentions: [],
  } as any);
  assert.equal(editReview['@type'], 'Review');
  assert.equal((editReview.publisher as any)['@id'], CANONICAL_SITE_IDS.organization);
  assert.ok(!serializeJsonLdForScript(editReview).includes('<script'));
});

test('MIMI-02 & MIMI-03: Live Express server serves canonical semantic.jsonld ONLY for persisted public editions', async (t) => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mimi-semantic-srv-'));
  const storePath = path.join(tmpDir, 'publications.json');
  t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));

  const server = await createMimiServer({
    serveFrontend: false,
    publicationStorePath: storePath,
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise<void>((resolve) => server.close(() => resolve())));

  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  const publicZine = makeSampleZine();
  const privateZine = makeSampleZine({
    id: 'zine_private_002',
    slug: 'private-diary-notes',
    title: 'Private Studio Diary',
    visibility: 'private',
    isPublic: false,
  });

  const pubRes = await publishFixture(`${baseUrl}/api/publications/publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      slug: 'porcelain-and-shadow',
      visibility: 'public',
      zine: publicZine,
    }),
  });
  assert.equal(pubRes.status, 200);

  const privRes = await publishFixture(`${baseUrl}/api/publications/publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      slug: 'private-diary-notes',
      visibility: 'private',
      zine: privateZine,
    }),
  });
  assert.equal(privRes.status, 200);

  // Public persisted edition returns 200 application/ld+json matching canonical builder
  const semPublicRes = await fetch(`${baseUrl}/api/publications/porcelain-and-shadow/semantic.jsonld`);
  assert.equal(semPublicRes.status, 200);
  assert.match(semPublicRes.headers.get('content-type') || '', /application\/ld\+json/);
  const semJson = (await semPublicRes.json()) as any;
  assert.equal(semJson['@graph'][0]['@type'], 'PublicationIssue');
  assert.equal(
    semJson['@graph'][0]['@id'],
    `${CANONICAL_MIMI_ORIGIN}/z/porcelain-and-shadow#publication`
  );
  assert.ok(!JSON.stringify(semJson).includes('PRIVATE_SEED_PROMPT_SHOULD_NEVER_LEAK'));

  // Private edition returns 404 (no existence oracle) and emits zero private metadata
  const semPrivRes = await fetch(`${baseUrl}/api/publications/private-diary-notes/semantic.jsonld`);
  assert.equal(semPrivRes.status, 404);
  const privBody = await semPrivRes.text();
  assert.ok(!privBody.includes('Private Studio Diary'));

  // Missing edition returns 404
  const semMissingRes = await fetch(`${baseUrl}/api/publications/non-existent-slug/semantic.jsonld`);
  assert.equal(semMissingRes.status, 404);
});

// ============================================================================
// MIMI-04: Cross-Chamber Intelligence & Continuity
// ============================================================================
test('MIMI-04: Provenance separation, approve/correct/reject/revoke, and Build Brief compilation', async () => {
  const ownerId = `owner_continuity_${Date.now()}`;
  mimiIntelligenceService.setActiveOwner(ownerId);

  const srcRecord = await mimiIntelligenceService.ingest({
    ownerId,
    text: 'Travertine plinth photographed in morning light.',
    chamberOrigin: 'Pocket',
  });
  const proposals = await mimiIntelligenceService.analyze(srcRecord.mio.id);
  assert.ok(proposals.length >= 1);

  // First proposal stays pending (unapproved interpretation) — must be excluded from Build Brief
  const pendingProposal = proposals[0].mio;

  // Correct the second proposal (or source) into creator-authored statement
  const targetForCorrection = proposals[1]?.mio || srcRecord.mio;
  const correctedRes = await mimiIntelligenceService.correctMio(
    targetForCorrection.id,
    'Creator-authored preference for quiet limestone textures.'
  );
  assert.equal(correctedRes.mio.lifecycle, 'approved');
  assert.equal(
    correctedRes.mio.content.text,
    'Creator-authored preference for quiet limestone textures.'
  );

  const allMios = mimiIntelligenceService.getAllMios(ownerId);
  const brief = compileContinuityBuildBrief({
    ownerId,
    mios: allMios,
  });

  assert.ok(brief.authoredDirectives.length >= 1);
  if (proposals.length > 1) {
    assert.ok(brief.excludedEntryIds.includes(pendingProposal.id));
  }

  // Revoke consent immediately removes item from retrieval and Build Brief
  await mimiIntelligenceService.revokeMio(srcRecord.mio.id, 'Creator revoked consent');
  const retrievedAfterRevoke = await mimiIntelligenceService.retrieve(
    'Travertine plinth',
    undefined,
    ownerId
  );
  assert.equal(
    retrievedAfterRevoke.some((ctx) => ctx.mio.id === srcRecord.mio.id),
    false,
    'Revoked MIO must never re-enter retrieval'
  );

  // EvidenceLedgerEntry explicit decisions
  const entry = mapMioToEvidenceEntry(pendingProposal);
  assert.equal(entry.provenanceLayer, 'inferred_interpretation');
  const rejected = applyEvidenceDecision(entry, 'reject', { note: 'Not aligned' });
  assert.equal(rejected.decisionStatus, 'rejected');

  // Edition Register + Exposure Ledger + Revocation
  const zine = makeSampleZine();
  const regEntry = buildEditionRegisterEntry(zine, null, true);
  assert.equal(regEntry.canonicalUrl, 'https://www.mimi.you/z/porcelain-and-shadow');
  recordEditionRegisterEntry(ownerId, regEntry);
  const exposure = recordExposureEvent(ownerId, {
    editionId: zine.id,
    slug: 'porcelain-and-shadow',
    surface: 'semantic_jsonld',
    visibility: 'public',
  });
  assert.equal(exposure.surface, 'semantic_jsonld');
  const afterRevoke = revokeExposureForEdition(ownerId, zine.id, 'Unpublished by creator');
  assert.ok(Array.isArray(afterRevoke));
});

// ============================================================================
// MIMI-05: Creative Instrument Completeness (12 Instruments + Selective Refresh)
// ============================================================================
test('MIMI-05: 12-instrument registry audits completeness, blocks unauthorized celestial injection, and selectively refreshes one instrument', () => {
  assert.equal(TWELVE_CREATIVE_INSTRUMENTS.length, 12);

  const zine = makeSampleZine();
  const audit = auditEditionInstruments(zine);
  assert.equal(audit.instrumentCount, 12);
  assert.equal(audit.unauthorizedCelestialBlocked, true);
  assert.equal(audit.presentationDecoupled, true);
  assert.deepEqual(audit.issues, []);

  // Unauthorized celestial plate with fabricated sunSign is flagged
  const badCelestial = makeSampleZine({
    content: {
      ...zine.content,
      celestialCalibration: {
        isIncluded: true,
        isUserAuthorized: false,
        sunSign: 'Scorpio',
        risingSign: 'Libra',
        moonSign: 'Pisces',
        title: 'Fabricated',
        interpretation: 'Should never be injected without authorization',
      } as any,
    },
  });
  const badAudit = auditEditionInstruments(badCelestial);
  assert.equal(badAudit.unauthorizedCelestialBlocked, false);

  // Selective regeneration updates ONLY target instrument without mutating approved acts or presentation
  const refreshed = regenerateSingleInstrument(zine, 'conclusion', {
    seedSuffix: 'revised framing',
  });
  assert.deepEqual(refreshed.content.pages, zine.content.pages);
  assert.deepEqual(refreshed.content.screenwritePlate, zine.content.screenwritePlate);
  assert.deepEqual(refreshed.editorialPresentation, zine.editorialPresentation);
  assert.ok(refreshed.content.conclusionPlate?.title);

  // Safe fallbacks resolve cleanly when optional instruments are omitted
  const minimalZine = makeSampleZine({
    content: {
      ...zine.content,
      semioticTouchpoints: undefined,
      screenwritePlate: undefined,
      conclusionPlate: undefined,
      celestialCalibration: undefined,
    },
  });
  const fallbacks = resolveSafeInstrumentFallbacks(minimalZine);
  assert.ok(fallbacks.semioticTouchpoints);
  assert.ok(fallbacks.screenwritePlate);
  assert.ok(fallbacks.conclusionPlate);
  assert.equal(fallbacks.celestialCalibration.includedInPublication, false);
});

test('Scry -> Tailor Cultural Lineage bridge removes hardcoded chips and surfaces real Scry findings', async () => {
  const { deriveScryLineageSuggestions } = await import('../src/utils/scryLineageBridge');
  const tailorSrc = fs.readFileSync(path.resolve('src/components/TailorChamber.tsx'), 'utf8');
  for (const legacyChip of [
    '2015 POP CULTURE',
    'MKULTRA ROCOCO',
    'GIGI CULT',
    'PERSIAN CATS',
    'PSYCHOPOMP LITERATURE',
  ]) {
    assert.ok(
      !tailorSrc.includes(legacyChip),
      `Legacy hardcoded chip "${legacyChip}" must be removed from TailorChamber`
    );
  }

  const suggestions = deriveScryLineageSuggestions([
    {
      id: 'f_rejected',
      title: 'Rejected Movement',
      creatorOrEra: '1980s',
      approvalState: 'rejected',
      createdAt: 300,
      updatedAt: 300,
    } as any,
    {
      id: 'f_pending',
      title: 'Japanese Metabolist Architecture',
      creatorOrEra: '1960s Tokyo',
      approvalState: 'pending',
      createdAt: 200,
      updatedAt: 200,
    } as any,
    {
      id: 'f_approved',
      title: 'Arte Povera',
      creatorOrEra: 'Late 1960s Italy',
      approvalState: 'approved',
      createdAt: 100,
      updatedAt: 100,
    } as any,
  ]);

  assert.equal(suggestions.length, 2);
  assert.equal(suggestions[0].label, 'Arte Povera', 'Approved Scry findings rank first');
  assert.equal(suggestions[0].era, 'Late 1960s Italy');
  assert.equal(suggestions[1].label, 'Japanese Metabolist Architecture');
});


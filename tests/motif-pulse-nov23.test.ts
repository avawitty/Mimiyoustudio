import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDialecticEvolutionTimeline } from '../src/utils/dialecticEvolution';
import { AudioSessionController } from '../src/utils/audioSessionController';
import {
  buildDefaultLexiconSeed,
  buildLexiconDirectiveBlock,
  partitionLexiconForDossier,
  transitionLexiconRecord,
} from '../src/utils/unratifiedLexicon';
import {
  buildSovereignManuscriptPackage,
  reconstructSovereignManuscript,
} from '../src/utils/sovereignManuscript';
import type {
  AestheticDossierRecord,
  PublicationEditionManifest,
  ZineMetadata,
} from '../src/types';

function makeDossier(overrides: Partial<AestheticDossierRecord> = {}): AestheticDossierRecord {
  return {
    id: 'dossier_evo_1',
    ownerId: 'uid_test_1',
    version: 3,
    versionLabel: 'v3.0',
    statement: 'Taste is private infrastructure made legible.',
    dimensions: {
      formal: {
        palette: [{ hex: '#141413', name: 'Ink', role: 'Primary' }],
        textures: ['Raw Linen'],
        composition: { rule: 'Swiss grid', ratio: '3:4', typography: 'Serif' },
        contrast: 76,
        warmth: 42,
        saturation: 25,
      },
      atmospheric: {
        temperature: 'cool',
        tension: 64,
        theatricality: 30,
        softness: 40,
        keywords: ['archival'],
      },
      cultural: { lineages: [], cinemaMusicCitations: [] },
      symbolic: { motifs: [], metaphors: [] },
    },
    dialectics: [
      {
        id: 'dia_1',
        poleA: 'Forensic Taxonomy',
        poleB: 'Intimate Poetics',
        balance: 64,
        notes: 'Empirical framing holding memory.',
        status: 'active',
      },
    ],
    idiomaticSyntheses: [
      {
        id: 'syn_1',
        title: 'Forensic Taxonomy ⇄ Intimate Poetics',
        poleA: 'Forensic Taxonomy',
        poleB: 'Intimate Poetics',
        balance: 64,
        synthesis: 'Cataloging language softened by personal recollection.',
        idiomSignature: 'Declarative colon lead-ins',
        evidenceSources: ['Account Dossier'],
        grounding: 'corroborated',
        sourceOrigin: 'account',
      },
    ],
    boundaries: [],
    provenanceLinks: [],
    reusableDirectives: [],
    updatedAt: 1700300000000,
    ...overrides,
  };
}

test('buildDialecticEvolutionTimeline builds strictly ordered time-series from snapshots and live dossier', () => {
  const snap1 = makeDossier({
    version: 1,
    versionLabel: 'v1.0',
    updatedAt: 1700100000000,
    idiomaticSyntheses: [
      {
        id: 'syn_1',
        title: 'Forensic Taxonomy ⇄ Intimate Poetics',
        poleA: 'Forensic Taxonomy',
        poleB: 'Intimate Poetics',
        balance: 42,
        synthesis: 'Early archival leaning.',
        idiomSignature: 'Clipped notes',
        evidenceSources: ['Snapshot v1.0'],
        grounding: 'corroborated',
        sourceOrigin: 'account',
      },
    ],
  });

  const snap2 = makeDossier({
    version: 2,
    versionLabel: 'v2.0',
    updatedAt: 1700200000000,
    idiomaticSyntheses: [
      {
        id: 'syn_1',
        title: 'Forensic Taxonomy ⇄ Intimate Poetics',
        poleA: 'Forensic Taxonomy',
        poleB: 'Intimate Poetics',
        balance: 54,
        synthesis: 'Mid-season equilibrium.',
        idiomSignature: 'Balanced clauses',
        evidenceSources: ['Snapshot v2.0'],
        grounding: 'corroborated',
        sourceOrigin: 'account',
      },
    ],
  });

  const live = makeDossier();
  const series = buildDialecticEvolutionTimeline({
    dossier: live,
    snapshots: [snap2, snap1], // intentionally unsorted
    now: 1700300000000,
  });

  assert.equal(series.length, 1);
  assert.equal(series[0].points.length, 3);
  assert.equal(series[0].points[0].balance, 42);
  assert.equal(series[0].points[1].balance, 54);
  assert.equal(series[0].points[2].balance, 64);
  assert.equal(series[0].deltaFromOrigin, 22);
  assert.ok(series[0].points[0].timestamp < series[0].points[1].timestamp);
  assert.ok(series[0].points[1].timestamp < series[0].points[2].timestamp);
});

test('Acoustic Aperture enforces single capture lock, blocks duplicate transcripts, and stores approved transcript recall', () => {
  const controller = new AudioSessionController();

  // First instrument acquires lock routed to Scribe
  const firstLock = controller.acquireExternalLock(
    'voice_recorder_modal',
    'voice_note',
    'app_media_recorder',
    'scribe'
  );
  assert.equal(firstLock, true);
  assert.equal(controller.getState().captureDestination, 'scribe');
  assert.ok(controller.getState().sessionId);

  // Second competing mic control (Journal sticky note) is rejected
  const secondLock = controller.acquireExternalLock(
    'inline_sticky_note',
    'voice_note',
    'app_media_recorder',
    'journal'
  );
  assert.equal(secondLock, false);

  // Transcript commit deduplication blocks overlapping duplicate events
  assert.equal(controller.registerTranscriptCommit('voice_recorder_modal', 'Quiet travertine hall.'), true);
  assert.equal(controller.registerTranscriptCommit('voice_recorder_modal', 'Quiet travertine hall.'), false);

  // Approved transcript persists across lock release so Continuum/Idiolect can recall without mic reactivation
  controller.approveTranscript('Quiet travertine hall.', 'scribe', 'voice_recorder_modal');
  controller.releaseExternalLock('voice_recorder_modal');

  assert.equal(controller.getState().status, 'idle');
  assert.equal(controller.getLastApprovedTranscript()?.text, 'Quiet travertine hall.');
  assert.ok(controller.getEventLog().some((e) => e.kind === 'lock_rejected'));
  assert.ok(controller.getEventLog().some((e) => e.kind === 'transcript_duplicate_blocked'));
});

test('Unratified Lexicon preserves externalDefinition alongside studioMeaning across lifecycle transitions', () => {
  const seed = buildDefaultLexiconSeed();
  const mesopic = seed.find((r) => r.term === 'Mesopic');
  assert.ok(mesopic);
  assert.match(mesopic.externalDefinition, /photopic/i);
  assert.match(mesopic.studioMeaning, /threshold chamber/i);

  const promoted = transitionLexiconRecord(
    {
      ...mesopic,
      adoptionState: 'encountered',
      firstApprovedUse: undefined,
    },
    'adopted',
    { studioMeaning: 'Updated studio creative meaning.' }
  );

  // External definition remains intact, studio meaning updated, firstApprovedUse recorded
  assert.equal(promoted.externalDefinition, mesopic.externalDefinition);
  assert.equal(promoted.studioMeaning, 'Updated studio creative meaning.');
  assert.equal(promoted.adoptionState, 'adopted');
  assert.ok(promoted.firstApprovedUse?.zineTitle);

  const partition = partitionLexiconForDossier([promoted, seed[1]]);
  assert.equal(partition.adopted.length, 1);
  assert.equal(partition.researched.length, 1);

  const directive = buildLexiconDirectiveBlock(promoted);
  assert.match(directive, /LEXICON DIRECTIVE · MESOPIC/);
});

test('Sovereign Manuscript exports portable package with zero private leaks and round-trips under alternate presentation profile', () => {
  const zine = {
    id: 'zine_sov_01',
    userId: 'uid_private_secret_999',
    title: 'Mesopic Thresholds',
    tone: 'THE ARCHIVIST',
    slug: 'mesopic-thresholds',
    revisionNumber: 2,
    createdAt: 1700300000000,
    content: {
      archetype_identity: 'The Archivist',
      editorial_thesis: 'Receiving a signal does not automatically ratify it as knowledge.',
      color_palette: ['#FAF8F5', '#141413', '#0D7A53'],
    },
  } as unknown as ZineMetadata;

  const manifest = {
    editionId: 'ed_sov_01',
    zineId: 'zine_sov_01',
    title: 'Mesopic Thresholds',
    slug: 'mesopic-thresholds',
    provenanceCode: 'NM-SOV1',
    visibility: 'public',
    plates: [
      {
        plateNumber: 1,
        plateCode: 'P01',
        headline: 'The Mesopic Aperture',
        bodyCopy: 'Mesopic attention preserves curiosity without forcing immediate identity.',
        imagePrompt: 'Minimalist studio architecture',
        imageUrl: 'https://cdn.example.org/plate1.png',
        layoutType: 'cover',
      },
    ],
  } as unknown as PublicationEditionManifest;

  const pkg = buildSovereignManuscriptPackage({
    zine,
    manifest,
    presentationProfile: 'archival_folio',
    adoptedLexicon: buildDefaultLexiconSeed(),
  });

  assert.equal(pkg.packageFormat, 'mimi.sovereign.manuscript');
  assert.equal(pkg.privacyAudit.passed, true);
  assert.equal(pkg.privacyAudit.violations.length, 0);
  assert.equal(pkg.files.assets.externalDependencies.length, 1);
  assert.ok(pkg.files.assets.excludedPrivateMaterial.length >= 3);
  assert.ok(
    pkg.files['manuscript.json'].lexiconCallbacks?.some((c) => c.term === 'Mesopic')
  );

  // Verify raw JSON contains no private userId
  const raw = JSON.stringify(pkg);
  assert.equal(raw.includes('uid_private_secret_999'), false);

  // Reconstruct under an alternate presentation profile while preserving edition identity
  const rebuilt = reconstructSovereignManuscript(raw, 'stark_monograph');
  assert.equal(rebuilt.ok, true);
  if (!rebuilt.ok) return;
  assert.equal(rebuilt.editionId, 'ed_sov_01');
  assert.equal(rebuilt.appliedProfile, 'stark_monograph');
  assert.equal(rebuilt.plateCount, 1);
  assert.equal(rebuilt.plates[0].assetUri, 'https://cdn.example.org/plate1.png');
  assert.equal(rebuilt.privacyPassed, true);
});

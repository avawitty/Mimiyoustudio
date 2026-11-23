import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAccountDossierJsonLd,
  buildSampleAccountJsonLdTemplate,
  parseDossierJsonLd,
  synthesizeAccountDossierIntelligence,
} from '../src/utils/dossierIntelligence';
import type {
  AestheticDossierRecord,
  LinguisticSignatureRecord,
  UserProfile,
} from '../src/types';

function makeBaseDossier(): AestheticDossierRecord {
  return {
    id: 'dossier_test_1',
    ownerId: 'uid_founder_001',
    version: 1,
    versionLabel: 'v1.0',
    statement: 'An unhurried aesthetic synthesis balancing tactile restraint with luminous precision.',
    dimensions: {
      formal: {
        palette: [
          { hex: '#141413', name: 'Archival Ink', role: 'Primary Ink' },
          { hex: '#FAF8F5', name: 'Cotton Paper', role: 'Ground' },
        ],
        composition: {
          rule: 'Asymmetric Swiss grid',
          ratio: '3:4',
          typography: 'Editorial Serif & Monospace',
        },
        textures: ['Raw Linen', 'Travertine'],
        contrast: 78,
        warmth: 44,
        saturation: 28,
      },
      atmospheric: {
        temperature: 'cool',
        tension: 66,
        theatricality: 32,
        softness: 38,
        keywords: ['archival', 'chiaroscuro', 'restraint'],
      },
      cultural: {
        lineages: [
          {
            name: 'Swiss Typographic Grid',
            attribution: 'Josef Müller-Brockmann',
            era: '1950s–1960s',
            whyItMatters: 'Disciplines negative space and proportion.',
          },
        ],
        cinemaMusicCitations: ['Chris Marker — Sans Soleil'],
      },
      symbolic: {
        motifs: [
          {
            motif: 'Unfinished Hem',
            significance: 'Signals lived process over sterile polish.',
            count: 4,
            status: 'approved',
          },
        ],
        metaphors: ['Taste as private infrastructure'],
      },
    },
    dialectics: [
      {
        id: 'dia_restraint_intimacy',
        poleA: 'Archival Restraint',
        poleB: 'Sensory Intimacy',
        balance: 58,
        notes: 'Strict typographic framing holding warm, personal memory.',
        status: 'active',
      },
    ],
    boundaries: [
      {
        id: 'bnd_1',
        category: 'strict_exclusion',
        rule: 'No glossy neon gradients or corporate startup clichés',
        createdAt: 1700000000000,
      },
    ],
    provenanceLinks: [],
    reusableDirectives: [],
    updatedAt: 1700000000000,
  };
}

function makeBaseProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    uid: 'uid_founder_001',
    handle: 'avaawittkop',
    displayName: 'Ava Wittkop',
    processingMode: 'movie',
    currentSeason: 'autumnal editing',
    coreNeed: 'truth',
    tasteProfile: {
      keywords: 'semiotics, archival print, raw linen',
      inspirations: 'Chris Marker, Agnes Martin',
      dominant_archetypes: ['The Archivist', 'The Semiotician'],
    },
    celestialProfile: {
      enabled: true,
      birthDate: '1996-11-08',
      sunSign: 'Scorpio',
      moonSign: 'Aquarius',
      risingSign: 'Libra',
      isUserAuthorized: true,
    } as UserProfile['celestialProfile'],
    ...overrides,
  } as UserProfile;
}

function makeBaseLinguisticSignature(): LinguisticSignatureRecord {
  return {
    id: 'idiolect_test_1',
    userId: 'uid_founder_001',
    version: 1,
    status: 'reviewed',
    corpus: {
      sampleCount: 4,
      totalTokens: 1420,
      modalities: ['writing'],
      sampleIds: ['s1', 's2', 's3', 's4'],
      samples: [],
    },
    metrics: {
      totalTokens: 1420,
      uniqueTokens: 824,
      typeTokenRatio: 0.58,
      averageSentenceLength: 21.4,
      sentenceLengthStdDev: 6.2,
      subordinationIndex: 0.34,
      hedgingDensity: 0.015,
      nominalizationRatio: 0.14,
      punctuationCadence: {
        dashesPer1k: 9.2,
        colonsPer1k: 5.1,
        semicolonsPer1k: 2.0,
        exclamationsPer1k: 0,
        questionsPer1k: 1.8,
      },
    },
    observations: [
      {
        id: 'obs_1',
        dimension: 'cadence',
        claim: 'Periodic em-dash pivots resolve forensic clauses into aphoristic conclusions',
        explanation: 'Uses em-dashes as hinges between empirical observation and private memory.',
        evidence: [],
        userApproved: true,
      },
    ],
    semanticClusters: [
      {
        theme: 'Infrastructure of Taste',
        sampleIds: ['s1'],
        sampleExcerpts: ['Taste is private infrastructure.'],
      },
    ],
    refractions: [],
    approvedDirectives: ['Prefer declarative colon framing and low-hedge precision.'],
    updatedAt: 1700000000000,
  } as unknown as LinguisticSignatureRecord;
}

test('parseDossierJsonLd rejects empty and malformed JSON inputs cleanly', () => {
  const emptyRes = parseDossierJsonLd('   ', 'empty.jsonld');
  assert.equal(emptyRes.ok, false);

  const invalidRes = parseDossierJsonLd('{ "@context": "https://schema.org", broken', 'bad.jsonld');
  assert.equal(invalidRes.ok, false);
  if (!invalidRes.ok) {
    assert.match(invalidRes.error, /Invalid JSON syntax/i);
  }
});

test('parseDossierJsonLd extracts Person, idiomaticDialecticalSynthesis, inferences, PropertyValue, motifs, lineages, and boundaries', () => {
  const raw = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Person',
        '@id': 'https://www.mimi.you/dossier/ava#person',
        name: 'Ava Wittkop',
        alternateName: ['@avaawittkop', 'Mimi Founder'],
        description: 'Taste is private infrastructure made legible.',
        knowsAbout: ['Semiotics', 'Editorial Typography'],
        keywords: ['archival', 'tactile'],
        sameAs: ['https://www.mimi.you'],
        additionalProperty: [
          {
            '@type': 'PropertyValue',
            name: 'Idiolect Cadence',
            value: 'Prefers periodic clauses hinged by em-dashes and colon lead-ins.',
          },
          {
            '@type': 'PropertyValue',
            name: 'Strict Exclusion Boundary',
            value: 'No synthetic corporate warmth or generic motivational copy.',
          },
        ],
      },
      {
        '@type': 'DefinedTermSet',
        name: 'Idiomatic Dialectical Synthesis',
        idiomaticDialecticalSynthesis: [
          {
            poleA: 'Forensic Taxonomy',
            poleB: 'Intimate Poetics',
            balance: 62,
            idiomaticSynthesis:
              'Clinical cataloging language softened by sensory recollection, turning memory into structured archive.',
            idiomSignature: 'Indexical colon lead-ins with italicized emotional pivots',
            evidenceSources: ['Field Notes Vol. 4'],
          },
        ],
      },
      {
        '@type': 'ItemList',
        name: 'Insights',
        inferences: [
          {
            title: 'Anti-Ornament Proportion Discipline',
            category: 'aesthetic',
            insight: 'Rejects decorative clutter in favor of hairline borders and typographic hierarchy.',
            inferenceBasis: 'Declared in personal ontology JSON-LD',
            directiveHint: 'Keep surfaces quiet and single-elevation.',
          },
        ],
      },
      {
        '@type': 'CreativeWork',
        motifs: [{ motif: 'Index Card Margin', significance: 'Annotations over polish', count: 5 }],
        lineages: [{ name: 'Nouvelle Vague Essay Film', attribution: 'Chris Marker', era: '1960s–1980s' }],
      },
    ],
  });

  const result = parseDossierJsonLd(raw, 'ava_ontology.jsonld');
  assert.equal(result.ok, true);
  if (!result.ok) return;

  assert.equal(result.payload.displayName, 'Ava Wittkop');
  assert.equal(result.payload.statement, 'Taste is private infrastructure made legible.');
  assert.ok(result.payload.knowsAbout.includes('Semiotics'));
  assert.equal(result.payload.idiomaticSyntheses.length, 1);
  assert.equal(result.payload.idiomaticSyntheses[0].poleA, 'Forensic Taxonomy');
  assert.equal(result.payload.idiomaticSyntheses[0].poleB, 'Intimate Poetics');
  assert.equal(result.payload.idiomaticSyntheses[0].balance, 62);
  assert.equal(result.payload.idiomaticSyntheses[0].grounding, 'declared');
  assert.ok(result.payload.inferences.some((i) => i.title === 'Anti-Ornament Proportion Discipline'));
  assert.ok(result.payload.inferences.some((i) => i.category === 'idiolect' && i.title === 'Idiolect Cadence'));
  assert.ok(result.payload.boundaries.some((b) => b.category === 'strict_exclusion'));
  assert.ok(result.payload.motifs.some((m) => m.motif === 'Index Card Margin'));
  assert.ok(result.payload.lineages.some((l) => l.name === 'Nouvelle Vague Essay Film'));
  assert.ok(result.source.nodeCount >= 4);
});

test('synthesizeAccountDossierIntelligence computes accurate user identity, honors celestial authorization, and merges JSON-LD syntheses', () => {
  const dossier = makeBaseDossier();
  const profile = makeBaseProfile();
  const linguistic = makeBaseLinguisticSignature();

  const templateParsed = parseDossierJsonLd(buildSampleAccountJsonLdTemplate('avaawittkop'), 'template.jsonld');
  assert.equal(templateParsed.ok, true);
  if (!templateParsed.ok) return;

  const synthesized = synthesizeAccountDossierIntelligence({
    uid: 'uid_founder_001',
    profile,
    userEmail: 'avaawittkop@gmail.com',
    dossier,
    linguisticSignature: linguistic,
    zines: [
      {
        id: 'zine_1',
        title: 'Taste Is Infrastructure',
        tone: 'forensic-editorial',
        createdAt: 1700000000000,
        content: {
          archetype_identity: 'The Archivist',
          analysis: {
            recurringThemes: ['private infrastructure', 'proportion'],
            vibeIndex: ['archival quietude'],
          },
          researchIntelligence: {
            knowledgeDomains: ['Visual Semiotics'],
          },
        },
      } as never,
    ],
    savedEdits: [],
    garments: [{ id: 'g1', name: 'Raw Linen Coat', fiber: 'Raw Linen, Horn' } as never],
    capsules: [],
    specimens: [],
    anchors: [],
    scryFindings: [],
    dolls: [],
    tasteGraph: {
      nodes: [
        { id: 'n1', label: 'Swiss Grid', approvalState: 'approved' } as never,
        { id: 'n2', label: 'Brutalist Concrete', approvalState: 'proposed' } as never,
      ],
      edges: [],
    },
    jsonLdSources: [templateParsed.source],
  });

  // Accurate user identity fields
  assert.equal(synthesized.identitySummary.handle, 'avaawittkop');
  assert.equal(synthesized.identitySummary.email, 'avaawittkop@gmail.com');
  assert.equal(synthesized.identitySummary.processingMode, 'movie');
  assert.equal(synthesized.identitySummary.currentSeason, 'autumnal editing');
  assert.equal(synthesized.identitySummary.coreNeed, 'truth');
  assert.equal(synthesized.identitySummary.celestialSummary, 'Sun Scorpio · Moon Aquarius · Rising Libra');
  assert.ok(synthesized.identitySummary.activeZineTitles.includes('Taste Is Infrastructure'));

  // Idiomatic dialectical syntheses include declared JSON-LD + account calibration + user dialectics
  assert.ok(synthesized.idiomaticSyntheses.length >= 3);
  assert.ok(
    synthesized.idiomaticSyntheses.some(
      (s) => s.poleA === 'Forensic Taxonomy' && s.poleB === 'Intimate Poetics' && s.grounding === 'declared'
    )
  );
  assert.ok(
    synthesized.idiomaticSyntheses.some((s) => s.id === 'syn_account_calibration_axis')
  );

  // Emergent inferences include JSON-LD, account calibration, visual grammar, idiolect, zine recurrence, taste governance
  assert.ok(synthesized.emergentInferences.some((i) => i.sourceOrigin === 'jsonld'));
  assert.ok(synthesized.emergentInferences.some((i) => i.sourceOrigin === 'idiolect'));
  assert.ok(synthesized.emergentInferences.some((i) => i.id === 'inf_account_posture'));
  assert.ok(synthesized.emergentInferences.some((i) => i.id === 'inf_zine_archive_recurrence'));

  // Unauthorized celestial profile must NOT leak into identitySummary
  const unauthSynthesized = synthesizeAccountDossierIntelligence({
    uid: 'uid_guest_002',
    profile: makeBaseProfile({
      celestialProfile: {
        enabled: true,
        birthDate: '1996-11-08',
        sunSign: 'Scorpio',
        moonSign: null,
        risingSign: null,
        isUserAuthorized: false,
      } as UserProfile['celestialProfile'],
    }),
    dossier,
    linguisticSignature: null,
    zines: [],
    savedEdits: [],
    garments: [],
    capsules: [],
    specimens: [],
    anchors: [],
    scryFindings: [],
    dolls: [],
    tasteGraph: { nodes: [], edges: [] },
    jsonLdSources: [],
  });
  assert.equal(unauthSynthesized.identitySummary.celestialSummary, undefined);
});

test('buildAccountDossierJsonLd exports canonical Schema.org @graph that round-trips through parseDossierJsonLd', () => {
  const dossier = makeBaseDossier();
  const profile = makeBaseProfile();
  const linguistic = makeBaseLinguisticSignature();

  const intel = synthesizeAccountDossierIntelligence({
    uid: 'uid_founder_001',
    profile,
    userEmail: 'avaawittkop@gmail.com',
    dossier,
    linguisticSignature: linguistic,
    zines: [],
    savedEdits: [],
    garments: [],
    capsules: [],
    specimens: [],
    anchors: [],
    scryFindings: [],
    dolls: [],
    tasteGraph: { nodes: [], edges: [] },
    jsonLdSources: [],
  });

  const enrichedDossier: AestheticDossierRecord = {
    ...dossier,
    identitySummary: intel.identitySummary,
    idiomaticSyntheses: intel.idiomaticSyntheses,
    emergentInferences: intel.emergentInferences,
  };

  const exported = buildAccountDossierJsonLd({
    dossier: enrichedDossier,
    profile,
    linguisticSignature: linguistic,
  });

  assert.equal(exported['@context'], 'https://schema.org');
  assert.ok(Array.isArray(exported['@graph']));

  const roundTrip = parseDossierJsonLd(JSON.stringify(exported, null, 2), 'roundtrip.jsonld');
  assert.equal(roundTrip.ok, true);
  if (!roundTrip.ok) return;

  assert.equal(roundTrip.payload.displayName, 'Ava Wittkop');
  assert.ok(roundTrip.payload.idiomaticSyntheses.length >= 2);
  assert.ok(roundTrip.payload.inferences.length >= 3);
  assert.ok(roundTrip.payload.motifs.some((m) => m.motif === 'Unfinished Hem'));
  assert.ok(roundTrip.payload.lineages.some((l) => l.name === 'Swiss Typographic Grid'));
  assert.ok(roundTrip.payload.boundaries.length >= 1);
});

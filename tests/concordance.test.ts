import test from 'node:test';
import assert from 'node:assert/strict';
import type {
  EditReport,
  ResearchFinding,
  SemioticTouchpointsPlate,
  TreatmentRecipe,
  WardrobeItem,
  ZineMetadata,
} from '../src/types';
import {
  compileUniversalReferences,
  createUniversalReference,
  filterConcordanceManifestForPublicExport,
  reconcileConcordanceManifestWithOutput,
} from '../src/utils/universalReferenceCompiler';
import {
  compileEditorialThesis,
  detectEditorialDomain,
  validateEditorialRelevance,
} from '../src/utils/editorialRelevanceEngine';
import { compileAestheticSignature } from '../src/utils/signatureCompiler';
import {
  createConcordanceMotif,
  createMotifStudioCallbackReference,
  recordMotifAppearance,
} from '../src/utils/continuumMotifLineage';
import {
  buildSemioticActionProposals,
  executeApprovedSemioticAction,
  findOwnedWardrobeCorrespondence,
} from '../src/utils/semioticActionEngine';
import { buildPublicationSemanticInventory } from '../src/utils/semanticInventory';

// Minimal in-memory localStorage shim for Node test runner
const memoryStore = new Map<string, string>();
if (typeof (globalThis as any).localStorage === 'undefined') {
  (globalThis as any).localStorage = {
    getItem: (k: string) => (memoryStore.has(k) ? memoryStore.get(k)! : null),
    setItem: (k: string, v: string) => {
      memoryStore.set(k, String(v));
    },
    removeItem: (k: string) => {
      memoryStore.delete(k);
    },
    clear: () => memoryStore.clear(),
  };
}
if (typeof (globalThis as any).window === 'undefined') {
  (globalThis as any).window = { localStorage: (globalThis as any).localStorage };
}

const SAMPLE_WARDROBE: WardrobeItem[] = [
  {
    id: 'w_silk_blouse',
    title: 'Ivory Silk Department Store Blouse',
    category: 'Tops',
    brandOrMaker: 'Archive Atelier',
    status: 'owned',
    imageUrl: 'https://example.com/blouse.jpg',
    materials: '100% raw mulberry silk crepe',
    silhouette: 'Relaxed box collar',
    color: 'Ivory',
    wearCount: 14,
    userCommentary: 'Private memory: inherited from grandmother’s 1978 catalog wardrobe.',
    visibility: 'private',
    publicationAuthorized: false,
    version: 2,
    aliases: ['@SilkBlouse'],
    createdAt: '2026-10-01T00:00:00Z',
    updatedAt: '2026-11-01T00:00:00Z',
  },
  {
    id: 'w_unselected_coat',
    title: 'Unselected Cobalt Trench Coat',
    category: 'Outerwear',
    brandOrMaker: 'Unreferenced House',
    status: 'owned',
    imageUrl: '',
    materials: 'Gabardine cotton',
    silhouette: 'Belted storm flap',
    color: 'Cobalt',
    wearCount: 3,
    visibility: 'private',
    publicationAuthorized: false,
    version: 1,
    createdAt: '2026-10-02T00:00:00Z',
    updatedAt: '2026-10-02T00:00:00Z',
  },
];

const SAMPLE_TREATMENTS: TreatmentRecipe[] = [
  {
    id: 'tr_silver_01',
    catalogueCode: 'TN-004',
    name: 'Silver Halide Tungsten Dusk',
    description: 'Cool tungsten shadows with fine silver halide grain',
    parameters: {},
    version: 3,
    editInstructions: 'Preserve natural highlights; deepen shadow roll-off with subtle green-cyan cast.',
    editorialCommentary: 'Explicitly opt-in darkroom treatment.',
    machineEditSpec: {
      positiveInstructions: 'Fine 35mm silver grain, tungsten highlights, restrained shadow contrast.',
      preservationConstraints: ['Preserve subject framing and original architecture.'],
      negativeConstraints: ['Do not clip highlight details or invent artificial neon hues.'],
      compiledPrompt: 'Fine 35mm silver grain, tungsten highlights, restrained shadow contrast.',
    },
    createdAt: 1730000000000,
    updatedAt: 1730100000000,
  },
  {
    id: 'tr_unselected_02',
    catalogueCode: 'TN-009',
    name: 'Unselected Sepia Bleach Bypass',
    description: 'Should never leak into unselected zines',
    parameters: {},
    version: 1,
    createdAt: 1730000000000,
    updatedAt: 1730000000000,
  },
];

const SAMPLE_SCRY: ResearchFinding[] = [
  {
    id: 'scry_arcade_01',
    mode: 'cultural_heritage',
    query: 'cast iron commercial arcades',
    title: '19th-Century Cast-Iron Commercial Arcades',
    creatorOrEra: '1820s–1890s Paris',
    category: 'Architecture',
    retrievedEvidence: 'Glass-roofed iron passages transformed pedestrian light and display vitrines.',
    modelInterpretation: 'Precursor to modern department store atriums.',
    whyItConnects: 'Connects architectural daylighting with civic memory.',
    source: 'Bibliothèque Nationale Archive',
    createdAt: 1730000000000,
  } as unknown as ResearchFinding,
];

const SAMPLE_PREVIOUS_ZINE: ZineMetadata = {
  id: 'zine_prev_01',
  slug: 'glass-escalator-memory',
  userId: 'u_test',
  userHandle: 'archivist',
  title: 'The Glass Escalator & Quiet Display',
  tone: 'THE ARCHIVIST',
  timestamp: 1730500000000,
  likes: 0,
  revisionNumber: 2,
  isPublic: true,
  visibility: 'public',
  content: {
    title: 'The Glass Escalator & Quiet Display',
    oracular_mirror: 'Department store architecture rehearses intimacy inside civic transit.',
    expanded_reflection: 'Mirrored balustrades turn every commuter into an accidental curator.',
    pages: [],
    tombstone: {
      title: 'The Glass Escalator & Quiet Display',
      temporal_range: '2026',
      materials: 'Monograph',
      source: 'Studio',
      accession_note: 'REV 02',
    },
    voiceoverScript: '',
    ambientDirection: '',
  },
};

test('01. Universal Reference Compiler: unites Wardrobe, Darkroom, Scry, and Previous Zine without mixing identities or leaking unselected items', () => {
  const refs = [
    createUniversalReference({
      sourceType: 'wardrobe_item',
      sourceId: 'w_silk_blouse',
      sourceVersion: 2,
      displayLabel: 'Ivory Silk Department Store Blouse',
      aliasToken: '@SilkBlouse',
      intent: 'material',
      fidelity: 'literal',
      authorizedFields: ['metadata', 'directives'],
      publicationPermission: false,
    }),
    createUniversalReference({
      sourceType: 'darkroom_treatment',
      sourceId: 'tr_silver_01',
      sourceVersion: 3,
      displayLabel: 'Silver Halide Tungsten Dusk',
      aliasToken: '@TN004',
      intent: 'composition',
      fidelity: 'interpretive',
      authorizedFields: ['metadata', 'directives'],
      publicationPermission: true,
      strength: 65,
    }),
    createUniversalReference({
      sourceType: 'scry_finding',
      sourceId: 'scry_arcade_01',
      sourceVersion: 1,
      displayLabel: '19th-Century Cast-Iron Commercial Arcades',
      aliasToken: '@CommercialArcades',
      intent: 'research',
      fidelity: 'literal',
      authorizedFields: ['metadata', 'research', 'directives'],
      publicationPermission: true,
    }),
    createUniversalReference({
      sourceType: 'previous_zine',
      sourceId: 'zine_prev_01',
      sourceVersion: 2,
      displayLabel: 'The Glass Escalator & Quiet Display',
      aliasToken: '@GlassEscalator',
      intent: 'narrative',
      fidelity: 'interpretive',
      authorizedFields: ['metadata', 'directives'],
      publicationPermission: true,
    }),
    createUniversalReference({
      sourceType: 'wardrobe_item',
      sourceId: 'w_deleted_missing',
      sourceVersion: 1,
      displayLabel: 'Deleted Specimen',
      intent: 'material',
      fidelity: 'literal',
      authorizedFields: ['metadata'],
      publicationPermission: false,
    }),
  ];

  const compiled = compileUniversalReferences({
    references: refs,
    promptText: 'Explore architectural glass vitrines and @SilkBlouse memory.',
    library: {
      wardrobeItems: SAMPLE_WARDROBE,
      treatments: SAMPLE_TREATMENTS,
      scryFindings: SAMPLE_SCRY,
      previousZines: [SAMPLE_PREVIOUS_ZINE],
    },
  });

  // 4 distinct chambers resolved + 1 missing reported cleanly
  assert.equal(compiled.resolved.length, 4);
  assert.equal(compiled.missingReferences.length, 1);
  assert.equal(compiled.missingReferences[0].sourceId, 'w_deleted_missing');
  assert.equal(compiled.manifest.length, 4);

  // Distinct chamber codes without mixing identities
  assert.deepEqual(
    compiled.manifest.map((m) => m.sourceType),
    ['wardrobe_item', 'darkroom_treatment', 'scry_finding', 'previous_zine']
  );

  // Strict scope isolation: unselected Wardrobe coat & unselected Darkroom treatment NEVER appear
  assert.ok(!compiled.promptBlock.includes('Unselected Cobalt Trench Coat'));
  assert.ok(!compiled.promptBlock.includes('Unselected Sepia Bleach Bypass'));

  // Private commentary NOT authorized on Wardrobe ref -> must NOT leak into promptBlock
  assert.ok(!compiled.promptBlock.includes('grandmother’s 1978'));

  // Reconciliation marks represented outputs vs model-request-only
  const reconciled = reconcileConcordanceManifestWithOutput(compiled.manifest, {
    title: 'Cast-Iron Arcades and the Ivory Silk Department Store Blouse',
    oracular_mirror: 'Under 19th-century cast-iron commercial arcades, light softens mulberry silk.',
    expanded_reflection: 'Echoing The Glass Escalator & Quiet Display across civic vitrines.',
    pages: [],
  });
  assert.equal(reconciled[0].attributionState, 'represented_in_output');
  assert.equal(reconciled[2].attributionState, 'represented_in_output');

  // Public export strips unauthorized Wardrobe item while retaining public-permitted entries
  const publicFiltered = filterConcordanceManifestForPublicExport(reconciled);
  assert.equal(publicFiltered.publicEntries.length, 3);
  assert.equal(publicFiltered.withheldCount, 1);
  assert.ok(!publicFiltered.publicEntries.some((e) => e.sourceId === 'w_silk_blouse'));
});

test('02. Editorial Intelligence & Relevance Engine: adapts across 5 domains and detects foreign fashion leakage on non-fashion inquiries', () => {
  const domainCases: Array<{ inquiry: string; expected: string }> = [
    { inquiry: 'Brutalist concrete cantilever fenestration and travertine acoustics in civic pavilions.', expected: 'architecture' },
    { inquiry: 'Herbarium fern phyllotaxis, lichen symbiosis, and forest canopy morphology.', expected: 'botany' },
    { inquiry: 'Etymology of coastal vernacular syntax and historical lexicography in translation.', expected: 'linguistics' },
    { inquiry: 'Selvedge wool tailoring drape and archival garment construction in autumn coats.', expected: 'fashion' },
    { inquiry: 'Family scrapbook ephemera, provenance ledgers, and microfilm accession catalogues.', expected: 'archival_research' },
  ];

  for (const c of domainCases) {
    const profile = detectEditorialDomain(c.inquiry);
    assert.equal(profile.slug, c.expected, `Expected domain ${c.expected} for: ${c.inquiry}`);
    const thesis = compileEditorialThesis({ inquiryText: c.inquiry, tone: 'THE ARCHIVIST' });
    assert.equal(thesis.primaryDomain, c.expected);
    if (c.expected !== 'fashion') {
      assert.ok(thesis.antiLeakageGuardrails.some((g) => g.includes('STRICT ANTI-LEAKAGE')));
    }
  }

  // Validate foreign fashion/beauty leakage triggers failed audit on a Botany zine
  const botanyThesis = compileEditorialThesis({
    inquiryText: 'Herbarium fern phyllotaxis and moss ecological symbiosis in coastal rainforests.',
    tone: 'THE ARCHIVIST',
  });
  const contaminatedReport = validateEditorialRelevance({
    thesis: botanyThesis,
    content: {
      title: 'Coastal Moss and Clean Girl Beauty Microtrends',
      oracular_mirror: 'Botanical moss meets quiet luxury runway styling and glass skin contour.',
      expanded_reflection: 'Every leaf inspires a street style capsule wardrobe.',
      pages: [
        {
          pageNumber: 1,
          headline: 'Plate 01',
          bodyCopy: 'Runway styling and quiet luxury aesthetic microtrend notes.',
        } as any,
      ],
    },
  });
  assert.equal(contaminatedReport.passed, false);
  assert.ok(contaminatedReport.detectedDomainLeakage.length >= 2);
  assert.ok(
    contaminatedReport.recommendedRegenerations.some((r) => r.instrument === 'cultural_atlas')
  );

  // Clean, domain-grounded Architecture zine passes validation
  const archThesis = compileEditorialThesis({
    inquiryText: 'Brutalist concrete cantilever fenestration and travertine threshold acoustics.',
    tone: 'THE ARCHIVIST',
  });
  const cleanArchReport = validateEditorialRelevance({
    thesis: archThesis,
    content: {
      title: 'Cantilever & Threshold: Brutalist Masonry Acoustics',
      oracular_mirror:
        'Board-formed concrete cantilevers calibrate sound and daylight across civic corridors.',
      expanded_reflection:
        'Documentary evidence from postwar municipal pavilions contrasts tectonic permanence with lived spatial drift.',
      pages: [
        {
          pageNumber: 1,
          headline: 'Premise: Fenestration Geometry',
          bodyCopy:
            'Deep masonry reveals modulate glare along the travertine threshold, turning concrete massing into an acoustic chamber.',
        } as any,
        {
          pageNumber: 2,
          headline: 'Counter-Evidence: Weathering Patina',
          bodyCopy:
            'Rain runoff and moss settle into expansion joints, proving structural elevation never remains static.',
        } as any,
        {
          pageNumber: 3,
          headline: 'Synthesis: Spatial Drift',
          bodyCopy:
            'Archival blueprints paired with site acoustics reveal how municipal corridors absorb pedestrian cadence.',
        } as any,
      ],
      culturalAtlas: {
        movements: [{ name: 'Postwar Brutalism' }],
      } as any,
      conclusionPlate: {
        finalEditorialObservation:
          'Concrete fenestration operates simultaneously as structural load-bearer and acoustic baffle.',
        centralQuestionRevisited: 'How does monumental masonry host ephemeral daily transit?',
      } as any,
    },
  });
  assert.equal(cleanArchReport.detectedDomainLeakage.length, 0);
  assert.equal(cleanArchReport.criteria.length, 7);
  assert.ok(cleanArchReport.overallScore >= 68);
});

test('04. Aesthetic Dossier & 6-Dimension Signature Compiler: approving an Edit relationship updates ONLY Curatorial & Material dimensions', () => {
  const baseEdit = {
    id: 'edit_01',
    title: 'Department Store Vitrine Study',
    editorialThesis: 'Tactile silk against brushed aluminum fixtures.',
    createdAt: '2026-11-01T00:00:00Z',
    updatedAt: '2026-11-01T00:00:00Z',
    members: [{ itemId: 'w_silk_blouse', role: 'anchor', rationale: 'Primary texture' }],
    relationships: [
      {
        id: 'rel_01',
        relationshipType: 'material_rhyme',
        sourceItemId: 'w_silk_blouse',
        targetItemId: 'w_unselected_coat',
        rationale: 'Soft mulberry silk drape refracted by cool industrial shelving.',
        approvalState: 'proposed',
        createdAt: '2026-11-01T00:00:00Z',
      },
    ],
  } as unknown as EditReport;

  const before = compileAestheticSignature({
    wardrobeItems: SAMPLE_WARDROBE,
    edits: [baseEdit],
    treatments: SAMPLE_TREATMENTS,
    scryFindings: SAMPLE_SCRY,
    zines: [SAMPLE_PREVIOUS_ZINE],
  });

  // Approve the relationship in The Edit
  const approvedEdit: EditReport = {
    ...baseEdit,
    relationships: (baseEdit.relationships || []).map((r) => ({ ...r, approvalState: 'approved' })),
  };

  const after = compileAestheticSignature({
    wardrobeItems: SAMPLE_WARDROBE,
    edits: [approvedEdit],
    treatments: SAMPLE_TREATMENTS,
    scryFindings: SAMPLE_SCRY,
    zines: [SAMPLE_PREVIOUS_ZINE],
  });

  // Curatorial & Material approved counts increase
  assert.ok(after.dimensions.curatorial.approvedCount > before.dimensions.curatorial.approvedCount);
  assert.ok(after.dimensions.material.approvedCount > before.dimensions.material.approvedCount);

  // Visual, Linguistic, Research, Editorial remain IDENTICAL (ignoring compilation timestamp)
  const stripTimestamps = <T extends { signals: Array<{ updatedAt: string }> }>(dim: T) => ({
    ...dim,
    signals: dim.signals.map(({ updatedAt: _ts, ...rest }) => rest),
  });
  assert.deepEqual(stripTimestamps(after.dimensions.visual), stripTimestamps(before.dimensions.visual));
  assert.deepEqual(stripTimestamps(after.dimensions.linguistic), stripTimestamps(before.dimensions.linguistic));
  assert.deepEqual(stripTimestamps(after.dimensions.research), stripTimestamps(before.dimensions.research));
  assert.deepEqual(stripTimestamps(after.dimensions.editorial), stripTimestamps(before.dimensions.editorial));

  // Epistemic boundary note strictly disclaims psychological diagnosis
  assert.match(after.epistemicBoundaryNote, /does not perform psychological/i);
});

test('05. Continuum Motif Lineage: tracks MOTIF 001 evolution across issues and builds Studio callback reference', () => {
  const { motif, allMotifs } = createConcordanceMotif({
    existingMotifs: [],
    title: 'Glass Department Store Atrium',
    kind: 'object',
    approvedMeaning: 'Public spectacle framed as quiet domestic memory.',
    firstAppearance: {
      zineId: 'zine_prev_01',
      zineTitle: 'The Glass Escalator & Quiet Display',
      timestamp: 1730500000000,
      instrument: 'threshold',
      editorialRole: 'Opening spatial anchor',
      transformationType: 'introduction',
      referenceVersion: 1,
      origin: 'intentional_callback',
    },
  });

  assert.equal(motif.motifCode, 'MOTIF 001');
  assert.equal(motif.appearances.length, 1);

  const evolved = recordMotifAppearance({
    existingMotifs: allMotifs,
    motifId: motif.id,
    zineId: 'zine_02',
    zineTitle: 'Nocturnal Vitrines',
    instrument: 'acts',
    editorialRole: 'Counter-evidence mutation',
    transformationType: 'mutation',
    origin: 'ai_detected_similarity',
  });

  assert.equal(evolved[0].appearances.length, 2);
  assert.equal(evolved[0].appearances[0].origin, 'intentional_callback');
  assert.equal(evolved[0].appearances[1].origin, 'ai_detected_similarity');
  assert.equal(evolved[0].appearances[1].transformationType, 'mutation');

  const callback = createMotifStudioCallbackReference(evolved[0], 'reinterpret');
  assert.equal(callback.reference.sourceType, 'motif');
  assert.equal(callback.reference.motifAction, 'reinterpret');
  assert.ok(callback.promptSeed.includes(evolved[0].aliasToken));
});

test('06 & 08. Semiotic Action Engine + Reuse-First Marketplace Check: detects owned Wardrobe item before wishlist creation and routes all 6 destinations', () => {
  memoryStore.clear();
  const uid = 'test_concordance_uid';
  // Seed owned Wardrobe item under canonical localArchive storage key
  (globalThis as any).localStorage.setItem(
    `mimi_collection_v1_${encodeURIComponent(uid)}_wardrobe`,
    JSON.stringify(SAMPLE_WARDROBE)
  );

  const plate: SemioticTouchpointsPlate = {
    id: 'tp_01',
    numberCode: 'PLATE 06',
    subtitle: 'Three things to carry forward.',
    object: {
      id: 'obj_silk',
      category: 'Garment',
      title: 'Ivory Mulberry Silk Blouse',
      provenanceOrPrice: 'Archive Study · $240',
      description: 'Relaxed ivory mulberry silk department store blouse with box collar.',
    },
    lexicon: {
      term: 'Vitrine Drift',
      partOfSpeech: 'noun phrase',
      definition: 'Slow observational lingering before illuminated commercial glass.',
      etymologyOrCadence: 'French vitrine + psychogeographic dérive',
      contextualUsage: 'Vitrine drift turns evening errands into architectural reconnaissance.',
    },
    inquiry: {
      fieldOrTopic: 'Commercial Arcade Daylighting',
      guidingQuestion: 'How did 19th-century skylights script modern interior perception?',
      suggestedScryQuery: 'cast iron commercial arcade glass skylight architecture history',
    },
  };

  const ownedMatch = findOwnedWardrobeCorrespondence(
    plate.object.title,
    plate.object.description || '',
    SAMPLE_WARDROBE
  );
  assert.equal(ownedMatch?.id, 'w_silk_blouse');

  const proposals = buildSemioticActionProposals({
    plate,
    zineId: 'zine_99',
    zineTitle: 'Arcade Quietude',
  });
  assert.equal(proposals.length, 6);

  // TO_ACQUIRE triggers Reuse-First check first!
  const acquireRes = executeApprovedSemioticAction({
    uid,
    proposal: proposals.find((p) => p.destination === 'TO_ACQUIRE')!,
  });
  assert.equal(acquireRes.action, 'reused_owned');
  assert.equal(acquireRes.targetRecordId, 'w_silk_blouse');

  // TO_TREATMENT creates versioned Darkroom recipe (not auto-applied)
  const trRes = executeApprovedSemioticAction({
    uid,
    proposal: proposals.find((p) => p.destination === 'TO_TREATMENT')!,
  });
  assert.equal(trRes.action, 'created');
  assert.match(trRes.summary, /Not auto-applied/i);

  // TO_MOTIF registers motif in Continuum
  const motifRes = executeApprovedSemioticAction({
    uid,
    proposal: proposals.find((p) => p.destination === 'TO_MOTIF')!,
  });
  assert.equal(motifRes.action, 'created');
  assert.match(motifRes.summary, /MOTIF 001/);

  // TO_LEXICON proposes unratified term
  const lexRes = executeApprovedSemioticAction({
    uid,
    proposal: proposals.find((p) => p.destination === 'TO_LEXICON')!,
  });
  assert.equal(lexRes.ok, true);
  assert.equal(lexRes.targetChamber, 'Unratified Lexicon');
});

test('07. Obsidian Mirror Semantic Inventory: separates private/public declarations and includes honest discoverability boundary', () => {
  const zineWithPrivateAndPublic: ZineMetadata = {
    ...SAMPLE_PREVIOUS_ZINE,
    content: {
      ...SAMPLE_PREVIOUS_ZINE.content,
      concordanceManifest: [
        {
          concordanceCode: 'W / 001',
          referenceId: 'ref_private_w',
          sourceType: 'wardrobe_item',
          sourceId: 'w_silk_blouse',
          sourceVersion: 2,
          chamberLabel: 'Wardrobe',
          title: 'Private Silk Blouse Heirloom',
          aliasToken: '@SilkBlouse',
          intent: 'material',
          fidelity: 'literal',
          authorizedFields: ['metadata'],
          instrumentsInfluenced: ['acts'],
          attributionState: 'represented_in_output',
          publicationPermission: false,
          snapshotSummary: 'Private heirloom',
          privateNotes: 'SUPER SECRET FAMILY NOTE',
        },
        {
          concordanceCode: 'SC / 002',
          referenceId: 'ref_public_scry',
          sourceType: 'scry_finding',
          sourceId: 'scry_arcade_01',
          sourceVersion: 1,
          chamberLabel: 'Scry',
          title: '19th-Century Cast-Iron Commercial Arcades',
          aliasToken: '@CommercialArcades',
          intent: 'research',
          fidelity: 'literal',
          authorizedFields: ['metadata', 'research'],
          instrumentsInfluenced: ['cultural_atlas'],
          attributionState: 'represented_in_output',
          publicationPermission: true,
          snapshotSummary: 'Public architectural research',
        },
      ],
    },
  };

  const inventory = buildPublicationSemanticInventory(zineWithPrivateAndPublic);
  assert.equal(inventory.authoredDeclarations.length, 2);
  assert.ok(inventory.withheldPrivateCount >= 1);

  const jsonLdSerialized = JSON.stringify(inventory.publicJsonLd);
  assert.ok(!jsonLdSerialized.includes('Private Silk Blouse Heirloom'));
  assert.ok(!jsonLdSerialized.includes('SUPER SECRET FAMILY NOTE'));
  assert.ok(jsonLdSerialized.includes('19th-Century Cast-Iron Commercial Arcades'));

  // Must include honest discoverability boundary disclaimer
  const discFinding = inventory.validationFindings.find(
    (f) => f.category === 'discoverability_boundary'
  );
  assert.ok(discFinding);
  assert.match(discFinding!.message, /does not guarantee/i);
});

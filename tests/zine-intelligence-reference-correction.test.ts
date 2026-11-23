import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  MIMI_MATURE_EDITORIAL_CONSTITUTION,
  compileIntelligenceToCompositionPrompt,
  deriveInquiryResearchAgenda,
  detectReferenceWriteupLeakage,
  normalizeAndValidateStage1Intelligence,
  projectCulturalAtlasFromIntelligence,
  synthesizeDeterministicResearchIntelligence,
} from '../src/utils/zineResearchIntelligence';
import {
  buildCoverCompositeMonograph,
  buildCuratedPlateNarrative,
  generateCulturalAtlasData,
} from '../src/utils/plateIntelligence';
import {
  buildFallbackZine,
  createEditorialSvgDataUri,
  SEED_ZINES,
} from '../src/utils/zineLogic';
import {
  buildFivePlateCarousel,
  compileEditorialContextBundle,
  enforceAccessionAndFacadeIntegrity,
} from '../src/utils/editorialIntelligence';
import { mimiIntelligenceService } from '../src/services/mimiIntelligenceService';
import { buildEditionManifestFromZine } from '../src/services/localArchive';
import { createMimiServer } from '../server';
import type { TokenVerificationResult } from '../src/services/firestoreV2AuthPoC';

const DIVERSE_SUBJECTS = [
  {
    id: 'hydro_engineering',
    prompt:
      'Post-war Alpine hydroelectric dams, Alkali-Silica concrete aggregate aging, and canton water-rights concessions in Switzerland',
    expectedDomainToken: /hydro|infrastructure|engineering/i,
  },
  {
    id: 'slime_mold_biocompute',
    prompt:
      'Physarum polycephalum slime-mold spatial pathfinding, cytoplasmic oscillation memory, and fault-tolerant rail network optimization',
    expectedDomainToken: /biolog|mycolog|comput|cognition/i,
  },
  {
    id: 'ottoman_typography',
    prompt:
      'Ibrahim Müteferrika movable Arabic type press in 18th-century Constantinople, metal ligature punchcutting, and scribal guild authority',
    expectedDomainToken: /print|paleograph|typograph/i,
  },
  {
    id: 'renaissance_clearinghouse',
    prompt:
      'Renaissance Florentine bills of exchange, double-entry ledger clearing, and sovereign credit default risk across merchant banks',
    expectedDomainToken: /econom|monetary|institutional/i,
  },
] as const;

test('1. Reference Methodology vs. Content Separation: original Aesthetic Intelligence write-up is absent from runtime generation modules and outputs', () => {
  const plateIntelSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/utils/plateIntelligence.ts'),
    'utf8'
  );
  // Ensure the hardcoded Fashion & Beauty 2026 clusters & citations were removed from plateIntelligence.ts
  assert.equal(plateIntelSource.includes('Hyper-Femme Corporate'), false);
  assert.equal(plateIntelSource.includes('Office Siren'), false);
  assert.equal(plateIntelSource.includes('Mob Wife'), false);
  assert.equal(plateIntelSource.includes('Runway Calendar vs. Stream Calendar'), false);
  assert.equal(plateIntelSource.includes('did-micro-trends-kill-the-trend-cycle'), false);
  assert.equal(plateIntelSource.includes('thredup.com/resale-report'), false);

  // Mature editorial constitution replaces "Pretentiously minimalist editorial"
  assert.equal(
    /pretentiously minimalist/i.test(MIMI_MATURE_EDITORIAL_CONSTITUTION),
    false
  );
  assert.match(MIMI_MATURE_EDITORIAL_CONSTITUTION, /documented facts/i);
  assert.match(MIMI_MATURE_EDITORIAL_CONSTITUTION, /analytical inferences/i);
  assert.match(MIMI_MATURE_EDITORIAL_CONSTITUTION, /speculative interpretations/i);

  // Verify generated zines across all 4 diverse non-fashion subjects contain ZERO leaked terms
  for (const subj of DIVERSE_SUBJECTS) {
    const zine = buildFallbackZine(subj.prompt, 'Academic', 'researcher_01');
    const leaked = detectReferenceWriteupLeakage(zine, subj.prompt);
    assert.deepEqual(
      leaked,
      [],
      `Subject [${subj.id}] leaked reference write-up terms: ${leaked.join(', ')}`
    );
  }
});

test('2. Query-Dependent Research Pipeline: 4 substantially different subjects produce distinct domains, queries, clusters, stacks, axes, and editorial outputs', () => {
  const results = DIVERSE_SUBJECTS.map((subj) => {
    const intel = synthesizeDeterministicResearchIntelligence({
      rawText: subj.prompt,
      tone: 'Academic',
      compositionMode: 'deep',
    });
    const zine = buildFallbackZine(subj.prompt, 'Academic', 'researcher_01', {
      compositionMode: 'deep',
    });
    return { subj, intel, zine };
  });

  // Verify each subject identifies its own native knowledge domain
  for (const { subj, intel, zine } of results) {
    assert.match(
      intel.knowledgeDomains.join(' '),
      subj.expectedDomainToken,
      `Expected native domain for ${subj.id}, got: ${intel.knowledgeDomains.join(', ')}`
    );
    assert.ok(intel.researchPlan.retrievalQueries.length >= 3);
    assert.ok(intel.clusters.length >= 4);
    assert.ok(intel.informationStacks.length >= 4);
    assert.ok(intel.relationships.length >= 3);
    assert.ok(intel.contradictionsAndOpenQuestions.length >= 2);

    // Ungrounded synthesis must NEVER claim documented_fact without retrieved/supplied documentary sources,
    // while preserving analytical_inference and speculative_interpretation distinctly.
    for (const stack of intel.informationStacks) {
      const levels = new Set(stack.claims.map((c) => c.epistemicLevel));
      assert.equal(
        levels.has('documented_fact'),
        false,
        'Ungrounded synthesis must not emit unsupported documented_fact claims'
      );
      assert.equal(levels.has('analytical_inference'), true);
      assert.equal(levels.has('speculative_interpretation'), true);
      assert.ok(stack.evidenceLimitations.length > 15);
    }

    // Grounded synthesis with a retrieved documentary source includes all 3 distinct categories
    const groundedIntel = synthesizeDeterministicResearchIntelligence({
      rawText: subj.prompt,
      tone: 'Academic',
      compositionMode: 'deep',
      externalGroundedSources: [
        {
          title: `Archival Primary Dossier — ${subj.id}`,
          uri: `https://archive.org/details/${subj.id}`,
          method: 'search_grounding',
        },
      ],
    });
    const groundedLevels = new Set(
      groundedIntel.informationStacks[0].claims.map((c) => c.epistemicLevel)
    );
    assert.equal(groundedLevels.has('documented_fact'), true);
    assert.equal(groundedLevels.has('analytical_inference'), true);
    assert.equal(groundedLevels.has('speculative_interpretation'), true);

    // Cultural Atlas, Cover Monograph, Semiotics, Screenwriter, Conclusion, and Mirror Specimen are populated and domain-aligned
    assert.ok(zine.culturalAtlas);
    assert.ok(zine.coverComposite);
    assert.ok(zine.semioticTouchpoints);
    assert.ok(zine.screenwritePlate);
    assert.ok(zine.conclusionPlate);
    assert.ok(zine.mirrorSpecimenPlate);
    assert.ok(zine.researchIntelligence);
    assert.ok(zine.editorialBlueprint);
  }

  // Pairwise uniqueness across all 4 subjects
  for (let i = 0; i < results.length; i++) {
    for (let j = i + 1; j < results.length; j++) {
      const a = results[i];
      const b = results[j];
      assert.notDeepEqual(a.intel.knowledgeDomains, b.intel.knowledgeDomains);
      assert.notDeepEqual(
        a.intel.researchPlan.retrievalQueries,
        b.intel.researchPlan.retrievalQueries
      );
      assert.notEqual(a.intel.axes.yAxis.high, b.intel.axes.yAxis.high);
      assert.notEqual(a.intel.clusters[0].name, b.intel.clusters[0].name);
      assert.notEqual(
        a.intel.temporalDynamics.modelName,
        b.intel.temporalDynamics.modelName
      );
      assert.notEqual(a.zine.title, b.zine.title);
      assert.notEqual(a.zine.pages[0].bodyCopy, b.zine.pages[0].bodyCopy);
      assert.notEqual(
        a.zine.semioticTouchpoints?.inquiry.guidingQuestion,
        b.zine.semioticTouchpoints?.inquiry.guidingQuestion
      );
      assert.notEqual(
        a.zine.screenwritePlate?.sceneHeading,
        b.zine.screenwritePlate?.sceneHeading
      );
      assert.notEqual(
        a.zine.conclusionPlate?.finalEditorialObservation,
        b.zine.conclusionPlate?.finalEditorialObservation
      );
    }
  }
});

test('3. Source Provenance & Anti-Fabrication Gate: strips hallucinated sourceIds, rejects reference leakage, and preserves verified citations', async () => {
  // Case A: Ungrounded inquiry must NOT fabricate URLs or claim high confidence
  const ungrounded = synthesizeDeterministicResearchIntelligence({
    rawText: 'Medieval tidal mills of the Rance estuary and timber gear wear',
  });
  assert.equal(ungrounded.sources.length, 0);
  for (const stack of ungrounded.informationStacks) {
    assert.equal(stack.confidence, 'unverified_context');
    assert.match(stack.evidenceLimitations, /without live external web search/i);
    for (const claim of stack.claims) {
      assert.deepEqual(claim.citationIds, []);
    }
  }

  // Case B: Grounded inquiry with verified external + user-supplied accession preserves exact provenance
  const groundedInput = {
    rawText: 'Physarum polycephalum rail network optimization in Tokyo',
    externalGroundedSources: [
      {
        title: 'Rules for Biologically Inspired Adaptive Network Design (Science, 2010)',
        uri: 'https://www.science.org/doi/10.1126/science.1177894',
        method: 'search_grounding' as const,
        snippet: 'Tero et al. demonstrated Physarum forms fault-tolerant networks comparable to the Tokyo rail system.',
      },
    ],
    activeReferenceBindings: [
      {
        id: 'acc_lab_01',
        title: 'Oat-Flake Agar Spatial Plate Log #04',
        role: 'primary_specimen',
        excerpt: 'Time-lapse conductance measurements at 12h and 26h.',
      },
    ],
  };

  // Attempt to inject a hallucinated sourceId ("src_hallucinated_99") in mock LLM Stage 1 output
  const normalized = normalizeAndValidateStage1Intelligence(
    {
      primarySubject: 'Physarum Adaptive Transport Networks',
      knowledgeDomains: ['Biophysics', 'Network Optimization'],
      researchObjective: 'Compare cytoplasmic tube pruning to civil rail topology.',
      retrievalQueries: ['Tero 2010 Physarum Tokyo rail', 'cytoplasmic streaming conductance model'],
      axes: {
        yAxisHigh: 'GLOBAL FAULT TOLERANCE',
        yAxisLow: 'MINIMAL TOTAL TUBE LENGTH',
        xAxisHigh: 'MATHEMATICAL GRAPH FORMALIZATION',
        xAxisLow: 'BIOCHEMICAL FEEDBACK FLOW',
      },
      clusters: [
        {
          clusterId: 'c_foraging',
          name: 'Protoplasmic Foraging Fronts',
          subtitle: 'Exploration Phase',
          definition: 'Dense fan-shaped advance saturating spatial nodes before pruning.',
          signals: ['Oscillatory peristalsis', 'Agar nutrient gradients'],
          formalSignals: 'Continuous sheet expansion',
          domainAnchors: ['Hokkaido University Biophysics Lab'],
          structuralDrivers: 'Maximal initial node discovery',
          sourceIds: ['src_ext_01', 'src_hallucinated_99'],
        },
        {
          clusterId: 'c_pruning',
          name: 'Flux-Driven Tube Reinforcement',
          subtitle: 'Conductance Pruning',
          definition: 'Tubes carrying higher protoplasmic flux thicken while redundant edges regress.',
          signals: ['Poiseuille flow scaling', 'Redundant path atrophy'],
          formalSignals: 'Sparse Steiner-like mesh',
          domainAnchors: ['Tero et al. Mathematical Model'],
          structuralDrivers: 'Metabolic cost minimization',
          sourceIds: ['src_ext_01'],
        },
        {
          clusterId: 'c_resilience',
          name: 'Disconnection Resilience vs. Civil Rail',
          subtitle: 'Fault-Tolerant Topology',
          definition: 'Balances transport efficiency against single-link failure.',
          signals: ['Alternative loop retention', 'Node degree distribution'],
          formalSignals: 'Bi-connected transport corridors',
          domainAnchors: ['Greater Tokyo Rail Network'],
          structuralDrivers: 'Resilience under localized disruption',
          sourceIds: ['src_acc_02'],
        },
      ],
      informationStacks: [
        {
          stackId: 'st_01',
          title: 'Tokyo Rail Comparison Stack',
          clusterId: 'c_foraging',
          claims: [
            {
              statement: 'Tero et al. mapped 36 geographic stations around Tokyo using oat-flake nodes.',
              epistemicLevel: 'documented_fact',
              citationIds: ['src_ext_01', 'src_hallucinated_99'],
            },
            {
              statement: 'Local flux feedback approximates centralized infrastructure trade-offs without global memory.',
              epistemicLevel: 'analytical_inference',
              citationIds: ['src_acc_02'],
            },
          ],
          confidence: 'high',
          evidenceLimitations: '2D agar surfaces omit mountainous elevation gradients and land-acquisition politics.',
        },
        {
          stackId: 'st_02',
          title: 'Conductance Pruning Stack',
          clusterId: 'c_pruning',
          claims: [
            {
              statement: 'Non-linear tube diameter feedback governs edge survival.',
              epistemicLevel: 'documented_fact',
              citationIds: ['src_ext_01'],
            },
          ],
          confidence: 'moderate',
          evidenceLimitations: 'Parameter sensitivity varies with hydration and illumination.',
        },
      ],
      relationships: [
        {
          fromClusterId: 'c_foraging',
          toClusterId: 'c_pruning',
          relationType: 'historicizes',
          tensionSummary: 'Initial over-connection makes subsequent selective pruning possible.',
          interpretiveOpportunity: 'Contrast biological overproduction+pruning with master-planned engineering.',
        },
      ],
      contradictionsAndOpenQuestions: [
        'How do 3D topographic barriers alter slime-mold optimality compared to flat agar?',
      ],
      editorialSynthesis: 'Physarum demonstrates decentralized multi-objective network synthesis.',
      blueprint: {
        editorialRegister: 'Biophysical & infrastructural analysis',
        actCount: 3,
        actsArc: ['Act I: Exploration', 'Act II: Pruning', 'Act III: Civil Comparison'],
        screenwriterTension: 'Transport planner vs. biological network trial',
        conclusionMandate: 'Distinguish biological heuristic value from literal urban planning.',
      },
    },
    groundedInput
  );

  assert.equal(normalized.synthesisMode, 'ai_grounded');
  // Hallucinated citation ID "src_hallucinated_99" MUST be stripped!
  assert.deepEqual(normalized.informationStacks[0].claims[0].citationIds, ['src_ext_01']);
  assert.deepEqual(normalized.informationStacks[0].claims[1].citationIds, ['src_acc_02']);

  // Case C: If a Stage 1 response leaks prohibited Fashion & Beauty reference terms on an unrelated query, it is quarantined
  const leakedAttempt = normalizeAndValidateStage1Intelligence(
    {
      primarySubject: 'Hydro Dams',
      knowledgeDomains: ['Fashion'],
      clusters: [
        {
          clusterId: 'c1',
          name: 'Soft Brutalism',
          subtitle: 'Office Siren × Mob Wife',
          definition: 'Leaked reference cluster',
          signals: ['a', 'b'],
          formalSignals: 'x',
          domainAnchors: ['The Row'],
          structuralDrivers: 'y',
        },
      ],
    },
    { rawText: 'Post-war Alpine hydroelectric dams in Switzerland' }
  );
  assert.deepEqual(
    detectReferenceWriteupLeakage(leakedAttempt, 'Post-war Alpine hydroelectric dams in Switzerland'),
    []
  );

  // Case D: mimiIntelligenceService.research() no longer returns hardcoded Carlo Scarpa claims on unrelated questions
  const researchPacket = await mimiIntelligenceService.research(
    'How did 18th-century Ottoman movable type handle cursive Arabic ligatures?',
    []
  );
  assert.equal(
    JSON.stringify(researchPacket).includes('Querini Stampalia'),
    false
  );
  assert.equal(researchPacket.claims.length, 1);
  assert.deepEqual(researchPacket.sources, []);
});

test('4. Stage 1 Intelligence -> Stage 2 Composition Separation & Canonical 15 Surface Compatibility', () => {
  const intel = synthesizeDeterministicResearchIntelligence({
    rawText:
      'Ibrahim Müteferrika movable Arabic type press in 18th-century Constantinople and scribal guild resistance',
    tone: 'Academic',
    compositionMode: 'standard',
  });

  const stage2Prompt = compileIntelligenceToCompositionPrompt(intel);
  assert.match(stage2Prompt, /STAGE 2 — ZINE COMPOSITION FROM SHARED RESEARCH INTELLIGENCE PACKET/);
  assert.match(stage2Prompt, /EXACTLY 4 substantive Acts/);
  assert.match(stage2Prompt, /Five-Plate Carousel is projected independently/);

  // Verify compileEditorialContextBundle no longer conflates 5-Plate Carousel with 5 Editorial Acts
  const bundleText = compileEditorialContextBundle({
    rawPrompt: 'Ottoman movable type press history',
    worktableTitle: 'Matrices on the Golden Horn',
    worktableSubtitle: 'Print & Scriptorium',
    position: {
      subject: 'Ottoman Movable Type',
      thesis: 'Mechanical discretization collided with calligraphic authority.',
      perspective: 'critical',
      intent: 'document',
      editorialDepth: 'essay',
    },
    accessions: [],
    touchpoints: [],
    commentary: [],
  });
  assert.equal(bundleText.includes('Structure the 5 core acts as 01 / Threshold'), false);
  assert.equal(bundleText.includes('portable 5-Plate Carousel'), true);

  // Build zine, run facade integrity, verify 4 Acts (not padded to 5) AND independent 5-Plate Carousel AND Celestial disabled by default
  const zine = buildFallbackZine(
    'Ibrahim Müteferrika movable Arabic type press in 18th-century Constantinople',
    'Academic',
    'scholar_01'
  );
  const enforced = enforceAccessionAndFacadeIntegrity({
    zine,
    accessions: [],
    touchpoints: [],
    commentary: [],
    position: {
      subject: 'Ottoman Movable Type',
      thesis: 'Mechanical discretization collided with calligraphic authority.',
      perspective: 'critical',
      intent: 'document',
      editorialDepth: 'essay',
    },
  });

  assert.equal(enforced.pages.length, 4, 'Editorial Acts must remain 4 without artificial padding to 5');
  const carousel = buildFivePlateCarousel(enforced);
  assert.equal(carousel.length, 5, 'Independent Five-Plate Carousel must preserve all 5 canonical roles');
  assert.equal(enforced.celestialCalibration?.isUserAuthorized, false);
  assert.equal(enforced.celestialCalibration?.enabled, false);

  // Verify legacy SEED_ZINES and buildEditionManifestFromZine remain 100% backward-compatible
  const manifest = buildEditionManifestFromZine(SEED_ZINES[0], 'public');
  assert.ok(manifest.plates.length >= 7);
  const atlas = generateCulturalAtlasData(SEED_ZINES[0].title);
  assert.ok(atlas.clusters.length >= 1 && atlas.clusters.length <= 6);

  // Verify text-only SVG covers rescue dark-on-dark palettes to WCAG-compliant ink and avoid mid-word slicing
  const darkOnDarkSvg = decodeURIComponent(
    createEditorialSvgDataUri(
      'The Alchemy of Expansion: Grande Dixence and Living Concrete',
      'Academic · Cover Plate',
      '#0A0A0A',
      '#222222',
      '#1A1A1A'
    )
  );
  assert.match(darkOnDarkSvg, /fill="#FAF8F5"/, 'Dark-on-dark palette must be rescued to high-contrast ivory ink');
  assert.equal(darkOnDarkSvg.includes('Grande D</'), false, 'Multi-word cover titles must wrap at word boundaries without mid-word clipping');
});

test('5. End-to-End Server Pipeline (/api/gemini/zine): produces Stage 1 researchIntelligence + Stage 2 ZineContent with zero reference write-up leakage on live or unconfigured runs', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mimi-zine-intel-'));
  const tokenVerifier = async (authHeader?: string | null): Promise<TokenVerificationResult> => {
    if (authHeader !== 'Bearer valid_zine_test_token') {
      return { ok: false, error: { reason: 'missing_token', message: 'Missing Bearer token.' } };
    }
    return {
      ok: true,
      caller: {
        uid: 'zine_intel_uid_01',
        email: 'zine-intel@example.org',
        emailVerified: true,
        authMode: 'server_id_token_verified',
        issuer: 'https://securetoken.google.com/mimiyou',
        audience: 'mimiyou',
        issuedAtSec: 1700000000,
        expiresAtSec: 1900000000,
        authTimeSec: 1700000000,
        rawToken: 'valid_zine_test_token',
        customClaims: { admin: false, role: null },
      },
    };
  };
  const httpServer = await createMimiServer({
    serveFrontend: false,
    commerceTokenVerifier: tokenVerifier,
    commerceStorePath: path.join(tmpDir, 'commerce.json'),
    aiUsageStorePath: path.join(tmpDir, 'ai-usage.json'),
  });
  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', () => resolve()));
  const addr = httpServer.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;

  try {
    const inquiry =
      'Post-war Alpine hydroelectric dams, Alkali-Silica concrete aggregate aging, and canton water-rights concessions in Switzerland';
    const res = await fetch(`http://127.0.0.1:${port}/api/gemini/zine`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer valid_zine_test_token',
      },
      body: JSON.stringify({
        text: inquiry,
        tone: 'Academic',
        options: {
          compositionMode: 'lite',
          useSearch: false,
          useMaps: false,
        },
      }),
    });

    if (res.status === 503) {
      // Unconfigured API key path: verify clean 503 contract
      const errBody = (await res.json()) as { configured?: boolean; error?: string };
      assert.equal(errBody.configured, false);
    } else {
      assert.equal(res.status, 200, `Expected 200 OK from /api/gemini/zine, got ${res.status}`);
      const zine = (await res.json()) as Record<string, any>;
      assert.ok(zine.title && zine.title.length > 3);
      assert.ok(zine.researchIntelligence, 'Expected Stage 1 researchIntelligence on ZineContent');
      assert.ok(zine.editorialBlueprint, 'Expected Stage 1 editorialBlueprint on ZineContent');
      assert.ok(zine.culturalAtlas, 'Expected CulturalAtlasData projected from Stage 1 intelligence');
      assert.ok(Array.isArray(zine.culturalAtlas.clusters) && zine.culturalAtlas.clusters.length >= 3);
      assert.ok(Array.isArray(zine.pages) && zine.pages.length >= 3 && zine.pages.length <= 4);
      assert.equal(zine.celestialCalibration?.isUserAuthorized, false);

      // Zero leakage from the 2026 Fashion & Beauty reference write-up
      const leaked = detectReferenceWriteupLeakage(zine, inquiry);
      assert.deepEqual(
        leaked,
        [],
        `Live /api/gemini/zine leaked prohibited reference write-up terms: ${leaked.join(', ')}`
      );
    }
  } finally {
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});


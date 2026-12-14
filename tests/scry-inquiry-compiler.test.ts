import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildBoundarySafeCounterpointPrompt,
  buildScryContextFromTasteGraphNode,
  compileScryInitializationPlan,
  explainWhyScryResultAppeared,
  filterFindingsAgainstBoundaries,
} from '../src/utils/scryInquiryCompiler';
import { getDefaultIntelligencePreferences } from '../src/utils/intelligencePrivacy';
import type { ResearchFinding, TasteEdge, TasteNode } from '../src/types';
import type { AestheticObservation } from '../src/types/aestheticIntelligence';

const SAMPLE_OBS: AestheticObservation = {
  id: 'obs_scry_1',
  ownerId: 'owner_scry',
  type: 'emergence',
  label: 'Translucent textiles',
  summary: 'Recurring saves of sheer organza and architectural daylight.',
  dimensions: ['material', 'lighting'],
  evidenceIds: ['ev_1', 'ev_2'],
  sourceMioIds: ['mio_1'],
  relatedGraphNodeIds: [],
  independentSourceCount: 2,
  independentProjectCount: 2,
  confidence: 0.68,
  evidenceStrengthLabel: 'Emerging',
  evidenceStrengthScore: 0.68,
  scope: 'personal',
  status: 'proposed',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

test('compileScryInitializationPlan follows strict 6-step precedence and never defaults to Travertine shadow joints', () => {
  const prefs = getDefaultIntelligencePreferences('owner_scry');

  // Level 1: Explicit incoming inquiry
  const p1 = compileScryInitializationPlan({
    ownerId: 'owner_scry',
    explicitIncomingQuery: 'Clinical white tile :: diffused skylight',
    activeProject: { id: 'proj_1', title: 'Winter Issue' },
    observations: [SAMPLE_OBS],
    preferences: prefs,
  });
  assert.equal(p1.precedenceLevel, 1);
  assert.deepEqual(p1.initialInputs, ['Clinical white tile', 'diffused skylight']);

  // Level 2: Active project context
  const p2 = compileScryInitializationPlan({
    ownerId: 'owner_scry',
    activeProject: { id: 'proj_1', title: 'Glass Pavilion Study' },
    observations: [SAMPLE_OBS],
    preferences: prefs,
  });
  assert.equal(p2.precedenceLevel, 2);
  assert.deepEqual(p2.initialInputs, ['Glass Pavilion Study']);
  assert.equal(p2.activeContext?.origin, 'project');

  // Level 3: Creator-selected Taste Graph context
  const graphCtx = {
    id: 'ctx_graph_1',
    ownerId: 'owner_scry',
    origin: 'taste_graph' as const,
    label: 'Reflective steel',
    querySeed: 'Reflective steel :: Raw plaster',
    sourceNodeIds: ['n1', 'n2'],
    sourceNodeLabels: ['Reflective steel'],
    relatedNodeLabels: ['Architectural daylight'],
    contrastingNodeLabels: ['Raw plaster'],
    excludedBoundaryLabels: ['Neon maximalism'],
    evidenceIds: ['n1'],
    sourceMioIds: [],
    preferredMode: 'disrupt' as const,
    createdAt: new Date().toISOString(),
  };
  const p3 = compileScryInitializationPlan({
    ownerId: 'owner_scry',
    incomingGraphContext: graphCtx,
    observations: [SAMPLE_OBS],
    preferences: prefs,
  });
  assert.equal(p3.precedenceLevel, 3);
  assert.deepEqual(p3.initialInputs, ['Reflective steel', 'Raw plaster']);
  assert.equal(p3.recommendedMode, 'disrupt');

  // Level 4: Personalized inquiry starters
  const p4 = compileScryInitializationPlan({
    ownerId: 'owner_scry',
    observations: [SAMPLE_OBS],
    preferences: prefs,
  });
  assert.equal(p4.precedenceLevel, 4);
  assert.equal(p4.isPersonalized, true);
  assert.deepEqual(p4.initialInputs, ['']);
  assert.ok(p4.starters.length >= 1 && p4.starters.length <= 4);

  // Level 5: Clearly labeled general editorial prompts when no eligible creator history
  const p5 = compileScryInitializationPlan({
    ownerId: 'owner_scry',
    observations: [],
    preferences: prefs,
  });
  assert.equal(p5.precedenceLevel, 5);
  assert.equal(p5.isPersonalized, false);
  assert.deepEqual(p5.initialInputs, ['']);
  assert.ok(p5.starters.every((s) => s.isPersonalized === false));
  assert.ok(
    !p5.starters.some((s) => s.prompt.toLowerCase().includes('travertine shadow joints'))
  );

  // Also confirm ScryChamber.tsx has removed hardcoded "Travertine shadow joints"
  const scrySource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/ScryChamber.tsx'),
    'utf-8'
  );
  assert.equal(
    scrySource.includes('Travertine shadow joints'),
    false,
    'ScryChamber.tsx must not contain hardcoded "Travertine shadow joints"'
  );
});

test('buildScryContextFromTasteGraphNode carries connected nodes, tensions, excluded boundaries, and evidence IDs', () => {
  const nodes: TasteNode[] = [
    {
      id: 'node_main',
      ownerId: 'owner_scry',
      label: 'Translucent linen',
      nodeType: 'material',
      source: 'Taste Graph',
      approvalState: 'approved',
      linkedEntityId: 'ref_main',
    },
    {
      id: 'node_rel',
      ownerId: 'owner_scry',
      label: 'Diffused northern light',
      nodeType: 'motif',
      source: 'Taste Graph',
      approvalState: 'approved',
    },
    {
      id: 'node_contrast',
      ownerId: 'owner_scry',
      label: 'Clinical steel shelving',
      nodeType: 'material',
      source: 'Taste Graph',
      approvalState: 'approved',
    },
    {
      id: 'node_boundary',
      ownerId: 'owner_scry',
      label: 'Glossy neon plastic',
      nodeType: 'rejected_characteristic',
      source: 'Taste Graph',
      approvalState: 'rejected',
    },
  ];

  const edges: TasteEdge[] = [
    {
      id: 'e1',
      sourceNodeId: 'node_main',
      targetNodeId: 'node_rel',
      relation: 'resonates_with',
    } as TasteEdge,
    {
      id: 'e2',
      sourceNodeId: 'node_main',
      targetNodeId: 'node_contrast',
      relation: 'contrasts_with',
    } as TasteEdge,
  ];

  const ctx = buildScryContextFromTasteGraphNode({
    ownerId: 'owner_scry',
    selectedNode: nodes[0],
    allNodes: nodes,
    edges,
    activeProjectId: 'proj_linen',
    activeProjectTitle: 'Linen & Steel',
  });

  assert.equal(ctx.origin, 'taste_graph');
  assert.ok(ctx.relatedNodeLabels.includes('Diffused northern light'));
  assert.ok(ctx.contrastingNodeLabels.includes('Clinical steel shelving'));
  assert.ok(ctx.excludedBoundaryLabels.includes('Glossy neon plastic'));
  assert.ok(ctx.evidenceIds.includes('node_main'));
  assert.ok(ctx.evidenceIds.includes('ref_main'));
  assert.equal(ctx.preferredMode, 'disrupt');
  assert.ok(ctx.querySeed.includes('Translucent linen :: Clinical steel shelving'));
});

test('Disrupt mode strictly enforces explicit creator boundaries in prompts and findings', () => {
  const prompt = buildBoundarySafeCounterpointPrompt('Minimal white plaster', [
    'Tactile hand-bound paper craft',
    'Warm diffused domestic interiors',
    'Industrial chrome',
  ]);
  assert.ok(prompt);
  assert.equal(prompt.toLowerCase().includes('paper craft'), false);
  assert.equal(prompt.toLowerCase().includes('domestic interiors'), false);
  assert.equal(prompt.toLowerCase().includes('industrial chrome'), false);

  const findings: ResearchFinding[] = [
    {
      id: 'f1',
      title: 'Brushed Industrial Chrome Pavilion',
      category: 'Architecture',
      creatorOrEra: '1978',
      retrievedEvidence: 'Mirror chrome interior cladding',
      modelInterpretation: 'High-gloss metallic contrast',
      whyItConnects: 'Contrasts matte surfaces',
      sourceUri: 'https://example.org/chrome',
      sourceTitle: 'Chrome Pavilion Archive',
      query: 'Minimal white plaster',
      mode: 'Contrast Discovery',
      createdAt: Date.now(),
    },
    {
      id: 'f2',
      title: 'Raw Mineral Clay Archive',
      category: 'Material Craft',
      creatorOrEra: '1965',
      retrievedEvidence: 'Unfired earthenware vessels in muted daylight',
      modelInterpretation: 'Earthy counterpoint to plaster',
      whyItConnects: 'Introduces tactile warmth',
      sourceUri: 'https://example.org/clay',
      sourceTitle: 'Clay Archive',
      query: 'Minimal white plaster',
      mode: 'Contrast Discovery',
      createdAt: Date.now(),
    },
  ];

  const safe = filterFindingsAgainstBoundaries(findings, ['Industrial chrome']);
  assert.equal(safe.length, 1);
  assert.equal(safe[0].id, 'f2');
});

test('explainWhyScryResultAppeared distinguishes retrieved references from generated interpretations', () => {
  const groundedFinding: ResearchFinding = {
    id: 'f_grounded',
    title: 'Villa Necchi Campiglio',
    category: 'Architecture',
    creatorOrEra: '1935',
    retrievedEvidence: 'Archival monograph plate of frosted glass sliding doors.',
    modelInterpretation: 'Explores frosted light thresholds.',
    whyItConnects: 'Shared frosted glass surface',
    sourceTitle: 'Villa Necchi Archive',
    sourceUri: 'https://example.org/villa-necchi',
    query: 'frosted glass',
    mode: 'Historical Lineage',
    createdAt: Date.now(),
  };

  const syntheticFinding: ResearchFinding = {
    id: 'f_gen',
    title: 'Conceptual Light Study',
    category: 'Concept',
    creatorOrEra: 'Contemporary',
    retrievedEvidence: 'No external source matched.',
    modelInterpretation: 'Synthetic reflection study.',
    whyItConnects: 'Explores specular shadow geometry.',
    sourceTitle: 'Internal synthesis',
    query: 'specular shadow',
    mode: 'Visual Similarity',
    createdAt: Date.now(),
  };

  const exp1 = explainWhyScryResultAppeared({ finding: groundedFinding, mode: 'bridge' });
  const exp2 = explainWhyScryResultAppeared({ finding: syntheticFinding, mode: 'resonate' });

  assert.equal(exp1.epistemicLabel, 'Retrieved reference');
  assert.equal(exp2.epistemicLabel, 'Generated interpretation');
});

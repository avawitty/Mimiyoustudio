import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  buildMirrorReadingJsonLd,
  DETERMINISTIC_MIRROR_EPIGRAPH,
  diffSilveredReflections,
  inspectSilveredSchema,
  resolveSiteGraphEntityGuide,
} from '../src/utils/silveredSchema';
import {
  ContinuumAdapter,
  PRELUDE_PRIMARY_COPY,
} from '../src/utils/continuumAdapter';
import { ContinuumPrelude } from '../src/components/ContinuumPrelude';
import { verifyEditorialInvariant } from '../src/utils/editorialInvariant';
import {
  buildPublicPublicationJsonLd,
  CANONICAL_SITE_IDS,
} from '../src/utils/semanticGraph';
import { createDefaultStudioConfig } from '../src/utils/studioSessionCompiler';
import type { StudioSessionProvenance, ZineMetadata } from '../src/types';

function loadFoundationalPsycheZine(): ZineMetadata {
  const raw = fs.readFileSync(
    path.resolve(process.cwd(), 'src/data/foundationalZines.json'),
    'utf8'
  );
  const zines = JSON.parse(raw) as ZineMetadata[];
  const psyche = zines.find((z) => z.slug === 'psyche-and-the-feed');
  assert.ok(psyche, 'Expected psyche-and-the-feed foundational publication');
  return psyche;
}

test('Silvered Schema parses public/mimi-you.jsonld deterministically with principal entities and zero errors', () => {
  const rawSiteGraph = fs.readFileSync(
    path.resolve(process.cwd(), 'public/mimi-you.jsonld'),
    'utf8'
  );

  const report = inspectSilveredSchema(rawSiteGraph, {
    sourceLabel: 'Site Graph · public/mimi-you.jsonld',
    sourceKind: 'site-graph',
  });

  assert.equal(report.declaration.context, 'https://schema.org');
  assert.equal(report.declaration.declaredNodeCount, 6);
  assert.equal(report.reflection.deterministic, true);
  assert.equal(report.reflection.epigraph, DETERMINISTIC_MIRROR_EPIGRAPH);
  assert.equal(report.reflection.valid, true);
  assert.equal(report.reflection.errorCount, 0);
  assert.equal(report.reflection.warningCount, 0);

  const principalTypes = report.reflection.principalEntities.map((e) => e.primaryType);
  assert.deepEqual(principalTypes, ['WebSite', 'WebApplication', 'Organization']);

  const appEntity = report.reflection.entities.find(
    (e) => e.id === CANONICAL_SITE_IDS.application
  );
  assert.ok(appEntity, 'WebApplication canonical entity must exist');
  assert.equal(appEntity.primaryType, 'WebApplication');

  // Verify extracted relationships are resolved internally
  assert.ok(report.reflection.relationships.length >= 6);
  assert.ok(report.reflection.relationships.every((rel) => rel.targetResolved));

  // Verify interpretation boundary is strictly non-authoritative
  assert.equal(report.interpretation.authoritative, false);
  assert.equal(report.interpretation.requiresExplicitInvocation, true);
});

test('Silvered Schema flags malformed relationships, missing ids, unsupported types, and diffs versions', () => {
  const flawedGraph = {
    '@graph': [
      {
        '@type': 'CustomUnsupportedEntity',
        name: 'Unindexed Fragment',
        publisher: { '@id': 'https://www.mimi.you/#nonexistent' },
      },
      {
        '@id': 'https://www.mimi.you/#dup',
        name: 'No Type Node',
      },
      {
        '@id': 'https://www.mimi.you/#dup',
        '@type': 'Organization',
        name: 'Duplicate ID Org',
      },
    ],
  };

  const report = inspectSilveredSchema(flawedGraph, { sourceKind: 'custom' });
  const codes = new Set(report.reflection.findings.map((f) => f.code));

  assert.equal(report.reflection.valid, false);
  assert.ok(codes.has('MISSING_CONTEXT'));
  assert.ok(codes.has('MISSING_ID'));
  assert.ok(codes.has('MISSING_TYPE'));
  assert.ok(codes.has('DUPLICATE_ID'));
  assert.ok(codes.has('UNRESOLVED_REFERENCE'));
  assert.ok(codes.has('UNSUPPORTED_TYPE'));

  const v1 = inspectSilveredSchema({
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': 'https://www.mimi.you/#organization', name: 'Mimi Studio' },
    ],
  });
  const v2 = inspectSilveredSchema({
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': 'https://www.mimi.you/#organization', name: 'Mimi Studio' },
      {
        '@type': 'WebApplication',
        '@id': 'https://www.mimi.you/#application',
        name: 'mimi::you',
        publisher: { '@id': 'https://www.mimi.you/#organization' },
      },
    ],
  });
  const diff = diffSilveredReflections(v1, v2);
  assert.equal(diff.unchanged, false);
  assert.deepEqual(diff.addedEntityIds, ['https://www.mimi.you/#application']);
  assert.equal(diff.addedRelationships.length, 1);
});

test('ContinuumAdapter maps StudioSessionConfig & StudioSessionProvenance honestly across all lifecycle phases without mutation', () => {
  const config = createDefaultStudioConfig();
  config.studio.references.continuum = ['zine_01'];
  config.studio.references.anchors = ['anchor_01'];
  config.studio.references.specimens = ['spec_01'];
  config.studio.intelligence.treatments = ['treat_01'];
  config.studio.intelligence.lenses = [{ id: 'editorial', weight: 0.8 }];

  const provenance: StudioSessionProvenance = {
    compiledAt: 1795000000000,
    effortMode: 'normal',
    outputType: 'zine',
    privacy: 'private',
    groundingEnabled: false,
    groundingSources: ['library'],
    researchDepth: 'quick',
    activeLenses: [{ id: 'editorial', weight: 0.8 }],
    boundAnchorLabels: ['Scarpa Travertine'],
    boundSpecimenLabels: ['Obsidian Leaf'],
    linkedContinuumTitles: ['Psyche and The Feed'],
    activeTreatmentName: '35mm Silver Gelatin',
    tailorDnaApplied: true,
    linguisticSignatureApplied: true,
    addressTags: [],
    topicTags: [],
    protocolPresetName: null,
    warnings: [],
  };

  const configSnapshot = JSON.stringify(config);
  const provenanceSnapshot = JSON.stringify(provenance);

  // 1. Idle
  const idlePrelude = ContinuumAdapter.adapt({
    config,
    provenance,
    sessionPersistence: { ready: false, started: false },
  });
  assert.equal(idlePrelude.phase, 'idle');
  assert.equal(idlePrelude.copy.primary, PRELUDE_PRIMARY_COPY.idle);
  assert.equal(idlePrelude.application, CANONICAL_SITE_IDS.application);

  // 2. Restoring (nothing yet loaded)
  const restoringPrelude = ContinuumAdapter.adapt({
    config: createDefaultStudioConfig(),
    provenance: null,
    sessionPersistence: { ready: false, started: true },
    inventory: {},
  });
  assert.equal(restoringPrelude.phase, 'restoring');
  assert.equal(restoringPrelude.copy.primary, 'Gathering your threads');

  // 3. Resolving (some categories available while sessionPersistence still resolving)
  const resolvingPrelude = ContinuumAdapter.adapt({
    config,
    provenance,
    sessionPersistence: { ready: false, started: true },
    inventory: {
      anchors: { availableCount: 2, knownIds: ['anchor_01', 'anchor_02'] },
    },
  });
  assert.equal(resolvingPrelude.phase, 'resolving');
  assert.equal(resolvingPrelude.copy.primary, 'Resuming your Continuum');

  // 4. Ready (all bound IDs verified in persisted inventory)
  const readyPrelude = ContinuumAdapter.adapt({
    config,
    provenance,
    sessionPersistence: { ready: true, restoredFound: true, hasDraftInput: true },
    inventory: {
      issues: { availableCount: 3, knownIds: ['zine_01', 'zine_02', 'zine_03'] },
      treatments: { availableCount: 4, knownIds: ['treat_01'] },
      anchors: { availableCount: 2, knownIds: ['anchor_01', 'anchor_02'] },
      specimens: { availableCount: 1, knownIds: ['spec_01'] },
      lenses: { availableCount: 2 },
    },
  });
  assert.equal(readyPrelude.phase, 'ready');
  assert.equal(readyPrelude.copy.primary, 'Your Continuum is ready');
  assert.equal(readyPrelude.continuum.activeCategories.length, 5);
  assert.equal(readyPrelude.continuum.lacunae.length, 0);

  // 5. Partial with Lacuna Register (missing bound anchor & unavailable specimens)
  const partialPrelude = ContinuumAdapter.adapt({
    config,
    provenance,
    sessionPersistence: { ready: true, restoredFound: true },
    inventory: {
      issues: { availableCount: 1, knownIds: ['zine_01'] },
      treatments: { availableCount: 1, knownIds: ['treat_01'] },
      anchors: { availableCount: 0, knownIds: [] }, // anchor_01 missing -> lacuna
      specimens: { unavailable: true }, // category unavailable -> lacuna
      lenses: { availableCount: 1 },
    },
  });
  assert.equal(partialPrelude.phase, 'partial');
  assert.equal(partialPrelude.copy.primary, 'Some context is still unavailable');
  assert.equal(partialPrelude.continuum.categories.specimens.available, false);
  assert.equal(partialPrelude.continuum.categories.specimens.status, 'unavailable');
  assert.ok(
    partialPrelude.continuum.lacunae.some(
      (l) => l.category === 'anchors' && l.missingId === 'anchor_01'
    )
  );

  // 6. Empty (clean desk, zero persisted items)
  const emptyConfig = createDefaultStudioConfig();
  emptyConfig.studio.intelligence.lenses = [];
  const emptyPrelude = ContinuumAdapter.adapt({
    config: emptyConfig,
    provenance: null,
    sessionPersistence: { ready: true, restoredFound: false, hasDraftInput: false },
    inventory: {
      issues: { availableCount: 0, knownIds: [] },
      treatments: { availableCount: 0, knownIds: [] },
      anchors: { availableCount: 0, knownIds: [] },
      specimens: { availableCount: 0, knownIds: [] },
      lenses: { availableCount: 0 },
    },
  });
  assert.equal(emptyPrelude.phase, 'empty');
  assert.equal(emptyPrelude.continuum.availableCategories.length, 0);

  // 7. Error (never leaks raw technical error string / storage key)
  const errorPrelude = ContinuumAdapter.adapt({
    config,
    provenance,
    sessionPersistence: {
      ready: false,
      error: 'IndexedDB QuotaExceededError on mimi_worktable_active_v2',
    },
  });
  assert.equal(errorPrelude.phase, 'error');
  assert.equal(errorPrelude.copy.primary, 'We couldn’t restore your session');
  assert.doesNotMatch(errorPrelude.copy.secondary, /IndexedDB|QuotaExceeded|mimi_worktable/i);

  // Verify read-only purity (zero mutation of input config/provenance)
  assert.equal(JSON.stringify(config), configSnapshot);
  assert.equal(JSON.stringify(provenance), provenanceSnapshot);
});

test('ContinuumPrelude renders accessible orbital SVG, exact copy, Lacuna Register, reduced-motion static mode, and error recovery', () => {
  const config = createDefaultStudioConfig();
  config.studio.references.anchors = ['missing_anchor_99'];

  const partialPrelude = ContinuumAdapter.adapt({
    config,
    provenance: null,
    sessionPersistence: { ready: true, restoredFound: true },
    inventory: {
      issues: { availableCount: 2, knownIds: ['z1', 'z2'] },
      treatments: { availableCount: 0, knownIds: [] },
      anchors: { availableCount: 0, knownIds: [] },
      specimens: { availableCount: 0, knownIds: [] },
      lenses: { availableCount: 1 },
    },
    reducedMotion: true,
  });

  const html = renderToStaticMarkup(
    React.createElement(ContinuumPrelude, {
      prelude: partialPrelude,
      onRetry: () => {},
      onDismiss: () => {},
    })
  );

  assert.match(html, /MIMI/);
  assert.match(html, /CONTINUUM/);
  assert.match(html, /Issues/);
  assert.match(html, /Treatments/);
  assert.match(html, /Anchors/);
  assert.match(html, /Specimens/);
  assert.match(html, /Lenses/);
  assert.match(html, /Some context is still unavailable/);
  assert.match(html, /Lacuna Register/);
  assert.match(html, /Retry restoration/);
  assert.match(html, /Continue with clean desk/);
  // Reduced-motion static equivalent omits animated orbit classes
  assert.doesNotMatch(html, /continuum-orbit-drift/);
});

test('Editorial Invariant verifies Psyche and The Feed retains identical text, sources, assets, and JSON-LD across Genesis, Editorial, and Ethereal grammars', () => {
  const psyche = loadFoundationalPsycheZine();

  const pairs: Array<['genesis' | 'editorial' | 'ethereal', 'genesis' | 'editorial' | 'ethereal']> =
    [
      ['genesis', 'editorial'],
      ['editorial', 'ethereal'],
      ['genesis', 'ethereal'],
    ];

  for (const [grammarA, grammarB] of pairs) {
    const report = verifyEditorialInvariant(psyche, grammarA, grammarB);
    assert.equal(report.invariantPreserved, true, `Invariant failed for ${grammarA} vs ${grammarB}`);
    assert.equal(
      report.identityA.canonicalPublicationId,
      'https://www.mimi.you/z/psyche-and-the-feed#publication'
    );
    assert.equal(
      report.identityA.canonicalPublicationId,
      report.identityB.canonicalPublicationId
    );
    assert.equal(
      report.identityA.semanticGraphDigest,
      report.identityB.semanticGraphDigest
    );
    assert.equal(
      report.identityA.approvedNarrativeDigest,
      report.identityB.approvedNarrativeDigest
    );
    assert.deepEqual(report.identityA.sourceReferences, report.identityB.sourceReferences);
    assert.deepEqual(report.identityA.assetIdentities, report.identityB.assetIdentities);
    assert.notEqual(
      report.presentationTokensA.presentation.preset,
      report.presentationTokensB.presentation.preset
    );
  }

  // Also confirm Obsidian Mirror's Silvered Schema deterministically parses the Psyche Semantic Edition
  const psycheJsonLd = buildPublicPublicationJsonLd({
    zine: psyche,
    visibility: 'public',
    isPersisted: true,
    slug: psyche.slug,
    publishedAt: psyche.publicationDate,
  });
  const editionReflection = inspectSilveredSchema(
    psycheJsonLd as unknown as Record<string, unknown>,
    {
      sourceLabel: 'Semantic Edition · /z/psyche-and-the-feed',
      sourceKind: 'semantic-edition',
    }
  );
  assert.equal(editionReflection.reflection.valid, true);
  assert.ok(
    editionReflection.reflection.entities.some(
      (e) =>
        e.primaryType === 'PublicationIssue' &&
        e.id === 'https://www.mimi.you/z/psyche-and-the-feed#publication'
    )
  );
});

test('buildMirrorReadingJsonLd emits valid CreativeWork JSON-LD linked to canonical site graph with non-authoritative role', () => {
  const sampleReading = {
    id: 'reading_2026_11_21',
    ownerId: 'ghost_user',
    createdAt: 1795200000000,
    updatedAt: 1795200000000,
    schemaVersion: 1,
    source: 'obsidian_mirror',
    approvalState: 'draft' as const,
    visibility: 'private' as const,
    dateKey: '2026-11-21',
    personalizationEnabled: true,
    qualitativeAlignment: 'calibrated',
    todaysMotif: {
      title: 'The Silvered Aperture',
      summary: 'Holding structure and spontaneity in productive contrast.',
      attributedTo: 'Mimi Studio Archive',
    },
    recurringCreativeTension: {
      poles: ['Archival Precision', 'Lived Spontaneity'],
      description: 'Tension between formal editorial grids and raw field notes.',
      attributedTo: 'Mimi Studio Archive',
    },
    associatedReference: {
      title: 'Carlo Scarpa — Brion Sanctuary',
      sourceType: 'Architecture',
      context: 'Stepped concrete edges framing shifting natural light.',
    },
    reflectiveInterpretation:
      'Your recent notes keep returning to thresholds where rigid frames reveal organic irregularity.',
    optionalCreativeExercise:
      'Compose one spread using only two typographic sizes and one uncropped archival photograph.',
  };

  const jsonLd = buildMirrorReadingJsonLd(sampleReading);
  assert.equal(jsonLd['@type'], 'CreativeWork');
  assert.equal(
    jsonLd['@id'],
    'https://www.mimi.you/obsidian-mirror/readings/reading_2026_11_21'
  );
  assert.equal(
    jsonLd.additionalType,
    'https://www.mimi.you/ontology/ObsidianMirrorReading'
  );
  assert.deepEqual(jsonLd.isPartOf, { '@id': CANONICAL_SITE_IDS.website });
  assert.deepEqual(jsonLd.creator, { '@id': CANONICAL_SITE_IDS.application });
  assert.deepEqual(jsonLd.publisher, { '@id': CANONICAL_SITE_IDS.organization });
  assert.equal(jsonLd['mimi:epistemicRole'], 'non-authoritative-interpretation');

  const inspection = inspectSilveredSchema(jsonLd, {
    sourceLabel: 'Obsidian Reading JSON-LD',
    sourceKind: 'custom',
  });
  assert.equal(inspection.reflection.valid, true);
  assert.equal(inspection.reflection.errorCount, 0);
  assert.equal(inspection.reflection.extractedNodeCount, 1);
  assert.equal(inspection.reflection.relationships.length, 3);
});

test('resolveSiteGraphEntityGuide surfaces declared definition for #aesthetic-intelligence and links foundational articles', () => {
  const rawSiteGraph = fs.readFileSync(
    path.resolve(process.cwd(), 'public/mimi-you.jsonld'),
    'utf8'
  );
  const report = inspectSilveredSchema(rawSiteGraph, {
    sourceLabel: '/mimi-you.jsonld',
    sourceKind: 'site-graph',
  });

  const aestheticEntity = report.reflection.entities.find(
    (e) => e.id === 'https://www.mimi.you/#aesthetic-intelligence'
  );
  assert.ok(aestheticEntity, 'Expected #aesthetic-intelligence entity in public/mimi-you.jsonld');

  const guide = resolveSiteGraphEntityGuide(
    aestheticEntity,
    report.reflection.relationships
  );
  assert.equal(guide.shortFragment, '#aesthetic-intelligence');
  assert.equal(guide.definitionSource, 'declared-jsonld');
  assert.match(guide.definition, /capacity to perceive, interpret, and evaluate aesthetic choices/i);
  assert.ok(guide.editorialNote && guide.editorialNote.length > 0);
  assert.ok(guide.incoming.length >= 2);
  assert.ok(
    guide.links.some((l) => l.kind === 'article' && l.articleSlug === 'mimi-you'),
    'Expected #aesthetic-intelligence to link to /z/mimi-you'
  );
  assert.ok(
    guide.links.some((l) => l.kind === 'article' && l.articleSlug === 'psyche-and-the-feed'),
    'Expected #aesthetic-intelligence to link to /z/psyche-and-the-feed'
  );
});



import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  RESEARCH_TAXONOMY_METHODOLOGY,
  generateCulturalAtlasData,
  buildCoverCompositeMonograph,
  buildCuratedPlateNarrative,
} from './plateIntelligence';
import {
  detectReferenceWriteupLeakage,
  synthesizeDeterministicResearchIntelligence,
} from './zineResearchIntelligence';

test('RESEARCH_TAXONOMY_METHODOLOGY encodes structural methodology without hardcoded fashion clusters', () => {
  assert.deepEqual(RESEARCH_TAXONOMY_METHODOLOGY.epistemicHierarchy, [
    'documented_fact',
    'analytical_inference',
    'speculative_interpretation',
  ]);
  assert.equal(RESEARCH_TAXONOMY_METHODOLOGY.clusterRequirements.forbidsInventedCitations, true);
  assert.equal(RESEARCH_TAXONOMY_METHODOLOGY.clusterRequirements.minClusters, 1);
  assert.deepEqual(RESEARCH_TAXONOMY_METHODOLOGY.clusterRequirements.targetClusterRange, [3, 6]);
  assert.equal(RESEARCH_TAXONOMY_METHODOLOGY.clusterRequirements.adaptiveToEvidenceDensity, true);
  assert.equal(
    detectReferenceWriteupLeakage(RESEARCH_TAXONOMY_METHODOLOGY).length,
    0
  );
});

test('generateCulturalAtlasData produces query-dependent clusters, axes, and temporal dynamics with zero reference write-up leakage', () => {
  const hydroAtlas = generateCulturalAtlasData({
    title: 'Concrete & Meltwater',
    rawInquiry: 'Post-war Alpine hydroelectric dams, concrete aggregate aging, and territorial water governance in Switzerland',
  });
  const typoAtlas = generateCulturalAtlasData({
    title: 'Matrices on the Golden Horn',
    rawInquiry: 'Ottoman movable Arabic typefaces in 18th-century Constantinople: Ibrahim Müteferrika press and calligraphic guild authority',
  });

  assert.ok(hydroAtlas.clusters.length >= 4);
  assert.ok(typoAtlas.clusters.length >= 4);
  assert.notEqual(hydroAtlas.dimensions.yAxis.high, typoAtlas.dimensions.yAxis.high);
  assert.notEqual(hydroAtlas.clusters[0].name, typoAtlas.clusters[0].name);
  assert.notEqual(
    hydroAtlas.aestheticClocks[0].modelName,
    typoAtlas.aestheticClocks[0].modelName
  );

  // Confirm zero leakage from the 2026 Fashion & Beauty reference write-up
  assert.deepEqual(detectReferenceWriteupLeakage(hydroAtlas), []);
  assert.deepEqual(detectReferenceWriteupLeakage(typoAtlas), []);
});

test('buildCoverCompositeMonograph produces 3:4 poster layout grounded in actual inquiry domain without Soft Brutalism or ICD-10 defaults', () => {
  const monograph = buildCoverCompositeMonograph({
    title: 'Cytoplasmic Cartography',
    issueNumeral: '03',
    handle: 'researcher_01',
    audioTrackTitle: 'Oscillation Study 01',
  });

  assert.equal(monograph.aspectRatio, '3:4');
  assert.equal(monograph.headerWatermark, 'M I M I : : Y O U');
  assert.equal(monograph.footerWatermark, 'M I M I : : Y O U');
  assert.equal(monograph.issueNumeral, '03');
  assert.equal(monograph.titleHierarchy.mainTitle, 'Cytoplasmic Cartography');
  assert.equal(monograph.audioEmbed.trackTitle, 'Oscillation Study 01');
  assert.equal(monograph.audioEmbed.provider, 'lyria');
  assert.ok(monograph.embedCode.iframeHtml.includes('padding-top: 133.3333%'));
  assert.deepEqual(detectReferenceWriteupLeakage(monograph), []);
});

test('buildCuratedPlateNarrative refrains from artificial 5-Act padding and never fabricates Vogue/Bazaar/ThredUp citations', () => {
  const ungrounded = buildCuratedPlateNarrative({
    rawThought: 'Physarum polycephalum slime-mold spatial pathfinding and non-neural memory',
    tone: 'Academic',
    handle: 'subject_bio',
  });

  assert.equal(ungrounded.acts.length, 4);
  assert.equal(ungrounded.pages.length, 4);
  assert.deepEqual(detectReferenceWriteupLeakage(ungrounded), []);

  for (const page of ungrounded.pages) {
    assert.ok(page.headline && page.headline.length > 5);
    assert.ok(page.bodyCopy && page.bodyCopy.length > 80);
    assert.ok(page.tactileLedger);
    assert.ok(page.epistemicSummary?.includes('unverified context'));
    // Ungrounded synthesis must NOT attach invented external URLs
    assert.equal(page.groundingCitations, undefined);
  }

  // With verified external sources supplied, citations bind strictly to those sources
  const groundedIntel = synthesizeDeterministicResearchIntelligence({
    rawText: 'Physarum polycephalum slime-mold spatial pathfinding and Tokyo rail network optimization',
    externalGroundedSources: [
      {
        title: 'Science: Rules for Biologically Inspired Adaptive Network Design (Tero et al., 2010)',
        uri: 'https://www.science.org/doi/10.1126/science.1177894',
        method: 'search_grounding',
      },
    ],
  });
  const grounded = buildCuratedPlateNarrative({
    rawThought: 'Physarum polycephalum slime-mold spatial pathfinding',
    tone: 'Academic',
    handle: 'subject_bio',
    intelligence: groundedIntel,
  });

  assert.ok(grounded.pages[0].groundingCitations && grounded.pages[0].groundingCitations.length > 0);
  assert.equal(
    grounded.pages[0].groundingCitations![0].pageOrUrl,
    'https://www.science.org/doi/10.1126/science.1177894'
  );
});

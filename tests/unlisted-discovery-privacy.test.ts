import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractDiscoveryKeywords,
  scoreZineDiscoveryMatch,
} from '../src/utils/unlistedDiscoveryIndex';
import {
  resolveEditionShareMetadata,
  applyShareMetadataToHtml,
} from '../src/utils/editorialShareCard';
import {
  evaluateSemanticEditionEligibility,
  buildPublicPublicationJsonLd,
} from '../src/utils/semanticGraph';
import type { ZineMetadata } from '../src/types';

function makeSampleZine(overrides: Partial<ZineMetadata> = {}): ZineMetadata {
  return {
    id: 'zine_porcelain_study_01',
    userId: 'curator_01',
    userHandle: 'atelier_solis',
    title: 'Glazed Porcelain Echoes',
    subtitle: 'Architectural cladding and ceramic stillness',
    tone: 'Editorial',
    timestamp: 1760000000000,
    likes: 4,
    isPublic: false,
    visibility: 'unlisted',
    tags: ['porcelain', '[SYSTEM_TAG]', 'semper', 'brutalist travertine'],
    content: {
      title: 'Glazed Porcelain Echoes',
      oracular_mirror:
        'A slow meditation on porcelain envelopes, ball-joint geometry, and archival daylight.',
      tombstone: {
        title: 'Glazed Porcelain Echoes',
        temporal_range: '2026',
        materials: 'Glazed porcelain, raw travertine, silver gelatin',
        source: 'Kyoto / Zurich',
        accession_note: 'Glazed porcelain, raw travertine, silver gelatin',
      },
      pages: [
        {
          pageNumber: 1,
          layoutType: 'editorial-spread',
          headline: 'Plate I: Semperian Cladding & Ball-Joint Truth',
          bodyCopy: 'Visible mechanical joints anchor translucent photographic echoes.',
          imagePrompt: 'Glazed porcelain architectural wall in crisp daylight.',
        },
        {
          pageNumber: 2,
          layoutType: 'editorial-spread',
          headline: 'Plate II: Ghost Mode Halation',
          bodyCopy: 'Soft-focus analog film grain dissolves rigid ceramic boundaries.',
          imagePrompt: 'Soft focus analog film study of travertine.',
        },
      ],
    },
    ...overrides,
  } as ZineMetadata;
}

test('extractDiscoveryKeywords returns <= 16 Public-Aperture-safe tokens without stop words or system tags', () => {
  const zine = makeSampleZine({
    tags: [
      'porcelain',
      '[INTERNAL_DEBUG]',
      'the',
      'a',
      'brutalist',
      'ceramic',
      'travertine',
      'halation',
      'monograph',
      'architecture',
      'sculpture',
      'archive',
      'daylight',
      'stillness',
      'envelopes',
      'geometry',
      'cladding',
      'silver',
      'gelatin',
      'zurich',
      'kyoto',
    ],
  });

  const keywords = extractDiscoveryKeywords(zine);
  assert.ok(keywords.length > 0 && keywords.length <= 16, `expected 1..16 keywords, got ${keywords.length}`);
  assert.ok(keywords.includes('porcelain'));
  assert.ok(keywords.includes('brutalist'));
  assert.ok(!keywords.some((k) => k.includes('[')));
  assert.ok(!keywords.includes('the'));
  assert.ok(keywords.every((k) => k.length >= 2 && k.length <= 48));
});

test('scoreZineDiscoveryMatch ranks title & keyword matches above thesis/plate matches and supports multi-term queries', () => {
  const titleMatchZine = makeSampleZine({
    id: 'z_title',
    title: 'Travertine Architecture Atlas',
    tags: ['monograph'],
  });
  const plateMatchZine = makeSampleZine({
    id: 'z_plate',
    title: 'Quiet Field Notes',
    subtitle: 'Seasonal impressions',
    tags: ['notes'],
    content: {
      title: 'Quiet Field Notes',
      oracular_mirror: 'Notes on light.',
      expanded_reflection: 'Notes on architectural stone surfaces.',
      voiceoverScript: 'Notes on light.',
      ambientDirection: 'Quiet room tone.',
      tombstone: {
        title: 'Quiet Field Notes',
        temporal_range: '2026',
        materials: 'Stone and archival paper',
        source: 'Field Archive',
        accession_note: 'Study.',
      },
      pages: [
        {
          pageNumber: 1,
          layoutType: 'editorial-spread',
          headline: 'Travertine Pavilion Study',
          bodyCopy: 'Stone surfaces.',
          imagePrompt: 'Travertine pavilion.',
        },
      ],
    },
  });
  const unrelatedZine = makeSampleZine({
    id: 'z_unrelated',
    title: 'Botanical Herbarium',
    subtitle: 'Pressed alpine flora',
    tags: ['botany', 'herbarium'],
    content: {
      title: 'Botanical Herbarium',
      oracular_mirror: 'Pressed mosses and mountain ferns.',
      expanded_reflection: 'Pressed mosses collected at altitude.',
      voiceoverScript: 'Pressed alpine flora.',
      ambientDirection: 'Wind through pines.',
      tombstone: {
        title: 'Botanical Herbarium',
        temporal_range: '2026',
        materials: 'Cotton rag paper, dried specimens',
        source: 'Alps',
        accession_note: 'Cotton rag paper, dried specimens',
      },
      pages: [
        {
          pageNumber: 1,
          layoutType: 'editorial-spread',
          headline: 'Alpine Mosses',
          bodyCopy: 'Collected at 2200m.',
          imagePrompt: 'Pressed mosses.',
        },
      ],
    },
  });

  const sTitle = scoreZineDiscoveryMatch(titleMatchZine, 'travertine');
  const sPlate = scoreZineDiscoveryMatch(plateMatchZine, 'travertine');
  const sNone = scoreZineDiscoveryMatch(unrelatedZine, 'travertine');

  assert.ok(sTitle.score > sPlate.score, 'title match should outrank plate-only match');
  assert.ok(sPlate.score > 0, 'plate headline match should score > 0');
  assert.ok(sPlate.matchedFields.includes('plate'));
  assert.equal(sNone.score, 0, 'unrelated zine should score 0');

  const multiTerm = scoreZineDiscoveryMatch(
    makeSampleZine(),
    'porcelain halation',
    ['porcelain', 'halation']
  );
  assert.ok(multiTerm.score > 0, 'multi-term query across keywords/plates should match');
});

test('editorialShareCard emits indexable discovery meta tags when allowSearchIndexing is true and noindex without tags when false', () => {
  const baseHtml = `<!doctype html><html><head><title>Mimi::you</title></head><body></body></html>`;
  const zine = makeSampleZine();

  const indexedMeta = resolveEditionShareMetadata({
    zine,
    publication: {
      visibility: 'unlisted',
      slug: 'glazed-porcelain-echoes',
      shareToken: 'shr_porcelain_token_1234',
      allowSearchIndexing: true,
      searchKeywords: ['porcelain', 'travertine', 'halation'],
      publishedAt: '2026-12-01T12:00:00.000Z',
    },
    routeKey: 'shr_porcelain_token_1234',
    canonicalOrigin: 'https://www.mimi.you',
    assetOrigin: 'https://www.mimi.you',
  });

  assert.ok(indexedMeta, 'expected resolved metadata for search-indexed unlisted edition');
  assert.equal(indexedMeta.robots, 'index, follow');
  assert.equal(indexedMeta.allowSearchIndexing, true);
  const indexedHtml = applyShareMetadataToHtml(baseHtml, indexedMeta);
  assert.match(indexedHtml, /name="robots"\s+content="index, follow"/);
  assert.match(indexedHtml, /name="keywords"\s+content="porcelain, travertine, halation"/);
  assert.match(indexedHtml, /property="article:tag"\s+content="porcelain"/);
  assert.match(indexedHtml, /property="article:published_time"\s+content="2026-12-01T12:00:00\.000Z"/);

  const optedOutMeta = resolveEditionShareMetadata({
    zine,
    publication: {
      visibility: 'unlisted',
      slug: 'glazed-porcelain-echoes',
      shareToken: 'shr_porcelain_token_1234',
      allowSearchIndexing: false,
      searchKeywords: ['porcelain', 'travertine', 'halation'],
      publishedAt: '2026-12-01T12:00:00.000Z',
    },
    routeKey: 'shr_porcelain_token_1234',
    canonicalOrigin: 'https://www.mimi.you',
    assetOrigin: 'https://www.mimi.you',
  });

  assert.ok(optedOutMeta, 'expected resolved metadata for opted-out unlisted edition');
  assert.equal(optedOutMeta.robots, 'noindex, nofollow');
  assert.equal(optedOutMeta.allowSearchIndexing, false);
  const optedOutHtml = applyShareMetadataToHtml(baseHtml, optedOutMeta);
  assert.match(optedOutHtml, /name="robots"\s+content="noindex, nofollow"/);
  assert.doesNotMatch(optedOutHtml, /name="keywords"/);
  assert.doesNotMatch(optedOutHtml, /property="article:tag"/);
});

test('semanticGraph allows JSON-LD for search-indexed unlisted zines and blocks opted-out or private zines', () => {
  const zine = makeSampleZine();

  const indexedEligibility = evaluateSemanticEditionEligibility({
    visibility: 'unlisted',
    slug: 'glazed-porcelain-echoes',
    isPersisted: true,
    publishedUrl: 'https://www.mimi.you/s/shr_porcelain_token_1234',
    title: zine.title,
    allowSearchIndexing: true,
  });
  assert.equal(indexedEligibility.eligible, true);

  const jsonLd = buildPublicPublicationJsonLd({
    zine,
    visibility: 'unlisted',
    isPersisted: true,
    slug: 'glazed-porcelain-echoes',
    publishedUrl: 'https://www.mimi.you/s/shr_porcelain_token_1234',
    allowSearchIndexing: true,
  });
  assert.ok(jsonLd, 'expected JSON-LD for search-indexed unlisted edition');
  const issueNode = jsonLd['@graph'].find((node) => node['@type'] === 'PublicationIssue');
  assert.ok(issueNode, 'expected PublicationIssue node inside JSON-LD @graph');
  assert.equal(issueNode.url, 'https://www.mimi.you/s/shr_porcelain_token_1234');

  const optedOutEligibility = evaluateSemanticEditionEligibility({
    visibility: 'unlisted',
    slug: 'glazed-porcelain-echoes',
    isPersisted: true,
    publishedUrl: 'https://www.mimi.you/s/shr_porcelain_token_1234',
    title: zine.title,
    allowSearchIndexing: false,
  });
  assert.equal(optedOutEligibility.eligible, false);
  assert.throws(
    () =>
      buildPublicPublicationJsonLd({
        zine,
        visibility: 'unlisted',
        isPersisted: true,
        slug: 'glazed-porcelain-echoes',
        publishedUrl: 'https://www.mimi.you/s/shr_porcelain_token_1234',
        allowSearchIndexing: false,
      }),
    /Search and discovery indexing has been disabled/
  );

  const privateEligibility = evaluateSemanticEditionEligibility({
    visibility: 'private',
    slug: 'glazed-porcelain-echoes',
    isPersisted: true,
    title: zine.title,
    allowSearchIndexing: true,
  });
  assert.equal(privateEligibility.eligible, false);
});

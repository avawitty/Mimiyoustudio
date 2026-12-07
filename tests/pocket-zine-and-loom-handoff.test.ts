import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPocketZineImposition,
  buildPocketZineSheetHtml,
} from '../src/utils/pocketZineImposition';
import {
  buildDefaultAudienceMatrix,
  buildDefaultMimiBrandDoctrine,
  createLoomCampaignFromZine,
} from '../src/utils/loomIntelligenceEngine';
import type { ZineMetadata } from '../src/types';

function makeFixtureZine(): ZineMetadata {
  return {
    id: 'zine_test_pocket_01',
    userId: 'user_test_1',
    userHandle: 'subject_01',
    title: 'Soft Architecture of Quiet Rooms',
    tone: 'Editorial',
    timestamp: 1700000100000,
    likes: 0,
    revisionNumber: 2,
    conceptualThesis: 'Domestic space records attention before memory does.',
    visualAnchor: 'Warm linen paper, restrained ink rules, wide margins',
    content: {
      provocation: 'What happens when a room stops performing for visitors?',
      oracular_mirror: 'Quiet architecture holds the trace of everyday rituals.',
      expanded_reflection: 'Every threshold negotiates privacy and light.',
      structuralConclusion: 'Design for stillness first, ornament second.',
      pages: [
        {
          pageNumber: 1,
          headline: 'Threshold & Light',
          subhead: 'Act I',
          bodyCopy: 'Morning enters along plaster edges before touching the table.',
        },
        {
          pageNumber: 2,
          headline: 'Tactile Timber',
          subhead: 'Act II',
          bodyCopy: 'Unfinished oak absorbs years of touch without demanding gloss.',
        },
        {
          pageNumber: 3,
          headline: 'Acoustic Restraint',
          subhead: 'Act III',
          bodyCopy: 'Heavy textiles dampen urgency and slow down speech.',
        },
      ],
    },
  } as unknown as ZineMetadata;
}

test('Pocket zine 1-sheet imposition orders 8 panels with rotated top row and upright bottom row', () => {
  const zine = makeFixtureZine();
  const sheet = buildPocketZineImposition(zine, 'letter');

  assert.equal(sheet.paperSize, 'letter');
  assert.equal(sheet.topRowRotated180.length, 4);
  assert.equal(sheet.bottomRowUpright.length, 4);

  // Mathematically verified 8-page 1-sheet fold imposition:
  // Top row (rotated 180deg): Pages 5, 4, 3, 2
  assert.deepEqual(
    sheet.topRowRotated180.map((p) => p.pageNumber),
    [5, 4, 3, 2]
  );

  // Bottom row (upright): Pages 6, 7, 8 (Back Cover), 1 (Front Cover)
  assert.deepEqual(
    sheet.bottomRowUpright.map((p) => p.pageNumber),
    [6, 7, 8, 1]
  );
  assert.equal(sheet.bottomRowUpright[2].role, 'back_cover');
  assert.equal(sheet.bottomRowUpright[3].role, 'front_cover');
});

test('Pocket zine printable HTML includes A4 landscape @page, cut slit guide, and edition title', () => {
  const zine = makeFixtureZine();
  const html = buildPocketZineSheetHtml(zine, 'a4');

  assert.match(html, /@page\s*\{\s*size:\s*A4 landscape/i);
  assert.match(html, /Soft Architecture of Quiet Rooms/);
  assert.match(html, /rotate\(180deg\)/);
  assert.match(html, /cut-slit|center slit/i);
});

test('createLoomCampaignFromZine originates Stage 1 Translate campaign without auto-compiling Stages 2-4', () => {
  const zine = makeFixtureZine();
  const doctrine = buildDefaultMimiBrandDoctrine('user_test_1');
  const audiences = buildDefaultAudienceMatrix('user_test_1');

  const campaign = createLoomCampaignFromZine({
    uid: 'user_test_1',
    zine,
    doctrine,
    audiences,
    calibrationMode: 'unconditioned',
    now: 1700001000000,
  });

  assert.equal(campaign.sourceCampaign.originMode, 'translate');
  assert.equal(campaign.sourceCampaign.sourceEditionId, zine.id);
  assert.equal(campaign.sourceCampaign.sourceEditionTitle, zine.title);
  assert.equal(campaign.sourceCampaign.headlineSeed, zine.title);
  assert.ok(
    campaign.sourceCampaign.resolvedConcordanceBindings.some(
      (b) => b.sourceId === doctrine.id
    ),
    'Should bind Brand Doctrine via Concordance'
  );
  assert.ok(
    campaign.sourceCampaign.resolvedConcordanceBindings.some(
      (b) => b.sourceId === zine.id
    ),
    'Should bind source Studio edition via Concordance'
  );

  // Never auto-compiles Stages 2–4
  assert.equal(campaign.stageState?.currentStage, 'originate');
  assert.equal(campaign.stageState?.directionCompiledAt, null);
  assert.equal(campaign.stageState?.dossiersCompiledAt, null);
  assert.equal(campaign.stageState?.packageBuiltAt, null);
  assert.equal(campaign.stageState?.packageMode, 'none');
  assert.equal(campaign.creativeApproaches.length, 0);
  assert.equal(campaign.platformDossiers.length, 0);
  assert.equal(campaign.assetManifest.length, 0);
  assert.equal(campaign.stageState?.fieldProvenance?.name?.source, 'user');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDefaultAccessions,
  buildDefaultSemioticTouchpoints,
  buildDefaultCommentaryBlocks,
  computeAccessionUsageLedger,
  enforceAccessionAndFacadeIntegrity,
  compileEditorialContextBundle,
  CANONICAL_TREATMENT_SETS,
} from './editorialIntelligence';
import { buildFallbackZine } from './zineLogic';

test('computeAccessionUsageLedger accounts for every accession outcome and respects publish=false', () => {
  const accessions = buildDefaultAccessions();
  const usage = computeAccessionUsageLedger({
    accessions,
    plateCount: 5,
    activeTreatmentId: 'treatment_01_archive',
  });

  assert.equal(usage.length, 3);
  // ACC.001 has publish: true, transform: false
  assert.equal(usage[0].accessionCode, 'ACC.001');
  assert.equal(usage[0].analyzed, true);
  assert.deepEqual(usage[0].placedInPlateIds, ['PLATE_01']);
  assert.equal(usage[0].derivativeAssetIds.length, 0);

  // ACC.002 has publish: true, transform: true
  assert.equal(usage[1].accessionCode, 'ACC.002');
  assert.deepEqual(usage[1].placedInPlateIds, ['PLATE_02']);
  assert.equal(usage[1].derivativeAssetIds.length, 1);

  // ACC.003 has publish: false, analyze: true (analytical evidence only)
  assert.equal(usage[2].accessionCode, 'ACC.003');
  assert.equal(usage[2].analyzed, true);
  assert.equal(usage[2].placedInPlateIds.length, 0);
  assert.match(usage[2].exclusionReason || '', /analytical evidence/i);
});

test('enforceAccessionAndFacadeIntegrity preserves user-selected Facade and does not shift plate images', () => {
  const accessions = buildDefaultAccessions();
  const touchpoints = buildDefaultSemioticTouchpoints();
  const commentary = buildDefaultCommentaryBlocks();
  const baseZine = buildFallbackZine('Objects of Affection', 'Chic', 'subject_01');

  const customFacadeUrl = 'https://example.com/custom-facade-cover.jpg';
  const result = enforceAccessionAndFacadeIntegrity({
    zine: baseZine,
    facadeUrl: customFacadeUrl,
    accessions,
    touchpoints,
    commentary,
    position: {
      subject: 'The Burgundy Bag & Boiled Wool Duster',
      thesis: 'Quiet clasps and unhemmed wool privilege material over logo noise.',
      perspective: 'critical',
      intent: 'critique',
      editorialDepth: 'essay',
    },
    activeTreatmentId: 'treatment_03_oxblood',
  });

  // Facade invariant: coverMediaUrl must equal customFacadeUrl
  assert.equal(result.coverMediaUrl, customFacadeUrl);
  assert.equal(result.editorialDocument?.cover?.isUserSelectedFacade, true);
  assert.equal(result.editorialDocument?.cover?.sourceAssetUrl, customFacadeUrl);

  // Plate 1 must receive ACC.001 (not the facade!), Plate 2 must receive ACC.002
  assert.equal(result.pages[0].originalMediaUrl, accessions[0].mediaUrl);
  assert.equal(result.pages[1].originalMediaUrl, accessions[1].mediaUrl);

  // ACC.003 has publish=false so it must never appear in pages
  const acc3UsedInPages = result.pages.some((p) => p.originalMediaUrl === accessions[2].mediaUrl);
  assert.equal(acc3UsedInPages, false);

  // Draft ai_proposed commentary (comm_seed_03) must not be silently promoted into plates
  const proposedTextUsed = result.pages.some((p) =>
    (p.bodyCopy || '').includes('Olivetti showroom')
  );
  assert.equal(proposedTextUsed, false);
});

test('compileEditorialContextBundle includes only analyzable accessions and approved commentary', () => {
  const accessions = buildDefaultAccessions();
  const touchpoints = buildDefaultSemioticTouchpoints();
  const commentary = buildDefaultCommentaryBlocks();

  const bundle = compileEditorialContextBundle({
    rawPrompt: 'Study on unbranded leather',
    worktableTitle: 'Objects of Affection',
    worktableSubtitle: 'A study in material, desire, and the things we choose to keep.',
    position: {
      subject: 'The Burgundy Bag',
      thesis: 'Material outlasts logo visibility.',
      perspective: 'critical',
      intent: 'critique',
      editorialDepth: 'essay',
    },
    accessions,
    touchpoints,
    commentary,
    activeTreatment: CANONICAL_TREATMENT_SETS[2],
  });

  assert.match(bundle, /ACC\.001/);
  assert.match(bundle, /The Burgundy Bag/);
  assert.match(bundle, /03 \/ Oxblood/);
  // Unapproved ai_proposed block must not be in approved commentary bundle
  assert.doesNotMatch(bundle, /Olivetti showroom/);
});

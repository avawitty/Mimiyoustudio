import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CHROMATIC_REGISTERS,
  FONT_CATALOG,
  ONTOLOGY_SOURCES,
  ONTOLOGY_VERSION,
  TYPOGRAPHIC_CLASSIFICATIONS,
  getOntologySource,
} from '../src/data/aestheticCorrespondenceOntology';
import {
  adjustCalibrationDials,
  clearPlateOverride,
  compileEditorialCalibration,
  computeContrastRatio,
  diffFromOriginalProposal,
  evaluateContrastLevel,
  exportDesignBriefJson,
  exportDesignBriefMarkdown,
  mapEditorialRecordToIssueCssVars,
  regenerateUnlockedTokens,
  restoreRevision,
  saveNamedRevision,
  selectEditorialDirection,
  setPlateOverride,
  toggleColorTokenLock,
  toggleTypeTokenLock,
  updateColorToken,
  updateTypeToken,
  validateFontToken,
} from '../src/utils/aestheticCorrespondenceEngine';
import { resolveEditionShareMetadata } from '../src/utils/editorialShareCard';

test('ontology has valid version, epistemic classifications, and intact source bindings', () => {
  assert.match(ONTOLOGY_VERSION, /^\d{4}\.\d{2}\.\d+$/);
  assert.ok(CHROMATIC_REGISTERS.length >= 6);
  assert.ok(TYPOGRAPHIC_CLASSIFICATIONS.length >= 6);
  assert.ok(FONT_CATALOG.length >= 8);

  const sourceIds = new Set(ONTOLOGY_SOURCES.map((s) => s.id));
  assert.ok(sourceIds.size >= 10);

  for (const reg of CHROMATIC_REGISTERS) {
    assert.match(reg.alias, /^chroma::/);
    assert.ok(reg.counterinterpretations.length > 0);
    for (const sid of reg.sourceIds) {
      assert.ok(sourceIds.has(sid), `Missing source ${sid} on register ${reg.id}`);
    }
  }

  for (const cls of TYPOGRAPHIC_CLASSIFICATIONS) {
    assert.match(cls.alias, /^type::/);
    for (const sid of cls.sourceIds) {
      assert.ok(sourceIds.has(sid), `Missing source ${sid} on classification ${cls.id}`);
    }
  }
});

test('semantic compiler resolves :: aliases distinguishing subject, perception, and metaphor', () => {
  const record = compileEditorialCalibration({
    issueId: 'issue-botany-01',
    title: 'Field Notes on Moss and Quiet Archives',
    seedPrompt: 'Explore botanical herbarium archives with an urgent, unruly manifesto edge',
    summaryBrief: 'A study of living moss specimens mapped like an architectural blueprint.',
    coreThesis: 'Preservation is a palimpsest of sediment and active revision.',
    register: 'critical · sharp · manifesto',
    plateTopics: [{ key: 'plate-1', label: 'Specimen Mounting' }],
  });

  const subjects = record.entities.filter((e) => e.kind === 'subject');
  const perceptions = record.entities.filter((e) => e.kind === 'perception');
  const metaphors = record.entities.filter((e) => e.kind === 'metaphor');
  const plates = record.entities.filter((e) => e.kind === 'plate_topic');

  assert.ok(subjects.length >= 1);
  assert.ok(subjects[0].alias.startsWith('subject::'));
  assert.equal(subjects[0].id, 'subject_botany_ecology');

  assert.ok(perceptions.length >= 1);
  assert.ok(perceptions[0].alias.startsWith('perception::'));
  assert.equal(perceptions[0].id, 'perception_urgent');

  assert.ok(metaphors.length >= 1);
  assert.ok(metaphors[0].alias.startsWith('metaphor::'));

  assert.equal(plates[0].alias, 'plate::specimen-mounting');
});

test('engine generates 3 distinct creative directions with distinct registers and sources', () => {
  const record = compileEditorialCalibration({
    title: 'Nocturnal Cinema & Darkroom Memory',
    seedPrompt: 'Silver gelatin shadows and late night theater curtains',
    coreThesis: 'Darkness frames the threshold between memory and projection.',
    register: 'poetic · contemplative',
  });

  const cong = record.workingDirections.congruence;
  const count = record.workingDirections.counterpoint;
  const meta = record.workingDirections.metaphor;

  assert.notEqual(cong.registerId, count.registerId);
  assert.notEqual(cong.registerId, meta.registerId);
  assert.notEqual(count.registerId, meta.registerId);

  for (const dir of [cong, count, meta]) {
    assert.ok(dir.semanticRationale.length > 40);
    assert.ok(dir.alternativeInterpretations.length > 0);
    assert.ok(dir.practicalGuidance.length > 0);
    assert.ok(dir.sourceIds.every((id) => Boolean(getOntologySource(id))));
  }
});

test('locks protect approved color and typography tokens during regeneration and dials', () => {
  let record = compileEditorialCalibration({
    title: 'Ceramic Kilns and Warm Linen',
    seedPrompt: 'Handmade clay vessels and quiet craft studios',
  });

  // Lock accent color and display font after custom edits
  record = updateColorToken(record, 'congruence', 'accent', '#123456');
  record = toggleColorTokenLock(record, 'congruence', 'accent');
  record = updateTypeToken(record, 'congruence', 'display', { fontId: 'cormorant-garamond', weight: 600 });
  record = toggleTypeTokenLock(record, 'congruence', 'display');

  const origAccent = record.originalProposal.directions.congruence.colors.accent.hex;
  const origGround = record.originalProposal.directions.congruence.colors.ground.hex;

  // Apply dials — locked accent must stay #123456
  record = adjustCalibrationDials(record, 'congruence', { temperatureShift: 20, contrastShift: 15 });
  assert.equal(record.workingDirections.congruence.colors.accent.hex, '#123456');

  // Regenerate unlocked tokens — locked accent and display font must remain unchanged
  record = regenerateUnlockedTokens(record, 'congruence');
  assert.equal(record.workingDirections.congruence.colors.accent.hex, '#123456');
  assert.equal(record.workingDirections.congruence.typography.display.fontId, 'cormorant-garamond');
  assert.equal(record.workingDirections.congruence.typography.display.weight, 600);
  assert.equal(record.regenerationCount, 1);

  // Original proposal must stay completely immutable
  assert.equal(record.originalProposal.directions.congruence.colors.accent.hex, origAccent);
  assert.equal(record.originalProposal.directions.congruence.colors.ground.hex, origGround);

  const diffs = diffFromOriginalProposal(record, 'congruence');
  assert.ok(diffs.some((d) => d.field === 'accent' && d.currentValue === '#123456'));
});

test('version snapshots, restore, plate overrides, and exports behave accurately', () => {
  let record = compileEditorialCalibration({
    title: 'Architectural Dossier',
    seedPrompt: 'Brutalist concrete pavilion plans and cyanotype grids',
    plateTopics: [{ key: 'plate-1', label: 'South Elevation' }],
  });

  record = selectEditorialDirection(record, 'counterpoint');
  record = updateColorToken(record, 'counterpoint', 'accent', '#8F1D2C');
  record = setPlateOverride(record, {
    plateKey: 'plate-1',
    plateLabel: 'South Elevation',
    groundHex: '#111111',
  });
  record = saveNamedRevision(record, 'Critique Draft 1');
  const savedRevId = record.revisions[0].id;

  // Mutate further and then restore snapshot
  record = updateColorToken(record, 'counterpoint', 'accent', '#0055AA');
  record = clearPlateOverride(record, 'plate-1');
  assert.equal(record.plateOverrides['plate-1'], undefined);

  record = restoreRevision(record, savedRevId);
  assert.equal(record.workingDirections.counterpoint.colors.accent.hex, '#8F1D2C');
  assert.equal(record.plateOverrides['plate-1']?.groundHex, '#111111');

  // Exports
  const json = JSON.parse(exportDesignBriefJson(record));
  assert.equal(json.schema, 'mimi.editorial_calibration_brief.v1');
  assert.equal(json.ontologyVersion, ONTOLOGY_VERSION);
  assert.equal(json.selectedDirection.id, 'counterpoint');
  assert.ok(json.sources.length > 0);

  const md = exportDesignBriefMarkdown(record, 'Architectural Dossier');
  assert.match(md, /# Editorial Calibration Brief — Architectural Dossier/);
  assert.match(md, /## References/);

  // Scoped CSS variables only activate when appliedToIssue is true
  assert.equal(mapEditorialRecordToIssueCssVars(record), undefined);
  const appliedVars = mapEditorialRecordToIssueCssVars({ ...record, appliedToIssue: true });
  assert.equal(appliedVars?.['--mimi-issue-accent'], '#8F1D2C');
});

test('WCAG 2.1 contrast calculation and font validation are accurate', () => {
  assert.equal(computeContrastRatio('#000000', '#FFFFFF'), 21);
  assert.equal(computeContrastRatio('#FFFFFF', '#FFFFFF'), 1);

  const aaa = evaluateContrastLevel('#1C1917', '#FBF9F5');
  assert.equal(aaa.level, 'AAA');
  assert.equal(aaa.passesNormalText, true);

  const fail = evaluateContrastLevel('#CCCCCC', '#FFFFFF');
  assert.equal(fail.level, 'FAIL');
  assert.equal(fail.passesNormalText, false);

  const record = compileEditorialCalibration({ title: 'Type Check' });
  const fontCheck = validateFontToken(record.workingDirections.congruence.typography.mono);
  assert.equal(fontCheck.licenseCommercialOk, true);
  assert.equal(fontCheck.rendererCompatible, true);
  assert.ok(fontCheck.license.length > 0);
});

test('engine anchors 4 chromatic registers and rationale directly to the zine brief', () => {
  const record = compileEditorialCalibration({
    title: 'Oxidized Copper Notes',
    seedPrompt: 'Against infinite scroll, slow paper zines keep their edges.',
    centralMetaphor: 'A quiet refusal pressed in uncoated cotton rag',
    colorTheory: 'Warm uncoated paper anchored by deep carbon ink and verdigris accent.',
    visualPalette: ['#FBF9F5', '#EBE6DF', '#141413', '#109E6C'],
    ambientDirection: 'Dry paper tooth and archival stillness',
  });

  const cong = record.workingDirections.congruence;
  assert.equal(cong.colors.ground.hex, '#FBF9F5');
  assert.equal(cong.colors.ink.hex, '#141413');
  assert.equal(cong.colors.accent.hex, '#109E6C');
  assert.match(cong.semanticRationale, /uncoated cotton rag/i);
  assert.match(cong.semanticRationale, /verdigris accent/i);
});

test('shareBrandingMode=calibration leads OpenGraph card with 4 registers + 1 primary typeface even without a cover photo', () => {
  const meta = resolveEditionShareMetadata({
    zine: {
      id: 'issue-og-cal',
      userId: 'creator_1',
      userHandle: 'ava_studio',
      title: 'Limestone & Stillness',
      tone: 'Editorial' as any,
      timestamp: 1760000000000,
      likes: 0,
      shareBrandingMode: 'calibration',
      content: {
        title: 'Limestone & Stillness',
        tombstone: {
          title: 'Limestone & Stillness',
          temporal_range: 'Winter 2026',
          materials: 'Uncoated cotton rag',
          source: 'Mimi Studio',
          accession_note: 'ACC. 2026.12',
        },
        oracular_mirror: 'Quiet margins keep room for revision.',
        expanded_reflection: 'An understated study in paper tone and serif cadence.',
        voiceoverScript: '',
        ambientDirection: 'Dry linen stillness',
        shareBrandingMode: 'calibration',
        analysis: {
          visualPalette: ['#FBF9F5', '#EBE6DF', '#141413', '#109E6C'],
          colorTheory: 'Warm uncoated paper paired with carbon ink and verdigris.',
          emotionalPalette: ['Stillness'],
          recurringThemes: ['Archive'],
          centralMetaphor: 'A quiet folio pressed in stone paper.',
          vibeIndex: ['Editorial'],
        },
        pages: [],
      },
    } as any,
    publication: {
      slug: 'limestone-stillness',
      visibility: 'public',
      version: 1,
    },
    routeKey: 'limestone-stillness',
    aspect: 'landscape',
  });

  assert.ok(meta);
  assert.equal(meta.renderMode, 'calibration');
  assert.equal(meta.shareBrandingMode, 'calibration');
  assert.equal(meta.calibrationCard.swatches.length, 4);
  assert.ok(meta.calibrationCard.primaryTypeface.length > 0);
  assert.match(meta.ogImageUrl, /mode=calibration&aspect=landscape/);
  assert.equal(meta.ogImageWidth, 1200);
  assert.equal(meta.ogImageHeight, 630);
});

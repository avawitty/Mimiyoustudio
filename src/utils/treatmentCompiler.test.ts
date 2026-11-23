import test from 'node:test';
import assert from 'node:assert/strict';
import {
  archiveTreatmentRecipe,
  assessTreatmentBatchCoherence,
  buildTreatmentRecipeFromExtraction,
  compileTreatmentSpecFromCalibration,
  computeCalibrationCssPreview,
  createNewTreatmentRevision,
  DEFAULT_TREATMENT_CALIBRATION,
  duplicateTreatmentRecipe,
  renameTreatmentRecipe,
  resolveEffectiveTreatment,
  runBoundedBatchQueue,
} from './treatmentCompiler';

test('compileTreatmentSpecFromCalibration translates slider changes into updated Nano Banana prompt and separates aesthetic from subject', () => {
  const lowGrain = compileTreatmentSpecFromCalibration({
    title: 'Vapor Monolith',
    editorialCommentary: 'Cold architectural silver grain with restrained highlights.',
    calibration: { ...DEFAULT_TREATMENT_CALIBRATION, grain: 15, temperature: 22, highlightSoftness: 84 },
  });
  const highGrain = compileTreatmentSpecFromCalibration({
    title: 'Vapor Monolith',
    editorialCommentary: 'Cold architectural silver grain with restrained highlights.',
    calibration: { ...DEFAULT_TREATMENT_CALIBRATION, grain: 82, temperature: 78, highlightSoftness: 20 },
  });

  assert.notEqual(lowGrain.compiledPrompt, highGrain.compiledPrompt);
  assert.match(highGrain.compiledPrompt, /82\/100/);
  assert.match(lowGrain.compiledPrompt, /15\/100/);
  assert.match(lowGrain.compiledPrompt, /Never copy literal subjects/i);
  assert.match(highGrain.compiledPrompt, /Preserve the exact subject/i);
});

test('computeCalibrationCssPreview returns valid CSS filter approximation and preview disclaimer label', () => {
  const preview = computeCalibrationCssPreview({
    grain: 65,
    contrast: 75,
    brightness: 45,
    saturation: 25,
    temperature: 25,
    highlightSoftness: 80,
    hsl: {
      hueShift: -12,
      saturationShift: 40,
      luminanceShift: 48,
      shadowDepth: 70,
      highlightRollOff: 80,
    },
  });
  assert.match(preview.filter, /contrast\(/);
  assert.match(preview.filter, /brightness\(/);
  assert.match(preview.filter, /saturate\(/);
  assert.ok(preview.grainOpacity > 0.15);
  assert.match(preview.label, /Preview Approximation/i);
});

test('Treatment Cabinet lifecycle creates immutable revisions on edit and supports duplicate/rename/archive', () => {
  const spec = compileTreatmentSpecFromCalibration({
    title: 'Silver Halide',
    editorialCommentary: 'Archival darkroom contrast.',
    calibration: DEFAULT_TREATMENT_CALIBRATION,
  });
  const v1 = buildTreatmentRecipeFromExtraction({
    ownerId: 'user_1',
    title: 'Silver Halide',
    editorialCommentary: 'Archival darkroom contrast.',
    calibration: DEFAULT_TREATMENT_CALIBRATION,
    machineEditSpec: spec,
    referenceThumbnailUrl: '/assets/aistudio/ref.jpg',
  });

  assert.equal(v1.version, 1);
  assert.equal(v1.revisions?.length, 1);

  const v2 = createNewTreatmentRevision(v1, {
    calibration: { grain: 74, contrast: 82 },
    note: 'Increased grain for cover plate',
  });

  assert.equal(v2.version, 2);
  assert.equal(v2.revisions?.length, 2);
  assert.equal(v2.revisions?.[0].version, 2);
  assert.equal(v2.revisions?.[1].version, 1);
  // Ensure v1 snapshot remains untouched
  assert.equal(v2.revisions?.[1].calibration.grain, DEFAULT_TREATMENT_CALIBRATION.grain);
  assert.equal(v2.calibration?.grain, 74);

  const renamed = renameTreatmentRecipe(v2, 'Silver Halide Nocturne');
  assert.equal(renamed.name, 'Silver Halide Nocturne');

  const duplicated = duplicateTreatmentRecipe(renamed, 'user_1');
  assert.notEqual(duplicated.id, renamed.id);
  assert.equal(duplicated.version, 1);
  assert.match(duplicated.name, /\(Copy\)/);

  const archived = archiveTreatmentRecipe(duplicated, true);
  assert.equal(archived.status, 'archived');
});

test('resolveEffectiveTreatment enforces Image > Plate > Zine > Account default precedence and scopes', () => {
  const mk = (id: string, name: string) =>
    buildTreatmentRecipeFromExtraction({
      id,
      ownerId: 'u1',
      title: name,
      editorialCommentary: name,
      calibration: DEFAULT_TREATMENT_CALIBRATION,
      machineEditSpec: compileTreatmentSpecFromCalibration({
        title: name,
        calibration: DEFAULT_TREATMENT_CALIBRATION,
      }),
    });

  const acc = mk('t_acc', 'Account Default');
  const zine = mk('t_zine', 'Zine Treatment');
  const plate = mk('t_plate', 'Plate Override');
  const img = mk('t_img', 'Image Override');

  assert.equal(
    resolveEffectiveTreatment({
      accountDefault: acc,
      zineTreatment: zine,
      plateOverride: plate,
      imageOverride: img,
    }).source,
    'image_override'
  );
  assert.equal(
    resolveEffectiveTreatment({
      accountDefault: acc,
      zineTreatment: zine,
      plateOverride: plate,
    }).source,
    'plate_override'
  );
  assert.equal(
    resolveEffectiveTreatment({
      accountDefault: acc,
      zineTreatment: zine,
    }).source,
    'zine_treatment'
  );
  assert.equal(
    resolveEffectiveTreatment({
      accountDefault: acc,
    }).source,
    'account_default'
  );

  // Selected plates scope
  const plate2Check = resolveEffectiveTreatment({
    zineTreatment: zine,
    scope: 'selected_plates_only',
    selectedPlateNumbers: [1, 3],
    targetPlateNumber: 2,
  });
  assert.equal(plate2Check.appliesToTarget, false);

  const plate3Check = resolveEffectiveTreatment({
    zineTreatment: zine,
    scope: 'selected_plates_only',
    selectedPlateNumbers: [1, 3],
    targetPlateNumber: 3,
  });
  assert.equal(plate3Check.appliesToTarget, true);
});

test('runBoundedBatchQueue isolates per-image failures and allows independent continuation', async () => {
  const items = [
    { id: 'img1', fail: false },
    { id: 'img2', fail: true },
    { id: 'img3', fail: false },
  ];
  const results = await runBoundedBatchQueue({
    items,
    concurrency: 2,
    worker: async (item) => {
      if (item.fail) throw new Error('402 quota depleted');
      return `treated_${item.id}`;
    },
  });

  assert.equal(results.length, 3);
  assert.equal(results[0].status, 'completed');
  assert.equal(results[0].result, 'treated_img1');
  assert.equal(results[1].status, 'failed');
  assert.match(results[1].error || '', /402 quota/);
  assert.equal(results[2].status, 'completed');
  assert.equal(results[2].result, 'treated_img3');

  const coherence = assessTreatmentBatchCoherence(
    results.map((r, i) => ({
      id: r.item.id,
      name: `Image ${i + 1}`,
      status: r.status === 'completed' ? 'completed' : 'failed',
      model: r.status === 'completed' ? 'gemini-nano-banana-2.1' : undefined,
      error: r.error,
    })),
    'Vapor Monolith'
  );
  assert.deepEqual(coherence.flaggedIds, ['img2']);
  assert.ok(coherence.coherenceScore < 80);
});

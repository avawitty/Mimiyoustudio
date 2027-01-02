import test from 'node:test';
import assert from 'node:assert/strict';
import type { TreatmentRecipe } from '../src/types';
import {
  DEFAULT_TREATMENT_CALIBRATION,
  normalizeTreatmentCalibration,
} from '../src/utils/treatmentCompiler';
import {
  parseTreatmentsFromJson,
  serializeTreatmentPackToJson,
  serializeTreatmentToJson,
  TREATMENT_JSON_SCHEMA,
  TREATMENT_PACK_JSON_SCHEMA,
} from '../src/utils/treatmentJson';

function sampleRecipe(overrides: Partial<TreatmentRecipe> = {}): TreatmentRecipe {
  const cal = normalizeTreatmentCalibration({
    ...DEFAULT_TREATMENT_CALIBRATION,
    grain: 42,
    contrast: 66,
    temperature: 38,
  });
  return {
    id: 'tr_orig_1',
    name: 'Silver Gelatin Dusk',
    description: 'High-contrast archival monochrome dusk.',
    parameters: { ...cal },
    calibration: cal,
    palette: ['#181615', '#EDE6DA', '#5E2329'],
    assetDataUrl: 'data:image/png;base64,HUGE_BLOB',
    createdAt: 1700000000000,
    ...overrides,
  };
}

test('serializeTreatmentToJson round-trips cleanly and strips heavy assetDataUrl', () => {
  const json = serializeTreatmentToJson(sampleRecipe());
  const parsedRaw = JSON.parse(json);
  assert.equal(parsedRaw.schema, TREATMENT_JSON_SCHEMA);
  assert.equal(parsedRaw.treatment.assetDataUrl, undefined);

  const { recipes, warnings } = parseTreatmentsFromJson(json, 'uid_importer');
  assert.equal(warnings.length, 0);
  assert.equal(recipes.length, 1);
  assert.equal(recipes[0].name, 'Silver Gelatin Dusk');
  assert.notEqual(recipes[0].id, 'tr_orig_1');
  assert.equal(recipes[0].ownerId, 'uid_importer');
  assert.equal(recipes[0].calibration?.grain, 42);
  assert.equal(recipes[0].calibration?.contrast, 66);
});

test('serializeTreatmentPackToJson bundles and imports multiple looks', () => {
  const packJson = serializeTreatmentPackToJson([
    sampleRecipe({ name: 'Look One' }),
    sampleRecipe({ id: 'tr_orig_2', name: 'Look Two' }),
  ]);
  const raw = JSON.parse(packJson);
  assert.equal(raw.schema, TREATMENT_PACK_JSON_SCHEMA);
  assert.equal(raw.count, 2);

  const { recipes } = parseTreatmentsFromJson(packJson, 'uid_test');
  assert.equal(recipes.length, 2);
  assert.deepEqual(
    recipes.map((r) => r.name),
    ['Look One', 'Look Two']
  );
});

test('parseTreatmentsFromJson accepts lightweight raw calibration JSON and rejects invalid syntax', () => {
  const { recipes } = parseTreatmentsFromJson(
    JSON.stringify({ name: 'Quick Warmth', calibration: { temperature: 72, grain: 18 } }),
    'uid_raw'
  );
  assert.equal(recipes.length, 1);
  assert.equal(recipes[0].name, 'Quick Warmth');
  assert.equal(recipes[0].calibration?.temperature, 72);
  assert.equal(recipes[0].calibration?.grain, 18);

  assert.throws(() => parseTreatmentsFromJson('{bad json', 'uid_raw'), /Invalid JSON/);
});

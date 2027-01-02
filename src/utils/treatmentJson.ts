import type { TreatmentRecipe } from '../types';
import {
  compileTreatmentSpecFromCalibration,
  normalizeArtDirectionSpec,
  normalizeChromaticCalibration,
  normalizeTreatmentCalibration,
  temperatureScoreToKelvin,
} from './treatmentCompiler';

export const TREATMENT_JSON_SCHEMA = 'mimi.darkroom.treatment.v1';
export const TREATMENT_PACK_JSON_SCHEMA = 'mimi.darkroom.treatment-pack.v1';

export interface PortableTreatmentJson {
  schema: typeof TREATMENT_JSON_SCHEMA;
  exportedAt: string;
  treatment: Omit<TreatmentRecipe, 'assetDataUrl'>;
}

export interface PortableTreatmentPackJson {
  schema: typeof TREATMENT_PACK_JSON_SCHEMA;
  exportedAt: string;
  count: number;
  treatments: Array<Omit<TreatmentRecipe, 'assetDataUrl'>>;
}

function slugifyName(name: string): string {
  return (
    String(name || 'treatment')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'treatment'
  );
}

function createImportedRecipeId(index = 0): string {
  return `tr_json_${Date.now().toString(36)}_${index}_${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

function stripHeavyFields(recipe: TreatmentRecipe): Omit<TreatmentRecipe, 'assetDataUrl'> {
  const { assetDataUrl: _omitAsset, ...rest } = recipe;
  // Keep clean external/relative thumbnails; omit giant inline data URLs from portable JSON
  const safeThumb =
    rest.referenceThumbnailUrl && rest.referenceThumbnailUrl.startsWith('data:') && rest.referenceThumbnailUrl.length > 80_000
      ? undefined
      : rest.referenceThumbnailUrl;
  return {
    ...rest,
    referenceThumbnailUrl: safeThumb,
  };
}

export function serializeTreatmentToJson(recipe: TreatmentRecipe): string {
  const payload: PortableTreatmentJson = {
    schema: TREATMENT_JSON_SCHEMA,
    exportedAt: new Date().toISOString(),
    treatment: stripHeavyFields(recipe),
  };
  return JSON.stringify(payload, null, 2);
}

export function serializeTreatmentPackToJson(recipes: TreatmentRecipe[]): string {
  const active = recipes.filter((r) => r && r.name);
  const payload: PortableTreatmentPackJson = {
    schema: TREATMENT_PACK_JSON_SCHEMA,
    exportedAt: new Date().toISOString(),
    count: active.length,
    treatments: active.map(stripHeavyFields),
  };
  return JSON.stringify(payload, null, 2);
}

function normalizeSingleImportedObject(
  raw: unknown,
  ownerUid: string,
  index: number
): TreatmentRecipe | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, any>;

  const name =
    typeof obj.name === 'string' && obj.name.trim()
      ? obj.name.trim().slice(0, 96)
      : typeof obj.title === 'string' && obj.title.trim()
      ? obj.title.trim().slice(0, 96)
      : `Imported Look ${index + 1}`;

  const calibration = normalizeTreatmentCalibration(
    obj.calibration || obj.parameters || obj.styleParams || undefined
  );
  const chromaticCalibration = normalizeChromaticCalibration(
    obj.chromaticCalibration || null,
    Array.isArray(obj.palette) ? obj.palette : undefined,
    calibration.temperature
  );
  chromaticCalibration.kelvinEstimate = temperatureScoreToKelvin(calibration.temperature);

  const artDirectionSpec = obj.artDirectionSpec
    ? normalizeArtDirectionSpec(obj.artDirectionSpec)
    : undefined;

  const description =
    typeof obj.description === 'string'
      ? obj.description.trim().slice(0, 600)
      : typeof obj.editorialCommentary === 'string'
      ? obj.editorialCommentary.trim().slice(0, 600)
      : 'Imported Darkroom treatment JSON.';

  const editorialCommentary =
    typeof obj.editorialCommentary === 'string' && obj.editorialCommentary.trim()
      ? obj.editorialCommentary.trim().slice(0, 1200)
      : description;

  const compiledSpec = compileTreatmentSpecFromCalibration({
    title: name,
    calibration,
    artDirectionSpec,
    chromaticCalibration,
    editorialCommentary,
  });

  const machineEditSpec =
    obj.machineEditSpec && typeof obj.machineEditSpec === 'object'
      ? {
          ...compiledSpec,
          ...obj.machineEditSpec,
        }
      : compiledSpec;

  const now = Date.now();
  const safeThumb =
    typeof obj.referenceThumbnailUrl === 'string' &&
    /^(https?:\/\/|\/|data:image\/)/i.test(obj.referenceThumbnailUrl.trim())
      ? obj.referenceThumbnailUrl.trim()
      : undefined;

  const palette = Array.isArray(obj.palette)
    ? obj.palette
        .filter((c: unknown): c is string => typeof c === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(c.trim()))
        .slice(0, 12)
    : chromaticCalibration.swatches.map((s) => s.hex).slice(0, 8);

  return {
    id: createImportedRecipeId(index),
    ownerId: ownerUid || 'ghost_user',
    name,
    title: name,
    description,
    editorialCommentary,
    calibration,
    parameters: { ...calibration },
    styleParams: obj.styleParams && typeof obj.styleParams === 'object' ? obj.styleParams : { ...calibration },
    chromaticCalibration,
    artDirectionSpec,
    machineEditSpec,
    palette,
    referenceThumbnailUrl: safeThumb,
    promptPrefix: typeof obj.promptPrefix === 'string' ? obj.promptPrefix.slice(0, 600) : undefined,
    promptSuffix: typeof obj.promptSuffix === 'string' ? obj.promptSuffix.slice(0, 600) : undefined,
    negativePrompt:
      typeof obj.negativePrompt === 'string' ? obj.negativePrompt.slice(0, 600) : undefined,
    generativePrompt:
      typeof obj.generativePrompt === 'string' ? obj.generativePrompt.slice(0, 1200) : undefined,
    modelTransformPrompt:
      typeof obj.modelTransformPrompt === 'string'
        ? obj.modelTransformPrompt.slice(0, 1200)
        : undefined,
    preserveSubject: typeof obj.preserveSubject === 'boolean' ? obj.preserveSubject : true,
    preserveComposition:
      typeof obj.preserveComposition === 'boolean' ? obj.preserveComposition : true,
    generationBehavior:
      obj.generationBehavior === 'optical_only' ||
      obj.generationBehavior === 'ai_grade' ||
      obj.generationBehavior === 'hybrid'
        ? obj.generationBehavior
        : undefined,
    studioScope:
      obj.studioScope === 'all_plates' ||
      obj.studioScope === 'selected_plates' ||
      obj.studioScope === 'cover_only'
        ? obj.studioScope
        : undefined,
    status: 'draft',
    version: 1,
    source: 'json_import',
    schemaVersion: 1,
    createdAt: now,
    updatedAt: now,
  };
}

export function parseTreatmentsFromJson(
  rawText: string,
  ownerUid: string
): { recipes: TreatmentRecipe[]; warnings: string[] } {
  const warnings: string[] = [];
  const trimmed = String(rawText || '').trim();
  if (!trimmed) {
    throw new Error('Paste or choose a JSON treatment file first.');
  }

  let parsed: any;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    throw new Error('Invalid JSON syntax. Check commas, quotes, and brackets.');
  }

  let candidates: unknown[] = [];
  if (Array.isArray(parsed)) {
    candidates = parsed;
  } else if (parsed && typeof parsed === 'object') {
    if (Array.isArray(parsed.treatments)) {
      candidates = parsed.treatments;
    } else if (Array.isArray(parsed.recipes)) {
      candidates = parsed.recipes;
    } else if (parsed.treatment && typeof parsed.treatment === 'object') {
      candidates = [parsed.treatment];
    } else {
      candidates = [parsed];
    }
  } else {
    throw new Error('JSON must be a treatment object, pack object, or array of treatments.');
  }

  if (candidates.length === 0) {
    throw new Error('This JSON file contains no treatment recipes.');
  }

  const recipes: TreatmentRecipe[] = [];
  candidates.slice(0, 50).forEach((entry, idx) => {
    const normalized = normalizeSingleImportedObject(entry, ownerUid, idx);
    if (normalized) {
      recipes.push(normalized);
    } else {
      warnings.push(`Skipped invalid entry #${idx + 1}.`);
    }
  });

  if (candidates.length > 50) {
    warnings.push('Imported the first 50 treatments from this pack.');
  }

  if (recipes.length === 0) {
    throw new Error('No valid Darkroom treatments were found in this JSON.');
  }

  return { recipes, warnings };
}

function triggerJsonDownload(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadTreatmentJson(recipe: TreatmentRecipe): void {
  triggerJsonDownload(
    `${slugifyName(recipe.name)}.treatment.json`,
    serializeTreatmentToJson(recipe)
  );
}

export function downloadTreatmentPackJson(recipes: TreatmentRecipe[]): void {
  triggerJsonDownload(
    `mimi-darkroom-treatments-${new Date().toISOString().slice(0, 10)}.pack.json`,
    serializeTreatmentPackToJson(recipes)
  );
}

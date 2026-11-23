import {
  ExtractedAesthetic,
  ProcessedAssetProvenance,
  TreatmentCalibrationParams,
  TreatmentDerivativeRecord,
  TreatmentExecutionMode,
  TreatmentHslCalibration,
  TreatmentMachineSpec,
  TreatmentNegativeStamp,
  TreatmentRecipe,
  TreatmentRevision,
  TreatmentStudioScope,
} from '../types';

export const DEFAULT_HSL_CALIBRATION: TreatmentHslCalibration = {
  hueShift: 0,
  saturationShift: 50,
  luminanceShift: 50,
  shadowDepth: 50,
  highlightRollOff: 60,
  shadowTint: 'neutral slate',
  highlightTint: 'neutral ivory',
};

export const DEFAULT_TREATMENT_CALIBRATION: TreatmentCalibrationParams = {
  grain: 38,
  contrast: 48,
  brightness: 52,
  saturation: 36,
  temperature: 40,
  highlightSoftness: 68,
  glow: 42,
  cyanToning: 24,
  halftone: 0,
  duotoneTint: '#1C1917',
  blendMode: 'overlay',
  hsl: { ...DEFAULT_HSL_CALIBRATION },
};

const clamp = (val: unknown, min: number, max: number, fallback: number): number => {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
};

export function normalizeHslCalibration(
  input?: Partial<TreatmentHslCalibration> | null
): TreatmentHslCalibration {
  return {
    hueShift: clamp(input?.hueShift, -180, 180, DEFAULT_HSL_CALIBRATION.hueShift),
    saturationShift: clamp(
      input?.saturationShift,
      0,
      100,
      DEFAULT_HSL_CALIBRATION.saturationShift
    ),
    luminanceShift: clamp(
      input?.luminanceShift,
      0,
      100,
      DEFAULT_HSL_CALIBRATION.luminanceShift
    ),
    shadowDepth: clamp(input?.shadowDepth, 0, 100, DEFAULT_HSL_CALIBRATION.shadowDepth),
    highlightRollOff: clamp(
      input?.highlightRollOff,
      0,
      100,
      DEFAULT_HSL_CALIBRATION.highlightRollOff
    ),
    shadowTint: (input?.shadowTint ?? DEFAULT_HSL_CALIBRATION.shadowTint ?? '').trim(),
    highlightTint: (input?.highlightTint ?? DEFAULT_HSL_CALIBRATION.highlightTint ?? '').trim(),
  };
}

export function normalizeTreatmentCalibration(
  input?: Partial<TreatmentCalibrationParams> | Record<string, any> | null
): TreatmentCalibrationParams {
  const raw = (input || {}) as Record<string, any>;
  // Handle legacy contrast values (>100 like 135) smoothly into 0-100 scale
  let contrastVal = raw.contrast ?? DEFAULT_TREATMENT_CALIBRATION.contrast;
  if (typeof contrastVal === 'number' && contrastVal > 100) {
    contrastVal = Math.min(100, Math.round(((contrastVal - 50) / 130) * 100));
  }
  let tempVal = raw.temperature;
  if (tempVal === undefined && typeof raw.warmth === 'number') {
    tempVal = Math.round((raw.warmth + 100) / 2);
  }
  if (tempVal === undefined && typeof raw.colorTemperature === 'number') {
    tempVal = Math.round((raw.colorTemperature + 100) / 2);
  }
  let brightnessVal = raw.brightness;
  if (brightnessVal === undefined && typeof raw.exposureBias === 'number') {
    brightnessVal = Math.round((raw.exposureBias + 100) / 2);
  }

  return {
    grain: clamp(raw.grain, 0, 100, DEFAULT_TREATMENT_CALIBRATION.grain),
    contrast: clamp(contrastVal, 0, 100, DEFAULT_TREATMENT_CALIBRATION.contrast),
    brightness: clamp(brightnessVal, 0, 100, DEFAULT_TREATMENT_CALIBRATION.brightness),
    saturation: clamp(raw.saturation, 0, 100, DEFAULT_TREATMENT_CALIBRATION.saturation),
    temperature: clamp(tempVal, 0, 100, DEFAULT_TREATMENT_CALIBRATION.temperature),
    highlightSoftness: clamp(
      raw.highlightSoftness,
      0,
      100,
      DEFAULT_TREATMENT_CALIBRATION.highlightSoftness
    ),
    glow: clamp(raw.glow ?? raw.atmosphericGlow, 0, 100, DEFAULT_TREATMENT_CALIBRATION.glow || 0),
    cyanToning: clamp(raw.cyanToning, 0, 100, DEFAULT_TREATMENT_CALIBRATION.cyanToning || 0),
    halftone: clamp(raw.halftone, 0, 100, 0),
    duotoneTint: raw.duotoneTint || DEFAULT_TREATMENT_CALIBRATION.duotoneTint,
    blendMode: raw.blendMode || DEFAULT_TREATMENT_CALIBRATION.blendMode,
    hsl: normalizeHslCalibration(raw.hsl),
  };
}

export function calibrationFromExtractedAesthetic(
  extracted?: ExtractedAesthetic | null
): TreatmentCalibrationParams {
  if (!extracted) return normalizeTreatmentCalibration(DEFAULT_TREATMENT_CALIBRATION);
  if (extracted.calibration) return normalizeTreatmentCalibration(extracted.calibration);

  const contrastRaw = extracted.contrastRatio ?? extracted.observed?.contrast ?? 56;
  const grainRaw = extracted.grainAmount ?? extracted.observed?.grain ?? 42;
  const exposureRaw = extracted.exposureBias ?? extracted.observed?.exposureBias ?? 0;
  const tempRaw = extracted.colorTemperature ?? extracted.observed?.colorTemperature ?? -15;

  return normalizeTreatmentCalibration({
    grain: grainRaw,
    contrast: contrastRaw > 100 ? Math.round(((contrastRaw - 50) / 130) * 100) : contrastRaw,
    brightness: Math.round((exposureRaw + 100) / 2),
    saturation: extracted.cyanToning && extracted.cyanToning > 60 ? 34 : 48,
    temperature: Math.round((tempRaw + 100) / 2),
    highlightSoftness: extracted.atmosphericGlow ?? 66,
    glow: extracted.atmosphericGlow ?? 55,
    cyanToning: extracted.cyanToning ?? 30,
    hsl: {
      ...DEFAULT_HSL_CALIBRATION,
      shadowDepth: contrastRaw >= 70 ? 68 : 48,
      highlightRollOff: extracted.atmosphericGlow ?? 68,
      shadowTint: tempRaw < -10 ? 'cool blue-charcoal' : tempRaw > 10 ? 'warm umber' : 'neutral slate',
      highlightTint:
        extracted.cyanToning && extracted.cyanToning > 45 ? 'pale silver-cyan' : 'soft limestone ivory',
    },
  });
}

function describeScale(value: number, lowLabel: string, midLabel: string, highLabel: string): string {
  if (value <= 33) return lowLabel;
  if (value >= 67) return highLabel;
  return midLabel;
}

export function compileTreatmentSpecFromCalibration(params: {
  title: string;
  editorialCommentary?: string;
  calibration: Partial<TreatmentCalibrationParams>;
  positiveInstructions?: string;
  preservationConstraints?: string[];
  negativeConstraints?: string[];
  intensity?: number;
  targetModel?: 'gemini-nano-banana-2.1' | 'gemini-3.1-flash-lite-image';
}): TreatmentMachineSpec {
  const cal = normalizeTreatmentCalibration(params.calibration);
  const hsl = normalizeHslCalibration(cal.hsl);
  const intensity = clamp(params.intensity, 15, 100, 80);

  const grainDesc = describeScale(
    cal.grain,
    `very fine, near-clean digital film surface (target ${cal.grain}/100)`,
    `subtle tactile 35mm silver-halide grain (target ${cal.grain}/100)`,
    `pronounced, organic medium-format film grain and emulsion texture (target ${cal.grain}/100)`
  );
  const contrastDesc = describeScale(
    cal.contrast,
    `soft, open tonal curve with lifted blacks and gentle transitions (target ${cal.contrast}/100)`,
    `balanced editorial contrast with controlled shadow falloff (target ${cal.contrast}/100)`,
    `deep, sculpted tonal separation with rich ink blacks (target ${cal.contrast}/100)`
  );
  const brightnessDesc = describeScale(
    cal.brightness,
    `low-key, moody exposure bias favoring shadowed midtones (target ${cal.brightness}/100)`,
    `neutral, measured gallery exposure (target ${cal.brightness}/100)`,
    `luminous high-key exposure with airy midtone lift (target ${cal.brightness}/100)`
  );
  const saturationDesc = describeScale(
    cal.saturation,
    `restrained, muted chromatic saturation near monochrome silver (target ${cal.saturation}/100)`,
    `disciplined, naturalistic editorial color saturation (target ${cal.saturation}/100)`,
    `rich, heightened pigment density without neon clipping (target ${cal.saturation}/100)`
  );
  const tempDesc = describeScale(
    cal.temperature,
    `cool, blue-charcoal silver temperature cast (target ${cal.temperature}/100)`,
    `neutral mineral color balance (target ${cal.temperature}/100)`,
    `warm tungsten and aged archival rag temperature (target ${cal.temperature}/100)`
  );
  const highlightDesc = describeScale(
    cal.highlightSoftness,
    `crisp specular highlights with firm edge definition (target ${cal.highlightSoftness}/100)`,
    `restrained, smooth highlight transitions avoiding harsh clipping (target ${cal.highlightSoftness}/100)`,
    `velvety, diffused highlight roll-off and soft atmospheric halation (target ${cal.highlightSoftness}/100)`
  );

  const hslNotes: string[] = [];
  if (Math.abs(hsl.hueShift) >= 4) {
    hslNotes.push(`subtle global hue drift of ${hsl.hueShift > 0 ? `+${hsl.hueShift}` : hsl.hueShift}deg`);
  }
  if (Math.abs(hsl.saturationShift - 50) >= 6) {
    hslNotes.push(`HSL saturation target ${hsl.saturationShift}/100`);
  }
  if (Math.abs(hsl.luminanceShift - 50) >= 6) {
    hslNotes.push(`HSL luminance target ${hsl.luminanceShift}/100`);
  }
  if (hsl.shadowTint && hsl.shadowTint !== 'neutral slate') {
    hslNotes.push(`shadows tinted toward ${hsl.shadowTint} (depth ${hsl.shadowDepth}/100)`);
  } else if (Math.abs(hsl.shadowDepth - 50) >= 8) {
    hslNotes.push(`shadow compression depth target ${hsl.shadowDepth}/100`);
  }
  if (hsl.highlightTint && hsl.highlightTint !== 'neutral ivory') {
    hslNotes.push(`highlights toned toward ${hsl.highlightTint} (roll-off ${hsl.highlightRollOff}/100)`);
  }

  const basePositive =
    (params.positiveInstructions || '').trim() ||
    'Apply the reference visual grading, lighting mood, tonal curve, and surface grain consistently.';

  const preservation =
    Array.isArray(params.preservationConstraints) && params.preservationConstraints.length > 0
      ? params.preservationConstraints.filter(Boolean)
      : [
          'Preserve the exact subject, pose, facial/product likeness, and silhouette of the input image',
          'Preserve original composition, camera angle, framing, and architectural boundaries',
          'Never copy literal subjects, people, garments, or scenery from the original inspiration reference',
        ];

  const negatives =
    Array.isArray(params.negativeConstraints) && params.negativeConstraints.length > 0
      ? params.negativeConstraints.filter(Boolean)
      : [
          'Do not alter subject anatomy or swap objects',
          'Avoid plastic HDR oversharpening, blown-out clipping, or neon oversaturation',
        ];

  const commentaryLine = params.editorialCommentary?.trim()
    ? `Editorial Direction (${params.title}): ${params.editorialCommentary.trim()}`
    : `Editorial Treatment: ${params.title}`;

  const compiledPrompt = [
    `NANO BANANA IMAGE EDITING SPECIFICATION — "${params.title}" (Target Intensity: ${intensity}%).`,
    commentaryLine,
    `Positive Directives: ${basePositive}`,
    `Calibrated Visual Targets (interpret as artistic grading targets, not rigid pixel filters):`,
    `- Texture & Grain: ${grainDesc}`,
    `- Tonal Contrast: ${contrastDesc}`,
    `- Exposure / Brightness: ${brightnessDesc}`,
    `- Color Saturation: ${saturationDesc}`,
    `- Color Temperature: ${tempDesc}`,
    `- Highlight Behavior: ${highlightDesc}`,
    ...(hslNotes.length > 0 ? [`- HSL & Split-Toning Targets: ${hslNotes.join('; ')}`] : []),
    `Preservation Constraints (Mandatory): ${preservation.join('; ')}.`,
    `Negative Constraints (Avoid): ${negatives.join('; ')}.`,
  ].join('\n');

  return {
    positiveInstructions: basePositive,
    preservationConstraints: preservation,
    negativeConstraints: negatives,
    compiledPrompt,
    targetModel: params.targetModel || 'gemini-nano-banana-2.1',
  };
}

export function computeCalibrationCssPreview(
  calibration?: Partial<TreatmentCalibrationParams> | null
): {
  filter: string;
  grainOpacity: number;
  highlightOverlayOpacity: number;
  label: string;
} {
  const cal = normalizeTreatmentCalibration(calibration);
  const hsl = normalizeHslCalibration(cal.hsl);

  // Map 0-100 calibrated targets into CSS preview approximations
  const contrastPct = Math.round(70 + (cal.contrast / 100) * 75);
  const brightnessPct = Math.round(72 + (cal.brightness / 100) * 56 + ((hsl.luminanceShift - 50) / 100) * 18);
  const satBlend = Math.round((cal.saturation * 0.75 + hsl.saturationShift * 0.25) * 1.45);
  const tempOffset = cal.temperature - 50; // -50 cool .. +50 warm
  const sepiaPct = tempOffset > 0 ? Math.round((tempOffset / 50) * 28) : 0;
  const coolHue = tempOffset < 0 ? Math.round((tempOffset / 50) * 18) : 0;
  const totalHue = coolHue + hsl.hueShift - Math.round((cal.cyanToning || 0) * 0.16);
  const blurPx = cal.highlightSoftness > 75 ? ((cal.highlightSoftness - 75) / 25) * 0.4 : 0;

  const parts = [
    `contrast(${contrastPct}%)`,
    `brightness(${brightnessPct}%)`,
    `saturate(${Math.max(0, satBlend)}%)`,
    ...(sepiaPct > 0 ? [`sepia(${sepiaPct}%)`] : []),
    ...(totalHue !== 0 ? [`hue-rotate(${totalHue}deg)`] : []),
    ...(blurPx > 0.05 ? [`blur(${blurPx.toFixed(2)}px)`] : []),
  ];

  return {
    filter: parts.join(' '),
    grainOpacity: Number(((cal.grain / 100) * 0.36).toFixed(2)),
    highlightOverlayOpacity: Number(((cal.highlightSoftness / 100) * 0.22).toFixed(2)),
    label: 'CSS Live Preview Approximation — Run Nano Banana Edit for true model render',
  };
}

export function formatTreatmentNegativeCode(indexOrSeed: number | string): string {
  if (typeof indexOrSeed === 'string') {
    const trimmed = indexOrSeed.trim().toUpperCase();
    if (/^TN-\d{3,4}$/.test(trimmed)) return trimmed;
    let hash = 0;
    for (let i = 0; i < trimmed.length; i++) {
      hash = (hash * 31 + trimmed.charCodeAt(i)) >>> 0;
    }
    const num = (hash % 899) + 100;
    return `TN-${String(num).padStart(3, '0')}`;
  }
  const safeNum = Math.max(1, Math.min(9999, Math.floor(Number(indexOrSeed) || 1)));
  return `TN-${String(safeNum).padStart(3, '0')}`;
}

export function normalizeTreatmentNegative(
  recipe: TreatmentRecipe,
  fallbackIndex?: number
): TreatmentRecipe {
  const version = Math.max(1, Math.floor(Number(recipe.treatmentVersion ?? recipe.version ?? 1)));
  const catalogueCode =
    recipe.catalogueCode && /^TN-\d{3,4}$/i.test(recipe.catalogueCode.trim())
      ? recipe.catalogueCode.trim().toUpperCase()
      : typeof fallbackIndex === 'number'
      ? formatTreatmentNegativeCode(fallbackIndex)
      : formatTreatmentNegativeCode(recipe.id || recipe.name || 'TN-001');
  const negativeId =
    recipe.negativeId ||
    `neg_${catalogueCode.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${(recipe.id || 'seed').replace(/[^a-zA-Z0-9]+/g, '_').slice(-16)}`;
  const sourceImageId =
    recipe.sourceImageId ||
    recipe.sourceAssetIds?.[0] ||
    `src_${(recipe.id || 'specimen').replace(/[^a-zA-Z0-9]+/g, '_')}`;
  const sourceAnalysis =
    recipe.sourceAnalysis ||
    recipe.editorialCommentary ||
    recipe.description ||
    'Observed lighting, tonal curve, chromatic restraint, and surface grain separated from literal reference subject.';
  const editInstructions =
    recipe.editInstructions ||
    recipe.machineEditSpec?.positiveInstructions ||
    recipe.generativePrompt ||
    recipe.modelTransformPrompt ||
    recipe.description ||
    'Apply calibrated tonal curve, surface grain, and lighting atmosphere without copying reference subjects.';

  return {
    ...recipe,
    negativeId,
    catalogueCode,
    sourceImageId,
    sourceImageLabel: recipe.sourceImageLabel || `${recipe.name} Reference Specimen`,
    sourceAnalysis,
    editInstructions,
    version,
    treatmentVersion: version,
  };
}

export function toTreatmentNegativeStamp(
  recipe?: Partial<TreatmentRecipe> | null
): TreatmentNegativeStamp | null {
  if (!recipe || (!recipe.id && !recipe.name && !recipe.catalogueCode)) return null;
  const code =
    recipe.catalogueCode && /^TN-\d{3,4}$/i.test(recipe.catalogueCode.trim())
      ? recipe.catalogueCode.trim().toUpperCase()
      : formatTreatmentNegativeCode(recipe.id || recipe.name || 1);
  const version = Math.max(1, Math.floor(Number(recipe.treatmentVersion ?? recipe.version ?? 1)));
  const resolvedLabel = recipe.name || recipe.title || code;
  return {
    negativeId: recipe.negativeId || `neg_${code.toLowerCase().replace('-', '_')}`,
    catalogueCode: code,
    name: resolvedLabel,
    title: resolvedLabel,
    version,
    treatmentVersion: version,
    sourceImageId: recipe.sourceImageId,
  };
}

export function applyTreatmentNegativeToTargetImage(params: {
  negative: TreatmentRecipe;
  targetImageId: string;
  targetImageLabel: string;
  targetImageUrl: string;
  outputImageUrl: string;
  ownerId: string;
  intensity?: number;
  modelUsed?: string;
  editionId?: string;
  editionTitle?: string;
  plateNumber?: number;
  now?: number;
}): TreatmentDerivativeRecord {
  const normalizedNegative = normalizeTreatmentNegative(params.negative);
  const targetId = params.targetImageId.trim();
  if (!targetId) {
    throw new Error('targetImageId is required when applying a Treatment Negative.');
  }
  if (!params.targetImageUrl.trim() || !params.outputImageUrl.trim()) {
    throw new Error('Both targetImageUrl and outputImageUrl are required for derivative provenance.');
  }
  const intensity = clamp(params.intensity, 15, 100, 85);
  const cal = normalizeTreatmentCalibration(
    normalizedNegative.calibration || normalizedNegative.parameters
  );
  const compiledSpec = compileTreatmentSpecFromCalibration({
    title: normalizedNegative.name,
    editorialCommentary: normalizedNegative.sourceAnalysis || normalizedNegative.editorialCommentary,
    calibration: cal,
    positiveInstructions: normalizedNegative.editInstructions,
    preservationConstraints: normalizedNegative.machineEditSpec?.preservationConstraints,
    negativeConstraints: normalizedNegative.machineEditSpec?.negativeConstraints,
    intensity,
    targetModel: normalizedNegative.machineEditSpec?.targetModel,
  });

  const ts = params.now ?? Date.now();
  const catCode = normalizedNegative.catalogueCode || 'TN-001';
  return {
    derivativeId: `deriv_${catCode.toLowerCase().replace('-', '')}_${ts}_${Math.random().toString(36).slice(2, 6)}`,
    ownerId: params.ownerId || normalizedNegative.ownerId || 'ghost_user',
    negativeId: normalizedNegative.negativeId || `neg_${catCode.toLowerCase().replace('-', '_')}`,
    catalogueCode: catCode,
    treatmentName: normalizedNegative.name,
    treatmentVersion: normalizedNegative.treatmentVersion || normalizedNegative.version || 1,
    sourceImageId: normalizedNegative.sourceImageId || 'source_reference_01',
    sourceImageLabel: normalizedNegative.sourceImageLabel,
    sourceImageUrl: normalizedNegative.referenceThumbnailUrl || normalizedNegative.previewUrl,
    targetImageId: targetId,
    targetImageLabel: params.targetImageLabel.trim() || 'Target Specimen',
    targetImageUrl: params.targetImageUrl,
    outputImageUrl: params.outputImageUrl,
    compiledEditPrompt: compiledSpec.compiledPrompt,
    intensity,
    modelUsed: params.modelUsed || compiledSpec.targetModel || 'gemini-nano-banana-2.1',
    editionId: params.editionId,
    editionTitle: params.editionTitle,
    plateNumber: params.plateNumber,
    createdAt: ts,
  };
}

export function buildTreatmentRecipeFromExtraction(params: {
  id?: string;
  ownerId: string;
  title: string;
  editorialCommentary: string;
  calibration?: Partial<TreatmentCalibrationParams>;
  machineEditSpec?: Partial<TreatmentMachineSpec>;
  referenceThumbnailUrl?: string;
  palette?: string[];
  mode?: 'photographic' | 'generative' | 'hybrid';
  applicationScope?: 'this_image' | 'this_zine' | 'visual_signature';
  catalogueCode?: string;
  catalogueSequence?: number;
  sourceImageId?: string;
  sourceImageLabel?: string;
  sourceAnalysis?: string;
  editInstructions?: string;
}): TreatmentRecipe {
  const now = Date.now();
  const cal = normalizeTreatmentCalibration(params.calibration);
  const cleanTitle = params.title.trim() || 'Untitled Editorial Treatment';
  const resolvedEditInstructions =
    (params.editInstructions || params.machineEditSpec?.positiveInstructions || '').trim();
  const compiledSpec = compileTreatmentSpecFromCalibration({
    title: cleanTitle,
    editorialCommentary: params.editorialCommentary,
    calibration: cal,
    positiveInstructions: resolvedEditInstructions || params.machineEditSpec?.positiveInstructions,
    preservationConstraints: params.machineEditSpec?.preservationConstraints,
    negativeConstraints: params.machineEditSpec?.negativeConstraints,
    targetModel: params.machineEditSpec?.targetModel,
  });

  const initialRevision: TreatmentRevision = {
    version: 1,
    createdAt: now,
    note: 'Initial extraction & calibration',
    title: cleanTitle,
    editorialCommentary: params.editorialCommentary.trim(),
    machineEditSpec: compiledSpec,
    calibration: cal,
  };

  const slugTag = cleanTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 28);

  const recipeId = params.id || `recipe_${now}`;
  const catalogueCode = params.catalogueCode
    ? formatTreatmentNegativeCode(params.catalogueCode)
    : typeof params.catalogueSequence === 'number'
      ? formatTreatmentNegativeCode(params.catalogueSequence)
      : formatTreatmentNegativeCode(recipeId);
  const sourceImageId = params.sourceImageId?.trim() || `src_${now}`;

  return {
    id: recipeId,
    negativeId: `neg_${catalogueCode.toLowerCase().replace('-', '_')}_${now}`,
    catalogueCode,
    sourceImageId,
    sourceImageLabel: params.sourceImageLabel?.trim() || `${cleanTitle} Source Specimen`,
    sourceAnalysis: (params.sourceAnalysis || params.editorialCommentary).trim(),
    editInstructions: compiledSpec.positiveInstructions,
    treatmentVersion: 1,
    ownerId: params.ownerId,
    createdAt: now,
    updatedAt: now,
    schemaVersion: 2,
    source: 'user_stated',
    approvalState: 'approved',
    visibility: 'private',
    status: 'approved',
    name: cleanTitle,
    title: cleanTitle,
    starTag: `*${slugTag || 'treatment'}`,
    mode: params.mode || 'hybrid',
    version: 1,
    applicationScope: params.applicationScope || 'this_zine',
    generationBehavior: 'generate_then_treat',
    studioScope: 'all_visuals',
    description: params.editorialCommentary.trim().slice(0, 220),
    editorialCommentary: params.editorialCommentary.trim(),
    machineEditSpec: compiledSpec,
    calibration: cal,
    revisions: [initialRevision],
    referenceThumbnailUrl: params.referenceThumbnailUrl,
    previewUrl: params.referenceThumbnailUrl,
    sourceAssetIds: [sourceImageId],
    palette: params.palette || [],
    parameters: {
      contrast: cal.contrast,
      saturation: cal.saturation,
      brightness: cal.brightness,
      highlightSoftness: cal.highlightSoftness,
      warmth: Math.round((cal.temperature - 50) * 2),
      grain: cal.grain,
      halftone: cal.halftone || 0,
      glow: cal.glow || 0,
      cyanToning: cal.cyanToning || 0,
      duotoneTint: cal.duotoneTint || '#1C1917',
      blendMode: cal.blendMode || 'overlay',
      hsl: cal.hsl,
      preserveSubject: true,
      preserveComposition: true,
    },
    generativePrompt: compiledSpec.positiveInstructions,
    negativePrompt: compiledSpec.negativeConstraints.join('; '),
    modelTransformPrompt: compiledSpec.compiledPrompt,
    preserveSubject: true,
    preserveComposition: true,
  };
}

export function createNewTreatmentRevision(
  existing: TreatmentRecipe,
  updates: {
    title?: string;
    editorialCommentary?: string;
    sourceAnalysis?: string;
    editInstructions?: string;
    calibration?: Partial<TreatmentCalibrationParams>;
    machineEditSpec?: Partial<TreatmentMachineSpec>;
    mode?: 'photographic' | 'generative' | 'hybrid';
    note?: string;
  }
): TreatmentRecipe {
  const now = Date.now();
  const baseVersion = existing.version || 1;
  const nextVersion = baseVersion + 1;

  const priorCal =
    existing.calibration || normalizeTreatmentCalibration(existing.parameters);
  const nextCal = normalizeTreatmentCalibration({
    ...priorCal,
    ...(updates.calibration || {}),
    hsl: {
      ...normalizeHslCalibration(priorCal.hsl),
      ...(updates.calibration?.hsl || {}),
    },
  });

  const nextTitle = (updates.title ?? existing.name ?? 'Untitled Treatment').trim();
  const nextCommentary = (
    updates.editorialCommentary ??
    existing.editorialCommentary ??
    existing.description ??
    ''
  ).trim();

  const existingSpec = existing.machineEditSpec;
  const nextPositive =
    updates.editInstructions ??
    updates.machineEditSpec?.positiveInstructions ??
    existingSpec?.positiveInstructions ??
    existing.generativePrompt ??
    existing.modelTransformPrompt ??
    '';
  const nextPreservation =
    updates.machineEditSpec?.preservationConstraints ??
    existingSpec?.preservationConstraints;
  const nextNegatives =
    updates.machineEditSpec?.negativeConstraints ??
    existingSpec?.negativeConstraints;

  const compiledSpec = compileTreatmentSpecFromCalibration({
    title: nextTitle,
    editorialCommentary: nextCommentary,
    calibration: nextCal,
    positiveInstructions: nextPositive,
    preservationConstraints: nextPreservation,
    negativeConstraints: nextNegatives,
    targetModel:
      updates.machineEditSpec?.targetModel ||
      existingSpec?.targetModel ||
      'gemini-nano-banana-2.1',
  });

  // Ensure prior v1 snapshot exists in revisions history before appending new revision
  const priorRevisions: TreatmentRevision[] =
    Array.isArray(existing.revisions) && existing.revisions.length > 0
      ? [...existing.revisions]
      : [
          {
            version: baseVersion,
            createdAt: existing.updatedAt || existing.createdAt || now,
            note: 'Baseline version',
            title: existing.name,
            editorialCommentary: existing.editorialCommentary || existing.description || '',
            machineEditSpec:
              existing.machineEditSpec ||
              compileTreatmentSpecFromCalibration({
                title: existing.name,
                editorialCommentary: existing.description,
                calibration: priorCal,
                positiveInstructions: existing.modelTransformPrompt || existing.description,
              }),
            calibration: priorCal,
          },
        ];

  const newRevision: TreatmentRevision = {
    version: nextVersion,
    createdAt: now,
    note: updates.note || `Calibrated revision v${nextVersion}`,
    title: nextTitle,
    editorialCommentary: nextCommentary,
    machineEditSpec: compiledSpec,
    calibration: nextCal,
  };

  const normalizedExisting = normalizeTreatmentNegative(existing);
  return {
    ...normalizedExisting,
    name: nextTitle,
    title: nextTitle,
    mode: updates.mode || normalizedExisting.mode || 'hybrid',
    version: nextVersion,
    treatmentVersion: nextVersion,
    updatedAt: now,
    description: nextCommentary.slice(0, 220) || normalizedExisting.description,
    editorialCommentary: nextCommentary,
    sourceAnalysis: nextCommentary || normalizedExisting.sourceAnalysis,
    editInstructions: compiledSpec.positiveInstructions,
    calibration: nextCal,
    machineEditSpec: compiledSpec,
    revisions: [newRevision, ...priorRevisions],
    parameters: {
      ...(normalizedExisting.parameters || {}),
      contrast: nextCal.contrast,
      saturation: nextCal.saturation,
      brightness: nextCal.brightness,
      highlightSoftness: nextCal.highlightSoftness,
      warmth: Math.round((nextCal.temperature - 50) * 2),
      grain: nextCal.grain,
      glow: nextCal.glow || 0,
      cyanToning: nextCal.cyanToning || 0,
      hsl: nextCal.hsl,
    },
    generativePrompt: compiledSpec.positiveInstructions,
    negativePrompt: compiledSpec.negativeConstraints.join('; '),
    modelTransformPrompt: compiledSpec.compiledPrompt,
  };
}

export function duplicateTreatmentRecipe(
  recipe: TreatmentRecipe,
  ownerId: string
): TreatmentRecipe {
  const now = Date.now();
  const copyTitle = `${recipe.name} (Copy)`;
  const cal = recipe.calibration || normalizeTreatmentCalibration(recipe.parameters);
  const spec =
    recipe.machineEditSpec ||
    compileTreatmentSpecFromCalibration({
      title: copyTitle,
      editorialCommentary: recipe.editorialCommentary || recipe.description,
      calibration: cal,
      positiveInstructions: recipe.modelTransformPrompt || recipe.description,
    });
  const copyId = `recipe_copy_${now}`;
  const copyCode = formatTreatmentNegativeCode(copyId);
  return {
    ...recipe,
    id: copyId,
    negativeId: `neg_${copyCode.toLowerCase().replace('-', '_')}_${now}`,
    catalogueCode: copyCode,
    ownerId,
    name: copyTitle,
    title: copyTitle,
    starTag: `${recipe.starTag || '*treatment'}-copy-${String(now).slice(-3)}`,
    version: 1,
    treatmentVersion: 1,
    status: 'approved',
    isAccountDefault: false,
    createdAt: now,
    updatedAt: now,
    revisions: [
      {
        version: 1,
        createdAt: now,
        note: `Duplicated from ${recipe.catalogueCode ? `${recipe.catalogueCode} · ` : ''}${recipe.name} v${recipe.version || 1}`,
        title: copyTitle,
        editorialCommentary: recipe.editorialCommentary || recipe.description,
        machineEditSpec: spec,
        calibration: cal,
      },
    ],
  };
}

export function renameTreatmentRecipe(
  recipe: TreatmentRecipe,
  nextName: string
): TreatmentRecipe {
  const clean = nextName.trim();
  if (!clean) return recipe;
  return {
    ...recipe,
    name: clean,
    title: clean,
    updatedAt: Date.now(),
  };
}

export function archiveTreatmentRecipe(
  recipe: TreatmentRecipe,
  archived: boolean = true
): TreatmentRecipe {
  return {
    ...recipe,
    status: archived ? 'archived' : 'approved',
    isAccountDefault: archived ? false : recipe.isAccountDefault,
    updatedAt: Date.now(),
  };
}

export type TreatmentPrecedenceSource =
  | 'image_override'
  | 'plate_override'
  | 'zine_treatment'
  | 'account_default'
  | 'none';

export function resolveEffectiveTreatment(params: {
  imageOverride?: TreatmentRecipe | null;
  plateOverride?: TreatmentRecipe | null;
  zineTreatment?: TreatmentRecipe | null;
  accountDefault?: TreatmentRecipe | null;
  targetPlateNumber?: number;
  isNewGeneration?: boolean;
  scope?: TreatmentStudioScope;
  selectedPlateNumbers?: number[];
  executionMode?: TreatmentExecutionMode;
}): {
  treatment: TreatmentRecipe | null;
  source: TreatmentPrecedenceSource;
  appliesToTarget: boolean;
  executionMode: TreatmentExecutionMode;
  compiledSpec: TreatmentMachineSpec | null;
} {
  const scope: TreatmentStudioScope =
    params.scope || params.zineTreatment?.studioScope || 'all_visuals';
  const executionMode: TreatmentExecutionMode =
    params.executionMode || params.zineTreatment?.generationBehavior || 'generate_then_treat';

  let chosen: TreatmentRecipe | null = null;
  let source: TreatmentPrecedenceSource = 'none';

  // Precedence: Image override > Plate override > Zine treatment > Account default
  if (params.imageOverride) {
    chosen = params.imageOverride;
    source = 'image_override';
  } else if (params.plateOverride) {
    chosen = params.plateOverride;
    source = 'plate_override';
  } else if (params.zineTreatment) {
    chosen = params.zineTreatment;
    source = 'zine_treatment';
  } else if (params.accountDefault) {
    chosen = params.accountDefault;
    source = 'account_default';
  }

  if (!chosen) {
    return {
      treatment: null,
      source: 'none',
      appliesToTarget: false,
      executionMode,
      compiledSpec: null,
    };
  }

  let appliesToTarget = true;
  // Image and plate overrides always apply to that explicit target
  if (source === 'zine_treatment' || source === 'account_default') {
    if (scope === 'new_generations_only' && params.isNewGeneration === false) {
      appliesToTarget = false;
    } else if (
      scope === 'selected_plates_only' &&
      typeof params.targetPlateNumber === 'number'
    ) {
      const selected =
        params.selectedPlateNumbers || chosen.selectedPlateNumbers || [];
      appliesToTarget = selected.includes(params.targetPlateNumber);
    }
  }

  const cal = chosen.calibration || normalizeTreatmentCalibration(chosen.parameters);
  const compiledSpec =
    chosen.machineEditSpec ||
    compileTreatmentSpecFromCalibration({
      title: chosen.name,
      editorialCommentary: chosen.editorialCommentary || chosen.description,
      calibration: cal,
      positiveInstructions:
        chosen.modelTransformPrompt || chosen.generativePrompt || chosen.description,
    });

  return {
    treatment: chosen,
    source,
    appliesToTarget,
    executionMode,
    compiledSpec,
  };
}

export interface BatchQueueWorkResult<T, R> {
  item: T;
  status: 'completed' | 'failed';
  result?: R;
  error?: string;
}

export async function runBoundedBatchQueue<T, R>(params: {
  items: T[];
  concurrency?: number;
  worker: (item: T, index: number) => Promise<R>;
  onItemStart?: (item: T, index: number) => void;
  onItemComplete?: (entry: BatchQueueWorkResult<T, R>, index: number) => void;
}): Promise<BatchQueueWorkResult<T, R>[]> {
  const { items, worker, onItemStart, onItemComplete } = params;
  const concurrency = Math.max(1, Math.min(4, params.concurrency || 2));
  const results: BatchQueueWorkResult<T, R>[] = new Array(items.length);
  let cursor = 0;

  const runNext = async () => {
    while (true) {
      const index = cursor++;
      if (index >= items.length) break;
      const item = items[index];
      onItemStart?.(item, index);
      try {
        const res = await worker(item, index);
        const entry: BatchQueueWorkResult<T, R> = { item, status: 'completed', result: res };
        results[index] = entry;
        onItemComplete?.(entry, index);
      } catch (err: any) {
        const entry: BatchQueueWorkResult<T, R> = {
          item,
          status: 'failed',
          error: err?.message || 'Treatment pass failed',
        };
        results[index] = entry;
        onItemComplete?.(entry, index);
      }
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(concurrency, Math.max(1, items.length)) }, () => runNext())
  );

  return results;
}

export interface BatchCoherenceReport {
  coherenceScore: number; // 0-100
  summary: string;
  sharedTraits: string[];
  flaggedIds: string[];
  outlierNotes: Record<string, string>;
  source: 'ai_contact_sheet' | 'deterministic_audit';
}

export function assessTreatmentBatchCoherence(
  items: Array<{
    id: string;
    name: string;
    status: ProcessedAssetProvenance['status'];
    model?: string;
    latencyMs?: number;
    error?: string;
  }>,
  treatmentTitle: string
): BatchCoherenceReport {
  const completed = items.filter((i) => i.status === 'completed');
  const failed = items.filter((i) => i.status === 'failed');
  const flaggedIds: string[] = [];
  const outlierNotes: Record<string, string> = {};

  failed.forEach((f) => {
    flaggedIds.push(f.id);
    outlierNotes[f.id] = f.error || 'Failed render — requires retry pass';
  });

  // Flag latency anomalies or model fallback divergence as potential consistency review candidates
  const models = new Set(completed.map((c) => c.model).filter(Boolean));
  if (models.size > 1) {
    const primaryModel = completed[0]?.model;
    completed.forEach((c) => {
      if (c.model && c.model !== primaryModel) {
        flaggedIds.push(c.id);
        outlierNotes[c.id] = `Rendered with fallback model (${c.model}); verify tonal match against primary (${primaryModel}).`;
      }
    });
  }

  const total = Math.max(1, items.length);
  const passRatio = completed.length / total;
  const modelConsistencyPenalty = models.size > 1 ? 12 : 0;
  const coherenceScore = Math.max(
    0,
    Math.min(100, Math.round(passRatio * 96 - modelConsistencyPenalty))
  );

  return {
    coherenceScore,
    summary:
      completed.length === 0
        ? `No completed derivatives yet for "${treatmentTitle}".`
        : flaggedIds.length === 0
        ? `All ${completed.length} derivatives share unified "${treatmentTitle}" execution profile (${Array.from(models)[0] || 'Nano Banana'}).`
        : `${completed.length}/${items.length} derivatives completed under "${treatmentTitle}"; ${flaggedIds.length} item(s) flagged for review or re-pass.`,
    sharedTraits: [
      `Treatment: ${treatmentTitle}`,
      `Completed plates: ${completed.length}/${items.length}`,
      ...(models.size > 0 ? [`Model(s): ${Array.from(models).join(', ')}`] : []),
    ],
    flaggedIds,
    outlierNotes,
    source: 'deterministic_audit',
  };
}

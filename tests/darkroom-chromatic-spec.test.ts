import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeImagePixels,
  buildFullArtDirectionSpec,
  synthesizeLocalTreatmentFromAnalysis,
  rgbToLab,
  deltaE76,
} from '../src/utils/darkroomOpticalEngine';
import { resolveVisualTreatmentPresentation } from '../src/utils/studioSubmissionCompiler';
import type { TreatmentRecipe } from '../src/types';

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbMaxChannelDiff(hexA: string, hexB: string): number {
  const a = hexToRgbTuple(hexA);
  const b = hexToRgbTuple(hexB);
  return Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));
}

function buildSyntheticEditorialBuffer(width = 100, height = 100): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  const total = width * height;
  // Exact pixel proportions: 55% dark slate (#1E242B), 35% warm paper (#EAE2D3),
  // 6% midtone taupe (#7C6A58), 4% vivid vermilion accent (#C83E2B)
  const bands: Array<{ end: number; rgb: [number, number, number] }> = [
    { end: Math.round(total * 0.55), rgb: [0x1e, 0x24, 0x2b] },
    { end: Math.round(total * 0.90), rgb: [0xea, 0xe2, 0xd3] },
    { end: Math.round(total * 0.96), rgb: [0x7c, 0x6a, 0x58] },
    { end: total, rgb: [0xc8, 0x3e, 0x2b] },
  ];

  let bandIdx = 0;
  for (let i = 0; i < total; i++) {
    while (bandIdx < bands.length - 1 && i >= bands[bandIdx].end) {
      bandIdx++;
    }
    const [r, g, b] = bands[bandIdx].rgb;
    const offset = i * 4;
    data[offset] = r;
    data[offset + 1] = g;
    data[offset + 2] = b;
    data[offset + 3] = 255;
  }
  return data;
}

test('CIELAB optical analysis preserves exact HEX colors including small 4% vivid accent', () => {
  const buffer = buildSyntheticEditorialBuffer(100, 100);
  const analysis = analyzeImagePixels(buffer, 100, 100);
  const paletteHexes = analysis.palette.map((s) => s.hex);

  assert.ok(analysis.palette.length >= 4, 'Should recover at least 4 distinct chromatic swatches');
  assert.equal(analysis.histogram16.length, 16, 'Histogram must have 16 luminance bins');

  const darkSlate = analysis.palette.find((s) => rgbMaxChannelDiff(s.hex, '#1E242B') <= 2);
  const warmPaper = analysis.palette.find((s) => rgbMaxChannelDiff(s.hex, '#EAE2D3') <= 2);
  const midTaupe = analysis.palette.find((s) => rgbMaxChannelDiff(s.hex, '#7C6A58') <= 2);
  const vermilionAccent = analysis.palette.find((s) => rgbMaxChannelDiff(s.hex, '#C83E2B') <= 2);

  assert.ok(darkSlate, `Expected dark slate #1E242B in swatches, got ${paletteHexes.join(', ')}`);
  assert.ok(warmPaper, `Expected warm paper #EAE2D3 in swatches, got ${paletteHexes.join(', ')}`);
  assert.ok(midTaupe, `Expected midtone taupe #7C6A58 in swatches, got ${paletteHexes.join(', ')}`);
  assert.ok(
    vermilionAccent,
    `Expected 4% vermilion accent #C83E2B to be preserved, got ${paletteHexes.join(', ')}`
  );
  assert.equal(vermilionAccent.role, 'accent', 'Vivid small-area swatch must be classified as accent');

  // Verify direct shadow/highlight cast measurements
  assert.ok(
    rgbMaxChannelDiff(analysis.shadowCastHex, '#1E242B') <= 2,
    `Expected shadowCastHex near #1E242B, got ${analysis.shadowCastHex}`
  );
  assert.ok(
    rgbMaxChannelDiff(analysis.highlightCastHex, '#EAE2D3') <= 2,
    `Expected highlightCastHex near #EAE2D3, got ${analysis.highlightCastHex}`
  );

  // Verify perceptual Lab distance sanity
  const dE = deltaE76(rgbToLab(0x1e, 0x24, 0x2b), rgbToLab(0xc8, 0x3e, 0x2b));
  assert.ok(dE > 40, 'Slate shadow and vermilion accent must be perceptually well-separated in CIELAB');
  assert.ok(analysis.kelvinEstimate >= 2800 && analysis.kelvinEstimate <= 9500);
  assert.ok(analysis.colorHarmony.length > 0);
  assert.ok(analysis.compositionalBalance.lightDirection.length > 0);
});

test('buildFullArtDirectionSpec & synthesizeLocalTreatmentFromAnalysis produce copyable zine-ready spec', () => {
  const buffer = buildSyntheticEditorialBuffer(80, 80);
  const analysis = analyzeImagePixels(buffer, 80, 80);
  const synthesis = synthesizeLocalTreatmentFromAnalysis(analysis);
  const spec = buildFullArtDirectionSpec(analysis, { title: synthesis.suggestedTitle });

  assert.ok(synthesis.fullSpec, 'Synthesis must attach fullSpec');
  assert.ok(spec.chromaticPalette.swatches.length >= 4);
  assert.ok(spec.chromaticPalette.orderedHexes.some((hex) => rgbMaxChannelDiff(hex, '#C83E2B') <= 2));
  assert.ok(spec.chromaticPalette.zineTokens.accent, 'Zine tokens must expose accent');
  assert.ok(
    rgbMaxChannelDiff(spec.chromaticPalette.zineTokens.accent, '#C83E2B') <= 2,
    `Expected zineTokens.accent near #C83E2B, got ${spec.chromaticPalette.zineTokens.accent}`
  );
  assert.ok(spec.zineReplicationSpec.visualPalette.length >= 4);
  assert.ok(spec.zineReplicationSpec.cssFilter.includes('contrast('));
  assert.ok(spec.zineReplicationSpec.imagePromptDirective.includes('#'));
  assert.ok(spec.zineReplicationSpec.formattedMarkdown.includes('Chromatic Palette'));

  const parsedJson = JSON.parse(spec.zineReplicationSpec.jsonSpec);
  assert.equal(parsedJson.title, synthesis.suggestedTitle);
  assert.ok(Array.isArray(parsedJson.palette));
  assert.ok(parsedJson.palette.length >= 4);
  assert.ok(parsedJson.kelvinEstimate >= 2800);
});

test('resolveVisualTreatmentPresentation replicates exact Darkroom palette and calibration CSS filter for Zines', () => {
  const buffer = buildSyntheticEditorialBuffer(80, 80);
  const analysis = analyzeImagePixels(buffer, 80, 80);
  const synthesis = synthesizeLocalTreatmentFromAnalysis(analysis);

  const darkroomRecipe: TreatmentRecipe = {
    id: 'treatment_custom_vermilion_plate',
    name: synthesis.suggestedTitle,
    description: synthesis.editorialCommentary,
    editorialCommentary: synthesis.editorialCommentary,
    palette: synthesis.fullSpec.chromaticPalette.orderedHexes,
    calibration: synthesis.calibration,
    parameters: synthesis.calibration,
    machineEditSpec: {
      compiledPrompt: synthesis.fullSpec.zineReplicationSpec.imagePromptDirective,
      positiveInstructions: synthesis.fullSpec.zineReplicationSpec.preservationRules.join('; '),
      preservationConstraints: synthesis.fullSpec.zineReplicationSpec.preservationRules,
      negativeConstraints: [synthesis.fullSpec.zineReplicationSpec.negativeDirective],
      targetModel: 'gemini-nano-banana-2.1',
    },
    createdAt: Date.now(),
  };

  const presentation = resolveVisualTreatmentPresentation(darkroomRecipe, 85);
  assert.ok(presentation, 'Presentation must resolve for custom Darkroom recipe');
  assert.ok(presentation.cssFilter && presentation.cssFilter.includes('contrast('));
  assert.ok(typeof presentation.grainOpacity === 'number');
  assert.ok(presentation.shadowTintHex?.startsWith('#'));
  assert.ok(presentation.highlightTintHex?.startsWith('#'));
  assert.ok(
    presentation.palette.some((hex) => rgbMaxChannelDiff(hex, '#C83E2B') <= 2),
    'Zine presentation must preserve exact Darkroom vermilion accent without replacing it'
  );
  assert.ok(
    !presentation.palette.includes('#0D7A53'),
    'Zine presentation must not inject arbitrary hardcoded green into a custom Darkroom palette'
  );
  assert.ok(
    presentation.artDirectionSpecText?.includes('Exact chromatic palette tokens'),
    'artDirectionSpecText must carry the full Darkroom chromatic and optical replication directive'
  );
});

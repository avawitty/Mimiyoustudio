import type {
  ExtractedAesthetic,
  ImageReadingReport,
  TreatmentCalibrationParams,
} from '../types';
import {
  BatchCoherenceReport,
  compileTreatmentSpecFromCalibration,
  DEFAULT_HSL_CALIBRATION,
  normalizeTreatmentCalibration,
} from './treatmentCompiler';

export type ChromaticSwatchRole =
  | 'shadow'
  | 'ground'
  | 'surface'
  | 'midtone'
  | 'accent'
  | 'highlight';

export interface ChromaticSwatch {
  hex: string;
  rgb: [number, number, number];
  hsl: [number, number, number]; // [h 0..360, s 0..100, l 0..100]
  lab: [number, number, number]; // [L* 0..100, a*, b*]
  chroma: number; // CIELAB C*
  percentage: number;
  label: string;
  role: ChromaticSwatchRole;
}

export interface OpticalZoneDistribution {
  shadowsPct: number;
  midtonesPct: number;
  highlightsPct: number;
}

export interface CompositionalBalance {
  leftMean: number;
  rightMean: number;
  topMean: number;
  bottomMean: number;
  centerMean: number;
  edgeMean: number;
  framingNote: string;
  lightDirection: string;
}

export interface LocalOpticalAnalysis {
  width: number;
  height: number;
  aspectRatioLabel: string;
  sampledPixels: number;
  histogram16: number[]; // Normalized 0..100 heights across 16 luminance bins
  zones: OpticalZoneDistribution;
  meanLuminance: number; // 0..255
  rmsContrast: number; // 0..100 normalized contrast score
  dynamicRange: number; // 0..255 (p95 - p05 luminance)
  dynamicRangeStops: number; // Estimated usable tonal stops (e.g. 6.4)
  shadowClippingPct: number; // 0..100
  highlightClippingPct: number; // 0..100
  colorTemperature: number; // -100 (cool) to +100 (warm)
  kelvinEstimate: number; // Estimated correlated color temp in Kelvin (2800K..8800K)
  kelvinLabel: string;
  saturationIndex: number; // 0..100
  sharpnessIndex: number; // 0..100 (edge gradient magnitude)
  grainEstimate: number; // 0..100 (high-frequency local micro-variance)
  vignetteEstimate: number; // 0..100 (center vs edge darkening)
  tonalKey: 'low-key' | 'mid-key' | 'high-key';
  lightingCharacter: string;
  colorHarmony: string;
  shadowCastHex: string;
  highlightCastHex: string;
  palette: ChromaticSwatch[];
  compositionalBalance: CompositionalBalance;
  analyzedAt: number;
}

export interface FullArtDirectionSpec {
  title: string;
  sourceLabel: string;
  analyzedAt: number;
  chromaticPalette: {
    swatches: ChromaticSwatch[];
    zineTokens: {
      ground: string;
      shadow: string;
      surface: string;
      accent: string;
      highlight: string;
    };
    orderedHexes: string[];
    harmony: string;
    kelvinEstimate: number;
    kelvinLabel: string;
    colorTemperature: number;
    saturationIndex: number;
    shadowCastHex: string;
    highlightCastHex: string;
    colorTheorySummary: string;
  };
  lightingAndExposure: {
    tonalKey: LocalOpticalAnalysis['tonalKey'];
    lightingCharacter: string;
    lightDirection: string;
    meanLuminance: number;
    rmsContrast: number;
    dynamicRange: number;
    dynamicRangeStops: number;
    zones: OpticalZoneDistribution;
    shadowClippingPct: number;
    highlightClippingPct: number;
  };
  opticsAndSurface: {
    grainEstimate: number;
    sharpnessIndex: number;
    vignetteEstimate: number;
    filmStockAnalogue: string;
    paperFinish: string;
    textureNotes: string[];
  };
  compositionAndEditorial: {
    dimensionsLabel: string;
    aspectRatioLabel: string;
    framingNote: string;
    layoutPacing: string;
    typographyDirection: string;
    quadrantLuminance: {
      left: number;
      right: number;
      top: number;
      bottom: number;
      center: number;
      edge: number;
    };
  };
  zineReplicationSpec: {
    visualPalette: string[];
    colorTheory: string;
    imagePromptDirective: string;
    negativeDirective: string;
    preservationRules: string[];
    editorialCommentary: string;
    cssFilter: string;
    grainOpacity: number;
    formattedMarkdown: string;
    jsonSpec: string;
  };
}

export interface LocalBatchAuditInput {
  id: string;
  name: string;
  imageUrl?: string;
  status: string;
}

const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

const toHexByte = (n: number): string =>
  clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0').toUpperCase();

export function rgbToHex(r: number, g: number, b: number): string {
  return `#${toHexByte(r)}${toHexByte(g)}${toHexByte(b)}`;
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  switch (max) {
    case rn:
      h = (gn - bn) / d + (gn < bn ? 6 : 0);
      break;
    case gn:
      h = (bn - rn) / d + 2;
      break;
    default:
      h = (rn - gn) / d + 4;
      break;
  }
  return [h * 60, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hn = ((h % 360) + 360) % 360;
  if (s <= 0) {
    const v = Math.round(clamp(l, 0, 1) * 255);
    return [v, v, v];
  }
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = l - c / 2;
  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  if (hn < 60) [r1, g1, b1] = [c, x, 0];
  else if (hn < 120) [r1, g1, b1] = [x, c, 0];
  else if (hn < 180) [r1, g1, b1] = [0, c, x];
  else if (hn < 240) [r1, g1, b1] = [0, x, c];
  else if (hn < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];
  return [
    Math.round(clamp((r1 + m) * 255, 0, 255)),
    Math.round(clamp((g1 + m) * 255, 0, 255)),
    Math.round(clamp((b1 + m) * 255, 0, 255)),
  ];
}

/**
 * Exact sRGB -> CIE XYZ (D65) -> CIELAB conversion for perceptually accurate color clustering.
 */
export function rgbToLab(r: number, g: number, b: number): [number, number, number] {
  const srgbToLinear = (v: number) => {
    const n = v / 255;
    return n <= 0.04045 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
  };
  const rl = srgbToLinear(r);
  const gl = srgbToLinear(g);
  const bl = srgbToLinear(b);

  // D65 reference white
  const x = (rl * 0.4124564 + gl * 0.3575761 + bl * 0.1804375) / 0.95047;
  const y = (rl * 0.2126729 + gl * 0.7151522 + bl * 0.072175) / 1.0;
  const z = (rl * 0.0193339 + gl * 0.119192 + bl * 0.9503041) / 1.08883;

  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);

  return [
    Math.round((116 * fy - 16) * 10) / 10,
    Math.round(500 * (fx - fy) * 10) / 10,
    Math.round(200 * (fy - fz) * 10) / 10,
  ];
}

export function deltaE76(
  labA: [number, number, number],
  labB: [number, number, number]
): number {
  const dL = labA[0] - labB[0];
  const da = labA[1] - labB[1];
  const db = labA[2] - labB[2];
  return Math.sqrt(dL * dL + da * da + db * db);
}

function classifyColorHarmony(swatches: ChromaticSwatch[]): string {
  const chromatic = swatches.filter((s) => s.chroma >= 16);
  if (chromatic.length === 0) return 'Achromatic Neutral';
  if (chromatic.length === 1) return 'Monochromatic Accent';
  const hues = chromatic.map((s) => s.hsl[0]);
  const angularDiff = (a: number, b: number) => {
    const d = Math.abs(a - b) % 360;
    return d > 180 ? 360 - d : d;
  };
  let maxSpread = 0;
  for (let i = 0; i < hues.length; i++) {
    for (let j = i + 1; j < hues.length; j++) {
      const diff = angularDiff(hues[i], hues[j]);
      if (diff > maxSpread) maxSpread = diff;
    }
  }
  if (maxSpread <= 28) return 'Monochromatic Tonal';
  if (maxSpread <= 68) return 'Analogous Editorial';
  if (maxSpread >= 145) {
    return chromatic.length >= 3 ? 'Split-Complementary' : 'Complementary Contrast';
  }
  if (chromatic.length >= 3 && maxSpread >= 95) return 'Triadic Tension';
  return 'Muted Polychromatic';
}

function estimateKelvinFromTemp(colorTemperature: number): { kelvin: number; label: string } {
  // colorTemperature: -100 (very cool ~8500K) to +100 (very warm ~2800K), 0 = 5600K daylight
  const kelvin = Math.round(clamp(5600 - colorTemperature * 28, 2800, 8800) / 50) * 50;
  let label = 'Neutral Daylight';
  if (kelvin <= 3500) label = 'Warm Tungsten';
  else if (kelvin <= 4500) label = 'Golden Amber';
  else if (kelvin <= 5200) label = 'Warm Archival';
  else if (kelvin <= 6000) label = 'Neutral Daylight';
  else if (kelvin <= 7000) label = 'Cool Overcast';
  else label = 'Steel Shade';
  return { kelvin, label };
}

function describeSwatchLabel(r: number, g: number, b: number): string {
  const [h, s, l] = rgbToHsl(r, g, b);
  if (l < 0.14) return 'Deep Ink';
  if (l > 0.9 && s < 0.18) return 'Alabaster Highlight';
  if (s < 0.1) {
    if (l < 0.35) return 'Charcoal Slate';
    if (l < 0.65) return 'Silver Midtone';
    return 'Limestone Mist';
  }
  if (h < 22 || h >= 342) return l < 0.4 ? 'Oxblood Umber' : 'Terracotta';
  if (h < 48) return l < 0.45 ? 'Burnt Ochre' : 'Warm Travertine';
  if (h < 78) return l < 0.45 ? 'Olive Bronze' : 'Parchment Gold';
  if (h < 162) return l < 0.4 ? 'Pine Verdigris' : 'Sage Patina';
  if (h < 215) return l < 0.45 ? 'Petrol Slate' : 'Mineral Cyan';
  if (h < 258) return l < 0.4 ? 'Prussian Shadow' : 'Cobalt Haze';
  if (h < 308) return l < 0.45 ? 'Plum Aubergine' : 'Iris Dusk';
  return l < 0.45 ? 'Garnet Rose' : 'Blush Dust';
}

function formatAspectRatio(width: number, height: number): string {
  if (!width || !height) return '1:1';
  const ratio = width / height;
  const presets: Array<{ label: string; value: number }> = [
    { label: '1:1 Square', value: 1 },
    { label: '4:3 Editorial', value: 4 / 3 },
    { label: '3:4 Portrait', value: 3 / 4 },
    { label: '3:2 35mm', value: 3 / 2 },
    { label: '2:3 Vertical 35mm', value: 2 / 3 },
    { label: '16:9 Cinema', value: 16 / 9 },
    { label: '9:16 Vertical', value: 9 / 16 },
    { label: '4:5 Medium Format', value: 4 / 5 },
    { label: '5:4 Large Format', value: 5 / 4 },
  ];
  let best = presets[0];
  let minDiff = Math.abs(ratio - best.value);
  for (const preset of presets.slice(1)) {
    const diff = Math.abs(ratio - preset.value);
    if (diff < minDiff) {
      minDiff = diff;
      best = preset;
    }
  }
  return minDiff <= 0.1 ? best.label : `${ratio.toFixed(2)}:1`;
}

/**
 * Pure deterministic pixel-level optical analysis — zero AI, zero network calls.
 * Works identically in browser Canvas and Node.js unit tests.
 */
export function analyzeImagePixels(
  rgba: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number
): LocalOpticalAnalysis {
  const safeW = Math.max(1, Math.floor(width));
  const safeH = Math.max(1, Math.floor(height));
  const totalPixels = Math.min(safeW * safeH, Math.floor(rgba.length / 4));

  const luma256 = new Uint32Array(256);
  const bins16 = new Uint32Array(16);
  const lumaGrid = new Float32Array(safeW * safeH);

  // 5-bit per channel quantized pre-clusters (32x32x32) for high chromatic fidelity
  const colorBuckets = new Map<
    number,
    { count: number; rSum: number; gSum: number; bSum: number }
  >();

  let lumaSum = 0;
  let lumaSqSum = 0;
  let satSum = 0;
  let warmDeltaSum = 0;
  let shadowCount = 0;
  let midtoneCount = 0;
  let highlightCount = 0;
  let shadowClipped = 0;
  let highlightClipped = 0;

  let shadowR = 0;
  let shadowG = 0;
  let shadowB = 0;
  let shadowCastN = 0;
  let highR = 0;
  let highG = 0;
  let highB = 0;
  let highCastN = 0;

  let leftSum = 0;
  let leftN = 0;
  let rightSum = 0;
  let rightN = 0;
  let topSum = 0;
  let topN = 0;
  let bottomSum = 0;
  let bottomN = 0;
  let centerSum = 0;
  let centerN = 0;
  let edgeSum = 0;
  let edgeN = 0;

  let validCount = 0;

  for (let i = 0; i < totalPixels; i++) {
    const off = i * 4;
    const a = rgba[off + 3];
    if (a < 16) continue;

    const r = rgba[off];
    const g = rgba[off + 1];
    const b = rgba[off + 2];

    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const lIdx = clamp(Math.round(luma), 0, 255);
    lumaGrid[i] = luma;
    luma256[lIdx] += 1;
    bins16[Math.min(15, lIdx >> 4)] += 1;

    lumaSum += luma;
    lumaSqSum += luma * luma;
    validCount += 1;

    if (luma < 85) {
      shadowCount += 1;
      shadowR += r;
      shadowG += g;
      shadowB += b;
      shadowCastN += 1;
    } else if (luma < 175) {
      midtoneCount += 1;
    } else {
      highlightCount += 1;
      highR += r;
      highG += g;
      highB += b;
      highCastN += 1;
    }

    if (luma <= 12) shadowClipped += 1;
    if (luma >= 243) highlightClipped += 1;

    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const sat = maxC > 0 ? (maxC - minC) / maxC : 0;
    satSum += sat;

    // Color temperature estimate: warm red/amber vs cool blue/cyan balance
    warmDeltaSum += (r * 0.75 + g * 0.25 - b) / 255;

    // Compositional region tracking
    const x = i % safeW;
    const y = (i - x) / safeW;
    if (x < safeW * 0.5) {
      leftSum += luma;
      leftN += 1;
    } else {
      rightSum += luma;
      rightN += 1;
    }
    if (y < safeH * 0.5) {
      topSum += luma;
      topN += 1;
    } else {
      bottomSum += luma;
      bottomN += 1;
    }
    const inCenter =
      x >= safeW * 0.25 &&
      x <= safeW * 0.75 &&
      y >= safeH * 0.25 &&
      y <= safeH * 0.75;
    if (inCenter) {
      centerSum += luma;
      centerN += 1;
    } else {
      edgeSum += luma;
      edgeN += 1;
    }

    // 5-bit quantized palette bucket (32x32x32) preserves exact hue & saturation nuances
    const qr = r >> 3;
    const qg = g >> 3;
    const qb = b >> 3;
    const bucketKey = (qr << 10) | (qg << 5) | qb;
    const entry = colorBuckets.get(bucketKey);
    if (entry) {
      entry.count += 1;
      entry.rSum += r;
      entry.gSum += g;
      entry.bSum += b;
    } else {
      colorBuckets.set(bucketKey, { count: 1, rSum: r, gSum: g, bSum: b });
    }
  }

  const denom = Math.max(1, validCount);
  const meanLuminance = lumaSum / denom;
  const variance = Math.max(0, lumaSqSum / denom - meanLuminance * meanLuminance);
  const stdDev = Math.sqrt(variance);
  const rmsContrast = clamp(Math.round((stdDev / 88) * 100), 0, 100);

  // Percentiles p05 and p95 for dynamic range
  let cum = 0;
  let p05 = 0;
  let p95 = 255;
  const target05 = denom * 0.05;
  const target95 = denom * 0.95;
  let found05 = false;
  for (let v = 0; v < 256; v++) {
    cum += luma256[v];
    if (!found05 && cum >= target05) {
      p05 = v;
      found05 = true;
    }
    if (cum >= target95) {
      p95 = v;
      break;
    }
  }
  const dynamicRange = Math.max(0, p95 - p05);

  // Normalize 16-bin histogram to 0..100 peak scale
  let maxBin = 1;
  for (let b = 0; b < 16; b++) {
    if (bins16[b] > maxBin) maxBin = bins16[b];
  }
  const histogram16 = Array.from(bins16, (v) => Math.round((v / maxBin) * 100));

  // Edge sharpness & micro-texture grain estimation via local gradient differences
  let edgeAccum = 0;
  let grainAccum = 0;
  let gradSamples = 0;
  if (safeW >= 3 && safeH >= 3) {
    for (let y = 1; y < safeH - 1; y++) {
      for (let x = 1; x < safeW - 1; x++) {
        const idx = y * safeW + x;
        const c = lumaGrid[idx];
        const gx = Math.abs(lumaGrid[idx + 1] - lumaGrid[idx - 1]);
        const gy = Math.abs(lumaGrid[idx + safeW] - lumaGrid[idx - safeW]);
        const grad = (gx + gy) * 0.5;
        edgeAccum += grad;
        // High-frequency laplacian residual captures fine film grain vs smooth surfaces
        const neighborAvg =
          (lumaGrid[idx - 1] +
            lumaGrid[idx + 1] +
            lumaGrid[idx - safeW] +
            lumaGrid[idx + safeW]) *
          0.25;
        grainAccum += Math.abs(c - neighborAvg);
        gradSamples += 1;
      }
    }
  }
  const avgGrad = gradSamples > 0 ? edgeAccum / gradSamples : 0;
  const avgLaplacian = gradSamples > 0 ? grainAccum / gradSamples : 0;
  const sharpnessIndex = clamp(Math.round((avgGrad / 26) * 100), 0, 100);
  const grainEstimate = clamp(Math.round((avgLaplacian / 14) * 100), 0, 100);

  // Perceptually accurate CIELAB clustering with accent preservation
  interface PreCluster {
    count: number;
    r: number;
    g: number;
    b: number;
    lab: [number, number, number];
    chroma: number;
  }

  const preClusters: PreCluster[] = [];
  for (const bucket of colorBuckets.values()) {
    const r = bucket.rSum / bucket.count;
    const g = bucket.gSum / bucket.count;
    const b = bucket.bSum / bucket.count;
    const lab = rgbToLab(r, g, b);
    const chroma = Math.sqrt(lab[1] * lab[1] + lab[2] * lab[2]);
    preClusters.push({ count: bucket.count, r, g, b, lab, chroma });
  }
  preClusters.sort((a, b) => b.count - a.count);

  const MAX_SWATCHES = 6;
  const MIN_DELTA_E = 14;
  const seeds: PreCluster[] = [];

  // 1. Pick top perceptually distinct dominant clusters (up to 4)
  for (const cluster of preClusters) {
    if (seeds.length >= 4) break;
    if (seeds.every((s) => deltaE76(s.lab, cluster.lab) >= MIN_DELTA_E)) {
      seeds.push(cluster);
    }
  }

  // 2. Reserve accent slots for salient high-chroma colors (>= 0.35% of pixels) so key chromatic accents are never lost
  const accentCandidates = preClusters
    .filter((c) => c.count / denom >= 0.0035 && c.chroma >= 24)
    .sort((a, b) => b.chroma * Math.sqrt(b.count) - a.chroma * Math.sqrt(a.count));

  for (const candidate of accentCandidates) {
    if (seeds.length >= MAX_SWATCHES) break;
    if (seeds.every((s) => deltaE76(s.lab, candidate.lab) >= MIN_DELTA_E)) {
      seeds.push(candidate);
    }
  }

  // 3. Fill remaining slots up to MAX_SWATCHES with next most prominent distinct colors
  for (const cluster of preClusters) {
    if (seeds.length >= MAX_SWATCHES) break;
    if (seeds.every((s) => deltaE76(s.lab, cluster.lab) >= MIN_DELTA_E * 0.85)) {
      seeds.push(cluster);
    }
  }

  // 4. Weighted CIELAB k-means refinement (4 iterations) for exact pixel-accurate centroids & true coverage %
  let centroids = seeds.map((s) => ({
    r: s.r,
    g: s.g,
    b: s.b,
    lab: [...s.lab] as [number, number, number],
    weight: s.count,
  }));

  if (centroids.length > 0) {
    for (let iter = 0; iter < 4; iter++) {
      const accum = centroids.map(() => ({ count: 0, rSum: 0, gSum: 0, bSum: 0 }));
      for (const cluster of preClusters) {
        let bestIdx = 0;
        let bestDist = Infinity;
        for (let k = 0; k < centroids.length; k++) {
          const d = deltaE76(cluster.lab, centroids[k].lab);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = k;
          }
        }
        accum[bestIdx].count += cluster.count;
        accum[bestIdx].rSum += cluster.r * cluster.count;
        accum[bestIdx].gSum += cluster.g * cluster.count;
        accum[bestIdx].bSum += cluster.b * cluster.count;
      }
      centroids = centroids
        .map((c, idx) => {
          const a = accum[idx];
          if (a.count <= 0) return c;
          const r = a.rSum / a.count;
          const g = a.gSum / a.count;
          const b = a.bSum / a.count;
          return { r, g, b, lab: rgbToLab(r, g, b), weight: a.count };
        })
        .filter((c) => c.weight > 0);
    }
  }

  // Deduplicate any centroids that converged closer than Delta-E 7
  const mergedCentroids: typeof centroids = [];
  centroids.sort((a, b) => b.weight - a.weight);
  for (const c of centroids) {
    const match = mergedCentroids.find((m) => deltaE76(m.lab, c.lab) < 7);
    if (match) {
      const totalW = match.weight + c.weight;
      match.r = (match.r * match.weight + c.r * c.weight) / totalW;
      match.g = (match.g * match.weight + c.g * c.weight) / totalW;
      match.b = (match.b * match.weight + c.b * c.weight) / totalW;
      match.lab = rgbToLab(match.r, match.g, match.b);
      match.weight = totalW;
    } else {
      mergedCentroids.push({ ...c });
    }
  }

  const totalCentroidWeight = mergedCentroids.reduce((s, c) => s + c.weight, 0) || denom;

  const rawSwatches: ChromaticSwatch[] = mergedCentroids
    .sort((a, b) => b.weight - a.weight)
    .map((c) => {
      const r = clamp(Math.round(c.r), 0, 255);
      const g = clamp(Math.round(c.g), 0, 255);
      const b = clamp(Math.round(c.b), 0, 255);
      const [h, s, l] = rgbToHsl(r, g, b);
      const lab = rgbToLab(r, g, b);
      const chroma = Math.round(Math.sqrt(lab[1] * lab[1] + lab[2] * lab[2]) * 10) / 10;
      return {
        hex: rgbToHex(r, g, b),
        rgb: [r, g, b] as [number, number, number],
        hsl: [Math.round(h), Math.round(s * 100), Math.round(l * 100)] as [number, number, number],
        lab,
        chroma,
        percentage: Math.max(1, Math.round((c.weight / totalCentroidWeight) * 100)),
        label: describeSwatchLabel(r, g, b),
        role: 'midtone' as ChromaticSwatchRole,
      };
    });

  // Fallback if image is completely monochromatic or empty
  const palette: ChromaticSwatch[] =
    rawSwatches.length > 0
      ? rawSwatches
      : (() => {
          const v = clamp(Math.round(meanLuminance), 0, 255);
          const [h, s, l] = rgbToHsl(v, v, v);
          const lab = rgbToLab(v, v, v);
          return [
            {
              hex: rgbToHex(v, v, v),
              rgb: [v, v, v],
              hsl: [Math.round(h), Math.round(s * 100), Math.round(l * 100)],
              lab,
              chroma: 0,
              percentage: 100,
              label: describeSwatchLabel(v, v, v),
              role: 'ground',
            },
          ];
        })();

  // Assign semantic art-direction roles deterministically across the extracted swatches
  if (palette.length > 0) {
    // Dominant swatch is Ground unless it is pure black shadow
    const byChroma = [...palette].sort((a, b) => b.chroma - a.chroma);
    const byLightnessAsc = [...palette].sort((a, b) => a.lab[0] - b.lab[0]);
    const assigned = new Set<ChromaticSwatch>();

    const accentPick = byChroma.find((s) => s.chroma >= 20);
    if (accentPick) {
      accentPick.role = 'accent';
      assigned.add(accentPick);
    }

    const shadowPick = byLightnessAsc.find((s) => !assigned.has(s) && s.lab[0] <= 38);
    if (shadowPick) {
      shadowPick.role = 'shadow';
      assigned.add(shadowPick);
    }

    const highlightPick = [...byLightnessAsc]
      .reverse()
      .find((s) => !assigned.has(s) && s.lab[0] >= 72);
    if (highlightPick) {
      highlightPick.role = 'highlight';
      assigned.add(highlightPick);
    }

    const groundPick = palette.find((s) => !assigned.has(s));
    if (groundPick) {
      groundPick.role = 'ground';
      assigned.add(groundPick);
    }

    let surfaceAssigned = false;
    for (const s of palette) {
      if (assigned.has(s)) continue;
      if (!surfaceAssigned) {
        s.role = 'surface';
        surfaceAssigned = true;
      } else {
        s.role = 'midtone';
      }
      assigned.add(s);
    }
  }

  const shadowCastHex =
    shadowCastN > 0
      ? rgbToHex(shadowR / shadowCastN, shadowG / shadowCastN, shadowB / shadowCastN)
      : palette[palette.length - 1]?.hex || '#141413';
  const highlightCastHex =
    highCastN > 0
      ? rgbToHex(highR / highCastN, highG / highCastN, highB / highCastN)
      : palette[0]?.hex || '#FAF8F5';

  const colorTemperature = clamp(Math.round((warmDeltaSum / denom) * 260), -100, 100);
  const { kelvin: kelvinEstimate, label: kelvinLabel } = estimateKelvinFromTemp(colorTemperature);
  const saturationIndex = clamp(Math.round((satSum / denom) * 145), 0, 100);
  const colorHarmony = classifyColorHarmony(palette);

  const tonalKey: LocalOpticalAnalysis['tonalKey'] =
    meanLuminance < 96 ? 'low-key' : meanLuminance > 164 ? 'high-key' : 'mid-key';

  const lightingCharacter =
    tonalKey === 'low-key' && rmsContrast >= 58
      ? 'Chiaroscuro low-key directional lighting with deep shadow falloff'
      : tonalKey === 'low-key'
      ? 'Quiet low-key ambient lighting with restrained shadow density'
      : tonalKey === 'high-key' && rmsContrast <= 45
      ? 'Airy high-key diffused daylight with velvety highlight roll-off'
      : tonalKey === 'high-key'
      ? 'Luminous high-key illumination with crisp specular separation'
      : rmsContrast >= 64
      ? 'Sculpted mid-key editorial contrast with firm tonal anchors'
      : 'Measured, balanced gallery exposure across midtones';

  const leftMean = Math.round(leftSum / Math.max(1, leftN));
  const rightMean = Math.round(rightSum / Math.max(1, rightN));
  const topMean = Math.round(topSum / Math.max(1, topN));
  const bottomMean = Math.round(bottomSum / Math.max(1, bottomN));
  const centerMean = Math.round(centerSum / Math.max(1, centerN));
  const edgeMean = Math.round(edgeSum / Math.max(1, edgeN));

  const vignetteEstimate = clamp(Math.round(Math.max(0, centerMean - edgeMean) * 1.6), 0, 100);

  let framingNote = 'Evenly distributed luminance across frame quadrants.';
  let lightDirection = 'Diffused Even Ambient';
  if (centerMean - edgeMean >= 18) {
    framingNote = 'Center-weighted luminance aperture with naturally darkened peripheral vignette.';
    lightDirection = 'Center Aperture Spotlight';
  } else if (edgeMean - centerMean >= 18) {
    framingNote = 'Bright peripheral negative space framing a darker central silhouette.';
    lightDirection = 'Backlit Rim / Peripheral Key';
  } else if (Math.abs(leftMean - rightMean) >= 20) {
    framingNote =
      leftMean > rightMean
        ? 'Directional left-to-right light falloff across the frame.'
        : 'Directional right-to-left light falloff across the frame.';
    lightDirection = leftMean > rightMean ? 'Directional Left Key Light' : 'Directional Right Key Light';
  } else if (Math.abs(topMean - bottomMean) >= 22) {
    framingNote =
      topMean > bottomMean
        ? 'Overhead sky/ceiling luminance anchoring a grounded lower horizon.'
        : 'Bottom-lifted tonal weight beneath a darker upper field.';
    lightDirection = topMean > bottomMean ? 'Overhead Top-Down Key' : 'Low Up-Lit Grazing Light';
  }

  // Dynamic range estimated in photographic stops (log2 of p95 / max(2, p05))
  const dynamicRangeStops =
    Math.round(clamp(Math.log2(Math.max(4, p95) / Math.max(2, p05)), 1.0, 9.5) * 10) / 10;

  return {
    width: safeW,
    height: safeH,
    aspectRatioLabel: formatAspectRatio(safeW, safeH),
    sampledPixels: validCount,
    histogram16,
    zones: {
      shadowsPct: Math.round((shadowCount / denom) * 100),
      midtonesPct: Math.round((midtoneCount / denom) * 100),
      highlightsPct: Math.round((highlightCount / denom) * 100),
    },
    meanLuminance: Math.round(meanLuminance),
    rmsContrast,
    dynamicRange,
    dynamicRangeStops,
    shadowClippingPct: Math.round((shadowClipped / denom) * 1000) / 10,
    highlightClippingPct: Math.round((highlightClipped / denom) * 1000) / 10,
    colorTemperature,
    kelvinEstimate,
    kelvinLabel,
    saturationIndex,
    sharpnessIndex,
    grainEstimate,
    vignetteEstimate,
    tonalKey,
    lightingCharacter,
    colorHarmony,
    shadowCastHex,
    highlightCastHex,
    palette,
    compositionalBalance: {
      leftMean,
      rightMean,
      topMean,
      bottomMean,
      centerMean,
      edgeMean,
      framingNote,
      lightDirection,
    },
    analyzedAt: Date.now(),
  };
}

/**
 * Load an image URL (data URL, blob URL, or same-origin path) into a small offscreen canvas
 * and compute its LocalOpticalAnalysis with zero AI calls.
 */
export async function analyzeImageSourceLocally(imageUrl: string): Promise<LocalOpticalAnalysis> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    throw new Error('Local optical analysis requires a browser Canvas context.');
  }
  const img = await loadImageElement(imageUrl);
  const naturalW = img.naturalWidth || img.width || 1;
  const naturalH = img.naturalHeight || img.height || 1;
  const maxSampleSide = 256;
  const scale = Math.min(1, maxSampleSide / Math.max(naturalW, naturalH));
  const sampleW = Math.max(1, Math.round(naturalW * scale));
  const sampleH = Math.max(1, Math.round(naturalH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = sampleW;
  canvas.height = sampleH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D context is unavailable for optical analysis.');

  ctx.drawImage(img, 0, 0, sampleW, sampleH);
  const { data } = ctx.getImageData(0, 0, sampleW, sampleH);
  const analysis = analyzeImagePixels(data, sampleW, sampleH);
  return {
    ...analysis,
    width: naturalW,
    height: naturalH,
    aspectRatioLabel: formatAspectRatio(naturalW, naturalH),
  };
}

/**
 * Synthesizes a complete transferable Darkroom Treatment spec purely from measured pixel data
 * (zero AI / zero Gemini tokens).
 */
export function synthesizeLocalTreatmentFromAnalysis(
  analysis: LocalOpticalAnalysis,
  sourceLabel?: string
): {
  extracted: ExtractedAesthetic;
  calibration: TreatmentCalibrationParams;
  suggestedTitle: string;
  editorialCommentary: string;
  fullSpec: FullArtDirectionSpec;
} {
  const paletteHexes = analysis.palette.slice(0, 6).map((s) => s.hex);
  const brightness = clamp(Math.round((analysis.meanLuminance / 255) * 100), 18, 86);
  const contrast = clamp(analysis.rmsContrast, 16, 92);
  const saturation = clamp(analysis.saturationIndex, 8, 90);
  const temperature = clamp(Math.round((analysis.colorTemperature + 100) / 2), 10, 90);
  const grain = clamp(Math.round(analysis.grainEstimate * 0.85 + 12), 10, 82);
  const highlightSoftness = clamp(
    Math.round(78 - analysis.highlightClippingPct * 2.2),
    24,
    88
  );
  const shadowDepth = clamp(Math.round(35 + analysis.zones.shadowsPct * 0.6), 20, 88);

  const shadowTint =
    analysis.colorTemperature < -12
      ? `cool blue-charcoal (${analysis.shadowCastHex})`
      : analysis.colorTemperature > 14
      ? `warm sepia umber (${analysis.shadowCastHex})`
      : `neutral mineral slate (${analysis.shadowCastHex})`;
  const highlightTint =
    analysis.colorTemperature < -12
      ? `silver mist (${analysis.highlightCastHex})`
      : analysis.colorTemperature > 14
      ? `warm limestone ivory (${analysis.highlightCastHex})`
      : `uncoated paper white (${analysis.highlightCastHex})`;

  const calibration = normalizeTreatmentCalibration({
    grain,
    contrast,
    brightness,
    saturation,
    temperature,
    highlightSoftness,
    glow: clamp(Math.round(highlightSoftness * 0.65), 15, 75),
    cyanToning: analysis.colorTemperature < -10 ? clamp(Math.abs(analysis.colorTemperature), 12, 65) : 0,
    duotoneTint: analysis.shadowCastHex,
    hsl: {
      ...DEFAULT_HSL_CALIBRATION,
      shadowDepth,
      highlightRollOff: highlightSoftness,
      shadowTint,
      highlightTint,
    },
  });

  const tempPhrase =
    analysis.colorTemperature < -12
      ? `cool ${analysis.kelvinEstimate}K slate cast`
      : analysis.colorTemperature > 14
      ? `warm ${analysis.kelvinEstimate}K tungsten-travertine cast`
      : `neutral ${analysis.kelvinEstimate}K gallery balance`;

  const satPhrase =
    saturation <= 30
      ? 'restrained near-monochrome saturation'
      : saturation >= 65
      ? 'rich heightened pigment density'
      : 'measured editorial saturation';

  const titlePrefix =
    analysis.tonalKey === 'low-key'
      ? analysis.colorTemperature < -10
        ? 'Nocturne Slate'
        : 'Velvet Umber'
      : analysis.tonalKey === 'high-key'
      ? analysis.colorTemperature > 10
        ? 'Alabaster Daylight'
        : 'Chalk Aperture'
      : analysis.colorTemperature < -10
      ? 'Silver Mineral'
      : analysis.colorTemperature > 10
      ? 'Travertine Rag'
      : 'Gallery Halide';

  const cleanStem = (sourceLabel || '')
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .join(' ');
  const suggestedTitle = cleanStem ? `${titlePrefix} · ${cleanStem}` : titlePrefix;

  const swatchSummary = analysis.palette
    .slice(0, 5)
    .map((s) => `${s.label} ${s.hex} (${s.percentage}%)`)
    .join(', ');

  const editorialCommentary = `${analysis.lightingCharacter} (${analysis.compositionalBalance.lightDirection}). Measured ${analysis.colorHarmony.toLowerCase()} palette anchored on ${swatchSummary}, with ${tempPhrase}, ${satPhrase} (${saturation}/100), ${contrast}/100 contrast, and ${grain}/100 surface grain.`;

  const positiveInstructions = `Replicate ${analysis.tonalKey} art direction with ${analysis.compositionalBalance.lightDirection.toLowerCase()}, ${tempPhrase}, ${satPhrase}, exact palette tokens [${paletteHexes.join(', ')}], ${shadowTint} shadows, and ${highlightTint} highlights.`;

  const machineEditSpec = compileTreatmentSpecFromCalibration({
    title: suggestedTitle,
    editorialCommentary,
    calibration,
    positiveInstructions,
  });

  const fullSpec = buildFullArtDirectionSpec(analysis, {
    title: suggestedTitle,
    sourceLabel: sourceLabel || 'Uploaded Plate',
    calibration,
    editorialCommentary,
    positiveInstructions,
    negativeConstraints: machineEditSpec.negativeConstraints,
    preservationConstraints: machineEditSpec.preservationConstraints,
  });

  const extracted: ExtractedAesthetic = {
    observed: {
      palette: paletteHexes,
      contrast,
      grain,
      exposureBias: Math.round((brightness - 50) * 1.4),
      colorTemperature: analysis.colorTemperature,
      composition: `${analysis.compositionalBalance.framingNote} Light vector: ${analysis.compositionalBalance.lightDirection}.`,
      lighting: `${analysis.lightingCharacter} (${analysis.dynamicRangeStops} EV stops)`,
      texture: [
        fullSpec.opticsAndSurface.filmStockAnalogue,
        fullSpec.opticsAndSurface.paperFinish,
        analysis.sharpnessIndex >= 55 ? 'Crisp optical edge acutance' : 'Soft diffused optical falloff',
      ],
    },
    inferred: {
      atmosphere: [
        `${analysis.tonalKey} · ${analysis.kelvinEstimate}K ${analysis.kelvinLabel}`,
        `${analysis.colorHarmony}`,
      ],
      aestheticLineage: [
        fullSpec.opticsAndSurface.filmStockAnalogue,
        'CIELAB Exact Chromatic Extraction',
      ],
      stylisticHypotheses: [
        `Palette harmony (${analysis.colorHarmony}) anchors on ${swatchSummary}.`,
        `Zine pairing: ${fullSpec.compositionAndEditorial.typographyDirection}`,
      ],
    },
    contrastRatio: contrast,
    grainAmount: grain,
    exposureBias: Math.round((brightness - 50) * 1.4),
    colorTemperature: analysis.colorTemperature,
    cyanToning: calibration.cyanToning,
    atmosphericGlow: calibration.glow,
    calibration,
    editorialCommentary,
    machineEditSpec,
    editableRecipe: {
      photographicOperations: [
        { type: 'contrast', value: calibration.contrast, label: `Contrast ${calibration.contrast}/100` },
        { type: 'temperature', value: calibration.temperature, label: `Temperature ${analysis.kelvinEstimate}K` },
        { type: 'saturation', value: calibration.saturation, label: `Saturation ${calibration.saturation}/100` },
        { type: 'grain', value: calibration.grain, label: `Grain ${calibration.grain}/100` },
      ],
      editorialCommentary,
      generativeDirective: machineEditSpec.positiveInstructions,
      negativeDirective: machineEditSpec.negativeConstraints.join('; '),
      preservationRules: machineEditSpec.preservationConstraints,
      suggestedName: suggestedTitle,
      suggestedMode: 'photographic',
    },
  };

  return { extracted, calibration, suggestedTitle, editorialCommentary, fullSpec };
}

/**
 * Builds a complete, reproducible Art-Direction & Chromatic Specification Sheet
 * from pixel-level optical measurements so the analyzed style can be replicated
 * verbatim inside Zine generation, plate rendering, and editorial layout.
 */
export function buildFullArtDirectionSpec(
  analysis: LocalOpticalAnalysis,
  options?: {
    title?: string;
    sourceLabel?: string;
    calibration?: TreatmentCalibrationParams;
    editorialCommentary?: string;
    positiveInstructions?: string;
    negativeConstraints?: string[];
    preservationConstraints?: string[];
  }
): FullArtDirectionSpec {
  const swatches = analysis.palette;
  const pickByRole = (role: ChromaticSwatchRole, fallback: string) =>
    swatches.find((s) => s.role === role)?.hex || fallback;

  const darkest = [...swatches].sort((a, b) => a.lab[0] - b.lab[0])[0]?.hex || analysis.shadowCastHex;
  const lightest = [...swatches].sort((a, b) => b.lab[0] - a.lab[0])[0]?.hex || analysis.highlightCastHex;
  const mostChromatic =
    [...swatches].sort((a, b) => b.chroma - a.chroma)[0]?.hex || swatches[0]?.hex || '#78716C';

  const zineTokens = {
    ground: pickByRole('ground', swatches[0]?.hex || lightest),
    shadow: pickByRole('shadow', darkest),
    surface: pickByRole('surface', swatches[1]?.hex || swatches[0]?.hex || '#EBE6DF'),
    accent: pickByRole('accent', mostChromatic),
    highlight: pickByRole('highlight', lightest),
  };

  // Ordered 5-token palette for zine visualPalette (preserving all unique extracted hexes first)
  const orderedHexes: string[] = [];
  for (const hex of [
    ...swatches.map((s) => s.hex),
    zineTokens.ground,
    zineTokens.shadow,
    zineTokens.accent,
    zineTokens.highlight,
  ]) {
    if (hex && !orderedHexes.includes(hex)) orderedHexes.push(hex);
    if (orderedHexes.length >= 6) break;
  }

  const filmStockAnalogue =
    analysis.saturationIndex <= 18
      ? analysis.rmsContrast >= 60
        ? 'Kodak Tri-X 400 (high-contrast silver gelatin)'
        : 'Ilford Delta 100 (fine-grain archival monochrome)'
      : analysis.colorTemperature >= 18
      ? analysis.tonalKey === 'high-key'
        ? 'Kodak Portra 400 (warm highlight roll-off)'
        : 'Kodak Gold / CineStill 800T (warm tungsten depth)'
      : analysis.colorTemperature <= -14
      ? 'Fuji Pro 400H / CineStill 50D (cool mineral cast)'
      : 'Medium-Format Editorial Daylight Negative';

  const paperFinish =
    analysis.rmsContrast >= 65 && analysis.sharpnessIndex >= 55
      ? 'Satin baryta fiber print (crisp blacks, controlled sheen)'
      : analysis.grainEstimate >= 45
      ? 'Uncoated 140gsm cotton rag (tactile ink absorption)'
      : 'Matte museum archival uncoated stock';

  const layoutPacing =
    analysis.tonalKey === 'low-key'
      ? 'Full-bleed dark plates alternated with quiet charcoal negative-space essays'
      : analysis.tonalKey === 'high-key'
      ? 'Generous passepartout margins (18–24%) with airy gallery-card plate spacing'
      : 'Asymmetric 2-column monograph spreads balancing full-height plates with ruled annotations';

  const typographyDirection =
    analysis.rmsContrast >= 62
      ? 'High-contrast editorial serif display headlines paired with disciplined monospace index captions'
      : analysis.colorTemperature > 14
      ? 'Warm humanist serif prose with understated tracked small-caps colophons'
      : 'Architectural neo-grotesque headlines with tabular monospace optical metadata';

  const title = options?.title || `${analysis.tonalKey.toUpperCase()} · ${analysis.colorHarmony}`;
  const sourceLabel = options?.sourceLabel || 'Specimen Plate';
  const colorTheorySummary = `${analysis.colorHarmony} palette at ${analysis.kelvinEstimate}K (${analysis.kelvinLabel}): ground ${zineTokens.ground}, shadow cast ${analysis.shadowCastHex}, chromatic accent ${zineTokens.accent}, highlight roll-off ${analysis.highlightCastHex}.`;

  const imagePromptDirective =
    options?.positiveInstructions ||
    `Editorial photography replicating ${analysis.lightingCharacter.toLowerCase()} with ${analysis.compositionalBalance.lightDirection.toLowerCase()}, ${filmStockAnalogue}, ${analysis.kelvinEstimate}K ${analysis.kelvinLabel.toLowerCase()} color balance, exact chromatic palette (${orderedHexes.slice(0, 5).join(', ')}), shadow tint ${analysis.shadowCastHex}, highlight tint ${analysis.highlightCastHex}, contrast ${analysis.rmsContrast}/100, grain ${analysis.grainEstimate}/100.`;

  const negativeRules = options?.negativeConstraints || [
    'Do not alter subject identity or introduce unrelated neon/plastic HDR colors outside the extracted palette',
    'Avoid blown highlight clipping or artificial oversharpening halos',
  ];
  const preservationRules = options?.preservationConstraints || [
    'Preserve target zine subject matter while transferring lighting, chromatic palette, tonal curve, and surface texture',
    'Maintain consistent split-tone shadow/highlight cast across all plates in the issue',
  ];

  const cal = options?.calibration;
  const cssContrast = cal ? 0.65 + (cal.contrast / 100) * 0.85 : 0.65 + (analysis.rmsContrast / 100) * 0.85;
  const cssBright = cal ? 0.72 + (cal.brightness / 100) * 0.56 : 0.72 + (analysis.meanLuminance / 255) * 0.56;
  const cssSat = cal ? 0.15 + (cal.saturation / 100) * 1.45 : 0.15 + (analysis.saturationIndex / 100) * 1.45;
  const cssSepia = analysis.colorTemperature > 12 ? Math.min(0.28, (analysis.colorTemperature / 100) * 0.3) : 0;
  const cssHue = analysis.colorTemperature < -12 ? Math.round((analysis.colorTemperature / 100) * 14) : 0;
  const cssFilter = `brightness(${cssBright.toFixed(2)}) contrast(${cssContrast.toFixed(2)}) saturate(${cssSat.toFixed(2)})${cssSepia > 0 ? ` sepia(${cssSepia.toFixed(2)})` : ''}${cssHue !== 0 ? ` hue-rotate(${cssHue}deg)` : ''}`;
  const grainOpacity = Math.round(clamp((analysis.grainEstimate / 100) * 0.32, 0.04, 0.35) * 100) / 100;

  const editorialCommentary =
    options?.editorialCommentary ||
    `${analysis.lightingCharacter}. ${colorTheorySummary} Surface evokes ${filmStockAnalogue} printed on ${paperFinish.toLowerCase()}.`;

  const swatchLines = swatches
    .map(
      (s) =>
        `- ${s.role.toUpperCase()}: ${s.hex} (${s.label}) — ${s.percentage}% · RGB(${s.rgb.join(', ')}) · HSL(${s.hsl[0]}°, ${s.hsl[1]}%, ${s.hsl[2]}%)`
    )
    .join('\n');

  const formattedMarkdown = [
    `# Darkroom Art-Direction Spec: ${title}`,
    `Source: ${sourceLabel} (${analysis.width}×${analysis.height}px · ${analysis.aspectRatioLabel})`,
    ``,
    `## 1. Exact Chromatic Palette (CIELAB Verified)`,
    swatchLines,
    `- Harmony: ${analysis.colorHarmony}`,
    `- Color Temperature: ${analysis.kelvinEstimate}K (${analysis.kelvinLabel}, index ${analysis.colorTemperature >= 0 ? '+' : ''}${analysis.colorTemperature})`,
    `- Shadow Cast: ${analysis.shadowCastHex} · Highlight Cast: ${analysis.highlightCastHex}`,
    `- Zine Tokens: Ground ${zineTokens.ground} · Shadow ${zineTokens.shadow} · Surface ${zineTokens.surface} · Accent ${zineTokens.accent} · Highlight ${zineTokens.highlight}`,
    ``,
    `## 2. Lighting & Tonal Architecture`,
    `- Key & Character: ${analysis.tonalKey} — ${analysis.lightingCharacter}`,
    `- Light Vector: ${analysis.compositionalBalance.lightDirection}`,
    `- Exposure: Mean Luma ${analysis.meanLuminance}/255 · RMS Contrast ${analysis.rmsContrast}/100 · Dynamic Range ${analysis.dynamicRangeStops} EV stops`,
    `- Tonal Zones: Shadows ${analysis.zones.shadowsPct}% · Midtones ${analysis.zones.midtonesPct}% · Highlights ${analysis.zones.highlightsPct}%`,
    ``,
    `## 3. Optics, Emulsion & Print Materiality`,
    `- Film Analogue: ${filmStockAnalogue}`,
    `- Paper Finish: ${paperFinish}`,
    `- Grain ${analysis.grainEstimate}/100 · Edge Acutance ${analysis.sharpnessIndex}/100 · Vignette ${analysis.vignetteEstimate}/100`,
    ``,
    `## 4. Zine Art-Direction & Replication Directive`,
    `- Framing: ${analysis.compositionalBalance.framingNote}`,
    `- Layout Pacing: ${layoutPacing}`,
    `- Typography: ${typographyDirection}`,
    `- Plate Prompt Directive: ${imagePromptDirective}`,
    `- Negative Guardrails: ${negativeRules.join('; ')}`,
  ].join('\n');

  const jsonPayload = {
    title,
    sourceLabel,
    dimensions: { width: analysis.width, height: analysis.height, aspectRatio: analysis.aspectRatioLabel },
    palette: swatches.map((s) => ({
      role: s.role,
      label: s.label,
      hex: s.hex,
      rgb: s.rgb,
      hsl: s.hsl,
      coveragePct: s.percentage,
    })),
    zineTokens,
    colorHarmony: analysis.colorHarmony,
    kelvinEstimate: analysis.kelvinEstimate,
    shadowCastHex: analysis.shadowCastHex,
    highlightCastHex: analysis.highlightCastHex,
    lighting: {
      tonalKey: analysis.tonalKey,
      character: analysis.lightingCharacter,
      direction: analysis.compositionalBalance.lightDirection,
      meanLuminance: analysis.meanLuminance,
      rmsContrast: analysis.rmsContrast,
      dynamicRangeStops: analysis.dynamicRangeStops,
      zones: analysis.zones,
    },
    optics: {
      grainEstimate: analysis.grainEstimate,
      sharpnessIndex: analysis.sharpnessIndex,
      vignetteEstimate: analysis.vignetteEstimate,
      filmStockAnalogue,
      paperFinish,
    },
    editorial: {
      framingNote: analysis.compositionalBalance.framingNote,
      layoutPacing,
      typographyDirection,
      imagePromptDirective,
      negativeDirective: negativeRules.join('; '),
      cssFilter,
    },
  };

  return {
    title,
    sourceLabel,
    analyzedAt: analysis.analyzedAt,
    chromaticPalette: {
      swatches,
      zineTokens,
      orderedHexes,
      harmony: analysis.colorHarmony,
      kelvinEstimate: analysis.kelvinEstimate,
      kelvinLabel: analysis.kelvinLabel,
      colorTemperature: analysis.colorTemperature,
      saturationIndex: analysis.saturationIndex,
      shadowCastHex: analysis.shadowCastHex,
      highlightCastHex: analysis.highlightCastHex,
      colorTheorySummary,
    },
    lightingAndExposure: {
      tonalKey: analysis.tonalKey,
      lightingCharacter: analysis.lightingCharacter,
      lightDirection: analysis.compositionalBalance.lightDirection,
      meanLuminance: analysis.meanLuminance,
      rmsContrast: analysis.rmsContrast,
      dynamicRange: analysis.dynamicRange,
      dynamicRangeStops: analysis.dynamicRangeStops,
      zones: analysis.zones,
      shadowClippingPct: analysis.shadowClippingPct,
      highlightClippingPct: analysis.highlightClippingPct,
    },
    opticsAndSurface: {
      grainEstimate: analysis.grainEstimate,
      sharpnessIndex: analysis.sharpnessIndex,
      vignetteEstimate: analysis.vignetteEstimate,
      filmStockAnalogue,
      paperFinish,
      textureNotes: [
        filmStockAnalogue,
        paperFinish,
        analysis.sharpnessIndex >= 55 ? 'Crisp edge acutance' : 'Soft atmospheric diffusion',
      ],
    },
    compositionAndEditorial: {
      dimensionsLabel: `${analysis.width}×${analysis.height}px`,
      aspectRatioLabel: analysis.aspectRatioLabel,
      framingNote: analysis.compositionalBalance.framingNote,
      layoutPacing,
      typographyDirection,
      quadrantLuminance: {
        left: analysis.compositionalBalance.leftMean,
        right: analysis.compositionalBalance.rightMean,
        top: analysis.compositionalBalance.topMean,
        bottom: analysis.compositionalBalance.bottomMean,
        center: analysis.compositionalBalance.centerMean,
        edge: analysis.compositionalBalance.edgeMean,
      },
    },
    zineReplicationSpec: {
      visualPalette: orderedHexes.slice(0, 5),
      colorTheory: colorTheorySummary,
      imagePromptDirective,
      negativeDirective: negativeRules.join('; '),
      preservationRules,
      editorialCommentary,
      cssFilter,
      grainOpacity,
      formattedMarkdown,
      jsonSpec: JSON.stringify(jsonPayload, null, 2),
    },
  };
}

/**
 * Generates an honest, measurement-grounded ImageReadingReport with zero AI calls.
 */
export function buildLocalOpticalReadingReport(
  analysis: LocalOpticalAnalysis,
  sourceName?: string
): ImageReadingReport {
  const topSwatches = analysis.palette
    .slice(0, 4)
    .map((s) => `${s.label} ${s.hex} (${s.percentage}%)`)
    .join(', ');

  return {
    observedVisualFacts: {
      subjectMatter: `Measured optical plate (${analysis.width}×${analysis.height}px, ${analysis.aspectRatioLabel})${sourceName ? ` · ${sourceName}` : ''}. Local pixel telemetry only — no semantic object guessing.`,
      compositionAndFraming: `${analysis.compositionalBalance.framingNote} Center luma ${analysis.compositionalBalance.centerMean} vs edge ${analysis.compositionalBalance.edgeMean}; L/R ${analysis.compositionalBalance.leftMean}/${analysis.compositionalBalance.rightMean}.`,
      lightingAndContrast: `${analysis.lightingCharacter}. Mean luma ${analysis.meanLuminance}/255, contrast ${analysis.rmsContrast}/100, dynamic range ${analysis.dynamicRange}/255 (Shadows ${analysis.zones.shadowsPct}% · Mids ${analysis.zones.midtonesPct}% · Highs ${analysis.zones.highlightsPct}%).`,
      dominantColors: analysis.palette.map((s) => s.hex),
      textureAndMedium: `Measured edge sharpness ${analysis.sharpnessIndex}/100 · micro-grain density ${analysis.grainEstimate}/100 · shadow clip ${analysis.shadowClippingPct}% · highlight clip ${analysis.highlightClippingPct}%.`,
      typographyOrSymbols: `Chromatic distribution: ${topSwatches}.`,
    },
    interpretiveHypotheses: {
      symbolicReading: `Optical Signal Note (No AI): ${analysis.tonalKey.toUpperCase()} exposure with ${
        analysis.colorTemperature < -10
          ? 'cool spectral shadow bias'
          : analysis.colorTemperature > 12
          ? 'warm archival amber bias'
          : 'neutral gallery color balance'
      } (${analysis.colorTemperature >= 0 ? '+' : ''}${analysis.colorTemperature}) and ${analysis.saturationIndex}/100 chromatic intensity.`,
      historicalEchoes:
        'Computed deterministically on-device via Canvas pixel telemetry. Run optional AI Critique if you want symbolic or art-historical interpretation.',
      curatorialTension:
        analysis.highlightClippingPct > 5 || analysis.shadowClippingPct > 8
          ? 'High edge-clipping contrast — consider softening highlight roll-off or lifting shadows in Calibrate.'
          : 'Well-preserved tonal head-room suitable for print plates, Zine spreads, and non-destructive Darkroom grading.',
      confidenceNote:
        '100% deterministic local pixel measurement (zero AI tokens consumed).',
    },
  };
}

/**
 * Pure pixel-level non-destructive optical grading engine.
 * Mutates a cloned RGBA buffer cleanly according to TreatmentCalibrationParams & intensity (0..100).
 */
export function applyCalibrationToPixels(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  calibrationInput: Partial<TreatmentCalibrationParams>,
  intensity = 100
): Uint8ClampedArray {
  const cal = normalizeTreatmentCalibration(calibrationInput);
  const mix = clamp(intensity, 0, 100) / 100;
  const out = new Uint8ClampedArray(rgba.length);
  out.set(rgba);

  if (mix <= 0) return out;

  // Derived optical parameters
  const exposureOffset = ((cal.brightness - 50) / 50) * 44; // -44 .. +44
  const contrastFactor = 0.62 + (cal.contrast / 100) * 0.92; // 0.62 .. 1.54
  const satTarget = clamp((cal.saturation / 50) * (0.65 + (cal.hsl?.saturationShift ?? 50) / 140), 0.05, 1.95);
  const tempShift = (cal.temperature - 50) / 50; // -1 (cool) .. +1 (warm)
  const cyanShift = (cal.cyanToning ?? 0) / 100; // 0 .. 1
  const hueDeg = cal.hsl?.hueShift ?? 0;
  const shadowDepthShift = ((cal.hsl?.shadowDepth ?? 50) - 50) / 50; // -1..+1
  const highlightSoft = (cal.highlightSoftness ?? 50) / 100; // 0..1
  const grainAmp = (cal.grain / 100) * 26;
  const lumShift = ((cal.hsl?.luminanceShift ?? 50) - 50) * 0.45;

  const hasWarmShadow = /warm|sepia|umber|ochre|amber/i.test(cal.hsl?.shadowTint || '');
  const hasCoolShadow = /cool|blue|cyan|slate|cobalt|charcoal/i.test(cal.hsl?.shadowTint || '');
  const hasWarmHigh = /ivory|warm|gold|cream|limestone/i.test(cal.hsl?.highlightTint || '');
  const hasCoolHigh = /silver|cyan|mist|ice|blue/i.test(cal.hsl?.highlightTint || '');

  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const halfW = safeW * 0.5;
  const halfH = safeH * 0.5;
  const maxDistSq = halfW * halfW + halfH * halfH || 1;
  const vignetteStrength = clamp((cal.glow ?? 30) / 220 + (cal.contrast > 65 ? 0.14 : 0.06), 0, 0.34);

  const totalPixels = Math.min(safeW * safeH, Math.floor(rgba.length / 4));
  for (let i = 0; i < totalPixels; i++) {
    const off = i * 4;
    const origR = rgba[off];
    const origG = rgba[off + 1];
    const origB = rgba[off + 2];
    const alpha = rgba[off + 3];
    if (alpha === 0) continue;

    // 1. Exposure + luminance bias
    let r = origR + exposureOffset + lumShift;
    let g = origG + exposureOffset + lumShift;
    let b = origB + exposureOffset + lumShift;

    // 2. Contrast around neutral 128 midpoint
    r = (r - 128) * contrastFactor + 128;
    g = (g - 128) * contrastFactor + 128;
    b = (b - 128) * contrastFactor + 128;

    // 3. Color temperature + cyan toning
    r += tempShift * 20 - cyanShift * 12;
    g += tempShift * 4 + cyanShift * 6;
    b -= tempShift * 22 - cyanShift * 14;

    // 4. Shadow depth & highlight softness roll-off + split toning
    const lumaNorm = clamp((0.2126 * r + 0.7152 * g + 0.0722 * b) / 255, 0, 1);
    const shadowWeight = Math.pow(1 - lumaNorm, 2);
    const highWeight = Math.pow(lumaNorm, 2);

    if (shadowDepthShift !== 0) {
      const sDelta = -shadowDepthShift * 24 * shadowWeight;
      r += sDelta;
      g += sDelta;
      b += sDelta;
    }

    // Velvety highlight compression prevents harsh white clipping
    if (highlightSoft > 0.35 && lumaNorm > 0.72) {
      const roll = (lumaNorm - 0.72) * (highlightSoft - 0.35) * 42;
      r -= roll;
      g -= roll;
      b -= roll;
    }

    if (hasCoolShadow) {
      r -= 9 * shadowWeight;
      g += 2 * shadowWeight;
      b += 14 * shadowWeight;
    } else if (hasWarmShadow) {
      r += 11 * shadowWeight;
      g += 4 * shadowWeight;
      b -= 10 * shadowWeight;
    }

    if (hasWarmHigh) {
      r += 8 * highWeight;
      g += 5 * highWeight;
      b -= 5 * highWeight;
    } else if (hasCoolHigh) {
      r -= 4 * highWeight;
      g += 3 * highWeight;
      b += 9 * highWeight;
    }

    // 5. Saturation & optional Hue Shift
    if (Math.abs(hueDeg) >= 2) {
      const [h, s, l] = rgbToHsl(clamp(r, 0, 255), clamp(g, 0, 255), clamp(b, 0, 255));
      const [hr, hg, hb] = hslToRgb(h + hueDeg, clamp(s * satTarget, 0, 1), l);
      r = hr;
      g = hg;
      b = hb;
    } else {
      const gray = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = gray + (r - gray) * satTarget;
      g = gray + (g - gray) * satTarget;
      b = gray + (b - gray) * satTarget;
    }

    // 6. Subtle optical lens vignette
    const x = i % safeW;
    const y = (i - x) / safeW;
    const dx = x - halfW;
    const dy = y - halfH;
    const distRatio = (dx * dx + dy * dy) / maxDistSq;
    const vig = 1 - vignetteStrength * Math.max(0, distRatio - 0.25);
    r *= vig;
    g *= vig;
    b *= vig;

    // 7. Organic deterministic monochrome silver-halide grain (zero flicker, reproducible)
    if (grainAmp > 0.5) {
      const hash = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
      const noise = (hash - Math.floor(hash) - 0.5) * 2 * grainAmp;
      // Film grain peaks in midtones and softens in pure blacks/whites
      const midtoneMask = 1 - Math.abs(lumaNorm - 0.5) * 1.4;
      const delta = noise * clamp(midtoneMask, 0.25, 1);
      r += delta;
      g += delta;
      b += delta;
    }

    // Blend with original according to intensity (0..100%)
    out[off] = clamp(Math.round(origR + (clamp(r, 0, 255) - origR) * mix), 0, 255);
    out[off + 1] = clamp(Math.round(origG + (clamp(g, 0, 255) - origG) * mix), 0, 255);
    out[off + 2] = clamp(Math.round(origB + (clamp(b, 0, 255) - origB) * mix), 0, 255);
    out[off + 3] = alpha;
  }

  return out;
}

/**
 * Renders a real, downloadable, account-savable treated image locally via Canvas (ZERO AI).
 */
export async function renderTreatedImageLocally(params: {
  imageUrl: string;
  calibration: Partial<TreatmentCalibrationParams>;
  intensity?: number;
  maxDimension?: number;
  outputMime?: 'image/webp' | 'image/jpeg' | 'image/png';
  quality?: number;
}): Promise<{
  imageUrl: string;
  width: number;
  height: number;
  latencyMs: number;
  model: string;
}> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    throw new Error('Local optical rendering requires a browser Canvas context.');
  }
  const startedAt = performance.now();
  const img = await loadImageElement(params.imageUrl);
  const naturalW = img.naturalWidth || img.width || 1;
  const naturalH = img.naturalHeight || img.height || 1;
  const maxDim = params.maxDimension ?? 1440;
  const scale = Math.min(1, maxDim / Math.max(naturalW, naturalH));
  const targetW = Math.max(1, Math.round(naturalW * scale));
  const targetH = Math.max(1, Math.round(naturalH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D context is unavailable.');

  ctx.drawImage(img, 0, 0, targetW, targetH);
  const imageData = ctx.getImageData(0, 0, targetW, targetH);
  const graded = applyCalibrationToPixels(
    imageData.data,
    targetW,
    targetH,
    params.calibration,
    params.intensity ?? 100
  );
  imageData.data.set(graded);
  ctx.putImageData(imageData, 0, 0);

  const mime = params.outputMime || 'image/jpeg';
  const quality = params.quality ?? 0.88;
  let dataUrl = canvas.toDataURL(mime, quality);
  if (mime === 'image/webp' && !dataUrl.startsWith('data:image/webp')) {
    dataUrl = canvas.toDataURL('image/jpeg', quality);
  }

  return {
    imageUrl: dataUrl,
    width: targetW,
    height: targetH,
    latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
    model: 'local-optical-engine',
  };
}

/**
 * Pure local Contact Sheet Coherence Audit — measures actual pixel-level luminance,
 * contrast, and color-temperature spread across a batch with zero AI calls.
 */
export async function auditBatchCoherenceLocally(params: {
  treatmentTitle: string;
  items: LocalBatchAuditInput[];
}): Promise<BatchCoherenceReport> {
  const ready = params.items.filter((i) => i.status === 'completed' && Boolean(i.imageUrl));
  if (ready.length === 0) {
    return {
      coherenceScore: 0,
      summary: 'No completed treated plates are ready to audit yet.',
      sharedTraits: [],
      flaggedIds: [],
      outlierNotes: {},
      source: 'deterministic_audit',
    };
  }

  const measured: Array<{ item: LocalBatchAuditInput; optical: LocalOpticalAnalysis }> = [];
  for (const item of ready) {
    if (!item.imageUrl) continue;
    try {
      const optical = await analyzeImageSourceLocally(item.imageUrl);
      measured.push({ item, optical });
    } catch {
      // Ignore unreadable external URLs without breaking the batch audit
    }
  }

  if (measured.length === 0) {
    return {
      coherenceScore: 72,
      summary: `Plates developed under "${params.treatmentTitle}", but pixel inspection was blocked by cross-origin headers.`,
      sharedTraits: [`Treatment: ${params.treatmentTitle}`],
      flaggedIds: [],
      outlierNotes: {},
      source: 'deterministic_audit',
    };
  }

  return computeCoherenceFromMeasurements(params.treatmentTitle, measured);
}

/**
 * Pure calculation helper (also directly unit-testable in Node without Canvas).
 */
export function computeCoherenceFromMeasurements(
  treatmentTitle: string,
  measured: Array<{ item: { id: string; name: string }; optical: LocalOpticalAnalysis }>
): BatchCoherenceReport {
  if (measured.length === 1) {
    const only = measured[0].optical;
    return {
      coherenceScore: 96,
      summary: `Single plate verified locally under "${treatmentTitle}" (${only.tonalKey}, contrast ${only.rmsContrast}/100, temp ${only.colorTemperature >= 0 ? '+' : ''}${only.colorTemperature}). Add more plates to compare series variance.`,
      sharedTraits: [
        `${only.tonalKey} exposure`,
        `Contrast ${only.rmsContrast}/100`,
        `Temp ${only.colorTemperature >= 0 ? '+' : ''}${only.colorTemperature}`,
      ],
      flaggedIds: [],
      outlierNotes: {},
      source: 'deterministic_audit',
    };
  }

  const avg = (nums: number[]) => nums.reduce((s, n) => s + n, 0) / nums.length;
  const meanLuma = avg(measured.map((m) => m.optical.meanLuminance));
  const meanContrast = avg(measured.map((m) => m.optical.rmsContrast));
  const meanTemp = avg(measured.map((m) => m.optical.colorTemperature));
  const meanSat = avg(measured.map((m) => m.optical.saturationIndex));

  const flaggedIds: string[] = [];
  const outlierNotes: Record<string, string> = {};
  let totalPenalty = 0;

  for (const { item, optical } of measured) {
    const lumaDiff = Math.abs(optical.meanLuminance - meanLuma);
    const contrastDiff = Math.abs(optical.rmsContrast - meanContrast);
    const tempDiff = Math.abs(optical.colorTemperature - meanTemp);
    const satDiff = Math.abs(optical.saturationIndex - meanSat);

    const reasons: string[] = [];
    if (lumaDiff > 42) {
      reasons.push(
        optical.meanLuminance > meanLuma
          ? `exposure brighter by +${Math.round(lumaDiff)} luma`
          : `exposure darker by -${Math.round(lumaDiff)} luma`
      );
    }
    if (contrastDiff > 24) {
      reasons.push(`contrast diverges by ${Math.round(contrastDiff)} pts`);
    }
    if (tempDiff > 26) {
      reasons.push(`color temperature drifts by ${Math.round(tempDiff)} pts`);
    }
    if (satDiff > 28) {
      reasons.push(`saturation diverges by ${Math.round(satDiff)} pts`);
    }

    const platePenalty =
      (lumaDiff / 14) + (contrastDiff / 10) + (tempDiff / 12) + (satDiff / 14);
    totalPenalty += platePenalty;

    if (reasons.length > 0) {
      flaggedIds.push(item.id);
      outlierNotes[item.id] = `Local optical outlier: ${reasons.join('; ')}.`;
    }
  }

  const avgPenalty = totalPenalty / measured.length;
  const coherenceScore = clamp(Math.round(100 - avgPenalty * 3.8), 28, 99);

  const sharedTraits = [
    `Avg Luma ${Math.round(meanLuma)}/255`,
    `Avg Contrast ${Math.round(meanContrast)}/100`,
    `Avg Temp ${Math.round(meanTemp) >= 0 ? '+' : ''}${Math.round(meanTemp)}`,
    `Avg Sat ${Math.round(meanSat)}/100`,
    'Verified Locally (Zero AI)',
  ];

  const summary =
    flaggedIds.length === 0
      ? `Series holds tight local optical coherence (${coherenceScore}/100) across all ${measured.length} plates under "${treatmentTitle}".`
      : `Local optical audit scored ${coherenceScore}/100 across ${measured.length} plates; ${flaggedIds.length} outlier(s) deviate in exposure, contrast, or color balance.`;

  return {
    coherenceScore,
    summary,
    sharedTraits,
    flaggedIds,
    outlierNotes,
    source: 'deterministic_audit',
  };
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!src.startsWith('data:') && !src.startsWith('blob:') && !src.startsWith('/')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(new Error('Could not decode image for local Darkroom processing.'));
    img.src = src;
  });
}

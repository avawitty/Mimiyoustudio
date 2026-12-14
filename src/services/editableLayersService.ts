import DOMPurify from 'dompurify';
import { buildAiRequestHeaders } from './geminiService';
import type { EntitlementTierId } from '../types/commerce';

export type EditableLayerAspectRatio = '4:5' | '3:4' | '1:1' | '4:3' | '16:9' | '9:16';

export interface LayeredSvgGenerationResult {
  svgMarkup: string;
  previewDataUrl: string | null;
  notes: string | null;
  model: string;
  aspectRatio: string;
  tierUsed: EntitlementTierId | string;
  fundingMode: 'managed' | 'byok' | string;
}

export interface TransparentCutoutResult {
  cutoutDataUrl: string;
  mimeType: string;
  model: string;
  aspectRatio: string;
  tierUsed: EntitlementTierId | string;
  fundingMode: 'managed' | 'byok' | string;
}

export interface DecomposedRasterLayer {
  index: number;
  id: string;
  label: string;
  mimeType: string;
  dataUrl: string;
  isBackground: boolean;
}

export interface RasterDecompositionResult {
  layers: DecomposedRasterLayer[];
  layerCount: number;
  model: string;
  aspectRatio: string | null;
  tierUsed: EntitlementTierId | string;
  fundingMode: 'managed' | 'byok' | string;
}

export class EditableLayersError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly requiresTierUpgrade: boolean;
  public readonly requiredTier: 'atelier' | 'patron' | null;

  constructor(
    message: string,
    opts: {
      status: number;
      code?: string;
      requiredTier?: 'atelier' | 'patron' | null;
    }
  ) {
    super(message);
    this.name = 'EditableLayersError';
    this.status = opts.status;
    this.code = opts.code || 'EDITABLE_LAYERS_ERROR';
    this.requiresTierUpgrade =
      opts.status === 402 ||
      this.code === 'TIER_UPGRADE_OR_BYOK_REQUIRED' ||
      this.code === 'DEEP_RESEARCH_MAX_REQUIRES_PATRON_OR_BYOK';
    this.requiredTier = opts.requiredTier ?? null;
  }
}

/**
 * Sanitizes model-generated SVG markup before mounting into the DOM.
 * Uses DOMPurify SVG profile in browser/jsdom environments and a strict strip fallback in pure Node.
 */
export function sanitizeEditableSvg(rawSvg: string): string {
  const input = String(rawSvg || '').trim();
  if (!input) return '';

  if (typeof window !== 'undefined' && typeof DOMPurify?.sanitize === 'function') {
    const clean = DOMPurify.sanitize(input, {
      USE_PROFILES: { svg: true },
      ADD_ATTR: ['data-layer-id', 'viewBox', 'preserveAspectRatio'],
    });
    return typeof clean === 'string' ? clean : String(clean);
  }

  // Fallback sanitizer for non-DOM server/Node environments
  return input
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(?:href|xlink:href)\s*=\s*(?:"\s*javascript:[^"]*"|'\s*javascript:[^']*')/gi, '');
}

/**
 * Extracts distinct normalized hex colors (fills & strokes) present in an SVG string
 * for one-click palette restyling and Chromatic Theme harmonization.
 */
export function extractSvgPaletteColors(svgMarkup: string): string[] {
  const matches = svgMarkup.match(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g) || [];
  const counts = new Map<string, number>();

  for (const raw of matches) {
    const normalized =
      raw.length === 4
        ? `#${raw[1]}${raw[1]}${raw[2]}${raw[2]}${raw[3]}${raw[3]}`.toUpperCase()
        : raw.toUpperCase();
    counts.set(normalized, (counts.get(normalized) || 0) + 1);
  }

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([hex]) => hex)
    .slice(0, 12);
}

/**
 * Replaces a hex color (matching both 6-digit and shorthand 3-digit equivalents) across SVG markup.
 */
export function replaceSvgPaletteColor(svgMarkup: string, fromHex: string, toHex: string): string {
  const cleanFrom = fromHex.trim().toUpperCase();
  const cleanTo = toHex.trim().toUpperCase();
  if (!/^#[0-9A-F]{6}$/.test(cleanFrom) || !/^#[0-9A-F]{6}$/.test(cleanTo)) {
    return svgMarkup;
  }
  const escaped = cleanFrom.replace('#', '\\#');
  let next = svgMarkup.replace(new RegExp(`${escaped}\\b`, 'gi'), cleanTo);

  // Also replace 3-digit shorthand if applicable (e.g. #FFFFFF -> #FFF)
  if (
    cleanFrom[1] === cleanFrom[2] &&
    cleanFrom[3] === cleanFrom[4] &&
    cleanFrom[5] === cleanFrom[6]
  ) {
    const shortHex = `\\#${cleanFrom[1]}${cleanFrom[3]}${cleanFrom[5]}`;
    next = next.replace(new RegExp(`${shortHex}\\b`, 'gi'), cleanTo);
  }
  return next;
}

export async function generateLayeredSvg(params: {
  prompt: string;
  aspectRatio?: EditableLayerAspectRatio;
  precision?: 'medium' | 'high';
  referenceImage?: string;
  referenceMimeType?: string;
  customApiKey?: string;
}): Promise<LayeredSvgGenerationResult> {
  const headers = await buildAiRequestHeaders(params.customApiKey);
  const response = await fetch('/api/gemini/editable-layers/svg', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      prompt: params.prompt,
      aspectRatio: params.aspectRatio || '4:5',
      precision: params.precision || 'medium',
      ...(params.referenceImage
        ? {
            referenceImage: params.referenceImage,
            referenceMimeType: params.referenceMimeType || 'image/png',
          }
        : {}),
    }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new EditableLayersError(
      data?.error || `Layered SVG generation failed (${response.status}).`,
      {
        status: response.status,
        code: data?.code,
        requiredTier: response.status === 402 ? 'atelier' : null,
      }
    );
  }
  return data as LayeredSvgGenerationResult;
}

export async function generateTransparentCutout(params: {
  prompt?: string;
  aspectRatio?: EditableLayerAspectRatio;
  sourceImage?: string;
  sourceMimeType?: string;
  customApiKey?: string;
}): Promise<TransparentCutoutResult> {
  const headers = await buildAiRequestHeaders(params.customApiKey);
  const response = await fetch('/api/gemini/editable-layers/cutout', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      prompt: params.prompt || '',
      aspectRatio: params.aspectRatio || '1:1',
      ...(params.sourceImage
        ? {
            sourceImage: params.sourceImage,
            sourceMimeType: params.sourceMimeType || 'image/png',
          }
        : {}),
    }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new EditableLayersError(
      data?.error || `Transparent cutout generation failed (${response.status}).`,
      {
        status: response.status,
        code: data?.code,
        requiredTier: response.status === 402 ? 'atelier' : null,
      }
    );
  }
  return data as TransparentCutoutResult;
}

export async function decomposeImageIntoLayers(params: {
  sourceImage: string;
  sourceMimeType?: string;
  aspectRatio?: EditableLayerAspectRatio;
  layerHints?: string;
  layerCount?: number;
  customApiKey?: string;
}): Promise<RasterDecompositionResult> {
  const headers = await buildAiRequestHeaders(params.customApiKey);
  const response = await fetch('/api/gemini/editable-layers/decompose', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      sourceImage: params.sourceImage,
      sourceMimeType: params.sourceMimeType || 'image/png',
      aspectRatio: params.aspectRatio,
      layerHints: params.layerHints,
      layerCount: params.layerCount ?? 4,
    }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new EditableLayersError(
      data?.error || `Raster layer decomposition failed (${response.status}).`,
      {
        status: response.status,
        code: data?.code,
        requiredTier: response.status === 402 ? 'patron' : null,
      }
    );
  }
  return data as RasterDecompositionResult;
}

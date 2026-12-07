import {
  BrandLikenessOverlayConfig,
  StudioInvocationRecord,
  StudioSessionConfig,
  TailorCalibrationInput,
  TailorStudioGuideConfig,
  ToneTag,
  ZineMetadata,
} from '../types';
import { compileExpandedBrandLikenessDirective } from './tailorExpressiveOntology';

export interface ResolveBrandLikenessInput {
  rawModeActive?: boolean;
  brandLikeness?: boolean;
  brandLikenessOverlay?: BrandLikenessOverlayConfig | null;
  tailorGuide?: TailorStudioGuideConfig | null;
  studioConfig?: StudioSessionConfig | null;
  fallbackIdentity?: TailorCalibrationInput['brandIdentity'] | null;
}

export interface ResolvedBrandLikenessState {
  enabled: boolean;
  overlay: BrandLikenessOverlayConfig | null;
}

function cleanString(value?: string | null): string | undefined {
  const trimmed = String(value || '').trim();
  return trimmed ? trimmed : undefined;
}

/**
 * Resolves the authoritative Brand Likeness overlay configuration from Studio controls,
 * Tailor guide config, or compiled StudioSessionConfig. Raw Mode always disables Brand Likeness.
 */
export function resolveBrandLikenessOverlay(
  input: ResolveBrandLikenessInput = {}
): ResolvedBrandLikenessState {
  const rawMode = Boolean(
    input.rawModeActive || input.studioConfig?.studio?.governance?.rawMode
  );
  if (rawMode) {
    return { enabled: false, overlay: null };
  }

  const explicitFlag =
    typeof input.brandLikeness === 'boolean'
      ? input.brandLikeness
      : typeof input.brandLikenessOverlay?.enabled === 'boolean'
      ? input.brandLikenessOverlay.enabled
      : typeof input.tailorGuide?.applyBrandLikeness === 'boolean'
      ? input.tailorGuide.applyBrandLikeness
      : typeof input.studioConfig?.studio?.intelligence?.brandLikeness === 'boolean'
      ? input.studioConfig.studio.intelligence.brandLikeness
      : false;

  if (!explicitFlag) {
    return { enabled: false, overlay: null };
  }

  const guideBrand = input.tailorGuide?.calibration?.brandIdentity;
  const fallback = input.fallbackIdentity;
  const explicitOverlay = input.brandLikenessOverlay;

  const brandName =
    cleanString(explicitOverlay?.brandName) ||
    cleanString(guideBrand?.brandName) ||
    cleanString(fallback?.brandName) ||
    cleanString(input.studioConfig?.studio?.intelligence?.brandHouseName) ||
    'House Identity';

  const applyBrandKitAssets =
    typeof explicitOverlay?.applyBrandKitAssets === 'boolean'
      ? explicitOverlay.applyBrandKitAssets
      : typeof input.tailorGuide?.applyBrandKitAssets === 'boolean'
      ? input.tailorGuide.applyBrandKitAssets
      : typeof guideBrand?.applyBrandKitAssets === 'boolean'
      ? guideBrand.applyBrandKitAssets
      : typeof fallback?.applyBrandKitAssets === 'boolean'
      ? fallback.applyBrandKitAssets
      : true;

  const chromaticThemeRef =
    explicitOverlay?.chromaticThemeRef ||
    guideBrand?.chromaticThemeRef ||
    fallback?.chromaticThemeRef;

  const resolvedChromaticTheme =
    explicitOverlay?.resolvedChromaticTheme ||
    input.tailorGuide?.resolvedBrandChromaticTheme ||
    null;

  const likenessConditioning =
    explicitOverlay?.likenessConditioning ||
    guideBrand?.likenessConditioning ||
    fallback?.likenessConditioning;

  const overlay: BrandLikenessOverlayConfig = {
    enabled: true,
    brandName,
    brandThesis:
      cleanString(explicitOverlay?.brandThesis) ||
      cleanString(guideBrand?.brandThesis) ||
      cleanString(fallback?.brandThesis),
    typographySystem:
      cleanString(explicitOverlay?.typographySystem) ||
      cleanString(guideBrand?.typographySystem) ||
      cleanString(fallback?.typographySystem),
    primarySwatch:
      cleanString(explicitOverlay?.primarySwatch) ||
      cleanString(guideBrand?.primarySwatch) ||
      cleanString(fallback?.primarySwatch),
    accentSwatch:
      cleanString(explicitOverlay?.accentSwatch) ||
      cleanString(guideBrand?.accentSwatch) ||
      cleanString(fallback?.accentSwatch),
    houseRules:
      cleanString(explicitOverlay?.houseRules) ||
      cleanString(guideBrand?.houseRules) ||
      cleanString(fallback?.houseRules),
    applyBrandKitAssets,
    ...(chromaticThemeRef ? { chromaticThemeRef } : {}),
    ...(resolvedChromaticTheme ? { resolvedChromaticTheme } : {}),
    ...(likenessConditioning ? { likenessConditioning } : {}),
  };

  return { enabled: true, overlay };
}

/**
 * Compiles a Gemini-ready style-adherence directive for Brand Likeness when active.
 * Explicitly separates Brand Kit assets (applyBrandKitAssets) from Brand Likeness expressive conditioning.
 * Returns an empty string when Brand Likeness is OFF so personal taste remains unpolluted.
 */
export function buildBrandLikenessDirective(
  overlay?: BrandLikenessOverlayConfig | null
): string {
  if (!overlay || !overlay.enabled) return '';
  return compileExpandedBrandLikenessDirective(overlay);
}

/**
 * Synchronizes Brand Likeness state into a normalized StudioInvocationRecord for `lastStudioInvocation`
 * so initial generation, retry, regenerate, and fallback drafts share identical configuration.
 */
export function createStudioInvocationRecord<TMedia = any>(params: {
  text: string;
  mediaFiles: TMedia[];
  tone: ToneTag;
  options?: Record<string, any>;
  fallbackUseSearch?: boolean;
}): StudioInvocationRecord<TMedia> {
  const rawOptions = params.options || {};
  const resolvedBrand = resolveBrandLikenessOverlay({
    rawModeActive: Boolean(rawOptions.rawModeActive),
    brandLikeness:
      typeof rawOptions.brandLikeness === 'boolean' ? rawOptions.brandLikeness : undefined,
    brandLikenessOverlay: rawOptions.brandLikenessOverlay ?? null,
    tailorGuide: rawOptions.tailorGuide ?? null,
    studioConfig: rawOptions.studioConfig ?? null,
  });

  const normalizedTailorGuide = rawOptions.tailorGuide
    ? {
        ...rawOptions.tailorGuide,
        applyBrandLikeness: resolvedBrand.enabled,
      }
    : rawOptions.tailorGuide;

  const normalizedStudioConfig: StudioSessionConfig | undefined = rawOptions.studioConfig
    ? {
        ...rawOptions.studioConfig,
        studio: {
          ...rawOptions.studioConfig.studio,
          intelligence: {
            ...rawOptions.studioConfig.studio.intelligence,
            brandLikeness: resolvedBrand.enabled,
            ...(resolvedBrand.enabled && resolvedBrand.overlay?.brandName
              ? { brandHouseName: resolvedBrand.overlay.brandName }
              : {}),
          },
        },
      }
    : undefined;

  const normalizedProvenance = rawOptions.sessionProvenance
    ? {
        ...rawOptions.sessionProvenance,
        brandLikenessApplied: resolvedBrand.enabled,
        brandHouseName: resolvedBrand.enabled
          ? resolvedBrand.overlay?.brandName || null
          : null,
      }
    : rawOptions.sessionProvenance;

  const normalizedOptions = {
    ...rawOptions,
    useSearch:
      rawOptions.useSearch !== undefined
        ? rawOptions.useSearch
        : Boolean(params.fallbackUseSearch),
    brandLikeness: resolvedBrand.enabled,
    brandLikenessOverlay: resolvedBrand.overlay,
    ...(normalizedTailorGuide !== undefined ? { tailorGuide: normalizedTailorGuide } : {}),
    ...(normalizedStudioConfig !== undefined ? { studioConfig: normalizedStudioConfig } : {}),
    ...(normalizedProvenance !== undefined
      ? { sessionProvenance: normalizedProvenance }
      : {}),
  };

  return {
    text: params.text,
    mediaFiles: params.mediaFiles,
    tone: params.tone,
    brandLikeness: resolvedBrand.enabled,
    brandLikenessOverlay: resolvedBrand.overlay,
    options: normalizedOptions,
  };
}

/**
 * Reconciles regeneration options and updates `StudioInvocationRecord` consistently
 * from `lastStudioInvocation` and the active `ZineMetadata`.
 */
export function buildRegenerateInvocationRecord<TMedia = any>(params: {
  baseInvocation: StudioInvocationRecord<TMedia> | null;
  currentZine: ZineMetadata;
  entropySeed?: number;
}): StudioInvocationRecord<TMedia> {
  const { baseInvocation, currentZine } = params;
  const promptText =
    baseInvocation?.text || currentZine.content.seedPrompt || currentZine.title;
  const files = baseInvocation?.mediaFiles || [];
  const tone = baseInvocation?.tone || currentZine.tone;
  const studioCfg = currentZine.content.studioConfig || baseInvocation?.options?.studioConfig;

  const resolvedBrand = resolveBrandLikenessOverlay({
    rawModeActive: Boolean(
      studioCfg?.studio?.governance?.rawMode ?? baseInvocation?.options?.rawModeActive
    ),
    brandLikeness:
      typeof studioCfg?.studio?.intelligence?.brandLikeness === 'boolean'
        ? studioCfg.studio.intelligence.brandLikeness
        : typeof baseInvocation?.brandLikeness === 'boolean'
        ? baseInvocation.brandLikeness
        : undefined,
    brandLikenessOverlay:
      baseInvocation?.brandLikenessOverlay ??
      baseInvocation?.options?.brandLikenessOverlay ??
      null,
    tailorGuide: baseInvocation?.options?.tailorGuide ?? null,
    studioConfig: studioCfg ?? null,
  });

  const mergedOptions = {
    ...(baseInvocation?.options || {}),
    studioConfig: studioCfg,
    sessionProvenance:
      currentZine.content.sessionProvenance || baseInvocation?.options?.sessionProvenance,
    outputType:
      studioCfg?.studio?.generation?.outputType || baseInvocation?.options?.outputType,
    useSearch:
      studioCfg?.studio?.grounding?.enabled ?? baseInvocation?.options?.useSearch ?? false,
    deepThinking:
      studioCfg?.studio?.mode === 'deep'
        ? true
        : baseInvocation?.options?.deepThinking ?? false,
    liteMode:
      studioCfg?.studio?.mode === 'lite'
        ? true
        : baseInvocation?.options?.liteMode ?? false,
    brandLikeness: resolvedBrand.enabled,
    brandLikenessOverlay: resolvedBrand.overlay,
    entropySeed: params.entropySeed ?? Date.now(),
  };

  return createStudioInvocationRecord({
    text: promptText,
    mediaFiles: files,
    tone,
    options: mergedOptions,
  });
}

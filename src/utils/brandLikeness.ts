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

function normalizePromptForComparison(raw?: string | null): string {
  return String(raw || '')
    .replace(/\[EDITORIAL CONTEXT BUNDLE[\s\S]*$/i, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function isRealAttachedAssetUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('data:image/svg+xml')) return false;
  if (/placeholder|default-cover/i.test(trimmed)) return false;
  return true;
}

function reconstructMediaFromZine<TMedia = any>(currentZine: ZineMetadata): TMedia[] {
  const rebuilt: any[] = [];
  const seenUrls = new Set<string>();
  const pushMedia = (entry: any) => {
    const url = typeof entry?.url === 'string' ? entry.url.trim() : '';
    if (!isRealAttachedAssetUrl(url) || seenUrls.has(url)) return;
    seenUrls.add(url);
    rebuilt.push(entry);
  };

  const accessions = currentZine.content?.editorialDocument?.accessions || [];
  for (const acc of accessions) {
    if (acc?.mediaUrl && isRealAttachedAssetUrl(acc.mediaUrl)) {
      pushMedia({
        type: acc.mediaType || 'image',
        url: acc.mediaUrl,
        data: acc.mediaData || acc.mediaUrl,
        mimeType: acc.mimeType || 'image/jpeg',
        name: acc.title || acc.accessionCode || 'Accession',
        isFacade: acc.role === 'cover_candidate' || acc.targetSection === 'cover',
        accessionId: acc.id,
        accessionCode: acc.accessionCode,
        targetSection: acc.targetSection,
        targetPlateNumber: acc.targetPlateNumber,
        permissions: acc.permissions,
      });
    }
  }

  const coverUrl = currentZine.coverImageUrl || currentZine.content?.coverMediaUrl;
  if (isRealAttachedAssetUrl(coverUrl)) {
    pushMedia({
      type: 'image',
      url: coverUrl,
      data: coverUrl,
      mimeType: 'image/jpeg',
      name: `${currentZine.title || 'Cover'} Facade`,
      isFacade: true,
      targetSection: 'cover',
      permissions: { analyze: true, publish: true, transform: false },
    });
  }

  const pages = Array.isArray(currentZine.content?.pages) ? currentZine.content.pages : [];
  pages.forEach((p: any, idx: number) => {
    const pageUrl = p?.originalMediaUrl || p?.imageUrl;
    if (isRealAttachedAssetUrl(pageUrl)) {
      pushMedia({
        type: 'image',
        url: pageUrl,
        data: pageUrl,
        mimeType: 'image/jpeg',
        name: p?.headline || `Plate ${idx + 1}`,
        targetSection: 'act',
        targetPlateNumber: idx + 1,
        permissions: { analyze: true, publish: true, transform: false },
      });
    }
  });

  return rebuilt as TMedia[];
}

/**
 * Reconciles regeneration options and updates `StudioInvocationRecord` consistently
 * from the active `ZineMetadata` (only merging `baseInvocation` when it belongs to
 * the exact same zine, preventing unrelated recent Studio flows from hijacking regeneration).
 */
export function buildRegenerateInvocationRecord<TMedia = any>(params: {
  baseInvocation: StudioInvocationRecord<TMedia> | null;
  currentZine: ZineMetadata;
  entropySeed?: number;
}): StudioInvocationRecord<TMedia> {
  const { baseInvocation, currentZine } = params;
  const currentSeed = String(currentZine.content?.seedPrompt || '').trim();
  const currentTitle = String(currentZine.title || currentZine.content?.title || '').trim();
  const currentMirror = String(currentZine.content?.oracular_mirror || '').trim();

  // Determine whether `baseInvocation` actually belongs to `currentZine`
  const matchesById =
    Boolean(baseInvocation?.sourceZineId) &&
    baseInvocation?.sourceZineId === currentZine.id;
  const basePromptNorm = normalizePromptForComparison(baseInvocation?.text);
  const currentSeedNorm = normalizePromptForComparison(currentSeed || currentTitle);
  const matchesByPrompt =
    !baseInvocation?.sourceZineId &&
    Boolean(basePromptNorm) &&
    Boolean(currentSeedNorm) &&
    (basePromptNorm === currentSeedNorm ||
      basePromptNorm.startsWith(currentSeedNorm.slice(0, 64)) ||
      currentSeedNorm.startsWith(basePromptNorm.slice(0, 64)));
  const isMatchingBase = Boolean(baseInvocation && (matchesById || matchesByPrompt));

  const promptText =
    currentSeed ||
    (isMatchingBase ? baseInvocation?.text : '') ||
    (currentTitle && currentMirror ? `${currentTitle} — ${currentMirror}` : currentTitle) ||
    'Editorial Study';

  const zineReconstructedMedia = reconstructMediaFromZine<TMedia>(currentZine);
  const files: TMedia[] =
    isMatchingBase && Array.isArray(baseInvocation?.mediaFiles) && baseInvocation.mediaFiles.length > 0
      ? baseInvocation.mediaFiles
      : zineReconstructedMedia;

  const tone = currentZine.tone || (isMatchingBase ? baseInvocation?.tone : undefined) || 'Chic';
  const studioCfg =
    currentZine.content?.studioConfig ||
    (isMatchingBase ? baseInvocation?.options?.studioConfig : undefined);

  const matchingOptions = isMatchingBase ? baseInvocation?.options || {} : {};
  const zineEditorialDoc = currentZine.content?.editorialDocument;
  const zineCoverUrl =
    currentZine.coverImageUrl || currentZine.content?.coverMediaUrl || undefined;

  const resolvedBrand = resolveBrandLikenessOverlay({
    rawModeActive: Boolean(
      studioCfg?.studio?.governance?.rawMode ?? matchingOptions?.rawModeActive
    ),
    brandLikeness:
      typeof studioCfg?.studio?.intelligence?.brandLikeness === 'boolean'
        ? studioCfg.studio.intelligence.brandLikeness
        : isMatchingBase && typeof baseInvocation?.brandLikeness === 'boolean'
        ? baseInvocation.brandLikeness
        : undefined,
    brandLikenessOverlay: isMatchingBase
      ? baseInvocation?.brandLikenessOverlay ??
        matchingOptions?.brandLikenessOverlay ??
        null
      : null,
    tailorGuide: isMatchingBase ? matchingOptions?.tailorGuide ?? null : null,
    studioConfig: studioCfg ?? null,
  });

  const mergedOptions: Record<string, any> = {
    ...matchingOptions,
    studioConfig: studioCfg,
    sessionProvenance:
      currentZine.content?.sessionProvenance || matchingOptions?.sessionProvenance,
    outputType:
      studioCfg?.studio?.generation?.outputType || matchingOptions?.outputType,
    useSearch:
      studioCfg?.studio?.grounding?.enabled ?? matchingOptions?.useSearch ?? false,
    deepThinking:
      studioCfg?.studio?.mode === 'deep'
        ? true
        : typeof currentZine.isDeepThinking === 'boolean'
        ? currentZine.isDeepThinking
        : matchingOptions?.deepThinking ?? false,
    liteMode:
      studioCfg?.studio?.mode === 'lite'
        ? true
        : matchingOptions?.liteMode ?? false,
    creativeDirectionMode:
      currentZine.content?.creativeDirectionMode ||
      studioCfg?.studio?.generation?.creativeMode ||
      matchingOptions?.creativeDirectionMode,
    compositionalIntent:
      currentZine.content?.compositionalIntent ||
      studioCfg?.studio?.generation?.compositionalIntent ||
      matchingOptions?.compositionalIntent,
    gatewayPacket:
      currentZine.content?.gatewayPacket ||
      studioCfg?.studio?.generation?.gatewayPacket ||
      matchingOptions?.gatewayPacket,
    activeTreatment:
      currentZine.content?.activeTreatment || matchingOptions?.activeTreatment,
    treatmentIntensity:
      currentZine.content?.treatmentIntensity ?? matchingOptions?.treatmentIntensity,
    materialReferences:
      currentZine.content?.materialReferences || matchingOptions?.materialReferences,
    concordanceReferences:
      currentZine.content?.concordanceReferences || matchingOptions?.concordanceReferences,
    ...(zineEditorialDoc?.accessions?.length
      ? { accessions: zineEditorialDoc.accessions }
      : {}),
    ...(zineEditorialDoc?.touchpoints?.length
      ? { touchpoints: zineEditorialDoc.touchpoints }
      : {}),
    ...(zineEditorialDoc?.commentary?.length
      ? { commentary: zineEditorialDoc.commentary }
      : {}),
    ...(zineEditorialDoc?.position ? { position: zineEditorialDoc.position } : {}),
    ...(isRealAttachedAssetUrl(zineCoverUrl) ? { facadeUrl: zineCoverUrl } : {}),
    brandLikeness: resolvedBrand.enabled,
    brandLikenessOverlay: resolvedBrand.overlay,
    entropySeed: params.entropySeed ?? Date.now(),
  };

  const record = createStudioInvocationRecord({
    text: promptText,
    mediaFiles: files,
    tone,
    options: mergedOptions,
  });
  return {
    ...record,
    sourceZineId: currentZine.id,
  };
}

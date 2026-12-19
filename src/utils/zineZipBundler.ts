// jszip is loaded dynamically on demand when building a zine zip archive
import type { EditorialEmblemSymbolKey, ZineMetadata } from '../types';
import {
  MIMI_WORDMARK_PATH,
  MIMI_WORDMARK_RATIO,
} from '../components/MimiWordmark';
import {
  buildSanitizedZineJsonManifest,
  buildZineMarkdownExport,
  buildZinePrintHtmlExport,
} from './exportUtils';
import {
  EditorialPresentation,
  resolveEditorialPresentationTokens,
} from './editorialPresentation';

export type BrandAssetResolutionPreset = 2048 | 2400 | 3200;

export interface ZineZipBundleOptions {
  includePlates: boolean;
  includeBrandIdentity: boolean;
  includeHighResBrandPngs: boolean;
  includeEditorialArchive: boolean;
  brandPngWidth: BrandAssetResolutionPreset;
  canonicalUrl?: string;
  presentation?: Partial<EditorialPresentation> | null;
}

export const DEFAULT_ZINE_ZIP_OPTIONS: ZineZipBundleOptions = {
  includePlates: true,
  includeBrandIdentity: true,
  includeHighResBrandPngs: true,
  includeEditorialArchive: true,
  brandPngWidth: 2400,
};

export interface ZineZipPlannedEntry {
  path: string;
  category: 'plates' | 'brand-identity' | 'edition';
  format: 'PNG' | 'JPG' | 'WEBP' | 'SVG' | 'JSON' | 'HTML' | 'MD' | 'CSS' | 'TXT';
  label: string;
  resolution?: string;
  sourceUrl?: string;
}

export interface ResolvedBrandIdentityBundleSpec {
  brandName: string;
  imprintTitle: string;
  brandThesis: string;
  emblemKey: EditorialEmblemSymbolKey;
  emblemTitle: string;
  emblemCode: string;
  primaryHex: string;
  accentHex: string;
  paperHex: string;
  inkHex: string;
  brandAssetUrl?: string;
  typographyLabel: string;
  headingFont: string;
  bodyFont: string;
  opticalScalePct: number;
  bodyRem: number;
  headlineMaxRem: number;
  marginPreset: string;
  inlineMarginPx: number;
  blockMarginPx: number;
  measureCh: number;
  houseRules: string[];
}

export interface ZineZipBundlePlan {
  archiveFileName: string;
  slug: string;
  brand: ResolvedBrandIdentityBundleSpec;
  entries: ZineZipPlannedEntry[];
  plateCount: number;
  platesWithImages: number;
  brandAssetCount: number;
  archiveFileCount: number;
}

export interface ZineZipProgress {
  percent: number;
  stage: string;
  currentFile?: string;
}

export interface ZineZipBuildSummary {
  fileName: string;
  totalFiles: number;
  totalBytes: number;
  includedPlates: number;
  includedBrandAssets: number;
  includedArchiveFiles: number;
  skippedAssets: { path: string; reason: string }[];
  createdAt: string;
}

export interface ZineZipBuildResult {
  fileName: string;
  uint8Array: Uint8Array;
  blob: Blob | null;
  summary: ZineZipBuildSummary;
}

function slugifySegment(raw: string, fallback = 'untitled'): string {
  const cleaned = String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || fallback;
}

function inferImageExtFromUrlOrMime(
  url?: string,
  mimeType?: string
): { ext: 'png' | 'jpg' | 'webp'; format: 'PNG' | 'JPG' | 'WEBP' } {
  const m = String(mimeType || '').toLowerCase();
  if (m.includes('jpeg') || m.includes('jpg')) return { ext: 'jpg', format: 'JPG' };
  if (m.includes('webp')) return { ext: 'webp', format: 'WEBP' };
  if (m.includes('png')) return { ext: 'png', format: 'PNG' };

  const u = String(url || '').toLowerCase();
  if (u.startsWith('data:image/jpeg') || u.startsWith('data:image/jpg') || u.includes('.jpg') || u.includes('.jpeg')) {
    return { ext: 'jpg', format: 'JPG' };
  }
  if (u.startsWith('data:image/webp') || u.includes('.webp')) {
    return { ext: 'webp', format: 'WEBP' };
  }
  return { ext: 'png', format: 'PNG' };
}

function resolveEmblemKey(zine: ZineMetadata): {
  key: EditorialEmblemSymbolKey;
  title: string;
  code: string;
  accentHex: string;
  brandAssetUrl?: string;
} {
  const contentAny = (zine.content || {}) as any;
  const activeTreatment = contentAny.editorialTreatment;
  const treatmentCode = String(activeTreatment?.code || '').toUpperCase();
  const brandAssetUrl =
    contentAny.colophon?.brandAssetUrl ||
    contentAny.editorialEmblem?.brandAssetUrl ||
    undefined;

  if (treatmentCode.includes('01') || treatmentCode.includes('BIOPRAXIS')) {
    return {
      key: 'biopraxis_origin',
      title: activeTreatment?.title || 'Biopraxis Origin',
      code: activeTreatment?.code || 'TRT-01',
      accentHex: '#0D7A53',
      brandAssetUrl,
    };
  }
  if (treatmentCode.includes('02') || treatmentCode.includes('HAUTE')) {
    return {
      key: 'haute_simulation',
      title: activeTreatment?.title || 'Haute Simulation',
      code: activeTreatment?.code || 'TRT-02',
      accentHex: '#141413',
      brandAssetUrl,
    };
  }
  if (treatmentCode.includes('03') || treatmentCode.includes('BIOFRAG')) {
    return {
      key: 'biofragment_merge',
      title: activeTreatment?.title || 'Biofragment Merge',
      code: activeTreatment?.code || 'TRT-03',
      accentHex: '#7A5EA8',
      brandAssetUrl,
    };
  }
  return {
    key: 'house_press_aperture',
    title: activeTreatment?.title || 'Mimi House Press Aperture',
    code: activeTreatment?.code || 'MIMI-PRESS',
    accentHex: '#0D7A53',
    brandAssetUrl,
  };
}

export function resolveBrandIdentityBundleSpec(
  zine: ZineMetadata,
  presentationOverride?: Partial<EditorialPresentation> | null
): ResolvedBrandIdentityBundleSpec {
  const tokens = resolveEditorialPresentationTokens(
    presentationOverride ||
      zine.editorialPresentation ||
      zine.content?.editorialPresentation
  );
  const emblem = resolveEmblemKey(zine);
  const contentAny = (zine.content || {}) as any;
  const brandSpace = contentAny.brandSpace || contentAny.brandLikeness;
  const blueprintAny = (zine.content?.editorialBlueprint || {}) as any;
  const palette: string[] = Array.isArray(blueprintAny.colorPalette)
    ? blueprintAny.colorPalette
    : [];

  const primaryHex =
    brandSpace?.primarySwatch ||
    palette[0] ||
    '#141413';
  const accentHex =
    brandSpace?.accentSwatch ||
    palette[1] ||
    emblem.accentHex ||
    '#0D7A53';

  return {
    brandName: brandSpace?.brandName || contentAny.colophon?.imprint || 'Mimi::you',
    imprintTitle: zine.title || 'Untitled Monograph',
    brandThesis:
      brandSpace?.brandThesis ||
      blueprintAny.aestheticDirection ||
      'Archival museum-grade monograph issued under Mimi::you editorial calibration.',
    emblemKey: emblem.key,
    emblemTitle: emblem.title,
    emblemCode: emblem.code,
    primaryHex,
    accentHex,
    paperHex: '#FAF8F5',
    inkHex: '#141413',
    brandAssetUrl: emblem.brandAssetUrl,
    typographyLabel: tokens.fonts.label,
    headingFont: tokens.fonts.heading,
    bodyFont: tokens.fonts.body,
    opticalScalePct: tokens.optical.scalePct,
    bodyRem: tokens.optical.bodyRem,
    headlineMaxRem: tokens.optical.headlineMaxRem,
    marginPreset: tokens.margins.preset,
    inlineMarginPx: tokens.margins.inlinePx,
    blockMarginPx: tokens.margins.blockPx,
    measureCh: tokens.margins.measureCh,
    houseRules: Array.isArray(brandSpace?.houseRules) && brandSpace.houseRules.length > 0
      ? brandSpace.houseRules
      : [
          'Preserve crisp 1:1.60 wordmark aspect ratio with generous porcelain clearspace.',
          'Set display titles in italic editorial serif with tightened optical tracking.',
          'Maintain hairline archival dividers and tabular numerals for accession codes.',
        ],
  };
}

/**
 * Builds standalone vector SVG for the official Mimi::you wordmark.
 */
export function buildWordmarkVectorSvg(options?: {
  fill?: string;
  widthPx?: number;
  backgroundHex?: string | null;
  paddingRatio?: number;
}): string {
  const fill = options?.fill || '#0E0D0D';
  const widthPx = options?.widthPx || 1200;
  const paddingRatio = options?.paddingRatio ?? 0.1;
  const vbW = 114;
  const vbH = 71.38;
  const padX = vbW * paddingRatio;
  const padY = vbH * paddingRatio;
  const totalW = vbW + padX * 2;
  const totalH = vbH + padY * 2;
  const heightPx = Math.round(widthPx * (totalH / totalW));
  const bgRect = options?.backgroundHex
    ? `<rect x="0" y="0" width="${totalW.toFixed(2)}" height="${totalH.toFixed(2)}" fill="${options.backgroundHex}"/>`
    : '';

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW.toFixed(2)} ${totalH.toFixed(2)}" width="${widthPx}" height="${heightPx}" role="img" aria-label="Mimi::you Official Wordmark">`,
    '  <title>Mimi::you Official Wordmark</title>',
    bgRect ? `  ${bgRect}` : '',
    `  <g transform="translate(${padX.toFixed(2)}, ${padY.toFixed(2)})">`,
    `    <path fill="${fill}" d="${MIMI_WORDMARK_PATH}"/>`,
    '  </g>',
    '</svg>',
  ]
    .filter(Boolean)
    .join('\n');
}

/**
 * Builds standalone vector SVG matching the exact geometric emblem marks in TreatmentEmblemSystem.tsx.
 */
export function buildHouseEmblemVectorSvg(
  symbolKey: EditorialEmblemSymbolKey,
  options?: {
    accentHex?: string;
    strokeHex?: string;
    sizePx?: number;
    backgroundHex?: string | null;
  }
): string {
  const strokeInk = options?.strokeHex || '#141413';
  const accent = options?.accentHex || '#0D7A53';
  const sizePx = options?.sizePx || 1024;
  const bgRect = options?.backgroundHex
    ? `  <rect x="0" y="0" width="40" height="40" fill="${options.backgroundHex}"/>`
    : '';

  let inner = '';
  if (symbolKey === 'biopraxis_origin') {
    inner = [
      `  <circle cx="20" cy="20" r="17" stroke="${strokeInk}" stroke-width="1.25"/>`,
      `  <circle cx="20" cy="20" r="10.5" stroke="${strokeInk}" stroke-width="1" stroke-dasharray="2 2"/>`,
      `  <line x1="20" y1="3" x2="20" y2="37" stroke="${strokeInk}" stroke-width="1"/>`,
      `  <line x1="6" y1="20" x2="11" y2="20" stroke="${strokeInk}" stroke-width="1.2"/>`,
      `  <line x1="29" y1="20" x2="34" y2="20" stroke="${strokeInk}" stroke-width="1.2"/>`,
      `  <circle cx="20" cy="20" r="3" fill="${accent}"/>`,
    ].join('\n');
  } else if (symbolKey === 'haute_simulation') {
    inner = [
      `  <rect x="7" y="7" width="26" height="26" stroke="${strokeInk}" stroke-width="1.15" transform="rotate(45 20 20)"/>`,
      `  <polygon points="20,9 31,20 20,31 9,20" stroke="${strokeInk}" stroke-width="1" fill="none"/>`,
      `  <line x1="4" y1="20" x2="36" y2="20" stroke="${strokeInk}" stroke-width="1"/>`,
      `  <circle cx="20" cy="20" r="2.6" fill="${strokeInk}"/>`,
      `  <circle cx="20" cy="9" r="1.4" fill="${strokeInk}"/>`,
      `  <circle cx="20" cy="31" r="1.4" fill="${strokeInk}"/>`,
    ].join('\n');
  } else if (symbolKey === 'biofragment_merge') {
    inner = [
      `  <rect x="4" y="4" width="32" height="32" stroke="${strokeInk}" stroke-width="1.25"/>`,
      `  <rect x="10.5" y="10.5" width="19" height="19" stroke="${strokeInk}" stroke-width="1"/>`,
      `  <line x1="6" y1="34" x2="34" y2="6" stroke="${strokeInk}" stroke-width="1"/>`,
      `  <rect x="16.5" y="16.5" width="7" height="7" fill="${accent}" stroke="${strokeInk}" stroke-width="1"/>`,
    ].join('\n');
  } else {
    inner = [
      `  <polygon points="13,4 27,4 36,13 36,27 27,36 13,36 4,27 4,13" stroke="${strokeInk}" stroke-width="1.25"/>`,
      `  <circle cx="20" cy="20" r="9" stroke="${strokeInk}" stroke-width="1"/>`,
      `  <line x1="20" y1="7" x2="20" y2="12" stroke="${strokeInk}" stroke-width="1.2"/>`,
      `  <line x1="20" y1="28" x2="20" y2="33" stroke="${strokeInk}" stroke-width="1.2"/>`,
      `  <line x1="7" y1="20" x2="12" y2="20" stroke="${strokeInk}" stroke-width="1.2"/>`,
      `  <line x1="28" y1="20" x2="33" y2="20" stroke="${strokeInk}" stroke-width="1.2"/>`,
      `  <circle cx="20" cy="20" r="2.5" fill="${accent}"/>`,
    ].join('\n');
  }

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="${sizePx}" height="${sizePx}" fill="none" role="img" aria-label="House Emblem ${symbolKey}">`,
    `  <title>${symbolKey}</title>`,
    bgRect,
    inner,
    '</svg>',
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildBrandIdentityTokensCss(spec: ResolvedBrandIdentityBundleSpec): string {
  return [
    `/* Brand Identity & Optical Typography Tokens — ${spec.brandName} */`,
    `/* Edition: ${spec.imprintTitle} */`,
    ':root {',
    `  --brand-primary: ${spec.primaryHex};`,
    `  --brand-accent: ${spec.accentHex};`,
    `  --brand-paper: ${spec.paperHex};`,
    `  --brand-ink: ${spec.inkHex};`,
    `  --brand-font-heading: ${spec.headingFont};`,
    `  --brand-font-body: ${spec.bodyFont};`,
    `  --editorial-optical-scale: ${(spec.opticalScalePct / 100).toFixed(2)};`,
    `  --editorial-body-size: ${spec.bodyRem}rem;`,
    `  --editorial-headline-max: ${spec.headlineMaxRem}rem;`,
    `  --editorial-margin-inline: ${spec.inlineMarginPx}px;`,
    `  --editorial-margin-block: ${spec.blockMarginPx}px;`,
    `  --editorial-prose-measure: ${spec.measureCh}ch;`,
    '}',
    '',
  ].join('\n');
}

export function buildColophonReadmeText(
  zine: ZineMetadata,
  plan: ZineZipBundlePlan
): string {
  const lines = [
    '====================================================================',
    `  ${plan.brand.brandName.toUpperCase()} — ARCHIVAL ZINE & BRAND IDENTITY BUNDLE`,
    '====================================================================',
    '',
    `Edition Title      : ${zine.title}`,
    `Author / Handle    : @${zine.userHandle || 'subject_01'}`,
    `Edition Slug       : ${plan.slug}`,
    `Revision           : v${zine.revisionNumber || 1}`,
    `Bundled At (UTC)   : ${new Date().toISOString()}`,
    '',
    '--- OPTICAL TYPOGRAPHY & MARGIN SPECIFICATION ----------------------',
    `Typography System  : ${plan.brand.typographyLabel}`,
    `Optical Scale      : ${plan.brand.opticalScalePct}% (Body ${plan.brand.bodyRem}rem · Display max ${plan.brand.headlineMaxRem}rem)`,
    `Margin Preset      : ${plan.brand.marginPreset}`,
    `Plate Inset Margin : ${plan.brand.inlineMarginPx}px horizontal × ${plan.brand.blockMarginPx}px vertical`,
    `Prose Line Measure : ${plan.brand.measureCh}ch`,
    '',
    '--- BRAND IDENTITY SYSTEM ------------------------------------------',
    `Active Emblem      : ${plan.brand.emblemTitle} (${plan.brand.emblemCode})`,
    `Primary Ink Swatch : ${plan.brand.primaryHex}`,
    `Accent Swatch      : ${plan.brand.accentHex}`,
    `Porcelain Paper    : ${plan.brand.paperHex}`,
    `Wordmark Ratio     : ${MIMI_WORDMARK_RATIO.toFixed(4)} (114.00 : 71.38)`,
    '',
    'House Rules:',
    ...plan.brand.houseRules.map((rule, i) => `  ${i + 1}. ${rule}`),
    '',
    '--- ARCHIVE CONTENTS -----------------------------------------------',
    ...plan.entries.map(
      (entry) =>
        `  [${entry.format.padEnd(4, ' ')}] ${entry.path}${entry.resolution ? ` (${entry.resolution})` : ''}`
    ),
    '',
    'Issued by Mimi::you Editorial Monograph Engine.',
    '',
  ];
  return lines.join('\n');
}

/**
 * Deterministically plans every file that will be packaged in the ZIP archive.
 * Used both for the live manifest preview inside ZineBundleExportModal and during bundling.
 */
export function planZineArchiveBundle(
  zine: ZineMetadata,
  partialOptions?: Partial<ZineZipBundleOptions>
): ZineZipBundlePlan {
  const options: ZineZipBundleOptions = {
    ...DEFAULT_ZINE_ZIP_OPTIONS,
    ...(partialOptions || {}),
  };

  const slug = slugifySegment(zine.slug || zine.title || zine.id || 'edition', 'mimi-edition');
  const brand = resolveBrandIdentityBundleSpec(zine, options.presentation);
  const entries: ZineZipPlannedEntry[] = [];

  const pages = zine.content?.pages || [];
  let platesWithImages = 0;

  if (options.includePlates) {
    const coverUrl = zine.coverImageUrl || zine.content?.coverMediaUrl;
    if (coverUrl) {
      const { ext, format } = inferImageExtFromUrlOrMime(coverUrl);
      platesWithImages += 1;
      entries.push({
        path: `plates/00-cover.${ext}`,
        category: 'plates',
        format,
        label: 'Cover Plate (High-Res Original)',
        sourceUrl: coverUrl,
      });
    }

    pages.forEach((page, idx) => {
      const plateNo = String(idx + 1).padStart(2, '0');
      const plateSlug = slugifySegment(page.headline || `plate-${plateNo}`, `plate-${plateNo}`);
      const imgUrl = page.originalMediaUrl;
      if (imgUrl) {
        const { ext, format } = inferImageExtFromUrlOrMime(imgUrl);
        platesWithImages += 1;
        entries.push({
          path: `plates/${plateNo}-${plateSlug}.${ext}`,
          category: 'plates',
          format,
          label: `Plate ${plateNo} · ${page.headline || 'Untitled Spread'}`,
          sourceUrl: imgUrl,
        });
      }
    });

    entries.push({
      path: 'plates/plates-index.json',
      category: 'plates',
      format: 'JSON',
      label: 'Plates Index & Curatorial Captions',
    });
  }

  if (options.includeBrandIdentity) {
    const pngW = options.brandPngWidth;
    const wordmarkH = Math.round(pngW / MIMI_WORDMARK_RATIO);
    const specCardH = Math.round(pngW * (2 / 3));

    entries.push(
      {
        path: 'brand-identity/mimi-wordmark-ink.svg',
        category: 'brand-identity',
        format: 'SVG',
        label: 'Official Wordmark — Ink Vector',
        resolution: 'Infinite Vector',
      },
      {
        path: 'brand-identity/mimi-wordmark-white.svg',
        category: 'brand-identity',
        format: 'SVG',
        label: 'Official Wordmark — Reversed White Vector',
        resolution: 'Infinite Vector',
      },
      {
        path: `brand-identity/house-emblem-${brand.emblemKey}.svg`,
        category: 'brand-identity',
        format: 'SVG',
        label: `House Emblem (${brand.emblemTitle}) — Vector`,
        resolution: 'Infinite Vector',
      }
    );

    if (options.includeHighResBrandPngs) {
      entries.push(
        {
          path: `brand-identity/mimi-wordmark-ink-${pngW}w.png`,
          category: 'brand-identity',
          format: 'PNG',
          label: 'Official Wordmark — Ink High-Res PNG',
          resolution: `${pngW}×${wordmarkH}px`,
        },
        {
          path: `brand-identity/mimi-wordmark-white-${pngW}w.png`,
          category: 'brand-identity',
          format: 'PNG',
          label: 'Official Wordmark — White High-Res PNG',
          resolution: `${pngW}×${wordmarkH}px`,
        },
        {
          path: `brand-identity/house-emblem-${brand.emblemKey}-${pngW}px.png`,
          category: 'brand-identity',
          format: 'PNG',
          label: `House Emblem (${brand.emblemTitle}) — High-Res PNG`,
          resolution: `${pngW}×${pngW}px`,
        },
        {
          path: `brand-identity/brand-specimen-card-${pngW}x${specCardH}.png`,
          category: 'brand-identity',
          format: 'PNG',
          label: 'Brand Identity & Optical Typography Specimen Sheet',
          resolution: `${pngW}×${specCardH}px`,
        }
      );
    }

    if (brand.brandAssetUrl) {
      const { ext, format } = inferImageExtFromUrlOrMime(brand.brandAssetUrl);
      entries.push({
        path: `brand-identity/partner-brand-mark.${ext}`,
        category: 'brand-identity',
        format,
        label: 'Authorized Partner Brand Mark',
        sourceUrl: brand.brandAssetUrl,
      });
    }

    entries.push(
      {
        path: 'brand-identity/brand-identity.json',
        category: 'brand-identity',
        format: 'JSON',
        label: 'Brand Palette, Optical Scale & House Rules JSON',
      },
      {
        path: 'brand-identity/brand-tokens.css',
        category: 'brand-identity',
        format: 'CSS',
        label: 'Brand & Editorial Typography CSS Custom Properties',
      }
    );
  }

  if (options.includeEditorialArchive) {
    entries.push(
      {
        path: 'edition/edition.mimi.json',
        category: 'edition',
        format: 'JSON',
        label: 'Sanitized Edition Manifest (.mimi.json)',
      },
      {
        path: 'edition/transcript.md',
        category: 'edition',
        format: 'MD',
        label: 'Editorial Markdown Transcript',
      },
      {
        path: 'edition/monograph-a4.html',
        category: 'edition',
        format: 'HTML',
        label: 'Standalone Printable A4 Monograph HTML',
      }
    );
  }

  entries.unshift({
    path: '00-COLOPHON-README.txt',
    category: 'edition',
    format: 'TXT',
    label: 'Archival Bundle Dossier & Colophon',
  });

  return {
    archiveFileName: `${slug}-archival-bundle.zip`,
    slug,
    brand,
    entries,
    plateCount: pages.length,
    platesWithImages,
    brandAssetCount: entries.filter((e) => e.category === 'brand-identity').length,
    archiveFileCount: entries.filter((e) => e.category === 'edition').length,
  };
}

function decodeDataUrlToBytes(dataUrl: string): { bytes: Uint8Array; mimeType: string } | null {
  const match = /^data:([^;,]+)?(;base64)?,(.*)$/i.exec(dataUrl);
  if (!match) return null;
  const mimeType = match[1] || 'application/octet-stream';
  const isBase64 = Boolean(match[2]);
  const payload = match[3] || '';

  if (isBase64) {
    if (typeof atob === 'function') {
      const binary = atob(payload);
      const out = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        out[i] = binary.charCodeAt(i);
      }
      return { bytes: out, mimeType };
    }
    if (typeof Buffer !== 'undefined') {
      return { bytes: new Uint8Array(Buffer.from(payload, 'base64')), mimeType };
    }
    return null;
  }

  const decoded = decodeURIComponent(payload);
  return { bytes: new TextEncoder().encode(decoded), mimeType };
}

async function fetchMediaBytes(
  sourceUrl: string
): Promise<{ bytes: Uint8Array; mimeType: string } | null> {
  if (!sourceUrl) return null;
  if (sourceUrl.startsWith('data:')) {
    return decodeDataUrlToBytes(sourceUrl);
  }
  if (typeof fetch !== 'function') return null;

  try {
    const controller =
      typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller
      ? setTimeout(() => controller.abort(), 12000)
      : null;
    const response = await fetch(sourceUrl, {
      mode: 'cors',
      signal: controller?.signal,
    });
    if (timer) clearTimeout(timer);
    if (!response.ok) return null;
    const mimeType = response.headers.get('content-type') || 'image/png';
    const buf = await response.arrayBuffer();
    return { bytes: new Uint8Array(buf), mimeType };
  } catch {
    return null;
  }
}

/**
 * Rasterizes an inline SVG string into a crisp high-resolution PNG Uint8Array via browser canvas.
 * Safely returns null in headless Node environments.
 */
export async function rasterizeSvgToHighResPng(
  svgXml: string,
  width: number,
  height: number,
  backgroundHex?: string | null
): Promise<Uint8Array | null> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return null;
  }

  return new Promise((resolve) => {
    try {
      const svgBlob = new Blob([svgXml], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(svgBlob);
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            URL.revokeObjectURL(url);
            resolve(null);
            return;
          }
          if (backgroundHex) {
            ctx.fillStyle = backgroundHex;
            ctx.fillRect(0, 0, width, height);
          }
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, width, height);
          canvas.toBlob(
            async (blob) => {
              URL.revokeObjectURL(url);
              if (!blob) {
                resolve(null);
                return;
              }
              const arr = new Uint8Array(await blob.arrayBuffer());
              resolve(arr);
            },
            'image/png',
            1.0
          );
        } catch {
          URL.revokeObjectURL(url);
          resolve(null);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
    } catch {
      resolve(null);
    }
  });
}

/**
 * Renders a high-resolution museum-editorial Brand Identity Specimen Sheet PNG
 * showing the official wordmark, active house emblem, color palette swatches,
 * optical typography scaling readout, and custom plate margin architecture.
 */
export async function renderBrandSpecimenSheetPng(
  spec: ResolvedBrandIdentityBundleSpec,
  width: BrandAssetResolutionPreset = 2400
): Promise<Uint8Array | null> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return null;
  }

  const height = Math.round(width * (2 / 3));
  const scale = width / 2400;

  try {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // Porcelain background + outer museum hairline frame
    ctx.fillStyle = spec.paperHex || '#FAF8F5';
    ctx.fillRect(0, 0, width, height);

    const frameInset = Math.round(72 * scale);
    ctx.strokeStyle = '#D8D3CA';
    ctx.lineWidth = Math.max(1, Math.round(2 * scale));
    ctx.strokeRect(frameInset, frameInset, width - frameInset * 2, height - frameInset * 2);

    // Header metadata strip
    const innerX = Math.round(136 * scale);
    const innerW = width - innerX * 2;
    ctx.fillStyle = '#6E6A63';
    ctx.font = `600 ${Math.round(22 * scale)}px "JetBrains Mono", monospace`;
    ctx.fillText(
      `ARCHIVAL BRAND IDENTITY SPECIMEN  ·  ${spec.emblemCode}  ·  ${width}×${height}PX`,
      innerX,
      Math.round(156 * scale)
    );

    // Hairline divider
    ctx.beginPath();
    ctx.moveTo(innerX, Math.round(186 * scale));
    ctx.lineTo(innerX + innerW, Math.round(186 * scale));
    ctx.strokeStyle = '#141413';
    ctx.lineWidth = Math.max(1, Math.round(1.5 * scale));
    ctx.stroke();

    // Load wordmark & emblem SVGs to paint onto the specimen card
    const loadSvgImg = (svgStr: string): Promise<HTMLImageElement | null> =>
      new Promise((res) => {
        const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const im = new Image();
        im.onload = () => {
          URL.revokeObjectURL(url);
          res(im);
        };
        im.onerror = () => {
          URL.revokeObjectURL(url);
          res(null);
        };
        im.src = url;
      });

    const wordmarkSvg = buildWordmarkVectorSvg({ fill: spec.inkHex, widthPx: 900, paddingRatio: 0.02 });
    const emblemSvg = buildHouseEmblemVectorSvg(spec.emblemKey, {
      accentHex: spec.accentHex,
      strokeHex: spec.inkHex,
      sizePx: 420,
    });

    const [wordmarkImg, emblemImg] = await Promise.all([
      loadSvgImg(wordmarkSvg),
      loadSvgImg(emblemSvg),
    ]);

    // Left block: Official Wordmark & Edition Title
    if (wordmarkImg) {
      const wmW = Math.round(620 * scale);
      const wmH = Math.round(wmW / MIMI_WORDMARK_RATIO);
      ctx.drawImage(wordmarkImg, innerX, Math.round(248 * scale), wmW, wmH);
    }

    // Right block: House Emblem chamber box
    const emblemBoxSize = Math.round(320 * scale);
    const emblemBoxX = innerX + innerW - emblemBoxSize;
    const emblemBoxY = Math.round(240 * scale);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(emblemBoxX, emblemBoxY, emblemBoxSize, emblemBoxSize);
    ctx.strokeStyle = '#D8D3CA';
    ctx.lineWidth = Math.max(1, Math.round(2 * scale));
    ctx.strokeRect(emblemBoxX, emblemBoxY, emblemBoxSize, emblemBoxSize);

    if (emblemImg) {
      const emPad = Math.round(52 * scale);
      ctx.drawImage(
        emblemImg,
        emblemBoxX + emPad,
        emblemBoxY + emPad,
        emblemBoxSize - emPad * 2,
        emblemBoxSize - emPad * 2
      );
    }

    ctx.fillStyle = '#6E6A63';
    ctx.font = `500 ${Math.round(18 * scale)}px "JetBrains Mono", monospace`;
    ctx.fillText(
      `${spec.emblemTitle.toUpperCase()}`,
      emblemBoxX,
      emblemBoxY + emblemBoxSize + Math.round(34 * scale)
    );

    // Edition Title & Thesis
    ctx.fillStyle = spec.inkHex || '#141413';
    ctx.font = `italic 500 ${Math.round(86 * scale)}px "Cormorant Garamond", Georgia, serif`;
    ctx.fillText(
      spec.imprintTitle.slice(0, 44),
      innerX,
      Math.round(742 * scale)
    );

    ctx.fillStyle = '#524E48';
    ctx.font = `400 ${Math.round(30 * scale)}px "Inter", sans-serif`;
    ctx.fillText(
      spec.brandThesis.slice(0, 96),
      innerX,
      Math.round(804 * scale)
    );

    // Swatch Bar Section
    const swatchY = Math.round(890 * scale);
    const swatches = [
      { label: 'PRIMARY INK', hex: spec.primaryHex },
      { label: 'HOUSE ACCENT', hex: spec.accentHex },
      { label: 'PORCELAIN PAPER', hex: spec.paperHex },
      { label: 'HAIRLINE RULE', hex: '#D8D3CA' },
    ];
    const swatchGap = Math.round(32 * scale);
    const swatchW = Math.floor((innerW - swatchGap * (swatches.length - 1)) / swatches.length);
    const swatchH = Math.round(150 * scale);

    swatches.forEach((sw, idx) => {
      const sx = innerX + idx * (swatchW + swatchGap);
      ctx.fillStyle = sw.hex;
      ctx.fillRect(sx, swatchY, swatchW, swatchH);
      ctx.strokeStyle = '#D8D3CA';
      ctx.strokeRect(sx, swatchY, swatchW, swatchH);

      ctx.fillStyle = '#141413';
      ctx.font = `600 ${Math.round(20 * scale)}px "JetBrains Mono", monospace`;
      ctx.fillText(sw.label, sx, swatchY + swatchH + Math.round(36 * scale));

      ctx.fillStyle = '#6E6A63';
      ctx.font = `400 ${Math.round(20 * scale)}px "JetBrains Mono", monospace`;
      ctx.fillText(sw.hex.toUpperCase(), sx, swatchY + swatchH + Math.round(66 * scale));
    });

    // Optical Typography & Custom Margin Architectural Readout
    const specBoxY = Math.round(1176 * scale);
    const specBoxH = Math.round(240 * scale);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(innerX, specBoxY, innerW, specBoxH);
    ctx.strokeStyle = '#D8D3CA';
    ctx.strokeRect(innerX, specBoxY, innerW, specBoxH);

    const cols = [
      {
        kicker: 'TYPOGRAPHY SYSTEM',
        val: spec.typographyLabel,
        sub: `Optical Scale ${spec.opticalScalePct}% · Body ${spec.bodyRem}rem`,
      },
      {
        kicker: 'CUSTOM PLATE MARGINS',
        val: `${spec.inlineMarginPx}px × ${spec.blockMarginPx}px`,
        sub: `Preset: ${spec.marginPreset.toUpperCase()} · Measure ${spec.measureCh}ch`,
      },
      {
        kicker: 'BRAND GOVERNANCE',
        val: spec.brandName,
        sub: `${spec.emblemCode} · Archival Print Ready`,
      },
    ];
    const colW = Math.floor(innerW / cols.length);
    cols.forEach((col, i) => {
      const cx = innerX + i * colW + Math.round(36 * scale);
      if (i > 0) {
        ctx.beginPath();
        ctx.moveTo(innerX + i * colW, specBoxY + Math.round(28 * scale));
        ctx.lineTo(innerX + i * colW, specBoxY + specBoxH - Math.round(28 * scale));
        ctx.strokeStyle = '#E5E0D8';
        ctx.stroke();
      }
      ctx.fillStyle = '#6E6A63';
      ctx.font = `600 ${Math.round(18 * scale)}px "JetBrains Mono", monospace`;
      ctx.fillText(col.kicker, cx, specBoxY + Math.round(68 * scale));

      ctx.fillStyle = '#141413';
      ctx.font = `italic 500 ${Math.round(42 * scale)}px "Cormorant Garamond", Georgia, serif`;
      ctx.fillText(col.val.slice(0, 28), cx, specBoxY + Math.round(134 * scale));

      ctx.fillStyle = '#524E48';
      ctx.font = `400 ${Math.round(20 * scale)}px "JetBrains Mono", monospace`;
      ctx.fillText(col.sub, cx, specBoxY + Math.round(184 * scale));
    });

    // Footer colophon line
    ctx.fillStyle = '#6E6A63';
    ctx.font = `400 ${Math.round(18 * scale)}px "JetBrains Mono", monospace`;
    ctx.fillText(
      `ISSUED BY ${spec.brandName.toUpperCase()} HOUSE PRESS  ·  ARCHIVAL ZIP SPECIFICATION`,
      innerX,
      height - frameInset - Math.round(26 * scale)
    );

    return await new Promise<Uint8Array | null>((resolve) => {
      canvas.toBlob(
        async (blob) => {
          if (!blob) {
            resolve(null);
            return;
          }
          resolve(new Uint8Array(await blob.arrayBuffer()));
        },
        'image/png',
        1.0
      );
    });
  } catch {
    return null;
  }
}

/**
 * Compiles the current zine plates, high-res brand identity assets, and editorial archival files
 * into a genuine client-side `.zip` archive using JSZip.
 */
export async function buildZineZipArchive(
  zine: ZineMetadata,
  partialOptions?: Partial<ZineZipBundleOptions>,
  onProgress?: (progress: ZineZipProgress) => void
): Promise<ZineZipBuildResult> {
  const options: ZineZipBundleOptions = {
    ...DEFAULT_ZINE_ZIP_OPTIONS,
    ...(partialOptions || {}),
  };

  const plan = planZineArchiveBundle(zine, options);
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  const skippedAssets: { path: string; reason: string }[] = [];

  let includedPlates = 0;
  let includedBrandAssets = 0;
  let includedArchiveFiles = 0;

  const totalSteps = Math.max(1, plan.entries.length + 2);
  let completedSteps = 0;

  const report = (stage: string, currentFile?: string) => {
    completedSteps += 1;
    const percent = Math.min(96, Math.round((completedSteps / totalSteps) * 95));
    onProgress?.({ percent, stage, currentFile });
  };

  // 1. Colophon README
  zip.file('00-COLOPHON-README.txt', buildColophonReadmeText(zine, plan));
  includedArchiveFiles += 1;
  report('Writing archival colophon', '00-COLOPHON-README.txt');

  // 2. Zine Plates
  if (options.includePlates) {
    const platesIndex: Record<string, unknown>[] = [];
    const coverUrl = zine.coverImageUrl || zine.content?.coverMediaUrl;

    if (coverUrl) {
      const { ext } = inferImageExtFromUrlOrMime(coverUrl);
      const coverPath = `plates/00-cover.${ext}`;
      const fetched = await fetchMediaBytes(coverUrl);
      if (fetched) {
        const refined = inferImageExtFromUrlOrMime(coverUrl, fetched.mimeType);
        const finalCoverPath = `plates/00-cover.${refined.ext}`;
        zip.file(finalCoverPath, fetched.bytes, { binary: true });
        includedPlates += 1;
        platesIndex.push({
          plateNumber: 0,
          role: 'cover',
          file: finalCoverPath,
          headline: zine.title,
        });
      } else {
        skippedAssets.push({
          path: coverPath,
          reason: 'Remote cover image could not be fetched (CORS or offline)',
        });
      }
      report('Packaging cover plate', coverPath);
    }

    const pages = zine.content?.pages || [];
    for (let i = 0; i < pages.length; i += 1) {
      const page = pages[i];
      const plateNo = String(i + 1).padStart(2, '0');
      const plateSlug = slugifySegment(page.headline || `plate-${plateNo}`, `plate-${plateNo}`);
      let bundledFile: string | null = null;

      if (page.originalMediaUrl) {
        const { ext } = inferImageExtFromUrlOrMime(page.originalMediaUrl);
        const targetPath = `plates/${plateNo}-${plateSlug}.${ext}`;
        const fetched = await fetchMediaBytes(page.originalMediaUrl);
        if (fetched) {
          const refined = inferImageExtFromUrlOrMime(page.originalMediaUrl, fetched.mimeType);
          bundledFile = `plates/${plateNo}-${plateSlug}.${refined.ext}`;
          zip.file(bundledFile, fetched.bytes, { binary: true });
          includedPlates += 1;
        } else {
          skippedAssets.push({
            path: targetPath,
            reason: 'Remote plate image could not be fetched (CORS or offline)',
          });
        }
        report(`Packaging plate ${plateNo}`, bundledFile || targetPath);
      }

      platesIndex.push({
        plateNumber: i + 1,
        plateCode: `PLATE ${plateNo}`,
        headline: page.headline,
        subhead: page.subhead,
        bodyCopy: page.bodyCopy,
        imagePrompt: page.imagePrompt,
        layoutType: page.layoutType || 'editorial-spread',
        file: bundledFile,
        sourceUrl: page.originalMediaUrl?.startsWith('data:')
          ? '[embedded-data-uri]'
          : page.originalMediaUrl || null,
      });
    }

    zip.file(
      'plates/plates-index.json',
      JSON.stringify(
        {
          editionTitle: zine.title,
          slug: plan.slug,
          totalPlates: pages.length,
          bundledImageCount: includedPlates,
          plates: platesIndex,
        },
        null,
        2
      )
    );
    report('Indexing plates metadata', 'plates/plates-index.json');
  }

  // 3. High-Res Brand Identity Pack
  if (options.includeBrandIdentity) {
    const pngW = options.brandPngWidth;
    const wordmarkH = Math.round(pngW / MIMI_WORDMARK_RATIO);
    const specCardH = Math.round(pngW * (2 / 3));

    const wordmarkInkSvg = buildWordmarkVectorSvg({
      fill: plan.brand.inkHex || '#0E0D0D',
      widthPx: pngW,
    });
    const wordmarkWhiteSvg = buildWordmarkVectorSvg({
      fill: '#FFFFFF',
      widthPx: pngW,
    });
    const emblemSvg = buildHouseEmblemVectorSvg(plan.brand.emblemKey, {
      accentHex: plan.brand.accentHex,
      strokeHex: plan.brand.inkHex,
      sizePx: pngW,
    });

    zip.file('brand-identity/mimi-wordmark-ink.svg', wordmarkInkSvg);
    includedBrandAssets += 1;
    report('Packaging vector wordmark (ink)', 'brand-identity/mimi-wordmark-ink.svg');

    zip.file('brand-identity/mimi-wordmark-white.svg', wordmarkWhiteSvg);
    includedBrandAssets += 1;
    report('Packaging vector wordmark (white)', 'brand-identity/mimi-wordmark-white.svg');

    const emblemSvgPath = `brand-identity/house-emblem-${plan.brand.emblemKey}.svg`;
    zip.file(emblemSvgPath, emblemSvg);
    includedBrandAssets += 1;
    report('Packaging vector house emblem', emblemSvgPath);

    if (options.includeHighResBrandPngs) {
      const inkPngPath = `brand-identity/mimi-wordmark-ink-${pngW}w.png`;
      const inkPng = await rasterizeSvgToHighResPng(wordmarkInkSvg, pngW, wordmarkH, null);
      if (inkPng) {
        zip.file(inkPngPath, inkPng, { binary: true });
        includedBrandAssets += 1;
      }
      report('Rasterizing high-res wordmark (ink)', inkPngPath);

      const whitePngPath = `brand-identity/mimi-wordmark-white-${pngW}w.png`;
      const whitePng = await rasterizeSvgToHighResPng(wordmarkWhiteSvg, pngW, wordmarkH, null);
      if (whitePng) {
        zip.file(whitePngPath, whitePng, { binary: true });
        includedBrandAssets += 1;
      }
      report('Rasterizing high-res wordmark (white)', whitePngPath);

      const emblemPngPath = `brand-identity/house-emblem-${plan.brand.emblemKey}-${pngW}px.png`;
      const emblemPng = await rasterizeSvgToHighResPng(emblemSvg, pngW, pngW, '#FAF8F5');
      if (emblemPng) {
        zip.file(emblemPngPath, emblemPng, { binary: true });
        includedBrandAssets += 1;
      }
      report('Rasterizing high-res house emblem', emblemPngPath);

      const specCardPath = `brand-identity/brand-specimen-card-${pngW}x${specCardH}.png`;
      const specCardPng = await renderBrandSpecimenSheetPng(plan.brand, pngW);
      if (specCardPng) {
        zip.file(specCardPath, specCardPng, { binary: true });
        includedBrandAssets += 1;
      }
      report('Rendering Brand Identity Specimen Sheet', specCardPath);
    }

    if (plan.brand.brandAssetUrl) {
      const fetched = await fetchMediaBytes(plan.brand.brandAssetUrl);
      const { ext } = inferImageExtFromUrlOrMime(plan.brand.brandAssetUrl, fetched?.mimeType);
      const partnerPath = `brand-identity/partner-brand-mark.${ext}`;
      if (fetched) {
        zip.file(partnerPath, fetched.bytes, { binary: true });
        includedBrandAssets += 1;
      } else {
        skippedAssets.push({
          path: partnerPath,
          reason: 'Partner brand mark URL could not be fetched (CORS or offline)',
        });
      }
      report('Packaging partner brand mark', partnerPath);
    }

    zip.file(
      'brand-identity/brand-identity.json',
      JSON.stringify(plan.brand, null, 2)
    );
    includedBrandAssets += 1;
    report('Writing brand identity JSON', 'brand-identity/brand-identity.json');

    zip.file(
      'brand-identity/brand-tokens.css',
      buildBrandIdentityTokensCss(plan.brand)
    );
    includedBrandAssets += 1;
    report('Writing brand tokens CSS', 'brand-identity/brand-tokens.css');
  }

  // 4. Editorial Archive Files
  if (options.includeEditorialArchive) {
    const manifestObj = buildSanitizedZineJsonManifest(zine, options.canonicalUrl);
    zip.file('edition/edition.mimi.json', JSON.stringify(manifestObj, null, 2));
    includedArchiveFiles += 1;
    report('Packaging sanitized edition manifest', 'edition/edition.mimi.json');

    const markdown = buildZineMarkdownExport(zine, options.canonicalUrl);
    zip.file('edition/transcript.md', markdown);
    includedArchiveFiles += 1;
    report('Packaging Markdown transcript', 'edition/transcript.md');

    const html = buildZinePrintHtmlExport(zine);
    zip.file('edition/monograph-a4.html', html);
    includedArchiveFiles += 1;
    report('Packaging A4 printable monograph', 'edition/monograph-a4.html');
  }

  onProgress?.({ percent: 97, stage: 'Compressing ZIP archive…', currentFile: plan.archiveFileName });

  const uint8Array = await zip.generateAsync(
    {
      type: 'uint8array',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    },
    (meta) => {
      const pct = Math.min(99, Math.max(96, Math.round(96 + (meta.percent / 100) * 3)));
      onProgress?.({
        percent: pct,
        stage: 'Compressing ZIP archive…',
        currentFile: meta.currentFile || plan.archiveFileName,
      });
    }
  );

  const blob =
    typeof Blob !== 'undefined'
      ? new Blob([new Uint8Array(uint8Array).buffer], { type: 'application/zip' })
      : null;

  const totalFiles = Object.keys(zip.files).filter((k) => !zip.files[k].dir).length;

  onProgress?.({ percent: 100, stage: 'Archive ready', currentFile: plan.archiveFileName });

  return {
    fileName: plan.archiveFileName,
    uint8Array,
    blob,
    summary: {
      fileName: plan.archiveFileName,
      totalFiles,
      totalBytes: uint8Array.byteLength,
      includedPlates,
      includedBrandAssets,
      includedArchiveFiles,
      skippedAssets,
      createdAt: new Date().toISOString(),
    },
  };
}

export function triggerZineZipDownload(result: ZineZipBuildResult): boolean {
  if (typeof document === 'undefined' || !result.blob) return false;
  const url = URL.createObjectURL(result.blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = result.fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return true;
}

export function formatArchiveBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

import {
  renderFoundryPlateSvgString,
  type FoundryPlatePreset,
  type FoundryPlateRenderContext,
} from './foundryPlateEngine';
import { releaseCanvasMemory } from './mobileRuntime';

export type FoundryExportFormat = 'png' | 'webp' | 'jpeg' | 'svg';
export type FoundryExportScale = 2 | 3;

export interface FoundryPlateExportOptions {
  format?: FoundryExportFormat;
  /** Pixel multiplier on the canonical 800x1000 plate (2 = 1600x2000, 3 = 2400x3000 print-ready). */
  scale?: FoundryExportScale;
  /** Quality for lossy formats (webp/jpeg), 0.1 - 1.0. Default 0.94. */
  quality?: number;
  /** Optional custom filename stem without extension. */
  filenameBase?: string;
}

export interface FoundryPlateExportResult {
  filename: string;
  width: number;
  height: number;
  format: FoundryExportFormat;
  bytes: number;
}

const BASE_PLATE_WIDTH = 800;
const BASE_PLATE_HEIGHT = 1000;

export function buildFoundryExportFilename(
  presetName: string,
  role: string,
  format: FoundryExportFormat,
  scale: FoundryExportScale = 3,
  customBase?: string
): string {
  const stem = (customBase || `${presetName || 'foundry-plate'}-${role || 'plate'}`)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'foundry-plate';
  if (format === 'svg') {
    return `${stem}.svg`;
  }
  const w = BASE_PLATE_WIDTH * scale;
  const h = BASE_PLATE_HEIGHT * scale;
  return `${stem}-${w}x${h}.${format}`;
}

async function fetchRemoteUrlAsDataUri(url: string): Promise<string | null> {
  if (!url || url.startsWith('data:')) return url || null;
  try {
    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('FileReader failed'));
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

/**
 * Inlines any external HTTP(S) imprint logo URLs on a cloned preset before
 * canvas rasterization so the SVG loads cleanly without tainting the canvas.
 */
async function resolvePresetForSelfContainedExport(
  preset: FoundryPlatePreset
): Promise<FoundryPlatePreset> {
  const imprint = preset.imprint;
  const candidateUrls = [
    imprint.primaryLogoUrl,
    imprint.secondaryLogoUrl,
    imprint.lightVariantUrl,
    imprint.darkVariantUrl,
  ];
  const hasRemote = candidateUrls.some(
    (u) => typeof u === 'string' && /^https?:\/\//i.test(u.trim())
  );
  if (!hasRemote) return preset;

  const [primary, secondary, light, dark] = await Promise.all([
    imprint.primaryLogoUrl ? fetchRemoteUrlAsDataUri(imprint.primaryLogoUrl) : Promise.resolve(undefined),
    imprint.secondaryLogoUrl ? fetchRemoteUrlAsDataUri(imprint.secondaryLogoUrl) : Promise.resolve(undefined),
    imprint.lightVariantUrl ? fetchRemoteUrlAsDataUri(imprint.lightVariantUrl) : Promise.resolve(undefined),
    imprint.darkVariantUrl ? fetchRemoteUrlAsDataUri(imprint.darkVariantUrl) : Promise.resolve(undefined),
  ]);

  return {
    ...preset,
    imprint: {
      ...imprint,
      primaryLogoUrl: primary || imprint.primaryLogoUrl,
      secondaryLogoUrl: secondary || imprint.secondaryLogoUrl,
      lightVariantUrl: light || imprint.lightVariantUrl,
      darkVariantUrl: dark || imprint.darkVariantUrl,
    },
  };
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Rasterizes a Foundry SVG string into a high-resolution PNG/WebP/JPEG Blob
 * using an offscreen HTMLCanvasElement.
 */
export async function rasterizeFoundrySvgToBlob(
  svgMarkup: string,
  options: {
    format: Exclude<FoundryExportFormat, 'svg'>;
    scale: FoundryExportScale;
    quality: number;
    backgroundHex?: string;
  }
): Promise<{ blob: Blob; width: number; height: number }> {
  const width = BASE_PLATE_WIDTH * options.scale;
  const height = BASE_PLATE_HEIGHT * options.scale;
  const mime =
    options.format === 'jpeg'
      ? 'image/jpeg'
      : options.format === 'webp'
      ? 'image/webp'
      : 'image/png';

  const svgBlob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
  const svgObjectUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.decoding = 'async';
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Failed to decode Foundry SVG plate for rasterization.'));
      image.src = svgObjectUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    try {
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Could not initialize 2D canvas context for high-resolution export.');
      }

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      if (options.format === 'jpeg' || options.backgroundHex) {
        ctx.fillStyle = options.backgroundHex || '#EBE6DF';
        ctx.fillRect(0, 0, width, height);
      }
      ctx.drawImage(img, 0, 0, width, height);

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (result) => {
            if (result) resolve(result);
            else reject(new Error(`Browser failed to encode ${mime} image blob.`));
          },
          mime,
          options.format === 'png' ? undefined : options.quality
        );
      });

      return { blob, width, height };
    } finally {
      releaseCanvasMemory(canvas);
    }
  } finally {
    URL.revokeObjectURL(svgObjectUrl);
  }
}

/**
 * Dedicated Foundry chamber export handler: saves the current plate composition
 * directly as a high-resolution PNG (2400x3000 default), WebP, JPEG, or SVG file.
 */
export async function exportFoundryPlateHighResImage(
  preset: FoundryPlatePreset,
  context: FoundryPlateRenderContext,
  options: FoundryPlateExportOptions = {}
): Promise<FoundryPlateExportResult> {
  const format: FoundryExportFormat = options.format || 'png';
  const scale: FoundryExportScale = options.scale || 3;
  const quality = typeof options.quality === 'number' ? options.quality : 0.94;
  const role = context.role || 'interior';

  const safePreset = await resolvePresetForSelfContainedExport(preset);
  // Ensure anatomy overlay is never baked into exported artwork
  const cleanContext: FoundryPlateRenderContext = {
    ...context,
    showAnatomyOverlay: false,
  };
  const svgMarkup = renderFoundryPlateSvgString(safePreset, cleanContext);
  const filename = buildFoundryExportFilename(
    safePreset.name,
    role,
    format,
    scale,
    options.filenameBase
  );

  if (format === 'svg') {
    const svgBlob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    triggerBlobDownload(svgBlob, filename);
    return {
      filename,
      width: BASE_PLATE_WIDTH,
      height: BASE_PLATE_HEIGHT,
      format: 'svg',
      bytes: svgBlob.size,
    };
  }

  const { blob, width, height } = await rasterizeFoundrySvgToBlob(svgMarkup, {
    format,
    scale,
    quality,
    backgroundHex: safePreset.surface.backgroundHex,
  });
  triggerBlobDownload(blob, filename);

  return {
    filename,
    width,
    height,
    format,
    bytes: blob.size,
  };
}

/**
 * Renders a Foundry plate preset (including all customizations: imprint logos, motifs,
 * surface colors, repertoire, typography, and custom layered plates) directly into a
 * self-contained PNG data URL for attaching into Studio issues or previews.
 */
export async function rasterizeFoundryPresetToPngDataUrl(
  preset: FoundryPlatePreset,
  context: FoundryPlateRenderContext,
  scale: FoundryExportScale = 2
): Promise<{ dataUrl: string; width: number; height: number; mimeType: 'image/png' }> {
  const safePreset = await resolvePresetForSelfContainedExport(preset);
  const cleanContext: FoundryPlateRenderContext = {
    ...context,
    showAnatomyOverlay: false,
  };
  const svgMarkup = renderFoundryPlateSvgString(safePreset, cleanContext);
  const { blob, width, height } = await rasterizeFoundrySvgToBlob(svgMarkup, {
    format: 'png',
    scale,
    quality: 0.94,
    backgroundHex: safePreset.surface.backgroundHex,
  });
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to encode Foundry plate PNG.'));
    reader.readAsDataURL(blob);
  });
  return {
    dataUrl,
    width,
    height,
    mimeType: 'image/png',
  };
}


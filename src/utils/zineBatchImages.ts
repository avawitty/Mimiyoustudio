import type { AspectRatio, StudioPlateBinding, ZineMetadata } from '../types';
import { hasConceptualOrFictionalStaging } from './compositionalIntentCompiler';

export interface BatchImageTarget {
  key: 'cover' | 'screenwrite' | `page_${number}`;
  target: 'cover' | 'screenwrite' | number;
  label: string;
  prompt: string;
  aspectRatio: AspectRatio;
  hasDevelopedPhoto: boolean;
  isDirectPhotoLocked?: boolean;
}

/**
 * Returns true if a plate binding uses an uploaded user photo directly
 * (so batch rendering keeps the user's photo and skips AI image generation for that plate).
 */
export function isDirectPhotoLocked(binding?: StudioPlateBinding | null): boolean {
  return Boolean(
    binding &&
      binding.imageUsage === 'direct' &&
      binding.referenceImageUrl &&
      binding.referenceImageUrl.trim().length > 0
  );
}

/**
 * Returns true if a URL is already a developed raster/remote image rather than
 * an empty slot or an auto-generated SVG typographic placeholder.
 */
export function isDevelopedImageUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('data:image/svg+xml')) return false;
  if (trimmed.startsWith('blob:')) return false;
  if (/placeholder/i.test(trimmed) && !trimmed.startsWith('data:image/')) return false;
  return true;
}

/**
 * Collects all visual plates across a zine (Cover, every Act spread, and Screenwrite frame)
 * so batch rendering or the Plate Proofing sheet can target the full spread or individual plates.
 * Direct-photo plates (`imageUsage === 'direct'`) are skipped during batch generation.
 */
export function collectZineBatchImageTargets(
  metadata: ZineMetadata,
  options?: {
    includeAlreadyDeveloped?: boolean;
    defaultActAspectRatios?: AspectRatio[];
    forceFullSpread?: boolean;
    includeDirectPhotoLocked?: boolean;
  }
): BatchImageTarget[] {
  const targets: BatchImageTarget[] = [];
  const creativeSuffix = hasConceptualOrFictionalStaging(metadata.content)
    ? ' Conceptual art-editorial photography, imaginative cinema staging, tactile material surrealism, rich atmosphere.'
    : '';

  const coverBinding = metadata.content.studioPlateBindings?.find((b) => b.slot === 'cover');
  const coverDirectLocked = isDirectPhotoLocked(coverBinding);
  const coverUrl =
    (coverDirectLocked ? coverBinding?.referenceImageUrl : undefined) ||
    metadata.coverImageUrl ||
    metadata.content.coverMediaUrl;
  const coverExactPrompt =
    coverBinding?.promptMode === 'direct' ? coverBinding.imagePrompt?.trim() : undefined;
  const coverPrompt = (
    coverExactPrompt ||
    metadata.coverImagePrompt ||
    metadata.content.coverImagePrompt ||
    coverBinding?.imagePrompt?.trim() ||
    metadata.content.pages?.[0]?.imagePrompt ||
    `Editorial monograph cover artwork for "${metadata.title}": ${metadata.content.seedPrompt || metadata.content.oracular_mirror || metadata.title}`
  ).trim();

  targets.push({
    key: 'cover',
    target: 'cover',
    label: 'Cover Plate',
    prompt: `${coverPrompt}${creativeSuffix}`.trim(),
    aspectRatio: '3:4',
    hasDevelopedPhoto: coverDirectLocked || isDevelopedImageUrl(coverUrl),
    isDirectPhotoLocked: coverDirectLocked,
  });

  const pages = Array.isArray(metadata.content.pages) ? metadata.content.pages : [];
  pages.forEach((page, idx) => {
    const pageDirectLocked = isDirectPhotoLocked(page.studioPlateBinding);
    const pageUrl =
      (pageDirectLocked ? page.studioPlateBinding?.referenceImageUrl : undefined) ||
      page.originalMediaUrl ||
      (page as any).imageUrl;
    const exactBindingPrompt =
      page.studioPlateBinding?.promptMode === 'direct'
        ? page.studioPlateBinding.imagePrompt?.trim()
        : undefined;
    const prompt = (
      exactBindingPrompt ||
      page.imagePrompt ||
      (page as any).visualPrompt ||
      page.studioPlateBinding?.imagePrompt?.trim() ||
      `Editorial visual plate for "${page.headline || `Plate ${idx + 1}`}" in "${metadata.title}": ${page.subhead || page.bodyCopy?.slice(0, 180) || ''}`
    ).trim();
    const aspectRatio =
      options?.defaultActAspectRatios?.[idx] ||
      (idx % 3 === 0 ? '4:3' : idx % 3 === 1 ? '3:4' : '1:1');

    targets.push({
      key: `page_${idx}`,
      target: idx,
      label: `Plate ${String(page.pageNumber || idx + 1).padStart(2, '0')}`,
      prompt: `${prompt}${creativeSuffix}`.trim(),
      aspectRatio,
      hasDevelopedPhoto: pageDirectLocked || isDevelopedImageUrl(pageUrl),
      isDirectPhotoLocked: pageDirectLocked,
    });
  });

  const screenwrite = metadata.content.screenwritePlate;
  if (screenwrite && (screenwrite.visualPrompt || screenwrite.sceneHeading)) {
    const swPrompt = (
      screenwrite.visualPrompt ||
      `Cinematic 35mm still for scene "${screenwrite.sceneHeading}" — ${screenwrite.setting}. ${screenwrite.sensoryAtmosphere}.`
    ).trim();
    targets.push({
      key: 'screenwrite',
      target: 'screenwrite',
      label: 'Screenwrite Frame',
      prompt: `${swPrompt}${creativeSuffix}`.trim(),
      aspectRatio: '4:3',
      hasDevelopedPhoto: isDevelopedImageUrl(screenwrite.imageUrl),
      isDirectPhotoLocked: false,
    });
  }

  const eligible = options?.includeDirectPhotoLocked
    ? targets
    : targets.filter((t) => !t.isDirectPhotoLocked);

  if (options?.includeAlreadyDeveloped || options?.forceFullSpread) {
    return eligible;
  }
  const undeveloped = eligible.filter((t) => !t.hasDevelopedPhoto);
  // If every eligible plate already has a developed image, regenerate eligible plates fresh (still skipping direct user photos)
  return undeveloped.length > 0 ? undeveloped : eligible;
}

/**
 * Executes async tasks with bounded concurrency so all images kick off together
 * cleanly without tripping provider burst rate limits.
 */
export async function runWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>,
  shouldStop?: () => boolean
): Promise<Array<{ item: T; result?: R; error?: unknown }>> {
  const results: Array<{ item: T; result?: R; error?: unknown }> = new Array(items.length);
  let cursor = 0;

  const runner = async () => {
    while (cursor < items.length) {
      if (shouldStop?.()) break;
      const idx = cursor++;
      const item = items[idx];
      try {
        const result = await worker(item, idx);
        results[idx] = { item, result };
      } catch (error) {
        results[idx] = { item, error };
      }
    }
  };

  const poolSize = Math.max(1, Math.min(concurrency, items.length));
  await Promise.all(Array.from({ length: poolSize }, () => runner()));
  return results;
}

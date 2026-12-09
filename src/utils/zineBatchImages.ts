import type { AspectRatio, ZineMetadata } from '../types';
import { hasConceptualOrFictionalStaging } from './compositionalIntentCompiler';

export interface BatchImageTarget {
  key: 'cover' | 'screenwrite' | `page_${number}`;
  target: 'cover' | 'screenwrite' | number;
  label: string;
  prompt: string;
  aspectRatio: AspectRatio;
  hasDevelopedPhoto: boolean;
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
 * so the "Generate Images" batch action renders the entire spread rather than a single plate.
 */
export function collectZineBatchImageTargets(
  metadata: ZineMetadata,
  options?: {
    includeAlreadyDeveloped?: boolean;
    defaultActAspectRatios?: AspectRatio[];
    forceFullSpread?: boolean;
  }
): BatchImageTarget[] {
  const targets: BatchImageTarget[] = [];
  const creativeSuffix = hasConceptualOrFictionalStaging(metadata.content)
    ? ' Conceptual art-editorial photography, imaginative cinema staging, tactile material surrealism, rich atmosphere.'
    : '';

  const coverBinding = metadata.content.studioPlateBindings?.find((b) => b.slot === 'cover');
  const coverUrl = metadata.coverImageUrl || metadata.content.coverMediaUrl;
  const coverPrompt = (
    (coverBinding?.promptMode !== 'oracle_seed' && coverBinding?.imagePrompt?.trim()) ||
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
    hasDevelopedPhoto: isDevelopedImageUrl(coverUrl),
  });

  const pages = Array.isArray(metadata.content.pages) ? metadata.content.pages : [];
  pages.forEach((page, idx) => {
    const pageUrl = page.originalMediaUrl || (page as any).imageUrl;
    const directBindingPrompt =
      page.studioPlateBinding?.promptMode !== 'oracle_seed'
        ? page.studioPlateBinding?.imagePrompt?.trim()
        : undefined;
    const prompt = (
      directBindingPrompt ||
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
      hasDevelopedPhoto: isDevelopedImageUrl(pageUrl),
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
    });
  }

  if (options?.includeAlreadyDeveloped || options?.forceFullSpread) {
    return targets;
  }
  const undeveloped = targets.filter((t) => !t.hasDevelopedPhoto);
  // If every plate already has a developed image, regenerate all plates across the spread fresh
  return undeveloped.length > 0 ? undeveloped : targets;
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

import type { ZineMetadata } from '../types';

const normalize = (value: any): any => Array.isArray(value) ? value.map(normalize)
  : value && typeof value === 'object' ? Object.fromEntries(Object.keys(value).sort().filter(key => value[key] !== undefined).map(key => [key, normalize(value[key])])) : value;

/** Publishing must not silently replace newer saved authoring work with an old reader snapshot. */
export function assertReviewedPublicationSource(reviewed: ZineMetadata, saved?: ZineMetadata): void {
  if (!saved || saved.id !== reviewed.id || saved.userId !== reviewed.userId || JSON.stringify(normalize(saved)) !== JSON.stringify(normalize(reviewed))) {
    throw new Error('Save this exact edition first, then reopen and review it for publication. A newer or different saved source has not been overwritten.');
  }
}

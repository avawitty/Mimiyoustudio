/**
 * Pure, zero-dependency zine slug builder shared by client and server routes.
 * Kept separate from localArchive.ts so server bundles never pull browser/Firebase modules.
 */
export function buildZineSlug(
  title: string,
  id: string,
  explicitSlug?: string
): string {
  if (explicitSlug && explicitSlug.trim().length > 0) {
    return explicitSlug
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9\-]+/g, '-')
      .replace(/(^-|-$)/g, '');
  }
  const clean = (title || 'zine')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 32);
  const suffix = (id || '001').replace(/[^a-zA-Z0-9]/g, '').slice(-6).toLowerCase();
  return `${clean || 'zine'}-${suffix || '01'}`;
}

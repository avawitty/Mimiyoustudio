import { ReferenceMediaItem, ReferenceProvenanceKind } from '../types';

export type { ReferenceMediaItem, ReferenceProvenanceKind };

export type ReferenceMetadataStatus =
  | 'verified_remote'
  | 'derived_url_slug'
  | 'extension_inferred'
  | 'placeholder_fallback'
  | 'derived_placeholder';

export type ReferenceThumbnailStatus =
  | 'verified_remote_image'
  | 'direct_image_url'
  | 'extension_inferred'
  | 'none_unverified';

export interface ResolvedReferenceMetadata {
  title: string;
  description?: string;
  thumbnailUrl?: string;
  domain: string;
  provenanceKind: ReferenceProvenanceKind;
  metadataStatus: ReferenceMetadataStatus;
  thumbnailStatus: ReferenceThumbnailStatus;
  verifiedRemote: boolean;
  provenanceNote: string;
}

/**
 * Checks only whether the HTTP(S) URL pathname ends in a common image file extension.
 * Does NOT perform a remote HTTP HEAD/GET or verify remote MIME bytes.
 */
export function hasImageFileExtension(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    return (
      ['https:', 'http:'].includes(parsed.protocol) &&
      /\.(jpeg|jpg|png|webp|svg|gif)$/i.test(parsed.pathname)
    );
  } catch {
    return false;
  }
}

/**
 * Extension-based link inspection alias.
 * Remote media bytes are not fetched or verified client-side.
 */
export async function validateMediaLink(url: string): Promise<boolean> {
  return hasImageFileExtension(url);
}

/**
 * Explicit constructor for verified remote metadata retrieved by a real fetch/API response.
 */
export function buildVerifiedReferenceItem(params: {
  url: string;
  title: string;
  description?: string;
  thumbnailUrl?: string;
  type?: 'url_reference' | 'external_image';
  provenanceNote?: string;
}): ReferenceMediaItem {
  let domain = 'external';
  try {
    domain = new URL(params.url).hostname.replace(/^www\./, '');
  } catch {
    domain = 'external';
  }
  const hasVerifiedThumb = Boolean(params.thumbnailUrl && params.thumbnailUrl.trim());
  return {
    id: `ref_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    type: params.type || (hasImageFileExtension(params.url) ? 'external_image' : 'url_reference'),
    url: params.url.trim(),
    title: params.title.trim(),
    description: params.description?.trim(),
    thumbnailUrl: hasVerifiedThumb ? params.thumbnailUrl!.trim() : undefined,
    domain,
    dateAdded: new Date().toISOString(),
    provenanceKind: 'verified',
    metadataStatus: 'verified_remote',
    thumbnailStatus: hasVerifiedThumb ? 'verified_remote_image' : 'none_unverified',
    verifiedRemote: true,
    provenanceNote:
      params.provenanceNote || 'Verified against fetched remote metadata.',
  };
}

/**
 * Derives honest, non-fabricated metadata from a URL without inventing stock imagery.
 * Explicitly distinguishes:
 * - 'url_derived' (meaningful slug or image extension parsed from the URL)
 * - 'placeholder' (generic fallback label when no descriptive slug/metadata exists)
 */
export async function fetchUrlMetadata(url: string): Promise<ResolvedReferenceMetadata> {
  let domain = 'reference';
  let pathSegments: string[] = [];
  let urlValid = false;

  try {
    const parsed = new URL(url.trim());
    urlValid = ['https:', 'http:'].includes(parsed.protocol) && Boolean(parsed.hostname);
    domain = parsed.hostname.replace(/^www\./, '') || 'reference';
    pathSegments = parsed.pathname.split('/').filter(Boolean);
  } catch {
    domain = 'reference';
    pathSegments = [];
  }

  const looksLikeImage = hasImageFileExtension(url);
  if (looksLikeImage && urlValid) {
    return {
      title: `External Image Link · ${domain} (URL-derived · unverified)`,
      description: `Image link inferred from file extension on ${domain}; remote media bytes have not been fetched or verified.`,
      thumbnailUrl: url.trim(),
      domain,
      provenanceKind: 'url_derived',
      metadataStatus: 'extension_inferred',
      thumbnailStatus: 'extension_inferred',
      verifiedRemote: false,
      provenanceNote:
        'URL-derived image link inferred from file extension; remote media bytes were not fetched.',
    };
  }

  const lastSegment = pathSegments[pathSegments.length - 1] || '';
  const decodedSegment = (() => {
    try {
      return decodeURIComponent(lastSegment);
    } catch {
      return lastSegment;
    }
  })();
  const formattedTitle = decodedSegment
    .replace(/[-_]+/g, ' ')
    .replace(/\.[^/.]+$/, '')
    .trim()
    .replace(/^\w/, (c) => c.toUpperCase());

  if (urlValid && formattedTitle.length > 3) {
    return {
      title: `${formattedTitle} (${domain} · URL-derived · unverified)`,
      description: `URL-derived reference linked from ${url.trim()}. Page content and remote metadata have not been fetched.`,
      // Decision D-07: never substitute an unrelated stock Unsplash thumbnail.
      thumbnailUrl: undefined,
      domain,
      provenanceKind: 'url_derived',
      metadataStatus: 'derived_url_slug',
      thumbnailStatus: 'none_unverified',
      verifiedRemote: false,
      provenanceNote:
        'Title derived from URL path slug; remote site metadata and thumbnail were not fetched.',
    };
  }

  return {
    title: urlValid
      ? `Unfetched Link Placeholder · ${domain} (unverified)`
      : 'Unverified Reference Placeholder',
    description: urlValid
      ? `Placeholder label for ${url.trim()}. Page content and remote metadata have not been fetched.`
      : `Placeholder label for unparsed link input (${url}). Remote metadata has not been fetched.`,
    thumbnailUrl: undefined,
    domain,
    provenanceKind: 'placeholder',
    metadataStatus: 'placeholder_fallback',
    thumbnailStatus: 'none_unverified',
    verifiedRemote: false,
    provenanceNote:
      'Placeholder label only; no descriptive URL slug or verified remote metadata available.',
  };
}

export async function resolveReferenceUrl(rawUrl: string): Promise<ReferenceMediaItem> {
  let cleanUrl = rawUrl.trim();
  const hostAndPort = /^(?:\[[0-9a-f:]+\]|[a-z0-9.-]+):\d+(?:[/?#]|$)/i.test(cleanUrl);
  if (!hostAndPort && /^[a-z][a-z0-9+.-]*:/i.test(cleanUrl) && !/^https?:\/\//i.test(cleanUrl)) {
    throw new Error('Reference links must be HTTP or HTTPS URLs.');
  }
  if (!/^https?:\/\//i.test(cleanUrl)) {
    cleanUrl = `https://${cleanUrl}`;
  }
  const parsed = new URL(cleanUrl);
  if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname) {
    throw new Error('Reference links must be HTTP or HTTPS URLs.');
  }

  const looksLikeImage = await validateMediaLink(cleanUrl);
  const metadata = await fetchUrlMetadata(cleanUrl);

  return {
    id: `ref_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    type: looksLikeImage ? 'external_image' : 'url_reference',
    url: cleanUrl,
    title: metadata.title,
    description: metadata.description,
    thumbnailUrl: metadata.thumbnailUrl,
    domain: metadata.domain,
    dateAdded: new Date().toISOString(),
    provenanceKind: metadata.provenanceKind,
    metadataStatus: metadata.metadataStatus,
    thumbnailStatus: metadata.thumbnailStatus,
    verifiedRemote: metadata.verifiedRemote,
    provenanceNote: metadata.provenanceNote,
  };
}

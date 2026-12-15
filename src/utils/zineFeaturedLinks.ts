import type { ZineMetadata } from '../types';

export type FeaturedLinkKind = 'website' | 'video' | 'audio' | 'archive';

export interface ZineFeaturedLink {
  label: string;
  url: string;
  kind?: FeaturedLinkKind;
  domain?: string;
  description?: string;
  thumbnailUrl?: string;
  source?: 'studio_link' | 'prompt' | 'curated';
  approvedForPublic?: boolean;
  visibility?: 'public' | 'private';
  isPrivate?: boolean;
}

const INTERNAL_STORAGE_HOST_PATTERN =
  /(^|\.)(firebasestorage\.googleapis\.com|storage\.googleapis\.com|googleusercontent\.com)$/i;

const VIDEO_HOST_PATTERN =
  /(^|\.)(youtube\.com|youtu\.be|vimeo\.com|tiktok\.com|loom\.com|twitch\.tv)$/i;

const AUDIO_HOST_PATTERN =
  /(^|\.)(spotify\.com|soundcloud\.com|bandcamp\.com|music\.apple\.com|suno\.com|mixcloud\.com|tidal\.com)$/i;

const ARCHIVE_HOST_PATTERN =
  /(^|\.)(are\.na|archive\.org|wikipedia\.org|jstor\.org|metmuseum\.org|moma\.org|tate\.org\.uk|substack\.com)$/i;

const URL_IN_TEXT_REGEX = /\bhttps?:\/\/[^\s<>"'`]+/gi;

/**
 * Strips trailing prose punctuation from a URL pasted inside a sentence.
 */
function stripTrailingUrlPunctuation(raw: string): string {
  let cleaned = raw.trim();
  while (cleaned.length > 0) {
    const last = cleaned[cleaned.length - 1];
    if (last === '.' || last === ',' || last === ';' || last === ':' || last === '!' || last === '?') {
      cleaned = cleaned.slice(0, -1);
      continue;
    }
    if (last === ')' && (cleaned.match(/\(/g)?.length || 0) < (cleaned.match(/\)/g)?.length || 0)) {
      cleaned = cleaned.slice(0, -1);
      continue;
    }
    if (last === ']' && (cleaned.match(/\[/g)?.length || 0) < (cleaned.match(/\]/g)?.length || 0)) {
      cleaned = cleaned.slice(0, -1);
      continue;
    }
    if (last === '}' && (cleaned.match(/\{/g)?.length || 0) < (cleaned.match(/\}/g)?.length || 0)) {
      cleaned = cleaned.slice(0, -1);
      continue;
    }
    break;
  }
  return cleaned;
}

/**
 * Validates and normalizes an external http(s) URL. Rejects javascript:, data:, blob:, and invalid URLs.
 */
export function sanitizeExternalHttpUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = stripTrailingUrlPunctuation(raw);
  if (!trimmed) return null;

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : null;
  if (!candidate) return null;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (!parsed.hostname || !parsed.hostname.includes('.')) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function formatLinkDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, '');
  } catch {
    return url;
  }
}

export function inferLinkKind(url: string, rawType?: string): FeaturedLinkKind {
  const normalizedType = String(rawType || '').toLowerCase();
  if (normalizedType === 'video') return 'video';
  if (normalizedType === 'audio') return 'audio';
  if (normalizedType === 'archive' || normalizedType === 'article') return 'archive';

  try {
    const host = new URL(url).hostname.toLowerCase();
    if (VIDEO_HOST_PATTERN.test(host)) return 'video';
    if (AUDIO_HOST_PATTERN.test(host)) return 'audio';
    if (ARCHIVE_HOST_PATTERN.test(host)) return 'archive';
  } catch {
    // ignore
  }
  return 'website';
}

export function buildReadableLinkLabel(url: string, explicitLabel?: string): string {
  const cleanedExplicit = typeof explicitLabel === 'string' ? explicitLabel.trim() : '';
  if (cleanedExplicit && !/^https?:\/\//i.test(cleanedExplicit)) {
    return cleanedExplicit.slice(0, 120);
  }

  try {
    const parsed = new URL(url);
    const domain = parsed.hostname.replace(/^www\./i, '');
    const segments = parsed.pathname
      .split('/')
      .map((s) => s.trim())
      .filter(Boolean);
    if (segments.length === 0) return domain;
    const lastSeg = decodeURIComponent(segments[segments.length - 1])
      .replace(/\.[a-z0-9]{2,5}$/i, '')
      .replace(/[-_]+/g, ' ')
      .trim();
    if (lastSeg && lastSeg.length >= 3 && lastSeg.length <= 48 && !/^[a-f0-9]{12,}$/i.test(lastSeg)) {
      const titled = lastSeg.replace(/\b\w/g, (c) => c.toUpperCase());
      return `${titled} · ${domain}`.slice(0, 120);
    }
    return `${domain}/${segments.slice(0, 2).join('/')}`.slice(0, 120);
  } catch {
    return cleanedExplicit || url.slice(0, 120);
  }
}

function canonicalDedupeKey(url: string): string {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();
    const path = parsed.pathname.replace(/\/+$/, '') || '/';
    return `${host}${path}${parsed.search}`.toLowerCase();
  } catch {
    return url.trim().toLowerCase();
  }
}

function isInternalStorageOrAssetUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (INTERNAL_STORAGE_HOST_PATTERN.test(parsed.hostname)) return true;
    return false;
  } catch {
    return false;
  }
}

/**
 * Extracts valid external http(s) URLs pasted directly in Studio prose/prompts.
 */
export function extractLinksFromText(text?: string | null): ZineFeaturedLink[] {
  if (!text || typeof text !== 'string') return [];
  const matches = text.match(URL_IN_TEXT_REGEX) || [];
  const results: ZineFeaturedLink[] = [];
  const seen = new Set<string>();

  for (const raw of matches) {
    const sanitized = sanitizeExternalHttpUrl(raw);
    if (!sanitized || isInternalStorageOrAssetUrl(sanitized)) continue;
    const key = canonicalDedupeKey(sanitized);
    if (seen.has(key)) continue;
    seen.add(key);

    results.push({
      label: buildReadableLinkLabel(sanitized),
      url: sanitized,
      kind: inferLinkKind(sanitized),
      domain: formatLinkDomain(sanitized),
      source: 'prompt',
      approvedForPublic: true,
      visibility: 'public',
    });
  }

  return results;
}

export interface StudioCreatorLinkInput {
  promptText?: string | null;
  referenceMediaItems?: Array<{
    url?: string;
    title?: string;
    description?: string;
    domain?: string;
    thumbnailUrl?: string;
    type?: string;
  }>;
  studioMediaItems?: Array<{
    url?: string;
    sourceUrl?: string;
    mimeType?: string;
    name?: string;
    subjectContext?: string;
    type?: string;
  }>;
  existingLinks?: ZineFeaturedLink[];
}

/**
 * Collects, sanitizes, and deduplicates creator-dropped links from the Studio
 * Link modal, URI media attachments, and URLs written directly in the prompt.
 */
export function extractStudioCreatorLinks(input: StudioCreatorLinkInput): ZineFeaturedLink[] {
  const collected: ZineFeaturedLink[] = [];
  const byKey = new Map<string, ZineFeaturedLink>();

  const upsert = (candidate: ZineFeaturedLink) => {
    const sanitizedUrl = sanitizeExternalHttpUrl(candidate.url);
    if (!sanitizedUrl || isInternalStorageOrAssetUrl(sanitizedUrl)) return;
    const key = canonicalDedupeKey(sanitizedUrl);
    const domain = candidate.domain?.trim() || formatLinkDomain(sanitizedUrl);
    const label = buildReadableLinkLabel(sanitizedUrl, candidate.label);
    const safeThumbnail = sanitizeExternalHttpUrl(candidate.thumbnailUrl) || undefined;
    const description = candidate.description?.trim()?.slice(0, 220) || undefined;
    const kind = candidate.kind || inferLinkKind(sanitizedUrl);

    const existing = byKey.get(key);
    if (!existing) {
      const entry: ZineFeaturedLink = {
        label,
        url: sanitizedUrl,
        kind,
        domain,
        ...(description ? { description } : {}),
        ...(safeThumbnail ? { thumbnailUrl: safeThumbnail } : {}),
        ...(candidate.source ? { source: candidate.source } : {}),
        approvedForPublic: candidate.approvedForPublic ?? true,
        visibility: candidate.visibility || 'public',
      };
      byKey.set(key, entry);
      collected.push(entry);
    } else {
      // Enrich an earlier bare URL with richer metadata if available
      if (existing.label === existing.domain && label !== domain) {
        existing.label = label;
      }
      if (!existing.description && description) {
        existing.description = description;
      }
      if (!existing.thumbnailUrl && safeThumbnail) {
        existing.thumbnailUrl = safeThumbnail;
      }
    }
  };

  // 1. Explicitly dropped Reference Links from Studio Link popover (highest fidelity metadata)
  if (Array.isArray(input.referenceMediaItems)) {
    for (const ref of input.referenceMediaItems) {
      if (!ref?.url) continue;
      upsert({
        label: ref.title || ref.url,
        url: ref.url,
        domain: ref.domain,
        description: ref.description,
        thumbnailUrl: ref.thumbnailUrl,
        kind: inferLinkKind(ref.url, ref.type),
        source: 'studio_link',
        approvedForPublic: true,
        visibility: 'public',
      });
    }
  }

  // 2. Studio media items that carry an external URI
  if (Array.isArray(input.studioMediaItems)) {
    for (const item of input.studioMediaItems) {
      const candidateUrl = item?.sourceUrl || (item?.mimeType === 'text/uri-list' ? item?.url : undefined);
      if (!candidateUrl) continue;
      upsert({
        label: item.name || candidateUrl,
        url: candidateUrl,
        description: item.subjectContext,
        kind: inferLinkKind(candidateUrl, item.type),
        source: 'studio_link',
        approvedForPublic: true,
        visibility: 'public',
      });
    }
  }

  // 3. URLs dropped directly inside the Studio prompt text
  for (const promptLink of extractLinksFromText(input.promptText)) {
    upsert(promptLink);
  }

  // 4. Existing curated/attached externalLinks
  if (Array.isArray(input.existingLinks)) {
    for (const link of input.existingLinks) {
      if (!link?.url || link.isPrivate || link.visibility === 'private') continue;
      upsert({
        ...link,
        source: link.source || 'curated',
      });
    }
  }

  return collected.slice(0, 12);
}

/**
 * Resolves all creator/featured links for display in both Zine Read View and Monograph View.
 * Automatically merges top-level `externalLinks`, `content.externalLinks`, and (for legacy zines)
 * any external URLs present in `content.seedPrompt`.
 */
export function resolveZineFeaturedLinks(
  zine?: Partial<ZineMetadata> | null,
  manifestExternalLinks?: ZineFeaturedLink[] | null
): ZineFeaturedLink[] {
  const existingLinks: ZineFeaturedLink[] = [];

  if (Array.isArray(manifestExternalLinks)) {
    existingLinks.push(...manifestExternalLinks);
  }
  if (Array.isArray(zine?.externalLinks)) {
    existingLinks.push(...(zine.externalLinks as ZineFeaturedLink[]));
  }
  if (Array.isArray((zine?.content as any)?.externalLinks)) {
    existingLinks.push(...((zine?.content as any).externalLinks as ZineFeaturedLink[]));
  }

  return extractStudioCreatorLinks({
    existingLinks,
    promptText: zine?.content?.seedPrompt || '',
  });
}

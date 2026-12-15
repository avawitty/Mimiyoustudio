import type { PublicationVisibility, ZineMetadata } from '../types';
import { projectPublicAperture } from './publicAperture';
import { CANONICAL_MIMI_ORIGIN, normalizeCanonicalPublicationSlug } from './semanticGraph';
import { extractDiscoveryKeywords } from './unlistedDiscoveryIndex';

export type ShareCardRenderMode = 'editorial' | 'native';
export type ShareCardAspect = 'portrait' | 'landscape' | 'story';

export const GLOBAL_FALLBACK_OG_IMAGE = `${CANONICAL_MIMI_ORIGIN}/opengraph.png`;
export const GLOBAL_FALLBACK_OG_WIDTH = 2400;
export const GLOBAL_FALLBACK_OG_HEIGHT = 1260;
export const GLOBAL_FALLBACK_OG_ALT =
  'Mimi Studio — Aesthetic Intelligence. Artistic expression is a body of knowledge.';

export const SHARE_CARD_DIMENSIONS: Record<
  ShareCardAspect,
  { width: number; height: number }
> = {
  portrait: { width: 1200, height: 1600 },
  landscape: { width: 1200, height: 630 },
  story: { width: 1080, height: 1920 },
};

export interface PublicationRecordLike {
  slug?: string;
  visibility?: PublicationVisibility | string;
  version?: number;
  publishedAt?: string;
  canonicalUrl?: string;
  livePath?: string | null;
  shareToken?: string;
  allowSearchIndexing?: boolean;
  searchKeywords?: string[];
}

export interface ResolvedEditionShareMetadata {
  editionId: string;
  routeKey: string;
  publicationState: 'public' | 'unlisted';
  allowSearchIndexing: boolean;
  title: string;
  ogTitle: string;
  description: string;
  creatorAttribution: string;
  editionLabel: string;
  editionNumberLabel: string;
  lineageSummary: string;
  provenanceLine: string;
  keywords: string[];
  publishedAt?: string;
  approvedCoverUrl: string | null;
  hasApprovedCover: boolean;
  coverVersion: string;
  canonicalUrl: string;
  shareUrl: string;
  renderMode: ShareCardRenderMode;
  aspect: ShareCardAspect;
  ogImageUrl: string;
  ogImageWidth: number;
  ogImageHeight: number;
  ogImageAlt: string;
  ogType: 'article';
  twitterCard: 'summary_large_image';
  robots: 'index, follow, max-image-preview:large' | 'noindex, nofollow, noarchive';
}

export function normalizeShareCardMode(raw?: unknown): ShareCardRenderMode {
  const val = String(raw || '').trim().toLowerCase();
  return val === 'native' ? 'native' : 'editorial';
}

export function normalizeShareCardAspect(raw?: unknown): ShareCardAspect {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'landscape' || val === '1200x630' || val === 'og' || val === 'wide') {
    return 'landscape';
  }
  if (val === 'story' || val === '9:16' || val === '9x16' || val === 'vertical' || val === '1080x1920') {
    return 'story';
  }
  return 'portrait';
}

/**
 * Strips any bracketed system/prompt prefixes and collapses whitespace so
 * link-preview titles and descriptions always read like clean editorial copy.
 */
export function sanitizeShareText(raw: unknown, maxLen: number): string {
  const str = String(raw ?? '')
    .replace(/\[[A-Z0-9 _:/|-]{3,}\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!str) return '';
  if (str.length <= maxLen) return str;
  const sliced = str.slice(0, Math.max(1, maxLen - 1));
  const lastSpace = sliced.lastIndexOf(' ');
  const base = lastSpace > maxLen * 0.6 ? sliced.slice(0, lastSpace) : sliced;
  return `${base.replace(/[,.;:!?-]+$/, '').trim()}…`;
}

export function escapeHtmlAttribute(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Validates that a candidate cover image string is safe and renderable
 * (either an https/http URL, a safe local /assets or /images path, or an inline raster/SVG image data URI).
 */
export function isValidCoverImageCandidate(candidate: unknown): candidate is string {
  if (typeof candidate !== 'string') return false;
  const trimmed = candidate.trim();
  if (!trimmed || trimmed.length < 4) return false;
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (
    (trimmed.startsWith('/assets/') || trimmed.startsWith('/images/')) &&
    !trimmed.includes('..') &&
    !trimmed.includes('\\')
  ) {
    return true;
  }
  if (/^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,[A-Za-z0-9+/=\s]+$/i.test(trimmed)) {
    return true;
  }
  return false;
}

/**
 * Resolves the edition's approved cover artwork strictly from Public Aperture allowlisted fields.
 */
export function resolveApprovedCoverUrl(
  zine: ZineMetadata | Record<string, any> | null | undefined
): string | null {
  if (!zine || typeof zine !== 'object') return null;
  const z = zine as Record<string, any>;
  const content = (z.content || {}) as Record<string, any>;

  const directCandidates: unknown[] = [
    z.coverImageUrl,
    content.coverMediaUrl,
    z.mediaBindings?.coverPlateUrl,
  ];
  for (const candidate of directCandidates) {
    if (isValidCoverImageCandidate(candidate)) {
      return candidate.trim();
    }
  }

  const pages = Array.isArray(content.pages) ? content.pages : [];
  // Prefer an explicit cover page if present
  for (const page of pages) {
    if (String(page?.layoutType || '').toLowerCase() === 'cover') {
      const pageUrl = page?.imageUrl || page?.originalMediaUrl;
      if (isValidCoverImageCandidate(pageUrl)) {
        return pageUrl.trim();
      }
    }
  }
  // Fall back to the first approved public plate image
  for (const page of pages) {
    const pageUrl = page?.imageUrl || page?.originalMediaUrl;
    if (isValidCoverImageCandidate(pageUrl)) {
      return pageUrl.trim();
    }
  }

  return null;
}

/**
 * Deterministic isomorphic 16-char hex fingerprint (dual 32-bit FNV-1a) for cover cache versioning.
 * Changes immediately whenever the approved cover artwork, title, attribution, or revision changes.
 */
export function computeCoverVersion(input: {
  coverUrl: string | null;
  title: string;
  creatorAttribution: string;
  revision?: number | string | null;
  publicationVersion?: number | null;
  provenanceLine?: string | null;
}): string {
  const payload = [
    input.coverUrl || 'global-fallback',
    input.title || '',
    input.creatorAttribution || '',
    String(input.revision ?? ''),
    String(input.publicationVersion ?? ''),
    String(input.provenanceLine ?? ''),
  ].join('\u001f');

  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < payload.length; i += 1) {
    const c = payload.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= (c + i) & 0xff;
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  h1 ^= h1 >>> 16;
  h2 ^= h2 >>> 13;
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`.slice(
    0,
    12
  );
}

function resolvePublicCreatorAttribution(zine: ZineMetadata): string {
  const explicitCredit = sanitizeShareText(zine.authorCredit, 72);
  if (explicitCredit) return explicitCredit;

  const rawHandle = String(zine.userHandle || '')
    .trim()
    .replace(/^@+/, '');
  if (
    rawHandle &&
    rawHandle.toLowerCase() !== 'curator' &&
    rawHandle.toLowerCase() !== 'anonymous' &&
    !rawHandle.includes('@')
  ) {
    return `@${rawHandle}`;
  }

  return 'Mimi Studio';
}

function resolveEditionLabel(zine: ZineMetadata, publicationState: 'public' | 'unlisted'): string {
  if (zine.edition === 'foundational') return 'FOUNDATIONAL FOLIO';
  if (zine.edition === 'staple') return 'ARCHIVAL EDITION';
  if (publicationState === 'unlisted') return 'SHARED EDITION';
  const tone = sanitizeShareText(zine.tone, 24);
  return tone ? `${tone.toUpperCase()} EDITION` : 'EDITORIAL EDITION';
}

/**
 * Formats a concise, strictly public-safe provenance line (edition number + lineage/reference counts)
 * so edition lineage travels cleanly on off-platform Editorial Share Cards without exposing private data.
 */
export function buildEditionShareProvenanceLine(params: {
  revisionNumber?: number | null;
  approvedReferencesCount?: number;
  predecessorCount?: number;
  plateCount?: number;
}): {
  editionNumberLabel: string;
  lineageSummary: string;
  provenanceLine: string;
} {
  const rev =
    typeof params.revisionNumber === 'number' && params.revisionNumber > 0
      ? Math.floor(params.revisionNumber)
      : 1;
  const editionNumberLabel = `EDITION ${String(rev).padStart(3, '0')}`;
  const lineageParts: string[] = [];

  const refs = Math.max(0, Math.floor(params.approvedReferencesCount || 0));
  const preds = Math.max(0, Math.floor(params.predecessorCount || 0));
  const plates = Math.max(0, Math.floor(params.plateCount || 0));

  if (refs > 0) {
    lineageParts.push(`${refs} APPROVED ${refs === 1 ? 'REFERENCE' : 'REFERENCES'}`);
  }
  if (preds > 0) {
    lineageParts.push(`CONTINUES ${preds} ${preds === 1 ? 'EDITION' : 'EDITIONS'}`);
  }
  if (lineageParts.length === 0) {
    lineageParts.push(
      plates > 0 ? `${plates} SEQUENCED ${plates === 1 ? 'PLATE' : 'PLATES'}` : 'ORIGINAL MONOGRAPH'
    );
  }

  const lineageSummary = lineageParts.join(' · ');
  const provenanceLine = sanitizeShareText(`${editionNumberLabel} · ${lineageSummary}`, 76);
  return { editionNumberLabel, lineageSummary, provenanceLine };
}

function normalizeOrigin(rawOrigin?: string | null): string {
  const trimmed = String(rawOrigin || '').trim().replace(/\/+$/, '');
  if (/^https?:\/\/[^/\s]+$/i.test(trimmed)) return trimmed;
  return CANONICAL_MIMI_ORIGIN;
}

/**
 * Resolves canonical Open Graph & Twitter share metadata strictly from a Public Aperture
 * projected edition record. Returns `null` for private, clique, draft, or invalid records.
 */
export function resolveEditionShareMetadata(params: {
  zine: ZineMetadata | Record<string, any> | null | undefined;
  publication?: PublicationRecordLike | null;
  routeKey: string;
  assetOrigin?: string | null;
  canonicalOrigin?: string | null;
  mode?: ShareCardRenderMode;
  aspect?: ShareCardAspect;
}): ResolvedEditionShareMetadata | null {
  const { zine: rawZine, publication } = params;
  if (!rawZine || typeof rawZine !== 'object') return null;

  const rawVisibility = String(
    publication?.visibility ?? (rawZine as any).visibility ?? ''
  )
    .trim()
    .toLowerCase();

  if (rawVisibility !== 'public' && rawVisibility !== 'unlisted') {
    return null;
  }

  const publicationState: 'public' | 'unlisted' =
    rawVisibility === 'unlisted' ? 'unlisted' : 'public';

  // Enforce Public Aperture projection defense-in-depth so private workspace fields can never leak
  const apertureProjection = projectPublicAperture(rawZine, { visibility: publicationState });
  const projectedZine =
    (rawZine as any).userId === 'public_edition'
      ? (rawZine as ZineMetadata)
      : apertureProjection.zine;

  const cleanRouteKey = String(params.routeKey || '')
    .replace(/^\/?(z|s)\//, '')
    .trim();
  if (!cleanRouteKey) return null;

  const canonicalSlug =
    publicationState === 'public'
      ? normalizeCanonicalPublicationSlug(
          publication?.slug || projectedZine.slug || cleanRouteKey
        ) || cleanRouteKey
      : cleanRouteKey;

  // For unlisted tokens, the routeKey MUST stay the share token (never substitute a slug)
  const routeKey = publicationState === 'public' ? canonicalSlug : cleanRouteKey;

  const title =
    sanitizeShareText(projectedZine.title || projectedZine.content?.title, 110) ||
    'Untitled Edition';
  const ogTitle = /mimi::you/i.test(title) ? title : `${title} — Mimi::you`;

  const description =
    sanitizeShareText(
      projectedZine.abstract ||
        projectedZine.subtitle ||
        projectedZine.content?.oracular_mirror ||
        projectedZine.content?.expanded_reflection ||
        (publicationState === 'unlisted'
          ? 'Shared editorial monograph on Mimi::you.'
          : 'Editorial monograph published on Mimi::you.'),
      190
    ) || 'Editorial monograph published on Mimi::you.';

  const creatorAttribution = resolvePublicCreatorAttribution(projectedZine);
  const editionLabel = resolveEditionLabel(projectedZine, publicationState);
  const approvedCoverUrl = resolveApprovedCoverUrl(projectedZine);
  const hasApprovedCover = Boolean(approvedCoverUrl);

  const predecessorCount = Array.isArray(projectedZine.relatedPublicationIds)
    ? projectedZine.relatedPublicationIds.filter(Boolean).length
    : 0;
  const { editionNumberLabel, lineageSummary, provenanceLine } =
    buildEditionShareProvenanceLine({
      revisionNumber: projectedZine.revisionNumber ?? publication?.version ?? 1,
      approvedReferencesCount: apertureProjection.apertureReport.disclosedSourcesCount,
      predecessorCount,
      plateCount: Array.isArray(projectedZine.content?.pages)
        ? projectedZine.content.pages.length
        : 0,
    });

  const coverVersion = computeCoverVersion({
    coverUrl: approvedCoverUrl,
    title,
    creatorAttribution,
    revision: projectedZine.revisionNumber ?? (projectedZine as any).revisionId ?? null,
    publicationVersion: publication?.version ?? null,
    provenanceLine,
  });

  const renderMode = normalizeShareCardMode(params.mode);
  const aspect = normalizeShareCardAspect(params.aspect);

  const canonicalBase = normalizeOrigin(params.canonicalOrigin || CANONICAL_MIMI_ORIGIN);
  const assetBase = normalizeOrigin(params.assetOrigin || canonicalBase);

  const canonicalUrl =
    publicationState === 'public'
      ? `${canonicalBase}/z/${encodeURIComponent(canonicalSlug)}`
      : `${assetBase}/s/${encodeURIComponent(routeKey)}`;
  const shareUrl =
    publicationState === 'public'
      ? `${assetBase}/z/${encodeURIComponent(canonicalSlug)}`
      : `${assetBase}/s/${encodeURIComponent(routeKey)}`;

  const dims = SHARE_CARD_DIMENSIONS[aspect];
  const ogImageUrl = hasApprovedCover
    ? `${assetBase}/api/publications/${encodeURIComponent(routeKey)}/og-image?mode=${renderMode}&aspect=${aspect}&v=${coverVersion}`
    : GLOBAL_FALLBACK_OG_IMAGE;

  const ogImageWidth = hasApprovedCover
    ? dims.width
    : GLOBAL_FALLBACK_OG_WIDTH;
  const ogImageHeight = hasApprovedCover
    ? dims.height
    : GLOBAL_FALLBACK_OG_HEIGHT;

  const ogImageAlt = hasApprovedCover
    ? /mimi/i.test(creatorAttribution)
      ? `${title} by ${creatorAttribution}`
      : `${title} by ${creatorAttribution} — Mimi Studio`
    : GLOBAL_FALLBACK_OG_ALT;

  // Strictly enforce indexing architecture: ONLY public Proscenium (/z/) editions are indexable.
  // Unlisted (/s/) editions preserve social sharing cards but are ALWAYS noindex, nofollow, noarchive.
  const allowSearchIndexing = publicationState === 'public';
  const keywords = allowSearchIndexing
    ? Array.isArray(publication?.searchKeywords) && publication.searchKeywords.length > 0
      ? publication.searchKeywords.slice(0, 16)
      : extractDiscoveryKeywords(projectedZine, 12)
    : [];

  return {
    editionId: String(projectedZine.id || routeKey),
    routeKey,
    publicationState,
    allowSearchIndexing,
    title,
    ogTitle,
    description,
    creatorAttribution,
    editionLabel,
    editionNumberLabel,
    lineageSummary,
    provenanceLine,
    keywords,
    publishedAt: publication?.publishedAt,
    approvedCoverUrl,
    hasApprovedCover,
    coverVersion,
    canonicalUrl,
    shareUrl,
    renderMode,
    aspect,
    ogImageUrl,
    ogImageWidth,
    ogImageHeight,
    ogImageAlt,
    ogType: 'article',
    twitterCard: 'summary_large_image',
    robots: allowSearchIndexing
      ? 'index, follow, max-image-preview:large'
      : 'noindex, nofollow, noarchive',
  };
}

function replaceOrInsertMeta(
  html: string,
  attrName: 'name' | 'property',
  attrValue: string,
  content: string
): string {
  const escaped = escapeHtmlAttribute(content);
  const tag = `<meta ${attrName}="${attrValue}" content="${escaped}" />`;
  const escapedKey = attrValue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(
    `<meta\\s+${attrName}=["']${escapedKey}["'][^>]*\\/?>`,
    'i'
  );
  if (pattern.test(html)) {
    return html.replace(pattern, tag);
  }
  return html.replace(/<\/head>/i, `    ${tag}\n  </head>`);
}

/**
 * Rewrites HTML `<head>` Open Graph, Twitter Card, Pinterest Rich Pin, title, description,
 * canonical (for public `/z/` only), and robots tags for a resolved edition.
 */
export function applyShareMetadataToHtml(
  html: string,
  meta: ResolvedEditionShareMetadata,
  extraHeadTags: string[] = []
): string {
  let next = html;

  const escapedTitle = escapeHtmlAttribute(meta.ogTitle);
  if (/<title>[\s\S]*?<\/title>/i.test(next)) {
    next = next.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapedTitle}</title>`);
  } else {
    next = next.replace(/<\/head>/i, `    <title>${escapedTitle}</title>\n  </head>`);
  }

  // Canonical link strictly for public Proscenium (/z/{slug}) editions; omit canonical on unlisted (/s/) links
  if (meta.publicationState === 'public') {
    const canonicalTag = `<link rel="canonical" href="${escapeHtmlAttribute(meta.canonicalUrl)}" />`;
    if (/<link\s+rel=["']canonical["'][^>]*\/?>/i.test(next)) {
      next = next.replace(/<link\s+rel=["']canonical["'][^>]*\/?>/i, canonicalTag);
    } else {
      next = next.replace(/<\/head>/i, `    ${canonicalTag}\n  </head>`);
    }
  } else {
    next = next.replace(/<link\s+rel=["']canonical["'][^>]*\/?>\s*/gi, '');
  }

  next = replaceOrInsertMeta(next, 'name', 'description', meta.description);
  next = replaceOrInsertMeta(next, 'property', 'og:type', meta.ogType);
  next = replaceOrInsertMeta(next, 'property', 'og:site_name', 'Mimi::you');
  next = replaceOrInsertMeta(next, 'property', 'og:locale', 'en_US');
  next = replaceOrInsertMeta(next, 'property', 'og:title', meta.ogTitle);
  next = replaceOrInsertMeta(next, 'property', 'og:description', meta.description);
  next = replaceOrInsertMeta(next, 'property', 'og:url', meta.canonicalUrl);
  next = replaceOrInsertMeta(next, 'property', 'og:image', meta.ogImageUrl);
  next = replaceOrInsertMeta(next, 'property', 'og:image:type', 'image/png');
  if (meta.creatorAttribution) {
    next = replaceOrInsertMeta(next, 'property', 'article:author', meta.creatorAttribution);
  }
  if (meta.renderMode === 'native' && meta.hasApprovedCover) {
    next = next
      .replace(/<meta\s+property=["']og:image:width["'][^>]*\/?>\s*/i, '')
      .replace(/<meta\s+property=["']og:image:height["'][^>]*\/?>\s*/i, '');
  } else {
    next = replaceOrInsertMeta(next, 'property', 'og:image:width', String(meta.ogImageWidth));
    next = replaceOrInsertMeta(next, 'property', 'og:image:height', String(meta.ogImageHeight));
  }
  next = replaceOrInsertMeta(next, 'property', 'og:image:alt', meta.ogImageAlt);

  if (meta.ogImageUrl.startsWith('https://')) {
    next = replaceOrInsertMeta(next, 'property', 'og:image:secure_url', meta.ogImageUrl);
  }

  next = replaceOrInsertMeta(next, 'name', 'twitter:card', meta.twitterCard);
  next = replaceOrInsertMeta(next, 'name', 'twitter:title', meta.ogTitle);
  next = replaceOrInsertMeta(next, 'name', 'twitter:description', meta.description);
  next = replaceOrInsertMeta(next, 'name', 'twitter:image', meta.ogImageUrl);
  next = replaceOrInsertMeta(next, 'name', 'twitter:image:alt', meta.ogImageAlt);

  if (meta.allowSearchIndexing && meta.keywords.length > 0) {
    next = replaceOrInsertMeta(next, 'name', 'keywords', meta.keywords.join(', '));
  } else {
    next = next.replace(/<meta\s+name=["']keywords["'][^>]*\/?>\s*/gi, '');
  }
  if (meta.allowSearchIndexing && meta.publishedAt) {
    next = replaceOrInsertMeta(next, 'property', 'article:published_time', meta.publishedAt);
    next = replaceOrInsertMeta(next, 'property', 'article:modified_time', meta.publishedAt);
  }

  next = replaceOrInsertMeta(
    next,
    'name',
    'robots',
    meta.robots || (meta.allowSearchIndexing ? 'index, follow, max-image-preview:large' : 'noindex, nofollow, noarchive')
  );

  const articleTags =
    meta.allowSearchIndexing && meta.keywords.length > 0
      ? meta.keywords
          .slice(0, 6)
          .map((tag) => `<meta property="article:tag" content="${escapeHtmlAttribute(tag)}" />`)
      : [];
  const combinedExtra = [...articleTags, ...extraHeadTags];

  if (combinedExtra.length > 0) {
    next = next.replace(/<\/head>/i, `    ${combinedExtra.join('\n    ')}\n  </head>`);
  }

  return next;
}

/**
 * Ensures any HTML response for a missing, private, or revoked route carries explicit
 * `noindex, nofollow, noarchive` directives and removes stale publication schema tags.
 */
export function applyUnavailablePublicationHead(html: string): string {
  let next = html
    .replace(/<script\s+id=["']mimi-publication-schema["'][\s\S]*?<\/script>\s*/gi, '')
    .replace(/<link\s+rel=["']canonical["'][^>]*\/?>\s*/gi, '');
  next = replaceOrInsertMeta(next, 'name', 'robots', 'noindex, nofollow, noarchive');
  return next;
}

function escapeHtmlText(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Builds a clean, semantic server-rendered editorial HTML snapshot for public Proscenium
 * `/z/:slug` editions so search engine crawlers receive real editorial structure, prose,
 * image alt text, author attribution, and internal navigation before client React mounts.
 *
 * Strictly projects through Public Aperture and escapes every interpolated string.
 */
export function buildServerRenderedEditorialHtml(
  rawZine: ZineMetadata | Record<string, any>,
  meta: ResolvedEditionShareMetadata
): string {
  const safeZine =
    (rawZine as any)?.userId === 'public_edition'
      ? (rawZine as ZineMetadata)
      : projectPublicAperture(rawZine, { visibility: 'public' }).zine;

  const subtitle = sanitizeShareText(safeZine.subtitle || '', 220);
  const abstractText = sanitizeShareText(
    safeZine.abstract ||
      safeZine.content?.oracular_mirror ||
      safeZine.content?.expanded_reflection ||
      meta.description,
    600
  );
  const reflectionText = sanitizeShareText(safeZine.content?.expanded_reflection || '', 1200);
  const pages = Array.isArray(safeZine.content?.pages) ? safeZine.content.pages.slice(0, 24) : [];

  const coverUrl =
    meta.approvedCoverUrl && /^https?:\/\//i.test(meta.approvedCoverUrl)
      ? meta.approvedCoverUrl
      : meta.ogImageUrl;

  const pageSections = pages
    .map((page: any, idx: number) => {
      const heading = sanitizeShareText(page?.heading || page?.title || '', 140);
      const body = sanitizeShareText(page?.bodyCopy || page?.caption || '', 1000);
      const pullQuote = sanitizeShareText(page?.pullQuote || '', 280);
      const imgAlt = sanitizeShareText(
        page?.imageCaption || heading || `${meta.title} — Plate ${idx + 1}`,
        180
      );
      const rawImg = page?.imageUrl || page?.originalMediaUrl;
      const safeImg =
        typeof rawImg === 'string' && /^https?:\/\//i.test(rawImg.trim())
          ? rawImg.trim()
          : null;

      if (!heading && !body && !pullQuote && !safeImg) return '';

      return [
        `<section data-mimi-ssr-plate="${idx + 1}">`,
        heading ? `  <h2>${escapeHtmlText(heading)}</h2>` : '',
        safeImg
          ? `  <figure><img src="${escapeHtmlAttribute(safeImg)}" alt="${escapeHtmlAttribute(imgAlt)}" loading="lazy" />${
              page?.imageCaption
                ? `<figcaption>${escapeHtmlText(sanitizeShareText(page.imageCaption, 220))}</figcaption>`
                : ''
            }</figure>`
          : '',
        pullQuote ? `  <blockquote>${escapeHtmlText(pullQuote)}</blockquote>` : '',
        body ? `  <p>${escapeHtmlText(body)}</p>` : '',
        `</section>`,
      ]
        .filter(Boolean)
        .join('\n');
    })
    .filter(Boolean)
    .join('\n');

  const dateHtml = meta.publishedAt
    ? `<time datetime="${escapeHtmlAttribute(meta.publishedAt)}">${escapeHtmlText(
        meta.publishedAt.slice(0, 10)
      )}</time>`
    : '';

  const tagsHtml =
    meta.keywords.length > 0
      ? `<ul aria-label="Editorial topics">${meta.keywords
          .slice(0, 10)
          .map((kw) => `<li>${escapeHtmlText(kw)}</li>`)
          .join('')}</ul>`
      : '';

  return [
    `<main data-mimi-ssr-edition="true" data-mimi-slug="${escapeHtmlAttribute(meta.routeKey)}">`,
    `  <nav aria-label="Breadcrumb">`,
    `    <a href="/">Mimi::you</a> / <a href="/explore">Proscenium</a> / <span>${escapeHtmlText(meta.title)}</span>`,
    `  </nav>`,
    `  <article itemscope itemtype="https://schema.org/Article">`,
    `    <header>`,
    `      <p>${escapeHtmlText(meta.editionLabel)} · ${escapeHtmlText(meta.provenanceLine)}</p>`,
    `      <h1 itemprop="headline">${escapeHtmlText(meta.title)}</h1>`,
    subtitle ? `      <p itemprop="alternativeHeadline">${escapeHtmlText(subtitle)}</p>` : '',
    `      <p>By <span itemprop="author">${escapeHtmlText(meta.creatorAttribution)}</span>${dateHtml ? ` · ${dateHtml}` : ''}</p>`,
    coverUrl
      ? `      <figure><img itemprop="image" src="${escapeHtmlAttribute(coverUrl)}" alt="${escapeHtmlAttribute(meta.ogImageAlt)}" /></figure>`
      : '',
    abstractText ? `      <p itemprop="description">${escapeHtmlText(abstractText)}</p>` : '',
    `    </header>`,
    reflectionText && reflectionText !== abstractText
      ? `    <section itemprop="articleBody"><p>${escapeHtmlText(reflectionText)}</p></section>`
      : '',
    pageSections,
    tagsHtml ? `    <footer>${tagsHtml}</footer>` : '',
    `  </article>`,
    `  <footer>`,
    `    <a href="/explore">Explore the Mimi::you Proscenium</a> · <a href="/about">About Mimi::you</a>`,
    `  </footer>`,
    `</main>`,
  ]
    .filter(Boolean)
    .join('\n');
}

/**
 * Injects the server-rendered editorial snapshot into `<div id="root">...</div>` so
 * crawlers parse complete semantic HTML while React cleanly takes over on client mount.
 */
export function injectServerRenderedEditionIntoRoot(html: string, ssrContent: string): string {
  if (!ssrContent) return html;
  const rootPattern = /<div\s+id=["']root["']\s*>\s*(?:<noscript>[\s\S]*?<\/noscript>\s*)?<\/div>/i;
  if (rootPattern.test(html)) {
    return html.replace(rootPattern, `<div id="root">\n${ssrContent}\n</div>`);
  }
  return html;
}

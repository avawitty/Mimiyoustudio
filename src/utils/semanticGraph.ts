import type {
  EditReport,
  PublicationEditionManifest,
  PublicationVisibility,
  ZineMetadata,
} from '../types';
import { projectPublicAperture } from './publicAperture';
import { formatCanonicalRef } from './canonicalEntityRef';

/**
 * Canonical Mimi::you Semantic Graph Builder (MIMI-02 & MIMI-03)
 * Single source of truth for:
 * 1. Canonical site-level JSON-LD identifiers on https://www.mimi.you
 * 2. Public Proscenium PublicationIssue JSON-LD (/z/{slug}#publication) linked to #periodical, #organization, and #application
 * 3. Export Chamber Semantic Edition (.jsonld) with strict public + persisted eligibility gating
 * 4. Embed Preview Simulator JSON-LD snippet (no duplicate schema generators)
 */

export const CANONICAL_MIMI_ORIGIN = 'https://www.mimi.you';

export const CANONICAL_SITE_IDS = {
  website: `${CANONICAL_MIMI_ORIGIN}/#website`,
  application: `${CANONICAL_MIMI_ORIGIN}/#application`,
  organization: `${CANONICAL_MIMI_ORIGIN}/#organization`,
  periodical: `${CANONICAL_MIMI_ORIGIN}/#periodical`,
  webpage: `${CANONICAL_MIMI_ORIGIN}/#webpage`,
  aestheticIntelligence: `${CANONICAL_MIMI_ORIGIN}/#aesthetic-intelligence`,
} as const;

export interface SemanticEditionEligibilityInput {
  visibility?: PublicationVisibility | string | null;
  slug?: string | null;
  isPersisted?: boolean;
  publishedUrl?: string | null;
  title?: string | null;
  allowSearchIndexing?: boolean;
}

export interface SemanticEditionEligibilityResult {
  eligible: boolean;
  reasons: string[];
  canonicalSlug: string | null;
  canonicalUrl: string | null;
  publicationId: string | null;
}

export function normalizeCanonicalPublicationSlug(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw
    .trim()
    .replace(/^https?:\/\/[^/]+/i, '')
    .replace(/^\/?(z|s)\//i, '')
    .replace(/#.*$/, '')
    .replace(/\?.*$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/(^-|-$)/g, '');
  if (!cleaned || cleaned.length < 2) return null;
  return cleaned;
}

export function buildCanonicalPublicationUrl(slug: string): string {
  const normalized = normalizeCanonicalPublicationSlug(slug) || 'edition';
  return `${CANONICAL_MIMI_ORIGIN}/z/${normalized}`;
}

export function buildCanonicalPublicationId(slug: string): string {
  return `${buildCanonicalPublicationUrl(slug)}#publication`;
}

/**
 * Privacy and persistence eligibility gate for Semantic Edition (.jsonld)
 * and search-indexed publication graphs.
 * ONLY persisted `public` Proscenium editions (`/z/{slug}`) qualify.
 * `unlisted` (`/s/{token}`), `private`, `draft`, and `clique` editions remain strictly blocked.
 */
export function evaluateSemanticEditionEligibility(
  input: SemanticEditionEligibilityInput
): SemanticEditionEligibilityResult {
  const reasons: string[] = [];
  const vis = String(input.visibility || '').trim().toLowerCase();

  if (vis !== 'public') {
    reasons.push(
      vis === 'unlisted'
        ? 'Unlisted circulation links (/s/) are excluded from search indexing and semantic JSON-LD. Publish publicly to the Proscenium (/z/{slug}) to emit semantic JSON-LD.'
        : vis
        ? `Edition visibility is "${vis}". Publish publicly to the Proscenium before emitting semantic JSON-LD.`
        : 'Edition visibility is unset or draft. Publish publicly before generating a Semantic Edition (.jsonld).'
    );
  }

  if (input.isPersisted !== true) {
    reasons.push(
      'Edition must be persisted to the publication registry before exporting a canonical Semantic Edition (.jsonld).'
    );
  }

  const isUnlistedTokenUrl =
    typeof input.publishedUrl === 'string' && /\/s\/shr_[A-Za-z0-9_-]{12,120}/i.test(input.publishedUrl);
  if (isUnlistedTokenUrl) {
    reasons.push('Unlisted token routes (/s/{token}) cannot be exported as search-indexable semantic JSON-LD.');
  }

  const canonicalSlug = normalizeCanonicalPublicationSlug(input.slug || input.publishedUrl);
  if (!canonicalSlug) {
    reasons.push('A valid canonical publication slug (/z/{slug}) is required.');
  }

  if (!input.title || !String(input.title).trim()) {
    reasons.push('Edition title is required for semantic publication metadata.');
  }

  const eligible = reasons.length === 0 && Boolean(canonicalSlug);
  const resolvedUrl =
    eligible && canonicalSlug ? buildCanonicalPublicationUrl(canonicalSlug) : null;

  return {
    eligible,
    reasons,
    canonicalSlug: eligible ? canonicalSlug : null,
    canonicalUrl: resolvedUrl,
    publicationId: resolvedUrl ? `${resolvedUrl}#publication` : null,
  };
}

export interface ApprovedPublicLineageLink {
  slug: string;
  title?: string;
  visibility: PublicationVisibility;
}

export interface ApprovedPublicCitationSource {
  title: string;
  url?: string;
  canonicalRef?: string;
  publicationPermission: boolean;
}

export interface PublicationSemanticSource {
  zine?: ZineMetadata | null;
  manifest?: PublicationEditionManifest | null;
  visibility?: PublicationVisibility | string | null;
  isPersisted?: boolean;
  publishedAt?: string | number | null;
  slug?: string | null;
  publishedUrl?: string | null;
  allowSearchIndexing?: boolean;
  approvedPredecessors?: ApprovedPublicLineageLink[];
  approvedCitations?: ApprovedPublicCitationSource[];
}

export interface CanonicalPublicationJsonLd {
  '@context': 'https://schema.org';
  '@graph': Array<Record<string, unknown>>;
}

function toIsoDate(value?: string | number | null): string | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  const date = typeof value === 'number' ? new Date(value) : new Date(String(value));
  if (Number.isNaN(date.getTime())) return undefined;
  return date.toISOString();
}

function collectApprovedPublicKeywords(
  zine?: ZineMetadata | null,
  manifest?: PublicationEditionManifest | null
): string[] {
  const candidates: string[] = [];
  if (Array.isArray(manifest?.disciplines)) candidates.push(...manifest.disciplines);
  if (Array.isArray(zine?.disciplines)) candidates.push(...zine.disciplines);
  if (Array.isArray(zine?.tags)) candidates.push(...zine.tags);
  if (Array.isArray(zine?.content?.researchIntelligence?.knowledgeDomains)) {
    candidates.push(...zine.content.researchIntelligence.knowledgeDomains);
  }
  if (manifest?.tone) candidates.push(String(manifest.tone));
  else if (zine?.tone) candidates.push(String(zine.tone));

  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const raw of candidates) {
    const val = String(raw || '').trim();
    if (!val || val.length > 64) continue;
    const lower = val.toLowerCase();
    // Never leak private/internal prefixes
    if (lower.startsWith('private') || lower.startsWith('draft') || lower.includes('@')) continue;
    if (!seen.has(lower)) {
      seen.add(lower);
      cleaned.push(val);
    }
    if (cleaned.length >= 12) break;
  }
  return cleaned;
}

function isPublicHttpImageUrl(url?: string | null): string | undefined {
  if (!url || typeof url !== 'string') return undefined;
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/assets/') || trimmed.startsWith('/images/')) {
    return `${CANONICAL_MIMI_ORIGIN}${trimmed}`;
  }
  // Never bloat or leak inline data URIs in semantic JSON-LD
  return undefined;
}

/**
 * Single canonical publication-to-JSON-LD builder shared by:
 * - Server-side `/z/:slug` HTML head metadata
 * - Client-side PublishedZineReader head sync
 * - Export Chamber Semantic Edition (.jsonld)
 *
 * Emits a `PublicationIssue` node at `https://www.mimi.you/z/{slug}#publication`
 * linked to Mimi's `Periodical` (`#periodical`), `Organization` (`#organization`),
 * and `WebApplication` (`#application`).
 *
 * Throws if the edition fails strict public + persisted eligibility checks.
 */
export function buildPublicPublicationJsonLd(
  source: PublicationSemanticSource
): CanonicalPublicationJsonLd {
  const rawZine = source.zine || null;
  const manifest = source.manifest || null;

  const effectiveVisibility =
    source.visibility ?? manifest?.visibility ?? rawZine?.visibility ?? (rawZine?.isPublic ? 'public' : 'private');
  const rawSlug = source.slug ?? manifest?.slug ?? rawZine?.slug ?? null;
  const rawTitle = manifest?.title ?? rawZine?.title ?? '';

  const eligibility = evaluateSemanticEditionEligibility({
    visibility: effectiveVisibility,
    slug: rawSlug,
    isPersisted: source.isPersisted,
    publishedUrl: source.publishedUrl ?? manifest?.publishedUrl,
    title: rawTitle,
    allowSearchIndexing: source.allowSearchIndexing,
  });

  if (!eligibility.eligible || !eligibility.canonicalUrl || !eligibility.publicationId) {
    throw new Error(eligibility.reasons[0] || 'Edition is not eligible for public semantic JSON-LD export.');
  }

  // Always pass through Public Aperture before projecting any zine fields
  const safeZine = rawZine
    ? projectPublicAperture(rawZine, { visibility: 'public' }).zine
    : null;

  const title = String(manifest?.title || safeZine?.title || rawTitle).trim();
  const subtitle = String(manifest?.subtitle || safeZine?.subtitle || '').trim() || undefined;
  const abstractText = String(
    manifest?.abstract ||
      safeZine?.abstract ||
      manifest?.description ||
      safeZine?.content?.expanded_reflection ||
      safeZine?.content?.oracular_mirror ||
      ''
  ).trim() || undefined;

  const genre = String(
    manifest?.tone || safeZine?.tone || (manifest?.edition ? `${manifest.edition} monograph` : 'Editorial Zine')
  ).trim();
  const keywords = collectApprovedPublicKeywords(safeZine, manifest);
  const datePublished = toIsoDate(
    source.publishedAt ??
      manifest?.publicationDate ??
      safeZine?.publicationDate ??
      manifest?.publishedAt ??
      safeZine?.timestamp
  );
  const dateModified = toIsoDate(manifest?.publishedAt ?? safeZine?.timestamp);
  const revisionNumber =
    typeof manifest?.revisionNumber === 'number'
      ? manifest.revisionNumber
      : typeof safeZine?.revisionNumber === 'number'
      ? safeZine.revisionNumber
      : 1;

  const publicCoverImage = isPublicHttpImageUrl(
    manifest?.coverMediaUrl || safeZine?.coverImageUrl || safeZine?.content?.coverMediaUrl
  );

  const authorCredit = String(
    manifest?.authorCredit || safeZine?.authorCredit || ''
  ).trim();
  const authorHandle = String(
    manifest?.authorHandle || safeZine?.userHandle || ''
  ).trim();
  const safeAuthorName =
    authorCredit ||
    (authorHandle && authorHandle !== 'subject_01' && authorHandle !== 'ghost_user'
      ? authorHandle.startsWith('@')
        ? authorHandle
        : `@${authorHandle}`
      : undefined);

  // Canonical URN identifier for cross-ledger interoperability (Edition Ledger only)
  const canonicalUrn = formatCanonicalRef({
    entityType: 'publication',
    id: eligibility.canonicalSlug || source.slug || safeZine?.id || 'edition',
    version: revisionNumber,
  });

  // Approved Continuum editorial lineage (ONLY explicitly public predecessors — never private drafts!)
  const approvedIsBasedOn = (source.approvedPredecessors || [])
    .filter((pred) => pred.visibility === 'public' && Boolean(normalizeCanonicalPublicationSlug(pred.slug)))
    .map((pred) => {
      const predSlug = normalizeCanonicalPublicationSlug(pred.slug)!;
      return {
        '@type': 'PublicationIssue',
        '@id': `${CANONICAL_MIMI_ORIGIN}/z/${predSlug}#publication`,
        identifier: formatCanonicalRef({ entityType: 'publication', id: predSlug }),
        url: `${CANONICAL_MIMI_ORIGIN}/z/${predSlug}`,
        ...(pred.title ? { name: pred.title.trim() } : {}),
      };
    });

  // Approved public source attribution (strictly public-permitted citations & public grounding URLs;
  // private Knowledge Ledger items and privateNotes are NEVER projected into JSON-LD)
  const publicCitationList: Array<Record<string, unknown>> = [];
  const seenCitationKeys = new Set<string>();

  for (const cit of source.approvedCitations || []) {
    if (!cit.publicationPermission) continue;
    const safeUrl = cit.url && /^https?:\/\//i.test(cit.url.trim()) ? cit.url.trim() : undefined;
    const key = safeUrl || cit.title.trim().toLowerCase();
    if (!key || seenCitationKeys.has(key)) continue;
    seenCitationKeys.add(key);
    publicCitationList.push({
      '@type': 'CreativeWork',
      name: cit.title.trim(),
      ...(safeUrl ? { url: safeUrl } : {}),
      // Only include canonicalRef if it is an Edition Ledger publication URN (never private Knowledge Ledger URN)
      ...(cit.canonicalRef && cit.canonicalRef.startsWith('urn:mimi:edition:publication:')
        ? { identifier: cit.canonicalRef }
        : {}),
    });
  }

  for (const entry of safeZine?.content?.concordanceManifest || []) {
    if (!entry?.publicationPermission) continue;
    const titleText = String(entry.title || '').trim();
    if (!titleText) continue;
    const key = titleText.toLowerCase();
    if (seenCitationKeys.has(key)) continue;
    seenCitationKeys.add(key);
    publicCitationList.push({
      '@type': 'CreativeWork',
      name: titleText,
      additionalType: entry.sourceType,
    });
  }

  const publicationNode: Record<string, unknown> = {
    '@type': 'PublicationIssue',
    additionalType: 'https://schema.org/Article',
    '@id': eligibility.publicationId,
    identifier: canonicalUrn,
    url: eligibility.canonicalUrl,
    mainEntityOfPage: eligibility.canonicalUrl,
    name: title,
    headline: title,
    ...(subtitle ? { alternativeHeadline: subtitle } : {}),
    ...(abstractText ? { abstract: abstractText, description: abstractText } : {}),
    genre,
    ...(keywords.length > 0 ? { keywords } : {}),
    inLanguage: 'en',
    issueNumber: String(revisionNumber),
    version: `rev-${revisionNumber}`,
    ...(datePublished ? { datePublished } : {}),
    ...(dateModified ? { dateModified } : {}),
    ...(publicCoverImage ? { image: publicCoverImage } : {}),
    ...(approvedIsBasedOn.length > 0 ? { isBasedOn: approvedIsBasedOn } : {}),
    ...(publicCitationList.length > 0 ? { citation: publicCitationList } : {}),
    ...(safeAuthorName
      ? {
          author: {
            '@type': 'Person',
            name: safeAuthorName,
          },
        }
      : {}),
    isPartOf: {
      '@id': CANONICAL_SITE_IDS.periodical,
    },
    publisher: {
      '@id': CANONICAL_SITE_IDS.organization,
    },
    isAccessibleForFree: true,
    sdPublisher: {
      '@id': CANONICAL_SITE_IDS.application,
    },
  };

  const breadcrumbNode: Record<string, unknown> = {
    '@type': 'BreadcrumbList',
    '@id': `${eligibility.canonicalUrl}#breadcrumb`,
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Mimi::you',
        item: `${CANONICAL_MIMI_ORIGIN}/`,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: 'Proscenium',
        item: `${CANONICAL_MIMI_ORIGIN}/explore`,
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: title,
        item: eligibility.canonicalUrl,
      },
    ],
  };

  return {
    '@context': 'https://schema.org',
    '@graph': [
      publicationNode,
      {
        '@type': 'Periodical',
        '@id': CANONICAL_SITE_IDS.periodical,
        name: 'mimi::you Proscenium',
        url: `${CANONICAL_MIMI_ORIGIN}/`,
        inLanguage: 'en',
        isPartOf: {
          '@id': CANONICAL_SITE_IDS.website,
        },
        publisher: {
          '@id': CANONICAL_SITE_IDS.organization,
        },
      },
      {
        '@type': 'WebApplication',
        '@id': CANONICAL_SITE_IDS.application,
        name: 'mimi::you',
        url: `${CANONICAL_MIMI_ORIGIN}/`,
        applicationCategory: 'DesignApplication',
        operatingSystem: 'Web',
        publisher: {
          '@id': CANONICAL_SITE_IDS.organization,
        },
      },
      {
        '@type': 'Organization',
        '@id': CANONICAL_SITE_IDS.organization,
        name: 'Mimi Studio',
        url: `${CANONICAL_MIMI_ORIGIN}/`,
      },
      breadcrumbNode,
    ],
  };
}

export interface SharedEditionSemanticSource {
  zine?: ZineMetadata | null;
  manifest?: PublicationEditionManifest | null;
  visibility?: PublicationVisibility | string | null;
  shareToken: string;
  shareUrl: string;
  publishedAt?: string | number | null;
  ogImageUrl?: string | null;
}

/**
 * Privacy-safe JSON-LD builder for authorized shared `/s/:shareToken` editions.
 * Projects strictly through Public Aperture, binds `@id` and `url` exclusively to the
 * shared `/s/:shareToken` capability URL, and omits public Proscenium directory (`Periodical`
 * and `/explore` breadcrumb) links so unlisted editions remain readable by AI assistants and
 * link-preview crawlers without joining the public search index.
 */
export function buildSharedEditionJsonLd(
  source: SharedEditionSemanticSource
): CanonicalPublicationJsonLd {
  const rawZine = source.zine || null;
  const manifest = source.manifest || null;

  const effectiveVisibility = String(
    source.visibility ?? manifest?.visibility ?? rawZine?.visibility ?? ''
  )
    .trim()
    .toLowerCase();

  if (effectiveVisibility !== 'unlisted' && effectiveVisibility !== 'public') {
    throw new Error('Only authorized unlisted or public shared editions may emit shared JSON-LD.');
  }

  const cleanToken = String(source.shareToken || '')
    .replace(/^\/?s\//i, '')
    .trim();
  const cleanShareUrl = String(source.shareUrl || '').trim();
  if (!cleanToken || !/^https?:\/\/[^/\s]+\/s\/[^\s#?]+/i.test(cleanShareUrl)) {
    throw new Error('A valid /s/:shareToken URL is required for shared edition JSON-LD.');
  }

  // Always enforce Public Aperture projection so private workspace fields can never leak
  const safeZine = rawZine
    ? projectPublicAperture(rawZine, { visibility: 'unlisted' }).zine
    : null;

  const title = String(manifest?.title || safeZine?.title || '').trim();
  if (!title) {
    throw new Error('Edition title is required for shared edition JSON-LD.');
  }

  const subtitle = String(manifest?.subtitle || safeZine?.subtitle || '').trim() || undefined;
  const abstractText =
    String(
      manifest?.abstract ||
        safeZine?.abstract ||
        manifest?.description ||
        safeZine?.content?.oracular_mirror ||
        safeZine?.content?.expanded_reflection ||
        ''
    ).trim() || undefined;

  const genre = String(
    manifest?.tone ||
      safeZine?.tone ||
      (manifest?.edition ? `${manifest.edition} monograph` : 'Editorial Zine')
  ).trim();

  const datePublished = toIsoDate(
    source.publishedAt ??
      manifest?.publicationDate ??
      safeZine?.publicationDate ??
      manifest?.publishedAt ??
      safeZine?.timestamp
  );
  const dateModified = toIsoDate(manifest?.publishedAt ?? safeZine?.timestamp);
  const revisionNumber =
    typeof manifest?.revisionNumber === 'number'
      ? manifest.revisionNumber
      : typeof safeZine?.revisionNumber === 'number'
      ? safeZine.revisionNumber
      : 1;

  const publicCoverImage =
    isPublicHttpImageUrl(
      manifest?.coverMediaUrl || safeZine?.coverImageUrl || safeZine?.content?.coverMediaUrl
    ) || isPublicHttpImageUrl(source.ogImageUrl);

  const authorCredit = String(manifest?.authorCredit || safeZine?.authorCredit || '').trim();
  const authorHandle = String(manifest?.authorHandle || safeZine?.userHandle || '').trim();
  const safeAuthorName =
    authorCredit ||
    (authorHandle &&
    authorHandle !== 'subject_01' &&
    authorHandle !== 'ghost_user' &&
    authorHandle !== 'curator' &&
    !authorHandle.includes('@')
      ? authorHandle.startsWith('@')
        ? authorHandle
        : `@${authorHandle}`
      : undefined);

  // Compile concise Public Aperture prose summary so AI readers without JS can read core substance
  const bodySegments: string[] = [];
  const reflection = String(safeZine?.content?.expanded_reflection || '').trim();
  if (reflection) bodySegments.push(reflection);
  const pages = Array.isArray(safeZine?.content?.pages) ? safeZine.content.pages.slice(0, 12) : [];
  for (const page of pages) {
    const pHead = String((page as any)?.headline || (page as any)?.heading || (page as any)?.title || '').trim();
    const pBody = String((page as any)?.bodyCopy || (page as any)?.commentary || (page as any)?.caption || '').trim();
    const piece = [pHead, pBody].filter(Boolean).join(': ');
    if (piece) bodySegments.push(piece);
  }
  const conclusionText = String(
    safeZine?.content?.conclusionPlate?.finalEditorialObservation ||
      safeZine?.content?.conclusionPlate?.centralQuestionRevisited ||
      safeZine?.content?.structuralConclusion ||
      ''
  ).trim();
  if (conclusionText) bodySegments.push(conclusionText);
  const articleBody = bodySegments
    .join('\n\n')
    .replace(/\s+\n/g, '\n')
    .trim()
    .slice(0, 4000);

  // Only include strictly public-permitted citations from Public Aperture
  const publicCitationList: Array<Record<string, unknown>> = [];
  const seenCitationKeys = new Set<string>();
  for (const entry of safeZine?.content?.concordanceManifest || []) {
    if (!entry?.publicationPermission) continue;
    const titleText = String(entry.title || '').trim();
    if (!titleText) continue;
    const key = titleText.toLowerCase();
    if (seenCitationKeys.has(key)) continue;
    seenCitationKeys.add(key);
    publicCitationList.push({
      '@type': 'CreativeWork',
      name: titleText,
      ...(entry.sourceType ? { additionalType: entry.sourceType } : {}),
    });
  }

  const publicationNode: Record<string, unknown> = {
    '@type': 'PublicationIssue',
    additionalType: 'https://schema.org/Article',
    '@id': `${cleanShareUrl}#publication`,
    url: cleanShareUrl,
    mainEntityOfPage: cleanShareUrl,
    name: title,
    headline: title,
    ...(subtitle ? { alternativeHeadline: subtitle } : {}),
    ...(abstractText ? { abstract: abstractText, description: abstractText } : {}),
    ...(articleBody ? { articleBody } : {}),
    genre,
    inLanguage: 'en',
    issueNumber: String(revisionNumber),
    version: `rev-${revisionNumber}`,
    ...(datePublished ? { datePublished } : {}),
    ...(dateModified ? { dateModified } : {}),
    ...(publicCoverImage ? { image: publicCoverImage } : {}),
    ...(publicCitationList.length > 0 ? { citation: publicCitationList } : {}),
    ...(safeAuthorName
      ? {
          author: {
            '@type': 'Person',
            name: safeAuthorName,
          },
        }
      : {}),
    publisher: {
      '@id': CANONICAL_SITE_IDS.organization,
    },
    isAccessibleForFree: true,
    sdPublisher: {
      '@id': CANONICAL_SITE_IDS.application,
    },
  };

  return {
    '@context': 'https://schema.org',
    '@graph': [
      publicationNode,
      {
        '@type': 'WebApplication',
        '@id': CANONICAL_SITE_IDS.application,
        name: 'mimi::you',
        url: `${CANONICAL_MIMI_ORIGIN}/`,
        applicationCategory: 'DesignApplication',
        operatingSystem: 'Web',
        publisher: {
          '@id': CANONICAL_SITE_IDS.organization,
        },
      },
      {
        '@type': 'Organization',
        '@id': CANONICAL_SITE_IDS.organization,
        name: 'Mimi Studio',
        url: `${CANONICAL_MIMI_ORIGIN}/`,
      },
    ],
  };
}

/**
 * Canonical Edit Report JSON-LD projection so EmbedPreviewModal does NOT maintain
 * a separate ad-hoc JSON-LD generator. Shares canonical origin, publisher, and escaping.
 */
export function buildEditReportJsonLd(report: EditReport): Record<string, unknown> {
  const tokenSlug = normalizeCanonicalPublicationSlug(report.embedToken || report.id || report.title) || 'edit';
  const canonicalUrl = `${CANONICAL_MIMI_ORIGIN}/embed/edit/${tokenSlug}`;
  const mentions = Array.isArray(report.productMentions) ? report.productMentions : [];

  return {
    '@context': 'https://schema.org',
    '@type': 'Review',
    '@id': `${canonicalUrl}#review`,
    url: canonicalUrl,
    name: report.title,
    headline: report.subtitle || report.title,
    reviewBody: report.editorialThesis,
    ...(toIsoDate(report.createdAt) ? { datePublished: toIsoDate(report.createdAt) } : {}),
    publisher: {
      '@id': CANONICAL_SITE_IDS.organization,
      '@type': 'Organization',
      name: 'Mimi Studio',
      url: `${CANONICAL_MIMI_ORIGIN}/`,
    },
    isPartOf: {
      '@id': CANONICAL_SITE_IDS.periodical,
      '@type': 'Periodical',
      name: 'mimi::you Proscenium',
      url: `${CANONICAL_MIMI_ORIGIN}/`,
    },
    itemReviewed:
      mentions.length > 1
        ? {
            '@type': 'ItemList',
            name: report.title,
            itemListElement: mentions.map((p, idx) => ({
              '@type': 'ListItem',
              position: idx + 1,
              item: {
                '@type': 'Product',
                name: p.productTitle,
                brand: { '@type': 'Brand', name: p.brandOrMaker },
                description: p.curatorialOpinion,
                ...(p.sourceUrl ? { url: p.sourceUrl } : {}),
              },
            })),
          }
        : {
            '@type': 'Product',
            name: mentions[0]?.productTitle || 'Curated Editorial Object',
            brand: {
              '@type': 'Brand',
              name: mentions[0]?.brandOrMaker || 'Atelier',
            },
            ...(mentions[0]?.curatorialOpinion
              ? { description: mentions[0].curatorialOpinion }
              : {}),
          },
  };
}

/**
 * Safely serializes JSON-LD for embedding inside HTML `<script type="application/ld+json">`,
 * preventing `</script>` or HTML comment breakout.
 */
export function serializeJsonLdForScript(payload: unknown, pretty = false): string {
  const raw = pretty ? JSON.stringify(payload, null, 2) : JSON.stringify(payload);
  return raw.replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
}

export function buildPublicationScriptTag(payload: CanonicalPublicationJsonLd): string {
  return `<script id="mimi-publication-schema" type="application/ld+json">${serializeJsonLdForScript(payload, false)}</script>`;
}

/**
 * Client-side head synchronizer for PublishedZineReader.
 * Ensures exactly one `<script id="mimi-publication-schema">` exists for eligible public routes
 * and cleans it up cleanly when navigating away or viewing non-public editions.
 */
export function syncPublicationJsonLdInDocumentHead(
  payload: CanonicalPublicationJsonLd | null
): void {
  if (typeof document === 'undefined') return;
  const existing = document.getElementById('mimi-publication-schema');
  if (!payload) {
    existing?.remove();
    return;
  }
  const script = existing || document.createElement('script');
  script.id = 'mimi-publication-schema';
  script.setAttribute('type', 'application/ld+json');
  script.textContent = serializeJsonLdForScript(payload, false);
  if (!existing && document.head) {
    document.head.appendChild(script);
  }
}

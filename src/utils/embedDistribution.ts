import {
  EditLayoutTemplate,
  EditReport,
  PublicationEditionManifest,
  PublicationVisibility,
  ZineMetadata,
  ZinePublication,
} from '../types';
import {
  EmbedAspectPreset,
  EmbedThemeMode,
  ImageRichEmbedPackage,
  buildImageRichEmbedPackage,
} from './exportRenderer';
import {
  PublicApertureReport,
  projectPublicAperture,
} from './publicAperture';
import { buildEditionShareProvenanceLine } from './editorialShareCard';

export type EmbedDenialReason =
  | 'authorized'
  | 'revoked'
  | 'private_draft'
  | 'restricted_audience'
  | 'embeds_disabled'
  | 'unconfirmed_publication'
  | 'missing_share_token';

export interface EmbedAuthorizationInput {
  manifest: PublicationEditionManifest;
  zine?: ZineMetadata | null;
  publication?: Partial<ZinePublication> | null;
  /** Whether the publication has been confirmed on the server (or is a published foundational edition). */
  isConfirmed?: boolean;
  /** Explicit revocation override (e.g. just revoked in the current session). */
  revoked?: boolean;
  origin?: string;
}

export interface EmbedAuthorizationResult {
  allowed: boolean;
  reason: EmbedDenialReason;
  message: string;
  visibility: PublicationVisibility;
  allowEmbed: boolean;
  requiresAuthCookies: false;
  canonicalUrl: string;
  canonicalAttribution: {
    title: string;
    author: string;
    provenanceLine: string;
    publisher: string;
    canonicalUrl: string;
  };
}

export interface AuthorizedEmbedDistributionPackage {
  authorization: EmbedAuthorizationResult;
  projectedZine: ZineMetadata | null;
  apertureReport: PublicApertureReport | null;
  embedPackage: ImageRichEmbedPackage | null;
}

const VALID_UNLISTED_TOKEN_RE = /^shr_[A-Za-z0-9_-]{43}$/;

export function isFoundationalPublicEdition(
  zine?: ZineMetadata | null,
  manifest?: PublicationEditionManifest | null
): boolean {
  const editionKind = zine?.edition || manifest?.edition;
  if (editionKind === 'foundational' || editionKind === 'staple') {
    const vis = manifest?.visibility || zine?.visibility || (zine?.isPublic ? 'public' : 'private');
    return vis === 'public';
  }
  return false;
}

function resolveSafeSlug(
  manifest: PublicationEditionManifest,
  zine?: ZineMetadata | null,
  publication?: Partial<ZinePublication> | null
): string {
  const raw =
    publication?.slug ||
    manifest.slug ||
    zine?.slug ||
    manifest.zineId ||
    zine?.id ||
    manifest.editionId ||
    'edition';
  return (
    String(raw)
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'edition'
  );
}

/**
 * Fail-closed publication-level embed authorization check.
 * Private drafts, restricted circles (clique/maison), revoked publications,
 * disabled embed flags, and unconfirmed drafts are strictly blocked from
 * generating external embed URLs or iframe snippets.
 */
export function evaluateEmbedAuthorization(
  input: EmbedAuthorizationInput
): EmbedAuthorizationResult {
  const { manifest, zine, publication, revoked = false } = input;
  const origin = (
    input.origin ||
    (typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://www.mimi.you')
  ).replace(/\/+$/, '');

  const effectiveVisibility: PublicationVisibility = (publication?.visibility ||
    manifest.visibility ||
    zine?.visibility ||
    'private') as PublicationVisibility;

  const effectiveAllowEmbed =
    publication?.allowEmbed !== undefined
      ? publication.allowEmbed
      : manifest.allowEmbed !== undefined
      ? manifest.allowEmbed
      : true;

  const effectiveToken = publication?.shareToken || manifest.shareToken || '';
  const safeSlug = resolveSafeSlug(manifest, zine, publication);

  const author =
    manifest.authorCredit ||
    zine?.authorCredit ||
    (manifest.authorHandle
      ? `@${manifest.authorHandle}`
      : zine?.userHandle
      ? `@${zine.userHandle}`
      : 'Mimi Archive');

  const provenanceLine = buildEditionShareProvenanceLine({
    revisionNumber: zine?.revisionNumber ?? manifest.revisionNumber,
    plateCount: manifest.plates?.length || zine?.content?.pages?.length || 0,
  }).provenanceLine;
  const canonicalUrl =
    effectiveVisibility === 'public'
      ? `${origin}/z/${safeSlug}`
      : effectiveVisibility === 'unlisted' && VALID_UNLISTED_TOKEN_RE.test(effectiveToken)
      ? `${origin}/s/${effectiveToken}`
      : '';

  const canonicalAttribution = {
    title: manifest.title || zine?.title || 'Untitled Edition',
    author,
    provenanceLine,
    publisher: 'MIMI::YOU',
    canonicalUrl,
  };

  const baseDenied = (
    reason: EmbedDenialReason,
    message: string
  ): EmbedAuthorizationResult => ({
    allowed: false,
    reason,
    message,
    visibility: effectiveVisibility,
    allowEmbed: effectiveAllowEmbed,
    requiresAuthCookies: false,
    canonicalUrl: '',
    canonicalAttribution: { ...canonicalAttribution, canonicalUrl: '' },
  });

  if (revoked) {
    return baseDenied(
      'revoked',
      'External embeds for this edition have been revoked. Previously embedded frames will fail closed.'
    );
  }

  if (effectiveVisibility === 'private') {
    return baseDenied(
      'private_draft',
      'Private drafts cannot be embedded externally. Publish as Public or Unlisted through Public Aperture first.'
    );
  }

  if (effectiveVisibility === 'clique' || effectiveVisibility === 'shared') {
    return baseDenied(
      'restricted_audience',
      'Restricted circle editions cannot be embedded on external websites.'
    );
  }

  if (!effectiveAllowEmbed) {
    return baseDenied(
      'embeds_disabled',
      'External embeds are disabled in this edition’s publication permissions.'
    );
  }

  const confirmed =
    Boolean(input.isConfirmed) || isFoundationalPublicEdition(zine, manifest);

  if (!confirmed) {
    return baseDenied(
      'unconfirmed_publication',
      'Confirm publication with the server before issuing an external embed snippet.'
    );
  }

  if (
    effectiveVisibility === 'unlisted' &&
    !VALID_UNLISTED_TOKEN_RE.test(effectiveToken)
  ) {
    return baseDenied(
      'missing_share_token',
      'A server-issued unlisted share token is required before embedding an unlisted edition.'
    );
  }

  return {
    allowed: true,
    reason: 'authorized',
    message:
      effectiveVisibility === 'public'
        ? 'Authorized public embed · Cookie-less Public Aperture projection active.'
        : 'Authorized unlisted embed · Token-gated, cookie-less Public Aperture projection active.',
    visibility: effectiveVisibility,
    allowEmbed: true,
    requiresAuthCookies: false,
    canonicalUrl,
    canonicalAttribution,
  };
}

/**
 * Compiles an authorized, Public-Aperture-projected embed distribution package.
 * Never produces an iframe or URL when authorization fails.
 */
export function buildAuthorizedEmbedDistributionPackage(
  input: EmbedAuthorizationInput,
  options: {
    aspect?: EmbedAspectPreset;
    theme?: EmbedThemeMode;
    plateIndex?: number;
    includeAllPlates?: boolean;
    responsive?: boolean;
  } = {}
): AuthorizedEmbedDistributionPackage {
  const authorization = evaluateEmbedAuthorization(input);
  const publicProjection = input.zine
    ? projectPublicAperture(input.zine, {
        embed: true,
        visibility: authorization.visibility,
      })
    : null;

  const projectedZine = publicProjection?.zine || null;
  const apertureReport = publicProjection?.apertureReport || null;

  if (!authorization.allowed) {
    return {
      authorization,
      projectedZine,
      apertureReport,
      embedPackage: null,
    };
  }

  const sanitizedManifest: PublicationEditionManifest = {
    ...input.manifest,
    visibility: authorization.visibility,
    allowEmbed: true,
    slug: resolveSafeSlug(input.manifest, projectedZine, input.publication),
    shareToken:
      input.publication?.shareToken || input.manifest.shareToken || undefined,
    title: projectedZine?.title || input.manifest.title,
  };

  const embedPackage = buildImageRichEmbedPackage(
    sanitizedManifest,
    projectedZine,
    {
      origin: input.origin,
      aspect: options.aspect || '4:3',
      theme: options.theme || 'light',
      plateIndex: options.plateIndex ?? 0,
      includeAllPlates: options.includeAllPlates ?? true,
      responsive: options.responsive ?? true,
    }
  );

  return {
    authorization,
    projectedZine,
    apertureReport,
    embedPackage,
  };
}

export const EMBED_REVOCABILITY_NOTICE = {
  hostedIframe: {
    revocable: true,
    label: 'Revocable Hosted Embed (Iframe)',
    detail:
      'Served live via cookie-less Public Aperture. Revoking publication or disabling embeds immediately blocks subsequent iframe loads (HTTP 403/404).',
  },
  staticDistribution: {
    revocable: false,
    label: 'Non-Recallable Static Distribution (HTML Card · Markdown · JSON-LD · PNG/PDF)',
    detail:
      'Once copied or downloaded to external sites, static markup and exported files cannot be remotely recalled when you later revoke an edition.',
  },
} as const;

function escapeHtmlAttr(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export interface EditReportEmbedAuthorizationResult {
  allowed: boolean;
  reason: EmbedDenialReason;
  message: string;
  requiresAuthCookies: false;
  embedUrl: string;
  iframeHtml: string;
  shopifyLiquidHtml: string;
  revocability: typeof EMBED_REVOCABILITY_NOTICE;
}

/**
 * Consolidates The Edit's embed surface onto the shared Public Aperture embed authorization contract.
 * Blocks private or unpublished Edit reports, escapes HTML attributes safely, and enforces
 * cookie-less public token resolution.
 */
export function evaluateEditReportEmbedAuthorization(params: {
  report: Pick<
    EditReport,
    'id' | 'title' | 'status' | 'visibility' | 'embedToken' | 'editorialMode'
  >;
  template: EditLayoutTemplate;
  origin?: string;
}): EditReportEmbedAuthorizationResult {
  const origin = (
    params.origin ||
    (typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://www.mimi.you')
  ).replace(/\/+$/, '');
  const token = String(params.report.embedToken || '').trim();
  const visibility = (params.report.visibility || 'private') as PublicationVisibility;

  const denied = (reason: EmbedDenialReason, message: string): EditReportEmbedAuthorizationResult => ({
    allowed: false,
    reason,
    message,
    requiresAuthCookies: false,
    embedUrl: '',
    iframeHtml: '',
    shopifyLiquidHtml: '',
    revocability: EMBED_REVOCABILITY_NOTICE,
  });

  if (visibility === 'private') {
    return denied(
      'private_draft',
      'Private Edit drafts cannot be embedded externally. Publish this Edit report first.'
    );
  }
  if (visibility === 'clique' || visibility === 'shared') {
    return denied(
      'restricted_audience',
      'Restricted circle Edit reports cannot be embedded on external sites.'
    );
  }
  if (params.report.status !== 'published') {
    return denied(
      'unconfirmed_publication',
      'Confirm publication of this Edit report before generating hosted embed snippets.'
    );
  }
  if (!token || !/^[A-Za-z0-9._\-]{8,128}$/.test(token)) {
    return denied(
      'missing_share_token',
      'A server-issued embed token is required before embedding this Edit report.'
    );
  }

  const safeTemplate = encodeURIComponent(params.template);
  const safeToken = encodeURIComponent(token);
  const embedUrl = `${origin}/embed/edit/${safeToken}?template=${safeTemplate}`;
  const safeTitle = escapeHtmlAttr(params.report.title || 'Mimi Archival Edit');
  const safeMode = escapeHtmlAttr(params.report.editorialMode || 'independent_critique');

  const iframeHtml = `<iframe src="${embedUrl}" width="100%" height="620" frameborder="0" style="border:1px solid rgba(28,25,23,0.12);border-radius:16px;overflow:hidden;" title="${safeTitle}" loading="lazy"></iframe>`;
  const shopifyLiquidHtml = `<!-- Mimi Editorial Review & Commerce Block (${escapeHtmlAttr(params.template)}) -->
<div class="mimi-editorial-embed" data-mimi-token="${escapeHtmlAttr(token)}" data-mimi-template="${escapeHtmlAttr(params.template)}" data-mimi-mode="${safeMode}">
  ${iframeHtml}
</div>`;

  return {
    allowed: true,
    reason: 'authorized',
    message: 'Authorized hosted Edit embed · Cookie-less Public Aperture projection active.',
    requiresAuthCookies: false,
    embedUrl,
    iframeHtml,
    shopifyLiquidHtml,
    revocability: EMBED_REVOCABILITY_NOTICE,
  };
}


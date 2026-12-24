import { createHash, createHmac } from 'node:crypto';
import {
  ALL_MIMI_MINT_GRANT_SCOPES,
  DEFAULT_CHARACTER_ADAPTATION_PERMISSIONS,
  DEFAULT_MIMI_MINT_SCOPE_MAP,
  type MimiMintAssetKind,
  type MimiMintAuthorizedAppearance,
  type MimiMintAuthorityEvidence,
  type MimiMintCategory,
  type MimiMintComponentRevision,
  type MimiMintCompositionIngredient,
  type MimiMintContributorSplit,
  type MimiMintCreatorStatement,
  type MimiMintDependencyFinding,
  type MimiMintDependencyScanResult,
  type MimiMintDirectLicenseOrder,
  type MimiMintDiscoveryEvent,
  type MimiMintEditionRecord,
  type MimiMintEvidenceEvent,
  type MimiMintEvidenceState,
  type MimiMintExportReceipt,
  type MimiMintGrantRecord,
  type MimiMintGrantScope,
  type MimiMintKind,
  type MimiMintLedgerEntry,
  type MimiMintLedgerLine,
  type MimiMintMonthlyPoolAdjustment,
  type MimiMintMonthlyPoolPeriod,
  type MimiMintMonthlyPoolPolicy,
  type MimiMintPilotFlags,
  type MimiMintPoolAllocationRow,
  type MimiMintPrivateSourceRef,
  type MimiMintPublicCharacterCard,
  type MimiMintPublicEditionView,
  type MimiMintRendererManifestItem,
  type MimiMintReviewState,
  type MimiMintStatementLine,
  type MimiMintTasteObservation,
  type MimiMintTransferOutboxRecord,
} from '../types/mimiMint';
import type { DistributedAiUsageBackend } from './distributedAiUsageStore';

export const MIMI_MINT_COLLECTIONS = {
  editions: 'mimi_mint_editions_v1',
  grants: 'mimi_mint_grants_v1',
  discovery: 'mimi_mint_discovery_v1',
  evidence: 'mimi_mint_evidence_v1',
  receipts: 'mimi_mint_export_receipts_v1',
  pools: 'mimi_mint_monthly_pools_v1',
  directOrders: 'mimi_mint_direct_orders_v1',
  webhookDedupe: 'mimi_mint_webhook_dedupe_v1',
  transfers: 'mimi_mint_transfer_outbox_v1',
  ledger: 'mimi_mint_ledger_v1',
  tasteObservations: 'mimi_mint_taste_observations_v1',
} as const;

export const DEFAULT_MIMI_MINT_PILOT_FLAGS: MimiMintPilotFlags = {
  pilotEnabled: true,
  livePayoutsEnabled: false,
  sandboxAutoSimulateTransfers: false,
  poolFundingShareBps: 2000, // Configurable pilot setting (20% illustrative)
  eligibleSubscriptionTiers: ['corps', 'atelier', 'patron'],
  defaultDirectSplitCreatorBps: 7000, // 70% creator / 30% platform before costs
  defaultDirectLicenseGrossMinor: 1000, // $10.00 sandbox pilot fixture
  approvedAiProviders: ['mimi-foundry-renderer', 'gemini-managed'],
  investmentCheckoutEnabled: false,
  audienceDataSalesEnabled: false,
  modelTrainingEnabled: false,
  publicChainIssuanceEnabled: false,
};

export const CURRENT_MINT_TERMS_VERSION = 'mimi-mint-terms-2026-12-pilot-v1';

/**
 * Approved isolated vector frame for the Orchid Cameo No. 001 pilot fixture.
 * Strictly contains ornamental vector paths only — zero private portrait pixels.
 */
export const ORCHID_CAMEO_OVAL_FRAME_V2_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" width="400" height="500" role="img" aria-label="Orchid Cameo Oval Frame v2">
  <rect x="0" y="0" width="400" height="500" fill="#F7F4ED"/>
  <rect x="18" y="18" width="364" height="464" fill="none" stroke="#141413" stroke-width="1"/>
  <rect x="26" y="26" width="348" height="448" fill="none" stroke="#D8D3CA" stroke-width="0.9"/>
  <ellipse cx="200" cy="240" rx="134" ry="178" fill="none" stroke="#141413" stroke-width="2.2"/>
  <ellipse cx="200" cy="240" rx="124" ry="168" fill="none" stroke="#0D7A53" stroke-width="1.1" stroke-dasharray="4 3"/>
  <ellipse cx="200" cy="240" rx="112" ry="154" fill="#FAF8F5" stroke="#141413" stroke-width="0.8"/>
  <path d="M200 44 C208 56 220 56 226 48 C218 62 218 72 200 76 C182 72 182 62 174 48 C180 56 192 56 200 44 Z" fill="none" stroke="#0D7A53" stroke-width="1.35"/>
  <path d="M200 436 C208 424 220 424 226 432 C218 418 218 408 200 404 C182 408 182 418 174 432 C180 424 192 424 200 436 Z" fill="none" stroke="#0D7A53" stroke-width="1.35"/>
  <path d="M56 240 L74 240 M326 240 L344 240 M200 32 L200 42 M200 438 L200 448" stroke="#141413" stroke-width="0.9"/>
  <text x="200" y="468" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-size="11" fill="#524E48">Orchid Cameo · Oval Frame v2</text>
</svg>`;

export class MimiMintError extends Error {
  public readonly httpStatus: number;
  public readonly code: string;
  public readonly details?: Record<string, unknown>;

  constructor(
    httpStatus: number,
    code: string,
    message: string,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'MimiMintError';
    this.httpStatus = httpStatus;
    this.code = code;
    this.details = details;
  }
}

function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

function normalizeSlug(raw: string): string {
  const clean = String(raw || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
  return clean || 'mimi-mint-edition';
}

function normalizeHandle(raw: string): string {
  const clean = String(raw || '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return clean || 'creator';
}

function svgToDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function escapeXml(str: string): string {
  return String(str || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

export function buildMintAssetUrn(mintKind: MimiMintKind, slug: string): string {
  return `mimi:${mintKind}:${normalizeSlug(slug)}`;
}

/**
 * Embeds a persistent, format-independent Creative Provenance manifest directly into an
 * SVG layer's <metadata> element (C2PA-inspired ingredient assertion, strictly allowlisted).
 * Note: Embedded metadata records authorship and authorized lineage inside Mimi exports;
 * it does not by itself establish legal ownership or infringement.
 */
export function embedSvgProvenanceManifest(
  svgMarkup: string,
  manifest: {
    assetUrn: string;
    editionId: string;
    editionLabel: string;
    mintKind: MimiMintKind;
    componentId: string;
    componentRevision: string;
    creatorCredit: string;
    creatorHandle: string;
    licenseType: string;
    approvedByteDigest: string;
    canonicalUrl: string;
    issuedAtIso: string;
    ingredients?: MimiMintCompositionIngredient[];
  }
): string {
  const cleanSvg = String(svgMarkup || '').trim();
  if (!cleanSvg || !/<svg\b/i.test(cleanSvg)) return cleanSvg;

  const withoutExisting = cleanSvg.replace(
    /<metadata\b[^>]*id=["']mimi-provenance-manifest["'][^>]*>[\s\S]*?<\/metadata>/gi,
    ''
  );
  const payload = {
    '@context': 'https://mimi.you/ns/provenance/v1',
    standard: 'mimi-ingredient-manifest-v1',
    c2paCompatibleMapping: 'c2pa.ingredient.v3',
    assetUrn: manifest.assetUrn,
    editionId: manifest.editionId,
    editionLabel: manifest.editionLabel,
    mintKind: manifest.mintKind,
    componentId: manifest.componentId,
    componentRevision: manifest.componentRevision,
    originalCreator: {
      handle: manifest.creatorHandle,
      name: manifest.creatorCredit,
    },
    licenseType: manifest.licenseType,
    approvedByteDigest: manifest.approvedByteDigest,
    canonicalRecord: manifest.canonicalUrl,
    issuedAtIso: manifest.issuedAtIso,
    ingredients: manifest.ingredients || [],
    attributionNote:
      'Records registered authorship and authorized ingredients. Embedded metadata does not alone establish legal ownership or infringement.',
  };

  const escapedJson = escapeXml(JSON.stringify(payload, null, 2));
  const metadataBlock = `\n  <metadata id="mimi-provenance-manifest" data-mimi-urn="${escapeXml(manifest.assetUrn)}" data-mimi-edition="${escapeXml(manifest.editionId)}" data-mimi-rev="${escapeXml(manifest.componentRevision)}">${escapedJson}</metadata>`;

  return withoutExisting.replace(/(<svg\b[^>]*>)/i, `$1${metadataBlock}`);
}

export function getUtcPeriodKey(isoTimestamp: string): string {
  const d = new Date(isoTimestamp);
  if (Number.isNaN(d.getTime())) {
    const now = new Date();
    return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  }
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function getNextUtcPeriodKey(periodKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(periodKey);
  if (!match) {
    throw new MimiMintError(400, 'INVALID_PERIOD_KEY', `Invalid UTC period key "${periodKey}". Expected YYYY-MM.`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) {
    throw new MimiMintError(400, 'INVALID_PERIOD_KEY', `Invalid UTC month in "${periodKey}".`);
  }
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  return `${nextYear}-${String(nextMonth).padStart(2, '0')}`;
}

export function getUtcMonthCutoffIso(periodKey: string): string {
  const nextKey = getNextUtcPeriodKey(periodKey);
  return `${nextKey}-01T00:00:00.000Z`;
}

/**
 * Deterministic integer minor-unit allocator using the largest-remainder method
 * with stable lexicographical ID tie-breaking.
 * Guarantees sum(allocated) === totalMinor for all non-negative integer totals and weights.
 */
export function allocateIntegerMinorUnits(
  totalMinor: number,
  items: Array<{ id: string; weight: number }>
): Map<string, number> {
  const result = new Map<string, number>();
  const cleanTotal = Math.max(0, Math.floor(totalMinor));
  const valid = items
    .map((item) => ({
      id: String(item.id),
      weight: Math.max(0, Math.floor(item.weight)),
    }))
    .filter((item) => item.weight > 0);

  for (const item of items) {
    result.set(String(item.id), 0);
  }
  if (cleanTotal === 0 || valid.length === 0) {
    return result;
  }

  const totalWeight = valid.reduce((sum, item) => sum + item.weight, 0);
  if (totalWeight <= 0) return result;

  const computed = valid.map((item) => {
    const numerator = BigInt(cleanTotal) * BigInt(item.weight);
    const denom = BigInt(totalWeight);
    const floorShare = Number(numerator / denom);
    const remainder = numerator % denom;
    return { id: item.id, floorShare, remainder };
  });

  let allocatedSum = 0;
  for (const row of computed) {
    result.set(row.id, (result.get(row.id) || 0) + row.floorShare);
    allocatedSum += row.floorShare;
  }

  let leftover = cleanTotal - allocatedSum;
  // Deterministic ordering: highest remainder first, then stable lexicographical ID ascending
  computed.sort((a, b) => {
    if (a.remainder !== b.remainder) {
      return a.remainder > b.remainder ? -1 : 1;
    }
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });

  for (let i = 0; i < computed.length && leftover > 0; i += 1) {
    const row = computed[i];
    result.set(row.id, (result.get(row.id) || 0) + 1);
    leftover -= 1;
  }

  return result;
}

/**
 * Scans SVG/component markup for hidden groups, masks, clipPaths, symbols/uses,
 * embedded/private raster dependencies, and unsafe script vectors.
 * Produces an isolated sanitized preview when private pixels or hidden dependencies are detected.
 */
export function scanComponentDependenciesAndSanitize(params: {
  svgMarkup?: string;
  privateAssetRefs?: string[];
  allowWholeImageDataUri?: boolean;
}): MimiMintDependencyScanResult {
  const raw = String(params.svgMarkup || '').trim();
  const findings: MimiMintDependencyFinding[] = [];
  const privateRefs = (params.privateAssetRefs || [])
    .map((r) => String(r || '').trim())
    .filter(Boolean);

  if (!raw) {
    return {
      passed: false,
      hasPrivatePixelDependency: false,
      findings: [
        {
          kind: 'external_reference',
          detail: 'No approved component SVG or preview bytes were provided.',
          blocking: true,
        },
      ],
      sanitizedSvgMarkup: '',
      sanitizedByteDigest: sha256Hex(''),
      requiresIsolatedApproval: false,
    };
  }

  let sanitized = raw;

  // 1. Strip script tags & inline event handlers
  if (/<script\b/i.test(raw) || /\son[a-z]+\s*=/i.test(raw) || /javascript:/i.test(raw)) {
    findings.push({
      kind: 'script_or_handler',
      detail: 'Executable script or inline event handler detected and removed.',
      blocking: true,
    });
    sanitized = sanitized
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
      .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/javascript:/gi, '');
  }

  // 2. Detect hidden groups or elements (display:none, visibility:hidden, opacity:0, data-private)
  const hiddenGroupRegex =
    /<g\b[^>]*(?:display\s*=\s*["']none["']|visibility\s*=\s*["']hidden["']|opacity\s*=\s*["']0(?:\.0+)?["']|style\s*=\s*["'][^"']*(?:display\s*:\s*none|visibility\s*:\s*hidden)[^"']*["']|data-private\s*=\s*["']true["'])[^>]*>[\s\S]*?<\/g>/gi;
  if (hiddenGroupRegex.test(raw)) {
    findings.push({
      kind: 'hidden_group',
      detail: 'Hidden or private-marked SVG group detected; hidden layers may conceal private pixels.',
      blocking: true,
    });
    sanitized = sanitized.replace(hiddenGroupRegex, '');
  }

  // 3. Detect <mask> / <clipPath> definitions and check if they wrap rasters or private refs
  const maskRegex = /<mask\b[^>]*>[\s\S]*?<\/mask>/gi;
  const clipRegex = /<clipPath\b[^>]*>[\s\S]*?<\/clipPath>/gi;
  const hasMask = maskRegex.test(raw) || /\bmask\s*=\s*["']url\(#/i.test(raw);
  const hasClip = clipRegex.test(raw) || /\bclip-path\s*=\s*["']url\(#/i.test(raw);
  if (hasMask) {
    findings.push({
      kind: 'mask',
      detail: 'SVG <mask> dependency detected; must be resolved so masked private pixels cannot leak.',
      blocking: /<image\b/i.test(raw) || privateRefs.some((r) => raw.includes(r)),
    });
  }
  if (hasClip) {
    findings.push({
      kind: 'clip_path',
      detail: 'SVG <clipPath> dependency detected; clipped rasters outside the viewport still retain private bytes.',
      blocking: /<image\b/i.test(raw) || privateRefs.some((r) => raw.includes(r)),
    });
  }

  // 4. Detect <symbol> / <use> references
  const symbolUseRegex = /<use\b[^>]*(?:xlink:)?href\s*=\s*["']([^"']+)["'][^>]*\/?>/gi;
  let useMatch: RegExpExecArray | null;
  while ((useMatch = symbolUseRegex.exec(raw)) !== null) {
    const target = useMatch[1] || '';
    const isExternalOrPrivate =
      !target.startsWith('#') ||
      /portrait|private|raw/i.test(target) ||
      privateRefs.some((r) => target.includes(r));
    findings.push({
      kind: 'symbol_use',
      detail: isExternalOrPrivate
        ? `Symbol/use reference "${target}" targets a private or external asset.`
        : `Internal symbol reference "${target}" resolved.`,
      blocking: isExternalOrPrivate,
      referenceTarget: target,
    });
    if (isExternalOrPrivate) {
      sanitized = sanitized.replace(useMatch[0], '');
    }
  }

  // 5. Detect <image> / raster dependencies (always block private refs or unapproved embedded portraits)
  const imageTagRegex = /<image\b[^>]*\/?>(?:<\/image>)?/gi;
  let hasPrivatePixelDependency = false;
  let imgMatch: RegExpExecArray | null;
  while ((imgMatch = imageTagRegex.exec(raw)) !== null) {
    const tag = imgMatch[0];
    const hrefMatch = /(?:xlink:)?href\s*=\s*["']([^"']+)["']/i.exec(tag);
    const href = hrefMatch?.[1] || '';
    const matchesPrivateRef =
      /private:\/\/|portrait|raw_likeness|doll_portrait/i.test(href) ||
      privateRefs.some((r) => href.includes(r)) ||
      (!params.allowWholeImageDataUri && /^data:image\/(png|jpeg|jpg|webp)/i.test(href));
    if (matchesPrivateRef) {
      hasPrivatePixelDependency = true;
      findings.push({
        kind: 'private_raster',
        detail:
          'Embedded or referenced private raster pixels detected inside component; stop and issue an isolated vector preview for fresh approval.',
        blocking: true,
        referenceTarget: href.slice(0, 80),
      });
      sanitized = sanitized.replace(tag, '');
    } else if (/^https?:\/\//i.test(href)) {
      hasPrivatePixelDependency = true;
      findings.push({
        kind: 'external_reference',
        detail: `Unverified external raster reference "${href.slice(0, 80)}" blocked at adapter boundary.`,
        blocking: true,
        referenceTarget: href.slice(0, 80),
      });
      sanitized = sanitized.replace(tag, '');
    }
  }

  // Check if any private ref string leaked anywhere else in the raw markup
  for (const ref of privateRefs) {
    if (ref.length >= 6 && raw.includes(ref)) {
      hasPrivatePixelDependency = true;
      findings.push({
        kind: 'private_raster',
        detail: 'Private source reference appeared inside component payload and was scrubbed.',
        blocking: true,
        referenceTarget: ref.slice(0, 64),
      });
      sanitized = sanitized.split(ref).join('');
    }
  }

  // Also strip empty mask/clipPath wrappers if private rasters were stripped
  if (hasPrivatePixelDependency) {
    sanitized = sanitized
      .replace(maskRegex, '')
      .replace(clipRegex, '')
      .replace(/\s(?:mask|clip-path)\s*=\s*["']url\(#[^"']+\)["']/gi, '');
  }

  const hasBlockingFinding = findings.some((f) => f.blocking);
  const sanitizedClean = sanitized.trim();

  return {
    passed: !hasBlockingFinding,
    hasPrivatePixelDependency,
    findings,
    sanitizedSvgMarkup: sanitizedClean,
    sanitizedByteDigest: sha256Hex(sanitizedClean),
    requiresIsolatedApproval: hasBlockingFinding,
  };
}

/**
 * Projects a single edition into its STRICT PUBLIC ALLOWLIST VIEW.
 * Never reads or forwards privateSource, taste observations, buyer records, consent details, or earnings.
 */
export function projectPublicEditionView(
  edition: MimiMintEditionRecord,
  activeGrants: MimiMintGrantRecord[]
): MimiMintPublicEditionView {
  const activeComponent =
    edition.components.find(
      (c) =>
        c.componentId === edition.activeComponentId &&
        c.revision === edition.activeComponentRevision
    ) || edition.components[edition.components.length - 1];

  const subscriberIncluded = activeGrants.some(
    (g) => g.status === 'active' && !g.revokedAtIso && g.scopes.subscriberComposition
  );
  const directLicenseAvailable = activeGrants.some(
    (g) => g.status === 'active' && !g.revokedAtIso && g.scopes.directCommercialUse
  );

  const permittedUsesSummary: string[] = [];
  if (activeGrants.some((g) => g.status === 'active' && !g.revokedAtIso && g.scopes.publicPreview)) {
    permittedUsesSummary.push('Public edition preview & credited embed');
  }
  if (subscriberIncluded) {
    permittedUsesSummary.push('Included for eligible subscribers in Mimi Studio & Foundry exports');
  }
  if (directLicenseAvailable) {
    permittedUsesSummary.push('Separately approved direct special-use license available');
  }
  if (permittedUsesSummary.length === 0) {
    permittedUsesSummary.push('View-only archival provenance record (no active reuse grants)');
  }

  const componentLabel = activeComponent?.label || edition.componentType;
  const componentRevision = activeComponent?.revision || edition.activeComponentRevision;
  const mintKind: MimiMintKind = edition.mintKind || (edition.componentType === 'character' ? 'character' : 'object');
  const category: MimiMintCategory =
    edition.category ||
    (mintKind === 'character'
      ? 'dolls'
      : /frame|cameo|border/i.test(edition.componentType)
        ? 'frames'
        : /texture|lace|paper/i.test(edition.componentType)
          ? 'textures'
          : /bow|ribbon|charm|adorn/i.test(edition.componentType)
            ? 'adornments'
            : 'illustrations');
  const reviewState: MimiMintReviewState =
    edition.reviewState || (edition.status === 'revoked' ? 'withdrawn' : 'in_circulation');
  const assetUrn = edition.assetUrn || buildMintAssetUrn(mintKind, edition.slug);

  return {
    editionId: edition.editionId,
    assetUrn,
    slug: edition.slug,
    editionNumber: edition.editionNumber,
    editionLabel: edition.editionLabel,
    title: edition.title,
    description: edition.description,
    mintKind,
    category,
    reviewState,
    creatorCredit: edition.creatorDisplayName,
    creatorHandle: edition.creatorHandle,
    creatorCatalogPath: `/@${encodeURIComponent(edition.creatorHandle)}?tab=mint`,
    verifiedPublishingDomain: edition.verifiedPublishingDomain,
    componentId: edition.activeComponentId,
    componentRevision,
    componentLabel,
    componentType: edition.componentType,
    tags: [...edition.tags],
    approvedPreviewDataUri: activeComponent?.approvedPreviewDataUri || '',
    approvedPreviewSvg: activeComponent?.sanitizedSvgMarkup,
    approvedByteDigest: activeComponent?.approvedByteDigest || '',
    provenanceSvgPath: `/api/mint/editions/${encodeURIComponent(edition.slug)}/asset.svg`,
    permittedUsesSummary,
    subscriberIncluded,
    directLicenseAvailable,
    directLicensePriceMinor:
      typeof edition.directLicensePriceMinor === 'number' && edition.directLicensePriceMinor > 0
        ? Math.floor(edition.directLicensePriceMinor)
        : directLicenseAvailable
          ? 1000
          : null,
    issuancePriceMinor: 0,
    currency: 'USD',
    termsSummary: `Submitted free of charge under ${edition.acceptedTermsVersion}. Accepted terms govern permitted uses; private assets remain unpublished.`,
    acceptedTermsVersion: edition.acceptedTermsVersion,
    issuedAtIso: edition.issuedAtIso,
    canonicalEditionPath: `/editions/${encodeURIComponent(edition.slug)}`,
    embedPath: `/embed/edition/${encodeURIComponent(edition.slug)}`,
    jsonLdPath: `/api/mint/editions/${encodeURIComponent(edition.slug)}/export.jsonld`,
    certificatePath: `/api/mint/editions/${encodeURIComponent(edition.slug)}/certificate.svg`,
    useInStudioPath: `/?chamber=studio&mintEdition=${encodeURIComponent(edition.editionId)}&componentRev=${encodeURIComponent(componentRevision)}`,
    certificateCopy: `${edition.editionLabel}. ${componentLabel} by ${edition.creatorDisplayName}. View the edition record for permitted uses.`,
    status: edition.status,
    offChainReceiptDigest: edition.offChainReceipt.contentDigest,
    offChainReceiptSignature: edition.offChainReceipt.signatureHex,
    verificationStatusNote:
      'Signed off-chain receipt issued. Embedded provenance records authorship and authorized ingredients; it does not alone establish legal ownership or infringement.',
    characterIdentity: edition.characterIdentity || null,
    compositionIngredients: Array.isArray(edition.compositionIngredients)
      ? edition.compositionIngredients
      : [],
  };
}

/**
 * Generates a public JSON-LD 1.1 document strictly from the allowlisted single-edition view.
 */
export function buildPublicEditionJsonLd(
  publicView: MimiMintPublicEditionView,
  origin: string
): Record<string, unknown> {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const editionUrl = `${cleanOrigin}${publicView.canonicalEditionPath}`;
  const creatorUrl = `${cleanOrigin}${publicView.creatorCatalogPath}`;
  const componentUrl = `${editionUrl}#component-${encodeURIComponent(publicView.componentId)}-${encodeURIComponent(publicView.componentRevision)}`;

  return {
    '@context': {
      '@version': 1.1,
      '@vocab': 'https://mimi.you/ns/mint/v1#',
      schema: 'https://schema.org/',
      name: 'schema:name',
      description: 'schema:description',
    },
    '@id': editionUrl,
    '@type': 'schema:CreativeWork',
    name: publicView.editionLabel,
    description: publicView.description,
    'schema:version': String(publicView.editionNumber),
    'schema:datePublished': publicView.issuedAtIso,
    'schema:creator': {
      '@id': creatorUrl,
      '@type': 'schema:Organization',
      name: publicView.creatorCredit,
      handle: publicView.creatorHandle,
    },
    'schema:hasPart': {
      '@id': componentUrl,
      '@type': 'schema:CreativeWork',
      name: publicView.componentLabel,
      componentId: publicView.componentId,
      revision: publicView.componentRevision,
      componentType: publicView.componentType,
      visibility: 'approved-preview',
      approvedByteDigest: publicView.approvedByteDigest,
    },
    verifiedPublishingDomain: publicView.verifiedPublishingDomain,
    issuancePriceMinor: 0,
    currency: publicView.currency,
    permittedUses: publicView.permittedUsesSummary,
    termsSummary: publicView.termsSummary,
    acceptedTermsVersion: publicView.acceptedTermsVersion,
    useInStudioUrl: `${cleanOrigin}${publicView.useInStudioPath}`,
    embedUrl: `${cleanOrigin}${publicView.embedPath}`,
    certificateUrl: `${cleanOrigin}${publicView.certificatePath}`,
    certificateCopy: publicView.certificateCopy,
    assetUrn: publicView.assetUrn,
    mintKind: publicView.mintKind,
    category: publicView.category,
    provenanceSvgUrl: publicView.provenanceSvgPath
      ? `${cleanOrigin}${publicView.provenanceSvgPath}`
      : undefined,
    directLicensePriceMinor: publicView.directLicensePriceMinor,
    ...(publicView.characterIdentity
      ? { characterIdentity: publicView.characterIdentity }
      : {}),
    ...(publicView.compositionIngredients && publicView.compositionIngredients.length > 0
      ? { ingredients: publicView.compositionIngredients }
      : {}),
    provenanceNotice:
      'Embedded provenance records authorship and authorized lineage on Mimi. It does not alone establish legal ownership or infringement.',
    offChainReceipt: {
      contentDigest: publicView.offChainReceiptDigest,
      signature: publicView.offChainReceiptSignature,
      verificationStatus: 'planned',
    },
    status: publicView.status,
  };
}

/**
 * Renders a printable museum-grade Certificate of Edition SVG strictly from the
 * allowlisted public view (zero private portrait, buyer, taste, or earnings fields).
 */
export function buildPublicCertificateSvg(
  publicView: MimiMintPublicEditionView,
  origin: string
): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const canonicalUrl = `${cleanOrigin}${publicView.canonicalEditionPath}`;
  const issuedDate = publicView.issuedAtIso.slice(0, 10);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="960" height="680" viewBox="0 0 960 680" role="img" aria-label="${escapeXml(publicView.editionLabel)} Certificate of Edition">
  <rect width="960" height="680" fill="#F7F4ED"/>
  <rect x="28" y="28" width="904" height="624" fill="none" stroke="#141413" stroke-width="1.25"/>
  <rect x="38" y="38" width="884" height="604" fill="none" stroke="#D8D3CA" stroke-width="1"/>

  <text x="64" y="86" font-family="'IBM Plex Mono', monospace" font-size="11" letter-spacing="3" fill="#0D7A53" font-weight="600">MIMI MINT · CERTIFICATE OF EDITION</text>
  <text x="896" y="86" text-anchor="end" font-family="'IBM Plex Mono', monospace" font-size="11" letter-spacing="2" fill="#524E48">NO. ${escapeXml(String(publicView.editionNumber).padStart(3, '0'))} · ${escapeXml(issuedDate)}</text>
  <line x1="64" y1="106" x2="896" y2="106" stroke="#141413" stroke-width="1"/>

  <text x="64" y="172" font-family="'Cormorant Garamond', Georgia, serif" font-style="italic" font-size="46" fill="#141413">${escapeXml(publicView.editionLabel)}</text>
  <text x="64" y="210" font-family="Georgia, serif" font-size="18" fill="#524E48">${escapeXml(publicView.certificateCopy)}</text>

  <line x1="64" y1="242" x2="896" y2="242" stroke="#D8D3CA" stroke-width="1"/>

  <text x="64" y="282" font-family="'IBM Plex Mono', monospace" font-size="10.5" letter-spacing="2" fill="#6E6A63">CREATOR-APPROVED CREDIT</text>
  <text x="64" y="310" font-family="'Cormorant Garamond', Georgia, serif" font-size="26" fill="#141413">${escapeXml(publicView.creatorCredit)} (@${escapeXml(publicView.creatorHandle)})</text>

  <text x="490" y="282" font-family="'IBM Plex Mono', monospace" font-size="10.5" letter-spacing="2" fill="#6E6A63">APPROVED COMPONENT</text>
  <text x="490" y="310" font-family="'Cormorant Garamond', Georgia, serif" font-size="26" fill="#141413">${escapeXml(publicView.componentLabel)} (${escapeXml(publicView.componentId)} · ${escapeXml(publicView.componentRevision)})</text>

  <text x="64" y="368" font-family="'IBM Plex Mono', monospace" font-size="10.5" letter-spacing="2" fill="#6E6A63">VERIFIED PUBLISHING DOMAIN</text>
  <text x="64" y="394" font-family="'IBM Plex Mono', monospace" font-size="13" fill="#141413">${escapeXml(publicView.verifiedPublishingDomain)}</text>

  <text x="490" y="368" font-family="'IBM Plex Mono', monospace" font-size="10.5" letter-spacing="2" fill="#6E6A63">TERMS &amp; ISSUANCE</text>
  <text x="490" y="394" font-family="'IBM Plex Mono', monospace" font-size="12" fill="#141413">${escapeXml(publicView.acceptedTermsVersion)} · Free Mint ($0.00)</text>

  <text x="64" y="452" font-family="'IBM Plex Mono', monospace" font-size="10.5" letter-spacing="2" fill="#6E6A63">CANONICAL EDITION &amp; VERIFICATION RECORD</text>
  <text x="64" y="478" font-family="'IBM Plex Mono', monospace" font-size="12" fill="#0D7A53">${escapeXml(canonicalUrl)}</text>

  <text x="64" y="528" font-family="'IBM Plex Mono', monospace" font-size="10.5" letter-spacing="2" fill="#6E6A63">APPROVED BYTE DIGEST (SHA-256)</text>
  <text x="64" y="552" font-family="'IBM Plex Mono', monospace" font-size="11.5" fill="#141413">${escapeXml(publicView.approvedByteDigest)}</text>

  <line x1="64" y1="590" x2="896" y2="590" stroke="#D8D3CA" stroke-width="1"/>
  <text x="64" y="622" font-family="'IBM Plex Mono', monospace" font-size="10" letter-spacing="1.5" fill="#6E6A63">Issuance documents provenance; accepted terms govern uses and private statements show earnings.</text>
</svg>`;
}

export interface MimiMintServiceOptions {
  backend: DistributedAiUsageBackend;
  signingSecret?: string;
  nowFn?: () => Date;
  flags?: Partial<MimiMintPilotFlags>;
  defaultOrigin?: string;
}

export interface ProposeMintInput {
  creatorUid: string;
  creatorHandle: string;
  creatorDisplayName: string;
  verifiedPublishingDomain?: string;
  editionId?: string;
  slug?: string;
  editionNumber?: number;
  editionLabel: string;
  title: string;
  description: string;
  mintKind?: MimiMintKind;
  category?: MimiMintCategory;
  reviewState?: MimiMintReviewState;
  directLicensePriceMinor?: number | null;
  characterIdentity?: Partial<MimiMintPublicCharacterCard> | null;
  compositionIngredients?: MimiMintCompositionIngredient[];
  tags?: string[];
  componentId: string;
  componentRevision?: string;
  componentLabel: string;
  componentType?: string;
  assetKind: MimiMintAssetKind;
  svgMarkup: string;
  isDerivedReconstruction?: boolean;
  parentComponentId?: string | null;
  parentRevision?: string | null;
  contributors: MimiMintContributorSplit[];
  authorityEvidence: MimiMintAuthorityEvidence;
  requestedScopes?: Partial<Record<MimiMintGrantScope, boolean>>;
  approvedProviders?: string[];
  purpose?: string;
  medium?: string;
  term?: string;
  territory?: string;
  retentionPolicy?: string;
  acceptedTermsVersion: string;
  authorizedEmbedDomains?: string[];
  privateSource: MimiMintPrivateSourceRef;
  /** Creator must explicitly confirm if submitting an isolated preview after private pixel stripping. */
  isolatedPreviewApproved?: boolean;
}

export interface ProposeMintResult {
  status: 'issued' | 'requires_isolated_approval';
  edition?: MimiMintEditionRecord;
  publicView?: MimiMintPublicEditionView;
  grants?: MimiMintGrantRecord[];
  dependencyScan: MimiMintDependencyScanResult;
  isolatedPreviewDataUri?: string;
  message: string;
}

export interface RightsPreflightInput {
  editionId: string;
  componentId?: string;
  componentRevision: string;
  requestedScope: MimiMintGrantScope;
  actorUid: string;
  provider?: string;
  attemptedAssetRef?: string;
  svgPayloadToDispatch?: string;
  directLicenseOrderId?: string | null;
  nowIso?: string;
}

export interface RightsPreflightResult {
  allowed: boolean;
  code: string;
  reason: string;
  effectiveGrant?: MimiMintGrantRecord;
  dependencyScan?: MimiMintDependencyScanResult;
  isolatedPreviewDataUri?: string;
}

export interface RecordExportInput {
  workspaceId: string;
  designId: string;
  materialRevisionId: string;
  exporterUid: string;
  exporterPlanTier: string;
  exportFormat: 'png' | 'webp' | 'jpeg' | 'svg' | 'pdf';
  manifestItems: MimiMintRendererManifestItem[];
  recordedAtIso?: string;
}

export interface CloseMonthlyPoolInput {
  periodKey: string;
  fundedMinor?: number;
  fundingSourceLabel?: string;
  cutoffAtIso?: string;
  policyOverride?: Partial<MimiMintMonthlyPoolPolicy>;
}

export interface CreateDirectLicenseOrderInput {
  orderId?: string;
  orderLineId?: string;
  contractedUseId?: string;
  editionId: string;
  componentRevision: string;
  buyerUid: string;
  buyerOrganization: string;
  buyerIdentityDisclosure?: MimiMintDirectLicenseOrder['buyerIdentityDisclosure'];
  commercialScope: string;
  projectName: string;
  approvedProvider: string;
  grossMinor?: number;
  creatorShareBps?: number;
  acceptedTermsVersion: string;
  paymentProvider?: 'stripe_sandbox' | 'local_sandbox_simulated' | 'stripe_checkout';
}

export function createMimiMintService(options: MimiMintServiceOptions) {
  const { backend } = options;
  const nowFn = options.nowFn || (() => new Date());
  const flags: MimiMintPilotFlags = {
    ...DEFAULT_MIMI_MINT_PILOT_FLAGS,
    ...(options.flags || {}),
    livePayoutsEnabled: false,
    investmentCheckoutEnabled: false,
    audienceDataSalesEnabled: false,
    modelTrainingEnabled: false,
    publicChainIssuanceEnabled: false,
  };
  const signingSecret =
    options.signingSecret ||
    process.env.MIMI_MINT_RECEIPT_SECRET ||
    'mimi-mint-sandbox-ephemeral-signing-key';
  const defaultOrigin = (options.defaultOrigin || 'https://mimi.you').replace(/\/+$/, '');

  // Public allowlisted view cache with deterministic invalidation on writes/revocations
  const publicViewCache = new Map<
    string,
    { view: MimiMintPublicEditionView; cachedAtMs: number }
  >();

  function invalidateEditionCache(editionIdOrSlug?: string): void {
    if (!editionIdOrSlug) {
      publicViewCache.clear();
      return;
    }
    for (const [key, entry] of publicViewCache.entries()) {
      if (
        key === editionIdOrSlug ||
        entry.view.editionId === editionIdOrSlug ||
        entry.view.slug === editionIdOrSlug
      ) {
        publicViewCache.delete(key);
      }
    }
  }

  function signOffChainReceipt(payload: Record<string, unknown>): {
    contentDigest: string;
    signatureHex: string;
  } {
    const canonical = JSON.stringify(payload);
    const contentDigest = sha256Hex(canonical);
    const signatureHex = createHmac('sha256', signingSecret)
      .update(contentDigest)
      .digest('hex');
    return { contentDigest, signatureHex };
  }

  function assertBalancedLines(lines: MimiMintLedgerLine[], memo: string): void {
    let debit = 0;
    let credit = 0;
    for (const line of lines) {
      if (line.debitMinor < 0 || line.creditMinor < 0) {
        throw new MimiMintError(500, 'UNBALANCED_LEDGER', `Negative ledger amount in ${memo}.`);
      }
      debit += Math.floor(line.debitMinor);
      credit += Math.floor(line.creditMinor);
    }
    if (debit !== credit) {
      throw new MimiMintError(
        500,
        'UNBALANCED_LEDGER',
        `Unbalanced ledger entry (${debit} != ${credit}) for ${memo}.`
      );
    }
  }

  async function postBalancedLedgerEntry(
    tx: Parameters<Parameters<DistributedAiUsageBackend['runTransaction']>[0]>[0],
    entry: Omit<MimiMintLedgerEntry, 'entryId' | 'postedAtIso'>
  ): Promise<MimiMintLedgerEntry> {
    assertBalancedLines(entry.lines, entry.memo);
    const docId = `led_${sha256Hex(entry.idempotencyKey).slice(0, 24)}`;
    const existing = await tx.get<MimiMintLedgerEntry>(MIMI_MINT_COLLECTIONS.ledger, docId);
    if (existing) return existing;
    const record: MimiMintLedgerEntry = {
      ...entry,
      entryId: docId,
      postedAtIso: nowFn().toISOString(),
    };
    await tx.set(MIMI_MINT_COLLECTIONS.ledger, docId, record);
    return record;
  }

  type TxHandle = Parameters<Parameters<DistributedAiUsageBackend['runTransaction']>[0]>[0];

  async function findEditionByIdOrSlug(
    editionIdOrSlug: string,
    tx?: TxHandle
  ): Promise<MimiMintEditionRecord | null> {
    const clean = String(editionIdOrSlug || '').trim();
    if (!clean) return null;
    const direct = tx
      ? await tx.get<MimiMintEditionRecord>(MIMI_MINT_COLLECTIONS.editions, clean)
      : await backend.getDocument<MimiMintEditionRecord>(MIMI_MINT_COLLECTIONS.editions, clean);
    if (direct) return direct;
    const all = tx?.listCollection
      ? await tx.listCollection<MimiMintEditionRecord>(MIMI_MINT_COLLECTIONS.editions, 500)
      : await backend.listCollection<MimiMintEditionRecord>(MIMI_MINT_COLLECTIONS.editions, 500);
    const lower = clean.toLowerCase();
    return (
      all.find(
        (ed) => ed.editionId === clean || ed.slug.toLowerCase() === lower
      ) || null
    );
  }

  async function listGrantsForEdition(
    editionId: string,
    tx?: TxHandle
  ): Promise<MimiMintGrantRecord[]> {
    const all = tx?.listCollection
      ? await tx.listCollection<MimiMintGrantRecord>(MIMI_MINT_COLLECTIONS.grants, 1000)
      : await backend.listCollection<MimiMintGrantRecord>(MIMI_MINT_COLLECTIONS.grants, 1000);
    return all
      .filter((g) => g.editionId === editionId)
      .sort((a, b) => b.grantVersion - a.grantVersion);
  }

  function validateContributors(contributors: MimiMintContributorSplit[]): MimiMintContributorSplit[] {
    if (!Array.isArray(contributors) || contributors.length === 0) {
      throw new MimiMintError(400, 'INVALID_CONTRIBUTORS', 'At least one credited contributor is required.');
    }
    let totalBps = 0;
    const normalized = contributors.map((c) => {
      const shareBps = Math.floor(Number(c.shareBps));
      if (!c.contributorId || !c.displayName || shareBps <= 0) {
        throw new MimiMintError(400, 'INVALID_CONTRIBUTORS', 'Each contributor needs an ID, display name, and positive basis points.');
      }
      totalBps += shareBps;
      return {
        contributorId: String(c.contributorId).trim(),
        displayName: String(c.displayName).trim(),
        handle: normalizeHandle(c.handle || c.displayName),
        role: String(c.role || 'Creator').trim(),
        shareBps,
      };
    });
    if (totalBps !== 10_000) {
      throw new MimiMintError(
        400,
        'INVALID_SPLIT_SUM',
        `Contributor split basis points must sum to 10,000 (100%). Received ${totalBps}.`
      );
    }
    return normalized;
  }

  /**
   * Propose and issue a Mimi Mint edition (free issuance, $0 opening earnings).
   * Runs dependency scan; stops and offers an isolated preview if private pixels are detected.
   */
  async function proposeMintEdition(input: ProposeMintInput): Promise<ProposeMintResult> {
    if (!input.creatorUid?.trim()) {
      throw new MimiMintError(401, 'CREATOR_AUTH_REQUIRED', 'Creator identity is required to propose a Mint.');
    }
    if (!input.acceptedTermsVersion?.trim()) {
      throw new MimiMintError(400, 'TERMS_ACCEPTANCE_REQUIRED', 'Explicit acceptance of versioned publication terms is required.');
    }

    // Fork authority validation
    if (input.assetKind === 'authorized_fork' || input.authorityEvidence.authorityKind === 'fork_with_reuse_license') {
      if (!input.authorityEvidence.parentEditionId || !input.authorityEvidence.reuseGrantId) {
        throw new MimiMintError(
          403,
          'FORK_REUSE_RIGHTS_REQUIRED',
          'A fork must record its parent edition and hold an explicit reuse grant before minting.'
        );
      }
      const parentGrants = await listGrantsForEdition(input.authorityEvidence.parentEditionId);
      const reuseGrant = parentGrants.find(
        (g) =>
          g.grantId === input.authorityEvidence.reuseGrantId &&
          g.status === 'active' &&
          !g.revokedAtIso &&
          g.scopes.onwardDistribution
      );
      if (!reuseGrant) {
        throw new MimiMintError(
          403,
          'FORK_REUSE_GRANT_INVALID',
          'Fork reuse grant is missing, revoked, or does not permit onwardDistribution.'
        );
      }
    }

    const contributors = validateContributors(input.contributors);
    const privateRefs = [
      input.privateSource.privatePortraitRef,
      input.privateSource.rawOriginalAssetRef,
    ].filter((v): v is string => Boolean(v));

    const scan = scanComponentDependenciesAndSanitize({
      svgMarkup: input.svgMarkup,
      privateAssetRefs: privateRefs,
      allowWholeImageDataUri: input.assetKind === 'whole_image',
    });

    if (scan.requiresIsolatedApproval && !input.isolatedPreviewApproved) {
      return {
        status: 'requires_isolated_approval',
        dependencyScan: scan,
        isolatedPreviewDataUri: scan.sanitizedSvgMarkup
          ? svgToDataUri(scan.sanitizedSvgMarkup)
          : undefined,
        message:
          'Private pixels or unapproved SVG dependencies were detected. Review and approve the isolated preview before publishing.',
      };
    }

    const approvedSvg = scan.sanitizedSvgMarkup || input.svgMarkup.trim();
    const approvedDigest = sha256Hex(approvedSvg);
    const nowIso = nowFn().toISOString();
    const editionNumber = input.editionNumber && input.editionNumber > 0 ? Math.floor(input.editionNumber) : 1;
    const slug = normalizeSlug(input.slug || input.editionLabel || input.title);
    const editionId = input.editionId?.trim() || `ed_${slug}_${editionNumber}`;
    const componentRevision = input.componentRevision?.trim() || 'v1';

    const component: MimiMintComponentRevision = {
      componentId: normalizeSlug(input.componentId || 'component'),
      revision: componentRevision,
      label: input.componentLabel.trim(),
      assetKind: input.assetKind,
      visibility: 'approved-preview',
      isDerivedReconstruction: Boolean(
        input.isDerivedReconstruction || input.assetKind === 'reconstructed_layer'
      ),
      parentComponentId: input.parentComponentId || null,
      parentRevision: input.parentRevision || null,
      sanitizedSvgMarkup: approvedSvg,
      approvedPreviewDataUri: svgToDataUri(approvedSvg),
      approvedByteDigest: approvedDigest,
      dependencyScan: scan,
      createdAtIso: nowIso,
    };

    const scopes: Record<MimiMintGrantScope, boolean> = {
      ...DEFAULT_MIMI_MINT_SCOPE_MAP,
      ...(input.requestedScopes || {}),
    };
    // Enforce default-off safety: publicPreview is required only if publishing publicly,
    // and never silently turn on inference, brandLikeness, research, fineTuning, or training.
    const approvedProviders =
      Array.isArray(input.approvedProviders) && input.approvedProviders.length > 0
        ? Array.from(new Set(input.approvedProviders.map((p) => p.trim()).filter(Boolean)))
        : ['mimi-foundry-renderer'];

    const receiptSig = signOffChainReceipt({
      receiptVersion: '1.0',
      editionId,
      slug,
      editionNumber,
      componentId: component.componentId,
      componentRevision: component.revision,
      approvedByteDigest: approvedDigest,
      creatorHandle: normalizeHandle(input.creatorHandle),
      acceptedTermsVersion: input.acceptedTermsVersion,
      issuedAtIso: nowIso,
    });

    const mintKind: MimiMintKind = input.mintKind || 'object';
    const category: MimiMintCategory =
      input.category || (mintKind === 'character' ? 'dolls' : 'frames');
    const reviewState: MimiMintReviewState = input.reviewState || 'in_circulation';
    const assetUrn = buildMintAssetUrn(mintKind, slug);
    const directLicensePriceMinor =
      typeof input.directLicensePriceMinor === 'number' && Number.isFinite(input.directLicensePriceMinor) && input.directLicensePriceMinor >= 100
        ? Math.min(5_000_000, Math.floor(input.directLicensePriceMinor))
        : input.requestedScopes?.directCommercialUse
          ? 1000
          : null;

    const characterIdentity: MimiMintPublicCharacterCard | null =
      mintKind === 'character' && input.characterIdentity
        ? {
            dollId: String(input.characterIdentity.dollId || input.privateSource.sourceRecordId || slug),
            characterName: String(input.characterIdentity.characterName || input.title || input.editionLabel).trim(),
            canonicalTraits: Array.isArray(input.characterIdentity.canonicalTraits)
              ? input.characterIdentity.canonicalTraits.map((t) => String(t).trim()).filter(Boolean)
              : [],
            restrictedRepresentations: Array.isArray(input.characterIdentity.restrictedRepresentations)
              ? input.characterIdentity.restrictedRepresentations.map((t) => String(t).trim()).filter(Boolean)
              : [],
            adaptationPermissions: {
              ...DEFAULT_CHARACTER_ADAPTATION_PERMISSIONS,
              ...(input.characterIdentity.adaptationPermissions || {}),
            },
            appearanceCount: Array.isArray(input.characterIdentity.authorizedAppearances)
              ? input.characterIdentity.authorizedAppearances.length
              : 0,
            authorizedAppearances: Array.isArray(input.characterIdentity.authorizedAppearances)
              ? input.characterIdentity.authorizedAppearances
              : [],
            humanLikenessSeparateRelease: Boolean(input.characterIdentity.humanLikenessSeparateRelease),
          }
        : null;

    const editionRecord: MimiMintEditionRecord = {
      editionId,
      assetUrn,
      slug,
      editionNumber,
      editionLabel: input.editionLabel.trim(),
      title: input.title.trim(),
      description: input.description.trim(),
      mintKind,
      category,
      reviewState,
      creatorUid: input.creatorUid.trim(),
      creatorHandle: normalizeHandle(input.creatorHandle),
      creatorDisplayName: input.creatorDisplayName.trim(),
      verifiedPublishingDomain: (input.verifiedPublishingDomain || 'mimi.you').trim(),
      tags: Array.from(
        new Set((input.tags || []).map((t) => String(t).trim()).filter(Boolean))
      ),
      componentType: (input.componentType || component.componentId).trim(),
      activeComponentId: component.componentId,
      activeComponentRevision: component.revision,
      components: [component],
      contributors,
      splitVersion: 1,
      issuancePriceMinor: 0,
      directLicensePriceMinor,
      currency: 'USD',
      openingEarningsMinor: 0,
      status: 'active',
      acceptedTermsVersion: input.acceptedTermsVersion.trim(),
      issuedAtIso: nowIso,
      updatedAtIso: nowIso,
      authorizedEmbedDomains:
        input.authorizedEmbedDomains && input.authorizedEmbedDomains.length > 0
          ? input.authorizedEmbedDomains
          : ['mimi.you', 'localhost', '127.0.0.1'],
      characterIdentity,
      compositionIngredients: Array.isArray(input.compositionIngredients)
        ? input.compositionIngredients
        : [],
      privateSource: {
        ...input.privateSource,
        ownerUid: input.creatorUid.trim(),
      },
      privateTasteObservationIds: [],
      privateAuthorityEvidence: {
        ...input.authorityEvidence,
        attestedAtIso: input.authorityEvidence.attestedAtIso || nowIso,
      },
      offChainReceipt: {
        receiptVersion: '1.0',
        algorithm: 'HMAC-SHA256-PILOT',
        contentDigest: receiptSig.contentDigest,
        signatureHex: receiptSig.signatureHex,
        issuedAtIso: nowIso,
        verificationMode: 'planned_third_party_verifier',
      },
    };

    const grantId = `grant_${editionId}_${component.componentId}_${component.revision}_v1`;
    const grantRecord: MimiMintGrantRecord = {
      grantId,
      grantVersion: 1,
      editionId,
      componentId: component.componentId,
      componentRevisions: [component.revision],
      rightsHolderId: input.authorityEvidence.rightsHolderId || input.creatorUid,
      authorityEvidence: editionRecord.privateAuthorityEvidence,
      buyerOrClass: scopes.subscriberComposition ? 'eligible_subscribers' : 'public_web',
      scopes,
      purpose: input.purpose || 'Editorial composition and approved public preview',
      medium: input.medium || 'Digital editorial plates and Foundry print exports',
      term: input.term || 'Revocable prospective term; preserves prior lawful accounting',
      territory: input.territory || 'Worldwide',
      attributionRequired: true,
      sublicensingPermitted: false,
      approvedProviders,
      retentionPolicy: input.retentionPolicy || 'No training retention; ephemeral render cache only',
      acceptedTermsVersion: input.acceptedTermsVersion.trim(),
      acceptedAtIso: nowIso,
      effectiveAtIso: nowIso,
      revokedAtIso: null,
      expiresAtIso: null,
      status: 'active',
    };

    await backend.runTransaction(async (tx) => {
      await tx.set(MIMI_MINT_COLLECTIONS.editions, editionId, editionRecord);
      await tx.set(MIMI_MINT_COLLECTIONS.grants, grantId, grantRecord);
    });

    invalidateEditionCache(editionId);
    invalidateEditionCache(slug);

    const publicView = projectPublicEditionView(editionRecord, [grantRecord]);
    return {
      status: 'issued',
      edition: editionRecord,
      publicView,
      grants: [grantRecord],
      dependencyScan: scan,
      message: `${editionRecord.editionLabel} issued for free with $0.00 opening earnings. Private portrait and source files remain unpublished.`,
    };
  }

  /**
   * Public allowlisted view reader (cached with automatic invalidation on edits/revocations).
   */
  async function getPublicEdition(
    editionIdOrSlug: string
  ): Promise<MimiMintPublicEditionView | null> {
    const key = String(editionIdOrSlug || '').trim();
    if (!key) return null;
    const cached = publicViewCache.get(key);
    if (cached && Date.now() - cached.cachedAtMs < 60_000) {
      return cached.view;
    }
    const edition = await findEditionByIdOrSlug(key);
    if (!edition) return null;
    const grants = await listGrantsForEdition(edition.editionId);
    const hasPublicPreview = grants.some(
      (g) => g.status === 'active' && !g.revokedAtIso && g.scopes.publicPreview
    );
    if (!hasPublicPreview && edition.status !== 'active') {
      return null;
    }
    const view = projectPublicEditionView(edition, grants);
    publicViewCache.set(edition.editionId, { view, cachedAtMs: Date.now() });
    publicViewCache.set(edition.slug, { view, cachedAtMs: Date.now() });
    return view;
  }

  async function listPublicEditions(filters?: {
    creatorHandle?: string;
    query?: string;
    tag?: string;
    componentType?: string;
    permittedUse?: 'subscriber' | 'direct';
  }): Promise<MimiMintPublicEditionView[]> {
    const all = await backend.listCollection<MimiMintEditionRecord>(
      MIMI_MINT_COLLECTIONS.editions,
      500
    );
    const results: MimiMintPublicEditionView[] = [];
    for (const edition of all) {
      if (edition.status === 'revoked') continue;
      if (edition.reviewState === 'pending_review' || edition.reviewState === 'withdrawn') continue;
      const grants = await listGrantsForEdition(edition.editionId);
      const allowsPreview = grants.some(
        (g) => g.status === 'active' && !g.revokedAtIso && g.scopes.publicPreview
      );
      if (!allowsPreview) continue;
      const view = projectPublicEditionView(edition, grants);
      if (
        filters?.creatorHandle &&
        normalizeHandle(view.creatorHandle) !== normalizeHandle(filters.creatorHandle)
      ) {
        continue;
      }
      if (
        filters?.tag &&
        !view.tags.some((t) => t.toLowerCase() === filters.tag!.toLowerCase())
      ) {
        continue;
      }
      if (
        filters?.componentType &&
        view.componentType.toLowerCase() !== filters.componentType.toLowerCase()
      ) {
        continue;
      }
      if (filters?.permittedUse === 'subscriber' && !view.subscriberIncluded) continue;
      if (filters?.permittedUse === 'direct' && !view.directLicenseAvailable) continue;
      if (filters?.query) {
        const q = filters.query.toLowerCase();
        const hay = `${view.editionLabel} ${view.title} ${view.creatorCredit} ${view.componentLabel} ${view.category} ${view.mintKind} ${view.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      results.push(view);
    }
    return results.sort((a, b) => b.issuedAtIso.localeCompare(a.issuedAtIso));
  }

  /**
   * Lists editions owned by a creator across review states (for My Mint Tin in Pocket).
   */
  async function listEditionsByCreator(creatorUid: string): Promise<MimiMintPublicEditionView[]> {
    const cleanUid = String(creatorUid || '').trim();
    if (!cleanUid) return [];
    const all = await backend.listCollection<MimiMintEditionRecord>(
      MIMI_MINT_COLLECTIONS.editions,
      500
    );
    const owned = all.filter((ed) => ed.creatorUid === cleanUid);
    const views = await Promise.all(
      owned.map(async (edition) => {
        const grants = await listGrantsForEdition(edition.editionId);
        return projectPublicEditionView(edition, grants);
      })
    );
    return views.sort((a, b) => b.issuedAtIso.localeCompare(a.issuedAtIso));
  }

  /**
   * Updates the creator-settable USD commercial license price (minor units / cents) on an edition.
   * Only the edition owner may set or clear this price.
   */
  async function updateEditionLicensePrice(params: {
    editionId: string;
    creatorUid: string;
    priceMinor: number | null;
  }): Promise<MimiMintPublicEditionView> {
    const edition = await findEditionByIdOrSlug(params.editionId);
    if (!edition) {
      throw new MimiMintError(404, 'EDITION_NOT_FOUND', `Edition "${params.editionId}" was not found.`);
    }
    if (edition.creatorUid !== params.creatorUid) {
      throw new MimiMintError(403, 'NOT_EDITION_OWNER', 'Only the creator can update this license price.');
    }
    let normalizedPrice: number | null = null;
    if (params.priceMinor !== null) {
      const value = Math.floor(Number(params.priceMinor));
      if (!Number.isFinite(value) || value < 100 || value > 5_000_000) {
        throw new MimiMintError(
          400,
          'INVALID_LICENSE_PRICE',
          'Commercial license price must be between $1.00 and $50,000.00 (or cleared to disable direct purchase).'
        );
      }
      normalizedPrice = value;
    }
    const updated: MimiMintEditionRecord = {
      ...edition,
      directLicensePriceMinor: normalizedPrice,
      updatedAtIso: nowFn().toISOString(),
    };
    await backend.runTransaction(async (tx) => {
      await tx.set(MIMI_MINT_COLLECTIONS.editions, updated.editionId, updated);
    });
    invalidateEditionCache(updated.editionId);
    invalidateEditionCache(updated.slug);
    const grants = await listGrantsForEdition(updated.editionId);
    return projectPublicEditionView(updated, grants);
  }

  /**
   * Updates an edition's publication review state (pending_review -> in_circulation / withdrawn).
   */
  async function updateEditionReviewState(params: {
    editionId: string;
    actorUid: string;
    isAdmin?: boolean;
    reviewState: MimiMintReviewState;
    reviewNote?: string;
  }): Promise<MimiMintPublicEditionView> {
    const edition = await findEditionByIdOrSlug(params.editionId);
    if (!edition) {
      throw new MimiMintError(404, 'EDITION_NOT_FOUND', `Edition "${params.editionId}" was not found.`);
    }
    if (edition.creatorUid !== params.actorUid && !params.isAdmin) {
      throw new MimiMintError(403, 'REVIEW_FORBIDDEN', 'Only the edition creator or a reviewer can update this status.');
    }
    const updated: MimiMintEditionRecord = {
      ...edition,
      reviewState: params.reviewState,
      reviewNote: params.reviewNote ? String(params.reviewNote).slice(0, 400) : edition.reviewNote,
      status: params.reviewState === 'withdrawn' ? 'revoked' : edition.status === 'revoked' ? 'active' : edition.status,
      updatedAtIso: nowFn().toISOString(),
    };
    await backend.runTransaction(async (tx) => {
      await tx.set(MIMI_MINT_COLLECTIONS.editions, updated.editionId, updated);
    });
    invalidateEditionCache(updated.editionId);
    invalidateEditionCache(updated.slug);
    const grants = await listGrantsForEdition(updated.editionId);
    return projectPublicEditionView(updated, grants);
  }

  /**
   * Records an authorized creative appearance for a Character or Object Mint (Creative Lineage).
   */
  async function recordAuthorizedAppearance(params: {
    editionId: string;
    title: string;
    interpreterHandle: string;
    interpreterDisplayName: string;
    roleSummary: string;
    publicationPath?: string;
    ingredients?: MimiMintCompositionIngredient[];
  }): Promise<MimiMintAuthorizedAppearance> {
    const edition = await findEditionByIdOrSlug(params.editionId);
    if (!edition) {
      throw new MimiMintError(404, 'EDITION_NOT_FOUND', `Edition "${params.editionId}" was not found.`);
    }
    const nowIso = nowFn().toISOString();
    const appearance: MimiMintAuthorizedAppearance = {
      appearanceId: `app_${sha256Hex(`${edition.editionId}:${params.title}:${params.interpreterHandle}:${nowIso}`).slice(0, 12)}`,
      title: String(params.title || 'Untitled Editorial').trim().slice(0, 140),
      interpreterHandle: normalizeHandle(params.interpreterHandle),
      interpreterDisplayName: String(params.interpreterDisplayName || params.interpreterHandle).trim().slice(0, 80),
      roleSummary: String(params.roleSummary || 'Art direction and interpretation').trim().slice(0, 180),
      publicationPath: params.publicationPath ? String(params.publicationPath).trim().slice(0, 200) : undefined,
      recordedAtIso: nowIso,
      ingredients: Array.isArray(params.ingredients) ? params.ingredients : [],
    };
    const currentCharacter: MimiMintPublicCharacterCard = edition.characterIdentity || {
      dollId: edition.privateSource.sourceRecordId || edition.editionId,
      characterName: edition.title,
      canonicalTraits: [],
      restrictedRepresentations: [],
      adaptationPermissions: { ...DEFAULT_CHARACTER_ADAPTATION_PERMISSIONS },
      appearanceCount: 0,
      authorizedAppearances: [],
      humanLikenessSeparateRelease: false,
    };
    const nextAppearances = [appearance, ...(currentCharacter.authorizedAppearances || [])].slice(0, 50);
    const updated: MimiMintEditionRecord = {
      ...edition,
      characterIdentity: {
        ...currentCharacter,
        appearanceCount: nextAppearances.length,
        authorizedAppearances: nextAppearances,
      },
      updatedAtIso: nowIso,
    };
    await backend.runTransaction(async (tx) => {
      await tx.set(MIMI_MINT_COLLECTIONS.editions, updated.editionId, updated);
    });
    invalidateEditionCache(updated.editionId);
    invalidateEditionCache(updated.slug);
    return appearance;
  }

  /**
   * Returns the approved SVG bytes with an embedded, allowlisted provenance <metadata> manifest.
   */
  async function getEditionProvenanceSvg(
    editionIdOrSlug: string,
    origin?: string
  ): Promise<{ svg: string; filename: string; view: MimiMintPublicEditionView } | null> {
    const view = await getPublicEdition(editionIdOrSlug);
    if (!view || !view.approvedPreviewSvg) return null;
    const cleanOrigin = (origin || defaultOrigin).replace(/\/+$/, '');
    const licenseType = view.directLicenseAvailable && view.subscriberIncluded
      ? 'subscriber-included+direct-commercial'
      : view.subscriberIncluded
        ? 'subscriber-included'
        : view.directLicenseAvailable
          ? 'direct-commercial'
          : 'display-only';
    const embeddedSvg = embedSvgProvenanceManifest(view.approvedPreviewSvg, {
      assetUrn: view.assetUrn,
      editionId: view.editionId,
      editionLabel: view.editionLabel,
      mintKind: view.mintKind,
      componentId: view.componentId,
      componentRevision: view.componentRevision,
      creatorCredit: view.creatorCredit,
      creatorHandle: view.creatorHandle,
      licenseType,
      approvedByteDigest: view.approvedByteDigest,
      canonicalUrl: `${cleanOrigin}${view.canonicalEditionPath}`,
      issuedAtIso: view.issuedAtIso,
      ingredients: view.compositionIngredients,
    });
    return {
      svg: embeddedSvg,
      filename: `${view.slug}-${view.componentRevision}-provenance.svg`,
      view,
    };
  }

  /**
   * Update or revoke a specific scope on an edition's grant (creates a new versioned grant
   * or revokes in place). Invalidates public caches and preserves historical accounting!
   */
  async function updateOrRevokeGrantScope(params: {
    editionId: string;
    creatorUid: string;
    scope: MimiMintGrantScope;
    enabled: boolean;
    reason?: string;
    approvedProviders?: string[];
  }): Promise<MimiMintGrantRecord> {
    const edition = await findEditionByIdOrSlug(params.editionId);
    if (!edition) {
      throw new MimiMintError(404, 'EDITION_NOT_FOUND', `Edition "${params.editionId}" was not found.`);
    }
    if (edition.creatorUid !== params.creatorUid) {
      throw new MimiMintError(403, 'NOT_EDITION_OWNER', 'Only the edition creator can modify or revoke grants.');
    }

    const nowIso = nowFn().toISOString();
    const updatedGrant = await backend.runTransaction(async (tx) => {
      const existingGrants = await listGrantsForEdition(edition.editionId, tx);
      const latest = existingGrants[0];
      if (!latest) {
        throw new MimiMintError(404, 'GRANT_NOT_FOUND', 'No existing grant found for edition.');
      }
      // Mark superseded version inactive if creating a new version
      const nextVersion = latest.grantVersion + 1;
      const nextGrantId = `grant_${edition.editionId}_${latest.componentId}_${edition.activeComponentRevision}_v${nextVersion}`;
      const nextScopes: Record<MimiMintGrantScope, boolean> = {
        ...latest.scopes,
        [params.scope]: params.enabled,
      };
      const nextGrant: MimiMintGrantRecord = {
        ...latest,
        grantId: nextGrantId,
        grantVersion: nextVersion,
        scopes: nextScopes,
        approvedProviders: params.approvedProviders
          ? Array.from(new Set(params.approvedProviders))
          : latest.approvedProviders,
        effectiveAtIso: nowIso,
        revokedAtIso: null,
        revocationReason: !params.enabled ? params.reason || `Scope ${params.scope} withdrawn` : null,
        status: 'active',
      };
      const retiredLatest: MimiMintGrantRecord = {
        ...latest,
        status: 'revoked',
        revokedAtIso: nowIso,
        revocationReason: `Superseded by grant v${nextVersion}`,
      };
      await tx.set(MIMI_MINT_COLLECTIONS.grants, latest.grantId, retiredLatest);
      await tx.set(MIMI_MINT_COLLECTIONS.grants, nextGrantId, nextGrant);

      // If withdrawing audienceResearch, stamp withdrawnAtIso on matching taste observations
      if (params.scope === 'audienceResearch' && !params.enabled && tx.listCollection) {
        const obs = await tx.listCollection<MimiMintTasteObservation>(
          MIMI_MINT_COLLECTIONS.tasteObservations,
          500
        );
        for (const item of obs) {
          if (item.creatorUid === params.creatorUid && item.purpose === 'audienceResearch' && !item.withdrawnAtIso) {
            await tx.set(MIMI_MINT_COLLECTIONS.tasteObservations, item.observationId, {
              ...item,
              withdrawnAtIso: nowIso,
            });
          }
        }
      }

      return nextGrant;
    });

    invalidateEditionCache(edition.editionId);
    invalidateEditionCache(edition.slug);
    return updatedGrant;
  }

  /**
   * Server-side preflight rights & dependency recheck before retrieval, provider dispatch,
   * export, research export, or purchase fulfillment.
   */
  async function evaluateMintRightsPreflight(
    input: RightsPreflightInput
  ): Promise<RightsPreflightResult> {
    const edition = await findEditionByIdOrSlug(input.editionId);
    if (!edition) {
      return {
        allowed: false,
        code: 'EDITION_NOT_FOUND',
        reason: 'Requested edition does not exist.',
      };
    }

    if (edition.status !== 'active') {
      return {
        allowed: false,
        code: 'EDITION_BLOCKED',
        reason: `Edition "${edition.editionLabel}" is currently ${edition.status} and cannot be dispatched.`,
      };
    }

    // 1. Block any attempt to transmit private portrait or raw source references
    const privateRefs = [
      edition.privateSource.privatePortraitRef,
      edition.privateSource.rawOriginalAssetRef,
    ].filter((v): v is string => Boolean(v));

    if (input.attemptedAssetRef) {
      const refLower = input.attemptedAssetRef.toLowerCase();
      if (
        refLower.includes('private://') ||
        refLower.includes('portrait') ||
        privateRefs.some((p) => input.attemptedAssetRef!.includes(p))
      ) {
        return {
          allowed: false,
          code: 'PRIVATE_ASSET_TRANSMISSION_BLOCKED',
          reason:
            'Private portrait or unpublished source pixels cannot be transmitted or exported under this edition.',
        };
      }
    }

    // 2. If SVG payload supplied, re-run dependency scan at adapter boundary
    if (input.svgPayloadToDispatch) {
      const scan = scanComponentDependenciesAndSanitize({
        svgMarkup: input.svgPayloadToDispatch,
        privateAssetRefs: privateRefs,
      });
      if (!scan.passed) {
        return {
          allowed: false,
          code: 'PRIVATE_PIXEL_DEPENDENCY_BLOCKED',
          reason:
            'Dispatched component depends on private pixels or hidden/unapproved SVG layers. Approve an isolated preview first.',
          dependencyScan: scan,
          isolatedPreviewDataUri: scan.sanitizedSvgMarkup
            ? svgToDataUri(scan.sanitizedSvgMarkup)
            : undefined,
        };
      }
    }

    const nowMs = Date.parse(input.nowIso || nowFn().toISOString());
    const grants = await listGrantsForEdition(edition.editionId);

    // Check active grants bound to the exact component revision
    const matchingGrant = grants.find((g) => {
      if (g.status !== 'active') return false;
      if (g.revokedAtIso && Date.parse(g.revokedAtIso) <= nowMs) return false;
      if (g.expiresAtIso && Date.parse(g.expiresAtIso) <= nowMs) return false;
      if (input.componentId && g.componentId !== input.componentId) return false;
      if (!g.componentRevisions.includes(input.componentRevision)) return false;
      return true;
    });

    if (!matchingGrant) {
      return {
        allowed: false,
        code: 'NO_ACTIVE_VERSION_GRANT',
        reason: `No active grant covers component revision "${input.componentRevision}" on "${edition.editionLabel}".`,
      };
    }

    // 3. Check specific scope (default-deny)
    let scopePermitted = Boolean(matchingGrant.scopes[input.requestedScope]);

    // Check if an accepted direct license order explicitly authorizes this specific commercial/inference use
    let matchedDirectOrder: MimiMintDirectLicenseOrder | null = null;
    if (input.directLicenseOrderId) {
      const order = await backend.getDocument<MimiMintDirectLicenseOrder>(
        MIMI_MINT_COLLECTIONS.directOrders,
        input.directLicenseOrderId
      );
      if (
        order &&
        order.editionId === edition.editionId &&
        order.componentRevision === input.componentRevision &&
        order.buyerUid === input.actorUid &&
        order.fundingStatus === 'settled' &&
        (input.requestedScope === 'directCommercialUse' ||
          input.requestedScope === 'externalAIInference')
      ) {
        matchedDirectOrder = order;
        if (input.requestedScope === 'directCommercialUse' && matchingGrant.scopes.directCommercialUse) {
          scopePermitted = true;
        }
        if (
          input.requestedScope === 'externalAIInference' &&
          order.approvedProvider === input.provider &&
          (matchingGrant.scopes.externalAIInference || matchingGrant.scopes.directCommercialUse)
        ) {
          scopePermitted = true;
        }
      }
    }

    if (!scopePermitted) {
      return {
        allowed: false,
        code: 'SCOPE_NOT_GRANTED',
        reason: `Permission scope "${input.requestedScope}" is denied or has been withdrawn on "${edition.editionLabel}".`,
      };
    }

    // 4. Separate subject/photographer release enforcement for Brand Likeness
    if (input.requestedScope === 'brandLikeness') {
      if (
        !matchingGrant.authorityEvidence.subjectReleaseDocumented ||
        !matchingGrant.authorityEvidence.photographerReleaseDocumented
      ) {
        return {
          allowed: false,
          code: 'LIKENESS_RELEASE_MISSING',
          reason:
            'Brand Likeness requires separate documented subject and photographer release evidence.',
        };
      }
    }

    // 5. Provider allowlist check before dispatch
    if (input.provider) {
      const allowedProviders = new Set<string>(matchingGrant.approvedProviders);
      if (matchedDirectOrder?.approvedProvider) {
        allowedProviders.add(matchedDirectOrder.approvedProvider);
      }
      if (!allowedProviders.has(input.provider)) {
        return {
          allowed: false,
          code: 'UNAPPROVED_AI_PROVIDER',
          reason: `Provider "${input.provider}" is not in the creator's approved provider list (${Array.from(allowedProviders).join(', ') || 'none'}). Dispatch blocked.`,
        };
      }
    }

    return {
      allowed: true,
      code: 'GRANT_VERIFIED',
      reason: `Authorized under grant ${matchingGrant.grantId} (v${matchingGrant.grantVersion}) for ${input.componentRevision}.`,
      effectiveGrant: matchingGrant,
    };
  }

  /**
   * Records a discovery event (views, embed clicks, studio opens, abandoned selections).
   * Always earns $0.00.
   */
  async function recordDiscoveryEvent(params: {
    editionId: string;
    componentRevision?: string;
    eventKind: MimiMintDiscoveryEvent['eventKind'];
    sourceDomain?: string;
    actorUid?: string | null;
  }): Promise<MimiMintDiscoveryEvent> {
    const edition = await findEditionByIdOrSlug(params.editionId);
    if (!edition) {
      throw new MimiMintError(404, 'EDITION_NOT_FOUND', `Edition "${params.editionId}" not found.`);
    }
    const nowIso = nowFn().toISOString();
    const eventId = `disc_${Date.now().toString(36)}_${sha256Hex(`${edition.editionId}:${params.eventKind}:${nowIso}:${Math.random()}`).slice(0, 10)}`;
    const record: MimiMintDiscoveryEvent = {
      eventId,
      editionId: edition.editionId,
      componentRevision: params.componentRevision || edition.activeComponentRevision,
      eventKind: params.eventKind,
      sourceDomain: params.sourceDomain,
      actorUid: params.actorUid ?? null,
      occurredAtIso: nowIso,
      earnedMinor: 0,
    };
    await backend.runTransaction(async (tx) => {
      await tx.set(MIMI_MINT_COLLECTIONS.discovery, eventId, record);
    });
    return record;
  }

  /**
   * Records an observable AI / renderer evidence event (selected, dispatchedApprovedPayload,
   * providerAcknowledged, generationCompleted, componentPlaced, exportSucceeded).
   * Visual resemblance scores are informational only and strictly earn 0.
   */
  async function recordEvidenceEvent(params: {
    runId: string;
    attemptNumber?: number;
    editionId: string;
    componentId?: string;
    componentRevision?: string;
    actorUid: string;
    workspaceId: string;
    designId?: string;
    state: MimiMintEvidenceState;
    approvedByteDigest?: string;
    provider?: string;
    model?: string;
    resultRef?: string;
    resemblanceScore?: number;
  }): Promise<MimiMintEvidenceEvent> {
    const edition = await findEditionByIdOrSlug(params.editionId);
    if (!edition) {
      throw new MimiMintError(404, 'EDITION_NOT_FOUND', `Edition "${params.editionId}" not found.`);
    }
    const comp =
      edition.components.find(
        (c) =>
          (!params.componentRevision || c.revision === params.componentRevision) &&
          (!params.componentId || c.componentId === params.componentId)
      ) || edition.components[0];

    const nowIso = nowFn().toISOString();
    const evidenceId = `ev_${sha256Hex(`${params.runId}:${params.attemptNumber || 1}:${edition.editionId}:${params.state}:${nowIso}`).slice(0, 16)}`;
    const record: MimiMintEvidenceEvent = {
      evidenceId,
      runId: params.runId,
      attemptNumber: Math.max(1, Math.floor(params.attemptNumber || 1)),
      editionId: edition.editionId,
      componentId: params.componentId || comp?.componentId || edition.activeComponentId,
      componentRevision: params.componentRevision || comp?.revision || edition.activeComponentRevision,
      actorUid: params.actorUid,
      workspaceId: params.workspaceId,
      designId: params.designId,
      state: params.state,
      approvedByteDigest: params.approvedByteDigest || comp?.approvedByteDigest || '',
      provider: params.provider,
      model: params.model,
      resultRef: params.resultRef,
      resemblanceScore:
        typeof params.resemblanceScore === 'number'
          ? Math.max(0, Math.min(1, params.resemblanceScore))
          : undefined,
      earnedMinor: 0,
      recordedAtIso: nowIso,
    };

    await backend.runTransaction(async (tx) => {
      await tx.set(MIMI_MINT_COLLECTIONS.evidence, evidenceId, record);
    });
    return record;
  }

  /**
   * Finalizes a successful Foundry export from its renderer manifest and writes durable receipts.
   * Rules enforced:
   * - Dedup key: workspaceId + designId + materialRevisionId + editionId
   * - One unit per distinct eligible edition per qualifying revision
   * - Repeated placements, extra SVG paths, retries, and format changes add zero
   * - Excludes creator self-use, ineligible plans, unauthorized editions, and direct-licensed uses of that edition
   * - Direct license on edition A leaves eligible edition B on the same export eligible for the pool
   */
  async function recordFoundryExportReceipt(
    input: RecordExportInput
  ): Promise<{
    receipts: MimiMintExportReceipt[];
    rendererManifestDigest: string;
  }> {
    if (!input.workspaceId || !input.designId || !input.materialRevisionId || !input.exporterUid) {
      throw new MimiMintError(
        400,
        'INVALID_EXPORT_MANIFEST',
        'workspaceId, designId, materialRevisionId, and exporterUid are required.'
      );
    }
    if (!Array.isArray(input.manifestItems) || input.manifestItems.length === 0) {
      return { receipts: [], rendererManifestDigest: sha256Hex('empty') };
    }

    const recordedAtIso = input.recordedAtIso || nowFn().toISOString();
    const periodKey = getUtcPeriodKey(recordedAtIso);

    // Aggregate repeated placements of the same edition in a single export manifest
    const grouped = new Map<
      string,
      { item: MimiMintRendererManifestItem; totalPlacements: number }
    >();
    for (const item of input.manifestItems) {
      if (!item?.editionId) continue;
      const existing = grouped.get(item.editionId);
      const count = Math.max(1, Math.floor(item.placementCount || 1));
      if (existing) {
        existing.totalPlacements += count;
        if (item.directLicenseOrderId && !existing.item.directLicenseOrderId) {
          existing.item = {
            ...existing.item,
            directLicenseOrderId: item.directLicenseOrderId,
            directContractedUseId: item.directContractedUseId,
          };
        }
      } else {
        grouped.set(item.editionId, { item, totalPlacements: count });
      }
    }

    const manifestDigest = sha256Hex(
      JSON.stringify({
        workspaceId: input.workspaceId,
        designId: input.designId,
        materialRevisionId: input.materialRevisionId,
        editions: Array.from(grouped.keys()).sort(),
      })
    );

    const eligibleTiers = new Set(flags.eligibleSubscriptionTiers.map((t) => t.toLowerCase()));
    const isEligibleSubscriber = eligibleTiers.has(String(input.exporterPlanTier || '').toLowerCase());

    const writtenReceipts: MimiMintExportReceipt[] = [];

    for (const [editionId, entry] of grouped.entries()) {
      const edition = await findEditionByIdOrSlug(editionId);
      if (!edition) continue;

      const dedupKey = `${input.workspaceId}::${input.designId}::${input.materialRevisionId}::${edition.editionId}`;
      const receiptId = `rcpt_${sha256Hex(dedupKey).slice(0, 20)}`;

      // Recheck rights before crediting export
      const hasDirectOverride = Boolean(entry.item.directLicenseOrderId);
      const preflight = await evaluateMintRightsPreflight({
        editionId: edition.editionId,
        componentId: entry.item.componentId || edition.activeComponentId,
        componentRevision: entry.item.componentRevision || edition.activeComponentRevision,
        requestedScope: hasDirectOverride ? 'directCommercialUse' : 'subscriberComposition',
        actorUid: input.exporterUid,
        provider: 'mimi-foundry-renderer',
        directLicenseOrderId: entry.item.directLicenseOrderId || null,
        nowIso: recordedAtIso,
      });

      const receipt = await backend.runTransaction(async (tx) => {
        const existing = await tx.get<MimiMintExportReceipt>(
          MIMI_MINT_COLLECTIONS.receipts,
          receiptId
        );
        if (existing) {
          // Idempotent on re-download, format switch (png -> webp -> svg), or duplicate event
          const updated: MimiMintExportReceipt = {
            ...existing,
            duplicateCountIgnored: existing.duplicateCountIgnored + 1,
          };
          await tx.set(MIMI_MINT_COLLECTIONS.receipts, receiptId, updated);
          return updated;
        }

        let fundingRoute: MimiMintExportReceipt['fundingRoute'] = 'subscription_pool';
        let qualifyingUnits: 0 | 1 = 1;
        let exclusionReason: string | undefined;

        if (hasDirectOverride) {
          fundingRoute = 'direct_license';
          qualifyingUnits = 0; // Route exclusivity: zero pool units for a direct-licensed use
          exclusionReason = 'Covered by direct special-use license order; excluded from subscription pool.';
        } else if (edition.creatorUid === input.exporterUid) {
          fundingRoute = 'excluded_self_use';
          qualifyingUnits = 0;
          exclusionReason = 'Creator self-use is excluded from subscription pool earnings.';
        } else if (!isEligibleSubscriber) {
          fundingRoute = 'excluded_ineligible';
          qualifyingUnits = 0;
          exclusionReason = `Plan "${input.exporterPlanTier}" is not an eligible subscription tier for the monthly pool.`;
        } else if (!preflight.allowed || !preflight.effectiveGrant) {
          fundingRoute = 'excluded_unauthorized';
          qualifyingUnits = 0;
          exclusionReason = preflight.reason;
        }

        const newReceipt: MimiMintExportReceipt = {
          receiptId,
          dedupKey,
          workspaceId: input.workspaceId,
          designId: input.designId,
          materialRevisionId: input.materialRevisionId,
          exporterUid: input.exporterUid,
          exporterPlanTier: input.exporterPlanTier,
          exportFormat: input.exportFormat,
          editionId: edition.editionId,
          componentId: entry.item.componentId || edition.activeComponentId,
          componentRevision: entry.item.componentRevision || edition.activeComponentRevision,
          grantId: preflight.effectiveGrant?.grantId || 'none',
          grantVersion: preflight.effectiveGrant?.grantVersion || 0,
          acceptedTermsVersion:
            preflight.effectiveGrant?.acceptedTermsVersion || edition.acceptedTermsVersion,
          fundingRoute,
          qualifyingUnits,
          directLicenseOrderId: entry.item.directLicenseOrderId || null,
          directContractedUseId: entry.item.directContractedUseId || null,
          rendererManifestDigest: manifestDigest,
          placementCountOnExport: entry.totalPlacements,
          periodKey,
          recordedAtIso,
          duplicateCountIgnored: 0,
          exclusionReason,
        };

        await tx.set(MIMI_MINT_COLLECTIONS.receipts, receiptId, newReceipt);
        return newReceipt;
      });

      writtenReceipts.push(receipt);

      // Record observable placement & exportSucceeded evidence events
      await recordEvidenceEvent({
        runId: `export_${receiptId}`,
        editionId: edition.editionId,
        componentId: receipt.componentId,
        componentRevision: receipt.componentRevision,
        actorUid: input.exporterUid,
        workspaceId: input.workspaceId,
        designId: input.designId,
        state: 'componentPlaced',
        approvedByteDigest: entry.item.approvedByteDigest,
        provider: 'mimi-foundry-renderer',
        resultRef: manifestDigest,
      });
      await recordEvidenceEvent({
        runId: `export_${receiptId}`,
        editionId: edition.editionId,
        componentId: receipt.componentId,
        componentRevision: receipt.componentRevision,
        actorUid: input.exporterUid,
        workspaceId: input.workspaceId,
        designId: input.designId,
        state: 'exportSucceeded',
        approvedByteDigest: entry.item.approvedByteDigest,
        provider: 'mimi-foundry-renderer',
        resultRef: receiptId,
      });
    }

    return {
      receipts: writtenReceipts,
      rendererManifestDigest: manifestDigest,
    };
  }

  /**
   * Configures or updates an open monthly pool (estimated until closed).
   */
  async function configureMonthlyPool(params: {
    periodKey: string;
    fundedMinor: number;
    fundingSourceLabel?: string;
    cutoffAtIso?: string;
    policyOverride?: Partial<MimiMintMonthlyPoolPolicy>;
  }): Promise<MimiMintMonthlyPoolPeriod> {
    const cleanFunded = Math.max(0, Math.floor(params.fundedMinor));
    const cutoffAtIso = params.cutoffAtIso || getUtcMonthCutoffIso(params.periodKey);
    const nowIso = nowFn().toISOString();

    return backend.runTransaction(async (tx) => {
      const existing = await tx.get<MimiMintMonthlyPoolPeriod>(
        MIMI_MINT_COLLECTIONS.pools,
        params.periodKey
      );
      if (existing && existing.status === 'closed') {
        throw new MimiMintError(
          409,
          'POOL_ALREADY_CLOSED',
          `Monthly pool ${params.periodKey} is closed and frozen. Record a linked post-close adjustment instead.`
        );
      }

      const carriedIn = existing?.carriedForwardInMinor || 0;
      const policy: MimiMintMonthlyPoolPolicy = {
        policyVersion: params.policyOverride?.policyVersion || 'pool-policy-v1',
        currency: 'USD',
        eligiblePlanTiers:
          params.policyOverride?.eligiblePlanTiers || [...flags.eligibleSubscriptionTiers],
        poolFundingShareBps:
          params.policyOverride?.poolFundingShareBps ?? flags.poolFundingShareBps,
        unitWeightPerEditionRevision: 1,
      };

      const next: MimiMintMonthlyPoolPeriod = {
        periodKey: params.periodKey,
        currency: 'USD',
        status: 'open_estimated',
        policy,
        fundingSourceLabel:
          params.fundingSourceLabel ||
          existing?.fundingSourceLabel ||
          'Collected eligible subscription revenue (sandbox)',
        fundedMinor: cleanFunded,
        carriedForwardInMinor: carriedIn,
        effectiveFundedMinor: cleanFunded + carriedIn,
        carriedForwardOutMinor: 0,
        carriedForwardApplied: false,
        cutoffAtIso,
        allocationRunId: null,
        totalEligibleUnits: existing?.totalEligibleUnits || 0,
        editionUnitCounts: existing?.editionUnitCounts || {},
        allocations: existing?.allocations || [],
        adjustments: existing?.adjustments || [],
        closedAtIso: null,
        updatedAtIso: nowIso,
      };

      await tx.set(MIMI_MINT_COLLECTIONS.pools, params.periodKey, next);
      return next;
    });
  }

  /**
   * Computes a live estimate (for open periods) or returns frozen close (for closed periods).
   */
  async function computePoolAllocationsPreview(
    pool: MimiMintMonthlyPoolPeriod,
    tx?: TxHandle
  ): Promise<{
    totalEligibleUnits: number;
    editionUnitCounts: Record<string, number>;
    allocations: MimiMintPoolAllocationRow[];
  }> {
    const allReceipts = tx?.listCollection
      ? await tx.listCollection<MimiMintExportReceipt>(MIMI_MINT_COLLECTIONS.receipts, 5000)
      : await backend.listCollection<MimiMintExportReceipt>(MIMI_MINT_COLLECTIONS.receipts, 5000);
    const cutoffMs = Date.parse(pool.cutoffAtIso);
    const qualifying = allReceipts.filter(
      (r) =>
        r.periodKey === pool.periodKey &&
        r.fundingRoute === 'subscription_pool' &&
        r.qualifyingUnits === 1 &&
        Date.parse(r.recordedAtIso) <= cutoffMs
    );

    const unitsByEdition = new Map<string, { units: number; receiptIds: string[] }>();
    for (const r of qualifying) {
      const entry = unitsByEdition.get(r.editionId) || { units: 0, receiptIds: [] };
      entry.units += r.qualifyingUnits;
      entry.receiptIds.push(r.receiptId);
      unitsByEdition.set(r.editionId, entry);
    }

    const editionUnitCounts: Record<string, number> = {};
    let totalEligibleUnits = 0;
    const editionWeightItems: Array<{ id: string; weight: number }> = [];

    for (const [editionId, data] of Array.from(unitsByEdition.entries()).sort(([a], [b]) =>
      a < b ? -1 : a > b ? 1 : 0
    )) {
      editionUnitCounts[editionId] = data.units;
      totalEligibleUnits += data.units;
      editionWeightItems.push({ id: editionId, weight: data.units });
    }

    if (totalEligibleUnits === 0) {
      return { totalEligibleUnits: 0, editionUnitCounts, allocations: [] };
    }

    // Stage 1: Apportion effectiveFundedMinor across editions (integer minor units + largest remainders + stable ID tie-break)
    const editionMinorMap = allocateIntegerMinorUnits(
      pool.effectiveFundedMinor,
      editionWeightItems
    );

    const allocations: MimiMintPoolAllocationRow[] = [];
    for (const [editionId, data] of Array.from(unitsByEdition.entries()).sort(([a], [b]) =>
      a < b ? -1 : a > b ? 1 : 0
    )) {
      const edition = await findEditionByIdOrSlug(editionId, tx);
      const editionGrossMinor = editionMinorMap.get(editionId) || 0;
      const contributors: MimiMintContributorSplit[] = edition?.contributors || [
        {
          contributorId: edition?.creatorUid || `creator_${editionId}`,
          displayName: edition?.creatorDisplayName || editionId,
          handle: edition?.creatorHandle || editionId,
          role: 'Creator',
          shareBps: 10_000,
        },
      ];

      // Stage 2: Apportion editionGrossMinor across contributors by basis points with deterministic tie-breaking
      const contributorMinorMap = allocateIntegerMinorUnits(
        editionGrossMinor,
        contributors.map((c) => ({ id: c.contributorId, weight: c.shareBps }))
      );

      for (const contributor of contributors) {
        allocations.push({
          editionId,
          editionLabel: edition?.editionLabel || editionId,
          contributorId: contributor.contributorId,
          contributorHandle: contributor.handle,
          contributorDisplayName: contributor.displayName,
          editionUnits: data.units,
          totalPoolUnits: totalEligibleUnits,
          editionGrossMinor,
          contributorShareBps: contributor.shareBps,
          contributorEarnedMinor: contributorMinorMap.get(contributor.contributorId) || 0,
          splitVersion: edition?.splitVersion || 1,
          receiptIds: [...data.receiptIds].sort(),
        });
      }
    }

    return { totalEligibleUnits, editionUnitCounts, allocations };
  }

  /**
   * Atomically closes a monthly subscription pool period EXACTLY ONCE (safe under concurrent reruns).
   * - If 0 eligible units, carries balance forward once into the next UTC month with an auditable ledger entry.
   * - Saves denominator, unit counts, policy version, cutoff, and allocationRunId for full replay/reconciliation.
   */
  async function closeMonthlyPoolPeriod(
    input: CloseMonthlyPoolInput
  ): Promise<{
    pool: MimiMintMonthlyPoolPeriod;
    alreadyClosed: boolean;
  }> {
    const nowIso = nowFn().toISOString();

    // Ensure pool document exists if fundedMinor supplied
    if (typeof input.fundedMinor === 'number') {
      const current = await backend.getDocument<MimiMintMonthlyPoolPeriod>(
        MIMI_MINT_COLLECTIONS.pools,
        input.periodKey
      );
      if (!current) {
        await configureMonthlyPool({
          periodKey: input.periodKey,
          fundedMinor: input.fundedMinor,
          fundingSourceLabel: input.fundingSourceLabel,
          cutoffAtIso: input.cutoffAtIso,
          policyOverride: input.policyOverride,
        });
      }
    }

    // Read snapshot inputs prior to atomic commit (txQueue serializes concurrent close attempts)
    return backend.runTransaction(async (tx) => {
      const existing = await tx.get<MimiMintMonthlyPoolPeriod>(
        MIMI_MINT_COLLECTIONS.pools,
        input.periodKey
      );
      if (!existing) {
        throw new MimiMintError(
          404,
          'POOL_NOT_FOUND',
          `Monthly pool "${input.periodKey}" is not configured.`
        );
      }
      if (existing.status === 'closed') {
        return { pool: existing, alreadyClosed: true };
      }

      const poolSnapshot: MimiMintMonthlyPoolPeriod = {
        ...existing,
        fundedMinor:
          typeof input.fundedMinor === 'number'
            ? Math.max(0, Math.floor(input.fundedMinor))
            : existing.fundedMinor,
        cutoffAtIso: input.cutoffAtIso || existing.cutoffAtIso,
      };
      poolSnapshot.effectiveFundedMinor =
        poolSnapshot.fundedMinor + poolSnapshot.carriedForwardInMinor;

      const calc = await computePoolAllocationsPreview(poolSnapshot, tx);
      const allocationRunId = `poolrun_${poolSnapshot.periodKey}_${sha256Hex(
        `${poolSnapshot.periodKey}:${poolSnapshot.effectiveFundedMinor}:${calc.totalEligibleUnits}:${poolSnapshot.policy.policyVersion}`
      ).slice(0, 12)}`;

      // Empty period: carry funded balance forward EXACTLY ONCE
      if (calc.totalEligibleUnits === 0) {
        const nextPeriodKey = getNextUtcPeriodKey(poolSnapshot.periodKey);
        const carryAmount = poolSnapshot.effectiveFundedMinor;

        const closedEmpty: MimiMintMonthlyPoolPeriod = {
          ...poolSnapshot,
          status: 'closed',
          allocationRunId,
          totalEligibleUnits: 0,
          editionUnitCounts: {},
          allocations: [],
          carriedForwardOutMinor: carryAmount,
          carriedForwardApplied: true,
          closedAtIso: nowIso,
          updatedAtIso: nowIso,
        };
        await tx.set(MIMI_MINT_COLLECTIONS.pools, poolSnapshot.periodKey, closedEmpty);

        if (carryAmount > 0) {
          const nextPool = await tx.get<MimiMintMonthlyPoolPeriod>(
            MIMI_MINT_COLLECTIONS.pools,
            nextPeriodKey
          );
          const updatedNextPool: MimiMintMonthlyPoolPeriod = nextPool
            ? {
                ...nextPool,
                carriedForwardInMinor: nextPool.carriedForwardInMinor + carryAmount,
                effectiveFundedMinor:
                  nextPool.fundedMinor + nextPool.carriedForwardInMinor + carryAmount,
                updatedAtIso: nowIso,
              }
            : {
                periodKey: nextPeriodKey,
                currency: 'USD',
                status: 'open_estimated',
                policy: poolSnapshot.policy,
                fundingSourceLabel: `Carried forward from ${poolSnapshot.periodKey}`,
                fundedMinor: 0,
                carriedForwardInMinor: carryAmount,
                effectiveFundedMinor: carryAmount,
                carriedForwardOutMinor: 0,
                carriedForwardApplied: false,
                cutoffAtIso: getUtcMonthCutoffIso(nextPeriodKey),
                allocationRunId: null,
                totalEligibleUnits: 0,
                editionUnitCounts: {},
                allocations: [],
                adjustments: [],
                closedAtIso: null,
                updatedAtIso: nowIso,
              };
          await tx.set(MIMI_MINT_COLLECTIONS.pools, nextPeriodKey, updatedNextPool);

          await postBalancedLedgerEntry(tx, {
            idempotencyKey: `pool_carry_forward:${poolSnapshot.periodKey}->${nextPeriodKey}`,
            currency: 'USD',
            entryKind: 'pool_carry_forward',
            referenceId: allocationRunId,
            memo: `Empty period ${poolSnapshot.periodKey} balance carried forward once to ${nextPeriodKey}`,
            lines: [
              { account: `pool_funded:${poolSnapshot.periodKey}`, debitMinor: carryAmount, creditMinor: 0 },
              { account: `pool_funded:${nextPeriodKey}`, debitMinor: 0, creditMinor: carryAmount },
            ],
          });
        }

        return { pool: closedEmpty, alreadyClosed: false };
      }

      // Non-empty close: post balanced ledger entries & enqueue sandbox outbox transfers
      const closedPool: MimiMintMonthlyPoolPeriod = {
        ...poolSnapshot,
        status: 'closed',
        allocationRunId,
        totalEligibleUnits: calc.totalEligibleUnits,
        editionUnitCounts: calc.editionUnitCounts,
        allocations: calc.allocations,
        carriedForwardOutMinor: 0,
        carriedForwardApplied: false,
        closedAtIso: nowIso,
        updatedAtIso: nowIso,
      };
      await tx.set(MIMI_MINT_COLLECTIONS.pools, poolSnapshot.periodKey, closedPool);

      const creatorTotals = new Map<string, number>();
      const ledgerLines: MimiMintLedgerLine[] = [
        {
          account: `pool_funded:${poolSnapshot.periodKey}`,
          debitMinor: poolSnapshot.effectiveFundedMinor,
          creditMinor: 0,
        },
      ];
      for (const row of calc.allocations) {
        if (row.contributorEarnedMinor <= 0) continue;
        creatorTotals.set(
          row.contributorId,
          (creatorTotals.get(row.contributorId) || 0) + row.contributorEarnedMinor
        );
      }
      let allocatedTotal = 0;
      for (const [contributorId, amountMinor] of Array.from(creatorTotals.entries()).sort(([a], [b]) =>
        a < b ? -1 : a > b ? 1 : 0
      )) {
        allocatedTotal += amountMinor;
        ledgerLines.push({
          account: `creator_payable:${contributorId}`,
          debitMinor: 0,
          creditMinor: amountMinor,
        });

        const transferId = `tr_pool_${poolSnapshot.periodKey}_${sha256Hex(contributorId).slice(0, 12)}`;
        const outbox: MimiMintTransferOutboxRecord = {
          transferId,
          idempotencyKey: `transfer:pool:${allocationRunId}:${contributorId}`,
          sourceKind: 'monthly_pool',
          sourceRefId: allocationRunId,
          creatorUid: contributorId,
          amountMinor,
          currency: 'USD',
          status: 'queued',
          livePayoutsDisabled: true,
          providerKind: 'simulated_connect_sandbox',
          simulatedReceiptLabel: 'Simulated Sandbox Transfer (Live Payouts Disabled)',
          balanceTransactionRef: null,
          failureReason: null,
          attempts: 0,
          createdAtIso: nowIso,
          updatedAtIso: nowIso,
        };
        await tx.set(MIMI_MINT_COLLECTIONS.transfers, transferId, outbox);
      }

      if (allocatedTotal !== poolSnapshot.effectiveFundedMinor) {
        throw new MimiMintError(
          500,
          'POOL_ROUNDING_MISMATCH',
          `Allocated pool total (${allocatedTotal}) does not equal funded total (${poolSnapshot.effectiveFundedMinor}).`
        );
      }

      await postBalancedLedgerEntry(tx, {
        idempotencyKey: `pool_close:${poolSnapshot.periodKey}`,
        currency: 'USD',
        entryKind: 'pool_allocation_earned',
        referenceId: allocationRunId,
        memo: `Monthly pool close for ${poolSnapshot.periodKey} (${calc.totalEligibleUnits} eligible units)`,
        lines: ledgerLines,
      });

      return { pool: closedPool, alreadyClosed: false };
    });
  }

  /**
   * Records a linked post-close adjustment without mutating the frozen close snapshot.
   */
  async function recordPoolAdjustment(params: {
    periodKey: string;
    editionId: string;
    contributorId: string;
    deltaMinor: number;
    reason: string;
    linkedReceiptId?: string;
  }): Promise<MimiMintMonthlyPoolAdjustment> {
    const delta = Math.trunc(params.deltaMinor);
    if (delta === 0) {
      throw new MimiMintError(400, 'ZERO_ADJUSTMENT', 'Adjustment deltaMinor must be non-zero.');
    }
    const nowIso = nowFn().toISOString();

    return backend.runTransaction(async (tx) => {
      const pool = await tx.get<MimiMintMonthlyPoolPeriod>(
        MIMI_MINT_COLLECTIONS.pools,
        params.periodKey
      );
      if (!pool || pool.status !== 'closed' || !pool.allocationRunId) {
        throw new MimiMintError(
          409,
          'POOL_NOT_CLOSED',
          `Post-close adjustments can only be linked to a closed monthly pool (${params.periodKey}).`
        );
      }

      const adjustmentId = `adj_${params.periodKey}_${sha256Hex(`${params.editionId}:${params.contributorId}:${delta}:${params.reason}:${nowIso}`).slice(0, 12)}`;
      const adjustment: MimiMintMonthlyPoolAdjustment = {
        adjustmentId,
        periodKey: params.periodKey,
        allocationRunId: pool.allocationRunId,
        editionId: params.editionId,
        contributorId: params.contributorId,
        deltaMinor: delta,
        currency: 'USD',
        reason: params.reason.trim(),
        linkedReceiptId: params.linkedReceiptId,
        recordedAtIso: nowIso,
      };

      await tx.set(MIMI_MINT_COLLECTIONS.pools, params.periodKey, {
        ...pool,
        adjustments: [...pool.adjustments, adjustment],
        updatedAtIso: nowIso,
      });

      const absMinor = Math.abs(delta);
      const lines: MimiMintLedgerLine[] =
        delta > 0
          ? [
              { account: `pool_adjustments_reserve:${params.periodKey}`, debitMinor: absMinor, creditMinor: 0 },
              { account: `creator_payable:${params.contributorId}`, debitMinor: 0, creditMinor: absMinor },
            ]
          : [
              { account: `creator_payable:${params.contributorId}`, debitMinor: absMinor, creditMinor: 0 },
              { account: `pool_adjustments_reserve:${params.periodKey}`, debitMinor: 0, creditMinor: absMinor },
            ];

      await postBalancedLedgerEntry(tx, {
        idempotencyKey: `pool_adj:${adjustmentId}`,
        currency: 'USD',
        entryKind: 'pool_adjustment',
        referenceId: adjustmentId,
        memo: `Post-close adjustment for ${params.periodKey}: ${params.reason}`,
        lines,
      });

      return adjustment;
    });
  }

  /**
   * Direct Special-Use License: creates a sandbox order snapshotting grant, commercial scope,
   * project, provider, price, split, and accepted terms at checkout.
   */
  async function createDirectLicenseOrder(
    input: CreateDirectLicenseOrderInput
  ): Promise<MimiMintDirectLicenseOrder> {
    const edition = await findEditionByIdOrSlug(input.editionId);
    if (!edition) {
      throw new MimiMintError(404, 'EDITION_NOT_FOUND', `Edition "${input.editionId}" not found.`);
    }
    if (!input.acceptedTermsVersion?.trim()) {
      throw new MimiMintError(400, 'TERMS_ACCEPTANCE_REQUIRED', 'Buyer must accept versioned direct-license terms at checkout.');
    }

    const grants = await listGrantsForEdition(edition.editionId);
    const activeGrant = grants.find(
      (g) =>
        g.status === 'active' &&
        !g.revokedAtIso &&
        g.componentRevisions.includes(input.componentRevision) &&
        g.scopes.directCommercialUse
    );
    if (!activeGrant) {
      throw new MimiMintError(
        403,
        'DIRECT_LICENSE_NOT_PERMITTED',
        `Edition "${edition.editionLabel}" (${input.componentRevision}) does not currently allow direct commercial licenses.`
      );
    }

    const grossMinor = Math.max(
      100,
      Math.floor(input.grossMinor ?? flags.defaultDirectLicenseGrossMinor)
    );
    const creatorShareBps = Math.max(
      0,
      Math.min(10_000, Math.floor(input.creatorShareBps ?? flags.defaultDirectSplitCreatorBps))
    );
    const splitAlloc = allocateIntegerMinorUnits(grossMinor, [
      { id: 'creator', weight: creatorShareBps },
      { id: 'platform', weight: 10_000 - creatorShareBps },
    ]);
    const creatorMinor = splitAlloc.get('creator') || 0;
    const platformMinor = splitAlloc.get('platform') || 0;

    const nowIso = nowFn().toISOString();
    const orderId =
      input.orderId?.trim() ||
      `ord_${Date.now().toString(36)}_${sha256Hex(`${edition.editionId}:${input.buyerUid}:${nowIso}`).slice(0, 8)}`;
    const orderLineId = input.orderLineId?.trim() || `${orderId}_line_1`;
    const contractedUseId = input.contractedUseId?.trim() || `${orderId}_use_1`;
    const dedupKey = `${orderLineId}::${contractedUseId}`;

    const order: MimiMintDirectLicenseOrder = {
      orderId,
      orderLineId,
      contractedUseId,
      dedupKey,
      editionId: edition.editionId,
      componentId: edition.activeComponentId,
      componentRevision: input.componentRevision,
      creatorUid: edition.creatorUid,
      buyerUid: input.buyerUid,
      buyerOrganization: input.buyerOrganization.trim(),
      buyerIdentityDisclosure: input.buyerIdentityDisclosure || 'named_organization',
      commercialScope: input.commercialScope.trim(),
      projectName: input.projectName.trim(),
      approvedProvider: input.approvedProvider.trim(),
      grantId: activeGrant.grantId,
      grantVersion: activeGrant.grantVersion,
      acceptedTermsVersion: input.acceptedTermsVersion.trim(),
      acceptedAtIso: nowIso,
      currency: 'USD',
      grossMinor,
      creatorShareBps,
      creatorMinor,
      platformMinor,
      splitVersion: edition.splitVersion,
      fundingStatus: 'pending',
      deliverableStatus: 'pending',
      entitlementStatus: 'pending',
      settlementState: 'estimated',
      paymentProvider: input.paymentProvider || 'local_sandbox_simulated',
      simulatedReceiptLabel: 'Simulated Sandbox Checkout Receipt (Live Payouts Disabled)',
      paymentIntentId: `pi_sandbox_${orderId}`,
      settledWebhookEventId: null,
      completedRunId: null,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };

    await backend.runTransaction(async (tx) => {
      await tx.set(MIMI_MINT_COLLECTIONS.directOrders, orderId, order);
    });
    return order;
  }

  /**
   * Internal helper: if BOTH funding is settled AND contracted use is completed,
   * transitions order to payable (`earned`) exactly once, posts balanced ledger entry,
   * and enqueues an idempotent transfer outbox record.
   */
  async function tryFinalizeDirectLicensePayable(
    tx: Parameters<Parameters<DistributedAiUsageBackend['runTransaction']>[0]>[0],
    order: MimiMintDirectLicenseOrder,
    nowIso: string
  ): Promise<MimiMintDirectLicenseOrder> {
    if (
      order.fundingStatus !== 'settled' ||
      order.deliverableStatus !== 'completed' ||
      order.entitlementStatus !== 'pending'
    ) {
      return order;
    }

    const updated: MimiMintDirectLicenseOrder = {
      ...order,
      entitlementStatus: 'payable',
      settlementState: 'earned',
      updatedAtIso: nowIso,
    };
    await tx.set(MIMI_MINT_COLLECTIONS.directOrders, order.orderId, updated);

    await postBalancedLedgerEntry(tx, {
      idempotencyKey: `direct_earned:${order.dedupKey}`,
      currency: 'USD',
      entryKind: 'direct_license_earned',
      referenceId: order.orderLineId,
      memo: `Direct license earned (${order.projectName}) — ${order.creatorShareBps / 100}% creator / ${(10_000 - order.creatorShareBps) / 100}% Mimi`,
      lines: [
        { account: 'sandbox_clearing:direct_license', debitMinor: order.grossMinor, creditMinor: 0 },
        { account: `creator_payable:${order.creatorUid}`, debitMinor: 0, creditMinor: order.creatorMinor },
        { account: 'platform_revenue:direct_license', debitMinor: 0, creditMinor: order.platformMinor },
      ],
    });

    const transferId = `tr_direct_${sha256Hex(order.dedupKey).slice(0, 16)}`;
    const existingTransfer = await tx.get<MimiMintTransferOutboxRecord>(
      MIMI_MINT_COLLECTIONS.transfers,
      transferId
    );
    if (!existingTransfer) {
      const outbox: MimiMintTransferOutboxRecord = {
        transferId,
        idempotencyKey: `transfer:direct:${order.dedupKey}`,
        sourceKind: 'direct_license',
        sourceRefId: order.orderLineId,
        creatorUid: order.creatorUid,
        amountMinor: order.creatorMinor,
        currency: 'USD',
        status: 'queued',
        livePayoutsDisabled: true,
        providerKind: 'simulated_connect_sandbox',
        simulatedReceiptLabel: 'Simulated Sandbox Transfer (Live Payouts Disabled)',
        balanceTransactionRef: null,
        failureReason: null,
        attempts: 0,
        createdAtIso: nowIso,
        updatedAtIso: nowIso,
      };
      await tx.set(MIMI_MINT_COLLECTIONS.transfers, transferId, outbox);
    }

    return updated;
  }

  /**
   * Processes a verified payment provider webhook (deduplicated separately from business entitlements).
   */
  async function processDirectLicenseWebhook(params: {
    webhookEventId: string;
    orderId: string;
    eventType: 'payment_intent.succeeded' | 'payment_intent.payment_failed' | 'charge.refunded';
    paymentIntentId?: string;
    verifiedSignature?: boolean;
  }): Promise<{
    order: MimiMintDirectLicenseOrder;
    duplicateWebhookIgnored: boolean;
  }> {
    if (params.verifiedSignature === false) {
      throw new MimiMintError(401, 'WEBHOOK_SIGNATURE_INVALID', 'Payment provider callback signature could not be verified.');
    }
    const nowIso = nowFn().toISOString();

    return backend.runTransaction(async (tx) => {
      const seen = await tx.get<{ eventId: string; processedAtIso: string }>(
        MIMI_MINT_COLLECTIONS.webhookDedupe,
        params.webhookEventId
      );
      const order = await tx.get<MimiMintDirectLicenseOrder>(
        MIMI_MINT_COLLECTIONS.directOrders,
        params.orderId
      );
      if (!order) {
        throw new MimiMintError(404, 'DIRECT_ORDER_NOT_FOUND', `Direct license order "${params.orderId}" not found.`);
      }
      if (seen) {
        return { order, duplicateWebhookIgnored: true };
      }

      await tx.set(MIMI_MINT_COLLECTIONS.webhookDedupe, params.webhookEventId, {
        eventId: params.webhookEventId,
        eventType: params.eventType,
        orderId: params.orderId,
        processedAtIso: nowIso,
      });

      if (params.eventType === 'payment_intent.succeeded') {
        const settled: MimiMintDirectLicenseOrder = {
          ...order,
          fundingStatus: 'settled',
          paymentIntentId: params.paymentIntentId || order.paymentIntentId,
          settledWebhookEventId: params.webhookEventId,
          updatedAtIso: nowIso,
        };
        await tx.set(MIMI_MINT_COLLECTIONS.directOrders, order.orderId, settled);
        const finalized = await tryFinalizeDirectLicensePayable(tx, settled, nowIso);
        return { order: finalized, duplicateWebhookIgnored: false };
      }

      if (params.eventType === 'payment_intent.payment_failed') {
        const failed: MimiMintDirectLicenseOrder = {
          ...order,
          fundingStatus: 'failed',
          updatedAtIso: nowIso,
        };
        await tx.set(MIMI_MINT_COLLECTIONS.directOrders, order.orderId, failed);
        return { order: failed, duplicateWebhookIgnored: false };
      }

      // charge.refunded handled via atomic refund reconciliation
      const refunded = await applyRefundInsideTx(tx, order, 'Provider charge.refunded callback', nowIso);
      return { order: refunded, duplicateWebhookIgnored: false };
    });
  }

  /**
   * Records completion of the contracted direct-license deliverable (e.g. one completed
   * internal concept-board generation with the approved frame).
   * Enforces rights preflight before marking complete, logs observable evidence states,
   * and finalizes payable status if funds have settled.
   */
  async function recordDirectLicenseUseCompletion(params: {
    orderId: string;
    runId: string;
    provider: string;
    model?: string;
    resultRef: string;
    workspaceId?: string;
    designId?: string;
    materialRevisionId?: string;
  }): Promise<MimiMintDirectLicenseOrder> {
    const existingOrder = await backend.getDocument<MimiMintDirectLicenseOrder>(
      MIMI_MINT_COLLECTIONS.directOrders,
      params.orderId
    );
    if (!existingOrder) {
      throw new MimiMintError(404, 'DIRECT_ORDER_NOT_FOUND', `Direct license order "${params.orderId}" not found.`);
    }

    const preflight = await evaluateMintRightsPreflight({
      editionId: existingOrder.editionId,
      componentId: existingOrder.componentId,
      componentRevision: existingOrder.componentRevision,
      requestedScope: 'directCommercialUse',
      actorUid: existingOrder.buyerUid,
      provider: params.provider,
      directLicenseOrderId: existingOrder.orderId,
    });
    if (!preflight.allowed) {
      throw new MimiMintError(403, preflight.code, preflight.reason);
    }

    const nowIso = nowFn().toISOString();

    // Emit observable evidence lifecycle stages
    const wsId = params.workspaceId || `ws_${existingOrder.buyerUid}`;
    const dId = params.designId || `design_${existingOrder.orderId}`;
    for (const state of [
      'selected',
      'dispatchedApprovedPayload',
      'providerAcknowledged',
      'generationCompleted',
    ] as MimiMintEvidenceState[]) {
      await recordEvidenceEvent({
        runId: params.runId,
        editionId: existingOrder.editionId,
        componentId: existingOrder.componentId,
        componentRevision: existingOrder.componentRevision,
        actorUid: existingOrder.buyerUid,
        workspaceId: wsId,
        designId: dId,
        state,
        provider: params.provider,
        model: params.model || 'gemini-managed-concept-board',
        resultRef: state === 'generationCompleted' ? params.resultRef : undefined,
      });
    }

    // Record direct-license override receipt (guarantees 0 pool units for this paid use)
    await recordFoundryExportReceipt({
      workspaceId: wsId,
      designId: dId,
      materialRevisionId: params.materialRevisionId || `rev_${params.runId}`,
      exporterUid: existingOrder.buyerUid,
      exporterPlanTier: 'atelier',
      exportFormat: 'png',
      manifestItems: [
        {
          editionId: existingOrder.editionId,
          componentId: existingOrder.componentId,
          componentRevision: existingOrder.componentRevision,
          placementCount: 1,
          approvedByteDigest: sha256Hex(params.resultRef),
          directLicenseOrderId: existingOrder.orderId,
          directContractedUseId: existingOrder.contractedUseId,
        },
      ],
      recordedAtIso: nowIso,
    });

    return backend.runTransaction(async (tx) => {
      const latest = await tx.get<MimiMintDirectLicenseOrder>(
        MIMI_MINT_COLLECTIONS.directOrders,
        params.orderId
      );
      if (!latest) {
        throw new MimiMintError(404, 'DIRECT_ORDER_NOT_FOUND', 'Order disappeared during commit.');
      }
      if (latest.deliverableStatus === 'completed' && latest.entitlementStatus !== 'pending') {
        return latest; // Idempotent replay
      }
      const completed: MimiMintDirectLicenseOrder = {
        ...latest,
        deliverableStatus: 'completed',
        completedRunId: params.runId,
        updatedAtIso: nowIso,
      };
      await tx.set(MIMI_MINT_COLLECTIONS.directOrders, latest.orderId, completed);
      return tryFinalizeDirectLicensePayable(tx, completed, nowIso);
    });
  }

  async function applyRefundInsideTx(
    tx: Parameters<Parameters<DistributedAiUsageBackend['runTransaction']>[0]>[0],
    order: MimiMintDirectLicenseOrder,
    reason: string,
    nowIso: string
  ): Promise<MimiMintDirectLicenseOrder> {
    if (order.fundingStatus === 'refunded' && order.entitlementStatus === 'reversed') {
      return order; // Idempotent
    }
    const wasPayable = order.entitlementStatus === 'payable';
    const refunded: MimiMintDirectLicenseOrder = {
      ...order,
      fundingStatus: 'refunded',
      entitlementStatus: 'reversed',
      settlementState: 'adjusted',
      updatedAtIso: nowIso,
    };
    await tx.set(MIMI_MINT_COLLECTIONS.directOrders, order.orderId, refunded);

    if (wasPayable) {
      await postBalancedLedgerEntry(tx, {
        idempotencyKey: `direct_refund:${order.dedupKey}`,
        currency: 'USD',
        entryKind: 'direct_license_refund_reversal',
        referenceId: order.orderLineId,
        memo: `Refund reversal for ${order.orderLineId}: ${reason}`,
        lines: [
          { account: `creator_payable:${order.creatorUid}`, debitMinor: order.creatorMinor, creditMinor: 0 },
          { account: 'platform_revenue:direct_license', debitMinor: order.platformMinor, creditMinor: 0 },
          { account: 'sandbox_clearing:direct_license', debitMinor: 0, creditMinor: order.grossMinor },
        ],
      });

      const transferId = `tr_direct_${sha256Hex(order.dedupKey).slice(0, 16)}`;
      const existingTransfer = await tx.get<MimiMintTransferOutboxRecord>(
        MIMI_MINT_COLLECTIONS.transfers,
        transferId
      );
      if (existingTransfer && existingTransfer.status !== 'reversed') {
        await tx.set(MIMI_MINT_COLLECTIONS.transfers, transferId, {
          ...existingTransfer,
          status: 'reversed',
          failureReason: `Reversed due to refund: ${reason}`,
          updatedAtIso: nowIso,
        });
      }
    }

    return refunded;
  }

  async function reconcileDirectLicenseRefund(params: {
    orderId: string;
    reason: string;
  }): Promise<MimiMintDirectLicenseOrder> {
    const nowIso = nowFn().toISOString();
    return backend.runTransaction(async (tx) => {
      const order = await tx.get<MimiMintDirectLicenseOrder>(
        MIMI_MINT_COLLECTIONS.directOrders,
        params.orderId
      );
      if (!order) {
        throw new MimiMintError(404, 'DIRECT_ORDER_NOT_FOUND', `Direct license order "${params.orderId}" not found.`);
      }
      return applyRefundInsideTx(tx, order, params.reason, nowIso);
    });
  }

  /**
   * Idempotent transactional outbox transfer worker (sandbox simulated; live payouts disabled).
   * Supports simulating a successful transfer, bank payout confirmation, or a failed transfer reversal.
   */
  async function processTransferOutboxWorker(params?: {
    transferId?: string;
    simulateOutcome?: 'transferred' | 'failed' | 'bank_payout_confirmed';
    failureReason?: string;
  }): Promise<MimiMintTransferOutboxRecord[]> {
    const nowIso = nowFn().toISOString();
    const outcome = params?.simulateOutcome || 'transferred';
    const allTransfers = await backend.listCollection<MimiMintTransferOutboxRecord>(
      MIMI_MINT_COLLECTIONS.transfers,
      500
    );
    const targets = params?.transferId
      ? allTransfers.filter((t) => t.transferId === params.transferId)
      : allTransfers.filter((t) => t.status === 'queued' || (outcome === 'bank_payout_confirmed' && t.status === 'transferred'));

    const processed: MimiMintTransferOutboxRecord[] = [];

    for (const item of targets) {
      const updated = await backend.runTransaction(async (tx) => {
        const current = await tx.get<MimiMintTransferOutboxRecord>(
          MIMI_MINT_COLLECTIONS.transfers,
          item.transferId
        );
        if (!current) return null;

        if (outcome === 'transferred') {
          if (current.status === 'transferred' || current.status === 'bank_payout_confirmed' || current.status === 'reversed') {
            return current; // Idempotent worker replay
          }
          const next: MimiMintTransferOutboxRecord = {
            ...current,
            status: 'transferred',
            attempts: current.attempts + 1,
            balanceTransactionRef: `txn_sandbox_${sha256Hex(current.idempotencyKey).slice(0, 12)}`,
            updatedAtIso: nowIso,
          };
          await tx.set(MIMI_MINT_COLLECTIONS.transfers, current.transferId, next);

          await postBalancedLedgerEntry(tx, {
            idempotencyKey: `transfer_dispatch:${current.idempotencyKey}`,
            currency: 'USD',
            entryKind: 'creator_transfer_dispatched',
            referenceId: current.transferId,
            memo: `Sandbox Connect transfer dispatched (${current.simulatedReceiptLabel})`,
            lines: [
              { account: `creator_payable:${current.creatorUid}`, debitMinor: current.amountMinor, creditMinor: 0 },
              { account: `creator_transferred_sandbox:${current.creatorUid}`, debitMinor: 0, creditMinor: current.amountMinor },
            ],
          });

          return next;
        }

        if (outcome === 'failed') {
          if (current.status === 'failed') return current; // Idempotent
          const wasTransferred = current.status === 'transferred';
          const next: MimiMintTransferOutboxRecord = {
            ...current,
            status: 'failed',
            attempts: current.attempts + 1,
            failureReason: params?.failureReason || 'Simulated sandbox transfer failure',
            updatedAtIso: nowIso,
          };
          await tx.set(MIMI_MINT_COLLECTIONS.transfers, current.transferId, next);

          if (wasTransferred) {
            await postBalancedLedgerEntry(tx, {
              idempotencyKey: `transfer_failed_reversal:${current.idempotencyKey}`,
              currency: 'USD',
              entryKind: 'creator_transfer_failed_reversal',
              referenceId: current.transferId,
              memo: `Failed sandbox transfer reversed back to creator available balance`,
              lines: [
                { account: `creator_transferred_sandbox:${current.creatorUid}`, debitMinor: current.amountMinor, creditMinor: 0 },
                { account: `creator_payable:${current.creatorUid}`, debitMinor: 0, creditMinor: current.amountMinor },
              ],
            });
          }
          return next;
        }

        // bank_payout_confirmed — only after processor balance transaction reconciliation
        if (current.status === 'bank_payout_confirmed') return current;
        if (current.status !== 'transferred') {
          throw new MimiMintError(
            409,
            'TRANSFER_NOT_SETTLED',
            'Cannot mark bank-paid until external transfer has succeeded and balance transaction is reconciled.'
          );
        }
        const confirmed: MimiMintTransferOutboxRecord = {
          ...current,
          status: 'bank_payout_confirmed',
          balanceTransactionRef:
            current.balanceTransactionRef ||
            `po_sandbox_${sha256Hex(current.idempotencyKey).slice(0, 12)}`,
          updatedAtIso: nowIso,
        };
        await tx.set(MIMI_MINT_COLLECTIONS.transfers, current.transferId, confirmed);

        await postBalancedLedgerEntry(tx, {
          idempotencyKey: `bank_payout_confirmed:${current.idempotencyKey}`,
          currency: 'USD',
          entryKind: 'bank_payout_confirmed',
          referenceId: current.transferId,
          memo: `Reconciled sandbox balance transaction confirmed bank-paid`,
          lines: [
            { account: `creator_transferred_sandbox:${current.creatorUid}`, debitMinor: current.amountMinor, creditMinor: 0 },
            { account: `creator_bank_paid_sandbox:${current.creatorUid}`, debitMinor: 0, creditMinor: current.amountMinor },
          ],
        });
        return confirmed;
      });

      if (updated) processed.push(updated);
    }

    return processed;
  }

  /**
   * Adds a private taste observation (never exposed in public edition views).
   */
  async function recordTasteObservation(
    obs: Omit<MimiMintTasteObservation, 'observationId' | 'createdAtIso' | 'withdrawnAtIso'>
  ): Promise<MimiMintTasteObservation> {
    const nowIso = nowFn().toISOString();
    const observationId = `taste_${sha256Hex(`${obs.creatorUid}:${obs.observation}:${nowIso}`).slice(0, 14)}`;
    const record: MimiMintTasteObservation = {
      ...obs,
      observationId,
      withdrawnAtIso: null,
      createdAtIso: nowIso,
    };
    await backend.runTransaction(async (tx) => {
      await tx.set(MIMI_MINT_COLLECTIONS.tasteObservations, observationId, record);
    });
    return record;
  }

  /**
   * Builds a creator's full reconciled private statement combining:
   * - Discovery views/clicks (always $0)
   * - Open estimated & closed finalized Monthly Subscription Pool lines
   * - Direct Special-Use License orders & splits
   * - Post-close adjustments & refund reversals
   * - Distinct earned vs available vs transferred vs bank-paid status
   * - Observable AI & renderer evidence timeline
   */
  async function getCreatorStatement(creatorUid: string): Promise<MimiMintCreatorStatement> {
    const [
      allEditions,
      allDiscovery,
      allEvidence,
      allReceipts,
      allPools,
      allOrders,
      allTransfers,
      allTaste,
    ] = await Promise.all([
      backend.listCollection<MimiMintEditionRecord>(MIMI_MINT_COLLECTIONS.editions, 500),
      backend.listCollection<MimiMintDiscoveryEvent>(MIMI_MINT_COLLECTIONS.discovery, 2000),
      backend.listCollection<MimiMintEvidenceEvent>(MIMI_MINT_COLLECTIONS.evidence, 2000),
      backend.listCollection<MimiMintExportReceipt>(MIMI_MINT_COLLECTIONS.receipts, 5000),
      backend.listCollection<MimiMintMonthlyPoolPeriod>(MIMI_MINT_COLLECTIONS.pools, 200),
      backend.listCollection<MimiMintDirectLicenseOrder>(MIMI_MINT_COLLECTIONS.directOrders, 500),
      backend.listCollection<MimiMintTransferOutboxRecord>(MIMI_MINT_COLLECTIONS.transfers, 500),
      backend.listCollection<MimiMintTasteObservation>(MIMI_MINT_COLLECTIONS.tasteObservations, 500),
    ]);

    const myEditions = allEditions.filter(
      (ed) =>
        ed.creatorUid === creatorUid ||
        ed.contributors.some((c) => c.contributorId === creatorUid)
    );
    const myEditionIds = new Set(myEditions.map((ed) => ed.editionId));

    const firstEdition = myEditions[0];
    const creatorHandle = firstEdition?.creatorHandle || normalizeHandle(creatorUid);
    const creatorDisplayName = firstEdition?.creatorDisplayName || creatorHandle;

    // 1. Discovery summary (strictly $0)
    const myDiscovery = allDiscovery.filter((d) => myEditionIds.has(d.editionId));
    const discoverySummary = {
      totalViews: myDiscovery.filter((d) => d.eventKind === 'view' || d.eventKind === 'embed_view').length,
      embedViews: myDiscovery.filter((d) => d.eventKind === 'embed_view').length,
      embedClicks: myDiscovery.filter((d) => d.eventKind === 'embed_click').length,
      studioOpens: myDiscovery.filter((d) => d.eventKind === 'studio_open').length,
      abandonedSelections: myDiscovery.filter((d) => d.eventKind === 'selection_abandoned').length,
      discoveryEarningsMinor: 0 as const,
    };

    const myTransfers = allTransfers
      .filter((t) => t.creatorUid === creatorUid)
      .sort((a, b) => b.updatedAtIso.localeCompare(a.updatedAtIso));
    const transferBySourceRef = new Map<string, MimiMintTransferOutboxRecord>();
    for (const tr of myTransfers) {
      transferBySourceRef.set(tr.sourceRefId, tr);
    }

    const lines: MimiMintStatementLine[] = [];
    let estimatedMinor = 0;
    let earnedMinor = 0;
    let availableMinor = 0;
    let transferredMinor = 0;
    let bankPayoutConfirmedMinor = 0;
    let adjustedMinor = 0;
    let poolNetMinor = 0;
    let directNetMinor = 0;

    // 2. Pool lines (both open estimates and closed finalized periods)
    for (const pool of allPools.sort((a, b) => b.periodKey.localeCompare(a.periodKey))) {
      const rows =
        pool.status === 'closed'
          ? pool.allocations
          : (await computePoolAllocationsPreview(pool)).allocations;

      for (const row of rows) {
        if (row.contributorId !== creatorUid) continue;
        const edition = myEditions.find((e) => e.editionId === row.editionId);
        const linkedAdjs = pool.adjustments.filter(
          (a) => a.editionId === row.editionId && a.contributorId === creatorUid
        );
        const adjSum = linkedAdjs.reduce((s, a) => s + a.deltaMinor, 0);
        const net = row.contributorEarnedMinor + adjSum;
        const tr = pool.allocationRunId ? transferBySourceRef.get(pool.allocationRunId) : undefined;

        let payoutStatus: MimiMintStatementLine['payoutStatus'] = 'not_eligible_yet';
        let settlementState: MimiMintStatementLine['settlementState'] =
          pool.status === 'closed' ? 'earned' : 'estimated';

        if (pool.status === 'closed') {
          earnedMinor += row.contributorEarnedMinor;
          adjustedMinor += adjSum;
          poolNetMinor += net;

          if (tr?.status === 'bank_payout_confirmed') {
            payoutStatus = 'bank_payout_confirmed';
            settlementState = 'bankPayoutConfirmed';
            bankPayoutConfirmedMinor += tr.amountMinor;
          } else if (tr?.status === 'transferred') {
            payoutStatus = 'transferred_sandbox';
            settlementState = 'transferred';
            transferredMinor += tr.amountMinor;
          } else if (tr?.status === 'failed') {
            payoutStatus = 'transfer_failed';
            settlementState = 'available';
            availableMinor += net;
          } else if (tr?.status === 'queued') {
            payoutStatus = 'queued_sandbox';
            settlementState = 'available';
            availableMinor += net;
          } else {
            availableMinor += net;
          }
          if (adjSum !== 0 && settlementState === 'earned') {
            settlementState = 'adjusted';
          }
        } else {
          estimatedMinor += row.contributorEarnedMinor;
        }

        lines.push({
          lineId: `stmt_pool_${pool.periodKey}_${row.editionId}_${creatorUid}`,
          route: 'subscription_pool',
          editionId: row.editionId,
          editionLabel: row.editionLabel,
          componentId: edition?.activeComponentId || 'component',
          componentRevision: edition?.activeComponentRevision || 'v1',
          sourceReceiptIds: row.receiptIds,
          periodOrOrderRef: pool.periodKey,
          poolIdOrOrderLineId: pool.allocationRunId || `open_pool_${pool.periodKey}`,
          denominatorUnits: row.totalPoolUnits,
          editionUnits: row.editionUnits,
          allocationBasis: `${row.editionUnits} of ${row.totalPoolUnits} eligible units in $${(pool.effectiveFundedMinor / 100).toFixed(2)} pool (${pool.policy.policyVersion})`,
          grossBasisMinor: row.editionGrossMinor,
          deductionsMinor: 0,
          splitVersion: row.splitVersion,
          creatorShareBps: row.contributorShareBps,
          adjustmentsMinor: adjSum,
          netMinor: net,
          currency: 'USD',
          settlementState,
          payoutStatus,
          reconciliationRef: tr?.balanceTransactionRef || pool.allocationRunId || `estimate:${pool.periodKey}`,
          termsVersion: edition?.acceptedTermsVersion || CURRENT_MINT_TERMS_VERSION,
          simulatedProviderLabel: tr?.simulatedReceiptLabel,
        });
      }
    }

    // 3. Direct special-use license lines
    const myOrders = allOrders
      .filter((o) => o.creatorUid === creatorUid)
      .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));

    for (const order of myOrders) {
      const edition = myEditions.find((e) => e.editionId === order.editionId);
      const tr = transferBySourceRef.get(order.orderLineId);
      const matchingReceipts = allReceipts
        .filter((r) => r.directLicenseOrderId === order.orderId)
        .map((r) => r.receiptId);

      const isReversed = order.entitlementStatus === 'reversed';
      const isPayable = order.entitlementStatus === 'payable';
      const netMinor = isReversed ? 0 : isPayable ? order.creatorMinor : 0;
      const adjMinor = isReversed ? -order.creatorMinor : 0;

      let payoutStatus: MimiMintStatementLine['payoutStatus'] = 'not_eligible_yet';
      let settlementState: MimiMintStatementLine['settlementState'] = order.settlementState;

      if (isReversed) {
        payoutStatus = 'reversed';
        settlementState = 'adjusted';
        adjustedMinor += adjMinor;
      } else if (isPayable) {
        earnedMinor += order.creatorMinor;
        directNetMinor += order.creatorMinor;
        if (tr?.status === 'bank_payout_confirmed') {
          payoutStatus = 'bank_payout_confirmed';
          settlementState = 'bankPayoutConfirmed';
          bankPayoutConfirmedMinor += tr.amountMinor;
        } else if (tr?.status === 'transferred') {
          payoutStatus = 'transferred_sandbox';
          settlementState = 'transferred';
          transferredMinor += tr.amountMinor;
        } else if (tr?.status === 'failed') {
          payoutStatus = 'transfer_failed';
          settlementState = 'available';
          availableMinor += order.creatorMinor;
        } else {
          payoutStatus = 'queued_sandbox';
          settlementState = 'available';
          availableMinor += order.creatorMinor;
        }
      } else {
        estimatedMinor += order.creatorMinor;
      }

      const buyerLabel =
        order.buyerIdentityDisclosure === 'named_organization'
          ? order.buyerOrganization
          : order.buyerIdentityDisclosure === 'category_only'
          ? 'Verified brand organization (category disclosed)'
          : 'Verified buyer (private identity)';

      lines.push({
        lineId: `stmt_direct_${order.orderLineId}`,
        route: 'direct_license',
        editionId: order.editionId,
        editionLabel: edition?.editionLabel || order.editionId,
        componentId: order.componentId,
        componentRevision: order.componentRevision,
        sourceReceiptIds: matchingReceipts,
        periodOrOrderRef: order.orderId,
        poolIdOrOrderLineId: order.orderLineId,
        allocationBasis: `${order.commercialScope} · ${order.projectName} (${order.creatorShareBps / 100}/${(10_000 - order.creatorShareBps) / 100} split before costs)`,
        grossBasisMinor: order.grossMinor,
        deductionsMinor: order.platformMinor,
        splitVersion: order.splitVersion,
        creatorShareBps: order.creatorShareBps,
        adjustmentsMinor: adjMinor,
        netMinor,
        currency: 'USD',
        settlementState,
        payoutStatus,
        reconciliationRef: tr?.balanceTransactionRef || order.paymentIntentId || order.orderLineId,
        buyerDisplayLabel: buyerLabel,
        termsVersion: order.acceptedTermsVersion,
        simulatedProviderLabel: tr?.simulatedReceiptLabel || order.simulatedReceiptLabel,
      });
    }

    const editionsWithGrants = await Promise.all(
      myEditions.map(async (ed) => ({
        editionId: ed.editionId,
        slug: ed.slug,
        editionLabel: ed.editionLabel,
        componentId: ed.activeComponentId,
        componentRevision: ed.activeComponentRevision,
        status: ed.status,
        issuancePriceMinor: ed.issuancePriceMinor,
        openingEarningsMinor: ed.openingEarningsMinor,
        activeGrants: (await listGrantsForEdition(ed.editionId)).filter(
          (g) => g.status === 'active'
        ),
      }))
    );

    return {
      creatorUid,
      creatorHandle,
      creatorDisplayName,
      generatedAtIso: nowFn().toISOString(),
      currency: 'USD',
      livePayoutsEnabled: false,
      livePayoutsNotice:
        'Sandbox pilot mode: live bank payouts are disabled. Transfers and settlement receipts are simulated locally until approved live terms and payout rails are enabled.',
      discoverySummary,
      totals: {
        estimatedMinor,
        earnedMinor,
        availableMinor,
        transferredMinor,
        bankPayoutConfirmedMinor,
        adjustedMinor,
        poolNetMinor,
        directNetMinor,
        combinedNetMinor: poolNetMinor + directNetMinor,
      },
      lines,
      evidenceTimeline: allEvidence
        .filter((ev) => myEditionIds.has(ev.editionId))
        .sort((a, b) => b.recordedAtIso.localeCompare(a.recordedAtIso))
        .slice(0, 100),
      recentReceipts: allReceipts
        .filter((r) => myEditionIds.has(r.editionId))
        .sort((a, b) => b.recordedAtIso.localeCompare(a.recordedAtIso))
        .slice(0, 100),
      transfers: myTransfers,
      tasteObservations: allTaste
        .filter((t) => t.creatorUid === creatorUid)
        .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso)),
      editions: editionsWithGrants,
    };
  }

  /**
   * Seeds the canonical Orchid Cameo No. 001 sandbox fixture idempotently so the
   * user story works out-of-the-box on normal entry points (Proscenium, Embed, Studio, Foundry, Dossier).
   */
  async function ensureOrchidCameoPilotFixture(params?: {
    creatorUid?: string;
    includePrivateTasteFixture?: boolean;
  }): Promise<{
    edition: MimiMintEditionRecord;
    publicView: MimiMintPublicEditionView;
  }> {
    const editionId = 'ed_orchid-cameo-001';
    const existing = await findEditionByIdOrSlug(editionId);
    if (existing) {
      const grants = await listGrantsForEdition(existing.editionId);
      return {
        edition: existing,
        publicView: projectPublicEditionView(existing, grants),
      };
    }

    const creatorUid = params?.creatorUid || 'creator_orchid_studio';
    const proposed = await proposeMintEdition({
      creatorUid,
      creatorHandle: 'orchid_studio',
      creatorDisplayName: 'Orchid Studio',
      verifiedPublishingDomain: 'mimi.you',
      editionId,
      slug: 'orchid-cameo-001',
      editionNumber: 1,
      editionLabel: 'Orchid Cameo No. 001',
      title: 'Orchid Cameo No. 001 — Oval Frame',
      description:
        'Archival botanical oval cameo frame isolated from a private Doll Passport. Portrait remains private.',
      tags: ['oval-frame', 'doll-passport', 'cameo', 'archival-frame'],
      componentId: 'oval-frame',
      componentRevision: 'v2',
      componentLabel: 'Oval frame',
      componentType: 'oval-frame',
      assetKind: 'doll_passport_component',
      mintKind: 'object',
      category: 'frames',
      reviewState: 'in_circulation',
      directLicensePriceMinor: 1000,
      svgMarkup: ORCHID_CAMEO_OVAL_FRAME_V2_SVG,
      contributors: [
        {
          contributorId: creatorUid,
          displayName: 'Orchid Studio',
          handle: 'orchid_studio',
          role: 'Primary Creator',
          shareBps: 10_000,
        },
      ],
      authorityEvidence: {
        rightsHolderId: creatorUid,
        rightsHolderName: 'Orchid Studio',
        authorityKind: 'original_creator',
        subjectReleaseDocumented: false,
        photographerReleaseDocumented: false,
        notes: 'Original vector oval frame extracted from Doll Passport; private portrait excluded.',
        attestedAtIso: nowFn().toISOString(),
      },
      requestedScopes: {
        publicPreview: true,
        subscriberComposition: true,
        directCommercialUse: true,
        // All sensitive / optional scopes strictly default OFF:
        externalAIInference: false,
        brandLikeness: false,
        personalizeTaste: false,
        audienceResearch: false,
        fineTuning: false,
        training: false,
        onwardDistribution: false,
      },
      approvedProviders: ['mimi-foundry-renderer', 'gemini-managed'],
      acceptedTermsVersion: CURRENT_MINT_TERMS_VERSION,
      authorizedEmbedDomains: ['mimi.you', 'localhost', '127.0.0.1'],
      privateSource: {
        sourceKind: 'doll_passport',
        sourceRecordId: 'doll_passport_orchid_001',
        privatePortraitRef: 'private://doll-passport/orchid-001/private-portrait.png',
        privatePortraitLabel: 'Private portrait (Orchid Studio fixture)',
        rawOriginalAssetRef: 'private://doll-passport/orchid-001/master-layered.psd',
        ownerUid: creatorUid,
      },
    });

    if (proposed.status !== 'issued' || !proposed.edition || !proposed.publicView) {
      throw new MimiMintError(500, 'FIXTURE_SEED_FAILED', 'Failed to initialize Orchid Cameo 001 fixture.');
    }

    if (params?.includePrivateTasteFixture !== false) {
      await recordTasteObservation({
        creatorUid,
        editionId,
        observation: 'Prefers warm alabaster paper grounds with hairline botanical frames (private taste fixture)',
        source: 'Aesthetic Dossier calibration',
        origin: 'asserted_by_creator',
        explanation: 'Private personalization note; never exposed in public HTML, JSON-LD, embed, or print views.',
        creatorAction: 'accepted',
        purpose: 'personalizeTaste',
        audience: 'creator_private_only',
        grantVersion: 1,
      });
    }

    return {
      edition: proposed.edition,
      publicView: proposed.publicView,
    };
  }

  return {
    flags,
    defaultOrigin,
    proposeMintEdition,
    getPublicEdition,
    listPublicEditions,
    listEditionsByCreator,
    updateEditionLicensePrice,
    updateEditionReviewState,
    recordAuthorizedAppearance,
    getEditionProvenanceSvg,
    findEditionByIdOrSlug,
    listGrantsForEdition,
    updateOrRevokeGrantScope,
    evaluateMintRightsPreflight,
    recordDiscoveryEvent,
    recordEvidenceEvent,
    recordFoundryExportReceipt,
    configureMonthlyPool,
    computePoolAllocationsPreview,
    closeMonthlyPoolPeriod,
    recordPoolAdjustment,
    createDirectLicenseOrder,
    processDirectLicenseWebhook,
    recordDirectLicenseUseCompletion,
    reconcileDirectLicenseRefund,
    processTransferOutboxWorker,
    recordTasteObservation,
    getCreatorStatement,
    ensureOrchidCameoPilotFixture,
    invalidateEditionCache,
    listAllPools: () =>
      backend.listCollection<MimiMintMonthlyPoolPeriod>(MIMI_MINT_COLLECTIONS.pools, 200),
    listAllLedgerEntries: () =>
      backend.listCollection<MimiMintLedgerEntry>(MIMI_MINT_COLLECTIONS.ledger, 2000),
    listAllReceipts: () =>
      backend.listCollection<MimiMintExportReceipt>(MIMI_MINT_COLLECTIONS.receipts, 5000),
    listAllDirectOrders: () =>
      backend.listCollection<MimiMintDirectLicenseOrder>(MIMI_MINT_COLLECTIONS.directOrders, 500),
    listAllTransfers: () =>
      backend.listCollection<MimiMintTransferOutboxRecord>(MIMI_MINT_COLLECTIONS.transfers, 500),
  };
}

export type MimiMintService = ReturnType<typeof createMimiMintService>;

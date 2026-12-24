import { getAuthenticatedBearerHeaders } from './commerceClient';
import type {
  MimiMintAssetKind,
  MimiMintAuthorityEvidence,
  MimiMintAuthorizedAppearance,
  MimiMintCategory,
  MimiMintCompositionIngredient,
  MimiMintContributorSplit,
  MimiMintCreatorStatement,
  MimiMintDependencyScanResult,
  MimiMintDirectLicenseOrder,
  MimiMintExportReceipt,
  MimiMintGrantRecord,
  MimiMintGrantScope,
  MimiMintKind,
  MimiMintMonthlyPoolPeriod,
  MimiMintPilotFlags,
  MimiMintPublicCharacterCard,
  MimiMintPublicEditionView,
  MimiMintRendererManifestItem,
  MimiMintReviewState,
  MimiMintTransferOutboxRecord,
} from '../types/mimiMint';

async function buildMintHeaders(sandboxActorUid?: string): Promise<Record<string, string>> {
  const base: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    const authHeaders = await getAuthenticatedBearerHeaders();
    if (authHeaders?.Authorization) {
      return { ...base, ...authHeaders };
    }
  } catch {
    // Fall back to sandbox actor header when in Ghost Mode / local preview
  }
  const cleanSandbox =
    sandboxActorUid && /^(creator_orchid_studio|sandbox_|ghost_)/.test(sandboxActorUid)
      ? sandboxActorUid
      : 'creator_orchid_studio';
  return {
    ...base,
    'x-mimi-sandbox-actor': cleanSandbox,
  };
}

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error || `Request failed (${res.status})`) as Error & {
      code?: string;
      status?: number;
      details?: unknown;
    };
    err.code = data?.code;
    err.status = res.status;
    err.details = data;
    throw err;
  }
  return data as T;
}

export async function fetchMintPilotConfig(): Promise<{
  flags: MimiMintPilotFlags;
  termsVersion: string;
  sandboxMode: boolean;
  stripeConfigured?: boolean;
  stripeMode?: 'live' | 'test' | 'unconfigured';
}> {
  const res = await fetch('/api/mint/config');
  return parseJsonOrThrow(res);
}

export async function fetchPublicMintEditions(params?: {
  creator?: string;
  q?: string;
  tag?: string;
  componentType?: string;
  permittedUse?: 'subscriber' | 'direct';
}): Promise<MimiMintPublicEditionView[]> {
  const sp = new URLSearchParams();
  if (params?.creator) sp.set('creator', params.creator);
  if (params?.q) sp.set('q', params.q);
  if (params?.tag) sp.set('tag', params.tag);
  if (params?.componentType) sp.set('componentType', params.componentType);
  if (params?.permittedUse) sp.set('permittedUse', params.permittedUse);
  const qs = sp.toString();
  const res = await fetch(`/api/mint/editions${qs ? `?${qs}` : ''}`);
  const data = await parseJsonOrThrow<{ editions: MimiMintPublicEditionView[] }>(res);
  return data.editions || [];
}

export async function fetchPublicMintEdition(
  editionIdOrSlug: string
): Promise<MimiMintPublicEditionView | null> {
  const res = await fetch(`/api/mint/editions/${encodeURIComponent(editionIdOrSlug)}`);
  if (res.status === 404) return null;
  const data = await parseJsonOrThrow<{ edition: MimiMintPublicEditionView }>(res);
  return data.edition || null;
}

export async function fetchPublicEditionJsonLd(
  editionIdOrSlug: string
): Promise<Record<string, unknown>> {
  const res = await fetch(
    `/api/mint/editions/${encodeURIComponent(editionIdOrSlug)}/export.jsonld`
  );
  return parseJsonOrThrow(res);
}

export async function recordMintDiscoveryEvent(
  editionIdOrSlug: string,
  eventKind: 'view' | 'embed_view' | 'embed_click' | 'studio_open' | 'selection_abandoned',
  options?: { componentRevision?: string; sourceDomain?: string; actorUid?: string | null }
): Promise<void> {
  try {
    await fetch(`/api/mint/editions/${encodeURIComponent(editionIdOrSlug)}/discovery`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        eventKind,
        componentRevision: options?.componentRevision,
        sourceDomain:
          options?.sourceDomain ||
          (typeof window !== 'undefined' ? window.location.hostname : 'mimi.you'),
        actorUid: options?.actorUid ?? null,
      }),
    });
  } catch {
    // Non-blocking discovery analytics
  }
}

export async function proposeMintEditionApi(
  payload: {
    creatorHandle: string;
    creatorDisplayName: string;
    editionLabel: string;
    title: string;
    description: string;
    tags: string[];
    componentId: string;
    componentRevision: string;
    componentLabel: string;
    componentType: string;
    assetKind: MimiMintAssetKind;
    mintKind?: MimiMintKind;
    category?: MimiMintCategory;
    reviewState?: MimiMintReviewState;
    directLicensePriceMinor?: number | null;
    characterIdentity?: MimiMintPublicCharacterCard;
    compositionIngredients?: MimiMintCompositionIngredient[];
    svgMarkup: string;
    isDerivedReconstruction?: boolean;
    parentComponentId?: string | null;
    parentRevision?: string | null;
    contributors: MimiMintContributorSplit[];
    authorityEvidence: MimiMintAuthorityEvidence;
    requestedScopes: Partial<Record<MimiMintGrantScope, boolean>>;
    approvedProviders: string[];
    acceptedTermsVersion: string;
    privateSource: {
      sourceKind: 'doll_passport' | 'specimen' | 'upload' | 'fork';
      sourceRecordId: string;
      privatePortraitRef?: string;
      privatePortraitLabel?: string;
    };
    isolatedPreviewApproved?: boolean;
  },
  sandboxActorUid?: string
): Promise<{
  status: 'issued' | 'requires_isolated_approval';
  edition?: MimiMintPublicEditionView;
  grants?: MimiMintGrantRecord[];
  dependencyScan: MimiMintDependencyScanResult;
  isolatedPreviewDataUri?: string;
  message: string;
}> {
  const headers = await buildMintHeaders(sandboxActorUid);
  const res = await fetch('/api/mint/propose', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function recheckMintRightsApi(
  payload: {
    editionId: string;
    componentId?: string;
    componentRevision: string;
    requestedScope: MimiMintGrantScope;
    provider?: string;
    attemptedAssetRef?: string;
    svgPayloadToDispatch?: string;
    directLicenseOrderId?: string | null;
  },
  sandboxActorUid?: string
): Promise<{
  allowed: boolean;
  code: string;
  reason: string;
  effectiveGrant?: MimiMintGrantRecord;
  isolatedPreviewDataUri?: string;
}> {
  const headers = await buildMintHeaders(sandboxActorUid);
  const res = await fetch('/api/mint/rights/recheck', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  return {
    allowed: Boolean(data?.allowed && res.ok),
    code: data?.code || (res.ok ? 'GRANT_VERIFIED' : 'RIGHTS_DENIED'),
    reason: data?.reason || data?.error || 'Rights check could not be verified.',
    effectiveGrant: data?.effectiveGrant,
    isolatedPreviewDataUri: data?.isolatedPreviewDataUri,
  };
}

export async function recordFoundryMintExportApi(
  payload: {
    workspaceId: string;
    designId: string;
    materialRevisionId: string;
    exporterPlanTier: string;
    exportFormat: 'png' | 'webp' | 'jpeg' | 'svg' | 'pdf';
    manifestItems: MimiMintRendererManifestItem[];
  },
  sandboxActorUid?: string
): Promise<{ receipts: MimiMintExportReceipt[]; rendererManifestDigest: string }> {
  const headers = await buildMintHeaders(sandboxActorUid);
  const res = await fetch('/api/mint/exports', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function fetchCreatorMintStatement(
  creatorUid?: string,
  sandboxActorUid?: string
): Promise<MimiMintCreatorStatement> {
  const headers = await buildMintHeaders(sandboxActorUid || creatorUid);
  const qs = creatorUid ? `?creatorUid=${encodeURIComponent(creatorUid)}` : '';
  const res = await fetch(`/api/mint/statement${qs}`, { headers });
  const data = await parseJsonOrThrow<{ statement: MimiMintCreatorStatement }>(res);
  return data.statement;
}

export async function updateEditionGrantScopeApi(
  editionId: string,
  payload: { scope: MimiMintGrantScope; enabled: boolean; reason?: string },
  sandboxActorUid?: string
): Promise<MimiMintGrantRecord> {
  const headers = await buildMintHeaders(sandboxActorUid);
  const res = await fetch(`/api/mint/editions/${encodeURIComponent(editionId)}/grants/scope`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = await parseJsonOrThrow<{ grant: MimiMintGrantRecord }>(res);
  return data.grant;
}

export async function fetchMintPoolsApi(
  sandboxActorUid?: string
): Promise<MimiMintMonthlyPoolPeriod[]> {
  const headers = await buildMintHeaders(sandboxActorUid);
  const res = await fetch('/api/mint/pools', { headers });
  const data = await parseJsonOrThrow<{ pools: MimiMintMonthlyPoolPeriod[] }>(res);
  return data.pools || [];
}

export async function closeMintPoolApi(
  periodKey: string,
  payload?: { fundedMinor?: number; fundingSourceLabel?: string },
  sandboxActorUid?: string
): Promise<{ pool: MimiMintMonthlyPoolPeriod; alreadyClosed: boolean }> {
  const headers = await buildMintHeaders(sandboxActorUid);
  const res = await fetch(`/api/mint/pools/${encodeURIComponent(periodKey)}/close`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload || {}),
  });
  return parseJsonOrThrow(res);
}

export async function createDirectLicenseOrderApi(
  payload: {
    editionId: string;
    componentRevision: string;
    buyerOrganization: string;
    commercialScope: string;
    projectName: string;
    approvedProvider: string;
    grossMinor: number;
    creatorShareBps: number;
    acceptedTermsVersion: string;
  },
  sandboxActorUid?: string
): Promise<MimiMintDirectLicenseOrder> {
  const headers = await buildMintHeaders(sandboxActorUid);
  const res = await fetch('/api/mint/direct-orders', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = await parseJsonOrThrow<{ order: MimiMintDirectLicenseOrder }>(res);
  return data.order;
}

export async function settleDirectLicenseWebhookApi(
  orderId: string,
  payload: {
    webhookEventId: string;
    eventType: 'payment_intent.succeeded' | 'payment_intent.payment_failed' | 'charge.refunded';
  },
  sandboxActorUid?: string
): Promise<{ order: MimiMintDirectLicenseOrder; duplicateWebhookIgnored: boolean }> {
  const headers = await buildMintHeaders(sandboxActorUid);
  const res = await fetch(`/api/mint/direct-orders/${encodeURIComponent(orderId)}/webhook`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function fulfillDirectLicenseUseApi(
  orderId: string,
  payload: { runId: string; provider: string; resultRef: string },
  sandboxActorUid?: string
): Promise<MimiMintDirectLicenseOrder> {
  const headers = await buildMintHeaders(sandboxActorUid);
  const res = await fetch(`/api/mint/direct-orders/${encodeURIComponent(orderId)}/fulfill`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = await parseJsonOrThrow<{ order: MimiMintDirectLicenseOrder }>(res);
  return data.order;
}

export async function processSandboxTransfersApi(
  payload?: {
    transferId?: string;
    simulateOutcome?: 'transferred' | 'failed' | 'bank_payout_confirmed';
  },
  sandboxActorUid?: string
): Promise<{ transfers: MimiMintTransferOutboxRecord[]; livePayoutsEnabled: false }> {
  const headers = await buildMintHeaders(sandboxActorUid);
  const res = await fetch('/api/mint/transfers/process', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload || {}),
  });
  return parseJsonOrThrow(res);
}

export async function fetchMyMintEditionsApi(
  sandboxActorUid?: string
): Promise<MimiMintPublicEditionView[]> {
  const headers = await buildMintHeaders(sandboxActorUid);
  const res = await fetch('/api/mint/my-editions', { headers });
  const data = await parseJsonOrThrow<{ editions: MimiMintPublicEditionView[] }>(res);
  return data.editions || [];
}

export async function updateEditionLicensePriceApi(
  editionId: string,
  priceMinor: number | null,
  sandboxActorUid?: string
): Promise<MimiMintPublicEditionView> {
  const headers = await buildMintHeaders(sandboxActorUid);
  const res = await fetch(`/api/mint/editions/${encodeURIComponent(editionId)}/pricing`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ priceMinor }),
  });
  const data = await parseJsonOrThrow<{ edition: MimiMintPublicEditionView }>(res);
  return data.edition;
}

export async function updateEditionReviewStateApi(
  editionId: string,
  reviewState: MimiMintReviewState,
  reviewNote?: string,
  sandboxActorUid?: string
): Promise<MimiMintPublicEditionView> {
  const headers = await buildMintHeaders(sandboxActorUid);
  const res = await fetch(`/api/mint/editions/${encodeURIComponent(editionId)}/review`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ reviewState, reviewNote }),
  });
  const data = await parseJsonOrThrow<{ edition: MimiMintPublicEditionView }>(res);
  return data.edition;
}

export async function fetchMintLineageApi(editionIdOrSlug: string): Promise<{
  editionId: string;
  slug: string;
  assetUrn?: string;
  mintKind?: MimiMintKind;
  creatorCredit: string;
  creatorHandle: string;
  compositionIngredients: MimiMintCompositionIngredient[];
  characterIdentity: MimiMintPublicCharacterCard | null;
  provenanceSvgPath: string | null;
  attributionNote: string;
}> {
  const res = await fetch(`/api/mint/editions/${encodeURIComponent(editionIdOrSlug)}/lineage`);
  return parseJsonOrThrow(res);
}

export async function recordMintAppearanceApi(
  editionId: string,
  payload: {
    title: string;
    interpreterHandle?: string;
    interpreterDisplayName?: string;
    roleSummary?: string;
    publicationPath?: string;
    ingredients?: MimiMintCompositionIngredient[];
  },
  sandboxActorUid?: string
): Promise<MimiMintAuthorizedAppearance> {
  const headers = await buildMintHeaders(sandboxActorUid);
  const res = await fetch(`/api/mint/editions/${encodeURIComponent(editionId)}/appearances`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = await parseJsonOrThrow<{ appearance: MimiMintAuthorizedAppearance }>(res);
  return data.appearance;
}

export async function startMintStripeCheckoutApi(
  payload: {
    editionId: string;
    buyerOrganization?: string;
    projectName?: string;
    commercialScope?: string;
    approvedProvider?: string;
  },
  sandboxActorUid?: string
): Promise<{
  mode: 'stripe_checkout';
  stripeMode: 'live' | 'test';
  orderId: string;
  sessionId: string;
  checkoutUrl: string | null;
  amountMinor: number;
  currency: string;
}> {
  const headers = await buildMintHeaders(sandboxActorUid);
  const res = await fetch('/api/mint/stripe/checkout', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

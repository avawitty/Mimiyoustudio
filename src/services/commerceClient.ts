import { auth } from './firebase';
import {
  ensureAccountByokHydrated,
  getActiveByokRequestHeaders,
} from '../utils/byokVault';
import type { BillingInterval, PatronagePlanId } from '../data/patronageData';
import type { CreditPackId } from '../data/creditPacks';
import type {
  CommerceOperationalUiState,
  MimiKeyScope,
  PublishingPlacementRecordV2,
  ServerMimiKeyRecord,
  StripeAdminDiagnostics,
  StripeOperationalReadiness,
  UserCommerceSnapshot,
} from '../types/commerce';

import { onAuthStateChanged } from 'firebase/auth';

async function waitForAuthReady(timeoutMs = 3500): Promise<void> {
  const readyFn = (auth as { authStateReady?: () => Promise<void> }).authStateReady;
  if (typeof readyFn === 'function') {
    try {
      await Promise.race([
        readyFn.call(auth),
        new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
      ]);
    } catch {
      // Non-fatal: fall back to current auth.currentUser state
    }
  }
  if (!auth.currentUser && typeof window !== 'undefined') {
    try {
      await new Promise<void>((resolve) => {
        let settled = false;
        const done = () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          try {
            unsubscribe();
          } catch {
            // ignore
          }
          resolve();
        };
        const timer = setTimeout(done, 1200);
        const unsubscribe = onAuthStateChanged(
          auth,
          () => {
            done();
          },
          () => {
            done();
          }
        );
      });
    } catch {
      // Non-fatal in unit tests or non-Firebase environments
    }
  }
}

export function hasSignedInFirebaseSession(): boolean {
  const currentUser = auth.currentUser;
  return Boolean(currentUser && !currentUser.isAnonymous);
}

export async function waitForSignedInFirebaseSession(): Promise<boolean> {
  await waitForAuthReady();
  return hasSignedInFirebaseSession();
}

export async function getAuthenticatedBearerHeaders(
  options?: { forceRefresh?: boolean }
): Promise<Record<string, string> | null> {
  await waitForAuthReady();
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.isAnonymous) {
    return null;
  }
  const forceRefresh = Boolean(options?.forceRefresh);
  const fetchTokenBounded = (refresh: boolean) =>
    Promise.race([
      currentUser.getIdToken(refresh),
      new Promise<string>((_, reject) =>
        setTimeout(() => reject(new Error('Firebase ID token request timed out.')), 5000)
      ),
    ]);
  try {
    let idToken = await fetchTokenBounded(forceRefresh);
    if (!idToken && !forceRefresh) {
      idToken = await fetchTokenBounded(true);
    }
    if (!idToken) return null;
    return {
      Authorization: `Bearer ${idToken}`,
    };
  } catch {
    if (!forceRefresh) {
      try {
        const refreshed = await fetchTokenBounded(true);
        if (refreshed) {
          return { Authorization: `Bearer ${refreshed}` };
        }
      } catch {
        return null;
      }
    }
    return null;
  }
}

export async function buildAuthenticatedAiHeaders(
  customApiKey?: string | null,
  options?: { forceRefresh?: boolean; forceManaged?: boolean }
): Promise<Record<string, string>> {
  const authHeaders = (await getAuthenticatedBearerHeaders(options)) || {};
  const currentUser = auth.currentUser;
  if (!options?.forceManaged && currentUser && !currentUser.isAnonymous && currentUser.uid) {
    await ensureAccountByokHydrated(currentUser.uid);
  }
  const byokHeaders = getActiveByokRequestHeaders(customApiKey || undefined, {
    forceManaged: options?.forceManaged,
  });
  return {
    'Content-Type': 'application/json',
    ...authHeaders,
    ...byokHeaders,
  };
}

export async function fetchStripeOperationalReadiness(): Promise<StripeOperationalReadiness | null> {
  try {
    const res = await fetch('/api/stripe/config-status', {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data && typeof data.configured === 'boolean') {
      return data as StripeOperationalReadiness;
    }
    return null;
  } catch {
    return null;
  }
}

export async function fetchAuthenticatedCommerceSnapshot(): Promise<UserCommerceSnapshot | null> {
  const authHeaders = await getAuthenticatedBearerHeaders();
  if (!authHeaders) return null;
  try {
    const res = await fetch('/api/commerce/me', {
      headers: {
        ...authHeaders,
        Accept: 'application/json',
      },
    });
    if (!res.ok) return null;
    return (await res.json()) as UserCommerceSnapshot;
  } catch {
    return null;
  }
}

export async function startAuthenticatedStripeCheckout(params: {
  planId: PatronagePlanId;
  billingInterval: BillingInterval;
  mimiKeyPrefix?: string;
  targetZineId?: string;
  targetZineTitle?: string;
}): Promise<
  | { ok: true; url: string; sessionId: string }
  | { ok: false; status: number; code?: string; error: string }
> {
  const authHeaders = await getAuthenticatedBearerHeaders();
  if (!authHeaders) {
    return {
      ok: false,
      status: 401,
      code: 'AUTH_REQUIRED',
      error:
        'Sign in with Google first so Mimi can bind your Stripe billing profile, receipts, and entitlements to a verified account.',
    };
  }

  try {
    const res = await fetch('/api/stripe/create-checkout-session', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
      body: JSON.stringify({
        planId: params.planId,
        billingInterval: params.billingInterval,
        ...(params.mimiKeyPrefix ? { mimiKeyPrefix: params.mimiKeyPrefix } : {}),
        ...(params.targetZineId ? { targetZineId: params.targetZineId } : {}),
        ...(params.targetZineTitle ? { targetZineTitle: params.targetZineTitle } : {}),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && typeof data?.url === 'string' && data.url) {
      return {
        ok: true,
        url: data.url,
        sessionId: String(data.sessionId || ''),
      };
    }
    return {
      ok: false,
      status: res.status,
      code: typeof data?.code === 'string' ? data.code : undefined,
      error:
        typeof data?.error === 'string'
          ? data.error
          : 'Unable to prepare Stripe Checkout session.',
    };
  } catch (err: any) {
    return {
      ok: false,
      status: 0,
      code: 'NETWORK_ERROR',
      error: err?.message || 'Network error while contacting /api/stripe/create-checkout-session.',
    };
  }
}

export interface AiAccessCreditsSummary {
  tier: string;
  introRemainingCredits: number;
  dailyRemainingCredits: number;
  monthlyRemainingCredits: number;
  creditBalanceCredits: number;
  creditBalanceMicros: number;
}

export async function fetchAuthenticatedAiAccessStatus(): Promise<AiAccessCreditsSummary | null> {
  const authHeaders = await getAuthenticatedBearerHeaders();
  if (!authHeaders) return null;
  try {
    const res = await fetch('/api/ai/access-status', {
      headers: {
        ...authHeaders,
        Accept: 'application/json',
      },
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || typeof data.tier !== 'string') return null;
    return {
      tier: data.tier,
      introRemainingCredits: Math.max(0, Number(data.introRemainingCredits) || 0),
      dailyRemainingCredits: Math.max(0, Number(data.dailyRemainingCredits) || 0),
      monthlyRemainingCredits: Math.max(0, Number(data.monthlyRemainingCredits) || 0),
      creditBalanceCredits: Math.max(0, Number(data.creditBalanceCredits) || 0),
      creditBalanceMicros: Math.max(0, Number(data.creditBalanceMicros) || 0),
    };
  } catch {
    return null;
  }
}

export async function startAuthenticatedCreditPackCheckout(
  packId: CreditPackId
): Promise<
  | { ok: true; url: string; sessionId: string }
  | { ok: false; status: number; code?: string; error: string }
> {
  const authHeaders = await getAuthenticatedBearerHeaders();
  if (!authHeaders) {
    return {
      ok: false,
      status: 401,
      code: 'AUTH_REQUIRED',
      error:
        'Sign in with Google first so Mimi can add purchased Studio Credits directly to your verified account.',
    };
  }

  try {
    const res = await fetch('/api/stripe/create-credit-checkout-session', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
      body: JSON.stringify({ packId }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && typeof data?.url === 'string' && data.url) {
      return {
        ok: true,
        url: data.url,
        sessionId: String(data.sessionId || ''),
      };
    }
    return {
      ok: false,
      status: res.status,
      code: typeof data?.code === 'string' ? data.code : undefined,
      error:
        typeof data?.error === 'string'
          ? data.error
          : 'Unable to prepare Studio Credit pack checkout session.',
    };
  } catch (err: any) {
    return {
      ok: false,
      status: 0,
      code: 'NETWORK_ERROR',
      error:
        err?.message ||
        'Network error while contacting /api/stripe/create-credit-checkout-session.',
    };
  }
}

export async function openAuthenticatedBillingPortal(): Promise<
  | { ok: true; url: string }
  | { ok: false; status: number; code?: string; error: string }
> {
  const authHeaders = await getAuthenticatedBearerHeaders();
  if (!authHeaders) {
    return {
      ok: false,
      status: 401,
      code: 'AUTH_REQUIRED',
      error: 'Sign in with your verified Google account to open the Stripe Customer Billing Portal.',
    };
  }

  try {
    const res = await fetch('/api/stripe/create-portal-session', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
      body: JSON.stringify({}),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && typeof data?.url === 'string' && data.url) {
      return { ok: true, url: data.url };
    }
    return {
      ok: false,
      status: res.status,
      code: typeof data?.code === 'string' ? data.code : undefined,
      error:
        typeof data?.error === 'string'
          ? data.error
          : 'Unable to open Stripe Customer Billing Portal.',
    };
  } catch (err: any) {
    return {
      ok: false,
      status: 0,
      code: 'NETWORK_ERROR',
      error: err?.message || 'Network error while opening Stripe Billing Portal.',
    };
  }
}

export async function verifyAuthenticatedCheckoutReturn(sessionId: string): Promise<{
  status: string | null;
  offerId: string | null;
  snapshot: UserCommerceSnapshot;
} | null> {
  const authHeaders = await getAuthenticatedBearerHeaders();
  if (!authHeaders || !sessionId.trim()) return null;
  try {
    const res = await fetch(
      `/api/stripe/verify-session?sessionId=${encodeURIComponent(sessionId.trim())}`,
      {
        headers: {
          ...authHeaders,
          Accept: 'application/json',
        },
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.snapshot) return null;
    return {
      status: data.status || null,
      offerId: data.offerId || null,
      snapshot: data.snapshot as UserCommerceSnapshot,
    };
  } catch {
    return null;
  }
}

export async function issueAuthenticatedServerMimiKey(
  label?: string,
  scopes?: MimiKeyScope[]
): Promise<{
  rawKey: string;
  record: Omit<ServerMimiKeyRecord, 'keyHash'>;
} | null> {
  const authHeaders = await getAuthenticatedBearerHeaders();
  if (!authHeaders) return null;
  try {
    const res = await fetch('/api/commerce/mimi-keys', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
      body: JSON.stringify({
        label,
        ...(Array.isArray(scopes) && scopes.length > 0 ? { scopes } : {}),
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (typeof data?.rawKey === 'string' && data?.record) {
      return data;
    }
    return null;
  } catch {
    return null;
  }
}

export async function revokeAuthenticatedServerMimiKey(keyId: string): Promise<boolean> {
  const authHeaders = await getAuthenticatedBearerHeaders();
  if (!authHeaders || !keyId.trim()) return false;
  try {
    const res = await fetch(`/api/commerce/mimi-keys/${encodeURIComponent(keyId.trim())}/revoke`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
      body: JSON.stringify({}),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export interface McpRemoteScribeDraft {
  id: string;
  title: string;
  body: string;
  tags: string[];
  source: 'mcp' | 'app';
  status: 'draft';
  createdAt: string;
  keyPrefix?: string | null;
}

export interface McpSyncedAccountState {
  updatedAt: string | null;
  zineCount: number;
  hasTailorProfile: boolean;
  hasBrandDossier: boolean;
  scribeDrafts: McpRemoteScribeDraft[];
}

export async function syncMcpAccountContext(payload: {
  profile: {
    handle?: string;
    displayName?: string;
    currentSeason?: string;
    bio?: string;
  };
  tailorProfile?: Record<string, unknown> | null;
  brandDossier?: Record<string, unknown> | null;
  zines: Array<Record<string, unknown>>;
}): Promise<McpSyncedAccountState | null> {
  const authHeaders = await getAuthenticatedBearerHeaders();
  if (!authHeaders) return null;
  try {
    const res = await fetch('/api/mcp/sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    return (await res.json()) as McpSyncedAccountState;
  } catch {
    return null;
  }
}

export async function fetchMcpAccountState(): Promise<McpSyncedAccountState | null> {
  const authHeaders = await getAuthenticatedBearerHeaders();
  if (!authHeaders) return null;
  try {
    const res = await fetch('/api/mcp/state', {
      method: 'GET',
      headers: { ...authHeaders },
    });
    if (!res.ok) return null;
    return (await res.json()) as McpSyncedAccountState;
  } catch {
    return null;
  }
}

export async function fetchAdminStripeDiagnostics(): Promise<
  | { ok: true; diagnostics: StripeAdminDiagnostics }
  | { ok: false; status: number; error: string }
> {
  const authHeaders = await getAuthenticatedBearerHeaders();
  if (!authHeaders) {
    return {
      ok: false,
      status: 401,
      error: 'Sign in with an administrator account to inspect billing infrastructure diagnostics.',
    };
  }
  try {
    const res = await fetch('/api/stripe/admin-diagnostics', {
      headers: {
        ...authHeaders,
        Accept: 'application/json',
      },
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data && typeof data.configured === 'boolean') {
      return { ok: true, diagnostics: data as StripeAdminDiagnostics };
    }
    return {
      ok: false,
      status: res.status,
      error:
        typeof data?.error === 'string'
          ? data.error
          : 'Unable to load administrator billing diagnostics.',
    };
  } catch (err: any) {
    return {
      ok: false,
      status: 0,
      error: err?.message || 'Network error while loading billing diagnostics.',
    };
  }
}

export async function submitAuthenticatedPlacementEdition(params: {
  placementId: string;
  zineId: string;
  zineTitle: string;
  canonicalSlug?: string | null;
  editEmbedToken?: string | null;
  mimiKeyPrefix?: string | null;
}): Promise<
  | { ok: true; placement: PublishingPlacementRecordV2 }
  | { ok: false; status: number; error: string }
> {
  const authHeaders = await getAuthenticatedBearerHeaders();
  if (!authHeaders) {
    return {
      ok: false,
      status: 401,
      error: 'Sign in with your verified account before attaching a zine edition for review.',
    };
  }
  try {
    const res = await fetch(
      `/api/commerce/placements/${encodeURIComponent(params.placementId.trim())}/submit`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders,
        },
        body: JSON.stringify({
          zineId: params.zineId,
          zineTitle: params.zineTitle,
          ...(params.canonicalSlug ? { canonicalSlug: params.canonicalSlug } : {}),
          ...(params.editEmbedToken ? { editEmbedToken: params.editEmbedToken } : {}),
          ...(params.mimiKeyPrefix ? { mimiKeyPrefix: params.mimiKeyPrefix } : {}),
        }),
      }
    );
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.placement) {
      return { ok: true, placement: data.placement as PublishingPlacementRecordV2 };
    }
    return {
      ok: false,
      status: res.status,
      error:
        typeof data?.error === 'string'
          ? data.error
          : 'Unable to attach edition to this Proscenium placement.',
    };
  } catch (err: any) {
    return {
      ok: false,
      status: 0,
      error: err?.message || 'Network error while attaching edition for Proscenium review.',
    };
  }
}

export function formatOperationalStateMeta(
  state: CommerceOperationalUiState,
  checkoutReady?: boolean
): {
  label: string;
  toneClass: string;
} {
  switch (state) {
    case 'entitlement_activated':
      return {
        label: 'Membership Active',
        toneClass: 'text-[#0D7A53] dark:text-emerald-400',
      };
    case 'publishing_placement_pending':
      return {
        label: 'Placement in Review',
        toneClass: 'text-amber-700 dark:text-amber-300',
      };
    case 'payment_confirmed':
      return {
        label: 'Payment Confirmed',
        toneClass: 'text-[#0D7A53] dark:text-emerald-400',
      };
    case 'checkout_processing':
      return {
        label: 'Checkout Processing',
        toneClass: 'text-nous-text',
      };
    case 'billing_action_required':
      return {
        label: 'Billing Action Required',
        toneClass: 'text-rose-700 dark:text-rose-300',
      };
    case 'available_for_purchase':
    default:
      if (checkoutReady === true) {
        return {
          label: 'Available for Purchase',
          toneClass: 'text-[#0D7A53] dark:text-emerald-400',
        };
      }
      if (checkoutReady === false) {
        return {
          label: 'Checkout Offline',
          toneClass: 'text-nous-subtle',
        };
      }
      return {
        label: 'Reader & Local Atelier',
        toneClass: 'text-nous-subtle',
      };
  }
}

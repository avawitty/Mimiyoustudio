import { useEffect, useState } from 'react';
import {
  isMimiSovereignToken,
  LEGACY_GEMINI_BYOK_KEY,
  migrateLegacySovereignTokenCollision,
} from './sovereignApiVault';
import { getAuthenticatedBearerHeaders } from '../services/commerceClient';
import {
  BYOK_ENVELOPE_TOKEN_CLIENT_REGEX,
  clearUserByokSettings,
  loadUserByokSettings,
  saveUserByokSettings,
  updateUserByokSettingsEnabled,
} from '../services/firebase';

export const BYOK_ENABLED_KEY = 'mimi_byok_funding_enabled';
export const BYOK_META_KEY = 'mimi_byok_session_meta';
export const BYOK_ENVELOPE_KEY = 'mimi_byok_sealed_envelope';
export const BYOK_ACCOUNT_UID_KEY = 'mimi_byok_account_uid';
export const BYOK_STATE_EVENT = 'mimi:byok-state-updated';

export interface ByokVerificationMeta {
  verified: boolean;
  verifiedAt?: string | null;
  modelChecked?: string | null;
  latencyMs?: number | null;
  maskedKey?: string | null;
}

export interface ByokSessionState {
  /** Whether a Gemini BYOK credential (account-saved encrypted envelope or session key) is present */
  hasKey: boolean;
  /** Whether the user currently wants AI requests routed through their BYOK key (vs paused/managed) */
  enabled: boolean;
  /** True only when a valid credential is present AND routing is enabled */
  active: boolean;
  /** Redacted preview suitable for UI display, e.g. AIza…9xQ2 */
  maskedKey: string;
  /** Whether the currently stored key passed live server-side verification */
  verified: boolean;
  verifiedAt: string | null;
  modelChecked: string | null;
  latencyMs: number | null;
  storageScope: 'account_encrypted' | 'session' | 'legacy_local' | 'none';
  /** True when persisted encrypted to the signed-in user's Firestore account vault */
  savedToAccount: boolean;
  /** Owner UID when loaded from Firestore account vault */
  accountUid: string | null;
}

export interface ByokVerificationResult {
  ok: boolean;
  valid: boolean;
  code?: string;
  error?: string;
  maskedKey?: string;
  modelChecked?: string;
  latencyMs?: number;
  verifiedAt?: string;
  sealedEnvelope?: {
    version: 1;
    token: string;
  };
  unlockedWorkflows?: string[];
  platformTierOnlyWorkflows?: string[];
}

interface VolatileAccountEnvelopeCache {
  uid: string;
  token: string;
  maskedKey: string;
  enabled: boolean;
  verified: boolean;
  verifiedAt: string | null;
  modelChecked: string | null;
  latencyMs: number | null;
}

// In-memory cache mirrors sessionStorage so restricted iframes still retain hydrated account envelopes.
let inMemoryAccountEnvelope: VolatileAccountEnvelopeCache | null = null;
let pendingAccountHydration: { uid: string; promise: Promise<ByokSessionState> } | null = null;
const hydratedAccountUids = new Set<string>();

function getSessionStorageSafe(): Storage | null {
  try {
    if (typeof sessionStorage !== 'undefined') return sessionStorage;
    if (typeof window !== 'undefined' && window?.sessionStorage) return window.sessionStorage;
  } catch {
    // Ignore storage access errors in restricted frames
  }
  return null;
}

function getLocalStorageSafe(): Storage | null {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
    if (typeof window !== 'undefined' && window?.localStorage) return window.localStorage;
  } catch {
    // Ignore storage access errors in restricted frames
  }
  return null;
}

export function emitByokStateChanged(): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(new CustomEvent(BYOK_STATE_EVENT));
    } catch {
      // Ignore in non-DOM test runtimes
    }
  }
}

export function maskGeminiApiKey(rawKey: string): string {
  const clean = (rawKey || '').trim();
  if (!clean) return '';
  if (clean.length <= 8) return `${clean.slice(0, 2)}…`;
  return `${clean.slice(0, 4)}…${clean.slice(-4)}`;
}

export function validateGeminiByokFormat(rawKey: string): { ok: boolean; error?: string } {
  const clean = (rawKey || '').trim();
  if (!clean) {
    return { ok: false, error: 'Paste your Google Gemini API key to continue.' };
  }
  if (isMimiSovereignToken(clean) || clean.startsWith('mimi_sov_')) {
    return {
      ok: false,
      error:
        'That is a Mimi Identity Key (mimi_sov_...), not a Google Gemini API key. Paste a Gemini key from Google AI Studio (starts with AIza... or AQ....).',
    };
  }
  if (/\s/.test(clean)) {
    return {
      ok: false,
      error: 'API keys cannot contain spaces or line breaks. Check your pasted value.',
    };
  }
  if (
    /^(YOUR_API_KEY|UNDEFINED|NULL|PLACEHOLDER|CHANGE_ME|MOCK_)/i.test(clean) ||
    clean.length < 16
  ) {
    return {
      ok: false,
      error:
        'This key appears incomplete or malformed. Google Gemini API keys are typically 39 characters long.',
    };
  }
  return { ok: true };
}

export function isByokPaused(): boolean {
  const sess = getSessionStorageSafe();
  try {
    const val = sess?.getItem(BYOK_ENABLED_KEY);
    if (val === 'false') return true;
    if (val === 'true') return false;
  } catch {
    // Ignore
  }
  if (inMemoryAccountEnvelope) {
    return !inMemoryAccountEnvelope.enabled;
  }
  return false;
}

function readStoredRawByokKey(): { key: string; scope: 'session' | 'legacy_local' | 'none' } {
  const sess = getSessionStorageSafe();
  const local = getLocalStorageSafe();
  if (local) {
    migrateLegacySovereignTokenCollision();
  }
  try {
    const sessVal = sess?.getItem(LEGACY_GEMINI_BYOK_KEY);
    const cleanSess = typeof sessVal === 'string' ? sessVal.trim() : '';
    if (cleanSess) {
      if (isMimiSovereignToken(cleanSess)) {
        sess?.removeItem(LEGACY_GEMINI_BYOK_KEY);
      } else {
        return { key: cleanSess, scope: 'session' };
      }
    }
  } catch {
    // Ignore storage read errors
  }

  try {
    const localVal = local?.getItem(LEGACY_GEMINI_BYOK_KEY);
    const cleanLocal = typeof localVal === 'string' ? localVal.trim() : '';
    if (cleanLocal) {
      if (isMimiSovereignToken(cleanLocal)) {
        local?.removeItem(LEGACY_GEMINI_BYOK_KEY);
      } else {
        return { key: cleanLocal, scope: 'legacy_local' };
      }
    }
  } catch {
    // Ignore storage read errors
  }

  return { key: '', scope: 'none' };
}

function readStoredMeta(): ByokVerificationMeta | null {
  const sess = getSessionStorageSafe();
  if (sess) {
    try {
      const raw = sess.getItem(BYOK_META_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return {
            verified: Boolean(parsed.verified),
            verifiedAt: typeof parsed.verifiedAt === 'string' ? parsed.verifiedAt : null,
            modelChecked: typeof parsed.modelChecked === 'string' ? parsed.modelChecked : null,
            latencyMs: typeof parsed.latencyMs === 'number' ? parsed.latencyMs : null,
            maskedKey: typeof parsed.maskedKey === 'string' ? parsed.maskedKey : null,
          };
        }
      }
    } catch {
      // Ignore parse error
    }
  }
  if (inMemoryAccountEnvelope) {
    return {
      verified: inMemoryAccountEnvelope.verified,
      verifiedAt: inMemoryAccountEnvelope.verifiedAt,
      modelChecked: inMemoryAccountEnvelope.modelChecked,
      latencyMs: inMemoryAccountEnvelope.latencyMs,
      maskedKey: inMemoryAccountEnvelope.maskedKey,
    };
  }
  return null;
}

export function readStoredByokEnvelope(): { token: string; uid: string | null } {
  const sess = getSessionStorageSafe();
  if (sess) {
    try {
      const rawToken = (sess.getItem(BYOK_ENVELOPE_KEY) || '').trim();
      const rawUid = (sess.getItem(BYOK_ACCOUNT_UID_KEY) || '').trim() || null;
      if (rawToken && BYOK_ENVELOPE_TOKEN_CLIENT_REGEX.test(rawToken)) {
        return { token: rawToken, uid: rawUid };
      }
    } catch {
      // Ignore storage read errors
    }
  }
  if (
    inMemoryAccountEnvelope &&
    BYOK_ENVELOPE_TOKEN_CLIENT_REGEX.test(inMemoryAccountEnvelope.token)
  ) {
    return { token: inMemoryAccountEnvelope.token, uid: inMemoryAccountEnvelope.uid };
  }
  return { token: '', uid: null };
}

function writeEnvelopeToSessionCache(cache: VolatileAccountEnvelopeCache): void {
  inMemoryAccountEnvelope = cache;
  const sess = getSessionStorageSafe();
  const local = getLocalStorageSafe();
  try {
    // Purge raw plaintext keys once an encrypted account envelope is active
    sess?.removeItem(LEGACY_GEMINI_BYOK_KEY);
    sess?.setItem(BYOK_ENVELOPE_KEY, cache.token);
    sess?.setItem(BYOK_ACCOUNT_UID_KEY, cache.uid);
    sess?.setItem(BYOK_ENABLED_KEY, cache.enabled ? 'true' : 'false');
    sess?.setItem(
      BYOK_META_KEY,
      JSON.stringify({
        verified: cache.verified,
        verifiedAt: cache.verifiedAt,
        modelChecked: cache.modelChecked,
        latencyMs: cache.latencyMs,
        maskedKey: cache.maskedKey,
      })
    );
  } catch {
    // Ignore storage quota errors
  }
  try {
    local?.removeItem(LEGACY_GEMINI_BYOK_KEY);
  } catch {
    // Ignore
  }
}

export function getByokSessionState(): ByokSessionState {
  const { key, scope } = readStoredRawByokKey();
  if (key) {
    const enabled = !isByokPaused();
    const meta = readStoredMeta();
    const maskedKey = maskGeminiApiKey(key);
    const metaMatchesKey = Boolean(
      meta?.verified && (!meta.maskedKey || meta.maskedKey === maskedKey)
    );
    return {
      hasKey: true,
      enabled,
      active: enabled,
      maskedKey,
      verified: metaMatchesKey,
      verifiedAt: metaMatchesKey ? meta?.verifiedAt || null : null,
      modelChecked: metaMatchesKey ? meta?.modelChecked || null : null,
      latencyMs: metaMatchesKey ? meta?.latencyMs ?? null : null,
      storageScope: scope,
      savedToAccount: false,
      accountUid: null,
    };
  }

  const { token, uid } = readStoredByokEnvelope();
  if (token) {
    const enabled = !isByokPaused();
    const meta = readStoredMeta();
    const maskedKey = meta?.maskedKey || inMemoryAccountEnvelope?.maskedKey || 'AIza…saved';
    return {
      hasKey: true,
      enabled,
      active: enabled,
      maskedKey,
      verified: Boolean(meta?.verified ?? inMemoryAccountEnvelope?.verified ?? true),
      verifiedAt: meta?.verifiedAt || inMemoryAccountEnvelope?.verifiedAt || null,
      modelChecked: meta?.modelChecked || inMemoryAccountEnvelope?.modelChecked || null,
      latencyMs: meta?.latencyMs ?? inMemoryAccountEnvelope?.latencyMs ?? null,
      storageScope: 'account_encrypted',
      savedToAccount: true,
      accountUid: uid,
    };
  }

  return {
    hasKey: false,
    enabled: false,
    active: false,
    maskedKey: '',
    verified: false,
    verifiedAt: null,
    modelChecked: null,
    latencyMs: null,
    storageScope: 'none',
    savedToAccount: false,
    accountUid: null,
  };
}

/**
 * Returns the exact funding and credential headers for any Mimi backend AI call:
 * - Returns `{ 'x-mimi-funding-mode': 'managed' }` when `options.forceManaged` is true
 * - Uses explicit non-empty raw key when provided
 * - Uses volatile session key when connected in session-only mode
 * - Uses opaque AES-256-GCM account envelope (`x-mimi-byok-envelope`) when saved to account
 * - Returns `{ 'x-mimi-funding-mode': 'managed' }` when paused or disconnected
 */
export function getActiveByokRequestHeaders(
  explicitRawKey?: string,
  options?: { forceManaged?: boolean }
): Record<string, string> {
  if (options?.forceManaged) {
    return { 'x-mimi-funding-mode': 'managed' };
  }

  const cleanExplicit = typeof explicitRawKey === 'string' ? explicitRawKey.trim() : '';
  if (cleanExplicit && !isMimiSovereignToken(cleanExplicit)) {
    return {
      'x-mimi-funding-mode': 'byok',
      'x-gemini-api-key': cleanExplicit,
    };
  }

  if (isByokPaused()) {
    return { 'x-mimi-funding-mode': 'managed' };
  }

  const { key } = readStoredRawByokKey();
  if (key) {
    return {
      'x-mimi-funding-mode': 'byok',
      'x-gemini-api-key': key,
    };
  }

  const { token } = readStoredByokEnvelope();
  if (token) {
    return {
      'x-mimi-funding-mode': 'byok',
      'x-mimi-byok-envelope': token,
    };
  }

  return { 'x-mimi-funding-mode': 'managed' };
}

export function hasActiveByokRouting(
  explicitRawKey?: string,
  options?: { forceManaged?: boolean }
): boolean {
  return getActiveByokRequestHeaders(explicitRawKey, options)['x-mimi-funding-mode'] === 'byok';
}

/**
 * Saves a Gemini BYOK key into volatile browser sessionStorage only, purges any
 * legacy localStorage copy and clears any account-envelope cache, enables BYOK
 * routing, and broadcasts reactive state.
 */
export function saveByokSessionKey(
  rawKey: string,
  meta?: ByokVerificationMeta
): ByokSessionState {
  const clean = (rawKey || '').trim();
  if (!clean || isMimiSovereignToken(clean)) {
    return getByokSessionState();
  }
  inMemoryAccountEnvelope = null;
  const sess = getSessionStorageSafe();
  const local = getLocalStorageSafe();
  const maskedKey = maskGeminiApiKey(clean);

  try {
    sess?.removeItem(BYOK_ENVELOPE_KEY);
    sess?.removeItem(BYOK_ACCOUNT_UID_KEY);
    sess?.setItem(LEGACY_GEMINI_BYOK_KEY, clean);
    sess?.setItem(BYOK_ENABLED_KEY, 'true');
    if (meta) {
      sess?.setItem(
        BYOK_META_KEY,
        JSON.stringify({
          verified: Boolean(meta.verified),
          verifiedAt: meta.verifiedAt || null,
          modelChecked: meta.modelChecked || null,
          latencyMs: typeof meta.latencyMs === 'number' ? meta.latencyMs : null,
          maskedKey,
        })
      );
    } else {
      sess?.removeItem(BYOK_META_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }

  try {
    local?.removeItem(LEGACY_GEMINI_BYOK_KEY);
  } catch {
    // Ignore
  }

  emitByokStateChanged();
  return getByokSessionState();
}

/**
 * Persists a server-sealed AES-256-GCM BYOK envelope to the user's Firestore account
 * vault (`users/{uid}/private_vault/byok_gemini`) and caches only the opaque encrypted
 * token in session memory so the user never has to re-enter their key across sessions/devices.
 */
export async function saveAccountByokEnvelope(
  uid: string,
  payload: {
    envelopeToken: string;
    maskedKey: string;
    enabled?: boolean;
    verified?: boolean;
    verifiedAt?: string | null;
    modelChecked?: string | null;
    latencyMs?: number | null;
  }
): Promise<ByokSessionState> {
  const saved = await saveUserByokSettings(uid, {
    envelopeVersion: 1,
    envelopeToken: payload.envelopeToken,
    maskedKey: payload.maskedKey,
    enabled: payload.enabled !== false,
    verified: payload.verified !== false,
    verifiedAt: payload.verifiedAt || new Date().toISOString(),
    modelChecked: payload.modelChecked || 'gemini-4-hydrogen',
    latencyMs: typeof payload.latencyMs === 'number' ? payload.latencyMs : 0,
  });

  writeEnvelopeToSessionCache({
    uid,
    token: saved.envelopeToken,
    maskedKey: saved.maskedKey,
    enabled: saved.enabled,
    verified: saved.verified,
    verifiedAt: saved.verifiedAt || null,
    modelChecked: saved.modelChecked || null,
    latencyMs: saved.latencyMs ?? null,
  });

  emitByokStateChanged();
  return getByokSessionState();
}

/**
 * Hydrates the signed-in user's encrypted BYOK vault from Firestore into volatile session
 * memory so saved keys are immediately ready on sign-in or reload without re-entry.
 */
export async function hydrateAccountByokVault(uid: string): Promise<ByokSessionState> {
  if (!uid || uid.startsWith('ghost_')) {
    return getByokSessionState();
  }

  if (pendingAccountHydration && pendingAccountHydration.uid === uid) {
    return pendingAccountHydration.promise;
  }

  const task = (async (): Promise<ByokSessionState> => {
    const record = await loadUserByokSettings(uid);
    hydratedAccountUids.add(uid);
    if (record && BYOK_ENVELOPE_TOKEN_CLIENT_REGEX.test(record.envelopeToken)) {
      writeEnvelopeToSessionCache({
        uid,
        token: record.envelopeToken,
        maskedKey: record.maskedKey,
        enabled: record.enabled,
        verified: record.verified,
        verifiedAt: record.verifiedAt || null,
        modelChecked: record.modelChecked || null,
        latencyMs: record.latencyMs ?? null,
      });
      emitByokStateChanged();
      return getByokSessionState();
    }

    // If a stale envelope belonged to a different account UID, clear it
    const existing = readStoredByokEnvelope();
    if (existing.token && existing.uid && existing.uid !== uid) {
      clearByokSessionKey();
    }
    return getByokSessionState();
  })();

  pendingAccountHydration = { uid, promise: task };
  try {
    return await task;
  } finally {
    if (pendingAccountHydration?.promise === task) {
      pendingAccountHydration = null;
    }
  }
}

/**
 * Ensures any account-saved encrypted BYOK envelope for `uid` is hydrated from Firestore
 * before dispatching an AI request (prevents early-load race conditions right after login/reload).
 */
export async function ensureAccountByokHydrated(
  uid?: string | null
): Promise<ByokSessionState> {
  const current = getByokSessionState();
  if (!uid || uid.startsWith('ghost_')) {
    return current;
  }
  if (current.hasKey && (!current.accountUid || current.accountUid === uid)) {
    return current;
  }
  if (pendingAccountHydration && pendingAccountHydration.uid === uid) {
    try {
      return await pendingAccountHydration.promise;
    } catch {
      return getByokSessionState();
    }
  }
  if (hydratedAccountUids.has(uid)) {
    return current;
  }
  try {
    return await hydrateAccountByokVault(uid);
  } catch {
    return getByokSessionState();
  }
}

export function setByokFundingEnabled(enabled: boolean): ByokSessionState {
  if (inMemoryAccountEnvelope) {
    inMemoryAccountEnvelope = { ...inMemoryAccountEnvelope, enabled };
  }
  const sess = getSessionStorageSafe();
  try {
    if (enabled) {
      sess?.setItem(BYOK_ENABLED_KEY, 'true');
    } else {
      sess?.setItem(BYOK_ENABLED_KEY, 'false');
    }
  } catch {
    // Ignore
  }
  emitByokStateChanged();
  return getByokSessionState();
}

/**
 * Toggles BYOK routing on/off and persists the preference to Firestore when the
 * user has an account-saved encrypted BYOK vault.
 */
export async function setAccountAwareByokEnabled(
  uid: string | null | undefined,
  enabled: boolean
): Promise<ByokSessionState> {
  const next = setByokFundingEnabled(enabled);
  if (uid && !uid.startsWith('ghost_') && next.savedToAccount) {
    try {
      await updateUserByokSettingsEnabled(uid, enabled);
    } catch {
      // Non-fatal: session preference already updated
    }
  }
  return next;
}

/**
 * Clears volatile browser session BYOK credentials (called on sign-out or session disconnect).
 * Does NOT delete the user's persistent Firestore vault on sign-out so it restores on next login.
 */
export function clearByokSessionKey(): ByokSessionState {
  inMemoryAccountEnvelope = null;
  pendingAccountHydration = null;
  hydratedAccountUids.clear();
  const sess = getSessionStorageSafe();
  const local = getLocalStorageSafe();
  try {
    sess?.removeItem(LEGACY_GEMINI_BYOK_KEY);
    sess?.removeItem(BYOK_ENABLED_KEY);
    sess?.removeItem(BYOK_META_KEY);
    sess?.removeItem(BYOK_ENVELOPE_KEY);
    sess?.removeItem(BYOK_ACCOUNT_UID_KEY);
  } catch {
    // Ignore
  }
  try {
    local?.removeItem(LEGACY_GEMINI_BYOK_KEY);
  } catch {
    // Ignore
  }
  emitByokStateChanged();
  return getByokSessionState();
}

/**
 * Disables an auto-hydrated BYOK envelope for the current browser session when the
 * active server cannot decrypt it (e.g. a vault sealed in production accessed from
 * a preview deployment with a different vault key), without deleting the persistent
 * Firestore vault record.
 */
export function disableStaleByokEnvelopeForSession(): ByokSessionState {
  if (inMemoryAccountEnvelope) {
    inMemoryAccountEnvelope = { ...inMemoryAccountEnvelope, enabled: false };
  }
  const sess = getSessionStorageSafe();
  try {
    sess?.removeItem(BYOK_ENVELOPE_KEY);
    sess?.removeItem(BYOK_ACCOUNT_UID_KEY);
    sess?.setItem(BYOK_ENABLED_KEY, 'false');
  } catch {
    // Ignore storage access errors
  }
  emitByokStateChanged();
  return getByokSessionState();
}

/**
 * Permanently disconnects BYOK: deletes the encrypted Firestore account vault (if present)
 * AND wipes all local/session storage copies.
 */
export async function disconnectAccountByokVault(
  uid?: string | null
): Promise<ByokSessionState> {
  if (uid && !uid.startsWith('ghost_')) {
    try {
      await clearUserByokSettings(uid);
    } catch {
      // Proceed to wipe local session even if cloud doc did not exist
    }
  }
  return clearByokSessionKey();
}

/**
 * Verifies a candidate (or currently stored raw/account-encrypted) Gemini BYOK key
 * on Mimi's backend proxy (`/api/ai/byok/verify`) and optionally returns an AES-256-GCM
 * sealed envelope bound to the authenticated user's UID for persistent account storage.
 */
export async function verifyByokKeyWithServer(
  candidateKey?: string,
  options?: { sealForAccount?: boolean }
): Promise<ByokVerificationResult> {
  const explicitOrRaw =
    candidateKey !== undefined ? candidateKey.trim() : readStoredRawByokKey().key;
  const storedEnvelope = candidateKey === undefined ? readStoredByokEnvelope().token : '';

  const useEnvelope = !explicitOrRaw && Boolean(storedEnvelope);
  if (!useEnvelope) {
    const formatCheck = validateGeminiByokFormat(explicitOrRaw);
    if (!formatCheck.ok) {
      return {
        ok: false,
        valid: false,
        code: 'INVALID_BYOK_KEY',
        error: formatCheck.error,
      };
    }
  }

  let authHeaders: Record<string, string> | null = null;
  try {
    authHeaders = await getAuthenticatedBearerHeaders();
  } catch {
    authHeaders = null;
  }

  if (!authHeaders?.Authorization) {
    return {
      ok: false,
      valid: false,
      code: 'UNAUTHENTICATED',
      error: 'Sign in with a verified account to connect and verify a BYOK Gemini key.',
    };
  }

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...authHeaders,
      'x-mimi-funding-mode': 'byok',
      ...(useEnvelope
        ? { 'x-mimi-byok-envelope': storedEnvelope }
        : { 'x-gemini-api-key': explicitOrRaw }),
    };

    const response = await fetch('/api/ai/byok/verify', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        fundingMode: 'byok',
        sealForAccount: options?.sealForAccount !== false,
      }),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data?.valid) {
      return {
        ok: false,
        valid: false,
        code: typeof data?.code === 'string' ? data.code : `HTTP_${response.status}`,
        error:
          typeof data?.error === 'string' && data.error.trim()
            ? data.error
            : `Key verification failed (${response.status}).`,
      };
    }

    const sealedEnvelope =
      data?.sealedEnvelope &&
      data.sealedEnvelope.version === 1 &&
      typeof data.sealedEnvelope.token === 'string' &&
      BYOK_ENVELOPE_TOKEN_CLIENT_REGEX.test(data.sealedEnvelope.token)
        ? { version: 1 as const, token: data.sealedEnvelope.token }
        : undefined;

    return {
      ok: true,
      valid: true,
      maskedKey:
        typeof data.maskedKey === 'string'
          ? data.maskedKey
          : explicitOrRaw
          ? maskGeminiApiKey(explicitOrRaw)
          : getByokSessionState().maskedKey,
      modelChecked:
        typeof data.modelChecked === 'string' ? data.modelChecked : 'gemini-4-hydrogen',
      latencyMs: typeof data.latencyMs === 'number' ? data.latencyMs : undefined,
      verifiedAt: typeof data.verifiedAt === 'string' ? data.verifiedAt : new Date().toISOString(),
      sealedEnvelope,
      unlockedWorkflows: Array.isArray(data.unlockedWorkflows) ? data.unlockedWorkflows : undefined,
      platformTierOnlyWorkflows: Array.isArray(data.platformTierOnlyWorkflows)
        ? data.platformTierOnlyWorkflows
        : undefined,
    };
  } catch (err: any) {
    return {
      ok: false,
      valid: false,
      code: 'NETWORK_ERROR',
      error: err?.message || 'Unable to reach Mimi server to verify your Gemini key.',
    };
  }
}

export function isByokOrQuotaError(code?: string | null, message?: string | null): boolean {
  const normalizedCode = String(code || '').toUpperCase();
  if (
    [
      'TIER_UPGRADE_OR_BYOK_REQUIRED',
      'DEEP_MODE_REQUIRES_ATELIER_OR_BYOK',
      'INVALID_BYOK_KEY',
      'INVALID_BYOK_ENVELOPE',
      'BYOK_VAULT_REENTER_REQUIRED',
      'BYOK_PROVIDER_REJECTED',
      'BILLING_ACTION_REQUIRED',
      'INTRO_ALLOWANCE_EXHAUSTED',
      'DAILY_BUDGET_EXCEEDED',
      'MONTHLY_BUDGET_EXCEEDED',
      'REPEATED_FREE_ACCOUNT_THROTTLE',
    ].includes(normalizedCode)
  ) {
    return true;
  }
  return /byok|atelier membership|patron membership|introductory allowance|daily budget|monthly budget|invalid.*api key|provider rejected|re-verified|quota|rate-limit|rate limit|free tier|resource_exhausted/i.test(
    String(message || '')
  );
}

/**
 * Reactive React hook that keeps Studio, Membership Modal, and Identity Vault
 * synchronized whenever the account-saved or session BYOK key changes.
 */
export function useByokStatus(): ByokSessionState {
  const [state, setState] = useState<ByokSessionState>(() => getByokSessionState());

  useEffect(() => {
    const sync = () => setState(getByokSessionState());
    sync();
    window.addEventListener(BYOK_STATE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(BYOK_STATE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return state;
}

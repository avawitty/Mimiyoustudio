import { useEffect, useState } from 'react';
import {
  isMimiSovereignToken,
  LEGACY_GEMINI_BYOK_KEY,
  migrateLegacySovereignTokenCollision,
} from './sovereignApiVault';
import { getAuthenticatedBearerHeaders } from '../services/commerceClient';

export const BYOK_ENABLED_KEY = 'mimi_byok_funding_enabled';
export const BYOK_META_KEY = 'mimi_byok_session_meta';
export const BYOK_STATE_EVENT = 'mimi:byok-state-updated';

export interface ByokVerificationMeta {
  verified: boolean;
  verifiedAt?: string | null;
  modelChecked?: string | null;
  latencyMs?: number | null;
  maskedKey?: string | null;
}

export interface ByokSessionState {
  /** Whether a non-empty Gemini BYOK key is currently stored in this browser session */
  hasKey: boolean;
  /** Whether the user currently wants AI requests routed through their BYOK key (vs paused/managed) */
  enabled: boolean;
  /** True only when a valid key is present AND routing is enabled */
  active: boolean;
  /** Redacted preview suitable for UI display, e.g. AIza…9xQ2 */
  maskedKey: string;
  /** Whether the currently stored key passed live server-side verification */
  verified: boolean;
  verifiedAt: string | null;
  modelChecked: string | null;
  latencyMs: number | null;
  storageScope: 'session' | 'legacy_local' | 'none';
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
  unlockedWorkflows?: string[];
  platformTierOnlyWorkflows?: string[];
}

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
        'That is a Mimi Identity Key (mimi_sov_...), not a Google Gemini API key. Paste a Gemini key from Google AI Studio (usually starts with AIza...).',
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
      error: 'This key appears incomplete or malformed. Google Gemini API keys are typically 39 characters long.',
    };
  }
  return { ok: true };
}

export function isByokPaused(): boolean {
  const sess = getSessionStorageSafe();
  try {
    return sess?.getItem(BYOK_ENABLED_KEY) === 'false';
  } catch {
    return false;
  }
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
  if (!sess) return null;
  try {
    const raw = sess.getItem(BYOK_META_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      verified: Boolean(parsed.verified),
      verifiedAt: typeof parsed.verifiedAt === 'string' ? parsed.verifiedAt : null,
      modelChecked: typeof parsed.modelChecked === 'string' ? parsed.modelChecked : null,
      latencyMs: typeof parsed.latencyMs === 'number' ? parsed.latencyMs : null,
      maskedKey: typeof parsed.maskedKey === 'string' ? parsed.maskedKey : null,
    };
  } catch {
    return null;
  }
}

export function getByokSessionState(): ByokSessionState {
  const { key, scope } = readStoredRawByokKey();
  const hasKey = Boolean(key);
  const enabled = hasKey ? !isByokPaused() : false;
  const meta = hasKey ? readStoredMeta() : null;
  const maskedKey = hasKey ? maskGeminiApiKey(key) : '';
  const metaMatchesKey = Boolean(meta?.verified && (!meta.maskedKey || meta.maskedKey === maskedKey));

  return {
    hasKey,
    enabled,
    active: hasKey && enabled,
    maskedKey,
    verified: metaMatchesKey,
    verifiedAt: metaMatchesKey ? meta?.verifiedAt || null : null,
    modelChecked: metaMatchesKey ? meta?.modelChecked || null : null,
    latencyMs: metaMatchesKey ? meta?.latencyMs ?? null : null,
    storageScope: scope,
  };
}

/**
 * Saves a Gemini BYOK key into volatile browser sessionStorage only, purges any
 * legacy localStorage copy, enables BYOK routing, and broadcasts reactive state.
 */
export function saveByokSessionKey(
  rawKey: string,
  meta?: ByokVerificationMeta
): ByokSessionState {
  const clean = (rawKey || '').trim();
  if (!clean || isMimiSovereignToken(clean)) {
    return getByokSessionState();
  }
  const sess = getSessionStorageSafe();
  const local = getLocalStorageSafe();
  const maskedKey = maskGeminiApiKey(clean);

  try {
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

export function setByokFundingEnabled(enabled: boolean): ByokSessionState {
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

export function clearByokSessionKey(): ByokSessionState {
  const sess = getSessionStorageSafe();
  const local = getLocalStorageSafe();
  try {
    sess?.removeItem(LEGACY_GEMINI_BYOK_KEY);
    sess?.removeItem(BYOK_ENABLED_KEY);
    sess?.removeItem(BYOK_META_KEY);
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
 * Verifies a candidate (or currently stored) Gemini BYOK key on Mimi's backend
 * proxy (`/api/ai/byok/verify`) without persisting or logging the secret.
 */
export async function verifyByokKeyWithServer(
  candidateKey?: string
): Promise<ByokVerificationResult> {
  const keyToTest = (candidateKey !== undefined ? candidateKey : readStoredRawByokKey().key).trim();
  const formatCheck = validateGeminiByokFormat(keyToTest);
  if (!formatCheck.ok) {
    return {
      ok: false,
      valid: false,
      code: 'INVALID_BYOK_KEY',
      error: formatCheck.error,
    };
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
    const response = await fetch('/api/ai/byok/verify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
        'x-mimi-funding-mode': 'byok',
        'x-gemini-api-key': keyToTest,
      },
      body: JSON.stringify({ fundingMode: 'byok' }),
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

    return {
      ok: true,
      valid: true,
      maskedKey: typeof data.maskedKey === 'string' ? data.maskedKey : maskGeminiApiKey(keyToTest),
      modelChecked: typeof data.modelChecked === 'string' ? data.modelChecked : 'gemini-4-hydrogen',
      latencyMs: typeof data.latencyMs === 'number' ? data.latencyMs : undefined,
      verifiedAt: typeof data.verifiedAt === 'string' ? data.verifiedAt : new Date().toISOString(),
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
  return /byok|atelier membership|patron membership|introductory allowance|daily budget|monthly budget|invalid.*api key|provider rejected/i.test(
    String(message || '')
  );
}

/**
 * Reactive React hook that keeps Studio, Membership Modal, and Identity Vault
 * synchronized whenever the session BYOK key is connected, paused, or cleared.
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

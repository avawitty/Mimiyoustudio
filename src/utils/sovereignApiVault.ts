export type SovereignKeyScope =
  | 'scry:discover'
  | 'studio:compose'
  | 'embeddings:vector'
  | 'darkroom:read'
  | 'edit:embed'
  | 'proscenium:stage'
  | 'mcp:account:read'
  | 'mcp:zines:read'
  | 'mcp:tailor:read'
  | 'mcp:dossier:read'
  | 'mcp:scribe:write';

export interface SovereignApiKeyRecord {
  id: string;
  userId: string;
  label: string;
  keyPrefix: string;
  keyHash: string;
  maskedKey: string;
  scopes: SovereignKeyScope[];
  isValid: boolean;
  usageCount: number;
  rateLimitPerMinute: number;
  createdAt: number;
  expiresAt?: number;
  lastUsedAt?: number;
  revokedAt?: number;
}

export interface SovereignUsageLogRecord {
  id: string;
  userId: string;
  keyId?: string;
  keyPrefix?: string;
  endpoint: string;
  modelId: string;
  latencyMs: number;
  status: 'ok' | 'fallback';
  timestamp: number;
}

const KEYS_STORAGE_PREFIX = 'mimi_sovereign_api_keys_v1';
const LOGS_STORAGE_PREFIX = 'mimi_sovereign_usage_logs_v1';
export const ACTIVE_SOVEREIGN_TOKEN_KEY = 'mimi_sovereign_active_token_v1';
export const ACTIVE_SOVEREIGN_KEY_ID = 'mimi_active_sovereign_key_id';
export const LEGACY_GEMINI_BYOK_KEY = 'mimi_custom_gemini_api_key';

export function isMimiSovereignToken(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.trim().startsWith('mimi_sov_');
}

export function migrateLegacySovereignTokenCollision(): void {
  try {
    const legacyVal = storageGet(LEGACY_GEMINI_BYOK_KEY);
    if (isMimiSovereignToken(legacyVal)) {
      if (!storageGet(ACTIVE_SOVEREIGN_TOKEN_KEY)) {
        storageSet(ACTIVE_SOVEREIGN_TOKEN_KEY, legacyVal!.trim());
      }
      storageRemove(LEGACY_GEMINI_BYOK_KEY);
    }
  } catch {}
}

const memoryStorageFallback = new Map<string, string>();

function storageGet(key: string): string | null {
  try {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem(key);
    }
  } catch {}
  return memoryStorageFallback.get(key) ?? null;
}

function storageSet(key: string, value: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value);
      return;
    }
  } catch {}
  memoryStorageFallback.set(key, value);
}

function storageRemove(key: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(key);
      return;
    }
  } catch {}
  memoryStorageFallback.delete(key);
}

function getKeysStorageKey(userId: string): string {
  const clean = (userId || 'ghost_user').replace(/[^a-zA-Z0-9_-]/g, '_');
  return `${KEYS_STORAGE_PREFIX}_${clean}`;
}

function getLogsStorageKey(userId: string): string {
  const clean = (userId || 'ghost_user').replace(/[^a-zA-Z0-9_-]/g, '_');
  return `${LOGS_STORAGE_PREFIX}_${clean}`;
}

function generateRandomHex(byteLength: number = 24): string {
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    const bytes = new Uint8Array(byteLength);
    globalThis.crypto.getRandomValues(bytes);
    return Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let out = '';
  for (let i = 0; i < byteLength * 2; i++) {
    out += Math.floor(Math.random() * 16).toString(16);
  }
  return out;
}

async function computeSha256Hex(input: string): Promise<string> {
  if (
    typeof globalThis.crypto !== 'undefined' &&
    globalThis.crypto.subtle &&
    typeof TextEncoder !== 'undefined'
  ) {
    const msgBuffer = new TextEncoder().encode(input);
    const hashBuffer = await globalThis.crypto.subtle.digest('SHA-256', msgBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Deterministic fallback hash for environments without subtle crypto
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (
    (h1 >>> 0).toString(16).padStart(8, '0') +
    (h2 >>> 0).toString(16).padStart(8, '0')
  ).repeat(4);
}

export function loadLocalSovereignApiKeys(userId: string = 'ghost_user'): SovereignApiKeyRecord[] {
  try {
    const raw = storageGet(getKeysStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalSovereignApiKeys(
  userId: string,
  keys: SovereignApiKeyRecord[]
): void {
  try {
    migrateLegacySovereignTokenCollision();
    storageSet(getKeysStorageKey(userId), JSON.stringify(keys));
    const firstActive = keys.find((k) => k.isValid);
    if (firstActive) {
      storageSet(ACTIVE_SOVEREIGN_TOKEN_KEY, firstActive.keyPrefix);
      storageSet(ACTIVE_SOVEREIGN_KEY_ID, firstActive.id);
    } else {
      storageRemove(ACTIVE_SOVEREIGN_TOKEN_KEY);
      storageRemove(ACTIVE_SOVEREIGN_KEY_ID);
    }
  } catch {}
}

export function getActiveSovereignTokenPrefix(
  userId: string = 'ghost_user'
): string | null {
  migrateLegacySovereignTokenCollision();
  const keys = loadLocalSovereignApiKeys(userId);
  const firstActive = keys.find((k) => k.isValid);
  if (firstActive?.keyPrefix) return firstActive.keyPrefix;
  const stored = storageGet(ACTIVE_SOVEREIGN_TOKEN_KEY);
  return isMimiSovereignToken(stored) ? stored : null;
}

export function hasActiveSovereignToken(userId: string = 'ghost_user'): boolean {
  return Boolean(getActiveSovereignTokenPrefix(userId));
}

export async function generateSovereignApiKeyRecord(
  paramsOrUserId:
    | string
    | {
        userId: string;
        label?: string;
        scopes?: SovereignKeyScope[];
        rateLimitPerMinute?: number;
      }
): Promise<{
  rawKey: string;
  keyPrefix: string;
  keyHash: string;
  record: SovereignApiKeyRecord;
  allKeys: SovereignApiKeyRecord[];
}> {
  const params =
    typeof paramsOrUserId === 'string'
      ? { userId: paramsOrUserId }
      : paramsOrUserId;
  const userId = params.userId || 'ghost_user';
  const hex = generateRandomHex(24);
  const rawKey = `mimi_sov_${hex}`;
  const keyPrefix = rawKey.slice(0, 15);
  const tail = rawKey.slice(-4);
  const maskedKey = `${keyPrefix}••••••••••••${tail}`;
  const keyHash = await computeSha256Hex(rawKey);
  const now = Date.now();
  const existing = loadLocalSovereignApiKeys(userId);

  const record: SovereignApiKeyRecord = {
    id: `key_${now}_${Math.random().toString(36).slice(2, 7)}`,
    userId,
    label:
      params.label?.trim() ||
      `Sovereign Key 0${existing.length + 1} (Argon & Scry)`,
    keyPrefix,
    keyHash,
    maskedKey,
    scopes: params.scopes || [
      'scry:discover',
      'studio:compose',
      'embeddings:vector',
      'darkroom:read',
    ],
    isValid: true,
    usageCount: 0,
    rateLimitPerMinute: params.rateLimitPerMinute || 120,
    createdAt: now,
  };

  const allKeys = [record, ...existing];
  saveLocalSovereignApiKeys(userId, allKeys);
  dispatchTelemetryUpdate();

  return { rawKey, keyPrefix, keyHash, record, allKeys };
}

export function revokeLocalSovereignApiKey(
  userId: string,
  keyId: string
): SovereignApiKeyRecord[] {
  const existing = loadLocalSovereignApiKeys(userId);
  const now = Date.now();
  const updated = existing.map((k) =>
    k.id === keyId ? { ...k, isValid: false, revokedAt: now } : k
  );
  saveLocalSovereignApiKeys(userId, updated);
  dispatchTelemetryUpdate();
  return updated;
}

export function deleteLocalSovereignApiKey(
  userId: string,
  keyId: string
): SovereignApiKeyRecord[] {
  const existing = loadLocalSovereignApiKeys(userId);
  const updated = existing.filter((k) => k.id !== keyId);
  saveLocalSovereignApiKeys(userId, updated);
  dispatchTelemetryUpdate();
  return updated;
}

export function loadLocalSovereignUsageLogs(
  userId: string = 'ghost_user'
): SovereignUsageLogRecord[] {
  try {
    const raw = storageGet(getLogsStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalSovereignUsageLogs(
  userId: string,
  logs: SovereignUsageLogRecord[]
): void {
  try {
    storageSet(
      getLogsStorageKey(userId),
      JSON.stringify(logs.slice(0, 100))
    );
  } catch {}
}

function inferModelFromEndpoint(endpoint: string): string {
  if (endpoint.includes('embedding')) return 'gemini-embedding-2';
  if (endpoint.includes('image') || endpoint.includes('doll')) return 'gemini-3.1-flash-lite-image';
  if (endpoint.includes('fast-spark') || endpoint.includes('task-intelligence')) return 'gemini-3.1-flash-lite';
  return 'gemini-4-hydrogen';
}

export function recordSovereignApiInvocation(params: {
  userId?: string;
  endpoint: string;
  modelId?: string;
  latencyMs?: number;
  status?: 'ok' | 'fallback';
  keyId?: string;
}): {
  totalInvocations: number;
  log: SovereignUsageLogRecord;
  logs: SovereignUsageLogRecord[];
  updatedKeys: SovereignApiKeyRecord[];
} {
  const userId = params.userId || 'ghost_user';
  const now = Date.now();
  const keys = loadLocalSovereignApiKeys(userId);

  // Attribute to specified keyId or first valid Sovereign key
  const targetKey =
    (params.keyId && keys.find((k) => k.id === params.keyId && k.isValid)) ||
    keys.find((k) => k.isValid);

  const updatedKeys = keys.map((k) =>
    targetKey && k.id === targetKey.id
      ? { ...k, usageCount: (k.usageCount || 0) + 1, lastUsedAt: now }
      : k
  );
  if (targetKey) {
    saveLocalSovereignApiKeys(userId, updatedKeys);
  }

  const log: SovereignUsageLogRecord = {
    id: `inv_${now}_${Math.random().toString(36).slice(2, 6)}`,
    userId,
    keyId: targetKey?.id,
    keyPrefix: targetKey?.keyPrefix,
    endpoint: params.endpoint,
    modelId: params.modelId || inferModelFromEndpoint(params.endpoint),
    latencyMs: params.latencyMs ?? Math.max(12, Math.round(18 + (now % 29))),
    status: params.status || 'ok',
    timestamp: now,
  };

  const existingLogs = loadLocalSovereignUsageLogs(userId);
  const logs = [log, ...existingLogs].slice(0, 100);
  saveLocalSovereignUsageLogs(userId, logs);

  dispatchTelemetryUpdate();

  return {
    totalInvocations: logs.length,
    log,
    logs,
    updatedKeys,
  };
}

export function loadSovereignUsageSummary(userId: string = 'ghost_user'): {
  totalInvocations: number;
  activeKeysCount: number;
  totalKeyUsageCount: number;
  logs: SovereignUsageLogRecord[];
  keys: SovereignApiKeyRecord[];
} {
  const keys = loadLocalSovereignApiKeys(userId);
  const logs = loadLocalSovereignUsageLogs(userId);
  const activeKeysCount = keys.filter((k) => k.isValid).length;
  const totalKeyUsageCount = keys.reduce((acc, k) => acc + (k.usageCount || 0), 0);
  const totalInvocations = Math.max(logs.length, totalKeyUsageCount);

  return {
    totalInvocations,
    activeKeysCount,
    totalKeyUsageCount,
    logs,
    keys,
  };
}

function dispatchTelemetryUpdate(): void {
  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent('mimi:sovereign-telemetry-updated'));
    }
  } catch {}
}

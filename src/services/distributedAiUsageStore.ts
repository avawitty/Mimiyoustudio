import fs from 'node:fs';
import path from 'node:path';
import { createSign } from 'node:crypto';
import {
  assertTargetDatabaseIsMemeindex,
  DEFAULT_FIREBASE_PROJECT_ID,
  DEFAULT_FIRESTORE_DATABASE_ID,
  validateTrustedTargetProjectCredential,
} from './firestoreV2AuthPoC';

export const DISTRIBUTED_AI_COLLECTIONS = {
  users: 'ai_usage_users',
  emailIntro: 'ai_email_intro',
  ipIntroDaily: 'ai_ip_intro_daily',
  global: 'ai_usage_global',
  idempotency: 'ai_idempotency',
  runtimeControls: 'ai_runtime_controls',
  ledger: 'ai_usage_ledger',
} as const;

export const COMMERCE_V2_COLLECTIONS = {
  customerBillingProfiles: 'customer_billing_profiles_v2',
  subscriptions: 'subscriptions_v2',
  entitlements: 'entitlements_v2',
  purchases: 'purchases_v2',
  publishingPlacements: 'publishing_placements_v2',
  webhookEvents: 'webhook_events_v2',
  mimiKeys: 'mimi_keys_v2',
  userLedgers: 'commerce_user_ledgers_v2',
  stripeCustomerIndex: 'commerce_stripe_customer_index_v2',
  paymentIntentIndex: 'commerce_payment_intent_index_v2',
  mimiKeyHashIndex: 'commerce_mimi_key_hash_index_v2',
} as const;

export type DistributedAiCollectionName =
  (typeof DISTRIBUTED_AI_COLLECTIONS)[keyof typeof DISTRIBUTED_AI_COLLECTIONS];

export class DistributedStoreUnavailableError extends Error {
  readonly code = 'AI_QUOTA_STORE_UNAVAILABLE';
  readonly httpStatus = 503;

  constructor(message: string) {
    super(message);
    this.name = 'DistributedStoreUnavailableError';
  }
}

export interface DistributedTxContext {
  get<T = Record<string, unknown>>(collection: string, docId: string): Promise<T | null>;
  set<T = Record<string, unknown>>(collection: string, docId: string, data: T): Promise<void>;
  delete(collection: string, docId: string): Promise<void>;
  listCollection?<T = Record<string, unknown>>(collection: string, limit?: number): Promise<T[]>;
}

export interface DistributedAiUsageBackend {
  readonly backendKind:
    | 'firestore_rest'
    | 'shared_coordinator'
    | 'file_backed'
    | 'unconfigured_fail_closed';
  readonly isDistributed: boolean;
  readonly targetProjectId?: string;
  readonly targetDatabaseId?: string;
  runTransaction<T>(fn: (tx: DistributedTxContext) => Promise<T> | T): Promise<T>;
  getDocument<T = Record<string, unknown>>(collection: string, docId: string): Promise<T | null>;
  listCollection<T = Record<string, unknown>>(collection: string, limit?: number): Promise<T[]>;
  healthCheck(): Promise<{ ok: boolean; backendKind: string; reason?: string }>;
}

export interface ServiceAccountCredentials {
  type?: string;
  project_id: string;
  private_key_id?: string;
  private_key: string;
  client_email: string;
  token_uri?: string;
}

function cloneJson<T>(val: T): T {
  return JSON.parse(JSON.stringify(val)) as T;
}

function sanitizeDocId(raw: string): string {
  const clean = String(raw || '').trim();
  if (!clean || clean.includes('/') || clean.includes('..')) {
    throw new Error(`Invalid distributed document identifier: "${clean}"`);
  }
  return clean;
}

function makeDocKey(collection: string, docId: string): string {
  return `${collection}/${sanitizeDocId(docId)}`;
}

// ============================================================================
// 1. SHARED COORDINATOR BACKEND (Multi-instance CAS / serialized tx for tests & single-process)
// ============================================================================

export interface SharedMemoryBackendOptions {
  latencyMs?: number;
  initiallyUnavailable?: boolean;
  unavailableMessage?: string;
}

export interface FaultInjectableDistributedBackend extends DistributedAiUsageBackend {
  setUnavailable(unavailable: boolean, reason?: string): void;
  failNextTransactions(count: number, reason?: string): void;
  resetAllData(): void;
}

export function createSharedMemoryDistributedAiUsageBackend(
  options: SharedMemoryBackendOptions = {}
): FaultInjectableDistributedBackend {
  const store = new Map<string, { version: number; data: Record<string, unknown> }>();
  let unavailable = Boolean(options.initiallyUnavailable);
  let unavailableReason =
    options.unavailableMessage || 'Distributed AI quota store is temporarily unavailable.';
  let remainingForcedFailures = 0;
  let forcedFailureReason = 'Simulated distributed quota store outage.';
  const latencyMs = Math.max(0, Number(options.latencyMs) || 0);

  // Per-coordinator serialization queue to model atomic Firestore server-side transaction commits
  let txQueue: Promise<unknown> = Promise.resolve();

  function assertHealthy(): void {
    if (unavailable) {
      throw new DistributedStoreUnavailableError(unavailableReason);
    }
    if (remainingForcedFailures > 0) {
      remainingForcedFailures -= 1;
      throw new DistributedStoreUnavailableError(forcedFailureReason);
    }
  }

  async function executeSerialized<T>(fn: () => Promise<T>): Promise<T> {
    const run = txQueue.then(async () => {
      if (latencyMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, latencyMs));
      }
      assertHealthy();
      return await fn();
    });
    txQueue = run.catch(() => undefined);
    return run;
  }

  return {
    backendKind: 'shared_coordinator',
    isDistributed: true,

    setUnavailable(flag: boolean, reason?: string) {
      unavailable = Boolean(flag);
      if (reason) unavailableReason = reason;
    },

    failNextTransactions(count: number, reason?: string) {
      remainingForcedFailures = Math.max(0, Math.floor(count));
      if (reason) forcedFailureReason = reason;
    },

    resetAllData() {
      store.clear();
    },

    async getDocument<T = Record<string, unknown>>(collection: string, docId: string): Promise<T | null> {
      return executeSerialized(async () => {
        const entry = store.get(makeDocKey(collection, docId));
        return entry ? (cloneJson(entry.data) as T) : null;
      });
    },

    async listCollection<T = Record<string, unknown>>(collection: string, limit = 100): Promise<T[]> {
      return executeSerialized(async () => {
        const prefix = `${collection}/`;
        const rows: T[] = [];
        for (const [k, v] of store.entries()) {
          if (k.startsWith(prefix)) {
            rows.push(cloneJson(v.data) as T);
          }
        }
        return rows.slice(-limit);
      });
    },

    async runTransaction<T>(fn: (tx: DistributedTxContext) => Promise<T> | T): Promise<T> {
      return executeSerialized(async () => {
        const stagedWrites = new Map<string, Record<string, unknown> | null>();
        const readCache = new Map<string, Record<string, unknown> | null>();

        const txCtx: DistributedTxContext = {
          async get<D = Record<string, unknown>>(collection: string, docId: string): Promise<D | null> {
            const key = makeDocKey(collection, docId);
            if (stagedWrites.has(key)) {
              const staged = stagedWrites.get(key);
              return staged ? (cloneJson(staged) as D) : null;
            }
            if (readCache.has(key)) {
              const cached = readCache.get(key);
              return cached ? (cloneJson(cached) as D) : null;
            }
            const existing = store.get(key);
            const val = existing ? cloneJson(existing.data) : null;
            readCache.set(key, val);
            return val ? (cloneJson(val) as D) : null;
          },
          async set<D = Record<string, unknown>>(collection: string, docId: string, data: D): Promise<void> {
            const key = makeDocKey(collection, docId);
            stagedWrites.set(key, cloneJson(data as Record<string, unknown>));
          },
          async delete(collection: string, docId: string): Promise<void> {
            const key = makeDocKey(collection, docId);
            stagedWrites.set(key, null);
          },
          async listCollection<D = Record<string, unknown>>(collection: string, limit = 100): Promise<D[]> {
            const prefix = `${collection}/`;
            const merged = new Map<string, Record<string, unknown>>();
            for (const [k, v] of store.entries()) {
              if (k.startsWith(prefix)) merged.set(k, cloneJson(v.data));
            }
            for (const [k, v] of stagedWrites.entries()) {
              if (k.startsWith(prefix)) {
                if (v === null) merged.delete(k);
                else merged.set(k, cloneJson(v));
              }
            }
            return Array.from(merged.values()).slice(-limit) as D[];
          },
        };

        const result = await fn(txCtx);
        // Atomic commit after tx callback finishes cleanly
        for (const [key, value] of stagedWrites.entries()) {
          if (value === null) {
            store.delete(key);
          } else {
            const prevVer = store.get(key)?.version || 0;
            store.set(key, { version: prevVer + 1, data: cloneJson(value) });
          }
        }
        return result;
      });
    },

    async healthCheck() {
      if (unavailable) {
        return { ok: false, backendKind: 'shared_coordinator', reason: unavailableReason };
      }
      return { ok: true, backendKind: 'shared_coordinator' };
    },
  };
}

// ============================================================================
// 2. FILE-BACKED TRANSACTIONAL BACKEND (Local dev / single-node durable test store)
// ============================================================================

export function createFileBackedDistributedAiUsageBackend(
  storePath: string
): FaultInjectableDistributedBackend {
  let unavailable = false;
  let unavailableReason = 'Local quota store disabled or unreadable.';
  let remainingForcedFailures = 0;
  let txQueue: Promise<unknown> = Promise.resolve();

  function loadSnapshot(): Map<string, Record<string, unknown>> {
    try {
      if (!fs.existsSync(storePath)) {
        return new Map();
      }
      const raw = JSON.parse(fs.readFileSync(storePath, 'utf8'));
      const docs = raw?.documents && typeof raw.documents === 'object' ? raw.documents : {};
      const map = new Map<string, Record<string, unknown>>();
      for (const [k, v] of Object.entries(docs)) {
        if (v && typeof v === 'object') {
          map.set(k, v as Record<string, unknown>);
        }
      }
      return map;
    } catch (err: any) {
      throw new DistributedStoreUnavailableError(
        `Failed reading quota store: ${err?.message || 'corrupt store'}`
      );
    }
  }

  function writeSnapshot(docsMap: Map<string, Record<string, unknown>>): void {
    try {
      const dir = path.dirname(storePath);
      fs.mkdirSync(dir, { recursive: true });
      const tmpPath = `${storePath}.${process.pid}.tmp`;
      const documents: Record<string, Record<string, unknown>> = {};
      for (const [k, v] of docsMap.entries()) {
        documents[k] = v;
      }
      fs.writeFileSync(tmpPath, JSON.stringify({ schemaVersion: 2, documents }, null, 2), 'utf8');
      fs.renameSync(tmpPath, storePath);
    } catch (err: any) {
      throw new DistributedStoreUnavailableError(
        `Failed committing quota store: ${err?.message || 'write error'}`
      );
    }
  }

  function assertHealthy(): void {
    if (unavailable) {
      throw new DistributedStoreUnavailableError(unavailableReason);
    }
    if (remainingForcedFailures > 0) {
      remainingForcedFailures -= 1;
      throw new DistributedStoreUnavailableError('Simulated quota store failure.');
    }
  }

  async function executeSerialized<T>(fn: () => Promise<T>): Promise<T> {
    const run = txQueue.then(async () => {
      assertHealthy();
      return await fn();
    });
    txQueue = run.catch(() => undefined);
    return run;
  }

  return {
    backendKind: 'file_backed',
    isDistributed: false,

    setUnavailable(flag: boolean, reason?: string) {
      unavailable = Boolean(flag);
      if (reason) unavailableReason = reason;
    },

    failNextTransactions(count: number) {
      remainingForcedFailures = Math.max(0, Math.floor(count));
    },

    resetAllData() {
      if (fs.existsSync(storePath)) {
        fs.unlinkSync(storePath);
      }
    },

    async getDocument<T = Record<string, unknown>>(collection: string, docId: string): Promise<T | null> {
      return executeSerialized(async () => {
        const docs = loadSnapshot();
        const found = docs.get(makeDocKey(collection, docId));
        return found ? (cloneJson(found) as T) : null;
      });
    },

    async listCollection<T = Record<string, unknown>>(collection: string, limit = 100): Promise<T[]> {
      return executeSerialized(async () => {
        const docs = loadSnapshot();
        const prefix = `${collection}/`;
        const rows: T[] = [];
        for (const [k, v] of docs.entries()) {
          if (k.startsWith(prefix)) rows.push(cloneJson(v) as T);
        }
        return rows.slice(-limit);
      });
    },

    async runTransaction<T>(fn: (tx: DistributedTxContext) => Promise<T> | T): Promise<T> {
      return executeSerialized(async () => {
        const docs = loadSnapshot();
        const stagedWrites = new Map<string, Record<string, unknown> | null>();

        const txCtx: DistributedTxContext = {
          async get<D = Record<string, unknown>>(collection: string, docId: string): Promise<D | null> {
            const key = makeDocKey(collection, docId);
            if (stagedWrites.has(key)) {
              const s = stagedWrites.get(key);
              return s ? (cloneJson(s) as D) : null;
            }
            const existing = docs.get(key);
            return existing ? (cloneJson(existing) as D) : null;
          },
          async set<D = Record<string, unknown>>(collection: string, docId: string, data: D): Promise<void> {
            stagedWrites.set(makeDocKey(collection, docId), cloneJson(data as Record<string, unknown>));
          },
          async delete(collection: string, docId: string): Promise<void> {
            stagedWrites.set(makeDocKey(collection, docId), null);
          },
          async listCollection<D = Record<string, unknown>>(collection: string, limit = 100): Promise<D[]> {
            const prefix = `${collection}/`;
            const merged = new Map<string, Record<string, unknown>>();
            for (const [k, v] of docs.entries()) {
              if (k.startsWith(prefix)) merged.set(k, cloneJson(v));
            }
            for (const [k, v] of stagedWrites.entries()) {
              if (k.startsWith(prefix)) {
                if (v === null) merged.delete(k);
                else merged.set(k, cloneJson(v));
              }
            }
            return Array.from(merged.values()).slice(-limit) as D[];
          },
        };

        const result = await fn(txCtx);
        if (stagedWrites.size > 0) {
          for (const [key, val] of stagedWrites.entries()) {
            if (val === null) docs.delete(key);
            else docs.set(key, cloneJson(val));
          }
          writeSnapshot(docs);
        }
        return result;
      });
    },

    async healthCheck() {
      if (unavailable) return { ok: false, backendKind: 'file_backed', reason: unavailableReason };
      return { ok: true, backendKind: 'file_backed' };
    },
  };
}

// ============================================================================
// 3. UNCONFIGURED FAIL-CLOSED BACKEND (Production serverless safety guard)
// ============================================================================

export function createUnconfiguredFailClosedBackend(reason: string): DistributedAiUsageBackend {
  const errMsg = reason || 'Distributed Firestore quota store is not configured.';
  return {
    backendKind: 'unconfigured_fail_closed',
    isDistributed: false,
    async runTransaction() {
      throw new DistributedStoreUnavailableError(errMsg);
    },
    async getDocument() {
      throw new DistributedStoreUnavailableError(errMsg);
    },
    async listCollection() {
      throw new DistributedStoreUnavailableError(errMsg);
    },
    async healthCheck() {
      return { ok: false, backendKind: 'unconfigured_fail_closed', reason: errMsg };
    },
  };
}

// ============================================================================
// 4. FIRESTORE V1 REST SERVICE-ACCOUNT TRANSACTIONAL BACKEND (`mimiyou`/`memeindex`)
// ============================================================================

export function parseServiceAccountCredentialsFromEnv(
  env: Record<string, string | undefined> = process.env
): ServiceAccountCredentials | null {
  const rawInline = env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  const rawPath = env.GOOGLE_APPLICATION_CREDENTIALS?.trim();

  const tryParse = (candidate: string): ServiceAccountCredentials | null => {
    try {
      const parsed = JSON.parse(candidate);
      if (
        parsed &&
        typeof parsed === 'object' &&
        typeof parsed.project_id === 'string' &&
        typeof parsed.private_key === 'string' &&
        typeof parsed.client_email === 'string'
      ) {
        return parsed as ServiceAccountCredentials;
      }
      return null;
    } catch {
      return null;
    }
  };

  if (rawInline) {
    const parsed = tryParse(rawInline);
    if (parsed) return parsed;
  }

  if (rawPath) {
    if (rawPath.startsWith('{')) {
      const parsed = tryParse(rawPath);
      if (parsed) return parsed;
    } else {
      try {
        if (fs.existsSync(rawPath)) {
          const content = fs.readFileSync(rawPath, 'utf8');
          const parsed = tryParse(content);
          if (parsed) return parsed;
        }
      } catch {
        return null;
      }
    }
  }

  return null;
}

function base64UrlEncode(input: string | Buffer): string {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
  return buf.toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

export function toFirestoreValue(val: unknown): Record<string, unknown> {
  if (val === null || val === undefined) {
    return { nullValue: null };
  }
  if (typeof val === 'boolean') {
    return { booleanValue: val };
  }
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return { integerValue: '0' };
    if (Number.isInteger(val)) {
      return { integerValue: String(val) };
    }
    return { doubleValue: val };
  }
  if (typeof val === 'string') {
    return { stringValue: val };
  }
  if (Array.isArray(val)) {
    return {
      arrayValue: {
        values: val.map((item) => toFirestoreValue(item)),
      },
    };
  }
  if (typeof val === 'object') {
    const fields: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        fields[k] = toFirestoreValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

export function fromFirestoreValue(val: any): unknown {
  if (!val || typeof val !== 'object') return null;
  if ('nullValue' in val) return null;
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('integerValue' in val) return Number.parseInt(String(val.integerValue), 10);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('stringValue' in val) return String(val.stringValue);
  if ('timestampValue' in val) return String(val.timestampValue);
  if ('arrayValue' in val) {
    const values = Array.isArray(val.arrayValue?.values) ? val.arrayValue.values : [];
    return values.map((item: any) => fromFirestoreValue(item));
  }
  if ('mapValue' in val) {
    return fromFirestoreFields(val.mapValue?.fields);
  }
  return null;
}

export function toFirestoreFields(data: Record<string, unknown>): Record<string, unknown> {
  const fields: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(data)) {
    if (v !== undefined) {
      fields[k] = toFirestoreValue(v);
    }
  }
  return fields;
}

export function fromFirestoreFields(fields?: Record<string, any> | null): Record<string, unknown> {
  if (!fields || typeof fields !== 'object') return {};
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fields)) {
    out[k] = fromFirestoreValue(v);
  }
  return out;
}

export interface FirestoreDistributedBackendOptions {
  credentials: ServiceAccountCredentials;
  projectId?: string;
  databaseId?: string;
  baseApiUrl?: string;
  allowEmulatorDefaultDb?: boolean;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  maxRetries?: number;
}

export function createFirestoreDistributedAiUsageBackend(
  options: FirestoreDistributedBackendOptions
): DistributedAiUsageBackend {
  const targetProjectId = options.projectId || DEFAULT_FIREBASE_PROJECT_ID;
  const targetDatabaseId = options.databaseId || DEFAULT_FIRESTORE_DATABASE_ID;
  const baseApiUrl = (options.baseApiUrl || 'https://firestore.googleapis.com/v1').replace(/\/$/, '');
  const fetchFn = options.fetchImpl || fetch;
  const timeoutMs = Math.max(1000, options.timeoutMs || 5000);
  const maxRetries = Math.max(1, Math.min(8, options.maxRetries || 5));

  assertTargetDatabaseIsMemeindex(targetDatabaseId, {
    baseApiUrl,
    allowEmulatorDefaultDb: options.allowEmulatorDefaultDb,
  });

  const credCheck = validateTrustedTargetProjectCredential(options.credentials, targetProjectId);
  if (!credCheck.ok) {
    throw new DistributedStoreUnavailableError(
      credCheck.message ||
        credCheck.reason ||
        'Untrusted or cross-project Firebase service account credential rejected.'
    );
  }

  const dbPathPrefix = `projects/${encodeURIComponent(targetProjectId)}/databases/${encodeURIComponent(
    targetDatabaseId
  )}/documents`;
  const documentsRoot = `${baseApiUrl}/${dbPathPrefix}`;

  let cachedToken: { accessToken: string; expiresAtMs: number } | null = null;

  async function fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetchFn(url, { ...init, signal: controller.signal });
    } catch (err: any) {
      throw new DistributedStoreUnavailableError(
        `Firestore quota request failed or timed out: ${err?.message || 'network error'}`
      );
    } finally {
      clearTimeout(timer);
    }
  }

  async function getAccessToken(): Promise<string> {
    const nowMs = Date.now();
    if (cachedToken && cachedToken.expiresAtMs - 60_000 > nowMs) {
      return cachedToken.accessToken;
    }

    const nowSec = Math.floor(nowMs / 1000);
    const tokenUri = options.credentials.token_uri || 'https://oauth2.googleapis.com/token';
    const headerSeg = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
    const claimSeg = base64UrlEncode(
      JSON.stringify({
        iss: options.credentials.client_email,
        scope: 'https://www.googleapis.com/auth/datastore',
        aud: tokenUri,
        iat: nowSec,
        exp: nowSec + 3600,
      })
    );
    const unsignedJwt = `${headerSeg}.${claimSeg}`;
    const signer = createSign('RSA-SHA256');
    signer.update(unsignedJwt);
    signer.end();
    const sigSeg = base64UrlEncode(signer.sign(options.credentials.private_key));
    const assertion = `${unsignedJwt}.${sigSeg}`;

    const res = await fetchWithTimeout(tokenUri, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion,
      }).toString(),
    });
    const body = (await res.json().catch(() => ({}))) as Record<string, any>;
    if (!res.ok || typeof body.access_token !== 'string') {
      throw new DistributedStoreUnavailableError(
        `Google OAuth2 service-account token exchange failed (HTTP ${res.status}).`
      );
    }
    const expiresInSec = Number(body.expires_in) || 3600;
    cachedToken = {
      accessToken: body.access_token,
      expiresAtMs: nowMs + expiresInSec * 1000,
    };
    return cachedToken.accessToken;
  }

  function docName(collection: string, docId: string): string {
    return `${dbPathPrefix}/${collection}/${sanitizeDocId(docId)}`;
  }

  async function readFirestoreDoc(
    collection: string,
    docId: string,
    token: string,
    transactionId?: string
  ): Promise<{ exists: boolean; updateTime?: string; data: Record<string, unknown> | null }> {
    const cleanId = sanitizeDocId(docId);
    const query = transactionId ? `?transaction=${encodeURIComponent(transactionId)}` : '';
    const res = await fetchWithTimeout(
      `${documentsRoot}/${collection.split('/').map(encodeURIComponent).join('/')}/${encodeURIComponent(cleanId)}${query}`,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
      }
    );
    if (res.status === 404) {
      return { exists: false, data: null };
    }
    const body = (await res.json().catch(() => ({}))) as Record<string, any>;
    if (!res.ok) {
      throw new DistributedStoreUnavailableError(
        `Firestore quota read failed (HTTP ${res.status}): ${body?.error?.message || 'unknown error'}`
      );
    }
    return {
      exists: true,
      updateTime: typeof body.updateTime === 'string' ? body.updateTime : undefined,
      data: fromFirestoreFields(body.fields),
    };
  }

  return {
    backendKind: 'firestore_rest',
    isDistributed: true,
    targetProjectId,
    targetDatabaseId,

    async getDocument<T = Record<string, unknown>>(collection: string, docId: string): Promise<T | null> {
      const token = await getAccessToken();
      const res = await readFirestoreDoc(collection, docId, token);
      return res.data ? (res.data as T) : null;
    },

    async listCollection<T = Record<string, unknown>>(collection: string, limit = 100): Promise<T[]> {
      const token = await getAccessToken();
      const res = await fetchWithTimeout(
        `${documentsRoot}/${collection.split('/').map(encodeURIComponent).join('/')}?pageSize=${Math.max(1, Math.min(500, limit))}`,
        {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
          },
        }
      );
      if (res.status === 404) return [];
      const body = (await res.json().catch(() => ({}))) as Record<string, any>;
      if (!res.ok) {
        throw new DistributedStoreUnavailableError(
          `Firestore collection list failed (HTTP ${res.status}).`
        );
      }
      const docs = Array.isArray(body.documents) ? body.documents : [];
      return docs.map((d: any) => fromFirestoreFields(d.fields) as T);
    },

    async runTransaction<T>(fn: (tx: DistributedTxContext) => Promise<T> | T): Promise<T> {
      let lastError: unknown;
      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        const token = await getAccessToken();
        const beginRes = await fetchWithTimeout(`${documentsRoot}:beginTransaction`, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ options: { readWrite: {} } }),
        });
        const beginBody = (await beginRes.json().catch(() => ({}))) as Record<string, any>;
        if (!beginRes.ok || typeof beginBody.transaction !== 'string') {
          throw new DistributedStoreUnavailableError(
            `Firestore beginTransaction failed (HTTP ${beginRes.status}).`
          );
        }
        const txId = beginBody.transaction;
        const readMeta = new Map<string, { exists: boolean; updateTime?: string }>();
        const stagedWrites = new Map<
          string,
          { op: 'set' | 'delete'; collection: string; docId: string; data?: Record<string, unknown> }
        >();

        const txCtx: DistributedTxContext = {
          async get<D = Record<string, unknown>>(collection: string, docId: string): Promise<D | null> {
            const key = makeDocKey(collection, docId);
            const staged = stagedWrites.get(key);
            if (staged) {
              return staged.op === 'delete' ? null : (cloneJson(staged.data) as D);
            }
            const loaded = await readFirestoreDoc(collection, docId, token, txId);
            readMeta.set(key, { exists: loaded.exists, updateTime: loaded.updateTime });
            return loaded.data ? (loaded.data as D) : null;
          },
          async set<D = Record<string, unknown>>(collection: string, docId: string, data: D): Promise<void> {
            const cleanId = sanitizeDocId(docId);
            const key = makeDocKey(collection, cleanId);
            stagedWrites.set(key, {
              op: 'set',
              collection,
              docId: cleanId,
              data: cloneJson(data as Record<string, unknown>),
            });
          },
          async delete(collection: string, docId: string): Promise<void> {
            const cleanId = sanitizeDocId(docId);
            const key = makeDocKey(collection, cleanId);
            stagedWrites.set(key, { op: 'delete', collection, docId: cleanId });
          },
        };

        try {
          const result = await fn(txCtx);
          if (stagedWrites.size === 0) {
            await fetchWithTimeout(`${documentsRoot}:rollback`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({ transaction: txId }),
            }).catch(() => undefined);
            return result;
          }

          const writes: Record<string, unknown>[] = [];
          for (const [key, entry] of stagedWrites.entries()) {
            const fullName = docName(entry.collection, entry.docId);
            const prior = readMeta.get(key);
            if (entry.op === 'delete') {
              writes.push({
                delete: fullName,
                ...(prior?.exists && prior.updateTime
                  ? { currentDocument: { updateTime: prior.updateTime } }
                  : {}),
              });
            } else {
              writes.push({
                update: {
                  name: fullName,
                  fields: toFirestoreFields(entry.data || {}),
                },
                ...(prior
                  ? prior.exists && prior.updateTime
                    ? { currentDocument: { updateTime: prior.updateTime } }
                    : !prior.exists
                    ? { currentDocument: { exists: false } }
                    : {}
                  : {}),
              });
            }
          }

          const commitRes = await fetchWithTimeout(`${documentsRoot}:commit`, {
            method: 'POST',
            headers: {
              Accept: 'application/json',
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ transaction: txId, writes }),
          });

          if (commitRes.ok) {
            return result;
          }

          const commitBody = (await commitRes.json().catch(() => ({}))) as Record<string, any>;
          const isContention =
            commitRes.status === 409 ||
            commitBody?.error?.status === 'ABORTED' ||
            commitBody?.error?.status === 'FAILED_PRECONDITION';
          if (isContention && attempt < maxRetries) {
            const backoffMs = 20 * attempt + Math.floor(Math.random() * 25);
            await new Promise((resolve) => setTimeout(resolve, backoffMs));
            continue;
          }
          throw new DistributedStoreUnavailableError(
            `Firestore transaction commit failed (HTTP ${commitRes.status}): ${
              commitBody?.error?.message || 'commit error'
            }`
          );
        } catch (err) {
          await fetchWithTimeout(`${documentsRoot}:rollback`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ transaction: txId }),
          }).catch(() => undefined);

          if (err instanceof DistributedStoreUnavailableError) {
            lastError = err;
            if (attempt < maxRetries && /409|ABORTED/i.test(err.message)) {
              await new Promise((resolve) => setTimeout(resolve, 20 * attempt));
              continue;
            }
            throw err;
          }
          throw err;
        }
      }

      throw lastError instanceof Error
        ? lastError
        : new DistributedStoreUnavailableError('Firestore quota transaction retries exhausted.');
    },

    async healthCheck() {
      try {
        await getAccessToken();
        return { ok: true, backendKind: 'firestore_rest' };
      } catch (err: any) {
        return {
          ok: false,
          backendKind: 'firestore_rest',
          reason: err?.message || 'Firestore health check failed.',
        };
      }
    },
  };
}

// ============================================================================
// 5. ENVIRONMENT BACKEND RESOLVER
// ============================================================================

export function resolveDistributedAiUsageBackend(options: {
  distributedBackend?: DistributedAiUsageBackend;
  storePath?: string | null;
  env?: Record<string, string | undefined>;
} = {}): DistributedAiUsageBackend {
  if (options.distributedBackend) {
    return options.distributedBackend;
  }

  const env = options.env || (process.env as Record<string, string | undefined>);
  const forceFirestore =
    String(env.MIMI_AI_DISTRIBUTED_STORE || '').trim().toLowerCase() === 'firestore';
  const creds = parseServiceAccountCredentialsFromEnv(env);

  if (creds) {
    try {
      return createFirestoreDistributedAiUsageBackend({
        credentials: creds,
        projectId: env.FIREBASE_PROJECT_ID || DEFAULT_FIREBASE_PROJECT_ID,
        databaseId: env.FIRESTORE_DATABASE_ID || DEFAULT_FIRESTORE_DATABASE_ID,
      });
    } catch (err: any) {
      return createUnconfiguredFailClosedBackend(
        err?.message || 'Firebase service account credentials failed target-project validation.'
      );
    }
  }

  if (forceFirestore) {
    return createUnconfiguredFailClosedBackend(
      'MIMI_AI_DISTRIBUTED_STORE=firestore is set, but valid target-project Firebase service account credentials (FIREBASE_SERVICE_ACCOUNT_JSON / GOOGLE_APPLICATION_CREDENTIALS for project mimiyou) are missing.'
    );
  }

  const isVercelProd =
    env.VERCEL === '1' ||
    env.VERCEL_ENV === 'production' ||
    env.VERCEL_ENV === 'preview' ||
    String(env.MIMI_REQUIRE_DISTRIBUTED_AI_STORE || '').trim().toLowerCase() === 'true';

  if (isVercelProd) {
    return createUnconfiguredFailClosedBackend(
      'Vercel/distributed runtime requires FIREBASE_SERVICE_ACCOUNT_JSON (for project mimiyou / memeindex) before distributed AI and commerce enforcement is enabled. Failing closed.'
    );
  }

  const explicitStorePath = options.storePath || env.MIMI_AI_USAGE_STORE_PATH || null;
  if (explicitStorePath) {
    return createFileBackedDistributedAiUsageBackend(explicitStorePath);
  }

  return createSharedMemoryDistributedAiUsageBackend();
}

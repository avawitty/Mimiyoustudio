import { createHash, randomBytes } from 'node:crypto';
import type { AiFundingMode } from './aiAccessControl';
import type { EntitlementTierId, MimiKeyScope } from '../types/commerce';
import type { VerifiedFirebaseCaller } from './firestoreV2AuthPoC';

export type RealtimeWsTargetPath = '/live' | '/live-translate';

export interface MimiKeyValidationSnapshot {
  present: boolean;
  valid: boolean;
  uid?: string;
  keyId?: string;
  tier?: EntitlementTierId;
  rateLimitPerMinute?: number;
  scopes?: MimiKeyScope[];
  reason?: string;
}

export interface WsTicketIssueInput {
  targetPath: RealtimeWsTargetPath;
  caller: VerifiedFirebaseCaller;
  resolvedTier: EntitlementTierId;
  billingActionRequired?: boolean;
  mimiKeyValidation?: MimiKeyValidationSnapshot | null;
  fundingMode: AiFundingMode;
  hasValidByokKey: boolean;
  /** Held strictly server-side in volatile memory until single-use WS upgrade; never placed in URLs. */
  customKey?: string;
  targetLang?: string;
  requestId?: string | null;
}

export interface IssuedWsTicket {
  ticket: string;
  targetPath: RealtimeWsTargetPath;
  expiresAt: string;
  ttlSeconds: number;
}

export interface ConsumedWsTicketRecord {
  targetPath: RealtimeWsTargetPath;
  caller: VerifiedFirebaseCaller;
  resolvedTier: EntitlementTierId;
  billingActionRequired: boolean;
  mimiKeyValidation: MimiKeyValidationSnapshot | null;
  fundingMode: AiFundingMode;
  hasValidByokKey: boolean;
  customKey: string;
  targetLang?: string;
  requestId: string | null;
  issuedAt: number;
}

interface StoredTicketEntry extends ConsumedWsTicketRecord {
  expiresAtMs: number;
  used: boolean;
}

const TICKET_PREFIX = 'wst_';

function hashTicket(rawTicket: string): string {
  return createHash('sha256').update(rawTicket).digest('hex');
}

/**
 * Inspects an incoming WebSocket upgrade URL for forbidden query-string secrets
 * (`apiKey`, `token`, `authorization`, `key`, `secret`, `mimiKey`).
 * Opaque, short-lived, single-use `ticket` parameters are permitted because they carry
 * zero long-lived credentials or API keys and cannot be replayed.
 */
export function detectForbiddenWsQuerySecrets(url: URL): string[] {
  const forbidden = [
    'apikey',
    'api_key',
    'token',
    'access_token',
    'accesstoken',
    'id_token',
    'idtoken',
    'authorization',
    'mimikey',
    'mimi_key',
    'key',
    'secret',
  ];
  const found: string[] = [];
  for (const [key] of url.searchParams.entries()) {
    if (forbidden.includes(key.trim().toLowerCase())) {
      found.push(key);
    }
  }
  return found;
}

export function createWsTicketService(options: {
  ttlMs?: number;
  maxActivePerUser?: number;
  now?: () => number;
} = {}) {
  const ttlMs = Math.max(5_000, Math.min(120_000, options.ttlMs ?? 45_000));
  const maxActivePerUser = Math.max(1, Math.min(16, options.maxActivePerUser ?? 4));
  const now = options.now ?? (() => Date.now());
  const store = new Map<string, StoredTicketEntry>();

  const pruneExpired = () => {
    const current = now();
    for (const [hash, entry] of store.entries()) {
      if (entry.used || entry.expiresAtMs <= current) {
        store.delete(hash);
      }
    }
  };

  return {
    issueTicket(input: WsTicketIssueInput): IssuedWsTicket {
      pruneExpired();
      const current = now();

      // Bound active unconsumed tickets per user to prevent ticket flooding
      const activeHashesForUser: Array<{ hash: string; issuedAt: number }> = [];
      for (const [hash, entry] of store.entries()) {
        if (entry.caller.uid === input.caller.uid && !entry.used && entry.expiresAtMs > current) {
          activeHashesForUser.push({ hash, issuedAt: entry.issuedAt });
        }
      }
      if (activeHashesForUser.length >= maxActivePerUser) {
        activeHashesForUser.sort((a, b) => a.issuedAt - b.issuedAt);
        const toEvict = activeHashesForUser.slice(0, activeHashesForUser.length - maxActivePerUser + 1);
        for (const item of toEvict) {
          store.delete(item.hash);
        }
      }

      const rawTicket = `${TICKET_PREFIX}${randomBytes(32).toString('base64url')}`;
      const digest = hashTicket(rawTicket);
      const expiresAtMs = current + ttlMs;

      store.set(digest, {
        targetPath: input.targetPath,
        caller: input.caller,
        resolvedTier: input.resolvedTier,
        billingActionRequired: Boolean(input.billingActionRequired),
        mimiKeyValidation: input.mimiKeyValidation || null,
        fundingMode: input.fundingMode,
        hasValidByokKey: input.hasValidByokKey,
        customKey: input.customKey || '',
        targetLang: input.targetLang,
        requestId: input.requestId || null,
        issuedAt: current,
        expiresAtMs,
        used: false,
      });

      return {
        ticket: rawTicket,
        targetPath: input.targetPath,
        expiresAt: new Date(expiresAtMs).toISOString(),
        ttlSeconds: Math.round(ttlMs / 1000),
      };
    },

    /**
     * Atomically validates and consumes a single-use WebSocket ticket bound to `expectedPath`.
     * Returns null if missing, malformed, expired, already consumed, or bound to a different path.
     */
    consumeTicket(
      rawTicket: string | null | undefined,
      expectedPath: RealtimeWsTargetPath
    ): ConsumedWsTicketRecord | null {
      pruneExpired();
      if (!rawTicket || !rawTicket.startsWith(TICKET_PREFIX) || rawTicket.length < 24 || rawTicket.length > 128) {
        return null;
      }
      const digest = hashTicket(rawTicket);
      const entry = store.get(digest);
      if (!entry) return null;

      // Single-use: remove immediately on any valid or mismatched lookup to prevent probing/replay
      store.delete(digest);

      if (entry.used || entry.expiresAtMs <= now()) {
        return null;
      }
      if (entry.targetPath !== expectedPath) {
        return null;
      }
      entry.used = true;
      return {
        targetPath: entry.targetPath,
        caller: entry.caller,
        resolvedTier: entry.resolvedTier,
        billingActionRequired: entry.billingActionRequired,
        mimiKeyValidation: entry.mimiKeyValidation,
        fundingMode: entry.fundingMode,
        hasValidByokKey: entry.hasValidByokKey,
        customKey: entry.customKey,
        targetLang: entry.targetLang,
        requestId: entry.requestId,
        issuedAt: entry.issuedAt,
      };
    },

    /** Revokes all active unconsumed tickets for a given user (used on sign-out or account deletion). */
    revokeAllForUser(uid: string): number {
      let removed = 0;
      for (const [hash, entry] of store.entries()) {
        if (entry.caller.uid === uid) {
          store.delete(hash);
          removed += 1;
        }
      }
      return removed;
    },

    activeCount(): number {
      pruneExpired();
      return store.size;
    },
  };
}

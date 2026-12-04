import type { DistributedAiUsageBackend } from './distributedAiUsageStore';
import type { VerifiedFirebaseCaller } from './firestoreV2AuthPoC';

export const ACCOUNT_DELETION_COLLECTION = 'account_deletions_v1';
export const ACCOUNT_DELETION_CONFIRMATION_PHRASE = 'DELETE MY MIMI ACCOUNT';
export const RECENT_AUTH_MAX_AGE_SECONDS = 300; // 5 minutes

export type AccountDeletionStepName =
  | 'revoke_publications_and_tokens'
  | 'cancel_subscriptions'
  | 'purge_credentials'
  | 'purge_stored_media'
  | 'purge_private_records'
  | 'delete_auth_identity';

export const ORDERED_ACCOUNT_DELETION_STEPS: readonly AccountDeletionStepName[] = [
  'revoke_publications_and_tokens',
  'cancel_subscriptions',
  'purge_credentials',
  'purge_stored_media',
  'purge_private_records',
  'delete_auth_identity',
] as const;

export interface RetentionExceptionPolicy {
  id: string;
  category: string;
  retentionPeriod: string;
  legalBasis: string;
  scopeNote: string;
}

export const ACCOUNT_DELETION_RETENTION_EXCEPTIONS: readonly RetentionExceptionPolicy[] = [
  {
    id: 'stripe_financial_tax_records',
    category: 'Financial, Billing & Tax Invoices',
    retentionPeriod: 'Up to 7 years (jurisdiction-dependent statutory minimum)',
    legalBasis: 'Statutory tax, accounting, and payment-network compliance',
    scopeNote:
      'Active recurring Stripe subscriptions are canceled upon account deletion. Historical Stripe invoices, payment receipts, and tax ledgers remain retained by Stripe and accounting records as required by law.',
  },
  {
    id: 'webhook_idempotency_hashes',
    category: 'Payment Webhook Idempotency Ledgers',
    retentionPeriod: 'Up to 180 days',
    legalBasis: 'Fraud prevention and duplicate billing protection',
    scopeNote:
      'Retains only opaque Stripe event identifiers and processing states without personal creative archive content.',
  },
  {
    id: 'abuse_prevention_hashes',
    category: 'Salted Anti-Abuse Quota Hashes',
    retentionPeriod: 'TTL-bounded (up to 90 days)',
    legalBasis: 'Platform security and free-tier abuse prevention',
    scopeNote:
      'One-way cryptographic hashes used solely to prevent automated quota cycling; cannot be reversed to recover creative records.',
  },
] as const;

export type AccountDeletionStepStatus = 'pending' | 'completed' | 'failed';

export interface AccountDeletionStepState {
  name: AccountDeletionStepName;
  status: AccountDeletionStepStatus;
  attempts: number;
  completedAt?: string;
  lastError?: string;
  summary?: string;
}

export interface AccountDeletionJobRecord {
  id: string;
  uid: string;
  status: 'in_progress' | 'partial_failure' | 'completed';
  requestedAt: string;
  updatedAt: string;
  completedAt?: string;
  authTimeSec: number;
  steps: AccountDeletionStepState[];
  retentionExceptions: readonly RetentionExceptionPolicy[];
}

export class AccountDeletionError extends Error {
  public readonly httpStatus: number;
  public readonly code: string;

  constructor(httpStatus: number, code: string, message: string) {
    super(message);
    this.name = 'AccountDeletionError';
    this.httpStatus = httpStatus;
    this.code = code;
  }
}

export interface AccountDeletionStepHandlers {
  revoke_publications_and_tokens: (uid: string) => Promise<string | void>;
  cancel_subscriptions: (uid: string) => Promise<string | void>;
  purge_credentials: (uid: string) => Promise<string | void>;
  purge_stored_media: (uid: string) => Promise<string | void>;
  purge_private_records: (uid: string) => Promise<string | void>;
  delete_auth_identity: (uid: string) => Promise<string | void>;
}

export interface CreateAccountDeletionServiceOptions {
  backend: DistributedAiUsageBackend;
  handlers: AccountDeletionStepHandlers;
  nowFn?: () => number;
  maxRecentAuthAgeSec?: number;
}

export function createAccountDeletionService(options: CreateAccountDeletionServiceOptions) {
  const { backend, handlers } = options;
  const nowFn = options.nowFn || (() => Date.now());
  const maxRecentAuthAgeSec = options.maxRecentAuthAgeSec ?? RECENT_AUTH_MAX_AGE_SECONDS;

  function assertRecentAuthentication(caller: VerifiedFirebaseCaller): void {
    const nowSec = Math.floor(nowFn() / 1000);
    const ageSec = nowSec - caller.authTimeSec;
    if (!Number.isFinite(caller.authTimeSec) || caller.authTimeSec <= 0 || ageSec > maxRecentAuthAgeSec) {
      throw new AccountDeletionError(
        403,
        'RECENT_AUTH_REQUIRED',
        `Recent re-authentication within the last ${Math.floor(maxRecentAuthAgeSec / 60)} minutes is required before deleting an account. Please sign in again and retry.`
      );
    }
  }

  function assertSameAccount(caller: VerifiedFirebaseCaller, targetUid?: string | null): void {
    if (targetUid && targetUid.trim() && targetUid.trim() !== caller.uid) {
      throw new AccountDeletionError(
        403,
        'CROSS_ACCOUNT_FORBIDDEN',
        'You may only initiate or resume deletion for your own authenticated account.'
      );
    }
  }

  function jobDocIdForUser(uid: string): string {
    return `del_${uid}`;
  }

  async function executeRemainingSteps(
    job: AccountDeletionJobRecord
  ): Promise<AccountDeletionJobRecord> {
    let current: AccountDeletionJobRecord = {
      ...job,
      status: 'in_progress',
      updatedAt: new Date(nowFn()).toISOString(),
      steps: job.steps.map((s) => ({ ...s })),
    };

    await backend.runTransaction(async (tx) => {
      await tx.set(ACCOUNT_DELETION_COLLECTION, current.id, current);
    });

    for (let i = 0; i < current.steps.length; i++) {
      const step = current.steps[i];
      if (step.status === 'completed') {
        continue; // Idempotent recovery: never re-run already-completed steps
      }

      step.attempts += 1;
      try {
        const handler = handlers[step.name];
        const summary = await handler(current.uid);
        step.status = 'completed';
        step.completedAt = new Date(nowFn()).toISOString();
        step.lastError = undefined;
        if (typeof summary === 'string' && summary.trim()) {
          step.summary = summary.trim().slice(0, 240);
        }
        current.updatedAt = new Date(nowFn()).toISOString();
        await backend.runTransaction(async (tx) => {
          await tx.set(ACCOUNT_DELETION_COLLECTION, current.id, current);
        });
      } catch (err: any) {
        step.status = 'failed';
        step.lastError = String(err?.message || 'Step failed unexpectedly.').slice(0, 240);
        current.status = 'partial_failure';
        current.updatedAt = new Date(nowFn()).toISOString();
        await backend.runTransaction(async (tx) => {
          await tx.set(ACCOUNT_DELETION_COLLECTION, current.id, current);
        });
        return current;
      }
    }

    current.status = 'completed';
    current.completedAt = new Date(nowFn()).toISOString();
    current.updatedAt = current.completedAt;
    await backend.runTransaction(async (tx) => {
      await tx.set(ACCOUNT_DELETION_COLLECTION, current.id, current);
    });
    return current;
  }

  async function requestDeletion(params: {
    caller: VerifiedFirebaseCaller;
    targetUid?: string | null;
    confirmationPhrase: string;
  }): Promise<AccountDeletionJobRecord> {
    assertSameAccount(params.caller, params.targetUid);
    assertRecentAuthentication(params.caller);

    if (String(params.confirmationPhrase || '').trim() !== ACCOUNT_DELETION_CONFIRMATION_PHRASE) {
      throw new AccountDeletionError(
        400,
        'CONFIRMATION_REQUIRED',
        `Type the exact confirmation phrase "${ACCOUNT_DELETION_CONFIRMATION_PHRASE}" to permanently delete your account.`
      );
    }

    const docId = jobDocIdForUser(params.caller.uid);
    const existing = await backend.runTransaction((tx) =>
      tx.get<AccountDeletionJobRecord>(ACCOUNT_DELETION_COLLECTION, docId)
    );

    if (existing) {
      if (existing.uid !== params.caller.uid) {
        throw new AccountDeletionError(403, 'CROSS_ACCOUNT_FORBIDDEN', 'Deletion job ownership mismatch.');
      }
      if (existing.status === 'completed') {
        return existing;
      }
      // Idempotently resume existing partial job
      return executeRemainingSteps({
        ...existing,
        authTimeSec: params.caller.authTimeSec,
      });
    }

    const nowIso = new Date(nowFn()).toISOString();
    const newJob: AccountDeletionJobRecord = {
      id: docId,
      uid: params.caller.uid,
      status: 'in_progress',
      requestedAt: nowIso,
      updatedAt: nowIso,
      authTimeSec: params.caller.authTimeSec,
      steps: ORDERED_ACCOUNT_DELETION_STEPS.map((name) => ({
        name,
        status: 'pending',
        attempts: 0,
      })),
      retentionExceptions: ACCOUNT_DELETION_RETENTION_EXCEPTIONS,
    };

    return executeRemainingSteps(newJob);
  }

  async function resumeDeletion(params: {
    caller: VerifiedFirebaseCaller;
    jobId?: string | null;
  }): Promise<AccountDeletionJobRecord> {
    assertRecentAuthentication(params.caller);

    const docId = (params.jobId || '').trim() || jobDocIdForUser(params.caller.uid);
    const existing = await backend.runTransaction((tx) =>
      tx.get<AccountDeletionJobRecord>(ACCOUNT_DELETION_COLLECTION, docId)
    );

    if (!existing) {
      throw new AccountDeletionError(
        404,
        'DELETION_JOB_NOT_FOUND',
        'No active or partially completed deletion job was found for this account.'
      );
    }
    if (existing.uid !== params.caller.uid) {
      throw new AccountDeletionError(
        403,
        'CROSS_ACCOUNT_FORBIDDEN',
        'You cannot resume a deletion job belonging to another account.'
      );
    }
    if (existing.status === 'completed') {
      return existing;
    }

    return executeRemainingSteps({
      ...existing,
      authTimeSec: params.caller.authTimeSec,
    });
  }

  async function getDeletionStatus(caller: VerifiedFirebaseCaller): Promise<AccountDeletionJobRecord | null> {
    const docId = jobDocIdForUser(caller.uid);
    const existing = await backend.runTransaction((tx) =>
      tx.get<AccountDeletionJobRecord>(ACCOUNT_DELETION_COLLECTION, docId)
    );
    if (!existing || existing.uid !== caller.uid) return null;
    return existing;
  }

  return {
    requestDeletion,
    resumeDeletion,
    getDeletionStatus,
    getPolicy: () => ({
      confirmationPhrase: ACCOUNT_DELETION_CONFIRMATION_PHRASE,
      recentAuthMaxAgeSeconds: maxRecentAuthAgeSec,
      orderedSteps: [...ORDERED_ACCOUNT_DELETION_STEPS],
      retentionExceptions: [...ACCOUNT_DELETION_RETENTION_EXCEPTIONS],
      policyVersion: '2026-p1-sovereignty',
    }),
  };
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { createPublicationControl, PublicationError } from '../src/services/publicationControl';
import { createSharedMemoryDistributedAiUsageBackend } from '../src/services/distributedAiUsageStore';
import {
  createAccountDeletionService,
  AccountDeletionError,
  ACCOUNT_DELETION_CONFIRMATION_PHRASE,
  ACCOUNT_DELETION_RETENTION_EXCEPTIONS,
} from '../src/services/accountDeletionService';
import type { VerifiedFirebaseCaller } from '../src/services/firestoreV2AuthPoC';

async function seedRecord(
  backend: ReturnType<typeof createSharedMemoryDistributedAiUsageBackend>,
  owner: string,
  family: string,
  id: string,
  changeId: string,
  data: Record<string, unknown>,
  deleted = false
) {
  await backend.runTransaction(async (tx) => {
    await tx.set(`users/${owner}/records/${family}/items`, id, {
      ownerId: owner,
      changeId,
      deleted,
      payload: JSON.stringify({ format: 1, data }),
    });
  });
}

test('P1 Concordance Server Grants — publishes with verified owner grants, blocks unauthorized/unsupported grants, and fails closed on revocation', async () => {
  const backend = createSharedMemoryDistributedAiUsageBackend();
  const control = createPublicationControl(backend);
  const owner = 'alice_conc';

  // Seed an explicitly authorized public specimen in the owner's archive
  await seedRecord(backend, owner, 'specimens', 'sp_limestone_1', 'chg_sp_1', {
    id: 'sp_limestone_1',
    ownerId: owner,
    title: 'Roman Travertine Block',
    version: 1,
    publicationAuthorized: true,
    visibility: 'public',
  });

  // Seed the issue referencing the specimen in concordanceManifest
  const zinePayload = {
    id: 'zine_conc_1',
    userId: owner,
    title: 'Concordance Monograph',
    slug: 'concordance-monograph',
    tone: 'Chic',
    timestamp: Date.now(),
    content: {
      title: 'Concordance Monograph',
      oracular_mirror: 'Granite remembers.',
      expanded_reflection: 'Extended reflection on mineral memory.',
      pages: [{ pageNumber: 1, headline: 'Act I', bodyCopy: 'Stone and silence.' }],
      concordanceManifest: [
        {
          concordanceCode: 'SP / 001',
          referenceId: 'cref_sp_1',
          sourceType: 'specimen',
          sourceId: 'sp_limestone_1',
          sourceVersion: 1,
          chamberLabel: 'Specimens',
          title: 'Roman Travertine Block',
          aliasToken: '@RomanTravertine',
          intent: 'material',
          fidelity: 'interpretive',
          authorizedFields: ['metadata'],
          instrumentsInfluenced: ['acts'],
          attributionState: 'represented_in_output',
          publicationPermission: true,
          snapshotSummary: 'Specimen',
        },
      ],
    },
  };
  await seedRecord(backend, owner, 'issues', 'zine_conc_1', 'chg_z_1', zinePayload);

  // Positive: publishes cleanly without CONCORDANCE_PUBLICATION_UNSUPPORTED!
  const published = await control.publish(owner, {
    zine: { id: 'zine_conc_1' },
    visibility: 'public',
    approvedForPublication: true,
    sourceChangeId: 'chg_z_1',
  });
  assert.equal(published.publication.slug, 'concordance-monograph');

  // Positive: anonymous public read succeeds while grant is intact
  const readOk = await control.read('concordance-monograph');
  assert.ok(readOk);
  assert.equal(readOk.publication.slug, 'concordance-monograph');

  // Negative: revoking/modifying the Concordance specimen causes read() to IMMEDIATELY fail closed (null)!
  await seedRecord(backend, owner, 'specimens', 'sp_limestone_1', 'chg_sp_2_revoked', {
    id: 'sp_limestone_1',
    ownerId: owner,
    title: 'Roman Travertine Block',
    version: 1,
    publicationAuthorized: false,
    visibility: 'private',
  });
  const readAfterRevoke = await control.read('concordance-monograph');
  assert.equal(readAfterRevoke, null);

  // Negative: re-publishing after specimen authorization revoked throws 409 CONCORDANCE_GRANT_REVOKED
  await assert.rejects(
    () =>
      control.publish(owner, {
        zine: { id: 'zine_conc_1' },
        visibility: 'public',
        approvedForPublication: true,
        sourceChangeId: 'chg_z_1',
      }),
    (err: any) => err instanceof PublicationError && err.status === 409 && err.code === 'CONCORDANCE_GRANT_REVOKED'
  );

  // Negative: unsupported Concordance source type (scribe_sample) fails closed with 409 CONCORDANCE_GRANT_UNSUPPORTED
  await seedRecord(backend, owner, 'issues', 'zine_conc_unsupported', 'chg_z_u1', {
    ...zinePayload,
    id: 'zine_conc_unsupported',
    slug: 'unsupported-conc',
    content: {
      ...zinePayload.content,
      concordanceManifest: [
        {
          ...zinePayload.content.concordanceManifest[0],
          sourceType: 'scribe_sample',
          sourceId: 'scribe_private_1',
          publicationPermission: true,
        },
      ],
    },
  });
  await assert.rejects(
    () =>
      control.publish(owner, {
        zine: { id: 'zine_conc_unsupported' },
        visibility: 'public',
        approvedForPublication: true,
        sourceChangeId: 'chg_z_u1',
      }),
    (err: any) => err instanceof PublicationError && err.status === 409 && err.code === 'CONCORDANCE_GRANT_UNSUPPORTED'
  );
});

test('P1 Account Sovereignty — enforces recent auth, confirmation, owner isolation, and idempotent mid-flight recovery', async () => {
  const nowMs = 1_750_000_000_000;
  const nowSec = Math.floor(nowMs / 1000);
  const backend = createSharedMemoryDistributedAiUsageBackend();

  const freshCaller: VerifiedFirebaseCaller = {
    authMode: 'server_id_token_verified',
    uid: 'alice_sov',
    email: 'alice@mimi.you',
    emailVerified: true,
    issuer: 'https://securetoken.google.com/mimiyou',
    audience: 'mimiyou',
    issuedAtSec: nowSec - 60,
    expiresAtSec: nowSec + 3600,
    authTimeSec: nowSec - 60, // 1 min ago (fresh)
    customClaims: { admin: false, role: null },
    rawToken: 'jwt',
  };

  const staleCaller: VerifiedFirebaseCaller = {
    ...freshCaller,
    authTimeSec: nowSec - 600, // 10 min ago (stale > 300s)
  };

  const executionCounts: Record<string, number> = {};
  let failStorageOnce = true;

  const track = (name: string) => async (_uid: string) => {
    executionCounts[name] = (executionCounts[name] || 0) + 1;
    if (name === 'purge_stored_media' && failStorageOnce) {
      failStorageOnce = false;
      throw new Error('Transient Firebase Storage timeout');
    }
    return `${name} completed`;
  };

  const deletionService = createAccountDeletionService({
    backend,
    nowFn: () => nowMs,
    handlers: {
      revoke_publications_and_tokens: track('revoke_publications_and_tokens'),
      cancel_subscriptions: track('cancel_subscriptions'),
      purge_credentials: track('purge_credentials'),
      purge_stored_media: track('purge_stored_media'),
      purge_private_records: track('purge_private_records'),
      delete_auth_identity: track('delete_auth_identity'),
    },
  });

  // Negative 1: Stale authentication (> 5 minutes) MUST fail with 403 RECENT_AUTH_REQUIRED
  await assert.rejects(
    () =>
      deletionService.requestDeletion({
        caller: staleCaller,
        confirmationPhrase: ACCOUNT_DELETION_CONFIRMATION_PHRASE,
      }),
    (err: any) => err instanceof AccountDeletionError && err.httpStatus === 403 && err.code === 'RECENT_AUTH_REQUIRED'
  );

  // Negative 2: Wrong confirmation phrase MUST fail with 400 CONFIRMATION_REQUIRED
  await assert.rejects(
    () =>
      deletionService.requestDeletion({
        caller: freshCaller,
        confirmationPhrase: 'delete please',
      }),
    (err: any) => err instanceof AccountDeletionError && err.httpStatus === 400 && err.code === 'CONFIRMATION_REQUIRED'
  );

  // Negative 3: Cross-account targetUid MUST fail with 403 CROSS_ACCOUNT_FORBIDDEN
  await assert.rejects(
    () =>
      deletionService.requestDeletion({
        caller: freshCaller,
        targetUid: 'bob_victim',
        confirmationPhrase: ACCOUNT_DELETION_CONFIRMATION_PHRASE,
      }),
    (err: any) => err instanceof AccountDeletionError && err.httpStatus === 403 && err.code === 'CROSS_ACCOUNT_FORBIDDEN'
  );

  // Mid-flight failure on step 4 -> persists partial_failure state with steps 1-3 completed
  const partialJob = await deletionService.requestDeletion({
    caller: freshCaller,
    confirmationPhrase: ACCOUNT_DELETION_CONFIRMATION_PHRASE,
  });
  assert.equal(partialJob.status, 'partial_failure');
  assert.equal(partialJob.steps[0].status, 'completed');
  assert.equal(partialJob.steps[1].status, 'completed');
  assert.equal(partialJob.steps[2].status, 'completed');
  assert.equal(partialJob.steps[3].status, 'failed');
  assert.equal(partialJob.steps[4].status, 'pending');
  assert.ok(partialJob.retentionExceptions.length === ACCOUNT_DELETION_RETENTION_EXCEPTIONS.length);

  // Negative 4: Another user CANNOT resume Alice's deletion job
  const bobCaller: VerifiedFirebaseCaller = { ...freshCaller, uid: 'bob_attacker' };
  await assert.rejects(
    () => deletionService.resumeDeletion({ caller: bobCaller, jobId: partialJob.id }),
    (err: any) => err instanceof AccountDeletionError && err.httpStatus === 403 && err.code === 'CROSS_ACCOUNT_FORBIDDEN'
  );

  // Positive: Idempotent resume skips steps 1-3 (execution count stays 1) and finishes steps 4-6!
  const completedJob = await deletionService.resumeDeletion({
    caller: freshCaller,
    jobId: partialJob.id,
  });
  assert.equal(completedJob.status, 'completed');
  assert.ok(completedJob.steps.every((s) => s.status === 'completed'));
  assert.equal(executionCounts.revoke_publications_and_tokens, 1);
  assert.equal(executionCounts.cancel_subscriptions, 1);
  assert.equal(executionCounts.purge_credentials, 1);
  assert.equal(executionCounts.purge_stored_media, 2); // failed once, succeeded on retry
  assert.equal(executionCounts.purge_private_records, 1);
  assert.equal(executionCounts.delete_auth_identity, 1);
});

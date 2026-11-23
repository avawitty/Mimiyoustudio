import test from 'node:test';
import assert from 'node:assert/strict';
import {
  safeStorageSet,
  getLastStorageFailure,
  clearLastStorageFailure,
  isQuotaExceededError,
  getLocalPocket,
  savePocketItemLocally,
  updateLocalPocketItem,
  getLocalZines,
  saveZineLocally,
  forkLocalZineIssue,
  getLocalZineRevisions,
  saveLocalZineRevisionWithResult,
  saveLocalZineRevisionCheckpoint,
  getLocalWardrobeItems,
  saveWardrobeItemsLocally,
  getLocalWardrobeCapsules,
  saveWardrobeCapsulesLocally,
} from './localArchive';
import { SEED_ZINES } from '../utils/zineLogic';
import { PocketItem, ZineMetadata, ZineRevision } from '../types';

interface MockStorageOptions {
  maxTotalBytes?: number;
  failOnKeys?: Set<string>;
  throwGenericError?: boolean;
  corruptBeforeThrow?: boolean;
}

function createQuotaAwareStorage(options: MockStorageOptions = {}) {
  const store = new Map<string, string>();
  const encoder = new TextEncoder();

  const totalBytes = () => {
    let sum = 0;
    for (const [k, v] of store.entries()) {
      sum += encoder.encode(k).byteLength + encoder.encode(v).byteLength;
    }
    return sum;
  };

  const storage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      if (options.corruptBeforeThrow && options.failOnKeys?.has(key)) {
        store.set(key, '__CORRUPTED_PARTIAL_WRITE__');
      }
      if (options.failOnKeys?.has(key)) {
        if (options.throwGenericError) {
          throw new Error('Disk I/O write error');
        }
        const err = new DOMException(
          `Failed to execute 'setItem' on 'Storage': Setting the value of '${key}' exceeded the quota.`,
          'QuotaExceededError'
        );
        throw err;
      }

      if (typeof options.maxTotalBytes === 'number') {
        const currentWithoutKey = (() => {
          let sum = 0;
          for (const [k, v] of store.entries()) {
            if (k === key) continue;
            sum += encoder.encode(k).byteLength + encoder.encode(v).byteLength;
          }
          return sum;
        })();
        const nextTotal =
          currentWithoutKey +
          encoder.encode(key).byteLength +
          encoder.encode(value).byteLength;
        if (nextTotal > options.maxTotalBytes) {
          const err = new DOMException(
            `Setting the value of '${key}' exceeded the quota (${nextTotal} > ${options.maxTotalBytes}).`,
            'QuotaExceededError'
          );
          throw err;
        }
      }

      store.set(key, String(value));
    },
  };

  return { storage, store, totalBytes };
}

function withMockStorage<T>(
  storage: Storage | undefined,
  fn: () => T
): T {
  const originalDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    value: storage,
    configurable: true,
    writable: true,
  });
  try {
    clearLastStorageFailure();
    return fn();
  } finally {
    if (originalDescriptor) {
      Object.defineProperty(globalThis, 'localStorage', originalDescriptor);
    } else {
      delete (globalThis as any).localStorage;
    }
  }
}

function buildSamplePocketItems(uid: string, count: number): PocketItem[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `pocket_item_${idx + 1}`,
    userId: uid,
    type: 'zine_card',
    savedAt: 1_700_000_000_000 + idx * 1000,
    content: {
      zineTitle: `Preserved Specimen #${idx + 1}`,
      prompt: `Detailed curatorial note ${idx + 1}`,
    },
  }));
}

test('Commit 1A: QuotaExceededError never deletes or prunes unscoped or scoped Pocket items', () => {
  const failKeys = new Set<string>(['mimi_unrelated_large_write']);
  const { storage, store } = createQuotaAwareStorage({ failOnKeys: failKeys });

  withMockStorage(storage, () => {
    const unscopedPocket = buildSamplePocketItems('ghost_user', 12);
    const scopedPocket = buildSamplePocketItems('user_alpha', 10);
    store.set('mimi_local_pocket_v3', JSON.stringify(unscopedPocket));
    store.set('mimi_local_pocket_v3_user_alpha', JSON.stringify(scopedPocket));

    const result = safeStorageSet('mimi_unrelated_large_write', 'X'.repeat(50_000));

    assert.equal(result.ok, false);
    assert.equal(result.key, 'mimi_unrelated_large_write');
    assert.equal(result.error?.reason, 'quota_exceeded');
    assert.equal(result.error?.name, 'QuotaExceededError');

    // Verify 100% of Pocket items remain untouched in both unscoped and scoped keys
    const afterUnscoped = JSON.parse(store.get('mimi_local_pocket_v3')!);
    const afterScoped = JSON.parse(store.get('mimi_local_pocket_v3_user_alpha')!);
    assert.equal(afterUnscoped.length, 12);
    assert.equal(afterScoped.length, 10);
    assert.deepEqual(afterUnscoped, unscopedPocket);
    assert.deepEqual(afterScoped, scopedPocket);

    const lastFailure = getLastStorageFailure();
    assert.ok(lastFailure);
    assert.equal(lastFailure?.key, 'mimi_unrelated_large_write');
    assert.equal(lastFailure?.error?.reason, 'quota_exceeded');
  });
});

test('Commit 1A: Failed writes retain previous stored value and return explicit storage failure', () => {
  const failKeys = new Set<string>();
  const { storage, store } = createQuotaAwareStorage({
    failOnKeys: failKeys,
    throwGenericError: true,
    corruptBeforeThrow: true,
  });

  withMockStorage(storage, () => {
    // Seed valid initial data
    const initialWrite = safeStorageSet('mimi_test_record', JSON.stringify({ version: 1, body: 'Intact editorial copy' }));
    assert.equal(initialWrite.ok, true);

    // Trigger failure on subsequent overwrite (including simulated faulty engine corruption before throw)
    let throwOnce = true;
    const origSetItem = storage.setItem.bind(storage);
    storage.setItem = (k: string, v: string) => {
      if (k === 'mimi_test_record' && throwOnce) {
        throwOnce = false;
        store.set(k, '__PARTIAL__');
        throw new Error('Simulated write interruption');
      }
      return origSetItem(k, v);
    };

    const failedOverwrite = safeStorageSet(
      'mimi_test_record',
      JSON.stringify({ version: 2, body: 'Oversized update' })
    );

    assert.equal(failedOverwrite.ok, false);
    assert.equal(failedOverwrite.previousRetained, true);
    assert.equal(failedOverwrite.error?.reason, 'write_failed');
    assert.deepEqual(JSON.parse(storage.getItem('mimi_test_record')!), {
      version: 1,
      body: 'Intact editorial copy',
    });
  });
});

test('Commit 1A: Unavailable localStorage returns explicit storage_unavailable failure without throwing', () => {
  withMockStorage(undefined, () => {
    const res = safeStorageSet('mimi_any_key', '{"hello":"world"}');
    assert.equal(res.ok, false);
    assert.equal(res.previousRetained, false);
    assert.equal(res.error?.reason, 'storage_unavailable');
  });
});

test('Commit 1A: Quota error across Zine, Revision, Pocket, and Wardrobe writes retains previous records without pruning', () => {
  const uid = 'curator_01';
  // Give enough space for initial records (including default SVG Wardrobe items), then cap before 450 KB writes
  const { storage } = createQuotaAwareStorage({ maxTotalBytes: 350_000 });

  withMockStorage(storage, () => {
    // 1. Seed 8 Pocket items
    for (const item of buildSamplePocketItems(uid, 8)) {
      const r = savePocketItemLocally(item, uid);
      assert.equal(r.ok, true);
    }
    const pocketBefore = getLocalPocket(uid);
    assert.ok(pocketBefore.length >= 8);

    // 2. Seed a valid Zine and 1 Revision
    const baseZine: ZineMetadata = {
      ...SEED_ZINES[0],
      id: 'zine_preserved_01',
      userId: uid,
      title: 'Original Preserved Issue',
    };
    assert.equal(saveZineLocally(baseZine, uid).ok, true);
    const cp1 = saveLocalZineRevisionCheckpoint(
      baseZine.id,
      'Initial Checkpoint',
      baseZine.content,
      'composing',
      uid
    );
    assert.equal(cp1.writeResult.ok, true);
    assert.equal(cp1.revisions.length, 1);

    // 3. Seed Wardrobe items & capsules
    const initialWardrobe = getLocalWardrobeItems();
    assert.equal(saveWardrobeItemsLocally(initialWardrobe).ok, true);
    const initialCapsules = getLocalWardrobeCapsules();
    assert.equal(saveWardrobeCapsulesLocally(initialCapsules).ok, true);

    // 4. Attempt oversized Zine write that exceeds 350 KB quota
    const hugeZine: ZineMetadata = {
      ...baseZine,
      title: 'Oversized Replacement Issue',
      content: {
        ...baseZine.content,
        expanded_reflection: 'A'.repeat(450_000),
      },
    };
    const failedZineRes = saveZineLocally(hugeZine, uid);
    assert.equal(failedZineRes.ok, false);
    assert.equal(failedZineRes.error?.reason, 'quota_exceeded');
    assert.equal(failedZineRes.previousRetained, true);

    // Previous Zine AND all Pocket items must be 100% intact!
    const zinesAfterFailure = getLocalZines(uid);
    const preservedZine = zinesAfterFailure.find((z) => z.id === 'zine_preserved_01');
    assert.ok(preservedZine);
    assert.equal(preservedZine?.title, 'Original Preserved Issue');
    assert.equal(getLocalPocket(uid).length, pocketBefore.length);

    // 5. Attempt oversized Revision checkpoint that exceeds quota
    const failedCp = saveLocalZineRevisionCheckpoint(
      baseZine.id,
      'Oversized Checkpoint',
      hugeZine.content,
      'composing',
      uid
    );
    assert.equal(failedCp.writeResult.ok, false);
    assert.equal(failedCp.updatedZine, null);
    assert.equal(getLocalZineRevisions(baseZine.id, uid).length, 1);
    assert.equal(getLocalZineRevisions(baseZine.id, uid)[0].checkpointName, 'Initial Checkpoint');

    // 6. Attempt oversized Pocket update & Wardrobe write
    const pocketAfterFailedPatch = updateLocalPocketItem(uid, 'pocket_item_1', {
      content: { zineTitle: 'Huge', prompt: 'B'.repeat(450_000) },
    });
    assert.equal(
      pocketAfterFailedPatch.find((i) => i.id === 'pocket_item_1')?.content.zineTitle,
      'Preserved Specimen #1'
    );

    const failedWardrobeRes = saveWardrobeItemsLocally([
      ...initialWardrobe,
      {
        ...initialWardrobe[0],
        id: 'garment_huge',
        assetDataUrl: 'data:image/png;base64,' + 'C'.repeat(450_000),
      },
    ]);
    assert.equal(failedWardrobeRes.ok, false);
    assert.equal(failedWardrobeRes.previousRetained, true);
    assert.equal(getLocalWardrobeItems().length, initialWardrobe.length);
  });
});

test('Commit 1A: Saving >30 Zines or >25 Revisions never silently truncates older user records', () => {
  const uid = 'prolific_author';
  const { storage } = createQuotaAwareStorage({ maxTotalBytes: 10_000_000 });

  withMockStorage(storage, () => {
    // Save 35 distinct zines (previously truncated at .slice(0, 30))
    for (let i = 1; i <= 35; i++) {
      const zine: ZineMetadata = {
        ...SEED_ZINES[0],
        id: `zine_issue_${i}`,
        userId: uid,
        title: `Archive Issue Number ${i}`,
      };
      const res = saveZineLocally(zine, uid);
      assert.equal(res.ok, true);
    }
    const storedZines = getLocalZines(uid);
    const authoredIds = new Set(storedZines.map((z) => z.id));
    for (let i = 1; i <= 35; i++) {
      assert.equal(authoredIds.has(`zine_issue_${i}`), true, `Missing zine_issue_${i}`);
    }

    // Forking a companion issue also preserves all existing issues
    const forked = forkLocalZineIssue('zine_issue_1', uid);
    assert.ok(forked);
    assert.equal(getLocalZines(uid).some((z) => z.id === 'zine_issue_1'), true);

    // Save 30 revisions for zine_issue_1 (previously truncated at .slice(0, 25))
    for (let r = 1; r <= 30; r++) {
      const rev: ZineRevision = {
        id: `rev_custom_${r}`,
        ownerId: uid,
        createdAt: 1_700_000_000_000 + r,
        updatedAt: 1_700_000_000_000 + r,
        schemaVersion: 1,
        source: 'user_stated',
        approvalState: 'approved',
        visibility: 'private',
        projectId: 'zine_issue_1',
        revisionNumber: r,
        checkpointName: `Checkpoint ${r}`,
        summaryNote: `Saved ${r}`,
        lifecycleState: 'composing',
        contentSnapshot: SEED_ZINES[0].content,
      };
      const { writeResult } = saveLocalZineRevisionWithResult('zine_issue_1', rev, uid);
      assert.equal(writeResult.ok, true);
    }
    const storedRevs = getLocalZineRevisions('zine_issue_1', uid);
    assert.equal(storedRevs.length, 30);
    assert.equal(storedRevs.some((r) => r.id === 'rev_custom_1'), true);
  });
});

test('Commit 1A: isQuotaExceededError recognizes standard and legacy browser quota exceptions', () => {
  assert.equal(
    isQuotaExceededError(new DOMException('Quota exceeded', 'QuotaExceededError')),
    true
  );
  assert.equal(
    isQuotaExceededError({ name: 'NS_ERROR_DOM_QUOTA_REACHED', code: 1014 }),
    true
  );
  assert.equal(isQuotaExceededError({ code: 22, message: 'Storage full' }), true);
  assert.equal(isQuotaExceededError(new Error('Network offline')), false);
});

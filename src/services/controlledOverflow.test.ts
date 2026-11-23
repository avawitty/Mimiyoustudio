import test from 'node:test';
import assert from 'node:assert/strict';
import { ZineMetadata, ZineRevision } from '../types';
import {
  IDB_VAULT_DB_NAME,
  IDB_VAULT_STORES,
  exportArchiveBundle,
  restoreArchiveBundle,
} from './idbVault';
import {
  saveZineWithControlledOverflow,
  saveRevisionWithControlledOverflow,
  saveCheckpointWithControlledOverflow,
  hydrateOverflowVaultIntoCache,
  runResumableOverflowMigration,
  rollbackOverflowPointersToInline,
  clearVerifiedOverflowMemoryCache,
  hasOverflowPointer,
  isColdBootZineStub,
  isColdBootRevisionStub,
} from './controlledOverflow';
import {
  getLocalZines,
  saveZineLocally,
  forkLocalZineIssue,
  getLocalZineRevisions,
  saveLocalZineRevisionWithResult,
  saveLocalZineRevisionCheckpoint,
} from './localArchive';

function createMemoryStorage(maxBytes?: number) {
  const map = new Map<string, string>();
  const enc = new TextEncoder();
  const storage: Storage = {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(k: string) {
      return map.has(k) ? map.get(k)! : null;
    },
    key(i: number) {
      return Array.from(map.keys())[i] ?? null;
    },
    removeItem(k: string) {
      map.delete(k);
    },
    setItem(k: string, v: string) {
      if (typeof maxBytes === 'number') {
        let total = enc.encode(k).byteLength + enc.encode(v).byteLength;
        for (const [ek, ev] of map.entries()) {
          if (ek === k) continue;
          total += enc.encode(ek).byteLength + enc.encode(ev).byteLength;
        }
        if (total > maxBytes) {
          throw new DOMException('Quota exceeded', 'QuotaExceededError');
        }
      }
      map.set(k, String(v));
    },
  };
  return { storage, map };
}

interface MockDbRecord {
  version: number;
  stores: Map<string, { keyPath: string; records: Map<IDBValidKey, any> }>;
}

function createMockIndexedDB(
  options: {
    maxBytes?: number;
    failOpenReason?: 'security' | 'blocked';
  } = {}
) {
  const databases = new Map<string, MockDbRecord>();
  const enc = new TextEncoder();

  const totalDbBytes = () => {
    let bytes = 0;
    for (const db of databases.values()) {
      for (const st of db.stores.values()) {
        for (const v of st.records.values()) {
          bytes += enc.encode(JSON.stringify(v)).byteLength;
        }
      }
    }
    return bytes;
  };

  const factory: any = {
    async databases() {
      return Array.from(databases.entries()).map(([name, db]) => ({
        name,
        version: db.version,
      }));
    },
    deleteDatabase(name: string) {
      databases.delete(name);
      const req: any = { result: undefined, onsuccess: null, onerror: null };
      queueMicrotask(() => req.onsuccess?.({ target: req }));
      return req;
    },
    open(name: string, requestedVersion?: number) {
      const req: any = {
        result: null,
        error: null,
        transaction: null,
        onupgradeneeded: null,
        onsuccess: null,
        onerror: null,
        onblocked: null,
      };

      queueMicrotask(() => {
        if (options.failOpenReason === 'security') {
          req.error = new DOMException('IndexedDB disabled', 'SecurityError');
          req.onerror?.({ target: req });
          return;
        }
        if (options.failOpenReason === 'blocked') {
          req.onblocked?.({ target: req });
          return;
        }

        const existed = databases.has(name);
        let dbRec = databases.get(name);
        const targetVer = requestedVersion ?? (dbRec ? dbRec.version : 1);
        const needsUpgrade =
          !existed || (requestedVersion !== undefined && targetVer > dbRec!.version);

        if (!dbRec) {
          dbRec = { version: targetVer, stores: new Map() };
          databases.set(name, dbRec);
        } else if (needsUpgrade) {
          dbRec.version = targetVer;
        }

        let upgradeAborted = false;

        const makeDbHandle = (): any => ({
          name,
          version: dbRec!.version,
          objectStoreNames: {
            get length() {
              return dbRec!.stores.size;
            },
            contains(sName: string) {
              return dbRec!.stores.has(sName);
            },
            item(idx: number) {
              return Array.from(dbRec!.stores.keys())[idx] ?? null;
            },
            [Symbol.iterator]() {
              return dbRec!.stores.keys();
            },
          },
          createObjectStore(sName: string, opts?: { keyPath?: string }) {
            const meta = {
              keyPath: opts?.keyPath || 'id',
              records: new Map<IDBValidKey, any>(),
            };
            dbRec!.stores.set(sName, meta);
            return {
              createIndex() {
                return {};
              },
            };
          },
          close() {},
          transaction(storeName: string, _mode: 'readonly' | 'readwrite') {
            const meta = dbRec!.stores.get(storeName);
            if (!meta) {
              throw new DOMException(`NotFoundError: ${storeName}`, 'NotFoundError');
            }
            const tx: any = {
              error: null,
              oncomplete: null,
              onerror: null,
              onabort: null,
              abort() {
                tx.error = new DOMException('Aborted', 'AbortError');
                queueMicrotask(() => tx.onabort?.());
              },
              objectStore() {
                return {
                  getAll() {
                    const r: any = { result: null, error: null, onsuccess: null, onerror: null };
                    queueMicrotask(() => {
                      r.result = Array.from(meta.records.values()).map((x) =>
                        structuredClone(x)
                      );
                      r.onsuccess?.({ target: r });
                      tx.oncomplete?.();
                    });
                    return r;
                  },
                  get(key: IDBValidKey) {
                    const r: any = {
                      result: undefined,
                      error: null,
                      onsuccess: null,
                      onerror: null,
                    };
                    queueMicrotask(() => {
                      r.result = meta.records.has(key)
                        ? structuredClone(meta.records.get(key))
                        : undefined;
                      r.onsuccess?.({ target: r });
                      tx.oncomplete?.();
                    });
                    return r;
                  },
                  put(value: any) {
                    const r: any = {
                      result: undefined,
                      error: null,
                      onsuccess: null,
                      onerror: null,
                    };
                    queueMicrotask(() => {
                      const addBytes = enc.encode(JSON.stringify(value)).byteLength;
                      if (
                        typeof options.maxBytes === 'number' &&
                        totalDbBytes() + addBytes > options.maxBytes
                      ) {
                        const qErr = new DOMException(
                          'IDB Quota Exceeded',
                          'QuotaExceededError'
                        );
                        r.error = qErr;
                        tx.error = qErr;
                        r.onerror?.({ target: r });
                        tx.onerror?.({ target: tx });
                        return;
                      }
                      const k = value[meta.keyPath];
                      meta.records.set(k, structuredClone(value));
                      r.result = k;
                      r.onsuccess?.({ target: r });
                      tx.oncomplete?.();
                    });
                    return r;
                  },
                  delete(key: IDBValidKey) {
                    const r: any = {
                      result: undefined,
                      error: null,
                      onsuccess: null,
                      onerror: null,
                    };
                    queueMicrotask(() => {
                      meta.records.delete(key);
                      r.onsuccess?.({ target: r });
                      tx.oncomplete?.();
                    });
                    return r;
                  },
                };
              },
            };
            return tx;
          },
        });

        const handle = makeDbHandle();
        req.result = handle;
        if (needsUpgrade && req.onupgradeneeded) {
          req.transaction = {
            abort() {
              upgradeAborted = true;
              if (!existed) databases.delete(name);
            },
          };
          req.onupgradeneeded({ target: req });
        }
        if (upgradeAborted) {
          req.error = new DOMException('Upgrade aborted', 'AbortError');
          req.onerror?.({ target: req });
          return;
        }
        req.onsuccess?.({ target: req });
      });

      return req;
    },
  };

  return { factory, databases };
}

function withGlobals<T>(
  storage: Storage,
  idbFactory: IDBFactory | null,
  fn: () => Promise<T>
): Promise<T> {
  const prevLs = (globalThis as any).localStorage;
  const prevIdb = (globalThis as any).indexedDB;
  (globalThis as any).localStorage = storage;
  (globalThis as any).indexedDB = idbFactory;
  return fn().finally(() => {
    (globalThis as any).localStorage = prevLs;
    (globalThis as any).indexedDB = prevIdb;
  });
}

function makeSampleZine(id: string, title: string, extraBodyBytes = 0, uid = 'u_overflow'): ZineMetadata {
  const largeEssay =
    extraBodyBytes > 0
      ? `Editorial monograph corpus [${id}]. ` + 'Aesthetic provenance sentence. '.repeat(Math.ceil(extraBodyBytes / 31))
      : 'Compact study on limestone silence and tactile restraint.';

  return {
    id,
    userId: uid,
    userHandle: 'curator_01',
    title,
    tone: 'Chic',
    timestamp: 1730000000000,
    likes: 0,
    coverImageUrl: null,
    lifecycleState: 'composing',
    revisionNumber: 1,
    isPublic: false,
    content: {
      title,
      seedPrompt: `Compose monograph ${id}`,
      archetype_identity: 'The Archivist',
      oracular_mirror: 'Quiet architecture outlasts noise.',
      expanded_reflection: largeEssay,
      structuralConclusion: 'Form holds memory intact.',
      tombstone: {
        title,
        temporal_range: '2026',
        materials: 'Archival Limestone & Digital Folio',
        source: 'Studio Composition',
        accession_note: `ACC-${id}`,
      },
      voiceoverScript: 'Quiet architecture outlasts noise.',
      ambientDirection: 'Warm room tone with distant cello harmonic.',
      analysis: {
        visualPalette: ['#F7F4EE', '#1C1917', '#109E6C'],
        colorTheory: 'Warm Limestone & Emerald',
        emotionalPalette: ['poise', 'restraint'],
        recurringThemes: ['provenance', 'permanence'],
        centralMetaphor: 'limestone monolith',
        vibeIndex: ['Chic', 'Academic'],
      },
      pages: [
        {
          pageNumber: 1,
          layoutType: 'editorial-spread',
          headline: 'Act One Study',
          bodyCopy: largeEssay,
          imagePrompt: 'Limestone monolith at dusk',
        },
      ],
    },
  };
}

function makeSampleRevision(
  id: string,
  projectId: string,
  revNumber: number,
  checkpointName: string,
  extraBodyBytes = 0,
  uid = 'u_overflow'
): ZineRevision {
  const z = makeSampleZine(projectId, 'Monograph Study', extraBodyBytes, uid);
  return {
    id,
    ownerId: uid,
    createdAt: 1730000000000 + revNumber * 1000,
    updatedAt: 1730000000000 + revNumber * 1000,
    schemaVersion: 1,
    source: 'user_stated',
    approvalState: 'approved',
    visibility: 'private',
    projectId,
    revisionNumber: revNumber,
    checkpointName,
    summaryNote: `Saved checkpoint ${checkpointName}`,
    lifecycleState: 'composing',
    contentSnapshot: z.content,
  };
}

test('Commit 1C.1: compact payloads stay inline and startup hydration never auto-migrates or creates empty DB', async () => {
  clearVerifiedOverflowMemoryCache();
  const { storage } = createMemoryStorage();
  const { factory, databases } = createMockIndexedDB();

  await withGlobals(storage, factory, async () => {
    const uid = 'u_compact';
    const compactZine = makeSampleZine('zine_compact_1', 'Compact Monograph', 0, uid);
    const saveRes = await saveZineWithControlledOverflow(compactZine, uid);
    assert.equal(saveRes.ok, true);
    assert.equal(saveRes.storageLocation, 'localStorage_inline');

    const compactRev = makeSampleRevision('rev_compact_1', compactZine.id, 1, 'Compact Rev', 0, uid);
    const revRes = await saveRevisionWithControlledOverflow(compactZine.id, compactRev, uid);
    assert.equal(revRes.ok, true);
    assert.equal(revRes.storageLocation, 'localStorage_inline');

    // Vault DB was never created for inline records
    assert.equal(databases.has(IDB_VAULT_DB_NAME), false);

    // Cold-boot hydration does not create DB and does not touch localStorage
    const beforeRaw = storage.getItem(`mimi_local_zines_v3_${uid}`);
    const hydrated = await hydrateOverflowVaultIntoCache();
    assert.deepEqual(hydrated, { hydratedZines: 0, hydratedRevisions: 0 });
    assert.equal(databases.has(IDB_VAULT_DB_NAME), false);
    assert.equal(storage.getItem(`mimi_local_zines_v3_${uid}`), beforeRaw);
  });
});

test('Commit 1C.2: large Zine & Revision payloads overflow to verified IndexedDB while synchronous readers stay 100% compatible', async () => {
  clearVerifiedOverflowMemoryCache();
  // Cap localStorage to 60 KB so 160 KB Zines & 90 KB Revisions would never fit inline!
  const { storage } = createMemoryStorage(60_000);
  const { factory, databases } = createMockIndexedDB();

  await withGlobals(storage, factory, async () => {
    const uid = 'u_large';
    const largeZine = makeSampleZine('zine_big_01', 'Monumental Folio', 85_000, uid);
    const fullReflectionLength = largeZine.content.expanded_reflection.length;
    assert.equal(fullReflectionLength > 80_000, true);

    const zineSave = await saveZineWithControlledOverflow(largeZine, uid);
    assert.equal(zineSave.ok, true);
    assert.equal(zineSave.storageLocation, 'indexedDB_verified_overflow');

    // Raw localStorage holds a compact verified pointer stub (< 2.5 KB), NOT the 170 KB payload
    const rawZinesStr = storage.getItem(`mimi_local_zines_v3_${uid}`)!;
    assert.equal(rawZinesStr.length < 3000, true);
    const rawParsed = JSON.parse(rawZinesStr);
    assert.equal(hasOverflowPointer(rawParsed[0]), true);

    // Synchronous getLocalZines immediately returns full 170 KB payload from verified cache
    const syncReadImmediate = getLocalZines(uid);
    assert.equal(syncReadImmediate[0].id, 'zine_big_01');
    assert.equal(syncReadImmediate[0].content.expanded_reflection.length, fullReflectionLength);
    assert.equal(hasOverflowPointer(syncReadImmediate[0]), false);

    // Save large Revision via controlled overflow
    const largeRev = makeSampleRevision('rev_big_01', 'zine_big_01', 2, 'Expanded Essay Pass', 50_000, uid);
    const fullRevLength = largeRev.contentSnapshot.expanded_reflection.length;
    const revSave = await saveRevisionWithControlledOverflow('zine_big_01', largeRev, uid);
    assert.equal(revSave.ok, true);
    assert.equal(revSave.storageLocation, 'indexedDB_verified_overflow');

    // Simulate cold browser restart: clear memory cache!
    clearVerifiedOverflowMemoryCache();

    // Even BEFORE async hydration completes, synchronous readers never crash and return valid header stubs
    const coldStubZines = getLocalZines(uid);
    assert.equal(coldStubZines[0].id, 'zine_big_01');
    assert.equal(coldStubZines[0].title, 'Monumental Folio');
    const coldStubRevs = getLocalZineRevisions('zine_big_01', uid);
    assert.equal(coldStubRevs[0].id, 'rev_big_01');
    assert.equal(coldStubRevs[0].checkpointName, 'Expanded Essay Pass');

    // Hydrate cache (as App.tsx mount effect does) -> synchronous readers return 100% lossless full payloads
    const hydration = await hydrateOverflowVaultIntoCache();
    assert.equal(hydration.hydratedZines, 1);
    assert.equal(hydration.hydratedRevisions, 1);

    const warmZines = getLocalZines(uid);
    assert.equal(warmZines[0].content.expanded_reflection.length, fullReflectionLength);
    const warmRevs = getLocalZineRevisions('zine_big_01', uid);
    assert.equal(warmRevs[0].contentSnapshot.expanded_reflection.length, fullRevLength);

    // Saving a subsequent compact zine synchronously keeps the sibling overflow pointer compact in localStorage!
    const siblingCompact = makeSampleZine('zine_sibling_compact', 'Pocket Note', 0, uid);
    const syncSiblingWrite = saveZineLocally(siblingCompact, uid);
    assert.equal(syncSiblingWrite.ok, true);
    const rawAfterSibling = JSON.parse(storage.getItem(`mimi_local_zines_v3_${uid}`)!);
    const bigRawEntry = rawAfterSibling.find((z: any) => z.id === 'zine_big_01');
    assert.equal(hasOverflowPointer(bigRawEntry), true);

    // Saving a subsequent compact revision synchronously also preserves sibling revision pointer stub!
    const siblingRev = makeSampleRevision('rev_sibling_compact', 'zine_big_01', 3, 'Quick Typo Fix', 0, uid);
    const syncRevWrite = saveLocalZineRevisionWithResult('zine_big_01', siblingRev, uid);
    assert.equal(syncRevWrite.writeResult.ok, true);
    assert.equal(syncRevWrite.revisions.length, 2);
    assert.equal(
      syncRevWrite.revisions.find((r) => r.id === 'rev_big_01')!.contentSnapshot.expanded_reflection.length,
      fullRevLength
    );

    // Also verify saveCheckpointWithControlledOverflow under tight localStorage quota
    const cpOverflow = await saveCheckpointWithControlledOverflow(
      'zine_big_01',
      'Massive Checkpoint Pass',
      largeZine.content,
      'reviewing',
      uid
    );
    assert.equal(cpOverflow.ok, true);
    assert.equal(cpOverflow.revisionStorageLocation, 'indexedDB_verified_overflow');
    assert.equal(cpOverflow.zineStorageLocation, 'indexedDB_verified_overflow');
    assert.equal(databases.get(IDB_VAULT_DB_NAME)!.stores.get(IDB_VAULT_STORES.REVISIONS_V2_LOCAL)!.records.size >= 2, true);
  });
});

test('Commit 1C.3: never replaces a valid localStorage record with an unverified IndexedDB pointer', async () => {
  clearVerifiedOverflowMemoryCache();
  const { storage } = createMemoryStorage();
  const uid = 'u_guard';

  // Seed valid inline Zine and Revision in localStorage
  const validZine = makeSampleZine('zine_precious', 'Precious Original Issue', 2_000, uid);
  const validRev = makeSampleRevision('rev_precious', 'zine_precious', 1, 'Precious Original Checkpoint', 2_000, uid);

  await withGlobals(storage, null, async () => {
    assert.equal(saveZineLocally(validZine, uid).ok, true);
    assert.equal(saveLocalZineRevisionWithResult('zine_precious', validRev, uid).writeResult.ok, true);
  });

  const originalZineRaw = storage.getItem(`mimi_local_zines_v3_${uid}`)!;
  const originalRevRaw = storage.getItem(`mimi_local_revisions_v3_${uid}_zine_precious`)!;

  const updatedHugeZine = makeSampleZine('zine_precious', 'Updated Huge Issue', 90_000, uid);
  const updatedHugeRev = makeSampleRevision('rev_precious', 'zine_precious', 2, 'Updated Huge Rev', 50_000, uid);

  // Case A: IndexedDB completely unavailable (with forceOverflow)
  const noIdbZineRes = await saveZineWithControlledOverflow(updatedHugeZine, uid, {
    localStorageRef: storage,
    indexedDBRef: null,
    forceOverflow: true,
  });
  assert.equal(noIdbZineRes.ok, false);
  assert.equal(noIdbZineRes.previousRetained, true);
  assert.equal(storage.getItem(`mimi_local_zines_v3_${uid}`), originalZineRaw);

  // Case B: IndexedDB open blocked / SecurityError
  const blockedIdb = createMockIndexedDB({ failOpenReason: 'security' });
  const secZineRes = await saveZineWithControlledOverflow(updatedHugeZine, uid, {
    localStorageRef: storage,
    indexedDBRef: blockedIdb.factory,
    forceOverflow: true,
  });
  assert.equal(secZineRes.ok, false);
  assert.equal(secZineRes.previousRetained, true);
  assert.equal(storage.getItem(`mimi_local_zines_v3_${uid}`), originalZineRaw);

  // Case C: IndexedDB throws QuotaExceededError during payload write
  const tinyIdb = createMockIndexedDB({ maxBytes: 1_024 });
  const quotaZineRes = await saveZineWithControlledOverflow(updatedHugeZine, uid, {
    localStorageRef: storage,
    indexedDBRef: tinyIdb.factory,
    forceOverflow: true,
  });
  assert.equal(quotaZineRes.ok, false);
  assert.equal(quotaZineRes.error?.reason, 'quota_exceeded');
  assert.equal(quotaZineRes.previousRetained, true);
  assert.equal(storage.getItem(`mimi_local_zines_v3_${uid}`), originalZineRaw);

  // Case D: IndexedDB write succeeds, BUT post-write retrieval SHA-256 verification fails!
  const workingIdb = createMockIndexedDB();
  const corruptZineRes = await saveZineWithControlledOverflow(updatedHugeZine, uid, {
    localStorageRef: storage,
    indexedDBRef: workingIdb.factory,
    forceOverflow: true,
    corruptIdbReadBackTestHook: true,
  });
  assert.equal(corruptZineRes.ok, false);
  assert.equal(corruptZineRes.error?.reason, 'integrity_mismatch');
  assert.equal(corruptZineRes.previousRetained, true);
  // Original valid localStorage record MUST still be byte-for-byte untouched (no pointer written!)
  assert.equal(storage.getItem(`mimi_local_zines_v3_${uid}`), originalZineRaw);
  assert.equal(hasOverflowPointer(JSON.parse(storage.getItem(`mimi_local_zines_v3_${uid}`)!)[0]), false);

  const corruptRevRes = await saveRevisionWithControlledOverflow('zine_precious', updatedHugeRev, uid, {
    localStorageRef: storage,
    indexedDBRef: workingIdb.factory,
    forceOverflow: true,
    corruptIdbReadBackTestHook: true,
  });
  assert.equal(corruptRevRes.ok, false);
  assert.equal(corruptRevRes.error?.reason, 'integrity_mismatch');
  assert.equal(corruptRevRes.previousRetained, true);
  assert.equal(storage.getItem(`mimi_local_revisions_v3_${uid}_zine_precious`), originalRevRaw);
});

test('Commit 1C.4: interrupted overflow migrations resume cleanly without duplication or data loss', async () => {
  clearVerifiedOverflowMemoryCache();
  const { storage } = createMemoryStorage();
  const { factory, databases } = createMockIndexedDB();
  const uid = 'u_migrate';

  const zBig1 = makeSampleZine('z_big_1', 'Folio One', 80_000, uid);
  const zBig2 = makeSampleZine('z_big_2', 'Folio Two', 82_000, uid);
  const zBig3 = makeSampleZine('z_big_3', 'Folio Three', 84_000, uid);
  const zCompact = makeSampleZine('z_compact_keep', 'Compact Folio', 0, uid);

  const rBig1 = makeSampleRevision('r_big_1', 'z_big_1', 1, 'Checkpoint One', 45_000, uid);
  const rBig2 = makeSampleRevision('r_big_2', 'z_big_1', 2, 'Checkpoint Two', 48_000, uid);
  const rCompact = makeSampleRevision('r_compact_keep', 'z_big_1', 3, 'Compact Note', 0, uid);

  storage.setItem(
    `mimi_local_zines_v3_${uid}`,
    JSON.stringify([zBig1, zCompact, zBig2, zBig3])
  );
  storage.setItem(
    `mimi_local_revisions_v3_${uid}_z_big_1`,
    JSON.stringify([rBig1, rCompact, rBig2])
  );

  // Interruption 1: crash right before first IndexedDB write
  const run1 = await runResumableOverflowMigration(uid, {
    localStorageRef: storage,
    indexedDBRef: factory,
    interruptMigrationStageTestHook: ({ index, stage }) => {
      if (index === 0 && stage === 'before_idb_write') {
        throw new DOMException('Tab closed before IDB write', 'AbortError');
      }
    },
  });
  assert.equal(run1.ok, false);

  // Interruption 2: crash AFTER Zine #1 is verified in IDB, BEFORE localStorage pointer is written
  const run2 = await runResumableOverflowMigration(uid, {
    localStorageRef: storage,
    indexedDBRef: factory,
    interruptMigrationStageTestHook: ({ recordId, stage }) => {
      if (recordId === 'z_big_1' && stage === 'after_idb_verified_before_pointer') {
        throw new DOMException('Tab closed after IDB verify before pointer swap', 'AbortError');
      }
    },
  });
  assert.equal(run2.ok, false);

  // Confirm z_big_1 is still full inline in localStorage while journal recorded 'idb_verified'
  const midRawZines = JSON.parse(storage.getItem(`mimi_local_zines_v3_${uid}`)!);
  assert.equal(hasOverflowPointer(midRawZines[0]), false);
  const journalStore = databases.get(IDB_VAULT_DB_NAME)!.stores.get(IDB_VAULT_STORES.MIGRATION_JOURNAL)!;
  assert.equal(
    journalStore.records.get(`zine:mimi_local_zines_v3_${uid}:z_big_1`).stage,
    'idb_verified'
  );

  // Interruption 3: resume -> finishes z_big_1 & z_big_2, then crashes mid-batch after z_big_2 pointer committed!
  const run3 = await runResumableOverflowMigration(uid, {
    localStorageRef: storage,
    indexedDBRef: factory,
    interruptMigrationStageTestHook: ({ recordId, stage }) => {
      if (recordId === 'z_big_2' && stage === 'after_pointer_committed') {
        throw new DOMException('Power loss mid-batch', 'AbortError');
      }
    },
  });
  assert.equal(run3.ok, false);

  // Final Resume: completes remaining z_big_3, r_big_1, and r_big_2 cleanly!
  const run4 = await runResumableOverflowMigration(uid, {
    localStorageRef: storage,
    indexedDBRef: factory,
  });
  assert.equal(run4.ok, true);
  assert.equal(run4.data!.migratedZines, 1); // z_big_3 (z_big_1 & z_big_2 were already committed in run3!)
  assert.equal(run4.data!.migratedRevisions, 2); // r_big_1 & r_big_2
  assert.equal(run4.data!.alreadyOverflowedSkipped, 2); // z_big_1 & z_big_2
  assert.equal(run4.data!.belowThresholdUnchanged, 2); // z_compact_keep & r_compact_keep

  // Verify ZERO duplicate IDs in localStorage and IndexedDB, and 100% lossless content via synchronous readers
  await withGlobals(storage, factory, async () => {
    clearVerifiedOverflowMemoryCache();
    await hydrateOverflowVaultIntoCache();

    const finalZines = getLocalZines(uid);
    assert.deepEqual(
      finalZines.map((z) => z.id),
      ['z_big_1', 'z_compact_keep', 'z_big_2', 'z_big_3']
    );
    assert.equal(
      finalZines.find((z) => z.id === 'z_big_1')!.content.expanded_reflection.length,
      zBig1.content.expanded_reflection.length
    );
    assert.equal(
      finalZines.find((z) => z.id === 'z_big_2')!.content.expanded_reflection.length,
      zBig2.content.expanded_reflection.length
    );
    assert.equal(
      finalZines.find((z) => z.id === 'z_big_3')!.content.expanded_reflection.length,
      zBig3.content.expanded_reflection.length
    );

    const finalRevs = getLocalZineRevisions('z_big_1', uid);
    assert.deepEqual(
      finalRevs.map((r) => r.id),
      ['r_big_1', 'r_compact_keep', 'r_big_2']
    );
    assert.equal(
      finalRevs.find((r) => r.id === 'r_big_1')!.contentSnapshot.expanded_reflection.length,
      rBig1.contentSnapshot.expanded_reflection.length
    );
    assert.equal(
      finalRevs.find((r) => r.id === 'r_big_2')!.contentSnapshot.expanded_reflection.length,
      rBig2.contentSnapshot.expanded_reflection.length
    );

    // Compact items remained inline without pointers
    const rawZinesAfter = JSON.parse(storage.getItem(`mimi_local_zines_v3_${uid}`)!);
    assert.equal(hasOverflowPointer(rawZinesAfter.find((z: any) => z.id === 'z_compact_keep')), false);
    assert.equal(hasOverflowPointer(rawZinesAfter.find((z: any) => z.id === 'z_big_1')), true);

    // Exact record counts in IndexedDB stores (zero duplicates)
    assert.equal(
      databases.get(IDB_VAULT_DB_NAME)!.stores.get(IDB_VAULT_STORES.ZINES_V2_LOCAL)!.records.size,
      3
    );
    assert.equal(
      databases.get(IDB_VAULT_DB_NAME)!.stores.get(IDB_VAULT_STORES.REVISIONS_V2_LOCAL)!.records.size,
      2
    );
  });

  // Re-running migration again is a strict idempotent no-op
  const run5 = await runResumableOverflowMigration(uid, {
    localStorageRef: storage,
    indexedDBRef: factory,
  });
  assert.equal(run5.ok, true);
  assert.deepEqual(run5.data, {
    migratedZines: 0,
    migratedRevisions: 0,
    alreadyOverflowedSkipped: 5,
    belowThresholdUnchanged: 2,
  });
});

test('Commit 1C.5: exported Sovereign Archive restores overflowed Zines & Revisions losslessly in a fresh browser profile', async () => {
  clearVerifiedOverflowMemoryCache();
  const profileAStorage = createMemoryStorage();
  const profileAIdb = createMockIndexedDB();
  const uid = 'u_portable_overflow';

  const bigZine = makeSampleZine('z_portable_big', 'Portable Overflow Monograph', 90_000, uid);
  const bigRev = makeSampleRevision('r_portable_big', 'z_portable_big', 1, 'Portable Overflow Rev', 50_000, uid);

  await saveZineWithControlledOverflow(bigZine, uid, {
    localStorageRef: profileAStorage.storage,
    indexedDBRef: profileAIdb.factory,
  });
  await saveRevisionWithControlledOverflow('z_portable_big', bigRev, uid, {
    localStorageRef: profileAStorage.storage,
    indexedDBRef: profileAIdb.factory,
  });

  const exported = await exportArchiveBundle(uid, 'Overflow Portable Export', {
    localStorageRef: profileAStorage.storage,
    indexedDBRef: profileAIdb.factory,
  });
  assert.equal(exported.ok, true);
  assert.equal(exported.data!.payload.idbStores.zines_v2_local.length, 1);
  assert.equal(exported.data!.payload.idbStores.revisions_v2_local.length, 1);

  // Fresh Browser Profile B (completely empty localStorage, IndexedDB, and memory cache)
  clearVerifiedOverflowMemoryCache();
  const profileBStorage = createMemoryStorage();
  const profileBIdb = createMockIndexedDB();

  await withGlobals(profileBStorage.storage, profileBIdb.factory, async () => {
    const restored = await restoreArchiveBundle(JSON.stringify(exported.data), {
      localStorageRef: profileBStorage.storage,
      indexedDBRef: profileBIdb.factory,
    });
    assert.equal(restored.ok, true);
    assert.equal(restored.data!.restoredIdbRecords, 2);

    // Synchronous readers immediately resolve full overflowed payloads in Fresh Profile B!
    const zinesInB = getLocalZines(uid);
    assert.equal(zinesInB[0].id, 'z_portable_big');
    assert.equal(
      zinesInB[0].content.expanded_reflection.length,
      bigZine.content.expanded_reflection.length
    );

    const revsInB = getLocalZineRevisions('z_portable_big', uid);
    assert.equal(revsInB[0].id, 'r_portable_big');
    assert.equal(
      revsInB[0].contentSnapshot.expanded_reflection.length,
      bigRev.contentSnapshot.expanded_reflection.length
    );
  });
});

test('Stabilization 1: pointer-backed Zine and Revision records cannot be overwritten by incomplete cold-boot metadata stubs (sync, async, spread-cloned, or legacy markerless)', async () => {
  clearVerifiedOverflowMemoryCache();
  const { storage } = createMemoryStorage();
  const { factory } = createMockIndexedDB();
  const uid = 'u_cold_boot_guard';

  const fullZine = makeSampleZine('z_guard_1', 'Protected Monograph', 95_000, uid);
  const fullRev = makeSampleRevision('r_guard_1', 'z_guard_1', 1, 'Protected Checkpoint', 55_000, uid);

  await saveZineWithControlledOverflow(fullZine, uid, {
    localStorageRef: storage,
    indexedDBRef: factory,
  });
  await saveRevisionWithControlledOverflow('z_guard_1', fullRev, uid, {
    localStorageRef: storage,
    indexedDBRef: factory,
  });

  // Simulate browser reload BEFORE async IndexedDB cache hydration completes
  clearVerifiedOverflowMemoryCache();

  await withGlobals(storage, factory, async () => {
    const rawZineBefore = storage.getItem(`mimi_local_zines_v3_${uid}`)!;
    const rawRevBefore = storage.getItem(`mimi_local_revisions_v3_${uid}_z_guard_1`)!;

    const coldBootZines = getLocalZines(uid);
    const coldStubZine = coldBootZines[0];
    assert.equal(isColdBootZineStub(coldStubZine), true);
    assert.equal(coldStubZine.content.expanded_reflection.length, 280);

    const coldBootRevs = getLocalZineRevisions('z_guard_1', uid);
    const coldStubRev = coldBootRevs[0];
    assert.equal(isColdBootRevisionStub(coldStubRev), true);
    assert.equal(coldStubRev.contentSnapshot.expanded_reflection.length, 200);

    // 1. Direct synchronous saveZineLocally with cold-boot stub is rejected
    const syncZineAttempt = saveZineLocally(coldStubZine, uid);
    assert.equal(syncZineAttempt.ok, false);
    assert.equal(syncZineAttempt.previousRetained, true);
    assert.equal(syncZineAttempt.error?.name, 'UnhydratedOverflowStubError');

    // 2. Rebuilt ZineMetadata (simulating prepareZineSave / spread clone of stub.content) is STILL rejected!
    const rebuiltFromStub: ZineMetadata = {
      id: coldStubZine.id,
      userId: uid,
      userHandle: 'archivist',
      title: 'Edited Title Before Hydration',
      tone: 'Chic',
      timestamp: Date.now(),
      coverImageUrl: null,
      isPublic: false,
      likes: 0,
      content: { ...coldStubZine.content, title: 'Edited Title Before Hydration' },
    };
    const syncRebuiltAttempt = saveZineLocally(rebuiltFromStub, uid);
    assert.equal(syncRebuiltAttempt.ok, false);
    assert.equal(syncRebuiltAttempt.previousRetained, true);

    // 3. Even a completely clean non-stub object targeting the same pointer-backed ID BEFORE cache hydration is blocked on sync write
    const unhydratedBrandNewReplacement = makeSampleZine('z_guard_1', 'Accidental Unhydrated Sync Write', 800, uid);
    const syncUnhydratedIdAttempt = saveZineLocally(unhydratedBrandNewReplacement, uid);
    assert.equal(syncUnhydratedIdAttempt.ok, false);
    assert.equal(syncUnhydratedIdAttempt.error?.name, 'UnhydratedOverflowPointerGuardError');

    // 4. Async saveZineWithControlledOverflow with stub or rebuilt stub is rejected
    const asyncStubZineAttempt = await saveZineWithControlledOverflow(rebuiltFromStub, uid, {
      localStorageRef: storage,
      indexedDBRef: factory,
    });
    assert.equal(asyncStubZineAttempt.ok, false);
    assert.equal(asyncStubZineAttempt.error?.reason, 'integrity_mismatch');
    assert.equal(asyncStubZineAttempt.previousRetained, true);

    // 5. Legacy markerless Commit 1C stub (no __mimiColdBootStub marker, only truncated stub content) is also rejected
    const parsedRawZines = JSON.parse(rawZineBefore);
    const legacyMarkerlessCandidate: ZineMetadata = {
      ...parsedRawZines[0],
      content: { ...parsedRawZines[0].content },
    };
    delete (legacyMarkerlessCandidate as any).__mimiIdbOverflowPointer;
    delete (legacyMarkerlessCandidate as any).__mimiColdBootStub;
    delete (legacyMarkerlessCandidate.content as any).__mimiColdBootStub;

    const legacyAttempt = await saveZineWithControlledOverflow(legacyMarkerlessCandidate, uid, {
      localStorageRef: storage,
      indexedDBRef: factory,
    });
    assert.equal(legacyAttempt.ok, false);
    assert.equal(legacyAttempt.error?.reason, 'integrity_mismatch');

    // 6. Forking from an unhydrated stub is refused so no truncated fork is created
    assert.equal(forkLocalZineIssue('z_guard_1', uid), null);

    // 7. Revision & Checkpoint saves from cold-boot stubs are rejected (sync + async)
    const syncRevAttempt = saveLocalZineRevisionWithResult('z_guard_1', coldStubRev, uid);
    assert.equal(syncRevAttempt.writeResult.ok, false);
    assert.equal(syncRevAttempt.writeResult.error?.name, 'UnhydratedOverflowStubError');

    const syncCheckpointAttempt = saveLocalZineRevisionCheckpoint(
      'z_guard_1',
      'Bad Cold Boot Checkpoint',
      coldStubZine.content,
      'composing',
      uid
    );
    assert.equal(syncCheckpointAttempt.writeResult.ok, false);
    assert.equal(syncCheckpointAttempt.updatedZine, null);

    const asyncRevAttempt = await saveRevisionWithControlledOverflow('z_guard_1', coldStubRev, uid, {
      localStorageRef: storage,
      indexedDBRef: factory,
    });
    assert.equal(asyncRevAttempt.ok, false);
    assert.equal(asyncRevAttempt.error?.reason, 'integrity_mismatch');

    const asyncCheckpointAttempt = await saveCheckpointWithControlledOverflow(
      'z_guard_1',
      'Bad Async Cold Boot Checkpoint',
      coldStubZine.content,
      'composing',
      uid,
      { localStorageRef: storage, indexedDBRef: factory }
    );
    assert.equal(asyncCheckpointAttempt.ok, false);
    assert.equal(asyncCheckpointAttempt.error?.reason, 'integrity_mismatch');

    // Verify raw localStorage pointer bytes were NEVER mutated by any blocked attempt
    assert.equal(storage.getItem(`mimi_local_zines_v3_${uid}`), rawZineBefore);
    assert.equal(storage.getItem(`mimi_local_revisions_v3_${uid}_z_guard_1`), rawRevBefore);

    // Once hydration completes, the full 95KB Zine and 55KB Revision resolve 100% intact!
    await hydrateOverflowVaultIntoCache({ localStorageRef: storage, indexedDBRef: factory });
    const hydratedZines = getLocalZines(uid);
    assert.equal(
      hydratedZines[0].content.expanded_reflection.length,
      fullZine.content.expanded_reflection.length
    );
    const hydratedRevs = getLocalZineRevisions('z_guard_1', uid);
    assert.equal(
      hydratedRevs[0].contentSnapshot.expanded_reflection.length,
      fullRev.contentSnapshot.expanded_reflection.length
    );
  });
});

test('Stabilization 2: rollbackOverflowPointersToInline rehydrates pointer-backed records for pre-overflow readers and retains pointers on quota exhaustion', async () => {
  clearVerifiedOverflowMemoryCache();
  const { storage } = createMemoryStorage();
  const { factory } = createMockIndexedDB();
  const uid = 'u_rollback_inline';

  const bigZine = makeSampleZine('z_rb_1', 'Rollback Monograph', 85_000, uid);
  const compactZine = makeSampleZine('z_rb_compact', 'Inline Companion', 900, uid);
  const bigRev = makeSampleRevision('r_rb_1', 'z_rb_1', 1, 'Rollback Rev', 48_000, uid);

  await saveZineWithControlledOverflow(compactZine, uid, {
    localStorageRef: storage,
    indexedDBRef: factory,
  });
  await saveZineWithControlledOverflow(bigZine, uid, {
    localStorageRef: storage,
    indexedDBRef: factory,
  });
  await saveRevisionWithControlledOverflow('z_rb_1', bigRev, uid, {
    localStorageRef: storage,
    indexedDBRef: factory,
  });

  // Confirm pointer exists in raw localStorage prior to rollback
  const preRollbackZines = JSON.parse(storage.getItem(`mimi_local_zines_v3_${uid}`)!);
  assert.equal(hasOverflowPointer(preRollbackZines.find((z: any) => z.id === 'z_rb_1')), true);

  // Execute inline rollback
  const rbRes = await rollbackOverflowPointersToInline(uid, {
    localStorageRef: storage,
    indexedDBRef: factory,
  });
  assert.equal(rbRes.ok, true);
  assert.deepEqual(rbRes.data, {
    rehydratedZines: 1,
    rehydratedRevisions: 1,
    alreadyInlineSkipped: 1,
    quotaBlockedKeys: [],
  });

  // Simulate git-reverting controlledOverflow.ts completely: read RAW JSON directly from localStorage with empty cache and NO IndexedDB!
  clearVerifiedOverflowMemoryCache();
  const rawPostRollbackZines = JSON.parse(storage.getItem(`mimi_local_zines_v3_${uid}`)!);
  const rehydratedZine = rawPostRollbackZines.find((z: any) => z.id === 'z_rb_1');
  assert.equal(hasOverflowPointer(rehydratedZine), false);
  assert.equal(isColdBootZineStub(rehydratedZine), false);
  assert.equal(
    rehydratedZine.content.expanded_reflection.length,
    bigZine.content.expanded_reflection.length
  );

  const rawPostRollbackRevs = JSON.parse(storage.getItem(`mimi_local_revisions_v3_${uid}_z_rb_1`)!);
  assert.equal(hasOverflowPointer(rawPostRollbackRevs[0]), false);
  assert.equal(
    rawPostRollbackRevs[0].contentSnapshot.expanded_reflection.length,
    bigRev.contentSnapshot.expanded_reflection.length
  );

  // Quota-blocked rollback scenario: tight 30KB localStorage retains verified pointers without losing data
  const tightStorage = createMemoryStorage(30_000);
  const tightIdb = createMockIndexedDB();
  await saveZineWithControlledOverflow(bigZine, uid, {
    localStorageRef: tightStorage.storage,
    indexedDBRef: tightIdb.factory,
  });
  const blockedRb = await rollbackOverflowPointersToInline(uid, {
    localStorageRef: tightStorage.storage,
    indexedDBRef: tightIdb.factory,
  });
  assert.equal(blockedRb.ok, false);
  assert.equal(blockedRb.error?.reason, 'quota_exceeded');
  assert.deepEqual(blockedRb.data?.quotaBlockedKeys, [`mimi_local_zines_v3_${uid}`]);
  // Pointer remains intact in tightStorage
  const retainedPtrZines = JSON.parse(tightStorage.storage.getItem(`mimi_local_zines_v3_${uid}`)!);
  assert.equal(hasOverflowPointer(retainedPtrZines[0]), true);
});

test('Stabilization 3: fresh-profile restore preserves full access when overflow adapter is rolled back/disabled AND falls back to verified pointers under tight quota', async () => {
  clearVerifiedOverflowMemoryCache();
  const sourceStorage = createMemoryStorage();
  const sourceIdb = createMockIndexedDB();
  const uid = 'u_fresh_rollback_restore';

  const bigZine = makeSampleZine('z_fresh_rb', 'Self-Contained Archive Zine', 92_000, uid);
  const bigRev = makeSampleRevision('r_fresh_rb', 'z_fresh_rb', 1, 'Self-Contained Rev', 52_000, uid);

  await saveZineWithControlledOverflow(bigZine, uid, {
    localStorageRef: sourceStorage.storage,
    indexedDBRef: sourceIdb.factory,
  });
  await saveRevisionWithControlledOverflow('z_fresh_rb', bigRev, uid, {
    localStorageRef: sourceStorage.storage,
    indexedDBRef: sourceIdb.factory,
  });

  const exported = await exportArchiveBundle(uid, 'Adapter-Independent Export', {
    localStorageRef: sourceStorage.storage,
    indexedDBRef: sourceIdb.factory,
  });
  assert.equal(exported.ok, true);

  // Scenario A: Fresh Browser Profile where IndexedDB is completely disabled (SecurityError) AND overflow adapter is rolled back
  clearVerifiedOverflowMemoryCache();
  const noIdbProfileStorage = createMemoryStorage();
  const disabledIdb = createMockIndexedDB({ failOpenReason: 'security' });

  const restoredNoIdb = await restoreArchiveBundle(JSON.stringify(exported.data), {
    localStorageRef: noIdbProfileStorage.storage,
    indexedDBRef: disabledIdb.factory,
  });
  assert.equal(restoredNoIdb.ok, true);
  assert.equal(restoredNoIdb.data!.restoredIdbRecords, 0);

  // Raw JSON in localStorage (bypassing controlledOverflow completely) has 100% lossless 92KB Zine and 52KB Revision!
  const rawZinesInNoIdbProfile = JSON.parse(
    noIdbProfileStorage.storage.getItem(`mimi_local_zines_v3_${uid}`)!
  );
  assert.equal(hasOverflowPointer(rawZinesInNoIdbProfile[0]), false);
  assert.equal(
    rawZinesInNoIdbProfile[0].content.expanded_reflection.length,
    bigZine.content.expanded_reflection.length
  );
  const rawRevsInNoIdbProfile = JSON.parse(
    noIdbProfileStorage.storage.getItem(`mimi_local_revisions_v3_${uid}_z_fresh_rb`)!
  );
  assert.equal(hasOverflowPointer(rawRevsInNoIdbProfile[0]), false);
  assert.equal(
    rawRevsInNoIdbProfile[0].contentSnapshot.expanded_reflection.length,
    bigRev.contentSnapshot.expanded_reflection.length
  );

  // Scenario B: Fresh Browser Profile with tight 25KB localStorage quota + working IndexedDB automatically compacts to verified pointers!
  clearVerifiedOverflowMemoryCache();
  const tightProfileStorage = createMemoryStorage(25_000);
  const workingFreshIdb = createMockIndexedDB();

  await withGlobals(tightProfileStorage.storage, workingFreshIdb.factory, async () => {
    const restoredTight = await restoreArchiveBundle(JSON.stringify(exported.data), {
      localStorageRef: tightProfileStorage.storage,
      indexedDBRef: workingFreshIdb.factory,
    });
    assert.equal(restoredTight.ok, true);
    assert.equal(restoredTight.data!.restoredIdbRecords, 2);

    const rawTightZines = JSON.parse(
      tightProfileStorage.storage.getItem(`mimi_local_zines_v3_${uid}`)!
    );
    assert.equal(hasOverflowPointer(rawTightZines[0]), true);

    const resolvedTightZines = getLocalZines(uid);
    assert.equal(
      resolvedTightZines[0].content.expanded_reflection.length,
      bigZine.content.expanded_reflection.length
    );
  });
});

test('Stabilization 4: unscoped Wardrobe and Brand records remain preserved in place with automatic UID migration disabled', async () => {
  clearVerifiedOverflowMemoryCache();
  const { storage } = createMemoryStorage();
  const { factory } = createMockIndexedDB();
  const uid = 'u_no_uid_migration';

  const wardrobeRaw = JSON.stringify([{ id: 'w_item_1', name: 'Silk Trench' }]);
  const brandRaw = JSON.stringify({ houseName: 'Atelier Mimi', accent: '#109E6C' });
  storage.setItem('mimi_wardrobe_items_v1', wardrobeRaw);
  storage.setItem('mimi_brand_identity_v1', brandRaw);

  // Hydrate & run overflow migration: unscoped Wardrobe and Brand keys must NOT be renamed, deleted, or scoped
  await hydrateOverflowVaultIntoCache({ localStorageRef: storage, indexedDBRef: factory });
  const mig = await runResumableOverflowMigration(uid, {
    localStorageRef: storage,
    indexedDBRef: factory,
  });
  assert.equal(mig.ok, true);

  assert.equal(storage.getItem('mimi_wardrobe_items_v1'), wardrobeRaw);
  assert.equal(storage.getItem('mimi_brand_identity_v1'), brandRaw);
  assert.equal(storage.getItem(`mimi_wardrobe_items_v1_${uid}`), null);
  assert.equal(storage.getItem(`mimi_brand_identity_v1_${uid}`), null);
});


test('revision refresh on overflow hydration settles instead of retriggering its own hydration event', async () => {
  const { readZineRevisionsWithOverflow } = await import('./controlledOverflow');
  const { storage } = createMemoryStorage();
  const { factory } = createMockIndexedDB();
  const uid = 'u_hydration_event';
  const revision = makeSampleRevision('r_hydration_event', 'z_hydration_event', 1, 'Preserved revision', 50_000, uid);
  const options = { localStorageRef: storage, indexedDBRef: factory, forceOverflow: true };
  await saveRevisionWithControlledOverflow('z_hydration_event', revision, uid, options);
  clearVerifiedOverflowMemoryCache();
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const target = new EventTarget();
  Object.defineProperty(globalThis, 'window', { configurable: true, value: target });
  const refreshes: Promise<ZineRevision[]>[] = [];
  target.addEventListener('mimi:vault-overflow-hydrated', () => {
    // Limit the unfixed implementation's loop so the regression fails without hanging.
    if (refreshes.length < 4) refreshes.push(readZineRevisionsWithOverflow('z_hydration_event', uid, options));
  });
  try {
    const first = await readZineRevisionsWithOverflow('z_hydration_event', uid, options);
    for (let i = 0; i < refreshes.length; i++) await refreshes[i];
    assert.equal(refreshes.length, 1);
    assert.equal(first[0].contentSnapshot.expanded_reflection.length, revision.contentSnapshot.expanded_reflection.length);
    await readZineRevisionsWithOverflow('z_hydration_event', uid, options);
    assert.equal(refreshes.length, 1);
  } finally {
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow);
    else delete (globalThis as any).window;
  }
});

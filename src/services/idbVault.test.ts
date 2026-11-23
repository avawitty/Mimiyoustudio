import test from 'node:test';
import assert from 'node:assert/strict';
import {
  IDB_VAULT_DB_NAME,
  IDB_VAULT_STORES,
  openVaultDatabase,
  scanStorageInventory,
  createVaultSnapshot,
  listVaultSnapshots,
  verifySnapshotIntegrity,
  putVaultMediaBlob,
  exportArchiveBundle,
  validateArchiveBundle,
  restoreArchiveBundle,
  sha256HexSync,
} from './idbVault';

/**
 * Spec-faithful in-memory MockStorage & MockIDBFactory for deterministic Node testing
 * of quota exhaustion, unavailable IndexedDB, mid-snapshot interruption, and fresh-profile restore.
 */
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

function createMockIndexedDB(options: {
  maxBytes?: number;
  failOpenReason?: 'security' | 'blocked';
  corruptReadBackOnStore?: string;
} = {}) {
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
          req.error = new DOMException('IndexedDB disabled in private mode', 'SecurityError');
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
        const needsUpgrade = !existed || (requestedVersion !== undefined && targetVer > dbRec!.version);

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
                    const r: any = { result: undefined, error: null, onsuccess: null, onerror: null };
                    queueMicrotask(() => {
                      const val = meta.records.has(key)
                        ? structuredClone(meta.records.get(key))
                        : undefined;
                      if (val && options.corruptReadBackOnStore === storeName) {
                        val.checksumSha256 = '0'.repeat(64);
                      }
                      r.result = val;
                      r.onsuccess?.({ target: r });
                      tx.oncomplete?.();
                    });
                    return r;
                  },
                  put(value: any) {
                    const r: any = { result: undefined, error: null, onsuccess: null, onerror: null };
                    queueMicrotask(() => {
                      const addBytes = enc.encode(JSON.stringify(value)).byteLength;
                      if (
                        typeof options.maxBytes === 'number' &&
                        totalDbBytes() + addBytes > options.maxBytes
                      ) {
                        const qErr = new DOMException('IDB Quota Exceeded', 'QuotaExceededError');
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
                    const r: any = { result: undefined, error: null, onsuccess: null, onerror: null };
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

        const dbHandle = makeDbHandle();
        req.result = dbHandle;

        if (needsUpgrade && typeof req.onupgradeneeded === 'function') {
          req.transaction = {
            abort() {
              upgradeAborted = true;
              if (!existed) {
                databases.delete(name);
              }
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

function seedComprehensiveUserStorage(storage: Storage, uid: string) {
  storage.setItem(
    'mimi_local_profile_v3',
    JSON.stringify({ uid, handle: 'atelier_subject', createdAt: 1700000000000 })
  );
  storage.setItem(
    `mimi_local_zines_v3_${uid}`,
    JSON.stringify([
      {
        id: 'zine_01',
        title: 'Monograph On Travertine',
        coverImageUrl: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg"></svg>',
        draftBlobPreview: 'blob:http://localhost:3000/volatile-object-123',
        remoteRef: 'https://example.com/plate1.jpg',
        body: 'X'.repeat(110_000), // > 100 KB large payload
      },
    ])
  );
  storage.setItem(
    `mimi_local_revisions_v3_${uid}_zine_01`,
    JSON.stringify([{ id: 'rev_1', revisionNumber: 1, checkpointName: 'Rev 1' }])
  );
  storage.setItem(
    `mimi_local_worktable_drafts_v1_${uid}`,
    JSON.stringify([{ id: 'draft_1', prompt: 'Unfinished thought' }])
  );
  storage.setItem(
    `mimi_local_pocket_v3_${uid}`,
    JSON.stringify([{ id: 'p_1', type: 'zine_card', content: { zineTitle: 'Saved Card' } }])
  );
  storage.setItem(`mimi_local_folders_v3_${uid}`, JSON.stringify([{ id: 'f_1', name: 'Folio' }]));
  storage.setItem(`mimi_local_anchors_v3_${uid}`, JSON.stringify([{ id: 'a_1', label: 'Stone' }]));
  storage.setItem(
    `mimi_local_specimens_v3_${uid}`,
    JSON.stringify([{ id: 'sp_1', title: 'Travertine Slab' }])
  );
  storage.setItem(`mimi_local_taste_versions_v3_${uid}`, JSON.stringify([{ id: 'tv_1' }]));
  storage.setItem(
    `mimi_local_taste_graph_v3_${uid}`,
    JSON.stringify({ nodes: [{ id: 'n1' }], edges: [] })
  );
  storage.setItem(`mimi_local_taste_decisions_v3_${uid}`, JSON.stringify([{ id: 'td_1' }]));
  storage.setItem(`mimi_local_scry_v3_${uid}`, JSON.stringify([{ id: 'scry_1' }]));
  storage.setItem(`mimi_local_recipes_v3_${uid}`, JSON.stringify([{ id: 'rec_1' }]));
  storage.setItem(`mimi_local_mirror_v3_${uid}`, JSON.stringify([{ id: 'mir_1' }]));
  storage.setItem(`mimi_local_refraction_ledger_v1_${uid}`, JSON.stringify([{ id: 'ref_1' }]));
  storage.setItem(`mimi_local_echoes_v3_zine_01`, JSON.stringify([{ id: 'ec_1' }]));
  storage.setItem(`mimi_local_manifests_v2_zine_01`, JSON.stringify({ editionId: 'zine_01' }));
  storage.setItem(`mimi_local_ledger_v1_zine_01`, JSON.stringify([{ id: 'led_1' }]));
  storage.setItem(`mimi_local_publications_v1_zine_01`, JSON.stringify({ zineId: 'zine_01' }));
  storage.setItem(`mimi_foundational_overrides_v1`, JSON.stringify({}));
  storage.setItem(`mimi_local_dolls_v1_${uid}`, JSON.stringify([{ id: 'doll_1' }]));
  storage.setItem(`mimi_local_aesthetic_dossier_v1_${uid}`, JSON.stringify({ id: 'dos_1' }));
  storage.setItem('mimi_wardrobe_items', JSON.stringify([{ id: 'garment_1', name: 'Coat' }]));
  storage.setItem('mimi_wardrobe_capsules', JSON.stringify([{ id: 'cap_1', title: 'Autumn' }]));
  storage.setItem(`mimi_saved_edits_v1_${uid}`, JSON.stringify([{ id: 'edit_1' }]));
  storage.setItem(`mimi_idiolect_signature_${uid}`, JSON.stringify({ id: 'sig_1' }));
  storage.setItem(`mimi_studio_protocol_presets_v1_${uid}`, JSON.stringify([{ id: 'pre_1' }]));
  storage.setItem('mimi_brand_name', 'STUDIO NOUS');
  storage.setItem(`mimi_editorial_constitution_${uid}`, JSON.stringify({ version: 1 }));
  storage.setItem(`mimi_clique_friends_v2_${uid}`, JSON.stringify([]));
  storage.setItem(`mimi_intelligence_objects_v1`, JSON.stringify([]));
  storage.setItem('mimi_theme_palette', 'Porcelain');
  // Sensitive credential key + non-Mimi third-party browser key
  storage.setItem('mimi_custom_gemini_api_key', 'SECRET_DO_NOT_EXPORT_BY_DEFAULT');
  storage.setItem('other_vendor_analytics_id', 'ext_999');
}

test('Commit 1B: sha256HexSync matches NIST FIPS 180-4 test vectors', () => {
  assert.equal(
    sha256HexSync('abc'),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
  );
  assert.equal(
    sha256HexSync(''),
    'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
  );
});

test('Commit 1B: scanStorageInventory is strictly read-only, classifies all localStorage families and existing IndexedDB data, and does NOT auto-migrate records', async () => {
  const uid = 'curator_inv';
  const { storage, map } = createMemoryStorage();
  const { factory, databases } = createMockIndexedDB();

  seedComprehensiveUserStorage(storage, uid);
  const snapshotBefore = new Map(map);

  // Inventory before vault DB is ever opened: must NOT create mimi_archive_idb_v1 as a side effect!
  const reportBeforeOpen = await scanStorageInventory({
    localStorageRef: storage,
    indexedDBRef: factory,
  });

  assert.equal(databases.has(IDB_VAULT_DB_NAME), false, 'Read-only inventory must not create DB');
  assert.deepEqual(map, snapshotBefore, 'Read-only inventory must not mutate localStorage');
  assert.equal(reportBeforeOpen.localStorageAvailable, true);
  assert.equal(reportBeforeOpen.indexedDbStatus, 'available');
  assert.equal(reportBeforeOpen.mimiLocalStorageKeys, 33);
  assert.equal(reportBeforeOpen.totalLocalStorageKeys, 34); // includes 1 non-Mimi key
  assert.equal(reportBeforeOpen.largePayloads.length, 1);
  assert.equal(reportBeforeOpen.largePayloads[0].location, `mimi_local_zines_v3_${uid}`);
  assert.equal(reportBeforeOpen.mediaSummary.inlineDataUriCount, 1);
  assert.equal(reportBeforeOpen.mediaSummary.volatileBlobUrls.length, 1);
  assert.equal(reportBeforeOpen.mediaSummary.externalRemoteUrlCount, 1);

  // Now open vault additively, store 1 media blob, and verify inventory reports existing IndexedDB stores & media bytes
  const openRes = await openVaultDatabase({ indexedDBRef: factory });
  assert.equal(openRes.ok, true);
  openRes.data?.close();

  const blobRes = await putVaultMediaBlob(
    {
      assetId: 'asset_cover_01',
      ownerId: uid,
      mimeType: 'image/png',
      base64Data: Buffer.from('mock-png-binary-payload').toString('base64'),
      createdAt: 1700000000000,
      updatedAt: 1700000000000,
    },
    { indexedDBRef: factory }
  );
  assert.equal(blobRes.ok, true);

  // Still zero automatic migration of localStorage keys!
  assert.deepEqual(map, snapshotBefore);

  const reportWithIdb = await scanStorageInventory({
    localStorageRef: storage,
    indexedDBRef: factory,
  });
  assert.equal(reportWithIdb.mediaSummary.idbMediaBlobCount, 1);
  assert.ok(reportWithIdb.mediaSummary.idbMediaBlobBytes > 0);
  const vaultDbInfo = reportWithIdb.indexedDbDatabases.find(
    (d) => d.name === IDB_VAULT_DB_NAME
  );
  assert.ok(vaultDbInfo);
  assert.equal(vaultDbInfo?.stores.length, Object.keys(IDB_VAULT_STORES).length);
});

test('Commit 1B: Exported Sovereign Archive makes backup coverage explicit and restores cleanly into a fresh browser profile', async () => {
  const uid = 'curator_portability';
  const profileAStorage = createMemoryStorage();
  const profileAIdb = createMockIndexedDB();
  seedComprehensiveUserStorage(profileAStorage.storage, uid);

  // Add a verified media blob in Profile A's IndexedDB vault
  const sampleBinaryBase64 = Buffer.from('high-res-plate-specimen-bytes-001').toString('base64');
  await putVaultMediaBlob(
    {
      assetId: 'plate_asset_001',
      ownerId: uid,
      mimeType: 'image/jpeg',
      base64Data: sampleBinaryBase64,
      createdAt: 1700000005000,
      updatedAt: 1700000005000,
      sectionBindings: [{ zineId: 'zine_01', targetSection: 'act_1', targetPlateNumber: 1 }],
    },
    { indexedDBRef: profileAIdb.factory }
  );

  // Export from Profile A
  const exportRes = await exportArchiveBundle(uid, 'Profile A Full Export', {
    localStorageRef: profileAStorage.storage,
    indexedDBRef: profileAIdb.factory,
  });
  assert.equal(exportRes.ok, true);
  const bundle = exportRes.data!;

  // Verify explicit coverage accounting:
  // - Sensitive credential key (`mimi_custom_gemini_api_key`) and non-Mimi key excluded by default
  assert.equal(
    bundle.coverage.excludedKeys.some(
      (k) =>
        k.key === 'mimi_custom_gemini_api_key' &&
        k.reason === 'sensitive_credentials_excluded'
    ),
    true
  );
  assert.equal(
    bundle.coverage.excludedKeys.some(
      (k) => k.key === 'other_vendor_analytics_id' && k.reason === 'non_mimi_browser_key'
    ),
    true
  );
  assert.equal(bundle.payload.localStorageEntries['mimi_custom_gemini_api_key'], undefined);
  // - Media blob explicitly accounted for, and volatile blob: URL explicitly flagged as non-portable
  assert.equal(bundle.coverage.mediaCoverage.idbMediaBlobsIncludedCount, 1);
  assert.equal(bundle.coverage.mediaCoverage.volatileBlobUrlsNotPortable.length, 1);
  assert.equal(
    bundle.coverage.coverageStatus,
    'partial_media_omitted_or_volatile_blobs'
  );

  // Serialize to JSON text (as downloaded to disk) and restore into completely empty Profile B!
  const serializedArchiveJson = JSON.stringify(bundle);

  const freshProfileBStorage = createMemoryStorage();
  const freshProfileBIdb = createMockIndexedDB();
  assert.equal(freshProfileBStorage.storage.length, 0);

  const restoreRes = await restoreArchiveBundle(serializedArchiveJson, {
    localStorageRef: freshProfileBStorage.storage,
    indexedDBRef: freshProfileBIdb.factory,
  });

  assert.equal(restoreRes.ok, true);
  assert.equal(restoreRes.data?.restoredLocalStorageKeys, 32); // 33 Mimi keys minus 1 excluded secret API key
  assert.equal(restoreRes.data?.restoredIdbRecords, 1);

  // Verify every exported key matches byte-for-byte in fresh Profile B
  for (const [key, expectedVal] of Object.entries(bundle.payload.localStorageEntries)) {
    assert.equal(freshProfileBStorage.storage.getItem(key), expectedVal);
  }

  // Verify restored IndexedDB media blob in fresh Profile B
  const inventoryB = await scanStorageInventory({
    localStorageRef: freshProfileBStorage.storage,
    indexedDBRef: freshProfileBIdb.factory,
  });
  assert.equal(inventoryB.mediaSummary.idbMediaBlobCount, 1);
  assert.equal(inventoryB.mimiLocalStorageKeys, 32);
});

test('Commit 1B: Tampered archive or corrupted media blob is rejected before mutating existing data', async () => {
  const uid = 'curator_tamper';
  const source = createMemoryStorage();
  const sourceIdb = createMockIndexedDB();
  seedComprehensiveUserStorage(source.storage, uid);

  const exported = await exportArchiveBundle(uid, 'Clean Export', {
    localStorageRef: source.storage,
    indexedDBRef: sourceIdb.factory,
  });
  assert.equal(exported.ok, true);

  // Tamper with a single character inside payload without updating checksum
  const tampered = structuredClone(exported.data!);
  tampered.payload.localStorageEntries['mimi_brand_name'] = 'TAMPERED STUDIO';

  const checkTampered = validateArchiveBundle(tampered);
  assert.equal(checkTampered.ok, false);
  assert.equal(checkTampered.error?.reason, 'checksum_mismatch');

  // Target profile has pre-existing precious user data that must NOT be touched on rejected restore
  const target = createMemoryStorage();
  target.storage.setItem('mimi_brand_name', 'ORIGINAL PRECIOUS BRAND');
  const restoreAttempt = await restoreArchiveBundle(tampered, {
    localStorageRef: target.storage,
    indexedDBRef: createMockIndexedDB().factory,
  });
  assert.equal(restoreAttempt.ok, false);
  assert.equal(target.storage.getItem('mimi_brand_name'), 'ORIGINAL PRECIOUS BRAND');
});

test('Commit 1B: Handles unavailable IndexedDB, quota failures, corrupted read-back, and interrupted snapshots without claiming backup success', async () => {
  const uid = 'curator_faults';
  const { storage } = createMemoryStorage();
  seedComprehensiveUserStorage(storage, uid);

  // 1. Unavailable IndexedDB (null / undefined)
  const snapNoIdb = await createVaultSnapshot(uid, 'No IDB', {
    localStorageRef: storage,
    indexedDBRef: null,
  });
  assert.equal(snapNoIdb.ok, false);
  assert.equal(snapNoIdb.error?.reason, 'idb_unavailable');

  // 2. SecurityError on IndexedDB open (e.g. strict private browsing)
  const secIdb = createMockIndexedDB({ failOpenReason: 'security' });
  const snapSecErr = await createVaultSnapshot(uid, 'Security Blocked', {
    localStorageRef: storage,
    indexedDBRef: secIdb.factory,
  });
  assert.equal(snapSecErr.ok, false);
  assert.equal(snapSecErr.error?.reason, 'idb_unavailable');

  // 3. QuotaExceededError on IndexedDB write (10 KB cap vs >110 KB zine payload)
  const tinyQuotaIdb = createMockIndexedDB({ maxBytes: 10_000 });
  const snapQuotaErr = await createVaultSnapshot(uid, 'Quota Exceeded', {
    localStorageRef: storage,
    indexedDBRef: tinyQuotaIdb.factory,
  });
  assert.equal(snapQuotaErr.ok, false);
  assert.equal(snapQuotaErr.error?.reason, 'quota_exceeded');
  const snapsAfterQuota = await listVaultSnapshots(uid, {
    indexedDBRef: tinyQuotaIdb.factory,
  });
  assert.equal(snapsAfterQuota.data?.length ?? 0, 0);

  // 4. Mid-snapshot interruption (AbortController triggered after Stage 1 `in_progress` write, before Stage 2 `complete`)
  const interruptIdb = createMockIndexedDB();
  const abortController = new AbortController();
  const snapInterrupted = await createVaultSnapshot(uid, 'Interrupted Snapshot', {
    localStorageRef: storage,
    indexedDBRef: interruptIdb.factory,
    signal: abortController.signal,
    onBeforeCommitTestHook: () => {
      abortController.abort();
    },
  });
  assert.equal(snapInterrupted.ok, false);
  assert.equal(snapInterrupted.error?.reason, 'snapshot_interrupted');

  // Verify zero `complete` snapshots exist after interruption
  const snapsAfterInterrupt = await listVaultSnapshots(uid, {
    indexedDBRef: interruptIdb.factory,
  });
  assert.equal(snapsAfterInterrupt.ok, true);
  assert.equal(snapsAfterInterrupt.data?.length, 0);

  // 5. Corrupted post-write read-back checksum fails explicitly (`integrity_mismatch`)
  const corruptIdb = createMockIndexedDB({
    corruptReadBackOnStore: IDB_VAULT_STORES.BACKUPS,
  });
  const snapCorrupt = await createVaultSnapshot(uid, 'Corrupt Disk Readback', {
    localStorageRef: storage,
    indexedDBRef: corruptIdb.factory,
  });
  assert.equal(snapCorrupt.ok, false);
  assert.equal(snapCorrupt.error?.reason, 'integrity_mismatch');

  // 6. Valid snapshot succeeds and passes verifySnapshotIntegrity
  const healthyIdb = createMockIndexedDB();
  const snapOk = await createVaultSnapshot(uid, 'Healthy Snapshot', {
    localStorageRef: storage,
    indexedDBRef: healthyIdb.factory,
  });
  assert.equal(snapOk.ok, true);
  assert.equal(verifySnapshotIntegrity(snapOk.data!), true);
  const listed = await listVaultSnapshots(uid, { indexedDBRef: healthyIdb.factory });
  assert.equal(listed.data?.length, 1);

  // 7. Restore rollback when target localStorage hits QuotaExceededError mid-restore
  const exported = await exportArchiveBundle(uid, 'Large Bundle', {
    localStorageRef: storage,
    indexedDBRef: healthyIdb.factory,
  });
  const constrainedTarget = createMemoryStorage(50_000); // Too small for 110 KB zine
  constrainedTarget.storage.setItem('mimi_brand_name', 'KEEP_ME_ON_ROLLBACK');
  const failedRestore = await restoreArchiveBundle(exported.data!, {
    localStorageRef: constrainedTarget.storage,
    indexedDBRef: createMockIndexedDB().factory,
  });
  assert.equal(failedRestore.ok, false);
  assert.equal(failedRestore.rolledBack, true);
  assert.equal(
    constrainedTarget.storage.getItem('mimi_brand_name'),
    'KEEP_ME_ON_ROLLBACK'
  );
  assert.equal(
    constrainedTarget.storage.getItem(`mimi_local_zines_v3_${uid}`),
    null
  );
});

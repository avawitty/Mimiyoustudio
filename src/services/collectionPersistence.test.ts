import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory } from 'fake-indexeddb';
import { fetchAuthoredCollection, importLegacyCollection, fetchWardrobeSnapshot, saveCollectionChanges, saveEditCompilation } from './collectionPersistence';
import { workspaceRecords, saveWorkspaceRecord } from './workspaceRecords';
import { getLocalSavedEdits, getLocalWardrobeItems, getLocalWardrobeCapsules } from './localArchive';
import type { WardrobeItem, WardrobeCapsule, EditReport } from '../types';
import { buildDefaultCompilation, buildCanonicalEditObjects } from '../utils/editIntelligenceDesk';

beforeEach(() => {
  Object.defineProperty(globalThis, 'indexedDB', { value: new IDBFactory(), configurable: true });
  const data = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value); },
    removeItem: (key: string) => { data.delete(key); }, get length() { return data.size; }, key: (index: number) => [...data.keys()][index] || null,
  } });
});
const garment = { id: 'garment_1', title: 'Authored coat', wearCount: 0, bookmarked: true, assetDataUrl: 'data:image/png;base64,AAA', observations: [{ id: 'obs_1', note: 'Personal textile observation' }], wearEvents: [{ id: 'wear_1', durationHours: 4 }], claims: [{ id: 'claim_1', statement: 'My evidence' }] } as unknown as WardrobeItem;
const capsule = { id: 'look_1', title: 'Authored look', theme: 'Daily uniform', itemIds: [garment.id], notes: 'Personal styling notes', createdAt: '2026-11-21', updatedAt: '2026-11-21' } as WardrobeCapsule;

test('Wardrobe and The Edit read identical garment and look records with full evidence and zero wear counts', async () => {
  await saveCollectionChanges('ghost_wardrobe', 'wardrobe', [], [garment]);
  await saveCollectionChanges('ghost_wardrobe', 'capsules', [], [capsule]);
  const snapshot = await fetchWardrobeSnapshot('ghost_wardrobe');
  assert.deepEqual(snapshot.items, [garment]);
  assert.deepEqual(snapshot.capsules, [capsule]);
  assert.equal(snapshot.looks[0].stylingNotes, capsule.notes);
  assert.deepEqual(snapshot.looks[0].itemIds, [garment.id]);
  assert.deepEqual(getLocalWardrobeItems('ghost_wardrobe'), [garment]);
  assert.deepEqual(getLocalWardrobeCapsules('ghost_wardrobe'), [capsule]);
  assert.equal((await fetchWardrobeSnapshot('ghost_other')).items.length, 0);
});

test('unscoped browser records are not silently assigned to an account and originals survive import', async () => {
  const raw = JSON.stringify([garment]); localStorage.setItem('mimi_wardrobe_items', raw);
  assert.deepEqual(await fetchAuthoredCollection('ghost_import_a', 'wardrobe'), []);
  assert.deepEqual(await fetchAuthoredCollection('ghost_import_b', 'wardrobe'), []);
  assert.deepEqual(await importLegacyCollection('ghost_import_a', 'wardrobe'), [garment]);
  assert.equal(localStorage.getItem('mimi_wardrobe_items'), raw);
  await assert.rejects(importLegacyCollection('ghost_import_b', 'wardrobe'), /another account/);
  assert.deepEqual(await fetchAuthoredCollection('ghost_import_b', 'wardrobe'), []);
});

test('legacy import ownership is atomic across concurrent account imports', async () => {
  localStorage.setItem('mimi_wardrobe_items_v1', JSON.stringify([garment]));
  const results = await Promise.allSettled([importLegacyCollection('ghost_atomic_a', 'wardrobe'), importLegacyCollection('ghost_atomic_b', 'wardrobe')]);
  assert.equal(results.filter(result => result.status === 'fulfilled').length, 1);
  const a = await fetchAuthoredCollection('ghost_atomic_a', 'wardrobe');
  const b = await fetchAuthoredCollection('ghost_atomic_b', 'wardrobe');
  assert.equal(a.length + b.length, 1);
});

test('both historical Wardrobe keys and the saved-look key migrate without losing item relationships', async () => {
  localStorage.setItem('mimi_wardrobe_items', JSON.stringify([garment]));
  localStorage.setItem('mimi_wardrobe_items_v1', JSON.stringify([{ ...garment, id: 'garment_2' }]));
  localStorage.setItem('mimi_wardrobe_looks_v1', JSON.stringify([{ id: 'legacy_look', title: 'Legacy', itemIds: [garment.id], stylingNotes: 'Original note', createdAt: '2026-11-20' }]));
  const items = await importLegacyCollection('ghost_aliases', 'wardrobe');
  await importLegacyCollection('ghost_aliases', 'capsules');
  assert.equal(items.length, 2);
  const snapshot = await fetchWardrobeSnapshot('ghost_aliases');
  assert.equal(snapshot.looks[0].stylingNotes, 'Original note');
  assert.deepEqual(snapshot.looks[0].itemIds, [garment.id]);
});

test('removing the final item retains an intentional empty collection rather than reseeding defaults', async () => {
  await saveCollectionChanges('ghost_empty', 'wardrobe', [], [garment]);
  await saveCollectionChanges('ghost_empty', 'wardrobe', [garment], []);
  assert.deepEqual(await fetchAuthoredCollection('ghost_empty', 'wardrobe'), []);
  assert.deepEqual(getLocalWardrobeItems('ghost_empty'), []);
});

test('Edit saves full reports, registry relationships and the same account-scoped reader cache without a twenty-report cap', async () => {
  const uid = 'ghost_full_edit';
  const objects = buildCanonicalEditObjects().slice(0, 2);
  objects[0] = { ...objects[0], notes: 'Authored curatorial dossier note' };
  const compilation = { ...buildDefaultCompilation(objects), thesis: 'Authored editorial thesis', relationshipIds: ['rel_personal'], commentaryIds: ['comment_personal'] };
  const report = { id: compilation.id, ownerId: uid, title: compilation.title, editorialThesis: compilation.thesis, motifs: [{ id: 'motif_personal', commentary: 'Full commentary' }] } as unknown as EditReport;
  await saveEditCompilation(uid, compilation, objects, report);
  assert.deepEqual((await fetchAuthoredCollection(uid, 'editCompilations'))[0], compilation);
  assert.equal((await fetchAuthoredCollection<any>(uid, 'editObjects')).find(value => value.id === objects[0].id).notes, objects[0].notes);
  for (let i = 0; i < 24; i++) await saveWorkspaceRecord(uid, 'editReports', { ...report, id: `report_${i}` });
  assert.equal((await fetchAuthoredCollection(uid, 'editReports')).length, 25);
  assert.equal(getLocalSavedEdits(uid).length, 25);
  assert.deepEqual(getLocalSavedEdits('ghost_unrelated'), []);
});

test('legacy Edit report import binds the actual owner and does not overwrite an existing authored report', async () => {
  localStorage.setItem('mimi_saved_edit_reports_v1', JSON.stringify([{ id: 'legacy_report', ownerId: 'curator_desk', title: 'Legacy report' }]));
  const reports = await importLegacyCollection<any>('ghost_report_owner', 'editReports');
  assert.equal(reports[0].ownerId, 'ghost_report_owner');
  localStorage.setItem('mimi_saved_edit_reports_v1', JSON.stringify([{ id: 'legacy_report', ownerId: 'curator_desk', title: 'Old duplicate' }]));
  assert.equal((await importLegacyCollection<any>('ghost_report_owner', 'editReports'))[0].title, 'Legacy report');
});

test('view-specific change tokens reject stale edits even if a background reader refreshed the shared cache', async () => {
  const uid = 'ghost_change_tokens';
  let observed: string | null = null;
  await saveWorkspaceRecord(uid, 'wardrobe', garment, { expectedChangeId: null, onCommitted: record => { observed = record.changeId; } });
  const oldToken = observed;
  await saveWorkspaceRecord(uid, 'wardrobe', { ...garment, title: 'Newer dossier' });
  await fetchAuthoredCollection(uid, 'wardrobe');
  await assert.rejects(saveWorkspaceRecord(uid, 'wardrobe', { ...garment, title: 'Stale form' }, { expectedChangeId: oldToken }), /another tab/);
  assert.equal((await workspaceRecords.records(uid, 'wardrobe'))[0].data.title, 'Newer dossier');
});

test('sending selected garments to The Edit preserves existing editorial work and binds source dossiers before navigation', async () => {
  const { bridgeWardrobeToEdit } = await import('./collectionPersistence');
  const uid = 'ghost_bridge_edit';
  const compilation = { ...buildDefaultCompilation([]), thesis: 'Keep my thesis', objectIds: ['existing_reference'] };
  await saveWorkspaceRecord(uid, 'editCompilations', { id: 'current_edit', compilation, pendingTension: 'Unfinished note' });
  await bridgeWardrobeToEdit(uid, [garment]);
  const current = (await fetchAuthoredCollection<any>(uid, 'editCompilations')).find(value => value.id === 'current_edit');
  assert.equal(current.compilation.thesis, 'Keep my thesis');
  assert.equal(current.pendingTension, 'Unfinished note');
  assert.deepEqual(current.compilation.objectIds, ['existing_reference', `dossier_w_${garment.id}`]);
  const object = (await fetchAuthoredCollection<any>(uid, 'editObjects'))[0];
  assert.deepEqual(object.sourceIds, [garment.id]);
  assert.equal(object.attributes.wearCount, 0);
});

test('a working compilation persists referenced example dossiers before relying on their IDs', async () => {
  const uid = 'ghost_referenced_defaults';
  const objects = buildCanonicalEditObjects().slice(0, 2);
  const observed = new Map<string, string | null>();
  await saveCollectionChanges(uid, 'editObjects', objects, objects, observed, [objects[0].id]);
  const saved = await fetchAuthoredCollection<any>(uid, 'editObjects');
  assert.deepEqual(saved.map(value => value.id), [objects[0].id]);
  assert.equal(saved[0].notes, objects[0].notes);
});

test('explicit import restores edited legacy dossiers even after a working compilation seeded defaults', async () => {
  const defaults = buildCanonicalEditObjects();
  const original = { ...defaults[0], title: 'My customized dossier', notes: 'Authored before migration' };
  localStorage.setItem('mimi_edit_objects_registry_v2', JSON.stringify([original]));
  await saveWorkspaceRecord('ghost_seed_collision', 'editObjects', defaults[0]);
  const imported = await importLegacyCollection('ghost_seed_collision', 'editObjects');
  assert.deepEqual(imported.find(value => value.id === original.id), original);
  assert.equal(localStorage.getItem('mimi_edit_objects_registry_v2'), JSON.stringify([original]));
});

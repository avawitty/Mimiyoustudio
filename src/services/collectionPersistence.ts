import { workspaceRecords, saveWorkspaceRecord } from './workspaceRecords';
import type { RecordFamily } from './durableRecords';
import type { WardrobeItem, WardrobeCapsule, WardrobeLook, EditReport } from '../types';
import { buildCanonicalEditObjects, buildDefaultCompilation, type EditObject, type EditCompilation } from '../utils/editIntelligenceDesk';
import { recordLocalStore } from './recordLocalStore';
import { recordKey } from './durableRecords';
import { safeStorageSet } from './localArchive';

export const legacyCollectionKeys = {
  wardrobe: ['mimi_wardrobe_items', 'mimi_wardrobe_items_v1'],
  capsules: ['mimi_wardrobe_capsules', 'mimi_wardrobe_looks_v1'],
  editObjects: ['mimi_edit_objects_registry_v2'],
  editCompilations: ['mimi_edit_compilations_v2'],
  editReports: ['mimi_saved_edit_reports_v1', 'mimi_saved_edits_v1_ghost_user'],
  editObservations: ['mimi_taste_graph_enriched_observations_v1'],
} as const;
export type CollectionFamily = keyof typeof legacyCollectionKeys;
const ownerKey = (family: CollectionFamily) => `mimi_legacy_owner_v1_${family}`;
export const scopedCollectionKey = (uid: string, family: string) => `mimi_collection_v1_${encodeURIComponent(uid)}_${family}`;

export function readLegacyCollection<T extends { id: string }>(family: CollectionFamily): T[] {
  const byId = new Map<string, T>();
  for (const key of legacyCollectionKeys[family]) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      const values = Array.isArray(parsed) ? parsed : parsed?.id ? [parsed] : [];
      for (const item of values as any[]) if (item && typeof item.id === 'string' && !byId.has(item.id)) byId.set(item.id, family === 'capsules' ? { ...item, theme: item.theme || item.stylingNotes || '', notes: item.notes || item.stylingNotes, updatedAt: item.updatedAt || item.createdAt } : item);
    } catch {
      // Skip corrupted legacy cache entries instead of crashing boot
    }
  }
  return [...byId.values()];
}
export function legacyAvailable(uid: string, family: CollectionFamily): boolean {
  const owner = localStorage.getItem(ownerKey(family));
  return (!owner || owner === uid) && readLegacyCollection(family).length > 0;
}
function readScoped<T>(uid: string, family: string): T[] {
  try {
    const raw = localStorage.getItem(scopedCollectionKey(uid, family));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
const MAX_INLINE_CACHE_CHARS = 1_600_000;
const MAX_INLINE_IMAGE_FOR_CACHE = 40_000;

export function compactCollectionForLocalCache<T>(family: string, values: T[]): T[] {
  if (family !== 'wardrobe') return values;
  return values.map((entry: any) => {
    if (!entry || typeof entry !== 'object') return entry;
    const compactImage = (val: unknown): string | undefined => {
      if (typeof val !== 'string' || !val) return undefined;
      if (val.startsWith('data:') && val.length > MAX_INLINE_IMAGE_FOR_CACHE) return undefined;
      return val;
    };
    const nextImages = Array.isArray(entry.images)
      ? entry.images.map((img: any) => ({
          ...img,
          url: compactImage(img?.url) || '',
        }))
      : entry.images;
    return {
      ...entry,
      imageUrl: compactImage(entry.imageUrl) || '',
      assetDataUrl: compactImage(entry.assetDataUrl),
      images: nextImages,
    };
  });
}

const inFlightCollectionFetches = new Map<string, Promise<unknown[]>>();
const lastCollectionCacheFingerprint = new Map<string, string>();

function fingerprintCollectionJson(raw: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  const len = raw.length;
  const step = len <= 16_384 ? 1 : Math.max(64, Math.floor(len / 512));
  for (let i = 0; i < len; i += step) {
    const ch = raw.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${len}:${(h1 >>> 0).toString(16)}_${(h2 >>> 0).toString(16)}`;
}

/** Releases in-memory collection cache fingerprints so recovery handlers clear all module-level caches. */
export function clearCollectionCacheMemo(): void {
  lastCollectionCacheFingerprint.clear();
}

function cacheCollection(
  uid: string,
  family: string,
  values: unknown[],
  options?: { emitEvent?: boolean }
) {
  // Compatibility caches are never authoritative and never overwrite unscoped originals.
  const key = scopedCollectionKey(uid, family);
  const fullJson = JSON.stringify(values);
  const nextFingerprint = fingerprintCollectionJson(fullJson);
  const changed = lastCollectionCacheFingerprint.get(key) !== nextFingerprint;
  let storedJson = fullJson;
  if (changed) {
    let writeResult =
      fullJson.length <= MAX_INLINE_CACHE_CHARS
        ? safeStorageSet(key, fullJson)
        : { ok: false as const };
    if (!writeResult.ok) {
      const compacted = compactCollectionForLocalCache(family, values);
      storedJson = JSON.stringify(compacted);
      safeStorageSet(key, storedJson);
    }
    if (family === 'editReports') safeStorageSet(`mimi_saved_edits_v1_${uid}`, storedJson);
    if (lastCollectionCacheFingerprint.size > 32) {
      const oldestKey = lastCollectionCacheFingerprint.keys().next().value;
      if (oldestKey) lastCollectionCacheFingerprint.delete(oldestKey);
    }
    lastCollectionCacheFingerprint.set(key, nextFingerprint);
  }
  if (options?.emitEvent !== false && changed && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('mimi:collections-hydrated', { detail: { uid, family } }));
  }
}

export async function fetchAuthoredCollection<T extends { id: string }>(
  uid: string,
  family: CollectionFamily,
  options?: { emitEvent?: boolean }
): Promise<T[]> {
  const inflightKey = `${uid}:${family}`;
  const existing = inFlightCollectionFetches.get(inflightKey);
  if (existing) {
    return (await existing) as T[];
  }
  const run = (async (): Promise<T[]> => {
    const legacy = localStorage.getItem(ownerKey(family)) === uid ? readLegacyCollection<T>(family) : [];
    const scoped = readScoped<T>(uid, family);
    const source = new Map(legacy.map(value => [value.id, value]));
    scoped.forEach(value => source.set(value.id, value));
    const values = await workspaceRecords.list<T>(uid, family, [...source.values()]);
    cacheCollection(uid, family, values, options);
    return values;
  })();
  inFlightCollectionFetches.set(inflightKey, run as Promise<unknown[]>);
  try {
    return await run;
  } finally {
    if (inFlightCollectionFetches.get(inflightKey) === run) {
      inFlightCollectionFetches.delete(inflightKey);
    }
  }
}

/** Unscoped old records have no provable account owner; import is an explicit in-app action. */
export async function importLegacyCollection<T extends { id: string }>(uid: string, family: CollectionFamily): Promise<T[]> {
  const owner = localStorage.getItem(ownerKey(family));
  if (owner && owner !== uid) throw new Error('This browser archive has already been imported into another account.');
  // Claim unowned legacy data atomically across tabs before any account copy is made.
  await recordLocalStore.update('__legacy_owners__', family, 'owner', previous => {
    if (previous && previous.data.owner !== uid) throw new Error('This browser archive belongs to another account.');
    return previous || { mutationId: recordKey('__legacy_owners__', family, 'owner'), uid: '__legacy_owners__', recordFamily: family, id: 'owner', data: { owner: uid }, revision: 0, changeId: crypto.randomUUID(), writerId: 'legacy-ownership', pending: false, deleted: false, createdAt: Date.now() };
  });
  const existing = await fetchAuthoredCollection<T>(uid, family);
  const known = new Map((await workspaceRecords.records(uid, family)).map(record => [record.id, record]));
  const defaults = new Map(family === 'editObjects' ? buildCanonicalEditObjects().map(value => [value.id, JSON.stringify(value)]) : []);
  for (const value of readLegacyCollection<T>(family)) {
    const previous = known.get(value.id);
    const isUnmodifiedDefault = previous && !previous.deleted && defaults.get(value.id) === JSON.stringify(previous.data);
    if (!previous || isUnmodifiedDefault) await saveWorkspaceRecord(uid, family, { ...value, ...('ownerId' in value ? { ownerId: uid } : {}) }, { expectedChangeId: previous?.changeId || null });
  }
  const claim = safeStorageSet(ownerKey(family), uid);
  if (!claim.ok) throw new Error('Could not record import ownership. Free device storage before retrying.');
  const imported = await fetchAuthoredCollection<T>(uid, family);
  return imported.length ? imported : existing;
}

export async function saveCollectionChanges<T extends { id: string }>(uid: string, family: RecordFamily, previous: T[], next: T[], observed?: Map<string, string | null>, forceIds: string[] = []): Promise<void> {
  const before = new Map(previous.map(value => [value.id, JSON.stringify(value)]));
  const remaining = new Set(next.map(value => value.id));
  for (const value of next) if (before.get(value.id) !== JSON.stringify(value) || forceIds.includes(value.id)) await saveWorkspaceRecord(uid, family, value, observed ? { expectedChangeId: observed.get(value.id) || null, onCommitted: record => observed.set(value.id, record.changeId) } : undefined);
  for (const value of previous) if (!remaining.has(value.id)) await workspaceRecords.save(uid, family, value, true, observed ? { expectedChangeId: observed.get(value.id) || null, onCommitted: record => observed.set(value.id, record.changeId) } : undefined);
  const canonical = (await workspaceRecords.records(uid, family, false)).filter(record => !record.deleted).map(record => record.data);
  cacheCollection(uid, family, canonical);
}

export async function fetchWardrobeSnapshot(uid: string): Promise<{ items: WardrobeItem[]; capsules: WardrobeCapsule[]; looks: WardrobeLook[] }> {
  const [items, rawCapsules] = await Promise.all([
    fetchAuthoredCollection<WardrobeItem>(uid, 'wardrobe'), fetchAuthoredCollection<WardrobeCapsule>(uid, 'capsules'),
  ]);
  const capsules = rawCapsules.map(value => ({ ...value, theme: value.theme || (value as unknown as WardrobeLook).stylingNotes || '', updatedAt: value.updatedAt || value.createdAt }));
  return { items, capsules, looks: capsules.map(value => ({ id: value.id, title: value.title, itemIds: value.itemIds, stylingNotes: value.notes || value.theme, createdAt: value.createdAt, starTag: value.starTag })) };
}
export async function saveEditCompilation(uid: string, compilation: EditCompilation, objects: EditObject[], report: EditReport, objectsAlreadySaved = false) {
  // Registry objects commit first; a completed compilation cannot point at unsaved evidence.
  for (const object of objectsAlreadySaved ? [] : objects) await saveWorkspaceRecord(uid, 'editObjects', object);
  await saveWorkspaceRecord(uid, 'editCompilations', compilation);
  await saveWorkspaceRecord(uid, 'editReports', { ...report, ownerId: uid });
  await fetchAuthoredCollection<EditReport>(uid, 'editReports');
}

/** Commit the selected garment snapshots and their compilation links before changing chambers. */
export async function bridgeWardrobeToEdit(uid: string, items: WardrobeItem[]): Promise<void> {
  const objects = await fetchAuthoredCollection<EditObject>(uid, 'editObjects');
  const known = new Set(objects.map(object => object.id));
  const objectIds: string[] = [];
  for (const item of items) {
    const id = `dossier_w_${item.id}`; objectIds.push(id);
    if (known.has(id)) continue;
    const isConsidering = item.status === 'considering' || item.status === 'wishlist';
    const claimText = isConsidering
      ? 'Sourcing reference in Thimble — not yet owned; 0 personal wears.'
      : `${item.wearCount} wears recorded in the owner's Wardrobe ledger.`;
    const object: EditObject = {
      id, kind: 'product', title: item.title, sourceIds: [item.id], collectionIds: ['col_live_wardrobe'],
      mediaIds: [`media_w_${item.id}`], mediaUrl: item.assetDataUrl || item.imageUrl || '',
      category: item.category, brandOrMaker: item.brandOrMaker, materials: item.materials || item.fiber,
      color: item.color, starTag: item.starTag, attributes: { wearCount: item.wearCount, purchasePrice: item.purchasePrice, condition: item.condition },
      semioticTags: item.starTag ? [item.starTag] : [], ownershipStatus: isConsidering ? 'desired' : 'owned',
      evidenceIds: [`ev_w_${item.id}`], evidenceRecords: [{ id: `ev_w_${item.id}`, kind: 'source_citation', claim: claimText, sourceCitation: 'Mimi Wardrobe' }],
      commerceOfferIds: [], commerceOffers: [], verificationStatus: item.sourcingHistory?.receiptVerified ? 'verified' : 'unverified',
      provenance: { uploader: uid, collection: 'Wardrobe', captureDate: item.createdAt, sourcePermissions: 'Owner-selected reference', whySaved: item.makerProvenanceNotes, sourceEcosystemKind: 'wardrobe' },
      notes: item.stylingNotes,
    };
    await saveWorkspaceRecord(uid, 'editObjects', object);
    objects.push(object);
  }
  const saved = await workspaceRecords.list<any>(uid, 'editCompilations');
  const current = saved.find(value => value.id === 'current_edit');
  const compilation = current?.compilation || buildDefaultCompilation(objects);
  await saveWorkspaceRecord(uid, 'editCompilations', {
    ...(current || {}), id: 'current_edit', compilation: { ...compilation, objectIds: [...new Set([...compilation.objectIds, ...objectIds])] },
  });
}

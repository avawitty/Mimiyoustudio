import { isConstrainedMobileBrowser } from '../utils/mobileRuntime';

/** Per-record persistence. Local writes commit before cloud work; deletions remain recoverable. */
export type RecordFamily = 'issues' | 'revisions' | 'worktable' | 'pocket' | 'folders' | 'wardrobe' | 'capsules' | 'wardrobeDrafts' | 'editObjects' | 'editCompilations' | 'editReports' | 'editObservations' | 'treatmentRecipes' | 'semioticSlips' | 'idiolect' | 'loomCampaigns' | 'loomDoctrines' | 'loomAudiences' | 'foundryPlates' | 'foundryMotifs' | 'dolls';
export interface DurableRecord<T = any> {
  mutationId: string;
  uid: string;
  recordFamily: RecordFamily;
  id: string;
  data: T;
  revision: number;
  changeId: string;
  writerId: string;
  pending: boolean;
  deleted: boolean;
  createdAt: number;
}
export interface RecordLocalStore {
  get?(uid: string, family: RecordFamily, id: string): Promise<DurableRecord | null>;
  list(uid: string, family: RecordFamily): Promise<DurableRecord[]>;
  update(uid: string, family: RecordFamily, id: string, change: (previous: DurableRecord | null) => DurableRecord): Promise<DurableRecord>;
}
export interface RecordCloudStore {
  available(uid: string): boolean;
  get?(uid: string, family: RecordFamily, id: string): Promise<DurableRecord | null>;
  list(uid: string, family: RecordFamily, knownLocal?: ReadonlyMap<string, DurableRecord>): Promise<DurableRecord[]>;
  save(record: DurableRecord): Promise<number>;
}
export interface RecordSaveStatus {
  uid: string; family: RecordFamily; id?: string; state: 'saving' | 'local' | 'synced' | 'failed'; message?: string;
}
export interface RecordSaveOptions {
  expectedChangeId: string | null;
  onCommitted?: (record: DurableRecord) => void;
}
export class RecordConflictError extends Error {
  constructor() { super('A newer account save exists. Your changes remain saved on this device. Load the account version to resolve the conflict.'); }
}
export const recordKey = (uid: string, family: RecordFamily, id: string) =>
  `mimi_record_v1_${encodeURIComponent(uid)}_${family}_${encodeURIComponent(id)}`;
const copy = <T>(value: T): T => {
  if (typeof structuredClone === 'function') {
    try {
      return structuredClone(value);
    } catch {
      // Fall back to JSON round-trip if value contains non-cloneable fields
    }
  }
  return JSON.parse(JSON.stringify(value));
};

/** Fast, low-allocation structural fingerprint that avoids multi-MB string allocations for embedded media. */
export function fingerprintRecordData(value: unknown): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  const mix = (str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      const ch = str.charCodeAt(i);
      h1 ^= ch;
      h1 = Math.imul(h1, 0x01000193);
      h2 ^= ch + i;
      h2 = Math.imul(h2, 0x85ebca6b);
    }
  };
  const visit = (v: unknown, depth: number) => {
    if (depth > 24) { mix('|D'); return; }
    if (v === null) { mix('N'); return; }
    if (v === undefined) { mix('U'); return; }
    const t = typeof v;
    if (t === 'string') {
      const s = v as string;
      if (s.length > 4096) {
        // Hash length + head + middle + tail slices instead of scanning 10MB base64 strings
        const mid = s.length >> 1;
        mix(`S:${s.length}:${s.slice(0, 256)}:${s.slice(mid - 128, mid + 128)}:${s.slice(-256)}`);
      } else {
        mix(`s:${s.length}:${s}`);
      }
      return;
    }
    if (t === 'number' || t === 'boolean') { mix(`${t[0]}:${String(v)}`); return; }
    if (Array.isArray(v)) {
      mix(`A:${v.length}[`);
      for (let i = 0; i < v.length; i += 1) visit(v[i], depth + 1);
      mix(']');
      return;
    }
    if (t === 'object') {
      const obj = v as Record<string, unknown>;
      const keys = Object.keys(obj);
      mix(`O:${keys.length}{`);
      for (let i = 0; i < keys.length; i += 1) {
        const k = keys[i];
        const val = obj[k];
        if (val === undefined) continue;
        mix(`${k}=`);
        visit(val, depth + 1);
      }
      mix('}');
    }
  };
  visit(value, 0);
  return `${(h1 >>> 0).toString(16)}_${(h2 >>> 0).toString(16)}`;
}

export class DurableRecordRepository {
  private queues = new Map<string, Promise<unknown>>();
  private seen = new Map<string, string>();
  private blocked = new Set<string>();
  private timers = new Map<string, ReturnType<typeof setTimeout>>();
  private writerId = crypto.randomUUID();
  constructor(private local: RecordLocalStore, private cloud: RecordCloudStore, private notify: (status: RecordSaveStatus) => void = () => {}, private normalize: (data: any) => Promise<any> = async data => data) {}
  private ordered<T>(key: string, run: () => Promise<T>): Promise<T> {
    const next = (this.queues.get(key) || Promise.resolve()).catch(() => {}).then(run);
    this.queues.set(key, next);
    return next;
  }
  private status(uid: string, family: RecordFamily, state: RecordSaveStatus['state'], error?: unknown, id?: string) {
    this.notify({ uid, family, id, state, message: error instanceof Error ? error.message : undefined });
  }
  async records(uid: string, family: RecordFamily, observe = true): Promise<DurableRecord[]> {
    const records = await this.local.list(uid, family);
    if (observe) records.forEach(r => this.seen.set(r.mutationId, r.changeId));
    return records;
  }
  /** Reads a single record locally, falling back to a single-document cloud read instead of scanning the whole collection. */
  async getOne<T extends { id: string }>(uid: string, family: RecordFamily, id: string): Promise<DurableRecord<T> | null> {
    const key = recordKey(uid, family, id);
    const local = await this.getLocalRecord(uid, family, id);
    if (local) {
      this.seen.set(key, local.changeId);
      return local as DurableRecord<T>;
    }
    if (!this.cloud.available(uid)) return null;
    if (typeof this.cloud.get === 'function') {
      const remote = await this.cloud.get(uid, family, id);
      if (!remote) return null;
      const saved = await this.local.update(uid, family, id, previous =>
        previous && (previous.pending || previous.revision >= remote.revision)
          ? previous
          : { ...remote, mutationId: key, pending: false }
      );
      this.seen.set(key, saved.changeId);
      return saved as DurableRecord<T>;
    }
    const items = await this.list<T>(uid, family);
    const found = items.find(item => item.id === id);
    if (!found) return null;
    const after = await this.getLocalRecord(uid, family, id);
    if (after) this.seen.set(key, after.changeId);
    return (after as DurableRecord<T>) || null;
  }
  async list<T extends { id: string }>(uid: string, family: RecordFamily, legacy: T[] = []): Promise<T[]> {
    return this.ordered(`list:${uid}:${family}`, async () => {
      let local = await this.local.list(uid, family);
      const byId = new Map(local.map(r => [r.id, r]));
      let remoteRead = !this.cloud.available(uid);
      let readError: unknown;
      if (this.cloud.available(uid)) {
        try {
          for (const remote of await this.cloud.list(uid, family, byId)) {
            const current = byId.get(remote.id);
            // Skip redundant readwrite IDB transactions when local state already matches the remote snapshot.
            if (
              current &&
              !current.pending &&
              current.revision >= remote.revision &&
              (current.revision > remote.revision ||
                (current.changeId === remote.changeId && current.deleted === remote.deleted))
            ) {
              continue;
            }
            // Pending local work always survives an older/newer server snapshot.
            if (!current || !current.pending) {
              const saved = await this.local.update(uid, family, remote.id, previous => previous && (previous.pending || previous.revision >= remote.revision) ? previous : { ...remote, mutationId: recordKey(uid, family, remote.id), pending: false });
              byId.set(saved.id, saved);
            }
          }
          remoteRead = true;
        } catch (error) { readError = error; this.status(uid, family, 'failed', error, 'collection'); }
      }
      if (readError && !local.length && !legacy.length) throw readError;
      // A failed read cannot prove a remote collection is empty. Display legacy data
      // without marking it for upload until the account has been read successfully.
      for (const item of legacy) {
        const existing = byId.get(item.id);
        // Only an explicitly marked lossy migration may be upgraded by a complete original.
        const upgrade = existing && !existing.deleted && existing.data?.__mimiLegacySummary === true && !(item as any).__mimiLegacySummary;
        if (existing && !upgrade) continue;
        if (!remoteRead) continue;
        try {
          const normalized = await this.normalize(item);
          const saved = await this.local.update(uid, family, item.id, previous => {
            if (previous && !(upgrade && !previous.deleted && previous.data?.__mimiLegacySummary === true)) return previous;
            return { ...this.newRecord(uid, family, item.id, normalized), revision: previous?.revision || 0 };
          });
          byId.set(saved.id, saved);
        } catch (error) { this.status(uid, family, 'failed', error, item.id); }
      }
      // A concurrent edit/sync can complete while the collection request is in flight.
      local = await this.local.list(uid, family);
      local.forEach(r => this.seen.set(r.mutationId, r.changeId));
      const values = new Map<string, T>(legacy.map(item => [item.id, item]));
      local.forEach(r => { if (r.deleted) values.delete(r.id); else values.set(r.id, r.data); });
      if (remoteRead) {
        this.status(uid, family, local.some(r => r.pending) || !this.cloud.available(uid) ? 'local' : 'synced', undefined, 'collection');
        void this.retry(uid, family).catch(error => this.status(uid, family, 'failed', error, 'collection'));
      }
      return Array.from(values.values());
    });
  }
  private newRecord(uid: string, family: RecordFamily, id: string, data: unknown, alreadyCloned = false): DurableRecord {
    return { mutationId: recordKey(uid, family, id), uid, recordFamily: family, id, data: alreadyCloned ? data : copy(data), revision: 0,
      changeId: crypto.randomUUID(), writerId: this.writerId, pending: true, deleted: false, createdAt: Date.now() };
  }
  async save<T extends { id: string }>(uid: string, family: RecordFamily, data: T, deleted = false, options?: RecordSaveOptions): Promise<T> {
    if (!uid || !data.id) throw new Error('A record must belong to an account and have an ID.');
    const key = recordKey(uid, family, data.id);
    const snapshot = copy(data);
    const snapshotHash = options ? fingerprintRecordData(snapshot) : '';
    const expected = this.seen.get(key);
    this.status(uid, family, 'saving', undefined, data.id);
    let committed: DurableRecord;
    try {
      await this.local.update(uid, family, data.id, previous => {
        if (options && previous && previous.deleted === deleted && fingerprintRecordData(previous.data) === snapshotHash) return previous;
        if (options ? (previous?.changeId || null) !== options.expectedChangeId : previous && expected && previous.changeId !== expected && previous.writerId !== this.writerId) throw new Error('This item changed in another tab. Your current edits remain in this view; refresh before saving again.');
        return { ...this.newRecord(uid, family, data.id, snapshot, true), revision: previous?.revision || 0, deleted };
      }).then(record => { committed = record; this.seen.set(key, record.changeId); options?.onCommitted?.(record); });
    } catch (error) { this.status(uid, family, 'failed', error, data.id); throw error; }
    this.status(uid, family, committed!.pending ? 'local' : 'synced', undefined, data.id);
    if (!committed!.pending) return snapshot;
    // Saving on this device succeeds independently of network availability.
    clearTimeout(this.timers.get(key));
    this.timers.set(key, setTimeout(() => {
      this.timers.delete(key);
      void this.sync(uid, family, data.id).catch(error => this.status(uid, family, 'failed', error, data.id));
    }, 1200));
    return snapshot;
  }
  private async getLocalRecord(uid: string, family: RecordFamily, id: string): Promise<DurableRecord | null> {
    if (typeof this.local.get === 'function') {
      return await this.local.get(uid, family, id);
    }
    return (await this.local.list(uid, family)).find(r => r.id === id) || null;
  }
  private sync(uid: string, family: RecordFamily, id: string): Promise<void> {
    const key = recordKey(uid, family, id);
    return this.ordered(key, async () => {
      if (!this.cloud.available(uid) || this.blocked.has(key)) return;
      const record = await this.getLocalRecord(uid, family, id);
      if (!record?.pending) return;
      try {
        const revision = await this.cloud.save(record);
        const saved = await this.local.update(uid, family, id, latest => {
          if (!latest) throw new Error('The saved record is unavailable.');
          if (latest.revision > revision) return latest;
          return { ...latest, revision: Math.max(latest.revision, revision), pending: latest.changeId === record.changeId ? false : latest.pending };
        });
        this.status(uid, family, saved.pending ? 'local' : 'synced', undefined, id);
      } catch (error) {
        if (error instanceof RecordConflictError) this.blocked.add(key);
        this.status(uid, family, 'failed', error, id);
      }
    });
  }
  async retry(uid: string, family: RecordFamily): Promise<void> {
    // Extract only lightweight (id, mutationId) tuples so decoded multi-MB payloads
    // can be GC'd immediately before each record is synced one-by-one.
    const pendingItems = (await this.local.list(uid, family))
      .filter(r => r.pending)
      .map(r => ({ id: r.id, mutationId: r.mutationId }));
    if (pendingItems.length === 0) return;
    const concurrency = isConstrainedMobileBrowser() ? 1 : Math.min(4, pendingItems.length);
    let cursor = 0;
    await Promise.all(Array.from({ length: concurrency }, async () => {
      while (cursor < pendingItems.length) {
        const item = pendingItems[cursor++];
        clearTimeout(this.timers.get(item.mutationId)); this.timers.delete(item.mutationId);
        await this.sync(uid, family, item.id);
      }
    }));
  }
  /** Explicit remote acknowledgement; unlike retry(), local preservation is not sufficient. */
  async confirmSynced(uid: string, family: RecordFamily, id: string, expectedChangeId?: string): Promise<string> {
    const before = await this.getLocalRecord(uid, family, id);
    if (!before || before.deleted) throw new Error('The source record is unavailable. Retain your draft and retry.');
    if (expectedChangeId && before.changeId !== expectedChangeId) throw new Error('The reviewed revision changed before confirmation. Review it again.');
    if (!this.cloud.available(uid)) throw new Error('Account sync is unavailable. This record remains saved on this device.');
    clearTimeout(this.timers.get(before.mutationId)); this.timers.delete(before.mutationId);
    await this.sync(uid, family, id);
    const after = await this.getLocalRecord(uid, family, id);
    if (!after || after.pending || after.deleted || after.changeId !== before.changeId) throw new Error('The exact source revision is not confirmed in this account. Resolve sync or concurrent changes before publishing.');
    return after.changeId;
  }
  async remove(uid: string, family: RecordFamily, id: string): Promise<void> {
    const record = await this.getLocalRecord(uid, family, id);
    if (!record || record.deleted) return;
    await this.save(uid, family, record.data, true);
  }
  async restore(uid: string, family: RecordFamily, id: string): Promise<void> {
    const record = await this.getLocalRecord(uid, family, id);
    if (record?.deleted) await this.save(uid, family, record.data, false);
  }
  async useAccountVersion(uid: string, family: RecordFamily, id: string): Promise<void> {
    return this.ordered(recordKey(uid, family, id), async () => {
    const remote = typeof this.cloud.get === 'function'
      ? await this.cloud.get(uid, family, id)
      : (await this.cloud.list(uid, family)).find(r => r.id === id) || null;
    if (!remote) throw new Error('No account version is available. Your local work is retained.');
    // Local adapter archives the previous value transactionally before replacement.
    const saved = await this.local.update(uid, family, id, () => ({ ...remote, mutationId: recordKey(uid, family, id), pending: false }));
    this.seen.set(saved.mutationId, saved.changeId);
    this.blocked.delete(saved.mutationId);
    this.status(uid, family, 'synced', undefined, id);
    });
  }
}

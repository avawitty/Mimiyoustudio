import { useEffect, useRef, useState } from 'react';
import { fetchAuthoredCollection, importLegacyCollection, legacyAvailable, saveCollectionChanges, type CollectionFamily } from '../services/collectionPersistence';
import { workspaceRecords } from '../services/workspaceRecords';

export interface UseRecordCollectionOptions<T extends { id: string }> {
  migrate?: (
    uid: string,
    initial: T[],
    observed: Map<string, string | null>
  ) => Promise<{ items: T[]; changed: boolean }>;
  hydrationTimeoutMs?: number;
}

export function useRecordCollection<T extends { id: string }>(
  uid: string,
  family: CollectionFamily,
  defaults: () => T[] = () => [],
  options?: UseRecordCollectionOptions<T>
) {
  const [items, setItems] = useState<T[]>([]);
  const [readyKey, setReadyKey] = useState('');
  const [error, setError] = useState('');
  const [canImport, setCanImport] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);
  const latest = useRef(items); latest.current = items;
  const migrateRef = useRef(options?.migrate);
  migrateRef.current = options?.migrate;
  const hydrationTimeoutMs = Math.max(50, options?.hydrationTimeoutMs ?? 3500);
  const contexts = useRef(new Map<string, { previous: T[]; queue: Promise<unknown>; observed: Map<string, string | null> }>());
  const key = `${uid}:${family}`;
  const ready = readyKey === key;
  if (!contexts.current.has(key)) contexts.current.set(key, { previous: [], queue: Promise.resolve(), observed: new Map() });
  const context = contexts.current.get(key)!;
  const content = JSON.stringify(items);
  const persist = (snapshot: T[], forceIds: string[] = []) => {
    const operation = context.queue.catch(() => {}).then(async () => {
      await saveCollectionChanges(uid, family, context.previous, snapshot, context.observed, forceIds);
      context.previous = snapshot;
    });
    context.queue = operation;
    return operation;
  };
  useEffect(() => {
    let active = true;
    let settled = false;
    setError('');
    const timeoutHandle = setTimeout(() => {
      if (!active || settled) return;
      settled = true;
      setError('Archive restore timed out — you can keep working while sync retries.');
    }, hydrationTimeoutMs);

    (async () => {
      const values = await fetchAuthoredCollection<T>(uid, family);
      const records = await workspaceRecords.records(uid, family);
      let initial = records.length ? records.filter(record => !record.deleted).map(record => record.data as T) : values.length ? values : defaults();
      records.forEach(record => context.observed.set(record.id, record.changeId));
      if (migrateRef.current) {
        const result = await migrateRef.current(uid, initial, context.observed);
        if (result.changed) {
          initial = result.items;
        }
      }
      if (!active || settled) return;
      settled = true;
      clearTimeout(timeoutHandle);
      context.previous = initial; setItems(initial); setCanImport(legacyAvailable(uid, family)); setReadyKey(key);
    })().catch(err => {
      if (!active || settled) return;
      settled = true;
      clearTimeout(timeoutHandle);
      setError(err instanceof Error ? err.message : 'Unable to load archive.');
    });
    return () => {
      active = false;
      clearTimeout(timeoutHandle);
    };
  }, [key, retryNonce, hydrationTimeoutMs]);
  useEffect(() => {
    if (!ready) return;
    let active = true;
    persist(latest.current).then(() => { if (active) setError(''); }).catch(error => { if (active) setError(error.message); });
    return () => { active = false; };
  }, [content, ready, key]);
  const flush = async (snapshot = latest.current, forceIds: string[] = []) => {
    try { await persist(snapshot, forceIds); setError(''); }
    catch (error) { setError(error instanceof Error ? error.message : 'Save failed.'); throw error; }
  };
  const importExisting = async () => {
    try {
      await context.queue.catch(() => {});
      const imported = await importLegacyCollection<T>(uid, family);
      (await workspaceRecords.records(uid, family, false)).forEach(record => context.observed.set(record.id, record.changeId));
      context.previous = imported; setItems(imported); setCanImport(false); setError('');
    } catch (error) { setError(error instanceof Error ? error.message : 'Import failed.'); }
  };
  const retry = () => {
    setError('');
    setReadyKey('');
    setRetryNonce((n) => n + 1);
  };
  const dismissError = () => {
    setError('');
    setReadyKey(key);
  };
  return { items, setItems, ready, error, canImport, importExisting, flush, retry, dismissError };
}

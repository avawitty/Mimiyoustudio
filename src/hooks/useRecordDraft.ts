import { useEffect, useRef, useState } from 'react';
import { workspaceRecords, saveWorkspaceRecord } from '../services/workspaceRecords';
import type { RecordFamily } from '../services/durableRecords';

/** Restore once before enabling editing; save every content change into the durable local queue. */
export function useRecordDraft<T extends { id: string }>(uid: string, family: RecordFamily, data: T, hydrate: (data: T) => void, enabled = true, beforeCommit?: (data: T) => Promise<void>) {
  const key = `${uid}:${family}:${data.id}`;
  const [readyKey, setReadyKey] = useState<string | null>(null);
  const [restoredFound, setRestoredFound] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);
  const ready = !enabled || readyKey === key;
  const [error, setError] = useState('');
  const latest = useRef(data);
  latest.current = data;
  const prepare = useRef(beforeCommit); prepare.current = beforeCommit;
  const apply = useRef(hydrate);
  apply.current = hydrate;
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const observed = useRef(new Map<string, string | null>());
  const content = JSON.stringify(data);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    setError('');
    workspaceRecords.list<T>(uid, family).then(async records => {
      const metadata = (await workspaceRecords.records(uid, family, false)).find(record => record.id === data.id);
      if (!active) return;
      const saved = metadata && !metadata.deleted ? metadata.data as T : records.find(record => record.id === data.id);
      observed.current.set(key, metadata?.changeId || null);
      setRestoredFound(Boolean(saved));
      if (saved) apply.current(saved);
      setReadyKey(key);
    }).catch(err => {
      if (active) setError(err instanceof Error ? err.message : 'Unable to restore draft.');
    });
    return () => { active = false; };
  }, [uid, family, data.id, enabled, retryNonce]);
  const saveNow = (input: T | (() => T) = () => latest.current): Promise<T> => {
    if (!ready || !enabled) return Promise.reject(new Error('This saved record is not ready for editing.'));
    const operation = queue.current.catch(() => {}).then(async () => {
      const snapshot = typeof input === 'function' ? (input as () => T)() : input;
      await prepare.current?.(snapshot);
      return saveWorkspaceRecord(uid, family, snapshot, {
        expectedChangeId: observed.current.get(key) || null, onCommitted: record => observed.current.set(key, record.changeId),
      });
    });
    queue.current = operation;
    return operation;
  };
  useEffect(() => {
    if (!ready || !enabled) return;
    let active = true;
    const snapshot = latest.current;
    saveNow(snapshot).then(() => { if (active) setError(''); }).catch(err => { if (active) setError(err instanceof Error ? err.message : 'Unable to save draft.'); });
    return () => { active = false; };
  }, [content, ready, uid, family, enabled]);
  const retry = () => {
    setError('');
    setReadyKey(null);
    setRetryNonce((n) => n + 1);
  };
  const dismissError = () => {
    setError('');
    setReadyKey(key);
  };
  return { ready, error, restoredFound, saveNow, retry, dismissError };
}

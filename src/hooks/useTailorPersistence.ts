import { useEffect, useRef, useState, useCallback } from 'react';
import { getCloudUserState, saveCloudUserState } from '../services/firebase';
import { readSavedState, writeSavedState, acknowledgeSavedState, acceptRemoteSavedState, queueSavedStateSync, type TailorDraft } from '../services/userStatePersistence';

const defaultCloud = { load: getCloudUserState, save: saveCloudUserState };
export function useTailorPersistence(uid: string, draft: TailorDraft, hydrate: (draft: TailorDraft) => void, cloud = defaultCloud) {
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState('Loading saved Tailor profile…');
  const latest = useRef(draft); latest.current = draft;
  const hydration = useRef(hydrate); hydration.current = hydrate;
  const active = useRef(false);
  const resolving = useRef(false);
  const lastQueued = useRef('');
  const localQueue = useRef<Promise<unknown>>(Promise.resolve());
  const content = JSON.stringify(draft);

  useEffect(() => {
    active.current = true;
    let cancelled = false;
    (async () => {
      let local = await readSavedState<TailorDraft>(uid, 'tailor');
      let remote = null;
      try { remote = await cloud.load(uid, 'tailor'); }
      catch (error) { if (!local) throw error; }
      if (cancelled) return;
      // Read/update transactionally: an older mounted instance may have acknowledged a save meanwhile.
      if (remote) local = await acceptRemoteSavedState(uid, 'tailor', JSON.parse(remote.payload), remote.revision);
      else local = await readSavedState<TailorDraft>(uid, 'tailor');
      if (cancelled) return;
      if (local) {
        hydration.current(local.payload);
        lastQueued.current = JSON.stringify(local.payload);
        setStatus(local.pending ? 'Saved on this device. Changes waiting to sync.' : remote ? 'Synced to your account' : 'Saved on this device');
      }
      setReady(true);
    })().catch(error => { if (!cancelled) setStatus(`Could not load Tailor safely. Reload to retry. ${error.message || ''}`); });
    return () => { cancelled = true; active.current = false; };
  }, [uid, cloud]);

  const sync = useCallback(() => queueSavedStateSync(uid, 'tailor', async () => {
    // Queued work reads the durable current draft, never an old hook's captured payload.
    await localQueue.current;
    const sent = await readSavedState<TailorDraft>(uid, 'tailor');
    if (!sent?.pending) return;
    if (active.current) setStatus('Saved on this device. Syncing…');
    try {
      const revision = await cloud.save(uid, 'tailor', JSON.stringify(sent.payload), sent.revision);
      if (revision === null) { if (active.current) setStatus('Saved on this device'); return; }
      const current = await acknowledgeSavedState(uid, 'tailor', sent, revision);
      if (active.current) {
        if (!current.pending) lastQueued.current = JSON.stringify(current.payload);
        setStatus(current.pending ? 'Saved on this device. Changes waiting to sync.' : 'Synced to your account');
      }
    } catch (error) {
      if (active.current) setStatus(`Save needs attention: ${error instanceof Error ? error.message : 'Please retry.'}`);
      throw error;
    }
  }), [uid, cloud]);

  const save = useCallback(async (snapshot = latest.current) => {
    if (!active.current || resolving.current) return;
    // Commit at the time of the edit, before waiting behind network work from any instance.
    localQueue.current = writeSavedState(uid, 'tailor', snapshot, 0, true);
    try { await localQueue.current; await sync(); }
    catch (error) {
      if (active.current) setStatus(`Save needs attention: ${error instanceof Error ? error.message : 'Please retry.'}`);
      throw error;
    }
  }, [uid, sync]);

  useEffect(() => {
    if (!ready || resolving.current || content === lastQueued.current) return;
    const snapshot = latest.current;
    lastQueued.current = content;
    // Enqueue immediately in the shared local queue, so remounts cannot reorder writes.
    const write = writeSavedState(uid, 'tailor', snapshot, 0, true);
    localQueue.current = write;
    write.catch(error => { if (active.current) setStatus(`Could not save on this device: ${error.message}`); });
    setStatus('Saving draft…');
    const timer = setTimeout(() => { sync().catch(() => {}); }, 1500);
    return () => clearTimeout(timer);
  }, [content, ready, uid, sync]);

  useEffect(() => {
    if (ready && !resolving.current) sync().catch(() => {});
  }, [ready, sync]);

  useEffect(() => {
    const retry = () => { if (ready && !resolving.current) sync().catch(() => {}); };
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, [ready, sync]);

  const loadAccountVersion = async () => {
    resolving.current = true;
    try {
      await localQueue.current;
      await queueSavedStateSync(uid, 'tailor', async () => {
        const local = await readSavedState<TailorDraft>(uid, 'tailor');
        if (local) await writeSavedState(uid, `tailor_recovery_${crypto.randomUUID()}`, local.payload, local.revision, true);
        const remote = await cloud.load(uid, 'tailor');
        if (!remote) throw new Error('No account version is available. Your local draft is retained.');
        if (local && remote.revision < local.revision) throw new Error('The account response is older than your confirmed save. Your local draft is retained; retry shortly.');
        const payload: TailorDraft = JSON.parse(remote.payload);
        await writeSavedState(uid, 'tailor', payload, remote.revision, false);
        if (active.current) { lastQueued.current = JSON.stringify(payload); hydration.current(payload); setStatus('Loaded account version. Previous draft retained in your archive backup.'); }
      });
    } catch (error) { if (active.current) setStatus(error instanceof Error ? error.message : 'Could not load account version.'); }
    finally { resolving.current = false; }
  };
  return { ready, status, save, loadAccountVersion };
}

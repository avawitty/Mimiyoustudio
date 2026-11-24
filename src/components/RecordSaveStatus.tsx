import { useEffect, useState } from 'react';
import { useUser } from '../contexts/UserContext';
import { retryWorkspaceSync, workspaceFamilies } from '../services/workspaceRecords';
import type { RecordSaveStatus as SaveEvent } from '../services/durableRecords';
import { updateSaveActivity, describeSaveActivity } from '../utils/workspaceSaveActivity';

export function RecordSaveStatus() {
  const { user } = useUser();
  const uid = user?.uid || 'ghost_user';
  const [activity, setActivity] = useState<SaveEvent[]>([]);
  const [retryError, setRetryError] = useState(false);

  useEffect(() => {
    setActivity([]);
    setRetryError(false);
    const observe = (event: Event) => {
      const detail = (event as CustomEvent<SaveEvent>).detail;
      if (!detail || !workspaceFamilies.includes(detail.family) || !['saving', 'local', 'synced', 'failed'].includes(detail.state)) return;
      setActivity(current => updateSaveActivity(current, detail, uid));
    };
    window.addEventListener('mimi:record-save-status', observe);
    return () => window.removeEventListener('mimi:record-save-status', observe);
  }, [uid]);

  useEffect(() => {
    if (!user) return;
    const retry = () => {
      retryWorkspaceSync(uid).catch(() => {});
    };
    window.addEventListener('online', retry);
    retry();
    import('../services/collectionPersistence')
      .then(service =>
        Promise.all([
          service.fetchWardrobeSnapshot(uid),
          service.fetchAuthoredCollection(uid, 'editReports'),
        ])
      )
      .catch(() => {});
    return () => {
      window.removeEventListener('online', retry);
    };
  }, [uid]);

  const ownedActivity = activity.filter(event => event.uid === uid);
  const description = describeSaveActivity(ownedActivity, Boolean(user));
  if (!description && !retryError) return null;
  return <details className="mx-4 sm:mx-6 my-2 border-b border-nous-border text-nous-subtle font-sans text-xs">
    <summary className="min-h-11 py-3 cursor-pointer" role="status">{description || 'Workspace sync needs attention.'}</summary>
    <div className="pb-3 space-y-2 max-w-2xl">
      <p>This indicator covers observed durable workspace records, not every chamber’s session state. Device storage does not guarantee cross-device availability.</p>
      {user && <button type="button" className="min-h-11 underline" onClick={async () => {
        setRetryError(false);
        try { await retryWorkspaceSync(uid); } catch { setRetryError(true); }
      }}>Retry workspace sync</button>}
      {retryError && <p role="alert">Sync could not finish. Local records have not been discarded.</p>}
    </div>
  </details>;
}

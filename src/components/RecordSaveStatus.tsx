import { useEffect } from 'react';
import { useUser } from '../contexts/UserContext';
import { retryWorkspaceSync } from '../services/workspaceRecords';

export function RecordSaveStatus() {
  const { user } = useUser();
  const uid = user?.uid;

  useEffect(() => {
    if (!uid) return;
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

  return null;
}

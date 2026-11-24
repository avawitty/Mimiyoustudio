import type { RecordSaveStatus } from '../services/durableRecords';

/** A view of observed save events, never a second persistence ledger. */
export function updateSaveActivity(current: RecordSaveStatus[], event: RecordSaveStatus, ownerId: string): RecordSaveStatus[] {
  const owned = current.filter(status => status.uid === ownerId);
  if (event.uid !== ownerId) return owned;
  return [...owned.filter(status => status.family !== event.family || status.id !== event.id), event];
}

export function describeSaveActivity(events: RecordSaveStatus[], cloudAccount: boolean): string | null {
  if (!events.length) return null;
  if (events.some(event => event.state === 'failed')) return 'A workspace save or sync needs attention. Keep your current work open.';
  if (events.some(event => event.state === 'saving')) return 'Saving workspace changes…';
  if (events.some(event => event.state === 'local')) return cloudAccount ? 'Observed changes saved on this device; account sync is not yet confirmed here.' : 'Observed changes saved on this device. Sign in for account sync.';
  return 'Observed workspace records synced. This does not include unsaved or session-only work.';
}

/** A collection's earlier local snapshot is superseded only by an actual empty pending queue. */
export function confirmCollectionSync(current: RecordSaveStatus[], ownerId: string, family: RecordSaveStatus['family'], pendingIds: readonly string[]): RecordSaveStatus[] {
  if (pendingIds.length) return current;
  return current.map(status => status.uid === ownerId && status.family === family && status.id === 'collection' && status.state === 'local'
    ? { ...status, state: 'synced' } : status);
}

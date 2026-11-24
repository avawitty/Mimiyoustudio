import test from 'node:test';
import assert from 'node:assert/strict';
import type { RecordSaveStatus } from '../services/durableRecords';
import { updateSaveActivity, describeSaveActivity, confirmCollectionSync } from './workspaceSaveActivity';

const failed: RecordSaveStatus = { uid: 'owner_A', family: 'pocket', id: 'artifact_1', state: 'failed' };
test('save activity ignores other owners and never clears a failure on an unrelated success', () => {
  const unrelated: RecordSaveStatus = { uid: 'owner_B', family: 'pocket', id: 'artifact_1', state: 'synced' };
  assert.deepEqual(updateSaveActivity([failed], unrelated, 'owner_A'), [failed]);
  const events = updateSaveActivity([failed], { ...failed, id: 'artifact_2', state: 'synced' }, 'owner_A');
  assert.match(describeSaveActivity(events, true)!, /needs attention/);
  assert.deepEqual(updateSaveActivity([failed], unrelated, 'owner_B'), [unrelated]);
});

test('save activity distinguishes local, cloud and session-only scope without initial success claims', () => {
  assert.equal(describeSaveActivity([], false), null);
  assert.match(describeSaveActivity([{ ...failed, state: 'local' }], false)!, /this device/);
  assert.match(describeSaveActivity([{ ...failed, state: 'local' }], true)!, /not yet confirmed/);
  const recovered = updateSaveActivity([failed], { ...failed, state: 'synced' }, 'owner_A');
  assert.match(describeSaveActivity(recovered, true)!, /does not include unsaved or session-only/);
});


test('record acknowledgements clear stale collection-local summaries only after the pending queue empties', () => {
  const collection: RecordSaveStatus = { ...failed, id: 'collection', state: 'local' };
  const events = [collection, { ...failed, state: 'synced' as const }];
  assert.match(describeSaveActivity(confirmCollectionSync(events, 'owner_A', 'pocket', ['other_pending']), true)!, /not yet confirmed/);
  assert.match(describeSaveActivity(confirmCollectionSync(events, 'owner_A', 'pocket', []), true)!, /records synced/);
  assert.deepEqual(confirmCollectionSync([failed], 'owner_A', 'pocket', []), [failed]);
  assert.deepEqual(confirmCollectionSync([collection], 'owner_B', 'pocket', []), [collection]);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import type { RecordSaveStatus } from '../services/durableRecords';
import { updateSaveActivity, describeSaveActivity } from './workspaceSaveActivity';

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

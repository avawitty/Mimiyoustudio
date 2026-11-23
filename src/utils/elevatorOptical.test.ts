import test from 'node:test';
import assert from 'node:assert/strict';
import { computeElevatorOpticalState } from './zineLogic';

test('computeElevatorOpticalState holds 100% sharp vector clarity during main reading window', () => {
  const enterStart = computeElevatorOpticalState(10, 3200);
  assert.equal(enterStart.phase, 'enter_start');
  assert.equal(enterStart.opacity, 0);
  assert.equal(enterStart.filter, 'blur(3.5px)');

  const entering = computeElevatorOpticalState(150, 3200);
  assert.equal(entering.phase, 'entering');
  assert.equal(entering.opacity, 1);
  assert.equal(entering.filter, 'blur(0px)');

  const midCycleSharp = computeElevatorOpticalState(1500, 3200);
  assert.equal(midCycleSharp.phase, 'sharp');
  assert.equal(midCycleSharp.opacity, 1);
  assert.equal(midCycleSharp.filter, 'none');
  assert.equal(midCycleSharp.transform, 'none');

  const lateSharp = computeElevatorOpticalState(2600, 3200);
  assert.equal(lateSharp.phase, 'sharp');
  assert.equal(lateSharp.opacity, 1);
  assert.equal(lateSharp.filter, 'none');
});

test('computeElevatorOpticalState executes deliberate fade-to-blur exit in the final 550ms', () => {
  const fadeOut = computeElevatorOpticalState(2750, 3200);
  assert.equal(fadeOut.phase, 'fade_to_blur');
  assert.equal(fadeOut.opacity, 0);
  assert.equal(fadeOut.filter, 'blur(7.5px)');
  assert.ok(fadeOut.transition.includes('520ms'));
});

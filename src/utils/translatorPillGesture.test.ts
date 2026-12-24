import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeHandleRubberOffset,
  computePillDragProgress,
  resolvePillReleaseState,
} from './translatorPillGesture';

test('computePillDragProgress interpolates smoothly and clamps to [0, 1]', () => {
  assert.equal(computePillDragProgress(false, 0, 100), 0);
  assert.equal(computePillDragProgress(false, 50, 100), 0.5);
  assert.equal(computePillDragProgress(false, 180, 100), 1);
  assert.equal(computePillDragProgress(false, -40, 100), 0);

  assert.equal(computePillDragProgress(true, 0, 100), 1);
  assert.equal(computePillDragProgress(true, -50, 100), 0.5);
  assert.equal(computePillDragProgress(true, -160, 100), 0);
  assert.equal(computePillDragProgress(true, 40, 100), 1);
});

test('computeHandleRubberOffset resists over-dragging past boundaries', () => {
  assert.ok(computeHandleRubberOffset(false, 60) > computeHandleRubberOffset(false, -60));
  assert.ok(computeHandleRubberOffset(true, -60) < computeHandleRubberOffset(true, 60));
  assert.ok(Math.abs(computeHandleRubberOffset(false, 500)) <= 28);
  assert.ok(Math.abs(computeHandleRubberOffset(true, -500)) <= 28);
});

test('resolvePillReleaseState snaps cleanly on distance threshold or quick flick', () => {
  assert.equal(resolvePillReleaseState(false, 30, 0, 100), true);
  assert.equal(resolvePillReleaseState(false, 12, 0, 100), false);
  assert.equal(resolvePillReleaseState(false, 10, 0.5, 100), true);

  assert.equal(resolvePillReleaseState(true, -30, 0, 100), false);
  assert.equal(resolvePillReleaseState(true, -12, 0, 100), true);
  assert.equal(resolvePillReleaseState(true, -10, -0.5, 100), false);
});

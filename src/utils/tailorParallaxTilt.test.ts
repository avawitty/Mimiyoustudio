import assert from 'node:assert/strict';
import test from 'node:test';
import { computeParallaxTiltState } from './tailorParallaxTilt';

const SQUARE_CARD = { left: 100, top: 100, width: 200, height: 200 };
const WIDE_ROW = { left: 0, top: 0, width: 600, height: 150 };

test('computeParallaxTiltState returns neutral tilt at exact card center', () => {
  const state = computeParallaxTiltState(200, 200, SQUARE_CARD);
  assert.equal(state.px, 0);
  assert.equal(state.py, 0);
  assert.equal(state.depth, 0);
  assert.equal(state.rotateX, 0);
  assert.equal(state.rotateY, 0);
  assert.equal(state.glareX, 50);
  assert.equal(state.glareY, 50);
  assert.equal(state.shadowX, 0);
});

test('computeParallaxTiltState tilts toward pointer and shifts shadow opposite at corners', () => {
  const topLeft = computeParallaxTiltState(100, 100, SQUARE_CARD);
  const bottomRight = computeParallaxTiltState(300, 300, SQUARE_CARD);

  assert.equal(topLeft.px, -1);
  assert.equal(topLeft.py, -1);
  assert.equal(topLeft.rotateX > 0, true);
  assert.equal(topLeft.rotateY < 0, true);
  assert.equal(topLeft.shadowX > 0, true);
  assert.equal(topLeft.glareX, 0);
  assert.equal(topLeft.glareY, 0);

  assert.equal(bottomRight.px, 1);
  assert.equal(bottomRight.py, 1);
  assert.equal(bottomRight.rotateX < 0, true);
  assert.equal(bottomRight.rotateY > 0, true);
  assert.equal(bottomRight.shadowX < 0, true);
  assert.equal(bottomRight.shadowBlur > 28, true);
  assert.equal(bottomRight.depth, 1);
});

test('computeParallaxTiltState clamps out-of-bounds coordinates and dampens wide rows', () => {
  const clamped = computeParallaxTiltState(9999, -9999, SQUARE_CARD);
  assert.equal(clamped.px, 1);
  assert.equal(clamped.py, -1);

  const squareCorner = computeParallaxTiltState(300, 100, SQUARE_CARD);
  const wideCorner = computeParallaxTiltState(600, 0, WIDE_ROW);
  assert.equal(Math.abs(wideCorner.rotateY) < Math.abs(squareCorner.rotateY), true);
  assert.equal(Math.abs(wideCorner.rotateX) < Math.abs(squareCorner.rotateX), true);
});

test('computeParallaxTiltState guards against zero-sized rectangles', () => {
  const safe = computeParallaxTiltState(50, 50, { left: 0, top: 0, width: 0, height: 0 });
  assert.equal(safe.rotateX, 0);
  assert.equal(safe.rotateY, 0);
  assert.equal(safe.depth, 0);
});

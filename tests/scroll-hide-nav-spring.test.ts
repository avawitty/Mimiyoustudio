import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  evaluateScrollNavVisibility,
  NAV_SPRING_DRAWER_OPEN,
  NAV_SPRING_DRAWER_CLOSE,
  type ScrollNavState,
} from '../src/hooks/useScrollHideNav';

test('evaluateScrollNavVisibility hides nav on downward scroll past threshold and reveals on upward scroll', () => {
  let state: ScrollNavState = { lastScrollY: 0, accumulatedDelta: 0, isHidden: false };

  // Within top reveal zone -> stays visible
  state = evaluateScrollNavVisibility(state, { scrollY: 30 });
  assert.equal(state.isHidden, false);

  // Small scroll past hideStartOffset (< 22px total downward delta from 30 -> 50 -> 58 -> 66) -> stays visible
  state = evaluateScrollNavVisibility(state, { scrollY: 42 });
  state = evaluateScrollNavVisibility(state, { scrollY: 50 });
  assert.equal(state.isHidden, false);

  // Continuing downward past threshold -> tucks away
  state = evaluateScrollNavVisibility(state, { scrollY: 96 });
  assert.equal(state.isHidden, true);

  // Tiny upward micro-jitter (< revealThreshold) -> stays hidden
  state = evaluateScrollNavVisibility(state, { scrollY: 105 });
  assert.equal(state.isHidden, true);

  // Deliberate upward scroll -> springs back open
  state = evaluateScrollNavVisibility(state, { scrollY: 90 });
  assert.equal(state.isHidden, false);
});

test('evaluateScrollNavVisibility always reveals near top and guards bottom rubber-band overscroll', () => {
  const hiddenAtBottom: ScrollNavState = {
    lastScrollY: 1400,
    accumulatedDelta: 0,
    isHidden: true,
  };

  // Bottom rubber-band bounce (scrollY + viewportHeight >= documentHeight - 24) stays tucked
  const afterBounce = evaluateScrollNavVisibility(hiddenAtBottom, {
    scrollY: 1388,
    viewportHeight: 800,
    documentHeight: 2200,
  });
  assert.equal(afterBounce.isHidden, true);

  // Scrolling back into top zone always reveals
  const atTop = evaluateScrollNavVisibility(hiddenAtBottom, {
    scrollY: 12,
    viewportHeight: 800,
    documentHeight: 2200,
  });
  assert.equal(atTop.isHidden, false);
});

test('spring drawer nav physics use tactile spring transitions on y and smooth opacity', () => {
  const openY = (NAV_SPRING_DRAWER_OPEN as Record<string, any>).y;
  const closeY = (NAV_SPRING_DRAWER_CLOSE as Record<string, any>).y;

  assert.equal(openY.type, 'spring');
  assert.equal(closeY.type, 'spring');
  assert.ok(openY.stiffness >= 300 && openY.stiffness <= 420);
  assert.ok(closeY.damping >= openY.damping, 'closing drawer should be slightly tighter with less bounce');
});

test('FolioHeader, RibbonIndex, CorpsCornerWidget, and AnalysisDisplay are wired for scroll-hide spring drawer nav', () => {
  const root = process.cwd();
  const folioHeader = fs.readFileSync(path.join(root, 'src/components/FolioHeader.tsx'), 'utf8');
  const ribbonIndex = fs.readFileSync(path.join(root, 'src/components/RibbonIndex.tsx'), 'utf8');
  const corpsWidget = fs.readFileSync(path.join(root, 'src/components/CorpsCornerWidget.tsx'), 'utf8');
  const analysisDisplay = fs.readFileSync(path.join(root, 'src/components/AnalysisDisplay.tsx'), 'utf8');

  assert.match(folioHeader, /useScrollHideNav/);
  assert.match(folioHeader, /<motion\.header/);
  assert.match(folioHeader, /<motion\.nav/);
  assert.match(folioHeader, /data-nav-hidden/);
  assert.match(ribbonIndex, /useGlobalNavHidden/);
  assert.match(corpsWidget, /data-mimi-nav-hidden/);
  assert.match(analysisDisplay, /data-mimi-nav-hidden/);
});

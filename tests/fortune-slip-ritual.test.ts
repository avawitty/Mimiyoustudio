import test from 'node:test';
import assert from 'node:assert/strict';
import {
  drawFortuneSlipReading,
  FORTUNE_SLIP_CATALOG,
} from '../src/utils/fortuneSlipEngine.ts';
import { loadStudioWorkspaceDensity } from '../src/utils/studioModePreferences.ts';

test('drawFortuneSlipReading avoids immediate repeats and returns valid editorial seeds', () => {
  assert.ok(FORTUNE_SLIP_CATALOG.length >= 6);
  const first = drawFortuneSlipReading({ seedNumber: 0 });
  assert.equal(first.id, FORTUNE_SLIP_CATALOG[0].id);
  assert.ok(first.omen.length > 20);
  assert.ok(first.editorialSeed.length > 20);

  const second = drawFortuneSlipReading({ previousId: first.id, seedNumber: 0 });
  assert.notEqual(second.id, first.id, 'Redrawing should never immediately repeat the same slip');
});

test('loadStudioWorkspaceDensity defaults safely to quiet in SSR / non-browser contexts', () => {
  assert.equal(loadStudioWorkspaceDensity(), 'quiet');
});

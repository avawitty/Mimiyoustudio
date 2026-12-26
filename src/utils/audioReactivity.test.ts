import test from 'node:test';
import assert from 'node:assert/strict';
import { computeSpectrumBandsFromBins } from './audioReactivity';

test('computeSpectrumBandsFromBins produces 7 clamped smoothed bands and bounded energy', () => {
  const prev = [0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2];
  const silent = new Uint8Array(32);
  const resSilent = computeSpectrumBandsFromBins(silent, prev);
  assert.equal(resSilent.bands.length, 7);
  assert.equal(resSilent.energy, 0);
  for (const b of resSilent.bands) {
    assert.ok(b >= 0.2 && b <= 1, `expected band in [0.2, 1], got ${b}`);
  }

  const loud = new Uint8Array(32).fill(255);
  const resLoud = computeSpectrumBandsFromBins(loud, prev);
  assert.equal(resLoud.bands.length, 7);
  assert.equal(resLoud.energy, 1);
  for (const b of resLoud.bands) {
    assert.ok(b > 0.6 && b <= 1, `expected smoothed loud band > 0.6, got ${b}`);
  }

  const mid = new Uint8Array(32);
  mid[0] = 200;
  mid[1] = 180;
  const resLowOnly = computeSpectrumBandsFromBins(mid, prev);
  assert.ok(
    resLowOnly.bands[0] > resLowOnly.bands[6],
    'low band should respond more strongly than high band for low-frequency bins'
  );

  const uniform = new Uint8Array(32).fill(96);
  const resAiry = computeSpectrumBandsFromBins(uniform, prev, { low: -8, mid: 0, high: 10 });
  assert.ok(
    resAiry.bands[6] > resAiry.bands[0],
    'boosting high EQ and cutting low EQ should emphasize upper harmonic bars'
  );
});

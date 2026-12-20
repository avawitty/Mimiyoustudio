import test from 'node:test';
import assert from 'node:assert/strict';
import {
  drawFortuneSlipReading,
  FORTUNE_SLIP_CATALOG,
  getFortuneLedgerStorageKey,
  loadFortuneLedger,
  removeFortuneFromLedger,
  saveFortuneToLedger,
} from '../src/utils/fortuneSlipEngine.ts';
import {
  resolveFortuneCardDimensions,
  wrapCardLines,
} from '../src/utils/fortuneSlipCardRenderer.ts';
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

test('Fortune Slip keepsake card helpers resolve 9:16 and 4:5 dimensions and wrap lines cleanly', () => {
  const story = resolveFortuneCardDimensions('9:16');
  assert.equal(story.width, 1080);
  assert.equal(story.height, 1920);

  const feed = resolveFortuneCardDimensions('4:5');
  assert.equal(feed.width, 1080);
  assert.equal(feed.height, 1350);

  const wrapped = wrapCardLines(
    'Two edges lift toward one another in the warmth of your palm and reveal an archival monograph.',
    28,
    3
  );
  assert.equal(wrapped.length, 3);
  assert.ok(wrapped[2].endsWith('…'));
});

test('Personal Fortune Ledger sanitizes storage keys and degrades safely outside browser DOM', () => {
  assert.equal(getFortuneLedgerStorageKey('user_abc!@#'), 'mimi_fortune_ledger_v1_user_abc');
  assert.equal(getFortuneLedgerStorageKey(null), 'mimi_fortune_ledger_v1_guest');
  assert.deepEqual(loadFortuneLedger('user_abc'), []);

  const reading = drawFortuneSlipReading({ seedNumber: 1 });
  const saved = saveFortuneToLedger(reading, 'user_abc', { savedToPocket: true, nowMs: 1_700_000_000_000 });
  assert.equal(saved.length, 1);
  assert.equal(saved[0].savedToPocket, true);
  assert.deepEqual(removeFortuneFromLedger(saved[0].entryId, 'user_abc'), []);
});

test('loadStudioWorkspaceDensity defaults safely to quiet in SSR / non-browser contexts', () => {
  assert.equal(loadStudioWorkspaceDensity(), 'quiet');
});

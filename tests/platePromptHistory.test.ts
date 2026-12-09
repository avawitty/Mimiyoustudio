import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_PLATE_PROMPT_VERSIONS,
  buildPlatePromptStorageKey,
  formatPromptVersionTime,
  mergePromptHistories,
  recordPromptVersion,
  seedInitialPromptHistory,
} from '../src/utils/platePromptHistory';

test('seedInitialPromptHistory seeds v1 when empty and preserves existing versions', () => {
  const seeded = seedInitialPromptHistory(undefined, {
    prompt: 'Porcelain portrait in warm architectural window light',
    headline: 'Cover Plate',
    now: 1700000000000,
  });

  assert.equal(seeded.length, 1);
  assert.equal(seeded[0].source, 'initial');
  assert.equal(seeded[0].prompt, 'Porcelain portrait in warm architectural window light');
  assert.equal(seeded[0].headline, 'Cover Plate');

  const preserved = seedInitialPromptHistory(seeded, {
    prompt: 'Different fallback prompt',
    now: 1700000005000,
  });
  assert.equal(preserved.length, 1);
  assert.equal(preserved[0].prompt, 'Porcelain portrait in warm architectural window light');
});

test('recordPromptVersion prepends distinct iterations and deduplicates consecutive matches', () => {
  let history = seedInitialPromptHistory([], {
    prompt: 'Original porcelain study',
    headline: 'Act I',
    now: 1000,
  });

  // Identical snapshot should not duplicate
  history = recordPromptVersion(history, {
    prompt: '  Original porcelain study  ',
    headline: 'Act I',
    source: 'tailor_popover',
    now: 2000,
  });
  assert.equal(history.length, 1);

  // Modified prompt records a new iteration at index 0
  history = recordPromptVersion(history, {
    prompt: 'Original porcelain study, soft raking afternoon shadow, 35mm grain',
    headline: 'Act I',
    source: 'render',
    now: 3000,
  });
  assert.equal(history.length, 2);
  assert.equal(history[0].source, 'render');
  assert.equal(history[1].source, 'initial');

  // Modified write-up with same prompt still captures a distinct snapshot
  history = recordPromptVersion(history, {
    prompt: 'Original porcelain study, soft raking afternoon shadow, 35mm grain',
    headline: 'Act I — Revised',
    source: 'plate_studio',
    now: 4000,
  });
  assert.equal(history.length, 3);
  assert.equal(history[0].headline, 'Act I — Revised');
});

test('recordPromptVersion caps history at MAX_PLATE_PROMPT_VERSIONS', () => {
  let history = seedInitialPromptHistory([], { prompt: 'Prompt 0', now: 100 });
  for (let i = 1; i <= MAX_PLATE_PROMPT_VERSIONS + 5; i++) {
    history = recordPromptVersion(history, {
      prompt: `Prompt ${i}`,
      source: 'tailor_popover',
      now: 100 + i * 1000,
    });
  }
  assert.equal(history.length, MAX_PLATE_PROMPT_VERSIONS);
  assert.equal(history[0].prompt, `Prompt ${MAX_PLATE_PROMPT_VERSIONS + 5}`);
});

test('mergePromptHistories deduplicates overlapping document and local versions newest-first', () => {
  const docVersions = [
    {
      id: 'pv_1',
      prompt: 'First prompt',
      source: 'initial' as const,
      createdAt: 1000,
    },
    {
      id: 'pv_3',
      prompt: 'Third prompt',
      source: 'plate_studio' as const,
      createdAt: 3000,
    },
  ];
  const localVersions = [
    {
      id: 'pv_2',
      prompt: 'Second prompt',
      source: 'tailor_popover' as const,
      createdAt: 2000,
    },
    {
      id: 'pv_3',
      prompt: 'Third prompt',
      source: 'plate_studio' as const,
      createdAt: 3000,
    },
  ];

  const merged = mergePromptHistories(docVersions, localVersions);
  assert.deepEqual(
    merged.map((v) => v.id),
    ['pv_3', 'pv_2', 'pv_1']
  );
});

test('buildPlatePromptStorageKey and formatPromptVersionTime produce clean deterministic values', () => {
  assert.equal(
    buildPlatePromptStorageKey('zine/123', 'cover'),
    'mimi_plate_prompt_history_v1::zine_123::cover'
  );
  assert.equal(formatPromptVersionTime(10_000, 20_000), 'Just now');
  assert.equal(formatPromptVersionTime(0, 5 * 60 * 1000), '5m ago');
  assert.equal(formatPromptVersionTime(0, 3 * 3600 * 1000), '3h ago');
});

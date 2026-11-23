import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDefaultConclusionPlate,
  buildDefaultScreenwritePlate,
} from './zineLogic';
import { getLocalZines, saveZineLocally } from '../services/localArchive';
import type { ZineMetadata } from '../types';

test('Commit 2: Screenwrite and Conclusion fallback builders receive seedPrompt and structuralConclusion (not tone)', () => {
  const screenwrite = buildDefaultScreenwritePlate(
    'Subway Acoustics',
    'Late-night commuter reflections on wet brass railings',
    'Cryptic'
  );
  const dialogueText = screenwrite.dialogue.map((d) => d.line).join(' ');
  assert.match(dialogueText, /wet brass railings/i);
  assert.doesNotMatch(dialogueText, /captured the essence of cryptic/i);

  const conclusion = buildDefaultConclusionPlate(
    'Subway Acoustics',
    'Only the brass handrail remembers the weight of anonymous departures.',
    'What survives the final train?',
    'Late-night commuter reflections'
  );
  assert.equal(
    conclusion.finalEditorialObservation,
    'Only the brass handrail remembers the weight of anonymous departures.'
  );
  assert.notEqual(conclusion.finalEditorialObservation, 'Cryptic');
});

test('Commit 2: localArchive preserves legitimate THE ... titles without rewriting them', () => {
  const storage = new Map<string, string>();
  const origLocalStorage = (globalThis as any).localStorage;
  (globalThis as any).localStorage = {
    getItem: (k: string) => (storage.has(k) ? storage.get(k)! : null),
    setItem: (k: string, v: string) => storage.set(k, String(v)),
    removeItem: (k: string) => storage.delete(k),
    clear: () => storage.clear(),
  };

  try {
    const uid = 'test_title_user';
    const sample: ZineMetadata = {
      id: 'zine_the_reliquary_01',
      userId: uid,
      userHandle: 'subject_test',
      title: 'THE BRUTALIST RELIQUARY',
      tone: 'Minimalist',
      coverImageUrl: null,
      timestamp: 1700000000000,
      likes: 0,
      content: {
        title: 'THE BRUTALIST RELIQUARY',
        seedPrompt: 'Limestone vaults after winter rain.',
        tombstone: {
          title: 'THE BRUTALIST RELIQUARY',
          temporal_range: '2026',
          materials: 'Limestone',
          source: '@subject_test',
          accession_note: 'ACC.01',
        },
        oracular_mirror: 'Quiet geometry endures.',
        expanded_reflection: 'Reflection prose.',
        pages: [
          {
            pageNumber: 1,
            layoutType: 'editorial-spread',
            headline: 'Act I',
            bodyCopy: 'Threshold observation.',
            imagePrompt: 'Limestone study',
          },
        ],
        voiceoverScript: 'Quietly.',
        ambientDirection: 'Room tone.',
      },
    };

    saveZineLocally(sample, uid);
    const reloaded = getLocalZines(uid);
    const saved = reloaded.find((z) => z.id === 'zine_the_reliquary_01');
    assert.ok(saved);
    assert.equal(saved.title, 'The Brutalist Reliquary');
    assert.equal(saved.content.title, 'The Brutalist Reliquary');
  } finally {
    (globalThis as any).localStorage = origLocalStorage;
  }
});

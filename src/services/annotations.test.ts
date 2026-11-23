import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getAnnotationsForZine,
  addZineAnnotation,
  deleteZineAnnotation,
} from './publication';

// Mock localStorage for Node environment if needed
if (typeof globalThis.localStorage === 'undefined') {
  const store = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (key: string) => store.get(key) || null,
    setItem: (key: string, val: string) => store.set(key, val),
    removeItem: (key: string) => store.delete(key),
    clear: () => store.clear(),
  };
}

test('Inline Sticky Note & Multimodal Annotations System', async (t) => {
  localStorage.clear();

  await t.test('creates text-anchored sticky note with custom color', () => {
    const note = addZineAnnotation({
      zineId: 'issue_001',
      pageIndex: 0,
      targetType: 'text',
      targetQuote: 'Between psycheandthefeed and develop, the margin speaks...',
      authorHandle: 'curator_01',
      type: 'counterpoint',
      content: 'Strong dialectical tension between algorithmic velocity and stillness.',
      visibility: 'public',
      stickyColor: 'amber',
    });

    assert.ok(note.id.startsWith('annot_'));
    assert.equal(note.zineId, 'issue_001');
    assert.equal(note.targetType, 'text');
    assert.equal(note.stickyColor, 'amber');
    assert.match(note.targetQuote || '', /psycheandthefeed/);

    const list = getAnnotationsForZine('issue_001');
    assert.equal(list.length, 1);
    assert.equal(list[0].id, note.id);
  });

  await t.test('creates media-anchored sticky note with image attachment', () => {
    const mediaNote = addZineAnnotation({
      zineId: 'issue_001',
      pageIndex: 1,
      targetType: 'media',
      mediaAnchorId: 'act-1-media',
      mediaLabel: 'Act II // Plate 02 Visualizer',
      authorHandle: 'ava_archivist',
      type: 'reference',
      content: 'Compare this drape to Maison Margiela Artisanal 2024.',
      visibility: 'clique',
      stickyColor: 'bone',
      attachedImageUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      attachedImageName: 'margiela_reference.png',
    });

    assert.equal(mediaNote.targetType, 'media');
    assert.equal(mediaNote.mediaAnchorId, 'act-1-media');
    assert.equal(mediaNote.attachedImageName, 'margiela_reference.png');
    assert.ok(mediaNote.attachedImageUrl?.startsWith('data:image/png'));

    const list = getAnnotationsForZine('issue_001');
    assert.equal(list.length, 2);
  });

  await t.test('creates voice memo sticky note with duration', () => {
    const voiceNote = addZineAnnotation({
      zineId: 'issue_001',
      pageIndex: 2,
      targetType: 'text',
      authorHandle: 'monastic_listener',
      type: 'appreciation',
      content: 'Spoken reflection on the room acoustics and fabric weight.',
      visibility: 'public',
      stickyColor: 'sage',
      voiceMemoUrl: 'data:audio/webm;base64,GkXfo59ChoEBQveBAULygQ8=',
      voiceMemoDuration: 14.5,
    });

    assert.equal(voiceNote.stickyColor, 'sage');
    assert.equal(voiceNote.voiceMemoDuration, 14.5);
    assert.ok(voiceNote.voiceMemoUrl?.startsWith('data:audio/webm'));

    const list = getAnnotationsForZine('issue_001');
    assert.equal(list.length, 3);
  });

  await t.test('deletes annotation cleanly from storage and filters by zineId', () => {
    const allBefore = getAnnotationsForZine('issue_001');
    const toDeleteId = allBefore[0].id;

    deleteZineAnnotation(toDeleteId);

    const allAfter = getAnnotationsForZine('issue_001');
    assert.equal(allAfter.length, 2);
    assert.ok(!allAfter.some((a) => a.id === toDeleteId));

    // Other issues are unaffected
    const otherList = getAnnotationsForZine('issue_999');
    assert.equal(otherList.length, 0);
  });
});

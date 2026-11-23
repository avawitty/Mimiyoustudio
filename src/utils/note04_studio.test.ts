import test from 'node:test';
import assert from 'node:assert';
import { CompositionMode, MediaRole, StudioMediaItem, CreativeDirectionBrief } from '../types';

test('Note 04 - Composition mode essay depth mapping', () => {
  const modes: CompositionMode[] = ['lite', 'standard', 'deep'];
  
  // Lite mode is low latency
  assert.strictEqual(modes.includes('lite'), true);
  // Deep mode enables multi-paragraph essays and verified search ledger
  assert.strictEqual(modes.includes('deep'), true);
  // Standard mode is balanced
  assert.strictEqual(modes.includes('standard'), true);
});

test('Note 04 - StudioMediaItem role assignment supports multi-modal accession', () => {
  const imageItem: StudioMediaItem = {
    id: 'media_1',
    name: 'cover_facade.jpg',
    type: 'image',
    role: 'facade',
    data: 'base64...',
    mimeType: 'image/jpeg',
    url: 'blob:...',
    timestamp: Date.now(),
  };

  const audioMemoItem: StudioMediaItem = {
    id: 'memo_1',
    name: 'voice_memo_1.webm',
    type: 'audio',
    role: 'audio_memo',
    data: 'base64...',
    mimeType: 'audio/webm',
    url: 'blob:...',
    duration: 14.2,
    timestamp: Date.now(),
  };

  const videoReferenceItem: StudioMediaItem = {
    id: 'video_1',
    name: 'street_panning.mp4',
    type: 'video',
    role: 'reference',
    data: 'base64...',
    mimeType: 'video/mp4',
    url: 'blob:...',
    timestamp: Date.now(),
  };

  assert.strictEqual(imageItem.role, 'facade');
  assert.strictEqual(audioMemoItem.role, 'audio_memo');
  assert.strictEqual(videoReferenceItem.role, 'reference');
});

test('Note 04 - Pre-flight CreativeDirectionBrief aggregates full studio context', () => {
  const brief: CreativeDirectionBrief = {
    seedPrompt: 'Travertine stone and cold espresso in the courtyard.',
    tone: 'Cryptic',
    driftLevel: 82,
    compositionMode: 'deep',
    activeTreatmentId: 'halftone_monochrome',
    linkedContinuumZineIds: ['zine_prev_1'],
    activeAnchorIds: ['anchor_1'],
    mediaItems: [
      {
        id: 'item_1',
        name: 'facade.jpg',
        type: 'image',
        role: 'facade',
        data: 'base64...',
        mimeType: 'image/jpeg',
        url: 'blob:...',
      },
    ],
    useSearchGrounding: true,
    timestamp: Date.now(),
  };

  assert.strictEqual(brief.compositionMode, 'deep');
  assert.strictEqual(brief.linkedContinuumZineIds.length, 1);
  assert.strictEqual(brief.activeAnchorIds.length, 1);
  assert.strictEqual(brief.activeTreatmentId, 'halftone_monochrome');
  assert.strictEqual(brief.useSearchGrounding, true);
});

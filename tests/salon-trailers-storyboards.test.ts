import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStoryboardFromZine,
  compileStoryboardTreatmentBrief,
  deleteSalonStoryboard,
  fetchCompleteSalonStoryboards,
  getLocalSalonStoryboards,
  isSalonStoryboardId,
  normalizeStoryboardRecord,
  SALON_STORYBOARD_ID_PREFIX,
  sanitizeStoryboardShot,
  saveSalonStoryboard,
  storyboardShotsToTrailerFrames,
} from '../src/services/salonStoryboardStore.ts';
import { fetchCompleteDrafts } from '../src/services/workspaceRecords.ts';
import type { ZineMetadata } from '../src/types.ts';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
    removeItem(key: string) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
    get length() {
      return store.size;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
  };
}

const SAMPLE_ZINE: ZineMetadata = {
  id: 'zine_salon_trailer_01',
  title: 'Velvet Acoustic Vaults',
  subtitle: 'Brutalist concrete halls draped in raw flax',
  tone: 'Chic' as any,
  timestamp: 1700000100000,
  userId: 'curator_test',
  userHandle: 'curator_test',
  likes: 0,
  coverImageUrl: 'https://cdn.example.com/vault-cover.jpg',
  mediaBindings: {
    posterAspectRatio: '9:16',
    trailerOrAudioUrl: 'https://cdn.example.com/vault-trailer.mp4',
    livingCoverEnabled: true,
  },
  content: {
    title: 'Velvet Acoustic Vaults',
    oracular_mirror: 'Silence settles into limestone.',
    ambientDirection: 'Low cello harmonics with distant rain',
    pages: [
      {
        pageNumber: 1,
        headline: 'Act I: North Atrium',
        subhead: 'Raking winter sun across travertine',
        bodyCopy: 'Quiet monumental proportion.',
        originalMediaUrl: 'https://cdn.example.com/plate-01.jpg',
        layoutType: 'full-bleed',
      },
      {
        pageNumber: 2,
        headline: 'Act II: Linen Partition',
        subhead: 'Translucent threshold',
        bodyCopy: 'Air and shadow.',
        originalMediaUrl: 'https://cdn.example.com/plate-02.jpg',
        layoutType: 'full-bleed',
      },
    ],
  } as any,
};

test('buildStoryboardFromZine extracts edition plates, framing, and compiled treatment brief', () => {
  const board = buildStoryboardFromZine(SAMPLE_ZINE, 'curator_test');
  assert.ok(isSalonStoryboardId(board.id), 'uses salon storyboard ID prefix');
  assert.equal(board.zineId, SAMPLE_ZINE.id);
  assert.equal(board.aspectRatio, '9:16');
  assert.equal(board.shots.length, 3, 'extracts cover + 2 raster interior plates');
  assert.equal(board.shots[0].label, 'Cover Plate');
  assert.equal(board.shots[1].label, 'Plate 01');
  assert.equal(board.trailerUrl, 'https://cdn.example.com/vault-trailer.mp4');

  const brief = compileStoryboardTreatmentBrief(board);
  assert.ok(brief.includes('Velvet Acoustic Vaults'));
  assert.ok(brief.includes('Shot 01'));
  assert.ok(brief.includes('Shot 02'));

  const trailerFrames = storyboardShotsToTrailerFrames(board.shots);
  assert.equal(trailerFrames.length, 3);
  assert.equal(trailerFrames[0].kind, 'cover');
  assert.equal(trailerFrames[1].kind, 'plate');
});

test('sanitizeStoryboardShot and normalizeStoryboardRecord clamp durations and drop empty URLs', () => {
  assert.equal(sanitizeStoryboardShot({ url: '   ', label: 'Empty' }), null);

  const clamped = sanitizeStoryboardShot({
    url: 'https://cdn.example.com/frame.jpg',
    durationSec: 99,
    sourceKind: 'upload',
  });
  assert.ok(clamped);
  assert.equal(clamped.durationSec, 30);
  assert.equal(clamped.sourceKind, 'upload');

  const normalized = normalizeStoryboardRecord(
    {
      title: '  Nocturne Cut  ',
      aspectRatio: '16:9',
      directorPresetId: 'nocturne_runway',
      shots: [
        { id: 's1', url: 'https://cdn.example.com/a.jpg', label: 'Opening', sceneBeat: 'Fade in', cameraNote: 'Dolly', durationSec: 4, sourceKind: 'archive' },
        { id: 's2', url: '', label: 'Invalid', sceneBeat: '', cameraNote: '', durationSec: 2, sourceKind: 'archive' },
      ],
    },
    'curator_test'
  );
  assert.ok(normalized.id.startsWith(SALON_STORYBOARD_ID_PREFIX));
  assert.equal(normalized.title, 'Nocturne Cut');
  assert.equal(normalized.shots.length, 1);
});

test('saveSalonStoryboard, fetchCompleteSalonStoryboards, and deleteSalonStoryboard persist cleanly without polluting Studio drafts', async () => {
  const prevWindow = (globalThis as any).window;
  const prevLocalStorage = (globalThis as any).localStorage;
  const prevSessionStorage = (globalThis as any).sessionStorage;

  const localStorage = createMemoryStorage();
  const sessionStorage = createMemoryStorage();
  (globalThis as any).localStorage = localStorage;
  (globalThis as any).sessionStorage = sessionStorage;
  (globalThis as any).window = {
    localStorage,
    sessionStorage,
    dispatchEvent() {
      return true;
    },
    addEventListener() {},
    removeEventListener() {},
  };

  try {
    const uid = 'curator_vault_test';
    const board = buildStoryboardFromZine(SAMPLE_ZINE, uid);

    const savedList = await saveSalonStoryboard(uid, board);
    assert.equal(savedList.length, 1);
    assert.equal(savedList[0].id, board.id);

    const cached = getLocalSalonStoryboards(uid);
    assert.equal(cached.length, 1);
    assert.equal(cached[0].shots.length, 3);

    const hydrated = await fetchCompleteSalonStoryboards(uid);
    assert.equal(hydrated.length, 1);
    assert.equal(hydrated[0].zineId, SAMPLE_ZINE.id);

    // Ensure Studio worktable draft listings never expose salon storyboard records
    const studioDrafts = await fetchCompleteDrafts(uid);
    assert.equal(
      studioDrafts.some((d) => isSalonStoryboardId(d.id)),
      false,
      'salon storyboards stay isolated from Studio worktable drafts'
    );

    const afterDelete = await deleteSalonStoryboard(uid, board.id);
    assert.equal(afterDelete.length, 0);
  } finally {
    (globalThis as any).window = prevWindow;
    (globalThis as any).localStorage = prevLocalStorage;
    (globalThis as any).sessionStorage = prevSessionStorage;
  }
});

test('cinematic storyboard playback timeline resolves shots, progress, timecodes, and camera motion vectors', async () => {
  const {
    buildStoryboardPlaybackTimeline,
    computeCameraMotionVector,
    formatCinemaTimecode,
    resolveStoryboardShotAtTime,
  } = await import('../src/utils/salonStoryboardPlayback.ts');

  const board = buildStoryboardFromZine(SAMPLE_ZINE, 'curator_test');
  const timeline = buildStoryboardPlaybackTimeline(board.shots);

  assert.equal(timeline.segments.length, 3);
  assert.equal(timeline.totalDurationSec, 7);
  assert.equal(timeline.segments[0].startSec, 0);
  assert.equal(timeline.segments[0].endSec, 3);
  assert.equal(timeline.segments[1].startSec, 3);
  assert.equal(timeline.segments[1].endSec, 5);
  assert.equal(timeline.segments[2].endSec, 7);

  const midSecondShot = resolveStoryboardShotAtTime(timeline, 4.0);
  assert.equal(midSecondShot.shotIndex, 1);
  assert.equal(midSecondShot.shot?.label, 'Plate 01');
  assert.equal(midSecondShot.shotElapsedSec, 1);
  assert.equal(midSecondShot.shotProgress, 0.5);

  const clampedEnd = resolveStoryboardShotAtTime(timeline, 999);
  assert.equal(clampedEnd.shotIndex, 2);
  assert.equal(clampedEnd.clampedTimeSec, 7);
  assert.equal(clampedEnd.shotProgress, 1);

  assert.equal(formatCinemaTimecode(0), '00:00');
  assert.equal(formatCinemaTimecode(65.8), '01:05');

  const pushIn = computeCameraMotionVector('Slow dolly push-in across travertine', 0);
  assert.ok(pushIn.endScale > pushIn.startScale);

  const pullBack = computeCameraMotionVector('Wide reveal pull back', 1);
  assert.ok(pullBack.endScale < pullBack.startScale);

  const locked = computeCameraMotionVector('Locked static tripod frame', 2);
  assert.equal(locked.startScale, 1);
  assert.equal(locked.endScale, 1);

  const {
    PREVIEW_ASPECT_RATIO_OPTIONS,
    getPreviewAspectFrameSpec,
    computePreviewFrameDimensions,
  } = await import('../src/utils/salonStoryboardPlayback.ts');
  assert.deepEqual(
    PREVIEW_ASPECT_RATIO_OPTIONS.map((o) => o.id),
    ['16:9', '9:16', '1:1']
  );
  assert.equal(getPreviewAspectFrameSpec('16:9').label, '16:9 Cinematic');
  assert.ok(getPreviewAspectFrameSpec('16:9').frameClassName.includes('aspect-video'));
  assert.equal(getPreviewAspectFrameSpec('9:16').label, '9:16 Vertical');
  assert.ok(getPreviewAspectFrameSpec('9:16').frameClassName.includes('aspect-[9/16]'));
  assert.equal(getPreviewAspectFrameSpec('1:1').label, '1:1 Square');
  assert.ok(getPreviewAspectFrameSpec('1:1').frameClassName.includes('aspect-square'));

  assert.equal(computePreviewFrameDimensions('16:9', 0), null);
  assert.deepEqual(computePreviewFrameDimensions('16:9', 800), { width: 800, height: 450 });
  assert.deepEqual(computePreviewFrameDimensions('9:16', 800), { width: 330, height: 587 });
  assert.deepEqual(computePreviewFrameDimensions('1:1', 800), { width: 460, height: 460 });
  assert.deepEqual(computePreviewFrameDimensions('9:16', 320), { width: 280, height: 498 });
  assert.deepEqual(computePreviewFrameDimensions('1:1', 320), { width: 296, height: 296 });

  const { appendCinematicSnapshot, removeCinematicSnapshot } = await import(
    '../src/utils/salonStoryboardPlayback.ts'
  );
  type TestSnapshot = import('../src/types.ts').CinematicFrameSnapshot;
  const snapA: TestSnapshot = {
    id: 'snap_a',
    capturedAt: 1000,
    aspectRatio: '16:9',
    sourceMode: 'storyboard',
    timecodeSec: 2.5,
    timecodeLabel: '00:02',
    cropToFill: true,
    cinemaMatte: true,
    showCaptions: true,
    showFramingGuides: false,
    shotIndex: 0,
    shotLabel: 'Cover Plate',
  };
  const snapB: TestSnapshot = {
    ...snapA,
    id: 'snap_b',
    capturedAt: 2000,
    aspectRatio: '9:16',
    cinemaMatte: false,
    timecodeSec: 4.0,
    timecodeLabel: '00:04',
  };
  const snapC: TestSnapshot = {
    ...snapA,
    id: 'snap_c',
    capturedAt: 3000,
    aspectRatio: '1:1',
    cinemaMatte: false,
  };

  const appended = appendCinematicSnapshot(
    appendCinematicSnapshot([snapA], snapB, 2),
    snapC,
    2
  );
  assert.deepEqual(
    appended.map((s) => s.id),
    ['snap_c', 'snap_b'],
    'prepends newest snapshot and caps list to maxSnapshots'
  );

  const afterRemove = removeCinematicSnapshot(appended, 'snap_b');
  assert.deepEqual(
    afterRemove.map((s) => s.id),
    ['snap_c']
  );
});


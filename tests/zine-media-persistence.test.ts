import assert from 'node:assert/strict';
import test from 'node:test';
import {
  detectMimeTypeFromBytes,
  ensureFilenameMatchesMime,
  isDurableMediaUrl,
  isTransientOrInlineMediaUrl,
  normalizeMimeType,
  parseDataUrlToMediaPayload,
  persistZineMediaGraph,
} from '../src/utils/firebaseMediaPipeline';
import { prepareZineSave } from '../src/utils/zinePersistence';
import {
  hydrateCloudZine,
  serializeV1CloudPagesSummary,
} from '../src/services/firebase';
import type { PlateImageCandidate, ZineContent } from '../src/types';

// 1x1 transparent PNG (valid PNG magic header 89 50 4E 47 0D 0A 1A 0A)
const SAMPLE_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const SAMPLE_PNG_DATA_URL = `data:image/png;base64,${SAMPLE_PNG_BASE64}`;

// Minimal JPEG header bytes (FF D8 FF E0 ...)
const SAMPLE_JPEG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
const SAMPLE_JPEG_DATA_URL = `data:image/jpeg;base64,${Buffer.from(SAMPLE_JPEG_BYTES).toString('base64')}`;

// Minimal WebP RIFF....WEBP header bytes
const SAMPLE_WEBP_BYTES = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x10, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
]);

// Minimal GIF89a header bytes
const SAMPLE_GIF_BYTES = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]);

function makeCandidate(
  id: string,
  imageUrl: string,
  prompt: string
): PlateImageCandidate {
  return {
    id,
    plateId: 'plate-1',
    prompt,
    references: [],
    imageUrl,
    aspectRatio: '4:5',
    status: 'candidate',
    createdAt: '2026-01-01T00:00:00.000Z',
  };
}

function createSampleZine(overrides: Partial<ZineContent> = {}): ZineContent {
  return {
    title: 'Archival Persistence Study',
    archetype_identity: 'The Archivist',
    tombstone: {
      title: 'Archival Persistence Study',
      temporal_range: '2026',
      materials: 'PNG and archival ink',
      source: '@archivist',
      accession_note: 'ACC. 2026-01',
    },
    oracular_mirror: 'Every plate holds its emulsion across sessions.',
    expanded_reflection: 'Media links survive reload and cross-device sync.',
    analysis: {
      visualPalette: ['#FBF9F5', '#141413'],
      colorTheory: 'Warm parchment and carbon ink.',
      emotionalPalette: ['Clarity'],
      recurringThemes: ['Memory'],
      centralMetaphor: 'A fixed silver print.',
      vibeIndex: ['academic'],
    },
    pages: [
      {
        pageNumber: 1,
        layoutType: 'editorial-spread',
        headline: 'Plate I',
        subhead: 'Silver Halide',
        bodyCopy: 'Testing durable media storage and Firestore hydration.',
        imagePrompt: 'Minimalist monochrome studio still life',
        originalMediaUrl: SAMPLE_PNG_DATA_URL,
        mediaType: 'image',
      },
    ],
    voiceoverScript: 'Keep the plate intact.',
    ambientDirection: 'Quiet room tone.',
    ...overrides,
  };
}

test('detectMimeTypeFromBytes identifies PNG, JPEG, WebP, GIF, SVG, and JSON', () => {
  const pngBytes = new Uint8Array(Buffer.from(SAMPLE_PNG_BASE64, 'base64'));
  assert.equal(detectMimeTypeFromBytes(pngBytes), 'image/png');
  assert.equal(detectMimeTypeFromBytes(SAMPLE_JPEG_BYTES), 'image/jpeg');
  assert.equal(detectMimeTypeFromBytes(SAMPLE_WEBP_BYTES), 'image/webp');
  assert.equal(detectMimeTypeFromBytes(SAMPLE_GIF_BYTES), 'image/gif');
  assert.equal(
    detectMimeTypeFromBytes(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>')),
    'image/svg+xml'
  );
  assert.equal(
    detectMimeTypeFromBytes(new TextEncoder().encode('{"ok":true}')),
    'application/json'
  );
});

test('parseDataUrlToMediaPayload decodes PNG, parameterized PNG, JPEG, SVG, and octet-stream PNG', () => {
  const png = parseDataUrlToMediaPayload(SAMPLE_PNG_DATA_URL);
  assert.ok(png);
  assert.equal(png.mimeType, 'image/png');
  assert.equal(png.extension, 'png');
  assert.equal(png.bytes[0], 0x89);
  assert.equal(png.bytes[1], 0x50);

  // Parameterized data URI (e.g. charset=utf-8;base64)
  const parameterizedPng = parseDataUrlToMediaPayload(
    `data:image/png;charset=utf-8;base64,${SAMPLE_PNG_BASE64}`
  );
  assert.ok(parameterizedPng);
  assert.equal(parameterizedPng.mimeType, 'image/png');
  assert.equal(parameterizedPng.extension, 'png');

  // Generic octet-stream wrapping PNG bytes should be upgraded via magic bytes
  const octetPng = parseDataUrlToMediaPayload(
    `data:application/octet-stream;base64,${SAMPLE_PNG_BASE64}`
  );
  assert.ok(octetPng);
  assert.equal(octetPng.mimeType, 'image/png');
  assert.equal(octetPng.extension, 'png');

  // JPEG data URL
  const jpg = parseDataUrlToMediaPayload(SAMPLE_JPEG_DATA_URL);
  assert.ok(jpg);
  assert.equal(jpg.mimeType, 'image/jpeg');
  assert.equal(jpg.extension, 'jpg');

  // UTF-8 URL-encoded SVG data URL
  const svg = parseDataUrlToMediaPayload(
    'data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3C%2Fsvg%3E'
  );
  assert.ok(svg);
  assert.equal(svg.mimeType, 'image/svg+xml');
  assert.equal(svg.extension, 'svg');
});

test('normalizeMimeType and ensureFilenameMatchesMime align mismatched extensions', () => {
  assert.equal(normalizeMimeType('image/jpg'), 'image/jpeg');
  assert.equal(normalizeMimeType('application/octet-stream', 'plate.webp'), 'image/webp');
  assert.equal(ensureFilenameMatchesMime('cover_123.jpg', 'image/png'), 'cover_123.png');
  assert.equal(ensureFilenameMatchesMime('plate_without_ext', 'image/webp'), 'plate_without_ext.webp');
});

test('isDurableMediaUrl accepts HTTPS/relative URLs and rejects data:/blob: URIs', () => {
  assert.equal(isDurableMediaUrl('https://firebasestorage.googleapis.com/v0/b/mimiyou/o/cover.png'), true);
  assert.equal(isDurableMediaUrl('/assets/sample.png'), true);
  assert.equal(isDurableMediaUrl(SAMPLE_PNG_DATA_URL), false);
  assert.equal(isDurableMediaUrl('blob:https://example.com/1234-5678'), false);
  assert.equal(isTransientOrInlineMediaUrl(SAMPLE_PNG_DATA_URL), true);
  assert.equal(isTransientOrInlineMediaUrl('blob:https://example.com/1234-5678'), true);
});

test('persistZineMediaGraph uploads & deduplicates cover, pages, candidates, customLayout, and blob URLs', async () => {
  const uploadedCalls: Array<{ folder: string; filename: string; value: string }> = [];
  let seq = 0;

  const zine = createSampleZine({
    coverMediaUrl: SAMPLE_PNG_DATA_URL,
    coverComposite: {
      coverMediaUrl: SAMPLE_PNG_DATA_URL,
      layoutVariant: 'classic',
    } as any,
    soundtrackUrl: 'blob:https://app.local/soundtrack-1',
    sourceArtifacts: [
      {
        id: 'art-1',
        type: 'image',
        url: SAMPLE_JPEG_DATA_URL,
        caption: 'Reference print',
      } as any,
    ],
    pages: [
      {
        pageNumber: 1,
        layoutType: 'editorial-spread',
        headline: 'Plate I',
        subhead: 'PNG Study',
        bodyCopy: 'Body copy.',
        imagePrompt: 'Studio print',
        originalMediaUrl: SAMPLE_PNG_DATA_URL, // Identical to coverMediaUrl -> deduplicated
        mediaType: 'image',
        voiceNoteUrl: 'blob:https://app.local/voice-1',
        imageCandidates: [
          makeCandidate('cand-1', 'blob:https://app.local/cand-1', 'Alt angle'),
        ],
        customLayout: {
          elements: [
            {
              id: 'el-img',
              type: 'image',
              content: SAMPLE_JPEG_DATA_URL,
              style: { top: 0, left: 0, width: 100, height: 100, zIndex: 1 },
            },
            {
              id: 'el-text',
              type: 'text',
              content: 'Archival caption',
              style: { top: 120, left: 0, width: 100, height: 40, zIndex: 2 },
            },
          ],
        },
      },
    ],
  });

  const result = await persistZineMediaGraph({
    zineId: 'zine_test_1',
    zine,
    coverUrl: SAMPLE_PNG_DATA_URL,
    deps: {
      uploadAsset: async (url, folder, filename) => {
        uploadedCalls.push({ folder, filename, value: url });
        seq += 1;
        return `https://firebasestorage.googleapis.com/v0/b/mimiyou/o/${folder}%2F${seq}_${filename}?alt=media`;
      },
    },
  });

  assert.equal(result.failedCount, 0);
  assert.equal(result.uploadedCount, 5);
  assert.ok(isDurableMediaUrl(result.coverUrl));
  assert.equal(result.zine.coverMediaUrl, result.coverUrl);
  assert.equal(result.zine.coverComposite?.coverMediaUrl, result.coverUrl);
  // Pages[0] shared the same PNG data URL as cover -> deduplicated to exact same HTTPS URL
  assert.equal(result.zine.pages[0].originalMediaUrl, result.coverUrl);
  assert.ok(isDurableMediaUrl(result.zine.pages[0].voiceNoteUrl));
  assert.ok(isDurableMediaUrl(result.zine.pages[0].imageCandidates?.[0].imageUrl));
  assert.ok(isDurableMediaUrl(result.zine.pages[0].customLayout?.elements[0].content));
  assert.equal(result.zine.pages[0].customLayout?.elements[1].content, 'Archival caption');
  assert.ok(isDurableMediaUrl(result.zine.sourceArtifacts?.[0].url));
  assert.ok(isDurableMediaUrl(result.zine.soundtrackUrl));

  // Verify zero ephemeral blob: or inline data:image/ URLs survive
  const serialized = JSON.stringify(result.zine);
  assert.equal(serialized.includes('blob:'), false);
  assert.equal(serialized.includes('data:image/'), false);
  assert.equal(uploadedCalls.length, 5);
});

test('persistZineMediaGraph materializes ephemeral blob: URLs when cloud upload is unavailable', async () => {
  const zine = createSampleZine({
    pages: [
      {
        pageNumber: 1,
        layoutType: 'editorial-spread',
        headline: 'Offline Blob Plate',
        subhead: 'Fallback',
        bodyCopy: 'Saved locally when Storage fails.',
        imagePrompt: 'Offline plate',
        originalMediaUrl: 'blob:https://app.local/ephemeral-png',
        mediaType: 'image',
      },
    ],
  });

  const result = await persistZineMediaGraph({
    zineId: 'zine_offline_blob',
    zine,
    deps: {
      uploadAsset: async () => {
        throw new Error('Storage unavailable');
      },
      materializeBlobUrl: async () => SAMPLE_PNG_DATA_URL,
    },
  });

  assert.equal(result.zine.pages[0].originalMediaUrl, SAMPLE_PNG_DATA_URL);
  assert.equal(result.coverUrl, SAMPLE_PNG_DATA_URL);
  assert.equal(JSON.stringify(result.zine).includes('blob:'), false);
});

test('prepareZineSave resolves coverImageUrl from content.coverMediaUrl and coverComposite when coverUrl arg is omitted', () => {
  const httpsCover = 'https://firebasestorage.googleapis.com/v0/b/mimiyou/o/covers%2Fplate.png?alt=media';
  const zine = createSampleZine({
    coverMediaUrl: httpsCover,
    pages: [
      {
        pageNumber: 1,
        layoutType: 'editorial-spread',
        headline: 'Plate I',
        subhead: 'Sub',
        bodyCopy: 'Body',
        imagePrompt: 'Prompt',
        mediaType: 'image',
      },
    ],
  });

  const saved = prepareZineSave(
    'user_123',
    'archivist',
    undefined,
    zine,
    'Academic',
    undefined
  );

  assert.equal(saved.coverImageUrl, httpsCover);
});

test('serializeV1CloudPagesSummary and hydrateCloudZine preserve durable cover and page media URLs while stripping inline data:/blob:', () => {
  const durableCover = 'https://firebasestorage.googleapis.com/v0/b/mimiyou/o/covers%2Fcover.png?alt=media';
  const durablePlate = 'https://firebasestorage.googleapis.com/v0/b/mimiyou/o/specimens%2Fplate1.png?alt=media';
  const durableCandidate = 'https://firebasestorage.googleapis.com/v0/b/mimiyou/o/specimens%2Fcand1.webp?alt=media';
  const durableSticker = 'https://firebasestorage.googleapis.com/v0/b/mimiyou/o/specimens%2Fsticker.png?alt=media';

  const zine = createSampleZine({
    coverMediaUrl: durableCover,
    pages: [
      {
        pageNumber: 1,
        layoutType: 'editorial-spread',
        headline: 'Plate I',
        subhead: 'Persisted PNG',
        bodyCopy: 'Full editorial note.',
        imagePrompt: 'Studio print',
        originalMediaUrl: durablePlate,
        mediaType: 'image',
        imageCandidates: [
          makeCandidate('c1', durableCandidate, 'Candidate 1'),
          makeCandidate('c2', SAMPLE_PNG_DATA_URL, 'Inline unsynced'),
        ],
        customLayout: {
          elements: [
            {
              id: 'durable-img',
              type: 'image',
              content: durableSticker,
              style: { top: 10, left: 10, width: 80, height: 80, zIndex: 1 },
            },
            {
              id: 'inline-img',
              type: 'image',
              content: SAMPLE_PNG_DATA_URL,
              style: { top: 20, left: 20, width: 80, height: 80, zIndex: 2 },
            },
          ],
        },
      },
    ],
  });

  const summary = serializeV1CloudPagesSummary(zine, durableCover);
  assert.ok(summary.length <= 19500);
  assert.equal(summary.includes('data:image/'), false);
  assert.equal(summary.includes('blob:'), false);

  const hydrated = hydrateCloudZine({
    id: 'zine_roundtrip_1',
    userId: 'user_123',
    userHandle: 'archivist',
    userAvatar: '',
    title: zine.title,
    tone: 'Academic',
    oracularMirror: zine.oracular_mirror,
    expandedReflection: zine.expanded_reflection,
    archetypeIdentity: zine.archetype_identity,
    colorTheory: zine.analysis?.colorTheory || 'Warm parchment and carbon ink.',
    centralMetaphor: zine.analysis?.centralMetaphor || 'A fixed silver print.',
    voiceoverScript: zine.voiceoverScript,
    ambientDirection: zine.ambientDirection,
    coverImageUrl: durableCover,
    pagesSummary: summary,
    likes: 0,
    isPublic: false,
    isDeepThinking: false,
  });

  assert.equal(hydrated.coverImageUrl, durableCover);
  assert.equal(hydrated.content.coverMediaUrl, durableCover);
  assert.equal(hydrated.content.pages[0].originalMediaUrl, durablePlate);
  assert.equal(hydrated.content.pages[0].mediaType, 'image');
  assert.equal(hydrated.content.pages[0].imageCandidates?.length, 1);
  assert.equal(hydrated.content.pages[0].imageCandidates?.[0].imageUrl, durableCandidate);
  assert.equal(hydrated.content.pages[0].customLayout?.elements.length, 1);
  assert.equal(hydrated.content.pages[0].customLayout?.elements[0].content, durableSticker);
});

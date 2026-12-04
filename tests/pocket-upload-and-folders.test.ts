import test from 'node:test';
import assert from 'node:assert/strict';
import type { PocketItem } from '../src/types';
import {
  classifyUploadedPocketFile,
  formatMediaDuration,
  formatPocketFileSize,
  isTextPreviewableFile,
  stripFileExtensionToTitle,
} from '../src/utils/pocketUpload';
import {
  detectMimeTypeFromBytes,
  normalizeMimeType,
} from '../src/utils/firebaseMediaPipeline';
import { describePocketArtifact } from '../src/utils/interiorContinuity';
import { resolvePocketAsset } from '../src/utils/assetTranslation';
import { matchesPocketSearch } from '../src/utils/pocketSearch';

test('classifyUploadedPocketFile distinguishes images, videos, audio, and files accurately', () => {
  const png = classifyUploadedPocketFile('plate-01.png', 'image/png');
  assert.equal(png.kind, 'image');
  assert.equal(png.mimeType, 'image/png');
  assert.equal(png.extension, 'png');

  const webp = classifyUploadedPocketFile('study.webp', '');
  assert.equal(webp.kind, 'image');
  assert.equal(webp.mimeType, 'image/webp');

  const mp4 = classifyUploadedPocketFile('reel.mp4', 'video/mp4');
  assert.equal(mp4.kind, 'video');
  assert.equal(mp4.mimeType, 'video/mp4');

  const mov = classifyUploadedPocketFile('archive_clip.MOV', '');
  assert.equal(mov.kind, 'video');
  assert.equal(mov.mimeType, 'video/quicktime');

  const videoWebm = classifyUploadedPocketFile('capture.webm', 'video/webm;codecs=vp9');
  assert.equal(videoWebm.kind, 'video');
  assert.equal(videoWebm.mimeType, 'video/webm');

  const audioWebm = classifyUploadedPocketFile('voice.webm', 'audio/webm;codecs=opus');
  assert.equal(audioWebm.kind, 'audio');
  assert.equal(audioWebm.mimeType, 'audio/webm');

  const mp3 = classifyUploadedPocketFile('field-recording.mp3', 'audio/mpeg');
  assert.equal(mp3.kind, 'audio');
  assert.equal(mp3.mimeType, 'audio/mpeg');

  const wav = classifyUploadedPocketFile('ambient.wav', '');
  assert.equal(wav.kind, 'audio');
  assert.equal(wav.mimeType, 'audio/wav');

  const m4a = classifyUploadedPocketFile('memo.m4a', '');
  assert.equal(m4a.kind, 'audio');
  assert.equal(m4a.mimeType, 'audio/mp4');

  const pdf = classifyUploadedPocketFile('monograph-brief.pdf', 'application/pdf');
  assert.equal(pdf.kind, 'file');
  assert.equal(pdf.mimeType, 'application/pdf');
  assert.equal(pdf.extension, 'pdf');

  const md = classifyUploadedPocketFile('curatorial-notes.md', 'text/markdown');
  assert.equal(md.kind, 'file');
  assert.equal(md.mimeType, 'text/markdown');

  const txt = classifyUploadedPocketFile('readme.txt', '');
  assert.equal(txt.kind, 'file');
  assert.equal(txt.mimeType, 'text/plain');

  const docx = classifyUploadedPocketFile('essay-draft.docx', '');
  assert.equal(docx.kind, 'file');
  assert.equal(
    docx.mimeType,
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  );

  const unknown = classifyUploadedPocketFile('archive.custombin', '');
  assert.equal(unknown.kind, 'file');
  assert.equal(unknown.mimeType, 'application/octet-stream');
  assert.equal(unknown.extension, 'custombin');
});

test('detectMimeTypeFromBytes and normalizeMimeType detect PDF, MP4, MP3, WAV, and Markdown', () => {
  const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
  assert.equal(detectMimeTypeFromBytes(pdfBytes), 'application/pdf');

  const mp4Bytes = new Uint8Array([
    0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d,
  ]);
  assert.equal(detectMimeTypeFromBytes(mp4Bytes), 'video/mp4');

  const movBytes = new Uint8Array([
    0x00, 0x00, 0x00, 0x14, 0x66, 0x74, 0x79, 0x70, 0x71, 0x74, 0x20, 0x20,
  ]);
  assert.equal(detectMimeTypeFromBytes(movBytes), 'video/quicktime');

  const mp3Bytes = new Uint8Array([0x49, 0x44, 0x33, 0x04, 0x00, 0x00, 0x00, 0x00]);
  assert.equal(detectMimeTypeFromBytes(mp3Bytes), 'audio/mpeg');

  const wavBytes = new Uint8Array([
    0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x41, 0x56, 0x45,
  ]);
  assert.equal(detectMimeTypeFromBytes(wavBytes), 'audio/wav');

  assert.equal(normalizeMimeType('text/markdown; charset=utf-8'), 'text/markdown');
  assert.equal(normalizeMimeType(undefined, 'notes.md'), 'text/markdown');
});

test('pocketUpload helper formatting utilities handle edge cases cleanly', () => {
  assert.equal(stripFileExtensionToTitle('brutalist_arch_04.pdf'), 'brutalist arch 04');
  assert.equal(stripFileExtensionToTitle('my-reel.mp4'), 'my reel');
  assert.equal(stripFileExtensionToTitle(''), 'Untitled Upload');

  assert.equal(formatPocketFileSize(512), '512 B');
  assert.equal(formatPocketFileSize(2048), '2 KB');
  assert.equal(formatPocketFileSize(3 * 1024 * 1024), '3.0 MB');
  assert.equal(formatPocketFileSize(undefined), '');

  assert.equal(formatMediaDuration(7), '0:07');
  assert.equal(formatMediaDuration(125), '2:05');
  assert.equal(formatMediaDuration(0), '');

  assert.equal(isTextPreviewableFile('notes.md', 'text/markdown'), true);
  assert.equal(isTextPreviewableFile('data.json', 'application/json'), true);
  assert.equal(isTextPreviewableFile('poster.pdf', 'application/pdf'), false);
});

test('Pocket utilities describe, resolve, and search uploaded video, audio, and file artifacts', () => {
  const videoItem: PocketItem = {
    id: 'pkt_video_1',
    userId: 'user_1',
    type: 'video',
    folderId: 'folder_curated',
    savedAt: 1700000001000,
    source: 'user_upload',
    content: {
      plateHeadline: 'Studio Reel',
      fileName: 'studio-reel.mp4',
      mimeType: 'video/mp4',
      fileSize: 4_500_000,
      duration: 42,
      videoUrl: 'https://example.com/studio-reel.mp4',
      posterImageUrl: 'https://example.com/studio-reel-poster.jpg',
      prompt: 'Super 8 texture test',
    },
  };

  const audioItem: PocketItem = {
    id: 'pkt_audio_1',
    userId: 'user_1',
    type: 'audio',
    folderId: 'folder_curated',
    savedAt: 1700000002000,
    source: 'user_upload',
    content: {
      plateHeadline: 'Rain Loop',
      fileName: 'rain-loop.wav',
      mimeType: 'audio/wav',
      fileSize: 1_200_000,
      duration: 18,
      audioUrl: 'https://example.com/rain-loop.wav',
    },
  };

  const fileItem: PocketItem = {
    id: 'pkt_file_1',
    userId: 'user_1',
    type: 'file',
    folderId: 'folder_curated',
    savedAt: 1700000003000,
    source: 'user_upload',
    content: {
      plateHeadline: 'Curatorial Brief',
      fileName: 'curatorial-brief.md',
      mimeType: 'text/markdown',
      fileSize: 4096,
      fileUrl: 'https://example.com/curatorial-brief.md',
      textExcerpt: 'Focus on tactile travertine grain and restrained monochrome typography.',
    },
  };

  const videoDesc = describePocketArtifact(videoItem);
  assert.equal(videoDesc.artifactTypeLabel, 'Video Clip');
  assert.equal(videoDesc.hasMedia, true);

  const audioDesc = describePocketArtifact(audioItem);
  assert.equal(audioDesc.artifactTypeLabel, 'Audio Clip');
  assert.equal(audioDesc.hasMedia, true);

  const fileDesc = describePocketArtifact(fileItem);
  assert.equal(fileDesc.artifactTypeLabel, 'MD Document');
  assert.equal(fileDesc.hasMedia, true);

  const resolvedVideo = resolvePocketAsset(videoItem);
  assert.equal(resolvedVideo.assetCategory, 'VideoSpecimen');
  assert.equal(resolvedVideo.mediaUrl, 'https://example.com/studio-reel-poster.jpg');
  assert.equal(resolvedVideo.ownership, 'user_owned');

  const resolvedAudio = resolvePocketAsset(audioItem);
  assert.equal(resolvedAudio.assetCategory, 'AudioSpecimen');
  assert.equal(resolvedAudio.ownership, 'user_owned');

  const resolvedFile = resolvePocketAsset(fileItem);
  assert.equal(resolvedFile.assetCategory, 'DocumentSpecimen');
  assert.equal(resolvedFile.ownership, 'user_owned');

  assert.ok(matchesPocketSearch(videoItem, 'studio-reel.mp4 video/mp4'));
  assert.ok(matchesPocketSearch(audioItem, 'rain-loop audio/wav'));
  assert.ok(matchesPocketSearch(fileItem, 'curatorial-brief travertine monochrome'));
  assert.equal(matchesPocketSearch(fileItem, 'unrelated-keyword'), false);
});

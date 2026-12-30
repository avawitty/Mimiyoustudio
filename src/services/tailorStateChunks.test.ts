import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_TAILOR_CHUNK_BYTES,
  buildFirestoreChunksUrl,
  createTailorChunkSaveId,
  isStoragePermissionFallbackError,
  parseFirestoreChunksUrl,
  splitPayloadIntoFirestoreChunks,
  tailorChunkDocId,
} from './tailorStateChunks';

test('round-trips Firestore chunk URLs and validates bounds', () => {
  const saveId = createTailorChunkSaveId();
  assert.match(saveId, /^[A-Za-z0-9_-]{8,32}$/);
  const url = buildFirestoreChunksUrl(saveId, 4);
  assert.deepEqual(parseFirestoreChunksUrl(url), { saveId, count: 4 });
  assert.equal(tailorChunkDocId(saveId, 2), `${saveId}_2`);

  assert.equal(parseFirestoreChunksUrl('https://firebasestorage.googleapis.com/v0/b/x/o/y'), null);
  assert.equal(parseFirestoreChunksUrl('firestore-chunks://v1/short/2'), null);
  assert.equal(parseFirestoreChunksUrl(`firestore-chunks://v1/${saveId}/0`), null);
  assert.equal(parseFirestoreChunksUrl(`firestore-chunks://v1/${saveId}/61`), null);
  assert.equal(parseFirestoreChunksUrl(''), null);
});

test('splits large ASCII payloads safely under chunk byte limit and reassembles identically', () => {
  const source = JSON.stringify({ data: 'a'.repeat(1_350_000) });
  const chunks = splitPayloadIntoFirestoreChunks(source);
  assert.equal(chunks.length, 3);
  const encoder = new TextEncoder();
  for (const chunk of chunks) {
    assert.ok(encoder.encode(chunk).length <= MAX_TAILOR_CHUNK_BYTES);
  }
  assert.equal(chunks.join(''), source);
});

test('splits multi-byte emoji payloads without breaking UTF-16 surrogate pairs or byte limits', () => {
  const source = 'atelier-✨-🌸-'.repeat(800);
  const maxBytes = 4096;
  const chunks = splitPayloadIntoFirestoreChunks(source, maxBytes, 60);
  assert.ok(chunks.length > 1);
  const encoder = new TextEncoder();
  for (const chunk of chunks) {
    assert.ok(encoder.encode(chunk).length <= maxBytes);
    const last = chunk.charCodeAt(chunk.length - 1);
    const first = chunk.charCodeAt(0);
    assert.ok(!(last >= 0xd800 && last <= 0xdbff), 'chunk ended with lone high surrogate');
    assert.ok(!(first >= 0xdc00 && first <= 0xdfff), 'chunk started with lone low surrogate');
  }
  assert.equal(chunks.join(''), source);
});

test('detects Firebase Storage unauthorized and bucket errors only', () => {
  assert.equal(isStoragePermissionFallbackError({ code: 'storage/unauthorized', message: 'denied' }), true);
  assert.equal(isStoragePermissionFallbackError(new Error('Firebase Storage: User does not have permission (storage/unauthorized)')), true);
  assert.equal(isStoragePermissionFallbackError({ code: 'storage/bucket-not-found' }), true);
  assert.equal(isStoragePermissionFallbackError({ code: 'storage/canceled', message: 'canceled' }), false);
  assert.equal(isStoragePermissionFallbackError(new Error('network offline')), false);
  assert.equal(isStoragePermissionFallbackError(null), false);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCompactProsceniumPreview,
  buildPublicationChunkId,
  encodePublicationManifest,
  parsePublicationPayloadJson,
  PUBLICATION_ENVELOPE_VERSION,
  reassembleChunkedPublicationManifest,
  SHARED_CHUNK_ID_REGEX,
} from './publicationManifestCodec';
import type { ZineMetadata } from '../types';

function makeHeavyEdition(pageCount = 6, imageCharsPerPage = 160_000): ZineMetadata {
  const mkImage = (seed: string) =>
    `data:image/jpeg;base64,${seed.repeat(Math.ceil(imageCharsPerPage / seed.length)).slice(0, imageCharsPerPage)}`;
  const coverArt = mkImage('COV9');

  return {
    id: 'zine_heavy_proscenium_01',
    slug: 'heavy-proscenium-edition',
    userId: 'user_curator_1',
    userHandle: 'atelier_lead',
    title: 'Glass Pavilions & Acoustic Stone',
    subtitle: 'A multi-spread architectural monograph',
    tone: 'Editorial' as any,
    timestamp: 1765000000000,
    likes: 4,
    visibility: 'public',
    isPublic: true,
    coverImageUrl: coverArt,
    content: {
      title: 'Glass Pavilions & Acoustic Stone',
      tombstone: {
        title: 'Glass Pavilions & Acoustic Stone',
        temporal_range: '2026',
        materials: 'Laminated glass, basalt, archival linen',
        source: 'Studio',
        accession_note: 'ISSUE_ID // 099',
      },
      oracular_mirror: 'Weight becomes luminous when suspended over water.',
      expanded_reflection: 'Extended architectural notes examining acoustic resonance and quiet light.',
      coverMediaUrl: coverArt,
      screenwritePlate: {
        sceneHeading: 'INT. PAVILION ATRIUM - DUSK',
        dialogue: 'Silence holds the vault together.',
        visualPrompt: 'Basalt courtyard flooded with shallow rainwater',
        imageUrl: mkImage('SCR7'),
      },
      pages: Array.from({ length: pageCount }, (_, i) => {
        const plateImg = mkImage(`P${i}A`);
        return {
          pageNumber: i + 1,
          headline: `Spread ${i + 1}: Acoustic Threshold`,
          subhead: `Movement ${i + 1}`,
          bodyCopy: `Substantive editorial commentary for plate ${i + 1} with archival provenance.`,
          layoutType: 'editorial-spread',
          imagePrompt: `Architectural plate ${i + 1}`,
          originalMediaUrl: plateImg,
          imageUrl: plateImg,
        };
      }),
    } as any,
  };
}

test('encodePublicationManifest uses fast inline path when manifest is under 500 KB', async () => {
  const compactZine = makeHeavyEdition(2, 20_000);
  const encoded = await encodePublicationManifest(compactZine, 1);

  assert.equal(encoded.storageMode, 'inline');
  assert.equal(encoded.chunks.length, 0);
  assert.ok(encoded.byteLength < 500_000);

  const parsed = parsePublicationPayloadJson(encoded.payloadJson);
  assert.equal(parsed.kind, 'inline');
  if (parsed.kind === 'inline') {
    assert.equal(parsed.zine.title, compactZine.title);
    assert.equal(parsed.zine.content.coverMediaUrl, compactZine.coverImageUrl);
    assert.equal(parsed.zine.content.pages.length, 2);
  }
});

test('encodePublicationManifest chunks >1 MB manifests without dropping artwork and round-trips with SHA-256 verification', async () => {
  const heavyZine = makeHeavyEdition(8, 175_000); // > 1.5 MB serialized even after deduplication
  const encoded = await encodePublicationManifest(heavyZine, 3);

  assert.equal(encoded.storageMode, 'chunked');
  assert.ok(encoded.byteLength > 1_200_000, `expected >1.2MB payload, got ${encoded.byteLength}`);
  assert.ok(encoded.chunks.length >= 3, `expected >=3 chunks, got ${encoded.chunks.length}`);

  // Parent payloadJson must be a compact V2 envelope well under 50 KB
  assert.ok(
    encoded.payloadJson.length < 50_000,
    `expected compact V2 envelope, got ${encoded.payloadJson.length} chars`
  );

  // Every chunk ID must match Firestore path validation regex and stay under 500,000 chars
  for (const chunk of encoded.chunks) {
    assert.match(chunk.chunkId, SHARED_CHUNK_ID_REGEX);
    assert.equal(chunk.version, 3);
    assert.ok(chunk.data.length >= 1 && chunk.data.length <= 500_000);
    assert.match(chunk.sha256, /^[a-f0-9]{64}$/);
  }

  const parsed = parsePublicationPayloadJson(encoded.payloadJson);
  assert.equal(parsed.kind, 'chunked');
  assert.equal(parsed.envelope.__mimiPublicationEnvelope, PUBLICATION_ENVELOPE_VERSION);
  assert.equal(parsed.envelope.chunkCount, encoded.chunks.length);
  assert.equal(parsed.envelope.preview.title, heavyZine.title);

  // Reassemble out-of-order chunks to prove deterministic ordering and lossless artwork restoration
  const shuffled = [...encoded.chunks].reverse();
  const restored = await reassembleChunkedPublicationManifest(parsed.envelope, shuffled);

  assert.equal(restored.title, heavyZine.title);
  assert.equal(restored.coverImageUrl, heavyZine.coverImageUrl);
  assert.equal(restored.content.coverMediaUrl, heavyZine.coverImageUrl);
  assert.equal(restored.content.screenwritePlate?.imageUrl, heavyZine.content.screenwritePlate?.imageUrl);
  assert.equal(restored.content.pages.length, 8);
  for (let i = 0; i < 8; i++) {
    assert.equal(
      restored.content.pages[i].originalMediaUrl,
      heavyZine.content.pages[i].originalMediaUrl
    );
  }
});

test('reassembleChunkedPublicationManifest rejects tampered chunk data and version mismatches', async () => {
  const heavyZine = makeHeavyEdition(4, 180_000);
  const encoded = await encodePublicationManifest(heavyZine, 2);
  assert.equal(encoded.storageMode, 'chunked');
  const parsed = parsePublicationPayloadJson(encoded.payloadJson);
  assert.equal(parsed.kind, 'chunked');

  // Tamper with one byte in chunk 0
  const tampered = encoded.chunks.map((c, idx) =>
    idx === 0 ? { ...c, data: `${c.data.slice(0, -1)}X` } : c
  );
  await assert.rejects(
    () => reassembleChunkedPublicationManifest(parsed.envelope, tampered),
    /SHA-256 integrity verification/i
  );

  // Version mismatch (stale chunk from previous publish)
  const staleVersion = encoded.chunks.map((c, idx) => (idx === 1 ? { ...c, version: 1 } : c));
  await assert.rejects(
    () => reassembleChunkedPublicationManifest(parsed.envelope, staleVersion),
    /version mismatch/i
  );
});

test('encodePublicationManifest scrubs celestial PII keys and produces compact Proscenium previews', async () => {
  const zineWithSensitiveFields = makeHeavyEdition(4, 180_000);
  (zineWithSensitiveFields.content as any).birthDate = '1991-04-12';
  (zineWithSensitiveFields.content as any).expanded_reflection =
    'Note with latitude: 34.0522 and birthLocation: Los Angeles';

  const encoded = await encodePublicationManifest(zineWithSensitiveFields, 1);
  assert.equal(encoded.storageMode, 'chunked');

  const combinedChunks = encoded.chunks.map((c) => c.data).join('');
  assert.ok(!combinedChunks.includes('birthDate'));
  assert.ok(!combinedChunks.includes('latitude: 34.0522'));

  const preview = buildCompactProsceniumPreview(zineWithSensitiveFields);
  assert.equal(preview.title, zineWithSensitiveFields.title);
  assert.equal(preview.coverImageUrl, undefined, 'oversized base64 cover omitted from tiny card preview');
  assert.equal(buildPublicationChunkId(12, 3), 'v12_c0003');
});

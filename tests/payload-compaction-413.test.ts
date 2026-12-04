import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  stripHeavyMediaFromRequestOptions,
  compactUserProfileForRequest,
  compactMediaFilesForTransport,
  pruneEditorialBatonForTransport,
} from '../src/utils/studioSubmissionCompiler';
import {
  validatePocketBatonDispatch,
  type EditorialBatonPacket,
} from '../src/utils/editorialBaton';
import type { MediaFile } from '../src/services/geminiService';

describe('HTTP 413 payload compaction safeguards', () => {
  it('strips inline data URIs and referenceThumbnailUrl from options while preserving treatment palette & calibration', () => {
    const hugeBase64 = 'A'.repeat(40_000);
    const options = {
      activeTreatment: {
        id: 'spilled_denim',
        name: 'Spilled Denim',
        palette: ['#1B2A4A', '#4A6FA5', '#D6DCE5'],
        calibration: {
          contrast: 64,
          brightness: 48,
          saturation: 72,
          temperature: 38,
          grain: 25,
          highlightSoftness: 30,
        },
        machineEditSpec: {
          compiledPrompt: 'Cool indigo denim shadows with matte silver highlights',
        },
        referenceThumbnailUrl: `data:image/jpeg;base64,${hugeBase64}`,
        httpsPreview: 'https://storage.googleapis.com/example/spilled-denim.jpg',
      },
      accessions: [
        {
          id: 'acc_1',
          mimeType: 'image/png',
          mediaUrl: `data:image/png;base64,${hugeBase64}`,
          mediaData: hugeBase64,
          title: 'Denim swatch',
        },
      ],
      touchpoints: [
        {
          id: 'tp_1',
          label: 'Indigo Dye',
          assetUrl: `data:image/png;base64,${hugeBase64}`,
        },
        {
          id: 'tp_2',
          label: 'External Link',
          assetUrl: 'https://example.com/indigo.jpg',
        },
      ],
      facadeUrl: `data:image/jpeg;base64,${hugeBase64}`,
    };

    const stripped = stripHeavyMediaFromRequestOptions(options);
    const serialized = JSON.stringify(stripped);

    assert.ok(serialized.length < 5_000, `Expected compact options (<5 KB), got ${serialized.length}`);
    assert.equal(stripped.activeTreatment.referenceThumbnailUrl, undefined);
    assert.deepEqual(stripped.activeTreatment.palette, ['#1B2A4A', '#4A6FA5', '#D6DCE5']);
    assert.equal(stripped.activeTreatment.calibration.contrast, 64);
    assert.equal(
      stripped.activeTreatment.machineEditSpec.compiledPrompt,
      'Cool indigo denim shadows with matte silver highlights'
    );
    assert.equal(
      stripped.activeTreatment.httpsPreview,
      'https://storage.googleapis.com/example/spilled-denim.jpg'
    );
    assert.equal(stripped.accessions[0].mediaData, undefined);
    assert.equal(stripped.touchpoints[0].assetUrl, undefined);
    assert.equal(stripped.touchpoints[1].assetUrl, 'https://example.com/indigo.jpg');
    assert.equal(stripped.facadeUrl, '[explicit-facade-supplied]');
  });

  it('compacts UserProfile to lightweight fields and strips Identity Vault / portrait base64 blobs', () => {
    const hugePortrait = `data:image/jpeg;base64,${'B'.repeat(60_000)}`;
    const profile = {
      uid: 'user_123',
      handle: 'archivist',
      displayName: 'The Archivist',
      currentSeason: 'Autumn',
      processingMode: 'standard',
      coreNeed: 'synthesis',
      preferredLanguage: 'en',
      photoURL: hugePortrait,
      identityVault: [{ id: 'id_1', dataUrl: hugePortrait }],
      tailorContactSheets: [hugePortrait],
      tasteProfile: {
        inspirations: ['Daisuke Yokota', 'Margiela'],
        archetypes: ['Flaneur'],
        aestheticNotes: 'Tactile indigo print',
        favoriteColors: ['#1B2A4A'],
        moodboardPreview: hugePortrait,
      },
    };

    const compact = compactUserProfileForRequest(profile);
    assert.ok(compact);
    assert.equal(compact.uid, 'user_123');
    assert.equal(compact.handle, 'archivist');
    assert.equal(compact.currentSeason, 'Autumn');
    assert.equal(compact.processingMode, 'standard');
    assert.equal(compact.coreNeed, 'synthesis');
    assert.equal(compact.preferredLanguage, 'en');
    assert.equal((compact as any).photoURL, undefined);
    assert.equal((compact as any).identityVault, undefined);
    assert.equal((compact as any).tailorContactSheets, undefined);
    assert.deepEqual(compact.tasteProfile.inspirations, ['Daisuke Yokota', 'Margiela']);
    assert.equal((compact.tasteProfile as any).moodboardPreview, undefined);
  });

  it('eliminates duplicate data: url on MediaFile and enforces maxTotalBase64Chars while keeping Pocket Baton valid', async () => {
    const ownerId = 'user_123';
    const smallValidBase64 = 'QUFBQUFBQUFBQUFBQUFBQQ==';
    const oversizedBase64 = 'Q'.repeat(40_000);
    const smallBatonId = 'pocket_1@100:sha256:aaa';
    const largeBatonId = 'pocket_2@200:sha256:bbb';

    const files: MediaFile[] = [
      {
        type: 'image',
        url: `data:image/jpeg;base64,${smallValidBase64}`,
        data: smallValidBase64,
        mimeType: 'image/jpeg',
        name: 'small_baton.jpg',
        contextSourceVersionId: smallBatonId,
        permissions: { analyze: true, publish: false, transform: false },
      },
      {
        type: 'image',
        url: `data:image/jpeg;base64,${oversizedBase64}`,
        data: oversizedBase64,
        mimeType: 'image/jpeg',
        name: 'huge_baton.jpg',
        contextSourceVersionId: largeBatonId,
        permissions: { analyze: true, publish: false, transform: false },
      },
      {
        type: 'image',
        url: 'https://cdn.example.com/external-photo.jpg',
        data: smallValidBase64,
        mimeType: 'image/jpeg',
        name: 'external_ref.jpg',
      },
    ];

    const packet: EditorialBatonPacket = {
      schemaVersion: '1.0-draft',
      coverage: 'local_pocket_images',
      custody: 'client_asserted',
      packetId: 'baton_comp_1',
      compositionId: 'comp_1',
      ownerId,
      selectedSourceVersionIds: [smallBatonId, largeBatonId],
      excludedSourceIds: [],
      grants: [
        {
          sourceId: 'pocket_1',
          sourceVersionId: smallBatonId,
          intent: 'visual_reference',
          targetPlates: ['issue'],
          permission: 'approved_for_this_composition',
          approvedBy: ownerId,
        },
        {
          sourceId: 'pocket_2',
          sourceVersionId: largeBatonId,
          intent: 'visual_reference',
          targetPlates: ['issue'],
          permission: 'approved_for_this_composition',
          approvedBy: ownerId,
        },
      ],
    };

    const result = await compactMediaFilesForTransport(files, {
      maxTotalBase64Chars: 5_000,
    });

    // Inline data: URLs must never be duplicated onto url
    assert.equal(result.files[0].url, undefined);
    assert.equal(result.files[1].url, undefined);
    // External https:// URLs are preserved
    assert.equal(result.files[2].url, 'https://cdn.example.com/external-photo.jpg');

    // Total inline base64 must stay strictly within budget
    assert.ok(result.totalBase64Chars <= 5_000);
    assert.equal(result.files[1].data, undefined);
    assert.deepEqual(result.droppedBatonVersionIds, [largeBatonId]);

    // Pruning the baton packet keeps server-side validatePocketBatonDispatch 100% happy
    const prunedPacket = pruneEditorialBatonForTransport(packet, result.droppedBatonVersionIds);
    const dispatchedIds = validatePocketBatonDispatch(
      prunedPacket,
      result.files as MediaFile[],
      ownerId
    );
    assert.deepEqual(dispatchedIds, [smallBatonId]);

    // If all baton items are dropped, prunedPacket becomes undefined and still validates cleanly
    const prunedAll = pruneEditorialBatonForTransport(packet, [smallBatonId, largeBatonId]);
    assert.equal(prunedAll, undefined);
    const emptyDispatch = validatePocketBatonDispatch(
      prunedAll,
      result.files.map((f) => ({ ...f, contextSourceVersionId: undefined })) as MediaFile[],
      ownerId
    );
    assert.deepEqual(emptyDispatch, []);
  });
});

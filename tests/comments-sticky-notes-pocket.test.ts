import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { PocketItem, ZineAnnotation } from '../src/types';
import {
  buildPocketZineCardFromStickyNote,
  cloudDocToZineAnnotation,
  findLinkedPocketZine,
  getStickyNotesForPocketItem,
  groupStickyNotesByZine,
  mergeStickyNotes,
  sanitizeStickyNoteForCloud,
  stripOversizedDataUrlsForLocalMirror,
} from '../src/utils/stickyNotesPocketLink';
import {
  ANNOTATIONS_STORAGE_KEY,
  addZineAnnotationSync,
  deleteZineAnnotationSync,
  getAllStickyNotesSync,
  getAnnotationsForZineSync,
  linkStickyNoteToPocketItem,
  resetStickyNotesMemoryCacheForTests,
  saveStickyNote,
} from '../src/services/stickyNotesService';

const ROOT = path.resolve(process.cwd());

function installMockLocalStorage(options?: { failAboveChars?: number }) {
  const store = new Map<string, string>();
  const mock = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, val: string) => {
      if (options?.failAboveChars && val.length > options.failAboveChars) {
        const err = new Error('QuotaExceededError');
        err.name = 'QuotaExceededError';
        throw err;
      }
      store.set(key, val);
    },
    removeItem: (key: string) => store.delete(key),
    clear: () => store.clear(),
  };
  (globalThis as unknown as { localStorage: Storage }).localStorage = mock as unknown as Storage;
  return store;
}

describe('Durable Sticky Notes Persistence & Quota Safety', () => {
  it('saves sticky notes durably even when localStorage throws QuotaExceededError on oversized media', async () => {
    const store = installMockLocalStorage({ failAboveChars: 5000 });
    resetStickyNotesMemoryCacheForTests();

    const hugeDataUrl = `data:image/png;base64,${'A'.repeat(40_000)}`;
    const result = await saveStickyNote({
      zineId: 'zine_quota_01',
      zineTitle: 'Velvet Archive Vol. II',
      zineSlug: 'velvet-archive-vol-ii',
      authorHandle: 'ava_curator',
      type: 'annotation',
      content: 'Keep this drape study paired with the limestone plate.',
      visibility: 'public',
      stickyColor: 'amber',
      targetType: 'media',
      attachedImageUrl: hugeDataUrl,
      attachedImageName: 'drape_study.png',
    });

    assert.equal(result.savedLocally, true);
    assert.equal(result.annotation.zineTitle, 'Velvet Archive Vol. II');
    assert.equal(result.annotation.attachedImageUrl, hugeDataUrl);

    // Compact mirror succeeded in localStorage with oversized base64 stripped
    const storedRaw = store.get(ANNOTATIONS_STORAGE_KEY);
    assert.ok(storedRaw, 'Compact mirror should still be persisted in localStorage');
    const parsedMirror = JSON.parse(storedRaw) as ZineAnnotation[];
    assert.equal(parsedMirror.length, 1);
    assert.equal(parsedMirror[0].content, 'Keep this drape study paired with the limestone plate.');
    assert.equal(parsedMirror[0].attachedImageUrl, undefined);

    // Full note with media remains available from durable cache
    const forZine = getAnnotationsForZineSync('zine_quota_01');
    assert.equal(forZine.length, 1);
    assert.equal(forZine[0].attachedImageUrl, hugeDataUrl);
  });

  it('sanitizes sticky notes for Firestore cloud rules without storing raw base64 blobs', () => {
    const rawNote: ZineAnnotation = {
      id: 'annot_cloud_01',
      zineId: 'edition_mimi_you_01',
      zineTitle: 'Mimi::you Issue I',
      zineCoverImageUrl: 'https://cdn.example.com/cover.jpg',
      zineSlug: 'mimi-you-issue-1',
      authorHandle: '@curator_test',
      type: 'reference',
      content: 'Cross-reference with 1994 Antwerp monograph.',
      timestamp: 1_750_000_000_000,
      visibility: 'public',
      stickyColor: 'sage',
      targetType: 'text',
      targetQuote: 'Silhouette as an editorial thesis.',
      attachedImageUrl: 'data:image/png;base64,HUGE_UNUPLOADED_BLOB',
      voiceMemoUrl: 'https://storage.googleapis.com/bucket/memo.webm',
      voiceMemoDuration: 12.34,
    };

    const cloudDoc = sanitizeStickyNoteForCloud(rawNote, 'uid_owner_01');
    assert.equal(cloudDoc.ownerId, 'uid_owner_01');
    assert.equal(cloudDoc.authorHandle, 'curator_test');
    assert.equal(cloudDoc.attachedImageUrl, ''); // raw data: blob blocked from Firestore
    assert.equal(cloudDoc.voiceMemoUrl, 'https://storage.googleapis.com/bucket/memo.webm');
    assert.equal(cloudDoc.voiceMemoDuration, 12.3);

    const roundTrip = cloudDocToZineAnnotation(cloudDoc.id, cloudDoc as unknown as Record<string, unknown>);
    assert.ok(roundTrip);
    assert.equal(roundTrip.zineTitle, 'Mimi::you Issue I');
    assert.equal(roundTrip.zineSlug, 'mimi-you-issue-1');
    assert.equal(roundTrip.stickyColor, 'sage');
  });

  it('strips oversized data URLs only above threshold for local mirror', () => {
    const smallNote: ZineAnnotation = {
      id: 'annot_small',
      zineId: 'z1',
      authorHandle: 'a',
      type: 'annotation',
      content: 'Small',
      timestamp: 1000,
      visibility: 'public',
      attachedImageUrl: 'data:image/png;base64,SHORT',
    };
    const bigNote: ZineAnnotation = {
      ...smallNote,
      id: 'annot_big',
      attachedImageUrl: `data:image/png;base64,${'X'.repeat(50_000)}`,
    };
    const mirrored = stripOversizedDataUrlsForLocalMirror([smallNote, bigNote]);
    assert.equal(mirrored[0].attachedImageUrl, 'data:image/png;base64,SHORT');
    assert.equal(mirrored[1].attachedImageUrl, undefined);
  });

  it('merges cloud and local sticky notes deterministically and supports Pocket item linking', async () => {
    installMockLocalStorage();
    resetStickyNotesMemoryCacheForTests();

    const created = addZineAnnotationSync({
      zineId: 'zine_link_01',
      zineTitle: 'Limestone Nocturne',
      authorHandle: 'ava',
      type: 'question',
      content: 'Does this plate pair with Act III?',
      visibility: 'private',
      stickyColor: 'slate',
    });

    const linked = await linkStickyNoteToPocketItem(created.id, 'pkt_saved_zine_01');
    assert.ok(linked);
    assert.equal(linked.pocketItemId, 'pkt_saved_zine_01');

    const all = getAllStickyNotesSync();
    assert.equal(all.length, 1);
    assert.equal(all[0].pocketItemId, 'pkt_saved_zine_01');

    const merged = mergeStickyNotes(
      [{ ...created, updatedAt: created.timestamp + 100, content: 'Updated cloud text' }],
      [linked]
    );
    assert.equal(merged.length, 1);
    assert.equal(merged[0].content, 'Updated cloud text');
    assert.equal(merged[0].pocketItemId, 'pkt_saved_zine_01');

    deleteZineAnnotationSync(created.id);
    assert.equal(getAllStickyNotesSync().length, 0);
  });
});

describe('Pocket Sticky Notes Section & Bidirectional Saved Zine Linking', () => {
  const pocketItems: PocketItem[] = [
    {
      id: 'pkt_zine_card_1',
      userId: 'u1',
      type: 'zine_card',
      savedAt: 1_750_000_000_000,
      content: {
        zineId: 'edition_mimi_you_01',
        zineTitle: 'Mimi::you Issue I',
        imageUrl: 'https://cdn.example.com/mimi_cover.jpg',
      },
    },
    {
      id: 'pkt_plate_1',
      userId: 'u1',
      type: 'saved_plate',
      savedAt: 1_750_000_001_000,
      content: {
        editionId: 'edition_mimi_you_01',
        plateHeadline: 'Act I Plate',
      },
    },
  ];

  const notes: ZineAnnotation[] = [
    {
      id: 'annot_1',
      zineId: 'edition_mimi_you_01',
      zineTitle: 'Mimi::you Issue I',
      authorHandle: 'ava',
      type: 'annotation',
      content: 'Note on foundational edition.',
      timestamp: 2000,
      visibility: 'public',
      stickyColor: 'amber',
    },
    {
      id: 'annot_2',
      zineId: 'zine_unsaved_02',
      zineTitle: 'Unsaved Studio Monograph',
      zineCoverImageUrl: 'https://cdn.example.com/unsaved.jpg',
      authorHandle: 'ava',
      type: 'counterpoint',
      content: 'Save this edition to Pocket next.',
      timestamp: 3000,
      visibility: 'public',
      stickyColor: 'rose',
    },
  ];

  it('prefers zine_card over saved_plate when resolving linked Pocket item for a sticky note', () => {
    const linked = findLinkedPocketZine(notes[0], pocketItems);
    assert.equal(linked?.id, 'pkt_zine_card_1');
    assert.equal(findLinkedPocketZine(notes[1], pocketItems), undefined);
  });

  it('finds all sticky notes attached to a saved Pocket zine item', () => {
    const attached = getStickyNotesForPocketItem(pocketItems[0], notes);
    assert.equal(attached.length, 1);
    assert.equal(attached[0].id, 'annot_1');
  });

  it('groups sticky notes by zine and builds a linked Pocket zine_card payload', () => {
    const groups = groupStickyNotesByZine(notes, pocketItems);
    assert.equal(groups.length, 2);
    assert.equal(groups[0].zineId, 'zine_unsaved_02');
    assert.equal(groups[0].linkedPocketItem, undefined);
    assert.equal(groups[1].zineId, 'edition_mimi_you_01');
    assert.equal(groups[1].linkedPocketItem?.id, 'pkt_zine_card_1');

    const payload = buildPocketZineCardFromStickyNote(notes[1]);
    assert.equal(payload.zineId, 'zine_unsaved_02');
    assert.equal(payload.zineTitle, 'Unsaved Studio Monograph');
    assert.equal(payload.imageUrl, 'https://cdn.example.com/unsaved.jpg');
  });
});

describe('Comments, Sticky Notes, Blueprint & Rules Wiring Integrity', () => {
  it('defines StickyNoteRecord and publicationRouteKey in firebase-blueprint.json', () => {
    const blueprint = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'firebase-blueprint.json'), 'utf8')
    );
    assert.ok(blueprint.entities.StickyNoteRecord, 'StickyNoteRecord missing in blueprint');
    assert.ok(
      blueprint.firestore['/users/{userId}/sticky_notes/{noteId}'],
      '/users/{userId}/sticky_notes/{noteId} missing in blueprint'
    );
    assert.ok(
      blueprint.entities.ZineCommentRecord.properties.publicationRouteKey,
      'publicationRouteKey missing on ZineCommentRecord'
    );
  });

  it('hardens firestore.rules for shared_publications comments and user sticky_notes', () => {
    const rules = fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8');
    assert.match(rules, /function canCommentOnSharedPublication\(zineId, routeKey\)/);
    assert.match(rules, /records\/issues\/items\/\$\(zineId\)/);
    assert.match(rules, /function isValidStickyNote\(data, userId, noteId\)/);
    assert.match(rules, /match \/users\/\{userId\}\/sticky_notes\/\{noteId\}/);
  });

  it('mounts both AnnotationMargin and ZineCommentSection in PublishedZineReader and Sticky Notes in Pocket', () => {
    const publishedReader = fs.readFileSync(
      path.join(ROOT, 'src/components/PublishedZineReader.tsx'),
      'utf8'
    );
    assert.match(publishedReader, /import \{ AnnotationMargin \} from '\.\/AnnotationMargin'/);
    assert.match(publishedReader, /import \{ ZineCommentSection \} from '\.\/ZineCommentSection'/);
    assert.match(publishedReader, /<AnnotationMargin[\s\S]*zineId=\{zine\.id\}/);
    assert.match(publishedReader, /<ZineCommentSection[\s\S]*publicationRouteKey=/);

    const pocket = fs.readFileSync(path.join(ROOT, 'src/components/Pocket.tsx'), 'utf8');
    assert.match(pocket, /PocketStickyNotesSection/);
    assert.match(pocket, /pocket-sidebar-sticky-notes-btn/);
    assert.match(pocket, /pocket-inspector-linked-sticky-notes/);
  });
});

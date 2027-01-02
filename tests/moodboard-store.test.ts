import test from 'node:test';
import assert from 'node:assert/strict';
import {
  boardToPocketItems,
  buildArtifactCandidates,
  buildMoodboardShareUrl,
  buildMoodboardSlug,
  createMoodboardShareToken,
  createStarterMoodboard,
  duplicateMoodboard,
  isMoodboardId,
  isValidMoodboardShareToken,
  normalizeMoodboard,
} from '../src/services/moodboardStore';
import { generateDynamicRefractionAudit } from '../src/utils/zineLogic';

test('createMoodboardShareToken and buildMoodboardSlug match firestore.rules regexes', () => {
  const token = createMoodboardShareToken();
  assert.match(token, /^shr_[A-Za-z0-9_-]{24,96}$/);
  assert.equal(isValidMoodboardShareToken(token), true);
  assert.equal(isValidMoodboardShareToken('bad_token'), false);

  const board = createStarterMoodboard('uid_test', 'Autumn Silk & Obsidian Studies!!!');
  assert.equal(isMoodboardId(board.id), true);

  const slug = buildMoodboardSlug(board.title, board.id);
  assert.match(slug, /^[a-z0-9][a-z0-9-]{1,95}$/);

  const url = buildMoodboardShareUrl(token, 'https://mimiyou.app');
  assert.equal(url, `https://mimiyou.app/moodboard?share=${token}`);
});

test('normalizeMoodboard clamps bounds and drops dangling connections and javascript URLs', () => {
  const board = normalizeMoodboard(
    {
      id: 'legacy_bad_id',
      title: 'Test Board',
      viewport: { x: 999999, y: -999999, zoom: 12 },
      items: [
        {
          id: 'item_a',
          kind: 'image',
          x: 10,
          y: 20,
          width: 40,
          height: 50,
          imageUrl: 'javascript:alert(1)',
          title: 'Unsafe',
          zIndex: 1,
          createdAt: 1,
        },
        {
          id: 'item_b',
          kind: 'swatch',
          x: 200,
          y: 20,
          width: 180,
          height: 150,
          colorHex: '#5E2329',
          title: 'Oxblood',
          zIndex: 2,
          createdAt: 2,
        },
      ],
      connections: [
        { id: 'c_ok', fromId: 'item_a', toId: 'item_b' },
        { id: 'c_bad', fromId: 'item_a', toId: 'missing' },
        { id: 'c_self', fromId: 'item_a', toId: 'item_a' },
      ],
    },
    'uid_123'
  );

  assert.equal(isMoodboardId(board.id), true);
  assert.equal(board.viewport.zoom, 2.5);
  assert.equal(board.viewport.x, 24000);
  assert.equal(board.viewport.y, -24000);
  assert.equal(board.items[0].imageUrl, undefined);
  assert.equal(board.items[0].width, 120);
  assert.equal(board.connections.length, 1);
  assert.equal(board.connections[0].id, 'c_ok');
});

test('boardToPocketItems maps cards and powers generateDynamicRefractionAudit', () => {
  const board = createStarterMoodboard('uid_123', 'Winter Monograph');
  board.items.push({
    id: 'pinned_rep',
    kind: 'refraction_card',
    x: 0,
    y: 0,
    width: 300,
    height: 220,
    zIndex: 10,
    title: 'Prior Report',
    createdAt: Date.now(),
  });

  const pocketItems = boardToPocketItems(board, 'uid_123');
  assert.equal(pocketItems.some((p) => p.id === 'pinned_rep'), false);
  assert.equal(pocketItems.length, 3);
  assert.ok(pocketItems.some((p) => p.type === 'palette'));

  const audit = generateDynamicRefractionAudit(
    pocketItems,
    { type: 'selected', itemIds: pocketItems.map((p) => p.id) },
    { analyticalLens: 'material_chromatic' }
  );
  assert.ok(audit.diagnosisTitle.length > 0);
  assert.ok(audit.summaryQuote.length > 0);
  assert.equal(Number.isFinite(audit.resonanceScore), true);
  assert.equal(Number.isFinite(audit.stabilityPercent), true);
});

test('duplicateMoodboard remaps item and connection IDs and strips share link metadata', () => {
  const source = createStarterMoodboard('uid_owner', 'Shared Source');
  const firstId = source.items[0].id;
  const secondId = source.items[1].id;
  source.connections = [{ id: 'conn_1', fromId: firstId, toId: secondId }];
  source.shareToken = createMoodboardShareToken();
  source.shareUrl = buildMoodboardShareUrl(source.shareToken);

  const copy = duplicateMoodboard('uid_remixer', source, 'Remixed Board');
  assert.notEqual(copy.id, source.id);
  assert.equal(copy.ownerId, 'uid_remixer');
  assert.equal(copy.title, 'Remixed Board');
  assert.equal(copy.shareToken, undefined);
  assert.equal(copy.shareUrl, undefined);
  assert.equal(copy.items.length, source.items.length);
  assert.notEqual(copy.items[0].id, firstId);
  assert.equal(copy.connections.length, 1);
  assert.equal(copy.connections[0].fromId, copy.items[0].id);
  assert.equal(copy.connections[0].toId, copy.items[1].id);
});

test('buildArtifactCandidates indexes pocket, wardrobe, specimen, scry, and zine references', () => {
  const candidates = buildArtifactCandidates({
    pocketItems: [
      {
        id: 'p1',
        userId: 'u1',
        type: 'image',
        savedAt: 1,
        content: { imageUrl: 'https://example.com/a.jpg', plateHeadline: 'Silk Plate' },
      },
    ],
    wardrobeItems: [
      {
        id: 'w1',
        title: 'Wool Coat',
        category: 'outerwear',
        brandOrMaker: 'Lemaire',
        status: 'owned',
        imageUrl: 'https://example.com/coat.jpg',
        materials: 'Virgin wool',
      } as any,
    ],
    specimens: [
      { id: 's1', title: 'Linen Swatch', category: 'textile', starTag: 'SP-01' } as any,
    ],
    scryFindings: [
      {
        id: 'sc1',
        createdAt: 1,
        mode: 'lineage',
        query: 'brutalism',
        title: 'Concrete Study',
        creatorOrEra: '1968',
        category: 'architecture',
        retrievedEvidence: 'evidence',
        modelInterpretation: 'interp',
        whyItConnects: 'form',
      } as any,
    ],
    zines: [
      { id: 'z1', title: 'Issue IV', subtitle: 'Quiet Form' } as any,
    ],
  });

  assert.equal(candidates.length, 5);
  assert.deepEqual(
    candidates.map((c) => c.sourceType),
    ['pocket', 'wardrobe', 'specimen', 'scry', 'zine']
  );
});
